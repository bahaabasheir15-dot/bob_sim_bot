// إكس أو: best of 5 (first to 3). 15 seconds a move, then a random move is played for you.
import { ring, setRing } from './util.js';
import { t } from '../i18n.js';

const MOVE = 15000, PAUSE = 2600, TARGET = 3;
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const winLine = (b) => LINES.find(([a, c, d]) => b[a] !== null && b[a] === b[c] && b[a] === b[d]) || null;
function newRound(s, api) {
  s.r++; s.b = Array(9).fill(null); s.first = s.r % 2 ? 0 : 1; s.turn = s.first; s.line = null; s.st = 'play'; s.dl = api.now() + MOVE; s.ph++;
}
function place(s, who, i, api) {
  s.b[i] = who; s.ph++; s.lastMove = i;
  const L = winLine(s.b);
  if (L || s.b.every((x) => x !== null)) {
    s.line = L; const w = L ? who : -1;
    if (L) s.sc[who]++;
    s.ev = { id: (s.ev ? s.ev.id : 0) + 1, k: L ? 'win' : 'draw', who: w };
    if (L && s.sc[who] >= TARGET) { s.st = 'over'; s.over = { w: who }; s.dl = 0; return; }
    if (s.r >= 9) { s.st = 'over'; s.over = { w: s.sc[0] === s.sc[1] ? -1 : s.sc[0] > s.sc[1] ? 0 : 1 }; s.dl = 0; return; } // too many draws
    s.st = 'pause'; s.dl = api.now() + PAUSE; return;
  }
  s.turn = 1 - who; s.dl = api.now() + MOVE;
}
function best(b, me) {
  const o = 1 - me, free = b.map((x, i) => (x === null ? i : -1)).filter((i) => i >= 0);
  const wins = (p) => free.find((i) => { const t = b.slice(); t[i] = p; return winLine(t); });
  let m = wins(me); if (m !== undefined) return m;
  m = wins(o); if (m !== undefined && Math.random() < 0.85) return m;
  if (b[4] === null && Math.random() < 0.7) return 4;
  const corners = [0, 2, 6, 8].filter((i) => b[i] === null);
  if (corners.length && Math.random() < 0.6) return corners[Math.floor(Math.random() * corners.length)];
  return free[Math.floor(Math.random() * free.length)];
}
export default {
  id: 'xo', name: 'إكس أو', icon: '✕', color: '#ff6b8a', botName: 'الخبير',
  desc: 'ثلاثة متتالية.. أول من يفوز بـ 3 جولات. كل حركة 15 ثانية.',
  init: (api) => { const s = { r: 0, sc: [0, 0], ph: 1, target: TARGET }; newRound(s, api); return s; },
  tick(s, api) {
    const now = api.now();
    if (s.st === 'pause' && now >= s.dl) newRound(s, api);
    if (s.st === 'play' && now >= s.dl + api.grace()) { const free = s.b.map((x, i) => (x === null ? i : -1)).filter((i) => i >= 0); place(s, s.turn, api.pick(free), api); }
  },
  act(s, who, a, api) {
    if (a.k !== 'm' || s.st !== 'play' || s.turn !== who) return;
    const i = a.i | 0; if (i < 0 || i > 8 || s.b[i] !== null) return;
    place(s, who, i, api);
  },
  bot(s, api) {
    if (s.st !== 'play' || s.turn !== 1) return null;
    if (!s._bt || s._bt.ph !== s.ph) s._bt = { ph: s.ph, at: api.now() + 700 + api.rnd(1400) };
    return api.now() >= s._bt.at ? { k: 'm', i: best(s.b, 1) } : null;
  },
  view(el, s, ctx) {
    const me = ctx.me;
    if (!el.firstChild) {
      el.innerHTML = `<div class="g-xo"><div class="xo-head">${ring(64, '<b data-t></b>')}<div class="g-sub" data-sub></div></div><div class="xo-board" data-b>${Array.from({ length: 9 }, (_, i) => `<button data-i="${i}"></button>`).join('')}</div></div>`;
      el.querySelector('[data-b]').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) ctx.act({ k: 'm', i: +b.dataset.i }); });
    }
    const mark = (p) => (p === s.first ? '✕' : '◯'); // whoever starts the round plays X
    const cells = el.querySelectorAll('[data-i]');
    cells.forEach((c, i) => {
      const v = s.b[i], t = v === null ? '' : mark(v);
      if (c.textContent !== t) { c.textContent = t; if (t) { c.className = 'on ' + (v === me ? 'm' : 't') + (t === '✕' ? ' mx' : ' mo'); ctx.pop(c); ctx.sound('tap'); } else c.className = ''; }
      c.classList.toggle('win', !!(s.line && s.line.includes(i)));
      c.disabled = s.st !== 'play' || s.turn !== me || v !== null;
    });
    const myTurn = s.st === 'play' && s.turn === me;
    el.querySelector('[data-t]').textContent = s.st === 'play' ? mark(s.turn) : '•';
    el.querySelector('[data-sub]').textContent = s.st === 'play' ? (myTurn ? t('دورك! أنت {m}', { m: mark(me) }) : t('دور {p}…', { p: ctx.them() })) + ' · ' + t('جولة {n}', { n: s.r }) : s.st === 'pause' ? (s.line ? (s.ev && s.ev.who === me ? t('فزت بالجولة!') : t('فاز {p} بالجولة', { p: ctx.them() })) : t('تعادل')) : '';
    el.querySelector('[data-b]').classList.toggle('mine', myTurn);
    setRing(el, s, s.st === 'play' ? MOVE : 0);
    if (ctx.newEv(s)) { const ev = s.ev; if (ev.k === 'win') ctx.sound(ev.who === me ? 'good' : 'bad'); }
  },
};
