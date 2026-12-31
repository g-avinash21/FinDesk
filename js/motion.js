/* Motion (23 Dec 2026): how the screens move, nothing else.
   - the new screen fades in (130 ms) when the screen changes; the top bar, step row and bottom bar stay put
   - the highlight on the step row and on the in-screen tabs glides to the pressed item (200 ms)
   - on/off boxes and short either/or lists are drawn as a sliding segmented control
   It adds a few tags after each draw and reads the page; it never changes a figure, a saved value, an export or a word.
   The real checkbox / list stays in the page (hidden), so the keyboard and every existing handler work as before.
   Movement is switched off by CSS when the computer asks for reduced motion. */
const MO = { key: '', s: {} };
MO.reduce = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
/* put a gliding mark at its old place without a transition, then let it travel to the new one */
MO.glide = (gl, to, from, put) => {
  if (from && !MO.reduce() && JSON.stringify(from) !== JSON.stringify(to)) { gl.style.transition = 'none'; put(gl, from); void gl.offsetWidth; gl.style.transition = ''; }
  put(gl, to);
};
MO.mark = (host, cls) => { let g = host.querySelector(':scope > i.gl'); if (!g) { g = document.createElement('i'); g.className = 'gl'; g.setAttribute('aria-hidden', 'true'); host.insertBefore(g, host.firstChild); } host.classList.add(cls || 'gs'); return g; };
MO.after = function () {
  try {
    const app = document.getElementById('app'); if (!app) return;
    const c = typeof C === 'function' ? C() : null, key = [UI.tab, UI.fin, UI.cma, UI.yr, c && c.id].join('|'), main = app.querySelector('main');
    if (MO.key && key !== MO.key && main && !MO.reduce()) main.classList.add('mo-in');
    MO.key = key;
    const seen = {};
    /* 1. step row: the underline glides */
    const wl = app.querySelector('.wf-l'), won = wl && wl.querySelector('.wfi.on');
    if (wl && won && won.offsetWidth) { const g = MO.mark(wl), to = { x: won.offsetLeft, w: won.offsetWidth }; MO.glide(g, to, MO.s.nav, (e, r) => { e.style.transform = 'translateX(' + r.x + 'px)'; e.style.width = r.w + 'px'; }); MO.s.nav = to; seen.nav = 1; }
    /* 2. in-screen tabs (.seg): the filled part glides */
    app.querySelectorAll('.seg').forEach((sg, i) => {
      const on = sg.querySelector('button.on'), b0 = sg.querySelector('button'); if (!on || !on.offsetWidth) return;
      const sig = 'seg' + i + '|' + (b0 && b0.dataset.act), g = MO.mark(sg), to = { x: on.offsetLeft, y: on.offsetTop, w: on.offsetWidth, h: on.offsetHeight };
      MO.glide(g, to, MO.s[sig], (e, r) => { e.style.transform = 'translate(' + r.x + 'px,' + r.y + 'px)'; e.style.width = r.w + 'px'; e.style.height = r.h + 'px'; }); MO.s[sig] = to; seen[sig] = 1;
    });
    /* 3. on/off boxes and short either/or lists become sliding segmented controls */
    const skin = (ctl, words, idx, sig) => {
      if (ctl.nextElementSibling && ctl.nextElementSibling.classList.contains('sg')) return;
      const n = words.length, sg = document.createElement('span'); sg.className = 'sg' + (ctl.disabled ? ' off' : ''); sg.setAttribute('aria-hidden', 'true'); sg.style.setProperty('--n', n);
      sg.innerHTML = '<i class="th"></i>' + words.map((w, k) => '<b class="' + (k === idx ? 'on' : '') + '">' + w + '</b>').join('');
      ctl.classList.add('sgi'); ctl.after(sg);
      if (ctl.tagName === 'SELECT' && ctl.closest('.f') && sg.offsetWidth > ctl.closest('.f').clientWidth + 1) { sg.remove(); ctl.classList.remove('sgi'); return; } /* no room for the words: it stays a drop-down */
      const th = sg.firstChild, old = MO.s[sig];
      if (old != null && old !== idx && !MO.reduce()) { th.style.transition = 'none'; th.style.setProperty('--i', old); sg.querySelectorAll('b').forEach((b, k) => b.classList.toggle('on', k === old)); void th.offsetWidth; th.style.transition = ''; }
      th.style.setProperty('--i', idx); sg.querySelectorAll('b').forEach((b, k) => b.classList.toggle('on', k === idx));
      MO.s[sig] = idx; seen[sig] = 1;
    };
    const cnt = {};
    app.querySelectorAll('input[type=checkbox]').forEach(el => {
      if (el.closest('.cks, .lk1, td, #rz_ack') || !el.closest('label')) return;
      const id = 'cb|' + (el.dataset.p || (el.dataset.chg || '') + (el.value || '') || el.id); cnt[id] = (cnt[id] || 0) + 1;
      skin(el, ['Off', 'On'], el.checked ? 1 : 0, id + '#' + cnt[id]);
    });
    app.querySelectorAll('select').forEach(el => {
      if (el.closest('.tb') || el.classList.contains('clsel') || !(el.dataset.p || el.dataset.chg) || el.multiple) return;
      const o = [...el.options]; if (o.length < 2 || o.length > 3 || o.some(x => x.text.length > 18)) return;
      const id = 'sel|' + (el.dataset.p || el.dataset.chg); cnt[id] = (cnt[id] || 0) + 1;
      skin(el, o.map(x => x.text.replace(/[&<>]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[ch])), el.selectedIndex, id + '#' + cnt[id]);
    });
    Object.keys(MO.s).forEach(k => { if (!seen[k]) delete MO.s[k]; });
  } catch (e) { /* motion must never stop the app */ }
};
/* a click on a word of a segmented control: pick that side; a click on the side already chosen does nothing */
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('.sg b'); if (!b) return;
  const sg = b.parentNode, i = [...sg.querySelectorAll('b')].indexOf(b), ctl = sg.previousElementSibling; if (!ctl) return;
  if (ctl.tagName === 'SELECT') { e.preventDefault(); if (!ctl.disabled && ctl.selectedIndex !== i) { ctl.selectedIndex = i; ctl.dispatchEvent(new Event('change', { bubbles: true })); } }
  else if ((ctl.checked ? 1 : 0) === i) e.preventDefault();
});
