// Screen language: Arabic (the source text), English, Italian. t('Arabic text', {vars}) returns the text in the
// chosen language; a missing translation falls back to the Arabic.
import { EN, IT } from './i18n_dict.js';

const KEY = 'lamma_lang';
export const LANGS = [{ id: 'ar', name: 'العربية' }, { id: 'en', name: 'English' }, { id: 'it', name: 'Italiano' }];
function guess() {
  const n = (typeof navigator !== 'undefined' && (navigator.language || '')).slice(0, 2).toLowerCase();
  return n === 'it' ? 'it' : n === 'en' ? 'en' : 'ar';
}
export let LANG = (() => { try { return localStorage.getItem(KEY) || guess(); } catch (e) { return 'ar'; } })();
export const hasLang = () => { try { return !!localStorage.getItem(KEY); } catch (e) { return false; } };
export function setLang(l) {
  LANG = LANGS.some((x) => x.id === l) ? l : 'ar';
  try { localStorage.setItem(KEY, LANG); } catch (e) { /* ignore */ }
  applyDir();
}
export function applyDir() {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = LANG; document.documentElement.dir = LANG === 'ar' ? 'rtl' : 'ltr';
}
const DICT = { en: EN, it: IT };
export function t(s, v) {
  let r = LANG === 'ar' ? s : (DICT[LANG] && DICT[LANG][s]) || s;
  if (v) for (const k in v) r = r.split('{' + k + '}').join(v[k]);
  return r;
}
