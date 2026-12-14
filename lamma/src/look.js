// How a player looks: profile picture (or a man / woman silhouette), avatar decoration, profile effect.
import { esc } from './games/util.js';
import { botPhoto, hasBotPhoto } from './botphoto.js';

const SIL = {
  m: '<svg viewBox="0 0 64 64" class="sil"><circle cx="32" cy="25" r="12"/><path d="M20.5 20.5c.5-7 5.5-10.5 11.5-10.5s11 3.5 11.5 10.5c-2-3-5-4.5-11.5-4.5s-9.5 1.5-11.5 4.5z" class="hair"/><path d="M8 64c1-13 10.5-21 24-21s23 8 24 21z"/></svg>',
  f: '<svg viewBox="0 0 64 64" class="sil"><path d="M17 40c-2-8-2-14 0-20 2.5-7 8-10.5 15-10.5S44.5 13 47 20c2 6 2 12 0 20z" class="hair"/><circle cx="32" cy="26" r="11.5"/><path d="M8 64c1-12.5 10.5-20.5 24-20.5S55 51.5 56 64z"/></svg>',
  '': '<svg viewBox="0 0 64 64" class="sil"><circle cx="32" cy="25" r="12"/><path d="M8 64c1-13 10.5-21 24-21s23 8 24 21z"/></svg>',
};
const okImg = (x) => typeof x === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(x);

// pieces drawn around the picture; each one is animated in CSS
// pieces drawn around the picture: light only (auras, rings, orbiting sparks), animated in CSS
const sp = (n, c = '') => [...Array(n)].map((_, i) => `<i class="sp${c}" style="--i:${i};--n:${n}"></i>`).join('');
const DECO = {
  halo: '<b class="lx halo2"></b><b class="lx aura gold"></b>',
  cat: `<b class="lx orbit pink">${sp(3)}</b><b class="lx aura pink"></b>`,
  crown: '<b class="lx lcrown"><i></i><i></i><i></i></b><b class="lx aura gold"></b>',
  hearts: '<b class="lx aura ruby pulse"></b><b class="lx ring ruby"></b>',
  stars: `<b class="lx orbit white">${sp(4)}</b><b class="lx orbit white rev">${sp(3)}</b>`,
  sakura: `<b class="lx drift pink">${sp(6)}</b><b class="lx aura pink"></b>`,
  flame: '<b class="lx fire2"></b><b class="lx aura ember"></b>',
  snow: `<b class="lx aura ice"></b><b class="lx drift ice">${sp(5)}</b><b class="lx ring ice"></b>`,
  butterfly: '<b class="lx wing l"></b><b class="lx wing r"></b>',
  headset: '<b class="lx wavev"></b><b class="lx wavev d2"></b><b class="lx wavev d3"></b>',
  moon: '<b class="lx eclipse"></b>',
  bolt: '<b class="lx ring elec"></b><b class="lx aura elec flick2"></b>',
  horns: '<b class="lx rays crimson"></b><b class="lx aura crimson"></b>',
  royal: `<b class="lx rays gold"></b><b class="lx lcrown"><i></i><i></i><i></i></b><b class="lx orbit gold">${sp(4)}</b><b class="lx ring gold"></b>`,
};
export const decoHtml = (id) => (DECO[id] ? `<i class="dco d-${id}">${DECO[id]}</i>` : '');

// the picture with frame and decoration; size in px
export function avatar(p, size = 48) {
  p = p || {};
  const human = !(p.av === '🤖' || p.av === '⏳') || p.photo;
  const bot = !okImg(p.photo) && hasBotPhoto(p.uid), bp = bot ? botPhoto(String(p.uid)) : '';
  const sil = human ? SIL[p.sex] || SIL[''] : `<span>${esc(p.av)}</span>`;
  const inner = okImg(p.photo) ? `<img src="${p.photo}" alt="">` : bp ? `<img src="${bp}" alt="">` : bot ? `<span class="bphw" data-bph="${esc(p.uid)}">${sil}</span>` : sil;
  return `<span class="av fr-${esc(p.frame || 'none')} sx-${p.sex || 'n'}" style="--as:${size}px">${inner}${decoHtml(p.deco)}${p.vip ? '<em class="vipb">VIP</em>' : ''}</span>`;
}

// profile effect = an animated background (put inside a position:relative box)
const PART = { petals: '🌸', love: '💕', frost: '❄', bubbles: '', gold: '', ember: '', night: '' };
export function fxHtml(id) {
  if (!id) return '';
  const n = id in PART ? 10 : 0, e = PART[id] || '';
  let parts = '';
  for (let i = 0; i < n; i++) parts += `<i style="--x:${(i * 37) % 100}%;--d:${(i * 0.73) % 5}s;--s:${0.7 + ((i * 13) % 7) / 10}">${e}</i>`;
  return `<div class="fx fx-${esc(id)}">${parts}</div>`;
}
