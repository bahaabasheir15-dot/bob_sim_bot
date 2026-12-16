// Lamma Legends cards: the catalogue, the player's collection, packs, the duel rules and trading.
// The pictures are assets/cards/<id>.webp (rendered offline from src/cardart.js).
import { P, save } from './econ.js';

// rarity: c = common (1-2 stars), r = rare (3-4 stars), u = ultra rare (5 stars)
// pw = power in the duel (attack / defence / magic), 1..99
export const LEGENDS = [
  // common
  ['guard_helm', 'خوذة الفارس', 'Knight Helm', 'c', 1, [34, 52, 10]],
  ['iron_shield', 'الدرع الحديدي', 'Iron Shield', 'c', 1, [18, 62, 12]],
  ['bronze_dagger', 'الخنجر البرونزي', 'Bronze Dagger', 'c', 1, [48, 14, 12]],
  ['lucky_horseshoe', 'حدوة الحظ', 'Lucky Horseshoe', 'c', 1, [20, 30, 46]],
  ['old_lantern', 'الفانوس القديم', 'Old Lantern', 'c', 1, [16, 28, 50]],
  ['hunting_bow', 'قوس الصيد', 'Hunting Bow', 'c', 1, [52, 16, 14]],
  ['brass_key', 'المفتاح النحاسي', 'Brass Key', 'c', 1, [14, 24, 54]],
  ['compass', 'بوصلة الرحالة', "Traveller's Compass", 'c', 1, [18, 30, 50]],
  ['campfire', 'نار المخيم', 'Campfire', 'c', 1, [44, 20, 30]],
  ['water_well', 'بئر الماء', 'Water Well', 'c', 1, [12, 48, 36]],
  ['village_gate', 'بوابة القرية', 'Village Gate', 'c', 1, [14, 60, 18]],
  ['stone_bridge', 'الجسر الحجري', 'Stone Bridge', 'c', 1, [12, 64, 16]],
  ['watchtower', 'برج المراقبة', 'Watchtower', 'c', 2, [38, 54, 14]],
  ['spell_book', 'كتاب التعاويذ', 'Spell Book', 'c', 2, [22, 20, 62]],
  ['woodcutter_axe', 'فأس الحطاب', "Woodcutter's Axe", 'c', 1, [56, 18, 8]],
  ['smith_hammer', 'سندان الحداد', "Blacksmith's Anvil", 'c', 2, [50, 40, 10]],
  ['fishing_boat', 'قارب الصيد', 'Fishing Boat', 'c', 1, [16, 36, 40]],
  ['merchant_chest', 'صندوق التاجر', "Merchant's Chest", 'c', 1, [10, 50, 38]],
  ['war_horn', 'بوق الحرب', 'War Horn', 'c', 2, [46, 22, 36]],
  ['treasure_map', 'خريطة الكنز', 'Treasure Map', 'c', 2, [14, 26, 60]],
  ['hourglass', 'الساعة الرملية', 'Hourglass', 'c', 2, [10, 34, 62]],
  ['coin_purse', 'كيس الذهب', 'Gold Purse', 'c', 1, [24, 34, 38]],
  ['candelabra', 'الشمعدان', 'Candelabra', 'c', 1, [30, 18, 48]],
  ['khanjar', 'الخنجر العربي', 'Arabian Khanjar', 'c', 2, [60, 20, 22]],
  ['dallah', 'دلة الضيافة', 'Dallah', 'c', 2, [20, 42, 44]],
  // rare
  ['emperor_crown', 'تاج الإمبراطور', "Emperor's Crown", 'r', 4, [40, 66, 74]],
  ['ruby_scepter', 'صولجان الياقوت', 'Ruby Scepter', 'r', 4, [58, 38, 78]],
  ['celestial_sword', 'السيف السماوي', 'Celestial Sword', 'r', 4, [82, 42, 50]],
  ['thunder_hammer', 'مطرقة البرق', 'Thunder Hammer', 'r', 4, [86, 50, 40]],
  ['elixir', 'إكسير الخلود', 'Elixir of Life', 'r', 3, [30, 56, 80]],
  ['sacred_amulet', 'التميمة المقدسة', 'Sacred Amulet', 'r', 3, [26, 70, 70]],
  ['golden_lion', 'الأسد الذهبي', 'Golden Lion', 'r', 4, [80, 64, 34]],
  ['magic_lamp', 'المصباح السحري', 'Magic Lamp', 'r', 4, [36, 44, 86]],
  ['royal_ring', 'خاتم الملك', "King's Ring", 'r', 3, [34, 54, 72]],
  ['crystal_rose', 'الوردة البلورية', 'Crystal Rose', 'r', 3, [28, 60, 74]],
  ['knight_crest', 'شعار الفرسان', 'Knights Crest', 'r', 3, [64, 74, 26]],
  ['royal_treasure', 'كنز الملوك', "Kings' Treasure", 'r', 4, [40, 70, 66]],
  ['dragon_egg', 'بيضة التنين', 'Dragon Egg', 'r', 4, [56, 72, 60]],
  ['astrolabe', 'الأسطرلاب', 'Astrolabe', 'r', 3, [24, 52, 84]],
  ['sun_shield', 'درع الشمس', 'Sun Shield', 'r', 3, [36, 86, 46]],
  // ultra rare
  ['dark_dragon', 'تنين الظلام', 'Dark Dragon', 'u', 5, [96, 78, 70]],
  ['ice_dragon', 'تنين الجليد', 'Ice Dragon', 'u', 5, [84, 88, 76]],
  ['flame_dragon', 'تنين اللهب', 'Flame Dragon', 'u', 5, [98, 70, 74]],
  ['star_storm', 'عاصفة النجوم', 'Star Storm', 'u', 5, [88, 60, 94]],
  ['cosmic_portal', 'بوابة الكون', 'Cosmic Portal', 'u', 5, [64, 80, 96]],
  ['throne_of_light', 'عرش النور', 'Throne of Light', 'u', 5, [62, 96, 86]],
  ['eternity_gem', 'جوهرة الخلود', 'Eternity Gem', 'u', 5, [70, 90, 92]],
  ['crystal_palace', 'القصر البلوري', 'Crystal Palace', 'u', 5, [60, 98, 84]],
  ['oracle_orb', 'كرة العرافة', 'Oracle Orb', 'u', 5, [58, 76, 99]],
  ['legend_crest', 'شعار الأساطير', 'Legends Crest', 'u', 5, [92, 92, 92]],
].map(([id, n, en, r, st, pw]) => ({ id, n, en, r, st, pw }));
export const LEG = Object.fromEntries(LEGENDS.map((c) => [c.id, c]));
export const RARITY = { c: { n: 'عادي', en: 'Common' }, r: { n: 'نادر', en: 'Rare' }, u: { n: 'نادر جداً', en: 'Ultra Rare' } };
export const cardImg = (id) => `cards/${id}.webp`;
export const power = (c) => c.pw[0] + c.pw[1] + c.pw[2];

// ------------------------------------------------ the player's cards: P.leg = { n: {id: count}, d: last free pack day, shown: id }
const today = () => new Date().toISOString().slice(0, 10);
function S() { if (!P.leg || typeof P.leg !== 'object') P.leg = { n: {}, d: '', ad: '', shown: '', new: [] }; if (!P.leg.n) P.leg.n = {}; if (!Array.isArray(P.leg.new)) P.leg.new = []; return P.leg; }
export const legCount = (id) => S().n[id] || 0;
export const legOwned = () => LEGENDS.filter((c) => legCount(c.id) > 0);
export const legProgress = () => ({ have: legOwned().length, all: LEGENDS.length });
export const isNewCard = (id) => S().new.includes(id);
export function seenCard(id) { const s = S(), i = s.new.indexOf(id); if (i >= 0) { s.new.splice(i, 1); save(); } }
export function addCard(id, n = 1) { const s = S(); if (!LEG[id]) return; if (!s.n[id]) s.new.push(id); s.n[id] = (s.n[id] || 0) + n; save(); }

// packs: 3 cards. Free once a day (after an ad), or bought with gems. The odds are shown in the pack sheet.
export const PACKS = {
  daily: { n: 3, odds: { c: 0.84, r: 0.14, u: 0.02 } },
  gold: { n: 3, g: 150, odds: { c: 0.62, r: 0.32, u: 0.06 }, sure: 'r' }, // at least one rare
  royal: { n: 5, g: 400, odds: { c: 0.45, r: 0.43, u: 0.12 }, sure: 'u' }, // at least one ultra rare
};
export const freePackReady = () => S().d !== today();
function pick(odds, rnd = Math.random) { const x = rnd(); const r = x < odds.u ? 'u' : x < odds.u + odds.r ? 'r' : 'c'; const pool = LEGENDS.filter((c) => c.r === r); return pool[Math.floor(rnd() * pool.length)].id; }
// open a pack: returns the card ids, or an error text
export function openPack(kind) {
  const pk = PACKS[kind]; if (!pk) return { err: 'خطأ' };
  if (kind === 'daily') { if (!freePackReady()) return { err: 'استلمت الباكج المجاني اليوم.. عد غداً' }; S().d = today(); }
  else { if (P.gems < pk.g) return { err: 'الجواهر غير كافية' }; P.gems -= pk.g; }
  const ids = Array.from({ length: pk.n }, () => pick(pk.odds));
  if (pk.sure && !ids.some((id) => LEG[id].r === pk.sure || (pk.sure === 'r' && LEG[id].r === 'u'))) { const pool = LEGENDS.filter((c) => c.r === pk.sure); ids[ids.length - 1] = pool[Math.floor(Math.random() * pool.length)].id; }
  for (const id of ids) addCard(id);
  save(); return { ids };
}

// spare copies can be melted into coins (the first copy always stays)
export const MELT = { c: 40, r: 250, u: 1500 };
export function melt(id) { const s = S(), c = LEG[id]; if (!c || (s.n[id] || 0) < 2) return 0; s.n[id]--; P.coins += MELT[c.r]; save(); return MELT[c.r]; }

// the card the player shows off on the profile and in the majlis
export const shownCard = () => (S().shown && legCount(S().shown) ? S().shown : '');
export function setShown(id) { S().shown = legCount(id) ? id : ''; save(); }

// trading: a spare copy goes to a friend as a direct message; the friend's app adds it when the message arrives
export function giveCard(id) { const s = S(); if ((s.n[id] || 0) < 2) return false; s.n[id]--; save(); return true; }

// ------------------------------------------------ the duel: 3 rounds, each round a stat is drawn; higher stat wins the round
export const STATS = [['هجوم', 'Attack', '⚔️'], ['دفاع', 'Defence', '🛡️'], ['سحر', 'Magic', '✨']];
export function botHand(level = 1, rnd = Math.random) { // a bot's hand of 3, a bit stronger as the player's collection grows
  const odds = level > 2 ? { c: 0.5, r: 0.38, u: 0.12 } : level > 1 ? { c: 0.65, r: 0.3, u: 0.05 } : { c: 0.8, r: 0.18, u: 0.02 };
  const h = new Set(); while (h.size < 3) h.add(pick(odds, rnd)); return [...h];
}
export const DUEL_PRIZE = { win: 120, draw: 40, lose: 15 };
export function duelResult(res) { P.coins += DUEL_PRIZE[res]; const s = S(); s.w = (s.w || 0) + (res === 'win' ? 1 : 0); s.p = (s.p || 0) + 1; save(); return DUEL_PRIZE[res]; }
