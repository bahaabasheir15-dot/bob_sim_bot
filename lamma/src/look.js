// How a player looks: profile picture (or a man / woman silhouette), avatar decoration, profile effect.
import { esc } from './games/util.js';

const SIL = {
  m: '<svg viewBox="0 0 64 64" class="sil"><circle cx="32" cy="25" r="12"/><path d="M20.5 20.5c.5-7 5.5-10.5 11.5-10.5s11 3.5 11.5 10.5c-2-3-5-4.5-11.5-4.5s-9.5 1.5-11.5 4.5z" class="hair"/><path d="M8 64c1-13 10.5-21 24-21s23 8 24 21z"/></svg>',
  f: '<svg viewBox="0 0 64 64" class="sil"><path d="M17 40c-2-8-2-14 0-20 2.5-7 8-10.5 15-10.5S44.5 13 47 20c2 6 2 12 0 20z" class="hair"/><circle cx="32" cy="26" r="11.5"/><path d="M8 64c1-12.5 10.5-20.5 24-20.5S55 51.5 56 64z"/></svg>',
  '': '<svg viewBox="0 0 64 64" class="sil"><circle cx="32" cy="25" r="12"/><path d="M8 64c1-13 10.5-21 24-21s23 8 24 21z"/></svg>',
};
const okImg = (x) => typeof x === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(x);

// pieces drawn around the picture; each one is animated in CSS
const DECO = {
  halo: '<b class="halo"></b>',
  cat: '<b class="ear l"></b><b class="ear r"></b>',
  crown: '<b class="crown">👑</b>',
  hearts: '<b class="fl f1">💗</b><b class="fl f2">💖</b><b class="fl f3">💗</b>',
  stars: '<b class="orb"><i>✨</i><i>⭐</i><i>✨</i></b>',
  sakura: '<b class="pk p1">🌸</b><b class="pk p2">🌸</b><b class="pk p3">🌺</b>',
  flame: '<b class="glow fire"></b><b class="fm m1">🔥</b><b class="fm m2">🔥</b><b class="fm m3">🔥</b>',
  snow: '<b class="sn s1">❄️</b><b class="sn s2">❄️</b><b class="sn s3">❄️</b><b class="sn s4">❄️</b>',
  butterfly: '<b class="orb slow"><i>🦋</i><i>🦋</i></b>',
  headset: '<b class="hs"></b><b class="cup l"></b><b class="cup r"></b>',
  moon: '<b class="moon">🌙</b><b class="tw t1">⭐</b><b class="tw t2">✨</b>',
  bolt: '<b class="glow blue"></b><b class="bz z1">⚡</b><b class="bz z2">⚡</b>',
  horns: '<b class="horn l"></b><b class="horn r"></b>',
  royal: '<b class="glow goldr"></b><b class="crown">👑</b><b class="tw t1">✨</b><b class="tw t2">✨</b>',
};
export const decoHtml = (id) => (DECO[id] ? `<i class="dco d-${id}">${DECO[id]}</i>` : '');

// the picture with frame and decoration; size in px
export function avatar(p, size = 48) {
  p = p || {};
  const human = !(p.av === '🤖' || p.av === '⏳') || p.photo;
  const inner = okImg(p.photo) ? `<img src="${p.photo}" alt="">` : human ? SIL[p.sex] || SIL[''] : `<span>${esc(p.av)}</span>`;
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
