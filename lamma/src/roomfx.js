// Room effects shared by game rooms and the majlis (approved in lab/room_lab.*):
//  - entryBanner(p): a glass banner with the person's photo slides in ("دخل"), one after another
//  - giftCard(from, to, gift, n): a card on the side with both photos, the gift picture and a gold ×N that counts up
//    when the same person sends the same gift to the same person again within 3.5 s (combo)
import { avatar } from './look.js';
import { t } from './i18n.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
function lane(cls) { let l = document.querySelector('.' + cls); if (!l) { l = document.createElement('div'); l.className = cls; document.body.appendChild(l); } return l; }

// ------------------------------------------------ entry banner (queue: 3.4 s each)
const entryQ = []; let entryBusy = false;
export function entryBanner(p) { if (!p) return; entryQ.push(p); if (entryQ.length > 6) entryQ.shift(); if (!entryBusy) nextEntry(); }
function nextEntry() {
  const p = entryQ.shift(); if (!p) { entryBusy = false; return; } entryBusy = true;
  const el = document.createElement('div'); el.className = 'rxe' + (p.vip ? ' vip' : '') + (p.ent ? ' en-' + String(p.ent).replace(/\W/g, '') : '');
  el.innerHTML = `${avatar({ ...p, vip: false, deco: "" }, 38)}<b>${esc(p.name)}</b><i class="lv">${p.vip ? 'VIP' : 'Lv ' + (+p.lv || 1)}</i><span>${t('دخل')}</span>`;
  lane('rx-elane').appendChild(el); setTimeout(() => { el.remove(); nextEntry(); }, 3400);
}

// ------------------------------------------------ gift combo cards (max 3 at once)
const cards = [];
export function giftCard(from, to, gift, img, n = 1) {
  if (!from || !gift) return;
  const key = `${from.uid || from.name}|${(to && (to.uid || to.name)) || ''}|${gift.id}`;
  let c = cards.find((k) => k.key === key && !k.leaving);
  if (c) { c.n += n; const cb = c.el.querySelector('.rxc-n'); cb.innerHTML = `<small>×</small>${c.n}`; cb.classList.remove('bump'); void cb.offsetWidth; cb.classList.add('bump'); clearTimeout(c.t); c.t = setTimeout(() => leave(c), 3500); return; }
  if (cards.filter((k) => !k.leaving).length >= 3) leave(cards.find((k) => !k.leaving));
  const el = document.createElement('div'); el.className = 'rxc';
  el.innerHTML = `${avatar(from, 42)}<div class="rxc-who"><b>${esc(from.name)}</b><small>${t('أهدى')} ${to ? `${avatar({ ...to, vip: false, deco: "", frame: "" }, 16)} ${esc(to.name)}` : ''}</small></div><i class="rxc-g">${img || ''}</i><div class="rxc-n"><small>×</small>${n}</div>`;
  lane('rx-glane').appendChild(el);
  c = { key, el, n, leaving: false }; c.t = setTimeout(() => leave(c), 3500); cards.push(c);
}
function leave(c) { if (!c || c.leaving) return; c.leaving = true; c.el.classList.add('out'); setTimeout(() => { c.el.remove(); const i = cards.indexOf(c); if (i >= 0) cards.splice(i, 1); }, 400); }
// leaving a room: clear everything
export function clearRoomFx() { entryQ.length = 0; for (const c of cards.slice()) { clearTimeout(c.t); c.el.remove(); } cards.length = 0; document.querySelectorAll('.rxe').forEach((x) => x.remove()); entryBusy = false; }
