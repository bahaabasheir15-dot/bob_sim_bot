// Fair matchmaking and anti-collusion. Everything here is about how a player PLAYS (last 20 matches, level,
// ranked tier) and never about what they paid: VIP, gems, gifts and the shop do not enter the score.
// All numbers are whole numbers.
import { P, save, level, totals } from './econ.js';
import { rankOf } from './rank.js';
import { ECO, tierOfStake } from './economy.js';
import { randomBot } from './bots.js';

export const FAIR = {
  LAST: 20,          // matches that count for form
  BR0: 10, BR_STEP: 5, BR_MAX: 60, // bracket: +-10 points at first, +5 per second waited, at most +-60
  HIGH_TIER: 2,      // stake tier 2+ (advanced, elite) counts as a high-value match
  REPEAT_MAX: 2, REPEAT_MIN: 60, // at most 2 high-value matches against the same player per 60 minutes
};

// skill score 0..100: form 0..50 (wins 1, draws 0.5 over the last 20 real or practice matches, with a
// neutral 25 until there are 5), level 0..30, ranked tier 0..20
export function skillScore(p = P) {
  const mh = (p.mh || []).slice(0, FAIR.LAST), n = mh.length;
  const pts = mh.reduce((a, m) => a + (m.r === 'win' ? 2 : m.r === 'draw' ? 1 : 0), 0);
  const form = n < 5 ? 25 : Math.round((pts * 25) / n);
  const lv = Math.min(30, level(p.xp || 0) - 1);
  const tier = Math.min(20, rankOf(p.rp || 0).idx * 4);
  return Math.max(0, Math.min(100, form + lv + tier));
}
export const isNewbie = () => totals().n < ECO.NEWBIE_GAMES;
const tid = (v) => (v > 0 ? tierOfStake(v).id : 0); // 0 = a friendly match without a stake
export const bracket = (secs) => Math.min(FAIR.BR_MAX, FAIR.BR0 + FAIR.BR_STEP * Math.max(0, Math.floor(secs)));

// what a search announces about me
export const seekInfo = (stake) => ({ sk: skillScore(), st: tid(stake), nb: isNewbie() ? 1 : 0 });

// can I be paired with this searcher after waiting secs seconds?
export function canPair(other, stake, secs) {
  const mine = seekInfo(stake);
  if (other.sk == null) return mine.nb === 0; // an older app version: only players past the newbie games
  if ((+other.st || 0) !== mine.st) return 'tier';
  if ((+other.nb || 0) !== mine.nb) return 'newbie';
  if (Math.abs((+other.sk || 0) - mine.sk) > bracket(secs)) return 'bracket';
  if (repeatBlocked(String(other.uid), stake)) return 'repeat';
  return true;
}

// anti-collusion: the last opponents with the stake of each match
export function logOpponents(uids, stake) {
  const now = Date.now(); P.vs = (Array.isArray(P.vs) ? P.vs : []).filter((x) => now - x.t < 864e5);
  uids.filter(Boolean).forEach((u) => P.vs.push({ u: String(u), t: now, v: Math.max(0, stake | 0) }));
  P.vs = P.vs.slice(-80); save();
}
export function repeatBlocked(uid, stake) {
  if (tid(stake) < FAIR.HIGH_TIER) return false;
  const since = Date.now() - FAIR.REPEAT_MIN * 60000;
  const n = (P.vs || []).filter((x) => x.u === uid && x.t >= since && tid(x.v) >= FAIR.HIGH_TIER).length;
  return n >= FAIR.REPEAT_MAX;
}

// a computer player close to my level (never a much stronger one for a newbie)
export function nearBot(skip = new Set()) {
  const my = level(P.xp || 0), nb = isNewbie();
  let best = null, bd = 1e9;
  for (let k = 0; k < 14; k++) {
    const b = randomBot(skip); if (!b) continue;
    const d = Math.abs((b.lv || 1) - my) + (nb && (b.lv || 1) > my + 3 ? 50 : 0);
    if (d < bd) { bd = d; best = b; }
  }
  return best;
}

// the "balanced lobby" line shown before a match: tier, expected pool, score spread
export function lobbyInfo(stake, n, scores) {
  const tr = stake > 0 ? tierOfStake(stake) : { n: '' }, sc = (scores || []).filter((x) => x != null).map((x) => x | 0);
  const spread = sc.length > 1 ? Math.max(...sc) - Math.min(...sc) : 0;
  return { tier: tr.n, pool: (stake | 0) * (n | 0), spread, ok: spread <= FAIR.BR0 * 2, my: skillScore() };
}
