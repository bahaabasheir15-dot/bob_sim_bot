// Unified economy: the one place for every rate, price rule, bonus, fee, cap and payout split.
// Two currencies: gems (bought, VIP, luxury gifts) and coins (earned by playing, spent on daily things).
// All prices are tied to two reference numbers: GEM_COIN (1 gem = 50 coins) and ROUND (what one medium round pays).
// Nothing here reads or writes the player: econ.js keeps the state and calls these rules.

export const ECO = {
  GEM_COIN: 50, // 1 gem is worth 50 coins everywhere (coin packs, shop worth, resale)
  ROUND: 100, // coins one medium round pays on average (win reward + bonus); shop prices are counted in rounds
  // real-money gem packs: the bonus grows slowly and never passes 25%
  GEM_PACKS: [{ base: 100, bonus: 0, usd: 0.99 }, { base: 500, bonus: 5, usd: 4.99 }, { base: 1000, bonus: 10, usd: 9.99 }, { base: 2000, bonus: 15, usd: 19.99 }, { base: 5000, bonus: 25, usd: 49.99 }],
  // gems -> coins: the reference rate plus a small bonus for bigger packs (max 20%)
  COIN_PACKS: [{ g: 20, bonus: 0 }, { g: 100, bonus: 10 }, { g: 250, bonus: 20 }],
  // VIP tier -> shop discount % and bonus % on match and mission coins. VIP never changes luck or win chances.
  VIP_DISC: { 0: 0, 1: 5, 2: 10, 3: 15 },
  VIP_BONUS: { 0: 0, 1: 10, 2: 20, 3: 30 },
  // selling an item back: 65% of what was paid, then a 15% platform fee on that -> about 55% back
  SELL_BACK: 65, SELL_FEE: 15, SELL_DAY: 5,
  // daily caps against farming and abuse
  CAPS: { giftGemsIn: 3000, giftCoinsIn: 60000, privCoins: 300, sells: 5, shayebGems: 60 },
  PRIV_RATE: 50, // private/friendly rooms pay 50% of the normal match coins (and stop at the daily cap)
  // shop price bands per category, in rounds (min..max): every price is pulled inside its band
  BANDS: { av: [1.5, 6], frame: [4, 15], theme: [3, 8], dice: [8, 12], dom: [15, 20], bubble: [4, 9], ent: [15, 30], deco: [12, 20], fx: [22, 30],
    bg: [25, 30], tok: [12, 15], card: [16, 20], pnl: [10, 30], lboard: [25, 30], hang: [12, 18], stk: [8, 11], ride: [35, 40] },
  // gift tiers by price in gems (coin gifts are always light)
  GIFT_TIERS: [{ id: 'light', n: 'هدايا خفيفة', max: 30 }, { id: 'prime', n: 'هدايا مميزة', max: 149 }, { id: 'show', n: 'هدايا الاستعراض', max: Infinity }],
  // entry tiers for matches played for coins. A tier opens when its smallest entry is at most SAFE% of your coins.
  SAFE: 20,
  TIERS: [
    { id: 1, n: 'مبتدئين', stakes: [100, 250], gem: 5 },
    { id: 2, n: 'متقدمين', stakes: [500, 1000], gem: 10 },
    { id: 3, n: 'نخبة', stakes: [2500, 5000], gem: 20 },
  ],
  // الشايب (4 players): share of the pool in basis points (1/100 of a percent) by finishing place
  SHAYEB_SPLIT: [3750, 3125, 3125, 0],
  SHAYEB_FEE: 0, // platform fee in % taken from the pool before the split (0 = none)
  // a new player: enough coins for 6 rounds of the lowest tier, a 3-day trial frame and first-days tasks
  WELCOME: { coins: 600, gems: 20, frame: 'galaxy', days: 3 },
  NEWBIE_GAMES: 8, // the first 8 matches are protected (opponents near your level, beginner tier only)
};

const ri = (x) => Math.round(x);
export const gemsToCoins = (g) => ri(g * ECO.GEM_COIN);
export const worthCoins = (it) => (it.g || 0) * ECO.GEM_COIN + (it.c || 0);
export const gemPacks = () => ECO.GEM_PACKS.map((p) => ({ g: ri(p.base * (1 + p.bonus / 100)), base: p.base, bonus: p.bonus, price: '$' + p.usd.toFixed(2), tag: p.bonus ? '+' + p.bonus + '%' : '' }));
export const coinPacks = () => ECO.COIN_PACKS.map((p) => ({ g: p.g, c: ri(p.g * ECO.GEM_COIN * (1 + p.bonus / 100)), bonus: p.bonus }));

// a clean price inside the category band (coins: steps of 50 or 100; gems: whole numbers)
export function bandPrice(kind, it) {
  const b = ECO.BANDS[kind]; if (!b || it.vip || it.ev) return it;
  const lo = b[0] * ECO.ROUND, hi = b[1] * ECO.ROUND, out = { ...it };
  if (it.c) { const c = Math.min(hi, Math.max(lo, it.c)); out.c = c >= 1000 ? Math.round(c / 100) * 100 : Math.round(c / 50) * 50; }
  if (it.g) { const g = Math.min(hi * 4, Math.max(lo / ECO.GEM_COIN, it.g)); out.g = Math.max(1, ri(g)); } // gem items may be up to 4x the coin band (luxury)
  return out;
}
// what a VIP pays: the discount is applied to coins and gems, never below 1
export const discount = (vt) => ECO.VIP_DISC[vt || 0] || 0;
export function priceFor(it, vt) {
  const d = discount(vt); if (!d || it.vip || it.ev) return { c: it.c || 0, g: it.g || 0, d: 0 };
  return { c: it.c ? Math.max(1, Math.floor((it.c * (100 - d)) / 100)) : 0, g: it.g ? Math.max(1, Math.floor((it.g * (100 - d)) / 100)) : 0, d };
}
export const vipBonus = (vt, coins) => Math.floor((coins * (ECO.VIP_BONUS[vt || 0] || 0)) / 100);
// selling back: what you get for what you paid
export function sellQuote(paid) {
  const gross = Math.floor((paid * ECO.SELL_BACK) / 100), fee = Math.ceil((gross * ECO.SELL_FEE) / 100);
  return { gross, fee, net: Math.max(0, gross - fee) };
}
export const giftTier = (gf) => (gf.c && !gf.g ? ECO.GIFT_TIERS[0] : ECO.GIFT_TIERS.find((x) => (gf.g || 0) <= x.max));

// entry tiers for a balance: open (smallest entry within SAFE%), and the best one to suggest
export const safeMax = (coins) => Math.floor((coins * ECO.SAFE) / 100);
export function tiersFor(coins, newbie) {
  const cap = safeMax(coins);
  return ECO.TIERS.map((tr) => ({ ...tr, open: tr.stakes[0] <= cap && (!newbie || tr.id === 1), stakes: tr.stakes.map((v) => ({ v, ok: v <= cap && (!newbie || tr.id === 1) })) }));
}
export function suggestStake(coins, newbie) {
  const ok = tiersFor(coins, newbie).flatMap((tr) => tr.stakes.filter((s) => s.ok).map((s) => ({ v: s.v, tier: tr.id })));
  return ok.length ? ok[Math.max(0, Math.floor((ok.length - 1) / 2))] : { v: 0, tier: 0 }; // the middle safe choice, not the biggest
}
export const tierOfStake = (v) => (ECO.TIERS.find((tr) => tr.stakes.includes(v)) || ECO.TIERS.find((tr) => v <= tr.stakes[1]) || ECO.TIERS[ECO.TIERS.length - 1]);

// الشايب payout. pool = entry x players. Places: 0 = first out ... 3 = left with the Shayeb.
// Each share is floored; the remainder (from rounding) goes to the first place, so the pool is paid in full and never more.
export function shayebSplit(pool, nPlayers = 4) {
  const sp = ECO.SHAYEB_SPLIT.slice(0, nPlayers);
  if (nPlayers < 4) { const lost = ECO.SHAYEB_SPLIT.slice(nPlayers - 1, 3).reduce((a, b) => a + b, 0); sp[0] += lost; sp[nPlayers - 1] = 0; }
  const pay = sp.map((bp) => Math.floor((pool * bp) / 10000)), rest = pool - pay.reduce((a, b) => a + b, 0);
  pay[0] += rest; return pay;
}
export const shayebPool = (entry, n) => Math.floor(((entry | 0) * (n | 0) * (100 - ECO.SHAYEB_FEE)) / 100);
// one key per (match, player): the same match is never paid twice
export const payKey = (gid, uid) => 'p:' + gid + ':' + uid;
