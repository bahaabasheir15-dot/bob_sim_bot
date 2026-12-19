// The weekly league: every player is in a group of 30 (the others are computer players) inside a tier.
// Matches give points (win 30, draw 10, loss 3). On Monday the top 5 go up a tier, the bottom 5 go down,
// and the top places get a prize.
import { P, save } from './econ.js';
import { bots, botCard } from './bots.js';

export const LEAGUES = [
  { n: 'البرونزي', c: '#d08a4e' }, { n: 'الفضي', c: '#c9d3e0' }, { n: 'الذهبي', c: '#ffd36b' },
  { n: 'البلاتيني', c: '#7fe3d4' }, { n: 'الماسي', c: '#8ec5ff' }, { n: 'الأسطوري', c: '#d79bff' },
];
export const LG_PTS = { win: 30, draw: 10, lose: 3 };
export const LG_SIZE = 30, LG_MOVE = 5;
const WEEK = 7 * 864e5;
const weekKey = (t = Date.now()) => Math.floor((t / 864e5 + 3) / 7); // weeks start on Monday (UTC)
export const weekEnds = () => (weekKey() + 1) * WEEK - 3 * 864e5;
const rng = (s) => () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
const hashStr = (x) => { let h = 7; for (const ch of String(x)) h = (h * 31 + ch.charCodeAt(0)) % 1e9; return h; };
export const prizeOf = (rank) => (rank === 1 ? { g: 50 } : rank === 2 ? { g: 30 } : rank === 3 ? { g: 20 } : rank <= 10 ? { c: 500 } : null);

function S() {
  if (!P.lg || typeof P.lg !== 'object') P.lg = { k: weekKey(), p: 0, t: 0 };
  if (P.lg.k !== weekKey()) roll();
  return P.lg;
}
// the 29 computer players of a week's group and their points at a moment of the week
function group(k, tier, at) {
  const all = bots(), r = rng(hashStr(P.uid) + k * 977 + tier * 131), out = [], used = new Set();
  const prog = Math.max(0, Math.min(1, (at - (k * WEEK - 3 * 864e5)) / WEEK)) ** 0.85;
  while (out.length < LG_SIZE - 1) { const i = Math.floor(r() * all.length); if (used.has(i)) continue; used.add(i);
    const top = (60 + r() * 700) * (1 + tier * 0.35); out.push({ ...botCard(all[i]), p: Math.round(top * prog) }); }
  return out;
}
export function table(k = S().k, mine = S().p, tier = S().t, at = Date.now()) {
  const me = { uid: P.uid, name: P.name || '', lv: 0, me: 1, p: mine };
  return [...group(k, tier, at), me].sort((a, b) => b.p - a.p || (a.me ? -1 : b.me ? 1 : 0)).map((x, i) => ({ ...x, rank: i + 1 }));
}
// a new week: settle last week (rank, prize, up/down) and start again
function roll() {
  const o = P.lg; const t = table(o.k, o.p, o.t || 0, (o.k + 1) * WEEK - 3 * 864e5 - 1); const rank = t.find((x) => x.me).rank;
  const tier = o.t || 0, up = o.p > 0 && rank <= LG_MOVE && tier < LEAGUES.length - 1, down = rank > LG_SIZE - LG_MOVE && tier > 0;
  const prize = o.p > 0 ? prizeOf(rank) : null;
  P.lg = { k: weekKey(), p: 0, t: tier + (up ? 1 : down ? -1 : 0), res: o.p > 0 || down ? { rank, up, down, from: tier, prize, got: 0 } : null };
}
export const lgState = () => S();
export function leagueTrack(res) { const s = S(); s.p += LG_PTS[res] || 0; }
export function takeLeaguePrize() { const s = S(); const r = s.res; if (!r || r.got) return null; r.got = 1; if (r.prize) { P.coins += r.prize.c || 0; P.gems += r.prize.g || 0; } save(); return r; }
