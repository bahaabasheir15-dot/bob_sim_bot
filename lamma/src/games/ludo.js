// لودو: classic race board. 4 tokens a colour, a 6 brings a token out, capture sends it home, a 6 / capture /
// reaching home gives another roll, three sixes lose the turn. 12 seconds a step, then the game plays for you.
// 2 players (opposite corners) or 4 players (one colour each; empty seats are played by the computer).
import { t } from '../i18n.js';
import { rollDice3D, preloadDice } from '../dice3d.js';
import { P } from '../econ.js';
// the owner's pawn pictures: assets/ui/pc/tok_<skin>_<colour>.webp (base of the pawn on the square's centre)
const TK_COL = ['red', 'green', 'yellow', 'blue'];
export const tokImg = (skin, c) => `<image href="ui/pc/tok_${skin || 'classic'}_${TK_COL[c]}.webp" x="-.72" y="-1.02" width="1.44" height="1.44"/>`;
import { ring, setRing } from './util.js';

const STEP = 12000, ROLL_SHOW = 900, END = 56, RA = 2000; // RA: the 3D dice tumbles this long before the number shows
export const COLORS = ['#ff5a6e', '#4ee07a', '#ffc83d', '#4dd8ff'];
const CN = ['أحمر', 'أخضر', 'أصفر', 'أزرق'];
// the 52 squares of the loop (x, y on a 15 x 15 board), colour c starts at 13 * c
const TRACK = [];
const seg = (x0, y0, x1, y1) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let i = 0; i <= n; i++) TRACK.push([x0 + Math.sign(x1 - x0) * i, y0 + Math.sign(y1 - y0) * i]); };
seg(1, 6, 5, 6); seg(6, 5, 6, 0); seg(7, 0, 7, 0); seg(8, 0, 8, 5); seg(9, 6, 14, 6); seg(14, 7, 14, 7); seg(14, 8, 9, 8);
seg(8, 9, 8, 14); seg(7, 14, 7, 14); seg(6, 14, 6, 9); seg(5, 8, 0, 8); seg(0, 7, 0, 7); seg(0, 6, 0, 6);
const HOME = [[[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]], [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]], [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]], [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]]];
const BASE = [[1.5, 1.5], [10.5, 1.5], [10.5, 10.5], [1.5, 10.5]]; // each base fills its 6x6 corner exactly
const SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
const abs = (c, p) => (c * 13 + p) % 52;
export function cell(c, p, i) {
  if (p < 0) { const b = BASE[c]; return [b[0] + (i % 2) * 2.7 + 0.15, b[1] + Math.floor(i / 2) * 2.7 + 0.15]; }
  if (p >= END) { const o = [[-0.45, 0], [0, -0.45], [0.45, 0], [0, 0.45]][c]; return [7.5 + o[0] + ((i % 2) - 0.5) * 0.35, 7.5 + o[1] + (Math.floor(i / 2) - 0.5) * 0.35]; }
  if (p > 50) { const h = HOME[c][p - 51]; return [h[0] + 0.5, h[1] + 0.5]; }
  const q = TRACK[abs(c, p)]; return [q[0] + 0.5, q[1] + 0.5];
}
const canMove = (p, d) => (p < 0 ? d === 6 : p + d <= END);
const movable = (s, c) => (s.d ? s.tok[c].map((p, i) => (canMove(p, s.d) ? i : -1)).filter((i) => i >= 0) : []);
function nextTurn(s, api, again) {
  s.d = 0; s.st = 'roll'; s.ph++;
  if (!again) { s.six = 0; s.tries = 0; const k = s.cols.indexOf(s.turn); s.turn = s.cols[(k + 1) % s.cols.length]; }
  s.dl = api.now() + STEP; s._botAt = api.now() + 700 + api.rnd(700);
}
function roll(s, api) {
  const d = 1 + api.rnd(6); s.d = d; s.rolls = (s.rolls || 0) + 1; s.ev = { id: (s.ev ? s.ev.id : 0) + 1, k: 'roll', c: s.turn, d };
  if (d === 6) s.six++;
  if (s.six >= 3) { s.st = 'show'; s.dl = api.now() + RA + ROLL_SHOW; s.ph++; s._after = 'next'; return; }
  const m = movable(s, s.turn);
  if (!m.length) {
    // everything still at home: up to 3 tries to throw a 6
    const allHome = s.tok[s.turn].every((p) => p < 0 || p === END), again = allHome && (s.tries || 0) < 2;
    s.tries = again ? (s.tries || 0) + 1 : 0;
    s.st = 'show'; s.dl = api.now() + RA + ROLL_SHOW; s.ph++; s._after = again ? 'again' : 'next'; return;
  }
  s.tries = 0;
  s.st = 'move'; s.dl = api.now() + RA + STEP; s.ph++; s._botAt = api.now() + RA + 600 + api.rnd(600);
  if (m.length === 1 || m.every((i) => s.tok[s.turn][i] === s.tok[s.turn][m[0]])) s._auto = api.now() + RA + 450; else s._auto = 0;
}
function move(s, api, i) {
  const c = s.turn, d = s.d; let p = s.tok[c][i]; if (!canMove(p, d)) return;
  p = p < 0 ? 0 : p + d; s.tok[c][i] = p; s.last = { c, i };
  let extra = d === 6, cap = 0;
  if (p <= 50 && !SAFE.has(abs(c, p))) {
    for (const o of s.cols) if (o !== c && !(s.n === 4 && o % 2 === c % 2)) s.tok[o].forEach((q, j) => { if (q >= 0 && q <= 50 && abs(o, q) === abs(c, p)) { s.tok[o][j] = -1; cap++; } });
  }
  if (cap) extra = true;
  if (p === END) extra = true;
  s.ev = { id: (s.ev ? s.ev.id : 0) + 1, k: cap ? 'cap' : p === END ? 'home' : 'move', c };
  for (let who = 0; who < s.sc.length; who++) s.sc[who] = s.cols.filter((x) => (s.n === 4 ? s.own[x] % 2 === who % 2 : s.own[x] === who)).reduce((a, x) => a + s.tok[x].filter((q) => q === END).length, 0);
  // 4 players = 2 against 2 (opposite colours are partners): the team wins when both its colours are home
  if (s.n === 4 && s.tok[c].every((q) => q === END) && s.tok[(c + 2) % 4].every((q) => q === END)) { const w = c % 2; s.over = { w, team: [w, w + 2] }; s.st = 'over'; s.dl = 0; s.ph++; s.winC = c; return; }
  if (s.n !== 4 && s.tok[c].every((q) => q === END)) {
    const w = s.own[c];
    if (typeof w === 'number') s.over = { w };
    else { const pr = [0, 1].map((h) => s.cols.filter((x) => s.own[x] === h).reduce((a, x) => a + s.tok[x].reduce((b, q) => b + Math.max(0, q + 1), 0), 0)); s.over = { w: pr[0] === pr[1] ? -1 : pr[0] > pr[1] ? 0 : 1 }; }
    s.st = 'over'; s.dl = 0; s.ph++; s.winC = c; return;
  }
  nextTurn(s, api, extra);
}
// a simple player: finish > capture > leave base > run from danger > furthest token
function think(s, c) {
  const m = movable(s, c); if (!m.length) return null;
  let best = m[0], bv = -1e9;
  for (const i of m) {
    const p0 = s.tok[c][i], p = p0 < 0 ? 0 : p0 + s.d; let v = p0 < 0 ? 40 : p;
    if (p === END) v += 200;
    if (p <= 50) for (const o of s.cols) if (o !== c) s.tok[o].forEach((q) => { if (q >= 0 && q <= 50 && abs(o, q) === abs(c, p) && !SAFE.has(abs(c, p))) v += 150; });
    if (p <= 50 && SAFE.has(abs(c, p))) v += 25;
    v += Math.random() * 10;
    if (v > bv) { bv = v; best = i; }
  }
  return best;
}
function make(id, four) {
  return {
    id, name: four ? 'لودو 4 لاعبين' : 'لودو', icon: '🎲', color: four ? '#ff8a3d' : '#ff5a6e', botName: 'النرد', board: true,
    desc: 'الستة تُخرجك، وتأكل قطع خصمك وتعيدها إلى البيت. أول من يُدخل قطعه الأربع يفوز.',
    init(api) {
      const n = four ? 4 : api.n || 2, cols = n > 2 ? [0, 1, 2, 3] : [0, 2], own = n > 2 ? { 0: 0, 1: 1, 2: 2, 3: 3 } : { 0: 0, 2: 1 };
      const tok = {}; cols.forEach((c) => { tok[c] = [-1, -1, -1, -1]; });
      return { lang: api.lang, n, cols, own, tok, turn: 0, d: 0, six: 0, st: 'roll', dl: api.now() + STEP + 1500, sc: Array(n).fill(0), ph: 1, _botAt: api.now() + 1500 };
    },
    tick(s, api) {
      if (s.st === 'over') return;
      const now = api.now();
      if (s.st === 'show' && now >= s.dl) { nextTurn(s, api, s._after === 'again'); return; }
      if (s.st === 'move' && s._auto && now >= s._auto) { s._auto = 0; move(s, api, movable(s, s.turn)[0]); return; }
      const isBot = s.own[s.turn] === 'b';
      if (isBot && now >= s._botAt) { if (s.st === 'roll') roll(s, api); else if (s.st === 'move') move(s, api, think(s, s.turn)); return; }
      if (now >= s.dl + api.grace()) { if (s.st === 'roll') roll(s, api); else if (s.st === 'move') move(s, api, think(s, s.turn)); }
    },
    act(s, who, a, api) {
      if (s.own[s.turn] !== who) return;
      if (a.k === 'roll' && s.st === 'roll') roll(s, api);
      if (a.k === 'mv' && s.st === 'move') { const i = a.i | 0; if (movable(s, s.turn).includes(i)) move(s, api, i); }
    },
    bot(s, api, who = 1) {
      if (s.own[s.turn] !== who || api.now() < s._botAt) return null;
      if (s.st === 'roll') return { k: 'roll' };
      if (s.st === 'move' && !s._auto) return { k: 'mv', i: think(s, s.turn) };
      return null;
    },
    view(el, s, ctx) {
      const me = ctx.me, mine = s.own[s.turn] === me;
      if (!el.firstChild) {
        const sq = [];
        TRACK.forEach(([x, y], k) => { const c = [0, 1, 2, 3].find((q) => q * 13 === k); sq.push(`<rect x="${x}" y="${y}" width="1" height="1" class="lt${c !== undefined ? ' st' : ''}" ${c !== undefined ? `style="fill:${COLORS[c]}"` : ''}/>${SAFE.has(k) && c === undefined ? `<text x="${x + 0.5}" y="${y + 0.72}" class="lstar">★</text>` : ''}`); });
        HOME.forEach((h, c) => h.forEach(([x, y]) => sq.push(`<rect x="${x}" y="${y}" width="1" height="1" class="lt" style="fill:${COLORS[c]};opacity:.75"/>`)));
        const bases = BASE.map((b, c) => `<rect x="${b[0] - 1.5}" y="${b[1] - 1.5}" width="6" height="6" rx=".6" style="fill:${COLORS[c]}" class="lbase"/><circle cx="${b[0] + 1.5}" cy="${b[1] + 1.5}" r="2.45" class="lbin"/>` +
          [0, 1, 2, 3].map((i) => `<circle cx="${b[0] + (i % 2) * 2.7 + 0.15}" cy="${b[1] + Math.floor(i / 2) * 2.7 + 0.15}" r=".55" class="lhole" style="stroke:${COLORS[c]}"/>`).join('')).join('');
        const mid = `<polygon points="6,6 7.5,7.5 6,9" style="fill:${COLORS[0]}"/><polygon points="6,6 7.5,7.5 9,6" style="fill:${COLORS[1]}"/><polygon points="9,6 7.5,7.5 9,9" style="fill:${COLORS[2]}"/><polygon points="6,9 7.5,7.5 9,9" style="fill:${COLORS[3]}"/>`;
        // players sit at the corners of their own colour (red top-left, green top-right, yellow bottom-right, blue bottom-left); the dice sits beside whoever plays
        const pl = (c) => (s.cols.includes(c) ? `<div class="lpl c${c}" data-lpl="${c}" data-who="${s.own[c]}" style="--pc:${COLORS[c]}"><div class="lav" data-lav></div><div class="lslot" data-slot></div><b class="lnm" data-lnm></b><i class="lbub"></i></div>` : '<div class="lpl empty"></div>');
        el.innerHTML = `<div class="g-ludo"><div class="lrow top">${pl(0)}${pl(1)}</div><div class="lboard"><div class="lin"><svg viewBox="0 0 15 15">${bases}${sq.join('')}${mid}<g data-tk></g></svg></div></div>
          <div class="lrow bot">${pl(3)}${pl(2)}</div><div class="ldw" data-ldw>${ring(60, '<button class="dice" data-dice><span data-dv></span></button>')}</div>
          <div class="lbar"><div class="g-sub" data-sub></div></div></div>`;
        s.cols.forEach((c) => { const w = s.own[c], box = el.querySelector(`[data-lpl="${c}"]`); box.querySelector('[data-lav]').innerHTML = ctx.av ? ctx.av(w, 46) : ''; box.querySelector('[data-lnm]').textContent = w === me ? t('أنت') : w === 'b' ? t('الحاسوب') : ctx.name ? ctx.name(w) : ''; });
        el.querySelector('[data-dice]').addEventListener('click', () => { const st = ctx.state(); if (st.st === 'roll' && st.own[st.turn] === ctx.me) { ctx.act({ k: 'roll' }); ctx.sound('tap'); } });
        el.querySelector('[data-tk]').addEventListener('click', (e) => { const g = e.target.closest('[data-t]'); if (!g) return; const [c, i] = g.dataset.t.split(',').map(Number); const st = ctx.state(); if (st.st === 'move' && st.turn === c && st.own[c] === ctx.me) ctx.act({ k: 'mv', i }); });
      }
      // tokens (several on one square are spread a little)
      const can = s.st === 'move' && mine ? movable(s, s.turn) : [], spots = {}, out = [];
      for (const c of s.cols) s.tok[c].forEach((p, i) => { const [x, y] = cell(c, p, i); const k = p < 0 || p >= END ? 'u' + c + i : x + ',' + y; (spots[k] = spots[k] || []).push([c, i, x, y]); });
      for (const k in spots) spots[k].forEach(([c, i, x, y], n, a) => { const off = a.length > 1 ? (n - (a.length - 1) / 2) * 0.32 : 0; out.push([c, i, x + off, y - (a.length > 1 ? 0.08 : 0)]); });
      const g = el.querySelector('[data-tk]');
      if (!g._b) { g._b = 1; g.innerHTML = s.cols.map((c) => [0, 1, 2, 3].map((i) => `<g class="ltok" data-t="${c},${i}"><ellipse rx=".36" ry=".16" cy=".3" class="lsh"/><circle r=".46" cy=".05" class="lring"/>${tokImg(ctx.tok ? ctx.tok(s.own[c]) : '', c)}</g>`).join('')).join(''); }
      for (const [c, i, x, y] of out) { const tk = g.querySelector(`[data-t="${c},${i}"]`); tk.style.transform = `translate(${x}px,${y}px)`; tk.classList.toggle('can', s.turn === c && can.includes(i)); }
      // the player's own board theme (a picture drawn on the same 15x15 layout); the plain squares are hidden under it
      const bsv = el.querySelector('.lin svg'), lb = P.lboard || ''; if (bsv && bsv.dataset.lb !== lb) { bsv.dataset.lb = lb; bsv.classList.toggle('lbt', !!lb); bsv.style.backgroundImage = lb ? `url(ui/lb/${lb}.webp)` : ''; }
      const dv = el.querySelector('[data-dv]'), dice = el.querySelector('[data-dice]'), dw = el.querySelector('[data-ldw]');
      const slot = el.querySelector(`[data-lpl="${s.turn}"] [data-slot]`); if (slot && dw.parentNode !== slot) slot.appendChild(dw);
      el.querySelectorAll('[data-lpl]').forEach((x) => x.classList.toggle('on', +x.dataset.lpl === s.turn && s.st !== 'over')); dw.classList.toggle('mine', mine); dw.classList.toggle('hide', s.st === 'over');
      dice.style.setProperty('--dc', COLORS[s.turn]); const sk = ctx.skin ? ctx.skin(s.own[s.turn]) : ''; if (dice.dataset.sk !== sk) { dice.dataset.sk = sk; preloadDice(sk); dice.className = 'dice' + (sk ? ' sk-' + sk : ''); } if (dice.dataset.v !== '0') dice.dataset.v = s.d || 6; dice.classList.toggle('go', s.st === 'roll' && mine); dice.disabled = !(s.st === 'roll' && mine);
      if (dv.dataset.d !== String(s.d) + s.rolls) {
        const first = dv.dataset.d === undefined; dv.dataset.d = String(s.d) + s.rolls;
        const show = () => { dv.innerHTML = s.d ? pips(s.d) : pips(6).replace('class="pp"', 'class="pp idle"'); if (s.d) ctx.pop(dice); };
        if (s.d && !first) { dice.dataset.v = 0; dv.innerHTML = ''; rollDice3D(el.querySelector('.lboard'), s.d, sk, () => { dice.dataset.v = s.d; show(); }); } else show();
      }
      const who = s.own[s.turn], name = who === me ? t('أنت') : who === 'b' ? t('الحاسوب') : ctx.name ? ctx.name(who) : ctx.them();
      el.querySelector('[data-sub]').innerHTML = s.st === 'over' ? '' : `<i class="ldot" style="background:${COLORS[s.turn]}"></i>` + (s.st === 'roll' ? (mine ? (s.tries ? t('حاول مرة أخرى ({n}/3)', { n: s.tries + 1 }) : t('دورك! ارمِ النرد')) : t('دور {p}…', { p: name })) : s.st === 'move' ? (mine ? t('اختر قطعة لتحرّكها') : t('{p} يحرّك…', { p: name })) : t('لا توجد حركة'));
      if (ctx.newEv(s)) { const ev = s.ev; if (ev.k === 'roll') ctx.sound('tap'); if (ev.k === 'cap') ctx.sound(s.own[ev.c] === me ? 'good' : 'bad'); if (ev.k === 'home') ctx.sound('good'); }
      setRing(el, s, s.st === 'roll' ? STEP : s.st === 'move' ? STEP + RA : 0);
    },
  };
}
export function pips(d) {
  const P = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }[d] || [];
  return '<i class="pp">' + Array.from({ length: 9 }, (_, k) => `<b class="${P.includes(k) ? 'on' : ''}"></b>`).join('') + '</i>';
}
export const ludo = make('ludo', false);
export const ludo4 = make('ludo4', true);
export { CN };
