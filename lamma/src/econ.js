// The player's profile and the economy: coins (earned by playing), gems (bought), XP and levels,
// a 7-day daily reward, cosmetic items, VIP, and rewarded ads. Saved on this phone.
const KEY = 'lamma_profile_v1';
export const AVATARS = [
  { id: '😎', p: 0 }, { id: '🙂', p: 0 }, { id: '😺', p: 0 }, { id: '🦁', p: 0 }, { id: '🐯', c: 150 }, { id: '🦊', c: 150 },
  { id: '🐼', c: 200 }, { id: '🐸', c: 200 }, { id: '🦄', c: 400 }, { id: '🐲', c: 600 }, { id: '👽', c: 500 }, { id: '🤖', c: 300 },
  { id: '🥷', g: 30 }, { id: '🧞', g: 40 }, { id: '👑', g: 60 }, { id: '💎', vip: true },
];
export const FRAMES = [
  { id: '', name: 'بدون', p: 0 }, { id: 'gold', name: 'دهبي', c: 500 }, { id: 'mint', name: 'نعناعي', c: 400 }, { id: 'neon', name: 'نيون', c: 900 },
  { id: 'fire', name: 'نار', c: 1500 }, { id: 'rainbow', name: 'قوس قزح', g: 60 }, { id: 'galaxy', name: 'مجرّة', g: 90 }, { id: 'diamond', name: 'ماسي', vip: true },
];
export const THEMES = [
  { id: 'gold', name: 'دهبي', p: 0, c3: ['#ffe48a', '#ffc83d', '#e8a419', '#3b2500'] },
  { id: 'mint', name: 'نعناع', c: 300, c3: ['#b8ffe9', '#3de0c0', '#1fae93', '#03342a'] },
  { id: 'rose', name: 'وردي', c: 300, c3: ['#ffd1e1', '#ff7aa8', '#e04f84', '#3d0a1d'] },
  { id: 'ice', name: 'تلج', c: 600, c3: ['#e8f6ff', '#9fd8ff', '#5aa9e6', '#0b2a44'] },
  { id: 'wood', name: 'خشب', c: 800, c3: ['#f3d2a2', '#d39a5c', '#a06a35', '#2e1806'] },
  { id: 'royal', name: 'ملكي', g: 40, c3: ['#e9d3ff', '#a66bff', '#7a3fe0', '#fff'] },
  { id: 'vip', name: 'VIP أسود ودهب', vip: true, c3: ['#3a3a3a', '#151515', '#000', '#ffd66b'] },
];
export const GEM_PACKS = [{ g: 100, price: '$0.99' }, { g: 550, price: '$4.99', tag: '+10%' }, { g: 1200, price: '$9.99', tag: '+20%' }, { g: 3000, price: '$19.99', tag: 'الأوفر' }];
export const COIN_PACKS = [{ c: 1000, g: 20 }, { c: 6000, g: 100 }, { c: 15000, g: 220 }];
export const VIP_PRICE = '$2.99 / شهر';
export const DAILY = [{ c: 50 }, { c: 75 }, { c: 100 }, { c: 150 }, { c: 200 }, { c: 250 }, { c: 300, g: 10 }];
export const AD_COINS = 40, AD_MAX = 6;

const today = () => new Date().toISOString().slice(0, 10);
const yesterday = () => new Date(Date.now() - 864e5).toISOString().slice(0, 10);
function fresh() {
  return { name: '', av: '😎', frame: '', theme: 'gold', coins: 300, gems: 20, xp: 0, owned: { av: AVATARS.filter((a) => a.p === 0).map((a) => a.id), frame: [''], theme: ['gold'] },
    vip: 0, vipTrial: false, daily: { last: '', streak: 0 }, ads: { d: '', n: 0 }, stats: {}, sound: true, made: Date.now() };
}
export const P = (() => { try { return Object.assign(fresh(), JSON.parse(localStorage.getItem(KEY) || 'null') || {}); } catch (e) { return fresh(); } })();
export function save() { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) { /* storage full */ } }
export const level = (xp = P.xp) => Math.floor(Math.sqrt(xp / 120)) + 1;
export const lvlProgress = () => { const l = level(), a = 120 * (l - 1) ** 2, b = 120 * l ** 2; return (P.xp - a) / (b - a); };
export const isVip = () => P.vip > Date.now();
export const vipDays = () => Math.max(0, Math.ceil((P.vip - Date.now()) / 864e5));
export const me = () => ({ name: P.name || 'لاعب', av: P.av, frame: P.frame, lv: level(), vip: isVip() });

// after a match: coins and XP (VIP +50% coins)
export function reward(gameId, res) {
  const base = res === 'win' ? { c: 60, x: 50 } : res === 'draw' ? { c: 25, x: 25 } : { c: 15, x: 15 };
  const c = Math.round(base.c * (isVip() ? 1.5 : 1)), l0 = level();
  P.coins += c; P.xp += base.x;
  const st = P.stats[gameId] = P.stats[gameId] || { w: 0, l: 0, d: 0 };
  st[res === 'win' ? 'w' : res === 'draw' ? 'd' : 'l']++;
  const up = level() > l0; if (up) P.gems += 5;
  save(); return { c, x: base.x, up };
}
export function dailyState() {
  const t = today(), claimed = P.daily.last === t, cont = P.daily.last === yesterday() || claimed;
  const day = claimed ? P.daily.streak : cont ? P.daily.streak + 1 : 1;
  return { claimed, day: ((day - 1) % 7) + 1 };
}
export function claimDaily() {
  const d = dailyState(); if (d.claimed) return null;
  const r = DAILY[d.day - 1], k = isVip() ? 2 : 1;
  P.coins += r.c * k; P.gems += (r.g || 0) * k; P.daily = { last: today(), streak: P.daily.last === yesterday() ? P.daily.streak + 1 : 1 };
  save(); return { c: r.c * k, g: (r.g || 0) * k };
}
export function adsLeft() { if (P.ads.d !== today()) P.ads = { d: today(), n: 0 }; return AD_MAX - P.ads.n; }
export function adWatched() { adsLeft(); P.ads.n++; save(); }
export const owned = (kind, id) => P.owned[kind].includes(id);
export function buy(kind, item) {
  if (owned(kind, item.id)) return 'عندك';
  if (item.vip) return isVip() ? (P.owned[kind].push(item.id), save(), '') : 'للـ VIP بس';
  if (item.c && P.coins < item.c) return 'العملات مش كفاية';
  if (item.g && P.gems < item.g) return 'الجواهر مش كفاية';
  P.coins -= item.c || 0; P.gems -= item.g || 0; P.owned[kind].push(item.id); save(); return '';
}
export function coinPack(pk) { if (P.gems < pk.g) return 'الجواهر مش كفاية'; P.gems -= pk.g; P.coins += pk.c; save(); return ''; }
export function vipTrial() { if (P.vipTrial) return false; P.vipTrial = true; P.vip = Math.max(Date.now(), P.vip) + 864e5; save(); return true; }
