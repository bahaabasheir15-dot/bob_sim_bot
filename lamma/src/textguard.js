// The word guard: stops insults, sexual words and politics before they are posted (profile page, comments, chat).
// The text is normalised first (Arabic letter forms, tashkeel, stretched letters, look-alike digits and symbols,
// letters split by spaces or dots) so the usual tricks do not pass. It cannot judge pictures: those can be deleted
// by the page owner and reported.
const AR = [[/[\u064B-\u065F\u0670\u0640]/g, ''], [/[أإآٱ]/g, 'ا'], [/ى/g, 'ي'], [/ة/g, 'ه'], [/ؤ/g, 'و'], [/ئ/g, 'ي'], [/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))]];
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', '!': 'i' };
function norm(s) {
  let x = String(s || '').toLowerCase();
  for (const [a, b] of AR) x = x.replace(a, b);
  x = x.replace(/[0-9@$!]/g, (c) => (/[a-z]/.test(x) ? LEET[c] || c : c));
  x = x.replace(/(.)\1{2,}/g, '$1$1'); // stretched letters: نييييك -> نييك
  return x;
}
// whole words (after removing Arabic prefixes) and stems that may start a word
const SEX = ['سكس', 'نيك', 'نيكه', 'انيك', 'ينيك', 'منيوك', 'متناك', 'اتناك', 'شرموط', 'شرموطه', 'شراميط', 'قحبه', 'قحاب', 'عرص', 'معرص', 'خول', 'لبوه', 'زب', 'زبي', 'زبر', 'كس', 'كسك', 'كسمك', 'كسختك', 'طيز', 'طيزك', 'بزاز', 'بز', 'نهود', 'اباحي', 'اباحيه', 'بورن', 'سحاق', 'لواط', 'جنس', 'جنسي', 'عاري', 'عاريه', 'عريان', 'مص', 'لحس', 'هيجان', 'هايج', 'ممحونه', 'محنه', 'شاذ', 'شواذ',
  'sex', 'sexy', 'porn', 'porno', 'xxx', 'nude', 'nudes', 'naked', 'boobs', 'tits', 'pussy', 'dick', 'cock', 'penis', 'vagina', 'horny', 'blowjob', 'hentai', 'nsfw', 'onlyfans', 'milf', 'cum', 'anal', 'slut', 'whore', 'escort'];
const INSULT = ['احا', 'يلعن', 'لعنه', 'كلب', 'كلبه', 'حمار', 'حماره', 'حيوان', 'خنزير', 'وسخ', 'وسخه', 'زباله', 'حقير', 'حقيره', 'غبي', 'غبيه', 'اهبل', 'عبيط', 'متخلف', 'معوق', 'تافه', 'منحط', 'ابن', 'دين', 'امك', 'ابوك', 'اختك', 'خرا', 'خره', 'تفو', 'جزمه', 'بهيم',
  'fuck', 'fucking', 'fucker', 'motherfucker', 'shit', 'bitch', 'bastard', 'asshole', 'ass', 'cunt', 'damn', 'idiot', 'stupid', 'retard', 'moron', 'nigger', 'nigga', 'faggot', 'fag', 'wtf', 'stfu', 'dumb'];
// pairs that are only an insult together ("ابن" or "دين" alone are fine)
const INSULT_PAIRS = [['ابن', ['كلب', 'وسخه', 'حرام', 'متناكه', 'شرموطه', 'قحبه', 'عرص', 'الكلب', 'الوسخه', 'الحرام']], ['يلعن', null], ['دين', ['امك', 'ابوك', 'اهلك', 'امه', 'ابوه']], ['امك', ['شرموطه', 'قحبه', 'متناكه', 'لبوه']]];
const ALONE_OK = new Set(['ابن', 'دين', 'امك', 'ابوك', 'اختك', 'كلب', 'كلبه', 'حمار', 'حيوان', 'ass', 'damn', 'dumb']); // normal words unless aimed at someone
const POLITICS = ['سياسه', 'سياسي', 'سياسيه', 'انتخابات', 'انتخاب', 'رئاسه', 'رئاسيه', 'برلمان', 'حكومه', 'الحكومه', 'نظام', 'انقلاب', 'ثوره', 'ثورات', 'مظاهره', 'مظاهرات', 'معارضه', 'اخوان', 'الاخوان', 'سيسي', 'السيسي', 'مرسي', 'مبارك', 'نتنياهو', 'اسرائيل', 'صهيوني', 'صهاينه', 'حزب', 'داعش', 'القاعده', 'ارهاب', 'ارهابي', 'جهاد', 'بشار', 'ترامب', 'بايدن', 'بوتين', 'خامنئي', 'اردوغان', 'تطبيع', 'احتلال',
  'politics', 'political', 'election', 'elections', 'president', 'government', 'parliament', 'trump', 'biden', 'putin', 'netanyahu', 'israel', 'zionist', 'hamas', 'hezbollah', 'isis', 'terrorist', 'jihad', 'protest', 'coup', 'democrat', 'republican', 'liberal', 'conservative'];
const PRE = ['وال', 'فال', 'بال', 'لل', 'ال', 'و', 'ف', 'ب', 'ل'];
const SEXS = new Set(SEX), INS = new Set(INSULT), POL = new Set(POLITICS);
const SEX_STEM = ['سكس', 'نيك', 'منيوك', 'متناك', 'شرموط', 'شراميط', 'قحب', 'معرص', 'كسمك', 'اباحي', 'porn', 'pussy', 'blowjob', 'hentai', 'onlyfans', 'nude'];
const INS_STEM = ['fuck', 'nigg', 'motherf', 'كسمك', 'كسختك'];
function forms(w) { const out = [w]; const c = w.replace(/(.)\1+/g, '$1'); if (c !== w) out.push(c); for (const p of PRE) if (w.startsWith(p) && w.length - p.length >= 2) out.push(w.slice(p.length)); return out; }
// '' when the text is fine, else 'sex' / 'insult' / 'politics'
export function badText(s) {
  const n = norm(s); if (!n.trim()) return '';
  let words = n.split(/[^a-z\u0621-\u064a]+/).filter(Boolean);
  // letters split by spaces or dots ("ن ي ك", "f.u.c.k"): join runs of single letters into one word
  const runs = []; let cur = '';
  for (const w of words) { if (w.length === 1) cur += w; else { if (cur.length >= 3) runs.push(cur); cur = ''; } }
  if (cur.length >= 3) runs.push(cur);
  words = words.concat(runs);
  const has = (f, st) => (/^[a-z]/.test(st) ? f.includes(st) : f.startsWith(st)); // Arabic stems only at the start of a word (كسكسي is food)
  for (const w of words) for (const f of forms(w)) { if (INS_STEM.some((st) => has(f, st))) return 'insult'; if (SEX_STEM.some((st) => has(f, st))) return 'sex'; }
  for (let i = 0; i < words.length; i++) {
    const fs = forms(words[i]);
    if (fs.some((f) => SEXS.has(f))) return 'sex';
    if (fs.some((f) => POL.has(f))) return 'politics';
    const ins = fs.find((f) => INS.has(f));
    if (ins) {
      if (!ALONE_OK.has(ins)) return 'insult';
      const nx = words[i + 1] ? forms(words[i + 1]) : [];
      for (const [a, list] of INSULT_PAIRS) if (a === ins && (!list ? true : nx.some((f) => list.includes(f)))) return 'insult';
      if (/^(يا|انت|انتي|انتو)$/.test(words[i - 1] || '')) return 'insult'; // "يا كلب", "انت حمار"
    }
  }
  return '';
}
export const BAD_MSG = { sex: 'هذا الكلام ممنوع هنا (محتوى غير لائق)', insult: 'هذا الكلام ممنوع هنا (إساءة أو شتيمة)', politics: 'الكلام في السياسة ممنوع هنا' };
