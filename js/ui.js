/* FinSuite UI: state, shell, Setup, Data Intake, Financials, Audit */
'use strict';
const LS = 'finsuite.v1';
let DB = { clients: [], cur: null }, B = null, UI = { tab: 'home', fin: 'stmt', cma: 'assum', yr: 0, unit: 'r', msg: '', log: [], page: 0, catF: '' };
const C = () => DB.clients.find(c => c.id === DB.cur);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[m]);
const fmt = x => { if (x == null || isNaN(x)) return ''; if (UI.unit === 'l' && UI.tab !== 'fin') return (x / 1e5).toFixed(2); const v = Math.round(x); return v === 0 ? '-' : inr(v); };
const rs = x => 'Rs. ' + inr(Math.round(x || 0));
const partEnd = (c, m) => { const y0 = parseInt(c.fy, 10) + 1, mo = (3 + m) % 12 || 12, yr = y0 + (m > 9 ? 1 : 0), dd = new Date(yr, mo, 0).getDate(); return dd + '.' + String(mo).padStart(2, '0') + '.' + yr; };
const yEnd = y => '31.03.' + (parseInt(y.label, 10) + 1);
function newClient(o) {
  return Object.assign({ id: uid(), name: 'New Client', address: '', pan: '', gstin: '', activity: '', fy: '2025-26', baseKind: 'Estimated', mode: 'synth', statusHint: 'proprietorship',
    synth: { a: { sales: 0, fixedAssets: 0, rentAdv: 0, fd: 0, depMonths: 10 }, ov: {}, srcOv: {}, extra: [], partners: [] }, base: { lines: [], fa: [], cap: { open: 0, add: 0, draw: 0 }, partners: [] },
    loans: [], assum: { years: 5, prov: false, g: 10, growth: [], expG: 6, rentEsc: 5, fdRate: 7, disc: 12, capex: [] }, docs: [], bank: [], dpr: { notes: {} }, proj: null }, o || {});
}
function save() { try { localStorage.setItem(LS, JSON.stringify(DB)); } catch (e) { UI.msg = 'Could not save to browser storage (too large). Use Backup to keep a copy.'; } }
function load() { try { const d = JSON.parse(localStorage.getItem(LS) || 'null'); if (d && d.clients && d.clients.length) DB = d; } catch (e) { } if (!DB.clients.length) { DB.clients.push(sample(1)); DB.cur = DB.clients[0].id; } if (!C()) DB.cur = DB.clients[0].id; }
function setPath(o, path, v) { const p = path.split('.'); for (let i = 0; i < p.length - 1; i++) { if (o[p[i]] == null) o[p[i]] = isNaN(p[i + 1]) ? {} : []; o = o[p[i]]; } o[p[p.length - 1]] = v; }
const getPath = (o, path) => path.split('.').reduce((a, k) => a == null ? a : a[k], o);
const inp = (path, o) => { o = o || {}; const v = getPath(C(), path); return '<input data-p="' + path + '"' + (o.n ? ' data-n' : '') + (o.opt ? ' data-opt' : '') + ' class="' + (o.n ? 'num ' : '') + (o.cls || '') + '" value="' + esc(v == null ? '' : o.n && typeof v === 'number' && Number.isInteger(v) && Math.abs(v) >= 1000 ? inr(v) : v) + '" placeholder="' + esc(o.ph || '') + '"' + (o.w ? ' style="width:' + o.w + 'px"' : '') + '>'; };
const fld2 = (label, html, hint) => '<label class="f"><span>' + label + '</span>' + html + (hint ? '<small>' + hint + '</small>' : '') + '</label>';
const sel = (path, opts, o) => { const v = getPath(C(), path); return '<select data-p="' + path + '"' + (o && o.n ? ' data-n' : '') + '>' + opts.map(([k, t]) => '<option value="' + esc(k) + '"' + (String(v == null ? '' : v) === String(k) ? ' selected' : '') + '>' + esc(t) + '</option>').join('') + '</select>'; };
const seg = (act, cur, opts) => '<div class="seg">' + opts.map(([k, t]) => '<button data-act="' + act + '" data-arg="' + k + '" class="' + (String(cur) === String(k) ? 'on' : '') + '">' + t + '</button>').join('') + '</div>';
const BUILD = '4 Dec 2026, 2:34 PM'; // shown in the footer; change when the app is updated
const PLACES = [['de', 'Direct expense (Trading A/c)', 'direct', 0], ['di', 'Direct income (Trading A/c)', 'sales', 0], ['ie', 'Indirect expense (P&L / I&E)', 'indirect', 0], ['ii', 'Indirect income (P&L / I&E)', 'income', 0], ['ne', 'Non-operating / extraordinary expense', 'indirect', 1], ['ni', 'Non-operating / extraordinary income', 'income', 1]];
const PRULES = [['infl', 'Grow with inflation'], ['pct', 'Grow at custom %'], ['sales', '% of sales'], ['fixed', 'Fixed amount'], ['once', 'One-time (not projected)']];
const custLib = () => { try { return JSON.parse(localStorage.getItem('finsuite.heads') || '[]'); } catch (e) { return []; } };
const badge = s => s && s !== 'industry' ? '<span class="badge b-' + s + '">' + (SRC[s] || s) + '</span>' : '';

/* ---------- samples ---------- */
function sample(n) {
  if (n === 1) return newClient({ name: 'Sri Venkateshwara Hardware & Paints', address: 'No. 14, Market Road, Yelahanka, Bengaluru - 560064', pan: 'ABCPV1234K', activity: 'Hardware and paints retail', baseKind: 'Estimated', sampleNo: 1,
    synth: { a: { sales: 12000000, fixedAssets: 500000, rentAdv: 200000, fd: 0, depMonths: 10 }, ov: {}, srcOv: {}, extra: [], partners: [] },
    loans: [{ id: 'ln1', name: 'Term Loan', kind: 'TL', amount: 2500000, rate: 10.5, months: 84, morat: 0, fromYear: 0, startMonth: 0 }], assum: { years: 10, prov: false, g: 9, growth: [], expG: 6, rentEsc: 5, fdRate: 7, disc: 12, capex: [] }, proj: { bizMode: 'existing', facility: 'TL', scheme: 'general', cat: 'general', area: 'urban', rate: 10.5, months: 84, morat: 0, wcRate: 11, cost: null } });
  if (n === 2) {
    const L = (sec, label, amt, key, id) => ({ id: id || uid(), sec, label, amt, key: key || keyOf(sec, label), src: 'manual' });
    const c = newClient({ name: 'Mahalakshmi Flour Mills', address: 'Sy. No. 42/3, APMC Yard Road, Tumakuru - 572101', pan: 'AAMFM1234K', gstin: '29AAMFM1234K1Z5', activity: 'Flour mill', mode: 'manual', baseKind: 'Actual', statusHint: 'partnership', sampleNo: 2,
      assum: { years: 5, prov: true, g: 8, growth: [], expG: 6, rentEsc: 5, fdRate: 7, disc: 12, capex: [] }, proj: { bizMode: 'existing', facility: 'COMP', scheme: 'general', cat: 'general', area: 'urban', rate: 10.75, months: 60, morat: 0, wcRate: 10, cost: null },
      loans: [{ id: 'ln1', name: 'Canara Bank Term Loan', kind: 'TL', amount: 1680000, rate: 10.75, months: 48, morat: 0, fromYear: 1, startMonth: 0, link: 'tl1' }, { id: 'ln2', name: 'Canara Bank Cash Credit', kind: 'OD', amount: 2150000, rate: 10, fromYear: 1, startMonth: 0, link: 'cc1' }] });
    c.base = { label: c.fy, cap: { open: 0, add: 0, draw: 0 },
      partners: [{ name: 'M. Nagaraj', ratio: 40, fixed: 1000000, curOpen: 214300, add: 0, draw: 420000, intRate: 12, rem: 300000 }, { name: 'M. Suresh', ratio: 35, fixed: 800000, curOpen: 162750, add: 0, draw: 390000, intRate: 12, rem: 300000 }, { name: 'Smt. Lakshmamma', ratio: 25, fixed: 600000, curOpen: 98400, add: 0, draw: 260000, intRate: 12, rem: 180000 }],
      fa: [{ name: 'Plant & Machinery', rate: 15, open: 1860000, add1: 240000, add2: 120000, del: 0 }, { name: 'Furniture & Fittings', rate: 10, open: 145000, add1: 0, add2: 0, del: 0 }, { name: 'Computers & Software', rate: 40, open: 62000, add1: 0, add2: 0, del: 0 }, { name: 'Motor Vehicles', rate: 15, open: 680000, add1: 0, add2: 0, del: 0 }, { name: 'Factory Building', rate: 10, open: 1250000, add1: 0, add2: 0, del: 0 }],
      lines: [L('sales', 'Sales', 28460350, 'sales'), L('openStock', 'Opening Stock', 1482400, 'openStock'), L('purchases', 'Purchases — Wheat & Grains', 23115720, 'purch'), L('direct', 'Power & Electricity (Mill)', 742310), L('direct', 'Hamali, Loading & Unloading', 318450), L('direct', 'Gunny Bags & Packing', 226900), L('closeStock', 'Closing Stock', 1736250, 'closeStock'),
        L('indirect', 'Salaries & Staff Wages', 912000), L('indirect', 'Rent', 240000), L('indirect', 'Machinery Repairs & Spares', 218640), L('indirect', 'Transport Outward', 384275), L('indirect', 'Telephone & Internet Charges', 21480), L('indirect', 'Printing & Stationery', 14260), L('indirect', 'Insurance', 38750), L('indirect', 'Weighbridge & Market Fees', 46300), L('indirect', 'Bank Charges', 12845), L('indirect', 'Audit Fees', 35000), L('indirect', 'Interest on Term Loan', 196420, 'intLoan'), L('indirect', 'Interest on Cash Credit', 214380, 'intOD'), L('indirect', 'Miscellaneous Expenses', 27915),
        L('income', 'Interest on Fixed Deposits', 42000, 'fdInt'), L('secured', 'Canara Bank Term Loan', 1680000, null, 'tl1'), L('secured', 'Canara Bank Cash Credit', 2150000, null, 'cc1'), L('unsecured', 'Loan from Relatives', 500000),
        L('curLiab', 'Sundry Creditors', 1864300, 'creditors'), L('curLiab', 'Audit Fees Payable', 35000, 'auditPay'), L('curLiab', 'GST Payable', 28460, 'gstPay'), L('curLiab', 'Expenses Payable', 96200, 'expPay'),
        L('invest', 'Fixed Deposit — Canara Bank', 600000, 'fd'), L('loansAdv', 'Rental Advance', 200000, 'rentAdv'), L('loansAdv', 'TDS Receivable', 4200, 'tds'), L('debtors', 'Sundry Debtors', 2146800, 'debtors'), L('cash', 'Cash in Hand', 68340, 'cash'), L('bank', 'Canara Bank Current A/c', 0, 'bank')] };
    c.base.lines.find(l => l.id === 'tl1').lk = 'TL'; c.base.lines.find(l => l.id === 'cc1').lk = 'OD';
    const r = compute(c.base, c); c.base.lines.find(l => l.sec === 'bank').amt = r.diff; return c;
  }
  const c = newClient({ name: 'Green Meadows Apartment Owners Association', address: 'Green Meadows, Hennur Main Road, Bengaluru - 560043', pan: 'AABAG1234C', activity: 'Apartment owners association', baseKind: 'Actual', statusHint: 'aop', sampleNo: 3,
    synth: { a: { sales: 3840000, fixedAssets: 650000, rentAdv: 0, fd: 1200000, depMonths: 10 }, ov: {}, srcOv: {}, extra: [], partners: [] }, assum: { years: 3, prov: false, g: 6, growth: [], expG: 6, rentEsc: 5, fdRate: 7, disc: 12, capex: [] },
    docs: [{ id: uid(), name: 'AIS_2025-26.pdf (sample)', type: 'ais', title: 'AIS / 26AS', fields: [F('fdInt', 'FD interest (higher of TDS-194A and SFT-016 TD)', 81600), F('sbInt', 'SB interest — SFT-016 (SB)', 14250), F('tds', 'TDS deducted u/s 194A', 8160), F('inactive', 'Inactive rows ignored', 2, 't')] }] });
  return c;
}

/* ---------- shell ---------- */
function refresh() {
  const c = C(), sy = window.scrollY; try { B = buildYears(c); B.audit = audit(c, B); } catch (e) { document.getElementById('app').innerHTML = '<div class="panel err">Engine error: ' + esc(e.message) + '<pre>' + esc(e.stack || '') + '</pre></div>'; return; }
  if (UI.yr >= B.Y.length) UI.yr = 0;
  const errs = B.audit.filter(a => a.sev === 'err').length, warns = B.audit.filter(a => a.sev === 'warn').length;
  const tabs = [['setup', 'Setup'], ['data', 'Data Intake'], ['fin', 'Financials'], ['cma', 'CMA'], ['dpr', 'Project Report'], ['audit', 'Audit' + (errs + warns ? ' <span class="pill ' + (errs ? 'err' : 'warn') + '">' + (errs + warns) + '</span>' : ' <span class="pill ok">clear</span>')]];
  const n = errs + warns, name = k => ({ home: 'Home', setup: 'Client details', data: 'Data intake', fin: 'Financials', cma: 'CMA', dpr: 'Project report', audit: 'Checks' })[k];
  const ic = p => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>', dark = document.documentElement.dataset.theme === 'dark';
  const FT = [['stmt', 'Statements'], ['books', 'Books'], ['rand', 'Randomizer'], ['loans', 'Loans'], ['sched', 'Bank & parties']];
  const mi = (k, extra) => '<button data-act="tab" data-arg="' + k + '"' + (UI.tab === k ? ' class="on"' : '') + '>' + name(k) + (extra || '') + '</button>';
  const wm = '<button class="wm" data-act="tab" data-arg="home" title="Home: all clients">FinSuite</button>';
  let h = UI.tab === 'home' ? '<header class="tb no-print"><div class="tb-l">' + wm + '</div><nav class="tb-c"></nav><div class="tb-r"><button class="btn" data-act="theme">' + (dark ? 'Light mode' : 'Dark mode') + '</button><button class="btn pri" data-act="newClient">New client</button></div></header><div class="wrap narrow">' : '<header class="tb no-print"><div class="tb-l">' + wm + '<span class="sep">/</span><select data-chg="selClient" class="clsel" title="Switch client">' + DB.clients.map(x => '<option value="' + x.id + '"' + (x.id === c.id ? ' selected' : '') + '>' + esc(x.name) + '</option>').join('') + '</select><select class="clsel fy" data-p="fy" title="Financial year of the base statements">' + (() => { const y1 = new Date().getFullYear() + 1, L = []; for (let y = y1; y >= y1 - 9; y--) L.push(y + '-' + String((y + 1) % 100).padStart(2, '0')); if (!L.includes(c.fy)) L.unshift(c.fy); return L.map(v => '<option value="' + esc(v) + '"' + (v === c.fy ? ' selected' : '') + '>FY ' + esc(v) + '</option>').join(''); })() + '</select></div>' +
    '<nav class="tb-c">' + (UI.tab === 'fin' ? FT.map(([k, t]) => '<button data-act="fin" data-arg="' + k + '"' + (UI.fin === k ? ' class="on"' : '') + '>' + t + '</button>').join('') : '<button data-act="tab" data-arg="fin">' + ic('<path d="M15 6l-6 6 6 6"/>') + 'Financials</button><span class="here">' + name(UI.tab) + '</span>') + '</nav>' +
    '<div class="tb-r"><button class="st ' + (errs ? 'bad' : n ? 'wn' : 'ok') + '" data-act="tab" data-arg="audit" title="Cross-statement checks"><i></i>' + (n ? n + (n === 1 ? ' check' : ' checks') : 'Tallied') + '</button>' +
    '<details class="more"><summary>More</summary><div class="menu">' + mi('home', ' — all clients') + '<hr>' + mi('setup') + mi('data') + '<hr>' + mi('cma') + mi('dpr') + mi('audit') + '<hr><button data-act="bridgeOpen">TallyPrime Bridge</button><button data-act="newClient">New client</button><button data-act="theme">' + (dark ? 'Light mode' : 'Dark mode') + '</button></div></details>' +
    '<button class="btn" data-act="excel">Excel</button><button class="btn pri" data-act="print">Print</button></div></header><div class="wrap' + (UI.tab === 'fin' ? '' : ' narrow') + '">';
  if (UI.msg) { h += '<div class="flash no-print">' + esc(UI.msg) + ' <button class="lnk" data-act="clearMsg">dismiss</button></div>'; }
  h += '<main>' + ({ home: vHome, setup: vSetup, data: vData, fin: vFin, cma: vCma, dpr: vDpr, audit: vAudit })[UI.tab](c) + '</main><footer class="ft no-print">Concept by Avinash G<span>·</span>Last updated ' + BUILD + '</footer></div>' + (UI.bridge ? vBridge(c) : '');
  document.getElementById('app').innerHTML = h; window.scrollTo(0, sy);
}
function vBridge(c) {
  const b = UI.bridge, cfg = bridgeCfg(), fy = fyRange(c.fy).join(' to '), cos = b.cos || [];
  return '<div class="ov no-print"><div class="dlg" role="dialog" aria-label="TallyPrime Bridge"><button class="x" data-act="bridgeClose" title="Close">×</button><h2>TallyPrime Bridge</h2>' +
    '<p class="hint">Everything in FinSuite works offline. Only reading ledger balances live from TallyPrime needs <b>FinSuite Auto</b>, because TallyPrime does not let a web page read its replies. Set it up <b>once per PC</b>: download, double-click — it keeps one copy in %LOCALAPPDATA%\\FinSuite and starts hidden at every Windows login. If a bridge is already running on this PC, FinSuite uses it and nothing more is needed. In TallyPrime: F1 Help → Settings → Connectivity → Client/Server configuration → TallyPrime acts as Both / Server, port 9000.</p>' +
    '<label class="f"><span>Bridge URL</span><input id="bm_url" value="' + esc(cfg.url) + '"></label><label class="f"><span>TallyPrime HTTP port</span><input id="bm_port" value="' + esc(cfg.port) + '"></label>' +
    '<p><a class="btn" download="FinSuite Auto.bat" href="' + (window.FS_BAT ? 'data:application/octet-stream;base64,' + window.FS_BAT : 'FinSuite%20Auto.bat') + '">Set up FinSuite Auto (once per PC)</a></p>' +
    (b.msg ? '<pre class="bmr ' + (b.ok ? 'ok' : '') + '">' + esc(b.msg) + '</pre>' : '') +
    (cos.length ? '<label class="f"><span>Company to read</span><select data-chg="bridgeSel">' + (cos.length > 1 && !b.sel ? '<option value="">Choose company (' + cos.length + ' open)…</option>' : '') + cos.map(x => { const v = x.port + '|' + x.name; return '<option value="' + esc(v) + '"' + (v === b.sel ? ' selected' : '') + '>' + esc(x.name) + (x.port !== '9000' ? ' · port ' + x.port : '') + (x.cur ? ' (active in Tally)' : '') + '</option>'; }).join('') + '</select><small>Period sent to Tally: ' + fy + ' (F.Y. ' + esc(c.fy) + ' of ' + esc(c.name) + ').</small></label>' : '') +
    '<div class="dlg-b"><button class="btn" data-act="bridgeSave">Save</button><button class="btn" data-act="bridgeTest">Test connection</button>' + (b.ok ? '<button class="btn pri" data-act="tallyFetch">Fetch ledgers for ' + esc(c.fy) + '</button>' : '') + '</div></div></div>';
}
function vRand(c) {
  if (c.mode !== 'synth') return '<div class="panel"><h2>Randomizer</h2><p>This client\'s figures come from books (Tally or documents), so nothing is generated here. The Randomizer works for clients built from key figures: start a new client and choose that mode under More → Client details.</p></div>';
  const s = c.synth, rz = s.rz && s.rz.on ? s.rz : null, ie = isIE(c), ind = getInd(c), y = B.Y[0], r = y.r, a0 = agg(B, 0), turn = a0.revenue, np = r.npBefore != null ? r.npBefore : r.np, got = turn ? np / turn * 100 : 0, want = npTarget(c);
  let h = '<div class="panel"><h2>Randomizer <span class="hint">give the turnover and the net profit you want; it spreads the amount at random over the heads you tick, and nothing else</span></h2><div class="grid">' +
    fld2(ie ? 'Annual receipts' : 'Turnover / sales', inp('synth.a.sales', { n: 1 }), '<button class="lnk" data-act="rzFetch">fetch from Tally</button>') + (ie ? '' : fld2('Gross profit %', inp('synth.a.gp', { n: 1, opt: 1, ph: 'industry ' + ind.gp }))) + fld2('Target net profit %', inp('synth.a.np', { n: 1, opt: 1, ph: natureOf(c) === 'A' ? 'industry ' + ind.np : 'auto, ' + npBand(c).join(' to ') }), natureOf(c) === 'A' ? '' : 'blank = picked at random within the band') + (natureOf(c) === 'A' ? '' : fld2('Minimum net profit %', inp('assum.npMin', { n: 1, opt: 1, ph: '8' }), 'applies to every year') + fld2('Maximum net profit %', inp('assum.npMax', { n: 1, opt: 1, ph: '10' }), 'applies to every year')) + '</div>';
  if (!rz) return h + '<p class="hint">Right now the heads are chosen automatically from the nature of business.</p><p><button class="btn pri" data-act="rzOn">Choose the heads myself</button></p></div>';
  const o = rzOptions(c), box = (sec, title, hint) => '<h3>' + title + ' <span class="hint">' + (rz[sec] || []).length + ' selected' + (hint ? ' · ' + hint : '') + '</span></h3><div class="cks">' + o[sec].map(l => '<label class="ck"><input type="checkbox" data-chg="rzTog" value="' + sec + '|' + esc(l) + '"' + ((rz[sec] || []).includes(l) ? ' checked' : '') + '> ' + esc(l) + '</label>').join('') + '</div>';
  h += box('exp', ie ? 'Expenses' : 'Indirect expenses', 'these absorb the amount needed to reach the target') + (ie ? '' : box('dir', 'Direct expenses', 'a small share of sales each')) + box('inc', 'Other incomes', 'a small share of turnover each') +
    '<div class="cb no-print" style="margin-top:14px"><b>Add a head</b><select id="rz_sec"><option value="exp">Expense</option>' + (ie ? '' : '<option value="dir">Direct expense</option>') + '<option value="inc">Other income</option></select><input id="rz_new" placeholder="Name of the head" style="flex:1;min-width:200px"><button class="btn" data-act="rzAdd">+ Add</button></div>' +
    '<p style="margin-top:14px"><button class="btn pri" data-act="rzRoll">Randomize again</button> <button class="btn" data-act="fin" data-arg="stmt">See statements</button> <button class="lnk" data-act="rzOff" style="margin-left:10px">go back to automatic heads</button></p>' +
    '<p class="hint">Depreciation and interest from the loan schedule are always included. A figure you type over under Books stays fixed and the rest re-spread around it.</p></div>';
  const row = (l, v, b) => '<tr><td>' + (b ? '<b>' + l + '</b>' : l) + '</td><td class="num">' + (b ? '<b>' + v + '</b>' : v) + '</td></tr>', off = Math.abs(got - want) > 0.05;
  return h + '<div class="panel"><h2>Result — ' + esc(y.label) + '</h2><table class="g" style="max-width:520px">' + row(ie ? 'Receipts' : 'Turnover', inr(turn)) + (ie ? '' : row('Gross profit', inr(r.gp) + ' (' + (turn ? (r.gp / turn * 100).toFixed(2) : '0') + '%)')) + row('Depreciation', inr(r.dep)) + row('Net profit', inr(np), 1) + row('Net profit %', got.toFixed(2) + '% (target ' + (+want).toFixed(2) + '%)', 1) + '</table>' +
    (y.squeezed || off ? '<p class="err">The target cannot be reached with these inputs: after gross profit, depreciation, interest and fixed figures there is too little left for the ticked expenses. Lower the target, raise the gross profit %, or untick or unlock some heads.</p>' : '<p class="hint">Target met. Balance Sheet difference: ' + inr(r.diff || 0) + '.' + (y.gpUp ? ' Gross profit was raised from ' + y.gpUp[0] + '% to ' + y.gpUp[1] + '% because the lower figure could not carry this net profit.' : '') + '</p>') + '</div>';
}
function vHome() {
  const cur = C(), rows = DB.clients.map(c => '<tr><td><button class="lnk nm" data-act="openClient" data-arg="' + c.id + '">' + esc(c.name || 'Untitled client') + '</button>' + (c.sampleNo ? '<span class="badge">Sample</span>' : '') + '</td><td>' + esc(STATUSES[statusOf(c)] || '') + '</td><td>' + esc(c.activity || '') + '</td><td class="num">' + esc(c.fy || '') + '</td><td class="ra"><button class="btn' + (c.id === cur.id ? ' pri' : '') + '" data-act="openClient" data-arg="' + c.id + '">Open</button></td></tr>').join('');
  return '<div class="home"><h1>Clients</h1><p class="hint">' + DB.clients.length + (DB.clients.length === 1 ? ' client' : ' clients') + ' saved in this browser. Open one to see its financial statements, or start a new client.</p><div class="panel"><table class="g"><tr><th>Name</th><th>Constitution</th><th>Activity</th><th class="num">Financial year</th><th></th></tr>' + rows + '</table></div><p><button class="btn pri" data-act="newClient">New client</button></p></div>';
}
const hdr = (c, title) => '<div class="sh-head"><div class="nm">' + esc(c.name) + '</div>' + (c.address ? '<div>' + esc(c.address) + '</div>' : '') + '<div class="idl">' + [c.pan ? 'PAN: ' + esc(c.pan) : '', 'Status: ' + STATUSES[statusOf(c)], 'F.Y. ' + c.fy + ' (A.Y. ' + fyLabel(c.fy, 1) + ')'].filter(Boolean).join(' &nbsp;·&nbsp; ') + '</div><div class="ttl">' + title + '</div></div>';

/* ---------- Setup ---------- */
function vSetup(c) {
  const st = statusOf(c), ind = getInd(c), part = st === 'partnership', pp = c.mode === 'synth' ? 'synth.partners' : 'base.partners', ps = getPath(c, pp) || [];
  let h = '<div class="cols"><div><div class="panel"><h2>Entity</h2><div class="grid">' + fld2('Name', inp('name')) + fld2('PAN', inp('pan', { ph: 'ABCPK1234L' })) + fld2('GSTIN', inp('gstin')) + fld2('Business activity', inp('activity', { ph: 'e.g. flour mill, clinic, hardware shop' })) +
    fld2('Financial year', sel('fy', [0, 1, 2, 3, 4, 5].map(i => { const y = fyLabel('2022-23', i); return [y, y]; }))) + fld2('Base year figures are', sel('baseKind', [['Actual', 'Actual'], ['Provisional', 'Provisional'], ['Estimated', 'Estimated']])) + '</div>' +
    '<div class="grid one">' + fld2('Address', inp('address')) + '</div></div>' +
    '<div class="panel"><h2>Classification <span class="hint">detected automatically · override if needed</span></h2><table class="g"><tr><th>Item</th><th>Detected</th><th>Basis</th><th>Override</th></tr>' +
    '<tr><td>Legal status</td><td><b>' + STATUSES[st] + '</b></td><td>' + esc(statusWhy(c)) + '</td><td>' + sel('statusOv', [['', 'Automatic']].concat(Object.entries(STATUSES))) + '</td></tr>' +
    '<tr><td>Business nature</td><td><b>' + NATURES[natureOf(c)] + '</b></td><td>' + esc(natureWhy(c)) + '</td><td>' + sel('natureOv', [['', 'Automatic']].concat(Object.entries(NATURES))) + '</td></tr>' +
    '<tr><td>Industry vertical</td><td><b>' + esc(ind.n) + '</b></td><td>GP ' + (ind.gr[1] ? ind.gr[0] + '–' + ind.gr[1] + '%' : 'n/a') + ', NP about ' + ind.np + '%</td><td>' + sel('indOv', [['', 'Automatic']].concat(INDUSTRIES.map(i => [i.id, i.n]))) + '</td></tr>' +
    '<tr><td>Statement format</td><td><b>' + stmtTitle(c) + '</b></td><td>' + (c.fmtOv ? 'chosen by you' : 'follows the business nature') + (part ? '; with Sec 40(b) layer and Partners\' Current A/c schedule' : '') + '</td><td>' + sel('fmtOv', [['', 'Automatic']].concat(Object.entries(FORMATS))) + '</td></tr></table></div>';
  if (part) { h += '<div class="panel"><h2>Partners</h2><table class="g"><tr><th>Name</th><th class="num">Share %</th><th class="num">Fixed capital</th>' + (c.mode === 'manual' ? '<th class="num">Current A/c opening</th><th class="num">Additions</th><th class="num">Drawings</th>' : '') + '<th class="num">Interest %</th><th class="num">Remuneration</th><th></th></tr>' +
    ps.map((p, i) => '<tr><td>' + inp(pp + '.' + i + '.name') + '</td><td>' + inp(pp + '.' + i + '.ratio', { n: 1, w: 60 }) + '</td><td>' + inp(pp + '.' + i + '.fixed', { n: 1, opt: c.mode === 'synth', ph: 'auto', w: 100 }) + '</td>' + (c.mode === 'manual' ? '<td>' + inp(pp + '.' + i + '.curOpen', { n: 1, w: 100 }) + '</td><td>' + inp(pp + '.' + i + '.add', { n: 1, w: 90 }) + '</td><td>' + inp(pp + '.' + i + '.draw', { n: 1, w: 90 }) + '</td>' : '') + '<td>' + inp(pp + '.' + i + '.intRate', { n: 1, opt: 1, ph: c.mode === 'synth' ? '12' : '0', w: 60 }) + '</td><td>' + inp(pp + '.' + i + '.rem', { n: 1, opt: c.mode === 'synth', ph: 'auto', w: 100 }) + '</td><td><button class="lnk" data-act="delPartner" data-arg="' + i + '">remove</button></td></tr>').join('') +
    '</table><button class="btn" data-act="addPartner">Add partner</button> <span class="hint">Book profit ' + rs(B.Y[0].r.bookProfit) + ' · maximum remuneration under Sec 40(b) ' + rs(B.Y[0].r.maxRem) + ' · paid ' + rs(B.Y[0].r.totRem) + '</span></div>'; }
  h += '</div><div><div class="panel"><h2>Working mode</h2>' + seg('setMode', c.mode, [['synth', 'Minimal-input synthesis'], ['manual', 'Books (Tally / manual)']]) +
    '<p class="hint">Synthesis builds complete statements from a few anchor numbers and whatever documents you drop in. Books mode holds actual ledger balances from Tally or typed in. Switching to Books freezes the current synthesised figures as editable books.</p></div>' +
    '<div class="panel"><h2>Samples</h2><p><button class="btn" data-act="sample" data-arg="1">1 · Minimal-input trader</button> <button class="btn" data-act="sample" data-arg="2">2 · Partnership firm</button> <button class="btn" data-act="sample" data-arg="3">3 · Association</button></p></div>' +
    '<div class="panel"><h2>Clients &amp; backup</h2><p>' + DB.clients.length + ' client(s) saved in this browser.</p><p><button class="btn" data-act="backup">Backup this client (.json)</button> <label class="btn">Restore…<input type="file" accept=".json" data-file="restore" hidden></label> <button class="btn danger" data-act="delClient">Delete this client</button></p></div></div></div>';
  return h;
}

/* ---------- Data Intake ---------- */
function vData(c) {
  const a = c.synth.a, nat = natureOf(c), ind = getInd(c);
  let h = '';
  if (c.mode === 'synth') { const l0 = c.loans.findIndex(l => (+l.fromYear || 0) === 0 && l.kind !== 'OD');
    h += '<div class="panel"><h2>Anchor numbers <span class="hint">enter only what you know · everything else is derived and tagged</span></h2><div class="grid">' +
      fld2(isIE(c) ? 'Annual receipts' : 'Annual sales', inp('synth.a.sales', { n: 1 })) + (nat === 'H' ? fld2('Service / consultation receipts', inp('synth.a.service', { n: 1 })) : '') + fld2('Fixed assets (total)', inp('synth.a.fixedAssets', { n: 1 })) +
      fld2('Rental advance / shop deposit', inp('synth.a.rentAdv', { n: 1 })) + fld2('Deposit equals months of rent', inp('synth.a.depMonths', { n: 1 }), 'Rent = advance ÷ months × 12') + fld2('Fixed deposits', inp('synth.a.fd', { n: 1 }), 'Interest at ' + (c.assum.fdRate || 7) + '% is added') +
      (isIE(c) ? '' : fld2('Gross profit %', inp('synth.a.gp', { n: 1, opt: 1, ph: 'industry ' + ind.gp }))) + fld2(nat === 'A' ? 'Surplus %' : 'Net profit %', inp('synth.a.np', { n: 1, opt: 1, ph: nat === 'A' ? 'industry ' + ind.np : 'auto, ' + npBand(c).join(' to ') }), nat === 'A' ? '' : 'kept between ' + npBand(c).join('% and ') + '% (change the band under Randomizer)') + (nat === 'A' ? '' : fld2('Drawings as % of profit', inp('synth.a.drawPct', { n: 1, opt: 1, ph: '55' }))) +
      '</div><h3>Loan</h3>' + (l0 >= 0 ? '<div class="grid">' + fld2('Loan amount', inp('loans.' + l0 + '.amount', { n: 1 })) + fld2('Interest rate %', inp('loans.' + l0 + '.rate', { n: 1 })) + fld2('Repayment months', inp('loans.' + l0 + '.months', { n: 1 })) + fld2('Moratorium months', inp('loans.' + l0 + '.morat', { n: 1 })) + '</div>' : '<button class="btn" data-act="addLoan">Add a loan</button>') +
      '<p class="hint">More loans, OD limits and schedules: Financials → Loans. Scheme and subsidy: Project Report.</p></div>'; }
  h += '<div class="panel"><h2>Drop client files <span class="hint">folder, ZIP or loose files · nothing leaves this computer</span></h2><div class="drop" id="drop"><b>Drop a client folder or files here</b><br>Bank and OD statements (PDF, CSV, XLS, TXT) · loan statements · GSTR-3B · Electronic Cash / Credit Ledger · Challan history · AIS / 26AS PDF · prior-year workbook or return PDF · Tally export<br><br>' +
    '<label class="btn">Choose files…<input type="file" multiple data-file="files" hidden></label> <label class="btn">Choose folder…<input type="file" webkitdirectory multiple data-file="files" hidden></label></div>';
  if (UI.log.length) h += '<table class="g log"><tr><th>File</th><th>Result</th></tr>' + UI.log.map(l => '<tr><td>' + esc(l.name) + '</td><td>' + esc(l.note) + '</td></tr>').join('') + '</table>';
  h += '</div><div class="panel"><h2>TallyPrime</h2><p><b>Option 1 — TDL export.</b> Load <code>FinSuite_Export.tdl</code> (in this app\'s folder) in TallyPrime: F1 Help → TDL &amp; Add-On → F4 Manage Local TDLs → Load TDL on startup = Yes → give the file path. Set the period with Alt+F2 to 01-Apr to 31-Mar of FY ' + esc(c.fy) + ', then Gateway of Tally → <i>Export for Financial Suite</i>. Drop the generated <code>FinSuite_Export.txt</code> above.</p>' +
    '<p><b>Option 2 — live fetch through the TallyPrime Bridge.</b> Reads ledger balances for ' + fyRange(c.fy).join(' to ') + ' straight from the company open in TallyPrime. <button class="btn" data-act="bridgeOpen">TallyPrime Bridge…</button> <span class="hint">Needs FinSuite Auto set up once on this PC. FinSuite only reads from Tally; it never posts.</span></p></div>';
  if ((c.docs || []).length) { h += '<div class="panel"><h2>Documents read <span class="hint">check the extracted figures, correct if needed, then post</span></h2><div class="docs">' + c.docs.map((d, di) => '<div class="doc"><div class="dt">' + esc(d.title) + '</div><div class="dn">' + esc(d.name) + '</div>' +
    d.fields.map((f, fi) => '<label class="f row"><span>' + esc(f.label) + '</span>' + (f.t === 't' ? '<input data-p="docs.' + di + '.fields.' + fi + '.v" value="' + esc(f.v) + '">' : '<input class="num" data-n data-p="docs.' + di + '.fields.' + fi + '.v" value="' + esc(f.v) + '">') + '</label>').join('') +
    '<div class="da"><button class="btn pri" data-act="postDoc" data-arg="' + d.id + '">' + (d.type === 'challan' ? 'Cross-check' : 'Post to books') + '</button> <button class="lnk" data-act="delDoc" data-arg="' + d.id + '">remove</button>' + (d.posted ? ' <span class="pill ok">posted</span>' : '') + '</div></div>').join('') + '</div></div>'; }
  if ((c.bank || []).length) h += vBank(c);
  return h;
}
function vBank(c) {
  const S = bankSummary(c), all = []; c.bank.forEach((s, si) => s.txns.forEach((t, ti) => all.push({ s, si, t, ti })));
  const list = UI.catF ? all.filter(x => x.t.cat === UI.catF) : all, per = 150, pages = Math.max(1, Math.ceil(list.length / per)); if (UI.page >= pages) UI.page = 0;
  let h = '<div class="panel"><h2>Bank transactions <span class="hint">classified offline · change a head and it is remembered for similar narrations</span></h2><table class="g"><tr><th>Statement</th><th>Account</th><th class="num">Transactions</th><th class="num">Closing balance</th><th></th></tr>' +
    c.bank.map(s => '<tr><td>' + esc(s.name) + '</td><td>' + esc(s.acc || '—') + (s.isOD ? ' (OD/CC)' : '') + '</td><td class="num">' + s.txns.length + '</td><td class="num">' + (s.closing == null ? '—' : inr(s.closing, 1)) + '</td><td><button class="lnk" data-act="delBank" data-arg="' + s.id + '">remove</button></td></tr>').join('') + '</table>' +
    '<h3>Summary by head</h3><table class="g"><tr><th>Head</th><th class="num">Count</th><th class="num">Debits</th><th class="num">Credits</th><th></th></tr>' + Object.keys(S).sort().map(k => '<tr><td>' + (k === 'review' ? '<span class="pill warn">Needs review</span>' : esc(CATS[k])) + '</td><td class="num">' + S[k].n + '</td><td class="num">' + inr(S[k].dr) + '</td><td class="num">' + inr(S[k].cr) + '</td><td><button class="lnk" data-act="catF" data-arg="' + k + '">show</button></td></tr>').join('') + '</table>' +
    '<p><button class="btn pri" data-act="postBank">Post bank summary to books</button> <button class="btn" data-act="reclass">Re-classify</button> ' + (UI.catF ? '<button class="lnk" data-act="catF" data-arg="">show all</button>' : '') + ' <span class="hint">Own-account transfers and cash withdrawals are treated as contra. EMIs are split into principal and interest using the loan statement or the loan schedule. Personal payments go to drawings, never to the Profit &amp; Loss side.</span></p>' +
    '<table class="g tx"><tr><th>Date</th><th>Narration</th><th class="num">Debit</th><th class="num">Credit</th><th>Head</th></tr>' + list.slice(UI.page * per, UI.page * per + per).map(x => '<tr><td>' + x.t.date.split('-').reverse().join('-') + '</td><td class="nar">' + esc(x.t.narr.slice(0, 110)) + '</td><td class="num">' + (x.t.dr ? inr(x.t.dr, 1) : '') + '</td><td class="num">' + (x.t.cr ? inr(x.t.cr, 1) : '') + '</td><td><select data-chg="txnCat" data-s="' + x.si + '" data-i="' + x.ti + '">' + Object.keys(CATS).map(k => '<option value="' + k + '"' + (k === x.t.cat ? ' selected' : '') + '>' + CATS[k] + '</option>').join('') + '</select></td></tr>').join('') + '</table>';
  if (pages > 1) h += '<p class="no-print">Page ' + (UI.page + 1) + ' of ' + pages + ' <button class="btn" data-act="pg" data-arg="-1">Previous</button> <button class="btn" data-act="pg" data-arg="1">Next</button></p>';
  return h + '</div>';
}

/* ---------- statement model (shared with the Excel export) ---------- */
function stmtModel(c, y) {
  const r = y.r, L = s => y.lines.filter(l => l.sec === s && Math.abs(+l.amt || 0) >= 0.005), ie = oneBlock(c), fm = fmtOf(c), st = statusOf(c), nat = natureOf(c);
  const it = (label, amt, tag, l) => ({ t: 'i', label, amt, tag, src: l && l.src, id: l && l.id });
  const H = label => ({ t: 'h', label }), SP = { t: 's' };
  const exp = () => { const a = []; L('indirect').forEach(l => a.push(it(l.label, l.amt, (l.lk === 'TL' || l.key === 'intLoan') ? 'intTL' : (l.lk === 'OD' || l.key === 'intOD') ? 'intOD' : l.nonop ? 'nonopE' : 'ind', l)));
    if (Math.round(r.dep)) a.push(it('Depreciation (as per annexure II)', r.dep, 'dep')); if (r.partners.length) { if (Math.round(r.totInt)) a.push(it('Interest on Partners\' Capital', r.totInt, 'pint')); if (Math.round(r.totRem)) a.push(it('Partners\' Remuneration', r.totRem, 'prem')); } return a; };
  const inc = () => L('income').map(l => it(l.label, l.amt, l.nonop ? 'nonopI' : /^svc/.test(l.key || '') ? 'svc' : 'income', l));
  const blocks = [];
  if (!ie) {
    const tl = [].concat(L('openStock').map(l => it('Opening Stock', l.amt, 'openStock', l)), L('purchases').map(l => it(l.label, l.amt, 'purch', l)), L('direct').map(l => it(l.label, l.amt, 'direct', l)));
    const tr = [].concat(L('sales').map(l => it(l.label, l.amt, 'sales', l)), L('closeStock').map(l => it('Closing Stock', l.amt, 'closeStock', l)));
    if (r.gp >= 0) tl.push(it('Gross Profit c/d', r.gp, 'gpcd')); else tr.push(it('Gross Loss c/d', -r.gp, 'gpcd'));
    const pl = exp(), pr = inc();
    if (r.gp >= 0) pr.unshift(it('Gross Profit b/d', r.gp, 'gpbd')); else pl.unshift(it('Gross Loss b/d', -r.gp, 'gpbd'));
    const npl = st === 'partnership' ? 'Partners\' Current A/cs' : 'Capital A/c';
    if (r.np >= 0) pl.push(it('Net Profit transferred to ' + npl, r.np, 'np')); else pr.push(it('Net Loss transferred to ' + npl, -r.np, 'np'));
    blocks.push({ left: tl, right: tr }, { left: pl, right: pr });
  } else {
    const l = [].concat(L('openStock').map(x => it('Opening Stock', x.amt, 'openStock', x)), L('purchases').map(x => it(x.label, x.amt, 'purch', x)), L('direct').map(x => it(x.label, x.amt, 'direct', x)), exp());
    const rr = [].concat(L('sales').map(x => it(x.label, x.amt, 'sales', x)), inc(), L('closeStock').map(x => it('Closing Stock', x.amt, 'closeStock', x)));
    const npl2 = st === 'partnership' ? 'Partners\' Current A/cs' : 'Capital A/c';
    if (r.np >= 0) l.push(it(fm !== 'ie' ? 'Net Profit transferred to ' + npl2 : nat === 'A' ? 'Excess of Income over Expenditure' : 'Surplus transferred to ' + npl2, r.np, 'np')); else rr.push(it(fm !== 'ie' ? 'Net Loss transferred to ' + npl2 : 'Excess of Expenditure over Income', -r.np, 'np'));
    blocks.push({ left: l, right: rr });
  }
  // balance sheet
  const bl = [], br = [], grp = (arr, title, items) => { if (!items.length) return; if (arr.length) arr.push(SP); arr.push(H(title)); items.forEach(i => arr.push(i)); };
  if (st === 'partnership' && r.partners.length) grp(bl, 'Partners\' Capital a/c', [it('Fixed Capital (as per annexure I)', sum(r.partners.map(p => p.fixed)), 'capFixed'), it('Current Accounts (as per annexure I)', sum(r.partners.map(p => p.curClose)), 'capCur')]);
  else grp(bl, nat === 'A' ? 'Corpus / General Fund' : 'Capital a/c', [it('(as per annexure I)', r.capClose, 'capital')]);
  grp(bl, 'Secured Loans', L('secured').map(l => it(l.label, l.amt, (l.lk ? l.lk === 'TL' : !ODRE.test(l.label)) ? 'secTL' : 'secOD', l)));
  grp(bl, 'Unsecured Loans', L('unsecured').map(l => it(l.label, l.amt, 'unsec', l)));
  const sc = c.sched || {}, party = (l, list, tag) => { const ps = (list || []).filter(p => p.item && +p.amt); if (!ps.length) return [it(l.label, l.amt, tag, l)]; const tot = sum(ps.map(p => +p.amt)), b0 = (B && B.Y[0].lines.find(x => x.id === l.id) || l).amt, base = !y.idx, k = base ? 1 : (Math.max(b0, tot) ? l.amt / Math.max(b0, tot) : 0); let acc = 0;
    const rows = ps.map(p => { const v = Math.round(+p.amt * k); acc += v; return it('   ' + p.item, v, tag); }), rest = r2(l.amt - acc); if (Math.abs(rest) >= 1) rows.push(it('   Others', rest, tag)); return [{ t: 'h2', label: l.label + ':' }].concat(rows); };
  const bk = sc.bank || {}, bankLabel = l => /^balance with bank$/i.test(l.label) && bk.name ? 'Balance with ' + bk.name + (bk.branch ? ', ' + bk.branch : '') + (bk.acno ? ' — ' + (bk.type || 'A/c') + ' No. ' + bk.acno : '') : l.label;
  grp(bl, 'Current Liabilities & Provisions', [].concat(...L('curLiab').map(l => l.key === 'creditors' ? party(l, sc.creditors, 'cred') : [it(l.label, l.amt, 'ocl', l)])));
  const imm = b => b.rate === 0 || /land|building|site|shed|godown|immove/i.test(b.name), mov = r.fa.rows.filter(b => !imm(b)), im = r.fa.rows.map((b, i) => ({ b, i })).filter(x => imm(x.b) && Math.round(x.b.close));
  const fa = []; if (mov.length && Math.round(sum(mov.map(b => b.close)))) fa.push(it('Moveable Assets (as per annexure II)', sum(mov.map(b => b.close)), 'faMov')); if (im.length) { fa.push({ t: 'h2', label: 'Immoveable Assets:' }); im.forEach(x => fa.push(Object.assign(it(x.b.name, x.b.close, 'faImm'), { bi: x.i }))); }
  grp(br, 'Fixed Assets', fa);
  grp(br, 'Current Assets', [].concat(L('cash').map(l => it(l.label, l.amt, 'cash', l)), L('closeStock').map(l => it('Stock in Trade', l.amt, 'stock', l)), ...L('debtors').map((l, i) => i ? [it(l.label, l.amt, 'deb', l)] : party(l, sc.debtors, 'deb'))));
  // bank accounts by name: "Canara Bank, Yeshwanthpur — SB A/c No. 9137"; the account left without a balance takes the remainder
  const bks = (sc.banks && sc.banks.length ? sc.banks : bk.name ? [bk] : []).filter(b => b && (b.name || '').trim()), bkLab = b => b.name.trim() + (b.branch ? ', ' + b.branch : '') + (b.acno ? ' — ' + (b.type || 'A/c') + ' No. ' + b.acno : b.type ? ' — ' + b.type : '');
  const bankRows = (l, i) => { if (i || !bks.length || !/^balance with bank$/i.test(l.label)) return [Object.assign(it(bankLabel(l), l.amt, 'bank', l), i || bks.length || !/^balance with bank$/i.test(l.label) ? {} : { ask: 1 })];
    const fl = bks.find(b => !(+b.amt)), b0 = (B && B.Y[0].lines.find(x => x.id === l.id) || l).amt, k = !y.idx || !b0 ? 1 : l.amt / b0; let acc = 0; const rows = [];
    bks.forEach(b => { if (b === fl) { rows.push(null); return; } const v = Math.round(+b.amt * k); acc += v; rows.push(it(bkLab(b), v, 'bank')); });
    const rest = r2(l.amt - acc), ri = rows.indexOf(null); if (ri >= 0) rows[ri] = it(bkLab(fl), rest, 'bank', l); else if (Math.abs(rest) >= 1) rows.push(it('Other bank balances', rest, 'bank', l)); return rows.filter(x => x && (x.src || Math.abs(x.amt) >= 0.005)); };
  grp(br, 'Cash at Bank', [].concat(...L('bank').map(bankRows)));
  grp(br, 'Investments & Term Deposits', L('invest').map(l => it(l.label, l.amt, 'inv', l)));
  grp(br, 'Loans & Advances', L('loansAdv').map(l => it(l.label, l.amt, 'la', l)));
  return { blocks, bl, br, movIdx: r.fa.rows.map((b, i) => imm(b) ? -1 : i).filter(i => i >= 0) };
}
function tTable(blocks, hl, hr) {
  let h = '<table class="T"><tr><th style="width:36%">' + hl + '</th><th style="width:14%">Amount</th><th style="width:36%">' + hr + '</th><th style="width:14%">Amount</th></tr>';
  const cell = x => !x || x.t === 's' ? '<td>&nbsp;</td><td></td>' : x.t === 'h' ? '<td class="h">' + esc(x.label) + '</td><td></td>' : x.t === 'h2' ? '<td class="h2">' + esc(x.label) + '</td><td></td>' : '<td>' + esc(x.label) + badge(x.src) + (x.ask ? ' <button class="lnk no-print" data-act="fin" data-arg="sched">which bank? add the name</button>' : '') + '</td><td class="n">' + fmt(x.amt) + '</td>';
  blocks.forEach(b => { const n = Math.max(b.left.length, b.right.length); for (let i = 0; i < n; i++) h += '<tr>' + cell(b.left[i]) + cell(b.right[i]) + '</tr>';
    const tl = sum(b.left.filter(x => x.t === 'i').map(x => x.amt)), tr = sum(b.right.filter(x => x.t === 'i').map(x => x.amt));
    h += '<tr class="tot"><td></td><td class="n">' + fmt(tl) + '</td><td></td><td class="n">' + fmt(tr) + '</td></tr>'; });
  return h + '</table>';
}

/* ---------- Financials ---------- */
function yearSeg() { // base and provisional years always; projected years stay folded away until asked for
  const lab = (y, i) => (i === 0 ? y.kind : y.kind === 'Provisional' ? 'Provisional' : 'Projected') + ' ' + y.label, np = B.Y.filter(y => y.kind === 'Projected').length, open = UI.showProj || (B.Y[UI.yr] && B.Y[UI.yr].kind === 'Projected');
  return '<div class="seg yr">' + B.Y.map((y, i) => y.kind === 'Projected' && !open ? '' : '<button data-act="yr" data-arg="' + i + '" class="' + (UI.yr === i ? 'on' : '') + '">' + (y.kind === 'Projected' ? y.label : lab(y, i)) + '</button>').join('') + (np ? '<button class="fold" data-act="showProj">' + (open ? 'Hide projections' : 'Projections (' + np + ')') + '</button>' : '') + '</div>'; }
function vFin(c) {
  if (UI.fin === 'cap' || UI.fin === 'fa') UI.fin = 'stmt';
  const anx = yy => { const a = vCap(c, yy), f = vFA(c, yy); return '<div class="sheet anx">' + a[0] + f[0] + '</div>' + a[1] + f[1]; };
  let h = UI.fin !== 'loans' && UI.fin !== 'sched' && UI.fin !== 'rand' ? '<div class="bar no-print">' + yearSeg() + '</div>' : '';
  const pt = B.part && UI.yr === 1 && UI.part !== 0, y = pt ? B.part : B.Y[UI.yr], per = pt ? ' for the ' + y.months + ' months ended ' + partEnd(c, y.months) : ' for the year ended ' + yEnd(y), bsd = pt ? partEnd(c, y.months) : yEnd(y), kp = y.kind !== 'Actual' ? y.kind + ' ' : '';
  if (B.part && UI.yr === 1 && UI.fin !== 'loans') h += '<div class="bar no-print">' + seg('part', UI.part !== 0 ? 1 : 0, [[0, 'Full-year estimate'], [1, y.months ? y.months + ' months as on date' : 'As on date']]) + '</div>';
  if (UI.fin === 'stmt' && fmtOf(c) === 'se') { const m = stmtModel(c, y), r = y.r, pp = r.partners.length > 0, pre = r2(r.capClose + r.draw - r.capAdd - r.capOpen), row = (l, v, b) => '<tr' + (b ? ' class="tot"' : '') + '><td>' + l + '</td><td class="n" style="width:24%">' + fmt(v) + '</td></tr>';
    h += '<div class="sheet">' + hdr(c, kp + 'Statement of Profit or Loss' + per + ' (Single Entry — Statement of Affairs method)') + '<table class="T one"><tr><th>Particulars</th><th>Amount</th></tr>' + row('Capital at the end of the year (as per Statement of Affairs)', r.capClose) + row('Add: Drawings during the year', r.draw) + row('Less: Capital introduced during the year', -r.capAdd) + row('Adjusted capital at the end of the year', r.capClose + r.draw - r.capAdd, 1) + row('Less: Capital at the beginning of the year', -r.capOpen) +
      row(pp ? 'Profit before partners\' interest and remuneration' : pre >= 0 ? 'Net Profit for the year' : 'Net Loss for the year', pre, 1) + (pp ? row('Less: Interest on partners\' capital', -r.totInt) + row('Less: Partners\' remuneration', -r.totRem) + row('Divisible profit', r.np, 1) : '') + '</table><p class="note">Profit is derived from the change in capital; the detailed heads remain available under Books.</p></div>' +
      '<div class="sheet">' + hdr(c, kp + 'Statement of Affairs as on ' + bsd) + tTable([{ left: m.bl, right: m.br }], 'Liabilities', 'Assets') + '</div>' + anx(y); }
  else if (UI.fin === 'stmt') { const m = stmtModel(c, y), fm = fmtOf(c), ie = fm === 'ie';
    h += '<div class="sheet">' + hdr(c, stmtTitle(c, y) + per) + tTable(m.blocks, ie ? 'Expenditure' : 'Particulars', ie ? 'Income' : 'Particulars') + '</div>' +
      '<div class="sheet">' + hdr(c, kp + 'Balance Sheet as on ' + bsd) + tTable([{ left: m.bl, right: m.br }], 'Liabilities', 'Assets') + (Math.abs(y.r.diff) >= 0.01 ? '<p class="err no-print">Difference of ' + inr(y.r.diff, 1) + ' — see Audit.</p>' : '') + '</div>' + anx(y); }
  else if (UI.fin === 'rand') h += vRand(c);
  else if (UI.fin === 'books') h += vBooks(c, y);
  else if (UI.fin === 'sched') h += vSched(c);
  else h += vLoans(c);
  return h;
}
function vBooks(c, y) {
  if (UI.yr > 0) return '<div class="panel">Figures for ' + y.kind.toLowerCase() + ' years are driven by the assumptions on the CMA tab and cannot be typed over. Select the base year to edit the books.</div>';
  const syn = c.mode === 'synth'; let h = '<div class="panel"><h2>Books — ' + y.label + ' <span class="hint">' + (syn ? 'type over any figure to lock it; unlocked derived items rebalance and the Balance Sheet stays tallied' : 'ledger balances; the Balance Sheet difference, if any, is shown under Audit') + '</span></h2>';
  let tgAdj = ''; const PL = /^(sales|direct|indirect|income)$/, lib = custLib(), mini = (p, v) => '<input class="num" data-n data-opt data-p="' + p + '" value="' + esc(blank(v) ? '' : v) + '" placeholder="% p.a." style="width:68px">';
  const amtIn = (p, v) => '<input class="num" data-n data-p="' + p + '" value="' + inr(Math.round(+v || 0)) + '">';
  const ruleCell = (p, l) => PL.test(l.sec) ? sel(p + '.rule', PRULES.map(r => [r[0] === 'infl' && !l.cust ? '' : r[0], r[0] === 'infl' && !l.cust ? 'Standard for this section' : r[1]])) + (l.rule === 'pct' ? ' ' + mini(p + '.rp', l.rp) : '') : '';
  h += '<div class="cb no-print"><b>Add custom head</b><select id="nh_place">' + PLACES.map(p => '<option value="' + p[0] + '"' + (p[0] === 'ie' ? ' selected' : '') + '>' + p[1] + '</option>').join('') + '</select><input id="nh_label" list="custLib" placeholder="Name of the income / expense head" style="flex:1;min-width:200px"><input id="nh_amt" class="num" placeholder="Amount" style="width:120px">' +
    '<select id="nh_rule">' + PRULES.map(r => '<option value="' + r[0] + '">' + r[1] + '</option>').join('') + '</select><input id="nh_rp" class="num" placeholder="% p.a." style="width:68px"><button class="btn pri" data-act="addCustom">+ Add</button><datalist id="custLib">' + lib.map(n => '<option value="' + esc(n) + '">').join('') + '</datalist></div>' +
    '<p class="hint no-print">Direct heads go to the Trading Account and change gross profit; indirect heads go to the Profit &amp; Loss / Income &amp; Expenditure Account; non-operating heads are kept out of operating profit and DSCR. One-time heads are not carried into provisional or projected years.</p>';
  Object.keys(SECS).forEach(sec => { const rows = y.lines.map((l, i) => ({ l, i })).filter(x => x.l.sec === sec); if (!rows.length && syn && (sec === 'openStock' || sec === 'closeStock' || sec === 'purchases' || sec === 'direct') && isIE(c)) return;
    h += '<h3>' + SECS[sec] + ' <span class="hint num">' + inr(sum(rows.map(x => x.l.amt))) + '</span></h3><table class="g bk">' + rows.map(x => { const l = x.l, tg = badge(l.src) + (l.nonop ? '<span class="badge">Non-operating</span>' : '') + (l.rule === 'once' ? '<span class="badge">One-time</span>' : '');
      if (l.auto) return '<tr><td>' + esc(l.label) + badge(l.src) + '</td><td class="num">' + inr(l.amt) + '</td><td class="hint" colspan="2">' + (/^(loan|int):/.test(l.id || '') ? 'from loan schedule' : 'computed') + '</td></tr>';
      if (syn) { const ei = (c.synth.extra || []).findIndex(e => e.id === l.key);
        if (ei >= 0) { const p = 'synth.extra.' + ei; return '<tr><td>' + inp(p + '.label', { cls: 'wide' }) + tg + '</td><td>' + amtIn(p + '.amt', l.amt) + '</td><td>' + ruleCell(p, Object.assign({}, c.synth.extra[ei], { cust: 1 })) + '</td><td class="ra"><button class="lnk" data-act="mvExtra" data-arg="' + ei + '" data-d="-1" title="Move up">&#9650;</button> <button class="lnk" data-act="mvExtra" data-arg="' + ei + '" data-d="1" title="Move down">&#9660;</button> <button class="lnk" data-act="delExtra" data-arg="' + esc(l.key) + '">remove</button></td></tr>'; }
        return '<tr><td>' + esc(l.label) + badge(l.src) + (l.lock && !l.anchor ? '<span class="badge lk">locked</span>' : '') + '</td><td><input class="num" data-chg="ov" data-key="' + esc(l.key) + '" value="' + inr(Math.round(l.amt)) + '"></td><td></td><td class="ra">' + (l.anchor ? '' : '<button class="lnk" data-act="lock" data-arg="' + esc(l.key) + '">' + (l.lock ? 'unlock' : 'lock') + '</button>') + '</td></tr>'; }
      const bi = c.base.lines.findIndex(b => b.id === l.id), p = 'base.lines.' + bi; if (l.adj && UI.yr === 0) tgAdj = '<div class="hint">Statements show ' + inr(l.amt) + ': the ledger balance adjusted by ' + inr(l.adj) + ' for the custom heads added above.</div>'; else tgAdj = ''; if (bi < 0) return '<tr><td>' + esc(l.label) + tg + '</td><td class="num">' + inr(l.amt) + '</td><td class="hint" colspan="2">projected</td></tr>';
      return '<tr><td>' + inp(p + '.label', { cls: 'wide' }) + tg + tgAdj + '</td><td>' + amtIn(p + '.amt', c.base.lines[bi].amt) + '</td><td>' + ruleCell(p, c.base.lines[bi]) + '</td><td class="ra">' + (PL.test(sec) ? '<label class="lk1" title="Locked heads keep the exact rate, with no head-wise variation"><input type="checkbox" data-p="' + p + '.lock"' + (c.base.lines[bi].lock ? ' checked' : '') + '> lock</label> ' : '') +
        '<button class="lnk" data-act="mvLine" data-arg="' + bi + '" data-d="-1" title="Move up">&#9650;</button> <button class="lnk" data-act="mvLine" data-arg="' + bi + '" data-d="1" title="Move down">&#9660;</button> <button class="lnk" data-act="delLine" data-arg="' + bi + '">remove</button></td></tr>'; }).join('') +
      '</table>' + (PL.test(sec) ? '' : '<button class="lnk" data-act="addLine" data-arg="' + sec + '">+ add line</button>'); });
  return h + '</div>';
}
function vSched(c) {
  const s = c.sched = Object.assign({ bank: {}, creditors: [], debtors: [] }, c.sched || {}), y = B.Y[0];
  const list = (path, title, total) => { const rows = s[path], tot = sum(rows.map(r => +r.amt || 0)), d = r2(total - tot);
    return '<div class="panel"><h2>' + title + ' <span class="hint">as on ' + yEnd(y) + ' · Balance Sheet figure ' + inr(total) + '</span></h2><table class="g"><tr><th>Party name</th><th class="num" style="width:180px">Amount</th><th style="width:80px"></th></tr>' +
      rows.map((r, i) => '<tr><td>' + inp('sched.' + path + '.' + i + '.item', { cls: 'wide' }) + '</td><td>' + inp('sched.' + path + '.' + i + '.amt', { n: 1 }) + '</td><td><button class="lnk" data-act="delRow" data-arg="sched.' + path + '" data-i="' + i + '">remove</button></td></tr>').join('') +
      '<tr><td><b>Listed</b></td><td class="num"><b>' + inr(tot) + '</b></td><td></td></tr></table><p><button class="lnk" data-act="addRow" data-arg="sched.' + path + '">+ add party</button></p>' +
      (rows.length ? '<p class="hint">' + (Math.abs(d) < 1 ? 'Matches the Balance Sheet figure.' : 'Difference of ' + inr(d) + ' is shown as "Others" on the Balance Sheet. In projected years each party is scaled in the same proportion.') + '</p>' : '<p class="hint">Nothing listed: the Balance Sheet shows one total line. Names are never made up; enter them from the party ledgers.</p>') + '</div>'; };
  if (!s.banks) s.banks = s.bank && s.bank.name ? [Object.assign({ amt: '' }, s.bank)] : [];
  const bt = sum(y.lines.filter(l => l.sec === 'bank').map(l => l.amt)), TY = [['', '—'], ['SB A/c', 'Savings A/c'], ['Current A/c', 'Current A/c'], ['CC A/c', 'Cash Credit A/c'], ['OD A/c', 'Overdraft A/c'], ['FD', 'Fixed Deposit']];
  return '<div class="panel"><h2>Bank accounts <span class="hint">shown by name on the Balance Sheet in place of "Balance with Bank" · total as on ' + yEnd(y) + ': ' + inr(bt) + '</span></h2><table class="g"><tr><th>Bank name</th><th>Branch</th><th style="width:170px">Account type</th><th style="width:190px">Account number</th><th class="num" style="width:170px">Balance</th><th style="width:80px"></th></tr>' +
    s.banks.map((b, i) => '<tr><td>' + inp('sched.banks.' + i + '.name', { cls: 'wide', ph: 'e.g. Canara Bank' }) + '</td><td>' + inp('sched.banks.' + i + '.branch', { ph: 'e.g. Yeshwanthpur' }) + '</td><td>' + sel('sched.banks.' + i + '.type', TY) + '</td><td>' + inp('sched.banks.' + i + '.acno', { ph: 'full number or last 4 digits' }) + '</td><td>' + inp('sched.banks.' + i + '.amt', { n: 1, opt: 1, ph: 'balancing figure' }) + '</td><td><button class="lnk" data-act="delRow" data-arg="sched.banks" data-i="' + i + '">remove</button></td></tr>').join('') +
    '</table><p><button class="lnk" data-act="addBank">+ add bank account</button></p><p class="hint">' + (s.banks.length ? 'Enter each balance as per the passbook or statement. Leave one balance blank: that account takes the remainder so the Balance Sheet stays tallied. Bank names are never made up.' : 'No bank named yet: the Balance Sheet shows a plain "Balance with Bank" line. Add the bank, branch and account number here.') + ' Lender names for loans are set under Loans.</p></div>' +
    '<div class="cols">' + list('creditors', 'Sundry Creditors — party-wise', y.r.creditors) + list('debtors', 'Sundry Debtors — party-wise', y.r.debtors) + '</div>';
}
function vCap(c, y) {
  const r = y.r, st = statusOf(c), syn = c.mode === 'synth', ed = UI.yr === 0; let h = hdr(c, 'Annexure I — ' + (st === 'partnership' ? 'Partners\' Capital and Current Accounts' : natureOf(c) === 'A' ? 'Corpus / General Fund' : 'Capital Account') + ' for the year ended ' + yEnd(y));
  if (st === 'partnership' && r.partners.length) {
    const P = r.partners, row = (label, f, cls) => '<tr class="' + (cls || '') + '"><td>' + label + '</td>' + P.map(p => '<td class="n">' + fmt(f(p)) + '</td>').join('') + '<td class="n">' + fmt(sum(P.map(f))) + '</td></tr>';
    h += '<table class="M"><tr><th>Particulars</th>' + P.map(p => '<th>' + esc(p.name) + '</th>').join('') + '<th>Total</th></tr><tr><td>Profit sharing ratio</td>' + P.map(p => '<td class="n">' + p.ratio + '%</td>').join('') + '<td class="n">' + sum(P.map(p => p.ratio)) + '%</td></tr>' +
      row('<b>Fixed Capital Account</b>', p => p.fixed) + row('<b>Current Account</b> — Opening balance', p => p.curOpen) + row('Add: Capital introduced', p => p.add) + row('Add: Interest on capital', p => p.int) + row('Add: Remuneration', p => p.rem) + row('Add: Share of profit', p => p.share) + row('Less: Drawings', p => p.draw) + row('Current Account — Closing balance', p => p.curClose, 'tot') + '</table>' +
      '<p class="note">Book profit ' + rs(r.bookProfit) + '. Maximum remuneration allowable under Section 40(b): ' + rs(r.maxRem) + '; remuneration provided: ' + rs(r.totRem) + '. Interest on capital is limited to 12% simple interest.</p>';
  } else h += '<table class="T one"><tr><th>Particulars</th><th style="width:22%">Amount</th></tr>' + (r.capOpen ? '<tr><td>Opening balance as per last Balance Sheet</td><td class="n">' + fmt(r.capOpen) + '</td></tr>' : '') + '<tr><td>Add: ' + (r.np >= 0 ? (natureOf(c) === 'A' ? 'Excess of income over expenditure' : 'Net profit for the year') : 'Net loss for the year') + '</td><td class="n">' + fmt(r.np) + '</td></tr>' + (Math.round(r.capAdd) ? '<tr><td>Add: Capital introduced during the year</td><td class="n">' + fmt(r.capAdd) + '</td></tr>' : '') + (Math.round(r.draw) ? '<tr><td>Less: Drawings</td><td class="n">' + fmt(r.draw) + '</td></tr>' : '') + '<tr class="tot"><td>Closing balance</td><td class="n">' + fmt(r.capClose) + '</td></tr></table>';
  let e = '';
  if (ed && st !== 'partnership') e += '<div class="panel no-print"><h2>Edit</h2><div class="grid">' + (syn ? fld2('Opening capital', '<input class="num" data-chg="ovCap" data-key="capOpen" value="' + r.capOpen + '">', y.capPlug === 'capOpen' ? 'derived — type to lock; bank then balances' : y.capPlug === 'capAdd' ? 'new business: capital introduced is derived' : 'locked <button class="lnk" data-act="lock" data-arg="capOpen">unlock</button>') + fld2('Capital introduced', inp('synth.a.capAdd', { n: 1 })) + fld2('Drawings', '<input class="num" data-chg="ovCap" data-key="draw" value="' + r.draw + '">', 'draw' in c.synth.ov ? 'locked <button class="lnk" data-act="lock" data-arg="draw">unlock</button>' : 'derived from profit') : fld2('Opening capital', inp('base.cap.open', { n: 1 })) + fld2('Capital introduced', inp('base.cap.add', { n: 1 })) + fld2('Drawings', inp('base.cap.draw', { n: 1 }))) + '</div></div>';
  if (ed && st === 'partnership') e += '<div class="panel no-print">Partner details are edited under More → Client details.</div>';
  return [h, e];
}
function vFA(c, y) {
  const r = y.r.fa, ed = UI.yr === 0, root = c.mode === 'synth' ? 'synth.fa' : 'base.fa', cols = ['open', 'add1', 'add2', 'del'];
  let e = '', h = '<div class="sh-head anx2"><div class="ttl">Annexure II — Fixed Assets and Depreciation (Income-tax Act, written down value) for the year ended ' + yEnd(y) + '</div></div>' + '<table class="M"><tr><th>Nature of asset</th><th>Opening WDV</th><th>Additions<br>180 days or more</th><th>Additions<br>less than 180 days</th><th>Deletions</th><th>Total</th><th>Rate %</th><th>Depreciation</th><th>Closing WDV</th></tr>' +
    r.rows.filter(b => b.open || b.add1 || b.add2 || b.del || b.close).map(b => '<tr><td>' + esc(b.name) + '</td>' + cols.map(k => '<td class="n">' + fmt(b[k]) + '</td>').join('') + '<td class="n">' + fmt(b.gross) + '</td><td class="n">' + b.rate + '</td><td class="n">' + fmt(b.dep) + '</td><td class="n">' + fmt(b.close) + '</td></tr>').join('') +
    '<tr class="tot"><td>Total</td>' + cols.map(k => '<td class="n">' + fmt(sum(r.rows.map(b => b[k]))) + '</td>').join('') + '<td class="n">' + fmt(r.gross) + '</td><td></td><td class="n">' + fmt(r.dep) + '</td><td class="n">' + fmt(r.net) + '</td></tr></table><p class="note">Additions put to use for less than 180 days carry depreciation at half the rate.</p>';
  if (ed) { const src = getPath(c, root), custom = c.mode !== 'synth' || (src && src.length);
    e += '<div class="panel no-print"><h2>Edit asset blocks</h2>' + (custom ? '<table class="g"><tr><th>Asset</th><th class="num">Rate %</th><th class="num">Opening WDV</th><th class="num">Add ≥180 days</th><th class="num">Add &lt;180 days</th><th class="num">Deletions</th><th></th></tr>' + src.map((b, i) => '<tr><td>' + inp(root + '.' + i + '.name', { cls: 'wide' }) + '</td><td>' + inp(root + '.' + i + '.rate', { n: 1, w: 60 }) + '</td>' + cols.map(k => '<td>' + inp(root + '.' + i + '.' + k, { n: 1, w: 105 }) + '</td>').join('') + '<td><button class="lnk" data-act="delFa" data-arg="' + i + '">remove</button></td></tr>').join('') + '</table><select data-chg="addFa"><option value="">+ add block…</option>' + DEP_BLOCKS.map((d, i) => '<option value="' + i + '">' + d[0] + ' — ' + d[1] + '%</option>').join('') + '</select>' + (c.mode === 'synth' ? ' <button class="lnk" data-act="resetFa">revert to the automatic split</button>' : '')
      : '<p>The total of ' + rs(c.synth.a.fixedAssets) + ' is split across blocks by the industry mix. <button class="btn" data-act="customFa">Customise blocks</button></p>') + '</div>'; }
  return [h, e];
}
function vLoans(c) {
  const fyOpts = B.Y.map((y, i) => [i, y.label + (i === 0 ? ' (base year)' : '')]), mon = ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar'].map((m, i) => [i, m]);
  const secLines = c.mode === 'manual' ? c.base.lines.filter(l => l.sec === 'secured').map(l => [l.id, l.label]) : [];
  let h = '<div class="panel"><h2>Loans and limits <span class="hint">drives interest in the Profit &amp; Loss side, the closing balance on the Balance Sheet and the DSCR</span></h2><table class="g"><tr><th>Name</th><th>Type</th><th class="num">Amount</th><th class="num">Rate %</th><th class="num">Repay months</th><th class="num">Moratorium</th><th>Starts in</th><th>Month</th>' + (secLines.length ? '<th>Replaces books line</th>' : '') + '<th class="num">Subsidy</th><th></th></tr>' +
    c.loans.map((l, i) => '<tr><td>' + inp('loans.' + i + '.name') + '</td><td>' + sel('loans.' + i + '.kind', [['TL', 'Term loan'], ['OD', 'OD / CC limit']]) + '</td><td>' + inp('loans.' + i + '.amount', { n: 1, w: 100 }) + '</td><td>' + inp('loans.' + i + '.rate', { n: 1, w: 55 }) + '</td><td>' + (l.kind === 'OD' ? '' : inp('loans.' + i + '.months', { n: 1, w: 55 })) + '</td><td>' + (l.kind === 'OD' ? '' : inp('loans.' + i + '.morat', { n: 1, w: 55 })) + '</td><td>' + sel('loans.' + i + '.fromYear', fyOpts, { n: 1 }) + '</td><td>' + sel('loans.' + i + '.startMonth', mon, { n: 1 }) + '</td>' + (secLines.length ? '<td>' + sel('loans.' + i + '.link', [['', '—']].concat(secLines)) + '</td>' : '') + '<td>' + (l.kind === 'OD' ? '' : inp('loans.' + i + '.subsidy', { n: 1, opt: 1, w: 85 })) + '</td><td><button class="lnk" data-act="delLoan" data-arg="' + i + '">remove</button></td></tr>').join('') +
    '</table><button class="btn" data-act="addLoan">Add loan</button>' + (c.mode === 'manual' ? ' <span class="hint">For a loan already in the books, set “Starts in” to the first projected year with the outstanding balance, and pick the books line it replaces.</span>' : '') + '</div>';
  B.sch.forEach(({ l, s }) => { h += '<div class="sheet wide">' + hdr(c, 'Repayment Schedule (annual) — ' + esc(l.name)) + '<table class="M"><tr><th>Year</th><th>Opening balance</th><th>Disbursed</th><th>Interest</th><th>Principal repaid</th><th>Total paid</th><th>Closing balance</th></tr>' +
    B.Y.map((y, i) => { const v = s.Y[i]; return v && (v.open || v.disb || v.int) ? '<tr><td>' + y.label + '</td><td class="n">' + fmt(v.open) + '</td><td class="n">' + fmt(v.disb) + '</td><td class="n">' + fmt(v.int) + '</td><td class="n">' + fmt(v.prin) + '</td><td class="n">' + fmt(v.int + v.prin) + '</td><td class="n">' + fmt(l.kind === 'OD' ? +l.amount : v.close) + '</td></tr>' : ''; }).join('') + '</table></div>'; });
  return h;
}

/* ---------- Audit ---------- */
function vAudit(c) {
  const lab = { err: 'Error', warn: 'Check', info: 'Note', ok: 'OK' };
  return '<div class="panel"><h2>Cross-statement audit <span class="hint">re-run on every change</span></h2><table class="g aud">' + B.audit.map(a => '<tr><td style="width:70px"><span class="pill ' + a.sev + '">' + lab[a.sev] + '</span></td><td><b>' + esc(a.t) + '</b><br><span class="mut">' + esc(a.d) + '</span></td></tr>').join('') + '</table></div>';
}

/* ---------- actions ---------- */
const ACT = {
  theme: () => { const d = document.documentElement, t = d.dataset.theme === 'dark' ? 'light' : 'dark'; d.dataset.theme = t; try { localStorage.setItem('finsuite.theme', t); } catch (e) { } },
  tab: a => { UI.tab = a; }, showProj: () => { const o = UI.showProj || (B.Y[UI.yr] && B.Y[UI.yr].kind === 'Projected'); UI.showProj = !o; if (o && B.Y[UI.yr].kind === 'Projected') UI.yr = 0; }, fin: a => { UI.fin = a; }, cma: a => { UI.cma = a; }, yr: a => { UI.yr = +a; }, unit: a => { UI.unit = a; }, part: a => { UI.part = +a; }, reroll: () => { const A = C().assum; A.seed = (+A.seed || 0) + 1; UI.msg = 'Projected figures regenerated (variation set ' + A.seed + ').'; }, clearMsg: () => { UI.msg = ''; },
  selClient: v => { DB.cur = v; UI.yr = 0; UI.log = []; }, openClient: v => { DB.cur = v; UI.yr = 0; UI.log = []; UI.tab = 'fin'; UI.fin = 'stmt'; }, newClient: () => { const c = newClient(); DB.clients.push(c); DB.cur = c.id; UI.tab = 'setup'; },
  delClient: () => { if (!confirm('Delete "' + C().name + '" from this browser? This cannot be undone unless you have a backup.')) return; DB.clients = DB.clients.filter(c => c.id !== DB.cur); if (!DB.clients.length) DB.clients.push(sample(1)); DB.cur = DB.clients[0].id; },
  sample: a => { const c = sample(+a); DB.clients = DB.clients.filter(x => x.sampleNo !== +a); DB.clients.push(c); DB.cur = c.id; UI.tab = 'fin'; UI.fin = 'stmt'; UI.yr = 0; },
  backup: () => dl(new Blob([JSON.stringify({ finsuite: 1, client: C() }, null, 1)], { type: 'application/json' }), slug(C().name) + '_finsuite.json'),
  setMode: a => { const c = C(); if (a === c.mode) return; if (a === 'manual') { const y = B.Y[0]; c.base = { label: c.fy, lines: y.lines.filter(l => !l.auto).map(l => ({ id: uid(), sec: l.sec, label: l.label, amt: l.amt, key: l.key, src: l.src, lk: l.lk })), fa: clone(y.fa), cap: clone(y.cap), partners: y.r.partners.map(p => ({ name: p.name, ratio: p.ratio, fixed: p.fixed, curOpen: p.curOpen, add: p.add, draw: p.draw, intRate: p.intRate, rem: p.rem })) }; } c.mode = a; },
  addPartner: () => { const c = C(), a = c.mode === 'synth' ? c.synth.partners : c.base.partners; a.push(c.mode === 'synth' ? { name: 'Partner ' + (a.length + 1), ratio: 0 } : { name: 'Partner ' + (a.length + 1), ratio: 0, fixed: 0, curOpen: 0, add: 0, draw: 0, intRate: 12, rem: 0 }); c.statusHint = 'partnership'; },
  delPartner: a => { const c = C(); (c.mode === 'synth' ? c.synth.partners : c.base.partners).splice(+a, 1); },
  addCustom: () => { const c = C(), g = id => document.getElementById(id), label = (g('nh_label').value || '').trim(), pl = PLACES.find(p => p[0] === g('nh_place').value); if (!label) { UI.msg = 'Type a name for the new head first.'; return; }
    const o = { sec: pl[2], label, amt: num(g('nh_amt').value) || 0, src: 'custom', cust: 1, rule: g('nh_rule').value, rp: g('nh_rp').value.trim() === '' ? '' : num(g('nh_rp').value), nonop: pl[3] ? 1 : 0 };
    if (o.rule === 'pct' && blank(o.rp)) o.rp = +c.assum.expG || 0;
    if (c.mode === 'synth') c.synth.extra.push(Object.assign({ id: 'e_' + uid() }, o)); else c.base.lines.push(Object.assign({ id: uid(), key: 'c_' + uid() }, o));
    const lib = custLib().filter(n => n.toLowerCase() !== label.toLowerCase()); lib.unshift(label); try { localStorage.setItem('finsuite.heads', JSON.stringify(lib.slice(0, 200))); } catch (e) { }
    UI.msg = '"' + label + '" added under ' + pl[1] + '.'; },
  mvLine: (a, el) => { const L = C().base.lines, i = +a, d = +el.dataset.d; let j = i + d; while (j >= 0 && j < L.length && L[j].sec !== L[i].sec) j += d; if (j >= 0 && j < L.length) { const t = L[i]; L[i] = L[j]; L[j] = t; } },
  mvExtra: (a, el) => { const L = C().synth.extra, i = +a, d = +el.dataset.d; let j = i + d; while (j >= 0 && j < L.length && L[j].sec !== L[i].sec) j += d; if (j >= 0 && j < L.length) { const t = L[i]; L[i] = L[j]; L[j] = t; } },
  addLine: sec => { const c = C(), label = prompt('Name of the new line under ' + SECS[sec] + ':'); if (!label) return; if (c.mode === 'synth') c.synth.extra.push({ id: 'e_' + uid(), sec, label, amt: 0, src: 'manual' }); else c.base.lines.push({ id: uid(), sec, label, amt: 0, src: 'manual', key: keyOf(sec, label) }); },
  delLine: a => { C().base.lines.splice(+a, 1); }, delExtra: k => { const s = C().synth; s.extra = s.extra.filter(e => e.id !== k); },
  ov: (v, el) => { const c = C(), s = c.synth, k = el.dataset.key, l = B.Y[0].lines.find(x => x.key === k); if (!l) return; if (l.anchor) s.a[l.anchor] = num(v); else if (l.extra) s.extra.find(e => e.id === k).amt = num(v); else if (String(v).trim() === '') { delete s.ov[k]; delete s.srcOv[k]; } else { s.ov[k] = num(v); if (!s.srcOv[k]) s.srcOv[k] = 'manual'; } },
  ovCap: (v, el) => { const s = C().synth, k = el.dataset.key; if (String(v).trim() === '') delete s.ov[k]; else s.ov[k] = num(v); },
  lock: k => { const s = C().synth; if (k in s.ov) { delete s.ov[k]; delete s.srcOv[k]; } else { const l = B.Y[0].lines.find(x => x.key === k); s.ov[k] = l ? l.amt : (k === 'capOpen' ? B.Y[0].r.capOpen : B.Y[0].r.draw); if (l) s.srcOv[k] = l.src; } },
  customFa: () => { C().synth.fa = clone(B.Y[0].fa); }, resetFa: () => { C().synth.fa = []; },
  addFa: v => { if (v === '') return; const c = C(), d = DEP_BLOCKS[+v], a = c.mode === 'synth' ? c.synth.fa : c.base.fa; a.push({ name: d[0], rate: d[1], open: 0, add1: 0, add2: 0, del: 0 }); },
  delFa: a => { const c = C(); (c.mode === 'synth' ? c.synth.fa : c.base.fa).splice(+a, 1); },
  addLoan: () => { const c = C(); c.loans.push({ id: uid(), name: 'Term Loan' + (c.loans.length ? ' ' + (c.loans.length + 1) : ''), kind: 'TL', amount: 0, rate: 10.5, months: 60, morat: 0, fromYear: c.mode === 'synth' ? 0 : 1, startMonth: 0 }); },
  delLoan: a => { C().loans.splice(+a, 1); },
  postDoc: id => { const c = C(), d = c.docs.find(x => x.id === id); UI.msg = postDoc(c, d); d.posted = 1; }, delDoc: id => { const c = C(); c.docs = c.docs.filter(x => x.id !== id); },
  delBank: id => { const c = C(); c.bank = c.bank.filter(x => x.id !== id); classifyBank(c); },
  postBank: () => { const c = C(), r = postBank(c); UI.msg = 'Bank summary posted.' + (r.emi ? ' EMIs ' + inr(r.emi) + ' split into interest ' + inr(r.emiInt) + ' and principal ' + inr(r.emiPrin) + '.' : '') + (r.draw ? ' Drawings ' + inr(r.draw) + ' taken to capital.' : '') + (r.review ? ' ' + r.review + ' transaction(s) still need review and were not posted.' : ''); },
  reclass: () => { const c = C(); c.bank.forEach(s => s.txns.forEach(t => { delete t.user; delete t.pair; })); classifyBank(c); },
  txnCat: (v, el) => { const t = C().bank[+el.dataset.s].txns[+el.dataset.i]; t.cat = v; t.user = 1; learnToken(t.narr, v); },
  catF: a => { UI.catF = a; UI.page = 0; }, pg: a => { UI.page = Math.max(0, UI.page + (+a)); },
  bridgeOpen: async () => { UI.bridge = { msg: 'Checking…', cos: [], sel: '' }; refresh(); await ACT.bridgeTest(1); }, bridgeClose: () => { UI.bridge = null; },
  bridgeSave: () => { const u = document.getElementById('bm_url'), p = document.getElementById('bm_port'); if (!u) return; try { localStorage.setItem('finsuite.bridge', u.value.trim() || 'http://127.0.0.1:9190'); localStorage.setItem('finsuite.tallyPort', String(parseInt(p.value, 10) || 9000)); } catch (e) { } },
  bridgeTest: async keep => { if (keep !== 1) ACT.bridgeSave(); const b = UI.bridge || (UI.bridge = {}), r = await bridgeCheck(), L = []; L.push(r.ping ? '✓ Bridge is running' : '✗ Bridge not running — set up FinSuite Auto once on this PC (it then starts by itself at every login)');
    if (r.ping) L.push(r.cos.length ? '✓ TallyPrime answering: ' + r.cos.length + (r.cos.length === 1 ? ' company open' : ' companies open') : (r.err ? '✗ TallyPrime not answering (' + r.err + ')' : '✗ TallyPrime is running but no company is open') + ' — open the company and enable F1 Help → Settings → Connectivity → Client/Server: Both, port ' + bridgeCfg().port);
    b.ok = r.ping && r.cos.length > 0; b.cos = r.cos; const cur = r.cos.find(x => x.cur) || (r.cos.length === 1 ? r.cos[0] : null); if (!r.cos.some(x => x.port + '|' + x.name === b.sel)) b.sel = cur ? cur.port + '|' + cur.name : ''; b.msg = L.join('\n'); },
  bridgeSel: v => { if (UI.bridge) UI.bridge.sel = v; },
  addBank: () => { const s = C().sched = C().sched || {}; (s.banks = s.banks || []).push({ name: '', branch: '', type: '', acno: '', amt: '' }); },
  rzOn: () => { const s = C().synth; if (s.rz) s.rz.on = true; else s.rz = rzDefault(C()); }, rzOff: () => { const s = C().synth; if (s.rz) s.rz.on = false; },
  rzTog: (v, el) => { const rz = C().synth.rz, i = v.indexOf('|'), sec = v.slice(0, i), l = v.slice(i + 1); if (!rz) return; rz[sec] = (rz[sec] || []).filter(x => x !== l); if (el.checked) rz[sec].push(l); },
  rzAdd: () => { const rz = C().synth.rz, n = document.getElementById('rz_new'), sec = document.getElementById('rz_sec').value, l = (n.value || '').trim(); if (!rz || !l) return; rz.custom = rz.custom || []; if (!rzOptions(C())[sec].some(x => x.toLowerCase() === l.toLowerCase())) rz.custom.push({ sec, label: l }); const real = rzOptions(C())[sec].find(x => x.toLowerCase() === l.toLowerCase()) || l; if (!(rz[sec] || []).includes(real)) (rz[sec] = rz[sec] || []).push(real); },
  rzRoll: () => { const s = C().synth; s.seed = (+s.seed || 0) + 1; },
  rzFetch: async () => { const c = C(); try { const r = await bridgeCheck(); if (!r.ping) throw new Error('the bridge is not running (More → TallyPrime Bridge)'); const co = r.cos.find(x => x.cur) || (r.cos.length === 1 ? r.cos[0] : null); if (!co) throw new Error(r.cos.length ? 'more than one company is open; make the right one active in TallyPrime' : 'no company is open in TallyPrime');
      const t = await tallyFetch(c, co), v = Math.abs(sum(t.led.filter(l => /^sales accounts$/i.test(l.primary || '')).map(l => l.close))); if (!v) throw new Error('no balance under Sales Accounts for ' + t.period); c.synth.a.sales = Math.round(v); UI.msg = 'Turnover ' + inr(Math.round(v)) + ' read from ' + co.name + ' for ' + t.period + '.'; } catch (e) { UI.msg = 'Could not fetch the turnover: ' + (e.message || e); } },
  tallyFetch: async () => { const c = C(), b = UI.bridge || {}, sp = (b.sel || '').split('|'), co = b.sel ? { port: sp[0], name: sp.slice(1).join('|') } : null; if (b.cos && b.cos.length > 1 && !co) { b.msg = 'Choose the company to read.'; return; }
    try { const t = await tallyFetch(c, co); if (!t.led.length) throw new Error('no ledgers returned'); c.docs = (c.docs || []).filter(d => d.type !== 'tally'); c.docs.push({ id: uid(), name: 'TallyPrime live — ' + (t.company ? t.company + ' — ' : '') + t.period, type: 'tally', title: 'Tally — ' + t.led.length + ' ledgers', fields: [F('n', 'Ledgers read', t.led.length, 't')], led: t.led, stock: t.stock }); UI.bridge = null; UI.tab = 'data'; UI.msg = 'Fetched ' + t.led.length + ' ledgers' + (t.company ? ' from ' + t.company : '') + ' for ' + t.period + '. Review and post under Documents read.'; }
    catch (e) { const m = 'Could not read from Tally (' + (e.message || e) + '). Check the TallyPrime Bridge, or use the TDL export (Option 1).'; if (UI.bridge) UI.bridge.msg = m; else UI.msg = m; } },
  print: () => { if (UI.tab === 'fin' && UI.fin !== 'stmt') { UI.fin = 'stmt'; refresh(); } window.print(); }, excel: () => exportExcel(C(), B).catch(e => { UI.msg = 'Excel export failed: ' + e.message; refresh(); })
};
function dl(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
async function takeFiles(files) {
  const c = C(); UI.log = []; UI.msg = 'Reading ' + files.length + ' file(s)…'; refresh();
  for (const f of files) { try { await ingestFile(c, f, UI.log); } catch (e) { UI.log.push({ name: f.name, note: 'error: ' + (e.message || e) }); } }
  if ((c.bank || []).length) classifyBank(c);
  const cl = (c.docs || []).find(d => d.gstin); if (cl) { if (!c.gstin) c.gstin = cl.gstin; if (!c.pan) c.pan = cl.gstin.slice(2, 12); if (c.name === 'New Client' && cl.legal) c.name = cl.legal; }
  UI.msg = UI.log.length + ' file(s) processed. Check the figures below and post them to the books.'; save(); refresh();
}
async function entryFiles(items) { const out = []; const walk = e => new Promise(res => { if (e.isFile) e.file(f => { out.push(f); res(); }, () => res()); else if (e.isDirectory) { const rd = e.createReader(), all = []; const more = () => rd.readEntries(async es => { if (!es.length) { for (const x of all) await walk(x); res(); } else { all.push(...es); more(); } }, () => res()); more(); } else res(); });
  for (const it of items) { const e = it.webkitGetAsEntry && it.webkitGetAsEntry(); if (e) await walk(e); else if (it.getAsFile) { const f = it.getAsFile(); if (f) out.push(f); } } return out; }
function bind() {
  // an edit followed straight away by a button press: hold the re-render until the press lands, so the first click is never lost
  let held = false, dirty = false; const flush = () => { if (dirty) { dirty = false; refresh(); } };
  document.addEventListener('mousedown', () => { held = true; }, true);
  document.addEventListener('mouseup', () => { held = false; setTimeout(flush, 0); }, true);
  const redraw = () => { if (held) dirty = true; else refresh(); };
  document.addEventListener('click', async e => { const el = e.target.closest('[data-act]'); if (!el) return; const f = ACT[el.dataset.act]; if (!f) return; e.preventDefault(); if (dirty) { try { B = buildYears(C()); B.audit = audit(C(), B); } catch (x) { } } dirty = false; await f(el.dataset.arg, el); save(); refresh(); });
  document.addEventListener('change', async e => { const el = e.target, c = C();
    if (el.dataset.file === 'files') { const fs = [...el.files]; if (fs.length) await takeFiles(fs); return; }
    if (el.dataset.file === 'restore') { const f = el.files[0]; if (!f) return; try { const j = JSON.parse(await f.text()), cl = j.client || j; if (!cl.synth || !cl.assum) throw new Error('not a FinSuite backup'); cl.id = uid(); DB.clients.push(cl); DB.cur = cl.id; UI.msg = 'Restored "' + cl.name + '".'; } catch (x) { UI.msg = 'Restore failed: ' + x.message; } save(); refresh(); return; }
    if (el.dataset.p) { const v = el.type === 'checkbox' ? el.checked : el.dataset.n != null ? (el.value.trim() === '' ? (el.dataset.opt != null ? '' : 0) : num(el.value)) : el.value; setPath(c, el.dataset.p, v); save(); redraw(); }
    else if (el.dataset.chg) { await ACT[el.dataset.chg](el.value, el); save(); redraw(); } });
  document.addEventListener('focusout', e => { const el = e.target; if (el.dataset && el.dataset.note) { const c = C(); c.dpr.notes[el.dataset.note] = el.innerText; save(); } });
  document.addEventListener('dragover', e => { if (document.getElementById('drop')) { e.preventDefault(); document.getElementById('drop').classList.add('over'); } });
  document.addEventListener('dragleave', () => { const d = document.getElementById('drop'); if (d) d.classList.remove('over'); });
  document.addEventListener('drop', async e => { if (!document.getElementById('drop')) return; e.preventDefault(); const fs = await entryFiles([...e.dataTransfer.items]); if (fs.length) await takeFiles(fs); });
}
window.addEventListener('DOMContentLoaded', () => { try { document.documentElement.dataset.theme = localStorage.getItem('finsuite.theme') === 'dark' ? 'dark' : 'light'; } catch (e) { } if (window.pdfjsLib) pdfjsLib.GlobalWorkerOptions.workerSrc = window.FS_WORKER || 'lib/pdf.worker.min.js'; load(); bind(); refresh(); });
