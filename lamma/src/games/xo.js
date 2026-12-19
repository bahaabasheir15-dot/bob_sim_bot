// إكس أو: best of 5 (first to 3). 15 seconds a move, then a random move is played for you.
// With 4 players it is 2 against 2: seats 0+2 and 1+3 share a mark and take turns 0,1,2,3.
import { ring, setRing , BOT } from './util.js';
import { t } from '../i18n.js';

const MOVE = 15000, PAUSE = 2600, TARGET = 3;
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const winLine = (b) => LINES.find(([a, c, d]) => b[a] !== null && b[a] === b[c] && b[a] === b[d]) || null;
function newRound(s, api) {
  s.r++; s.b = Array(9).fill(null); s.turn = (s.r - 1) % s.n; s.first = s.turn % 2; s.line = null; s.st = 'play'; s.dl = api.now() + MOVE; s.ph++;
}
function place(s, who, i, api) {
  const tm = who % 2, team = (x) => [...Array(s.n).keys()].filter((k) => k % 2 === x);
  s.b[i] = tm; s.ph++; s.lastMove = i;
  const L = winLine(s.b);
  if (L || s.b.every((x) => x !== null)) {
    s.line = L; const w = L ? tm : -1;
    if (L) for (const k of team(tm)) s.sc[k]++;
    s.ev = { id: (s.ev ? s.ev.id : 0) + 1, k: L ? 'win' : 'draw', who: w, by: who };
    if (L && s.sc[tm] >= TARGET) { s.st = 'over'; s.over = { w: tm, team: team(tm) }; s.dl = 0; return; }
    if (s.r >= 9) { s.st = 'over'; s.over = s.sc[0] === s.sc[1] ? { w: -1 } : { w: s.sc[0] > s.sc[1] ? 0 : 1, team: team(s.sc[0] > s.sc[1] ? 0 : 1) }; s.dl = 0; return; } // too many draws
    s.st = 'pause'; s.dl = api.now() + PAUSE; return;
  }
  s.turn = (who + 1) % s.n; s.dl = api.now() + MOVE;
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
  init: (api) => { const n = api.n || 2, s = { n, team: n > 2, r: 0, sc: Array(n).fill(0), ph: 1, target: TARGET }; newRound(s, api); return s; },
  tick(s, api) {
    const now = api.now();
    if (s.st === 'pause' && now >= s.dl) newRound(s, api);
    if (s.st === 'play' && now >= s.dl + api.grace()) { const free = s.b.map((x, i) => (x === null ? i : -1)).filter((i) => i >= 0); place(s, s.turn, api.pick(free), api); }
  },
  act(s, who, a, api) {
    if (a.k !== 'm' || s.st !== 'play' || s.turn !== who || !(who >= 0)) return;
    const i = a.i | 0; if (i < 0 || i > 8 || s.b[i] !== null) return;
    place(s, who, i, api);
  },
  bot(s, api, who = 1) {
    if (s.st !== 'play' || s.turn !== who) return null;
    if (!s._bt || s._bt.ph !== s.ph) s._bt = { ph: s.ph, at: api.now() + 700 + api.rnd(1400) };
    if (api.now() < s._bt.at) return null;
    if (BOT.easy && Math.random() < BOT.easy) { const free = s.b.map((v, i) => (v == null || v === '' || v === -1 ? i : -1)).filter((i) => i >= 0); if (free.length) return { k: 'm', i: free[api.rnd(free.length)] }; }
    return { k: 'm', i: best(s.b, who % 2) };
  },
  view(el, s, ctx) {
    const me = ctx.me, my = me % 2, nm = (i) => (ctx.name ? ctx.name(i) : ctx.them()), n = s.n || 2;
    if (!el.firstChild) {
      el.innerHTML = `<div class="g-xo"><div class="xo-head">${ring(64, '<b data-t></b>')}<div class="g-sub" data-sub></div></div><div class="xo-board" data-b>${Array.from({ length: 9 }, (_, i) => `<button data-i="${i}"></button>`).join('')}</div></div>`;
      el.querySelector('[data-b]').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) ctx.act({ k: 'm', i: +b.dataset.i }); });
    }
    const mark = (p) => (p === s.first ? '✕' : '◯'); // whoever starts the round plays X
    const cells = el.querySelectorAll('[data-i]');
    cells.forEach((c, i) => {
      const v = s.b[i], t = v === null ? '' : mark(v);
      if (c.textContent !== t) { c.textContent = t; if (t) { c.className = 'on ' + (v === my ? 'm' : 't') + (t === '✕' ? ' mx' : ' mo'); ctx.pop(c); ctx.sound('tap'); } else c.className = ''; }
      c.classList.toggle('win', !!(s.line && s.line.includes(i)));
      c.disabled = s.st !== 'play' || s.turn !== me || v !== null;
    });
    const myTurn = s.st === 'play' && s.turn === me;
    el.querySelector('[data-t]').textContent = s.st === 'play' ? mark(s.turn) : '•';
    el.querySelector('[data-sub]').textContent = s.st === 'play' ? (myTurn ? t('دورك! أنت {m}', { m: mark(my) }) : (n > 2 && s.turn % 2 === my ? t('دور زميلك {p}…', { p: nm(s.turn) }) : t('دور {p}…', { p: nm(s.turn) }))) + ' · ' + t('جولة {n}', { n: s.r }) : s.st === 'pause' ? (s.line ? (s.ev && s.ev.who === my ? (n > 2 ? t('فاز فريقك بالجولة!') : t('فزت بالجولة!')) : t('فاز {p} بالجولة', { p: nm(s.ev ? s.ev.by : 1 - me) })) : t('تعادل')) : '';
    el.querySelector('[data-b]').classList.toggle('mine', myTurn);
    setRing(el, s, s.st === 'play' ? MOVE : 0);
    if (ctx.newEv(s)) { const ev = s.ev; if (ev.k === 'win') ctx.sound(ev.who === my ? 'good' : 'bad'); }
  },
};
