/* Fin Desk: sector engine (Project report and CMA data only).
   Reads the activity with compromise (lib/compromise.min.js) and Fuse (lib/fuse.min.js), places it in a sector profile from
   js/sector_db.js, reads the unit's own projected figures against that profile, and words five report sections from a seeded
   Tracery-style grammar. Rules kept: no figure is assumed (the bands are indicative and never printed),
   no rupee cap or rate or calendar year is stored, no tax is computed, the report never names a committee or an institute, and the
   wording only reads figures from the frozen copy it is given; it never changes the client or the years.
   Public: SECTOR.resolve(c), SECTOR.draft(c, ctx), SECTOR.nayak(rev), SECTOR.tandon(a), SECTOR.days(a), SECTOR.profile(id). */
const SECTOR = (() => {
  const STOP = /^(a|an|the|of|and|or|for|in|on|at|to|with|by|from|unit|units|business|firm|company|concern|work|works|shop|shops|service|services|general|small|new|proposed|proposing|set|up|running|engaged|doing|related|allied|all|kind|type|various|other|others|etc|and\/or)$/;
  const GENERIC_HEAD = /^(unit|units|business|firm|concern|company|enterprise|enterprises)$/;
  const nl = () => (typeof nlp === 'function' ? nlp : null);
  const cache = new Map();
  const hash = s => { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return (h ^ (h >>> 15)) >>> 0; };
  const rng = seed => { let q = (seed >>> 0) || 1; return () => { q = (q + 0x6D2B79F5) >>> 0; let t = q; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const an = w => (/^(?:[aeio]|u(?!ni|se|su)|hour|honest)/i.test(w) ? 'an ' : 'a ') + w;
  const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  const lowerFirst = s => s && !/^[A-Z]{2}/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s;
  const join = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + (a.some(x => / and /.test(x)) ? (a.length > 2 ? ', and ' : ' as well as ') : ' and ') + a[a.length - 1];
  const pl = w => { const n = nl(); if (n) { try { const t = n(w).nouns().toPlural().text(); if (t) return t; } catch (e) { } } return /(s|x|ch|sh)$/.test(w) ? w + 'es' : /[^aeiou]y$/.test(w) ? w.slice(0, -1) + 'ies' : w + 's'; };
  const past = w => { const n = nl(); if (n) { try { const t = n('they ' + w).verbs().toPastTense().text().replace(/^they\s+/i, ''); if (t) return t; } catch (e) { } } return /e$/.test(w) ? w + 'd' : w + 'ed'; };
  const fmtN = x => (typeof inr === 'function' ? inr(x) : String(Math.round(x)));

  /* ---- sector profiles and taxonomy ---- */
  const ARCH = () => (typeof SEC_ARCH !== 'undefined' ? SEC_ARCH : []);
  const profile = id => ARCH().find(a => a.id === id) || null;
  const secOf = div => { const d = +div, S = (typeof SEC_TAX !== 'undefined' ? SEC_TAX.isicSec : []).find(s => d >= s[2] && d <= s[3]); return S ? { sec: S[0], secName: S[1] } : { sec: '', secName: '' }; };

  /* ---- reading the activity: compromise tags every word; stop words and filler are dropped; the user's own noun phrase is kept ---- */
  function tokens(text) {
    const t = String(text || '').toLowerCase().replace(/[&/+]/g, ' and ').replace(/[^a-z0-9\s-]/g, ' ').replace(/\s+/g, ' ').trim(); if (!t) return { toks: [], lemmas: [], phrase: '' };
    if (cache.has(t)) return cache.get(t);
    const n = nl(); let terms = [];
    if (n) { try { terms = n(t).terms().json().map(x => { const w = x.terms[0]; return { w: w.normal || w.text, tags: w.tags || [] }; }); } catch (e) { terms = []; } }
    if (!terms.length) terms = t.split(' ').map(w => ({ w, tags: [] }));
    const keep = terms.filter(x => x.w && !STOP.test(x.w) && !x.tags.some(g => /Determiner|Preposition|Conjunction|Pronoun/.test(g)));
    const lem = keep.map(x => { const w = x.w; if (!n || /-/.test(w)) return w; try { const s = x.tags.includes('Plural') ? n(w).nouns().toSingular().text() : (x.tags.includes('Gerund') ? n(w).verbs().toInfinitive().text() : w); return (s || w).toLowerCase(); } catch (e) { return w; } });
    /* the user's noun phrase: the longest run of nouns / adjectives, without a generic head word at the end */
    let best = [], cur = [];
    terms.forEach(x => { const ok = x.w && !STOP.test(x.w) && (x.tags.some(g => /Noun|Adjective|Acronym|Singular|Plural|Gerund/.test(g)) || !x.tags.length); if (ok) cur.push(x.w); else { if (cur.length > best.length) best = cur; cur = []; } });
    if (cur.length > best.length) best = cur;
    const words = t.split(' '); while (words.length > 1 && GENERIC_HEAD.test(words[words.length - 1])) words.pop(); while (best.length > 1 && GENERIC_HEAD.test(best[best.length - 1])) best = best.slice(0, -1);
    /* a short activity is kept whole, in the user's own words; a long one is cut to its main noun phrase */
    const out = { toks: keep.map(x => x.w), lemmas: lem, phrase: words.length <= 7 ? words.join(' ') : best.join(' ') }; cache.set(t, out); return out;
  }

  /* ---- placing the activity: exact keyword hits first, then Fuse over the keywords and the ISIC / NAICS names ---- */
  let FZ = null;
  function index() {
    if (FZ) return FZ; const rows = [];
    ARCH().forEach(a => { a.kw.split('|').forEach(k => rows.push({ id: a.id, t: k.trim(), kind: 'kw' })); rows.push({ id: a.id, t: a.n, kind: 'kw' }); });
    const T = typeof SEC_TAX !== 'undefined' ? SEC_TAX : null;
    if (T) { const dv2a = {}; ARCH().forEach(a => a.dv.forEach(d => { dv2a[d] = a.id; })); Object.keys(T.isicDiv).forEach(d => { if (dv2a[d]) rows.push({ id: dv2a[d], t: T.isicDiv[d].toLowerCase(), kind: 'isic', div: d }); }); }
    FZ = { rows, fuse: typeof Fuse !== 'undefined' ? new Fuse(rows, { keys: ['t'], threshold: 0.34, includeScore: true, ignoreLocation: true, minMatchCharLength: 3 }) : null }; return FZ;
  }
  function naicsOf(words) {
    const T = typeof SEC_TAX !== 'undefined' ? SEC_TAX : null, ws = words.filter(w => w.length > 3); if (!T || !ws.length) return [];
    const sc = T.naics.map(r => { const nm = r[1].toLowerCase(); let s = 0; ws.forEach(w => { if (nm.indexOf(w) >= 0) s += 1 + w.length / 20; }); return [s, r]; }).filter(x => x[0] > 0).sort((a, b) => b[0] - a[0]).slice(0, 2);
    return sc.map(x => ({ code: x[1][0], name: x[1][1] }));
  }
  function resolve(c) {
    const d = (c && c.dpr) || {}, act = String((c && c.activity) || ''), nm = String((c && c.name) || '');
    const A = tokens(act), N = tokens(nm); const ov = d.secOv && profile(d.secOv);
    const score = new Map(); const add = (id, s, why) => { const o = score.get(id) || { s: 0, why: [] }; o.s += s; if (why) o.why.push(why); score.set(id, o); };
    const text = ' ' + A.toks.join(' ') + ' ', ltext = ' ' + A.lemmas.join(' ') + ' ', ntext = ' ' + N.toks.join(' ') + ' ';
    let actHit = false;
    ARCH().forEach(a => a.kw.split('|').forEach(k => { k = k.trim(); if (k.length < 3) return; const w = k.split(' ').length, hit = (tx, m) => { if (tx.indexOf(' ' + k + ' ') >= 0 || tx.indexOf(' ' + k + 's ') >= 0) { add(a.id, m * (2 + w) + k.length / 10, k); if (m === 3) actHit = true; } else if (w === 1 && tx.indexOf(k) >= 0 && k.length > 4) { add(a.id, m * 1.2, k); if (m === 3) actHit = true; } }; hit(text, 3); hit(ltext, 3); hit(ntext, 0.7); }));
    /* the line of work named in the activity (js/sector_text.js) places it when no keyword of a sector does */
    if (!actHit && typeof SEC_SUB !== 'undefined' && act) SEC_SUB.forEach(x => { if (x.ar[0] !== 'whole' && x.ar[0] !== 'retail' && x.re.test(act)) { x.ar.forEach(a => add(a, 9, x.n)); actHit = true; } });
    if (/\b(gold|jewel\w*) loans?\b|\bpawn/i.test(act)) add('fin', 30, 'mode'); if (/\b(cnc|vmc|lathe|machine shop|machining)\b/i.test(act)) add('engg', 30, 'mode'); if (/\b(cable tv|broadband|internet service)/i.test(act)) add('ict', 30, 'mode'); if (/\b(tent house|shamiana|pandal)/i.test(act)) { add('realty', 30, 'mode'); actHit = true; }
    if (/\btea (stall|shop)\b|\b(ice ?cream|milk|juice|tea|coffee) parlour\b/i.test(act)) add('hotel', 45, 'mode'); if (/\bsales\b/i.test(act) && !/manufact|making|process|mill|produc|grow|farm/i.test(act)) add('retail', 20, 'mode');
    const I = index(); const q = (A.toks.length ? A.toks : N.toks);
    if (I.fuse && q.length) { q.filter(w => w.length > 3).forEach(w => I.fuse.search(w).slice(0, 5).forEach(r => add(r.item.id, (1 - r.score) * 1.5, r.item.t))); if (q.length > 1) I.fuse.search(q.join(' ')).slice(0, 4).forEach(r => add(r.item.id, (1 - r.score) * 4, r.item.t)); }
    { const hd = A.toks[A.toks.length - 1]; if (hd && hd.length > 3) ARCH().forEach(a => { if (a.kw.split('|').some(k => k.trim() === hd || k.trim() + 's' === hd)) add(a.id, 4, 'head'); }); }
    /* how the goods are sold decides between the two trading profiles, whatever the goods are */
    const rawT = (' ' + String(act).toLowerCase().replace(/[^a-z0-9 ]+/g, ' ') + ' '), isRetail = / (retail|retailer|shop|shops|store|stores|showroom|supermarket|outlet|vendor|stall) /.test(rawT + text + ltext) && !/\b(machine|fabrication|job|body|repair|barber|tailor\w*|welding|xerox) shop/i.test(act);
    if (isRetail) add('retail', 45, 'mode'); const svc = /\b(security|detective|insurance|travels?|tours?|advertis\w*|marketing|event|placement|recruit\w*|man ?power|staffing|courier|real estate|property|house ?keeping|collection)\b[^,;]{0,20}\bagenc/i.exec(act);
    if (svc) { const w = svc[1].toLowerCase(), to = /insur|collection/.test(w) ? 'fin' : /travel|tour/.test(w) ? 'personal' : /courier/.test(w) ? 'logi' : /estate|property/.test(w) ? 'realty' : /marketing/.test(w) && /digital|online|seo|social/i.test(act) ? 'ict' : 'prof'; add(to, 30, 'mode'); actHit = true; }
    if ((/ (wholesale|wholesaler|distributor|distribution|stockist|merchant|trading|trader) /.test(text + ltext) || (/ agency /.test(text + ltext) && !svc) || (/\bdealers?\b/i.test(act) && !/scrap|manufactur/i.test(act))) && !isRetail) add('whole', 30, 'mode');
    const nat = (() => { try { return natureOf(c); } catch (e) { return ''; } })(); if (nat) ARCH().forEach(a => { if (score.has(a.id) && a.nat === nat) add(a.id, 1.2); });
    const ranked = [...score.entries()].sort((x, y) => y[1].s - x[1].s); let top = ov || (ranked[0] && profile(ranked[0][0]));
    const conf = ov ? 1 : ranked.length ? Math.min(1, ranked[0][1].s / 12) : 0;
    if (!top) { const nat2 = nat === 'T' ? 'whole' : nat === 'A' ? 'assoc' : nat === 'M' ? 'metal' : 'prof'; top = profile(nat2) || ARCH()[0]; }
    const dv = (top.dv && top.dv[0]) || '', T = typeof SEC_TAX !== 'undefined' ? SEC_TAX : null, S = secOf(dv);
    const phrase = A.phrase || (act.trim().toLowerCase()) || top.n;
    const lines = (T && dv ? [{ div: dv, name: T.isicDiv[dv] || '' }] : []);
    return { arch: top, id: top.id, name: top.n, nat: top.nat, isic: { sec: S.sec, secName: S.secName, divs: top.dv.map(x => ({ div: x, name: T ? T.isicDiv[x] || '' : '' })) }, naics: naicsOf(A.lemmas.concat(A.toks)), phrase, conf, weak: !ov && (conf < 0.35 || !A.toks.length || (!actHit && !isRetail)), picked: !!ov, alts: ranked.filter(x => x[0] !== top.id).slice(0, 3).map(x => { const p = profile(x[0]); return { id: p.id, name: p.n }; }), lines };
  }

  /* ---- working capital helpers: the same arithmetic the CMA data uses, with the two yardsticks named for the screen only ---- */
  const nayak = rev => ({ need: 0.25 * rev, margin: 0.05 * rev, bank: 0.20 * rev }); /* turnover method: need 25%, own margin 5%, bank finance 20% of turnover */
  const tandon = a => { const gap = a.ca - (a.creditors + a.otherCL + a.cmNext), nwc = a.ca - a.cl - a.cmNext; return { gap, m1: Math.max(0, 0.75 * gap), m2: Math.max(0, Math.min(gap - 0.25 * a.ca, gap - nwc)) }; }; /* method I: 75% of the gap; method II: gap less 25% of current assets, and never above the gap less actual net working capital */
  const days = a => ({ stock: a.stock > 0 && (a.openStock + a.purchases + a.direct - a.closeStock) > 0 ? a.stock / (a.openStock + a.purchases + a.direct - a.closeStock) * 365 : (a.stock > 0 && a.revenue > 0 ? a.stock / a.revenue * 365 : 0), rec: a.revenue > 0 ? a.debtors / a.revenue * 365 : 0, pay: a.purchases > 0 ? a.creditors / a.purchases * 365 : 0 });
  const band = (v, lo, hi) => (v == null || !isFinite(v) ? 'na' : v < lo - 0.5 ? 'below' : v > hi + 0.5 ? 'above' : 'within');

  /* ---- grammar: #sym# expands; #sym.a# / .cap / .pl / .past; {key} from the client ---- */
  function expand(rule, scope, R, depth) {
    depth = depth || 0; if (depth > 12) return '';
    return String(rule).replace(/#([a-z0-9_]+)((?:\.[a-z]+)*)#/gi, (m, sym, mods) => {
      let v = scope[sym]; if (v == null) { const g = SEC_GRAM[sym] || SEC_LEX[sym]; if (!g) return ''; v = g[Math.floor(R() * g.length)]; }
      if (Array.isArray(v)) v = v[Math.floor(R() * v.length)];
      v = expand(v, scope, R, depth + 1);
      (mods || '').split('.').filter(Boolean).forEach(f => { if (f === 'a') v = an(v); else if (f === 'cap') v = cap(v); else if (f === 'pl') v = pl(v); else if (f === 'past') v = past(v); else if (f === 'lc') v = lowerFirst(v); });
      return v;
    }).replace(/\{([a-z]+)\}/g, (m, k) => (scope['$' + k] != null ? scope['$' + k] : m)).replace(/\s+([,.;])/g, '$1').replace(/\s{2,}/g, ' ');
  }
  /* one deterministic stream per (client wording seed, sector, section): the report stays the same across PDF and Excel, and the
     Regenerate wording button, which changes the wording seed, gives a new set of sentences */
  const stream = (seed, id, key) => rng(hash(seed + '|' + id + '|' + key));
  const pick = (R, a) => a[Math.floor(R() * a.length)];

  /* ---- the five sections ---- */
  /* second layer (js/sector_text.js): the line of work named in the activity, the registrations with their law, and more wording */
  const subOf = (c, id) => { const t = String((c && c.activity) || ''); return typeof SEC_SUB === 'undefined' || !t ? [] : SEC_SUB.filter(x => x.ar.indexOf(id) >= 0 && x.re.test(t)); };
  function laws(c, rs) {
    const res = rs || resolve(c), t = String((c && c.activity) || ''); if (typeof SEC_LAW === 'undefined' || (res.weak && !subOf(c, res.id).length)) return [];
    return SEC_LAW.filter(x => x.ar.indexOf(res.id) >= 0 && (!x.re || x.re.test(t)) && !(x.not && x.not.test(t))).map(x => x.t);
  }
  const some = (R, a, n) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)), x = b[i]; b[i] = b[j]; b[j] = x; } return b.slice(0, n); };
  const FR = {
    dem: ['Demand in this line rests on {x}.', 'What brings business to a unit of this kind is mainly {x}.', 'The main sources of demand in this field are {x}.', 'Sales in this field are usually supported by {x}.', 'The need for such work comes chiefly from {x}.', 'Behind the demand in this field are {x}.'],
    site: ['Premises for this kind of work call for {x}.', 'In choosing or laying out the premises, what matters most in this field is {x}.', 'The place of work should offer {x}.', 'A suitable location for this work has {x}.', 'The usual needs of the premises in this field are {x}.', 'Work of this kind is best done where there is {x}.'],
    site2: ['It also helps to have {x}.', 'Next in importance come {x}.', 'Other points to look at are {x}.', 'Among the other needs are {x}.'],
    qual: ['Good practice in this field covers {x}.', 'Quality and safety in this work depend on {x}.', 'The standard of work is kept up by {x}.', 'Customers and inspecting officers look for {x}.', 'The practices that count most here are {x}.', 'Sound working in this field rests on {x}.'],
    ck: ['In {s}, the points to be checked most closely are {x}.', 'For {s} in particular, attention goes to {x}.', 'The checks that matter most in {s} are {x}.', 'Regular checks in {s} cover {x}.'],
    ctl: ['The records that tell the most about a unit of this kind are those of {x}.', 'Control over this work comes from regular records of {x}.', 'Month by month, the figures worth watching are {x}.', 'A simple register for each of these keeps the work under control: {x}.', 'The working of the unit can be followed through records of {x}.', 'For the owner and the bank alike, the useful records are {x}.'],
    ctl2: ['Reading them together with the stock and dues statement shows early where money is getting held up.', 'Kept up to date, they support the statements given to the bank.', 'They also make it easier to compare actual results with the projections in this report.', 'Any large change from one month to the next can then be looked into at once.', 'They show in good time whether the unit is keeping to the projections.']
  };
  const say = (R, k, x, s) => pick(R, FR[k].filter(y => k !== 'qual' || !/^Customers/.test(y) || s !== 'assoc')).replace('{s}', s || '').replace('{x}', () => join(x));

  function draft(c, ctx) {
    const res = resolve(c), sp = res.id === 'edu' && typeof SEC_SPLIT !== 'undefined' ? SEC_SPLIT[SEC_HEALTH.test(String(c.activity || '')) ? 'health' : 'school'] : null, P0 = sp ? Object.assign({}, res.arch, sp) : res.arch, subs = subOf(c, P0.id), uni = k => subs.reduce((a, x) => a.concat(x[k].filter(y => a.indexOf(y) < 0)), []);
    const P = subs.length ? Object.assign({}, P0, { in: uni('in'), cx: uni('cx'), pr: subs.length === 1 ? subs[0].pr : P0.pr }) : P0, X = res.weak && !subs.length ? null /* activity not understood: say less, never guess */ : (sp && sp.tx) || (typeof SEC_TXT !== 'undefined' && SEC_TXT[P0.id]) || null, A = ctx.A, a1 = A[Math.min(1, A.length - 1)], aL = A[A.length - 1], seed = ctx.seed != null ? ctx.seed : 1, nw = !!ctx.nw;
    const nm = c.name || 'The unit'; let act = ''; try { act = typeof actPhrase === 'function' ? actPhrase(c.activity || P.n, nw) : 'engaged in the business of ' + res.phrase; } catch (e) { act = 'engaged in the business of ' + res.phrase; }
    const base = { ind: P.n, cycle_a: String(P.cy).replace('defensive', 'steady').replace('cyclical', 'tied to the business cycle'), seas_c: cap(P.se) + '.', seas_s: P.se + '.', seas_l: P.se, $nm: nm, $act: act, $phr: subs.length === 1 && P0.nat !== 'T' ? subs[0].n : res.phrase };
    if (P0.id === 'assoc') Object.assign(base, { $act: 'formed to look after the common interests of its members', infl: 'Its income comes from its members, so the work depends on dues being paid on time.', pr3: 'The services are planned around the needs of the members and the budget they approve.' });
    const mk = key => { const R = stream(seed, P.id, key), o = Object.assign({}, base); const rest = (L, k) => some(R, L.slice(1), 1)[0] || L[0], the = x => /^(the|a|an) /.test(x) ? x : 'the ' + x; /* the first of each list is the main one, so it is always named */
      o.inp1 = P.in[0]; o.inp2 = rest(P.in); o.cpx1 = the(P.cx[0]); o.cpx2 = the(rest(P.cx)); o.steps = join(P.pr); return { R, o }; };
    const out = { res, verify: [] };
    /* 2. industry structure, demand drivers, macro elasticity */
    { const { R, o } = mk('ind'); out.secInd = expand(pick(R, SEC_GRAM.secInd), o, R); if (X) { const r2 = stream(seed, P.id, 'dem'); out.secInd += ' ' + (P0.id === 'assoc' ? 'The work of the association rests on ' + join(some(r2, X.dem, 3)) + '.' : say(r2, 'dem', some(r2, X.dem, 3))); } }
    /* 3. process, delivery and capacity, with the clearances usual in the field */
    { const { R, o } = mk('proc'); let t = expand(pick(R, SEC_GRAM.secProc), o, R); const cl = P.cl.slice(0, 4);
      if (!laws(c, res).length) t += ' ' + pick(R, ['Registrations and clearances usually needed in this field include ', 'In this field the registrations and clearances commonly looked for are ', 'The permissions that normally go with this kind of work are ']) + join(cl) + '; the list under statutory registrations shows those that apply to this unit.'; out.secProc = t; }
    /* premises; quality and safety; records: what the field calls for, never a claim about the unit */
    if (X) {
      { const R = stream(seed, P.id, 'site'), a = some(R, X.site, 5); out.secSite = say(R, 'site', a.slice(0, 3)) + ' ' + say(R, 'site2', a.slice(3, 5)); }
      { const R = stream(seed, P.id, 'qual'); out.secQual = say(R, 'qual', some(R, X.qual, 3), P0.id) + (subs.length && subs.length < 3 ? ' ' + subs.map(x => say(R, 'ck', some(R, x.ck, 3), x.n)).join(' ') : ''); }
      { const R = stream(seed, P.id, 'ctl'); out.secCtl = say(R, 'ctl', some(R, X.ctl, 3)) + ' ' + pick(R, FR.ctl2); }
    }
    /* 4. working capital cycle and finance tested by the two yardsticks */
    const dy = a1 ? days(a1) : { stock: 0, rec: 0, pay: 0 }; const stockLo = P.rm[0] + P.wip[0] + P.fg[0], stockHi = P.rm[1] + P.wip[1] + P.fg[1];
    const fl = { stock: band(dy.stock, stockLo, stockHi), rec: band(dy.rec, P.rec[0], P.rec[1]), pay: band(dy.pay, P.pay[0], P.pay[1]) };
    { const { R, o } = mk('wc'); const s = [expand('#wcOpen#', o, R)];
      const W = { stock: ['stock is held for about {d} days', 'goods stay in stock for about {d} days', 'the stock cycle is about {d} days'], rec: ['customers take about {d} days to pay', 'receivables are collected in about {d} days', 'credit given to customers runs to about {d} days'], pay: ['suppliers are paid in about {d} days', 'credit taken from suppliers is about {d} days', 'payables are settled in about {d} days'] };
      const Q = { above: ['longer than is usual for this field', 'above the usual range for this field', 'on the long side for this field'], below: ['shorter than is usual for this field', 'below the usual range for this field', 'on the short side for this field'], within: ['within the usual range for this field', 'in line with the usual pattern for this field', 'close to what is usual in this field'] };
      const L = [['stock', P.nat !== 'S' && stockHi > 0, 'stock'], ['rec', P.rec[1] > 0, 'customers'], ['pay', P.pay[1] > 0 && a1 && a1.purchases > 0, 'suppliers']].filter(x => x[1] && fl[x[0]] !== 'na' && dy[x[0]]);
      const parts = []; if (L.length > 1 && L.every(x => fl[x[0]] === fl[L[0][0]])) parts.push(cap(join(L.map(x => ({ stock: 'stock is held for about ' + Math.round(dy.stock) + ' days', rec: 'customers pay in about ' + Math.round(dy.rec) + ' days', pay: 'suppliers are paid in about ' + Math.round(dy.pay) + ' days' })[x[0]]))) + '; each is ' + pick(R, Q[fl[L[0][0]]]));
      else L.forEach(x => parts.push(cap(pick(R, W[x[0]]).replace('{d}', Math.round(dy[x[0]]))) + ', ' + pick(R, Q[fl[x[0]]])));
      if (parts.length) s.push(parts.join('. ') + '.' + (fl.rec === 'above' ? ' ' + pick(R, ['The ageing of dues will be shown to the bank to support this.', 'A list of dues by age will be given to the bank along with the stock and book-debt statement.']) : '') + (fl.stock === 'above' ? ' ' + pick(R, ['Stock will be reported to the bank each month so that slow-moving items can be seen early.', 'Monthly stock statements will let the bank see which items are slow-moving.']) : ''));
      if (a1 && a1.ca > 0 && a1.revenue > 0) { const T = tandon(a1), N = nayak(a1.revenue), lim = ctx.m && ctx.m.wcl > 0 ? ctx.m.wcl : a1.od || 0; s.push(expand('#wcMethod#', o, R) + ' For ' + a1.label + ' the turnover method gives eligible finance of ₹ ' + fmtN(N.bank) + (T.m2 > 0 ? ' and the second method of lending gives ₹ ' + fmtN(T.m2) : ' while the second method of lending shows no need for bank finance, as long-term funds already meet the working capital gap') + (lim > 0 ? ', against ' + (ctx.m && ctx.m.wcl > 0 ? 'a limit sought' : 'working capital borrowings') + ' of ₹ ' + fmtN(lim) + (lim <= Math.max(N.bank, T.m2) + 0.5 ? ', which is within the higher of the two' + (T.m2 > 0 ? '.' : ' (the turnover method).') : ', which is above ' + (T.m2 > 0 ? 'both' : 'the turnover method') + '; the limit or the margin needs a second look.') : '.')); }
      out.secWC = s.join(' '); }
    /* 5. ratios read against the field: no band is printed, only where the unit stands against it */
    { const { R, o } = mk('ratio'); const s = [], bm = ctx.bm || {}, ds = ctx.ds || {}, ebit = a => a && a.revenue > 0 ? (a.np + a.dep + (a.intTL || 0) + (a.intOD || 0) + (a.partnerPay || 0)) / a.revenue * 100 : null, gm = a => a && a.revenue > 0 ? a.gp / a.revenue * 100 : null;
      const g1 = gm(a1), e1 = ebit(a1), gF = band(g1, P.gm[0], P.gm[1]), eF = band(e1, P.em[0], P.em[1]);
      const lvl = { above: ['above the range usual for this field', 'higher than is usual in this field'], below: ['below the range usual for this field', 'lower than is usual in this field'], within: ['within the range usual for this field', 'in line with what is usual in this field'] };
      if (P.gm[1] > 0 && gF !== 'na') s.push('The gross margin of ' + pc(g1) + ' in ' + a1.label + ' is ' + pick(R, lvl[gF]) + (gF === 'above' ? ', which is explained by the unit\'s own cost structure and will be supported with the margin on its main lines.' : gF === 'below' ? ', so the unit will need to hold its selling rates and watch purchase costs closely.' : '.'));
      if (P.em[1] > 0 && eF !== 'na') s.push(cap(pick(R, ['the operating margin', 'the margin before interest, depreciation and partners\' payments', 'the cash margin of the business'])) + ' works out to ' + pc(e1) + ', ' + pick(R, lvl[eF]) + '.');
      if (ds.rows && ds.rows.length) { const fD = band(ds.min, P.dscr - 0.0001, 99), strong = ds.min >= P.dscr; s.push(pick(R, ['The debt service cover is ', 'Cover for the instalments is ']) + (strong ? pick(R, ['comfortable', 'sound', 'adequate']) + ' even in its weakest year (' + x2(ds.min) + ')' : pick(R, ['thinner than is usual in its weakest year (' + x2(ds.min) + ')', 'on the tight side in its weakest year (' + x2(ds.min) + ')'])) + (strong ? '.' : ', and ' + pick(R, SEC_LEX.watch) + '; the moratorium and the build-up of utilisation help in the early years.')); }
      if (bm.minCR != null) s.push('The current ratio, at its lowest ' + x2(bm.minCR) + ', is ' + (bm.minCR >= P.cr ? pick(R, ['comfortable for a unit of this kind', 'adequate for this field']) : pick(R, ['below what banks usually look for in this field', 'on the low side for this field'])) + '.');
      if (bm.maxTol != null) { const hi = bm.maxTol > P.tol, un = a1 && a1.unsecured > 0; s.push('Outside liabilities stand at ' + x2(bm.maxTol) + ' times net worth at their highest' + (hi ? ', which is above what is usual for this field' + (un ? '; part of this is money from the ' + (ctx.who || 'promoter') + ' and others that is left in the business for the long term, and it will be kept there during the currency of the loan' : '; it is expected to come down as profits are kept in the business') + '.' : ', which is within what is usual for this field.')); }
      out.secRatio = s.join(' '); }
    /* 6. risk and mitigant matrix: the field's own pairs, then those the unit's figures call for */
    { const R = stream(seed, P.id, 'mx'), rows = P.rk.slice(0, 2).map(x => [cap(x[0]), cap(x[1])]), more = P.rk.slice(2).concat(X ? X.rk : []).map(x => [cap(x[0]), cap(x[1])]);
      if (fl.rec === 'above') rows.push(['Slow collection from customers', 'Credit limits for each customer, monthly follow-up and a list of dues by age']);
      if (fl.stock === 'above') rows.push(['Stock held for longer than usual', 'Monthly stock review and clearance of slow-moving items']);
      if (ctx.ds && ctx.ds.rows && ctx.ds.rows.length && ctx.ds.min < P.dscr) rows.push(['Thin debt cover in the early years', 'Moratorium on the term loan and a plan to raise utilisation step by step']);
      out.secMatrix = rows.concat(some(R, more, more.length)).slice(0, 6); out.secMitig = 'Credit mitigants: ' + join(P.mt) + '.'; }
    /* what to check before use: none of this is printed */
    out.verify.push('Sector profile "' + P.n + '" (ISIC Rev.4 section ' + (res.isic.sec || '-') + (res.isic.divs.length ? ', division ' + res.isic.divs.map(x => x.div).join(', ') : '') + '). Its holding days, margin bands, debt-cover, current-ratio and outside-liabilities references are indicative; confirm them against the bank\'s own norms and the unit\'s history before relying on the sector comments');
    if (res.weak) out.verify.push('The sector was matched on weak evidence; choose the sector in the report set-up if it is not right (closest: ' + [P.n].concat(res.alts.map(x => x.name)).slice(0, 3).join('; ') + ')');
    return out;
  }
  return { resolve, draft, laws, subOf, nayak, tandon, days, profile, tokens, expand, rng, hash };
})();
