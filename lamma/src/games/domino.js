// دومينو (draw game): 28 tiles, 7 each, the rest is the pile. Play a tile that matches an end of the line,
// or draw from the pile; with no pile left you pass. Emptying your hand wins the round and the pips left in
// the other hand. A blocked game goes to the lighter hand. First to 61 points. 20 seconds a turn.
import { t } from '../i18n.js';
import { ring, setRing, shuffle } from './util.js';
import { pips } from './ludo.js';

const TURN = 20000, PAUSE = 4000, TARGET = 61;
const ALL = []; for (let a = 0; a <= 6; a++) for (let b = a; b <= 6; b++) ALL.push([a, b]);
const sum = (h) => h.reduce((x, d) => x + d[0] + d[1], 0);
const hand = (s, p) => (p === 0 ? s._h0 : s.h1);
const fits = (s, d) => (!s.chain.length ? ['L'] : [d[0] === s.L || d[1] === s.L ? 'L' : '', d[0] === s.R || d[1] === s.R ? 'R' : ''].filter(Boolean));
const playable = (s, p) => hand(s, p).map((d, i) => (fits(s, d).length ? i : -1)).filter((i) => i >= 0);
function deal(s, api) {
  const all = shuffle(ALL.map((d) => d.slice()));
  s._h0 = all.slice(0, 7); s.h1 = all.slice(7, 14); s._bone = all.slice(14);
  s.chain = []; s.L = -1; s.R = -1; s.passes = 0; s.r++; s.st = 'play'; s.ph++; s.dl = api.now() + TURN; s.res = null;
  if (s.r === 1) s.turn = api.rnd(2); // later rounds: the last winner starts (already in s.turn)
  counts(s); s._botAt = api.now() + 1500 + api.rnd(1500);
}
function counts(s) { s.n = [s._h0.length, s.h1.length]; s.nb = s._bone.length; }
function endRound(s, api, w) {
  const pts = w === -1 ? 0 : sum(hand(s, 1 - w));
  if (w >= 0) { s.sc[w] += pts; s.turn = w; }
  s.res = { w, pts, hands: [s._h0.slice(), s.h1.slice()] }; s.ev = { id: (s.ev ? s.ev.id : 0) + 1, k: 'round', w, pts };
  if (w >= 0 && s.sc[w] >= TARGET) { s.st = 'over'; s.over = { w }; s.dl = 0; s.ph++; return; }
  s.st = 'pause'; s.dl = api.now() + PAUSE; s.ph++;
}
function next(s, api) { s.turn = 1 - s.turn; s.dl = api.now() + TURN; s.ph++; s._botAt = api.now() + 900 + api.rnd(1600); counts(s); }
function play(s, api, p, i, side) {
  const h = hand(s, p), d = h[i]; if (!d) return false;
  const ok = fits(s, d); if (!ok.length) return false; if (!ok.includes(side)) side = ok[0];
  h.splice(i, 1);
  if (!s.chain.length) { s.chain.push(d); s.L = d[0]; s.R = d[1]; }
  else if (side === 'L') { const t2 = d[1] === s.L ? d : [d[1], d[0]]; s.chain.unshift(t2); s.L = t2[0]; }
  else { const t2 = d[0] === s.R ? d : [d[1], d[0]]; s.chain.push(t2); s.R = t2[1]; }
  s.passes = 0; s.ev = { id: (s.ev ? s.ev.id : 0) + 1, k: 'play', p };
  if (!h.length) { counts(s); endRound(s, api, p); return true; }
  next(s, api); return true;
}
function stuck(s, api, p) {
  if (s._bone.length) { hand(s, p).push(s._bone.pop()); counts(s); s.dl = api.now() + TURN; s.ph++; s.ev = { id: (s.ev ? s.ev.id : 0) + 1, k: 'draw', p }; return; }
  s.passes++; s.ev = { id: (s.ev ? s.ev.id : 0) + 1, k: 'pass', p };
  if (s.passes >= 2) { const a = sum(s._h0), b = sum(s.h1); endRound(s, api, a === b ? -1 : a < b ? 0 : 1); return; }
  next(s, api);
}
function autoMove(s, api, p) {
  const m = playable(s, p);
  if (!m.length) { stuck(s, api, p); return; }
  const h = hand(s, p); m.sort((a, b) => h[b][0] + h[b][1] - h[a][0] - h[a][1]);
  play(s, api, p, m[0], fits(s, h[m[0]])[0]);
}
const tile = (d, cls = '', attr = '') => `<button class="dom ${d[0] === d[1] ? 'dbl ' : ''}${cls}" ${attr}><span>${d[0] ? pips(d[0]) : ''}</span><span>${d[1] ? pips(d[1]) : ''}</span></button>`;
export default {
  id: 'domino', name: 'دومينو', icon: '🁫', color: '#e8e8f0', botName: 'المعلم', board: true,
  desc: 'دومينو بالسحب: 7 قطع، ضعها على الطرفين أو اسحب. أول من يصل إلى 61 يفوز.',
  init: (api) => { const s = { lang: api.lang, r: 0, sc: [0, 0], ph: 1, turn: 0, target: TARGET }; deal(s, api); return s; },
  tick(s, api) {
    const now = api.now();
    if (s.st === 'pause' && now >= s.dl) { deal(s, api); return; }
    if (s.st !== 'play') return;
    if (!playable(s, s.turn).length && !s._bone.length && now >= s._botAt - 400) { stuck(s, api, s.turn); return; } // nothing to do: pass by itself
    if (now >= s.dl + api.grace()) autoMove(s, api, s.turn);
  },
  act(s, who, a, api) {
    if (s.st !== 'play' || s.turn !== who) return;
    if (a.k === 'play') play(s, api, who, a.i | 0, a.side === 'R' ? 'R' : 'L');
    if (a.k === 'draw' && !playable(s, who).length) stuck(s, api, who);
  },
  bot(s, api) {
    if (s.st !== 'play' || s.turn !== 1 || api.now() < s._botAt) return null;
    const m = playable(s, 1);
    if (!m.length) { s._botAt = api.now() + 700; return s._bone.length ? { k: 'draw' } : null; }
    const h = s.h1; m.sort((x, y) => h[y][0] + h[y][1] - h[x][0] - h[x][1]);
    return { k: 'play', i: m[0], side: fits(s, h[m[0]])[0] };
  },
  view(el, s, ctx) {
    const me = ctx.me, o = 1 - me, my = me === 0 ? s._h0 : s.h1, mine = s.st === 'play' && s.turn === me;
    if (!el.firstChild) {
      el.innerHTML = `<div class="g-dom ds-${(ctx.domSkin && ctx.domSkin()) || 'x'}"><div class="dtop"><div class="dopp" data-opp></div><div class="dpile" data-pile></div></div>
        <div class="dtable" data-tab><div class="dchain" data-ch></div></div>
        <div class="dmid">${ring(56, '<b data-tn></b>')}<div class="g-sub" data-sub></div><button class="btn-gold sm hidden" data-draw></button></div>
        <div class="dside hidden" data-side><button class="btn-ghost sm" data-s="L"></button><button class="btn-ghost sm" data-s="R"></button></div>
        <div class="dhand" data-hand></div></div>`;
      el.querySelector('[data-hand]').addEventListener('click', (e) => {
        const b = e.target.closest('[data-i]'); if (!b) return; const st = ctx.state(); if (st.st !== 'play' || st.turn !== ctx.me) return;
        const h = ctx.me === 0 ? st._h0 : st.h1, i = +b.dataset.i, f = fits(st, h[i]);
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
      el.querySelector('[data-ch]').innerHTML = s.chain.map((d) => tile(d, 'on')).join('') || `<p class="dempty">${t('توضع أول قطعة هنا')}</p>`;
      const can = mine ? playable(s, me) : [];
      el.querySelector('[data-hand]').innerHTML = (my || []).map((d, i) => tile(d, can.includes(i) ? 'can' : mine ? 'no' : '', `data-i="${i}"`)).join('');
      el.querySelector('[data-opp]').innerHTML = `<small>${ctx.them()}</small>` + Array.from({ length: s.n[o] }, () => '<i></i>').join('');
      el.querySelector('[data-pile]').innerHTML = `<i></i><b>${s.nb}</b><small>${t('السحب')}</small>`;
      const tb = el.querySelector('[data-tab]'); tb.scrollLeft = tb.scrollWidth;
    }
    el.querySelector('[data-tn]').textContent = s.r ? s.r : '';
    setRing(el, s, s.st === 'play' ? TURN : 0);
    const dr = el.querySelector('[data-draw]'), noMove = mine && !playable(s, me).length;
    dr.classList.toggle('hidden', !noMove); dr.textContent = s.nb ? t('اسحب قطعة ({n})', { n: s.nb }) : t('مرّر');
    const sb = el.querySelector('[data-side]');
    sb.querySelector('[data-s="L"]').textContent = t('على الطرف {n}', { n: s.L }); sb.querySelector('[data-s="R"]').textContent = t('على الطرف {n}', { n: s.R });
    const sub = el.querySelector('[data-sub]');
    if (s.st === 'play') sub.textContent = mine ? (noMove ? (s.nb ? t('لا توجد قطعة مناسبة.. اسحب') : t('لا توجد قطعة مناسبة.. مرّر')) : t('دورك! اضغط على قطعة')) : t('دور {p}…', { p: ctx.them() });
    if (s.st === 'pause' && s.res) sub.textContent = s.res.w === -1 ? t('أُغلقت بالتعادل') : (s.res.w === me ? t('فزت بالجولة') : t('فاز {p} بالجولة', { p: ctx.them() })) + ' +' + s.res.pts + ' · ' + t('حتى {n}', { n: TARGET });
    if (ctx.newEv(s)) { const ev = s.ev; if (ev.k === 'play') ctx.sound('letter'); if (ev.k === 'round') ctx.sound(ev.w === me ? 'good' : 'bad'); if (ev.k === 'pass' && ev.p !== me) ctx.toast(t('مرّر {p}', { p: ctx.them() })); }
  },
};
