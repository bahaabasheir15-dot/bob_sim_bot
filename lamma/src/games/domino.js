// دومينو (draw game): 28 tiles, 7 each, the rest is the pile. Play a tile that matches an end of the line,
// or draw from the pile; with no pile left you pass. Emptying your hand wins the round and the pips left in
// the other hand. A blocked game goes to the lighter hand. First to 61 points. 20 seconds a turn.
// With 4 players all 28 tiles are dealt (no pile): stuck = pass; the winner takes the pips of all other hands.
// Hands: s._H on the host; each guest's own hand is copied to s['h' + seat] so only it is sent around.
import { t } from '../i18n.js';
import { ring, setRing, shuffle } from './util.js';
import { pips } from './ludo.js';

const TURN = 20000, PAUSE = 4000, TARGET = 61;
const ALL = []; for (let a = 0; a <= 6; a++) for (let b = a; b <= 6; b++) ALL.push([a, b]);
const sum = (h) => h.reduce((x, d) => x + d[0] + d[1], 0);
const hand = (s, p) => s._H[p];
const seats = (s) => [...Array(s.np).keys()];
function pub(s) { for (const k of s.gs || []) s['h' + k] = s._H[k]; }
const fits = (s, d) => (!s.chain.length ? ['L'] : [d[0] === s.L || d[1] === s.L ? 'L' : '', d[0] === s.R || d[1] === s.R ? 'R' : ''].filter(Boolean));
const playable = (s, p) => hand(s, p).map((d, i) => (fits(s, d).length ? i : -1)).filter((i) => i >= 0);
function deal(s, api) {
  const all = shuffle(ALL.map((d) => d.slice()));
  s._H = seats(s).map((k) => all.slice(k * 7, k * 7 + 7)); s._bone = all.slice(s.np * 7);
  s.chain = []; s.c0 = 0; s.ls = ''; s.L = -1; s.R = -1; s.passes = 0; s.r++; s.st = 'play'; s.ph++; s.dl = api.now() + TURN; s.res = null;
  if (s.r === 1) s.turn = api.rnd(s.np); // later rounds: the last winner starts (already in s.turn)
  counts(s); s._botAt = api.now() + 1500 + api.rnd(1500);
}
function counts(s) { s.n = s._H.map((h) => h.length); s.nb = s._bone.length; pub(s); }
function endRound(s, api, w) {
  const pts = w === -1 ? 0 : seats(s).filter((k) => k !== w).reduce((a, k) => a + sum(hand(s, k)), 0);
  if (w >= 0) { s.sc[w] += pts; s.turn = w; }
  s.res = { w, pts, hands: s._H.map((h) => h.slice()) }; s.ev = { id: (s.ev ? s.ev.id : 0) + 1, k: 'round', w, pts };
  if (w >= 0 && s.sc[w] >= TARGET) { s.st = 'over'; s.over = { w }; s.dl = 0; s.ph++; return; }
  s.st = 'pause'; s.dl = api.now() + PAUSE; s.ph++;
}
function next(s, api) { s.turn = (s.turn + 1) % s.np; s.dl = api.now() + TURN; s.ph++; s._botAt = api.now() + 900 + api.rnd(1600); counts(s); }
function play(s, api, p, i, side) {
  const h = hand(s, p), d = h[i]; if (!d) return false;
  const ok = fits(s, d); if (!ok.length) return false; if (!ok.includes(side)) side = ok[0];
  h.splice(i, 1);
  if (!s.chain.length) { s.chain.push(d); s.L = d[0]; s.R = d[1]; }
  else if (side === 'L') { const t2 = d[1] === s.L ? d : [d[1], d[0]]; s.chain.unshift(t2); s.L = t2[0]; s.c0 = (s.c0 || 0) + 1; }
  else { const t2 = d[0] === s.R ? d : [d[1], d[0]]; s.chain.push(t2); s.R = t2[1]; }
  s.ls = s.chain.length === 1 ? 'C' : side;
  s.passes = 0; s.ev = { id: (s.ev ? s.ev.id : 0) + 1, k: 'play', p };
  if (!h.length) { counts(s); endRound(s, api, p); return true; }
  next(s, api); return true;
}
function stuck(s, api, p) {
  if (s._bone.length) { hand(s, p).push(s._bone.pop()); counts(s); s.dl = api.now() + TURN; s.ph++; s.ev = { id: (s.ev ? s.ev.id : 0) + 1, k: 'draw', p }; return; }
  s.passes++; s.ev = { id: (s.ev ? s.ev.id : 0) + 1, k: 'pass', p };
  if (s.passes >= s.np) { const ps = s._H.map(sum), lo = Math.min(...ps); endRound(s, api, ps.filter((x) => x === lo).length > 1 ? -1 : ps.indexOf(lo)); return; }
  next(s, api);
}
function autoMove(s, api, p) {
  const m = playable(s, p);
  if (!m.length) { stuck(s, api, p); return; }
  const h = hand(s, p); m.sort((a, b) => h[b][0] + h[b][1] - h[a][0] - h[a][1]);
  play(s, api, p, m[0], fits(s, h[m[0]])[0]);
}
// the table: the line starts in the middle and grows both ways like on a real table; at the table's edge it
// turns (right arm downwards, left arm upwards) and comes back, so everything fits without scrolling.
// Units: half a tile = 1. Doubles stand across the line.
function layout(chain, c0, HW) {
  const out = [], put = (d, x, y, w, h, v, flip, k) => out.push({ d, x, y, w, h, v, flip, k });
  if (!chain.length) return out;
  const c = chain[c0] || chain[0], cd = c[0] === c[1];
  put(c, 0, 0, cd ? 1 : 2, cd ? 2 : 1, cd, false, c0);
  for (const arm of [1, -1]) {
    let x = arm * (cd ? 0.5 : 1), y = 0, dx = arm, dy = 0, seg = 0, rowDir = arm; const vy = arm; // right arm turns down, left arm turns up
    for (let k = c0 + arm; k >= 0 && k < chain.length; k += arm) {
      const t = chain[k], dbl = t[0] === t[1];
      const first = arm === 1 ? t[0] : t[1], second = arm === 1 ? t[1] : t[0]; // the half that touches the line comes first
      if (dy === 0 && (x + dx * 2) * dx > HW) { x -= dx * 0.5; y += vy * 0.5; dx = 0; dy = vy; seg = 0; } // reach the edge: turn
      else if (dy !== 0 && seg >= 1) { rowDir = -rowDir; y -= dy * 0.5; x += rowDir * 0.5; dx = rowDir; dy = 0; seg = 0; }
      if (dy === 0) {
        if (dbl) { put(t, x + dx * 0.5, y, 1, 2, true, false, k); x += dx; }
        else { put([first, second], x + dx, y, 2, 1, false, dx < 0, k); x += dx * 2; }
      } else { put([first, second], x, y + dy, 1, 2, true, dy < 0, k); y += dy * 2; }
      seg++;
    }
  }
  return out;
}
function drawTable(box, s) {
  const W = box.clientWidth, H = box.clientHeight; if (!W || !H) return;
  if (!s.chain.length) { box.innerHTML = `<p class="dempty">${t('توضع أول قطعة هنا')}</p>`; return; }
  // try a few table widths and keep the one with the biggest tiles
  const pad = 14, c0 = Math.min(s.c0 || 0, s.chain.length - 1); let best = null;
  for (let HW = 4; HW <= 12; HW++) {
    const L = layout(s.chain, c0, HW); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const r of L) { x0 = Math.min(x0, r.x - r.w / 2); x1 = Math.max(x1, r.x + r.w / 2); y0 = Math.min(y0, r.y - r.h / 2); y1 = Math.max(y1, r.y + r.h / 2); }
    const u = Math.min((W - pad * 2) / (x1 - x0), (H - pad * 2) / (y1 - y0), 26);
    if (!best || u >= best.u - 0.5) best = { L, u, x0, x1, y0, y1 }; // same size: the wider (straighter) line wins
  }
  const { L, u, x0, x1, y0, y1 } = best, ox = W / 2 - ((x0 + x1) / 2) * u, oy = H / 2 - ((y0 + y1) / 2) * u;
  const last = s.ls === 'L' ? 0 : s.ls === 'R' ? s.chain.length - 1 : s.ls === 'C' ? 0 : -1;
  box.innerHTML = L.map((r) => { const a = r.flip ? r.d[1] : r.d[0], b = r.flip ? r.d[0] : r.d[1];
    return `<div class="dom dt ${r.v ? 'dbl' : ''}${r.k === last ? ' last' : ''}" style="left:${(ox + (r.x - r.w / 2) * u).toFixed(1)}px;top:${(oy + (r.y - r.h / 2) * u).toFixed(1)}px;width:${(r.w * u - 1).toFixed(1)}px;height:${(r.h * u - 1).toFixed(1)}px"><span>${a ? pips(a) : ''}</span><span>${b ? pips(b) : ''}</span></div>`; }).join('');
}
const tile = (d, cls = '', attr = '') => `<button class="dom ${d[0] === d[1] ? 'dbl ' : ''}${cls}" ${attr}><span>${d[0] ? pips(d[0]) : ''}</span><span>${d[1] ? pips(d[1]) : ''}</span></button>`;
export default {
  id: 'domino', name: 'دومينو', icon: '🁫', color: '#e8e8f0', botName: 'المعلم', board: true,
  desc: 'دومينو بالسحب: 7 قطع، ضعها على الطرفين أو اسحب. أول من يصل إلى 61 يفوز.',
  init: (api) => { const np = api.n || 2, s = { lang: api.lang, np, gs: (api.guests || [1]).filter((k) => k < np), r: 0, sc: Array(np).fill(0), ph: 1, turn: 0, target: TARGET }; deal(s, api); return s; },
  tick(s, api) {
    const now = api.now();
    if (s.st === 'pause' && now >= s.dl) { deal(s, api); return; }
    if (s.st !== 'play') return;
    if (!playable(s, s.turn).length && !s._bone.length && now >= s._botAt - 400) { stuck(s, api, s.turn); return; } // nothing to do: pass by itself
    if (now >= s.dl + api.grace()) autoMove(s, api, s.turn);
  },
  act(s, who, a, api) {
    if (s.st !== 'play' || s.turn !== who || !(who >= 0)) return;
    if (a.k === 'play') play(s, api, who, a.i | 0, a.side === 'R' ? 'R' : 'L');
    if (a.k === 'draw' && !playable(s, who).length) stuck(s, api, who);
  },
  bot(s, api, who = 1) {
    if (s.st !== 'play' || s.turn !== who || api.now() < s._botAt) return null;
    const m = playable(s, who);
    if (!m.length) { s._botAt = api.now() + 700; return s._bone.length ? { k: 'draw' } : null; }
    const h = s._H[who]; m.sort((x, y) => h[y][0] + h[y][1] - h[x][0] - h[x][1]);
    return { k: 'play', i: m[0], side: fits(s, h[m[0]])[0] };
  },
  view(el, s, ctx) {
    const me = ctx.me, np = s.np || 2, others = [...Array(np).keys()].filter((i) => i !== me), nm = (i) => (ctx.name ? ctx.name(i) : ctx.them()), myH = (st) => (st._H ? st._H[me] : st['h' + me]), my = myH(s), mine = s.st === 'play' && s.turn === me;
    if (!el.firstChild) {
      el.innerHTML = `<div class="g-dom ds-${(ctx.domSkin && ctx.domSkin()) || 'x'}"><div class="dtop"><div class="dopp" data-opp></div><div class="dpile" data-pile></div></div>
        <div class="dtable" data-tab><div class="dchain" data-ch></div></div>
        <div class="dmid">${ring(56, '<b data-tn></b>')}<div class="g-sub" data-sub></div><button class="btn-gold sm hidden" data-draw></button></div>
        <div class="dside hidden" data-side><button class="btn-ghost sm" data-s="L"></button><button class="btn-ghost sm" data-s="R"></button></div>
        <div class="dhand" data-hand></div></div>`;
      el.querySelector('[data-hand]').addEventListener('click', (e) => {
        const b = e.target.closest('[data-i]'); if (!b) return; const st = ctx.state(); if (st.st !== 'play' || st.turn !== ctx.me) return;
        const h = myH(st), i = +b.dataset.i, f = fits(st, h[i]);
        if (!f.length) { ctx.sound('bad'); return; }
        if (f.length === 2 && st.L !== st.R) { el._pick = i; el.querySelector('[data-side]').classList.remove('hidden'); el.querySelectorAll('.dhand .dom').forEach((x) => x.classList.toggle('sel', +x.dataset.i === i)); return; }
        ctx.act({ k: 'play', i, side: f[0] }); ctx.sound('tap');
      });
      el.querySelector('[data-side]').addEventListener('click', (e) => { const b = e.target.closest('[data-s]'); if (!b) return; ctx.act({ k: 'play', i: el._pick, side: b.dataset.s }); el.querySelector('[data-side]').classList.add('hidden'); ctx.sound('tap'); });
      el.querySelector('[data-draw]').addEventListener('click', () => { ctx.act({ k: 'draw' }); ctx.sound('tap'); });
    }
    const key = JSON.stringify([s.chain, my, s.n, s.nb, s.turn, s.st, s.r]);
    if (el._k !== key) {
      el._k = key; el.querySelector('[data-side]').classList.add('hidden');
      drawTable(el.querySelector('[data-ch]'), s);
      if (!el._ro && window.ResizeObserver) { el._ro = new ResizeObserver(() => { const st = ctx.state(); if (st && st.chain) drawTable(el.querySelector('[data-ch]'), st); }); el._ro.observe(el.querySelector('[data-tab]')); }
      const can = mine ? playable(s, me) : [];
      el.querySelector('[data-hand]').innerHTML = (my || []).map((d, i) => tile(d, can.includes(i) ? 'can' : mine ? 'no' : '', `data-i="${i}"`)).join('');
      el.querySelector('[data-opp]').innerHTML = others.map((o) => `<span class="${s.turn === o && s.st === 'play' ? 'on' : ''}"><small>${nm(o)}</small>` + Array.from({ length: s.n[o] }, () => '<i></i>').join('') + '</span>').join('');
      el.querySelector('[data-pile]').innerHTML = np > 2 ? '' : `<i></i><b>${s.nb}</b><small>${t('السحب')}</small>`;
    }
    el.querySelector('[data-tn]').textContent = s.r ? s.r : '';
    setRing(el, s, s.st === 'play' ? TURN : 0);
    const dr = el.querySelector('[data-draw]'), noMove = mine && !playable(s, me).length;
    dr.classList.toggle('hidden', !noMove); dr.textContent = s.nb ? t('اسحب قطعة ({n})', { n: s.nb }) : t('مرّر');
    const sb = el.querySelector('[data-side]');
    sb.querySelector('[data-s="L"]').textContent = t('على الطرف {n}', { n: s.L }); sb.querySelector('[data-s="R"]').textContent = t('على الطرف {n}', { n: s.R });
    const sub = el.querySelector('[data-sub]');
    if (s.st === 'play') sub.textContent = mine ? (noMove ? (s.nb ? t('لا توجد قطعة مناسبة.. اسحب') : t('لا توجد قطعة مناسبة.. مرّر')) : t('دورك! اضغط على قطعة')) : t('دور {p}…', { p: nm(s.turn) });
    if (s.st === 'pause' && s.res) sub.textContent = s.res.w === -1 ? t('أُغلقت بالتعادل') : (s.res.w === me ? t('فزت بالجولة') : t('فاز {p} بالجولة', { p: nm(s.res.w) })) + ' +' + s.res.pts + ' · ' + t('حتى {n}', { n: TARGET });
    if (ctx.newEv(s)) { const ev = s.ev; if (ev.k === 'play') ctx.sound('letter'); if (ev.k === 'round') ctx.sound(ev.w === me ? 'good' : 'bad'); if (ev.k === 'pass' && ev.p !== me) ctx.toast(t('مرّر {p}', { p: nm(ev.p) })); }
  },
};
