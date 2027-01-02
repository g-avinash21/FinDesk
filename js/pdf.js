/* Fin Desk: Save as PDF without the print window.
   The sheets on screen are read as they stand (tables, headings, paragraphs, lists, charts, cover) and written into a PDF by pdfmake
   (lib/pdfmake.min.js, MIT licence). Nothing is drawn as a picture: text stays sharp and selectable. Whatever is marked for the screen
   only (buttons, hints, blank rows) is left out, exactly as in print. */
'use strict';
const PDFX = (() => {
  const PT = 0.75, SKIP = /^(BUTTON|SCRIPT|STYLE|DETAILS|TEXTAREA|NOSCRIPT)$/, BLOCK = /^(DIV|P|TABLE|UL|OL|LI|H1|H2|H3|H4|H5|SECTION|svg|HEADER|FOOTER|PRE|LABEL)$/;
  const cs = el => getComputedStyle(el), px = v => parseFloat(v) || 0;
  const hidden = el => el.nodeType === 1 && (SKIP.test(el.tagName) || el.classList.contains('no-print') || el.classList.contains('badge') || el.classList.contains('flash') || el.classList.contains('wmk') || el.classList.contains('sg') || (el.tagName === 'INPUT' && /checkbox|radio|file|hidden/.test(el.type)));
  const isBlock = el => el.nodeType === 1 && (BLOCK.test(el.tagName) || /^(block|grid|flex|table|list-item)$/.test(cs(el).display)) && el.tagName !== 'INPUT' && el.tagName !== 'SELECT';
  let TSEQ = 0, BRK = null; /* tables are numbered in order; BRK says after which rows a page ends, so the table is closed with a line there and opened with one on the next page */
  const tidy = s => s.replace(/ /g, ' ');
  /* inline content of an element as text runs */
  function runs(el, st, pre) {
    const out = [];
    el.childNodes.forEach(n => {
      if (n.nodeType === 3) { const t = pre ? n.nodeValue : n.nodeValue.replace(/\s+/g, ' '); if (t) out.push(Object.assign({ text: tidy(t) }, st)); return; }
      if (n.nodeType !== 1 || hidden(n)) return;
      if (n.tagName === 'BR') { out.push({ text: '\n' }); return; }
      if (n.tagName === 'INPUT') { if (n.value) out.push(Object.assign({ text: n.value }, st)); return; }
      if (n.tagName === 'SELECT') { const o = n.selectedOptions[0]; if (o && o.value !== '') out.push(Object.assign({ text: o.textContent }, st)); return; }
      const c = cs(n), s2 = Object.assign({}, st); if (c.display === 'none') return;
      if (+c.fontWeight >= 600) s2.bold = true; if (c.fontStyle === 'italic') s2.italics = true;
      const inner = runs(n, s2, pre || /pre/.test(c.whiteSpace));
      if (isBlock(n) && out.length && inner.length) out.push({ text: '\n' });
      inner.forEach(x => out.push(x));
    });
    return out;
  }
  const clean = r => { while (r.length && !r[0].text.trim() && r[0].text !== '\n') r.shift(); while (r.length && !r[r.length - 1].text.trim()) r.pop(); if (r.length) { r[0].text = r[0].text.replace(/^[ \t]+/, ''); r[r.length - 1].text = r[r.length - 1].text.replace(/[ \t]+$/, ''); } return r; };
  function textNode(el, k, extra, minF) {
    const c = cs(el), r = clean(runs(el, {}, /pre/.test(c.whiteSpace))); if (!r.length) return null;
    if (c.textTransform === 'uppercase') r.forEach(x => { x.text = x.text.toUpperCase(); });
    const al = c.textAlign, o = { text: r, fontSize: Math.max(minF || 5.5, Math.round(px(c.fontSize) * k * 10) / 10), lineHeight: 1.12 };
    if (+c.fontWeight >= 600) o.bold = true; if (c.fontStyle === 'italic') o.italics = true;
    if (/right|end/.test(al)) o.alignment = 'right'; else if (al === 'center') o.alignment = 'center'; else if (al === 'justify') o.alignment = 'justify';
    const ls = px(c.letterSpacing); if (ls > 0.3) o.characterSpacing = ls * PT;
    return Object.assign(o, extra || {});
  }
  /* a table, with the same lines as on screen */
  function table(tb, k, avail) {
    const trs = [...tb.rows].filter(r => !hidden(r) && cs(r).display !== 'none'); if (!trs.length) return null;
    const grid = [], tc = cs(tb), tbB = { l: px(tc.borderLeftWidth) > 0, t: px(tc.borderTopWidth) > 0, r: px(tc.borderRightWidth) > 0, b: px(tc.borderBottomWidth) > 0 };
    /* on a landscape sheet set in small type, a table of a few columns (a repayment schedule) has room to spare: its type is not taken below 8.5 points */
    const nc = Math.max.apply(null, trs.map(tr => [...tr.cells].reduce((s, td) => s + (td.colSpan || 1), 0))), minF = k < 0.7 && nc <= 8 ? 8.5 : 0;
    let N = 0, head = 0, headOpen = true, wRow = null;
    trs.forEach((tr, ri) => { const row = grid[ri] = grid[ri] || []; let ci = 0; const cells = [...tr.cells].filter(td => !hidden(td) && cs(td).display !== 'none');
      if (headOpen && cells.length && cells.every(td => td.tagName === 'TH')) head = ri + 1; else headOpen = false;
      cells.forEach(td => { while (row[ci]) ci++; const c = cs(td), cspan = td.colSpan || 1, rspan = Math.min(td.rowSpan || 1, trs.length - ri), t = textNode(td, k, null, minF) || { text: '' };
        const cell = Object.assign(t, { border: [px(c.borderLeftWidth) > 0, px(c.borderTopWidth) > 0, px(c.borderRightWidth) > 0, px(c.borderBottomWidth) > 0], _w: td.offsetWidth });
        if (td.tagName === 'TH') cell.bold = true; if (cspan > 1) cell.colSpan = cspan; if (rspan > 1) cell.rowSpan = rspan;
        const pl = px(c.paddingLeft); if (pl > 12) cell.margin = [(pl - 9) * PT, 0, 0, 0];
        for (let a = 0; a < rspan; a++) { const rr = grid[ri + a] = grid[ri + a] || []; for (let b = 0; b < cspan; b++) rr[ci + b] = a || b ? { text: '', _ph: 1, border: cell.border } : cell; }
        ci += cspan; });
      N = Math.max(N, row.length); });
    grid.forEach(row => { for (let i = 0; i < N; i++) if (!row[i]) row[i] = { text: '', border: [false, false, false, false] }; });
    grid.forEach((row, ri) => { if (!wRow && row.every(c => !c._ph && !c.colSpan && c._w)) wRow = row;
      row.forEach((c, ci) => { const b = c.border = c.border.slice(); if (tbB.l && ci === 0) b[0] = true; if (tbB.t && ri === 0) b[1] = true; if (tbB.r && ci + (c.colSpan || 1) >= N) b[2] = true; if (tbB.b && ri + (c.rowSpan || 1) >= grid.length) b[3] = true; }); });
    const padH = 3.5, usable = Math.max(60, avail - N * padH * 2 - (N + 1) * 0.6);
    let widths; if (wRow) { const tot = wRow.reduce((s, c) => s + c._w, 0), full = tb.offsetWidth >= tb.parentElement.clientWidth * 0.9 || tot * PT > usable; const sc = full ? usable / tot : PT; widths = wRow.map(c => Math.max(8, c._w * sc - (full ? 0 : padH * 2))); } else widths = Array(N).fill('*');
    /* no word is broken across lines: a column is never narrower than its longest word; the room comes from the columns that have some to spare */
    if (wRow) { const strs = x => typeof x === 'string' ? [x] : Array.isArray(x) ? [].concat.apply([], x.map(strs)) : x && x.text != null ? strs(x.text) : [], fsOf = x => (x && x.fontSize) || (x && Array.isArray(x.text) && x.text.map(fsOf).filter(Boolean)[0]) || 0, need = Array(N).fill(0);
      grid.forEach(row => row.forEach((c, ci) => { if (c._ph || c.colSpan) return; const fs = fsOf(c) || 9, lw = Math.max.apply(null, [0].concat(strs(c).join(' ').split(/[\s\-\/]+/).map(w => w.length))); need[ci] = Math.max(need[ci], lw * fs * (c.bold ? 0.6 : 0.56) + 2); }));
      let lack = 0; widths.forEach((w, i) => { if (w < need[i]) { lack += need[i] - w; widths[i] = need[i]; } });
      if (lack > 0) { const spare = widths.map((w, i) => Math.max(0, w - need[i])), ts = spare.reduce((s, v) => s + v, 0); if (ts > 0) { const kq = Math.min(1, lack / ts); widths = widths.map((w, i) => w - spare[i] * kq); } } }
    const tid = TSEQ++, brk = BRK && BRK[tid];
    grid.forEach((row, ri) => { const f = row.find(c => !c._ph && c.text && (typeof c.text !== 'string' || c.text.trim())); if (f) f.id = 't' + tid + '_' + ri;
      if (brk && brk.has(ri)) { row.forEach(c => { c.border = c.border.slice(); c.border[3] = true; }); if (!head && grid[ri + 1]) grid[ri + 1].forEach(c => { c.border = c.border.slice(); c.border[1] = true; }); } });
    grid.forEach(row => row.forEach(c => { delete c._w; delete c._ph; }));
    const tight = k < 0.7;
    return { table: { headerRows: head && head < grid.length ? head : 0, dontBreakRows: true, keepWithHeaderRows: head ? 1 : 0, widths, body: grid }, margin: [0, 2, 0, 6],
      layout: { defaultBorder: false, hLineWidth: () => 0.6, vLineWidth: () => 0.6, hLineColor: () => '#000', vLineColor: () => '#000', paddingLeft: () => padH, paddingRight: () => padH, paddingTop: () => tight ? 1 : 2, paddingBottom: () => tight ? 1 : 2 } };
  }
  function svgNode(sv, avail, maxH) {
    const cl = sv.cloneNode(true), src = [...sv.querySelectorAll('text')]; [...cl.querySelectorAll('text')].forEach((t, i) => { const c = cs(src[i]); if (!t.getAttribute('font-size')) t.setAttribute('font-size', px(c.fontSize) || 10); t.setAttribute('font-family', 'Roboto'); if (!t.getAttribute('fill')) t.setAttribute('fill', '#000'); });
    cl.removeAttribute('class'); cl.removeAttribute('style'); [...cl.querySelectorAll('[filter]')].forEach(e => e.removeAttribute('filter'));
    const vb = (sv.getAttribute('viewBox') || '').split(/[ ,]+/).map(Number), w = Math.min(avail, (sv.getBoundingClientRect().width || vb[2] || 300) * PT), h = vb[3] && vb[2] ? w * vb[3] / vb[2] : undefined;
    const hsl = (m, h, s, l) => { h = ((+h % 360) + 360) % 360; s = +s / 100; l = +l / 100; const a = s * Math.min(l, 1 - l), f = n => { const k = (n + h / 30) % 12, v = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return ('0' + Math.round(v * 255).toString(16)).slice(-2); }; return '#' + f(0) + f(8) + f(4); }; /* colours written as hsl() are given to the PDF as plain hex */
    const o = { svg: new XMLSerializer().serializeToString(cl).replace(/hsl\(\s*([\d.]+)\s*,\s*([\d.]+)%\s*,\s*([\d.]+)%\s*\)/g, hsl), width: w, alignment: 'center', margin: [0, 3, 0, 5] }; if (h && maxH && h > maxH) { o.width = w * maxH / h; } return o;
  }
  const rule = (w, wt) => ({ canvas: [{ type: 'line', x1: 0, y1: 0, x2: w, y2: 0, lineWidth: wt }], margin: [0, 1, 0, 3] });
  /* any other element: its blocks in order */
  function blocks(el, k, avail) {
    if (hidden(el)) return []; const c = cs(el); if (c.display === 'none') return [];
    if (el.tagName === 'TABLE') { const t = table(el, k, avail); return t ? [t] : []; }
    if (el.tagName === 'svg') return [svgNode(el, avail, 330)];
    if (el.tagName === 'UL' || el.tagName === 'OL') { const items = [...el.children].filter(li => !hidden(li)).map(li => textNode(li, k)).filter(Boolean); return items.length ? [{ [el.tagName === 'UL' ? 'ul' : 'ol']: items, margin: [4, 2, 0, 6] }] : []; }
    const kids = [...el.childNodes].filter(n => n.nodeType === 1 ? !hidden(n) : n.nodeType === 3 && n.nodeValue.trim());
    const hasBlock = kids.some(n => n.nodeType === 1 && (isBlock(n) || n.tagName === 'svg'));
    const mt = Math.min(14, px(c.marginTop) * PT * 0.8), mb = Math.min(12, px(c.marginBottom) * PT * 0.8);
    if (!hasBlock) { const t = textNode(el, k); if (!t) return []; t.margin = [0, mt, 0, Math.max(2, mb)]; const out = []; if (px(c.borderTopWidth) >= 1 && !el.classList.contains('ed')) out.push(rule(avail, px(c.borderTopWidth) * PT)); out.push(t); if (px(c.borderBottomWidth) >= 1 && !el.classList.contains('ed')) out.push(rule(avail, px(c.borderBottomWidth) * PT)); if (/^H[1-5]$/.test(el.tagName)) t.headlineLevel = 1; return out; }
    const cols = c.display === 'grid' ? c.gridTemplateColumns.split(' ').filter(Boolean).length : 0, bk = kids.filter(n => n.nodeType === 1);
    if (cols > 1 && bk.length > 1 && bk.length <= 4) { const w = (avail - 14 * (bk.length - 1)) / bk.length; return [{ columns: bk.map(n => ({ width: w, stack: blocks(n, k, w) })), columnGap: 14, margin: [0, mt, 0, mb] }]; }
    let out = [], inl = null; const flush = () => { if (inl) { const t = textNode(inl, k); if (t) { t.margin = [0, 1, 0, 2]; out.push(t); } inl = null; } };
    kids.forEach(n => { if (n.nodeType === 1 && (isBlock(n) || n.tagName === 'svg')) { flush(); out = out.concat(blocks(n, k, avail)); } else { if (!inl) { inl = document.createElement('span'); inl.style.cssText = 'font-size:' + c.fontSize + ';font-weight:' + c.fontWeight + ';text-align:' + c.textAlign; el.appendChild(inl); inl._tmp = 1; } inl.appendChild(n.cloneNode(true)); } });
    flush(); [...el.children].forEach(x => { if (x._tmp) x.remove(); });
    if (out.length && (mt || mb)) { const f = out[0], l = out[out.length - 1]; if (f.margin) f.margin = [f.margin[0], Math.max(f.margin[1], mt), f.margin[2], f.margin[3]]; if (l.margin) l.margin = [l.margin[0], l.margin[1], l.margin[2], Math.max(l.margin[3], mb)]; }
    return out;
  }
  function build(root, km) {
    const sheets = [...root.querySelectorAll('.sheet')].filter(s => !s.closest('.no-print') && cs(s).display !== 'none'); if (!sheets.length) return null;
    const content = [], wide = []; let bg = null, first = null; km = km || {}; TSEQ = 0;
    sheets.forEach((sh, i) => {
      /* the annexures to a Balance Sheet are written below it on the same upright page (name and address are not repeated); they take a landscape page of their own only when they do not follow a statement */
      const pv = i ? sheets[i - 1] : null, under = sh.classList.contains('anx') && !!pv && !/\b(wide|anx|cover)\b/.test(pv.className);
      const land = !under && (sh.classList.contains('wide') || sh.classList.contains('anx')), cover = sh.classList.contains('cover'), M = 34, avail = (land ? 841.89 : 595.28) - 2 * M, k = (land && sh.classList.contains('wide') ? 0.66 : PT) * (km[i] || 1);
      let part;
      if (cover) { const art = sh.querySelector('svg.cvart'); if (art && i === 0) { const o = svgNode(art, 595.28); bg = { svg: o.svg, width: 595.28, height: 841.89 }; }
        const body = []; [...sh.children].forEach(ch => { if (ch.tagName !== 'svg') blocks(ch, PT, avail - 120).forEach(b => body.push(b)); });
        part = [{ columns: [{ width: '*', text: '' }, { width: 'auto', table: { widths: [avail - 120], body: [[{ stack: body, fillColor: sh.classList.contains('cvp') ? '#ffffff' : undefined, margin: [14, 10, 14, 10], alignment: 'center' }]] }, layout: 'noBorders' }, { width: '*', text: '' }], margin: [0, 188, 0, 0] }]; /* the text starts 70 mm down the page, as on screen, clear of the cover art */
      } else if (under) { /* Annexure I and II stay together: below the Balance Sheet when there is room, and both on the next page when the Balance Sheet is too long; a two-column capital account is set narrower so the amount sits near the wording */ part = []; let grp = []; const flush = () => { if (grp.length) part.push({ stack: grp, margin: [0, part.length ? 14 : 0, 0, 0] }); grp = []; }; [...sh.children].forEach((ch, n) => { if (n && ch.classList.contains('sh-head')) flush(); const t = !n && ch.classList.contains('sh-head') ? ch.querySelector('.ttl') : null; if (ch.matches('table.one')) { const w = Math.round(avail * 0.64); grp.push({ columns: [{ width: '*', text: '' }, { width: w, stack: blocks(ch, k, w) }, { width: '*', text: '' }] }); } else blocks(t || ch, k, avail).forEach(b => grp.push(b)); }); flush(); }
      else part = blocks(sh, k, avail);
      if (!part.length) return; part.forEach((b, j) => { if (b && typeof b === 'object' && !b.id) b.id = 's' + i + '_' + j; }); if (land && !cover) wide.push(i);
      const o = under ? { stack: part, margin: [0, 16, 0, 0], unbreakable: sh.querySelectorAll('tr').length <= 45 } : { stack: part, pageOrientation: land ? 'landscape' : 'portrait' }; if (under) { content.push(o); return; } if (first === null) first = land; else o.pageBreak = 'before';
      content.push(o);
    });
    if (!content.length) return null;
    return { _wide: wide, pageSize: 'A4', pageOrientation: first ? 'landscape' : 'portrait', pageMargins: [34, 32, 34, 32], content, background: bg ? (page => page === 1 ? bg : null) : undefined,
      defaultStyle: { font: 'Roboto', fontSize: 9, color: '#000' }, info: { title: document.title || 'Fin Desk', creator: 'Fin Desk' } };
  }
  /* a landscape sheet that runs a little over one page is set slightly smaller and written again, so a form is not left with a few rows on a page of their own; a heading is never left alone at the foot of a page */
  async function blob(given) { /* the screen may be redrawn while the PDF is being written: each pass reads the sheets that are on screen at that moment, never ones that have been taken off it */
    const live = () => given && given.isConnected ? given : document.querySelector('main'); const km = {}; let out = null, lined = false; BRK = null;
    for (let pass = 0; pass < 6; pass++) { const dd = build(live(), km); if (!dd) throw new Error('nothing to save on this screen'); const spans = {}, used = new Set(), rowPg = {}, wide = dd._wide; let total = 0; delete dd._wide; dd.footer = (pg, count) => { total = count; return null; };
      dd.pageBreakBefore = (n, following) => { (n.pageNumbers || []).forEach(q => used.add(q)); if (n.id && n.id.charAt(0) === 't' && n.pageNumbers && n.pageNumbers.length) { const q = n.id.slice(1).split('_'); (rowPg[q[0]] = rowPg[q[0]] || []).push([+q[1], Math.max.apply(null, n.pageNumbers)]); } if (n.id && n.id.charAt(0) === 's') { const i = n.id.slice(1).split('_')[0]; spans[i] = spans[i] || new Set(); (n.pageNumbers || []).forEach(q => spans[i].add(q)); } return n.headlineLevel === 1 && following.length === 0; };
      out = await new Promise((res, rej) => { try { pdfMake.createPdf(dd).getBlob(b => res(b)); } catch (e) { rej(e); } });
      /* a page with nothing on it but the closing line of a table counts as a spill too */
      const spill = i => { if (!spans[i]) return false; if (spans[i].size === 2) return true; const last = Math.max(...spans[i]); return spans[i].size === 1 && last < total && !used.has(last + 1); };
      const fix = lined ? [] : wide.filter(i => spill(i) && (km[i] || 1) > 0.72); if (fix.length) { fix.forEach(i => { km[i] = (km[i] || 1) * 0.91; }); continue; }
      if (lined) break; /* the layout is settled: note where each table crosses a page and write once more with the closing lines */
      const B2 = {}; let any = false; Object.keys(rowPg).forEach(tid => { const a = rowPg[tid].sort((x, y) => x[0] - y[0]); for (let j = 1; j < a.length; j++) if (a[j][1] !== a[j - 1][1]) { (B2[tid] = B2[tid] || new Set()).add(a[j][0] - 1); any = true; } });
      if (!any) break; BRK = B2; lined = true; }
    BRK = null;
    return out; }
  const ready = () => typeof pdfMake !== 'undefined' && !!pdfMake.createPdf;
  return { build, blob, ready };
})();
/* saves what is on screen as a PDF file; if the PDF cannot be built, the print window is opened instead so the work is never blocked */
async function savePdf(name, root) {
  const c = C(), file = slug((c && c.name) || 'FinDesk') + '_' + (c ? c.fy : '') + (name ? '_' + name : '') + '.pdf';
  if (!PDFX.ready()) { window.print(); return false; }
  try { dl(await PDFX.blob(root), file); return true; } catch (e) { console.error(e); window.print(); return false; }
}
