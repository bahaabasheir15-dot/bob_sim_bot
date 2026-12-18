// Room music from a YouTube link: the official embedded YouTube player (kept visible, as YouTube's terms ask),
// started at the same second on every phone in the room. We never pull the audio out of YouTube.
import { t } from './i18n.js';
import { fbWire } from './floatbox.js';

export function ytId(u) {
  const s = String(u || '').trim();
  const m = s.match(/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/|\/live\/)([\w-]{11})/);
  return m ? m[1] : /^[\w-]{11}$/.test(s) ? s : null;
}
let cur = null; // { id, key }
let hidden = ''; // the song this player closed for himself only
// show (or keep) the mini player; startSec = how far the song already is for the others.
// canStop: the one who started it (stop for everybody); anyone else can only close it on his own phone.
export function ytShow(id, startSec = 0, onStop, canStop = true) {
  if (hidden && hidden !== id) hidden = '';
  let box = document.querySelector('.ytmini');
  if (hidden === id) { if (!box || !box.classList.contains('ytoff')) pill(id, startSec, onStop, canStop); return; }
  if (box && cur && cur.id === id && !box.classList.contains('ytoff')) { const b = box.querySelector('[data-ytstop]'); if (b) b.hidden = !canStop; return; } // already playing this one: don't restart it
  if (!box) { box = document.createElement('div'); document.body.appendChild(box); }
  box.className = 'ytmini';
  cur = { id };
  const st = Math.max(0, Math.floor(startSec));
  box.innerHTML = `<div class="ytm-h" data-ytdrag><i class="ytm-disc"></i><b>${t('يوتيوب')}</b><span class="ytm-mv" aria-hidden="true">✥</span>
      <button data-ytstop title="${t('أوقف للجميع')}" ${canStop ? '' : 'hidden'}>■</button><button data-ythide title="${t('أغلق عندي فقط')}">✕</button></div>
    <iframe src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&start=${st}&rel=0&modestbranding=1" allow="autoplay; encrypted-media; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>
    <i class="ytm-grip" data-side="end" aria-hidden="true"></i>`;
  box.querySelector('[data-ytstop]').onclick = () => { if (onStop) onStop(); ytHide(); };
  box.querySelector('[data-ythide]').onclick = () => { hidden = id; pill(id, startSec, onStop, canStop); };
  fbWire(box, 'yt', { handle: box.querySelector('[data-ytdrag]'), grip: box.querySelector('.ytm-grip') });
}
// closed on this phone only: a small button stays to open it again
function pill(id, startSec, onStop, canStop) {
  let box = document.querySelector('.ytmini'); if (!box) { box = document.createElement('div'); document.body.appendChild(box); }
  box.className = 'ytmini ytoff'; box.removeAttribute('style'); cur = { id };
  const at0 = Date.now() - startSec * 1000;
  box.innerHTML = `<button data-ytopen>▶ ${t('يوتيوب')}</button>`;
  box.querySelector('[data-ytopen]').onclick = () => { hidden = ''; box.remove(); cur = null; ytShow(id, (Date.now() - at0) / 1000, onStop, canStop); };
}
export function ytHide() { const b = document.querySelector('.ytmini'); if (b) b.remove(); cur = null; }
export const ytPlaying = () => (cur ? cur.id : '');
// close the song on this phone only (someone else started it)
export function ytCloseMine() { const b = document.querySelector('.ytmini [data-ythide]'); if (b) b.click(); }
