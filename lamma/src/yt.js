// Room music from a YouTube link: the official embedded YouTube player (kept visible, as YouTube's terms ask),
// started at the same second on every phone in the room. We never pull the audio out of YouTube.
import { t } from './i18n.js';

export function ytId(u) {
  const s = String(u || '').trim();
  const m = s.match(/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/|\/live\/)([\w-]{11})/);
  return m ? m[1] : /^[\w-]{11}$/.test(s) ? s : null;
}
let cur = null; // { id, key }
// show (or keep) the mini player; startSec = how far the song already is for the others
export function ytShow(id, startSec = 0, onStop) {
  let box = document.querySelector('.ytmini');
  const key = id + ':' + Math.floor(startSec / 5);
  if (box && cur && cur.id === id) return; // already playing this one: don't restart it
  if (!box) { box = document.createElement('div'); box.className = 'ytmini'; document.body.appendChild(box); }
  cur = { id, key };
  const st = Math.max(0, Math.floor(startSec));
  box.innerHTML = `<div class="ytm-h"><i class="ytm-disc"></i><b>${t('يوتيوب')}</b><button data-ytstop title="${t('وقّف')}">■</button></div>
    <iframe src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&start=${st}&rel=0&modestbranding=1" allow="autoplay; encrypted-media; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>`;
  box.querySelector('[data-ytstop]').onclick = () => { if (onStop) onStop(); ytHide(); };
}
export function ytHide() { const b = document.querySelector('.ytmini'); if (b) b.remove(); cur = null; }
export const ytPlaying = () => (cur ? cur.id : '');
