// حروف وكلمات: a letter shows up; the fastest valid word takes the round. First to 5.
// Fair over slow networks: each answer carries the player's own reaction time; the host waits about one
// round trip after the first answer and gives the round to the fastest reaction.
import { h, esc, ring, setRing } from './util.js';
import { pack } from './packs.js';
import { t } from '../i18n.js';

const ROUND = 20000, PAUSE = 3500, TARGET = 5;
export function check(word, letter, used, lang) {
  const P = pack(lang), w = P.norm(word);
  if (w.length < 2) return t('اكتب كلمة حرفين أو أكتر');
  if (!P.valid(w)) return t(lang === 'ar' ? 'اكتب بالعربي بس' : lang === 'it' ? 'اكتب بالإيطالي بس' : 'اكتب بالإنجليزي بس');
  if (w[0] !== P.norm(letter)) return t('لازم تبدأ بحرف {L}', { L: letter.toUpperCase() });
  if (used.includes(w)) return t('الكلمة دي اتقالت قبل كده');
  return '';
}
function newRound(s, api) {
  const P = pack(s.lang); let L; do L = api.pick(P.letters); while (L === s.letter);
  s.n++; s.letter = L; s.st = 'round'; s.dl = api.now() + ROUND; s.ph++; s._pend = []; s._judge = 0; s._botAt = api.now() + 5000 + api.rnd(10000); s._botGo = Math.random() < 0.85;
}
function award(s, who, w, api) {
  s.used.push(w); s.sc[who]++; s.last = { who, w, n: s.n };
  s.ev = { id: (s.ev ? s.ev.id : 0) + 1, k: 'win', who, w };
  if (s.sc[who] >= TARGET) { s.st = 'over'; s.over = { w: who }; s.dl = 0; s.ph++; return; }
  s.st = 'pause'; s.dl = api.now() + PAUSE; s.ph++;
}
export default {
  id: 'words', name: 'حروف وكلمات', icon: 'ح', color: '#ffc83d', botName: 'أبو الكلمات',
  desc: 'يظهر حرف.. أسرع واحد يكتب كلمة بيه ياخد الجولة. أول واحد يوصل 5.',
  init: (api) => ({ lang: api.lang, st: 'pause', dl: api.now() + 1500, n: 0, letter: '', used: [], last: null, ch: [2, 2], sc: [0, 0], ph: 1, target: TARGET, dur: ROUND }),
  tick(s, api) {
    const now = api.now();
    if (s.st === 'pause' && now >= s.dl) newRound(s, api);
    if (s.st !== 'round') return;
    if (s._pend.length && now >= s._judge) {
      s._pend.sort((a, b) => a.rt - b.rt); const win = s._pend[0];
      s.lateFor = s._pend.slice(1).map((p) => p.who);
      award(s, win.who, win.w, api); return;
    }
    if (!s._pend.length && now >= s.dl + api.grace()) { s.st = 'pause'; s.dl = now + PAUSE; s.ph++; s.ev = { id: (s.ev ? s.ev.id : 0) + 1, k: 'none', letter: s.letter }; }
  },
  act(s, who, a, api) {
    if (a.k === 'w') {
      if (s.st !== 'round' || a.n !== s.n || a.rt > ROUND + 400) return;
      if (check(a.w, s.letter, s.used, s.lang) || s._pend.some((p) => p.who === who)) return;
      s._pend.push({ who, w: pack(s.lang).norm(a.w), rt: a.rt });
      if (!s._judge) s._judge = api.now() + api.grace();
    }
    if (a.k === 'ch') {
      const L = s.last; const o = 1 - who;
      if (!L || L.who !== o || s.ch[who] <= 0 || L.n < s.n - (s.st === 'round' ? 1 : 0)) return;
      s.ch[who]--; s.sc[o]--; s.used = s.used.filter((x) => x !== L.w); s.last = null;
      s.ev = { id: (s.ev ? s.ev.id : 0) + 1, k: 'void', who, w: L.w };
      if (s.st === 'over') { s.st = 'pause'; s.over = null; s.dl = api.now() + 2000; s.ph++; }
    }
  },
  bot(s, api) {
    if (s.st !== 'round' || !s._botGo || api.now() < s._botAt) return null;
    s._botGo = false;
    const P = pack(s.lang), list = (P.words[s.letter] || '').split(' ').filter((w) => w && !s.used.includes(P.norm(w)));
    return list.length ? { k: 'w', w: api.pick(list), n: s.n } : null;
  },
  view(el, s, ctx) {
    const me = ctx.me, o = 1 - me;
    if (!el.firstChild) {
      el.innerHTML = `<div class="g-words" dir="${pack(s.lang).dir}">${ring(150, '<div class="tile big" data-let>؟</div>')}<div class="g-sub" data-sub></div><div class="g-err" data-err></div><div class="chips" data-chips></div><button class="btn-ghost danger hidden" data-ch></button><form class="g-input" data-f><input maxlength="30" autocomplete="off" enterkeyhint="send" data-in><button class="btn-gold">${t('ابعت')}</button></form></div>`;
      const f = el.querySelector('[data-f]'), inp = el.querySelector('[data-in]');
      f.addEventListener('submit', (e) => {
        e.preventDefault(); const st = ctx.state();
        if (st.st !== 'round') return ctx.err(el, t('استنى الحرف الجاي'));
        if (el.dataset.sent === String(st.n)) return ctx.err(el, t('بعتّ كلمتك.. بنشوف مين أسرع'));
        const bad = check(inp.value, st.letter, st.used, st.lang); if (bad) return ctx.err(el, bad);
        el.dataset.sent = st.n; ctx.act({ k: 'w', w: inp.value, n: st.n }); inp.value = ''; ctx.err(el, '');
      });
      el.querySelector('[data-ch]').addEventListener('click', () => ctx.act({ k: 'ch' }));
    }
    const L = el.querySelector('[data-let]'), shown = s.st === 'round' ? s.letter.toUpperCase() : '…';
    if (L.textContent !== shown) { L.textContent = shown; ctx.pop(L); if (s.st === 'round') { ctx.sound('letter'); ctx.err(el, ''); } }
    L.classList.toggle('dim', s.st !== 'round');
    setRing(el, s, s.st === 'round' ? ROUND : 0);
    el.querySelector('[data-sub]').textContent = s.n ? t('جولة {n} · أول واحد يوصل {k}', { n: s.n, k: TARGET }) : t('استعد…');
    const sent = s.st === 'round' && el.dataset.sent === String(s.n), inp = el.querySelector('[data-in]');
    inp.disabled = s.st !== 'round' || sent;
    inp.placeholder = sent ? t('بعتّ كلمتك.. بنشوف مين أسرع') : s.st === 'round' ? t('اكتب كلمة بحرف {L}…', { L: s.letter.toUpperCase() }) : t('استنى الحرف الجاي…');
    const canCh = s.last && s.last.who === o && s.ch[me] > 0 && s.last.n >= s.n - (s.st === 'round' ? 1 : 0);
    const chb = el.querySelector('[data-ch]'); chb.classList.toggle('hidden', !canCh); chb.textContent = t('اعترض على «{w}»: مش كلمة ({n})', { w: s.last ? s.last.w : '', n: s.ch[me] });
    if (ctx.newEv(s)) {
      const ev = s.ev, chips = el.querySelector('[data-chips]');
      if (ev.k === 'win') { chips.prepend(h('span', ev.who === me ? 'm' : 't', esc(ev.w))); ctx.sound(ev.who === me ? 'good' : 'bad'); ctx.bubble(ev.who, ev.w); if (ev.who !== me && el.dataset.sent === String(s.n)) ctx.toast(t('{p} سبقك بكلمة', { p: ctx.them() })); }
      if (ev.k === 'none') chips.prepend(h('span', 's', esc(t('محدش لحق «{L}»', { L: ev.letter.toUpperCase() }))));
      if (ev.k === 'void') { const sp = [...chips.children].find((x) => x.textContent === ev.w); if (sp) sp.className = 'x'; ctx.toast(ev.who === me ? t('اعترضت على «{w}» — النقطة اتلغت', { w: ev.w }) : t('{p} اعترض على «{w}» — النقطة اتلغت', { p: ctx.them(), w: ev.w })); }
      while (chips.children.length > 12) chips.lastChild.remove();
    }
  },
};
