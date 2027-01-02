/* Fin Desk double-check: every working is recomputed a second time, apart from the engine, with exact decimal arithmetic (big.js, bundled under lib/), and compared with what the statements, the CMA data and the project report show. It runs in the background on every change. */
'use strict';
function verifyAll(c, B) {
  const fails = []; let n = 0;
  if (typeof Big !== 'function') return { n: 0, fails: [], off: true };
  const b = v => { try { return new Big(isFinite(+v) ? +v : 0); } catch (e) { return new Big(0); } };
  const S = arr => arr.reduce((s, v) => s.plus(b(v)), b(0)), mx = (x, y) => x.gt(y) ? x : y, mn = (x, y) => x.lt(y) ? x : y, Z = b(0);
  const eq = (what, mine, theirs, tol) => { n++; if (b(mine).minus(b(theirs)).abs().gt(tol == null ? 1 : tol)) fails.push(what + ': worked out again as ' + inr(+b(mine).round(0)) + ', but shown as ' + inr(Math.round(+theirs || 0)) + '.'); };
  const eqR = (what, mine, theirs) => { n++; if (theirs == null || !isFinite(theirs)) return; if (b(mine).minus(b(theirs)).abs().gt(0.005)) fails.push(what + ': worked out again as ' + (+mine).toFixed(2) + ', but shown as ' + (+theirs).toFixed(2) + '.'); };
  const st = statusOf(c);
  /* one year: Trading, Profit & Loss, depreciation, capital and the Balance Sheet from the bare lines */
  const year = (y, lb) => { const r = y.r, sec = s => S(y.lines.filter(l => l.sec === s).map(l => l.amt));
    const gp = sec('sales').plus(sec('closeStock')).minus(sec('openStock')).minus(sec('purchases')).minus(sec('direct')); eq('Gross profit - ' + lb, gp, r.gp);
    let dep = Z, net = Z; const closes = [];
    (y.fa || []).forEach(k => { const o = b(k.open), a1 = b(k.add1), a2 = b(k.add2), d = b(k.del), rate = b(k.rate), gross = o.plus(a1).plus(a2).minus(d); let full = o.plus(a1).minus(d), half = a2;
      if (full.lt(0)) { half = mx(Z, half.plus(full)); full = Z; }
      let dp = !blank(k.manualDep) ? b(k.manualDep) : full.times(rate).div(100).plus(half.times(rate).div(200)).round(0, 1); dp = mx(Z, mn(dp, mx(Z, gross)));
      dep = dep.plus(dp); net = net.plus(gross.minus(dp)); closes.push(gross.minus(dp)); });
    eq('Depreciation - ' + lb, dep, r.dep); eq('Written down value of fixed assets - ' + lb, net, r.fa.net);
    const npB = gp.plus(sec('income')).minus(sec('indirect')).minus(dep), ps = st === 'partnership' ? (y.partners || []) : [];
    const pInt = S(ps.map(p => b(p.fixed).times(blank(p.intRate) ? 0 : b(p.intRate)).div(100).round(0, 1))), pRem = S(ps.map(p => p.rem)), np = npB.minus(pInt).minus(pRem); eq(ieWord('Net profit', c) + ' - ' + lb, np, r.np);
    const capOpen = ps.length ? S(ps.map(p => b(p.fixed).plus(b(p.curOpen)))) : b((y.cap || {}).open);
    const capClose = ps.length ? capOpen.plus(S(ps.map(p => p.add))).plus(pInt).plus(pRem).plus(np).minus(S(ps.map(p => p.draw))) : capOpen.plus(np).plus(b((y.cap || {}).add)).minus(b((y.cap || {}).draw));
    eq('Closing capital - ' + lb, capClose, r.capClose);
    const liab = capClose.plus(sec('secured')).plus(sec('unsecured')).plus(sec('curLiab')), assets = net.plus(sec('invest')).plus(sec('loansAdv')).plus(sec('debtors')).plus(sec('closeStock')).plus(sec('cash')).plus(sec('bank'));
    eq('Total of liabilities - ' + lb, liab, r.liab); eq('Total of assets - ' + lb, assets, r.assets); eq('Balance Sheet does not tally - ' + lb, liab, +assets);
    return { capOpen, capClose, closes, close: sec('closeStock'), open: sec('openStock') }; };
  try {
    const V = B.Y.map(y => year(y, y.label));
    for (let k = 1; k < B.Y.length; k++) { const lb = B.Y[k].label;
      if (V[k].open.gt(0) || V[k - 1].close.gt(0)) eq('Opening stock is not last year\'s closing stock - ' + lb, V[k].open, +V[k - 1].close);
      eq('Opening capital is not last year\'s closing capital - ' + lb, V[k].capOpen, +V[k - 1].capClose);
      (B.Y[k].fa || []).forEach((f, i) => { if (i < V[k - 1].closes.length) eq('Opening value of ' + f.name + ' is not last year\'s closing value - ' + lb, b(f.open), +V[k - 1].closes[i]); }); }
    if (B.part) { const lb = 'provisional period', P = year(B.part, lb); eq('Opening capital is not last year\'s closing capital - ' + lb, P.capOpen, +V[0].capClose); }
  } catch (e) { fails.push('The statements could not be worked out a second time (' + e.message + ').'); }
  /* loan schedules, and their link to the Balance Sheet and the Profit & Loss Account */
  try {
    B.sch.forEach(({ l, s }) => { const amt = b(R(l.amount)), rate = b(+l.rate || 0);
      if (l.kind === 'OD') { const g0 = (+l.fromYear || 0) * 12 + (+l.startMonth || 0); s.Y.forEach((yy, y) => { const m = (y + 1) * 12 - Math.max(g0, y * 12); if (m > 0) eq('Interest on ' + l.name + ', year ' + (y + 1), amt.times(rate).div(100).times(Math.min(12, m)).div(12).round(0, 1), yy.int); }); }
      else { let bal = amt, tp = Z; const yI = {}, yP = {}, sub = +l.subsidy > 0; let bad = 0;
        s.rows.forEach(w => { if (b(w.open).minus(bal).abs().gt(1)) bad++; if (!sub && b(w.int).minus(bal.times(rate).div(1200).round(0, 1)).abs().gt(1)) bad++; if (b(w.open).minus(b(w.prin)).minus(b(w.close)).abs().gt(1)) bad++; if (b(w.prin).lt(0)) bad++;
          bal = b(w.close); tp = tp.plus(b(w.prin)); const y = Math.floor(w.g / 12); yI[y] = (yI[y] || Z).plus(b(w.int)); yP[y] = (yP[y] || Z).plus(b(w.prin)); });
        n += s.rows.length; if (bad) fails.push('Repayment schedule of ' + l.name + ': ' + bad + ' instalment line(s) do not work out.');
        if (s.rows.length && (+l.months || 0) > 0) { eq('Principal repaid over the life of ' + l.name, tp, +amt); eq('Balance of ' + l.name + ' after the last instalment', bal, 0); }
        let o = Z; s.Y.forEach((yy, y) => { eq('Interest on ' + l.name + ', year ' + (y + 1), yI[y] || Z, yy.int); eq('Principal of ' + l.name + ', year ' + (y + 1), yP[y] || Z, yy.prin); const cl = o.plus(b(yy.disb)).minus(yP[y] || Z); eq('Closing balance of ' + l.name + ', year ' + (y + 1), cl, yy.close); o = cl; }); }
      for (let k = Math.max(1, +l.fromYear || 0); k < B.Y.length; k++) { const yy = s.Y[k]; if (!yy) continue; const ln = B.Y[k].lines.find(x => x.id === 'loan:' + l.id), it = B.Y[k].lines.find(x => x.id === 'int:' + l.id), lb = B.Y[k].label;
        if (l.kind !== 'OD') eq(l.name + ' in the Balance Sheet against its schedule - ' + lb, ln ? ln.amt : 0, yy.close);
        if (it && it.src !== 'typed') eq('Interest on ' + l.name + ' in the Profit & Loss Account against its schedule - ' + lb, it.amt, yy.int); } });
    /* loans in the books without a schedule only ever reduce */
    for (let k = 1; k < B.Y.length; k++) B.Y[k].lines.filter(x => x.ro).forEach(x => { const p = B.Y[k - 1].lines.find(q => q.id === x.id); n++; if (x.amt < 0 || (p && x.amt > p.amt + 1 && x.src !== 'typed')) fails.push(x.label + ' goes up in ' + B.Y[k].label + ' though a loan taken only reduces.'); });
  } catch (e) { fails.push('The loan schedules could not be worked out a second time (' + e.message + ').'); }
  /* figures behind the CMA data and the project report: grouping, debt service cover and ratios */
  try {
    const A = B.Y.map((y, i) => agg(B, i));
    A.forEach((a, i) => { const lb = a.label;
      eq('CMA liabilities add up to the Balance Sheet - ' + lb, S([a.capital, a.tl, a.od, a.unsecured, a.creditors, a.otherCL]), a.liab);
      eq('CMA assets add up to the Balance Sheet - ' + lb, S([a.fa, a.invest, a.loansAdv, a.debtors, a.stock, a.cash, a.bank]), a.assets);
      eq('Current assets - ' + lb, S([a.debtors, a.stock, a.cash, a.bank]), a.ca); eq('Current liabilities - ' + lb, S([a.creditors, a.otherCL, a.od]), a.cl);
      let tp = Z; B.sch.forEach(({ l, s }) => { if (l.kind === 'OD' || i < (+l.fromYear || 0)) return; if (s.Y[i]) tp = tp.plus(b(s.Y[i].prin)).minus(S(s.rows.filter(w => Math.floor(w.g / 12) === i).map(w => w.sub || 0))); });
      if (i > 0) B.Y[i].lines.filter(x => x.ro && x.sec === 'secured').forEach(x => { const p = B.Y[i - 1].lines.find(q => q.id === x.id); if (p) tp = tp.plus(mx(Z, b(p.amt).minus(b(x.amt)))); });
      eq('Term loan principal repaid - ' + lb, tp, a.tlPrin);
      const accr = b(a.np).minus(b(a.nonOp)).plus(b(a.dep)).plus(b(a.intTL)), svc = tp.plus(b(a.intTL)); eq('Cash accruals for debt service - ' + lb, accr, a.accr); eq('Debt service - ' + lb, svc, a.service);
      if (svc.gt(0)) eqR('DSCR - ' + lb, +accr.div(svc), a.dscr);
      eq('Cost of goods sold - ' + lb, S([a.openStock, a.purchases, a.direct]).minus(b(a.closeStock)), a.cogs); });
    const ds = dscrSet(B); if (ds.rows.length) { const tA = S(ds.rows.map(a => a.accr)), tB = S(ds.rows.map(a => a.service)); if (tB.gt(0)) eqR('Average DSCR', +tA.div(tB), ds.avg); eqR('Minimum DSCR', Math.min.apply(null, ds.rows.map(a => +b(a.accr).div(b(a.service)))), ds.min); }
    if (typeof meansOfFinance === 'function') { const m = meansOfFinance(c, B); eq('Cost of the project against its items', S(m.cost.map(x => x.amt)), m.total); eq('Means of finance against the cost of the project', S([m.tl, m.wcl, m.other, m.own]), m.total); }
    if (typeof bankMetrics === 'function') { const bm = bankMetrics(c, B); bm.rows.forEach(w => { const a = w.a, cl = b(a.cl).plus(b(a.cmNext)); if (cl.gt(0)) eqR('Current ratio - ' + w.label, +b(a.ca).div(cl), w.cr); if (b(a.capital).gt(0)) eqR('Outside liabilities to capital - ' + w.label, +b(a.liab).minus(b(a.capital)).div(b(a.capital)), w.tol); }); }
  } catch (e) { fails.push('The CMA and project report figures could not be worked out a second time (' + e.message + ').'); }
  return { n, fails };
}
