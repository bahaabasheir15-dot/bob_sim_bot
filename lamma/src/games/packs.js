// Game content per language. A room's games use the host's language (state.lang); the screen text follows
// each player's own language.
import { ANP } from './anpbank.js';
import { QUESTIONS } from './quizbank.js';
import { ANP_EN, QUIZ_EN, SECRET_EN, KEYS_LATIN } from './pack_en.js';
import { ANP_IT, QUIZ_IT, SECRET_IT } from './pack_it.js';
import { QUIZ_AR2 } from './quizmore_ar.js';
import { QUIZ_EN2, QUIZ_IT2 } from './quizmore_lat.js';

// Joins question lists and drops repeated questions (same text).
const joinQ = (...ls) => { const seen = new Set(); return ls.flat().filter((q) => !seen.has(q[0]) && seen.add(q[0])); };

export const normAr = (s) => String(s || '').replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/\s+/g, ' ').trim();
export const normLat = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const BOT_AR = {
  ا: 'اسد ارنب اسكندرية امريكا انف ابريق', ب: 'بيت باب بطة بحر برتقان بلح بقرة', ت: 'تفاح تمر تمساح تليفون ترابيزة توت',
  ج: 'جمل جزر جبنة جبل جزمة جرس', ح: 'حصان حمار حلم حديقة حوت حجر', خ: 'خروف خيار خبز خوخ خاتم خيمة',
  د: 'دب دجاجة دولاب دبوس دكتور دقيق', ر: 'رمان راديو رجل رصاص رز ريشة', ز: 'زرافة زيتون زر زبدة زهرة',
  س: 'سمك سيارة سرير سكر سلم سماء', ش: 'شمس شجرة شباك شاي شنطة شوكة', ص: 'صقر صابون صندوق صورة صحن',
  ط: 'طيارة طماطم طاولة طبق طريق طوب', ع: 'عصفور عنب عربية عسل عين عصير', ف: 'فيل فراولة فلوس فستان فول فرن',
  ق: 'قطة قلم قمر قميص قلب قهوة', ك: 'كلب كرسي كتاب كورة كوباية', ل: 'لبن ليمون لعبة لحمة لسان',
  م: 'موز مصر مكتب مفتاح مطبخ مخدة', ن: 'نمر نار نخلة نضارة نجمة نهر', ه: 'هرم هدية هدهد هلال هندسة',
  و: 'ورد وزة ولد وسادة ورقة', ي: 'يمامة يد يوسفي يخت يوم ياسمين',
};
const RAW = 'كتاب قلعة مطار حديد شارع قطار جبال كرسي مكتب بيضة شجرة تفاح نخلة سمكة قمصان بحار سحاب مدرس طبيب نجار ' +
  'حمام زرار شباك مفتاح ملعب مسجد قهوة زيتون لبنان مغرب عمان يمني سلطة شوكة معلقة طماطم خيار فلفل بصلة جزرة ' +
  'دجاج عصفر حصان غزال ثعلب ارنب قرود فيلة زرافة نمور اسود ذهبي فضية ساعة هدية حقيبة قميص بنطل حذاء نظارة ' +
  'مطبخ صالة سرير لحاف بطاطس رمان عنبر مشمش كمون فلوس دفتر قلمي مدرسة جامعة فصول طالب درجة سباق جائزة كورة ' +
  'ملكة امير قصور حدود سفينة مركب طيار صاروخ نجمة كوكب قمري شمسي غيوم مطرة ثلوج رياح رعود برقي جزيرة صحراء ' +
  'وادي هضبة بركان زلزل غابة حديقة زهرة وردة ياسمين ريحان نعناع ليمون موزة بلحة توتة فراخ كباب حلوى بسكوت شيكولا';
const KEYS = ['ض ص ق ف غ ع ه خ ح ج', 'ش س ي ب ل ا ت ن م ك', 'ظ ط ذ د ز ر و ث'].map((r) => r.split(' '));
const KEYSET = new Set(KEYS.flat());
const SKIP = new Set(['عصفر', 'بنطل', 'قلمي', 'مطره', 'برقي', 'حلوي', 'زلزل', 'يمني', 'شمسي', 'قمري', 'ذهبي']);
const SECRET_AR = [...new Set(RAW.split(' ').map(normAr).filter((w) => w.length === 4 && [...w].every((c) => KEYSET.has(c)) && !SKIP.has(w)))];

const rowWords = (bank) => Object.fromEntries(Object.entries(bank).map(([L, row]) => [L, row.join(' ').replace(/\s+/g, ' ').trim()]));
export const PACKS = {
  ar: { id: 'ar', dir: 'rtl', norm: normAr, valid: (w) => /^[ء-ي ]+$/.test(w), letters: 'ا ب ت ج ح خ د ر ز س ش ص ط ع ف ق ك ل م ن ه و ي'.split(' '),
    words: BOT_AR, anp: ANP, quiz: joinQ(QUESTIONS, QUIZ_AR2), secret: SECRET_AR, keys: KEYS, ok: 'ادخل' },
  en: { id: 'en', dir: 'ltr', norm: normLat, valid: (w) => /^[a-z ]+$/.test(w), letters: Object.keys(ANP_EN),
    words: rowWords(ANP_EN), anp: ANP_EN, quiz: joinQ(QUIZ_EN, QUIZ_EN2), secret: [...new Set(SECRET_EN)], keys: KEYS_LATIN, ok: 'ENTER' },
  it: { id: 'it', dir: 'ltr', norm: normLat, valid: (w) => /^[a-z ]+$/.test(w), letters: Object.keys(ANP_IT),
    words: rowWords(ANP_IT), anp: ANP_IT, quiz: joinQ(QUIZ_IT, QUIZ_IT2), secret: [...new Set(SECRET_IT)], keys: KEYS_LATIN, ok: 'INVIO' },
};
export const pack = (l) => PACKS[l] || PACKS.ar;

// Questions this phone asked recently are kept in localStorage so the next matches pick others first.
const SEEN = (l) => 'lamma_qseen_' + l;
const getSeen = (l) => { try { return JSON.parse(localStorage.getItem(SEEN(l)) || '[]'); } catch (e) { return []; } };
const mix = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// All questions of the language: never-asked ones first (shuffled), then the asked ones, oldest first.
export function freshQuiz(l) {
  const all = pack(l).quiz, seen = getSeen(pack(l).id), at = new Map(seen.map((t, i) => [t, i]));
  return [...mix(all.filter((q) => !at.has(q[0]))), ...all.filter((q) => at.has(q[0])).sort((a, b) => at.get(a[0]) - at.get(b[0]))];
}
export function markSeen(l, text) {
  const id = pack(l).id, max = Math.floor(pack(l).quiz.length * 0.8);
  const seen = getSeen(id).filter((t) => t !== text); seen.push(text);
  try { localStorage.setItem(SEEN(id), JSON.stringify(seen.slice(-max))); } catch (e) { /* storage full */ }
}

// Letters: never the same letter twice in a match, and letters used in the last matches on this phone come last.
export function pickLetter(l, used = []) {
  const P = pack(l), key = 'lamma_lseen_' + P.id;
  let seen = []; try { seen = JSON.parse(localStorage.getItem(key) || '[]'); } catch (e) { /* ignore */ }
  let pool = P.letters.filter((x) => !used.includes(x) && !seen.includes(x));
  if (!pool.length) pool = P.letters.filter((x) => !used.includes(x));
  if (!pool.length) pool = P.letters.slice();
  const L = pool[Math.floor(Math.random() * pool.length)];
  seen = seen.filter((x) => x !== L); seen.push(L);
  try { localStorage.setItem(key, JSON.stringify(seen.slice(-Math.floor(P.letters.length * 0.6)))); } catch (e) { /* ignore */ }
  return L;
}
