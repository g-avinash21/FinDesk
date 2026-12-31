/* Fin Desk intake: file reading, statutory-document parsers, bank narration classifier, Tally import */
'use strict';
/* ---------- low-level readers ---------- */
const readBuf = f => f.data ? Promise.resolve(f.data) : f.arrayBuffer().then(b => new Uint8Array(b));
const bufText = u8 => new TextDecoder('utf-8').decode(u8);
async function pdfLines(u8) {
  if (!window.pdfjsLib) throw new Error('PDF library not loaded');
  const task = pdfjsLib.getDocument({ data: u8.slice(0), isEvalSupported: false, useSystemFonts: true });
  task.onPassword = (cb, reason) => { const p = prompt(reason === 2 ? 'Incorrect password. Enter the PDF password:' : 'This PDF is password protected. Enter the password:'); if (p == null) cb(''); else cb(p); };
  const doc = await task.promise, lines = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const tc = await (await doc.getPage(p)).getTextContent(), rows = {};
    tc.items.forEach(it => { if (!it.str || !it.str.trim()) return; const y = Math.round(it.transform[5] / 3); (rows[y] = rows[y] || []).push({ x: it.transform[4], s: it.str }); });
    Object.keys(rows).map(Number).sort((a, b) => b - a).forEach(y => lines.push(rows[y].sort((a, b) => a.x - b.x).map(i => i.s).join(' ').replace(/\s+/g, ' ').trim()));
  }
  return lines;
}
function csvRows(text) {
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) { const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"') q = true; else if (ch === ',') { row.push(cur); cur = ''; } else if (ch === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; } else if (ch !== '\r') cur += ch; }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows.map(r => r.map(c => c.replace(/^=/, '').replace(/^"|"$/g, '').trim()));
}
function sheetRows(u8) { const wb = XLSX.read(u8, { type: 'array', cellDates: false }), out = []; wb.SheetNames.forEach(n => out.push({ name: n, rows: XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: '' }) })); return out; }
function unzip(u8) { const cfb = XLSX.CFB.read(u8, { type: 'array' }), out = []; cfb.FileIndex.forEach((e, i) => { if (e.type === 2 && e.content && e.content.length) out.push({ name: cfb.FullPaths[i].replace(/^Root Entry\//, ''), data: new Uint8Array(e.content) }); }); return out; }
function parseDate(s) {
  s = String(s || '').trim(); const iso = s.match(/^(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})(?!\d)/); let m = iso ? [iso[0], iso[3], iso[2], iso[1]] : s.match(/(?<!\d)(\d{1,2})[\/\-. ](\d{1,2}|[A-Za-z]{3,9})[\/\-. ,]+(\d{2,4})/); if (!m) return null;
  let mo = isNaN(m[2]) ? 'janfebmaraprmayjunjulaugsepoctnovdec'.indexOf(m[2].slice(0, 3).toLowerCase()) / 3 + 1 : +m[2]; if (!(mo >= 1 && mo <= 12) || mo % 1) return null;
  let yr = +m[3]; if (yr < 100) yr += 2000; const d = +m[1]; if (d < 1 || d > new Date(Date.UTC(yr, mo, 0)).getUTCDate()) return null;
  return yr + '-' + String(mo).padStart(2, '0') + '-' + String(d).padStart(2, '0');
}
const fyRange = fy => { const s = parseInt(fy, 10); return [s + '-04-01', (s + 1) + '-03-31']; };

/* ---------- bank narration classifier: regex rules + TF-IDF weighted Naive Bayes + learned overrides ---------- */
const CATS = { sales: 'Sales / Business Receipts', purch: 'Purchases / Suppliers', sal: 'Salaries & Wages', rent: 'Rent', elec: 'Electricity', tel: 'Telephone / Internet', fuel: 'Fuel / Vehicle', rep: 'Repairs & Maintenance', ins: 'Insurance (business)', bankCh: 'Bank / OD Charges', intOD: 'Interest on OD / Loan debited', emi: 'Loan EMI (split principal + interest)', draw: 'Personal Drawings', capital: 'Capital Introduced', loanIn: 'Loan Disbursement Received', contra: 'Contra / Own-account Transfer', cashWd: 'Cash Withdrawal (contra)', gst: 'GST Payment', sbInt: 'SB Interest', fdInt: 'FD Interest', fdMove: 'FD / RD Movement', misc: 'Miscellaneous Expenses', other: 'Other Receipts', review: 'Needs review' };
const RULES = [
  [/\b(emi|nach|ach ?d[r-]?|ecs)\b|loan recovery|ln ?inst|loan repay|bajaj fin|chola|shriram|sundaram fin|hdb fin|tata capital|mahindra fin/i, 'D', 'emi'],
  [/int\.? ?pd|interest paid|sb ?int|int\.? ?cr|credit interest|int\.?coll|saving.*interest/i, 'C', 'sbInt'],
  [/(fd|td|tda|term dep|fixed dep).*int|int.*(fd|term dep|fixed dep)/i, 'C', 'fdInt'],
  [/\b(fd|td|tda|rd|term deposit|fixed deposit)\b.*(clos|matur|open|book|transfer|inst)|sweep/i, '', 'fdMove'],
  [/int(erest)? ?(on|coll|debit|charged|appl)|od int|cc int|debit interest/i, 'D', 'intOD'],
  [/bescom|mescom|hescom|gescom|cesc|chescom|kptcl|electricity|tneb|tangedco|msedcl|apspdcl|tsspdcl|bwssb/i, 'D', 'elec'],
  [/airtel|jio\b|vodafone|\bvi\b|bsnl|act ?fiber|broadband|recharge|hathway|tata ?play/i, 'D', 'tel'],
  [/petrol|fuel|hpcl|bpcl|iocl|indian ?oil|bharat ?petro|fastag|shell|filling station|service station/i, 'D', 'fuel'],
  [/\bgst\b|gstn|cbic|goods and service/i, 'D', 'gst'],
  [/income ?tax|cbdt|oltas|advance tax|\btin\b|self assessment|lic\b|pmsby|pmjjby|apy\b|mutual fund|\bsip\b|zerodha|groww|upstox|ppf|nps\b|school|college|tuition|hospital|apollo|swiggy|zomato|amazon|flipkart|myntra|netflix|hotstar|bigbasket|d ?mart|jewel|irctc|makemytrip|bookmyshow/i, 'D', 'draw'],
  [/icici lombard|new india ass|united india|oriental ins|bajaj allianz|tata aig|national ins|general insurance|star health/i, 'D', 'ins'],
  [/\batm\b|cash wdl|csh wd|cash withdrawal|self\b.*chq|chq.*self|atw\b/i, 'D', 'cashWd'],
  [/chrg|charges|sms alert|min ?bal|amc\b|ledger folio|service tax|cgst|sgst|proc(essing)? fee|inspection|renewal fee|commission/i, 'D', 'bankCh'],
  [/salary|wages|payroll|bonus|stipend/i, 'D', 'sal'], [/\brent\b|lease rent|shop rent/i, 'D', 'rent'],
  [/loan disb|disbursement|loan credit|ln disb/i, 'C', 'loanIn'], [/cash dep|by cash|cdm\b|cash deposit/i, 'C', 'sales'],
  [/repair|service cent|maintenance|\bamc\b/i, 'D', 'rep']
];
const NB_DICT = { purch: 'traders agencies enterprises distributors industries suppliers wholesale mills steels cements marketing corporation pvt ltd limited company stores hardware electricals textiles chemicals plastics packaging rtgs', sal: 'salary wages staff employee bonus labour', draw: 'personal family medical hospital school fees shopping grocery restaurant hotel travel jewellery gift insurance lic household mother wife son daughter father', misc: 'courier printing stationery xerox office misc tea water cleaning transport lorry freight', sales: 'customer receipt sale collection pos settlement terminal merchant qr paytm phonepe gpay bharatpe razorpay payment received bill invoice', rep: 'repairs service spares maintenance electrician plumber workshop', rent: 'rent landlord owner lease', fuel: 'petrol diesel fuel bunk' };
const STOPW = new Set('neft imps upi rtgs pos ach nach ecs trf tfr transfer to from by the and for ref no dr cr ib mb inb net bank banking payment paid via mob ft int hdfc icic icici sbin sbi cnrb canara utib axis kkbk kotak barb punb ubin ibkl yesb idfb karb kvb ioba cbin fdrl'.split(' '));
const tokens = s => String(s).toLowerCase().replace(/[^a-z ]+/g, ' ').split(/\s+/).filter(t => t.length > 2 && !STOPW.has(t));
function nbModel() {
  const learned = learnRead(true);
  const docs = {}; Object.keys(NB_DICT).forEach(k => docs[k] = tokens(NB_DICT[k]));
  Object.keys(learned).forEach(tok => { const k = learned[tok]; (docs[k] = docs[k] || []).push(tok, tok, tok); });
  const vocab = new Set(), df = {}; Object.values(docs).forEach(d => { new Set(d).forEach(t => { df[t] = (df[t] || 0) + 1; }); d.forEach(t => vocab.add(t)); });
  const N = Object.keys(docs).length, model = {};
  Object.keys(docs).forEach(k => { const tf = {}; let tot = 0; docs[k].forEach(t => { const w = Math.log(1 + N / df[t]); tf[t] = (tf[t] || 0) + w; tot += w; }); model[k] = { tf, tot }; });
  return { model, V: vocab.size, learned };
}
function nbClassify(M, text, allowed) {
  const toks = tokens(text); if (!toks.length) return null;
  for (const t of toks) if (M.learned[t] && (!allowed || allowed.includes(M.learned[t]))) return { cat: M.learned[t], conf: 1 };
  let best = null, second = -Infinity, hits = 0;
  Object.keys(M.model).forEach(k => { if (allowed && !allowed.includes(k)) return; const m = M.model[k]; let lp = 0; toks.forEach(t => { if (m.tf[t]) hits++; lp += Math.log(((m.tf[t] || 0) + 0.4) / (m.tot + 0.4 * M.V)); }); if (!best || lp > best.lp) { second = best ? best.lp : second; best = { cat: k, lp }; } else if (lp > second) second = lp; });
  return hits ? { cat: best.cat, conf: 1 - Math.exp(second - best.lp) } : null;
}
function classifyTxn(M, t, ctx) {
  const n = t.narr, dir = t.dr > 0 ? 'D' : 'C';
  if (ctx.ownAcc.some(a => a !== ctx.acc && a.length >= 6 && n.replace(/\D/g, ' ').includes(a.slice(-6))) || (ctx.holder && /self|own a\/?c|own account/i.test(n))) return 'contra';
  for (const [re, d, cat] of RULES) if ((!d || d === dir) && re.test(n)) return cat;
  const lr = nbClassify(M, n, dir === 'D' ? ['purch', 'sal', 'draw', 'misc', 'rep', 'rent', 'fuel'] : ['sales']);
  if (lr && lr.conf >= 0.25) return lr.cat;
  if (dir === 'C') return ctx.business ? 'sales' : 'other';
  if (/upi/i.test(n) && t.dr < 2000) return ctx.business ? 'misc' : 'draw';
  return /neft|rtgs|imps|chq|cheque|clg/i.test(n) && ctx.business && ctx.trading ? 'purch' : 'review';
}
function learnToken(narr, cat) { const tk = tokens(narr).sort((a, b) => b.length - a.length)[0]; if (!tk) return; const l = learnRead(true); l[tk] = cat; learnSave(learnGet(), l); }

/* ---------- bank statements ---------- */
function bankFromRows(rows) {
  let h = -1, col = {};
  for (let i = 0; i < Math.min(rows.length, 60); i++) { const r = rows[i].map(c => String(c).toLowerCase()); if (r.some(c => /date/.test(c)) && r.some(c => /descr|narrat|particular|remark|details/.test(c))) { h = i; r.forEach((c, j) => {
    if (/date/.test(c) && col.date == null) col.date = j; else if (/descr|narrat|particular|remark|details/.test(c) && col.narr == null) col.narr = j; else if (/withdraw|debit|^dr/.test(c) && !/cr/.test(c) && col.dr == null) col.dr = j; else if (/deposit|credit|^cr/.test(c) && !/dr/.test(c) && col.cr == null) col.cr = j;
    else if (/^amount/.test(c)) col.amt = j; else if (/dr ?\/ ?cr|type/.test(c) && col.dc == null) col.dc = j; else if (/balance/.test(c) && col.bal == null) col.bal = j; }); break; } }
  if (h < 0 || col.narr == null) return null;
  const txns = [];
  for (let i = h + 1; i < rows.length; i++) { const r = rows[i], d = parseDate(typeof r[col.date] === 'number' ? XLSX.SSF.format('dd/mm/yyyy', r[col.date]) : r[col.date]); if (!d) continue;
    let dr = 0, cr = 0; if (col.amt != null && col.dc != null) { const a = Math.abs(num(r[col.amt])); if (/d/i.test(String(r[col.dc]))) dr = a; else cr = a; } else { dr = Math.abs(num(r[col.dr])); cr = Math.abs(num(r[col.cr])); }
    if (!dr && !cr) continue; txns.push({ date: d, narr: String(r[col.narr] || '').replace(/\s+/g, ' ').trim(), dr, cr, bal: col.bal != null ? num(r[col.bal]) : null }); }
  const head = rows.slice(0, Math.max(h, 1)).map(r => r.join(' ')).join(' | ');
  return { txns, head };
}
function bankFromLines(lines) {
  const txns = []; let prev = null; const head = lines.slice(0, 25).join(' | ');
  lines.forEach(ln => { const d = /^\s*\d{1,2}[\/\-. ]/.test(ln) ? parseDate(ln.slice(0, 14)) : null;
    if (!d) { if (txns.length && ln.length < 90 && !/page|statement|balance b\/f|opening|closing|total/i.test(ln)) txns[txns.length - 1].narr += ' ' + ln; return; }
    const nums = (ln.match(/-?\d[\d,]*\.\d{2}(?:\s?(?:Cr|Dr|CR|DR))?/g) || []); if (nums.length < 2) return;
    const bal = num(nums[nums.length - 1]) * (/dr$/i.test(nums[nums.length - 1]) ? -1 : 1), amt = Math.abs(num(nums[nums.length - 2]));
    let narr = ln.replace(/^\s*\S+\s+/, ''); nums.forEach(n => { narr = narr.replace(n, ''); }); narr = narr.replace(/\s+/g, ' ').trim();
    let isCr = prev != null ? bal > prev : /\bcr\b|credit|by |deposit/i.test(narr); if (prev != null && Math.abs(Math.abs(bal - prev) - amt) > 1 && nums.length >= 3) isCr = /cr/i.test(nums[nums.length - 2]) || bal > prev;
    txns.push({ date: d, narr, dr: isCr ? 0 : amt, cr: isCr ? amt : 0, bal }); prev = bal; });
  return txns.length >= 3 ? { txns, head } : null;
}
function finishBank(name, res, c) {
  const acc = (res.head.match(/(?:account|a\/c)\s*(?:no|number)?\.?\s*[:\-]?\s*[="]*\s*([0-9Xx*]{6,20})/i) || [])[1] || '', holder = (res.head.match(/(?:account holders? name|name)\s*[:,|]\s*([A-Za-z .&]{4,40})/i) || [])[1] || '';
  const [f, t] = fyRange(c.fy), inFy = res.txns.filter(x => x.date >= f && x.date <= t), txns = inFy.length ? inFy : res.txns;
  txns.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  const isOD = /overdraft|\bod\b|cash credit|\bcc a\/?c/i.test(res.head + ' ' + name), last = txns[txns.length - 1];
  return { id: uid(), name, acc: acc.replace(/\D/g, ''), holder: holder.trim(), isOD, closing: last && last.bal != null ? last.bal : null, outOfFy: res.txns.length - inFy.length, txns };
}
function classifyBank(c) {
  const M = nbModel(), st = c.bank || [], own = st.map(s => s.acc).filter(Boolean), nat = natureOf(c), business = statusOf(c) !== 'individual' || nat !== 'S';
  st.forEach(s => s.txns.forEach(t => { if (!t.user) t.cat = classifyTxn(M, t, { ownAcc: own, acc: s.acc, holder: s.holder, business: true, trading: nat === 'T' || nat === 'M' || nat === 'H' }); }));
  for (let i = 0; i < st.length; i++) for (let j = 0; j < st.length; j++) { if (i === j) continue; // matched pairs across own accounts = contra
    const idx = {}; st[j].txns.forEach(t => { if (t.cr) (idx[t.cr.toFixed(2)] = idx[t.cr.toFixed(2)] || []).push(t); });
    st[i].txns.forEach(t => { if (!t.dr || t.user) return; const m = (idx[t.dr.toFixed(2)] || []).find(x => !x.pair && Math.abs(new Date(x.date) - new Date(t.date)) <= 2 * 864e5); if (m && t.dr >= 1000) { t.cat = 'contra'; t.pair = 1; if (!m.user) m.cat = 'contra'; m.pair = 1; } }); }
}
function bankSummary(c) { const out = {}; (c.bank || []).forEach(s => s.txns.forEach(t => { const o = out[t.cat] = out[t.cat] || { n: 0, dr: 0, cr: 0 }; o.n++; o.dr += t.dr; o.cr += t.cr; })); Object.values(out).forEach(o => { o.dr = r2(o.dr); o.cr = r2(o.cr); }); return out; }
function postBank(c) {
  const s = bankSummary(c), g = k => s[k] ? r2(s[k].dr - s[k].cr) : 0, ie = isIE(c);
  if (s.sales) post(c, ie ? 'svc' : 'sales', r2(s.sales.cr - s.sales.dr), 'bank');
  ['purch', 'sal', 'rent', 'elec', 'tel', 'fuel', 'rep', 'ins', 'bankCh', 'intOD', 'misc'].forEach(k => { if (g(k) > 0 && !(ie && k === 'purch')) post(c, k, g(k), 'bank'); });
  if (s.sbInt) post(c, 'sbInt', s.sbInt.cr, 'bank'); if (s.fdInt) post(c, 'fdInt', s.fdInt.cr, 'bank');
  let emiInt = 0, emiPrin = 0; const emi = g('emi');
  if (emi > 0) { const soa = (c.docs || []).filter(d => d.type === 'loanSoa'), si = sum(soa.map(d => num(fld(d, 'interest'))));
    if (si > 0) emiInt = Math.min(emi, si); else { const B = buildYears(c), a = agg(B, 0), tot = a.tlPrin + a.intTL; emiInt = tot > 0 ? R(emi * a.intTL / tot) : 0; }
    emiPrin = r2(emi - emiInt); if (emiInt > 0 && !c.loans.some(l => (+l.fromYear || 0) === 0 && l.kind !== 'OD')) post(c, 'intLoan', emiInt, 'bank'); }
  const draw = g('draw') + g('cashWd') * 0, cap = s.capital ? s.capital.cr : 0;
  if (draw > 0) { if (c.mode === 'synth') { c.synth.ov.draw = draw; c.synth.srcOv.draw = 'bank'; } else if (c.base.partners.length) { const tr = sum(c.base.partners.map(p => +p.ratio || 0)) || 1; c.base.partners.forEach(p => { p.draw = R(draw * (+p.ratio || 0) / tr); }); } else c.base.cap.draw = draw; }
  if (cap > 0) { if (c.mode === 'synth') c.synth.a.capAdd = cap; else if (!c.base.partners.length) c.base.cap.add = cap; }
  const banks = (c.bank || []).filter(b => b.closing != null);
  if (banks.length) { const pos = sum(banks.filter(b => b.closing >= 0 && !b.isOD).map(b => b.closing)), neg = sum(banks.filter(b => b.closing < 0 || b.isOD).map(b => Math.abs(b.closing)));
    post(c, 'bank', pos, 'bank'); if (neg > 0) postLine(c, 'odBank', 'secured', 'Bank Overdraft / Cash Credit', neg, 'bank'); }
  return { emi, emiInt, emiPrin, draw, cap, review: s.review ? s.review.n : 0, cashWd: g('cashWd') };
}

/* ---------- posting into the books (works in both synthesis and books mode) ---------- */
function postLine(c, key, sec, label, amt, src) {
  amt = r2(amt);
  if (c.mode === 'synth') { const s = c.synth; if (K[key]) { if (key === 'sales' || key === 'svc') { s.a.sales = amt; s.srcOv.sales = src; return; } if (key === 'fd') { s.a.fd = amt; return; } if (key === 'rentAdv') { s.a.rentAdv = amt; return; } s.ov[key] = amt; s.srcOv[key] = src; }
    else { s.extra = (s.extra || []).filter(e => e.id !== key); s.extra.push({ id: key, sec, label, amt, src }); } return; }
  const L = c.base.lines; let l = L.find(x => x.key === key);
  if (l) { l.amt = amt; l.src = src; } else L.push({ id: uid(), key, sec, label, amt, src });
}
function post(c, key, amt, src) { let k = key; if (key === 'sales' && isIE(c)) k = 'svc'; postLine(c, k, K[k][0], K[k][1], amt, src); }
const fld = (d, k) => { const f = (d.fields || []).find(f => f.k === k); return f ? f.v : ''; };
const F = (k, label, v, t) => ({ k, label, v, t: t || 'n' });

/* ---------- statutory documents ---------- */
function parseCashLedger(lines, isCsv) {
  const txt = lines.join('\n'); let closing = 0, heads = 0;
  lines.forEach(l => { if (/closing balance/i.test(l)) { const n = l.match(/-?\d[\d,]*(?:\.\d+)?/g); if (n) { closing += num(n[n.length - 1]); heads++; } } });
  const to = (txt.match(/To\s*[-:,]?\s*(\d{2}\/\d{2}\/\d{4})/i) || [])[1] || '', gstin = (txt.match(/\b\d{2}[A-Z]{5}\d{4}[A-Z][0-9A-Z]Z[0-9A-Z]\b/) || [])[0] || '', name = (txt.match(/(?:Name\s*\(Legal\)|Legal Name)\s*[-:,]?\s*([^\n,|]+)/i) || [])[1] || '';
  return { closing, to, gstin, name: name.trim(), heads };
}
function parseChallans(text) {
  const parts = text.split(/(?=\b\d{14}\b)/).filter(p => /^\d{14}\b/.test(p)); let paid = 0, count = 0, ignored = 0; const rows = [];
  parts.forEach(p => { const cpin = p.slice(0, 14), body = p.slice(14), dates = body.match(/\d{2}\/\d{2}\/\d{4}/g) || [];
    const amtM = body.replace(/\d{2}\/\d{2}\/\d{4}/g, ' ').replace(/\d{2}:\d{2}:\d{2}/g, ' ').match(/\b\d[\d,]*(?:\.\d{1,2})?\b/); const amt = amtM ? num(amtM[0]) : 0;
    if (dates.length < 2) return; const dep = dates.length >= 3 ? dates[2] : '';
    rows.push({ cpin, amt, dep }); if (dep) { paid += amt; count++; } else ignored++; });
  return { paid: r2(paid), count, ignored, rows };
}
function parse3B(lines, json) {
  const o = { period: '', taxable: 0, rcm: 0, itc: 0, inelig: 0, interest: 0, lateFee: 0, cash: 0 };
  if (json) { const j = json, s = j.sup_details || {}, it = j.itc_elg || {}, tx = o2 => o2 ? num(o2.iamt) + num(o2.camt) + num(o2.samt) + num(o2.csamt) : 0;
    o.period = j.ret_period || ''; o.taxable = num((s.osup_det || {}).txval) + num((s.osup_zero || {}).txval) + num((s.osup_nil_exmp || {}).txval); o.rcm = num((s.isup_rev || {}).txval);
    o.itc = tx(it.itc_net); o.inelig = (it.itc_inelg || []).reduce((a, x) => a + tx(x), 0); const il = j.intr_ltfee || {}; o.interest = tx(il.intr_details); o.lateFee = tx(il.ltfee_details); return o; }
  const nums = l => (l.match(/-?\d[\d,]*\.\d{2}/g) || []).map(num), find = re => lines.find(l => re.test(l)), tail = (re, from, n) => { const l = find(re); if (!l) return 0; const v = nums(l); return sum(v.slice(from, n)); };
  const pl = find(/(Period|Month)\s*[:\-]?\s*[A-Za-z]{3,9}/i), yr = find(/(Financial )?Year\s*[:\-]?\s*\d{4}-\d{2}/i); o.period = ((pl || '').match(/(?:Period|Month)\s*[:\-]?\s*([A-Za-z]+)/i) || [])[1] || ''; if (yr) o.period += ' ' + (yr.match(/\d{4}-\d{2}/) || [''])[0];
  const first = re => { const l = find(re); return l ? (nums(l)[0] || 0) : 0; };
  o.taxable = first(/\(a\)\s*Outward taxable supplies \(other than zero/i) + first(/\(b\)\s*Outward taxable supplies \(zero rated/i) + first(/\(c\)\s*Other outward supplies/i);
  o.rcm = first(/\(d\)\s*Inward supplies \(liable to reverse charge/i);
  o.itc = tail(/Net ITC available|\(C\)\s*Net ITC/i, 0, 4);
  o.inelig = tail(/\(1\)\s*As per section 17\(5\)|ITC reclaimed.*ineligible|Ineligible ITC under section 16\(4\)/i, 0, 4) + tail(/\(2\)\s*Others/i, 0, 0);
  const i51 = lines.findIndex(l => /5\.1\s*Interest and Late fee/i.test(l));
  if (i51 >= 0) for (let i = i51; i < Math.min(lines.length, i51 + 12); i++) { if (/^\s*(Interest)\b/i.test(lines[i])) o.interest += sum(nums(lines[i])); if (/^\s*Late fee/i.test(lines[i])) o.lateFee += sum(nums(lines[i])); }
  return o;
}
function parseAIS(lines) {
  const o = { tdsAmt: 0, tds: 0, sb: 0, td: 0, inactive: 0 }; let cur = '', sawDetail = { '194A': 0, SB: 0, TD: 0 }; const summ = { '194A': 0, SB: 0, TD: 0 };
  lines.forEach(l => { const code = /TDS-194A\b/.test(l) ? '194A' : /SFT-016\s*\(SB\)/.test(l) ? 'SB' : /SFT-016\s*\(TD\)/.test(l) ? 'TD' : /\b(TDS|TCS|SFT)-[0-9A-Z]+/.test(l) ? 'X' : null;
    if (code) { cur = code; if (code !== 'X') { const n = l.match(/\d[\d,]*(?:\.\d+)?/g); if (n) summ[code] += num(n[n.length - 1]); } return; }
    if (!cur || cur === 'X') return; const st = /\bInactive\b/i.test(l) ? 'I' : /\bActive\b/i.test(l) ? 'A' : null; if (!st) return;
    if (st === 'I') { o.inactive++; return; }
    const n = (l.replace(/\d{2}\/\d{2}\/\d{4}/g, ' ').replace(/Q[1-4]\([A-Za-z-]+\)/g, ' ').match(/\b\d[\d,]*(?:\.\d+)?\b/g) || []).map(num).filter(v => v !== 0 || true); if (!n.length) return; sawDetail[cur]++;
    if (cur === '194A') { const v = n.slice(-3); o.tdsAmt += v[0] || 0; o.tds += v.length >= 2 ? v[1] : 0; } else if (cur === 'SB') o.sb += n[n.length - 1]; else o.td += n[n.length - 1]; });
  if (!sawDetail['194A']) o.tdsAmt = summ['194A']; if (!sawDetail.SB) o.sb = summ.SB; if (!sawDetail.TD) o.td = summ.TD;
  return o;
}
function parseLoanSoa(lines) {
  const txt = lines.join('\n'), lastNum = re => { let v = 0; lines.forEach(l => { if (re.test(l)) { const n = l.match(/\d[\d,]*\.\d{2}/g); if (n) v = num(n[n.length - 1]); } }); return v; };
  let interest = 0; lines.forEach(l => { if (/interest (debit|charged|applied|collected|due)|int\.? ?(coll|debit|appl)|interest for the/i.test(l) && !/total/i.test(l)) { const n = l.match(/\d[\d,]*\.\d{2}/g); if (n) interest += num(n[0]); } });
  const tot = lastNum(/total interest|interest (paid|charged) (during|for the)/i);
  return { closing: lastNum(/principal outstanding|closing balance|outstanding balance|balance outstanding|\bpos\b|current balance/i), interest: r2(tot || interest), fee: lastNum(/processing (fee|charge)|documentation charge/i) + lastNum(/insurance (premium|charge)/i), acc: (txt.match(/(?:loan )?(?:account|a\/c)\s*(?:no|number)?\.?\s*[:\-]?\s*([0-9A-Z]{6,22})/i) || [])[1] || '' };
}
function parsePairs(rowsets) { // prior-year workbooks / ITR text: label + amount pairs mapped to heads
  const out = [];
  rowsets.forEach(rows => rows.forEach(r => { for (let i = 0; i < r.length; i++) { const lab = typeof r[i] === 'string' ? r[i].replace(/^(to|by)\s+/i, '').trim() : ''; if (lab.length < 3 || lab.length > 60 || /total|particular|^amount|^rs\.?$/i.test(lab)) continue;
    for (let j = i + 1; j < Math.min(r.length, i + 4); j++) { const v = typeof r[j] === 'number' ? r[j] : (/^[\d,().\- ]+$/.test(String(r[j]).trim()) && /\d/.test(String(r[j])) ? num(r[j]) : null); if (v != null && Math.abs(v) >= 1) { out.push({ label: lab, amt: Math.abs(v) }); break; } } } }));
  return out;
}
const PRIOR_RE = [['capital', /capital (a\/?c|account)|proprietor'?s? capital|partners'? capital|closing capital/i], ['closeStock', /closing stock|stock[- ]in[- ](hand|trade)|inventor/i], ['debtors', /sundry debtors|trade receivable/i], ['creditors', /sundry creditors|trade payable/i], ['sales', /^(sales|gross (receipts|turnover)|turnover|revenue from operations)/i], ['cash', /cash (in|on) hand|cash balance/i], ['bank', /bank balance|balance with bank/i], ['secured', /secured loan/i], ['unsecured', /unsecured loan/i], ['fa', /fixed assets|net block/i]];
function priorFromPairs(pairs) {
  const p = { heads: [] }; pairs.forEach(x => { const hit = PRIOR_RE.find(([k, re]) => re.test(x.label)); if (hit) { if (p[hit[0]] == null || hit[0] === 'capital') p[hit[0]] = x.amt; return; }
    const key = keyOf('indirect', x.label); if (key && key !== 'depBooks' || /expenses?$|charges$|welfare|conveyance|stationery|freight|packing|commission|advertis|licen/i.test(x.label)) if (!p.heads.some(h => h.label.toLowerCase() === x.label.toLowerCase())) p.heads.push({ label: x.label, amt: x.amt, key: key && key !== 'depBooks' ? key : undefined }); });
  return p;
}

/* ---------- Tally: ledger rows -> books ---------- */
const TGROUP = { 'sales accounts': 'sales', 'purchase accounts': 'purchases', 'direct expenses': 'direct', 'direct incomes': 'income', 'indirect expenses': 'indirect', 'indirect incomes': 'income', 'secured loans': 'secured', 'bank od a/c': 'secured', 'bank occ a/c': 'secured', 'unsecured loans': 'unsecured', 'loans (liability)': 'unsecured', 'sundry creditors': 'creditors', 'duties & taxes': 'duties', 'provisions': 'curLiab', 'current liabilities': 'curLiab', 'fixed assets': 'fa', 'investments': 'invest', 'stock-in-hand': 'stock', 'deposits (asset)': 'loansAdv', 'loans & advances (asset)': 'loansAdv', 'sundry debtors': 'debtors', 'cash-in-hand': 'cash', 'bank accounts': 'bank', 'current assets': 'loansAdv', 'capital account': 'capital', 'reserves & surplus': 'capital', 'suspense a/c': 'suspense', 'misc. expenses (asset)': 'loansAdv', 'branch / divisions': 'loansAdv' };
/* Ledgers under Capital Account that are the owner's own spending (LIC, health insurance, income tax paid, medical, property tax and the like) are drawings, never partners */
const PERSONAL_LED = /\b(lic|life insurance|health insurance|mediclaim|medical|income[- ]?tax|tax paid|property tax|house tax|school|tuition|college|donation|personal|household|insurance|premium|ppf|nps|sukanya|ulip|jewel|gold)\b/i;
function tallyToBooks(c, led, stock, plStock) { // led: [{name, parent, primary, open, close}] with Dr positive; stock: the stock items; plStock: opening and closing stock from Tally's Profit & Loss
  const y = { label: c.fy, lines: [], fa: [], cap: { open: 0, add: 0, draw: 0 }, partners: [] }, add = (sec, label, amt, key) => y.lines.push({ id: uid(), sec, label, amt: r2(amt), src: 'tally', key: key || keyOf(sec, label) });
  let cred = 0, deb = 0, duties = 0, depBooks = 0, n = 0, cashT = 0; const faL = [], capL = [], unm = [], part = statusOf(c) === 'partnership', tk = {}, stk = { has: false, open: 0, close: 0 }; let plL = null, diffL = null;
  const tg = s => TGROUP[String(s || '').toLowerCase().trim()], isPL = l => /^\s*profit\s*(&|and)\s*loss\s*a\/?c/i.test(l.name || ''), isDiff = l => /diff(erence)?\.?\s+in\s+opening/i.test(l.name || '');
  led.forEach(l => { if (isPL(l)) { plL = l; return; } /* Profit & Loss A/c: its closing balance already holds this year's profit and the stock change, so it is never added; only its opening balance (surplus brought forward) goes to capital */
    if (isDiff(l)) { diffL = l; return; } /* Tally's own "Difference in opening balances" is a balancing entry, not a ledger of the books: it is reported, never posted */
    const g = tg(l.grp) || tg(l.parent) || tg(l.primary), cl = +l.close || 0, op = +l.open || 0; if (!g) { if (cl || op) unm.push(l); return; } if (!cl && !op) return; n++;
    switch (g) {
      case 'sales': if (cl) add('sales', l.name, -cl); break; case 'income': if (cl) add('income', l.name, -cl); break;
      case 'purchases': if (cl) add('purchases', l.name, cl); break; case 'direct': if (cl) add('direct', l.name, cl); break;
      case 'indirect': if (/deprec/i.test(l.name)) depBooks += cl; else if (cl) add('indirect', l.name, cl); break;
      case 'secured': case 'unsecured': case 'curLiab': if (cl) add(g, l.name, -cl); break;
      case 'creditors': cred += -cl; break; case 'debtors': deb += cl; break; case 'duties': duties += -cl; break;
      case 'fa': faL.push(l); break; case 'capital': capL.push(l); break;
      case 'stock': stk.has = true; stk.open += op; stk.close += cl; break;
      case 'cash': cashT += cl; if (cl) add('cash', l.name, cl); break;
      case 'bank': if (cl < 0) add('secured', l.name + ' (overdrawn)', -cl); else if (cl) add('bank', l.name, cl); break;
      case 'suspense': if (cl > 0) add('loansAdv', 'Suspense A/c', cl); else if (cl) add('curLiab', 'Suspense A/c', -cl); break;
      default: if (cl) add(g, l.name, cl);
    } });
  /* Stock. A typed stock ledger can hide the real stock: Tally's own Profit & Loss works from the stock items. Tally's Profit & Loss figures come first, then the stock items, and the ledger only when nothing else exists; every figure found is kept for Checks and the Trail. */
  { const q = (o, c2) => (o && (o.open || o.close)) ? { open: r2(o.open), close: r2(o.close) } : null, lg = stk.has ? q(stk) : null, it = q(stock), pl = q(plStock), all = [lg, it, pl].filter(Boolean);
    const use = pl ? ["Tally's Profit & Loss", pl] : it ? ['the stock items', it] : lg ? ['the stock ledger', lg] : null;
    tk.stock = { ledger: lg, items: it, pl, used: use ? use[0] : '', differ: all.some(a => all.some(b => Math.abs(a.open - b.open) > 1 || Math.abs(a.close - b.close) > 1)) };
    if (use) { if (use[1].open) y.lines.push({ id: uid(), sec: 'openStock', key: 'openStock', label: 'Opening Stock', amt: use[1].open, src: 'tally' }); if (use[1].close) y.lines.push({ id: uid(), sec: 'closeStock', key: 'closeStock', label: 'Closing Stock', amt: use[1].close, src: 'tally' }); } }
  if (cred) add(cred > 0 ? 'curLiab' : 'loansAdv', cred > 0 ? 'Sundry Creditors' : 'Advances to Suppliers', Math.abs(cred), cred > 0 ? 'creditors' : undefined);
  if (deb) add(deb > 0 ? 'debtors' : 'curLiab', deb > 0 ? 'Sundry Debtors' : 'Advances from Customers', Math.abs(deb), deb > 0 ? 'debtors' : undefined);
  if (duties) add(duties > 0 ? 'curLiab' : 'loansAdv', duties > 0 ? 'Duties & Taxes (GST / TDS Payable)' : 'GST Input / Receivable', Math.abs(duties), duties > 0 ? 'gstPay' : 'ecrl');
  const guess = nm => { const m = [[/comput|software|laptop|printer/i, 2], [/furnitur|fitting|fixture|interior|air ?cond|\bac\b/i, 1], [/lorry|truck|tipper|bus\b|goods vehicle/i, 4], [/car\b|vehicle|bike|scooter|motor/i, 3], [/land|site\b|plot/i, 9], [/building|shed|godown|factory/i, 5], [/goodwill|trademark|patent/i, 8]].find(x => x[0].test(nm)); return DEP_BLOCKS[m ? m[1] : 0][1]; };
  const exp = faL.map(l => (+l.open || 0) * guess(l.name) / 100), es = sum(exp) || 1; let acc = 0;
  faL.forEach((l, i) => { const op = +l.open || 0, cl = +l.close || 0, rate = guess(l.name), b = { name: l.name, rate, open: op, add1: 0, add2: 0, del: 0 };
    if (depBooks > 0) { const d = i === faL.length - 1 ? r2(depBooks - acc) : R(depBooks * exp[i] / es); acc += d; b.manualDep = d; const mv = r2(cl + d - op); if (mv >= 0) b.add1 = mv; else b.del = -mv; }
    else { const mv = r2(cl - op); if (mv >= 0) b.add1 = mv; else b.del = -mv; }
    y.fa.push(b); });
  if (faL.length && !depBooks) y.depNote = 'No depreciation ledger was found in Tally; depreciation is computed by the WDV schedule on the imported balances.';
  if (part) { const real = capL.filter(l => !PERSONAL_LED.test(l.name)), pers = real.length ? capL.filter(l => PERSONAL_LED.test(l.name)) : [], names = {};
    (real.length ? real : capL).forEach(l => { const nm = l.name.replace(/\b(capital|current|drawings?|a\/?c|account)\b/gi, '').replace(/[-–()]/g, ' ').replace(/\s+/g, ' ').trim() || l.name; const p = names[nm] = names[nm] || { name: nm, ratio: 0, fixed: 0, curOpen: 0, add: 0, draw: 0, intRate: 0, rem: 0 };
      if (/drawing/i.test(l.name)) p.draw += Math.max(0, +l.close || 0); else if (/current/i.test(l.name)) { p.curOpen += -(+l.open || 0); const mv = -(+l.close || 0) + (+l.open || 0); if (mv >= 0) p.add += mv; else p.draw += -mv; } else { p.fixed += -(+l.close || 0); } });
    y.partners = Object.values(names); const k = y.partners.length || 1; let sr = 0; y.partners.forEach((p, i) => { p.ratio = i === k - 1 ? r2(100 - sr) : r2(100 / k); sr = r2(sr + p.ratio); }); /* the shares add up to exactly 100%: the last partner takes the balance */
    pers.forEach(l => { const nl = l.name.toLowerCase(), who = y.partners.find(p => p.name.toLowerCase().split(/\s+/).some(w => w.length >= 3 && nl.includes(w))) || y.partners[0], op = +l.open || 0, cl = +l.close || 0, mv = -cl + op; who.curOpen += -op; if (mv >= 0) who.add += mv; else who.draw += -mv; (tk.personal = tk.personal || []).push({ name: l.name, amt: r2(cl), to: who.name }); }); }
  else capL.forEach(l => { const op = -(+l.open || 0), cl = -(+l.close || 0), mv = cl - op; y.cap.open += op; if (mv >= 0) y.cap.add += mv; else y.cap.draw += -mv; }); // opening + introduced - drawings always equals the Tally closing balance
  /* surplus brought forward (opening balance of Profit & Loss A/c, credit positive) belongs to capital */
  const sb = plL ? r2(-(+plL.open || 0)) : 0; tk.pl = plL ? { open: sb, close: r2(-(+plL.close || 0)) } : null;
  if (sb) { if (part && y.partners.length) { let acc = 0; y.partners.forEach((p, i) => { const v = i === y.partners.length - 1 ? r2(sb - acc) : r2(sb * p.ratio / 100); acc = r2(acc + v); p.curOpen = r2(p.curOpen + v); }); tk.sbShared = y.partners.length; } else y.cap.open = r2(y.cap.open + sb); }
  /* nothing may hide a difference: compare the books worked out with Tally's own figures */
  let r = null; try { r = compute(y, c); } catch (e) { }
  tk.cashTally = r2(cashT); tk.unmapped = unm.length ? { n: unm.length, net: r2(sum(unm.map(l => +l.close || 0))), names: unm.slice(0, 6).map(l => l.name) } : null;
  tk.diffOpen = diffL ? { amt: r2(Math.abs(+diffL.open || +diffL.close || 0)), side: (+diffL.open || +diffL.close || 0) < 0 ? 'Cr' : 'Dr' } : null;
  if (r) { tk.np = r.np; tk.diff = r.diff; tk.cashNeeded = r2(cashT + r.diff); if (plL) tk.plMove = r2(tk.pl.close - (sb + r.np)); }
  y.tallyChk = tk;
  return { y, n };
}
/* what was read from Tally and how it was used, for the Trail sheet of the Excel file */
function tallyNotes(y) {
  const tk = y && y.tallyChk; if (!tk) return []; const I = v => inr(v, 1), fs = o => o ? 'opening ' + I(o.open) + ', closing ' + I(o.close) : 'none found', st = tk.stock, out = [];
  if (st && (st.ledger || st.items || st.pl)) out.push(['Stock read from Tally', 'Stock ledger: ' + fs(st.ledger) + '; stock items: ' + fs(st.items) + '; Tally\'s Profit & Loss: ' + fs(st.pl) + '. Used: ' + st.used + (st.differ ? ' (the figures differ)' : '')]);
  if (tk.pl) out.push(['Surplus brought forward (opening of Profit & Loss A/c)', I(tk.pl.open) + ' taken to capital; the closing balance of ' + I(tk.pl.close) + ' already holds this year\'s profit and is not added']);
  if (tk.cashTally != null) out.push(['Cash in hand as per Tally cash ledgers', I(tk.cashTally)]);
  if (tk.diffOpen && tk.diffOpen.amt >= 1) out.push(['Tally\'s difference in opening balances', I(tk.diffOpen.amt) + ' ' + tk.diffOpen.side + ' (not posted)']);
  if (tk.personal && tk.personal.length) out.push(['Personal ledgers taken as drawings', tk.personal.map(p => p.name + ' ' + I(p.amt)).join('; ')]);
  if (tk.unmapped) out.push(['Ledgers not read (group not mapped)', tk.unmapped.names.join(', ') + '; net ' + I(tk.unmapped.net)]);
  return out;
}
function parseTallyExport(text) { // pipe file written by the TDL: L|name|parent|primary|open|Dr/Cr|close|Dr/Cr and S|open|close
  const led = []; let stock = { open: 0, close: 0 }, co = '';
  text.split(/\r?\n/).forEach(ln => { const p = ln.split('|'); if (p[0] === 'C') co = p[1] || ''; else if (p[0] === 'S') { stock.open += Math.abs(num(p[1])); stock.close += Math.abs(num(p[2])); }
    else if (p[0] === 'L' && p.length >= 8) led.push({ name: p[1], parent: p[2], primary: p[3], grp: p[8] || '', open: Math.abs(num(p[4])) * (/cr/i.test(p[5]) ? -1 : 1), close: Math.abs(num(p[6])) * (/cr/i.test(p[7]) ? -1 : 1) }); });
  return { led, stock, co };
}
/* ---------- TallyPrime through Desk ----------
   GET /api/ping, POST /api/tally, optional X-Tally-Port; Fin Desk only reads. */
function bridgeCfg() { let u, p; try { u = localStorage.getItem('finsuite.bridge'); p = localStorage.getItem('finsuite.tallyPort'); } catch (e) { } return { url: (u || 'http://127.0.0.1:9190').trim().replace(/\/+$/, ''), port: String(parseInt(p, 10) || 9000) }; }
// every call has a time limit, so a busy TallyPrime can never hang the app
async function tFetch(url, opt, ms) { const ac = new AbortController(), tm = setTimeout(() => ac.abort(), ms); try { return await fetch(url, Object.assign({ signal: ac.signal }, opt)); } catch (e) { throw new Error(e.name === 'AbortError' ? 'TallyPrime did not answer in ' + Math.round(ms / 1000) + ' seconds (it may be busy or showing a message; check its window and try again)' : e.message); } finally { clearTimeout(tm); } }
async function tallyPost(xml, port, ms) { const b = bridgeCfg(), h = { 'Content-Type': 'application/xml' }, tp = String(port || b.port); if (tp !== '9000') h['X-Tally-Port'] = tp; const r = await tFetch(b.url + '/api/tally', { method: 'POST', headers: h, body: xml }, ms || 8000); if (!r.ok) throw new Error('bridge answered HTTP ' + r.status); return r.text(); }
const T_COS_XML = '<ENVELOPE><HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Collection</TYPE><ID>FSCompanies</ID></HEADER><BODY><DESC><STATICVARIABLES><SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT></STATICVARIABLES><TDL><TDLMESSAGE><COLLECTION NAME="FSCompanies" ISMODIFY="No"><TYPE>Company</TYPE><FETCH>Name</FETCH></COLLECTION></TDLMESSAGE></TDL></DESC></BODY></ENVELOPE>';
const T_CUR_XML = '<ENVELOPE><HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Function</TYPE><ID>$$String</ID></HEADER><BODY><DESC><FUNCPARAMLIST><PARAM>##SVCurrentCompany</PARAM></FUNCPARAMLIST></DESC></BODY></ENVELOPE>';
async function bridgeCheck() { // is the bridge up, and which companies are open in TallyPrime (ports 9000-9003 plus the saved one)
  const b = bridgeCfg(), out = { ping: false, cos: [] }; try { out.ping = (await tFetch(b.url + '/api/ping', { cache: 'no-store' }, 4000)).ok; } catch (e) { } if (!out.ping) return out;
  for (const p of [...new Set([b.port, '9000', '9001', '9002', '9003'])]) { try { const doc = new DOMParser().parseFromString((await tallyPost(T_COS_XML, p)).replace(/&#\d+;/g, ' '), 'text/xml'); let cur = ''; try { cur = ((await tallyPost(T_CUR_XML, p)).match(/<RESULT[^>]*>([^<]*)<\/RESULT>/) || [])[1] || ''; } catch (e) { }
      [...doc.getElementsByTagName('COMPANY')].forEach(e => { const n = e.getAttribute('NAME') || ((e.getElementsByTagName('NAME')[0] || {}).textContent || '').trim(); if (n && !out.cos.some(x => x.name === n && x.port === p)) out.cos.push({ port: p, name: n, cur: n === cur.trim() }); }); } catch (e) { if (p === b.port && !out.cos.length) out.err = e.message; } }
  return out; }
/* Opening and closing stock as Tally's own Profit & Loss shows them (the report lists DSPACCNAME, then PLAMT with PLSUBAMT or BSMAINAMT); null when the report has no stock lines */
function parsePLStock(text) {
  const doc = new DOMParser().parseFromString(String(text).replace(/&#\d+;/g, ' '), 'text/xml'), env = doc.documentElement, out = { open: 0, close: 0 }; let nm = '', hit = 0;
  const v = el => { const g = t => { const n = el.getElementsByTagName(t)[0]; return n ? Math.abs(num(n.textContent)) : 0; }; return g('PLSUBAMT') || g('BSMAINAMT'); };
  [...(env ? env.children : [])].forEach(n => { const t = n.tagName.toUpperCase();
    if (t === 'DSPACCNAME') { const d = n.getElementsByTagName('DSPDISPNAME')[0]; nm = d ? d.textContent.trim() : ''; }
    else if (t === 'PLAMT') { if (/^opening stock$/i.test(nm)) { out.open = v(n); hit = 1; } else if (/^closing stock$/i.test(nm)) { out.close = v(n); hit = 1; } nm = ''; } });
  return hit ? out : null;
}
// Ledger balances are read in small steps (groups first, then one primary group at a time, each with its own time limit):
// one request for every ledger at once can freeze TallyPrime on a large company. TallyPrime applies the period only when the dates are sent as TYPE="Date".
async function tallyFetch(c, co) {
  const [f, t] = fyRange(c.fy), MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], d = s => { const p = s.split('-'); return p[2] + '-' + MON[+p[1] - 1] + '-' + p[0]; }, xe = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const req = (id, coll) => '<ENVELOPE><HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Collection</TYPE><ID>' + id + '</ID></HEADER><BODY><DESC><STATICVARIABLES><SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT><SVFROMDATE TYPE="Date">' + d(f) + '</SVFROMDATE><SVTODATE TYPE="Date">' + d(t) + '</SVTODATE>' + (co && co.name ? '<SVCURRENTCOMPANY>' + xe(co.name) + '</SVCURRENTCOMPANY>' : '') + '</STATICVARIABLES><TDL><TDLMESSAGE>' + coll + '</TDLMESSAGE></TDL></DESC></BODY></ENVELOPE>';
  const call = async (id, coll) => new DOMParser().parseFromString((await tallyPost(req(id, coll), co && co.port, 60000)).replace(/&#\d+;/g, ' '), 'text/xml');
  const tx = (el, tag) => { const n = el.getElementsByTagName(tag)[0]; return n ? n.textContent.trim() : ''; }, amt = s => -num(s); // Tally XML: debit balances are negative
  const gx = await call('FSGroups', '<COLLECTION NAME="FSGroups" ISMODIFY="No"><TYPE>Group</TYPE><NATIVEMETHOD>Name</NATIVEMETHOD><NATIVEMETHOD>Parent</NATIVEMETHOD></COLLECTION>'), par = {};
  [...gx.getElementsByTagName('GROUP')].forEach(e => { const n = e.getAttribute('NAME') || tx(e, 'NAME'); if (n) par[n] = tx(e, 'PARENT'); });
  const top = g => !par[g] || /^\W*Primary$/.test(par[g]), prim = g => { let cur = g, i = 0; while (cur in par && !top(cur) && i++ < 30) cur = par[cur]; return cur; }, near = g => { let cur = g, i = 0; while (cur && i++ < 30) { if (TGROUP[cur.toLowerCase().trim()]) return cur; if (!(cur in par) || top(cur)) break; cur = par[cur]; } return ''; }, tops = Object.keys(par).filter(top).sort();
  if (!tops.length) throw new Error('TallyPrime returned no groups; check that the right company is open');
  const led = [];
  for (const pg of tops) { const x = await call('FSLed', '<COLLECTION NAME="FSLed" ISMODIFY="No"><TYPE>Ledger</TYPE><CHILDOF>' + xe(pg) + '</CHILDOF><BELONGSTO>Yes</BELONGSTO><NATIVEMETHOD>Name</NATIVEMETHOD><NATIVEMETHOD>Parent</NATIVEMETHOD><NATIVEMETHOD>OpeningBalance</NATIVEMETHOD><NATIVEMETHOD>ClosingBalance</NATIVEMETHOD></COLLECTION>');
    [...x.getElementsByTagName('LEDGER')].forEach(e => { const parent = tx(e, 'PARENT'); if (!(e.getAttribute('NAME') || tx(e, 'NAME'))) return; led.push({ name: e.getAttribute('NAME') || tx(e, 'NAME'), parent, grp: near(parent), primary: parent ? prim(parent) : pg, open: amt(tx(e, 'OPENINGBALANCE')), close: amt(tx(e, 'CLOSINGBALANCE')) }); }); }
  // Ledgers that sit directly under Primary (Profit & Loss A/c, Difference in opening balances) are inside no group, so the group-by-group read never sees them: read them by name in one small request
  try { const x = await call('FSPrim', '<COLLECTION NAME="FSPrim" ISMODIFY="No"><TYPE>Ledger</TYPE><FILTERS>FSPrimF</FILTERS><NATIVEMETHOD>Name</NATIVEMETHOD><NATIVEMETHOD>Parent</NATIVEMETHOD><NATIVEMETHOD>OpeningBalance</NATIVEMETHOD><NATIVEMETHOD>ClosingBalance</NATIVEMETHOD></COLLECTION><SYSTEM TYPE="Formulae" NAME="FSPrimF">$Name = "Profit &amp; Loss A/c" OR $Name = "Difference in Opening Balances" OR $Name = "Diff. in Opening Balances"</SYSTEM>');
    [...x.getElementsByTagName('LEDGER')].forEach(e => { const nm = e.getAttribute('NAME') || tx(e, 'NAME'); if (!nm || led.some(l => l.name === nm)) return; led.push({ name: nm, parent: tx(e, 'PARENT'), grp: '', primary: 'Primary', open: amt(tx(e, 'OPENINGBALANCE')), close: amt(tx(e, 'CLOSINGBALANCE')) }); }); } catch (e) { }
  let stock = { open: 0, close: 0 }; try { const s = await call('FSStock', '<COLLECTION NAME="FSStock" ISMODIFY="No"><TYPE>Stock Item</TYPE><NATIVEMETHOD>Name</NATIVEMETHOD><NATIVEMETHOD>OpeningValue</NATIVEMETHOD><NATIVEMETHOD>ClosingValue</NATIVEMETHOD></COLLECTION>'); [...s.getElementsByTagName('STOCKITEM')].forEach(e => { stock.open += Math.abs(num(tx(e, 'OPENINGVALUE'))); stock.close += Math.abs(num(tx(e, 'CLOSINGVALUE'))); }); } catch (e) { }
  // Tally's own Profit & Loss shows the opening and closing stock it works with (the stock items); one small report request, with its own time limit
  let plStock = null; try { plStock = parsePLStock(await tallyPost('<ENVELOPE><HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Data</TYPE><ID>Profit and Loss</ID></HEADER><BODY><DESC><STATICVARIABLES><SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT><SVFROMDATE TYPE="Date">' + d(f) + '</SVFROMDATE><SVTODATE TYPE="Date">' + d(t) + '</SVTODATE>' + (co && co.name ? '<SVCURRENTCOMPANY>' + xe(co.name) + '</SVCURRENTCOMPANY>' : '') + '<EXPLODEFLAG>No</EXPLODEFLAG></STATICVARIABLES></DESC></BODY></ENVELOPE>', co && co.port, 60000)); } catch (e) { }
  // warn when TallyPrime itself is set to a different period from this client's financial year
  let warn = ''; try { const ask = async v => ((await tallyPost(T_CUR_XML.replace('##SVCurrentCompany', v), co && co.port)).match(/<RESULT[^>]*>([^<]*)<\/RESULT>/) || [])[1] || '', nz = s => { const m = String(s).trim().match(/^(\d{1,2})-([A-Za-z]{3})[a-z]*-(\d{2,4})$/); return m ? +m[1] + '-' + m[2].toLowerCase() + '-' + m[3].slice(-2) : ''; }, pf = (await ask('##SVFromDate')).trim(), pt = (await ask('##SVToDate')).trim();
    if (nz(pf) && nz(pt) && (nz(pf) !== nz(d(f)) || nz(pt) !== nz(d(t)))) warn = 'Check the period: TallyPrime is set to ' + pf + ' to ' + pt + ', but this client is F.Y. ' + c.fy + '. The figures were read for ' + d(f) + ' to ' + d(t) + '.'; } catch (e) { }
  return { led, stock, plStock, period: d(f) + ' to ' + d(t), company: co && co.name || '', warn };
}

/* ---------- one file in -> a document card (or bank statement) ---------- */
async function ingestFile(c, f, log) {
  const name = f.name.split(/[\\/]/).pop(), ext = (name.match(/\.([a-z0-9]+)$/i) || [, ''])[1].toLowerCase();
  if (/^~\$/.test(name) || ['jpeg', 'jpg', 'png', 'lnk', 'tsf', '1800', '001', 'log', 'rar', 'docx', 'doc'].includes(ext)) { log.push({ name, note: 'skipped (not a readable data file)' }); return; }
  const u8 = await readBuf(f);
  if (ext === 'zip') { let inner; try { inner = unzip(u8); } catch (e) { log.push({ name, note: 'could not open ZIP' }); return; } for (const x of inner) await ingestFile(c, x, log); return; }
  const addDoc = (type, title, fields, extra) => { c.docs = (c.docs || []).filter(d => !(d.name === name && d.type === type)); c.docs.push(Object.assign({ id: uid(), name, type, title, fields }, extra || {})); log.push({ name, note: title }); };
  const addBank = res => { const b = finishBank(name, res, c); c.bank = (c.bank || []).filter(x => x.name !== name); c.bank.push(b); log.push({ name, note: 'Bank statement - ' + b.txns.length + ' transactions' + (b.outOfFy ? ' (' + b.outOfFy + ' outside FY ' + c.fy + ' ignored)' : '') }); };
  let lines = null, rows = null, text = '';
  try {
    if (ext === 'pdf') { lines = await pdfLines(u8); text = lines.join('\n'); }
    else if (ext === 'csv') { text = bufText(u8); rows = csvRows(text); lines = rows.map(r => r.join(' ')); }
    else if (ext === 'txt' || ext === 'tdlout') { text = bufText(u8); lines = text.split(/\r?\n/); }
    else if (ext === 'xlsx' || ext === 'xls') { const sh = sheetRows(u8); rows = sh[0] ? sh[0].rows : []; lines = [].concat(...sh.map(s => s.rows.map(r => r.join(' ')))); text = lines.join('\n'); f._sheets = sh; }
    else if (ext === 'json' || ext === 'xml') text = bufText(u8);
    else { log.push({ name, note: 'skipped (unsupported type .' + ext + ')' }); return; }
  } catch (e) { log.push({ name, note: 'could not read: ' + (e.message || e) }); return; }
  if (ext === 'json') { let j; try { j = JSON.parse(text); } catch (e) { log.push({ name, note: /_AIS_/i.test(name) ? 'AIS JSON from the portal is encrypted and cannot be read offline - upload the AIS PDF instead' : 'not valid JSON' }); return; }
    if (j.sup_details || j.itc_elg) { const o = parse3B(null, j); addDoc('gstr3b', 'GSTR-3B ' + o.period, [F('period', 'Return period', o.period, 't'), F('taxable', 'Outward supplies (taxable value)', o.taxable), F('rcm', 'Inward supplies under RCM', o.rcm), F('itc', 'Net ITC availed', o.itc), F('inelig', 'Ineligible / written-off ITC', o.inelig), F('interest', 'Interest (Table 5.1)', o.interest), F('lateFee', 'Late fee (Table 5.1)', o.lateFee)]); }
    else if (j.finsuite && j.client) log.push({ name, note: 'Fin Desk backup - use Restore on the Setup tab' }); else log.push({ name, note: 'JSON not recognised' }); return; }
  if (/^C\|.*\n?/.test(text) && /\nL\|/.test(text)) { const t = parseTallyExport(text); addDoc('tally', 'Tally export - ' + t.led.length + ' ledgers' + (t.co ? ' (' + t.co + ')' : ''), [F('n', 'Ledgers read', t.led.length, 't')], { led: t.led, stock: t.stock }); return; }
  const head = lines.slice(0, 40).join(' ');
  if (/Electronic Cash Ledger/i.test(head) || /Electronic Credit Ledger/i.test(head)) { const cash = /Electronic Cash Ledger/i.test(head), o = parseCashLedger(ext === 'csv' ? rows.map(r => r.join(' , ')) : lines);
    if (ext === 'csv') { const tr = rows.find(r => r.some(x => /^To$/i.test(x))); if (tr) o.to = tr[tr.findIndex(x => /^To$/i.test(x)) + 1] || o.to; const cr = rows.filter(r => r.some(x => /closing balance/i.test(x))); o.closing = sum(cr.map(r => { const v = r.filter(x => /^-?[\d,.]+$/.test(x)); return v.length ? num(v[v.length - 1]) : 0; })); }
    addDoc(cash ? 'cashLedger' : 'creditLedger', (cash ? 'Electronic Cash Ledger' : 'Electronic Credit Ledger') + (o.to ? ' - up to ' + o.to : ''), [F('to', 'Period ends on', o.to, 't'), F('closing', 'Closing balance (all heads)', o.closing), F('gstin', 'GSTIN', o.gstin, 't')], { gstin: o.gstin, legal: o.name }); return; }
  if (/Challan History|\bCPIN\b/i.test(text) && /\b\d{14}\b/.test(text)) { const o = parseChallans(lines.join(' ')); addDoc('challan', 'GST Challan History - ' + o.count + ' paid', [F('paid', 'Total paid (deposit date present)', o.paid), F('count', 'Paid challans', o.count, 't'), F('ignored', 'Unpaid / expired CPINs ignored', o.ignored, 't')], { rows: o.rows }); return; }
  if (/GSTR-?3B/i.test(head)) { const o = parse3B(lines); addDoc('gstr3b', 'GSTR-3B ' + o.period, [F('period', 'Return period', o.period, 't'), F('taxable', 'Outward supplies (taxable value)', o.taxable), F('rcm', 'Inward supplies under RCM', o.rcm), F('itc', 'Net ITC availed', o.itc), F('inelig', 'Ineligible / written-off ITC', o.inelig), F('interest', 'Interest (Table 5.1)', o.interest), F('lateFee', 'Late fee (Table 5.1)', o.lateFee)]); return; }
  if (/Annual Information Statement|Form 26AS|SFT-016|TDS-194A/i.test(text)) { const o = parseAIS(lines), fdInt = Math.max(o.tdsAmt, o.td);
    addDoc('ais', 'AIS / 26AS', [F('fdInt', 'FD interest (higher of TDS-194A and SFT-016 TD)', fdInt), F('sbInt', 'SB interest - SFT-016 (SB)', o.sb), F('tds', 'TDS deducted u/s 194A', o.tds), F('inactive', 'Inactive rows ignored', o.inactive, 't')]); return; }
  if (/INDIAN INCOME TAX RETURN|ITR-[1-7]|Acknowledgement Number|Computation of (Total )?Income/i.test(head)) { const pr = priorFromPairs(parsePairs([lines.map(l => { const m = l.match(/^(.*?)[\s:]+([\d,]+(?:\.\d+)?)\s*$/); return m ? [m[1], m[2]] : [l]; })]));
    addDoc('prior', 'Prior-year return / computation (closing balances and head names only)', priorFields(pr), { prior: pr }); return; }
  /* the heading (up to the column names, or the first dated entry) says what the paper is: an EMI or loan among the entries of a bank statement does not make it a loan statement */
  const cut = lines.findIndex(l => /\bdate\b/i.test(l) && /descr|narrat|particular|remark|details|transaction|principal/i.test(l) || /^\s*(?:\d{1,4}\s+)?\d{1,2}[\/\-. ](?:\d{1,2}|[a-z]{3,9})[\/\-. ,]+\d{2,4}\b/i.test(l)), top = cut < 0 ? head : lines.slice(0, Math.min(40, cut + 1)).join(' ').replace(/\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4}.*$/, x => cut >= 0 && !/\bdate\b/i.test(lines[cut]) ? '' : x);
  if (/statement of account|loan account|repayment schedule|loan statement/i.test(top) && /\bloans?\b|\bemi\b|principal/i.test(top) && !/savings|current account/i.test(top)) { const o = parseLoanSoa(lines); addDoc('loanSoa', 'Loan statement' + (o.acc ? ' - ' + o.acc : ''), [F('closing', 'Closing principal outstanding', o.closing), F('interest', 'Interest charged in the year', o.interest), F('fee', 'Processing / insurance charges', o.fee)]); return; }
  let bank = rows ? bankFromRows(rows) : null; if (!bank && f._sheets) for (const s of f._sheets) { bank = bankFromRows(s.rows); if (bank) break; }
  if (!bank && lines && (ext === 'pdf' || ext === 'txt')) bank = bankFromLines(lines);
  if (bank && bank.txns.length >= 3) { addBank(bank); return; }
  if (f._sheets) { const pairs = parsePairs(f._sheets.map(s => s.rows)), pr = priorFromPairs(pairs); if (pairs.length >= 6 && (pr.capital != null || pr.heads.length >= 3)) { addDoc('prior', 'Prior-year financials workbook - ' + pr.heads.length + ' expense heads', priorFields(pr), { prior: pr }); return; } }
  log.push({ name, note: 'not recognised - no figures taken' });
}
const priorFields = pr => [F('capital', 'Closing capital (last Balance Sheet)', pr.capital || 0), F('closeStock', 'Closing stock', pr.closeStock || 0), F('debtors', 'Sundry debtors', pr.debtors || 0), F('creditors', 'Sundry creditors', pr.creditors || 0), F('sales', 'Turnover / receipts', pr.sales || 0), F('heads', 'Expense heads found', pr.heads.map(h => h.label).join(', ') || '-', 't')];
function postDoc(c, d) {
  const v = k => num(fld(d, k));
  switch (d.type) {
    case 'cashLedger': post(c, 'ecl', v('closing'), 'doc'); return 'Electronic Cash Ledger ' + inr(v('closing')) + ' taken to Loans & Advances.';
    case 'creditLedger': post(c, 'ecrl', v('closing'), 'doc'); return 'Electronic Credit Ledger ' + inr(v('closing')) + ' taken to Loans & Advances.';
    case 'challan': return 'Challans are a cross-check only: ' + fld(d, 'count') + ' paid, total ' + inr(v('paid')) + '; ' + fld(d, 'ignored') + ' ignored.';
    case 'gstr3b': { const all = c.docs.filter(x => x.type === 'gstr3b'), S = k => sum(all.map(x => num(fld(x, k)))); post(c, 'sales', S('taxable'), 'doc'); if (S('inelig')) post(c, 'itcWO', S('inelig'), 'doc'); if (S('interest') + S('lateFee')) post(c, 'gstFee', S('interest') + S('lateFee'), 'doc');
      return all.length + ' GSTR-3B return(s) posted together: turnover ' + inr(S('taxable')) + ', ineligible ITC ' + inr(S('inelig')) + ', late fee and interest ' + inr(S('interest') + S('lateFee')) + '.'; }
    case 'ais': if (v('fdInt')) post(c, 'fdInt', v('fdInt'), 'doc'); if (v('sbInt')) post(c, 'sbInt', v('sbInt'), 'doc'); if (v('tds')) post(c, 'tds', v('tds'), 'doc'); return 'Interest income and TDS receivable posted from AIS.';
    case 'loanSoa': if (v('closing')) postLine(c, 'soa_' + d.id, 'secured', 'Loan - ' + d.name.replace(/\.[a-z]+$/i, ''), v('closing'), 'bank'); if (v('interest')) post(c, 'intLoan', sum(c.docs.filter(x => x.type === 'loanSoa').map(x => num(fld(x, 'interest')))), 'bank'); if (v('fee')) post(c, 'procFee', v('fee'), 'bank'); return 'Loan balance, interest and charges posted.';
    case 'prior': c.prior = { capital: v('capital') || null, closeStock: v('closeStock') || null };
      if (c.mode === 'synth') { if (v('capital')) { c.synth.ov.capOpen = v('capital'); c.synth.srcOv.capOpen = 'prior'; } if (v('closeStock')) { c.synth.ov.openStock = v('closeStock'); c.synth.srcOv.openStock = 'prior'; } if (d.prior && d.prior.heads.length >= 3) c.synth.priorHeads = d.prior.heads; if (!c.synth.a.sales && v('sales')) c.synth.a.sales = v('sales'); }
      else { if (v('capital') && !c.base.partners.length) c.base.cap.open = v('capital'); if (v('closeStock')) postLine(c, 'openStock', 'openStock', 'Opening Stock', v('closeStock'), 'prior'); }
      return 'Opening capital and opening stock carried forward; prior-year expense heads adopted as the head structure.';
    case 'tally': { const t = tallyToBooks(c, d.led, d.stock, d.plStock); c.mode = 'manual'; c.base = t.y; c.baseKind = 'Actual'; return t.n + ' ledgers mapped into the books (books mode).' + (t.y.tallyChk && t.y.tallyChk.stock && t.y.tallyChk.stock.differ ? ' The stock figures in Tally differ; see Checks.' : '') + (t.y.tallyChk && t.y.tallyChk.unmapped ? ' ' + t.y.tallyChk.unmapped.n + ' ledger(s) were not read; see Checks.' : ''); }
  }
  return '';
}
