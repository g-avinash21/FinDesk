/* Cover engines. Nothing here is a fixed template: a cover is built in layers (palette, layout, one or two drawing methods, inks, accents),
   every choice coming from one seeded generator, so the same seed gives the same drawing in colour and in black and white.
   Only line work that a PDF can carry is used: path, polygon, rect, circle, clipPath. No filters, patterns, gradients or text. */
const CVK = (() => {
  const TAU = Math.PI * 2;
  const f = v => (Math.round(v * 10) / 10).toString(), f0 = v => Math.round(v).toString();
  const mk = s => { let q = (s >>> 0) || 1; const r = () => { q = (q + 0x6D2B79F5) >>> 0; let t = q; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const rand = (a, b) => a + r() * (b - a); return { r, rand, ri: (a, b) => Math.floor(rand(a, b + 1)), pick: a => a[Math.floor(r() * a.length)], ch: p => r() < p, seedlet: () => Math.floor(r() * 4294967295) + 1 }; };
  /* 2D simplex noise, table shuffled by the seeded generator; result about -1 to 1 */
  const simplex = R => {
    const pm = []; for (let i = 0; i < 256; i++) pm[i] = i;
    for (let i = 255; i > 0; i--) { const j = Math.floor(R.r() * (i + 1)), t = pm[i]; pm[i] = pm[j]; pm[j] = t; }
    const p = new Uint8Array(512); for (let i = 0; i < 512; i++) p[i] = pm[i & 255];
    const G = [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]], F2 = 0.5 * (Math.sqrt(3) - 1), G2 = (3 - Math.sqrt(3)) / 6;
    return (x, y) => {
      const s = (x + y) * F2, i = Math.floor(x + s), j = Math.floor(y + s), t = (i + j) * G2, x0 = x - i + t, y0 = y - j + t, i1 = x0 > y0 ? 1 : 0, j1 = 1 - i1, ii = i & 255, jj = j & 255; let n = 0;
      const c = (xx, yy, g) => { let u = 0.5 - xx * xx - yy * yy; if (u > 0) { u *= u; n += u * u * (G[g][0] * xx + G[g][1] * yy); } };
      c(x0, y0, p[ii + p[jj]] & 7); c(x0 - i1 + G2, y0 - j1 + G2, p[ii + i1 + p[jj + j1]] & 7); c(x0 - 1 + 2 * G2, y0 - 1 + 2 * G2, p[ii + 1 + p[jj + 1]] & 7);
      return 70 * n;
    };
  };
  /* convex polygon tools */
  const clipHalf = (P, a, b, c) => { const o = []; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], sp = a * p[0] + b * p[1] + c, sq = a * q[0] + b * q[1] + c; if (sp >= 0) o.push(p); if ((sp >= 0) !== (sq >= 0)) { const t = sp / (sp - sq); o.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } } return o; };
  const clipBox = (P, b) => { [[1, 0, -b[0]], [-1, 0, b[0] + b[2]], [0, 1, -b[1]], [0, -1, b[1] + b[3]]].forEach(h => { if (P.length) P = clipHalf(P, h[0], h[1], h[2]); }); return P; };
  const rectP = b => [[b[0], b[1]], [b[0] + b[2], b[1]], [b[0] + b[2], b[1] + b[3]], [b[0], b[1] + b[3]]];
  const area = P => { let a = 0; for (let i = 0; i < P.length; i++) { const q = P[(i + 1) % P.length]; a += P[i][0] * q[1] - q[0] * P[i][1]; } return Math.abs(a) / 2; };
  const bbox = P => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; P.forEach(p => { if (p[0] < a) a = p[0]; if (p[0] > c) c = p[0]; if (p[1] < b) b = p[1]; if (p[1] > d) d = p[1]; }); return [a, b, c, d]; };
  const cen = P => { let x = 0, y = 0; P.forEach(p => { x += p[0]; y += p[1]; }); return [x / P.length, y / P.length]; };
  const shrink = (P, k) => { const c = cen(P); return P.map(p => [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k]); };
  const inside = (P, x, y) => { let s = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], cr = (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]); if (cr) { if (s && (cr > 0) !== (s > 0)) return false; s = cr; } } return true; };
  const pl = (P, closed) => P.length ? 'M' + P.map(p => f(p[0]) + ' ' + f(p[1])).join('L') + (closed ? 'Z' : '') : '';
  /* parallel lines cut to a convex polygon: the hatching ink */
  const hatchD = (P, ang, gap) => {
    const nx = -Math.sin(ang), ny = Math.cos(ang); let lo = 1e9, hi = -1e9;
    const s = P.map(p => { const v = p[0] * nx + p[1] * ny; if (v < lo) lo = v; if (v > hi) hi = v; return v; });
    if ((hi - lo) / gap > 420) gap = (hi - lo) / 420; let d = '';
    for (let t = lo + gap / 2; t < hi; t += gap) { const q = []; for (let i = 0; i < P.length; i++) { const j = (i + 1) % P.length, a = s[i] - t, b = s[j] - t; if ((a < 0) !== (b < 0)) { const u = a / (a - b); q.push(f(P[i][0] + (P[j][0] - P[i][0]) * u) + ' ' + f(P[i][1] + (P[j][1] - P[i][1]) * u)); } } if (q.length >= 2) d += 'M' + q[0] + 'L' + q[1]; }
    return d;
  };
  /* Voronoi cells: each site's box cut by the bisector with every other site */
  const voronoi = (S, b) => S.map((p, i) => { let P = rectP(b); for (let j = 0; j < S.length && P.length; j++) { if (j === i) continue; const q = S[j], dx = q[0] - p[0], dy = q[1] - p[1]; P = clipHalf(P, -dx, -dy, dx * (p[0] + q[0]) / 2 + dy * (p[1] + q[1]) / 2); } return P; }).filter(P => P.length > 2);
  /* Delaunay triangles (Bowyer-Watson) */
  const delaunay = P => {
    const n = P.length, B = 1e5, pts = P.concat([[-B, -B], [B, -B], [0, B]]); let T = [[n, n + 1, n + 2]];
    const circ = t => { const a = pts[t[0]], b = pts[t[1]], c = pts[t[2]], d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1])), A = a[0] * a[0] + a[1] * a[1], Bq = b[0] * b[0] + b[1] * b[1], Cq = c[0] * c[0] + c[1] * c[1], ux = (A * (b[1] - c[1]) + Bq * (c[1] - a[1]) + Cq * (a[1] - b[1])) / d, uy = (A * (c[0] - b[0]) + Bq * (a[0] - c[0]) + Cq * (b[0] - a[0])) / d; return [ux, uy, (a[0] - ux) * (a[0] - ux) + (a[1] - uy) * (a[1] - uy)]; };
    for (let i = 0; i < n; i++) {
      const bad = [], keep = [], E = {};
      T.forEach(t => { const c = t.c || (t.c = circ(t)), dx = P[i][0] - c[0], dy = P[i][1] - c[1]; (dx * dx + dy * dy < c[2] ? bad : keep).push(t); });
      bad.forEach(t => { for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3], key = a < b ? a + '_' + b : b + '_' + a; if (E[key]) E[key].n++; else E[key] = { n: 1, a, b }; } });
      Object.keys(E).forEach(k => { if (E[k].n === 1) keep.push([E[k].a, E[k].b, i]); });
      T = keep;
    }
    return T.filter(t => t[0] < n && t[1] < n && t[2] < n).map(t => [P[t[0]], P[t[1]], P[t[2]]]);
  };
  return { TAU, f, f0, mk, simplex, clipHalf, clipBox, rectP, area, bbox, cen, shrink, inside, pl, hatchD, voronoi, delaunay };
})();

function coverEngineCore(seed, colour, info, cma) {
  const K = CVK, f = K.f, f0 = K.f0, TAU = K.TAU, PW = 595, PH = 842;
  const H = K.mk((seed >>> 0) ^ (cma ? 0x3C6EF372 : 0xA54FF53A)), uid = (cma ? 'ec' : 'ep') + (seed >>> 0) + (colour ? 'c' : 'k');

  /* layer 5: palette. Drawn first and in both modes, so the generator stays in step. */
  const hu = H.ri(0, 359), har = H.pick(['monochrome', 'analogous', 'split-complementary', 'triadic']), off = { monochrome: [0, 0], analogous: [30, -30], 'split-complementary': [150, 210], triadic: [120, 240] }[har];
  const s1 = H.ri(40, 70), l1 = H.ri(16, 28), s2 = H.ri(55, 85), l2 = H.ri(38, 50), s3 = H.ri(30, 55), l3 = H.ri(58, 70), st = H.ri(28, 50), lt = H.ri(93, 96);
  const hs = (h, s, l) => 'hsl(' + ((h % 360) + 360) % 360 + ',' + s + '%,' + l + '%)';
  const C = { c1: hs(hu, s1, l1), c2: hs(hu + off[0], s2, l2), c3: hs(hu + off[1], s3, l3), t: hs(hu, st, lt) };
  const BWW = { c1: 1, c2: 0.78, c3: 0.55 };
  /* in black and white a role is told apart by line weight and hatch density, never by grey */
  const stroke = (role, w, op) => colour ? 'fill="none" stroke="' + C[role] + '" stroke-width="' + w.toFixed(2) + '"' + (op != null && op < 1 ? ' stroke-opacity="' + op.toFixed(2) + '"' : '') : 'fill="none" stroke="#000" stroke-width="' + Math.max(0.3, w * BWW[role]).toFixed(2) + '"';
  const fill = (role, op) => colour ? 'fill="' + C[role] + '"' + (op != null && op < 1 ? ' fill-opacity="' + op.toFixed(2) + '"' : '') : 'fill="#000"';
  const path = (d, at) => d ? '<path d="' + d + '" ' + at + '/>' : '';
  const ptsA = P => P.map(p => f(p[0]) + ',' + f(p[1])).join(' ');
  let defs = '', nclip = 0;
  const clip = (P, inner) => { const id = uid + 'r' + (nclip++); defs += '<clipPath id="' + id + '"><polygon points="' + ptsA(P) + '"/></clipPath>'; return '<g clip-path="url(#' + id + ')">' + inner + '</g>'; };
  const ROLES = ['c1', 'c1', 'c2', 'c3'];
  const hits = (P, V) => V.some(p => K.inside(P, p[0], p[1])) || P.some(p => K.inside(V, p[0], p[1])) || V.some((a, i) => { const b = V[(i + 1) % V.length]; return P.some((c, j) => { const d = P[(j + 1) % P.length], o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return (o(a, b, c) > 0) !== (o(a, b, d) > 0) && (o(c, d, a) > 0) !== (o(c, d, b) > 0); }); }); /* a shape that cannot show inside the piece is not drawn */

  /* layer 3: inks for a convex shape */
  const INKS = ['solid', 'hatch', 'hatch', 'cross', 'dots', 'nested', 'double'];
  const ink = (R, P, role, style) => {
    const ang = R.pick([0, 30, 45, 60, 90, 120, 135, 150]) * Math.PI / 180, gap = R.rand(3.4, 7.5), n = R.ri(2, 5), dotR = R.rand(0.9, 1.9), sty = style || R.pick(INKS), a = K.area(P);
    if (a < 24) return '';
    const pd = K.pl(P, 1); let o = '';
    if (sty === 'solid') {
      if (colour) o = path(pd, fill(role, role === 'c3' ? 0.8 : 0.92));
      else if (role === 'c1' && a < 9000) o = path(pd, 'fill="#000"');
      else { const g = role === 'c1' ? 2 : role === 'c2' ? 3.1 : 5; o = path(K.hatchD(P, ang, g) + (role === 'c1' ? K.hatchD(P, ang + Math.PI / 2, g) : ''), stroke('c1', role === 'c3' ? 0.45 : 0.7)); }
    } else if (sty === 'hatch' || sty === 'cross') {
      if (colour) o = path(pd, 'fill="' + C.t + '"');
      o += path(K.hatchD(P, ang, gap) + (sty === 'cross' ? K.hatchD(P, ang + Math.PI / 2, gap) : ''), stroke(role, 0.75, 0.9));
    } else if (sty === 'dots') {
      const b = K.bbox(P), g = Math.max(gap + 2.5, Math.sqrt((b[2] - b[0]) * (b[3] - b[1]) / 150)); let c = '';
      for (let y = b[1] + g / 2; y < b[3]; y += g) for (let x = b[0] + g / 2; x < b[2]; x += g) if (K.inside(P, x, y)) c += '<circle cx="' + f(x) + '" cy="' + f(y) + '" r="' + f(dotR) + '"/>';
      o = (colour ? path(pd, 'fill="' + C.t + '"') : '') + (c ? '<g ' + fill(role, 0.9) + '>' + c + '</g>' : '');
    } else if (sty === 'nested') {
      let d = ''; for (let i = 1; i <= n; i++) d += K.pl(K.shrink(P, 1 - i / (n + 0.8)), 1);
      o = path(d, stroke(role, 0.8));
    } else if (sty === 'double') o = path(K.pl(K.shrink(P, 0.9), 1), stroke(role, 1.1));
    return o + path(pd, stroke('c1', 0.5, 0.75));
  };

  /* layer 1: ways of dividing a rectangle [x, y, w, h] into convex pieces */
  const PART = {
    whole: (R, b) => [K.rectP(b)],
    golden(R, b) {
      const rs = [b], cuts = R.ri(4, 13);
      for (let i = 0; i < cuts; i++) { const idx = R.ri(0, rs.length - 1), q = rs[idx], x = q[0], y = q[1], w = q[2], h = q[3], pickV = R.ch(0.5), t = R.pick([0.382, 0.5, 0.618]), vert = w > h * 1.15 ? true : h > w * 1.15 ? false : pickV;
        if (Math.max(w, h) < 70) continue; rs.splice(idx, 1);
        if (vert) rs.push([x, y, w * t, h], [x + w * t, y, w - w * t, h]); else rs.push([x, y, w, h * t], [x, y + h * t, w, h - h * t]); }
      return rs.map(K.rectP);
    },
    bands(R, b) {
      const u = R.r(), alongX = b[2] > b[3] * 1.6 ? u < 0.8 : b[3] > b[2] * 1.6 ? u < 0.2 : u < 0.5, n = R.ri(3, 8), ws = []; let sum = 0;
      for (let i = 0; i < n; i++) { const w = R.rand(0.4, 2.2); ws.push(w); sum += w; }
      const out = []; let t = 0;
      ws.forEach(w => { const a = t / sum, c = w / sum; out.push(K.rectP(alongX ? [b[0] + b[2] * a, b[1], b[2] * c, b[3]] : [b[0], b[1] + b[3] * a, b[2], b[3] * c])); t += w; });
      return out;
    },
    diagonal(R, b) {
      const a = R.pick([30, 45, 60, 120, 135, 150]) * Math.PI / 180, dx = Math.cos(a), dy = Math.sin(a), nx = -dy, ny = dx, cx = b[0] + b[2] / 2, cy = b[1] + b[3] / 2, ext = (Math.abs(b[2] * nx) + Math.abs(b[3] * ny)) / 2, out = [], L = 3000;
      for (let t = -ext, k = 0; t < ext && k < 40; k++) { const w = Math.max(12, R.rand(0.08, 0.3) * 2 * ext), t2 = t + w;
        const P = K.clipBox([[cx + nx * t - dx * L, cy + ny * t - dy * L], [cx + nx * t + dx * L, cy + ny * t + dy * L], [cx + nx * t2 + dx * L, cy + ny * t2 + dy * L], [cx + nx * t2 - dx * L, cy + ny * t2 - dy * L]], b);
        if (P.length > 2) out.push(P); t = t2; }
      return out;
    },
    radial(R, b) {
      const ux = R.rand(0.2, 0.8), uy = R.rand(0.2, 0.8), fx = b[0] + b[2] * R.pick([0, 0.5, 1, ux, -0.15, 1.15]), fy = b[1] + b[3] * R.pick([0, 0.5, 1, uy, -0.15, 1.15]), n = R.ri(6, 12), a0 = R.rand(0, TAU), ws = []; let sum = 0;
      for (let i = 0; i < n; i++) { const w = R.rand(0.5, 1.5); ws.push(w); sum += w; }
      const out = [], L = 3000; let a = a0;
      ws.forEach(w => { const a2 = a + TAU * w / sum, P = K.clipBox([[fx, fy], [fx + L * Math.cos(a), fy + L * Math.sin(a)], [fx + L * Math.cos(a2), fy + L * Math.sin(a2)]], b); if (P.length > 2 && K.area(P) > 30) out.push(P); a = a2; });
      return out;
    }
  };
  /* corner plates and a mitred perimeter frame, laid over the first division */
  const plates = R => { const out = [], s = R.rand(0.22, 0.4) * PW, tri = R.ch(0.5), which = R.pick([[0, 3], [1, 2], [0, 1, 2, 3], [0], [3]]);
    which.forEach(k => { const x = k % 2 ? PW : 0, y = k > 1 ? PH : 0, sx = k % 2 ? -1 : 1, sy = k > 1 ? -1 : 1; out.push(tri ? [[x, y], [x + sx * s * 1.25, y], [x, y + sy * s * 1.25]] : [[x, y], [x + sx * s, y], [x + sx * s, y + sy * s], [x, y + sy * s]]); });
    return out; };
  const frameP = R => { const t = R.rand(20, 44); return [[[0, 0], [PW, 0], [PW - t, t], [t, t]], [[PW, 0], [PW, PH], [PW - t, PH - t], [PW - t, t]], [[PW, PH], [0, PH], [t, PH - t], [PW - t, PH - t]], [[0, PH], [0, 0], [t, t], [t, PH - t]]]; };

  /* layer 2: drawing methods. Each fills the box of a piece; the piece's own outline cuts it. */
  const arcQ = (cx, cy, r, q) => { const p = [[r, 0], [0, r], [-r, 0], [0, -r]], a = p[q], b = p[(q + 1) % 4]; return 'M' + f(cx + a[0]) + ' ' + f(cy + a[1]) + 'A' + f(r) + ' ' + f(r) + ' 0 0 1 ' + f(cx + b[0]) + ' ' + f(cy + b[1]); };
  const GEN = {
    flow(R, P, bx) {
      const nz = K.simplex(K.mk(R.seedlet())), sc = R.rand(0.0035, 0.01), turn = R.rand(0.8, 2.2), w = bx[2] - bx[0], h = bx[3] - bx[1], sp = Math.max(R.rand(14, 22), Math.sqrt(w * h / 300)), len = R.ri(8, 16), stp = sp * 0.5, ev = R.ri(3, 6), ra = R.pick(['c2', 'c3', 'c2']); let d1 = '', d2 = '', k = 0;
      for (let y = bx[1] + sp / 2; y < bx[3]; y += sp) for (let x = bx[0] + sp / 2; x < bx[2]; x += sp) {
        let px = x + R.rand(-0.35, 0.35) * sp, py = y + R.rand(-0.35, 0.35) * sp; if (!hits(P, [[px - sp * 3, py - sp * 3], [px + sp * 3, py - sp * 3], [px + sp * 3, py + sp * 3], [px - sp * 3, py + sp * 3]])) continue; let d = 'M' + f0(px) + ' ' + f0(py);
        for (let i = 0; i < len; i++) { const a = nz(px * sc, py * sc) * TAU * turn; px += Math.cos(a) * stp; py += Math.sin(a) * stp; d += 'L' + f0(px) + ' ' + f0(py); }
        if (k++ % ev === 0) d2 += d; else d1 += d;
      }
      return path(d1, stroke('c1', 0.55, 0.75)) + path(d2, stroke(ra, 1.1));
    },
    contours(R, P, bx) {
      const nz = K.simplex(K.mk(R.seedlet())), sc = R.rand(0.004, 0.012), w = bx[2] - bx[0], h = bx[3] - bx[1], cs = Math.max(6, Math.sqrt(w * h / 850)), nx = Math.max(2, Math.ceil(w / cs)), ny = Math.max(2, Math.ceil(h / cs)), du = w / nx, dv = h / ny, lev = R.ri(6, 12), ev = R.ri(3, 4), ra = R.pick(['c2', 'c3', 'c2']), G = [];
      let lo = 1e9, hi = -1e9, o = '';
      for (let j = 0; j <= ny; j++) { const row = []; for (let i = 0; i <= nx; i++) { const x = bx[0] + i * du, y = bx[1] + j * dv, v = nz(x * sc, y * sc) + 0.45 * nz(x * sc * 2.1 + 7, y * sc * 2.1 + 3); row.push(v); if (v < lo) lo = v; if (v > hi) hi = v; } G.push(row); }
      for (let lv = 1; lv < lev; lv++) {
        const th = lo + (hi - lo) * lv / lev; let d = '';
        for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
          const v0 = G[j][i], v1 = G[j][i + 1], v2 = G[j + 1][i + 1], v3 = G[j + 1][i], x0 = bx[0] + i * du, x1 = x0 + du, y0 = bx[1] + j * dv, y1 = y0 + dv, q = []; if ((v0 < th) === (v1 < th) && (v1 < th) === (v2 < th) && (v2 < th) === (v3 < th)) continue; if (!hits(P, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]])) continue;
          const X = (a, b, ax, ay, cx, cy) => { if ((a < th) !== (b < th)) { const t = (th - a) / (b - a); q.push(f(ax + t * (cx - ax)) + ' ' + f(ay + t * (cy - ay))); } };
          X(v0, v1, x0, y0, x1, y0); X(v1, v2, x1, y0, x1, y1); X(v2, v3, x1, y1, x0, y1); X(v3, v0, x0, y1, x0, y0);
          if (q.length >= 2) d += 'M' + q[0] + 'L' + q[1]; if (q.length === 4) d += 'M' + q[2] + 'L' + q[3];
        }
        o += path(d, lv % ev === 0 ? stroke(ra, 1.05) : stroke('c1', 0.5, 0.7));
      }
      return o;
    },
    truchet(R, P, bx) {
      const w = bx[2] - bx[0], h = bx[3] - bx[1], s = Math.max(R.rand(15, 32), Math.sqrt(w * h / 420)), mode = R.pick(['arc', 'arc', 'multi', 'diag']), ra = R.pick(['c2', 'c3', 'c2']); let d1 = '', d2 = '';
      for (let y = bx[1]; y < bx[3]; y += s) for (let x = bx[0]; x < bx[2]; x += s) {
        const fl = R.ch(0.5), acc = R.ch(0.18); if (!hits(P, [[x, y], [x + s, y], [x + s, y + s], [x, y + s]])) continue; let d = '';
        if (mode === 'diag') d = fl ? 'M' + f(x) + ' ' + f(y) + 'L' + f(x + s) + ' ' + f(y + s) : 'M' + f(x + s) + ' ' + f(y) + 'L' + f(x) + ' ' + f(y + s);
        else (mode === 'multi' ? [0.25, 0.5, 0.75] : [0.5]).forEach(k => { d += fl ? arcQ(x, y, s * k, 0) + arcQ(x + s, y + s, s * k, 2) : arcQ(x + s, y, s * k, 1) + arcQ(x, y + s, s * k, 3); });
        if (acc) d2 += d; else d1 += d;
      }
      return path(d1, stroke('c1', 0.7, 0.85)) + path(d2, stroke(ra, 1.4));
    },
    facets(R, P, bx) {
      const w = bx[2] - bx[0], h = bx[3] - bx[1], g = Math.max(R.rand(34, 64), Math.sqrt(w * h / 70)), fillP = R.rand(0.3, 0.6), pts = [];
      for (let y = bx[1] - g; y <= bx[3] + g; y += g) for (let x = bx[0] - g; x <= bx[2] + g; x += g) pts.push([x + R.rand(-0.38, 0.38) * g, y + R.rand(-0.38, 0.38) * g]);
      let o = '', d = '';
      K.delaunay(pts).forEach(T => { const u = R.r(), sl = R.seedlet(); if (!hits(P, T)) return; const R2 = K.mk(sl); if (u < fillP) o += ink(R2, T, R2.pick(['c1', 'c2', 'c3', 'c3']), R2.pick(['solid', 'solid', 'hatch', 'cross', 'dots'])); else d += K.pl(T, 1); });
      return o + path(d, stroke('c1', 0.5, 0.75));
    },
    cells(R, P, bx) {
      const w = bx[2] - bx[0], h = bx[3] - bx[1], g = Math.max(R.rand(30, 56), Math.sqrt(w * h / 55)), S = [];
      for (let y = bx[1] - g / 2; y <= bx[3] + g; y += g) for (let x = bx[0] - g / 2; x <= bx[2] + g; x += g) S.push([x + R.rand(-0.4, 0.4) * g, y + R.rand(-0.4, 0.4) * g]);
      let o = '', d = '';
      K.voronoi(S, [bx[0] - g, bx[1] - g, w + 2 * g, h + 2 * g]).forEach(V => { const sty = R.pick(['nested', 'nested', 'double', 'hatch', 'dots', 'blank', 'solid']), role = R.pick(ROLES), sl = R.seedlet(); if (!hits(P, V)) return; if (sty === 'blank') d += K.pl(V, 1); else o += ink(K.mk(sl), V, role, sty); });
      return o + path(d, stroke('c1', 0.6, 0.8));
    },
    guilloche(R, P, bx) {
      const w = bx[2] - bx[0], h = bx[3] - bx[1], horiz = w >= h, L = horiz ? w : h, T = horiz ? h : w, rose = R.ch(0.5) && L / T < 1.7, rib = Math.max(R.ri(1, 2), Math.round(T / R.rand(80, 150))); let o = '';
      if (rose) {
        const cx = bx[0] + w * R.rand(0.3, 0.7), cy = bx[1] + h * R.rand(0.3, 0.7), r0 = Math.min(w, h) * R.rand(0.28, 0.5), m = R.ri(6, 10), pet = R.pick([5, 6, 8, 9, 12]), amp = R.rand(0.18, 0.4); let d = '';
        for (let i = 0; i < m; i++) { const pp = []; for (let k = 0; k <= 144; k++) { const a = k / 144 * TAU, r = r0 * (1 + amp * Math.sin(pet * a + i * TAU / m)); pp.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } d += K.pl(pp, 1); }
        return path(d, stroke('c1', 0.5, 0.8)) + '<circle cx="' + f(cx) + '" cy="' + f(cy) + '" r="' + f(r0 * (1 + amp) + 4) + '" ' + stroke('c2', 1.1) + '/><circle cx="' + f(cx) + '" cy="' + f(cy) + '" r="' + f(r0 * (1 - amp) - 4 > 2 ? r0 * (1 - amp) - 4 : 2) + '" ' + stroke('c2', 0.8) + '/>';
      }
      for (let r = 0; r < rib; r++) {
        const n = R.ri(7, 14), w1 = R.rand(1.5, 5) * TAU / L, w2 = R.rand(0.5, 1.6) * TAU / L, p1 = R.rand(0, TAU), p2 = R.rand(0, TAU), c = T * (r + R.rand(0.3, 0.7)) / rib, A = T / rib * R.rand(0.3, 0.62), dp = TAU / n * R.pick([1, 0.5, 2]), stp = Math.max(4, L / 110); let d = '';
        for (let k = 0; k < n; k++) { const pp = []; for (let t = 0; t <= L + stp; t += stp) { const v = c + A * Math.sin(w1 * t + p1 + k * dp) * (0.7 + 0.3 * Math.sin(w2 * t + p2)); pp.push(horiz ? [bx[0] + t, bx[1] + v] : [bx[0] + v, bx[1] + t]); } d += K.pl(pp); }
        o += path(d, r % 2 ? stroke('c2', 0.6, 0.85) : stroke('c1', 0.55, 0.85));
      }
      return o;
    },
    iso(R, P, bx) {
      const w = bx[2] - bx[0], h = bx[3] - bx[1], s = Math.max(R.rand(15, 28), Math.sqrt(w * h / 170)), wd = 0.866 * s, dens = R.rand(0.45, 0.95); let dT = '', dL = '', dR = '', hL = '';
      for (let j = 0, y = bx[1]; y < bx[3] + s; j++, y += 1.5 * s) for (let x = bx[0] + (j % 2 ? wd : 0); x < bx[2] + wd; x += 2 * wd) {
        if (!R.ch(dens) || !hits(P, [[x - wd, y - s], [x + wd, y - s], [x + wd, y + s], [x - wd, y + s]])) continue;
        const Lf = [[x - wd, y - s / 2], [x, y], [x, y + s], [x - wd, y + s / 2]];
        dT += K.pl([[x, y - s], [x + wd, y - s / 2], [x, y], [x - wd, y - s / 2]], 1); dL += K.pl(Lf, 1); dR += K.pl([[x, y], [x + wd, y - s / 2], [x + wd, y + s / 2], [x, y + s]], 1);
        if (!colour) hL += K.hatchD(Lf, Math.PI / 6, 2.6);
      }
      const edge = path(dT + dL + dR, colour ? 'fill="none" stroke="#fff" stroke-width="0.60"' : stroke('c1', 0.6));
      return colour ? path(dT, fill('c3', 0.6)) + path(dL, fill('c2')) + path(dR, fill('c1')) + edge : path(hL, stroke('c1', 0.5)) + path(dR, 'fill="#000"') + path(dR, 'fill="none" stroke="#fff" stroke-width="0.50"') + path(dT + dL, stroke('c1', 0.6));
    },
    plinths(R, P, bx) {
      const w = bx[2] - bx[0], h = bx[3] - bx[1], alongX = w >= h, L = alongX ? w : h, T = alongX ? h : w, n = R.ri(6, 14), far = R.ch(0.5), sorted = R.ch(0.4), hs2 = []; let o = '';
      for (let i = 0; i < n; i++) hs2.push(R.rand(0.2, 0.95));
      if (sorted) hs2.sort((a, b) => a - b);
      hs2.forEach((u, i) => { const a = L * i / n, b = L / n, t = T * u, r = alongX ? [bx[0] + a, far ? bx[3] - t : bx[1], b, t] : [far ? bx[2] - t : bx[0], bx[1] + a, t, b]; o += ink(R, K.rectP(r), R.pick(ROLES), R.pick(['solid', 'hatch', 'cross', 'dots', 'nested'])); });
      return o;
    }
  };
  const POOL = cma ? ['guilloche', 'guilloche', 'contours', 'contours', 'flow', 'truchet', 'cells', 'facets', 'iso', 'plinths'] : ['facets', 'facets', 'iso', 'plinths', 'plinths', 'truchet', 'cells', 'flow', 'contours', 'guilloche'];
  const gA = H.pick(POOL), gB = H.pick(POOL), two = H.ch(0.6) && gB !== gA, used = {};

  /* one piece: a drawing method, an ink, or bare paper */
  const paint = (R, P) => {
    const u = R.r(), tint = R.ch(0.35), sl = R.seedlet(), role = R.pick(ROLES), bx = K.bbox(P), a = K.area(P);
    if (a < 40) return '';
    const g = a < 2200 ? null : u < (two ? 0.4 : 0.62) ? gA : two && u < 0.72 ? gB : a > 60000 ? gA : null; let inner; /* a large piece always carries a drawing */
    if (g) { used[g] = 1; inner = GEN[g](K.mk(sl), P, bx); }
    else if (u < 0.93 || a < 2200) return ink(K.mk(sl), P, role) + path(K.pl(P, 1), stroke('c1', 0.7, 0.85));
    else inner = '';
    return clip(P, (tint && colour ? path(K.pl(P, 1), 'fill="' + C.t + '"') : '') + inner) + path(K.pl(P, 1), stroke('c1', 0.7, 0.85));
  };
  const paintAll = (R, polys) => polys.map(P => paint(R, P)).join('');

  /* layer 4: accents */
  const tickRun = (x0, y0, x1, y1, nx, ny, g) => { const L = Math.hypot(x1 - x0, y1 - y0), n = Math.floor(L / g); let d = ''; for (let k = 0; k <= n; k++) { const x = x0 + (x1 - x0) * k / n, y = y0 + (y1 - y0) * k / n, l = k % 5 === 0 ? 7 : 3; d += 'M' + f(x) + ' ' + f(y) + 'L' + f(x + nx * l) + ' ' + f(y + ny * l); } return d; };
  const ACC = {
    neatline(R) { const m = R.rand(10, 16), bw = 3, step = R.rand(22, 36); let d = '';
      for (let x = m + bw, i = 0; x < PW - m - bw; x += step, i++) if (i % 2 === 0) { const w = Math.min(step, PW - m - bw - x); d += 'M' + f(x) + ' ' + f(m) + 'h' + f(w) + 'v' + bw + 'h-' + f(w) + 'ZM' + f(x) + ' ' + f(PH - m - bw) + 'h' + f(w) + 'v' + bw + 'h-' + f(w) + 'Z'; }
      for (let y = m + bw, i = 0; y < PH - m - bw; y += step, i++) if (i % 2 === 0) { const h = Math.min(step, PH - m - bw - y); d += 'M' + f(m) + ' ' + f(y) + 'h' + bw + 'v' + f(h) + 'h-' + bw + 'ZM' + f(PW - m - bw) + ' ' + f(y) + 'h' + bw + 'v' + f(h) + 'h-' + bw + 'Z'; }
      return '<rect x="' + f(m) + '" y="' + f(m) + '" width="' + f(PW - 2 * m) + '" height="' + f(PH - 2 * m) + '" ' + stroke('c1', 0.9) + '/><rect x="' + f(m + bw) + '" y="' + f(m + bw) + '" width="' + f(PW - 2 * m - 2 * bw) + '" height="' + f(PH - 2 * m - 2 * bw) + '" ' + stroke('c1', 0.6) + '/>' + path(d, fill('c1')); },
    vernier(R) { const m = R.rand(9, 15), g = R.rand(7, 11);
      return '<rect x="' + f(m) + '" y="' + f(m) + '" width="' + f(PW - 2 * m) + '" height="' + f(PH - 2 * m) + '" ' + stroke('c1', 0.7) + '/>' + path(tickRun(m, m, PW - m, m, 0, 1, g) + tickRun(m, PH - m, PW - m, PH - m, 0, -1, g) + tickRun(m, m, m, PH - m, 1, 0, g) + tickRun(PW - m, m, PW - m, PH - m, -1, 0, g), stroke('c1', 0.55)); },
    compass(R) { const ux = R.rand(80, 515), uy = R.rand(90, 750), ur = R.rand(34, 70), sx = R.pick([62, 533]), sy = R.pick([70, 772]), sr = R.rand(26, 40), cx = cma ? sx : ux, cy = cma ? sy : uy, r = cma ? sr : ur; let d = '';
      for (let i = 0; i < 32; i++) { const a = i / 32 * TAU, r0 = i % 8 === 0 ? r * 0.2 : i % 4 === 0 ? r * 0.55 : r * 0.82; d += 'M' + f(cx + r0 * Math.cos(a)) + ' ' + f(cy + r0 * Math.sin(a)) + 'L' + f(cx + r * 1.08 * Math.cos(a)) + ' ' + f(cy + r * 1.08 * Math.sin(a)); }
      return '<circle cx="' + f(cx) + '" cy="' + f(cy) + '" r="' + f(r * 1.12) + '" fill="#fff"/><circle cx="' + f(cx) + '" cy="' + f(cy) + '" r="' + f(r) + '" ' + stroke('c1', 1) + '/><circle cx="' + f(cx) + '" cy="' + f(cy) + '" r="' + f(r * 0.72) + '" ' + stroke('c2', 0.6) + '/>' + path(d, stroke('c1', 0.6)); },
    crop(R) { const m = R.rand(14, 22), l = R.rand(14, 26); let d = '';
      [[m, m, 1, 1], [PW - m, m, -1, 1], [m, PH - m, 1, -1], [PW - m, PH - m, -1, -1]].forEach(q => { d += 'M' + f(q[0] + q[2] * l) + ' ' + f(q[1]) + 'L' + f(q[0]) + ' ' + f(q[1]) + 'L' + f(q[0]) + ' ' + f(q[1] + q[3] * l) + 'M' + f(q[0] + q[2] * 5) + ' ' + f(q[1] + q[3] * 5) + 'L' + f(q[0] + q[2] * (l * 0.6)) + ' ' + f(q[1] + q[3] * 5) + 'M' + f(q[0] + q[2] * 5) + ' ' + f(q[1] + q[3] * 5) + 'L' + f(q[0] + q[2] * 5) + ' ' + f(q[1] + q[3] * (l * 0.6)); });
      return path(d, stroke('c1', 1)); },
    axes(R) { const ux = R.rand(60, 535), uy = R.rand(60, 780), sx = R.pick([21, 574]), sy = R.pick([168.5, 567]), g = R.rand(9, 14), x = cma ? sx : ux, y = cma ? sy : uy;
      return path('M' + f(x) + ' 0L' + f(x) + ' ' + PH + 'M0 ' + f(y) + 'L' + PW + ' ' + f(y), stroke('c2', 1.2)) + path(tickRun(0, y, PW, y, 0, cma && y > 400 ? 1 : -1, g) + tickRun(x, 0, x, PH, cma && x > 300 ? 1 : -1, 0, g), stroke('c1', 0.5)) + '<circle cx="' + f(x) + '" cy="' + f(y) + '" r="4" ' + fill('c2') + '/>'; }
  };

  let art = '', lay;
  if (!cma) {
    /* Project report: the whole page is divided; the title sits on its own white card over the art */
    const base = H.pick(['golden', 'golden', 'bands', 'diagonal', 'diagonal', 'radial', 'radial', 'whole']), bs = H.seedlet(), over = H.pick(['none', 'none', 'none', 'plates', 'frame']), os = H.seedlet(), paper = H.ch(0.4);
    if (paper && colour) art += '<rect width="' + PW + '" height="' + PH + '" fill="' + C.t + '" fill-opacity="0.6"/>';
    const R = K.mk(bs), polys = PART[base](R, [0, 0, PW, PH]);
    if (polys.length === 1) { used[gA] = 1; art += clip(polys[0], GEN[gA](K.mk(R.seedlet()), polys[0], K.bbox(polys[0]))); } else art += paintAll(R, polys);
    if (over !== 'none') { const R2 = K.mk(os), ps = over === 'plates' ? plates(R2) : frameP(R2); art += ps.map(P => path(K.pl(P, 1), 'fill="#fff"')).join('') + paintAll(R2, ps); }
    lay = base + (over !== 'none' ? ' + ' + over : '');
  } else {
    /* CMA data: only the bands, margins and corners outside the title area (x 40 to 555, y 175 to 560) are drawn on */
    const hT = H.rand(105, 162), hB = H.rand(125, 262), wM = H.rand(24, 36), sC = H.rand(120, 160), sD = H.rand(150, 250);
    const T = [0, 0, PW, hT], Bt = [0, PH - hB, PW, hB], comp = H.pick(['top and bottom', 'top and bottom', 'top and bottom', 'top band', 'bottom band', 'side margins', 'full frame', 'opposite corners', 'opposite corners', 'four corners', 'bottom band and margins']);
    const rects = {
      'top and bottom': [T, Bt], 'top band': [T], 'bottom band': [Bt], 'side margins': [[0, 0, wM, PH], [PW - wM, 0, wM, PH]],
      'full frame': [[0, 0, PW, hT * 0.6], [0, PH - hB * 0.55, PW, hB * 0.55], [0, hT * 0.6, wM, PH - hT * 0.6 - hB * 0.55], [PW - wM, hT * 0.6, wM, PH - hT * 0.6 - hB * 0.55]],
      'opposite corners': H.ch(0.5) ? [[0, 0, sC, sC], [PW - sD, PH - sD, sD, sD]] : [[PW - sC, 0, sC, sC], [0, PH - sD, sD, sD]],
      'four corners': [[0, 0, sC, sC], [PW - sC, 0, sC, sC], [0, PH - sD, sD, sD], [PW - sD, PH - sD, sD, sD]],
      'bottom band and margins': [Bt, [0, 0, wM, PH - hB], [PW - wM, 0, wM, PH - hB]]
    }[comp];
    const wm = H.ch(0.3), ws = H.seedlet(), mirror = H.ch(0.5), ms = H.seedlet(), pk = H.pick(['whole', 'whole', 'golden', 'bands', 'diagonal', 'radial']);
    if (wm) { const R = K.mk(ws), r0 = R.rand(110, 150), cy = R.rand(350, 420), pet = R.pick([6, 8, 9, 12]), m = R.ri(4, 6); let d = '';
      for (let i = 0; i < m; i++) { const pp = []; for (let k = 0; k <= 120; k++) { const a = k / 120 * TAU, r = r0 * (1 + 0.22 * Math.sin(pet * a + i * TAU / m)); pp.push([297.5 + r * Math.cos(a), cy + r * Math.sin(a)]); } d += K.pl(pp, 1); }
      art += '<path d="' + d + '" fill="none" stroke="' + (colour ? C.c2 : '#000') + '" stroke-width="0.40" stroke-opacity="' + (colour ? '0.10' : '0.09') + '"/>'; }
    rects.forEach((b, i) => {
      const own = H.seedlet(), kind = H.pick(['whole', 'whole', 'golden', 'bands', 'diagonal', 'radial']), e1 = H.ch(0.8), e2 = H.ch(0.5), R = K.mk(mirror ? ms : own), polys = PART[mirror ? pk : kind](R, b);
      if (polys.length === 1) { used[gA] = 1; art += clip(polys[0], (R.ch(0.4) && colour ? path(K.pl(polys[0], 1), 'fill="' + C.t + '"') : '') + GEN[gA](K.mk(R.seedlet()), polys[0], K.bbox(polys[0]))); } else art += paintAll(R, polys);
      /* rules on the inner edge of a band */
      const inner = b[2] >= PW ? (b[1] === 0 ? [[0, b[3]], [PW, b[3]], 0, 1] : [[0, b[1]], [PW, b[1]], 0, -1]) : b[3] > 400 ? (b[0] === 0 ? [[b[2], b[1]], [b[2], b[1] + b[3]], 1, 0] : [[b[0], b[1]], [b[0], b[1] + b[3]], -1, 0]) : null;
      if (inner) { const a = inner[0], c = inner[1], ox = inner[2], oy = inner[3];
        if (e1) art += path('M' + f(a[0]) + ' ' + f(a[1]) + 'L' + f(c[0]) + ' ' + f(c[1]), stroke('c1', 1.4));
        if (e2) art += path('M' + f(a[0] + ox * 3.4) + ' ' + f(a[1] + oy * 3.4) + 'L' + f(c[0] + ox * 3.4) + ' ' + f(c[1] + oy * 3.4), stroke('c2', 0.6)); }
      else art += path(K.pl(K.rectP(b), 1), stroke('c1', 1.2));
    });
    lay = comp + (wm ? ' + watermark' : '');
  }
  const a1 = H.pick(['neatline', 'vernier', 'compass', 'crop', 'axes', 'none']), a2 = H.pick(['neatline', 'vernier', 'compass', 'crop', 'axes']), both = H.ch(0.35), as1 = H.seedlet(), as2 = H.seedlet(), acc = [];
  if (a1 !== 'none') { art += ACC[a1](K.mk(as1)); acc.push(a1); }
  if (both && a2 !== a1 && !((a1 === 'neatline' && a2 === 'vernier') || (a1 === 'vernier' && a2 === 'neatline'))) { art += ACC[a2](K.mk(as2)); acc.push(a2); }
  if (info) info.desc = Object.keys(used).join(' + ') + ' · ' + lay + ' · ' + har + (acc.length ? ' · ' + acc.join(' + ') : '');
  return '<svg class="cvart" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 595 842" preserveAspectRatio="none" aria-hidden="true"><defs>' + defs + '<clipPath id="pg' + uid + '"><rect width="595" height="842"/></clipPath></defs><g clip-path="url(#pg' + uid + ')">' + art + '</g></svg>';
}
/* Project report: full page, art runs behind the white title card. CMA data: the title area stays clear. */
function coverEngineProjectReport(seed, colour, info) { return coverEngineCore(seed, colour, info, false); }
function coverEngineCMA(seed, colour, info) { return coverEngineCore(seed, colour, info, true); }
