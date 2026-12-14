// Profile pictures for some of the computer players: about 6 in 10 have one, the rest keep the plain silhouette,
// like real people. A picture is made on the phone from the app's own GPU scenery (nebula, ocean, aurora...) with a
// random crop, zoom and colour shift, and often one of the 3D gift objects in front (rose, crown, ring...).
// No drawn cartoons and no photos of real people. The same bot always gets the same picture.
import { still } from './shaders.js';
import { giftThumbs3D, GIFT_CATALOG } from './gift3d.js';

const SH = ['sunset', 'aurora', 'ember', 'ocean', 'nebula', 'bokeh', 'rain', 'crystal', 'silk', 'gold', 'royal'];
const PX = 112;
let bgs = null, objs = [], ready = false;
const cache = new Map();

function h32(s) { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let x = a; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }
export const isBotUid = (u) => /^9\d{9}$/.test(String(u || ''));
export const hasBotPhoto = (u) => isBotUid(u) && h32(u) % 100 < 60;

function img(src) { const i = new Image(); i.src = src; return i; }
function load() {
  if (bgs) return; bgs = [];
  setTimeout(() => {
    try {
      for (const s of SH) { const u = still(s, 220, 220); if (u) bgs.push(img(u)); }
      const th = giftThumbs3D(Object.keys(GIFT_CATALOG)); for (const k in th) if (th[k]) objs.push(img(th[k]));
    } catch (e) { /* no WebGL: bots keep the silhouette */ }
    Promise.all([...bgs, ...objs].map((i) => (i.decode ? i.decode().catch(() => {}) : null))).then(() => { if (bgs.length) { ready = true; fill(); } });
  }, 900);
}
function make(uid) {
  const r = rng(h32(uid) ^ 0x9e3779b9), c = document.createElement('canvas'); c.width = c.height = PX;
  const x = c.getContext('2d'), bg = bgs[Math.floor(r() * bgs.length)];
  const z = 1 + r() * 1.4, w = 220 / z, sx = r() * (220 - w), sy = r() * (220 - w);
  x.filter = `hue-rotate(${Math.floor(r() * 360)}deg) saturate(${1 + r() * 0.5}) brightness(${0.85 + r() * 0.35})`;
  x.drawImage(bg, sx, sy, w, w, 0, 0, PX, PX); x.filter = 'none';
  if (objs.length && r() < 0.6) { // an object in front, with a soft glow under it
    const o = objs[Math.floor(r() * objs.length)], s = PX * (0.78 + r() * 0.3), ox = (PX - s) / 2 + (r() - 0.5) * 10, oy = (PX - s) / 2 + (r() - 0.3) * 10;
    const g = x.createRadialGradient(PX / 2, PX * 0.62, 2, PX / 2, PX * 0.62, PX * 0.5); g.addColorStop(0, 'rgba(255,255,255,.28)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, PX, PX); x.drawImage(o, ox, oy, s, s);
  }
  const v = x.createRadialGradient(PX / 2, PX / 2, PX * 0.3, PX / 2, PX / 2, PX * 0.75); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.35)');
  x.fillStyle = v; x.fillRect(0, 0, PX, PX);
  return c.toDataURL('image/jpeg', 0.84);
}
// the picture of a bot ('' when it has none, or while the pieces are still loading)
export function botPhoto(uid) {
  if (!hasBotPhoto(uid)) return '';
  if (cache.has(uid)) return cache.get(uid);
  load(); if (!ready) return '';
  let u = ''; try { u = make(uid); } catch (e) { u = ''; }
  cache.set(uid, u); return u;
}
// avatars drawn before the pictures were ready get them now
function fill() {
  document.querySelectorAll('[data-bph]').forEach((el) => { const u = botPhoto(el.dataset.bph); if (u) el.outerHTML = `<img src="${u}" alt="">`; });
}
