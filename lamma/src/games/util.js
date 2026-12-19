// Shared helpers for the games: Arabic text, the timer ring, small DOM helpers.
export const norm = (s) => String(s || '').replace(/[ً-ْـ]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/\s+/g, ' ').trim();
// bots play softly in a new player's first matches (main.js sets it), so the first win comes quickly
export const BOT = { easy: 0 }; // 0..1: the chance a bot plays a random move
export const LETTERS = 'ا ب ت ج ح خ د ر ز س ش ص ط ع ف ق ك ل م ن ه و ي'.split(' ');
export const isArabic = (w) => /^[ء-ي ]+$/.test(w);
export function h(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; }
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const left = (s) => (s && s.dl ? Math.max(0, s.dl - Date.now()) : 0);
// a ring that empties as time runs out (the screen updates it every 100 ms through data-dl / data-dur)
export function ring(size, inner) {
  return `<div class="ring" style="--rs:${size}px" data-ring><svg viewBox="0 0 120 120"><circle class="bg" cx="60" cy="60" r="54"/><circle class="fg" cx="60" cy="60" r="54"/></svg><div class="ring-in">${inner || ''}</div></div>`;
}
export function setRing(el, s, dur) { const r = el.querySelector('[data-ring]'); if (r) { r.dataset.dl = s.dl || 0; r.dataset.dur = dur; } }
export const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
