// The player's profile and the economy: coins (earned by playing), gems (bought), XP and levels,
// a 7-day daily reward, cosmetic items, VIP, and rewarded ads. Saved on this phone.
import { PIC_GIFTS, picId, picImg, picCharm } from './giftpics.js';
import { GIFT_SPECS } from './giftspecs.js';
import { giftValue, battleState } from './battle.js';
import { ECO, gemPacks, coinPacks, bandPrice, priceFor, vipBonus, sellQuote, shayebSplit, shayebPool, payKey } from './economy.js';
const KEY = 'lamma_profile_v1';
export const AVATARS = [
  { id: '😎', p: 0 }, { id: '🙂', p: 0 }, { id: '😺', p: 0 }, { id: '🦁', p: 0 }, { id: '🐯', c: 150 }, { id: '🦊', c: 150 },
  { id: '🐼', c: 200 }, { id: '🐸', c: 200 }, { id: '🦄', c: 400 }, { id: '🐲', c: 600 }, { id: '👽', c: 500 }, { id: '🤖', c: 300 },
  { id: '🥷', g: 30 }, { id: '🧞', g: 40 }, { id: '👑', g: 60 }, { id: '💎', vip: true },
];
export const FRAMES = [
  { id: '', name: 'بدون', p: 0 }, { id: 'gold', name: 'ذهبي', c: 500 }, { id: 'mint', name: 'نعناعي', c: 400 }, { id: 'neon', name: 'نيون', c: 900 },
  { id: 'fire', name: 'نار', c: 1500 }, { id: 'rainbow', name: 'قوس قزح', g: 60 }, { id: 'galaxy', name: 'مجرّة', g: 90 }, { id: 'diamond', name: 'ماسي', vip: true },
  { id: 'crownr', name: 'هالة التاج', g: 120, lux: 1 }, { id: 'wings', name: 'أجنحة الكريستال', g: 150, lux: 1, n: 1 },
  { id: 'month', name: 'إطار الشهر (30 يوم)', ev: 1 }, { id: 'chest', name: 'إطار الصندوق', ev: 1 },
  // animated frames from the owner's videos (ui/fr/v*.webp, transparent, looping)
  { id: 'vcrown', name: 'إطار التاج الذهبي', g: 140, lux: 1, n: 1 }, { id: 'vflame', name: 'إطار اللهب الأرجواني', g: 120, lux: 1, n: 1 },
  { id: 'vangel', name: 'إطار الأجنحة الملائكية', g: 160, lux: 1, n: 1 },
  { id: 'acrown', name: 'التاج الملكي المرصّع', g: 150, lux: 1, n: 1 }, { id: 'adragon', name: 'التنين الزمردي', g: 170, lux: 1, n: 1 },
  { id: 'aice', name: 'الجليد والياقوت', g: 160, lux: 1, n: 1 },
];
export const THEMES = [
  { id: 'gold', name: 'ذهبي', p: 0, c3: ['#ffe48a', '#ffc83d', '#e8a419', '#3b2500'] },
  { id: 'mint', name: 'نعناع', c: 300, c3: ['#b8ffe9', '#3de0c0', '#1fae93', '#03342a'] },
  { id: 'rose', name: 'وردي', c: 300, c3: ['#ffd1e1', '#ff7aa8', '#e04f84', '#3d0a1d'] },
  { id: 'ice', name: 'ثلج', c: 600, c3: ['#e8f6ff', '#9fd8ff', '#5aa9e6', '#0b2a44'] },
  { id: 'wood', name: 'خشب', c: 800, c3: ['#f3d2a2', '#d39a5c', '#a06a35', '#2e1806'] },
  { id: 'royal', name: 'ملكي', g: 40, c3: ['#e9d3ff', '#a66bff', '#7a3fe0', '#fff'] },
  { id: 'vip', name: 'VIP أسود وذهبي', vip: true, c3: ['#3a3a3a', '#151515', '#000', '#ffd66b'] },
];
export const DICE = [
  { id: '', name: 'كلاسيك', p: 0 }, { id: 'gold', name: 'ذهبي', c: 800 }, { id: 'ruby', name: 'ياقوت', c: 1200 },
  { id: 'neon', name: 'نيون', g: 40 }, { id: 'night', name: 'ليل', g: 60 }, { id: 'vip', name: 'VIP', vip: true },
  { id: 'lion', name: 'نرد الأسد', g: 250, fx: 1 }, { id: 'tiger', name: 'نرد النمر الثلجي', g: 280, fx: 1 }, { id: 'falcon', name: 'نرد الصقر', g: 220, fx: 1 },
  { id: 'pegasus', name: 'نرد الحصان المجنّح', g: 260, fx: 1 }, { id: 'phoenix', name: 'نرد العنقاء', g: 300, fx: 1 }, { id: 'icedragon', name: 'نرد تنين الجليد', g: 320, fx: 1 },
  { id: 'pharaoh', name: 'نرد الفرعون', g: 350, fx: 1 },
  { id: 'eagle', name: 'نرد النسر', g: 260, fx: 1, pic: 1 }, { id: 'wolf', name: 'نرد الذئب', g: 260, fx: 1, pic: 1 }, { id: 'stallion', name: 'نرد الحصان العربي', g: 280, fx: 1, pic: 1 },
  { id: 'cobra', name: 'نرد الكوبرا', g: 280, fx: 1, pic: 1 }, { id: 'bull', name: 'نرد الثور', g: 280, fx: 1, pic: 1 }, { id: 'panther', name: 'نرد الفهد الأسود', g: 300, fx: 1, pic: 1 },
  { id: 'shark', name: 'نرد القرش', g: 300, fx: 1, pic: 1 }, { id: 'scorpion', name: 'نرد العقرب الفرعوني', g: 320, fx: 1, pic: 1 }, { id: 'elephant', name: 'نرد الفيل الملكي', g: 320, fx: 1, pic: 1 },
  { id: 'firedragon', name: 'نرد تنين النار', g: 340, fx: 1, pic: 1 },
];
// domino tiles: how the tiles look on your own table
export const DOMS = [
  { id: '', name: 'كلاسيك', p: 0 }, { id: 'gold', name: 'ذهب خالص', c: 1500, pop: 1 }, { id: 'marble', name: 'رخام ملكي', g: 40, lux: 1, n: 1 },
  { id: 'ruby', name: 'ياقوت', c: 2000 }, { id: 'emerald', name: 'زمرد', g: 50, n: 1 }, { id: 'night', name: 'ليل ملكي', g: 60, lux: 1 },
  { id: 'neon', name: 'نيون', g: 45, pop: 1 }, { id: 'vip', name: 'VIP', vip: true, lux: 1 },
];
export const BUBBLES = [
  { id: '', name: 'عادي', p: 0 }, { id: 'pink', name: 'وردي', c: 400 }, { id: 'mint', name: 'نعناعي', c: 400 },
  { id: 'gold', name: 'ذهبي', c: 900 }, { id: 'cloud', name: 'سحابة', g: 30 }, { id: 'vip', name: 'VIP', vip: true },
];
export const ENTRIES = [
  { id: '', name: 'بدون', p: 0 }, { id: 'spark', name: 'شرار', c: 1500 }, { id: 'fire', name: 'نار', g: 50 },
  { id: 'star', name: 'نجوم', g: 80 }, { id: 'royal', name: 'ملكي', vip: true },
  { id: 'butterfly', name: 'الفراشة', c: 2500, n: 1 }, { id: 'crystal', name: 'الكريستال الأزرق', g: 60, n: 1 }, { id: 'light', name: 'تيار النور', g: 70, pop: 1 },
  { id: 'green', name: 'الخضرة', c: 2200 }, { id: 'rose', name: 'عهد الورد', g: 65, pop: 1 }, { id: 'fireworks', name: 'ألعاب نارية', g: 90, n: 1 },
  { id: 'pearl', name: 'لؤلؤة', c: 3000 }, { id: 'ghost', name: 'شبح لطيف', c: 2600, n: 1 },
  // animated entrances from the owner's videos (ui/en/v*.webp, transparent, looping)
  { id: 'vwings', name: 'الأجنحة الذهبية', g: 90, n: 1 }, { id: 'vbolt', name: 'البرق الملكي', g: 80, n: 1 },
  { id: 'vjewels', name: 'الجواهر', g: 100, n: 1 }, { id: 'vdragon', name: 'التنين الذهبي', g: 120, n: 1 },
];
// gifts sent in a room: they cost the sender and add "charm" to the one who gets them
export const GIFTS = [
  // only real 3D models now (the made-in-code gifts were removed at the owner's request)
  { id: 'stingray', fx: 'galaxy', n: 'السيارة الرياضية', g: 120, ch: 1800 },
  // picture gifts (the owner's own art, shown as a glowing card)
  { id: 'irose', fx: 'gem', n: 'وردة الكريستال', c: 200, ch: 20, img: 'ui/gift_rose.webp' },
  { id: 'iperfume', fx: 'gem', n: 'عطر فاخر', c: 400, ch: 40, img: 'ui/gift_perfume.webp' },
  { id: 'ibouquet', fx: 'gem', n: 'بوكيه ورد', c: 600, ch: 60, img: 'ui/gift_bouquet.webp' },
  { id: 'iheart', fx: 'gem', n: 'قلب الكريستال', g: 10, ch: 130, img: 'ui/gift_heart.webp' },
  { id: 'iring', fx: 'gem', n: 'خاتم الألماس', g: 20, ch: 260, img: 'ui/gift_ring.webp' },
  { id: 'icrown', fx: 'gem', n: 'تاج الجواهر', g: 25, ch: 320, img: 'ui/gift_crown.webp' },
  { id: 'icup', fx: 'gem', n: 'كأس البطولة', g: 35, ch: 470, img: 'ui/gift_cup.webp' },
  { id: 'iorb', fx: 'galaxy', n: 'كرة المجرّة', g: 40, ch: 550, img: 'ui/gift_orb.webp' },
  { id: 'ichest', fx: 'gem', n: 'صندوق الكنز', g: 60, ch: 820, img: 'ui/gift_chest.webp' },
  { id: 'ipalace', fx: 'galaxy', n: 'القصر الذهبي', g: 110, ch: 1600, img: 'ui/gift_palace.webp' },
  // the owner's Gemini picture gifts (giftpics.js)
  ...PIC_GIFTS.map(([n, name, pr]) => ({ id: picId(n), fx: 'gem', n: name, ...pr, ch: picCharm(pr), img: picImg(n) })),
  // gifts made from the template (giftspecs.js)
  ...Object.entries(GIFT_SPECS).map(([id, s]) => ({ id, fx: 'galaxy', n: s.name, ...(s.price || { c: 100 }), ch: s.charm || 10, spec: 1 })),
];
// a gift log on this phone: what I sent and what I got (newest first)
function glog(d, gf, who, q, v) { P.glog.unshift({ d, id: gf.id, who: String(who || '').slice(0, 24), q: q > 1 ? q : undefined, v: v || undefined, t: Date.now() }); P.glog = P.glog.slice(0, 80); }
// sending a gift: one from the bag (bought before in the store) is used first, then coins or gems
export const GIFT_QTY = [1, 5, 10, 66, 99, 520];
// day and week totals for the leaderboards (charm received c, support given s)
export const dayK = () => { const d = new Date(clockT()); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const weekK = () => { const d = new Date(clockT()); return 'w' + Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5 + 3) / 7); };
export function perAdd(k, v) {
  const p = P.per && typeof P.per === 'object' ? P.per : {}, dk = dayK(), wk = weekK();
  if (p.dk !== dk) Object.assign(p, { dk, dc: 0, ds: 0 }); if (p.wk !== wk) Object.assign(p, { wk, wc: 0, ws: 0 });
  p['d' + k] = (p['d' + k] || 0) + v; p['w' + k] = (p['w' + k] || 0) + v; P.per = p;
}
export const perNow = () => { const p = P.per || {}, d = p.dk === dayK(), w = p.wk === weekK(); return { dk: dayK(), wk: weekK(), dc: d ? p.dc || 0 : 0, ds: d ? p.ds || 0 : 0, wc: w ? p.wc || 0 : 0, ws: w ? p.ws || 0 : 0 }; };
// daily caps: how much of `want` may still be paid today under `cap` (the rest is dropped)
export function capLeft(k, cap) { const d = new Date().toISOString().slice(0, 10); if (!P.caps || P.caps.d !== d) P.caps = { d }; return Math.max(0, cap - (P.caps[k] || 0)); }
export function capTake(k, want, cap) { const n = Math.min(Math.max(0, want | 0), capLeft(k, cap)); P.caps[k] = (P.caps[k] || 0) + n; return n; }
export function payGift(gf, to, q = 1) {
  q = GIFT_QTY.includes(q | 0) ? q | 0 : 1;
  const fromBag = Math.min(q, P.bag[gf.id] || 0), rest = q - fromBag;
  if (gf.c && P.coins < gf.c * rest) return 'العملات غير كافية';
  if (gf.g && P.gems < gf.g * rest) return 'الجواهر غير كافية';
  if (fromBag) { P.bag[gf.id] -= fromBag; if (P.bag[gf.id] <= 0) delete P.bag[gf.id]; }
  P.coins -= (gf.c || 0) * rest; P.gems -= (gf.g || 0) * rest;
  P.given += gf.ch * q; P.sentN = (P.sentN || 0) + q;
  const v = giftValue(gf) * q, b = battleState(); P.supV = (P.supV || 0) + v; perAdd('s', v); // support given, for the leaderboard and the battle
  if (b.on) { if (P.bsk !== b.key) { P.bsk = b.key; P.bsv = 0; } P.bsv += v; }
  glog('out', gf, to, q, { g: (gf.g || 0) * q, c: (gf.c || 0) * q }); track('gift'); save(); return '';
}
// the one who gets a gift also gets half of its price (gems for a gem gift, coins for a coin gift)
export const giftShare = (gf) => ({ g: Math.floor((gf.g || 0) / 2), c: Math.floor((gf.c || 0) / 2) });
export function gotGift(gf, from, q = 1) { q = Math.max(1, Math.min(999, q | 0)); const s1 = giftShare(gf), sh = { g: capTake('giftG', s1.g * q, ECO.CAPS.giftGemsIn), c: capTake('giftC', s1.c * q, ECO.CAPS.giftCoinsIn) }; P.charm += gf.ch * q; perAdd('c', gf.ch * q); P.gems += sh.g; P.coins += sh.c; P.gifts[gf.id] = (P.gifts[gf.id] || 0) + q; glog('in', gf, from, q, sh); save(); return sh; }
// buying gifts into the bag from the store (n of one gift)
export function buyGift(gf, n = 1) {
  const c = (gf.c || 0) * n, g = (gf.g || 0) * n;
  if (c && P.coins < c) return 'العملات غير كافية';
  if (g && P.gems < g) return 'الجواهر غير كافية';
  P.coins -= c; P.gems -= g; P.bag[gf.id] = (P.bag[gf.id] || 0) + n; logBuy('gift', { id: gf.id, name: gf.n + (n > 1 ? ' ×' + n : '') }, c, g); save(); return '';
}
export const bagCount = (id) => P.bag[id] || 0;
// lucky wheel: one free spin a day, one more with an ad, more for gems
// the lucky wheel: 12 slices (the wheel picture has 12). img = ui/wh/<img>.webp. k: c coins, g gems, ent / frame = an item
// for a few days, gift = a cheap gift into the bag, pack = a small card pack, again = one more free spin, luck = a small coin.
export const WHEEL = [
  { k: 'c', v: 50, img: 'coins3' }, { k: 'gift', img: 'gift' }, { k: 'c', v: 200, img: 'coinpile' }, { k: 'g', v: 5, img: 'gems3' },
  { k: 'luck', v: 10, img: 'pouch' }, { k: 'ent', days: 3, img: 'orb' }, { k: 'c', v: 500, img: 'chest' }, { k: 'again', img: 'again' },
  { k: 'g', v: 25, img: 'gempile' }, { k: 'pack', img: 'pack' }, { k: 'frame', days: 3, img: 'frame' }, { k: 'jack', c: 1000, g: 30, img: 'jackpot' },
];
const WHEEL_W = [20, 9, 13, 12, 9, 6, 6, 8, 5, 6, 5, 1]; // out of 100: the jackpot is 1%
export const wheelOdds = () => WHEEL_W.map((w) => w / WHEEL_W.reduce((a, b) => a + b, 0));
export const SPIN_GEMS = 10;
export function wheelState() { if (P.wheel.d !== today()) P.wheel = { d: today(), free: 1, ad: 1 }; return P.wheel; }
// an item for some days: a new one, or more days on one that is running out; one owned for good gives coins instead
function grantDays(kind, list, days) {
  const pool = list.filter((x) => x.id && !x.vip && !x.ev && (x.c || x.g) && !(owned(kind, x.id) && !P.exp[kind + '|' + x.id]));
  if (!pool.length) { P.coins += 300; return { c: 300 }; }
  const it = pool[Math.floor(Math.random() * pool.length)], key = kind + '|' + it.id;
  if (!P.owned[kind]) P.owned[kind] = [''];
  if (!P.owned[kind].includes(it.id)) P.owned[kind].push(it.id);
  P.exp[key] = Math.max(Date.now(), P.exp[key] || 0) + days * 864e5;
  return { item: { kind, id: it.id, name: it.name, days } };
}
export function spin(how) {
  const w = wheelState();
  if (how === 'free') { if (!w.free) return null; w.free = 0; }
  else if (how === 'ad') { if (!w.ad) return null; w.ad = 0; }
  else { if (P.gems < SPIN_GEMS) return null; P.gems -= SPIN_GEMS; }
  let r = Math.random() * WHEEL_W.reduce((a, b) => a + b, 0), i = 0;
  while (r >= WHEEL_W[i]) { r -= WHEEL_W[i]; i++; }
  const x = WHEEL[i], k = isVip() ? 2 : 1, out = { i, c: 0, g: 0 };
  if (x.k === 'c' || x.k === 'luck') out.c = x.v * k;
  else if (x.k === 'g') out.g = x.v * k;
  else if (x.k === 'jack') { out.c = x.c * k; out.g = x.g * k; out.jack = 1; }
  else if (x.k === 'ent' || x.k === 'frame') { const gr = grantDays(x.k, x.k === 'ent' ? ENTRIES : FRAMES, x.days); out.item = gr.item; out.c = gr.c || 0; }
  else if (x.k === 'gift') { const pool = GIFTS.filter((g) => g.c && g.c <= 100); const gf = pool[Math.floor(Math.random() * pool.length)]; P.bag[gf.id] = (P.bag[gf.id] || 0) + 1; out.gift = { id: gf.id, name: gf.n }; }
  else if (x.k === 'pack') out.pack = 1;
  else if (x.k === 'again') { w.free = 1; out.again = 1; }
  P.coins += out.c; P.gems += out.g; save();
  return out;
}
// daily missions
export const MISSIONS = [
  { id: 'play', n: 3, c: 100, name: 'العب 3 مباريات' }, { id: 'win', n: 1, c: 80, name: 'افز بمباراة' },
  { id: 'ludo', n: 1, c: 60, name: 'العب لودو أو دومينو' }, { id: 'chat', n: 3, c: 40, name: 'أرسل 3 رسائل في الغرفة' },
  { id: 'gift', n: 1, c: 60, name: 'أرسل هدية' }, { id: 'ad', n: 2, c: 50, name: 'شاهد إعلانين' },
];
export const MISSION_BONUS = 10; // gems when all are done
export function missions() { if (P.mis.d !== today()) P.mis = { d: today(), c: {}, got: [], bonus: 0 }; return P.mis; }
export function track(k, n = 1) { const m = missions(); m.c[k] = (m.c[k] || 0) + n; save(); }
export function claimMission(id) {
  const m = missions(), x = MISSIONS.find((q) => q.id === id); if (!x || m.got.includes(id) || (m.c[id] || 0) < x.n) return 0;
  const c = x.c + vipBonus(vipTier(), x.c); m.got.push(id); P.coins += c; m.pts = (m.pts || 0) + ACT_PER; save(); return c;
}
export function claimBonus() { const m = missions(); if (m.bonus || m.got.length < MISSIONS.length) return 0; m.bonus = 1; P.gems += MISSION_BONUS; save(); return MISSION_BONUS; }
export const missionsReady = () => { const m = missions(); return MISSIONS.filter((x) => !m.got.includes(x.id) && (m.c[x.id] || 0) >= x.n).length + (!m.bonus && m.got.length === MISSIONS.length ? 1 : 0) + chestsReady(); };
// activity points: each claimed task gives points; chests open at 20/40/60/80/100
export const ACT_PER = 20;
export const ACT_CHESTS = [{ p: 20, c: 100 }, { p: 40, c: 250 }, { p: 60, g: 5 }, { p: 80, c: 600 }, { p: 100, g: 15 }];
export const actPoints = () => Math.min(100, missions().pts || 0);
export const chestsReady = () => { const m = missions(); return ACT_CHESTS.filter((x, i) => (m.pts || 0) >= x.p && !(m.ch || []).includes(i)).length; };
export function openChest(i) { const m = missions(), x = ACT_CHESTS[i]; if (!x || (m.pts || 0) < x.p) return null; m.ch = m.ch || []; if (m.ch.includes(i)) return null; m.ch.push(i); P.coins += x.c || 0; P.gems += x.g || 0; save(); return x; }
// people I played with (kept on this phone)
export function metPlayer(p) {
  if (!p || !p.name) return;
  const k = p.name + '|' + (p.sex || p.av), old = P.recent.find((x) => x.k === k), r = P.recent.filter((x) => x.k !== k);
  r.unshift({ k, name: p.name, av: p.av, frame: p.frame, deco: p.deco, sex: p.sex, age: p.age, photo: p.photo || (old && old.photo) || '', lv: p.lv, vip: p.vip, t: Date.now() });
  P.recent = r.slice(0, 30); save();
}
// avatar decorations (drawn around the profile picture) and profile effects (animated card backgrounds)
export const DECOS = [
  { id: '', name: 'بدون', p: 0 },
  { id: 'halo', name: 'هالة ذهبية', c: 1200, pop: 1 }, { id: 'cat', name: 'مدار وردي', c: 1500, pop: 1 }, { id: 'crown', name: 'تاج من نور', g: 40, pop: 1 },
  { id: 'hearts', name: 'نبض ياقوتي', g: 35, n: 1 }, { id: 'stars', name: 'مدار النجوم', g: 45, n: 1 }, { id: 'sakura', name: 'بتلات نور', c: 1800, pop: 1 },
  { id: 'flame', name: 'هالة لهب', g: 50, pop: 1 }, { id: 'snow', name: 'صقيع', c: 1600 }, { id: 'butterfly', name: 'أجنحة نور', g: 55, n: 1 },
  { id: 'headset', name: 'موجة صوت', c: 2000, pop: 1 }, { id: 'moon', name: 'كسوف', g: 40, n: 1 }, { id: 'bolt', name: 'برق', g: 60, n: 1 },
  { id: 'horns', name: 'هالة قرمزية', c: 1400 }, { id: 'royal', name: 'ملك لمّة', vip: true },
];
export const EFFECTS = [
  { id: '', name: 'بدون', p: 0 },
  { id: 'aurora', name: 'شفق', g: 50, n: 1 }, { id: 'night', name: 'سماء الليل', g: 45, pop: 1 }, { id: 'petals', name: 'بتلات متطايرة', g: 55, n: 1 },
  { id: 'bubbles', name: 'فقاعات', c: 2500 }, { id: 'gold', name: 'مطر ذهبي', g: 70, pop: 1 }, { id: 'love', name: 'قلوب', c: 3000, pop: 1 },
  { id: 'waves', name: 'موج', c: 2200 }, { id: 'neon', name: 'نيون', g: 60, n: 1 }, { id: 'ember', name: 'جمر', g: 65, pop: 1 }, { id: 'frost', name: 'شتاء', c: 2600 },
  { id: 'vip', name: 'ذهب VIP', vip: true },
];
// a bundle = one decoration + one effect, cheaper than buying both
export const BUNDLES = [
  { id: 'b_love', name: 'حزمة الحب', deco: 'hearts', fx: 'love', g: 70, off: 15 },
  { id: 'b_night', name: 'حزمة الليل', deco: 'moon', fx: 'night', g: 70, off: 15 },
  { id: 'b_spring', name: 'حزمة الربيع', deco: 'butterfly', fx: 'petals', g: 90, off: 18 },
  { id: 'b_fire', name: 'حزمة النار', deco: 'flame', fx: 'ember', g: 95, off: 17 },
  { id: 'b_space', name: 'حزمة الفضاء', deco: 'stars', fx: 'aurora', g: 80, off: 15 },
];
const itemCost = (it) => it.g || Math.ceil((it.c || 0) / 50);
export function bundleFull(b) { return itemCost(DECOS.find((x) => x.id === b.deco)) + itemCost(EFFECTS.find((x) => x.id === b.fx)); }
export function buyBundle(b) {
  if (owned('deco', b.deco) && owned('fx', b.fx)) return 'عندك';
  const pr = priceFor(b, vipTier()); if (P.gems < pr.g) return 'الجواهر غير كافية';
  P.gems -= pr.g; for (const [k, id] of [['deco', b.deco], ['fx', b.fx]]) if (!owned(k, id)) P.owned[k].push(id);
  save(); return '';
}
export function toggleFav(key) { const i = P.fav.indexOf(key); if (i < 0) P.fav.push(key); else P.fav.splice(i, 1); save(); return i < 0; }
// age, zodiac and birthday from the birth date (YYYY-MM-DD)
export function ageOf(b) {
  if (!b) return 0; const [y, m, d] = b.split('-').map(Number), n = new Date();
  return n.getFullYear() - y - (n.getMonth() + 1 < m || (n.getMonth() + 1 === m && n.getDate() < d) ? 1 : 0);
}
const ZOD = [['الجدي', '♑'], ['الدلو', '♒'], ['الحوت', '♓'], ['الحمل', '♈'], ['الثور', '♉'], ['الجوزاء', '♊'], ['السرطان', '♋'], ['الأسد', '♌'], ['العذراء', '♍'], ['الميزان', '♎'], ['العقرب', '♏'], ['القوس', '♐']];
const ZCUT = [20, 19, 21, 20, 21, 21, 23, 23, 23, 23, 22, 22];
export function zodiac(b) { if (!b) return null; const [, m, d] = b.split('-').map(Number); return ZOD[(d >= ZCUT[m - 1] ? m : m - 1) % 12]; }
export function isBirthday(b = P.birth) { if (!b) return false; const n = new Date(); return b.slice(5) === String(n.getMonth() + 1).padStart(2, '0') + '-' + String(n.getDate()).padStart(2, '0'); }
export const BDAY_GIFT = { c: 500, g: 20 };
export function birthdayGift() {
  const y = String(new Date().getFullYear());
  if (!isBirthday() || P.bdayGot === y) return null;
  P.bdayGot = y; P.coins += BDAY_GIFT.c; P.gems += BDAY_GIFT.g; save(); return BDAY_GIFT;
}
export const GEM_PACKS = gemPacks(); // from economy.js: bonus 5%..25% only
export const COIN_PACKS = coinPacks();
export const VIP_PRICE = '$2.99 / شهر';
export const DAILY = [{ c: 50 }, { c: 75 }, { c: 100 }, { c: 150 }, { c: 200 }, { c: 250 }, { c: 300, g: 10 }];
export const AD_COINS = 40, AD_MAX = 6;

// the clock never goes back for rewards: moving the phone's date forward and back again cannot claim a day twice
const clockT = () => { try { return Math.max(Date.now(), +P.maxT || 0); } catch (e) { return Date.now(); } };
const today = () => new Date(clockT()).toISOString().slice(0, 10);
const yesterday = () => new Date(Date.now() - 864e5).toISOString().slice(0, 10);
function fresh() {
  return { name: '', av: '😎', frame: ECO.WELCOME.frame, theme: 'gold', coins: ECO.WELCOME.coins, gems: ECO.WELCOME.gems, welc: Date.now(), xp: 0, owned: { av: AVATARS.filter((a) => a.p === 0).map((a) => a.id), frame: ['', ECO.WELCOME.frame], theme: ['gold'], dice: [''], bubble: [''], ent: [''], deco: [''], fx: [''] }, deco: '', fx: '', photo: '', sex: '', birth: '', fav: [], bdayGot: '', uid: '', friends: [], reqIn: [], reqOut: [], blocked: [], muted: [], dice: '', bubble: '', ent: '', charm: 0, given: 0, gifts: {}, wheel: { d: '' }, mis: { d: '' }, recent: [],
    bg: '', tok: '', card: '', hang: '', stk: '', ride: '', vid: '', exp: { ['frame|' + ECO.WELCOME.frame]: Date.now() + ECO.WELCOME.days * 864e5 }, hist: [], inbox: [], ci: { m: '' }, follow: [], mjName: '', mjAnn: '', mjFlag: '🇪🇬',
    bag: {}, glog: [], mh: [], ach: [], reports: [], priv: { stats: 1, gifts: 1, online: 1 }, notif: { msg: 1, fr: 1, ev: 1 }, reqs: [], sentN: 0,
    vip: 0, vipTrial: false, daily: { last: '', streak: 0 }, ads: { d: '', n: 0 }, stats: {}, sound: true, made: Date.now() };
}
export const P = (() => { try { return Object.assign(fresh(), JSON.parse(localStorage.getItem(KEY) || 'null') || {}); } catch (e) { return fresh(); } })();
if (!P.owned || typeof P.owned !== 'object' || Array.isArray(P.owned)) P.owned = {};
for (const k of ['av', 'frame', 'theme', 'dice', 'dom', 'bubble', 'ent', 'deco', 'fx', 'bg', 'tok', 'card', 'pnl', 'lboard', 'hang', 'stk', 'ride']) if (!P.owned[k]) P.owned[k] = k === 'theme' ? ['gold'] : [''];
if (!P.uid) P.uid = String(10000000 + Math.floor(Math.random() * 89999999));
for (const k of ['friends', 'reqIn', 'reqOut', 'blocked', 'muted', 'glog', 'mh', 'ach', 'reports', 'reqs', 'inbox', 'hist', 'follow', 'fav']) if (!Array.isArray(P[k])) P[k] = [];
for (const k of ['owned', 'exp', 'bag', 'stats', 'priv', 'notif', 'daily', 'ads', 'ci', 'caps', 'gifts']) if (!P[k] || typeof P[k] !== 'object' || Array.isArray(P[k])) P[k] = k === 'daily' ? { last: '', streak: 0 } : k === 'ads' ? { d: '', n: 0 } : k === 'ci' ? { m: '' } : {};
for (const k of ['coins', 'gems', 'xp', 'charm']) if (!Number.isFinite(+P[k]) || +P[k] < 0) P[k] = 0; else P[k] = +P[k];
for (const [k, v] of [['bag', {}], ['priv', { stats: 1, gifts: 1, online: 1 }], ['notif', { msg: 1, fr: 1, ev: 1 }]]) if (!P[k] || typeof P[k] !== 'object' || Array.isArray(P[k])) P[k] = v;
let saved = null; export const onSave = (f) => { saved = f; };
export const ECON = { gone: false }; // the account was deleted: nothing is written back until the app reloads
export function save() { if (ECON.gone) return; P.svT = Date.now(); if (!P.maxT) P.maxT = P.svT; else if (P.svT > P.maxT) P.maxT = P.svT - P.maxT < 36 * 36e5 ? P.svT : P.maxT + 36e5; /* a big jump forward is followed slowly */ try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) { /* storage full */ } if (saved) saved(); }
export const level = (xp = P.xp) => Math.floor(Math.sqrt(xp / 120)) + 1;
export const lvlProgress = () => { const l = level(), a = 120 * (l - 1) ** 2, b = 120 * l ** 2; return (P.xp - a) / (b - a); };
export const totals = () => Object.values(P.stats).reduce((a, s) => { a.w += s.w || 0; a.n += (s.w || 0) + (s.l || 0) + (s.d || 0); return a; }, { w: 0, n: 0 });
export const isVip = () => P.vip > Date.now();
export const vipDays = () => Math.max(0, Math.ceil((P.vip - Date.now()) / 864e5));
export const me = () => ({ bg: P.bg, tok: P.tok, card: P.card, hang: P.hang, ride: P.ride, vid: P.vid, name: P.name || 'لاعب', av: P.av, frame: P.frame, lv: level(), vip: isVip(), dice: P.dice, bubble: P.bubble, ent: P.ent, charm: P.charm, sex: P.sex, age: ageOf(P.birth), deco: P.deco, fx: P.fx, bday: isBirthday(), photo: P.photo, uid: P.uid, ps: P.priv.stats ? 0 : 1 });
// the profile picture travels separately (it is a few KB)
export const myPhoto = () => P.photo || '';

// after a match: coins and XP (VIP +50% coins)
import { applyRank } from './rank.js';
import { leagueTrack } from './league.js';
export function reward(gameId, res, extra) {
  const base = res === 'win' ? { c: 60, x: 50 } : res === 'draw' ? { c: 25, x: 25 } : { c: 15, x: 15 };
  let c = base.c + vipBonus(vipTier(), base.c); const l0 = level();
  // private / friendly rooms pay half, up to a small daily cap (against farming with friends)
  if (extra && extra.priv) c = capTake('priv', Math.floor((c * ECO.PRIV_RATE) / 100), ECO.CAPS.privCoins);
  P.coins += c; P.xp += base.x; leagueTrack(res);
  const st = P.stats[gameId] = P.stats[gameId] || { w: 0, l: 0, d: 0 };
  st[res === 'win' ? 'w' : res === 'draw' ? 'd' : 'l']++;
  const up = level() > l0; if (up) P.gems += 5;
  if (extra) { P.mh.unshift({ g: gameId, r: res, sc: extra.sc || null, them: String(extra.them || '').slice(0, 24), bot: extra.bot ? 1 : 0, t: Date.now() }); P.mh = P.mh.slice(0, 40); }
  track('play'); if (res === 'win') track('win'); if (gameId === 'ludo' || gameId === 'ludo4' || gameId === 'domino') track('ludo');
  const rk = applyRank(P, res, !!(extra && extra.prac));
  save(); return { c, x: base.x, up, rk };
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
export function adWatched() { adsLeft(); P.ads.n++; track('ad'); save(); }
export const owned = (kind, id) => { const k = kind + '|' + id; if (P.exp[k] && P.exp[k] < Date.now()) return false; return (P.owned[kind] || []).includes(id); };
export const expiresIn = (kind, id) => { const x = P.exp[kind + '|' + id]; return x ? Math.max(0, Math.ceil((x - Date.now()) / 864e5)) : 0; };
function logBuy(kind, item, c, g) { P.hist.unshift({ k: kind, id: item.id, name: item.name || item.id, c: c || 0, g: g || 0, t: Date.now() }); P.hist = P.hist.slice(0, 60); }
export function buy(kind, item) {
  if (owned(kind, item.id)) return 'عندك';
  if (item.vip) return isVip() ? ((P.owned[kind] = P.owned[kind] || ['']).push(item.id), save(), '') : 'لأعضاء VIP فقط';
  if (item.ev) return 'من الأحداث فقط';
  const pr = priceFor(item, vipTier()); // VIP pays less (5-15%)
  if (pr.c && P.coins < pr.c) return 'العملات غير كافية';
  if (pr.g && P.gems < pr.g) return 'الجواهر غير كافية';
  if (!P.owned[kind]) P.owned[kind] = [''];
  P.coins -= pr.c; P.gems -= pr.g; P.owned[kind].push(item.id); logBuy(kind, item, pr.c, pr.g); save(); return '';
}
// selling an item back: only things bought with coins or gems, never the one you wear; 65% minus a 15% fee, 5 a day
export function sellInfo(kind, id) {
  const h = P.hist.find((x) => x.k === kind && x.id === id && (x.c || x.g) && !x.sold);
  if (!h || !owned(kind, id) || !id) return null;
  return { h, cur: h.g ? 'g' : 'c', q: sellQuote(h.g || h.c) };
}
export function sellItem(kind, id) {
  const si = sellInfo(kind, id); if (!si) return 'لا يمكن بيع هذا';
  if (P[kind] === id) return 'اخلعه أولاً قبل البيع';
  if (capLeft('sell', ECO.CAPS.sells) <= 0) return 'وصلت لحد البيع اليوم (5)';
  capTake('sell', 1, ECO.CAPS.sells);
  P.owned[kind] = P.owned[kind].filter((x) => x !== id); delete P.exp[kind + '|' + id]; si.h.sold = 1;
  if (si.cur === 'g') P.gems += si.q.net; else P.coins += si.q.net;
  P.hist.unshift({ k: kind, id, name: si.h.name, c: si.cur === 'c' ? -si.q.net : 0, g: si.cur === 'g' ? -si.q.net : 0, sell: 1, t: Date.now() }); P.hist = P.hist.slice(0, 60);
  save(); return '';
}
// the Shayeb pool, paid once per match (idempotency key = match id + player)
export function settleShayeb(gid, place, entry, nPlayers, tierGems) {
  const k = payKey(gid, P.uid); P.paid = Array.isArray(P.paid) ? P.paid : [];
  if (P.paid.includes(k)) return null;
  P.paid.push(k); P.paid = P.paid.slice(-60);
  const pay = shayebSplit(shayebPool(entry, nPlayers), nPlayers)[place] || 0, gems = place === 0 && entry ? capTake('shG', tierGems || 0, ECO.CAPS.shayebGems) : 0;
  P.coins = Math.max(0, P.coins - entry) + pay; P.gems += gems; save();
  return { pay, net: pay - entry, gems };
}
export function coinPack(pk) { if (P.gems < pk.g) return 'الجواهر غير كافية'; P.gems -= pk.g; P.coins += pk.c; save(); return ''; }
// VIP tiers: bought with gems for 30 days (real money later, on Google Play). A higher tier replaces a lower one.
export const VIP_TIERS = [
  { id: 1, n: 'فارس', g: 1500, col: '#7fc8ff', perks: ['بدون إعلانات: المكافأة المضاعفة بضغطة واحدة', 'خصم 5% في المتجر', '+10% عملات المباريات والمهام', 'الهدية اليومية ×2', 'علامة VIP بجانب اسمك في الغرفة'] },
  { id: 2, n: 'أمير', g: 4000, col: '#c58bff', perks: ['كل مزايا الفارس', 'خصم 10% في المتجر و+20% عملات المباريات والمهام', 'زينة «ملك لمّة» + خلفية ذهبية + إطار ماسي', 'دخول مميز للمجلس', '+300 جوهرة هدية فورية'], bonus: 300 },
  { id: 3, n: 'ملك', g: 9000, col: '#ffd36b', perks: ['كل مزايا الأمير', 'خصم 15% في المتجر و+30% عملات المباريات والمهام', 'اسم ملوّن ذهبي في الدردشة', 'أولوية في المقاعد عند امتلاء المجلس', '+900 جوهرة هدية فورية'], bonus: 900 },
];
export const vipTier = () => (isVip() ? P.vipT || 1 : 0);
export function buyVip(id) { const x = VIP_TIERS.find((v) => v.id === id); if (!x) return 'خطأ'; if (P.gems < x.g) return 'الجواهر غير كافية';
  P.gems -= x.g; P.gems += x.bonus || 0; const base = isVip() && (P.vipT || 1) === id ? P.vip : Date.now(); P.vip = base + 30 * 864e5; P.vipT = Math.max(id, isVip() ? P.vipT || 1 : 0); save(); return ''; }
export function vipTrial() { if (P.vipTrial) return false; P.vipTrial = true; P.vip = Math.max(Date.now(), P.vip) + 864e5; save(); return true; }

// ------------------------------------------------ more cosmetics (v1.6)
// room themes: the background of your room and of your majlis (basic + royal)
export const BGS = [
  { id: '', name: 'الأساسي', p: 0 }, { id: 'marble', name: 'مجلس الرخام', g: 70, lux: 1, n: 1 }, { id: 'starry', name: 'الإطار الملكي', c: 2600 },
  { id: 'sunset', name: 'غروب سينمائي', c: 2500, pop: 1 }, { id: 'peaks', name: 'شفق الشمال', c: 2500 }, { id: 'camp', name: 'جمر الليل', c: 3000, n: 1 },
  { id: 'falls', name: 'أعماق المحيط', c: 3000, pop: 1 }, { id: 'galaxy', name: 'سديم المجرة', g: 60, n: 1 }, { id: 'sakura', name: 'أضواء المدينة', g: 50, pop: 1 },
  { id: 'mooncat', name: 'مطر الليل', g: 45, n: 1 }, { id: 'lagoon', name: 'كريستال أزرق', c: 2800 },
  { id: 'neon', name: 'حرير ملكي', g: 90, r: 1, lux: 1 }, { id: 'palace', name: 'تبر الذهب', g: 120, r: 1, lux: 1, pop: 1 }, { id: 'desert', name: 'أشعة العرش', g: 100, r: 1, lux: 1 },
  { id: 'royal', name: 'عرش لمّة', vip: true, r: 1, lux: 1 },
  // video backgrounds (a slow seamless loop; the shop card shows a still)
  { id: 'vpalace', name: 'قاعة القصر (فيديو)', g: 140, r: 1, lux: 1, n: 1 }, { id: 'vdesert', name: 'ليلة الصحراء (فيديو)', g: 120, lux: 1, n: 1 },
  { id: 'vocean', name: 'شرفة البحر (فيديو)', g: 120, lux: 1, n: 1 },
];
// Ludo pieces
export const TOKENS = [
  { id: '', name: 'كلاسيك', p: 0 }, { id: 'star', name: 'نجمة', c: 1200 }, { id: 'heart', name: 'قلب', c: 1200, pop: 1 }, { id: 'crown', name: 'تاج', g: 40, lux: 1 },
  { id: 'gem', name: 'ماسة', g: 50, n: 1 }, { id: 'flame', name: 'شعلة', g: 45, pop: 1 }, { id: 'ball', name: 'كرة', c: 1500, n: 1 }, { id: 'moon', name: 'هلال', c: 1500 },
];
// profile card covers (the banner at the top of your card)
export const CARDS = [
  { id: '', name: 'الكلاسيكي', p: 0 }, { id: 'match', name: 'شفق أخضر', c: 2000, n: 1 }, { id: 'blue', name: 'ضوء المحيط', c: 1800 },
  { id: 'luck', name: 'سديم', g: 30, pop: 1 }, { id: 'lemon', name: 'بوكيه', c: 1600 }, { id: 'waves', name: 'كريستال', g: 40 },
  { id: 'dragon', name: 'حرير', g: 90, lux: 1, n: 1 }, { id: 'dragonx', name: 'أشعة ملكية (فاخر)', g: 160, lux: 1 }, { id: 'vip', name: 'ذهب VIP', vip: true, lux: 1 },
];
// section frames: the frame around each section of your profile page (others see it on your profile)
export const PANELS = [
  { id: '', name: 'الملكي', p: 0 }, { id: 'emerald', name: 'الزمرد', c: 2400, n: 1 }, { id: 'sapphire', name: 'الياقوت الأزرق', c: 2600, pop: 1 },
  { id: 'ruby', name: 'الياقوت الأحمر', g: 40, n: 1 }, { id: 'rose', name: 'الذهب الوردي', g: 45 }, { id: 'desert', name: 'رمال الصحراء', c: 2200 },
  { id: 'diamond', name: 'الماس', g: 90, lux: 1, n: 1 }, { id: 'onyx', name: 'الأونيكس والذهب', g: 120, lux: 1 },
  // animated: a light runs along the metal, the gems pulse and sparks twinkle at the corners
  { id: 'aurum', name: 'الذهب المتلألئ (متحرك)', g: 150, lux: 1, n: 1, anim: 1 }, { id: 'flame', name: 'اللهب (متحرك)', g: 170, lux: 1, anim: 1 },
  { id: 'frost', name: 'الجليد (متحرك)', g: 170, lux: 1, anim: 1 }, { id: 'neon', name: 'النيون (متحرك)', g: 190, lux: 1, n: 1, anim: 1 },
  { id: 'galaxy', name: 'المجرة (متحرك)', g: 220, lux: 1, anim: 1 },
];
// wall hangings: hang at the top of your room
export const HANGS = [
  { id: '', name: 'بدون', p: 0 }, { id: 'lanterns', name: 'ستارة نور ذهبي', c: 1800, pop: 1 }, { id: 'lights', name: 'أضواء بوكيه', c: 1500, n: 1 },
  { id: 'moon', name: 'شهب', g: 35, pop: 1 }, { id: 'balloons', name: 'كرات نور', c: 1400 }, { id: 'flowers', name: 'خط نيون', g: 40, n: 1 },
  { id: 'flags', name: 'ليزر', c: 1200 }, { id: 'crystal', name: 'ثريا كريستال', g: 70, lux: 1 },
];
// sticker packs: big animated stickers in the chat
export const STICKERS = [
  { id: '', name: 'الأساسية', p: 0, e: ['😂', '👍', '❤️', '🔥', '😎', '🙏'] },
  { id: 'cats', name: 'قطط', c: 900, pop: 1, e: ['😺', '😹', '😻', '🙀', '😿', '😼'] },
  { id: 'party', name: 'حفلة', c: 1100, n: 1, e: ['🥳', '🎉', '🎊', '🪩', '🎂', '🍾'] },
  { id: 'love', name: 'حب', g: 25, pop: 1, e: ['💘', '😍', '🥰', '💋', '💞', '🌹'] },
  { id: 'food', name: 'طعام', c: 800, e: ['🍕', '🍔', '🍟', '🌯', '🍩', '🧋'] },
  { id: 'wild', name: 'حيوانات', g: 30, n: 1, e: ['🦁', '🐸', '🐵', '🐼', '🦊', '🐧'] },
  { id: 'royal', name: 'ملكية', g: 60, lux: 1, e: ['👑', '💎', '🏆', '🦅', '⚜️', '🗡️'] },
];
// royal vehicles: you arrive in it when you enter a room
export const RIDES = [
  { id: '', name: 'بدون', p: 0 }, { id: 'sport', name: 'وميض أحمر', g: 80, fx: 'streak', pop: 1, lux: 1 , img: 'ui/rd/sport.webp' }, { id: 'moto', name: 'نيون سريع', c: 3500, fx: 'neon' , img: 'ui/rd/moto.webp' },
  { id: 'heli', name: 'شعاع من السماء', g: 110, fx: 'beam', lux: 1 , img: 'ui/rd/heli.webp' }, { id: 'ufo', name: 'بوابة ضوء', g: 130, fx: 'beam2', n: 1, lux: 1 , img: 'ui/rd/ufo.webp' }, { id: 'rocket', name: 'دفع ناري', g: 150, fx: 'thrust', lux: 1 , img: 'ui/rd/rocket.webp' },
  { id: 'horse', name: 'غبار ذهبي', g: 90, fx: 'dust', pop: 1, lux: 1 , img: 'ui/rd/horse.webp' }, { id: 'camel', name: 'رمال الشفق', c: 4000, fx: 'dust2', n: 1 , img: 'ui/rd/camel.webp' }, { id: 'yacht', name: 'موجة نور', g: 160, fx: 'wave', lux: 1 , img: 'ui/rd/yacht.webp' },
  { id: 'regal', name: 'الموكب الملكي', g: 140, fx: 'streak2', n: 1, lux: 1, img: 'ui/rd/regal.webp' },
];
// Ludo board themes (pictures drawn on the exact 15x15 layout of the game board)
export const LBOARDS = [
  { id: '', name: 'كلاسيك', p: 0 }, { id: 'palace', name: 'طاولة القصر الملكي', g: 200 }, { id: 'desert', name: 'طاولة مملكة الصحراء', g: 180 },
  { id: 'ocean', name: 'طاولة البحيرة الاستوائية', g: 180 }, { id: 'pharaoh', name: 'طاولة المعبد الفرعوني', g: 220 }, { id: 'galaxy', name: 'طاولة المجرة', g: 240 },
];
export const CATS = { lboard: LBOARDS, bg: BGS, tok: TOKENS, card: CARDS, pnl: PANELS, hang: HANGS, stk: STICKERS, ride: RIDES, frame: FRAMES, dice: DICE, dom: DOMS, bubble: BUBBLES, ent: ENTRIES, deco: DECOS, fx: EFFECTS };
// stickers I can send = every pack I own
export const myStickers = () => STICKERS.filter((x) => owned('stk', x.id)).flatMap((x) => x.e);
// a frame and a decoration are both rings around the photo: wearing one takes the other off
export function oneRing(kind, id) { if (id && kind === 'frame') P.deco = ''; if (id && kind === 'deco') P.frame = ''; }
export function wear(kind, id) { if (kind === 'av') P.av = id; else { oneRing(kind, id); P[kind] = id; } save(); }
// expired limited items are taken off
for (const k of Object.keys(P.exp || {})) if (P.exp[k] < Date.now()) { const [kind, id] = k.split('|'); if (P[kind] === id) P[kind] = ''; }
function giveLimited(kind, id, days) {
  if (!P.owned[kind].includes(id)) P.owned[kind].push(id);
  P.exp[kind + '|' + id] = Math.max(Date.now(), P.exp[kind + '|' + id] || 0) + days * 864e5;
}

// ------------------------------------------------ inbox: system / activity messages (kept on this phone)
export function addMsg(k, title, text, gift) {
  P.inbox.unshift({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), k, title, text, gift: gift || null, got: 0, read: 0, t: Date.now() });
  P.inbox = P.inbox.slice(0, 80); save();
}
export const unreadMsgs = (k) => P.inbox.filter((m) => !m.read && (!k || m.k === k)).length;
export function readMsgs(k) { for (const m of P.inbox) if (m.k === k) m.read = 1; save(); }
export function takeMsgGift(id) {
  const m = P.inbox.find((x) => x.id === id); if (!m || !m.gift || m.got) return null;
  m.got = 1; P.coins += m.gift.c || 0; P.gems += m.gift.g || 0; save(); return m.gift;
}
if (!P.inbox.length && P.name) addMsg('sys', 'أهلاً بك في لمّة 👋', 'استلم هدية الترحيب، وجرّب المجلس والألعاب مع أصدقائك.', { c: 100 });

// ------------------------------------------------ check-in calendar: 4 weeks of 7 days, chests by total days, a monthly frame
export const CI_DAYS = [{ c: 150 }, { g: 2 }, { c: 200 }, { c: 250 }, { g: 5 }, { c: 300 }, { c: 500, g: 10 }];
export const CI_WEEK = [1, 1.2, 1.5, 2];
export const CI_CHESTS = [{ at: 2, c: 300 }, { at: 7, c: 800, g: 10 }, { at: 15, c: 1500, g: 25 }, { at: 25, g: 60 }];
export const CI_MAKEUP = 3;
const month = () => new Date().toISOString().slice(0, 7);
export function ciState() {
  if (P.ci.m !== month()) P.ci = { m: month(), n: 0, last: '', mk: 0, ch: [], fr: 0 };
  const c = P.ci, dom = new Date().getUTCDate(), claimed = c.last === today(), missed = Math.max(0, dom - 1 - (c.n - (claimed ? 1 : 0)));
  const daysLeft = Math.ceil((Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth() + 1, 1) - Date.now()) / 1000);
  return { ...c, claimed, missed, canMake: !claimed ? 0 : Math.min(missed, CI_MAKEUP - c.mk), week: Math.min(3, Math.floor((c.n - (claimed ? 1 : 0)) / 7)), slot: (c.n - (claimed ? 1 : 0)) % 7, left: daysLeft };
}
const ciGift = (n) => { const d = CI_DAYS[n % 7], w = CI_WEEK[Math.min(3, Math.floor(n / 7))], k = isVip() ? 2 : 1; return { c: Math.round((d.c || 0) * w) * k, g: Math.round((d.g || 0) * w) * k }; };
export const ciPreview = (n) => ciGift(n);
function ciTake(makeup) {
  const st = ciState(); if (P.ci.n >= 28) return null;
  const r = ciGift(P.ci.n); P.coins += r.c; P.gems += r.g; P.ci.n++; if (makeup) P.ci.mk++; else P.ci.last = today();
  P.daily = { last: today(), streak: P.daily.last === yesterday() ? P.daily.streak + 1 : P.daily.last === today() ? P.daily.streak : 1 };
  save(); return r;
}
export function ciClaim() { if (ciState().claimed) return null; return ciTake(false); }
export function ciMakeup() { const st = ciState(); if (!st.canMake) return null; return ciTake(true); }
export function ciChest(i) {
  const ch = CI_CHESTS[i], st = ciState(); if (!ch || st.n < ch.at || P.ci.ch.includes(i)) return null;
  P.ci.ch.push(i); P.coins += ch.c || 0; P.gems += ch.g || 0;
  if (i === CI_CHESTS.length - 1) giveLimited('frame', 'chest', 30);
  save(); return ch;
}
export function ciFrame() { const st = ciState(); if (st.fr || st.n < 1) return false; P.ci.fr = 1; giveLimited('frame', 'month', 30); addMsg('sys', 'وصلك إطار الشهر 🎁', 'إطار محدود لمدة 30 يوماً.. استخدمه من المتجر أو من هنا.'); save(); return true; }
export const ciReady = () => { const st = ciState(); return (st.claimed ? 0 : 1) + CI_CHESTS.filter((c, i) => st.n >= c.at && !P.ci.ch.includes(i)).length + (!st.fr && st.n >= 1 ? 1 : 0); };

// ------------------------------------------------ unique (pretty) IDs bought with gems
export const ID_TIERS = { top: { name: 'الأفضل', g: 2500 }, epic: { name: 'ملحمي', g: 1200 }, rare: { name: 'نادر', g: 600 }, common: { name: 'شائع', g: 250 } };
export function idTier(v) {
  v = String(v); const L = v.length, uniq = new Set(v).size;
  const seq = '0123456789', rseq = '9876543210';
  if (L <= 6 && (uniq <= 2 || seq.includes(v) || rseq.includes(v))) return 'top';
  if (L <= 6 || uniq <= 2 || /(\d)\1{4,}/.test(v)) return 'epic';
  if (/(\d)\1{2,}/.test(v) || v === v.split('').reverse().join('') || /^(\d\d)\1+/.test(v) || /^(\d{3,4})\1/.test(v)) return 'rare';
  return 'common';
}
export const idPrice = (v) => ID_TIERS[idTier(v)].g;
// a fresh list of nice numbers (changes each refresh)
export function idList(seed) {
  let x = (seed * 9301 + 49297) % 233280; const rnd = () => (x = (x * 9301 + 49297) % 233280) / 233280;
  const d = () => String(Math.floor(rnd() * 9) + 1), out = new Set();
  const make = [
    () => { const a = d(), b = d(); return a + a + a + b + b + b; }, () => { const a = d(), b = d(); return (a + b).repeat(3); },
    () => { const a = d(); return a.repeat(6); }, () => { const s0 = Math.floor(rnd() * 4) + 1; return '123456789'.slice(s0 - 1, s0 + 5); },
    () => { const a = d(), b = d(); return a.repeat(4) + b.repeat(4); }, () => { const a = d(), b = d(), c = d(); return a + b + c + c + b + a; },
    () => { const a = d(), b = d(); return a + '0000' + b + b + b; }, () => { const a = d() + d() + d() + d(); return a + a; },
    () => { const a = d(); return a + a + d() + d() + d() + a + a + a; }, () => { const a = d(), b = d(); return a + b + b + b + b + b + b + a; },
    () => { const a = d(); return d() + a.repeat(5) + d() + d(); }, () => { const a = d() + d(); return a + '0' + a + '0' + d(); },
  ];
  while (out.size < 24) out.add(make[Math.floor(rnd() * make.length)]());
  return [...out].filter((v) => v !== P.uid && v !== P.vid);
}
export function buyId(v) {
  const g = idPrice(v); if (P.gems < g) return 'الجواهر غير كافية';
  P.gems -= g; P.vid = String(v); logBuy('id', { id: v, name: 'ID ' + v }, 0, g); save(); return '';
}
export const myId = () => P.vid || P.uid;

// ------------------------------------------------ one purchase at a time, each with its own request id
// (ready for a server: the id stops the same purchase from being charged twice)
let buying = false;
export const newReq = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export async function purchase(req, fn) {
  if (buying) return 'انتظر.. توجد عملية شراء جارية';
  if (P.reqs.includes(req)) return 'تمت هذه العملية من قبل';
  buying = true;
  try { await new Promise((r) => setTimeout(r, 350)); const err = fn(); if (!err) { P.reqs.unshift(req); P.reqs = P.reqs.slice(0, 30); save(); } return err; }
  catch (e) { return 'لم يتم الشراء.. حاول مرة أخرى'; }
  finally { buying = false; }
}

// ------------------------------------------------ achievements: badges earned from what you did (a small reward each)
const allW = () => Object.values(P.stats).reduce((a, s) => a + (s.w || 0), 0);
const allN = () => Object.values(P.stats).reduce((a, s) => a + (s.w || 0) + (s.l || 0) + (s.d || 0), 0);
const gotN = () => Object.values(P.gifts).reduce((a, b) => a + b, 0);
export const ACHS = [
  { id: 'w1', i: '🥇', name: 'أول فوز', d: 'افز بأول مباراة', v: () => allW(), n: 1, g: 2 },
  { id: 'w10', i: '🏅', name: 'فائز', d: 'افز بـ 10 مباريات', v: () => allW(), n: 10, g: 5 },
  { id: 'w50', i: '🏆', name: 'بطل لمّة', d: 'افز بـ 50 مباراة', v: () => allW(), n: 50, g: 20 },
  { id: 'p25', i: '🎮', name: 'لاعب متمرس', d: 'العب 25 مباراة', v: () => allN(), n: 25, g: 5 },
  { id: 'all', i: '🧩', name: 'جرّب الكل', d: 'العب كل الألعاب مرة على الأقل', v: () => Object.keys(P.stats).length, n: 9, g: 10 },
  { id: 'lv5', i: '⭐', name: 'مستوى 5', d: 'صل إلى المستوى 5', v: () => level(), n: 5, g: 5 },
  { id: 'lv10', i: '🌟', name: 'مستوى 10', d: 'صل إلى المستوى 10', v: () => level(), n: 10, g: 15 },
  { id: 'gs1', i: '🎁', name: 'كريم', d: 'أرسل أول هدية', v: () => P.sentN || 0, n: 1, g: 2 },
  { id: 'gs20', i: '💝', name: 'سخي', d: 'أرسل 20 هدية', v: () => P.sentN || 0, n: 20, g: 10 },
  { id: 'gr10', i: '💖', name: 'محبوب', d: 'تصلك 10 هدايا', v: () => gotN(), n: 10, g: 8 },
  { id: 'fr5', i: '🤝', name: 'اجتماعي', d: 'يكون لديك 5 أصدقاء', v: () => P.friends.length, n: 5, g: 5 },
  { id: 'buy1', i: '🛍️', name: 'أول شراء', d: 'اشترِ أي شيء من المتجر', v: () => P.hist.length, n: 1, g: 2 },
];
export const achState = (a) => { const v = Math.min(a.n, a.v()); return { v, done: v >= a.n, got: P.ach.includes(a.id) }; };
export const achReady = () => ACHS.filter((a) => { const s = achState(a); return s.done && !s.got; }).length;
export function achClaim(id) { const a = ACHS.find((x) => x.id === id); if (!a) return 0; const s = achState(a); if (!s.done || s.got) return 0; P.ach.push(id); P.gems += a.g; save(); return a.g; }
// a report about another player: kept here and sent to the moderators' queue when there is a server
export function report(uid, name, why) { P.reports.unshift({ uid, name: String(name || '').slice(0, 24), why, t: Date.now() }); P.reports = P.reports.slice(0, 30); save(); }
// every shop price is pulled into its category band (economy.js BANDS, counted in rounds of play)
for (const [kind, arr] of [['av', AVATARS], ['frame', FRAMES], ['theme', THEMES], ['dice', DICE], ['dom', DOMS], ['bubble', BUBBLES], ['ent', ENTRIES], ['deco', DECOS], ['fx', EFFECTS], ['bg', BGS], ['tok', TOKENS], ['card', CARDS], ['pnl', PANELS], ['lboard', LBOARDS], ['hang', HANGS], ['stk', STICKERS], ['ride', RIDES]]) {
  for (let i = 0; i < arr.length; i++) { const it = arr[i]; if (!it.c && !it.g) continue; const b = bandPrice(kind, it); it.c = b.c; it.g = b.g; }
}
// premium = animated work (video/animated frames, entrances, backgrounds, animal dice, animated panels, vehicles, 3D and video gifts):
// never below PREMIUM_MIN gems. The old order is kept: 500 + 1.5 x the old gem value, in steps of 50.
const PREMIUM_MIN = 500;
const premiumG = (it) => (it.g >= PREMIUM_MIN ? it.g : Math.ceil((PREMIUM_MIN + 1.5 * (it.g || (it.c || 0) / 50)) / 50) * 50);
const PREMIUM = { frame: (x) => /^[va]/.test(x.id), ent: (x) => /^v/.test(x.id), bg: (x) => /^v/.test(x.id), dice: (x) => x.fx, pnl: (x) => x.anim, ride: (x) => x.img };
for (const [kind, arr] of [['frame', FRAMES], ['ent', ENTRIES], ['bg', BGS], ['dice', DICE], ['pnl', PANELS], ['ride', RIDES]]) {
  for (const it of arr) if ((it.c || it.g) && !it.vip && !it.ev && PREMIUM[kind](it)) { it.g = premiumG(it); it.c = 0; it.prem = 1; }
}
for (const gf of GIFTS) if (gf.spec || gf.id === 'stingray') { const g = premiumG(gf); gf.ch = Math.round(gf.ch * (g / Math.max(1, gf.g || (gf.c || 0) / 50))); if (!gf.g) gf.ch = Math.round(g * 13); gf.g = g; gf.c = 0; gf.prem = 1; }
// a VIP's price for an item (shown in the shop and charged by buy)
export const myPrice = (it) => priceFor(it, vipTier());
// first-week tasks for a new player (shown on the events page for 7 days after the welcome gift)
export const NEWBIE_TASKS = [
  { id: 'n1', name: 'العب أول مباراة', v: () => totals().n, n: 1, c: 100 },
  { id: 'n2', name: 'أضف صورتك أو نبذة', v: () => (P.photo || (P.wall && P.wall.bio) ? 1 : 0), n: 1, c: 100 },
  { id: 'n3', name: 'أرسل أول هدية', v: () => P.sentN || 0, n: 1, c: 150 },
  { id: 'n4', name: 'أضف صديقاً', v: () => P.friends.length, n: 1, c: 150 },
  { id: 'n5', name: 'العب 5 مباريات', v: () => totals().n, n: 5, c: 200, g: 5 },
];
export const newbieOn = () => !!P.welc && Date.now() - P.welc < 7 * 864e5 && NEWBIE_TASKS.some((x) => !(P.nbt || []).includes(x.id));
export const newbieReady = () => (newbieOn() ? NEWBIE_TASKS.filter((x) => !(P.nbt || []).includes(x.id) && x.v() >= x.n).length : 0);
export function newbieClaim(id) {
  const x = NEWBIE_TASKS.find((q) => q.id === id); P.nbt = Array.isArray(P.nbt) ? P.nbt : [];
  if (!x || P.nbt.includes(id) || x.v() < x.n) return null; P.nbt.push(id); P.coins += x.c; P.gems += x.g || 0; save(); return { c: x.c, g: x.g || 0 };
}
