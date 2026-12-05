// Levels (XP), missions (main chain + 3 daily), outfits and the store.
import { G } from './core.js';
const S = () => G.save;
export const hooks = { onLevel: null, onMission: null, onXP: null };

// ------------------------------------------------ levels
export const MAX_LV = 60;
export const xpNeed = (lv) => Math.round(120 * Math.pow(lv, 1.45)); // XP from level lv to lv+1
export const pg = () => S().pg;
export const boostOn = () => pg().boost > Date.now();
export function gainXP(n) {
  const p = pg(); n = Math.round(n * (boostOn() ? 2 : 1)); if (n <= 0) return 0;
  p.xp += n;
  while (p.lv < MAX_LV && p.xp >= xpNeed(p.lv)) {
    p.xp -= xpNeed(p.lv); p.lv++;
    const cash = 400 * p.lv; S().cash += cash; p.gems += 10;
    if (hooks.onLevel) hooks.onLevel(p.lv, cash);
  }
  if (p.lv >= MAX_LV) p.xp = Math.min(p.xp, xpNeed(p.lv));
  if (hooks.onXP) hooks.onXP(n);
  return n;
}

// ------------------------------------------------ missions
// k = counter that has to reach n; st = a check on the save instead
export const MAIN = [
  { t: 'اسرق أول كشك', k: 'rob_kiosk', n: 1, xp: 80, cash: 300 },
  { t: 'بيع الغنيمة عند التاجر', k: 'fence', n: 1, xp: 80, cash: 300 },
  { t: 'اسرق عربية', k: 'car', n: 1, xp: 100, cash: 500 },
  { t: 'اهرب من البوليس', k: 'escape', n: 1, xp: 120, cash: 600 },
  { t: 'اسرق صراف آلي', k: 'rob_atm', n: 1, xp: 150, cash: 800, gems: 5 },
  { t: 'اشتري سلاح من السوق السودة', k: 'gun', n: 1, xp: 150, cash: 500 },
  { t: 'اكسب $5,000', k: 'earn', n: 5000, xp: 200, cash: 1000 },
  { t: 'اشتري مقر العصابة', st: (s) => s.base >= 1, xp: 300, cash: 2000, gems: 10 },
  { t: 'اسرق محل مجوهرات', k: 'rob_jewel', n: 1, xp: 300, cash: 2000 },
  { t: 'جنّد اتنين من الرجالة', st: (s) => s.crew >= 2, xp: 250, cash: 1500 },
  { t: 'اهرب من 3 نجوم', k: 'escape3', n: 1, xp: 350, cash: 2500 },
  { t: 'اشتري مزرعة', st: (s) => Object.values(s.biz).some((b) => b.own), xp: 400, cash: 3000, gems: 10 },
  { t: 'بيع 30 بضاعة أو مخدرات', k: 'sell', n: 30, xp: 400, cash: 3000 },
  { t: 'اقفل قفل من غير ولا غلطة', k: 'clean', n: 1, xp: 300, cash: 2000 },
  { t: 'اسرق البنك', k: 'rob_bank', n: 1, xp: 600, cash: 5000, gems: 15 },
  { t: 'عدّي من كمين من غير ما يمسكوك', k: 'post', n: 1, xp: 250, cash: 1500 },
  { t: 'وقّع 10 عساكر', k: 'cop', n: 10, xp: 500, cash: 4000 },
  { t: 'اسرق 10 عربيات', k: 'car', n: 10, xp: 500, cash: 4000 },
  { t: 'اشتري عربيتك الخاصة', st: (s) => !!s.myCar, xp: 500, cash: 3000, gems: 10 },
  { t: 'اهرب من 5 نجوم', k: 'escape5', n: 1, xp: 1000, cash: 10000, gems: 20 },
  { t: 'اكسب $100,000', k: 'earn', n: 100000, xp: 1200, cash: 15000, gems: 25 },
  { t: 'اسرق البنك 5 مرات', k: 'rob_bank', n: 5, xp: 1500, cash: 20000, gems: 25 },
  { t: 'وصّل المقر لآخر مستوى', st: (s) => s.base >= 3, xp: 2000, cash: 25000, gems: 30 },
  { t: 'اكسب $1,000,000', k: 'earn', n: 1000000, xp: 3000, cash: 50000, gems: 50 },
];
export const DAILY = [
  { id: 'kiosk', t: 'اسرق 3 أكشاك', k: 'rob_kiosk', n: 3, xp: 150, cash: 800, gems: 3 },
  { id: 'atm', t: 'اسرق 2 صراف', k: 'rob_atm', n: 2, xp: 200, cash: 1200, gems: 3 },
  { id: 'jewel', t: 'اسرق محل مجوهرات', k: 'rob_jewel', n: 1, xp: 250, cash: 1500, gems: 4 },
  { id: 'car', t: 'اسرق 3 عربيات', k: 'car', n: 3, xp: 150, cash: 800, gems: 3 },
  { id: 'escape', t: 'اهرب من البوليس مرتين', k: 'escape', n: 2, xp: 200, cash: 1000, gems: 3 },
  { id: 'sell', t: 'بيع 15 بضاعة', k: 'sell', n: 15, xp: 200, cash: 1200, gems: 3 },
  { id: 'earn', t: 'اكسب $10,000', k: 'earn', n: 10000, xp: 250, cash: 1500, gems: 4 },
  { id: 'clean', t: 'اقفل 2 قفل من غير غلط', k: 'clean', n: 2, xp: 200, cash: 1000, gems: 3 },
  { id: 'cop', t: 'وقّع 5 عساكر', k: 'cop', n: 5, xp: 250, cash: 1500, gems: 4 },
  { id: 'drive', t: 'سوق 3 كيلو', k: 'drive', n: 3000, xp: 150, cash: 800, gems: 3 },
  { id: 'post', t: 'عدّي من كمينين', k: 'post', n: 2, xp: 150, cash: 800, gems: 3 },
];
export const DAILY_ALL = { t: 'خلّص مهمات النهارده التلاتة', xp: 400, cash: 2000, gems: 10 };
const dayKey = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
export function daily() {
  const p = pg(), key = dayKey();
  if (!p.day || p.day.d !== key) {
    // the same 3 for everyone on the same day, picked from the date
    let h = 0; for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const pool = DAILY.map((x) => x.id), ids = [];
    while (ids.length < 3) { h = (h * 1103515245 + 12345) >>> 0; const i = h % pool.length; ids.push(pool.splice(i, 1)[0]); }
    p.day = { d: key, ids, c: {}, got: [], note: [] };
  }
  return p.day;
}
export const dailyList = () => daily().ids.map((id) => DAILY.find((x) => x.id === id)).filter(Boolean);
export const mainCur = () => MAIN[pg().main] || null;
export function progOf(m, cnt) { if (m.st) return m.st(S()) ? 1 : 0; return Math.min(1, (cnt[m.k] || 0) / m.n); }
export const countOf = (m, cnt) => (m.st ? (m.st(S()) ? 1 : 0) : Math.min(m.n, cnt[m.k] || 0));
function reward(m) { S().cash += m.cash || 0; pg().gems += m.gems || 0; gainXP(m.xp || 0); }
export function claimMain() {
  const m = mainCur(); if (!m || progOf(m, pg().cnt) < 1) return null;
  pg().main++; reward(m); return m;
}
export function claimDaily(id) {
  const d = daily(), m = id === 'all' ? DAILY_ALL : DAILY.find((x) => x.id === id);
  if (!m || d.got.includes(id)) return null;
  if (id === 'all' ? !dailyList().every((x) => d.got.includes(x.id)) : (!d.ids.includes(id) || progOf(m, d.c) < 1)) return null;
  d.got.push(id); reward(m); return m;
}
// anything ready to collect? (for the red dot)
export function claimable() {
  const m = mainCur(), d = daily();
  if (m && progOf(m, pg().cnt) >= 1) return true;
  if (dailyList().some((x) => !d.got.includes(x.id) && progOf(x, d.c) >= 1)) return true;
  return !d.got.includes('all') && dailyList().every((x) => d.got.includes(x.id));
}
export function checkMissions() {
  const p = pg(), m = mainCur(), d = daily();
  if (m && p.mainNote !== p.main && progOf(m, p.cnt) >= 1) { p.mainNote = p.main; if (hooks.onMission) hooks.onMission(m.t); }
  for (const x of dailyList()) if (!d.note.includes(x.id) && progOf(x, d.c) >= 1) { d.note.push(x.id); if (hooks.onMission) hooks.onMission(x.t); }
}
export function ev(name, n = 1) {
  const p = pg(), d = daily();
  p.cnt[name] = (p.cnt[name] || 0) + n; d.c[name] = (d.c[name] || 0) + n;
  checkMissions();
}

// ------------------------------------------------ outfits
const PLAYER_BASE = { skin: '#b07a52', hair: '#1b130d', beard: '#1b130d' };
export const OUTFITS = [
  { id: 'base', name: 'الأساسي', o: { shirt: '#e9e4da', jacket: '#262a33', pants: '#2b4a7a', jeans: true, shoes: '#f2f2f2', watch: true } },
  { id: 'sport', name: 'رياضي أحمر', cash: 3000, lv: 1, o: { shirt: '#c22d36', pants: '#1c1c1c', shoes: '#f2f2f2', stripe: '#c22d36', logo: '#ffffff' } },
  { id: 'tank', name: 'فانلة وسلسلة', cash: 5000, lv: 2, o: { shirt: '#f2ece0', shortSleeve: true, pants: '#2a2a2a', shoes: '#3a2e26', necklace: '#d8d8d8' } },
  { id: 'leather', name: 'جاكت جلد', cash: 8000, lv: 3, o: { shirt: '#f2f2f2', jacket: '#3a2418', pants: '#2b4a7a', jeans: true, shoes: '#3a2e26', watch: true } },
  { id: 'hoodie', name: 'كاب وهودي', cash: 12000, lv: 4, o: { shirt: '#2d79b5', jacket: '#2d79b5', pants: '#3a3a3a', cap: '#111111', shoes: '#f2f2f2', stripe: '#2d79b5' } },
  { id: 'suit', name: 'بدلة سودة', cash: 25000, lv: 6, o: { shirt: '#f2f2f2', jacket: '#15151a', pants: '#15151a', shoes: '#121212', collar: true, belt: '#000000', watch: true } },
  { id: 'camo', name: 'عسكري', cash: 40000, lv: 10, o: { shirt: '#5a6a3a', jacket: '#4a5a32', pants: '#5a5a3a', shoes: '#2a2218', belt: '#2a2218', cap: '#4a5a32', pattern: 'plaid' } },
  { id: 'gold', name: 'الزعيم الدهبي', gems: 60, lv: 5, o: { shirt: '#1c1c1c', jacket: '#b8902e', pants: '#1c1c1c', shoes: '#121212', necklace: '#e7c35a', watch: true, belt: '#e7c35a' } },
  { id: 'neon', name: 'نيون', gems: 120, lv: 8, o: { shirt: '#e85aa8', jacket: '#1d8a8a', pants: '#24212e', shoes: '#f2f2f2', stripe: '#e85aa8', logo: '#3dff8a' } },
  { id: 'king', name: 'ملك الليل', gems: 250, lv: 12, o: { shirt: '#111111', jacket: '#3a1d5a', pants: '#111111', shoes: '#121212', cap: '#3a1d5a', necklace: '#e7c35a', watch: true, belt: '#e7c35a' } },
];
export function outfitOpts(id) { const f = OUTFITS.find((x) => x.id === id) || OUTFITS[0]; return Object.assign({}, PLAYER_BASE, f.o); }

// ------------------------------------------------ store packs (bought with gems)
export const PACKS = [
  { id: 'start', name: 'باكيج المبتدئ', desc: 'لبس رياضي + $10,000 + 1,000 XP', gems: 60, give: { cash: 10000, xp: 1000, outfit: 'sport' }, once: true },
  { id: 'cash1', name: 'شنطة فلوس', desc: '+$5,000', gems: 20, give: { cash: 5000 } },
  { id: 'cash2', name: 'شوال فلوس', desc: '+$30,000', gems: 100, give: { cash: 30000 } },
  { id: 'cash3', name: 'خزنة البنك', desc: '+$150,000', gems: 400, give: { cash: 150000 } },
  { id: 'xp1', name: 'خبرة صغيرة', desc: '+500 XP', gems: 15, give: { xp: 500 } },
  { id: 'xp2', name: 'خبرة كبيرة', desc: '+3,000 XP', gems: 70, give: { xp: 3000 } },
  { id: 'boost', name: 'XP مضاعف لمدة ساعة', desc: 'كل الـ XP اللي تاخده ×2', gems: 50, give: { boost: 60 } },
];
// real-money gem packs: shown, but payment needs Google Play billing first
export const GEM_PACKS = [
  { gems: 100, price: '$0.99' }, { gems: 550, price: '$4.99', tag: '+10%' }, { gems: 1200, price: '$9.99', tag: '+20%' }, { gems: 3000, price: '$19.99', tag: 'الأوفر' },
];
export function buyPack(id) {
  const p = pg(), k = PACKS.find((x) => x.id === id);
  if (!k || p.gems < k.gems || (k.once && p.packs.includes(id))) return false;
  p.gems -= k.gems; if (k.once) p.packs.push(id);
  const g = k.give;
  if (g.cash) S().cash += g.cash;
  if (g.outfit && !p.outfits.includes(g.outfit)) p.outfits.push(g.outfit);
  if (g.boost) p.boost = Math.max(Date.now(), p.boost) + g.boost * 60000;
  if (g.xp) gainXP(g.xp / (boostOn() ? 2 : 1));
  return true;
}
export function buyOutfit(id) {
  const p = pg(), f = OUTFITS.find((x) => x.id === id);
  if (!f || p.outfits.includes(id) || p.lv < (f.lv || 1)) return false;
  if (f.gems) { if (p.gems < f.gems) return false; p.gems -= f.gems; } else { if (S().cash < (f.cash || 0)) return false; S().cash -= f.cash || 0; }
  p.outfits.push(id); return true;
}
