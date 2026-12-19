// Room backgrounds, card covers, wall lights and Ludo piece emblems.
// No drawn cartoons: backgrounds and covers are rendered on the GPU (shaders.js) as light, nebulae, caustics and
// bokeh; a still frame is shown in shop cards and the big room background plays live. Wall pieces are pure light.
import { still, live } from './shaders.js';

// which shader each room theme / card cover plays
export const SCENE_SH = { '': '', sunset: 'sunset', peaks: 'aurora', camp: 'ember', falls: 'ocean', galaxy: 'nebula', sakura: 'bokeh', mooncat: 'rain', lagoon: 'crystal', neon: 'silk', palace: 'gold', desert: 'royal', royal: 'royal' };
const COVER_SH = { match: 'aurora', blue: 'ocean', luck: 'nebula', lemon: 'bokeh', waves: 'crystal', dragon: 'silk', dragonx: 'royal', vip: 'gold' };
const FALLBACK = { '': '#120b30', sunset: '#3b1c2a', aurora: '#031a1a', ember: '#1a0500', ocean: '#002030', nebula: '#12051e', bokeh: '#120414', rain: '#04081a', crystal: '#041a2a', silk: '#1a0820', gold: '#1a0d00', royal: '#14061e' };
const bgStyle = (sh, w, h) => { const s = still(sh, w, h); return s ? `background-image:url(${s})` : `background:${FALLBACK[sh] || '#120b30'}`; };

// a room theme: still frame (cards) or a live GPU background (live = true)
// picture backgrounds (the owner's own art); the basic room uses the starry dome
const IMG_SCENE = { '': 'ui/bg_dome.webp', marble: 'ui/bg_marble.webp', starry: 'ui/bg_frame.webp' };
for (const k of ['sunset', 'peaks', 'camp', 'falls', 'galaxy', 'sakura', 'mooncat', 'lagoon', 'neon', 'palace', 'desert', 'royal']) IMG_SCENE[k] = `ui/bgr/${k}.webp`;
const IMG_COVER = Object.fromEntries(['classic', 'blue', 'match', 'lemon', 'luck', 'waves', 'dragonx', 'dragon', 'vip'].map((k) => [k, `ui/cv/${k}.webp`]));
const VID_SCENE = { vpalace: 'palace', vdesert: 'desert', vocean: 'ocean' };
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
export function scene(k, isLive) {
  const v = VID_SCENE[k || ''];
  if (v) return `<span class="scene simg svid" style="background-image:url(ui/bgv/${v}.webp)">${isLive ? `<video src="ui/bgv/${v}.mp4" poster="${BLANK}" muted loop playsinline autoplay preload="auto"></video>` : ''}</span>`;
  if (IMG_SCENE[k || '']) return `<span class="scene simg" style="background-image:url(${IMG_SCENE[k || '']})"></span>`;
  const sh = SCENE_SH[k] !== undefined ? SCENE_SH[k] : '';
  return `<span class="scene" data-sh="${sh}"${isLive ? ' data-live' : ''} style="${bgStyle(sh, 180, 300)}"></span>`;
}
// profile card cover: a wide cinematic strip with a light sweep
export function cover(k) {
  if (IMG_COVER[k]) return `<span class="cover cvimg cv-${k}" style="background-image:url(${IMG_COVER[k]})">${k === 'vip' || k === 'dragonx' ? '<i class="cv-rim"></i>' : ''}<i class="cv-sweep"></i></span>`;
  const sh = COVER_SH[k]; if (sh === undefined) return '';
  return `<span class="cover cv-${k}" style="${bgStyle(sh, 360, 120)}">${k === 'vip' || k === 'dragonx' ? '<i class="cv-rim"></i>' : ''}<i class="cv-sweep"></i></span>`;
}
// live backgrounds start by themselves when they appear on screen
if (typeof MutationObserver !== 'undefined' && typeof document !== 'undefined') {
  let q = 0;
  const wake = () => { q = 0; document.querySelectorAll('.scene[data-live]:not([data-on])').forEach((el) => { el.setAttribute('data-on', ''); live(el, el.dataset.sh); });
    document.querySelectorAll('.svid video:not([data-on])').forEach((v) => { v.setAttribute('data-on', ''); v.muted = true; const p = v.play(); if (p && p.catch) p.catch(() => {}); }); };
  new MutationObserver(() => { if (!q) q = requestAnimationFrame(wake); }).observe(document.documentElement, { childList: true, subtree: true });
}

// ------------------------------------------------ wall lights (a strip of pure light at the top of a room)
const rng = (seed) => { let x = seed; return () => (x = (x * 9301 + 49297) % 233280) / 233280; };
const sag = (x, d) => 4 + d * (1 - ((x - 180) / 180) ** 2);
const glowDefs = (id, sd) => `<defs><filter id="${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${sd}"/></filter></defs>`;
let hid = 0;
// one light: a blurred halo + a hot white core
const pt = (f, x, y, r, col, d, cls = 'lt') => `<g class="${cls}" style="animation-delay:${d}s"><circle cx="${x}" cy="${y}" r="${r * 2.6}" fill="${col}" opacity=".55" filter="url(#${f})"/><circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/></g>`;
const HANG = {
  // golden curtain: strands of warm micro lights falling from the top
  lanterns: (f) => { const r = rng(5); let o = ''; for (let s = 0; s < 18; s++) { const x = 10 + s * 20, n = 3 + Math.floor(r() * 4); o += `<path d="M${x} 0 V${n * 11}" stroke="rgba(255,210,140,.18)" stroke-width=".6"/>`; for (let i = 1; i <= n; i++) o += pt(f, x, i * 11, 1.1 + r() * 0.6, '#ffc76a', (r() * 3).toFixed(2)); } return o; },
  // a sagging string of soft out-of-focus lights
  lights: (f) => { const C = ['#ff9a5a', '#ffd38a', '#ff6fa8', '#8ad8ff']; let o = ''; for (let i = 0; i < 16; i++) { const x = 8 + i * 23, y = sag(x, 26); o += `<circle class="lt" style="animation-delay:${(i % 5) * 0.4}s" cx="${x}" cy="${y + 4}" r="${7 + (i % 3) * 2}" fill="${C[i % 4]}" opacity=".45" filter="url(#${f})"/>${pt(f, x, y + 4, 1.4, C[i % 4], (i % 5) * 0.4)}`; } return o; },
  // shooting stars: thin streaks of light that cross the top
  moon: (f) => { let o = `<defs><linearGradient id="${f}s" x1="0" x2="1"><stop offset="0" stop-color="#9fd0ff" stop-opacity="0"/><stop offset="1" stop-color="#fff"/></linearGradient></defs>`; for (let i = 0; i < 5; i++) o += `<g class="shoot" style="animation-delay:${-i * 1.1}s"><rect x="${20 + i * 64}" y="${8 + (i % 3) * 14}" width="70" height="1.6" rx=".8" fill="url(#${f}s)"/>${pt(f, 90 + i * 64, 8.8 + (i % 3) * 14, 1.3, '#bfe0ff', 0, '')}</g>`; return o; },
  // light orbs rising slowly
  balloons: (f) => { const r = rng(11); let o = ''; for (let i = 0; i < 14; i++) { const x = 10 + r() * 340, y = 18 + r() * 40, c = ['#ffd38a', '#9fe8ff', '#ffb0e0'][i % 3]; o += `<g class="rise" style="animation-delay:${(r() * 5).toFixed(2)}s">${pt(f, x.toFixed(1), y.toFixed(1), 1 + r() * 1.5, c, 0, '')}</g>`; } return o; },
  // neon tube: a pink and a cyan line of light
  flowers: (f) => { const d1 = 'M0 10 C 60 34 120 0 180 22 S 300 4 360 26', d2 = 'M0 20 C 70 2 130 40 200 14 S 310 34 360 12'; return `<path d="${d1}" stroke="#ff4fd8" stroke-width="7" fill="none" opacity=".55" filter="url(#${f})"/><path class="neonl" d="${d1}" stroke="#ffd0f4" stroke-width="1.6" fill="none"/><path d="${d2}" stroke="#3de0ff" stroke-width="6" fill="none" opacity=".45" filter="url(#${f})"/><path class="neonl" style="animation-delay:.7s" d="${d2}" stroke="#d0f8ff" stroke-width="1.3" fill="none"/>`; },
  // laser fan from the top
  flags: (f) => { let o = ''; for (let i = 0; i < 9; i++) { const a = -40 + i * 10, c = ['#3dffb0', '#3de0ff', '#c07bff'][i % 3]; o += `<g class="laser" style="animation-delay:${i * 0.2}s;--a:${a}deg"><path d="M180 0 L180 64" stroke="${c}" stroke-width="4" opacity=".4" filter="url(#${f})"/><path d="M180 0 L180 64" stroke="#fff" stroke-width=".7"/></g>`; } return o + pt(f, 180, 2, 2.4, '#bfffe8', 0); },
  // crystal chandelier: cut drops that catch the light
  crystal: (f) => { let o = `<defs><linearGradient id="${f}c" x1="0" x2="1"><stop offset="0" stop-color="#e9fbff"/><stop offset=".5" stop-color="#7fc8ff"/><stop offset="1" stop-color="#1a4f8e"/></linearGradient></defs>`; for (let i = 0; i < 13; i++) { const x = 12 + i * 28, l = 10 + ((i * 7) % 5) * 7; o += `<path d="M${x} 0 v${l}" stroke="rgba(220,240,255,.5)" stroke-width=".6"/><path d="M${x} ${l} l5 6 l-5 13 l-5 -13z" fill="url(#${f}c)" opacity=".92"/>${pt(f, x - 1.5, l + 6, 0.9, '#cfeeff', (i % 4) * 0.5, 'lt fast')}`; } return o; },
};
const IMG_HANG = Object.fromEntries(['lanterns', 'moon', 'balloons', 'lights', 'flowers', 'crystal', 'flags'].map((x) => [x, `ui/hg/${x}.webp`]));
export function hang(k) {
  if (IMG_HANG[k]) return `<span class="hang himg hg-${k}"><i style="background-image:url(${IMG_HANG[k]})"></i></span>`;
  const F = HANG[k]; if (!F) return '';
  const f = 'hg' + (++hid);
  return `<svg class="hang" viewBox="0 0 360 64" preserveAspectRatio="xMidYMin slice" aria-hidden="true">${glowDefs(f, 2.2)}${F(f)}</svg>`;
}

// Ludo piece emblem (drawn inside a token of radius ~.4)
export const TOK_MARK = {
  star: '<path d="M0 -.24 L.07 -.08 L.24 -.07 L.11 .04 L.15 .22 L0 .12 L-.15 .22 L-.11 .04 L-.24 -.07 L-.07 -.08Z" fill="#fff"/>',
  heart: '<path d="M0 .2 C -.3 0 -.24 -.24 -.1 -.2 C -.04 -.18 0 -.12 0 -.1 C 0 -.12 .04 -.18 .1 -.2 C .24 -.24 .3 0 0 .2Z" fill="#fff"/>',
  crown: '<path d="M-.2 .12 L-.22 -.14 L-.1 -.02 L0 -.2 L.1 -.02 L.22 -.14 L.2 .12Z" fill="#ffd36b" stroke="#7a4a00" stroke-width=".03"/>',
  gem: '<path d="M-.18 -.06 L-.08 -.18 L.08 -.18 L.18 -.06 L0 .2Z" fill="#bfeaff" stroke="#fff" stroke-width=".03"/>',
  flame: '<path d="M0 -.24 C -.18 -.02 -.16 .2 0 .2 C .16 .2 .18 -.02 0 -.24Z" fill="#ffd23d"/><path d="M0 -.04 C -.08 .06 -.06 .16 0 .16 C .06 .16 .08 .06 0 -.04Z" fill="#ff5a1e"/>',
  ball: '<circle r=".2" fill="#fff"/><path d="M0 -.08 L.08 -.02 L.05 .07 L-.05 .07 L-.08 -.02Z" fill="#222"/>',
  moon: '<path d="M.08 -.2 a.2 .2 0 1 0 .12 .3 a.16 .16 0 1 1 -.12 -.3z" fill="#ffd36b"/>',
};
