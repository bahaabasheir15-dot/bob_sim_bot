import { battleState } from './battle.js';
// 1000 computer players ("bots") that keep the app alive while there are few real people:
// they own majlis rooms, walk in and out of rooms, sit on the mics, chat, send gifts, and stand in
// for an opponent when the online search finds no real player in time.
// Every bot is generated from a fixed seed, so a bot has the same name, ID and look on every phone.
// Bot IDs are 10 digits starting with 9 (real IDs are 8 digits), so they can never clash with a person.
import { FRAMES, DECOS, RIDES, ENTRIES, GIFTS, BGS, HANGS } from './econ.js';

export const BOT_N = 1000;
export const isBot = (u) => /^9\d{9}$/.test(String(u || ''));

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let x = a; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }
const pick = (r, a) => a[Math.floor(r() * a.length)];

const MALE = ['محمد', 'أحمد', 'محمود', 'مصطفى', 'عمر', 'يوسف', 'كريم', 'خالد', 'علي', 'حسن', 'حسين', 'إبراهيم', 'عبدالله', 'سيف', 'مازن', 'زياد', 'طارق', 'إسلام', 'هشام', 'ياسين',
  'آدم', 'مروان', 'شريف', 'وليد', 'رامي', 'سامح', 'أيمن', 'فارس', 'بلال', 'حمزة', 'سعد', 'فهد', 'ناصر', 'تركي', 'سلطان', 'راشد', 'ماجد', 'بدر', 'نواف', 'عزوز',
  'ميدو', 'زيزو', 'حمادة', 'بودي', 'شادي', 'باسل', 'جاسم', 'منصور', 'عادل', 'أنس', 'معاذ', 'رضا', 'عصام', 'جمال', 'نادر', 'وائل', 'هاني', 'تامر', 'كمال', 'سليم'];
const FEMALE = ['نور', 'مريم', 'سارة', 'فاطمة', 'ملك', 'جنى', 'هنا', 'ليلى', 'رنا', 'دينا', 'ياسمين', 'منة', 'آية', 'روان', 'شهد', 'لمى', 'ريم', 'هبة', 'سلمى', 'جودي',
  'نورهان', 'رحمة', 'حبيبة', 'تسنيم', 'لينا', 'دانة', 'غلا', 'العنود', 'نوف', 'شوق', 'أسماء', 'إيمان', 'هاجر', 'بسمة', 'لولو', 'ميرا', 'تالين', 'سما', 'رغد', 'جميلة'];
const MNICK = ['أبو {n}', '{n} القوي', 'كابتن {n}', '{n} 🔥', '{n} ✨', 'ملك {g}', '{n}_{d}', '{n} 👑', 'الدكتور {n}', '{n} المصري', '{n} 😎', 'وحش {g}'];
const FNICK = ['{n} 🌸', '{n} ✨', 'برنسيسة {g}', '{n} 💜', '{n}_{d}', 'ملكة {g}', '{n} 🦋', '{n} 💫', '{n} 🌙'];
const GNAME = ['اللودو', 'الدومينو', 'الكورة', 'الحروف', 'المجلس', 'الليل', 'السهر'];
const FLAGW = [['🇪🇬', 40], ['🇸🇦', 14], ['🇦🇪', 5], ['🇰🇼', 5], ['🇶🇦', 3], ['🇯🇴', 5], ['🇲🇦', 6], ['🇩🇿', 5], ['🇹🇳', 3], ['🇮🇶', 6], ['🇱🇧', 2], ['🇸🇾', 3], ['🇵🇸', 2], ['🇱🇾', 2], ['🇸🇩', 2]];
const flagOf = (r) => { let x = r() * 103; for (const [f, w] of FLAGW) { x -= w; if (x <= 0) return f; } return '🇪🇬'; };

let CACHE = null;
export function bots() {
  if (CACHE) return CACHE;
  const fr = FRAMES.filter((f) => f.id && !f.ev).map((f) => f.id), dc = DECOS.map((d) => d.id).filter(Boolean),
    rd = RIDES.map((d) => d.id).filter(Boolean), en = ENTRIES.map((d) => d.id).filter(Boolean);
  CACHE = [];
  for (let i = 0; i < BOT_N; i++) {
    const r = rng(7919 * (i + 11));
    const sex = r() < 0.56 ? 'm' : 'f', base = pick(r, sex === 'm' ? MALE : FEMALE);
    const name = r() < 0.45 ? base : pick(r, sex === 'm' ? MNICK : FNICK).replace('{n}', base).replace('{g}', pick(r, GNAME)).replace('{d}', String(Math.floor(r() * 90) + 10));
    const lv = 1 + Math.floor(55 * Math.pow(r(), 2.3)), rich = r() < 0.12 + lv / 140;
    CACHE.push({
      uid: '9' + String(100000000 + ((i * 48271 + 12345) % 899999999)).padStart(9, '0'), bot: 1, name: name.slice(0, 16), sex,
      age: 18 + Math.floor(r() * 17), lv, flag: flagOf(r), vip: rich && r() < 0.5,
      frame: rich || r() < 0.25 ? pick(r, fr) : '', deco: rich && r() < 0.5 ? pick(r, dc) : '',
      ride: rich && r() < 0.4 ? pick(r, rd) : '', ent: rich && r() < 0.5 ? pick(r, en) : '',
      xp: Math.floor(lv * lv * 40 + r() * 300), w: Math.floor(lv * (3 + r() * 9)), charm: Math.floor(Math.pow(r(), 3) * lv * 400),
      chat: 0.4 + r() * 0.6, // how talkative
      hrs: Math.floor(r() * 24), // the hour they usually come online
    });
  }
  return CACHE;
}
const BYUID = () => { if (!BYUID.m) { BYUID.m = new Map(bots().map((b) => [b.uid, b])); } return BYUID.m; };
export const botByUid = (u) => BYUID().get(String(u)) || null;
export const botCard = (b) => ({ uid: b.uid, vid: '', name: b.name, sex: b.sex, lv: b.lv, frame: b.frame, deco: b.deco, vip: b.vip, ride: b.ride, ent: b.ent, bubble: '', age: b.age });

// who is online right now: a daily rhythm (quiet in the morning, busy at night, Cairo time)
const slot = () => Math.floor(Date.now() / 600000); // changes every 10 minutes
export function onlineNow() {
  const h = (new Date().getUTCHours() + 2) % 24;
  const curve = [0.32, 0.26, 0.18, 0.12, 0.08, 0.07, 0.08, 0.1, 0.13, 0.15, 0.17, 0.19, 0.2, 0.21, 0.22, 0.24, 0.26, 0.29, 0.32, 0.36, 0.4, 0.43, 0.42, 0.37][h];
  const s = slot();
  return bots().filter((b, i) => { const near = Math.min(Math.abs(b.hrs - h), 24 - Math.abs(b.hrs - h)); const p = curve * (near < 3 ? 1.7 : 0.75); return rng(s * 1009 + i)() < p; });
}
export const botOnline = (u) => { const b = botByUid(u); return !!b && onlineNow().includes(b); };
// a random online bot, not one of `skip`
export function randomBot(skip = new Set(), seed) {
  const on = onlineNow().filter((b) => !skip.has(b.uid)); const r = seed != null ? rng(seed) : Math.random;
  return on.length ? on[Math.floor(r() * on.length)] : bots()[Math.floor(r() * BOT_N)];
}

// rooms the bots own (shown in the majlis list next to the real ones)
const RNAMES = ['سهرة الأصحاب', 'ليالي القاهرة', 'جلسة جميلة', 'دردشة وضحك', 'ملوك اللودو', 'عشاق الدومينو', 'أغاني زمان', 'ونسة الخليج', 'شباب الجامعة', 'نادي الكورة',
  'الطيبين', 'سوالف آخر الليل', 'مقهى الأصدقاء', 'بنات وبس 🌸', 'هدوء وموسيقى', 'تحدي الحروف', 'أهل المغرب', 'شاي بالنعناع', 'مجلس الكرام', 'ضحك ومرح', 'سمّار الليل', 'عالم الألعاب'];
const RANN = ['أهلاً بالجميع.. الاحترام أولاً', 'اجلس وتحدث براحتك', 'هنا ضحك ولعب فقط', 'ممنوع الزعل 😄', 'كل يوم سهرة جديدة', 'اطلب أغنيتك', 'من يلعب معنا؟', 'نورتونا 🌹'];
const RCATS = ['chat', 'fun', 'games', 'music'];
export function botRooms() {
  const day = Math.floor(Date.now() / 864e5), s = slot(), on = onlineNow();
  const out = [], used = new Set(), bgs = BGS.map((x) => x.id), hgs = HANGS.map((x) => x.id);
  for (let k = 0; k < 14; k++) {
    const r = rng(day * 131 + k * 7);
    const nm = RNAMES[(day + k * 5) % RNAMES.length], girls = /بنات وبس/.test(nm);
    let owner = null;
    for (let i = 0; i < 40 && !owner; i++) { const c = on[Math.floor(r() * on.length)]; if (c && !used.has(c.uid) && (!girls || c.sex === 'f')) owner = c; }
    owner = owner || bots().find((x) => !used.has(x.uid) && (!girls || x.sex === 'f')); used.add(owner.uid);
    const n = 2 + Math.floor(rng(s * 17 + k)() * (k < 4 ? 28 : 12));
    out.push({ rid: owner.uid, name: nm, ann: pick(r, RANN), bg: r() < 0.7 ? pick(r, bgs) : '', hang: r() < 0.5 ? pick(r, hgs) : '', flag: owner.flag || '🇪🇬', cat: RCATS[k % 4], owner: botCard(owner), t: Date.now(), made: Date.now() - (k + 2) * 864e5,
      n, g: Math.floor(n * (50 + r() * 900)), bot: 1 });
  }
  return out;
}
export const botRoomInfo = (rid) => botRooms().find((x) => x.rid === rid) || null;

// what bots say
export const LINES = {
  hi: ['السلام عليكم', 'مساء الخير يا جماعة', 'كيف حالكم جميعاً', 'هاي 👋', 'نوّرتم', 'أهلا أهلا', 'مساء الورد', 'يا هلا والله', 'سلام يا شباب', 'هلا بالجميع 🌹'],
  chat: ['هل من أحد مستيقظ؟ 😂', 'ما الأخبار؟', 'الجو جميل اليوم', 'من يشجع الأهلي؟', 'أنا جائع 😅', 'من يلعب لودو؟', 'شغّلوا أغنية جميلة', 'الإنترنت عندي بطيء', 'الله يمسيكم بالخير',
    'من الجديد هنا؟', 'هههههه', 'والله اشتقت إليكم', 'أنا من مصر وأنتم؟', 'من ما زال مستيقظاً حتى الآن', 'الدومينو اليوم نار 🔥', 'غداً عمل 😴', 'ربنا يسعدكم', 'هل لدى أحد نكتة؟',
    'نورت المجلس', 'تمام الحمد لله', 'أكيد 👍', 'هههه جميلة هذه', 'فعلا', 'معك حق', 'يا سلام', 'أجمل مجلس ❤️', 'أكملوا أكملوا', 'أنا هنا 🙋', 'من يلعب كرة اليوم؟'],
  thanks: ['شكرا يا غالي 🌹', 'سلمت يداك ❤️', 'الله يحفظك', 'الله يسلمك', 'تسلم يا حبيبي 😍', 'ذوق والله'],
  welcome: ['نورت يا {n} 🌹', 'أهلا يا {n}', 'منور يا {n}', 'هلا {n} 👋', 'يا أهلا بـ{n}'],
  reSalam: ['وعليكم السلام ورحمة الله', 'وعليكم السلام 🌹', 'وعليكم السلام يا {n}'],
  reHow: ['الحمد لله بخير وأنت؟', 'بخير يا {n}', 'بخير الحمد لله'],
  bye: ['سأذهب الآن.. سلام', 'تصبحوا على خير', 'سلام يا جماعة 👋'],
};
export const say = (k, vars = {}) => { const a = LINES[k] || LINES.chat; return a[Math.floor(Math.random() * a.length)].replace('{n}', vars.n || ''); };
// a reply to what a person wrote, or null
export function replyTo(text, name) {
  const x = String(text || '');
  if (/سلام|السلام/.test(x)) return say('reSalam', { n: name });
  if (/ازي|إزي|عامل|عاملين|اخبار|أخبار|كيفك|شلونك/.test(x)) return say('reHow', { n: name });
  if (/مساء|صباح|هاي|هلا|اهلا|أهلا/.test(x)) return say('welcome', { n: name });
  if (/[؟?]/.test(x)) return pick(Math.random, ['والله لا أعرف 😅', 'نعم', 'لا أبداً', 'ممكن', 'اسأل {n} فهو يعرف'.replace('{n}', name)]);
  return Math.random() < 0.5 ? say('chat') : null;
}
export const cheapGifts = () => GIFTS.filter((g) => !g.g && (g.c || 0) <= 300);
// the leaderboard rows for bots (mixed in with the real players)
import { botRp } from './rank.js';
export const boardBots = () => { const bs = battleState(), day = bs.on ? Math.min(7, new Date().getDate()) : 0; return bots().map((b, i) => ({ ...botCard(b), xp: b.xp, rp: botRp(b, i), w: b.w, charm: b.charm, sup: b.charm * 22, bs: day ? Math.round(b.charm * 3 * (((i * 7919) % 100) / 100) * day / 7) : 0, ...botPer(b, i) })); };
// a computer player's day / week numbers: a share of its charm that changes every day
function botPer(b, i) { const dn = Math.floor(Date.now() / 864e5), r = (s) => ((Math.sin((i + 1) * 12.9898 + s * 78.233) * 43758.5453) % 1 + 1) % 1; const dc = Math.round(b.charm * 0.03 * r(dn) ** 2), wc = Math.round(dc * 2 + b.charm * 0.12 * r(Math.floor((dn + 3) / 7) + 0.5) ** 2); return { dc, ds: dc * 22, wc, ws: wc * 22 }; }
export const SHOW_BOT_TAG = false; // the bot's profile says it is a computer player
