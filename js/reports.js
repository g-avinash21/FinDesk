/* Fin Desk reports: CMA tab and Project Report tab */
'use strict';
const allAgg = () => B.Y.map((y, i) => agg(B, i));
const x2 = v => v == null || !isFinite(v) ? '-' : v.toFixed(2);
const pc = v => v == null || !isFinite(v) ? '-' : v.toFixed(1) + '%';
// wording of the activity in sentences. compromise (lib/compromise.min.js) tells whether the phrase starts with an action
// ("manufacturing of paper cups") or names a trade ("hardware and paints retail"), so the sentence reads correctly either way.
/* a lead-in typed with the activity ("engaged in", "business of", "doing") is dropped, since the sentence supplies its own */
const actLow = act => String(act || '').trim().replace(/\s+/g, ' ').replace(/[.\s]+$/, '').replace(/^(?:(?:is|are)\s+)?(?:(?:engaged|involved|occupied)\s+in|carrying\s+on|carries\s+on|doing|does|into)\s+(?:the\s+)?(?:(?:business|trade|activity|work)\s+of\s+)?(?=\S)/i, '').replace(/^(?:the\s+)?(?:business|trade|activity)\s+of\s+(?=\S)/i, '').split(' ').map(w => /^[A-Z0-9&\/-]{2,}$/.test(w) ? w : w.toLowerCase()).join(' ');
function actIsAction(act) { const a = actLow(act), tg = teachGet()[a.toLowerCase()]; if (tg) return tg === 'act'; /* the user's own correction comes first */ if (/^(manufactur|trading|dealing|running|providing|selling|processing|supplying|retailing|wholesaling|operating|undertaking|making|rendering|carrying)\w*\b/.test(a)) return true;
  const r = WORDS.read(a); if (r && r.w.length) return /ing$/i.test(r.w[0]) && r.pos[0] === 'VERB'; return /^\w+ing\b/.test(a); }
/* common-sense word order: "concrete blocks manufacturing" reads as "manufacturing of concrete blocks"; a shop, hotel or clinic is "run" */
const ACT_PLACE = /\b(shop|shops|store|bunk|hotel|lodge|restaurant|canteen|mess|clinic|nursing home|hospital|pharmacy|laboratory|centre|center|parlour|salon|gym|studio|garage|station|workshop|laundry|dry cleaners|school|nursery|crusher|plant|godown|warehouse|cold storage|tent house|bakery|press|mill|loom|unit|farm|dairy|mart|supermarket|showroom|outlet|stall|dhaba|emporium|depot|hostel|theatre|function hall|kalyana mantapa|choultry|bunk)s?$/;
function actNorm(act) { let a = actLow(act); if (teachGet()[a.toLowerCase()]) return [a, actIsAction(act)];
  if (/\b(contractor|dealer|trader|agent|distributor|stockist|supplier|manufacturer|consultant|broker|merchant|exporter|importer|retailer|wholesaler|transporter|caterer|builder|developer|fabricator|printer|tailor)$/i.test(a)) return ['the business of ' + (/^[aeiou]/i.test(a) ? 'an ' : 'a ') + a, true];
  if (ACT_PLACE.test(a.toLowerCase()) && !/^(running|operating|managing|setting)\b/i.test(a) && !/\b(of|in|for)\b/i.test(a)) { const one = a.replace(/\bstores$/i, 'store'); /* "provision stores" is one store by its usual name */ return ['running ' + (/s$/.test(one) && !/(press|mess)$/i.test(one) ? '' : /^[aeiou]/i.test(one) ? 'an ' : 'a ') + one, true, 1]; }
  if (actIsAction(act)) return [a, true];
  let m = a.match(/^(.+?)\s+(retail|wholesale)(?:\s+(?:business|trade))?$/i); if (m) return [(m[2].toLowerCase() === 'retail' ? 'retailing of ' : 'wholesaling of ') + m[1], true];
  m = a.match(/^(retail|wholesale)\s+(?:of|in)\s+(.+)$/i); if (m) return [(m[1].toLowerCase() === 'retail' ? 'retailing of ' : 'wholesaling of ') + m[2], true];
  m = a.match(/^(.+?)\s+([a-z]+ing)$/i); if (m && TRADE_ACTS.includes(m[2].toLowerCase())) return /^(manufacturing|trading|retailing|wholesaling|processing|fabricating|distributing|supplying|exporting|importing|packing|bottling|recycling|repairing|servicing|moulding|casting|weaving|dyeing|polishing|milling|crushing)$/i.test(m[2]) ? [m[2].toLowerCase() + (m[2].toLowerCase() === 'trading' ? ' in ' : ' of ') + m[1], true] : [a, true];
  /* by nature of the wording: a bare trade, a service, a line of work, or a person's calling */
  if (/^(retail|wholesale)(\s+(trade|business))?$/i.test(a)) return [a.split(' ')[0].toLowerCase() + ' trade', true];
  if (/\bservices?$/i.test(a)) return ['providing ' + a, true];
  if (/\b(works?|contracts?|jobs?)$/i.test(a)) return [a, true];
  { const r = WORDS.read(a); if (r && r.w.length > 1 && /ing$/i.test(r.w[r.w.length - 1]) && r.pos[r.pos.length - 1] === 'VERB') return [a, true]; } /* "agarbathi making" */
  return [a, false]; }
function actPhrase(act, nw) { const nm = actNorm(act), a = nm[0], action = nm[1]; if (nw && nm[2]) return 'proposing to set up ' + a.replace(/^running /, ''); if (nw && /^providing /.test(a)) return 'proposing to provide ' + a.slice(10); return nw ? (action ? 'proposing to take up ' + a : 'proposing to set up a business of ' + a) : (action ? 'engaged in ' + a : 'engaged in the business of ' + a); }
function myTable(A, rows, o) {
  o = o || {}; let h = '<table class="M"><tr><th style="text-align:left">' + (o.h || 'Particulars') + '</th>' + A.map(a => '<th>' + a.label + '<br><span class="k">' + a.kind + '</span></th>').join('') + '</tr>';
  rows.forEach(r => { if (r.h) { h += '<tr><td class="h">' + r.h + '</td>' + A.map(() => '<td></td>').join('') + '</tr>'; return; }
    h += '<tr class="' + (r.b ? 'tot' : '') + '"><td>' + ieWord(r.l) + '</td>' + A.map((a, i) => { const v = r.f(a, i); return '<td class="n">' + (r.x ? x2(v) : r.p ? pc(v) : r.d ? (v == null ? '-' : Math.round(v)) : v == null ? '' : fmt(v)) + '</td>'; }).join('') + '</tr>'; });
  return h + '</table>';
}
const unitNote = () => '<div class="unit">' + (UI.unit === 'c' ? '₹ in crores' : UI.unit === 'l' ? '₹ in lakhs' : 'Amounts in ₹') + '</div>';
const unitSeg = () => seg('unit', UI.unit, [['r', '₹'], ['l', '₹ in lakhs'], ['c', '₹ in crores']]);
const cosOf = a => a.purchases + a.direct + a.dep + a.openStock - a.closeStock;
const R2 = { // row sets reused by CMA and the project report
  f2: [{ l: 'Gross sales / receipts', f: a => a.revenue, b: 1 }, { l: 'Percentage rise over previous year', f: (a, i) => i ? (allAgg()[i - 1].revenue ? (a.revenue / allAgg()[i - 1].revenue - 1) * 100 : null) : null, p: 1 },
    { h: 'Cost of sales' }, { l: 'Raw materials / purchases', f: a => a.purchases }, { l: 'Direct expenses (power, labour, freight)', f: a => a.direct }, { l: 'Depreciation', f: a => a.dep }, { l: 'Add: Opening stock', f: a => a.openStock }, { l: 'Less: Closing stock', f: a => a.closeStock }, { l: 'Cost of sales', f: cosOf, b: 1 },
    { l: 'Selling, general and administrative expenses', f: a => a.indEx + a.partnerPay }, { l: 'Operating profit before interest', f: a => a.revenue - cosOf(a) - a.indEx - a.partnerPay, b: 1 }, { l: 'Interest on term loans', f: a => a.intTL }, { l: 'Interest on working capital / others', f: a => a.intOD },
    { l: 'Operating profit after interest', f: a => a.revenue - cosOf(a) - a.indEx - a.partnerPay - a.intTL - a.intOD, b: 1 }, { l: 'Add: Other income', f: a => a.otherInc }, { l: 'Non-operating income / (expenses), net', f: a => a.nonOp }, { l: 'Net profit', f: a => a.np, b: 1 }, { l: 'Drawings / withdrawals', f: a => a.draw }, { l: 'Retained profit', f: a => a.np + a.partnerPay - a.draw }, { l: 'Net profit to sales', f: a => a.revenue ? a.np / a.revenue * 100 : null, p: 1 }],
  f3: [{ h: 'Current liabilities' }, { l: 'Short-term borrowings from banks (OD / CC)', f: a => a.od }, { l: 'Sundry creditors', f: a => a.creditors }, { l: 'Other current liabilities and provisions', f: a => a.otherCL }, { l: 'Term loan instalments due within one year', f: a => a.cmNext }, { l: 'Total current liabilities', f: a => a.cl + a.cmNext, b: 1 },
    { h: 'Term liabilities' }, { l: 'Term loans (excluding instalments due within one year)', f: a => a.tl - a.cmNext }, { l: 'Unsecured loans', f: a => a.unsecured }, { l: 'Total term liabilities', f: a => a.tl - a.cmNext + a.unsecured, b: 1 }, { l: 'Total outside liabilities', f: a => a.liab - a.capital, b: 1 },
    { h: 'Net worth' }, { l: 'Capital / partners\' funds', f: a => a.capital }, { l: 'Total liabilities', f: a => a.liab, b: 1 },
    { h: 'Current assets' }, { l: 'Cash, bank balances and term deposits with banks', f: a => a.cash + a.bank }, { l: 'Receivables', f: a => a.debtors }, { l: 'Inventory', f: a => a.stock }, { l: 'Total current assets', f: a => a.ca, b: 1 },
    { h: 'Fixed and non-current assets' }, { l: 'Fixed assets (net block)', f: a => a.fa }, { l: 'Investments and fixed deposits', f: a => a.invest }, { l: 'Loans, advances and deposits', f: a => a.loansAdv }, { l: 'Total assets', f: a => a.assets, b: 1 },
    { h: 'Indicators' }, { l: 'Tangible net worth', f: a => a.capital }, { l: 'Net working capital', f: a => a.ca - a.cl - a.cmNext }, { l: 'Current ratio', f: a => a.cl + a.cmNext > 0 ? a.ca / (a.cl + a.cmNext) : null, x: 1 }, { l: 'Total outside liabilities / tangible net worth', f: a => a.capital > 0 ? (a.liab - a.capital) / a.capital : null, x: 1 }],
  dscr: [{ h: 'Receipts available for debt service' }, { l: 'Net profit (excluding non-operating items)', f: a => a.np - a.nonOp }, { l: 'Depreciation', f: a => a.dep }, { l: 'Interest on term loan', f: a => a.intTL }, { l: 'Total (A)', f: a => a.accr, b: 1 }, { h: 'Debt service' }, { l: 'Term loan principal', f: a => a.tlPrin }, { l: 'Interest on term loan', f: a => a.intTL }, { l: 'Total (B)', f: a => a.service, b: 1 }, { l: 'DSCR (A ÷ B)', f: a => a.dscr, x: 1, b: 1 }]
};
function vCma(c) {
  const A = allAgg(), s = UI.cma, m = bankMetrics(c, B);
  let h = '<div class="bar no-print">' + seg('cma', s, [['all', 'CMA data (full report)'], ['assum', 'Assumptions'], ['f2', 'Form II'], ['f3', 'Form III'], ['f4', 'Form IV'], ['f5', 'Form V · MPBF'], ['f6', 'Form VI'], ['dscr', 'DSCR']]) + unitSeg() + (s === 'all' ? ' ' + coverCtl(c) : '') + '</div><div class="bar no-print">' + repBtns() + '</div>';
  const sheet = (title, body) => '<div class="sheet wide">' + hdr(c, title) + unitNote() + body + '</div>';
  if (s === 'assum') { const n = Math.min(10, +c.assum.years || 0) + (c.assum.prov ? 1 : 0), ks = []; for (let k = 0; k < n; k++) ks.push(k);
    h += '<div class="panel"><h2>Projection drivers</h2><div class="grid">' + fld2('Projected years (0 to 10)', inp('assum.years', { n: 1 })) + fld2('Round projected figures to', sel('assum.round', [[10, '₹ 10'], [100, '₹ 100'], [1000, '₹ 1,000'], [1, '₹ 1']], { n: 1 })) + fld2('Head-wise variation around the growth rates', '<input type="checkbox" data-p="assum.jitter"' + (c.assum.jitter !== false ? ' checked' : '') + '>') + fld2('Gross margin gain per year (% points)', inp('assum.gpStep', { n: 1, opt: 1, ph: '0.10' }) + fld2('Park surplus cash in term deposits', '<input type="checkbox" data-p="assum.sweep"' + (c.assum.sweep === true ? ' checked' : '') + '>')) + fld2('Sales growth % per year', inp('assum.g', { n: 1 })) + fld2('or a range: minimum %', sel('assum.gMin', [['', 'not used']].concat(Array.from({ length: 51 }, (_, i) => [String(i), i + '%'])))) + fld2('maximum %', sel('assum.gMax', [['', 'not used']].concat(Array.from({ length: 51 }, (_, i) => [String(i), i + '%']))), 'with both chosen, each projected year grows by a rate within the range') + fld2('Expense inflation % per year', inp('assum.expG', { n: 1 })) + fld2('Rent escalation % per year', inp('assum.rentEsc', { n: 1 })) +
      fld2('Gross profit %', inp('assum.gp', { n: 1, opt: 1, ph: 'as in base year' })) + fld2('Stock holding days', inp('assum.stockDays', { n: 1, opt: 1, ph: 'as in base year' })) + fld2('Debtor days', inp('assum.debtorDays', { n: 1, opt: 1, ph: 'as in base year' })) + fld2('Creditor days', inp('assum.creditorDays', { n: 1, opt: 1, ph: 'as in base year' })) + fld2('Margin on stock % (drawing power)', inp('assum.dpStock', { n: 1, opt: 1, ph: '25' })) + fld2('Margin on receivables % (drawing power)', inp('assum.dpDebt', { n: 1, opt: 1, ph: '40' })) + fld2('Old or damaged stock ₹ (drawing power)', inp('assum.dpDead', { n: 1, opt: 1, ph: 'none' }), 'in ' + B.Y[0].label + '; later years take the same share') + fld2('Debtors over 90 days ₹ (drawing power)', inp('assum.dpOld', { n: 1, opt: 1, ph: 'none' }), 'in ' + B.Y[0].label + '; use the period in the sanction letter if it differs') +
      fld2('Drawings as % of profit', inp('assum.drawPct', { n: 1, opt: 1, ph: 'as in base year' })) + fld2('FD interest rate %', inp('assum.fdRate', { n: 1 })) + fld2('Discount rate for NPV %', inp('assum.disc', { n: 1 })) + (statusOf(c) === 'partnership' ? fld2('Partners\' remuneration at the maximum allowed (' + SEC40(c) + ')', '<input type="checkbox" data-p="assum.remMax"' + (c.assum.remMax ? ' checked' : '') + '>') : '') + '</div><p><button class="btn" data-act="reroll">Regenerate plausible figures (re-roll)</button> <span class="hint">Figures stay fixed across edits, saves and exports until you re-roll. Opening balances, depreciation, loan interest and repayments, and locked heads are never varied. The provisional year stays within 8% of the last actuals unless you set its growth below.</span></p>' +
      (n ? '<h3>Year-wise overrides</h3><table class="g"><tr><th></th>' + ks.map(k => '<th class="num">' + B.Y[k + 1].label + '</th>').join('') + '</tr><tr><td>Sales growth %</td>' + ks.map(k => '<td>' + inp('assum.growth.' + k, { n: 1, opt: 1, ph: String(c.assum.g), w: 70 }) + '</td>').join('') + '</tr><tr><td>Additions to fixed assets</td>' + ks.map(k => '<td>' + inp('assum.capex.' + k, { n: 1, opt: 1, ph: '0', w: 90 }) + '</td>').join('') + '</tr></table>' : '') + '</div>' +
      '<div class="panel"><h2>Bank norms <span class="hint">DSCR 1.50 or more · current ratio 1.33 or more · TOL/TNW 3.0 or less · debt-equity 2.0 or less · interest coverage 2.0 or more · fixed asset coverage 1.25 or more</span></h2>' + myTable(m.rows.map(r => r.a), [{ l: 'DSCR', f: (a, i) => m.rows[i].dscr, x: 1 }, { l: 'Current ratio', f: (a, i) => m.rows[i].cr, x: 1 }, { l: 'TOL / TNW', f: (a, i) => m.rows[i].tol, x: 1 }, { l: 'Debt-equity ratio (term debt ÷ net worth)', f: a => a.capital > 0 ? (a.tl + a.unsecured) / a.capital : null, x: 1 }, { l: 'Interest coverage ratio', f: a => a.intTL + a.intOD > 0 ? a.pbdit / (a.intTL + a.intOD) : null, x: 1 }, { l: 'Fixed asset coverage (net fixed assets ÷ term loans)', f: a => a.tl > 0 ? a.fa / a.tl : null, x: 1 }]) +
      '<p><span class="hint">Optimise (the one button on top) first adds the projected years needed to reach the last instalment, then moves only the estimates for projected years (growth, expense rise, gross margin within the industry band, drawings, period of a proposed loan), one small step at a time, keeps a step only if it helps, lists every change and can be undone. Actual figures are never changed.</span></p>' + optBox(c) + '</div>'; }
  const part = s => { let h = ''; if (s === 'f2') h += sheet('CMA Form II - Operating Statement', myTable(A, R2.f2));
  else if (s === 'f3') h += sheet('CMA Form III - Analysis of Balance Sheet', myTable(A, R2.f3));
  else if (s === 'f4') h += sheet('CMA Form IV - Comparative Statement of Current Assets and Current Liabilities', myTable(A, [{ h: 'Current assets' }, { l: 'Inventory', f: a => a.stock }, { l: '&nbsp;&nbsp;days of cost of sales', f: a => (cosOf(a) - a.dep) > 0 ? a.stock / (cosOf(a) - a.dep) * 365 : null, d: 1 }, { l: 'Receivables', f: a => a.debtors }, { l: '&nbsp;&nbsp;days of sales', f: a => a.revenue ? a.debtors / a.revenue * 365 : null, d: 1 }, { l: 'Cash and bank balances', f: a => a.cash + a.bank }, { l: 'Total current assets', f: a => a.ca, b: 1 },
    { h: 'Current liabilities (other than bank borrowings)' }, { l: 'Sundry creditors', f: a => a.creditors }, { l: '&nbsp;&nbsp;days of purchases', f: a => a.purchases ? a.creditors / a.purchases * 365 : null, d: 1 }, { l: 'Other current liabilities and provisions', f: a => a.otherCL }, { l: 'Term loan instalments due within one year', f: a => a.cmNext }, { l: 'Total', f: a => a.creditors + a.otherCL + a.cmNext, b: 1 }]));
  else if (s === 'f5') { const ocl = a => a.creditors + a.otherCL + a.cmNext, gap = a => a.ca - ocl(a), nwc = a => a.ca - a.cl - a.cmNext;
    h += sheet('CMA Form V - Maximum Permissible Bank Finance', myTable(A, [{ l: '1. Total current assets', f: a => a.ca }, { l: '2. Current liabilities other than bank borrowings', f: ocl }, { l: '3. Working capital gap (1 − 2)', f: gap, b: 1 },
      { h: 'First method of lending' }, { l: '4. Minimum stipulated net working capital (25% of working capital gap)', f: a => 0.25 * gap(a) }, { l: '5. Actual / projected net working capital', f: nwc }, { l: '6. Item 3 − Item 4', f: a => 0.75 * gap(a) }, { l: '7. Item 3 − Item 5', f: a => gap(a) - nwc(a) }, { l: '8. Maximum permissible bank finance (lower of 6 and 7)', f: a => Math.max(0, Math.min(0.75 * gap(a), gap(a) - nwc(a))), b: 1 }, { l: '9. Excess borrowings, if any', f: a => Math.max(0, a.od - Math.max(0, Math.min(0.75 * gap(a), gap(a) - nwc(a)))) },
      { h: 'Second method of lending' }, { l: '4. Minimum stipulated net working capital (25% of total current assets)', f: a => 0.25 * a.ca }, { l: '6. Item 3 − Item 4', f: a => gap(a) - 0.25 * a.ca }, { l: '7. Item 3 − Item 5', f: a => gap(a) - nwc(a) }, { l: '8. Maximum permissible bank finance (lower of 6 and 7)', f: a => Math.max(0, Math.min(gap(a) - 0.25 * a.ca, gap(a) - nwc(a))), b: 1 },
      { h: 'Turnover method (Nayak Committee)' }, { l: 'Accepted turnover', f: a => a.revenue }, { l: 'Working capital requirement (25% of turnover)', f: a => 0.25 * a.revenue }, { l: 'Promoter\'s margin (5% of turnover)', f: a => 0.05 * a.revenue }, { l: 'Eligible bank finance (20% of turnover)', f: a => 0.2 * a.revenue, b: 1 }].concat((() => { const dm = dpCalc(c), paid = dm.paid, dp = dm.dp, lim = A.some((a, i) => dm.limit(i) != null); return [{ h: 'Drawing power' }].concat(dm.sd ? [{ l: 'Stock', f: a => a.stock }, { l: 'Less: Old or damaged stock', f: dm.dead }] : [], [{ l: dm.sd ? 'Good stock less sundry creditors (paid stock)' : 'Stock less sundry creditors (paid stock)', f: paid }, { l: 'Less: Margin on stock at ' + dm.s + '%', f: a => paid(a) * dm.s / 100 }, { l: 'Receivables', f: a => a.debtors }], dm.so ? [{ l: 'Less: Receivables over 90 days', f: dm.old }] : [], [{ l: 'Less: Margin on receivables at ' + dm.d + '%', f: a => dm.good(a) * dm.d / 100 }, { l: 'Drawing power', f: dp, b: 1 }], lim ? [{ l: 'CC / OD limit', f: (a, i) => dm.limit(i) }, { l: 'Limit that can be used (lower of the limit and the drawing power)', f: dm.usable, b: 1 }] : [], [{ l: 'Bank borrowings for working capital', f: a => a.od }, { l: 'Borrowings in excess of drawing power, if any', f: a => Math.max(0, a.od - dp(a)) }]); })()))); }
  else if (s === 'f6') { const P = (a, i) => A[i - 1], d = (k) => (a, i) => i ? a[k] - P(a, i)[k] : null, pos = f => (a, i) => i ? Math.max(0, f(a, i)) : null, neg = f => (a, i) => i ? Math.max(0, -f(a, i)) : null;
    const capx = (a, i) => a.fa - P(a, i).fa + a.dep, dInv = (a, i) => a.invest + a.loansAdv - P(a, i).invest - P(a, i).loansAdv, dTL = (a, i) => a.tl - P(a, i).tl, dUn = (a, i) => a.unsecured - P(a, i).unsecured;
    const src = (a, i) => a.np + a.partnerPay + a.dep + a.capAdd + Math.max(0, dTL(a, i)) + Math.max(0, dUn(a, i)) + Math.max(0, -capx(a, i)) + Math.max(0, -dInv(a, i)), use = (a, i) => a.draw + Math.max(0, capx(a, i)) + Math.max(0, -dTL(a, i)) + Math.max(0, -dUn(a, i)) + Math.max(0, dInv(a, i));
    h += sheet('CMA Form VI - Funds Flow Statement', myTable(A, [{ h: 'Long-term sources' }, { l: 'Net profit (before partners\' interest and remuneration)', f: (a, i) => i ? a.np + a.partnerPay : null }, { l: 'Depreciation', f: (a, i) => i ? a.dep : null }, { l: 'Capital introduced', f: (a, i) => i ? a.capAdd : null }, { l: 'Increase in term loans', f: pos(dTL) }, { l: 'Increase in unsecured loans', f: pos(dUn) }, { l: 'Decrease in fixed assets / investments', f: (a, i) => i ? Math.max(0, -capx(a, i)) + Math.max(0, -dInv(a, i)) : null }, { l: 'Total long-term sources', f: (a, i) => i ? src(a, i) : null, b: 1 },
      { h: 'Long-term uses' }, { l: 'Drawings / withdrawals', f: (a, i) => i ? a.draw : null }, { l: 'Additions to fixed assets', f: pos(capx) }, { l: 'Repayment of term loans', f: neg(dTL) }, { l: 'Repayment of unsecured loans', f: neg(dUn) }, { l: 'Increase in investments, deposits and advances', f: pos(dInv) }, { l: 'Total long-term uses', f: (a, i) => i ? use(a, i) : null, b: 1 }, { l: 'Long-term surplus / (deficit)', f: (a, i) => i ? src(a, i) - use(a, i) : null, b: 1 },
      { h: 'Working capital movement' }, { l: 'Increase / (decrease) in current assets', f: d('ca') }, { l: 'Increase / (decrease) in current liabilities other than bank borrowings', f: (a, i) => i ? a.creditors + a.otherCL - P(a, i).creditors - P(a, i).otherCL : null }, { l: 'Increase / (decrease) in bank borrowings', f: d('od') }])) ; }
  else { const ds = dscrSet(B); h += sheet('Debt Service Coverage Ratio', ds.rows.length ? myTable(ds.rows, R2.dscr) + '<table class="T one" style="margin-top:10px;width:50%"><tr><td>Average DSCR (total A ÷ total B)</td><td class="n" style="width:30%"><b>' + x2(ds.avg) + '</b></td></tr><tr><td>Minimum DSCR</td><td class="n"><b>' + x2(ds.min) + '</b></td></tr></table>' + (ds.min < 1.25 ? '<p class="note">DSCR is below 1.25 in: ' + ds.rows.filter(a => a.dscr < 1.25).map(a => a.label).join(', ') + '.</p>' : '') : '<p>No term loan debt service in the projection period. Add a term loan in EZ.</p>'); } return h; };
  if (s === 'all') h += cmaFull(c, A, m, part, sheet); else if (s !== 'assum') h += part(s);
  return h;
}
function repaySched(c) { const mn = ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar'], y0 = parseInt(c.fy, 10); let rep = '';
  B.sch.filter(x => x.l.kind !== 'OD').forEach(({ l, s }) => { rep += '<h3>' + esc(l.name) + ' - ₹ ' + inr(l.amount) + ' at ' + l.rate + '%, ' + l.months + ' instalments' + (+l.morat ? ', ' + l.morat + ' months moratorium' : '') + '</h3><h4>Annual</h4><table class="M"><tr><th style="text-align:left">Year</th><th>Opening</th><th>Disbursed</th><th>Interest</th><th>Principal</th><th>Total paid</th><th>Closing</th></tr>' + B.Y.map((y, i) => { const v = s.Y[i]; return v && (v.open || v.disb) ? '<tr><td>' + y.label + '</td><td class="n">' + fmt(v.open) + '</td><td class="n">' + fmt(v.disb) + '</td><td class="n">' + fmt(v.int) + '</td><td class="n">' + fmt(v.prin) + '</td><td class="n">' + fmt(v.int + v.prin) + '</td><td class="n">' + fmt(v.close) + '</td></tr>' : ''; }).join('') + '</table>' +
    '<h4>Monthly</h4><table class="M mo"><tr><th>No.</th><th>Month</th><th>Opening</th><th>Interest</th><th>Principal</th><th>Instalment</th><th>Closing</th></tr>' + s.rows.map(r => '<tr><td class="n">' + r.n + '</td><td>' + mn[r.g % 12] + ' ' + (y0 + Math.floor(r.g / 12) + (r.g % 12 >= 9 ? 1 : 0)) + (r.n <= (+l.morat || 0) ? ' (moratorium)' : '') + (r.sub ? ' (subsidy adjusted)' : '') + '</td><td class="n">' + fmt(r.open) + '</td><td class="n">' + fmt(r.int) + '</td><td class="n">' + fmt(r.prin) + '</td><td class="n">' + fmt(r.int + r.prin) + '</td><td class="n">' + fmt(r.close) + '</td></tr>').join('') + '</table>'; });
  return rep; }
/* CMA Data as one document: cover, at a glance, Forms II to VI, ratios, DSCR, assumptions, repayment schedules */
function cmaFull(c, A, m, part, sheet) {
  const ind = getInd(c), st = statusOf(c), As = c.assum, ds = dscrSet(B), dm = dpCalc(c), a1 = A[Math.min(1, A.length - 1)], od = c.loans.filter(l => l.kind === 'OD'), tls = c.loans.filter(l => l.kind !== 'OD'), q = c.quick || {};
  const kv = rows => '<table class="T one kv">' + rows.filter(Boolean).map(r => '<tr><td style="width:42%">' + r[0] + '</td><td>' + r[1] + '</td></tr>').join('') + '</table>';
  const ocl = a => a.creditors + a.otherCL + a.cmNext, gap = a => a.ca - ocl(a), nwc = a => a.ca - a.cl - a.cmNext, m2 = a => Math.max(0, Math.min(gap(a) - 0.25 * a.ca, gap(a) - nwc(a))), dp = dm.dp, i1 = A.indexOf(a1), days = v => blank(v) ? 'as in ' + A[0].label : v + ' days';
  const gro = (As.growth || []).map((g, k) => blank(g) || !B.Y[k + 1] ? '' : B.Y[k + 1].label + ' ' + g + '%').filter(Boolean);
  let h = UI.pdfFull ? '' : coverOpen(c) + '<div class="cv1">CMA DATA</div><div class="cv2">' + esc(c.activity || ind.n) + '</div><div class="cvn">' + esc(c.name) + '</div><div>' + esc(c.address || '') + '</div><div class="cvb">' + (c.dpr && c.dpr.bank ? 'Submitted to<br><b>' + esc(c.dpr.bank) + '</b><br>' : '') + A[0].label + ' to ' + A[A.length - 1].label + '</div></div></div>';
  const dsG = dscrSet(B), brief = wOpen(c, constWord(c), actPhrase(c.activity || ind.n, c.proj && c.proj.bizMode === 'new' && q.kind !== 'cma'));
  h += '<div class="sheet">' + hdr(c, 'CMA at a Glance') + '<p>' + esc(brief) + ' ' + esc(bizWords(c, (c.assum.capex || []).some(x => +x > 0)).outlook) + '</p>' + kv([['Name of the unit', '<b>' + esc(c.name) + '</b>'], ['Address', esc(c.address || '-')], ['Constitution', STATUSES[st]], ['Activity', esc(c.activity || ind.n)], q.kind === 'cma' ? ['Type of application', q.run === 'run' ? 'Renewal / enhancement of the existing limit' : 'Fresh limit'] : null,
    od.length ? ['Working capital limit (CC / OD)', rs(sum(od.map(l => +l.amount || 0))) + ' at ' + od.map(l => l.rate + '%').join(', ')] : null, tls.length ? ['Term loans', tls.map(l => esc(l.name) + ' ' + rs(+l.amount || 0) + ' at ' + l.rate + '% for ' + l.months + ' months').join('<br>')] : null, ['Period covered', A.map(a => a.label + ' (' + a.kind + ')').join(', ')]]) +
    '<h3>Key indicators - ' + a1.label + '</h3>' + kv([['Turnover', rs(a1.revenue)], [ieWord('Net profit'), rs(a1.np)], ['Working capital gap', rs(gap(a1))], ['Maximum permissible bank finance - second method', rs(m2(a1))], ['Bank finance by the turnover method (20% of turnover)', rs(0.2 * a1.revenue)], ['Drawing power', rs(dp(a1))], dm.usable(a1, i1) != null ? ['Limit that can be used (lower of the limit and the drawing power)', rs(dm.usable(a1, i1))] : null, ['Current ratio (lowest year)', x2(m.minCR)], ['TOL / TNW (highest year)', x2(m.maxTol)], ds.rows.length ? ['DSCR - average / minimum', x2(ds.avg) + ' / ' + x2(ds.min)] : null]) + '</div>';
  h += ['f2', 'f3', 'f4', 'f5', 'f6'].map(part).join('');
  h += sheet('Ratio Analysis', '<p>' + esc([dsG.rows.length ? dscrWord(c, dsG) : '', ratioWord(c, m)].filter(Boolean).join(' ')) + '</p>' + myTable(A, [{ h: 'Financial indicators' }, { l: 'Net sales / receipts', f: a => a.revenue }, { l: 'Net profit', f: a => a.np }, { l: 'Cash accruals (net profit + depreciation)', f: a => a.np + a.dep }, { l: 'Profit before depreciation and interest', f: a => a.pbdit }, { l: 'Tangible net worth', f: a => a.capital }, { l: 'Total outside liabilities', f: a => a.liab - a.capital }, { l: 'Net working capital', f: nwc },
    { h: 'Solvency and liquidity' }, { l: 'Current ratio', f: (a, i) => m.rows[i].cr, x: 1 }, { l: 'Quick ratio', f: a => a.cl + a.cmNext > 0 ? (a.ca - a.stock) / (a.cl + a.cmNext) : null, x: 1 }, { l: 'TOL / TNW', f: (a, i) => m.rows[i].tol, x: 1 }, { l: 'Debt-equity ratio (term debt ÷ net worth)', f: a => a.capital > 0 ? (a.tl + a.unsecured) / a.capital : null, x: 1 }, { l: 'Interest coverage ratio', f: a => a.intTL + a.intOD > 0 ? a.pbdit / (a.intTL + a.intOD) : null, x: 1 }, { l: 'Fixed asset coverage (net fixed assets ÷ term loans)', f: a => a.tl > 0 ? a.fa / a.tl : null, x: 1 }, { l: 'DSCR', f: a => a.dscr, x: 1 },
    { h: 'Working capital' }, { l: 'Net working capital to total current assets', f: a => a.ca > 0 ? nwc(a) / a.ca * 100 : null, p: 1 }, { l: 'Bank finance to total current assets', f: a => a.ca > 0 ? a.od / a.ca * 100 : null, p: 1 }, { l: 'Sundry creditors to total current assets', f: a => a.ca > 0 ? a.creditors / a.ca * 100 : null, p: 1 }, { l: 'Stock days (on cost of goods sold)', f: a => a.cogs > 0 ? a.stock / a.cogs * 365 : null, d: 1 }, { l: 'Debtor days (on sales)', f: a => a.revenue ? a.debtors / a.revenue * 365 : null, d: 1 }, { l: 'Creditor days (on purchases)', f: a => a.purchases ? a.creditors / a.purchases * 365 : null, d: 1 },
    { h: 'Profitability' }, { l: 'Gross profit to sales', f: a => a.revenue ? (a.revenue - a.cogs) / a.revenue * 100 : null, p: 1 }, { l: 'Net profit to sales', f: a => a.revenue ? a.np / a.revenue * 100 : null, p: 1 }, { l: 'Net profit to tangible net worth', f: a => a.capital > 0 ? a.np / a.capital * 100 : null, p: 1 }, { l: 'Return on capital employed', f: a => a.capital + a.tl + a.unsecured > 0 ? (a.np + a.intTL + a.intOD) / (a.capital + a.tl + a.unsecured) * 100 : null, p: 1 }, { l: 'Sales to total assets (times)', f: a => a.assets > 0 ? a.revenue / a.assets : null, x: 1 }]));
  h += part('dscr');
  const st3 = stress(c); h += sheet('Sensitivity', '<table class="M"><tr><th style="text-align:left">Scenario</th><th>Minimum DSCR</th><th>Average DSCR</th><th>' + ieWord('Net profit') + ' - ' + st3[0].label + '</th><th>Break-even sales</th><th>Break-even %</th></tr>' + st3.map(s => '<tr><td>' + s.n + '</td><td class="n">' + x2(s.minDscr) + '</td><td class="n">' + x2(s.avgDscr) + '</td><td class="n">' + fmt(s.np) + '</td><td class="n">' + (s.bep == null ? '-' : fmt(s.bep)) + '</td><td class="n">' + pc(s.bepPct) + '</td></tr>').join('') + '</table>');
  h += '<div class="sheet">' + hdr(c, 'Assumptions') + '<p>' + wv(c, 'cmaAs', ['The estimates and projections in this CMA data rest on the following assumptions and on the information given by the management.', 'This CMA data has been prepared on the assumptions set out below and on the information furnished by the management.', 'The figures estimated and projected in this CMA data are based on the assumptions listed below and on information provided by the management.']) + '</p>' + kv([['Nature of business', esc((s => s.charAt(0).toUpperCase() + s.slice(1))(actNorm(c.activity || ind.n)[0]))], ['Base figures', A[0].label + ' (' + A[0].kind + ')'], ['Sales growth', gWord(As) + '% a year' + (gRange(As) ? ', each projected year at its own rate within this range' : As.prov && Math.abs(+As.g || 0) > 8 && (!As.growth || blank(As.growth[0])) ? '; the provisional year is held at ' + (+As.g < 0 ? '-' : '') + '8%' : '') + (gro.length ? '; year-wise: ' + gro.join(', ') : '')], isIE(c) ? null : ['Gross profit', blank(As.gp) ? 'as in ' + A[0].label + ', with a gain of ' + (blank(As.gpStep) ? '0.10' : As.gpStep) + ' percentage points a year' : As.gp + '% of sales'], ['Expenses', 'rise at ' + As.expG + '% a year; rent at ' + As.rentEsc + '% a year; selling costs move with turnover'],
    ['Stock holding', days(As.stockDays)], ['Debtor collection period', days(As.debtorDays)], ['Creditor payment period', days(As.creditorDays)], natureOf(c) === 'A' ? null : ['Drawings', blank(As.drawPct) ? 'in the same proportion to profit as in ' + A[0].label : As.drawPct + '% of profit'], ['Depreciation', 'written down value method at the rates under the Income-tax law'], c.loans.length ? ['Interest on bank finance', c.loans.map(l => esc(l.name) + ' at ' + l.rate + '%').join('; ') + '; term loans on reducing balance as per the repayment schedule'] : null,
    ['Drawing power', 'margin of ' + dm.s + '% on paid stock and ' + dm.d + '% on receivables' + (dm.sd || dm.so ? '; ' + [dm.sd ? 'old or damaged stock (' + pc(dm.sd * 100) + ' of stock)' : '', dm.so ? 'receivables over 90 days (' + pc(dm.so * 100) + ' of receivables)' : ''].filter(Boolean).join(' and ') + ' left out' : '')], ['Statutory dues', 'GST, TDS and other statutory balances are carried as they last stood'], ['Taxation', 'no provision for income-tax is considered'], ['Rounding', 'estimated heads to the nearest ₹ ' + (+As.round >= 0 && !blank(As.round) ? As.round : 10) + '; depreciation, loan balances, loan interest and statutory dues as computed']]) + '</div>';
  const rep = repaySched(c); if (rep) h += '<div class="sheet wide">' + hdr(c, 'Repayment Schedules of Term Loans') + unitNote() + rep + '</div>';
  try { const nt = (c.dpr.notes = c.dpr.notes || {}), cn = nt.cmanote != null ? nt.cmanote : dprDrafts(c).cmanote; if (cn) { const D1 = dprDrafts(c), sx = k => (nt[k] != null ? nt[k] : D1[k]) ? '<h3>' + (k === 'secWC' ? 'Working capital cycle against the field' : 'Ratios against the field') + '</h3><div class="ed" contenteditable="true" data-note="' + k + '">' + esc(nt[k] != null ? nt[k] : D1[k]) + '</div>' : ''; h += '<div class="sheet">' + hdr(c, 'Commentary on the CMA Data') + '<div class="ed" contenteditable="true" data-note="cmanote">' + esc(cn) + '</div>' + sx('secWC') + sx('secRatio') + '</div>'; } } catch (e) { }
  return h;
}/* ---------- cover page design: corner motifs drawn from a seed kept with the client, so the cover stays the same until "New design" is pressed ---------- */
/* CMA data cover: banknote-style line work in bands, margins or corners; the centre is kept clear for the text. colour: true = colour, false = black and white. */
function coverArtSec(seed, colour, info) {
  const mk = s => { let q = (s >>> 0) || 1; const r = () => { q = (q + 0x6D2B79F5) >>> 0; let t = q; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const rand = (a, b) => a + r() * (b - a); return { r, rand, ri: (a, b) => Math.floor(rand(a, b + 1)), pick: a => a[Math.floor(r() * a.length)], ch: p => r() < p, seedlet: () => Math.floor(r() * 4294967295) + 1 }; };
  const H = mk(seed), TAU = Math.PI * 2, f1 = v => (Math.round(v * 10) / 10).toString(), f2 = v => (+v).toFixed(2), uid = 'cs' + (seed >>> 0) + (colour ? 'c' : 'k');
  /* palette: every value is drawn whether or not it is used, so colour and B&W keep the same random sequence */
  const hu = H.rand(0, 360), hs = H.pick([0, 22, -22, 150, 180, 210]), s1 = H.ri(42, 72), l1 = H.ri(17, 28), s2 = H.ri(55, 85), l2 = H.ri(36, 47), st = H.ri(35, 60), lt = H.ri(93, 96);
  const h2 = (hu + hs + 360) % 360;
  const C = colour ? { c: `hsl(${f1(hu)},${s1}%,${l1}%)`, a: `hsl(${f1(h2)},${s2}%,${l2}%)`, t: `hsl(${f1(hu)},${st}%,${lt}%)` } : { c: '#000', a: '#000', t: 'none' };
  const L = (role, w, op) => `fill="none" stroke="${C[role]}" stroke-width="${f2(colour ? w * 1.15 : w)}" stroke-opacity="${f2(Math.min(1, op * 1.3))}"`;
  const poly = (pts, at, closed) => `<${closed ? 'polygon' : 'polyline'} points="${pts.map(p => f1(p[0]) + ',' + f1(p[1])).join(' ')}" ${at}/>`;
  const seg = (a, b, at) => `<line x1="${f1(a[0])}" y1="${f1(a[1])}" x2="${f1(b[0])}" y2="${f1(b[1])}" ${at}/>`;

  /* zones: u runs along the zone, v runs from the page edge inwards */
  const Z = {
    top: w => ({ len: 595, wid: w, M: (u, v) => [u, v], box: [0, 0, 595, w] }),
    bottom: w => ({ len: 595, wid: w, M: (u, v) => [u, 842 - v], box: [0, 842 - w, 595, w] }),
    left: w => ({ len: 842, wid: w, M: (u, v) => [v, u], box: [0, 0, w, 842] }),
    right: w => ({ len: 842, wid: w, M: (u, v) => [595 - v, u], box: [595 - w, 0, w, 842] }),
    tl: w => ({ len: w, wid: w, M: (u, v) => [u, v], box: [0, 0, w, w], corner: 1 }),
    tr: w => ({ len: w, wid: w, M: (u, v) => [595 - u, v], box: [595 - w, 0, w, w], corner: 1 }),
    bl: w => ({ len: w, wid: w, M: (u, v) => [u, 842 - v], box: [0, 842 - w, w, w], corner: 1 }),
    br: w => ({ len: w, wid: w, M: (u, v) => [595 - u, 842 - v], box: [595 - w, 842 - w, w, w], corner: 1 })
  };

  /* motifs: each takes its own small random stream, so a mirrored zone repeats it exactly */
  const MOT = {
    lace(R, z, k) { const n = R.ri(3, 7), cyc = Math.max(2, Math.round(z.len / R.rand(26, 64))), amp = R.rand(0.2, 0.36), mid = R.rand(0.42, 0.58), env = R.ch(0.5) ? R.ri(1, 3) : 0, dbl = R.ch(0.45), rules = R.ch(0.7); let o = '';
      const rib = (m, a, role, w, op) => { for (let i = 0; i < n; i++) { const ph = i * TAU / n, p = []; for (let u = -4; u <= z.len + 4; u += 3) { const e = env ? 0.62 + 0.38 * Math.cos(TAU * env * u / z.len) : 1; p.push(z.M(u, z.wid * (m + a * e * Math.sin(TAU * cyc * u / z.len + ph)))); } o += poly(p, L(role, w, op * k)); } };
      rib(mid, amp, 'c', 0.55, 0.62); if (dbl) rib(mid, amp * 0.42, 'a', 0.5, 0.75);
      if (rules) [mid - amp - 0.05, mid + amp + 0.05].forEach(v => { o += seg(z.M(0, z.wid * v), z.M(z.len, z.wid * v), L('c', 0.8, 0.7 * k)); });
      return o; },
    rosette(R, z, k) { const cnt = z.corner ? 1 : z.len > 400 ? R.ri(1, 3) : 1; let o = '';
      for (let j = 0; j < cnt; j++) {
        const cu = z.corner ? z.wid * R.rand(0.12, 0.38) : z.len * (cnt === 1 ? R.rand(0.25, 0.75) : (j + 0.5) / cnt + R.rand(-0.04, 0.04));
        const cv = z.corner ? z.wid * R.rand(0.12, 0.38) : z.wid * R.rand(0.38, 0.62);
        const RR = z.corner ? z.wid * R.rand(0.6, 0.88) : Math.min(z.wid * R.rand(0.42, 0.62), z.len / cnt * 0.55);
        const rings = R.ri(9, 17), base = RR * R.rand(0.25, 0.42), gap = (RR - base) / rings, n = R.pick([8, 10, 12, 14, 16, 18, 20, 24]), m = R.pick([3, 4, 5, 6, 7]), A = gap * R.rand(1.4, 3.2), A2 = gap * R.rand(0.4, 1.4), ph = R.rand(0.05, 0.3), acc = R.ri(3, 5);
        for (let r = 0; r < rings; r++) { const p = []; for (let i = 0; i < 360; i++) { const a = i / 360 * TAU, rr = base + r * gap + A * Math.sin(n * a + r * ph) + A2 * Math.sin(m * a - r * ph * 0.6); p.push(z.M(cu + rr * Math.cos(a), cv + rr * Math.sin(a))); } o += poly(p, r % acc === 0 ? L('a', 0.85, 0.85 * k) : L('c', 0.45, 0.5 * k), 1); }
      } return o; },
    waves(R, z, k) { const Ln = Math.max(8, Math.round(z.wid / R.rand(4, 7))), comps = [0, 1].map(() => ({ cyc: R.rand(0.8, 4), ph: R.rand(0, TAU), a: z.wid * R.rand(0.03, 0.1), d: R.rand(0.05, 0.2) })), bu = z.len * R.rand(0.2, 0.8), bw = z.len * R.rand(0.12, 0.3), bA = z.wid * R.rand(0.12, 0.32), ev = R.ri(5, 8); let o = '';
      for (let i = 0; i < Ln; i++) { const v0 = (i + 0.5) * z.wid / Ln, p = []; for (let u = -4; u <= z.len + 4; u += 4) { let v = v0; comps.forEach(c => { v += c.a * Math.sin(TAU * c.cyc * u / z.len + c.ph + i * c.d); }); v += bA * Math.exp(-(((u - bu) / bw) ** 2)) * Math.sin(Math.PI * (i + 0.5) / Ln); p.push(z.M(u, v)); } o += poly(p, i % ev === 0 ? L('a', 0.8, 0.85 * k) : L('c', 0.45, (0.3 + 0.35 * i / Ln) * k)); }
      return o; },
    medallions(R, z, k) { const cnt = Math.max(2, Math.round(z.len / R.rand(70, 125))), sp = z.len / cnt, rad = Math.min(z.wid * R.rand(0.26, 0.4), sp * 0.46), kk = R.ri(5, 11), dd = R.rand(0.5, 1.35), cv = z.wid * R.rand(0.42, 0.58), alt = R.ch(0.5), halo = R.ch(0.6); let o = '';
      [-1, 1].forEach(sg => { o += seg(z.M(0, cv + sg * rad * 1.12), z.M(z.len, cv + sg * rad * 1.12), L('c', 0.7, 0.6 * k)); });
      const r0 = rad / (kk - 1 + dd), Rb = kk * r0, d = dd * r0;
      for (let c = 0; c < cnt; c++) { const cu = (c + 0.5) * sp, p = []; for (let i = 0; i <= 420; i++) { const t = i / 420 * TAU; p.push(z.M(cu + (Rb - r0) * Math.cos(t) + d * Math.cos((Rb - r0) / r0 * t), cv + (Rb - r0) * Math.sin(t) - d * Math.sin((Rb - r0) / r0 * t))); }
        o += poly(p, L(alt && c % 2 ? 'a' : 'c', 0.5, 0.7 * k), 1);
        if (halo) { const q = []; for (let i = 0; i <= 120; i++) { const t = i / 120 * TAU; q.push(z.M(cu + rad * 1.06 * Math.cos(t), cv + rad * 1.06 * Math.sin(t))); } o += poly(q, L('a', 0.6, 0.6 * k), 1); } }
      return o; },
    fan(R, z, k) { const rays = R.ri(34, 64), spread = R.rand(0.35, 0.7) * Math.PI, ou = z.len * R.rand(0.1, 0.9), ov = -z.wid * R.rand(0.15, 0.9), du = z.len * R.rand(0.03, 0.1) * (R.ch(0.5) ? 1 : -1), far = (z.len + z.wid) * 2; let o = '';
      [[ou, 'c', 0.45, 0.45], [ou + du, 'a', 0.45, 0.5]].forEach(([u0, role, w, op]) => { for (let i = 0; i <= rays; i++) { const a = Math.PI / 2 - spread / 2 + spread * i / rays; o += seg(z.M(u0, ov), z.M(u0 + far * Math.cos(a), ov + far * Math.sin(a)), L(role, w, op * k)); } });
      return o; },
    chevron(R, z, k) { const rows = R.ri(6, 14), per = R.rand(7, 18), amp = (z.wid * 0.8 / rows) * R.rand(0.25, 0.48), ev = R.ri(3, 5), sm = R.ch(0.4); let o = '';
      for (let r = 0; r < rows; r++) { const v0 = z.wid * (0.1 + 0.8 * (r + 0.5) / rows), sh = r % 2 ? per / 2 : 0, p = [];
        if (sm) { for (let u = -per; u <= z.len + per; u += per / 8) p.push(z.M(u, v0 + amp * Math.sin(TAU * (u + sh) / per))); }
        else { for (let u = -per + sh, j = 0; u <= z.len + per; u += per / 2, j++) p.push(z.M(u, v0 + (j % 2 ? amp : -amp))); }
        o += poly(p, r % ev === 0 ? L('a', 0.7, 0.85 * k) : L('c', 0.45, 0.55 * k)); }
      return o; }
  };
  const KINDS = Object.keys(MOT);
  const clipN = { n: 0 }; let defs = '';
  const zone = (z, kind, sl, k) => { if (z.corner) kind = 'rosette'; const R = mk(sl), tint = R.ch(0.45), edge = R.ch(0.75), edge2 = R.ch(0.5), id = uid + 'z' + (clipN.n++), b = z.box;
    defs += `<clipPath id="${id}"><rect x="${f1(b[0])}" y="${f1(b[1])}" width="${f1(b[2])}" height="${f1(b[3])}"/></clipPath>`;
    let o = `<g clip-path="url(#${id})">`;
    if (tint && colour && k === 1) o += `<rect x="${f1(b[0])}" y="${f1(b[1])}" width="${f1(b[2])}" height="${f1(b[3])}" fill="${C.t}"/>`;
    o += MOT[kind](R, z, k);
    if (k === 1 && !z.corner) { if (edge) o += seg(z.M(0, z.wid - 0.6), z.M(z.len, z.wid - 0.6), L('a', 1.4, 0.9)); if (edge2) o += seg(z.M(0, z.wid - 4.5), z.M(z.len, z.wid - 4.5), L('c', 0.5, 0.7)); }
    return o + '</g>'; };

  /* composition */
  const place = H.pick(['bands', 'bands', 'bands', 'top', 'bottom', 'margins', 'frame', 'corners', 'corners2', 'corners4', 'topMargins']);
  const wT = H.rand(112, 168), wB = H.rand(120, 215), wM = H.rand(44, 68), wC = H.rand(160, 205);
  const zones = { bands: [Z.top(wT), Z.bottom(wB)], top: [Z.top(wT)], bottom: [Z.bottom(wB)], margins: [Z.left(wM), Z.right(wM)], frame: [Z.top(wT * 0.62), Z.bottom(wB * 0.62), Z.left(wM * 0.75), Z.right(wM * 0.75)],
    corners: [Z.tl(wC), Z.br(wC)], corners2: [Z.tr(wC), Z.bl(wC)], corners4: [Z.tl(wC * 0.8), Z.tr(wC * 0.8), Z.bl(wC * 0.8), Z.br(wC * 0.8)], topMargins: [Z.top(wT), Z.left(wM), Z.right(wM)] }[place];
  const mirror = H.ch(0.65), k0 = H.pick(KINDS), s0 = H.seedlet(), own = zones.map(() => [H.pick(KINDS), H.seedlet()]);
  const over = H.ch(0.35), ko = H.pick(KINDS), so = H.seedlet();
  const frame = H.pick(['none', 'none', 'rule', 'double', 'lace', 'corners', 'ticks']), fs = H.seedlet();
  const wm = H.ch(0.3), ws = H.seedlet();
  const used = new Set();
  let art = '';
  if (wm) { const R = mk(ws), RR = R.rand(150, 215), rings = R.ri(5, 9), n = R.pick([12, 16, 20, 24]), m = R.pick([3, 5, 7]), cy = R.rand(360, 440);
    for (let r = 0; r < rings; r++) { const p = []; for (let i = 0; i < 360; i++) { const a = i / 360 * TAU, rr = RR * (0.45 + 0.55 * r / rings) + 7 * Math.sin(n * a + r * 0.3) + 4 * Math.sin(m * a); p.push([297.5 + rr * Math.cos(a), cy + rr * Math.sin(a)]); } art += poly(p, L('a', 0.5, colour ? 0.09 : 0.07), 1); } }
  zones.forEach((z, i) => { const [kind, sl] = mirror ? [k0, s0] : own[i]; used.add(z.corner ? 'rosette' : kind); art += zone(z, kind, sl, 1); if (over && i < 2) { art += zone(z, ko, so, 0.45); used.add(z.corner ? 'rosette' : ko); } });
  { const R = mk(fs), ins = R.rand(12, 20);
    if (frame === 'rule') art += `<rect x="${f1(ins)}" y="${f1(ins)}" width="${f1(595 - 2 * ins)}" height="${f1(842 - 2 * ins)}" ${L('c', 0.7, 0.55)}/>`;
    if (frame === 'double') { art += `<rect x="${f1(ins)}" y="${f1(ins)}" width="${f1(595 - 2 * ins)}" height="${f1(842 - 2 * ins)}" ${L('c', 1.3, 0.8)}/>`; art += `<rect x="${f1(ins + 3.5)}" y="${f1(ins + 3.5)}" width="${f1(595 - 2 * ins - 7)}" height="${f1(842 - 2 * ins - 7)}" ${L('a', 0.5, 0.8)}/>`; }
    if (frame === 'lace') { const A = R.rand(1.8, 3.6), lam = R.rand(7, 13), w = 595 - 2 * ins, h = 842 - 2 * ins, P = 2 * (w + h);
      const at = s => { if (s < w) return [ins + s, ins, 0, 1]; if (s < w + h) return [ins + w, ins + s - w, -1, 0]; if (s < 2 * w + h) return [ins + w - (s - w - h), ins + h, 0, -1]; return [ins, ins + h - (s - 2 * w - h), 1, 0]; };
      [[0, 'c'], [Math.PI, 'a']].forEach(([ph, role]) => { const p = []; for (let s = 0; s < P; s += 2) { const [x, y, nx, ny] = at(s), d = A * Math.sin(TAU * s / lam + ph); p.push([x + nx * d, y + ny * d]); } art += poly(p, L(role, 0.5, 0.75), 1); }); }
    if (frame === 'corners') { const len = R.rand(28, 60); [[ins, ins, 1, 1], [595 - ins, ins, -1, 1], [ins, 842 - ins, 1, -1], [595 - ins, 842 - ins, -1, -1]].forEach(([x, y, sx, sy]) => { art += poly([[x + sx * len, y], [x, y], [x, y + sy * len]], L('c', 1.2, 0.85)); art += poly([[x + sx * (len - 8), y + sy * 4], [x + sx * 4, y + sy * 4], [x + sx * 4, y + sy * (len - 8)]], L('a', 0.5, 0.85)); }); }
    if (frame === 'ticks') { const g = R.rand(8, 12); for (let x = ins; x <= 595 - ins; x += g) { const l = Math.round((x - ins) / g) % 5 === 0 ? 7 : 3.5; art += seg([x, ins], [x, ins + l], L('c', 0.5, 0.6)) + seg([x, 842 - ins], [x, 842 - ins - l], L('c', 0.5, 0.6)); }
      for (let y = ins; y <= 842 - ins; y += g) { const l = Math.round((y - ins) / g) % 5 === 0 ? 7 : 3.5; art += seg([ins, y], [ins + l, y], L('c', 0.5, 0.6)) + seg([595 - ins, y], [595 - ins - l, y], L('c', 0.5, 0.6)); } } }
  if (info) info.desc = [...used].join(' + ') + ' · ' + place + (frame !== 'none' ? ' · ' + frame + ' frame' : '') + (wm ? ' · watermark' : '');
  return '<svg class="cvart" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 595 842" preserveAspectRatio="none" aria-hidden="true"><defs>' + defs + '<clipPath id="pg' + uid + '"><rect width="595" height="842"/></clipPath></defs><g clip-path="url(#pg' + uid + ')">' + art + '</g></svg>';
}
/* Project report cover: growth drawings (bars, streams, towers, stairs, rings, lines); the text sits in the white box. colour: true = colour, false = black and white. */
function coverArtGrowth(seed, colour, info) {
  const mk = s => { let q = (s >>> 0) || 1; const r = () => { q = (q + 0x6D2B79F5) >>> 0; let t = q; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const rand = (a, b) => a + r() * (b - a); return { r, rand, ri: (a, b) => Math.floor(rand(a, b + 1)), pick: a => a[Math.floor(r() * a.length)], ch: p => r() < p, seedlet: () => Math.floor(r() * 4294967295) + 1 }; };
  const H = mk((seed >>> 0) ^ 0x2C1B3C6D), TAU = Math.PI * 2, f1 = v => (Math.round(v * 10) / 10).toString(), f2 = v => (+v).toFixed(2), uid = 'cg' + (seed >>> 0) + (colour ? 'c' : 'k');
  /* palette: drawn in full for both modes so the random sequence never depends on colour */
  const hu = H.rand(0, 360), hs = H.pick([30, -30, 150, 180, 200, 0]), s1 = H.ri(45, 75), l1 = H.ri(20, 32), s2 = H.ri(60, 88), l2 = H.ri(42, 52), s3 = H.ri(30, 60), l3 = H.ri(56, 70), st = H.ri(40, 65);
  const h2 = (hu + hs + 360) % 360, h3 = hu;
  const C = colour ? { c1: `hsl(${f1(hu)},${s1}%,${l1}%)`, c2: `hsl(${f1(h2)},${s2}%,${l2}%)`, c3: `hsl(${f1(h3)},${s3}%,${l3}%)`, t1: `hsl(${f1(hu)},${st}%,95%)`, t2: `hsl(${f1(h2)},${st + 15}%,90%)` } : null;
  /* stroke and fill: B&W turns every role into black (with tone by opacity) or white */
  const S = (role, w, op) => `fill="none" stroke="${colour ? C[role] : '#000'}" stroke-width="${f2(colour ? w : w * 0.85)}" stroke-opacity="${f2(Math.min(1, colour ? op : op * (role === 'c3' ? 0.7 : 1.1)))}"`;
  const BW = { c1: ['#000', 0.6], c2: ['#000', 0.95], c3: ['#000', 0.22], t1: ['#fff', 1], t2: ['#000', 0.06] };
  const F = (role, op = 1) => colour ? `fill="${C[role]}" fill-opacity="${f2(op)}"` : `fill="${BW[role][0]}" fill-opacity="${f2(Math.min(1, BW[role][1] * (role === 't1' ? 1 : op)))}"`;
  const pts = a => a.map(p => f1(p[0]) + ',' + f1(p[1])).join(' ');
  const poly = (a, at, closed) => `<${closed ? 'polygon' : 'polyline'} points="${pts(a)}" ${at}/>`;
  const seg = (a, b, at) => `<line x1="${f1(a[0])}" y1="${f1(a[1])}" x2="${f1(b[0])}" y2="${f1(b[1])}" ${at}/>`;
  const quad = (M, u0, v0, u1, v1) => [M(u0, v0), M(u1, v0), M(u1, v1), M(u0, v1)];
  const growth = (R, n, lo, hi) => { const ex = R.rand(1.1, 2.1), out = []; for (let i = 0; i < n; i++) out.push(Math.max(0.04, Math.min(1, lo + (hi - lo) * Math.pow((i + 1) / n, ex) + R.rand(-0.06, 0.07)))); return out; };

  /* hero boxes: u runs along, v grows from the page edge inwards */
  const BOX = {
    bottom: h => ({ len: 595, hgt: h, M: (u, v) => [u, 842 - v], rect: [0, 842 - h, 595, h] }),
    top: h => ({ len: 595, hgt: h, M: (u, v) => [u, v], rect: [0, 0, 595, h] }),
    left: h => ({ len: 842, hgt: h, M: (u, v) => [v, 842 - u], rect: [0, 0, h, 842] }),
    right: h => ({ len: 842, hgt: h, M: (u, v) => [595 - v, 842 - u], rect: [595 - h, 0, h, 842] })
  };

  const GROUND = {
    none: () => '',
    dots(R) { const g = R.rand(15, 24), r = R.rand(0.6, 1.1); let o = ''; for (let y = g / 2; y < 842; y += g) for (let x = g / 2; x < 595; x += g) o += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" ${F('c1', colour ? 0.28 : 0.25)}/>`; return o; },
    graph(R) { const g = R.rand(9, 15); let o = ''; for (let i = 0, x = 0; x <= 595; x += g, i++) o += seg([x, 0], [x, 842], S('c3', i % 5 ? 0.35 : 0.6, i % 5 ? 0.14 : 0.3)); for (let i = 0, y = 0; y <= 842; y += g, i++) o += seg([0, y], [595, y], S('c3', i % 5 ? 0.35 : 0.6, i % 5 ? 0.14 : 0.3)); return o; },
    iso(R) { const g = R.rand(18, 30), k = Math.tan(Math.PI / 6); let o = ''; for (let x = 0; x <= 595; x += g * 0.866) o += seg([x, 0], [x, 842], S('c3', 0.4, 0.18)); for (let c = -600; c <= 842 + 600; c += g) { o += seg([0, c], [595, c + 595 * k], S('c3', 0.4, 0.18)); o += seg([0, c], [595, c - 595 * k], S('c3', 0.4, 0.18)); } return o; },
    hatch(R) { const g = R.rand(7, 12), dir = R.ch(0.5) ? 1 : -1; let o = ''; for (let c = -842; c <= 595 + 842; c += g) o += seg([c, 0], [c + dir * 842, 842], S('c3', 0.4, 0.13)); return o; },
    arcs(R) { const cx = R.pick([0, 595]), cy = R.pick([0, 842]), g = R.rand(14, 24); let o = ''; for (let r = g, i = 1; r < 1050; r += g, i++) o += `<circle cx="${cx}" cy="${cy}" r="${f1(r)}" ${S('c3', i % 4 ? 0.4 : 0.7, i % 4 ? 0.14 : 0.28)}/>`; return o; }
  };

  const HERO = {
    bars(R, B) { const N = Math.max(8, Math.min(40, Math.round(B.len / R.rand(16, 30)))), pad = 22, step = (B.len - 2 * pad) / N, th = step * R.rand(0.42, 0.7), hs = growth(R, N, 0.12, 0.92), style = R.pick(['solid', 'outline', 'stack', 'hatch', 'lollipop']), split = R.rand(0.4, 0.68), trend = R.ch(0.7), arrow = R.ch(0.6);
      const acc = new Set([N - 1, R.ri(0, N - 2), R.ri(0, N - 2)]); let o = seg(B.M(0, 14), B.M(B.len, 14), S('c1', 1, 0.8)); const tops = [];
      hs.forEach((h, i) => { const u0 = pad + i * step + (step - th) / 2, u1 = u0 + th, v1 = 14 + h * (B.hgt - 40), A = acc.has(i);
        if (style === 'solid') o += poly(quad(B.M, u0, 14, u1, v1), A ? F('c2', 0.95) : F('c1', 0.82), 1);
        if (style === 'outline') o += poly(quad(B.M, u0, 14, u1, v1), (A ? F('c2', 0.9) : F('t1')) + ' ' + S('c1', 0.8, 0.85), 1);
        if (style === 'stack') { const vm = 14 + (v1 - 14) * split; o += poly(quad(B.M, u0, 14, u1, vm), F('c1', 0.85), 1) + poly(quad(B.M, u0, vm, u1, v1), A ? F('c2', 0.95) : F('c3', 0.75), 1); }
        if (style === 'hatch') { o += poly(quad(B.M, u0, 14, u1, v1), (A ? F('c2', 0.9) : F('t1')) + ' ' + S('c1', 0.8, 0.85), 1); if (!A) for (let v = 18; v < v1; v += 4) o += seg(B.M(u0, v), B.M(u1, v), S('c1', 0.4, 0.45)); }
        if (style === 'lollipop') { const uc = (u0 + u1) / 2; o += seg(B.M(uc, 14), B.M(uc, v1), S(A ? 'c2' : 'c1', 1.3, 0.85)); const c = B.M(uc, v1); o += `<circle cx="${f1(c[0])}" cy="${f1(c[1])}" r="${f1(Math.min(7, th * 0.45))}" ${A ? F('c2') : F('c1', 0.9)}/>`; }
        tops.push(B.M((u0 + u1) / 2, v1 + 12)); });
      if (trend) { o += poly(tops, S('c2', 1.5, 0.95)); tops.forEach(p => { o += `<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="2.6" ${F('t1')} ${S('c2', 1.1, 1)}/>`; });
        if (arrow) { const a = tops[tops.length - 2], b = tops[tops.length - 1], ang = Math.atan2(b[1] - a[1], b[0] - a[0]), L = 11, tip = [b[0] + Math.cos(ang) * 14, b[1] + Math.sin(ang) * 14]; o += seg(b, tip, S('c2', 1.5, 0.95)) + poly([tip, [tip[0] - L * Math.cos(ang - 0.45), tip[1] - L * Math.sin(ang - 0.45)], [tip[0] - L * Math.cos(ang + 0.45), tip[1] - L * Math.sin(ang + 0.45)]], F('c2'), 1); } }
      return { o, name: style + ' bars' }; },
    streams(R, B) { const K = R.ri(3, 5), ex = R.rand(1.2, 2.2), lay = []; for (let k = 0; k < K; k++) lay.push({ a: R.rand(0.5, 1), w1: R.rand(1, 3), p1: R.rand(0, TAU), w2: R.rand(3, 7), p2: R.rand(0, TAU) });
      const roles = [['t2', 1], ['c3', 0.55], ['c2', 0.8], ['c1', 0.85], ['c3', 0.9]], tot = lay.reduce((s, l) => s + l.a, 0); let o = '';
      for (let k = K - 1; k >= 0; k--) { const p = [B.M(-5, 0)]; for (let u = -5; u <= B.len + 5; u += 5) { const x = Math.max(0, u / B.len); let c = 0; for (let j = 0; j <= k; j++) { const l = lay[j]; c += l.a * (0.12 + 0.88 * Math.pow(x, ex)) * (1 + 0.1 * Math.sin(TAU * l.w1 * x + l.p1) + 0.05 * Math.sin(TAU * l.w2 * x + l.p2)); } p.push(B.M(u, c / tot * (B.hgt - 10))); } p.push(B.M(B.len + 5, 0));
        const [role, op] = roles[k % roles.length]; o += poly(p, F(role, op) + ' ' + S('c1', 0.7, 0.8), 1); }
      return { o, name: 'growth streams' }; },
    city(R, B) { const s = R.rand(12, 19), w = s * 0.866, rows = R.ri(1, 3), ex = R.rand(1.2, 2), maxH = B.hgt - 2 * s - 10; let o = '';
      for (let r = rows - 1; r >= 0; r--) { const shift = r % 2 ? w : 0, yb = 842 - 6 - r * s * 1.5 * 0.0 - r * s, n = Math.ceil(595 / (2 * w)) + 2;
        for (let i = -1; i < n; i++) { const x = i * 2 * w + shift, prog = Math.min(1, Math.max(0, x / 595)), h = Math.max(s * 0.6, maxH * (0.08 + 0.85 * Math.pow(prog, ex)) * R.rand(0.55, 1.05) * (1 - r * 0.18)), y = yb - r * 0;
          const ac = R.ch(0.15), T = [x, y - h - s], Rr = [x + w, y - h - s / 2], Cc = [x, y - h], Ll = [x - w, y - h - s / 2], ed = colour ? `stroke="${C.t1}" stroke-width="0.6"` : 'stroke="#000" stroke-width="0.45"';
          o += poly([Ll, Cc, [x, y], [x - w, y - s / 2]], F('c1', 0.92) + ' ' + ed, 1) + poly([Cc, Rr, [x + w, y - s / 2], [x, y]], (colour ? F(ac ? 'c2' : 'c3', 0.95) : 'fill="#000" fill-opacity="0.35"') + ' ' + ed, 1) + poly([T, Rr, Cc, Ll], F('t1') + ' ' + ed, 1);
          if (R.ch(0.5)) for (let f = s; f < h - 4; f += s * 0.7) o += seg([x - w * 0.75, y - f - s * 0.12], [x - w * 0.25, y - f + s * 0.12], `stroke="${colour ? C.t1 : '#fff'}" stroke-width="0.7" stroke-opacity="0.6"`); } }
      return { o, name: 'isometric towers' }; },
    stairs(R, B) { const n = R.ri(6, 12), K = R.ri(4, 9), d = R.rand(7, 14), sw = (B.len - 40) / n, rise = growth(R, n, 0.1, 0.85); let o = '';
      for (let k = K - 1; k >= 0; k--) { const p = [B.M(0, 10 + k * d)]; rise.forEach((h, i) => { const v = 10 + h * (B.hgt - 30 - K * d) + k * d; p.push(B.M(20 + i * sw, i ? 10 + rise[i - 1] * (B.hgt - 30 - K * d) + k * d : 10 + k * d), B.M(20 + i * sw, v), B.M(20 + (i + 1) * sw, v)); }); p.push(B.M(B.len, 10 + rise[n - 1] * (B.hgt - 30 - K * d) + k * d));
        o += poly(p, k === 0 ? S('c2', 2, 0.95) : S(k % 2 ? 'c1' : 'c3', 0.8, 0.85 - k * 0.07)); }
      if (R.ch(0.6)) { const p = []; rise.forEach((h, i) => p.push(B.M(20 + (i + 0.5) * sw, 10 + h * (B.hgt - 30 - K * d)))); p.forEach(q => { o += `<circle cx="${f1(q[0])}" cy="${f1(q[1])}" r="3" ${F('c2')}/>`; }); }
      return { o, name: 'staircase' }; },
    rings(R, B) { const K = R.ri(6, 13), cu = B.len * R.rand(0.62, 0.9), rin = B.hgt * R.rand(0.18, 0.3), rout = B.hgt * R.rand(0.82, 0.98), g = (rout - rin) / K, vals = growth(R, K, 0.2, 1); let o = '';
      vals.forEach((val, k) => { const r = rin + (k + 0.5) * g, guide = [], arc = []; for (let i = 0; i <= 90; i++) { const a = Math.PI - Math.PI * i / 90; guide.push(B.M(cu + r * Math.cos(a), r * Math.sin(a))); } for (let i = 0; i <= 90 * val; i++) { const a = Math.PI - Math.PI * i / 90; arc.push(B.M(cu + r * Math.cos(a), r * Math.sin(a))); }
        o += poly(guide, S('c3', g * 0.6, 0.18)) + poly(arc, S(k === K - 1 ? 'c2' : k % 2 ? 'c1' : 'c3', g * 0.6, 0.9)); });
      o += seg(B.M(cu - rout - 10, 0.5), B.M(cu + rout + 10, 0.5), S('c1', 1.2, 0.9));
      return { o, name: 'radial growth' }; },
    walks(R, B) { const M = R.ri(8, 18), drift = R.rand(0.6, 1.3), sd = R.rand(2.5, 6), star = R.ri(0, M - 1), st = R.rand(0.05, 0.3); let o = '';
      for (let m = 0; m < M; m++) { let v = B.hgt * (st + R.rand(-0.05, 0.05)); const p = [], dr = drift * R.rand(0.4, 1.3) * (B.hgt * 0.7) / (B.len / 6); for (let u = 0; u <= B.len; u += 6) { v = Math.max(4, Math.min(B.hgt - 4, v + dr + R.rand(-sd, sd))); p.push(B.M(u, v)); }
        o += poly(p, m === star ? S('c2', 1.8, 0.95) : S(m % 3 ? 'c1' : 'c3', 0.6, 0.45));
        if (m === star) { const e = p[p.length - 1]; o += `<circle cx="${f1(e[0])}" cy="${f1(e[1])}" r="4" ${F('c2')}/>`; } }
      return { o, name: 'market lines' }; }
  };

  /* composition */
  const place = H.pick(['bottom', 'bottom', 'bottom', 'top', 'left', 'right']), hgtX = H.rand(200, 290), hgtY = H.rand(150, 215);
  const heroKinds = place === 'bottom' ? ['bars', 'streams', 'city', 'stairs', 'rings', 'walks'] : ['bars', 'streams', 'stairs', 'rings', 'walks'];
  const hero = H.pick(heroKinds), heroSeed = H.seedlet();
  const ground = H.pick(['dots', 'graph', 'iso', 'hatch', 'arcs', 'none']), gs = H.seedlet(), gReach = H.pick(['full', 'half', 'half']);
  const accent = H.pick(['none', 'marks', 'ruler', 'badge', 'arrow']), as = H.seedlet();
  const band = H.ch(0.5), dbl = H.ch(0.4);
  const B = BOX[place](place === 'bottom' || place === 'top' ? hgtX : hgtY);
  let defs = `<clipPath id="pg${uid}"><rect width="595" height="842"/></clipPath>`, art = '';
  /* ground: whole page, or the half nearest the hero */
  { const half = { bottom: [0, 421, 595, 421], top: [0, 0, 595, 421], left: [0, 0, 298, 842], right: [297, 0, 298, 842] }[place], r = gReach === 'full' ? [0, 0, 595, 842] : half;
    defs += `<clipPath id="gr${uid}"><rect x="${r[0]}" y="${r[1]}" width="${r[2]}" height="${r[3]}"/></clipPath>`; art += `<g clip-path="url(#gr${uid})">${GROUND[ground](mk(gs))}</g>`; }
  /* a pale band behind the hero (colour only; B&W stays white) */
  if (band && colour) { const r = B.rect; art += `<rect x="${r[0]}" y="${r[1]}" width="${r[2]}" height="${r[3]}" fill="${C.t1}"/>`; }
  const h = HERO[hero](mk(heroSeed), B); art += h.o;
  { const e = B.rect, inner = { bottom: [[0, e[1]], [595, e[1]]], top: [[0, e[3]], [595, e[3]]], left: [[e[2], 0], [e[2], 842]], right: [[e[0], 0], [e[0], 842]] }[place];
    if (dbl) art += seg(inner[0], inner[1], S('c2', 2.2, 0.9)); }
  { const R = mk(as), opp = { bottom: 'top', top: 'bottom', left: 'right', right: 'left' }[place];
    if (accent === 'marks') { const i = R.rand(16, 26), l = R.rand(14, 24); [[i, i, 1, 1], [595 - i, i, -1, 1], [i, 842 - i, 1, -1], [595 - i, 842 - i, -1, -1]].forEach(([x, y, sx, sy]) => { art += seg([x - sx * 6, y], [x + sx * l, y], S('c1', 0.7, 0.85)) + seg([x, y - sy * 6], [x, y + sy * l], S('c1', 0.7, 0.85)); });
      const cx = opp === 'left' || place === 'left' ? 595 - 46 : 46, cy = place === 'top' ? 842 - 46 : 46; art += `<circle cx="${cx}" cy="${cy}" r="8" ${S('c2', 0.8, 0.9)}/>` + seg([cx - 13, cy], [cx + 13, cy], S('c2', 0.7, 0.9)) + seg([cx, cy - 13], [cx, cy + 13], S('c2', 0.7, 0.9)); }
    if (accent === 'ruler') { const g = R.rand(7, 10); if (opp === 'top' || opp === 'bottom') { const y = opp === 'top' ? 14 : 828, s = opp === 'top' ? 1 : -1; for (let x = 14, k = 0; x <= 581; x += g, k++) art += seg([x, y], [x, y + s * (k % 5 ? 4 : 9)], S('c1', 0.5, 0.7)); }
      else { const x = opp === 'left' ? 14 : 581, s = opp === 'left' ? 1 : -1; for (let y = 14, k = 0; y <= 828; y += g, k++) art += seg([x, y], [x + s * (k % 5 ? 4 : 9), y], S('c1', 0.5, 0.7)); } }
    if (accent === 'badge') { const cx = place === 'left' ? 595 - R.rand(40, 90) : R.rand(40, 90), cy = place === 'top' ? 842 - R.rand(40, 90) : R.rand(40, 90), n = R.ri(4, 8), gap = R.rand(7, 12); for (let k = 1; k <= n; k++) art += `<circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(k * gap)}" ${S(k === n ? 'c2' : 'c1', k === n ? 1.2 : 0.5, k === n ? 0.9 : 0.45)}/>`; art += `<circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(gap * 0.6)}" ${F('c2')}/>`; }
    if (accent === 'arrow') { const a = place === 'right' ? [560, 800] : [36, 800], b = place === 'right' ? [80, 60] : [560, 60], ang = Math.atan2(b[1] - a[1], b[0] - a[0]), L = 18; art += seg(a, b, S('c2', 1.6, 0.35)) + poly([b, [b[0] - L * Math.cos(ang - 0.4), b[1] - L * Math.sin(ang - 0.4)], [b[0] - L * Math.cos(ang + 0.4), b[1] - L * Math.sin(ang + 0.4)]], F('c2', 0.5), 1); } }
  if (info) info.desc = h.name + ' · ' + place + ' · ' + ground + ' ground' + (accent !== 'none' ? ' · ' + accent : '');
  return '<svg class="cvart" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 595 842" preserveAspectRatio="none" aria-hidden="true"><defs>' + defs + '</defs><g clip-path="url(#pg' + uid + ')">' + art + '</g></svg>';
}
function coverArtContour(seed, colour, info) {
  const mk = s => { let q = (s >>> 0) || 1; const r = () => { q = (q + 0x6D2B79F5) >>> 0; let t = q; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const rand = (a, b) => a + r() * (b - a); return { r, rand, ri: (a, b) => Math.floor(rand(a, b + 1)), pick: a => a[Math.floor(r() * a.length)], ch: p => r() < p, seedlet: () => Math.floor(r() * 4294967295) + 1 }; };
  const H = mk((seed >>> 0) ^ 0x7E4B29D1), TAU = Math.PI * 2, f1 = v => (Math.round(v * 10) / 10).toString(), f2 = v => (+v).toFixed(2), uid = 'cc' + (seed >>> 0) + (colour ? 'c' : 'k');
  /* palette drawn identically in both modes */
  const hu = H.rand(0, 360), hs = H.pick([0, 28, -28, 155, 180, 205]), s1 = H.ri(36, 68), l1 = H.ri(18, 30), s2 = H.ri(55, 84), l2 = H.ri(38, 49), st = H.ri(30, 56), lt = H.ri(93, 96);
  const h2 = (hu + hs + 360) % 360;
  const C = colour ? { c: `hsl(${f1(hu)},${s1}%,${l1}%)`, a: `hsl(${f1(h2)},${s2}%,${l2}%)`, t: `hsl(${f1(hu)},${st}%,${lt}%)` } : { c: '#000', a: '#000', t: 'none' };
  const L = (role, w, op) => `fill="none" stroke="${C[role]}" stroke-width="${f2(colour ? w * 1.1 : w)}" stroke-opacity="${f2(Math.min(1, op * 1.2))}"`;
  const F = (role, op = 1) => `fill="${C[role]}" fill-opacity="${f2(op)}"`;
  const poly = (pts, at, closed) => `<${closed ? 'polygon' : 'polyline'} points="${pts.map(p => f1(p[0]) + ',' + f1(p[1])).join(' ')}" ${at}/>`;
  const seg = (a, b, at) => `<line x1="${f1(a[0])}" y1="${f1(a[1])}" x2="${f1(b[0])}" y2="${f1(b[1])}" ${at}/>`;

  /* zones: u runs along the zone, v runs inwards from the page edge */
  const Z = {
    top: w => ({ len: 595, wid: w, M: (u, v) => [u, v], box: [0, 0, 595, w] }),
    bottom: w => ({ len: 595, wid: w, M: (u, v) => [u, 842 - v], box: [0, 842 - w, 595, w] }),
    left: w => ({ len: 842, wid: w, M: (u, v) => [v, u], box: [0, 0, w, 842] }),
    right: w => ({ len: 842, wid: w, M: (u, v) => [595 - v, u], box: [595 - w, 0, w, 842] }),
    tl: w => ({ len: w, wid: w, M: (u, v) => [u, v], box: [0, 0, w, w], corner: 1 }),
    tr: w => ({ len: w, wid: w, M: (u, v) => [595 - u, v], box: [595 - w, 0, w, w], corner: 1 }),
    bl: w => ({ len: w, wid: w, M: (u, v) => [u, 842 - v], box: [0, 842 - w, w, w], corner: 1 }),
    br: w => ({ len: w, wid: w, M: (u, v) => [595 - u, 842 - v], box: [595 - w, 842 - w, w, w], corner: 1 })
  };

  /* 6 cartographic engines */
  const MOT = {
    /* 1. Topographic elevation contours via fast marching squares on multi-peak Gaussian terrain */
    contours(R, z) {
      const np = R.ri(3, 6), peaks = [];
      for (let i = 0; i < np; i++) peaks.push({ u: z.len * R.rand(0.08, 0.92), v: z.wid * R.rand(0.12, 0.85), s: Math.min(z.len, z.wid) * R.rand(0.32, 0.85), a: R.rand(0.6, 1.2) * (i === 0 ? 1 : R.ch(0.75) ? 1 : -0.6) });
      const nx = z.corner ? 24 : Math.max(24, Math.min(54, Math.round(z.len / 13))), ny = z.corner ? 24 : Math.max(12, Math.min(24, Math.round(z.wid / 8)));
      const du = z.len / nx, dv = z.wid / ny, G = [];
      let lo = 1e9, hi = -1e9;
      for (let j = 0; j <= ny; j++) {
        const row = [];
        for (let i = 0; i <= nx; i++) {
          const u = i * du, v = j * dv; let val = 0;
          for (let p = 0; p < np; p++) { const pk = peaks[p], d2 = (u - pk.u) ** 2 + (v - pk.v) ** 2; val += pk.a * Math.exp(-d2 / (2 * pk.s * pk.s)); }
          row.push(val); if (val < lo) lo = val; if (val > hi) hi = val;
        }
        G.push(row);
      }
      const levels = R.ri(7, 13), idxEv = R.ri(3, 4); let o = '';
      for (let lv = 1; lv < levels; lv++) {
        const th = lo + (hi - lo) * lv / levels; let d = '';
        for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
          const v0 = G[j][i], v1 = G[j][i + 1], v2 = G[j + 1][i + 1], v3 = G[j + 1][i];
          const pts = [];
          const interp = (a, b, ua, va, ub, vb) => { if ((a < th) !== (b < th)) { const t = (th - a) / (b - a); pts.push(z.M(ua + t * (ub - ua), va + t * (vb - va))); } };
          const u0 = i * du, u1 = (i + 1) * du, y0 = j * dv, y1 = (j + 1) * dv;
          interp(v0, v1, u0, y0, u1, y0); interp(v1, v2, u1, y0, u1, y1); interp(v2, v3, u1, y1, u0, y1); interp(v3, v0, u0, y1, u0, y0);
          if (pts.length === 2) d += `M${f1(pts[0][0])} ${f1(pts[0][1])}L${f1(pts[1][0])} ${f1(pts[1][1])}`;
          else if (pts.length === 4) d += `M${f1(pts[0][0])} ${f1(pts[0][1])}L${f1(pts[1][0])} ${f1(pts[1][1])}M${f1(pts[2][0])} ${f1(pts[2][1])}L${f1(pts[3][0])} ${f1(pts[3][1])}`;
        }
        if (d) o += `<path d="${d}" ${lv % idxEv === 0 ? L('a', 1.0, 0.85) : L('c', 0.48, 0.52)}/>`;
      }
      /* spot elevation crosshairs on top peaks */
      peaks.slice(0, 2).forEach(pk => { const p = z.M(pk.u, pk.v); o += `<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="2.2" ${F('a', 0.85)}/>` + seg([p[0] - 5, p[1]], [p[0] + 5, p[1]], L('a', 0.6, 0.8)) + seg([p[0], p[1] - 5], [p[0], p[1] + 5], L('a', 0.6, 0.8)); });
      return o;
    },
    /* 2. Celestial astrolabe rings & degree bearings */
    astrolabe(R, z) {
      const cu = z.corner ? z.wid * R.rand(0.05, 0.25) : z.len * R.rand(0.22, 0.78);
      const cv = z.corner ? z.wid * R.rand(0.05, 0.25) : z.wid * R.rand(-0.2, 0.35);
      const maxR = z.corner ? z.wid * R.rand(0.95, 1.3) : Math.max(z.wid * 1.45, z.len * 0.34);
      const rings = R.ri(6, 11), spokes = R.pick([12, 16, 24, 36]); let o = '';
      for (let i = 1; i <= rings; i++) {
        const r = maxR * i / rings, p = [];
        for (let k = 0; k <= 120; k++) { const a = k / 120 * TAU; p.push(z.M(cu + r * Math.cos(a), cv + r * Math.sin(a))); }
        o += poly(p, i % 3 === 0 ? L('a', 0.95, 0.85) : L('c', 0.45, 0.52), 1);
        if (i === rings - 1) {
          for (let t = 0; t < 72; t++) { const a = t / 72 * TAU, tl = t % 6 === 0 ? 7 : 3; o += seg(z.M(cu + (r - tl) * Math.cos(a), cv + (r - tl) * Math.sin(a)), z.M(cu + r * Math.cos(a), cv + r * Math.sin(a)), L('c', 0.5, 0.65)); }
        }
      }
      for (let s = 0; s < spokes; s++) { const a = s / spokes * TAU; o += seg(z.M(cu + maxR * 0.12 * Math.cos(a), cv + maxR * 0.12 * Math.sin(a)), z.M(cu + maxR * Math.cos(a), cv + maxR * Math.sin(a)), L(s % 3 === 0 ? 'a' : 'c', s % 3 === 0 ? 0.65 : 0.35, 0.45)); }
      return o;
    },
    /* 3. Triangulated geodesic survey mesh */
    geodesic(R, z) {
      const cols = z.corner ? R.ri(5, 7) : Math.max(6, Math.round(z.len / R.rand(32, 52))), rows = z.corner ? cols : Math.max(3, Math.round(z.wid / R.rand(24, 38)));
      const du = z.len / cols, dv = z.wid / rows, pts = [];
      for (let r = 0; r <= rows; r++) {
        const row = [];
        for (let c = 0; c <= cols; c++) {
          const ju = (c === 0 || c === cols) ? 0 : R.rand(-0.32, 0.32) * du, jv = (r === 0 || r === rows) ? 0 : R.rand(-0.32, 0.32) * dv;
          row.push(z.M(c * du + ju, r * dv + jv));
        }
        pts.push(row);
      }
      let o = '';
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const p0 = pts[r][c], p1 = pts[r][c + 1], p2 = pts[r + 1][c + 1], p3 = pts[r + 1][c], flip = (r + c) % 2 === 0;
        const t1 = flip ? [p0, p1, p2] : [p0, p1, p3], t2 = flip ? [p0, p2, p3] : [p1, p2, p3];
        if (R.ch(0.16)) o += poly(t1, F('a', colour ? 0.12 : 0.08), 1);
        o += poly(t1, L('c', 0.45, 0.52), 1) + poly(t2, L('c', 0.45, 0.52), 1);
      }
      /* highlight one survey traverse chain */
      const chain = []; let rr = Math.floor(rows / 2);
      for (let c = 0; c <= cols; c++) { chain.push(pts[rr][c]); rr = Math.max(0, Math.min(rows, rr + R.ri(-1, 1))); }
      o += poly(chain, L('a', 1.25, 0.9));
      chain.forEach(p => { o += `<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="2.3" ${F('a', 0.95)}/>`; });
      return o;
    },
    /* 4. Topographic relief horizons (ridgelines) */
    terraces(R, z) {
      const lines = Math.max(7, Math.round(z.wid / R.rand(7, 11))), w1 = R.rand(1.5, 3.8), p1 = R.rand(0, TAU), w2 = R.rand(4, 9), p2 = R.rand(0, TAU), pkU = z.len * R.rand(0.25, 0.75), pkW = z.len * R.rand(0.14, 0.3), ev = R.ri(3, 5);
      let o = '';
      for (let i = 0; i < lines; i++) {
        const base = z.wid * (0.12 + 0.78 * i / lines), amp = z.wid * 0.2 * (1 - 0.45 * i / lines), p = [];
        for (let u = -4; u <= z.len + 4; u += 4) {
          const x = u / z.len, env = Math.exp(-(((u - pkU) / pkW) ** 2));
          const h = amp * (0.35 + 0.65 * env) * (0.55 + 0.3 * Math.sin(TAU * w1 * x + p1 + i * 0.25) + 0.15 * Math.sin(TAU * w2 * x + p2 - i * 0.35));
          p.push(z.M(u, base - h));
        }
        o += poly(p, i % ev === 0 ? L('a', 1.0, 0.88) : L('c', 0.5, 0.38 + 0.38 * i / lines));
      }
      return o;
    },
    /* 5. Curved stereographic map meridians & parallels */
    meridians(R, z) {
      const mCnt = R.ri(9, 17), pCnt = R.ri(5, 9), curve = z.wid * R.rand(0.18, 0.42), ev = R.ri(3, 5);
      let o = '';
      for (let i = 0; i <= mCnt; i++) {
        const u0 = z.len * i / mCnt, bow = (i / mCnt - 0.5) * z.len * 0.28, p = [];
        for (let k = 0; k <= 24; k++) { const t = k / 24; p.push(z.M(u0 + bow * Math.sin(Math.PI * t), z.wid * t)); }
        o += poly(p, i % ev === 0 ? L('a', 0.85, 0.8) : L('c', 0.45, 0.5));
      }
      for (let j = 1; j < pCnt; j++) {
        const v0 = z.wid * j / pCnt, p = [];
        for (let k = 0; k <= 40; k++) { const t = k / 40; p.push(z.M(z.len * t, v0 + curve * (t - 0.5) ** 2 * 4 * (j / pCnt - 0.5))); }
        o += poly(p, j === Math.floor(pCnt / 2) ? L('a', 0.9, 0.85) : L('c', 0.45, 0.5));
      }
      return o;
    },
    /* 6. Vernier survey diamond & crosshair lattice */
    lattice(R, z) {
      const sp = R.rand(18, 30), diag = R.ch(0.65); let o = '';
      for (let u = sp / 2; u < z.len; u += sp) for (let v = sp / 2; v < z.wid; v += sp) {
        const p = z.M(u, v), s = sp * 0.34;
        if (diag) {
          o += poly([z.M(u, v - s), z.M(u + s, v), z.M(u, v + s), z.M(u - s, v)], L('c', 0.45, 0.52), 1);
          if ((Math.round(u / sp) + Math.round(v / sp)) % 3 === 0) o += `<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="1.8" ${F('a', 0.85)}/>`;
        } else {
          o += seg(z.M(u - s * 0.7, v), z.M(u + s * 0.7, v), L('c', 0.5, 0.6)) + seg(z.M(u, v - s * 0.7), z.M(u, v + s * 0.7), L('c', 0.5, 0.6));
          if ((Math.round(u / sp) + Math.round(v / sp)) % 4 === 0) o += `<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="${f1(s * 0.55)}" ${L('a', 0.7, 0.8)}/>`;
        }
      }
      return o;
    }
  };

  const KINDS = Object.keys(MOT);
  const clipN = { n: 0 }; let defs = '';
  const zone = (z, kind, sl) => {
    const R = mk(sl), tint = R.ch(0.42), edge = R.ch(0.8), edge2 = R.ch(0.55), id = uid + 'z' + (clipN.n++), b = z.box;
    defs += `<clipPath id="${id}"><rect x="${f1(b[0])}" y="${f1(b[1])}" width="${f1(b[2])}" height="${f1(b[3])}"/></clipPath>`;
    let o = `<g clip-path="url(#${id})">`;
    if (tint && colour) o += `<rect x="${f1(b[0])}" y="${f1(b[1])}" width="${f1(b[2])}" height="${f1(b[3])}" fill="${C.t}"/>`;
    o += MOT[kind](R, z);
    if (!z.corner) {
      if (edge) o += seg(z.M(0, z.wid - 0.8), z.M(z.len, z.wid - 0.8), L('a', 1.35, 0.88));
      if (edge2) o += seg(z.M(0, z.wid - 4.2), z.M(z.len, z.wid - 4.2), L('c', 0.5, 0.68));
    }
    return o + '</g>';
  };

  /* composition respecting safe centre (x 40-555, y 175-560) */
  const place = H.pick(['topBottom', 'topBottom', 'topBottom', 'topOnly', 'bottomOnly', 'sideColumns', 'diagonalCorners', 'antiCorners', 'fourCorners', 'fullFrame']);
  const wT = H.rand(115, 162), wB = H.rand(135, 225), wM = H.rand(34, 52), wC = H.rand(148, 185);
  const zones = {
    topBottom: [Z.top(wT), Z.bottom(wB)], topOnly: [Z.top(wT)], bottomOnly: [Z.bottom(wB)],
    sideColumns: [Z.left(wM), Z.right(wM)], fullFrame: [Z.top(wT * 0.68), Z.bottom(wB * 0.68), Z.left(wM * 0.85), Z.right(wM * 0.85)],
    diagonalCorners: [Z.tl(wC), Z.br(wC)], antiCorners: [Z.tr(wC), Z.bl(wC)],
    fourCorners: [Z.tl(wC * 0.82), Z.tr(wC * 0.82), Z.bl(wC * 0.82), Z.br(wC * 0.82)]
  }[place];
  const mirror = H.ch(0.68), k0 = H.pick(KINDS), s0 = H.seedlet(), own = zones.map(() => [H.pick(KINDS), H.seedlet()]);
  const frame = H.pick(['neatline', 'neatline', 'compass', 'doubleLedger', 'graduated', 'none']), fs = H.seedlet();
  const wm = H.ch(0.32), ws = H.seedlet();
  const used = new Set();
  let art = '';

  /* optional ultra-faint central compass watermark */
  if (wm) {
    const R = mk(ws), r1 = R.rand(125, 165), cy = R.rand(355, 425), op = colour ? 0.08 : 0.06;
    art += `<circle cx="297.5" cy="${f1(cy)}" r="${f1(r1)}" ${L('a', 0.7, op)}/>` + `<circle cx="297.5" cy="${f1(cy)}" r="${f1(r1 * 0.72)}" ${L('c', 0.5, op)}/>`;
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, rIn = i % 4 === 0 ? r1 * 0.15 : r1 * 0.68; art += seg([297.5 + rIn * Math.cos(a), cy + rIn * Math.sin(a)], [297.5 + r1 * 1.08 * Math.cos(a), cy + r1 * 1.08 * Math.sin(a)], L('c', i % 4 === 0 ? 0.8 : 0.4, op)); }
  }

  zones.forEach((z, i) => { const [kind, sl] = mirror ? [k0, s0] : own[i]; used.add(kind); art += zone(z, kind, sl); });

  /* Survey-of-India inspired perimeter framing */
  {
    const R = mk(fs), m = R.rand(12, 18);
    if (frame === 'neatline') {
      const bw = 3.2, step = R.rand(24, 38);
      art += `<rect x="${f1(m)}" y="${f1(m)}" width="${f1(595 - 2 * m)}" height="${f1(842 - 2 * m)}" ${L('c', 0.85, 0.85)}/>`;
      art += `<rect x="${f1(m + bw)}" y="${f1(m + bw)}" width="${f1(595 - 2 * (m + bw))}" height="${f1(842 - 2 * (m + bw))}" ${L('c', 0.6, 0.75)}/>`;
      for (let x = m + bw, i = 0; x < 595 - m - bw; x += step, i++) if (i % 2 === 0) {
        const w = Math.min(step, 595 - m - bw - x);
        art += `<rect x="${f1(x)}" y="${f1(m)}" width="${f1(w)}" height="${f1(bw)}" ${F('c', 0.78)}/>` + `<rect x="${f1(x)}" y="${f1(842 - m - bw)}" width="${f1(w)}" height="${f1(bw)}" ${F('c', 0.78)}/>`;
      }
      for (let y = m + bw, i = 0; y < 842 - m - bw; y += step, i++) if (i % 2 === 0) {
        const h = Math.min(step, 842 - m - bw - y);
        art += `<rect x="${f1(m)}" y="${f1(y)}" width="${f1(bw)}" height="${f1(h)}" ${F('c', 0.78)}/>` + `<rect x="${f1(595 - m - bw)}" y="${f1(y)}" width="${f1(bw)}" height="${f1(h)}" ${F('c', 0.78)}/>`;
      }
    } else if (frame === 'doubleLedger') {
      art += `<rect x="${f1(m)}" y="${f1(m)}" width="${f1(595 - 2 * m)}" height="${f1(842 - 2 * m)}" ${L('c', 1.2, 0.82)}/>` + `<rect x="${f1(m + 4)}" y="${f1(m + 4)}" width="${f1(595 - 2 * m - 8)}" height="${f1(842 - 2 * m - 8)}" ${L('a', 0.55, 0.85)}/>`;
      [[m, m], [595 - m - 4, m], [m, 842 - m - 4], [595 - m - 4, 842 - m - 4]].forEach(([x, y]) => { art += `<rect x="${f1(x)}" y="${f1(y)}" width="4" height="4" ${F('a', 0.9)}/>`; });
    } else if (frame === 'compass') {
      const len = R.rand(26, 46);
      [[m, m, 1, 1], [595 - m, m, -1, 1], [m, 842 - m, 1, -1], [595 - m, 842 - m, -1, -1]].forEach(([x, y, sx, sy]) => {
        art += poly([[x + sx * len, y], [x, y], [x, y + sy * len]], L('c', 1.1, 0.85));
        art += `<circle cx="${f1(x + sx * 8)}" cy="${f1(y + sy * 8)}" r="2.2" ${F('a', 0.9)}/>`;
      });
      [[297.5, m], [297.5, 842 - m], [m, 421], [595 - m, 421]].forEach(([x, y]) => { art += seg([x - 6, y], [x + 6, y], L('a', 0.8, 0.85)) + seg([x, y - 6], [x, y + 6], L('a', 0.8, 0.85)); });
    } else if (frame === 'graduated') {
      const g = R.rand(9, 13);
      art += `<rect x="${f1(m)}" y="${f1(m)}" width="${f1(595 - 2 * m)}" height="${f1(842 - 2 * m)}" ${L('c', 0.65, 0.6)}/>`;
      for (let x = m, k = 0; x <= 595 - m; x += g, k++) { const l = k % 5 === 0 ? 7 : 3; art += seg([x, m], [x, m + l], L('c', 0.5, 0.68)) + seg([x, 842 - m], [x, 842 - m - l], L('c', 0.5, 0.68)); }
      for (let y = m, k = 0; y <= 842 - m; y += g, k++) { const l = k % 5 === 0 ? 7 : 3; art += seg([m, y], [m + l, y], L('c', 0.5, 0.68)) + seg([595 - m, y], [595 - m - l, y], L('c', 0.5, 0.68)); }
    }
  }

  if (info) info.desc = [...used].join(' + ') + ' · ' + place + (frame !== 'none' ? ' · ' + frame + ' border' : '') + (wm ? ' · compass watermark' : '');
  return '<svg class="cvart" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 595 842" preserveAspectRatio="none" aria-hidden="true"><defs>' + defs + '<clipPath id="pg' + uid + '"><rect width="595" height="842"/></clipPath></defs><g clip-path="url(#pg' + uid + ')">' + art + '</g></svg>';
}
function coverArtBauhaus(seed, colour, info) {
  const mk = s => { let q = (s >>> 0) || 1; const r = () => { q = (q + 0x6D2B79F5) >>> 0; let t = q; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const rand = (a, b) => a + r() * (b - a); return { r, rand, ri: (a, b) => Math.floor(rand(a, b + 1)), pick: a => a[Math.floor(r() * a.length)], ch: p => r() < p, seedlet: () => Math.floor(r() * 4294967295) + 1 }; };
  const H = mk((seed >>> 0) ^ 0x51A7F39B), TAU = Math.PI * 2, f1 = v => (Math.round(v * 10) / 10).toString(), f2 = v => (+v).toFixed(2), uid = 'cb' + (seed >>> 0) + (colour ? 'c' : 'k');
  /* palette drawn identically in both modes so PRNG state never diverges */
  const hu = H.rand(0, 360), hs = H.pick([180, 150, 210, 120, -120, 35, -35]), s1 = H.ri(42, 72), l1 = H.ri(18, 30), s2 = H.ri(62, 88), l2 = H.ri(44, 54), s3 = H.ri(28, 55), l3 = H.ri(62, 74), st = H.ri(30, 55);
  const h2 = (hu + hs + 360) % 360, h3 = (hu + (hs > 0 ? 25 : -25) + 360) % 360;
  const C = colour ? { c1: `hsl(${f1(hu)},${s1}%,${l1}%)`, c2: `hsl(${f1(h2)},${s2}%,${l2}%)`, c3: `hsl(${f1(h3)},${s3}%,${l3}%)`, t1: `hsl(${f1(hu)},${st}%,95%)`, t2: `hsl(${f1(h2)},${st}%,91%)` } : null;
  const BW_F = { c1: ['#000', 0.86], c2: ['#000', 0.42], c3: ['#000', 0.14], t1: ['#000', 0.05], t2: ['#fff', 1] };
  const F = (role, op = 1) => colour ? `fill="${C[role]}" fill-opacity="${f2(op)}"` : `fill="${BW_F[role][0]}" fill-opacity="${f2(Math.min(1, BW_F[role][1] * (role === 't2' ? 1 : op)))}"`;
  const S = (role, w, op = 1) => `fill="none" stroke="${colour ? C[role] : '#000'}" stroke-width="${f2(colour ? w : w * 0.9)}" stroke-opacity="${f2(Math.min(1, colour ? op : op * (role === 'c3' ? 0.55 : 1)))}"`;
  const pts = a => a.map(p => f1(p[0]) + ',' + f1(p[1])).join(' ');
  const poly = (a, at, closed) => `<${closed ? 'polygon' : 'polyline'} points="${pts(a)}" ${at}/>`;
  const seg = (a, b, at) => `<line x1="${f1(a[0])}" y1="${f1(a[1])}" x2="${f1(b[0])}" y2="${f1(b[1])}" ${at}/>`;
  const arcPts = (cx, cy, r, a0, a1, steps = 28) => { const p = []; for (let i = 0; i <= steps; i++) { const a = a0 + (a1 - a0) * i / steps; p.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } return p; };

  let defs = `<clipPath id="pg${uid}"><rect width="595" height="842"/></clipPath>`, clipIdx = 0;
  const clipRect = (x, y, w, h, inner) => { const id = `${uid}r${clipIdx++}`; defs += `<clipPath id="${id}"><rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}"/></clipPath>`; return `<g clip-path="url(#${id})">${inner}</g>`; };

  /* cell painter: fills any rectangular module (x, y, w, h) with one of 6 Bauhaus textures */
  const paintCell = (R, x, y, w, h, kind, role) => {
    let o = '';
    if (kind === 'solid') {
      o += `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" ${F(role, 0.92)}/>`;
      if (!colour && role === 'c2') { /* add crisp white diagonal pinstripes in B&W so accent blocks stay distinct */
        const g = 6; let d = ''; for (let k = -h; k <= w + h; k += g) d += `M${f1(x + k)} ${f1(y)}L${f1(x + k - h)} ${f1(y + h)}`;
        o += clipRect(x, y, w, h, `<path d="${d}" fill="none" stroke="#fff" stroke-width="0.9" stroke-opacity="0.7"/>`);
      }
    } else if (kind === 'hatch') {
      const ang = R.pick([0, 1, 2, 3]), g = R.rand(4.5, 8.5);
      let d = '';
      if (ang === 0) { for (let yy = y + g / 2; yy < y + h; yy += g) d += `M${f1(x)} ${f1(yy)}L${f1(x + w)} ${f1(yy)}`; }
      else if (ang === 1) { for (let xx = x + g / 2; xx < x + w; xx += g) d += `M${f1(xx)} ${f1(y)}L${f1(xx)} ${f1(y + h)}`; }
      else if (ang === 2) { for (let k = -h; k <= w + h; k += g) d += `M${f1(x + k)} ${f1(y)}L${f1(x + k + h)} ${f1(y + h)}`; }
      else { for (let k = -h; k <= w + h; k += g) d += `M${f1(x + k)} ${f1(y)}L${f1(x + k - h)} ${f1(y + h)}`; }
      o += `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" ${F('t1', 0.7)}/>`;
      o += clipRect(x, y, w, h, `<path d="${d}" ${S(role, 0.75, 0.78)}/>`);
    } else if (kind === 'dots') {
      const g = R.rand(8, 13), rad = R.rand(1.1, 2.2);
      let inner = '';
      for (let yy = y + g / 2; yy < y + h; yy += g) for (let xx = x + g / 2; xx < x + w; xx += g) inner += `<circle cx="${f1(xx)}" cy="${f1(yy)}" r="${f1(rad)}" ${F(role, 0.75)}/>`;
      o += `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" ${F('t2', 0.6)}/>` + clipRect(x, y, w, h, inner);
    } else if (kind === 'quarter') {
      const corner = R.ri(0, 3), r = Math.min(w, h), cx = corner % 2 ? x + w : x, cy = corner > 1 ? y + h : y;
      const a0 = [0, Math.PI / 2, -Math.PI / 2, Math.PI][corner], a1 = a0 + Math.PI / 2;
      const rings = R.ch(0.55), solidQ = R.ch(0.6);
      let inner = '';
      if (solidQ) { const p = [[cx, cy], ...arcPts(cx, cy, r, a0, a1, 32)]; inner += poly(p, F(role, 0.88), 1); }
      if (rings || !solidQ) { const n = R.ri(3, 6); for (let i = 1; i <= n; i++) inner += poly(arcPts(cx, cy, r * i / n, a0, a1, 28), S(solidQ ? 'c1' : role, solidQ ? 0.6 : 1.1, 0.85)); }
      o += `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" ${F('t1', 0.65)}/>` + clipRect(x, y, w, h, inner);
    } else if (kind === 'nested') {
      const n = R.ri(3, 6), step = Math.min(w, h) / (2 * n + 1);
      for (let i = 0; i < n; i++) o += `<rect x="${f1(x + i * step)}" y="${f1(y + i * step)}" width="${f1(w - 2 * i * step)}" height="${f1(h - 2 * i * step)}" ${S(i === 0 ? role : 'c1', i === 0 ? 1.1 : 0.65, 0.8 - i * 0.08)}/>`;
    } else if (kind === 'diagSplit') {
      const flip = R.ch(0.5);
      const tri = flip ? [[x, y], [x + w, y], [x + w, y + h]] : [[x, y], [x + w, y + h], [x, y + h]];
      o += `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" ${F('t1', 0.8)}/>` + poly(tri, F(role, 0.88), 1);
    }
    o += `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" ${S('c1', 0.55, 0.5)}/>`;
    return o;
  };

  /* 5 architectural layouts */
  const LAYOUT = {
    modular(R) {
      const rects = [[0, 0, 595, 842]], cuts = R.ri(9, 17);
      for (let i = 0; i < cuts; i++) {
        const idx = R.ri(0, rects.length - 1), [x, y, w, h] = rects[idx];
        if (w < 95 && h < 95) continue;
        const vert = w > h * 1.15 ? true : h > w * 1.15 ? false : R.ch(0.5);
        const t = R.pick([0.333, 0.382, 0.5, 0.618, 0.667]);
        rects.splice(idx, 1);
        if (vert) { const w1 = w * t; rects.push([x, y, w1, h], [x + w1, y, w - w1, h]); }
        else { const h1 = h * t; rects.push([x, y, w, h1], [x, y + h1, w, h - h1]); }
      }
      const kinds = ['solid', 'hatch', 'dots', 'quarter', 'nested', 'diagSplit'];
      let o = '';
      rects.forEach(([x, y, w, h]) => {
        if (R.ch(0.28)) { o += `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" ${S('c1', 0.5, 0.38)}/>`; return; }
        o += paintCell(R, x, y, w, h, R.pick(kinds), R.pick(['c1', 'c1', 'c2', 'c3']));
      });
      return { o, name: 'modular Swiss grid' };
    },
    tiles(R) {
      const cols = R.ri(4, 7), sz = 595 / cols, rows = Math.ceil(842 / sz), kinds = ['solid', 'hatch', 'dots', 'quarter', 'diagSplit', 'nested'];
      const active = R.rand(0.45, 0.78), bandMode = R.pick(['full', 'topBottom', 'diag']);
      let o = '';
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const x = c * sz, y = r * sz;
        const inBand = bandMode === 'full' || (bandMode === 'topBottom' && (r < 2 || r >= rows - 3)) || (bandMode === 'diag' && ((r + c) % 3 !== 1));
        if (!inBand || !R.ch(active)) { o += `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(sz)}" height="${f1(sz)}" ${S('c3', 0.4, 0.25)}/>`; continue; }
        o += paintCell(R, x, y, sz, sz, R.pick(kinds), R.pick(['c1', 'c2', 'c3', 'c1']));
      }
      return { o, name: 'Bauhaus tile matrix' };
    },
    beams(R) {
      const ang = R.pick([30, 45, 60, -30, -45, -60]) * Math.PI / 180, dx = Math.cos(ang), dy = Math.sin(ang), nx = -dy, ny = dx;
      const n = R.ri(6, 12), span = 1200, roles = ['c1', 'c2', 'c3', 't1'];
      let o = '';
      for (let i = 0; i < n; i++) {
        const off = -500 + (i + 0.5) * (1000 / n) + R.rand(-20, 20), w = R.rand(18, 92), role = R.pick(roles), hatched = R.ch(0.35);
        const cx = 297.5 + nx * off, cy = 421 + ny * off;
        const p = [[cx - dx * span - nx * w / 2, cy - dy * span - ny * w / 2], [cx + dx * span - nx * w / 2, cy + dy * span - ny * w / 2],
                   [cx + dx * span + nx * w / 2, cy + dy * span + ny * w / 2], [cx - dx * span + nx * w / 2, cy - dy * span + ny * w / 2]];
        if (hatched) {
          o += poly(p, F('t1', 0.6) + ' ' + S('c1', 0.7, 0.7), 1);
          const id = `${uid}b${clipIdx++}`; defs += `<clipPath id="${id}">${poly(p, '', 1)}</clipPath>`;
          let d = ''; for (let t = -span; t <= span; t += 7) d += `M${f1(cx + dx * t - nx * w)} ${f1(cy + dy * t - ny * w)}L${f1(cx + dx * t + nx * w)} ${f1(cy + dy * t + ny * w)}`;
          o += `<g clip-path="url(#${id})"><path d="${d}" ${S(role === 't1' ? 'c1' : role, 0.75, 0.75)}/></g>`;
        } else {
          o += poly(p, F(role, role === 't1' ? 0.85 : 0.88), 1);
        }
      }
      /* crisp architectural counter-rule */
      const k = R.ri(3, 6);
      for (let j = 0; j < k; j++) { const y = R.rand(40, 800); o += seg([0, y], [595, y], S('c1', j === 0 ? 1.6 : 0.6, 0.7)); }
      return { o, name: 'diagonal drafting beams' };
    },
    quadrants(R) {
      const cx = R.pick([0, 595, 297.5]), cy = R.pick([0, 842, 421]), rings = R.ri(6, 11), maxR = R.rand(650, 980), step = maxR / rings;
      let o = '';
      for (let i = rings; i >= 1; i--) {
        const r = i * step, role = i % 3 === 0 ? 'c2' : i % 2 === 0 ? 'c1' : 't1', segs = R.ri(2, 6);
        for (let s = 0; s < segs; s++) {
          if (R.ch(0.35)) continue;
          const a0 = R.rand(0, TAU), a1 = a0 + R.rand(0.4, 1.8), rIn = Math.max(0, r - step * R.rand(0.45, 0.95));
          const outer = arcPts(cx, cy, r, a0, a1, 36), inner = arcPts(cx, cy, rIn, a1, a0, 36);
          o += poly([...outer, ...inner], F(role, role === 't1' ? 0.8 : 0.84) + ' ' + S('c1', 0.55, 0.65), 1);
        }
        o += `<circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(r)}" ${S('c1', i % 2 ? 0.45 : 0.9, 0.45)}/>`;
      }
      for (let a = 0; a < 12; a++) { const th = a * Math.PI / 6; o += seg([cx, cy], [cx + maxR * Math.cos(th), cy + maxR * Math.sin(th)], S('c3', 0.45, 0.32)); }
      return { o, name: 'concentric compass arcs' };
    },
    plinths(R) {
      const side = R.pick(['left', 'right', 'both']), n = R.ri(7, 13), hStep = 842 / n, kinds = ['solid', 'hatch', 'dots', 'nested', 'quarter'];
      let o = '';
      for (let i = 0; i < n; i++) {
        const y = i * hStep, wL = R.rand(55, 290), wR = R.rand(55, 290);
        if (side === 'left' || side === 'both') o += paintCell(R, 0, y, wL, hStep, R.pick(kinds), R.pick(['c1', 'c2', 'c3']));
        if (side === 'right' || side === 'both') o += paintCell(R, 595 - wR, y, wR, hStep, R.pick(kinds), R.pick(['c1', 'c3', 'c2']));
      }
      return { o, name: 'stepped plinths' };
    }
  };

  /* 5 architectural overlays */
  const OVERLAY = {
    none: () => '',
    axes(R) {
      const x = R.rand(70, 525), y = R.rand(70, 770);
      let o = seg([x, 0], [x, 842], S('c2', 1.4, 0.85)) + seg([0, y], [595, y], S('c2', 1.4, 0.85));
      o += `<circle cx="${f1(x)}" cy="${f1(y)}" r="16" ${S('c2', 1.2, 0.9)}/>` + `<circle cx="${f1(x)}" cy="${f1(y)}" r="4" ${F('c2', 0.95)}/>`;
      return o;
    },
    arcs(R) {
      const cx = R.pick([0, 595]), cy = R.pick([0, 842]), n = R.ri(3, 6);
      let o = '';
      for (let i = 1; i <= n; i++) o += `<circle cx="${cx}" cy="${cy}" r="${f1(i * R.rand(85, 135))}" ${S(i === n ? 'c2' : 'c1', i === n ? 1.5 : 0.7, 0.75)}/>`;
      return o;
    },
    pillars(R) {
      const cols = R.ri(4, 8), g = 595 / cols; let o = '';
      for (let i = 1; i < cols; i++) o += seg([i * g, 0], [i * g, 842], S('c1', 0.55, 0.45));
      return o;
    },
    frame(R) {
      const m = R.rand(16, 26);
      return `<rect x="${f1(m)}" y="${f1(m)}" width="${f1(595 - 2 * m)}" height="${f1(842 - 2 * m)}" ${S('c1', 1.6, 0.85)}/>` +
             `<rect x="${f1(m + 5)}" y="${f1(m + 5)}" width="${f1(595 - 2 * m - 10)}" height="${f1(842 - 2 * m - 10)}" ${S('c2', 0.7, 0.85)}/>`;
    }
  };

  const layKey = H.pick(['modular', 'modular', 'tiles', 'beams', 'quadrants', 'plinths']), laySeed = H.seedlet();
  const ovKey = H.pick(['none', 'axes', 'arcs', 'pillars', 'frame']), ovSeed = H.seedlet();
  const paperTint = H.ch(0.45);
  let art = '';
  if (paperTint && colour) art += `<rect width="595" height="842" fill="${C.t1}" fill-opacity="0.55"/>`;
  const L = LAYOUT[layKey](mk(laySeed));
  art += L.o + OVERLAY[ovKey](mk(ovSeed));
  if (info) info.desc = L.name + (ovKey !== 'none' ? ' · ' + ovKey + ' overlay' : '');
  return '<svg class="cvart" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 595 842" preserveAspectRatio="none" aria-hidden="true"><defs>' + defs + '</defs><g clip-path="url(#pg' + uid + ')">' + art + '</g></svg>';
}
/* Cover styles. Each paper has its own list; 'auto' (also any value not in the list, as in files saved earlier) picks one from the seed, so New design moves across the styles and colour / black and white keep the same style and drawing. */
const COVER_ENG = { c: [['sec', 'Security Print', coverArtSec], ['contour', 'Cartographic Contour', coverArtContour], ['inf', 'Infinite Engine', coverEngineCMA]], p: [['growth', 'Growth Architecture', coverArtGrowth], ['bauhaus', 'Bauhaus Ledger', coverArtBauhaus], ['inf', 'Infinite Engine', coverEngineProjectReport]] };
function coverEng(d, pr) { const L = COVER_ENG[pr ? 'p' : 'c'], k = d[pr ? 'engP' : 'engC']; return L.find(e => e[0] === k) || L[(d.coverSeed >>> 0) % 2]; } /* Auto mixes the first two styles; Infinite Engine is used only when chosen */
function coverSet(c) { const d = c.dpr || (c.dpr = {}); if (!d.cover) d.cover = 'bw'; if (!d.coverSeed) { let s = 7; String(c.id || c.name || '').split('').forEach(ch => { s = (s * 31 + ch.charCodeAt(0)) >>> 0; }); d.coverSeed = s || 1; } return d; }
function coverOpen(c, pr) { const d = coverSet(c); return '<div class="sheet cover' + (pr && d.cover !== 'plain' ? ' cvp' : '') + '">' + (d.cover === 'plain' ? '' : coverEng(d, pr)[2](d.coverSeed, d.cover === 'col')) + '<div class="cvx">'; }
function coverCtl(c, pr) { const d = coverSet(c), k = pr ? 'engP' : 'engC', L = COVER_ENG[pr ? 'p' : 'c'], cur = L.some(e => e[0] === d[k]) ? d[k] : 'auto'; return '<span class="hint">Cover page</span> ' + seg('coverStyle', d.cover, [['plain', 'Plain'], ['bw', 'Design'], ['col', 'Design in colour']]) + (d.cover === 'plain' ? '' : ' <select data-chg="coverEng" data-k="' + k + '" aria-label="Cover style" title="Cover style">' + [['auto', 'Auto (mix all)']].concat(L).map(e => '<option value="' + e[0] + '"' + (e[0] === cur ? ' selected' : '') + '>' + e[1] + (e[0] === 'auto' && cur === 'auto' ? ': ' + coverEng(d, pr)[1] : '') + '</option>').join('') + '</select> <button class="btn" data-act="coverNew">New design</button>'); }
ACT.coverStyle = a => { coverSet(C()).cover = a; }; ACT.coverEng = (v, el) => { const k = el && el.dataset.k === 'engP' ? 'engP' : 'engC'; coverSet(C())[k] = v || 'auto'; }; ACT.coverNew = () => { const d = coverSet(C()); d.coverSeed = (Math.imul(d.coverSeed, 1664525) + 1013904223) >>> 0 || 1; };function dpMargins(c) { const A = c.assum, v = (x, d) => blank(x) ? d : Math.min(100, Math.max(0, +x || 0)); return { s: v(A.dpStock, 25), d: v(A.dpDebt, 40) }; }
/* Drawing power, the one working used by Form V, CMA at a Glance, the checks and Excel. Stock that is old or damaged and debtors over 90 days are typed
   for the base year and keep the same share of stock and of debtors in later years; nothing typed = nothing left out. */
function dpCalc(c, b) { b = b || B; const m = dpMargins(c), A = c.assum, a0 = agg(b, 0), share = (v, base) => blank(v) || !(+v > 0) || !(base > 0) ? 0 : Math.min(1, +v / base), sd = share(A.dpDead, a0.stock), so = share(A.dpOld, a0.debtors);
  const dead = a => a.stock * sd, old = a => a.debtors * so, paid = a => Math.max(0, a.stock - dead(a) - a.creditors), good = a => a.debtors - old(a), dp = a => paid(a) * (1 - m.s / 100) + good(a) * (1 - m.d / 100);
  const limit = i => { const L = c.loans.filter(l => l.kind === 'OD' && i >= (+l.fromYear || 0) && +l.amount > 0); return L.length ? sum(L.map(l => +l.amount)) : null; };
  return { s: m.s, d: m.d, sd, so, dead, old, paid, good, dp, limit, usable: (a, i) => { const l = limit(i); return l == null ? null : Math.min(l, dp(a)); } }; }
function optBox(c) { const o = c.optLog; if (!o) return ''; const row = (l, a, b, ok) => '<tr><td>' + l + '</td><td class="num">' + x2(a) + '</td><td class="num">' + x2(b) + '</td><td>' + (ok ? '<span class="pill ok">met</span>' : '<span class="pill warn">not met</span>') + '</td></tr>';
  return '<div class="opt"><h3>Last optimisation</h3>' + (o.diffs.length ? '<table class="g"><tr><th>Driver adjusted</th><th>From</th><th>To</th></tr>' + o.diffs.map(d => '<tr><td>' + esc(d.what) + '</td><td>' + esc(d.from) + '</td><td>' + esc(d.to) + '</td></tr>').join('') + '</table>' : '<p>No adjustment was needed or possible.</p>') +
    '<table class="g"><tr><th>Norm</th><th class="num">Before</th><th class="num">After</th><th></th></tr>' + row('Minimum DSCR (1.25 or more)', o.before.minDscr, o.after.minDscr, o.met.d) + (o.after.avgDscr !== undefined ? row('Average DSCR (1.50 or more)', o.before.avgDscr, o.after.avgDscr, o.met.a) : '') + row('Minimum current ratio (1.33 or more)', o.before.minCR, o.after.minCR, o.met.c) + row('Maximum TOL / TNW (3.0 or less)', o.before.maxTol, o.after.maxTol, o.met.t) + '</table>' + ((o.todo || []).length ? '<p class="note"><b>Still short. The estimates cannot set this right; it needs a real change:</b><br>' + o.todo.map(esc).join('<br>') + '</p>' : '') + ((o.list || []).length ? '<table class="g"><tr><th>Checklist</th><th></th></tr>' + o.list.map(x => '<tr><td>' + esc(x[0]) + '</td><td>' + (x[1] ? '<span class="pill ok">in order</span>' : '<span class="pill warn">to be set right</span>') + '</td></tr>').join('') + '</table>' : '') + '<p class="hint">Only the estimates for projected years were moved. Actual figures and loans already running are never changed, and every Balance Sheet was checked to tally after each step.' + (o.undo ? ' <button class="lnk" data-act="optUndo">Undo this optimisation</button>' : '') + '</p></div>'; }
ACT.optimize = () => { const c = C(), A = c.assum, e0 = B.audit.filter(a => a.sev === 'err').length, years0 = A.years, open = () => B.sch.some(x => x.l.kind !== 'OD' && x.s.Y[B.n] && x.s.Y[B.n].close > 0.5);
  if (!hasProj()) { UI.msg = 'Choose the projected years first; there is nothing to optimise in a single year.'; return; }
  /* 1. years: the projection must run up to the last instalment, or DSCR cannot be read for the whole loan */
  for (let k = 0; k < 10 && (+A.years || 0) < 10 && open(); k++) { A.years = (+A.years || 0) + 1; refresh(); }
  /* 2. estimates towards the norms */
  const o = optimize(c); refresh(); const back = () => { if (o.undo) optRestore(c, o.undo); A.years = years0; c.optLog = null; refresh(); };
  if ((B.verify && B.verify.fails.length) || B.audit.filter(a => a.sev === 'err').length > e0 || !B.Y.every(y => Math.abs(y.r.diff) < 0.5)) { back(); UI.msg = 'Optimise was taken back: its changes did not pass the checks. Nothing is changed.'; return; }
  if (A.years !== years0) { o.diffs.unshift({ what: 'Projected years (to reach the last instalment)', from: String(years0), to: String(A.years) }); o.undo = o.undo || { g: A.g, expG: A.expG, drawPct: A.drawPct, gp: A.gp, months: [] }; o.undo.years = years0; }
  /* 3. the checklist, read afresh */
  let pts = 0; try { pts = bankCheck(c, B).items.filter(i => i.sev === 'err' || i.sev === 'warn').length; } catch (e) { }
  const errs = B.audit.filter(a => a.sev === 'err').length, warns = B.audit.filter(a => a.sev === 'warn').length, hasTL = dscrSet(B).rows.length > 0;
  o.list = [['Every Balance Sheet tallies', B.Y.every(y => Math.abs(y.r.diff) < 0.5)], ['Figures re-worked and matched', !(B.verify && B.verify.fails.length)], ['Checks: no errors', !errs], ['Checks: no warnings' + (warns ? ' (' + warns + ' open; see Checks)' : ''), !warns], ['Bank check: nothing to set right' + (pts ? ' (' + plural(pts, 'point') + ' open; see Bank check)' : ''), !pts]]
    .concat(hasTL ? [['Projected years reach the last instalment', !open()], ['DSCR statement can be made', !dscrNeeds(c).length]] : []);
  c.optLog = o; const left = (o.todo || []).length + o.list.filter(x => !x[1]).length;
  UI.msg = (o.diffs.length ? 'Optimise changed ' + plural(o.diffs.length, 'estimate') + '.' : 'Optimise found nothing to change.') + (left ? ' Some points still need a real change: see the list in the Project report or CMA assumptions.' : ' Everything on the checklist is in order.'); };
ACT.applyScheme = () => { const m = applyScheme(C()); UI.msg = 'Loans rebuilt from the scheme: term loan ' + inr(m.tl) + ', working capital limit ' + inr(m.wcl) + (m.subsidy ? ', subsidy ' + inr(m.subsidy) : '') + '.'; };
ACT.addCost = () => { const c = C(); if (!c.proj.cost) c.proj.cost = projectCost(c, B); c.proj.cost.push({ item: 'New item', amt: 0, type: 'fixed' }); };
ACT.editCost = () => { const c = C(); c.proj.cost = projectCost(c, B); }; ACT.resetCost = () => { C().proj.cost = null; }; ACT.delCost = a => { C().proj.cost.splice(+a, 1); };
ACT.addRow = a => { const c = C(); (getPath(c, a) || (setPath(c, a, []), getPath(c, a))).push({ item: '', amt: 0 }); }; ACT.delRow = (a, el) => { getPath(C(), a).splice(+el.dataset.i, 1); };

/* ---------- black-and-white SVG charts ---------- */
function svgBars(labels, s1, s2, n1, n2) {
  const W = 640, H = 230, L = 56, Bm = 34, mx = Math.max(1, ...s1, ...s2), cr = mx >= 1e7, n = labels.length, gw = (W - L - 10) / n, bw = Math.min(26, gw / 2 - 4), Y = v => H - Bm - (v / mx) * (H - Bm - 16);
  let g = '<svg viewBox="0 0 ' + W + ' ' + H + '" class="ch"><defs><pattern id="hat" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="5" stroke="#000" stroke-width="1.4"/></pattern></defs>';
  for (let i = 0; i <= 4; i++) { const v = mx * i / 4, y = Y(v); g += '<line x1="' + L + '" x2="' + (W - 6) + '" y1="' + y + '" y2="' + y + '" stroke="#bbb" stroke-width=".6"/><text x="' + (L - 6) + '" y="' + (y + 3) + '" text-anchor="end">' + (v / (cr ? 1e7 : 1e5)).toFixed(cr ? 2 : 1) + '</text>'; }
  labels.forEach((lb, i) => { const x = L + gw * i + gw / 2; g += '<rect x="' + (x - bw - 1) + '" y="' + Y(s1[i]) + '" width="' + bw + '" height="' + (H - Bm - Y(s1[i])) + '" fill="#222"/><rect x="' + (x + 1) + '" y="' + Y(s2[i]) + '" width="' + bw + '" height="' + (H - Bm - Y(s2[i])) + '" fill="url(#hat)" stroke="#000" stroke-width=".8"/><text x="' + x + '" y="' + (H - Bm + 13) + '" text-anchor="middle">' + lb + '</text>'; });
  return g + '<rect x="' + L + '" y="' + (H - 12) + '" width="10" height="8" fill="#222"/><text x="' + (L + 14) + '" y="' + (H - 5) + '">' + n1 + '</text><rect x="' + (L + 130) + '" y="' + (H - 12) + '" width="10" height="8" fill="url(#hat)" stroke="#000" stroke-width=".8"/><text x="' + (L + 144) + '" y="' + (H - 5) + '">' + n2 + '</text><text x="' + (W - 6) + '" y="' + (H - 5) + '" text-anchor="end">' + (cr ? '₹ in crores' : '₹ in lakhs') + '</text></svg>';
}
function svgLine(labels, vals, thr, name) {
  const W = 640, H = 200, L = 44, Bm = 30, ok = vals.filter(v => v != null && isFinite(v)), mx = Math.max(thr * 1.3, ...ok) * 1.08, n = labels.length, X = i => L + (n > 1 ? i * (W - L - 16) / (n - 1) : (W - L) / 2), Y = v => H - Bm - (v / mx) * (H - Bm - 12);
  let g = '<svg viewBox="0 0 ' + W + ' ' + H + '" class="ch">';
  for (let i = 0; i <= 4; i++) { const v = mx * i / 4; g += '<line x1="' + L + '" x2="' + (W - 6) + '" y1="' + Y(v) + '" y2="' + Y(v) + '" stroke="#bbb" stroke-width=".6"/><text x="' + (L - 6) + '" y="' + (Y(v) + 3) + '" text-anchor="end">' + v.toFixed(1) + '</text>'; }
  g += '<line x1="' + L + '" x2="' + (W - 6) + '" y1="' + Y(thr) + '" y2="' + Y(thr) + '" stroke="#000" stroke-width="1" stroke-dasharray="5 4"/><text x="' + (W - 8) + '" y="' + (Y(thr) - 4) + '" text-anchor="end">benchmark ' + thr.toFixed(2) + '</text>';
  g += '<polyline fill="none" stroke="#000" stroke-width="1.8" points="' + vals.map((v, i) => v == null ? '' : X(i) + ',' + Y(v)).join(' ') + '"/>';
  vals.forEach((v, i) => { if (v == null) return; g += '<circle cx="' + X(i) + '" cy="' + Y(v) + '" r="3" fill="#fff" stroke="#000" stroke-width="1.5"/><text x="' + X(i) + '" y="' + (Y(v) - 7) + '" text-anchor="middle">' + v.toFixed(2) + '</text><text x="' + X(i) + '" y="' + (H - Bm + 13) + '" text-anchor="middle">' + labels[i] + '</text>'; });
  return g + '<text x="' + L + '" y="' + (H - 4) + '">' + name + '</text></svg>';
}
function svgSplit(items) { // horizontal bars: expense composition
  const tot = items.reduce((s, x) => s + x[1], 0) || 1, W = 640, rh = 18, H = items.length * rh + 6; let g = '<svg viewBox="0 0 ' + W + ' ' + H + '" class="ch">';
  items.forEach((x, i) => { const w = x[1] / tot * 300; g += '<text x="236" y="' + (i * rh + 13) + '" text-anchor="end">' + esc(x[0].slice(0, 40)) + '</text><rect x="244" y="' + (i * rh + 4) + '" width="' + Math.max(1, w) + '" height="11" fill="' + (i % 2 ? '#888' : '#222') + '"/><text x="' + (250 + w) + '" y="' + (i * rh + 13) + '">' + (x[1] / tot * 100).toFixed(1) + '%</text>'; });
  return g + '</svg>';
}

/* ---------- Project Report ---------- */
/* what the business sells, in its own words, for use inside a sentence: "hardware and paints", "its services". compromise checks that the words lifted from the activity are a noun phrase. */
/* a hotel, restaurant or caterer cooks, but it serves the public: the report words it as a service */
function wordNat(c) { const n = natureOf(c); try { if (n === 'M' && SECTOR.resolve(c).id === 'hotel') return 'S'; } catch (e) { } return n; }
function actGoods(c) { const ind = getInd(c), nat = wordNat(c), a = actNorm(c.activity || ind.n)[0], m = a.match(/\b(?:of|in)\s+(.+)$/); let g = m ? m[1] : null;
  if (g) { const r = WORDS.read(g); if (r && !r.pos.some(x => x === 'NOUN')) g = null; } if (g && g.length > 60) g = null;
  return g || (nat === 'M' ? 'its products' : nat === 'T' ? 'the goods it deals in' : 'its services'); }
/* the business in its setting: demand, outside factors, competition, how the unit competes, how it will grow and how it is watched. Worded from the nature of the business; figures are never touched. */
/* contractors and construction are named only for makers of building material, metal and wood goods */
function secBld(c) { try { return ['mineral', 'metal', 'mining', 'build'].indexOf(SECTOR.resolve(c).id) >= 0 || /door|window|plywood|pipe|paint|sanitary|electrical/i.test(c.activity || ''); } catch (e) { return false; } }
function bizWords(c, capex) { const nat = wordNat(c), nw = !!(c.proj && c.proj.bizMode === 'new'), part = statusOf(c) === 'partnership', who = part ? 'partners' : 'promoter', G = actGoods(c), own = /^(its|the) /.test(G), v = (k, arr) => wv(c, k, arr), T = nat === 'T', M = nat === 'M';
  const demand = T ? v('bwD', ['Demand for ' + G + ' comes from households and small businesses in the locality and is steady through the year.', 'Customers buy ' + G + ' regularly, so sales do not depend on a few large buyers.', 'Demand for ' + G + ' follows household and business spending in the area, which has been steady.'])
    : M ? v('bwD', ['Demand for ' + G + ' comes from traders and bulk buyers and moves with business activity in the region.', 'Buyers of ' + G + ' are mainly traders' + (secBld(c) ? ', contractors' : ', shops') + ' and institutions, and orders repeat through the year.', 'Demand for ' + G + ' follows ' + (secBld(c) ? 'trade and construction activity' : 'trade and business activity') + ' in the region and is expected to stay firm.'])
    : v('bwD', ['Demand for ' + G + ' depends on the number of customers served and on repeat custom, and is steady through the year.', 'Customers come back for ' + G + ' when the service is dependable, which gives the unit a regular flow of work.', 'Demand for ' + G + ' grows with the population and incomes of the area served.']);
  const outside = v('bwO', ['The main outside factors are the prices of ' + (T ? 'goods' : M ? 'inputs and power' : 'consumables') + ', wages, bank interest rates and changes in GST and other rules. These are considered in the estimates of cost.', 'Costs can be affected by ' + (T ? 'purchase prices' : M ? 'input and power prices' : 'the cost of consumables') + ', wages, interest rates and changes in GST and other rules; the estimates allow for a yearly rise in expenses.', 'Changes in ' + (T ? 'purchase prices' : M ? 'input and power costs' : 'running costs') + ', wages, interest rates and tax rules are outside the control of the unit, and a yearly rise in expenses is built into the projections.']);
  const comp = T ? v('bwC', ['Competition comes from other shops in the area and from online sellers. Customers compare prices easily, so the unit relies on ready stock, a fair price and personal service.', 'Other dealers nearby and online sellers offer similar goods. The unit holds its customers through availability, fair pricing and personal attention.', 'The trade is competitive, with other shops and online sellers in the field. Ready stock, a fair price and known faces at the counter keep customers with the unit.'])
    : M ? v('bwC', ['Competition comes from other small units and from larger branded makers. Buyers bargain on price, so the unit relies on steady quality, timely delivery and control over cost.', 'Similar units and larger makers supply the same market. The unit keeps its buyers through consistent quality, delivery on time and a competitive price.', 'The market is shared with other small units and bigger brands. Steady quality, prompt delivery and tight control over cost keep the unit competitive.'])
    : v('bwC', ['Competition comes from similar service providers nearby. Customers choose on trust, quality and time taken, so the unit relies on dependable service and word of mouth.', 'Others in the area offer similar services. The unit keeps its customers through dependable work, fair charges and recommendations from satisfied customers.', 'The field has other providers of similar services. Dependable work done on time and fair charges keep customers with the unit.']);
  const aim = nw ? v('bwA', ['The aim of the ' + who + ' is to set up the unit, reach the projected level of sales in the first year and repay the bank on time.', 'The ' + who + (part ? ' aim' : ' aims') + ' to put the unit on a firm footing in the first year and to meet every instalment on time.'])
    : v('bwA', ['The aim of the ' + who + ' is to grow the business steadily, keep it profitable and repay the bank on time.', 'The ' + who + (part ? ' aim' : ' aims') + ' at steady growth with a stable margin, and to meet every commitment to the bank on time.', 'The ' + who + (part ? ' intend' : ' intends') + ' to build on the present business, keeping profit steady and repayments regular.']);
  const how = T ? v('bwH', ['The unit competes by serving its own locality well: ' + (own ? 'a full range of goods' : 'a full range of ' + G) + ', ready availability and prices in line with the market.', 'Its approach is to be the dependable local source' + (own ? '' : ' for ' + G) + ': goods in stock, fair prices and quick service.'])
    : M ? v('bwH', ['The unit competes on cost and quality: careful buying of inputs, low wastage and consistent output.', 'Its approach is to keep cost low and quality steady, through close supervision of buying and production.'])
    : v('bwH', ['The unit competes on the quality of its service: skilled hands, quick turnaround and attention to each customer.', 'Its approach is to offer dependable service at fair charges, so that customers return and recommend it.']);
  const grow = nw ? v('bwG', ['In the first years the unit will concentrate on building a base of regular customers before taking up new lines.', 'Growth in the early years is planned from winning regular customers in the area, and new lines will be considered only after that.'])
    : capex ? v('bwG', ['Growth is planned through the assets proposed to be added, which raise capacity, and through more sales to existing customers.', 'The proposed addition to assets raises capacity; growth will come from using it fully and from more business with existing customers.'])
    : v('bwG', ['Growth is planned from more sales to existing customers and from new customers in the same area, without any large new investment.', 'The unit plans to grow within its present market, by selling more to existing customers and adding new ones nearby.']);
  const watch = (T || M ? 'sales, margins, stock and receivables' : 'receipts, expenses and receivables');
  const ctrl = v('bwK', ['The ' + who + ' will compare actual ' + watch + ' with these projections every month and act early on any shortfall. Books of account will be kept up to date, and statements asked for by the bank will be given on time.', 'Actual ' + watch + ' will be reviewed against these projections every month, so that any slippage is corrected early. Books will be kept up to date and the bank will be given its statements on time.', 'Performance will be watched every month by comparing actual ' + watch + ' with the projections. Up-to-date books and timely statements to the bank are part of this discipline.']);
  return { env: demand + ' ' + outside + ' ' + comp, plan: aim + ' ' + how + ' ' + grow, ctrl, outlook: how + ' ' + grow,
    sw: T ? { s: ['Wide range of goods kept in ready stock'], w: ['Margins depend on purchase prices set by suppliers'], t: ['Customers shifting to online buying'] } : M ? { s: ['Direct control over quality and cost of production'], w: ['Dependence on timely supply of inputs and power'], t: ['Cheaper substitutes and larger makers'] } : { s: ['Service built on skilled and trained hands'], w: ['Dependence on skilled staff'], t: ['Customers moving to larger or branded providers'] } }; }
function drafts(c, m, cs, ds, A) {
  const ind = getInd(c), st = constWord(c), p = c.proj, a1 = A[c.assum.noProv ? 0 : Math.min(1, A.length - 1)], aL = A[A.length - 1], act = c.activity || ind.n, nw = p.bizMode === 'new';
  /* the figures never change; only the wording varies, by the client's wording seed */
  const v = (k, arr) => wv(c, k, arr), part = statusOf(c) === 'partnership', who = part ? 'partners' : 'promoter', duties = 'purchases, production / service delivery, sales and finance';
  const fin = (m.tl ? 'a term loan of ₹ ' + inr(m.tl) + (p.purpose ? ' for ' + actLow(p.purpose) : '') : '') + (m.tl && m.wcl ? ' and ' : '') + (m.wcl ? 'a working capital limit of ₹ ' + inr(m.wcl) : ''), own = '₹ ' + inr(m.own) + ' (' + m.ownPct.toFixed(1) + '%)', tc = '₹ ' + inr(m.total);
  const cost = !m.total ? '' : !fin ? 'The project cost is estimated at ' + tc + ', to be met by promoter\'s contribution of ' + own + '. ' : v('cost', [
    'The project cost is estimated at ' + tc + ', to be met by ' + fin + ', with promoter\'s contribution of ' + own + '. ',
    'The total cost of the project works out to ' + tc + '. It is proposed to be financed by ' + fin + ', the ' + who + ' bringing in ' + own + '. ',
    'Against a project cost of ' + tc + ', the finance sought is ' + fin + '; the balance of ' + own + ' comes from the ' + who + '. ',
    'The project is estimated to cost ' + tc + ', of which ' + own + ' is the contribution of the ' + who + ' and the rest is sought as ' + fin + '. ',
    'The outlay on the project is ' + tc + '. The ' + who + ' will contribute ' + own + ', and bank finance is requested by way of ' + fin + '. ']);
  const r1 = '₹ ' + inr(a1.revenue), rL = '₹ ' + inr(aL.revenue), pb = cs.payback != null ? cs.payback.toFixed(1) : null;
  const turn = v('turn', ['Turnover is projected at ' + r1 + ' in ' + a1.label + ', rising to ' + rL + ' by ' + aL.label + '. ', 'Sales are estimated at ' + r1 + ' for ' + a1.label + ' and are expected to reach ' + rL + ' in ' + aL.label + '. ', 'From ' + r1 + ' in ' + a1.label + ', turnover is projected to grow to ' + rL + ' by ' + aL.label + '. ', 'The turnover estimated for ' + a1.label + ' is ' + r1 + ', which is projected to increase to ' + rL + ' in ' + aL.label + '. ', 'Sales of ' + r1 + ' are projected for ' + a1.label + ', growing steadily to ' + rL + ' by ' + aL.label + '. ']);
  const dsc = !ds.rows.length ? '' : v('dscr', [
    'The debt service coverage ratio averages ' + x2(ds.avg) + ' with a minimum of ' + x2(ds.min) + ' over the repayment period' + (pb ? ', and the investment is recovered in about ' + pb + ' years' + (cs.whole ? ' on the earnings of the whole unit' : '') : '') + '.',
    'Over the repayment period the debt service coverage ratio is not less than ' + x2(ds.min) + ' and averages ' + x2(ds.avg) + (pb ? ', with the investment paid back in about ' + pb + ' years' + (cs.whole ? ' on the earnings of the whole unit' : '') : '') + '.',
    'Debt service coverage works out to an average of ' + x2(ds.avg) + ' (lowest ' + x2(ds.min) + ')' + (pb ? ', and the payback period is about ' + pb + ' years' + (cs.whole ? ' on the earnings of the whole unit' : '') : '') + '.',
    'During the repayment period the debt service coverage ratio ranges from a low of ' + x2(ds.min) + ' to an average of ' + x2(ds.avg) + (pb ? '; the investment is recovered in about ' + pb + ' years' + (cs.whole ? ' on the earnings of the whole unit' : '') : '') + '.',
    'The average debt service coverage ratio for the repayment period is ' + x2(ds.avg) + ', the lowest year being ' + x2(ds.min) + (pb ? ', and the payback period works out to about ' + pb + ' years' + (cs.whole ? ' on the earnings of the whole unit' : '') : '') + '.']);
  const rw = (x => x ? ' ' + x : '')(ratioWord(c, bankMetrics(c, B))), cust = wordNat(c) === 'S' ? 'clients and households' : ind.nat === 'M' ? (secBld(c) ? 'traders, contractors and institutional buyers' : 'traders, shops and institutional buyers') : 'retail customers and small businesses', g = gWord(c.assum);
  const S = (nw ? ['Promoter\'s knowledge of the line of activity and of the local market', 'Simple and proven line of activity'] : ['Experienced promoter with local goodwill', 'Established supplier and customer relationships']).concat(['Low overheads and owner supervision', 'Personal attention to customers and to quality', 'Lean set-up with quick decision-making']);
  const Wk = ['Dependence on the promoter for day-to-day decisions', 'Limited bargaining power with large suppliers', 'Working capital tied up in stock and receivables', 'Limited funds for marketing and expansion', 'Small scale of operations compared with organised players'].concat(nw ? ['New unit, yet to build its customer base'] : []);
  const O = ['Growing local demand', 'Scope to add products, services or capacity', 'Government credit and subsidy schemes for small enterprises', 'Rising incomes and spending in the area', 'Wider reach through digital payments and online orders', 'Repeat orders and referrals from satisfied customers'];
  const BW = bizWords(c, m.F > 0 || (c.assum.capex || []).some(x => +x > 0)); S.push.apply(S, BW.sw.s); Wk.push.apply(Wk, BW.sw.w);
  const Th = BW.sw.t.concat(['Price competition from larger and online players', 'Increase in input, power and labour costs', 'Changes in tax and regulatory requirements', 'Entry of new competitors in the locality', 'Fluctuation in demand with economic conditions']);
  const st3 = (() => { try { return stress(c); } catch (e) { return []; } })(), MD = moreDrafts(c, p, m, ds, A, bankMetrics(c, B), st3);
  let SEC = null; try { if (typeof SECTOR !== 'undefined') SEC = SECTOR.draft(c, { A, m, ds, bm: bankMetrics(c, B), seed: wordSeed(c), nw, who }); } catch (e) { SEC = null; }
  const D = Object.assign({
    exec: wOpen(c, st, actPhrase(act, nw)) + ' ' + cost + turn + dsc,
    promoter: v('prom', ['The ' + who + (part ? ' have' : ' has') + ' hands-on experience in ' + actLow(act) + ' and will look after ' + duties + '.', 'The business is managed by the ' + who + ', who ' + (part ? 'have' : 'has') + ' practical experience in ' + actLow(act) + ' and personally ' + (part ? 'attend' : 'attends') + ' to ' + duties + '.', 'With hands-on experience in ' + actLow(act) + ', the ' + who + ' directly ' + (part ? 'supervise ' : 'supervises ') + duties + '.', 'Day-to-day management rests with the ' + who + ', who ' + (part ? 'know' : 'knows') + ' the line of ' + actLow(act) + ' and ' + (part ? 'handle ' : 'handles ') + duties + '.', 'The ' + who + (part ? ' are' : ' is') + ' personally involved in the business and ' + (part ? 'take' : 'takes') + ' care of ' + duties + ', drawing on practical experience in ' + actLow(act) + '.']),
    business: v('biz', [(nw ? 'The unit will carry on ' : 'The unit carries on ') + act.toLowerCase(), (nw ? 'The proposed activity of the unit is ' : 'The activity of the unit is ') + act.toLowerCase(), 'The unit ' + (nw ? 'will be ' : 'is ') + actPhrase(act, false), (nw ? 'The line of activity proposed is ' : 'The line of activity is ') + act.toLowerCase(), (nw ? 'The business proposed to be set up is ' : 'The business carried on is ') + act.toLowerCase()]) + '.',
    market: v('mkt1', ['Customers are mainly local ' + cust + ' within the catchment of the unit.', 'The unit mainly serves local ' + cust + ' in and around its area of operation.', 'Demand comes chiefly from local ' + cust + ' in the area served by the unit.', 'The market for the unit consists mainly of local ' + cust + ' in its area.', 'Sales are made mostly to local ' + cust + ' in the surrounding area.']) + ' ' + v('mkt2', ['Sales are assumed to grow at ' + g + '% a year on the strength of repeat business and the added capacity.', 'A sales growth of ' + g + '% a year is assumed, supported by repeat business and the added capacity.', 'Repeat business and the added capacity are expected to support sales growth of ' + g + '% a year.', 'Sales are projected to rise by ' + g + '% a year as repeat business builds up and the added capacity is put to use.', 'With repeat business and the added capacity, a yearly sales growth of ' + g + '% is considered achievable.']),
    env: BW.env, plan: BW.plan, ctrl: BW.ctrl,
    s: wpick(c, 's', S, 3).join('\n'), w: wpick(c, 'w', Wk, 3).join('\n'), o: wpick(c, 'o', O, 3).join('\n'), t: wpick(c, 't', Th, 3).join('\n'),
    assump: v('as1', ['Sales growth of ' + g + '% a year; expenses rising at ' + c.assum.expG + '% a year and rent at ' + c.assum.rentEsc + '%.', 'Sales are taken to grow at ' + g + '% a year, expenses at ' + c.assum.expG + '% a year and rent at ' + c.assum.rentEsc + '%.', 'Yearly increase assumed: sales ' + g + '%, expenses ' + c.assum.expG + '% and rent ' + c.assum.rentEsc + '%.', 'Growth of ' + g + '% a year in sales, with expenses increasing by ' + c.assum.expG + '% and rent by ' + c.assum.rentEsc + '% a year.']) + '\n' + (() => { const g = A.slice(1).map((a, i) => A[i].indEx > 0 ? (a.indEx / A[i].indEx - 1) * 100 : null).filter(x => x != null); return g.length ? 'These are the starting rates; the overheads as projected move by ' + Math.min(...g).toFixed(1) + '% to ' + Math.max(...g).toFixed(1) + '% from year to year.\n' : ''; })() + 'Depreciation on the written down value method at Income-tax rates.\n' + v('as2', ['Stock, receivables and payables held at the base-year holding periods unless stated.', 'Holding periods of stock, receivables and payables are kept as in the base year unless stated.', 'Stock, receivables and payables follow the holding periods of the base year unless stated otherwise.', 'Unless stated, the base-year holding periods are applied to stock, receivables and payables.']) + '\n' + (m.tl > 0 ? 'Interest on the term loan at ' + askedLoans(c)[0].rate + '% on reducing balance; ' : m.wcl > 0 ? 'Interest on the working capital limit at ' + askedLoans(c, 1)[0].rate + '%; ' : '') + 'no income-tax provision is considered.\nCost of assets as per quotations / management estimates.',
    concl: (ds.rows.length && ds.min < 1.2 ? dscrWord(c, ds) + rw : (ds.rows.length ? dscrWord(c, ds) + ' ' : '') + rw.trim() + (rw ? ' ' : '') + v('concl', ['The cash accruals projected are sufficient to repay the proposed bank finance along with interest as scheduled; the proposal is considered viable.', 'In view of the projected cash accruals, the proposed bank finance can be serviced as scheduled, and the proposal is considered viable.', 'On the above projections the unit generates sufficient cash accruals to service the proposed bank finance, and the proposal is considered viable.', 'The projections show cash accruals adequate to meet the instalments and interest on the proposed bank finance. The proposal is therefore considered viable.', 'Based on the above, the unit is expected to earn enough to repay the proposed bank finance with interest on time, and the proposal is considered viable.'])),
    hints: { promoter: 'Optional: add age, qualification, years of experience, residential address and other business interests.', business: 'Optional: describe the products or services, the process, the premises (owned or rented) and the licences held, such as GST, Udyam, trade licence' + (/food|restaurant|bakery|dairy/i.test(ind.id) ? ', FSSAI' : '') + '.', market: 'Optional: name key customers, competitors and the basis of pricing.' }
  }, { intro: MD.intro, econ: MD.econ, scope: MD.scope, statutory: MD.statutory, schedule: MD.schedule, risks: MD.risks, finnote: MD.finnote, cmanote: MD.cmanote }, SEC ? { secInd: SEC.secInd, secProc: SEC.secProc, secSite: SEC.secSite || '', secQual: SEC.secQual || '', secCtl: SEC.secCtl || '', secWC: SEC.secWC, secRatio: SEC.secRatio } : {}); D.concl += MD.conclAdd; Object.defineProperty(D, 'x', { value: { st3, nic: MD.nic, ka: MD.ka, verify: (MD.verify || []).concat(SEC ? SEC.verify : []), sec: SEC }, enumerable: false }); return D;
}
/* wording seed: one per client, so screen, PDF and reprints read the same */
/* comment on repayment capacity, worded from the figures themselves: the band decides what may be said, the seed only how */
function dscrWord(c, ds) {
  const a = x2(ds.avg), m = x2(ds.min);
  if (ds.min < 1) return wv(c, 'dsT', ['The debt service coverage ratio falls to ' + m + ' in the weakest year, which is below 1: in that year the cash accruals do not cover the instalments and interest. The repayment period, the moratorium or the promoter\'s margin needs to be reworked before the proposal is put up.', 'In the weakest year the debt service coverage ratio is only ' + m + ', so the accruals of that year fall short of the instalments and interest. A longer repayment period, a moratorium or a higher margin from the promoter is called for.']);
  if (ds.min < 1.2) return wv(c, 'dsL', ['The debt service coverage ratio averages ' + a + ' but drops to ' + m + ' in the weakest year, leaving little cushion. Cash flows need close monitoring, and a longer repayment period may be considered.', 'With an average debt service coverage ratio of ' + a + ' and a low of ' + m + ', the margin for repayment is thin in the weakest year; a longer repayment period would ease it.']);
  if (ds.avg >= 2) return wv(c, 'dsS', ['An average debt service coverage ratio of ' + a + ' (lowest ' + m + ') leaves a comfortable cushion for the instalments and interest.', 'Repayment capacity is comfortable: the debt service coverage ratio averages ' + a + ' and does not fall below ' + m + '.', 'The debt service coverage ratio, at an average of ' + a + ' and a minimum of ' + m + ', covers the instalments and interest with a wide margin.']);
  if (ds.avg >= 1.5) return wv(c, 'dsA', ['An average debt service coverage ratio of ' + a + ' (lowest ' + m + ') shows satisfactory capacity to meet the instalments and interest.', 'Repayment capacity is satisfactory, with the debt service coverage ratio averaging ' + a + ' and not falling below ' + m + '.']);
  return wv(c, 'dsM', ['The debt service coverage ratio averages ' + a + ' with a low of ' + m + ', which is adequate but leaves a modest cushion.', 'At an average of ' + a + ' and a minimum of ' + m + ', the debt service coverage ratio is adequate, though the cushion is modest.']);
}
function ratioWord(c, m) {
  const out = [], cr = m.minCR, tol = m.maxTol, C2 = x2(cr), T2 = x2(tol);
  if (cr != null) out.push(cr < 1 ? wv(c, 'crT', ['The current ratio falls to ' + C2 + ' in the weakest year, that is, current liabilities exceed current assets; long-term funds need to be brought in.', 'At its lowest the current ratio is ' + C2 + ', below 1, so short-term dues are not fully covered by current assets; more long-term funds are required.', 'Current assets fall short of current liabilities in the weakest year (current ratio ' + C2 + '); the gap has to be met from capital or long-term borrowing.'])
    : cr < 1.17 ? wv(c, 'crL', ['The current ratio is low at ' + C2 + ' in the weakest year, leaving a thin net working capital.', 'Liquidity is tight, the current ratio touching ' + C2 + ' in the weakest year.', 'With the current ratio at ' + C2 + ' in the weakest year, the margin of net working capital is small.'])
    : cr < 1.33 ? wv(c, 'crM', ['The current ratio does not fall below ' + C2 + ', which is acceptable for a small unit though short of the benchmark of 1.33.', 'Liquidity is reasonable, with the current ratio at ' + C2 + ' or more in every year, a little under the benchmark of 1.33.', 'The lowest current ratio is ' + C2 + ', fair for a unit of this size but below the benchmark of 1.33.'])
    : wv(c, 'crS', ['The current ratio does not fall below ' + C2 + ', above the benchmark of 1.33.', 'Liquidity is comfortable, the current ratio staying at ' + C2 + ' or more against the benchmark of 1.33.', 'The current ratio is ' + C2 + ' or better in every year, meeting the benchmark of 1.33.', 'Current assets cover current liabilities by ' + C2 + ' times or more throughout, above the benchmark of 1.33.']));
  if (!isFinite(tol)) out.push(wv(c, 'tlN', ['The net worth is nil or negative in at least one year, so the outside liabilities are not backed by own funds; capital needs to be brought in or retained.', 'In at least one year the own funds are nil or negative; capital has to be introduced or drawings reduced.']));
  else if (tol >= 0) out.push(tol > 4 ? wv(c, 'tlH', ['Total outside liabilities are high at ' + T2 + ' times the net worth in the highest year; more profit should be retained in the business.', 'The unit relies heavily on outside funds, with total outside liabilities reaching ' + T2 + ' times the net worth; a larger own stake is advisable.', 'Leverage is high, total outside liabilities going up to ' + T2 + ' times the net worth; retaining more profit would improve it.'])
    : tol > 3 ? wv(c, 'tlM', ['Total outside liabilities reach ' + T2 + ' times the net worth in the highest year, which is on the higher side.', 'Leverage is on the higher side, with total outside liabilities at up to ' + T2 + ' times the net worth.', 'At its highest, total outside liabilities are ' + T2 + ' times the net worth, somewhat high.'])
    : wv(c, 'tlS', ['Total outside liabilities do not exceed ' + T2 + ' times the net worth, so borrowings are well backed by own funds.', 'Leverage is moderate, with total outside liabilities at no more than ' + T2 + ' times the net worth.', 'Own funds give adequate backing: total outside liabilities stay within ' + T2 + ' times the net worth.', 'The ratio of total outside liabilities to net worth does not go beyond ' + T2 + ', a moderate level.']));
  return out.join(' ');
}
function wordSeed(c) { const d = coverSet(c); if (!d.wordSeed) d.wordSeed = ((d.coverSeed ^ 0x9E3779B9) >>> 0) || 1; return d.wordSeed; }
function wHash(c, k) { let h = wordSeed(c); for (let i = 0; i < k.length; i++) h = Math.imul(h ^ k.charCodeAt(i), 16777619) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995) >>> 0; return (h ^ (h >>> 15)) >>> 0; }
function wv(c, k, arr) { return arr[wHash(c, k) % arr.length]; }
function wpick(c, k, pool, n) { return pool.map((x, i) => [wHash(c, k + i), i, x]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, n).sort((a, b) => a[1] - b[1]).map(x => x[2]); }
function wOpen(c, st, phrase) { const nm = c.name || 'The unit', at = c.address ? ' at ' + c.address : '', a = anA(st); return wv(c, 'open', [nm + ' is ' + a + ' ' + phrase + at + '.', nm + ' is ' + a + (at ? ' having its place of business' + at : '') + ' and is ' + phrase + '.', 'This report relates to ' + nm + ', ' + a + ' ' + phrase + at + '.', nm + (at ? ',' + at.replace(/^ at/, '') + ',' : '') + ' is ' + a + ' ' + phrase + '.', 'The unit, ' + nm + ', is ' + a + ' ' + phrase + at + '.']); }

function vDpr(c) {
  const p = projDefaults(c), m = meansOfFinance(c, B), cs = cashSeries(c, B), ds = dscrSet(B), A = allAgg(), bm = bankMetrics(c, B), D = drafts(c, m, cs, ds, A), nt = c.dpr.notes || (c.dpr.notes = {}), st = statusOf(c), ind = getInd(c);
  const noteH = (title, k, cls) => (nt[k] != null ? nt[k] : D[k]) ? '<h3>' + title + '</h3>' + note(k, cls) : '', nicX = D.x.nic; const note = (k, cls) => '<div class="ed ' + (cls || '') + '" contenteditable="true" data-note="' + k + '">' + esc(nt[k] != null ? nt[k] : D[k]) + '</div>' + (D.hints[k] ? '<div class="hint no-print">' + D.hints[k] + '</div>' : '');
  const page = (title, body, wide) => '<div class="sheet' + (wide ? ' wide' : '') + '"><div class="rh">' + esc(c.name) + ' - Project Report</div><h1 class="rt">' + title + '</h1>' + body + '</div>';
  const kv = rows => '<table class="T one kv">' + rows.filter(Boolean).map(r => '<tr><td style="width:42%">' + r[0] + '</td><td>' + r[1] + '</td></tr>').join('') + '</table>';
  const d = c.dpr, d0 = d; d.nwA = d.nwA || [{ item: 'Residential house / site', amt: 0 }, { item: 'Gold and jewellery', amt: 0 }, { item: 'Bank deposits and investments', amt: 0 }, { item: 'Capital in the business', amt: Math.round(B.Y[0].r.capitalTotal) }]; d.nwL = d.nwL || [{ item: 'Housing / personal loans', amt: 0 }];
  d.util = d.util || [{ item: 'Power - connected load', amt: '' }, { item: 'Water requirement', amt: '' }, { item: 'Manpower - skilled', amt: '' }, { item: 'Manpower - unskilled', amt: '' }, { item: 'Manpower - administration and sales', amt: '' }, { item: 'Working days / shifts', amt: '300 days, single shift' }];
  d.rm = d.rm || [{ item: 'Principal raw material', amt: '' }, { item: 'Other inputs and consumables', amt: '' }, { item: 'Packing material', amt: '' }]; d.cap = d.cap || []; const cu = i => blank(d.cap[i]) ? Math.min(90, 60 + 10 * i) : +d.cap[i];
  const edNil = (r, txt) => !String(r.item || '').trim() || (txt ? !String(r.amt == null ? '' : r.amt).trim() : !(+r.amt)), edAll = (path, txt) => getPath(c, path).every(r => edNil(r, txt)) ? ' class="no-print"' : '';
  const edT = (path, valLabel, txt) => '<table class="T one' + (edAll(path, txt) ? ' no-print' : '') + '"><tr><th>Particulars</th><th style="width:30%">' + valLabel + '</th><th class="no-print" style="width:60px"></th></tr>' + getPath(c, path).map((r, i) => '<tr' + (edNil(r, txt) ? ' class="no-print"' : '') + '><td>' + inp(path + '.' + i + '.item', { cls: 'bare' }) + '</td><td class="n">' + inp(path + '.' + i + '.amt', txt ? { cls: 'bare' } : { n: 1, cls: 'bare' }) + '</td><td class="no-print"><button class="lnk" data-act="delRow" data-arg="' + path + '" data-i="' + i + '">remove</button></td></tr>').join('') + (txt ? '' : '<tr class="tot"><td>Total</td><td class="n">' + fmt(sum(getPath(c, path).map(r => +r.amt || 0))) + '</td><td class="no-print"></td></tr>') + '</table><button class="lnk no-print" data-act="addRow" data-arg="' + path + '">+ add row</button>';
  // settings
  let h = '<div class="panel no-print"><h2>Report set-up</h2><div class="bar"><span class="hint">Report type</span> ' + seg('setType', p.scheme === 'pmegp' || p.scheme === 'mudra' ? p.scheme : p.scheme === 'general' ? p.bizMode : '', [['new', 'New business'], ['existing', 'Existing business'], ['mudra', 'Mudra loan'], ['pmegp', 'PMEGP']]) + ' ' + seg('setProj', p.bizMode, [['new', 'New business'], ['existing', 'Existing business - expansion / renewal']]) + seg('setFac', p.facility, [['TL', 'Term loan only'], ['WC', 'Working capital only'], ['COMP', 'Composite (TL + CC/OD)']]) + unitSeg() + ' ' + coverCtl(c, 1) + '</div><div class="grid">' +
    fld2('Scheme', sel('proj.scheme', Object.entries(SCHEMES).map(([k, v]) => [k, v.n]))) + (p.scheme === 'pmegp' ? fld2('Beneficiary category', sel('proj.cat', [['general', 'General'], ['special', 'Special (SC/ST/OBC/women/minority/ex-servicemen/PH/NER)']])) + fld2('Location', sel('proj.area', [['urban', 'Urban'], ['rural', 'Rural']])) : fld2('Promoter margin %', inp('proj.marginPct', { n: 1, opt: 1, ph: String(SCHEMES[p.scheme].margin) }))) +
    (p.scheme === 'cgtmse' ? fld2('Guarantee fee % per year', inp('proj.cgFee', { n: 1, opt: 1, ph: 'as per sanction' })) : '') + fld2('Term loan rate %', inp('proj.rate', { n: 1 })) + fld2('Repayment months', inp('proj.months', { n: 1 })) + fld2('Moratorium months', inp('proj.morat', { n: 1 })) + fld2('First instalment month', sel('proj.startMonth', ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar'].map((x, i) => [i, x]), { n: 1 })) + fld2('CC / OD rate %', inp('proj.wcRate', { n: 1 })) +
    fld2('Bank / branch addressed to', inp('dpr.bank')) + fld2('Employment (numbers)', inp('dpr.emp')) + fld2('Promoter contact', inp('dpr.contact')) + fld2('NIC-2008 code', '<select data-chg="nicPick">' + (nicX.code ? [[nicX.picked ? nicX.code : '', nicX.code + ' ' + nicX.desc]].concat(nicX.alts.map(a => [a.code, a.code + ' ' + a.desc])).concat(nicX.picked ? [['', 'Let the app choose']] : []) : [['', 'Not found: describe the activity in Setup']]).map((o, i) => '<option value="' + esc(o[0]) + '"' + (i === 0 ? ' selected' : '') + '>' + esc(o[1].length > 70 ? o[1].slice(0, 68) + '...' : o[1]) + '</option>').join('') + '</select>', nicX.code && nicX.weak ? 'weak match: choose the right one, or it is left out of the report' : nicX.verify ? 'check this code against the NIC-2008 list before use' : 'chosen from the activity; change it if another fits better') + fld2('Sector (wording and norms)', '<select data-chg="secPick">' + (() => { const r = D.x.sec && D.x.sec.res; if (!r) return '<option value="">Not available</option>'; const sec0 = (c.dpr || {}).secOv || ''; return [[sec0, (r.picked ? '' : 'Auto: ') + r.name + (r.weak ? ' (weak match - please check)' : '')]].concat(r.alts.map(a => [a.id, a.name])).concat(SEC_ARCH.filter(a => a.id !== r.id && !r.alts.some(x => x.id === a.id)).map(a => [a.id, a.n])).concat(r.picked ? [['', 'Let the app choose']] : []).map((o, i) => '<option value="' + esc(o[0]) + '"' + (i === 0 ? ' selected' : '') + '>' + esc(cap1(o[1])) + '</option>').join(''); })() + '</select>', D.x.sec && D.x.sec.res && D.x.sec.res.weak ? 'weak match: choose the sector, or the sector comments may not suit' : 'read from the activity; ISIC Rev.4 section ' + ((D.x.sec && D.x.sec.res.isic.sec) || '-') + '. Sets the wording and the reference holding days') + fld2('Holding days of the sector', '<button class="btn" type="button" data-act="secApply" title="Sets the days of stock, debtors and creditors of the projected years to the middle of the usual range for this sector. These are indicative: check them (listed in Checks). Undo restores your own figures.">Apply sector holding days</button>' + ((c.dpr || {}).secPrev ? ' <button class="btn" type="button" data-act="secUndo">Undo</button>' : ''), 'indicative reference days; every figure is for you to check') + fld2('Scheme wording (optional)', sel('dpr.schemeW', [['', 'None']].concat(typeof SCHEME_TEXT === 'undefined' ? [] : Object.keys(SCHEME_TEXT).filter(k => !SCHEMES[k]).map(k => [k, SCHEME_TEXT[k].n]))), 'adds the scheme name and checklist to the wording; no figure is assumed') + (d0.schemeW === 'kaip' ? fld2('Industrial Policy zone', inp('dpr.zone')) : '') + fld2('Collateral offered, if any', inp('dpr.collateral')) + '</div><p class="hint">' + esc(SCHEMES[p.scheme].note) + '</p>' +
    '<p><button class="btn pri" data-act="applyScheme">Build loans from this scheme</button> <span class="hint">“Build loans” replaces the scheme term loan and CC/OD limit using the project cost and margins below. Other loans are left as they are.</span></p>' + optBox(c) + '<p>' + repBtns() + '</p></div>';
  // cover
  h += coverOpen(c, 1) + '<div class="cv1">PROJECT REPORT</div><div class="cv2">' + esc(c.activity || ind.n) + '</div><div class="cvn">' + esc(c.name) + '</div><div>' + esc(c.address || '') + '</div><div class="cvb">' + (d.bank ? 'Submitted to<br><b>' + esc(d.bank) + '</b><br>' : '') + SCHEMES[p.scheme].n + ' · ' + ({ TL: 'Term Loan', WC: 'Working Capital', COMP: 'Term Loan and Working Capital' })[p.facility] + '</div></div></div>';
  // 1 at a glance
  const aTL = askedLoans(c), tl0 = aTL[0], a1 = A[c.assum.noProv ? 0 : Math.min(1, A.length - 1)], tm = l => ' at ' + l.rate + '% for ' + l.months + ' months' + (+l.morat ? ' after ' + l.morat + ' months moratorium' : '');
  h += page('1. Project at a Glance', kv([['Name of the unit', '<b>' + esc(c.name) + '</b>'], ['Address', esc(c.address || '-')], ['Activity', esc(c.activity || ind.n)], ['Constitution', STATUSES[st]], c.pan ? ['PAN', esc(c.pan)] : null, c.gstin ? ['GSTIN', esc(c.gstin)] : null, d.contact ? ['Contact', esc(d.contact)] : null, d.emp ? ['Employment', esc(d.emp)] : null,
    ['Nature of proposal', (p.bizMode === 'new' ? 'New unit' : 'Existing unit - expansion / renewal') + ' under ' + SCHEMES[p.scheme].n], ['Total project cost', rs(m.total)], ['Term loan', rs(m.tl) + (!(m.tl > 0) ? '' : aTL.length > 1 ? '<br>' + aTL.map(l => esc(l.name) + ' ' + rs(+l.amount) + tm(l)).join('<br>') : tm(tl0))], ['Working capital limit', rs(m.wcl)], ['Promoter\'s contribution', rs(m.own) + ' (' + m.ownPct.toFixed(1) + '%)'], m.subsidy ? ['Margin money subsidy', rs(m.subsidy) + ' (' + m.subPct + '% of project cost)'] : null]) +
    '<h3>Key indicators</h3>' + kv([['Average DSCR', x2(ds.avg)], ['Minimum DSCR', x2(ds.min)], ['Current ratio (lowest year)', x2(bm.minCR)], ['TOL / TNW (highest year)', x2(bm.maxTol)], ['Break-even sales - ' + a1.label, a1.bep != null ? rs(a1.bep) + ' (' + pc(a1.bep / a1.revenue * 100) + ' of sales)' : '-'], ['Payback period', cs.payback != null ? cs.payback.toFixed(1) + ' years' : cs.incr ? 'not applicable' : 'beyond the projection period'], ['Internal rate of return', cs.irr != null ? pc(cs.irr * 100) : '-'], ['Net present value at ' + +(cs.disc * 100).toFixed(2) + '%', cs.npv != null ? rs(cs.npv) : '-']]) + (cs.whole ? '<p class="note">Payback, net present value and IRR are worked on the earnings of the whole unit, not only of the new asset.</p>' : '') + '<h3>Summary</h3>' + note('exec'));
  // 2 promoter
  h += page('2. Promoter Profile and Net Worth', (st === 'partnership' && B.Y[0].r.partners.length ? '<table class="M"><tr><th style="text-align:left">Partner</th><th>Profit share</th><th>Fixed capital</th><th>Current account</th></tr>' + B.Y[0].r.partners.map(q => '<tr><td>' + esc(q.name) + '</td><td class="n">' + q.ratio + '%</td><td class="n">' + fmt(q.fixed) + '</td><td class="n">' + fmt(q.curClose) + '</td></tr>').join('') + '</table>' : '') + note('promoter') +
    '<h3>Statement of promoter\'s net worth</h3><div class="two"><div><h4' + edAll('dpr.nwA') + '>Assets</h4>' + edT('dpr.nwA', 'Value') + '</div><div><h4' + edAll('dpr.nwL') + '>Liabilities</h4>' + edT('dpr.nwL', 'Amount') + '</div></div><p class="note"><b>Net worth: ' + rs(sum(d.nwA.map(r => +r.amt || 0)) - sum(d.nwL.map(r => +r.amt || 0))) + '</b></p>');
  // 3 business
  const capRows = A.map((a, i) => ({ a, i })).filter(x => x.i > 0 || p.bizMode === 'new' || A.length === 1);
  h += page('3. Business, Market and Capacity', noteH('Introduction', 'intro') + '<h3>The business</h3>' + note('business') + noteH('Scope of the project', 'scope') + '<h3>Market and customers</h3>' + note('market') + noteH('Economic environment', 'econ', 'pre') + noteH('Industry structure and demand', 'secInd', 'pre') + '<h3>Business environment and competition</h3>' + note('env') + '<h3>Business approach and plan for growth</h3>' + note('plan') + (A[0].purchases > 0 || A[A.length - 1].purchases > 0 ? '<h3' + edAll('dpr.rm', 1) + '>' + (natureOf(c) === 'T' ? 'Goods dealt in and sources of supply' : 'Raw materials and inputs') + '</h3>' + edT('dpr.rm', natureOf(c) === 'T' ? 'Source / monthly purchase' : 'Monthly requirement / source', 1) : '') + '<h3' + edAll('dpr.util', 1) + '>Utilities and manpower</h3>' + edT('dpr.util', 'Requirement', 1) + noteH('Process, delivery and capacity', 'secProc', 'pre') + noteH('Premises and location', 'secSite', 'pre') + noteH('Quality, safety and environment', 'secQual', 'pre') + noteH('Records and monitoring', 'secCtl', 'pre') + noteH('Statutory registrations and clearances', 'statutory', 'pre') + noteH('Implementation schedule', 'schedule', 'pre') +
    '<h3>Capacity utilisation and break-even</h3><table class="M"><tr><th style="text-align:left">Year</th><th>Capacity utilised %</th><th>Sales</th><th>Break-even sales</th><th>Break-even as % of installed capacity</th></tr>' + capRows.map((x, j) => '<tr><td>' + x.a.label + '</td><td class="n"><input class="num bare" data-n data-opt data-p="dpr.cap.' + j + '" value="' + cu(j) + '" style="width:60px"></td><td class="n">' + fmt(x.a.revenue) + '</td><td class="n">' + (x.a.bep == null ? '-' : fmt(x.a.bep)) + '</td><td class="n">' + (x.a.bep == null || !x.a.revenue ? '-' : pc(x.a.bep / x.a.revenue * cu(j))) + '</td></tr>').join('') + '</table>' +
    '<h3>SWOT</h3><table class="T sw"><tr><th>Strengths</th><th>Weaknesses</th></tr><tr><td>' + note('s', 'pre') + '</td><td>' + note('w', 'pre') + '</td></tr><tr><th>Opportunities</th><th>Threats</th></tr><tr><td>' + note('o', 'pre') + '</td><td>' + note('t', 'pre') + '</td></tr></table>');
  // 4 cost & means
  const ce = p.cost && p.cost.length;
  h += page('4. Project Cost and Means of Finance', '<h3>Cost of the project</h3><table class="T one"><tr><th>Particulars</th><th style="width:18%">Nature</th><th style="width:24%">Amount</th>' + (ce ? '<th class="no-print" style="width:60px"></th>' : '') + '</tr>' + m.cost.map((x, i) => '<tr><td>' + (ce ? inp('proj.cost.' + i + '.item', { cls: 'bare' }) : esc(x.item)) + '</td><td>' + (ce ? sel('proj.cost.' + i + '.type', [['fixed', 'Fixed capital'], ['wc', 'Working capital'], ['funds', 'Working funds']]) : x.type === 'wc' ? 'Working capital' : x.type === 'funds' ? 'Working funds' : 'Fixed capital') + '</td><td class="n">' + (ce ? inp('proj.cost.' + i + '.amt', { n: 1, cls: 'bare' }) : fmt(x.amt)) + '</td>' + (ce ? '<td class="no-print"><button class="lnk" data-act="delCost" data-arg="' + i + '">remove</button></td>' : '') + '</tr>').join('') + '<tr class="tot"><td>Total project cost</td><td></td><td class="n">' + fmt(m.total) + '</td>' + (ce ? '<td class="no-print"></td>' : '') + '</tr></table>' +
    '<p class="no-print">' + (ce ? '<button class="lnk" data-act="addCost">+ add item</button> · <button class="lnk" data-act="resetCost">revert to automatic</button>' : '<button class="lnk" data-act="editCost">edit cost items</button>') + '</p>' +
    '<h3>Means of finance</h3><table class="T one"><tr><th>Source</th><th style="width:18%">% of cost</th><th style="width:24%">Amount</th></tr>' + [['Term loan from bank', m.tl], ['Working capital limit from bank', m.wcl], ['Creditors, unsecured loans and other liabilities', m.other || 0], ['Promoter\'s contribution', m.own]].filter(r => r[1] || r[0][0] !== 'C').map(r => '<tr><td>' + r[0] + '</td><td class="n">' + (m.total ? pc(r[1] / m.total * 100) : '-') + '</td><td class="n">' + fmt(r[1]) + '</td></tr>').join('') + '<tr class="tot"><td>Total</td><td class="n">100.0%</td><td class="n">' + fmt(m.total) + '</td></tr></table>' +
    (m.subsidy ? '<h3>Subsidy</h3>' + kv([['Margin money subsidy at ' + m.subPct + '% of project cost', rs(m.subsidy)], ['Held as term deposit (no interest) for', '3 years from first disbursement'], ['Adjusted against the term loan in', B.Y[Math.min(B.Y.length - 1, Math.floor((((tl0 && +tl0.fromYear) || 0) * 12 + ((tl0 && +tl0.startMonth) || 0) + 36) / 12))].label], ['Interest charged on the subsidy portion meanwhile', 'Nil']]) : '') + (m.notes.length ? '<p class="note">' + m.notes.map(esc).join('<br>') + '</p>' : '') + '<p class="note">Margin applied: ' + m.mF + (m.cost.some(x => x.type === 'funds') ? '% on working funds, ' : '% on fixed capital, ') + m.mW + '% on working capital.</p>' + noteH('Notes on the finance', 'finnote', 'pre') + (d.zone ? '<p class="hint no-print">Zone entered: ' + esc(d.zone) + '.</p>' : '') + (schemeW(c) && (schemeW(c).docs || []).length ? '<p class="hint no-print"><b>Papers usually asked for under ' + esc(schemeW(c).n) + ':</b> ' + schemeW(c).docs.map(esc).join('; ') + '.</p>' : ''));
  // 5 profitability, BS, cash flow
  const expL = B.Y[0].lines.filter(l => l.sec === 'indirect' && !/^int:/.test(l.key || '') && l.key !== 'intLoan' && l.key !== 'intOD'), amtOf = (i, id) => { const l = B.Y[i].lines.find(x => x.id === id); return l ? l.amt : 0; };
  const dirL = B.Y[0].lines.filter(l => l.sec === 'direct');
  h += page('5. Projected Profitability', unitNote() + myTable(A, [{ l: 'Sales / receipts', f: a => a.revenue, b: 1 }, { l: 'Add: Closing stock', f: a => a.closeStock }, { l: 'Less: Opening stock', f: a => a.openStock }, { l: 'Purchases / raw materials', f: a => a.purchases }].concat(dirL.map(l => ({ l: esc(l.label), f: (a, i) => amtOf(i, l.id) })), [{ l: 'Gross profit', f: a => a.revenue + a.closeStock - a.openStock - a.purchases - a.direct, b: 1 }, { l: 'Other income', f: a => a.otherInc }], expL.map(l => ({ l: esc(l.label), f: (a, i) => amtOf(i, l.id) })), [{ l: 'Partners\' interest and remuneration', f: a => a.partnerPay }, { l: 'Profit before interest and depreciation', f: a => a.np + a.dep + a.intTL + a.intOD, b: 1 }, { l: 'Depreciation', f: a => a.dep }, { l: 'Interest on term loan', f: a => a.intTL }, { l: 'Interest on working capital', f: a => a.intOD }, { l: 'Net profit', f: a => a.np, b: 1 }, { l: 'Gross profit to sales', f: a => a.revenue ? (a.revenue + a.closeStock - a.openStock - a.purchases - a.direct) / a.revenue * 100 : null, p: 1 }, { l: 'Net profit to sales', f: a => a.revenue ? a.np / a.revenue * 100 : null, p: 1 }]).filter(r => r.l !== 'Partners\' interest and remuneration' || st === 'partnership')), 1);
  h += page('6. Projected Balance Sheet and Cash Flow', unitNote() + myTable(A, [{ h: 'Liabilities' }, { l: 'Capital / partners\' funds', f: a => a.capital }, { l: 'Term loans', f: a => a.tl }, { l: 'Working capital borrowings', f: a => a.od }, { l: 'Unsecured loans', f: a => a.unsecured }, { l: 'Sundry creditors', f: a => a.creditors }, { l: 'Other current liabilities', f: a => a.otherCL }, { l: 'Total', f: a => a.liab, b: 1 }, { h: 'Assets' }, { l: 'Fixed assets (net)', f: a => a.fa }, { l: 'Investments and deposits', f: a => a.invest + a.loansAdv }, { l: 'Inventory', f: a => a.stock }, { l: 'Receivables', f: a => a.debtors }, { l: 'Cash and bank', f: a => a.cash + a.bank }, { l: 'Total', f: a => a.assets, b: 1 }]) +
    '<h3>Cash flow statement</h3>' + (() => { const P = i => A[i - 1], f = g => (a, i) => i ? g(a, P(i)) : null; const inflow = (a, q) => a.np + a.partnerPay + a.dep + a.capAdd + Math.max(0, a.tl - q.tl + a.tlPrin + a.tlSub) + Math.max(0, a.od - q.od) + Math.max(0, a.unsecured - q.unsecured) + Math.max(0, a.creditors + a.otherCL - q.creditors - q.otherCL), outflow = (a, q) => Math.max(0, a.fa - q.fa + a.dep) + Math.max(0, a.stock + a.debtors - q.stock - q.debtors) + Math.max(0, a.invest + a.loansAdv - q.invest - q.loansAdv) + a.tlPrin + a.tlSub + a.draw + Math.max(0, q.od - a.od) + Math.max(0, q.unsecured - a.unsecured) + Math.max(0, q.creditors + q.otherCL - a.creditors - a.otherCL) + Math.max(0, q.stock + q.debtors - a.stock - a.debtors) * -1 + Math.max(0, q.invest + q.loansAdv - a.invest - a.loansAdv) * -1 + Math.max(0, q.fa - a.fa - a.dep) * -1;
      return myTable(A, [{ h: 'Inflows' }, { l: 'Net profit before partners\' interest and remuneration', f: f(a => a.np + a.partnerPay) }, { l: 'Depreciation', f: f(a => a.dep) }, { l: 'Capital introduced', f: f(a => a.capAdd) }, { l: 'Term loan availed', f: f((a, q) => Math.max(0, a.tl - q.tl + a.tlPrin + a.tlSub)) }, { l: 'Increase in working capital borrowings', f: f((a, q) => Math.max(0, a.od - q.od)) }, { l: 'Increase in unsecured loans', f: f((a, q) => Math.max(0, a.unsecured - q.unsecured)) }, { l: 'Increase in creditors and other liabilities', f: f((a, q) => a.creditors + a.otherCL - q.creditors - q.otherCL) },
        { h: 'Outflows' }, { l: 'Additions to fixed assets', f: f((a, q) => a.fa - q.fa + a.dep) }, { l: 'Increase in stock and receivables', f: f((a, q) => a.stock + a.debtors - q.stock - q.debtors) }, { l: 'Increase in investments and deposits', f: f((a, q) => a.invest + a.loansAdv - q.invest - q.loansAdv) }, { l: 'Repayment of term loan', f: f(a => Math.max(0, a.tlPrin + a.tlSub)) }, { l: 'Reduction in borrowings (OD / unsecured)', f: f((a, q) => Math.max(0, q.od - a.od) + Math.max(0, q.unsecured - a.unsecured)) }, { l: 'Drawings', f: f(a => a.draw) },
        { h: 'Cash position' }, { l: 'Opening cash and bank', f: f((a, q) => q.cash + q.bank) }, { l: 'Net cash flow', f: f((a, q) => a.cash + a.bank - q.cash - q.bank), b: 1 }, { l: 'Closing cash and bank', f: a => a.cash + a.bank, b: 1 }]); })(), 1);
  // 7 repayment + DSCR
  const mn = ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar'], y0 = parseInt(c.fy, 10);
  const rep = repaySched(c);
  const noRep = !ds.rows.length && !rep; /* nothing to repay: the page is left out and the next one takes its number */
  if (!noRep) h += page('7. Repayment Schedule and Debt Service Coverage', unitNote() + (ds.rows.length ? '<h3>Debt service coverage ratio</h3>' + myTable(ds.rows, R2.dscr) + '<p class="note"><b>Average DSCR ' + x2(ds.avg) + ' · Minimum DSCR ' + x2(ds.min) + '</b></p>' + svgLine(ds.rows.map(a => a.label), ds.rows.map(a => a.dscr), 1.5, 'DSCR by year') : '<p>No term loan in the proposal.</p>') + (rep || ''), 1);
  // 8 viability
  const st3 = D.x.st3.length ? D.x.st3 : stress(c), topExp = B.Y[Math.min(1, B.Y.length - 1)].lines.filter(l => l.sec === 'indirect' || l.sec === 'purchases' || l.sec === 'direct').map(l => [l.label, l.amt]).sort((x, y) => y[1] - x[1]), top = topExp.slice(0, 8), restE = topExp.slice(8).reduce((s, x) => s + x[1], 0); if (restE > 0) top.push(['Other expenses', restE]);
  h += page((noRep ? '7' : '8') + '. Viability - Break-even, Ratios, Returns and Sensitivity', unitNote() + '<h3>Break-even analysis</h3>' + myTable(A, [{ l: 'Sales / receipts', f: a => a.revenue }, { l: 'Variable cost', f: a => a.varCost }, { l: 'Contribution', f: a => a.revenue - a.varCost }, { l: 'Fixed cost (including depreciation and interest)', f: a => a.fixCost }, { l: 'Break-even sales', f: a => a.bep, b: 1 }, { l: 'Break-even as % of sales', f: a => a.bep != null && a.revenue ? a.bep / a.revenue * 100 : null, p: 1 }, { l: 'Cash break-even sales', f: a => a.cashBep }]) +
    '<h3>Ratio analysis</h3>' + myTable(A, [{ l: 'Current ratio', f: (a, i) => bm.rows[i].cr, x: 1 }, { l: 'Quick ratio', f: a => a.cl + a.cmNext > 0 ? (a.ca - a.stock) / (a.cl + a.cmNext) : null, x: 1 }, { l: 'Debt-equity ratio (term debt ÷ net worth)', f: a => a.capital > 0 ? (a.tl + a.unsecured) / a.capital : null, x: 1 }, { l: 'TOL / TNW', f: (a, i) => bm.rows[i].tol, x: 1 }, { l: 'Interest coverage ratio', f: a => a.intTL + a.intOD > 0 ? a.pbdit / (a.intTL + a.intOD) : null, x: 1 }, { l: 'Fixed asset coverage (net fixed assets ÷ term loans)', f: a => a.tl > 0 ? a.fa / a.tl : null, x: 1 }, { l: 'DSCR', f: a => a.dscr, x: 1 }, { l: 'Gross profit to sales', f: a => a.revenue ? (a.revenue - a.cogs) / a.revenue * 100 : null, p: 1 }, { l: 'Net profit to sales', f: a => a.revenue ? a.np / a.revenue * 100 : null, p: 1 }, { l: 'Return on capital employed', f: a => a.capital + a.tl + a.unsecured > 0 ? (a.np + a.intTL + a.intOD) / (a.capital + a.tl + a.unsecured) * 100 : null, p: 1 }, { l: 'Debtor days', f: a => a.revenue ? a.debtors / a.revenue * 365 : null, d: 1 }, { l: 'Stock days', f: a => a.cogs > 0 ? a.stock / a.cogs * 365 : null, d: 1 }, { l: 'Creditor days', f: a => a.purchases ? a.creditors / a.purchases * 365 : null, d: 1 }]) +
    '<h3>Revenue and total cost</h3>' + svgBars(A.map(a => a.label), A.map(a => a.revenue), A.map(a => a.revenue + a.otherInc - a.np), 'Revenue', 'Total cost') + '<h3>Composition of cost - ' + B.Y[Math.min(1, B.Y.length - 1)].label + '</h3>' + svgSplit(top) +
    '<h3>Payback, NPV and IRR</h3>' + kv([['Investment considered', rs(cs.cost)], ['Payback period (net profit + depreciation + interest on term loans)', cs.payback != null ? cs.payback.toFixed(2) + ' years' : cs.incr ? 'not applicable (no new fixed assets or term loan)' : 'not recovered within the projection period'], ['Net present value at ' + +(cs.disc * 100).toFixed(2) + '%', cs.npv != null ? rs(cs.npv) : '-'], ['Internal rate of return', cs.irr != null ? pc(cs.irr * 100) : '-']]) + '<p class="note">Cash flows are net profit plus depreciation and term-loan interest, with the written down value of fixed assets and net working capital taken as terminal value in the last year.</p>' + (cs.whole ? '<p class="note">Payback, net present value and IRR are worked on the earnings of the whole unit, not only of the new asset.</p>' : '') +
    '<h3>Sensitivity and stress test</h3><table class="M"><tr><th style="text-align:left">Scenario</th><th>Minimum DSCR</th><th>Average DSCR</th><th>' + ieWord('Net profit') + ' - ' + st3[0].label + '</th><th>IRR</th><th>Break-even sales</th><th>Break-even %</th></tr>' + st3.map(s => '<tr><td>' + s.n + '</td><td class="n">' + x2(s.minDscr) + '</td><td class="n">' + x2(s.avgDscr) + '</td><td class="n">' + fmt(s.np) + '</td><td class="n">' + (s.irr == null ? '-' : pc(s.irr * 100)) + '</td><td class="n">' + (s.bep == null ? '-' : fmt(s.bep)) + '</td><td class="n">' + pc(s.bepPct) + '</td></tr>').join('') + '</table>' +
    noteH('Risks and mitigation', 'risks', 'pre') + (D.x.sec && D.x.sec.secMatrix && D.x.sec.secMatrix.length ? '<h3>Risks of the field and how they are met</h3><table class="T sw"><tr><th>Risk</th><th>How it is met</th></tr>' + D.x.sec.secMatrix.map(r => '<tr><td>' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td></tr>').join('') + '</table><p class="note">' + esc(D.x.sec.secMitig || '') + '</p>' : '') + '<h3>Assumptions</h3>' + note('assump', 'pre') + '<h3>Monitoring and control</h3>' + note('ctrl') + '<h3>Conclusion</h3>' + note('concl'), 1);
  return h;
}
ACT.setType = a => { const p = projDefaults(C()); if (a === 'new' || a === 'existing') { p.bizMode = a; p.scheme = 'general'; } else p.scheme = a; p.marginPct = ''; };
ACT.setProj = a => { projDefaults(C()).bizMode = a; }; ACT.setFac = a => { projDefaults(C()).facility = a; };

/* ---------- report wording, second part. It only reads figures, from a frozen copy; nothing here changes the client or the years ---------- */
const roClone = o => o == null || typeof o !== 'object' ? (typeof o === 'function' ? undefined : o) : Array.isArray(o) ? o.map(roClone) : Object.keys(o).reduce((r, k) => { const v = roClone(o[k]); if (v !== undefined) r[k] = v; return r; }, {});
const deepFreeze = o => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(deepFreeze); } return o; };
const plural = (n, w, ws) => n + ' ' + (+n === 1 ? w : ws || (/(s|x|ch|sh)$/.test(w) ? w + 'es' : /[^aeiou]y$/.test(w) ? w.slice(0, -1) + 'ies' : w + 's'));
const anA = w => (/^(?:[aeio]|u(?!ni|se|su)|llp\b|msme\b|ngo\b|hour|honest)/i.test(w) ? 'an ' : 'a ') + w;
function constWord(c) { const s = statusOf(c), nm = c.name || ''; return s === 'partnership' ? (/\bLLP\b|limited liability partnership/i.test(nm) ? 'LLP' : 'partnership firm') : s === 'individual' ? 'individual' : s === 'aop' ? (/\btrust\b/i.test(nm) ? 'trust' : /\bsociety\b/i.test(nm) ? 'society' : 'association') : 'proprietorship concern'; }
/* [word, takes a plural verb] for the people behind the unit */
function whoWord(c) { const s = statusOf(c); return s === 'partnership' ? [constWord(c) === 'LLP' ? 'designated partners' : 'partners', true] : s === 'aop' ? ['office bearers', true] : s === 'individual' ? ['individual', false] : ['proprietor', false]; }
/* NIC-2008: the activity is matched to the table by its wording; a weak match is never used on its own, the user picks */
let NICX = null;
const nicNorm = s => ' ' + String(s || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
function nicIndex() { if (NICX) return NICX; const T = typeof NIC_TABLE !== 'undefined' ? NIC_TABLE : []; NICX = T.map(e => ({ kw: String(e[0]).split('|').map(nicNorm).filter(k => k.trim().length > 1), sec: e[1], div: e[2], code: e[3], desc: e[4], nat: e[5], verify: !!e[6] })); return NICX; }
function nicOf(c) {
  const X = nicIndex(), act = nicNorm(c.activity), nm = nicNorm(c.name), sc = []; let nat = ''; try { nat = natureOf(c); } catch (e) { }
  const hit = (t, k) => t.indexOf(k) >= 0 || t.indexOf(k.replace(/ $/, 's ')) >= 0 || t.indexOf(k.replace(/s $/, ' ')) >= 0;
  X.forEach(e => { let s = 0; e.kw.forEach(k => { const w = k.trim().split(' ').length; if (act.length > 2 && hit(act, k)) s = Math.max(s, 10 * w + k.length / 10); else if (nm.length > 2 && hit(nm, k)) s = Math.max(s, 3 * w + k.length / 20); }); if (s) sc.push([s + (e.nat === nat ? 1 : 0), e]); });
  if (!sc.length && typeof Fuse !== 'undefined' && act.trim()) { const fz = new Fuse(X, { keys: ['kw', 'desc'], threshold: 0.3, includeScore: true, ignoreLocation: true }), agg = new Map(); act.trim().split(' ').filter(w => w.length > 3).forEach(w => fz.search(w).slice(0, 6).forEach(r => agg.set(r.item, (agg.get(r.item) || 0) + (1 - r.score) * 4))); agg.forEach((s, e) => sc.push([s, e])); }
  sc.sort((a, b) => b[0] - a[0]); const seen = {}, top = sc.filter(x => !seen[x[1].code] && (seen[x[1].code] = 1)).slice(0, 4), ov = c.nicOv && X.find(e => e.code === c.nicOv), best = ov || (top[0] && top[0][1]);
  if (!best) return { code: '', section: '', division: '', desc: '', score: 0, weak: true, picked: false, alts: [] };
  return { code: best.code, section: best.sec, division: best.div, desc: best.desc, verify: best.verify, score: ov ? 99 : top[0][0], weak: !ov && top[0][0] < 10, picked: !!ov, alts: top.map(x => x[1]).filter(e => e.code !== best.code).slice(0, 3).map(e => ({ code: e.code, desc: e.desc })) };
}
/* the Karnataka district named in the address, if any */
function kaOf(c) { const K = typeof KA_DISTRICTS !== 'undefined' ? KA_DISTRICTS : [], a = nicNorm(String(c.address || '').split(',').slice(-2).join(',')) /* the district is read only from the end of the address, so a road named after another town is not taken for it */; let best = null, pos = -1; if (a.trim().length < 3) return null; K.forEach(d => [d.n, d.n.replace(/ Urban$/, '')].concat(String(d.alt || '').split('|')).forEach(n => { const k = nicNorm(n); if (k.trim().length < 3) return; const p = a.lastIndexOf(k); if (p > pos) { pos = p; best = d; } })); return best; }
const schemeW = c => { const k = c.dpr && c.dpr.schemeW; return k && typeof SCHEME_TEXT !== 'undefined' && SCHEME_TEXT[k] ? SCHEME_TEXT[k] : null; };
function statutoryList(c, nic, ka) { const L = typeof STATUTORY !== 'undefined' ? STATUTORY : [], st = statusOf(c), nat = natureOf(c), food = /food|restaurant|hotel|bakery|dairy|sweet|catering|canteen|mess|flour|oil mill|rice mill|dal mill|kirana|grocery|provision|juice|tiffin|darshini/i.test((c.activity || '') + ' ' + ((getInd(c) || {}).id || '')), prof = st === 'individual' || /^(69|71|75|86)/.test(nic.division || '');
  let sid = '', more = []; try { sid = SECTOR.resolve(c).id; more = SECTOR.laws(c); } catch (e) { }
  const on = { all: true, gst: true, trade: !prof && st !== 'aop', food: food || sid === 'food' || sid === 'hotel', mfg: nat === 'M', fact: nat === 'M' && ['agri', 'power', 'assoc'].indexOf(sid) < 0, emp: st !== 'aop', power: nat === 'M', prof, shop: st !== 'aop' && !prof && nat !== 'M', pt: !!ka && st !== 'aop', aop: st === 'aop' };
  return L.filter(x => on[x.when]).map(x => x.t + (x.when === 'power' ? ' (' + (ka ? ka.es : 'the local electricity supply company') + ')' : '')).concat(more); }
function moreDrafts(c, p, m0, ds0, A0, bm0, st0) {
  const F = deepFreeze(roClone({ m: m0, ds: { avg: ds0.avg, min: ds0.min, n: ds0.rows.length }, A: A0, bm: { minCR: bm0.minCR, maxTol: bm0.maxTol }, st: st0, util: (c.dpr || {}).util || [], emp: (c.dpr || {}).emp || '', loans: c.loans || [] }));
  const v = (k, arr) => wv(c, k, arr), nw = p.bizMode === 'new', nat = wordNat(c), T = nat === 'T', M = nat === 'M', act = c.activity || getInd(c).n, cw = constWord(c), W = whoWord(c), who = W[0], pl = W[1], nic = nicOf(c), ka = kaOf(c), A = F.A, a1 = A[c.assum.noProv ? 0 : Math.min(1, A.length - 1)], aL = A[A.length - 1], m = F.m, d = c.dpr || {};
  const days = x => Math.round(x), sD = a1.cogs > 0 && a1.stock > 0 ? days(a1.stock / a1.cogs * 365) : 0, dD = a1.revenue > 0 && a1.debtors > 0 ? days(a1.debtors / a1.revenue * 365) : 0, cD = a1.purchases > 0 && a1.creditors > 0 ? days(a1.creditors / a1.purchases * 365) : 0, gm = a1.revenue > 0 && a1.cogs > 0 ? (a1.revenue - a1.cogs) / a1.revenue * 100 : null;
  const nm = c.name || 'The unit', at = c.address ? ' at ' + c.address : '', aP = nat === 'A' ? 'formed to look after the common interests of its members' : actPhrase(act, nw);
  /* introduction */
  const nicS = nic.code && !nic.weak ? ' Under the National Industrial Classification (NIC-2008) the activity falls in Section ' + nic.section + ', Division ' + nic.division + ', code ' + nic.code + ': ' + String(nic.desc).replace(/\.+$/, '') + '.' : '';
  const intro = v('in1', [nm + ' is ' + anA(cw) + ' ' + aP + at + '.', 'This report is prepared for ' + nm + ', ' + anA(cw) + ' ' + aP + at + '.', nm + (at ? ',' + at.replace(/^ at/, '') + ',' : '') + ' is ' + anA(cw) + ' ' + aP + '.']) + nicS + ' ' + (nw ? v('in2', ['The report sets out the cost of the project, how it is to be financed and the results expected from it.', 'It gives the cost of setting up the unit, the means of finance and the projected working results.']) : v('in2', ['The report sets out the present position of the unit, the finance asked for and the results expected in the coming years.', 'It gives the working of the unit as it stands, the finance now sought and the projected results.']));
  /* economic environment: general wording without figures, then what the app knows about this unit */
  const econA = v('ec1', ['Small businesses in India are steadily moving into the formal system through Udyam registration and GST, which makes it easier for them to deal with banks and larger buyers. Payments through UPI and bank transfers have become common even for small sales, and most small units buy and sell within their own district, so local supply chains matter more than distant markets.', 'Across the country small enterprises are registering under Udyam and GST and keeping proper bank records, which improves their access to bank credit. Digital payments are now accepted at most counters, and small units depend mainly on suppliers and customers close to them.']);
  const where = ka ? 'The unit is in ' + ka.n + ' district' + (ka.nb && ka.nb.length ? ', with ' + ka.nb.slice(0, 3).join(ka.nb.length > 2 ? ', ' : ' and ').replace(/, ([^,]*)$/, ' and $1') + ' as neighbouring districts' : '') + ', which together form its natural market.' : 'The unit draws its customers and supplies mainly from the district in which it is located.';
  const cyc = sD || dD ? ' On the projected figures for ' + a1.label + ', ' + [sD ? 'stock is held for about ' + plural(sD, 'day') : '', dD ? 'customers pay in about ' + plural(dD, 'day') : '', cD ? 'suppliers are paid in about ' + plural(cD, 'day') : ''].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' and $1') + (sD + dD - cD > 0 ? ', so funds stay in the business for about ' + plural(sD + dD - cD, 'day') + ' before they come back as cash' : '') + '.' : '';
  const econ = econA + '\n' + where + ' It is ' + (T ? 'a trading business' : M ? 'a manufacturing or processing unit' : nat === 'H' ? 'a business of service with sales' : nat === 'A' ? 'an association working for its members' : 'a service business') + '.' + cyc + (gm != null && (T || M) ? ' The gross margin works out to ' + pc(gm) + ' of sales.' : '');
  /* scope */
  const fx = m.cost.filter(x => x.type !== 'wc' && x.type !== 'funds' && +x.amt > 0), big = fx.slice().sort((x, y) => y.amt - x.amt)[0], man = F.util.filter(r => /manpower/i.test(r.item || '') && String(r.amt == null ? '' : r.amt).trim()), emp = String(F.emp || '').trim();
  const scope = (nat === 'A' ? 'The association maintains the common facilities and services for its members' : (nw ? 'The unit will be ' : 'The unit is ') + actPhrase(act, false)) + '.' + (fx.length && (nw || (p.cost && p.cost.length)) ? ' The fixed capital of the project covers ' + plural(fx.length, 'item') + (big ? ', the largest being ' + String(big.item).toLowerCase() + ' at ₹ ' + inr(big.amt) : '') + '.' : '') + (man.length ? ' Manpower: ' + man.map(r => String(r.item).replace(/^Manpower\s*-\s*/i, '') + ' ' + r.amt).join(', ') + '.' : emp ? ' The unit ' + (nw ? 'will employ ' : 'employs ') + (/^\d+$/.test(emp) ? plural(+emp, 'person') : emp) + '.' : '') + ' ' + ieWord('Turnover', c) + ' of ₹ ' + inr(a1.revenue) + ' is projected for ' + a1.label + '.';
  /* statutory */
  const sl = statutoryList(c, nic, ka), statutory = sl.length ? 'The registrations and clearances below apply to a unit of this kind, where the law requires them. Those not yet held will be obtained before the finance is availed.\n' + sl.map((x, i) => (i + 1) + '. ' + x).join('\n') : '';
  /* implementation schedule: new unit only */
  const mo = +p.morat || 0, schedule = !nw ? '' : ['Premises: taken on rent or made ready for the unit', M || nat === 'H' ? 'Machinery and equipment: orders placed after sanction, delivery and installation' : 'Furniture, fittings and equipment: purchase and installation', M ? 'Power connection: sanction of load by ' + (ka ? ka.es : 'the local electricity supply company') : 'Registrations and licences: applied for along with the above', M ? 'Trial run and first stock of inputs' : 'First stock and opening arrangements', 'Start of commercial operations' + (mo ? ': within ' + plural(mo, 'month') + ' of the first disbursement, in line with the moratorium asked for' : ': as soon as the above are in place; no moratorium is asked for')].map((x, i) => (i + 1) + '. ' + x).join('\n');
  /* risks: the weak ratios first, then by nature of the business */
  const rk = []; if (F.ds.n && F.ds.min < 1.5) rk.push(['Repayment capacity is thin in the weakest year (DSCR ' + x2(F.ds.min) + ')', 'instalments are matched to the cash accruals, and drawings will be kept low until the loan is repaid']);
  if (F.bm.minCR != null && F.bm.minCR < 1.33) rk.push(['Liquidity is tight (current ratio ' + x2(F.bm.minCR) + ' in the weakest year)', 'profit will be retained in the business and receivables collected on time']);
  if (isFinite(F.bm.maxTol) && F.bm.maxTol > 3) rk.push(['Dependence on outside funds is high (TOL / TNW ' + x2(F.bm.maxTol) + ')', 'profit will be ploughed back and no borrowing will be taken outside the bank']);
  const pool = (T ? [['Purchase prices may rise faster than selling prices', 'goods are bought from more than one supplier and selling prices are revised promptly'], ['Stock may become slow-moving or damaged', 'stock is reviewed every month and slow items are cleared'], ['Credit given to customers may not be collected in time', 'credit is limited to known customers and followed up regularly']]
    : M ? [['Supply of inputs or power may be interrupted', 'a working stock of key inputs is kept and more than one supplier is used'], ['Machinery may break down', 'regular maintenance is carried out and service support is arranged with the supplier'], ['Rejections and wastage may eat into the margin', 'work is supervised at each stage and checked before despatch']]
    : nat === 'A' ? [['Contributions from members may be delayed', 'dues are billed on fixed dates and followed up by the office bearers'], ['Maintenance costs may rise faster than contributions', 'the budget is reviewed every year and contributions are revised by the general body'], ['Major repairs may fall due together', 'a reserve is built up every year for such repairs']]
    : [['Skilled staff may leave', 'more than one person is trained for each job'], ['The unit may depend on a few customers', 'the customer base is widened steadily in the area served'], ['Bills may be collected late', 'bills are raised promptly and followed up regularly']])
    .concat([['Demand may fall for a time', 'fixed costs are kept low' + (a1.bep != null && a1.revenue > 0 && a1.bep / a1.revenue < 0.7 ? ', and the unit breaks even at ' + pc(a1.bep / a1.revenue * 100) + ' of projected sales' : '')], ['Interest rates may rise', F.st.length ? 'the stress test in this report shows the position with interest higher by 1%' : 'the loan is repaid in fixed instalments and no further borrowing is planned']]);
  const risks = rk.slice(0, 3).concat(wpick(c, 'rk', pool, 4)).slice(0, 4).map((x, i) => (i + 1) + '. ' + x[0] + '. Mitigation: ' + x[1] + '.').join('\n');
  /* notes on the finance */
  const Fu = sum(m.cost.filter(x => x.type === 'funds').map(x => +x.amt || 0)), Fx = sum(m.cost.filter(x => x.type !== 'wc' && x.type !== 'funds').map(x => +x.amt || 0)), Wc = sum(m.cost.filter(x => x.type === 'wc').map(x => +x.amt || 0)), aTL = askedLoans(c), aOD = askedLoans(c, 1), tm = l => ' at ' + l.rate + '% a year, repayable in ' + plural(+l.months, 'month') + (+l.morat ? ' after a moratorium of ' + plural(+l.morat, 'month') : ''), sw = schemeW(c), fn = [];
  if (m.total > 0 && (Fx > 0 || Wc > 0 || Fu > 0)) fn.push('Of the project cost of ₹ ' + inr(m.total) + ', ' + [Fx > 0 ? '₹ ' + inr(Fx) + ' is fixed capital' : '', Fu > 0 ? '₹ ' + inr(Fu) + ' is working funds for the business' : '', Wc > 0 ? '₹ ' + inr(Wc) + ' is working capital' : ''].filter(Boolean).join(' and ') + '.');
  if (m.mF != null && (Fx > 0 || Fu > 0 || Wc > 0)) fn.push('Margin is taken at ' + [Fx > 0 ? m.mF + '% on fixed capital' : '', Fu > 0 ? m.mF + '% on working funds' : '', Wc > 0 ? m.mW + '% on working capital' : ''].filter(Boolean).join(' and ') + '; the ' + who + (pl ? ' bring' : ' brings') + ' in ₹ ' + inr(m.own) + '.');
  if (m.tl > 0) fn.push(aTL.length > 1 ? 'Term loans of ₹ ' + inr(m.tl) + ' in all: ' + aTL.map(l => l.name + ' of ₹ ' + inr(+l.amount) + tm(l)).join('; ') + '.' : 'Term loan of ₹ ' + inr(m.tl) + tm(aTL[0]) + '.');
  if (m.wcl > 0) fn.push('Working capital limit (CC / OD) of ₹ ' + inr(m.wcl) + (aOD.length > 1 ? ' in all (' + aOD.map(l => l.name + ' of ₹ ' + inr(+l.amount) + ' at ' + l.rate + '%').join('; ') + ')' : +aOD[0].rate ? ' at ' + aOD[0].rate + '% a year' : '') + ', to be renewed every year.');
  if (sD + dD - cD > 0) fn.push('The operating cycle is about ' + plural(sD + dD - cD, 'day') + '.');
  if (m.tl > 0 || m.wcl > 0) fn.push('Primary security: ' + [m.tl > 0 && Fx > 0 ? 'the assets created out of the term loan' : '', m.wcl > 0 || Fu > 0 ? 'stock and receivables of the unit' : ''].filter(Boolean).join(', and ') + '.');
  if (p.scheme === 'cgtmse') fn.push('The facility is proposed to be covered under the credit guarantee scheme (CGTMSE), so no collateral security is offered.');
  if (String(d.collateral || '').trim()) fn.push('Collateral security offered: ' + String(d.collateral).trim() + '.');
  if (m.subsidy) fn.push('Margin money subsidy of ₹ ' + inr(m.subsidy) + ' is considered under the scheme and is kept apart until it is adjusted against the loan.');
  if (sw) fn.push('The proposal is put up under ' + sw.n + '. ' + sw.purpose);
  const finnote = fn.join('\n');
  /* commentary on the CMA forms */
  const a0 = A[0], gap = a => a.ca - (a.creditors + a.otherCL + a.cmNext), nwc = a => a.ca - a.cl - a.cmNext, mp2 = a => Math.max(0, Math.min(gap(a) - 0.25 * a.ca, gap(a) - nwc(a))), base = F.st[0], worst = F.st.slice(1).filter(s => s.minDscr != null && isFinite(s.minDscr)).sort((x, y) => x.minDscr - y.minDscr)[0];
  const stS = worst && F.ds.n ? 'In the stress test the weakest case is "' + worst.n.toLowerCase() + '", where the minimum DSCR is ' + x2(worst.minDscr) + (base ? ' against ' + x2(base.minDscr) + ' in the base case' : '') + (worst.minDscr >= 1 ? '; the instalments are still covered.' : '; the unit is sensitive on this point, which will be watched closely.') : '';
  const cm = [ieWord('Turnover', c) + ' moves from ₹ ' + inr(a0.revenue) + ' in ' + a0.label + ' to ₹ ' + inr(aL.revenue) + ' in ' + aL.label + ', and ' + ieWord('net profit', c) + ' from ₹ ' + inr(a0.np) + ' to ₹ ' + inr(aL.np) + '.'];
  if (aL.ca > 0) cm.push('Net working capital is ₹ ' + inr(nwc(a0)) + ' in ' + a0.label + ' and ₹ ' + inr(nwc(aL)) + ' in ' + aL.label + (nwc(aL) >= nwc(a0) ? ', showing that long-term funds in the business are growing.' : '; the fall needs to be made good from retained profit.'));
  if (a1.ca > 0 && (a1.od > 0 || m.wcl > 0)) cm.push('For ' + a1.label + ' the maximum permissible bank finance under the second method of lending works out to ₹ ' + inr(mp2(a1)) + ', and the eligible finance under the turnover method to ₹ ' + inr(0.2 * a1.revenue) + ', against working capital borrowings of ₹ ' + inr(a1.od) + (a1.od > Math.max(mp2(a1), 0.2 * a1.revenue) + 0.5 ? ', which is above both; the limit or the margin needs a second look.' : a1.od <= mp2(a1) + 0.5 ? ', which is within the second method.' : ', which is within the turnover method.'));
  const rw2 = ratioWord(c, bm0); if (rw2) cm.push(rw2); if (stS) cm.push(stS);
  const cmanote = cm.join(' ');
  /* additions to the conclusion */
  const empS = emp ? ' The unit ' + (nw ? 'will provide' : 'provides') + ' employment to ' + (/^\d+$/.test(emp) ? plural(+emp, 'person') : emp) + '.' : '';
  return { intro, econ, scope, statutory, schedule, risks, finnote, cmanote, conclAdd: (stS ? ' ' + stS : '') + empS, nic, ka, verify: sw ? sw.verify || [] : [] };
}
function dprDrafts(c) { projDefaults(c); return drafts(c, meansOfFinance(c, B), cashSeries(c, B), dscrSet(B), allAgg()); }
/* Regenerate wording: only the notes the user has not edited are worded afresh */
/* wording of the one note the user is in; other notes and the page wording seed are left alone */
ACT.regenNote = () => { const k = UI.selNote, c = C(); if (!k || !document.querySelector('[data-note="' + k + '"]')) { UI.msg = 'Click inside a note first.'; return; } const d = coverSet(c), nt = c.dpr.notes || (c.dpr.notes = {}), keep = d.wordSeed; let cur = nt[k]; if (cur == null) { try { cur = dprDrafts(c)[k]; } catch (e) { } } let out = null; try { for (let i = 1; i <= 12 && out == null; i++) { d.wordSeed = (Math.imul(keep + i * 7919, 1664525) + 1013904223) >>> 0 || 1; const v = dprDrafts(c)[k]; if (typeof v === 'string' && v.trim() && v.trim() !== String(cur).trim()) out = v; } } catch (e) { } d.wordSeed = keep; if (out == null) { UI.msg = 'This note has no other wording to offer.'; return; } nt[k] = out; UI.msg = 'This note was worded afresh; the other notes are unchanged.'; };
ACT.regenWords = () => { const c = C(), nt = c.dpr.notes || (c.dpr.notes = {}); let D0 = {}; try { D0 = dprDrafts(c); } catch (e) { } Object.keys(nt).forEach(k => { if (D0[k] != null && String(nt[k]).trim() === String(D0[k]).trim()) delete nt[k]; }); const d = coverSet(c); d.wordSeed = (Math.imul(wordSeed(c), 1664525) + 1013904223) >>> 0 || 1; const kept = Object.keys(nt).filter(k => typeof D0[k] === 'string').length; UI.msg = 'Wording regenerated.' + (kept ? ' ' + plural(kept, 'note') + ' edited by you ' + (kept === 1 ? 'was' : 'were') + ' left as typed.' : ''); };
/* sector engine controls (Project report / CMA data only) */
const cap1 = w => w ? w.charAt(0).toUpperCase() + w.slice(1) : w;
ACT.secPick = v => { const c = C(), d = coverSet(c); if (v) d.secOv = v; else delete d.secOv; };
ACT.secApply = () => { const c = C(), d = coverSet(c), P = SECTOR.resolve(c).arch, A = c.assum || (c.assum = {}), mid = b => Math.round((b[0] + b[1]) / 2), sk = mid([P.rm[0] + P.wip[0] + P.fg[0], P.rm[1] + P.wip[1] + P.fg[1]]);
  d.secPrev = { stockDays: A.stockDays, debtorDays: A.debtorDays, creditorDays: A.creditorDays }; if (sk > 0) A.stockDays = sk; if (P.rec[1] > 0) A.debtorDays = mid(P.rec); if (P.pay[1] > 0) A.creditorDays = mid(P.pay);
  d.secApplied = P.id; UI.msg = 'Holding days of the projected years set to the middle of the usual range for ' + P.n + ' (stock ' + (sk || '-') + ', debtors ' + (P.rec[1] > 0 ? mid(P.rec) : '-') + ', creditors ' + (P.pay[1] > 0 ? mid(P.pay) : '-') + ' days). These are indicative: check them. Undo restores the earlier days.'; };
ACT.secUndo = () => { const c = C(), d = coverSet(c), A = c.assum; if (!d.secPrev) return; ['stockDays', 'debtorDays', 'creditorDays'].forEach(k => { if (d.secPrev[k] === undefined) delete A[k]; else A[k] = d.secPrev[k]; }); delete d.secPrev; delete d.secApplied; UI.msg = 'The holding days are back to what they were.'; };
ACT.nicPick = v => { const c = C(); if (v) c.nicOv = v; else delete c.nicOv; };
ACT.pdfDpr = () => { const c = C(); if (!exportOK()) return; if (!hasProj()) { UI.msg = 'Add Provisional and Projected years first; the Project report is made from them.'; return; } pdfFrom(vDpr(c), 'Project_Report'); };
ACT.pdfCma = () => { const c = C(); if (!exportOK()) return; if (!hasProj()) { UI.msg = 'Add Provisional and Projected years first; the CMA data is made from them.'; return; } const k = UI.cma; UI.cma = 'all'; let h = ''; try { h = vCma(c); } finally { UI.cma = k; } pdfFrom(h, 'CMA_Data'); };
const repBtns = () => '<button class="btn pri" data-act="optimize" title="One press for the CMA data, the Project report and the DSCR statement: adds the projected years needed to reach the last instalment, moves the estimates of projected years towards the bank norms, checks that everything tallies, and lists what is met and what still needs a real change. Can be undone.">Optimise</button> <button class="btn" data-act="regenWords" title="Words the report afresh; notes you have edited are left as typed">Regenerate wording</button> <button class="btn" data-act="pdfDpr">Export Project Report PDF</button> <button class="btn" data-act="pdfCma">Export CMA Data PDF</button> <button class="btn" data-act="pdfDscr" title="Only the DSCR working and the repayment schedule; made when a term loan, the projected years up to its last instalment and tallied Balance Sheets are in place">Export DSCR Statement PDF</button>';
ACT.optUndo = () => { const c = C(), o = c.optLog; if (!o || !o.undo) return; optRestore(c, o.undo); if (o.undo.years !== undefined) c.assum.years = o.undo.years; c.optLog = null; UI.msg = 'The optimisation is undone; the estimates are as they were before it.'; };
/* DSCR statement on its own. It is the same page as in the Project report, so the two can never differ, and it is made only when
   everything it rests on is in place: projected years, a term loan with its schedule, years up to the last instalment, tallied Balance Sheets and clear checks. */
function dscrNeeds(c) {
  const need = []; if (!hasProj()) { need.push('provisional and projected years (choose Projected years)'); return need; }
  const ds = dscrSet(B), last = B.Y[B.Y.length - 1];
  if (!ds.rows.length) need.push('a term loan with its amount, rate of interest and repayment period (CC / OD alone has no instalments to cover)');
  else if ((+c.assum.years || 0) < 10 && B.sch.some(x => x.l.kind !== 'OD' && x.s.Y[B.n] && x.s.Y[B.n].close > 0.5)) need.push('projected years up to the last instalment (the term loan is still outstanding at the end of ' + last.label + ')');
  if (B.Y.some(y => Math.abs(y.r.diff) >= 0.5)) need.push('every Balance Sheet to tally (see Checks)');
  if ((B.verify && B.verify.fails || []).length || (B.audit || []).some(a => a.sev === 'err')) need.push('the errors listed in Checks to be cleared');
  return need;
}
ACT.pdfDscr = () => {
  const c = C(), need = dscrNeeds(c); if (need.length) { UI.msg = 'The DSCR statement needs: ' + need.join('; ') + '.'; return; }
  const s = dscrSheet(c); if (!s) { UI.msg = 'The DSCR statement could not be made: no repayment page was found.'; return; }
  pdfFrom(s, 'DSCR_Statement');
};
