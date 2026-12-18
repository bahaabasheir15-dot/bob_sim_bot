// "مشاهدة جماعية": the shared screen of a majlis. One person (the controller) plays a YouTube video in the official
// embedded player; everyone else's player follows his position and play/pause. The player lives in a fixed box on
// <body> laid over an empty slot in the room, so re-drawing the room never reloads the video.
// Blocked: videos YouTube won't embed (age-restricted / 18+ ones are never embeddable) and titles with adult words.
import { t } from './i18n.js';
import { esc } from './games/util.js';
import { fbWire, fbPlace, fbSaved, fbForget } from './floatbox.js';

const BAD = /(porn|p[o0]rn|xxx|nsfw|hentai|onlyfans|nude|nudity|naked|erotic|\bsex\b|sexy|18\s*\+|\+\s*18|adult only|سكس|نيك|اباحي|إباحي|اباحى|عاري|عارية|عريان|للكبار فقط|\+١٨|١٨\+|بورن|سحاق|شرموط|قحب|مثير جنسي|جنسي)/i;
export const badTitle = (s) => BAD.test(String(s || ''));

// every person sets the screen's loudness for himself only (kept on this phone)
const vol = () => { const v = +localStorage.getItem('lamma_scrvol'); return Number.isFinite(v) && localStorage.getItem('lamma_scrvol') !== null ? Math.max(0, Math.min(100, v)) : 80; };
let box = null, cur = null, lst = null, beat = 0, follow = 0;
const yt = { ct: 0, ps: -1, title: '', ready: false };
const post = (func, args = []) => { const f = box && box.querySelector('iframe'); if (f && f.contentWindow) f.contentWindow.postMessage(JSON.stringify({ event: 'command', func, args, id: 1, channel: 'widget' }), '*'); };
const target = (s) => (s.pz ? s.pos : s.pos + (Date.now() - s.at) / 1000);

function onMsg(e) {
  if (!box || !/youtube(-nocookie)?\.com$/.test(new URL(e.origin).hostname)) return;
  let d; try { d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch (er) { return; }
  if (!d || !cur) return;
  if (d.event === 'onError') { cur.cb.block(+d.info === 101 || +d.info === 150 ? 'embed' : 'error'); return; }
  const i = d.info; if (!i || typeof i !== 'object') return;
  if (!yt.ready) setTimeout(() => post('setVolume', [vol()]), 300);
  yt.ready = true;
  if (i.videoData && i.videoData.title && i.videoData.title !== yt.title) { yt.title = i.videoData.title; const tt = box.querySelector('[data-scrt]'); if (tt) tt.textContent = yt.title; if (badTitle(yt.title)) { cur.cb.block('adult'); return; } if (cur.ctl && cur.cb.title) cur.cb.title(yt.title); }
  const prevPs = yt.ps, prevCt = yt.ct;
  if (typeof i.currentTime === 'number') yt.ct = i.currentTime;
  if (typeof i.playerState === 'number') yt.ps = i.playerState;
  if (cur.ctl && (prevPs !== yt.ps && (yt.ps === 1 || yt.ps === 2)) ) cur.cb.state(yt.ct, yt.ps === 2);
  else if (cur.ctl && yt.ps === 1 && Math.abs(yt.ct - prevCt) > 3) cur.cb.state(yt.ct, false); // he jumped in the video
}

// bring every follower back to the controller's position
function keepUp() {
  if (!cur || cur.ctl || !box) return;
  // the player did not talk to us, or the phone blocked autoplay: let the person start it with one tap
  const age = Date.now() - (cur.built || 0), stuck = !yt.ready ? age > 5000 : age > 6000 && !cur.s.pz && (yt.ps === -1 || yt.ps === 5);
  const tp = box.querySelector('[data-scrtap]'); if (tp) tp.hidden = !stuck;
  const lk = box.querySelector('.scr-lock'); if (lk && !yt.ready && age > 5000) lk.remove();
  if (!yt.ready) return;
  const s = cur.s, want = target(s);
  if (s.pz) { if (yt.ps === 1) post('pauseVideo'); if (Math.abs(yt.ct - want) > 1.5) post('seekTo', [want, true]); return; }
  if (yt.ps !== 1 && yt.ps !== 3) post('playVideo');
  if (Math.abs(yt.ct - want) > 3) post('seekTo', [want, true]);
}

function build(s, ctl) {
  if (!box) { box = document.createElement('div'); box.id = 'mjscr'; document.body.appendChild(box); }
  if (!lst) { lst = onMsg; window.addEventListener('message', lst); }
  yt.ct = 0; yt.ps = -1; yt.title = ''; yt.ready = false; if (cur) cur.built = Date.now();
  const st = Math.max(0, Math.floor(target(s)));
  const src = `https://www.youtube-nocookie.com/embed/${s.vid}?enablejsapi=1&playsinline=1&autoplay=1&rel=0&modestbranding=1&iv_load_policy=3&fs=0&controls=${ctl ? 1 : 0}&disablekb=${ctl ? 0 : 1}&start=${st}&origin=${encodeURIComponent(location.origin)}`;
  box.innerHTML = `<button class="scr-pill" data-scrshow>📺 ${t('الشاشة')}</button><button class="scr-drag" data-scrdragh aria-label="${t('حرّك الشاشة')}">✥</button><i class="scr-grip" data-side="end"></i><div class="scr-v"><iframe src="${src}" allow="autoplay; encrypted-media; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin"></iframe>${ctl ? '' : `<i class="scr-lock"></i><button class="scr-tap" data-scrtap hidden>▶ ${t('اضغط للتشغيل')}</button>`}</div>
    <button class="scr-x" data-scrfull aria-label="${t('أغلق ملء الشاشة')}">✕</button>
    <div class="scr-bar"><span class="scr-live">${ctl ? t('أنت من يشغّل') : t('مباشر')}</span><b data-scrt>${esc(s.title || '…')}</b>
      <button data-scrmute aria-label="${t('الصوت')}">🔊</button><input type="range" class="scr-vol" min="0" max="100" step="5" value="${vol()}" data-scrvol aria-label="${t('مستوى الصوت عندي')}">${ctl ? '' : `<button data-scrsync aria-label="${t('عُد إلى البث')}">⟳</button>`}<button data-scrfull aria-label="${t('ملء الشاشة')}">⛶</button><button class="scr-dock" data-scrdock aria-label="${t('أرجعها مكانها')}">📌</button><button data-scrhide aria-label="${t('أغلق عندي فقط')}">✕</button>${cur && cur.canStop ? `<button class="stop" data-scrstop aria-label="${t('أوقف الشاشة للجميع')}">■</button>` : ''}</div>`;
  fbWire(box, 'scr', { handle: box.querySelector('[data-scrdragh]'), grip: box.querySelector('.scr-grip'), onMove: () => { box.classList.add('free'); } });
  if (cur && cur.mini) box.classList.add('mini');
  const f = box.querySelector('iframe');
  const hello = () => { try { f.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), '*'); } catch (e) { /* not yet */ } };
  f.addEventListener('load', () => { hello(); let n = 0; const k = setInterval(() => { if (yt.ready || ++n > 20 || !box) clearInterval(k); else hello(); }, 400); });
  box.oninput = (e) => { if (e.target.matches('[data-scrvol]')) { localStorage.setItem('lamma_scrvol', e.target.value); post('setVolume', [+e.target.value]); if (+e.target.value > 0 && cur && cur.muted) { cur.muted = false; post('unMute'); const m = box.querySelector('[data-scrmute]'); if (m) m.textContent = '🔊'; } } };
  box.onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.hasAttribute('data-scrfull')) { box.classList.toggle('full'); place(); }
    if (b.hasAttribute('data-scrmute')) { cur.muted = !cur.muted; post(cur.muted ? 'mute' : 'unMute'); b.textContent = cur.muted ? '🔇' : '🔊'; }
    if (b.hasAttribute('data-scrtap')) { b.hidden = true; post('playVideo'); setTimeout(() => post('seekTo', [target(cur.s), true]), 400); if (cur.muted === false) post('unMute'); }
    if (b.hasAttribute('data-scrsync')) { post('seekTo', [target(cur.s), true]); if (!cur.s.pz) post('playVideo'); }
    if (b.hasAttribute('data-scrstop')) cur.cb.stop();
    if (b.hasAttribute('data-scrdock')) { box.classList.remove('free'); fbForget('scr'); place(); }
    if (b.hasAttribute('data-scrhide')) { cur.mini = cur.s && cur.s.vid; box.classList.add('mini'); post('mute'); place(); }
    if (b.hasAttribute('data-scrshow')) { cur.mini = ''; box.classList.remove('mini'); if (!cur.muted) post('unMute'); place(); }
  };
}

// lay the box over the slot in the room (or hide it while the room is not on screen)
function place() {
  if (!box || box._fbs) return; // the player is moving it right now
  if (box.classList.contains('full')) { box.style.cssText = ''; return; }
  if (box.classList.contains('mini')) { box.style.cssText = `left:auto;inset-inline-end:10px;top:${Math.round(innerHeight * 0.18)}px;width:auto`; return; }
  if (!box.classList.contains('free') && fbSaved('scr')) box.classList.add('free');
  if (box.classList.contains('free')) { if (!document.querySelector('#mj:not(.hidden)')) { box.style.cssText = 'left:-9999px;top:0;width:320px;visibility:hidden'; return; } fbPlace(box, 'scr', { x: 10, y: 120, w: 300 }); return; }
  const sl = document.querySelector('#mj:not(.hidden) .mjscr-slot');
  if (!sl) { box.style.cssText = 'left:-9999px;top:0;width:320px;visibility:hidden'; return; }
  const r = sl.getBoundingClientRect(); box.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px`;
}

// get() returns the room's screen state { vid, by, pos, at, pz, title } or null; me = my uid
// cb = { state(pos, paused, quiet), stop(), block(why), canStop() }
function tick() {
  if (!cur) return; const s = cur.get();
  if (!s) { scrOff(); return; }
  const ctl = s.by === cur.me, canStop = cur.cb.canStop();
  if (cur.mini && cur.mini !== s.vid) cur.mini = '';
  if (!box || cur.vid !== s.vid || cur.ctl !== ctl || cur.canStop !== canStop) { cur.vid = s.vid; cur.ctl = ctl; cur.canStop = canStop; build(s, ctl); }
  cur.s = s; place(); keepUp();
  if (!yt.title && s.title) { const tt = box.querySelector('[data-scrt]'); if (tt && tt.textContent !== s.title) tt.textContent = s.title; }
}
export function scrSync(get, me, cb) {
  if (!get()) { scrOff(); return; }
  if (!cur) cur = { muted: false };
  cur.get = get; cur.me = me; cur.cb = cb; tick();
  if (!follow) follow = setInterval(tick, 1500);
  if (!beat) beat = setInterval(() => { if (cur && cur.ctl && yt.ready && (yt.ps === 1 || yt.ps === 2)) cur.cb.state(yt.ct, yt.ps === 2, true); }, 8000);
}
export function scrOff() {
  clearInterval(follow); clearInterval(beat); follow = beat = 0; cur = null;
  if (box) { box.remove(); box = null; }
  if (lst) { window.removeEventListener('message', lst); lst = null; }
}
