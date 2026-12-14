// Ranked play for the games: rank points (RP) from every match, tiers with divisions and stars, titles and cups.
// Tiers: Bronze I-III, Silver I-III, Gold I-IV, Platinum I-IV, Diamond I-IV, Heroic, Legend. Each division has
// 5 stars. Heroic and Legend have no divisions: their stars keep counting.
// Each tier has an emblem (a shield) that icon3d.js renders in 3D; the flat SVG stays as a fallback.

const T = [
  { id: 'bronze', n: 'برونزي', title: 'مبتدئ', c: '#c8763a', c2: '#f0b27a', from: 0, div: 3, step: 100 },
  { id: 'silver', n: 'فضي', title: 'مغامر', c: '#aab6c8', c2: '#f4f7fb', from: 300, div: 3, step: 150 },
  { id: 'gold', n: 'ذهبي', title: 'محارب', c: '#e8a419', c2: '#ffe48a', from: 750, div: 4, step: 200 },
  { id: 'plat', n: 'بلاتيني', title: 'فارس', c: '#2c9c90', c2: '#9ff5ea', from: 1550, div: 4, step: 250 },
  { id: 'diamond', n: 'ماسي', title: 'نخبة', c: '#3b6fd6', c2: '#a9d4ff', from: 2550, div: 4, step: 300 },
  { id: 'heroic', n: 'بطل', title: 'بطل', c: '#c0263f', c2: '#ff8a9c', from: 3750, div: 1, step: 0 },
  { id: 'legend', n: 'أسطوري', title: 'أسطورة لمّة', c: '#7a2bd6', c2: '#ffd36b', from: 5500, div: 1, step: 0 },
];
export const RANK_TIERS = T;
const ROMAN = ['I', 'II', 'III', 'IV'];
const OPEN_STAR = 150; // Heroic / Legend: one star per 150 RP above the tier start

// everything about a rank: tier, division (I = lowest), stars 0-5 inside it, progress to the next division
export function rankOf(rp) {
  rp = Math.max(0, Math.floor(+rp || 0));
  let i = T.length - 1; while (i > 0 && rp < T[i].from) i--;
  const tr = T[i], into = rp - tr.from;
  if (!tr.step) { const stars = Math.floor(into / OPEN_STAR); return { tier: tr, idx: i, div: '', stars, open: true, pct: (into % OPEN_STAR) / OPEN_STAR, rp, next: i < T.length - 1 ? T[i + 1].from - rp : 0 }; }
  const d = Math.min(tr.div - 1, Math.floor(into / tr.step)), inDiv = into - d * tr.step;
  const stars = Math.min(5, Math.floor(inDiv / (tr.step / 5)));
  const nextAt = d < tr.div - 1 ? tr.from + (d + 1) * tr.step : T[i + 1].from;
  return { tier: tr, idx: i, div: ROMAN[d], stars, open: false, pct: Math.min(1, inDiv / tr.step), rp, next: nextAt - rp };
}
export const rankName = (r) => r.tier.n + (r.div ? ' ' + r.div : '');

// points for one match. Practice against the computer gives a little and never takes points away.
export function rankDelta(res, rp, practice) {
  const r = rankOf(rp);
  if (practice) return res === 'win' ? 8 : 0;
  if (res === 'win') return 25 + (r.idx >= 5 ? 5 : 0);
  if (res === 'draw') return 6;
  return r.idx <= 1 ? -5 : r.idx <= 3 ? -12 : -18; // Bronze/Silver lose little, higher tiers lose more
}
export function applyRank(P, res, practice) {
  const before = rankOf(P.rp || 0), d = rankDelta(res, P.rp || 0, practice);
  P.rp = Math.max(before.idx >= 2 ? T[2].from : 0, (P.rp || 0) + d); // once you reach Gold you never drop below Gold
  const after = rankOf(P.rp);
  return { d: P.rp - before.rp, before, after, up: P.rp > before.rp && (after.idx > before.idx || after.div !== before.div) };
}
// the computer players get a fixed rank from their wins and level
export const botRp = (b, i = 0) => Math.min(7200, Math.round((b.w || 0) * 6 + (b.lv || 1) * 25 + ((i * 7919) % 97)));

// emblem SVGs (48x48): a shield in the tier colours with a star; higher tiers get wings and a crown
const wings = (c) => `<path d="M7 17C2 18 1 24 3 29c2-2 4-3 6-3-2 3-2 6-1 9 2-3 4-4 5-4z" fill="${c}"/><path d="M41 17c5 1 6 7 4 12-2-2-4-3-6-3 2 3 2 6 1 9-2-3-4-4-5-4z" fill="${c}"/>`;
const crown = (c) => `<path d="M15 9l3-6 3 4 3-5 3 5 3-4 3 6z" fill="${c}"/>`;
function svgOf(tr, i) {
  const shield = 'M24 6l15 6v11c0 10-7 17-15 21C16 40 9 33 9 23V12z', inner = 'M24 11l10 4v8c0 7-5 12-10 15-5-3-10-8-10-15v-8z';
  const star = 'M24 16l2.6 5.3 5.8.8-4.2 4.1 1 5.8L24 29.3l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z';
  return `<svg viewBox="0 0 48 48" aria-hidden="true">${i >= 4 ? wings(tr.c2) : ''}${i >= 5 ? crown('#ffd36b') : ''}<path d="${shield}" fill="${tr.c}"/><path d="${inner}" fill="${tr.c2}" opacity=".9"/><path d="${star}" fill="${i >= 6 ? '#ffd36b' : '#fff'}"/></svg>`;
}
export const RAW_RANK = Object.fromEntries(T.map((tr, i) => ['rk-' + tr.id, svgOf(tr, i)]));
// an emblem box (3D image when ready, flat SVG before)
export const emblem = (r, size = 40) => `<span class="rkemb" style="--s:${size}px"><span class="ga3d" data-ga="rk-${r.tier.id}">${RAW_RANK['rk-' + r.tier.id]}</span>${r.div ? `<i>${r.div}</i>` : ''}</span>`;
export const starsHtml = (r) => r.open ? `<span class="rkst open">★ ${r.stars}</span>` : `<span class="rkst">${'<b>★</b>'.repeat(r.stars)}${'<i>★</i>'.repeat(5 - r.stars)}</span>`;
