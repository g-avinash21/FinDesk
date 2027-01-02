/* Loads Fin Desk's own source files in Node, without a browser and without anything to install.
   node tests/load.js is not a test; every *_test.js file here uses it. Made-up data only. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = process.env.FD_ROOT || path.join(__dirname, '..');
const ORDER = ['lib/xlsx.full.min.js', 'lib/fuse.min.js', 'lib/compromise.min.js', 'lib/big.js'].concat(['core', 'credit', 'report_data', 'cover_engine', 'sector_db', 'sector_text', 'sector_engine', 'ingest', 'ui', 'ez', 'reports', 'excel', 'verify'].map(f => 'js/' + f + '.js'));
/* a stand-in for the page: every element answers, nothing is drawn */
const el = () => new Proxy(function () { }, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : k === 'length' ? 0 : k === Symbol.iterator ? function* () { } : k === 'style' || k === 'dataset' || k === 'classList' ? el() : k === 'querySelectorAll' ? () => [] : k === 'innerHTML' || k === 'value' || k === 'textContent' ? '' : k === 'then' ? undefined : el(), set: () => true, apply: () => el() });
function load() {
  const store = {}, L = {}, mem = { getItem: k => k in store ? store[k] : null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
  const w = { console, setTimeout: () => 0, clearTimeout() { }, setInterval: () => 0, requestAnimationFrame: () => 0, scrollTo() { }, confirm: () => true, alert() { }, location: { search: '?sandbox', href: '', hash: '' }, navigator: {}, matchMedia: () => ({ matches: false, addEventListener() { } }),
    localStorage: mem, TextDecoder, TextEncoder, URL, Blob, Uint8Array, structuredClone, fetch: () => Promise.reject(new Error('no network in tests')), AbortController, performance, addEventListener: (n, f) => { (L[n] = L[n] || []).push(f); } };
  const sess = {}; w.sessionStorage = { getItem: k => k in sess ? sess[k] : null, setItem: (k, v) => { sess[k] = String(v); }, removeItem: k => { delete sess[k]; } };
  w.MutationObserver = w.ResizeObserver = class { observe() { } disconnect() { } };
  w.window = w; w.self = w; w.globalThis = w; w.document = el(); vm.createContext(w);
  ORDER.forEach(f => vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), w, { filename: f }));
  const ev = s => vm.runInContext(s, w); ev('save0 = save; DB = { clients: [], cur: null };');
  return { ev, w, store, fire: (n, e) => (L[n] || []).forEach(f => f(e)) };
}
let bad = 0, n = 0;
const same = (what, got, want, tol) => { n++; const g = typeof got === 'object' ? JSON.stringify(got) : got, x = typeof want === 'object' ? JSON.stringify(want) : want, ok = typeof want === 'number' ? Math.abs(got - want) <= (tol || 0.005) : g === x; if (!ok) { bad++; console.log('FAIL  ' + what + '\n      got ' + g + ', expected ' + x); } };
const ok = (what, v) => same(what, !!v, true);
const done = name => { console.log(name + ': ' + (n - bad) + ' of ' + n + ' passed'); process.exitCode = bad ? 1 : 0; };
module.exports = { load, same, ok, done, ROOT };
