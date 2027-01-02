/* Fin Desk credit engine: schemes, project cost & means of finance, bank-norm optimiser, stress test */
'use strict';
const SCHEMES = {
  general: { n: 'General MSME Bank Loan', margin: 25, wcMargin: 25, note: 'Typical bank margin: 25% on fixed assets and on working capital; the bank\'s own norm applies.' },
  pmegp: { n: 'PMEGP', margin: 10, wcMargin: 10, note: 'Margin money subsidy 15% / 25% (general, urban / rural) or 25% / 35% (special category, urban / rural). Own contribution 10% (general) or 5% (special). Subsidy is held in a term deposit for 3 years and then adjusted against the loan; the interest treatment on that portion is as per the bank\'s practice (shown here as nil). Confirm the scheme\'s current validity and norms with the bank or KVIC. Ceiling on project cost: ₹ 50 lakh manufacturing, ₹ 20 lakh service or trading.' },
  mudra: { n: 'PM Mudra Yojana (PMMY)', margin: 10, wcMargin: 10, note: 'Shishu up to ₹ 50,000 · Kishor up to ₹ 5 lakh · Tarun up to ₹ 10 lakh · Tarun Plus up to ₹ 20 lakh. Collateral-free.' },
  cgtmse: { n: 'CGTMSE-covered Collateral-free Loan', margin: 25, wcMargin: 25, cgFee: 0, note: 'Collateral-free credit up to ₹ 10 crore under guarantee cover (ceiling from 1 April 2025). Annual guarantee fee as per the bank\'s sanction (editable) is charged to the Profit & Loss side.' }
};
const mudraCat = v => v <= 0 ? '-' : v <= 50000 ? 'Shishu' : v <= 500000 ? 'Kishor' : v <= 1000000 ? 'Tarun' : v <= 2000000 ? 'Tarun Plus' : 'Above the Mudra ceiling of ₹ 20 lakh';
function projDefaults(c) {
  c.proj = Object.assign({ bizMode: 'existing', /* never 'new' by default: opening the project report or exporting must not change the statements */ facility: 'TL', scheme: 'general', cat: 'general', area: 'urban', rate: 10.5, months: 84, morat: 0, wcRate: 11, cost: null }, c.proj || {});
  return c.proj;
}
// loans the user entered directly (not built from a scheme): when only these exist, the report presents the unit as it is actually financed
function ownLoans(c) { return c.loans.some(l => l.id === 'schTL' || l.id === 'schWC') ? [] : c.loans.filter(l => +l.amount > 0); }
// the finance the report asks for, with its own terms: the loan built from the scheme; else the loans of the client; else the terms in Report set-up. A loan already running is never taken for the one asked for
function askedLoans(c, od) { const s = c.loans.find(l => l.id === (od ? 'schWC' : 'schTL')); if (s) return [s]; const o = ownLoans(c).filter(l => (l.kind === 'OD') === !!od), p = projDefaults(c); return o.length ? o : [{ rate: od ? p.wcRate : p.rate, months: p.months, morat: p.morat }]; }
function projectCost(c, B) {
  const p = projDefaults(c);
  if (p.cost && p.cost.length) return p.cost.map(x => ({ item: x.item, amt: +x.amt || 0, type: x.type || 'fixed' }));
  const a = agg(B, 0), wc = Math.max(0, R(a.debtors + a.stock + a.cash - a.creditors - a.otherCL));
  if (ownLoans(c).length) return B.Y[0].r.fa.rows.filter(b => b.close > 0).map(b => ({ item: b.name, amt: b.close, type: 'fixed' })).concat([{ item: 'Investments, deposits and advances', amt: R(a.invest + a.loansAdv), type: 'fixed' }, { item: 'Stock', amt: R(a.stock), type: 'wc' }, { item: 'Receivables', amt: R(a.debtors), type: 'wc' }, { item: 'Cash and bank balances', amt: R(a.cash + a.bank), type: 'wc' }]).filter(x => x.amt > 0);
  if (p.bizMode === 'new') return B.Y[0].r.fa.rows.filter(b => b.gross > 0).map(b => ({ item: b.name, amt: b.gross, type: 'fixed' })).concat([{ item: 'Working capital requirement (one operating cycle)', amt: wc, type: 'wc' }]);
  const a1 = B.Y[1] ? agg(B, 1) : a, inc = Math.max(0, R((a1.debtors + a1.stock - a1.creditors) - (a.debtors + a.stock - a.creditors)));
  return [{ item: 'Proposed additions to fixed assets', amt: +(c.assum.capex || [])[0] || 0, type: 'fixed' }, { item: 'Additional working capital requirement', amt: p.facility === 'TL' ? inc : wc, type: 'wc' }];
}
function meansOfFinance(c, B) {
  const p = projDefaults(c), S = SCHEMES[p.scheme], cost = projectCost(c, B), F = sum(cost.filter(x => x.type !== 'wc').map(x => x.amt)), W = sum(cost.filter(x => x.type === 'wc').map(x => x.amt)), total = F + W;
  let mF = blank(p.marginPct) ? S.margin : +p.marginPct, mW = blank(p.marginPct) ? S.wcMargin : +p.marginPct, subPct = 0; const notes = [];
  if (p.scheme === 'pmegp') { const sp = p.cat === 'special', ru = p.area === 'rural'; mF = mW = sp ? 5 : 10; subPct = sp ? (ru ? 35 : 25) : (ru ? 25 : 15);
    const cap = wordNat(c) === 'M' ? 5000000 : 2000000; if (total > cap) notes.push('Project cost exceeds the PMEGP ceiling of ₹ ' + inr(cap) + ' for this activity; subsidy is computed on the ceiling.'); }
  const wantTL = p.facility !== 'WC', wantWC = p.facility !== 'TL';
  const r10 = v => Math.round(v / 10) * 10; /* loan amounts in tens */ let tl = wantTL ? r10(F * (1 - mF / 100)) : 0, wcl = wantWC ? r10(W * (1 - mW / 100)) : 0; const ol = ownLoans(c);
  let other = 0; if (ol.length && !(p.cost && p.cost.length)) { const a = agg(B, 0); tl = R(a.tl); wcl = R(a.od); other = R(a.creditors + a.otherCL + a.unsecured); notes.push('Existing unit: assets and their financing are shown as per the Balance Sheet for ' + a.label + '.'); }
  else if (ol.length) { tl = sum(ol.filter(l => l.kind !== 'OD').map(l => +l.amount)); wcl = sum(ol.filter(l => l.kind === 'OD').map(l => +l.amount)); notes.push('Bank finance is shown as per the loans entered for this client.'); }
  let subsidy = 0;
  if (subPct) { const cap = wordNat(c) === 'M' ? 5000000 : 2000000; subsidy = Math.min(R(Math.min(total, cap) * subPct / 100), tl || wcl); }
  if (p.scheme === 'mudra') { notes.push('Mudra category for a total loan of ₹ ' + inr(tl + wcl) + ': ' + mudraCat(tl + wcl) + '.'); if (tl + wcl <= 50000) notes.push('Shishu loans normally carry nil margin.'); }
  if (p.scheme === 'cgtmse' && tl + wcl > 100000000) notes.push('Loan exceeds the ₹ 10 crore guarantee ceiling.');
  const own = total - tl - wcl - other;
  return { cost, F, W, total, tl, wcl, other, own, ownPct: total ? own / total * 100 : 0, subsidy, subPct, mF: +mF.toFixed(2), mW: +mW.toFixed(2), notes, scheme: S };
}
function applyScheme(c) {
  const p = projDefaults(c), B = buildYears(c), m = meansOfFinance(c, B), from = p.bizMode === 'new' ? 0 : 1;
  c.loans = c.loans.filter(l => l.id !== 'schTL' && l.id !== 'schWC');
  if (m.tl > 0) c.loans.push({ id: 'schTL', name: 'Term Loan' + (p.scheme === 'general' ? '' : ' (' + m.scheme.n.replace(/ \(.*/, '') + ')'), kind: 'TL', amount: m.tl, rate: +p.rate || 0, months: +p.months || 60, morat: +p.morat || 0, fromYear: from, startMonth: +p.startMonth || 0, subsidy: m.subsidy, cgFee: p.scheme === 'cgtmse' ? (blank(p.cgFee) ? SCHEMES.cgtmse.cgFee : +p.cgFee) : 0 });
  if (m.wcl > 0) c.loans.push({ id: 'schWC', name: 'Working Capital Limit (CC / OD)', kind: 'OD', amount: m.wcl, rate: +p.wcRate || 0, fromYear: from, startMonth: 0, cgFee: p.scheme === 'cgtmse' ? (blank(p.cgFee) ? SCHEMES.cgtmse.cgFee : +p.cgFee) : 0 });
  if (p.cost && p.cost.length) { if (c.mode === 'synth' && p.bizMode === 'new') { c.synth.a.fixedAssets = m.F; } else if (p.bizMode !== 'new') { c.assum.capex = c.assum.capex || []; c.assum.capex[0] = m.F; } }
  return m;
}
function bankMetrics(c, B) {
  const rows = B.Y.map((y, i) => { const a = agg(B, i), cl = a.cl + a.cmNext; return { label: a.label, i, dscr: a.dscr, cr: cl > 0 ? a.ca / cl : null, tol: a.capital > 0 ? (a.liab - a.capital) / a.capital : Infinity, a }; });
  const use = rows.length > 1 ? rows.filter(r => r.i > 0 || B.Y[0].synth) : rows, ds = dscrSet(B);
  const crs = use.filter(r => r.cr != null).map(r => r.cr);
  return { rows, use, minDscr: ds.min, avgDscr: ds.avg, minCR: crs.length ? Math.min(...crs) : null, maxTol: Math.max(...use.map(r => r.tol)) };
}
/* how a bank will read the proposal: the usual norms, each marked met (true), borderline (null) or not met (false), with what to do about it */
function bankReady(c, B) { const bm = bankMetrics(c, B), ds = dscrSet(B), m = meansOfFinance(c, B), rows = [], add = (ok, t, d) => rows.push([ok, t, d]), f2 = v => v == null || !isFinite(v) ? '-' : v.toFixed(2);
  const tls = c.loans.filter(l => l.kind !== 'OD' && +l.amount > 0);
  if (ds.rows.length) { add(ds.min >= 1.25, 'DSCR in the weakest year: ' + f2(ds.min), ds.min >= 1.25 ? 'At or above 1.25, the usual minimum.' : 'Below the usual minimum of 1.25. Lengthen the repayment period, add a moratorium, reduce the loan or bring in more capital.');
    add(ds.avg >= 1.5, 'Average DSCR: ' + f2(ds.avg), ds.avg >= 1.5 ? 'At or above 1.50, the usual average asked for.' : 'Below 1.50, the average banks usually ask for over the loan period.');
    if (natureOf(c) !== 'A') { const sh = ds.rows.filter(a => a.draw > 0 && a.accr - a.draw < a.service); add(!sh.length, 'Repayment after drawings', sh.length ? 'In ' + sh.length + ' year(s), from ' + sh[0].label + ', the cash left after drawings does not cover the instalments. Reduce drawings or lengthen the repayment period.' : 'Cash left after drawings covers the instalments in every year.'); } }
  else if (tls.length) add(null, 'DSCR', 'No year of repayment falls within the years shown. Check the amount and period of the loan in EZ.');
  if (bm.minCR != null) add(bm.minCR >= 1.33 ? true : bm.minCR >= 1.17 ? null : false, 'Current ratio at its lowest: ' + f2(bm.minCR), bm.minCR >= 1.33 ? 'At or above the benchmark of 1.33.' : bm.minCR >= 1.17 ? 'Between 1.17 and 1.33: accepted by many banks for small units, but below the benchmark of 1.33.' : 'Below 1.17. Reduce short-term borrowings or drawings, or bring in long-term funds.');
  if (isFinite(bm.maxTol)) add(bm.maxTol <= 3 ? true : bm.maxTol <= 4 ? null : false, 'Outside liabilities to capital at its highest: ' + f2(bm.maxTol), bm.maxTol <= 3 ? 'Within 3 times the capital.' : bm.maxTol <= 4 ? 'Between 3 and 4 times the capital: on the higher side.' : 'More than 4 times the capital. Retain profit, reduce drawings or bring in capital.'); else add(false, 'Capital is nil or negative', 'Outside liabilities cannot be set against capital. Bring in capital or retain profit before applying.');
  if (m.total > 0 && c.loans.some(l => l.id === 'schTL' || l.id === 'schWC')) add(m.ownPct >= 24.9 ? true : m.ownPct >= 14.9 ? null : false, 'Promoter\'s contribution: ' + m.ownPct.toFixed(1) + '% of the cost', m.ownPct >= 24.9 ? 'At or above 25%, the usual margin.' : 'Below 25%, the usual margin on a general bank loan (schemes such as Mudra and PMEGP ask for less). Give the full cost of what is bought, or reduce the loan.');
  if (tls.length) { const need = Math.max.apply(null, tls.map(l => Math.ceil(((+l.fromYear || 0) * 12 + (+l.startMonth || 0) + (+l.morat || 0) + (+l.months || 0)) / 12))), long = Math.max.apply(null, tls.map(l => (+l.morat || 0) + (+l.months || 0)));
    add(need <= B.Y.length, 'Projections for the whole repayment period', need <= B.Y.length ? 'Every year of repayment is shown.' : 'The loan runs for ' + need + ' years from the base year but ' + B.Y.length + ' are shown. Raise Projected years (10 at the most); a bank asks for projections for the full period of the loan.');
    if (long > 120) add(null, 'Repayment period of ' + (long / 12).toFixed(1) + ' years', 'Term loans to small businesses usually run 3 to 10 years including the moratorium. Confirm the period with the bank.'); }
  const od = B.Y.filter(y => y.lines.some(l => l.key === 'odAuto')), loss = B.Y.filter((y, i) => i > 0 && y.r.np < 0);
  add(!od.length, 'Funds in every year', od.length ? 'Funds fall short in ' + od.map(y => y.label).join(', ') + '. Reduce drawings, bring in capital or ask for a working capital limit.' : 'No year shows a shortage of funds.');
  add(!loss.length, 'Profit in every year', loss.length ? 'A loss is shown in ' + loss.map(y => y.label).join(', ') + '. A bank does not lend against projected losses without a clear reason.' : 'No year shows a loss.');
  if (B.verify) add(!B.verify.fails.length, 'Double-check of the workings', B.verify.fails.length ? 'A working does not agree. Open the checks and clear it before submitting.' : 'Every working agrees when done a second time.');
  if (c.mode === 'synth' || /estimat/i.test(c.baseKind || '')) add(null, 'Base year figures are estimates', 'A bank compares the past years with the returns filed (income-tax return, GST returns) and the bank statements. Make sure the base year agrees with them, or replace it with the actual figures under Books.');
  add(null, 'Papers usually asked for', 'KYC of the applicant, Udyam registration, GST returns, income-tax returns with statements for the last 2 to 3 years, bank statements for 6 to 12 months, statements of running loans, quotations for what is to be bought and details of the security offered.');
  return rows; }
/* Optimise for bank norms. Only the estimates for projected years are moved (growth by not more than 3 points, expense rise by not more than 2 points, gross margin within the industry band, drawings,
   and the period of a loan that is proposed, never one already running); actual figures are never touched. Each step is tried on its own and kept
   only if it brings the norms nearer without adding a new point in Bank check and with every Balance Sheet still tallying. Everything can be undone. */
function optimize(c) {
  const A = c.assum, ind = getInd(c), B0 = buildYears(c), r0 = B0.Y[0].r, isNewLoan = l => l.kind !== 'OD' && (/^sch/.test(l.id || '') || (+l.fromYear || 0) >= 1) && (+l.months || 0) > 0;
  const undo = { g: A.g, expG: A.expG, drawPct: A.drawPct, gp: A.gp, months: c.loans.map(l => [l.id, l.months]) };
  const eff = { g: +A.g || 0, expG: +A.expG || 0, drawPct: blank(A.drawPct) ? /* the share the projections themselves use */ (() => { const P = B0.Y.slice(1).map((y, i) => agg(B0, i + 1)), e = sum(P.map(a => Math.max(0, a.np + a.partnerPay))); return e > 0 ? R(Math.min(.95, sum(P.map(a => a.draw)) / e) * 100) : 60; })() : +A.drawPct, gp: blank(A.gp) ? (r0.sales ? r2(r0.gp / r0.sales * 100) : null) : +A.gp };
  const before = Object.assign({}, eff, { months: c.loans.map(l => +l.months || 0) }), hasGP = eff.gp != null && !isIE(c), gpMax = hasGP ? Math.max(eff.gp, Math.min(ind.gr[1] || eff.gp + 3, eff.gp + 3)) : 0, canDraw = natureOf(c) !== 'A';
  const read = () => { const Bn = buildYears(c), m = bankMetrics(c, Bn), ds = dscrSet(Bn); let pts = 0; try { pts = bankCheck(c, Bn).items.filter(i => i.sev === 'err' || i.sev === 'warn').length; } catch (e) { } return { minDscr: ds.rows.length ? ds.min : null, avgDscr: ds.rows.length ? ds.avg : null, minCR: m.minCR, maxTol: m.maxTol, pts, tally: Bn.Y.every(y => Math.abs(y.r.diff) < 0.5) }; };
  const met = m => ({ d: m.minDscr == null || m.minDscr >= 1.25, a: m.avgDscr == null || m.avgDscr >= 1.5, c: m.minCR == null || m.minCR >= 1.33, t: isFinite(m.maxTol) && m.maxTol <= 3 });
  const gapOf = m => (m.minDscr == null ? 0 : Math.max(0, 1.25 - m.minDscr) / 1.25) + (m.avgDscr == null ? 0 : Math.max(0, 1.5 - m.avgDscr) / 1.5) + (m.minCR == null ? 0 : Math.max(0, 1.33 - m.minCR) / 1.33) + (!isFinite(m.maxTol) ? 5 : Math.max(0, m.maxTol - 3) / 3);
  const push = () => ['g', 'expG', 'drawPct', 'gp'].forEach(k => { if (eff[k] !== before[k]) A[k] = eff[k]; else if (undo[k] === undefined) delete A[k]; else A[k] = undo[k]; }); /* only what is really moved (and so listed) is written */
  /* each lever: [try it, take it back] */
  const lev = [
    canDraw ? [() => { if (eff.drawPct > 20) { eff.drawPct = Math.max(20, eff.drawPct - 5); return 1; } }, () => { eff.drawPct += 5; }] : null,
    [() => { const l = c.loans.find(l => isNewLoan(l) && +l.months < 84); if (l) { l._was = l.months; l.months = Math.min(84, +l.months + 12); return 1; } }, () => { const l = c.loans.find(l => l._was != null); if (l) { l.months = l._was; } }],
    [() => { if (eff.expG > Math.max(3, before.expG - 2)) { eff._e = eff.expG; eff.expG = Math.max(3, before.expG - 2, r2(eff.expG - 0.5)); return 1; } }, () => { eff.expG = eff._e; }],
    [() => { if (hasGP && eff.gp < gpMax) { eff._p = eff.gp; eff.gp = Math.min(gpMax, r2(eff.gp + 0.25)); return 1; } }, () => { eff.gp = eff._p; }],
    [() => { if (eff.g < Math.min(15, before.g + 3)) { eff._g = eff.g; eff.g = r2(eff.g + 0.5); return 1; } }, () => { eff.g = eff._g; }]
  ].filter(Boolean);
  const m0 = read(); let m = m0, it = 0; const dead = new Set();
  while (it++ < 80 && gapOf(m) > 1e-9 && dead.size < lev.length) {
    let done = false;
    for (let j = 0; j < lev.length && !done; j++) { if (dead.has(j)) continue; if (!lev[j][0]()) { dead.add(j); continue; } push(); const t = read();
      if (t.tally && t.pts <= m.pts && gapOf(t) < gapOf(m) - 0.002) { m = t; done = true; c.loans.forEach(l => { delete l._was; }); } else { lev[j][1](); c.loans.forEach(l => { delete l._was; }); push(); dead.add(j); } }
  }
  c.loans.forEach(l => { delete l._was; }); delete eff._e; delete eff._p; delete eff._g;
  const diffs = [], d = (what, a, b, u) => { if (a !== b) diffs.push({ what, from: a + u, to: b + u }); };
  d('Sales growth per year', before.g, eff.g, '%'); d('Expense inflation per year', before.expG, eff.expG, '%'); if (canDraw) d('Drawings as % of profit', before.drawPct, eff.drawPct, '%'); if (hasGP) d('Gross profit margin', before.gp, eff.gp, '%');
  c.loans.forEach((l, i) => d('Repayment period - ' + l.name, before.months[i], +l.months || 0, ' months'));
  if (!diffs.length) optRestore(c, undo); /* nothing helped: every estimate is left exactly as it was */
  /* what is still short, and what would set it right; nothing here is applied */
  const ok = met(m), todo = [], Bn = buildYears(c), ag = Bn.Y.map((y, i) => agg(Bn, i));
  if (!ok.t) { const k = Math.max.apply(null, ag.map(a => (a.liab - a.capital) / 3 - a.capital)); todo.push(isFinite(k) && k > 0 ? 'TOL / TNW: capital of about ₹ ' + inr(Math.ceil(k / 1000) * 1000) + ' more in the business (brought in, or profit left in it) brings it to 3.0.' : 'TOL / TNW: more capital is needed in the business.'); }
  if (!ok.c) { const k = Math.max.apply(null, ag.map(a => 1.33 * (a.cl + a.cmNext) - a.ca)); if (k > 0) todo.push('Current ratio: long-term funds of about ₹ ' + inr(Math.ceil(k / 1000) * 1000) + ' more (capital or a longer loan in place of short-term dues) bring it to 1.33.'); }
  if (!ok.d || !ok.a) todo.push('DSCR: a smaller loan, a longer repayment period, a moratorium or more margin from the promoter is needed; the estimates alone do not carry the instalments.');
  c.optLog = { diffs, before: { minDscr: m0.minDscr, avgDscr: m0.avgDscr, minCR: m0.minCR, maxTol: m0.maxTol }, after: { minDscr: m.minDscr, avgDscr: m.avgDscr, minCR: m.minCR, maxTol: m.maxTol }, met: ok, todo, undo: diffs.length ? undo : null };
  return c.optLog;
}
function optRestore(c, u) { const A = c.assum; ['g', 'expG', 'drawPct', 'gp'].forEach(k => { if (u[k] === undefined) delete A[k]; else A[k] = u[k]; }); (u.months || []).forEach(x => { const l = c.loans.find(q => q.id === x[0]); if (l) { if (x[1] === undefined) delete l.months; else l.months = x[1]; } }); }
function cashSeries(c, B) { // project cash flows for payback / NPV / IRR
  const p = projDefaults(c), m = meansOfFinance(c, B), from = p.bizMode === 'new' ? 0 : Math.min(1, B.Y.length - 1) /* a running unit: the money is spent at the end of the base year, so the returns start from the year after it */, yrs = [];
  for (let i = from; i < B.Y.length; i++) yrs.push(agg(B, i));
  const cost = m.total || agg(B, 0).fa + Math.max(0, agg(B, 0).ca - agg(B, 0).cl);
  const last = yrs[yrs.length - 1], term = last ? last.fa + Math.max(0, last.debtors + last.stock - last.creditors - last.otherCL) : 0;
  const cf = [-cost].concat(yrs.map((a, i) => a.accr + (i === yrs.length - 1 ? term : 0)));
  let cum = 0, pay = null; yrs.forEach((a, i) => { const acc = a.accr; if (pay == null && cum + acc >= cost && acc > 0) pay = i + (cost - cum) / acc; cum += acc; });
  const disc = (+c.assum.disc || 12) / 100;
  /* with no new fixed assets and no term loan the investment is only extra working capital, while the cash flows are the whole unit's: payback, NPV and IRR would not be like for like, so they are left out */
  const m2 = m; const incr = !(m2.F > 0) || (p.bizMode !== 'new' && !(m2.tl > 0) && !B.Y[0].synth && !(p.cost && p.cost.length));
  return { yrs, cost, cf, term, whole: !incr && p.bizMode !== 'new', /* the earnings are those of the whole unit, not only of what is bought */ payback: incr ? null : pay, npv: !incr && cost ? npv(disc, cf) : null, irr: !incr && cost > 0 ? irr(cf) : null, disc, incr };
}
/* each shock is put on the projected figures as they stand, so a stressed row can never read better than the base row; the base year of a running unit is not stressed */
function stress(c) {
  const B0 = buildYears(c), Z = B0.Y.map((y, i) => agg(B0, i)), cs0 = cashSeries(c, B0), from = c.proj && c.proj.bizMode === 'new' ? 0 : Math.min(1, Z.length - 1), on = new Set(dscrSet(B0).rows.map(a => a.label)), y0 = Z.findIndex(a => cs0.yrs[0] && a.label === cs0.yrs[0].label);
  return [['Base case', {}], ['Revenue lower by 10%', { rev: 1 }], ['Direct cost higher by 10%', { dc: 1 }], ['Interest rate higher by 1%', { rate: 1 }]].map(([n, t]) => {
    const A = Z.map(z => Object.assign({}, z));
    A.forEach((a, i) => { if (i < from) return; let lost = 0, dOD = 0, dTL = 0, dP = 0;
      if (t.rev) { lost = 0.1 * (a.revenue - a.varCost); a.revenue *= 0.9; a.varCost *= 0.9; }
      if (t.dc) { if (a.varCost > 0) { lost = 0.1 * a.varCost; a.varCost *= 1.1; } else { lost = 0.1 * a.indEx; a.fixCost += lost; } }
      if (t.rate) { c.loans.forEach(l => { if (i < (+l.fromYear || 0)) return; const s0 = loanSched(l, i + 1).Y[i], s1 = loanSched(Object.assign({}, l, { rate: (+l.rate || 0) + 1 }), i + 1).Y[i]; if (l.kind === 'OD') dOD += s1.int - s0.int; else { dTL += s1.int - s0.int; dP += s1.prin - s0.prin; } }); lost = dOD + dTL; a.fixCost += lost; }
      a.np = R(a.np - lost); a.accr = a.accr - lost + dTL; a.service += dTL + dP; a.dscr = a.service > 0 ? a.accr / a.service : null;
      const con = a.revenue - a.varCost; a.bep = con > 0 ? a.fixCost / con * a.revenue : null; });
    const rows = A.filter(a => on.has(a.label) && a.service > 0), sA = sum(rows.map(a => a.accr)), sB = sum(rows.map(a => a.service)), a = A[c.assum.noProv ? 0 : Math.min(1, A.length - 1)], cf = cs0.cf.map((v, k) => k && y0 >= 0 && A[y0 + k - 1] ? v + A[y0 + k - 1].accr - Z[y0 + k - 1].accr : v);
    return { n, minDscr: rows.length ? Math.min(...rows.map(a => a.dscr)) : null, avgDscr: sB ? sA / sB : null, np: a.np, irr: cs0.irr == null ? null : irr(cf), bep: a.bep, bepPct: a.bep != null && a.revenue ? a.bep / a.revenue * 100 : null, label: a.label };
  });
}
