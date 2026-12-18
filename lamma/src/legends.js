// Lamma Legends cards: the catalogue, the player's collection, packs, the duel rules and trading.
// The pictures are assets/cards/<id>.webp (rendered offline from src/cardart.js).
import { P, save } from './econ.js';

// rarity: c = common (1-2 stars), r = rare (3-4 stars), u = ultra rare (5 stars)
// pw = power in the duel (attack / defence / magic), 1..99. The list and names are the user's design.
export const LEGENDS = [
  // common: the village (pictures supplied by the user)
  ['guard_knight', 'فارس الحراسة', 'Guard Knight', 'c', 1, [40, 52, 12]],
  ['scout_falcon', 'الصقر الكشاف', 'Scout Falcon', 'c', 1, [46, 20, 30]],
  ['lucky_charm', 'تميمة الحظ', 'Lucky Charm', 'c', 1, [14, 30, 52]],
  ['novice_warrior', 'المحارب المبتدئ', 'Novice Warrior', 'c', 1, [44, 36, 10]],
  ['village_gate', 'بوابة القرية', 'Village Gate', 'c', 1, [10, 60, 22]],
  ['herbalist', 'العشّاب', 'Herbalist', 'c', 1, [14, 30, 50]],
  ['moon_rabbit', 'أرنب القمر', 'Moon Rabbit', 'c', 2, [18, 28, 56]],
  ['river_spirit', 'روح النهر', 'River Spirit', 'c', 2, [24, 34, 58]],
  ['iron_squire', 'المساعد الحديدي', 'Iron Squire', 'c', 1, [42, 48, 8]],
  ['lantern_keeper', 'حارس الفانوس', 'Lantern Keeper', 'c', 1, [30, 38, 36]],
  // common: elite and warriors
  ['silver_paladin', 'الفارس الفضي', 'Silver Paladin', 'c', 2, [52, 56, 26]],
  ['desert_ranger', 'جوّال الصحراء', 'Desert Ranger', 'c', 2, [56, 30, 28]],
  ['shield_maiden', 'عذراء الدرع', 'Shield Maiden', 'c', 2, [40, 62, 20]],
  ['royal_champion', 'بطل المملكة', 'Royal Champion', 'c', 2, [60, 50, 18]],
  ['shadow_assassin', 'مغتال الظلال', 'Shadow Assassin', 'c', 2, [64, 18, 40]],
  ['griffin_rider', 'راكب الغريفين', 'Griffin Rider', 'c', 2, [58, 40, 34]],
  ['sun_vanguard', 'طليعة الشمس', 'Sun Vanguard', 'c', 2, [50, 60, 30]],
  ['veteran_archer', 'الرامي المخضرم', 'Veteran Archer', 'c', 2, [62, 24, 30]],
  ['midnight_duelist', 'مبارز منتصف الليل', 'Midnight Duelist', 'c', 2, [64, 30, 28]],
  ['frost_warden', 'حارس الصقيع', 'Frost Warden', 'c', 2, [44, 58, 38]],
  // common: the new set (pictures made by the owner in Gemini, docs/card_prompts_100.md)
  ['spice_merchant', 'تاجر التوابل', 'Spice Merchant', 'c', 1, [16, 28, 44]],
  ['village_smith', 'حداد القرية', 'Village Smith', 'c', 1, [48, 40, 8]],
  ['oud_minstrel', 'عازف العود الجوّال', 'Oud Minstrel', 'c', 1, [12, 26, 54]],
  ['royal_cook', 'الطباخ الملكي', 'Royal Cook', 'c', 1, [20, 42, 24]],
  ['banner_bearer', 'حامل الراية', 'Banner Bearer', 'c', 2, [42, 54, 22]],
  ['camel_rider', 'فارس الجمل', 'Camel Rider', 'c', 2, [56, 38, 16]],
  ['spear_thrower', 'رامي الرمح', 'Spear Thrower', 'c', 1, [52, 22, 12]],
  ['woodcutter', 'الحطّاب', 'Woodcutter', 'c', 1, [50, 34, 8]],
  ['wise_raven', 'الغراب الحكيم', 'Wise Raven', 'c', 2, [22, 24, 60]],
  ['forest_hedgehog', 'قنفذ الغابة', 'Forest Hedgehog', 'c', 1, [20, 50, 24]],
  ['sand_cat', 'قط الرمال', 'Sand Cat', 'c', 1, [36, 22, 30]],
  ['stone_tortoise', 'سلحفاة الحجر', 'Stone Tortoise', 'c', 2, [10, 66, 30]],
  ['carrier_pigeon', 'الحمامة الزاجلة', 'Carrier Pigeon', 'c', 1, [18, 20, 40]],
  ['fennec_fox', 'ثعلب الفنك', 'Fennec Fox', 'c', 1, [30, 24, 40]],
  ['snow_pup', 'جرو الثلج', 'Snow Pup', 'c', 1, [38, 30, 22]],
  ['sacred_scarab', 'الجعران المقدس', 'Sacred Scarab', 'c', 2, [24, 48, 52]],
  ['royal_bee', 'النحلة الملكية', 'Royal Bee', 'c', 1, [40, 18, 34]],
  ['golden_scorpion', 'العقرب الذهبي', 'Golden Scorpion', 'c', 2, [58, 40, 18]],
  ['crowned_frog', 'الضفدع المتوّج', 'Crowned Frog', 'c', 1, [16, 30, 50]],
  ['oak_squirrel', 'سنجاب البلوط', 'Oak Squirrel', 'c', 1, [32, 20, 28]],
  ['crystal_snail', 'حلزون الكريستال', 'Crystal Snail', 'c', 1, [8, 62, 40]],
  ['net_fisher', 'صياد الشباك', 'Net Fisher', 'c', 1, [30, 34, 26]],
  ['young_shepherd', 'الراعي الصغير', 'Young Shepherd', 'c', 1, [22, 36, 30]],
  ['mountain_goat', 'الماعز الجبلي', 'Mountain Goat', 'c', 1, [40, 44, 10]],
  ['mushroom_sprite', 'روح الفطر', 'Mushroom Sprite', 'c', 2, [14, 36, 60]],
  ['candle_spirit', 'روح الشمعة', 'Candle Spirit', 'c', 1, [30, 14, 52]],
  ['wooden_puppet', 'الدمية الخشبية', 'Clockwork Puppet', 'c', 1, [36, 42, 20]],
  ['scarecrow', 'الفزّاعة', 'Scarecrow', 'c', 1, [20, 40, 32]],
  ['clay_soldier', 'جندي الطين', 'Clay Soldier', 'c', 2, [46, 56, 14]],
  ['dwarf_miner', 'القزم المنقّب', 'Dwarf Miner', 'c', 2, [50, 52, 20]],
  ['little_fairy', 'الجنّية الصغيرة', 'Little Fairy', 'c', 1, [10, 22, 62]],
  ['bridge_troll', 'غول الجسر', 'Bridge Troll', 'c', 2, [54, 62, 8]],
  ['sand_pirate', 'قرصان الرمال', 'Sand Pirate', 'c', 2, [58, 30, 24]],
  ['ship_sailor', 'البحّار', 'Sailor', 'c', 1, [40, 36, 16]],
  ['forest_scout', 'كشّاف الغابة', 'Forest Scout', 'c', 1, [38, 26, 32]],
  ['apprentice_mage', 'الساحر المتدرب', 'Apprentice Mage', 'c', 1, [18, 24, 56]],
  ['star_gazer', 'راصد النجوم', 'Star Gazer', 'c', 1, [12, 26, 58]],
  ['flower_seller', 'بائعة الورد', 'Flower Seller', 'c', 1, [10, 30, 48]],
  ['war_drummer', 'الطبّال', 'War Drummer', 'c', 1, [44, 32, 26]],
  ['night_watchman', 'الحارس الليلي', 'Night Watchman', 'c', 2, [46, 58, 18]],
  ['little_pony', 'المهر الصغير', 'Little Pony', 'c', 1, [32, 34, 22]],
  ['mountain_eagle', 'نسر الجبل', 'Mountain Eagle', 'c', 2, [60, 26, 30]],
  ['little_octopus', 'الأخطبوط الصغير', 'Little Octopus', 'c', 1, [26, 32, 40]],
  ['moon_fish', 'سمكة القمر', 'Moon Fish', 'c', 1, [14, 30, 54]],
  ['chameleon', 'الحرباء', 'Chameleon', 'c', 1, [24, 30, 46]],
  // rare: mystic and elements
  ['astral_mage', 'ساحر النجوم', 'Astral Mage', 'r', 4, [40, 44, 84]],
  ['flame_sorcerer', 'ساحر اللهب', 'Flame Sorcerer', 'r', 4, [76, 34, 72]],
  ['thunder_caller', 'مستدعي الرعد', 'Thunder Caller', 'r', 4, [80, 38, 66]],
  ['forest_druid', 'حكيم الغابة', 'Forest Druid', 'r', 3, [36, 62, 70]],
  ['alchemy_master', 'سيد الخيمياء', 'Alchemy Master', 'r', 3, [30, 50, 78]],
  ['rune_scribe', 'كاتب الرون', 'Rune Scribe', 'r', 3, [28, 48, 80]],
  ['dream_weaver', 'ناسجة الأحلام', 'Dream Weaver', 'r', 3, [26, 52, 82]],
  ['sand_oracle', 'عرّاف الرمال', 'Sand Oracle', 'r', 3, [34, 50, 78]],
  ['wind_weaver', 'ناسج الرياح', 'Wind Weaver', 'r', 3, [58, 40, 70]],
  ['void_seer', 'بصير الفراغ', 'Void Seer', 'r', 4, [50, 40, 86]],
  ['lake_sorceress', 'سيدة البحيرة', 'Lake Sorceress', 'r', 4, [44, 56, 84]],
  // rare: fortresses and places
  ['citadel_bastion', 'حصن القلعة', 'Citadel Bastion', 'r', 4, [50, 88, 24]],
  ['treasury_vault', 'خزينة المملكة', 'Treasury Vault', 'r', 3, [20, 80, 54]],
  ['clockwork_tower', 'برج الساعة', 'Clockwork Tower', 'r', 3, [54, 66, 50]],
  ['sanctuary_shrine', 'مزار السلام', 'Sanctuary Shrine', 'r', 3, [22, 70, 76]],
  ['astronomy_observatory', 'مرصد الفلك', 'Astronomy Observatory', 'r', 3, [30, 56, 80]],
  ['royal_arena', 'الساحة الملكية', 'Royal Arena', 'r', 4, [74, 66, 30]],
  ['crystal_cavern', 'كهف البلورات', 'Crystal Cavern', 'r', 3, [32, 70, 72]],
  ['ancient_library', 'المكتبة العتيقة', 'Ancient Library', 'r', 4, [24, 58, 88]],
  ['whispering_woods', 'الغابة الهامسة', 'Whispering Woods', 'r', 3, [40, 64, 70]],
  ['sunken_galleon', 'السفينة الغارقة', 'Sunken Galleon', 'r', 4, [52, 72, 58]],
  // rare: warriors, beasts and wonders
  ['storm_knight', 'فارس العاصفة', 'Storm Knight', 'r', 4, [78, 60, 40]],
  ['frost_witch', 'ساحر الصقيع', 'Frost Mage', 'r', 4, [42, 50, 84]],
  ['temple_guardian', 'حارس المعبد', 'Temple Guardian', 'r', 4, [60, 86, 26]],
  ['moon_samurai', 'ساموراي القمر', 'Moon Samurai', 'r', 4, [84, 52, 40]],
  ['red_samurai', 'الساموراي الأحمر', 'Red Samurai', 'r', 3, [80, 56, 20]],
  ['golden_archer', 'الرامية الذهبية', 'Golden Archer', 'r', 4, [82, 40, 46]],
  ['elf_archer', 'رامية الغابة', 'Forest Archer', 'r', 3, [76, 36, 50]],
  ['dragon_hunter', 'صائد التنانين', 'Dragon Hunter', 'r', 4, [84, 58, 30]],
  ['crossbow_hunter', 'صياد الوادي', 'Valley Hunter', 'r', 3, [74, 50, 24]],
  ['beast_master', 'سيد الوحوش', 'Beast Master', 'r', 4, [72, 56, 56]],
  ['shadow_leopard', 'فهد الظل', 'Shadow Leopard', 'r', 4, [82, 44, 58]],
  ['snow_leopard', 'فهد الثلج', 'Snow Leopard', 'r', 3, [74, 48, 52]],
  ['silver_wolf', 'الذئب الفضي', 'Silver Wolf', 'r', 3, [76, 50, 44]],
  ['fire_eagle', 'النسر الناري', 'Fire Eagle', 'r', 4, [80, 36, 64]],
  ['ice_stallion', 'الجواد الجليدي', 'Ice Stallion', 'r', 4, [62, 58, 70]],
  ['storm_shark', 'قرش العاصفة', 'Storm Shark', 'r', 4, [86, 50, 40]],
  ['island_turtle', 'سلحفاة الجزيرة', 'Island Turtle', 'r', 4, [30, 92, 54]],
  ['coral_turtle', 'سلحفاة المرجان', 'Coral Turtle', 'r', 3, [24, 80, 50]],
  ['mountain_fort', 'قلعة الجبل', 'Mountain Fort', 'r', 4, [46, 92, 30]],
  ['floating_city', 'المدينة العائمة', 'Floating City', 'r', 4, [34, 70, 86]],
  ['magic_bazaar', 'السوق السحري', 'Magic Bazaar', 'r', 3, [30, 54, 80]],
  ['night_market', 'سوق الليل', 'Night Market', 'r', 3, [28, 50, 74]],
  ['sea_lighthouse', 'منارة البحر', 'Sea Lighthouse', 'r', 3, [26, 78, 62]],
  ['enchanted_oasis', 'الواحة المسحورة', 'Enchanted Oasis', 'r', 4, [24, 66, 88]],
  ['desert_gate', 'بوابة الصحراء', 'Desert Gate', 'r', 4, [36, 88, 60]],
  // ultra rare: legendary beasts
  ['golden_lion', 'الأسد الذهبي', 'Golden Lion', 'u', 5, [94, 82, 60]],
  ['phoenix_hatchling', 'فرخ العنقاء', 'Phoenix Hatchling', 'u', 5, [82, 64, 92]],
  ['emerald_serpent', 'ثعبان الزمرد', 'Emerald Serpent', 'u', 5, [86, 74, 80]],
  ['dire_wolf', 'الذئب الجسور', 'Dire Wolf', 'u', 5, [92, 76, 58]],
  ['pegasus_wing', 'بيغاسوس المجنح', 'Pegasus Wing', 'u', 5, [72, 80, 90]],
  ['obsidian_gargoyle', 'غرغول الأوبسيديان', 'Obsidian Gargoyle', 'u', 5, [80, 96, 62]],
  ['ice_dragon', 'تنين الجليد', 'Ice Dragon', 'u', 5, [90, 84, 84]],
  ['bronze_golem', 'غولم البرونز', 'Bronze Golem', 'u', 5, [88, 98, 50]],
  ['starry_fox', 'ثعلب النجوم', 'Starry Fox', 'u', 5, [70, 66, 98]],
  ['eldritch_stag', 'وعل الغابة العظيم', 'Eldritch Stag', 'u', 5, [76, 86, 92]],
  // ultra rare: myths and kings
  ['sun_dragon', 'تنين الشمس', 'Sun Dragon', 'u', 5, [96, 80, 88]],
  ['sea_dragon', 'تنين البحر', 'Sea Dragon', 'u', 5, [90, 84, 86]],
  ['jinn_king', 'ملك الجن', 'Jinn King', 'u', 5, [84, 70, 98]],
  ['roc_bird', 'طائر الرخ', 'Roc Bird', 'u', 5, [94, 72, 70]],
  ['deep_lord', 'سيد الأعماق', 'Deep Lord', 'u', 5, [92, 90, 72]],
  ['star_titan', 'عملاق النجوم', 'Star Titan', 'u', 5, [86, 82, 98]],
  ['fire_stallion', 'جواد النار', 'Fire Stallion', 'u', 5, [92, 68, 80]],
  ['royal_griffin', 'الغريفين الملكي', 'Royal Griffin', 'u', 5, [90, 86, 74]],
  ['mountain_giant', 'عملاق الجبل', 'Mountain Giant', 'u', 5, [94, 98, 52]],
  ['desert_queen', 'ملكة الصحراء', 'Desert Queen', 'u', 5, [84, 80, 90]],
  ['time_wizard', 'ساحر الزمن', 'Time Wizard', 'u', 5, [60, 78, 99]],
  ['winged_lion', 'الأسد المجنح', 'Winged Lion', 'u', 5, [96, 84, 70]],
  ['hydra', 'الهيدرا', 'Hydra', 'u', 5, [94, 88, 76]],
  ['thunder_dragon', 'تنين البرق', 'Thunder Dragon', 'u', 5, [98, 74, 90]],
  ['golden_king', 'الملك الذهبي', 'Golden King', 'u', 5, [78, 92, 94]],
].map(([id, n, en, r, st, pw]) => ({ id, n, en, r, st, pw }));
export const LEG = Object.fromEntries(LEGENDS.map((c) => [c.id, c]));
export const RARITY = { c: { n: 'عادي', en: 'Common' }, r: { n: 'نادر', en: 'Rare' }, u: { n: 'نادر جداً', en: 'Ultra Rare' } };
export const cardImg = (id) => `cards/${id}.webp`;
// the cards whose picture is in the app; the rest show as "coming soon" and do not drop from packs yet
export const ART = new Set(['beast_master', 'citadel_bastion', 'coral_turtle', 'crossbow_hunter', 'deep_lord', 'desert_gate', 'desert_queen', 'dragon_hunter', 'elf_archer', 'enchanted_oasis', 'fire_stallion', 'floating_city', 'frost_witch', 'golden_archer', 'golden_king', 'hydra', 'ice_stallion', 'island_turtle', 'jinn_king', 'magic_bazaar', 'moon_samurai', 'mountain_fort', 'mountain_giant', 'night_market', 'red_samurai', 'roc_bird', 'royal_griffin', 'rune_scribe', 'sand_oracle', 'sea_dragon', 'sea_lighthouse', 'shadow_leopard', 'snow_leopard', 'star_titan', 'storm_shark', 'sun_dragon', 'temple_guardian', 'thunder_dragon', 'time_wizard', 'winged_lion',
  'guard_knight', 'scout_falcon', 'lucky_charm', 'novice_warrior', 'village_gate', 'herbalist', 'moon_rabbit', 'river_spirit', 'iron_squire', 'lantern_keeper',
  'eldritch_stag', 'ice_dragon', 'bronze_golem', 'starry_fox', 'dire_wolf', 'pegasus_wing', 'obsidian_gargoyle', 'golden_lion', 'phoenix_hatchling', 'emerald_serpent',
  'ancient_library', 'whispering_woods', 'sunken_galleon', 'astronomy_observatory', 'royal_arena', 'crystal_cavern', 'treasury_vault', 'clockwork_tower', 'sanctuary_shrine', 'wind_weaver',
  'banner_bearer', 'camel_rider', 'carrier_pigeon', 'crowned_frog', 'crystal_snail', 'desert_ranger', 'fennec_fox', 'forest_hedgehog', 'frost_warden', 'golden_scorpion', 'griffin_rider', 'midnight_duelist', 'oak_squirrel', 'oud_minstrel', 'royal_bee', 'royal_champion', 'royal_cook', 'sacred_scarab', 'sand_cat', 'shadow_assassin', 'shield_maiden', 'silver_paladin', 'snow_pup', 'spear_thrower', 'spice_merchant', 'stone_tortoise', 'sun_vanguard', 'veteran_archer', 'village_smith', 'wise_raven', 'woodcutter',
  'apprentice_mage', 'astral_mage', 'bridge_troll', 'candle_spirit', 'chameleon', 'clay_soldier', 'dwarf_miner', 'flame_sorcerer', 'flower_seller', 'forest_druid', 'forest_scout', 'lake_sorceress', 'little_fairy', 'little_octopus', 'little_pony', 'moon_fish', 'mountain_eagle', 'mountain_goat', 'mushroom_sprite', 'net_fisher', 'night_watchman', 'sand_pirate', 'scarecrow', 'ship_sailor', 'star_gazer', 'thunder_caller', 'war_drummer', 'wooden_puppet', 'young_shepherd']);
export const ready = (c) => ART.has(c.id);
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

// packs. Coin side (cards page): a free pack once a day after an ad, extra ad packs, and a coin pack.
// free and coin packs give mostly common cards; the gem packs are clearly better per gem (and promise a rare / ultra rare)
// Gem side (store only, priced above the dearest gift): the gem pack and the rare gem pack. The odds are shown on every pack.
export const PACKS = {
  daily: { n: 3, ad: 1, odds: { c: 0.92, r: 0.075, u: 0.005 }, name: 'الباكج اليومي' },
  adp: { n: 2, ad: 1, day: 3, odds: { c: 0.92, r: 0.075, u: 0.005 }, name: 'باكج الإعلان' },
  coin: { n: 3, c: 2500, odds: { c: 0.88, r: 0.11, u: 0.01 }, name: 'باكج العملات' },
  gem: { n: 5, g: 3500, odds: { c: 0.45, r: 0.43, u: 0.12 }, sure: 'r', name: 'باكج الجواهر' }, // at least one rare
  rare: { n: 5, g: 8000, odds: { c: 0.1, r: 0.6, u: 0.3 }, sure: 'u', name: 'باكج الجواهر النادرة' }, // at least one ultra rare
  wheel: { n: 2, free: 1, img: 'daily', odds: { c: 0.92, r: 0.075, u: 0.005 }, name: 'باكج العجلة' }, // won on the lucky wheel
};
PACKS.gold = PACKS.gem; PACKS.royal = PACKS.rare; // old names
export const COIN_SIDE = ['daily', 'adp', 'coin'], GEM_SIDE = ['gem', 'rare'];
export const freePackReady = () => S().d !== today();
export const adPacksLeft = () => { const s = S(); if (s.ad !== today()) return PACKS.adp.day; return Math.max(0, PACKS.adp.day - (s.adn || 0)); };
function pick(odds, rnd = Math.random) { const x = rnd(); const r = x < odds.u ? 'u' : x < odds.u + odds.r ? 'r' : 'c'; let pool = LEGENDS.filter((c) => c.r === r && ready(c)); if (!pool.length) pool = LEGENDS.filter(ready); return pool[Math.floor(rnd() * pool.length)].id; }
// can this pack be opened now? '' = yes, else the reason
export function packBlock(kind) {
  const pk = PACKS[kind]; if (!pk) return 'خطأ';
  if (kind === 'daily' && !freePackReady()) return 'استلمت الباكج المجاني اليوم.. عد غداً';
  if (kind === 'adp' && adPacksLeft() <= 0) return 'انتهت باكجات الإعلانات اليوم.. عد غداً';
  if (pk.c && P.coins < pk.c) return 'العملات غير كافية';
  if (pk.g && P.gems < pk.g) return 'الجواهر غير كافية';
  return '';
}
// open a pack (after the ad, when it needs one): returns the card ids, or an error text
export function openPack(kind) {
  const pk = PACKS[kind]; const err = packBlock(kind); if (err) return { err };
  const s = S();
  if (kind === 'daily') s.d = today();
  else if (kind === 'adp') { if (s.ad !== today()) { s.ad = today(); s.adn = 0; } s.adn = (s.adn || 0) + 1; }
  else if (pk.free) { /* a prize: nothing to pay */ } else if (pk.c) P.coins -= pk.c; else P.gems -= pk.g;
  const ids = Array.from({ length: pk.n }, () => pick(pk.odds));
  if (pk.sure && !ids.some((id) => LEG[id].r === pk.sure || (pk.sure === 'r' && LEG[id].r === 'u'))) { const pool = LEGENDS.filter((c) => c.r === pk.sure && ready(c)); if (pool.length) ids[ids.length - 1] = pool[Math.floor(Math.random() * pool.length)].id; }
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
  const h = new Set(); let k = 0; while (h.size < 3 && k++ < 60) h.add(pick(odds, rnd)); return [...h];
}
export const DUEL_PRIZE = { win: 120, draw: 40, lose: 15 };
export function duelResult(res) { P.coins += DUEL_PRIZE[res]; const s = S(); s.w = (s.w || 0) + (res === 'win' ? 1 : 0); s.p = (s.p || 0) + 1; save(); return DUEL_PRIZE[res]; }

// ------------------------------------------------ the arena (ساحة الأساطير): campaign stages, trophies, the deck
// the 10 campaign stages: name, background tint, boss card, boss hero life, bot deck odds
export const STAGES = [
  { n: 'بوابة القرية', boss: 'guard_knight', hp: 10, skill: 0.1, odds: { c: 1, r: 0, u: 0 } },
  { n: 'الغابة الهامسة', boss: 'forest_druid', hp: 12, skill: 0.25, odds: { c: 0.9, r: 0.1, u: 0 } },
  { n: 'كثبان الصحراء', boss: 'golden_lion', hp: 14, skill: 0.4, odds: { c: 0.82, r: 0.18, u: 0 } },
  { n: 'الواحة المسحورة', boss: 'desert_queen', hp: 16, skill: 0.5, odds: { c: 0.75, r: 0.23, u: 0.02 } },
  { n: 'أعماق البحر', boss: 'sea_dragon', hp: 18, skill: 0.6, odds: { c: 0.68, r: 0.28, u: 0.04 } },
  { n: 'قمم الجبال', boss: 'mountain_giant', hp: 22, skill: 0.68, odds: { c: 0.6, r: 0.34, u: 0.06 } },
  { n: 'القلعة الملكية', boss: 'royal_griffin', hp: 26, skill: 0.76, odds: { c: 0.52, r: 0.4, u: 0.08 } },
  { n: 'المدينة العائمة', boss: 'star_titan', hp: 30, skill: 0.84, odds: { c: 0.45, r: 0.45, u: 0.1 } },
  { n: 'عرش التنين', boss: 'sun_dragon', hp: 34, skill: 0.92, odds: { c: 0.38, r: 0.48, u: 0.14 } },
  { n: 'قصر الملك الذهبي', boss: 'golden_king', hp: 38, skill: 1, odds: { c: 0.3, r: 0.5, u: 0.2 } },
];
export const TIERS = [[0, 'برونزي', '#c98b52'], [300, 'فضي', '#c9d3e0'], [700, 'ذهبي', '#ffd36b'], [1200, 'ماسي', '#7fe0ff'], [2000, 'أسطوري', '#ff8af0']];
export const tierOf = (tro) => { let i = 0; TIERS.forEach((x, k) => { if (tro >= x[0]) i = k; }); return { i, n: TIERS[i][1], col: TIERS[i][2], next: TIERS[i + 1] ? TIERS[i + 1][0] : 0, from: TIERS[i][0] }; };
export function arena() { const s = S(); if (!s.ar || typeof s.ar !== 'object') s.ar = { st: 0, stars: {}, tro: 0, w: 0, l: 0, deck: [], streak: 0 }; return s.ar; }
export const DECK_N = 12;
// the player's deck: the saved one (only cards still owned), filled up with the best owned cards, then with borrowed commons
export function myDeck(rnd = Math.random) {
  const a = arena(), out = [], cnt = {};
  const can = (id) => LEG[id] && ready(LEG[id]) && (cnt[id] || 0) < legCount(id);
  for (const id of a.deck || []) if (out.length < DECK_N && can(id)) { out.push(id); cnt[id] = (cnt[id] || 0) + 1; }
  const best = legOwned().filter(ready).sort((x, y) => y.st - x.st || (y.pw[0] + y.pw[1] + y.pw[2]) - (x.pw[0] + x.pw[1] + x.pw[2]));
  for (const c of best) while (out.length < DECK_N && can(c.id)) { out.push(c.id); cnt[c.id] = (cnt[c.id] || 0) + 1; }
  const borrowed = [];
  while (out.length + borrowed.length < DECK_N) borrowed.push(pick({ c: 1, r: 0, u: 0 }, rnd));
  return { ids: [...out, ...borrowed], borrowed: borrowed.length };
}
export function saveDeck(ids) { arena().deck = ids.slice(0, DECK_N); save(); }
export function botDeck(odds, boss, rnd = Math.random) { const d = Array.from({ length: DECK_N - (boss ? 1 : 0) }, () => pick(odds, rnd)); return boss ? [boss, ...d] : d; }
export function rankedOdds(tro) { const k = Math.min(1, tro / 2200); return { c: 0.85 - 0.5 * k, r: 0.14 + 0.36 * k, u: 0.01 + 0.14 * k }; }
// rewards. campaign: the first clear of a stage pays most; stars are kept at their best
export function stageWin(i, stars) {
  const a = arena(), first = a.st <= i, had = a.stars[i] || 0;
  if (first) a.st = i + 1;
  a.stars[i] = Math.max(had, stars);
  const c = first ? 150 + i * 100 : 40 + i * 10, g = first && (i + 1) % 3 === 0 ? 20 + i * 5 : 0, pack = first && (i === 4 || i === 9);
  P.coins += c; P.gems += g; a.w++; save();
  return { c, g, pack, first };
}
export function rankedEnd(win) {
  const a = arena(); a.streak = win ? (a.streak || 0) + 1 : 0;
  const dt = win ? 25 + Math.min(10, (a.streak - 1) * 2) : -15; a.tro = Math.max(0, (a.tro || 0) + dt);
  const c = win ? 100 : 20, g = win && a.streak % 3 === 0 ? 10 : 0;
  P.coins += c; P.gems += g; if (win) a.w++; else a.l++; save();
  return { dt, c, g, tro: a.tro };
}
export function arenaLose() { arena().l++; save(); }
