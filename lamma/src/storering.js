// A 3D ring of cards: CSS 3D (perspective, preserve-3d, rotateY, translateZ) driven by one
// requestAnimationFrame loop that runs only while the ring moves. Drag with momentum and friction, then a
// spring snaps the nearest card to the front. Tap a side card to bring it forward, tap the front card to open it.
// Used by the store (sections), the card packs and the pack opening (the cards that came out of a pack).
// Each ring has a key; its angle is kept here, so coming back to a page shows the ring exactly where it was.
//
// ringHtml(items, { key }) -> markup; ringMount(onOpen, onTick, { key, direct }) binds the markup that is in the page.
// items: [{ icon, name, sub, bg, face, cls }]  face = full inner markup instead of icon/name/sub; bg = css for the face

const STATE = {}; // key -> { a: angle in degrees (continuous), n, open }
const RS = (key) => (STATE[key] = STATE[key] || { a: 0, n: 0, open: '' });
export const RING = RS('store');
export function ringReset(key) { const s = RS(key); s.a = 0; s.open = ''; }

const DEG_PER_PX = 0.26; // drag: degrees per pixel
const FRICTION = 0.0045; // momentum decay per ms
const K = 0.00034, C = 2 * Math.sqrt(K) * 0.92; // snap spring (slightly under critical: a soft settle)
const norm = (x) => ((((x + 180) % 360) + 360) % 360) - 180;

const live = {}; // key -> the mounted ring

const stepOf = (s) => 360 / Math.max(1, s.n);
const frontOf = (s) => { const n = s.n; if (!n) return 0; return ((Math.round(s.a / stepOf(s)) % n) + n) % n; };

export function ringHtml(items, opts = {}) {
  const key = opts.key || 'store', s = RS(key);
  s.n = items.length;
  const rtl = (opts.dir || document.documentElement.dir) === 'rtl';
  const front = frontOf(s);
  const cards = items.map((it, i) => `<button class="rcard${i === front ? ' on' : ''}${it.cls ? ' ' + it.cls : ''}" data-ring-i="${i}" aria-label="${it.name || ''}" tabindex="${i === front ? 0 : -1}">
    <span class="rface"${it.bg ? ` style="${it.bg}"` : ''}><span class="rglow"></span>${it.face || `<span class="ricon">${it.icon}</span><b>${it.name}</b>${it.sub ? `<small>${it.sub}</small>` : ''}`}<span class="rdim"></span></span></button>`).join('');
  const dots = items.length > 1 ? items.map((it, i) => `<i data-ring-dot="${i}" class="${i === front ? 'on' : ''}"></i>`).join('') : '';
  return `<div class="ring3d${s.open ? ' back' : ''}${opts.cls ? ' ' + opts.cls : ''}" data-ring="${key}" dir="ltr" data-rtl="${rtl ? 1 : 0}" role="listbox" tabindex="0">
    <div class="rstage"><div class="rspin">${cards}</div></div>
    ${opts.noTitle ? '' : `<div class="rtitle" data-ring-title>${items[front] ? items[front].name : ''}</div>`}
    <div class="rdots">${dots}</div></div>`;
}

export function ringMount(onOpen, onTick, opts = {}) {
  const key = opts.key || 'store', s = RS(key);
  const root = document.querySelector(`[data-ring="${key}"]`);
  if (live[key]) { cancelAnimationFrame(live[key].raf); live[key] = null; }
  if (!root) return null;
  const step = () => stepOf(s), frontIdx = () => frontOf(s);
  const cards = [...root.querySelectorAll('.rcard')], n = cards.length, dir = root.dataset.rtl === '1' ? -1 : 1;
  const dims = cards.map((c) => c.querySelector('.rdim'));
  const dots = [...root.querySelectorAll('[data-ring-dot]')], title = root.querySelector('[data-ring-title]');
  const names = cards.map((c) => c.getAttribute('aria-label'));
  const st = { root, v: 0, target: null, raf: 0, last: 0, drag: null, front: frontIdx() };
  live[key] = st;
  let R = 300; const spin = root.querySelector('.rspin');
  const size = () => {
    const w = root.clientWidth || 360, cw = Math.min(opts.maxW || 150, Math.max(104, w * (opts.wFrac || 0.36)));
    root.style.setProperty('--rw', cw + 'px');
    // few cards: a small ring so the neighbours stay in view; many: wide enough for the cards not to overlap
    R = n <= 6 ? cw * (n <= 3 ? 1.05 : 1.3) : Math.max(cw * 1.9, (cw * 0.94) / (2 * Math.tan(Math.PI / Math.max(n, 3))));
    if (spin) spin.style.transform = `translateZ(${(-R).toFixed(1)}px)`;
  };
  size();

  function paint() {
    const sp = step();
    for (let i = 0; i < n; i++) {
      const rel = norm(dir * (i * sp - s.a)), f = Math.cos((rel * Math.PI) / 180), af = Math.abs(rel);
      const sc = 0.8 + 0.34 * Math.pow(Math.max(0, f), 6); // the front card grows and comes forward
      const c = cards[i];
      const lift = 0.2 * R * Math.pow(Math.max(0, f), 6); // the front card also moves towards you, so the side cards never cut into it
      c.style.transform = `translate(-50%,-50%) rotateY(${rel.toFixed(2)}deg) translateZ(${(R + lift).toFixed(1)}px) scale(${sc.toFixed(3)})`;
      c.style.opacity = af > 112 ? 0 : (af > 80 ? (112 - af) / 32 : 1).toFixed(3);
      c.style.visibility = af > 112 ? 'hidden' : 'visible';
      dims[i].style.opacity = Math.min(0.72, (1 - Math.max(0, f)) * 0.9).toFixed(3);
    }
    const fi = frontIdx();
    if (fi !== st.front) {
      if (cards[st.front]) { cards[st.front].classList.remove('on'); cards[st.front].tabIndex = -1; }
      if (dots[st.front]) dots[st.front].classList.remove('on');
      st.front = fi; cards[fi].classList.add('on'); cards[fi].tabIndex = 0; if (dots[fi]) dots[fi].classList.add('on');
      if (title) title.textContent = names[fi] || '';
      if (onTick) onTick(fi);
    }
  }
  function loop(now) {
    if (!root.isConnected) { st.raf = 0; return; }
    const dt = Math.min(40, now - (st.last || now)); st.last = now;
    if (!st.drag) {
      if (st.target === null) { // free spin with friction, then pick a target
        s.a += st.v * dt; st.v *= Math.exp(-FRICTION * dt);
        if (Math.abs(st.v) < 0.06) st.target = Math.round(s.a / step()) * step();
      } else { // spring to the target
        const acc = -K * (s.a - st.target) - C * st.v;
        st.v += acc * dt; s.a += st.v * dt;
        if (Math.abs(s.a - st.target) < 0.02 && Math.abs(st.v) < 0.002) { s.a = st.target; st.v = 0; paint(); st.raf = 0; st.last = 0; return; }
      }
    }
    paint();
    st.raf = requestAnimationFrame(loop);
  }
  const kick = () => { if (!st.raf) { st.last = 0; st.raf = requestAnimationFrame(loop); } };
  function goTo(i) { // shortest way to card i
    const sp = step(); let t = i * sp; t += Math.round((s.a - t) / 360) * 360; st.target = t; kick();
  }

  // pointer: horizontal drags turn the ring, vertical ones scroll the page
  const stage = root.querySelector('.rstage');
  stage.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    st.drag = { x: e.clientX, y: e.clientY, lx: e.clientX, lt: performance.now(), id: e.pointerId, horiz: null };
    st.v = 0; st.target = null;
  });
  stage.addEventListener('pointermove', (e) => {
    const d = st.drag; if (!d || e.pointerId !== d.id) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (d.horiz === null && Math.hypot(dx, dy) > 7) { d.horiz = Math.abs(dx) > Math.abs(dy); if (d.horiz) try { stage.setPointerCapture(d.id); } catch (er) { /* old webview */ } }
    if (!d.horiz) return;
    e.preventDefault();
    const now = performance.now(), mdx = e.clientX - d.lx, mdt = Math.max(1, now - d.lt);
    s.a -= dir * mdx * DEG_PER_PX;
    const vNow = (-dir * mdx * DEG_PER_PX) / mdt; st.v = st.v * 0.6 + vNow * 0.4; // smoothed release speed
    d.lx = e.clientX; d.lt = now;
    paint();
  });
  const up = (e) => {
    const d = st.drag; if (!d || e.pointerId !== d.id) return; st.drag = null;
    if (performance.now() - d.lt > 90) st.v = 0; // held still before lifting: no fling
    if (d.horiz) { // fling: aim the spring at where the momentum would end, at most 4 cards away
      const sp = step(), proj = s.a + Math.max(-4 * sp, Math.min(4 * sp, st.v / FRICTION));
      st.target = Math.round(proj / sp) * sp; kick(); return;
    }
    if (e.type === 'pointercancel') { goTo(frontIdx()); return; }
    if (d.horiz === null) { // a tap
      const c = document.elementFromPoint(e.clientX, e.clientY); const card = c && c.closest && c.closest('[data-ring-i]');
      if (!card || !root.contains(card)) { goTo(frontIdx()); return; }
      const i = +card.dataset.ringI;
      if (i === frontIdx() && Math.abs(norm(s.a - i * step())) < step() * 0.3) open(i); else goTo(i);
    }
  };
  stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
  // taps are handled above (pointerup); keep the page click handlers away from the ring
  root.addEventListener('click', (e) => { const dt = e.target.closest('[data-ring-dot]'); if (dt) goTo(+dt.dataset.ringDot); else if (e.detail === 0) { const c = e.target.closest('[data-ring-i]'); if (c) { const i = +c.dataset.ringI; if (i === frontIdx()) open(i); else goTo(i); } } e.stopPropagation(); });
  root.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); goTo((frontIdx() + ((e.key === 'ArrowRight') === (dir > 0) ? 1 : -1) + n) % n); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(frontIdx()); }
  });
  function open(i) {
    if (opts.direct) { onOpen(i, cards[i]); return; }
    if (s.open) return;
    s.open = '1'; root.classList.add('opening'); cards[i].classList.add('pick');
    setTimeout(() => { onOpen(i, cards[i]); }, 260);
  }
  st.goTo = goTo;
  window.addEventListener('resize', () => { if (live[key] === st && root.isConnected) { size(); paint(); } });
  paint();
  if (Math.abs(norm(s.a - frontIdx() * step())) > 0.05) goTo(frontIdx()); // re-drawn mid-turn: settle again
  if (s.open) { s.open = ''; requestAnimationFrame(() => root.classList.remove('back')); } // coming back: zoom in at the same angle
  return { goTo, front: frontIdx, cards, root };
}
