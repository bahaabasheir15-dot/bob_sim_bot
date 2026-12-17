// الحَكَم (the referee): decides if a typed word is a real word, the same way on both phones.
// Arabic: the Ayaspell dictionary (assets/dict/ar.txt, about 274,000 words; GPL-2+/LGPL-2.1+/MPL-1.1)
// plus our own lists (lexicon.js). English: assets/dict/en.txt (an-array-of-english-words, MIT).
// Italian has no dictionary yet: there the opponent still judges.
import { NAMES_AR, COUNTRIES_AR, ANIMALS_AR, PLANTS_AR, EXTRA_AR } from './lexicon.js';
import { normAr, normLat, pack } from './packs.js';

const DICT = {}, LOADING = {};
const CAT = { ar: null, en: null };
function arCats() {
  if (CAT.ar) return CAT.ar;
  const set = (a) => new Set(a.map(normAr));
  const A = pack('ar').anp, col = (k) => Object.values(A).flatMap((row) => String(row[k] || '').split(' ').filter(Boolean).map(normAr));
  CAT.ar = [set([...NAMES_AR, ...col(0)]), set([...ANIMALS_AR, ...col(1)]), set([...PLANTS_AR, ...col(2)]), set(col(3)), set([...COUNTRIES_AR, ...col(4)])];
  return CAT.ar;
}
function enCats() {
  if (CAT.en) return CAT.en;
  const A = pack('en').anp;
  CAT.en = [0, 1, 2, 3, 4].map((k) => new Set(Object.values(A).flatMap((row) => String(row[k] || '').split(' ').filter(Boolean).map(normLat))));
  return CAT.en;
}
// load the dictionary of a language once (a few MB, kept in memory while the app runs)
export function loadDict(lang) {
  if (lang !== 'ar' && lang !== 'en') return Promise.resolve(null);
  if (DICT[lang]) return Promise.resolve(DICT[lang]);
  if (LOADING[lang]) return LOADING[lang];
  LOADING[lang] = fetch(`dict/${lang}.txt`).then((r) => (r.ok ? r.text() : '')).then((txt) => {
    if (!txt) { LOADING[lang] = null; return null; }
    const s = new Set(txt.split('\n'));
    if (lang === 'ar') { for (const w of [...EXTRA_AR, ...NAMES_AR, ...COUNTRIES_AR, ...ANIMALS_AR, ...PLANTS_AR]) s.add(normAr(w)); for (const c of arCats()) for (const w of c) s.add(w); }
    if (lang === 'en') for (const c of enCats()) for (const w of c) s.add(w);
    const P = pack(lang); for (const row of Object.values(P.words || {})) for (const w of String(row).split(' ')) if (w) s.add(P.norm(w)); for (const w of P.secret || []) s.add(P.norm(w)); // the bots' own words
    DICT[lang] = s; return s;
  }).catch(() => { LOADING[lang] = null; return null; });
  return LOADING[lang];
}
const strip = (w) => (w.startsWith('ال') && w.length > 3 ? w.slice(2) : w);
// true: a real word · false: not in the dictionary · null: no dictionary for this language (or not loaded yet)
export function known(word, lang) {
  const D = DICT[lang]; if (!D) return null;
  const P = pack(lang), w = P.norm(word); if (!w) return false;
  if (D.has(w)) return true;
  if (lang === 'ar') { const b = strip(w); if (D.has(b) || D.has(b.replace(/ه$/, '')) ) return true; return w.split(' ').length > 1 && w.split(' ').every((x) => D.has(x) || D.has(strip(x))); }
  if (lang === 'en') return w.split(' ').length > 1 ? w.split(' ').every((x) => D.has(x)) : D.has(w.replace(/s$/, ''));
  return false;
}
// "اسم حيوان نبات جماد بلد": is the word surely in category i (0 name, 1 animal, 2 plant, 3 thing, 4 country)?
export function inCat(word, i, lang) {
  const C = lang === 'ar' ? arCats() : lang === 'en' ? enCats() : null; if (!C || !C[i]) return false;
  const w = pack(lang).norm(word); return C[i].has(w) || (lang === 'ar' && C[i].has(strip(w))) || (lang === 'ar' && i === 4 && C[i].has('ال' + w));
}
// the verdict on one answer of "اسم حيوان نبات جماد بلد":
//  'ok'  sure (in the category list: the opponent cannot strike it)
//  '?'   a real word, category not sure: the opponent may strike it
//  'no'  not a word, wrong letter, or a name/country nobody knows: no points
export function anpVerdict(word, i, letter, lang) {
  const P = pack(lang), w = P.norm(word);
  if (w.length < 2 || !P.valid(w) || w[0] !== P.norm(letter) && strip(w)[0] !== P.norm(letter)) return 'no';
  if (inCat(w, i, lang)) return 'ok';
  const k = known(w, lang);
  if (k === null) return '?';
  if (i === 0) return '?'; // names: many are not in any dictionary, the opponent decides
  if (i === 4) return 'no'; // countries: the list is complete enough
  return k ? '?' : 'no';
}
