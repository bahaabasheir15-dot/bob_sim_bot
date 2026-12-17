// كلمة السر: both players guess the same secret 4-letter word, 6 tries each, on their own board.
// Green = right letter in the right place, yellow = in the word elsewhere, grey = not in it.
// Fewer tries wins the round (same tries: the faster one). 3 rounds. You only see the other's colours.
// Typing: tap keys; tap a letter in the row (or ⌫) to remove it; hold ⌫ to clear the row.
import { ring, setRing, esc } from './util.js';
import { pack } from './packs.js';
import { known, loadDict } from './referee.js';
import { t } from '../i18n.js';

const PLAY = 150000, SHOW = 5000, ROUNDS = 3, TRIES = 6, LEN = 4;
export function marks(g, w) {
  const m = Array(LEN).fill(0), rest = {};
  for (let i = 0; i < LEN; i++) if (g[i] === w[i]) m[i] = 2; else rest[w[i]] = (rest[w[i]] || 0) + 1;
  for (let i = 0; i < LEN; i++) if (m[i] !== 2 && rest[g[i]]) { m[i] = 1; rest[g[i]]--; }
  return m;
}
function newRound(s, api) {
  const W = pack(s.lang).secret; let w; do w = api.pick(W); while (s._used.includes(w)); s._used.push(w); s._w = w;
  s.r++; s.st = 'play'; s.dl = api.now() + PLAY; s.ph++; const e = () => Array.from({ length: s.n }, () => []); s.g = e(); s.m = e(); s.solved = Array(s.n).fill(0); s.t = Array(s.n).fill(0); s.word = '';
  s._bot = Array.from({ length: s.n }, () => ({ at: api.now() + 6000 + api.rnd(6000) }));
}
function endRound(s, api) {
  const k = (p) => (s.solved[p] ? s.solved[p] * 1e7 + s.t[p] : 1e12), ks = s.solved.map((_, p) => k(p)), lo = Math.min(...ks);
  const w = lo >= 1e12 || ks.filter((x) => x === lo).length > 1 ? -1 : ks.indexOf(lo);
  if (w >= 0) s.sc[w]++;
  s.word = s._w; s.rw = w; s.st = 'show'; s.dl = api.now() + SHOW; s.ph++; s.ev = { id: (s.ev ? s.ev.id : 0) + 1, k: 'round', w };
}
export default {
  id: 'secret', name: 'كلمة السر', icon: '🔑', color: '#c08bff', botName: 'المخمّن',
  desc: 'خمّن الكلمة السرية (4 حروف) في 6 محاولات.. صاحب أقل محاولات يفوز بالجولة.',
  init: (api) => { const n = api.n || 2, e = () => Array.from({ length: n }, () => []); return { lang: api.lang, n, st: 'pause', dl: api.now() + 1500, r: 0, sc: Array(n).fill(0), ph: 1, rounds: ROUNDS, _used: [], g: e(), m: e(), solved: Array(n).fill(0) }; },
  tick(s, api) {
    const now = api.now();
    if (s.st === 'pause' && now >= s.dl) newRound(s, api);
    else if (s.st === 'play') {
      const fin = (p) => s.solved[p] || s.m[p].length >= TRIES;
      if (s.solved.every((_, p) => fin(p)) || now >= s.dl + api.grace()) endRound(s, api);
    } else if (s.st === 'show' && now >= s.dl) {
      if (s.r >= ROUNDS) { const best = Math.max(...s.sc); s.st = 'over'; s.over = { w: s.sc.filter((x) => x === best).length > 1 ? -1 : s.sc.indexOf(best) }; s.dl = 0; s.ph++; }
      else newRound(s, api);
    }
  },
  act(s, who, a, api) {
    if (a.k !== 'g' || s.st !== 'play' || !(who >= 0 && who < s.n) || s.solved[who] || s.m[who].length >= TRIES) return;
    const P = pack(s.lang), g = P.norm(a.w); if (g.length !== LEN || !P.valid(g) || g.includes(' ') || (known(g, s.lang) === false && !P.secret.includes(g))) return;
    const m = marks(g, s._w);
    s.g[who].push(g); s.m[who].push(m);
    if (m.every((x) => x === 2)) { s.solved[who] = s.m[who].length; s.t[who] = a.rt; }
  },
  bot(s, api, who = 1) {
    const b = s._bot[who];
    if (s.st !== 'play' || !b || s.solved[who] || s.m[who].length >= TRIES || api.now() < b.at) return null;
    b.at = api.now() + 7000 + api.rnd(9000);
    const fits = pack(s.lang).secret.filter((w) => s.g[who].every((g, i) => marks(g, w).join() === s.m[who][i].join()) && !s.g[who].includes(w));
    return fits.length ? { k: 'g', w: api.pick(fits) } : null;
  },
  view(el, s, ctx) {
    if (!el.firstChild) loadDict(s.lang);
    const me = ctx.me, n = s.n || 2, others = [...Array(n).keys()].filter((i) => i !== me), nm = (i) => (ctx.name ? ctx.name(i) : ctx.them()), P = pack(s.lang);
    const canType = () => { const st = ctx.state(); return st && st.st === 'play' && !st.solved[me] && st.m[me].length < TRIES; };
    const edit = (f) => { if (!canType()) return; f(); ctx.err(el, ''); drawBoard(); };
    if (!el.firstChild) {
      el.innerHTML = `<div class="g-secret" dir="${P.dir}"><div class="sc-top">${ring(52, '<b data-r></b>')}<div class="g-sub" data-sub></div><div class="sc-minis" data-mini></div></div>
        <div class="sc-board" data-b></div><div class="g-err" data-err></div>
        <div class="kb" data-kb>${P.keys.map((r, i) => `<div>${i === 2 ? `<button data-k="ok" class="wide ok">${P.ok}</button>` : ''}${r.map((k) => `<button data-k="${k}">${k}</button>`).join('')}${i === 2 ? '<button data-k="del" class="wide del" aria-label="delete">⌫</button>' : ''}</div>`).join('')}</div></div>`;
      el._cur = '';
      const kb = el.querySelector('[data-kb]');
      kb.addEventListener('click', (e) => {
        const b = e.target.closest('[data-k]'); if (!b || !canType()) return; const k = b.dataset.k;
        if (el._held) { el._held = false; return; }
        ctx.sound('tap');
        if (k === 'del') edit(() => { el._cur = el._cur.slice(0, -1); });
        else if (k === 'ok') { if (el._cur.length !== LEN) { ctx.err(el, t('يجب أن تكون الكلمة {n} حروف', { n: LEN })); return; }
          if (known(el._cur, s.lang) === false && !P.secret.includes(P.norm(el._cur))) { ctx.err(el, t('هذه الكلمة غير موجودة في القاموس')); ctx.sound('bad'); return; } ctx.act({ k: 'g', w: el._cur }); el._pending = el._cur; el._cur = ''; ctx.err(el, ''); drawBoard(); }
        else if (el._cur.length < LEN) edit(() => { el._cur += k; });
      });
      // hold ⌫ = clear the whole row
      let tHold = 0;
      kb.addEventListener('pointerdown', (e) => { if (e.target.closest('[data-k="del"]')) tHold = setTimeout(() => { el._held = true; edit(() => { el._cur = ''; }); ctx.sound('tap'); }, 450); });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => kb.addEventListener(ev, () => clearTimeout(tHold)));
      // tap a typed letter to remove it
      el.querySelector('[data-b]').addEventListener('click', (e) => {
        const c = e.target.closest('[data-ci]'); if (!c) return; const i = +c.dataset.ci;
        if (i < el._cur.length) { ctx.sound('tap'); edit(() => { el._cur = el._cur.slice(0, i) + el._cur.slice(i + 1); }); }
      });
    }
    const drawBoard = () => {
      const st = ctx.state(), rows = [], at = st.m ? st.m[me].length : 0;
      for (let r = 0; r < TRIES; r++) {
        const g = st.g ? st.g[me][r] : null, m = st.m ? st.m[me][r] : null, live = !g && r === at && st.st === 'play';
        const txt = g || (live ? (el._pending || el._cur) : '');
        rows.push(`<div class="sc-row${live && !el._pending ? ' live' : ''}">` + Array.from({ length: LEN }, (_, i) => {
          const cls = m ? ['n', 'y', 'g'][m[i]] : txt[i] ? 'f' : live && i === txt.length ? 'cur' : '';
          return `<i class="${cls}"${live && !el._pending && txt[i] ? ` data-ci="${i}"` : ''}>${txt[i] ? esc(txt[i]) : ''}</i>`; }).join('') + '</div>');
      }
      const html = rows.join(''), bd = el.querySelector('[data-b]'); if (bd._h !== html) { bd._h = html; bd.innerHTML = html; }
      const best = {};
      (st.g ? st.g[me] : []).forEach((g, r) => [...g].forEach((ch, i) => { best[ch] = Math.max(best[ch] ?? -1, st.m[me][r][i]); }));
      el.querySelectorAll('[data-k]').forEach((b) => { const v = best[b.dataset.k]; const base = b.dataset.k === 'ok' ? 'wide ok' : b.dataset.k === 'del' ? 'wide del' : ''; b.className = base + (v === undefined ? '' : ' ' + ['n', 'y', 'g'][v]); });
    };
    if (s.g && s.g[me].length && el._pending === s.g[me][s.g[me].length - 1]) el._pending = '';
    if (el.dataset.round !== String(s.r)) { el.dataset.round = s.r; el._cur = ''; el._pending = ''; if (s.st === 'play') ctx.sound('letter'); }
    drawBoard();
    setRing(el, s, s.st === 'play' ? PLAY : 0);
    el.querySelector('[data-r]').textContent = s.r ? s.r + '/' + s.rounds : '';
    el.querySelector('[data-mini]').innerHTML = others.map((o) => '<div class="sc-mini"><span>' + esc(nm(o)) + '</span>' + Array.from({ length: TRIES }, (_, r) => { const m = s.m && s.m[o] && s.m[o][r]; return '<p>' + (m ? m.map((x) => `<i class="${['n', 'y', 'g'][x]}"></i>`).join('') : '<i></i><i></i><i></i><i></i>') + '</p>'; }).join('') + '</div>').join('');
    const sub = el.querySelector('[data-sub]'), pp = { p: esc(s.rw >= 0 ? nm(s.rw) : ''), n: s.solved[me] };
    sub.innerHTML = s.st === 'play' ? (s.solved[me] ? t('حللتها في {n}! بالانتظار…', pp) : s.m[me].length >= TRIES ? t('انتهت محاولاتك') : t('خمّن الكلمة (4 حروف)')) : s.st === 'show' ? t('الكلمة كانت:') + ' <b class="word">' + esc(s.word) + '</b> · ' + (s.rw === me ? t('فزت بالجولة') : s.rw >= 0 ? t('فاز {p} بالجولة', pp) : t('تعادل')) : t('استعد…');
    if (ctx.newEv(s) && s.ev.k === 'round') ctx.sound(s.ev.w === me ? 'good' : 'bad');
  },
};
