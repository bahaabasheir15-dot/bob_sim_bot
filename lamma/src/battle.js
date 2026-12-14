// Majlis battle: the first 7 days of every month the rooms compete on support (gift value). Each battle starts
// from zero. A room's points give it a tier (bronze .. legend); the top 3 of the last battle carry a cup.
// Players get the same tiers for the support they gave during the battle (smaller thresholds).
import { t } from './i18n.js';
export const BATTLE_DAYS = 7;
export const TIERS = [
  { id: 'bronze', n: 'برونزي', min: 2000, c: '#d08a4e', g: 'linear-gradient(135deg,#f0b27a,#8a4b1c)' },
  { id: 'silver', n: 'فضي', min: 10000, c: '#cfd8e6', g: 'linear-gradient(135deg,#f4f7fb,#7f8aa0)' },
  { id: 'gold', n: 'ذهبي', min: 40000, c: '#ffd25a', g: 'linear-gradient(135deg,#fff1a8,#c08a12)' },
  { id: 'plat', n: 'بلاتيني', min: 120000, c: '#7ef0e0', g: 'linear-gradient(135deg,#d9fffa,#2c9c90)' },
  { id: 'diamond', n: 'ماسي', min: 300000, c: '#8fc8ff', g: 'linear-gradient(135deg,#e3f2ff,#3b6fd6)' },
  { id: 'legend', n: 'أسطوري', min: 800000, c: '#ff7ad9', g: 'linear-gradient(135deg,#ffd0f2,#8a2be2 55%,#ff9a3d)' },
];
export const PLAYER_DIV = 5; // a player's tier needs a fifth of a room's points
export const giftValue = (gf) => (gf.c || 0) + (gf.g || 0) * 50;
const pad = (n) => String(n).padStart(2, '0');
export function battleState(now = Date.now()) {
  const d = new Date(now), y = d.getFullYear(), m = d.getMonth();
  const start = new Date(y, m, 1).getTime(), end = new Date(y, m, 1 + BATTLE_DAYS).getTime();
  const on = now >= start && now < end, key = y + '-' + pad(m + 1);
  const prev = new Date(y, m - 1, 1), prevKey = prev.getFullYear() + '-' + pad(prev.getMonth() + 1);
  return { on, key: on ? key : '', last: on ? prevKey : key, ends: end, next: new Date(y, m + 1, 1).getTime() };
}
export function tierOf(points, div = 1) {
  let t = null; for (const x of TIERS) if (points >= x.min / div) t = x; return t;
}
export function nextTier(points, div = 1) { return TIERS.find((x) => points < x.min / div) || null; }
export const CUPS = ['🏆', '🥈', '🥉'];
export function tierBadge(points, div = 1, small) {
  const x = tierOf(points, div); if (!x) return '';
  return `<span class="tierb ${small ? 'sm' : ''} t-${x.id}" style="--tg:${x.g}">${t(x.n)}</span>`;
}
export function leftText(ms) {
  const s = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  return d ? `${d}d ${h}h` : `${h}h ${m}m`;
}
