// Room effects shared by game rooms and the majlis (approved in lab/room_lab.*):
//  - entryBanner(p): a glass banner with the person's photo slides in ("دخل"), one after another
//  - giftCard(from, to, gift, n): a card on the side with both photos, the gift picture and a gold ×N that counts up
//    when the same person sends the same gift to the same person again within 3.5 s (combo)
import { avatar } from './look.js';
import { t } from './i18n.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
function lane(cls) { let l = document.querySelector('.' + cls); if (!l) { l = document.createElement('div'); l.className = cls; document.body.appendChild(l); } return l; }

// ------------------------------------------------ entry banner (smart queue: 2.6 s each, faster when many wait)
// tier by level: legend (lv 40+), royal (VIP or lv 20+), normal. The tier sets the frame colour, the badge and
// the colour of the light wave that rises in the middle of the room.
export const tierOf = (p) => ((+p.lv || 1) >= 40 ? 'myth' : p.vip || (+p.lv || 1) >= 20 ? 'gold' : 'norm');
const entryQ = []; let entryBusy = false;
export function entryBanner(p) { if (!p) return; if (entryQ.some((x) => x.uid && x.uid === p.uid)) return; entryQ.push(p); if (entryQ.length > 8) entryQ.shift(); if (!entryBusy) nextEntry(); }
function nextEntry() {
  const p = entryQ.shift(); if (!p) { entryBusy = false; return; } entryBusy = true;
  const tier = tierOf(p), dur = entryQ.length >= 2 ? 2200 : 2600;
  const tag = tier === 'myth' ? t('أسطورة') : p.vip ? 'VIP' : 'Lv.' + (+p.lv || 1);
  const el = document.createElement('div'); el.className = 'rxe t-' + tier + (p.ent ? ' en-' + String(p.ent).replace(/\W/g, '') : '');
  el.style.setProperty('--d', dur + 'ms');
  el.innerHTML = `${avatar({ ...p, vip: false, deco: '' }, 40)}<div class="rxe-tx"><div><b>${esc(p.name)}</b><i class="rxe-lv">${tag}</i></div><span>${t('دخل الغرفة')} ✨</span></div>`;
  lane('rx-elane').appendChild(el); wave(tier);
  setTimeout(() => { el.remove(); nextEntry(); }, dur);
}
// a soft arc of light with rising sparks in the middle of the room (never covers the seats: no background, low opacity)
function wave(tier) {
  const w = document.createElement('div'); w.className = 'rx-wave t-' + tier;
  let sp = ''; for (let i = 0; i < 16; i++) sp += `<i style="--x:${(Math.random() * 100).toFixed(0)}%;--dl:${(Math.random() * 0.6).toFixed(2)}s;--s:${(2 + Math.random() * 3).toFixed(1)}px;--h:${(60 + Math.random() * 90).toFixed(0)}px"></i>`;
  w.innerHTML = `<b class="arc"></b><b class="ring"></b><b class="glow"></b>${sp}`;
  document.body.appendChild(w); setTimeout(() => w.remove(), 2000);
}

// ------------------------------------------------ gift combo cards (max 3 at once, 3.2 s window with a shrinking time bar)
const COMBO_MS = 3200;
const cards = [];
export function giftCard(from, to, gift, img, n = 1) {
  if (!from || !gift) return;
  const key = `${from.uid || from.name}|${(to && (to.uid || to.name)) || ''}|${gift.id}`;
  let c = cards.find((k) => k.key === key && !k.leaving);
  if (c) { c.n += n; const cb = c.el.querySelector('.rxc-n'); cb.innerHTML = `<small>×</small>${c.n}`; cb.classList.remove('bump'); const bar = c.el.querySelector('.rxc-bar'); bar.classList.remove('run'); void cb.offsetWidth; cb.classList.add('bump'); bar.classList.add('run'); clearTimeout(c.t); c.t = setTimeout(() => leave(c), COMBO_MS); return; }
  if (cards.filter((k) => !k.leaving).length >= 3) leave(cards.find((k) => !k.leaving));
  const el = document.createElement('div'); el.className = 'rxc';
  el.innerHTML = `${avatar(from, 42)}<div class="rxc-who"><b>${esc(from.name)}</b><small>${t('أهدى')} ${to ? `${avatar({ ...to, vip: false, deco: "", frame: "" }, 16)} ${esc(to.name)}` : ''}</small></div><i class="rxc-g">${img || ''}</i><div class="rxc-n"><small>×</small>${n}</div><b class="rxc-bar run" style="--d:${COMBO_MS}ms"></b>`;
  lane('rx-glane').appendChild(el);
  c = { key, el, n, leaving: false }; c.t = setTimeout(() => leave(c), COMBO_MS); cards.push(c);
}
function leave(c) { if (!c || c.leaving) return; c.leaving = true; c.el.classList.add('out'); setTimeout(() => { c.el.remove(); const i = cards.indexOf(c); if (i >= 0) cards.splice(i, 1); }, 400); }
// leaving a room: clear everything
export function clearRoomFx() { entryQ.length = 0; for (const c of cards.slice()) { clearTimeout(c.t); c.el.remove(); } cards.length = 0; document.querySelectorAll('.rxe,.rx-wave').forEach((x) => x.remove()); entryBusy = false; }
