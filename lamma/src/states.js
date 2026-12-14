// Loading, empty and error states: one look for the whole app (styles in index.html, "states").
import { t } from './i18n.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// grey shapes in the form of what is coming: 'row' (list line), 'card' (grid card), 'banner'
export function skel(kind = 'row', n = 4) {
  const one = kind === 'card' ? '<div class="sk sk-card"><i class="sk-b"></i><i class="sk-l"></i><i class="sk-l s"></i></div>'
    : kind === 'banner' ? '<div class="sk sk-ban"><i class="sk-l"></i><i class="sk-l s"></i></div>'
      : '<div class="sk sk-row"><i class="sk-av"></i><span><i class="sk-l"></i><i class="sk-l s"></i></span></div>';
  return `<div class="sk-wrap ${kind === 'card' ? 'sk-grid' : ''}" aria-busy="true" aria-label="${esc(t('جارٍ التحميل…'))}">${one.repeat(n)}</div>`;
}
// nothing to show: an icon, a line, a hint and at most one action button (attrs = the button's data-* attributes)
export function empty({ icon = '✨', title = '', sub = '', btn = '', attrs = '' } = {}) {
  return `<div class="st-empty"><span class="st-ic">${icon}</span><b>${esc(title)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}${btn ? `<button class="btn-gold sm" ${attrs}>${esc(btn)}</button>` : ''}</div>`;
}
// something failed: what happened, and a retry button
export function errorBox(msg, attrs = '') {
  return `<div class="st-err" role="alert"><span class="st-ic">⚠️</span><b>${esc(msg)}</b>${attrs ? `<button class="btn-ghost sm" ${attrs}>↻ ${esc(t('حاول مرة أخرى'))}</button>` : ''}</div>`;
}
