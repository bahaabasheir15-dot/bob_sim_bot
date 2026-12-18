// A floating box the player can move with a finger (by its handle) and resize from its corner. The place and the size
// are kept on this phone under a key, so the box comes back where the player left it.
const load = (k) => { try { return JSON.parse(localStorage.getItem('lamma_fb_' + k) || 'null'); } catch (e) { return null; } };
const keep = (k, v) => { try { localStorage.setItem('lamma_fb_' + k, JSON.stringify(v)); } catch (e) { /* full */ } };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// fit a saved place inside the screen (the phone may have turned)
export function fbPlace(el, key, def) {
  const s = load(key) || def; if (!s) return null;
  const W = innerWidth, H = innerHeight, w = clamp(s.w || def.w, 140, W - 8);
  const x = clamp(s.x, 4, W - w - 4), y = clamp(s.y, 4, H - 60);
  el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.width = w + 'px'; el.style.right = 'auto'; el.style.bottom = 'auto';
  return { x, y, w };
}
// handle: the part that moves the box; grip: the corner that resizes it. onMove(state) after each change
export function fbWire(el, key, { handle, grip, def, onMove } = {}) {
  const down = (e, mode) => {
    if (e.button > 0) return;
    if (mode === 'move' && e.target.closest('button,input,a')) return;
    const r = el.getBoundingClientRect();
    el._fbs = { key, onMove, mode, x0: e.clientX, y0: e.clientY, l: r.left, t: r.top, w: r.width, moved: false };
    try { e.target.setPointerCapture(e.pointerId); } catch (er) { /* fine */ }
    e.preventDefault(); e.stopPropagation();
  };
  const move = (e) => {
    const st = el._fbs; if (!st) return; const dx = e.clientX - st.x0, dy = e.clientY - st.y0;
    if (!st.moved && Math.hypot(dx, dy) < 4) return; st.moved = true; el.classList.add('fb-on');
    const W = innerWidth, H = innerHeight;
    if (st.mode === 'move') { el.style.left = clamp(st.l + dx, 4, W - st.w - 4) + 'px'; el.style.top = clamp(st.t + dy, 4, H - 50) + 'px'; }
    else { const rtl = getComputedStyle(el).direction === 'rtl' && grip && grip.dataset.side === 'start'; const w = clamp(st.w + (rtl ? -dx : dx), 140, W - 8); el.style.width = w + 'px'; if (rtl) el.style.left = clamp(st.l + st.w - w, 4, W - w - 4) + 'px'; }
    el.style.right = 'auto'; el.style.bottom = 'auto';
  };
  const up = () => {
    const st = el._fbs; if (!st) return; const was = st.moved; el._fbs = null; el.classList.remove('fb-on'); if (!was) return;
    const r = el.getBoundingClientRect(); const v = { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width) }; keep(st.key, v); if (st.onMove) st.onMove(v);
  };
  if (handle) handle.addEventListener('pointerdown', (e) => down(e, 'move'));
  if (grip) grip.addEventListener('pointerdown', (e) => down(e, 'size'));
  if (!el._fbw) { el._fbw = 1; el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); }
  if (def || load(key)) fbPlace(el, key, def);
}
export const fbSaved = (key) => !!load(key);
export const fbForget = (key) => { try { localStorage.removeItem('lamma_fb_' + key); } catch (e) { /* none */ } };
