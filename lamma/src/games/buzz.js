// الباز: a quiz for 2 or 4 players. A question shows with its 4 answers; whoever wants to answer presses the
// buzzer. The first press turns green and only that player may answer (7 s). Right = +1, wrong = -1 and the
// question opens again for the others. First to 10 wins.
// The same logic runs in a 2-player room (default export) and in the majlis for 2 or 4 players (buzzCore).
import { pack, freshQuiz, markSeen } from './packs.js';
import { t } from '../i18n.js';
import { shuffle, ring, setRing, esc } from './util.js';

export const BZ_WIN = 10;
const BUZZ_MS = 12000, ANS_MS = 7000, SHOW = 2600, REOPEN = 8000;

function nextQ(s, api) {
  if (!s._qs.length) s._qs = freshQuiz(s.lang).reverse();
  const q = s._qs.pop(); s.i++; markSeen(s.lang, q[0]);
  const opts = shuffle(q.slice(1)); s._c = opts.indexOf(q[1]);
  s.q = { t: q[0], o: opts }; s.st = 'q'; s.c = -1; s.buzz = -1; s.out = []; s.pick = -1; s.last = null;
  s.dl = api.now() + BUZZ_MS; s.dur = BUZZ_MS; s.ph++;
  s._bots = {}; // per bot: when it presses, and whether it knows the answer
}
function ev(s, k, x) { s.ev = { id: (s.ev ? s.ev.id : 0) + 1, k, ...(x || {}) }; }
function reveal(s, api) { s.st = 'show'; s.c = s._c; s.dl = api.now() + SHOW; s.dur = 0; s.ph++; }
function answer(s, who, i, api) {
  const ok = i === s._c; s.pick = i;
  s.sc[who] += ok ? 1 : -1; s.last = { who, ok: ok ? 1 : 0 }; ev(s, ok ? 'ok' : 'no', { who });
  if (ok) { reveal(s, api); return; }
  s.out.push(who); s._bots = {}; // the computer players think again
  if (s.out.length >= s.sc.length) { reveal(s, api); return; }
  s.st = 'q'; s.buzz = -1; s.dl = api.now() + REOPEN; s.dur = REOPEN; s.ph++;
}
export const buzzCore = {
  init(api, n) { return { lang: api.lang, n, st: 'pause', dl: api.now() + 1800, dur: 0, i: 0, sc: Array(n).fill(0), ph: 1, buzz: -1, out: [], _qs: freshQuiz(api.lang).reverse(), win: BZ_WIN }; },
  tick(s, api) {
    const now = api.now();
    if (s.st === 'over') return;
    if (s.st === 'pause' && now >= s.dl) nextQ(s, api);
    else if (s.st === 'show' && now >= s.dl) {
      const best = Math.max(...s.sc);
      if (best >= BZ_WIN) { s.st = 'over'; s.over = { w: s.sc.indexOf(best) }; s.dl = 0; s.ph++; ev(s, 'over'); } else nextQ(s, api);
    } else if (s.st === 'q' && now >= s.dl + api.grace()) reveal(s, api);
    else if (s.st === 'ans' && now >= s.dl + api.grace()) answer(s, s.buzz, -1, api); // too slow counts as wrong
  },
  act(s, who, a, api) {
    if (who < 0 || who >= s.sc.length) return;
    if (a.k === 'bz' && s.st === 'q' && !s.out.includes(who)) { s.st = 'ans'; s.buzz = who; s.dl = api.now() + ANS_MS; s.dur = ANS_MS; s.ph++; ev(s, 'bz', { who }); return; }
    if (a.k === 'a' && s.st === 'ans' && s.buzz === who) { const i = a.i | 0; if (i >= 0 && i <= 3) answer(s, who, i, api); }
  },
  // a computer player in seat `who`: presses after a human-like delay, knows the answer ~60% of the time
  bot(s, who, api) {
    if (s.st !== 'q' && s.st !== 'ans') return null;
    const b = s._bots[who] || (s._bots[who] = { at: api.now() + 2200 + api.rnd(7000), know: Math.random() < 0.6, ans: 0 }); b.go = b.go === undefined ? b.know || Math.random() < 0.25 : b.go;
    if (s.st === 'q' && !s.out.includes(who) && b.go && api.now() >= b.at) return { k: 'bz' };
    if (s.st === 'ans' && s.buzz === who) {
      if (!b.ans) b.ans = api.now() + 1200 + api.rnd(2200);
      if (api.now() >= b.ans) { const wrong = [0, 1, 2, 3].filter((x) => x !== s._c); return { k: 'a', i: b.know ? s._c : api.pick(wrong) }; }
    }
    return null;
  },
  // ctx: me (index, -1 = watching), name(i), act(a), sound, pop, newEv
  view(el, s, ctx) {
    const me = ctx.me, n = s.sc.length, nm = (i) => (ctx.name ? ctx.name(i) : i === me ? t('أنت') : ctx.them());
    if (!el.firstChild) {
      el.innerHTML = `<div class="g-bz" dir="${pack(s.lang).dir}"><div class="bz-sc" data-bsc></div><div class="qz-top">${ring(54, '<b data-n></b>')}<div class="qz-q" data-q>${t('استعد…')}</div></div>
        <div class="qz-opts bz-opts" data-o>${[0, 1, 2, 3].map((i) => `<button data-i="${i}"><i>${(s.lang === 'ar' ? 'أبجد' : 'ABCD')[i]}</i><span></span><em></em></button>`).join('')}</div>
        <button class="bz-btn" data-bz><span data-bzt></span></button><div class="g-sub" data-sub></div></div>`;
      el.querySelector('[data-o]').addEventListener('click', (e) => { const b = e.target.closest('button'); const st = ctx.state(); if (!b || !st || st.st !== 'ans' || st.buzz !== ctx.me) return; ctx.act({ k: 'a', i: +b.dataset.i }); b.classList.add('sel'); ctx.sound('tap'); });
      el.querySelector('[data-bz]').addEventListener('click', () => { const st = ctx.state(); if (!st || st.st !== 'q' || ctx.me < 0 || st.out.includes(ctx.me)) return; ctx.act({ k: 'bz' }); el.querySelector('[data-bz]').classList.add('press'); ctx.sound('tap'); });
    }
    // scores
    const sc = el.querySelector('[data-bsc]'), sh = JSON.stringify([s.sc, s.buzz, s.out, s.st, me, [...Array(n)].map((_, i) => nm(i))]);
    if (sc._h !== sh) { sc._h = sh; sc.innerHTML = s.sc.map((v, i) => `<span class="${i === s.buzz && s.st === 'ans' ? 'go' : ''} ${s.out && s.out.includes(i) && s.st !== 'show' ? 'out' : ''} ${i === me ? 'me' : ''}"><b>${esc(nm(i))}</b><em>${v}</em></span>`).join('') + `<small>${t('أول من يصل إلى {n} يفوز', { n: s.win || BZ_WIN })}</small>`; }
    const q = s.q;
    if (q && el.dataset.q !== String(s.i)) { el.dataset.q = s.i; el.querySelector('[data-q]').textContent = q.t; ctx.pop(el.querySelector('[data-q]')); el.querySelectorAll('[data-i]').forEach((b, i) => { b.className = ''; b.querySelector('span').textContent = q.o[i]; b.querySelector('em').textContent = ''; }); el.querySelector('[data-bz]').classList.remove('press'); }
    el.querySelector('[data-n]').textContent = s.i || '';
    setRing(el, s, s.st === 'q' || s.st === 'ans' ? s.dur : 0);
    const mine = s.st === 'ans' && s.buzz === me;
    el.querySelectorAll('[data-i]').forEach((b, i) => {
      b.disabled = !mine;
      b.classList.toggle('dim', s.st === 'q' || (s.st === 'ans' && !mine));
      if (s.st === 'show') { b.classList.toggle('ok', i === s.c); b.classList.toggle('no', s.pick === i && i !== s.c && s.last && !s.last.ok); }
      else if (s.st === 'q') b.classList.remove('sel');
    });
    // the buzzer
    const bz = el.querySelector('[data-bz]'), out = me >= 0 && s.out && s.out.includes(me);
    const st = me < 0 ? 'watch' : s.st === 'ans' ? (mine ? 'go' : 'lock') : s.st === 'q' ? (out ? 'lock' : 'ready') : 'wait';
    bz.className = 'bz-btn ' + st + (bz.classList.contains('press') && st === 'ready' ? ' press' : '');
    bz.disabled = st !== 'ready'; bz.style.display = s.st === 'over' ? 'none' : '';
    el.querySelector('[data-bzt]').textContent = st === 'go' ? t('أنت من يجيب!') : st === 'ready' ? t('اضغط!') : st === 'watch' ? t('تشاهد') : st === 'lock' ? (out ? t('أخطأت.. انتظر السؤال التالي') : t('ضغط {p} أولاً', { p: nm(s.buzz) })) : '…';
    const sub = el.querySelector('[data-sub]');
    if (s.st === 'q') sub.textContent = s.out && s.out.length ? t('السؤال مفتوح مجدداً.. من يضغط أولاً يجيب') : t('من يعرف الإجابة يضغط الزر');
    else if (s.st === 'ans') sub.textContent = mine ? t('اختر الإجابة بسرعة') : t('{p} يجيب…', { p: nm(s.buzz) });
    else if (s.st === 'show') sub.innerHTML = s.last ? (s.last.ok ? `<b class="good">+1</b> ${esc(nm(s.last.who))}` : `<b class="bad">-1</b> ${esc(nm(s.last.who))}`) : t('لم يُجب أحد');
    else if (s.st === 'pause') sub.textContent = t('استعد…');
    if (ctx.newEv(s)) {
      const e = s.ev;
      if (e.k === 'bz') { ctx.sound(e.who === me ? 'good' : 'tap'); if (e.who === me && navigator.vibrate) try { navigator.vibrate(60); } catch (x) { /* no vibration */ } }
      if (e.k === 'ok') ctx.sound(e.who === me ? 'good' : me >= 0 ? 'bad' : 'tap');
      if (e.k === 'no') ctx.sound(e.who === me ? 'bad' : 'tap');
    }
  },
};
// the 2-player room version (practice bot plays seat 1)
export default {
  id: 'buzz', name: 'الباز', icon: '🔔', color: '#3ddc84', botName: 'السريع',
  desc: 'من يعرف الإجابة يضغط الزر أولاً ثم يجيب.. الصحيح +1 والخطأ -1، وأول من يصل إلى 10 يفوز.',
  init: (api) => buzzCore.init(api, 2),
  tick: (s, api) => buzzCore.tick(s, api),
  act: (s, who, a, api) => buzzCore.act(s, who, a, api),
  bot: (s, api) => buzzCore.bot(s, 1, api),
  view: (el, s, ctx) => buzzCore.view(el, s, ctx),
};
