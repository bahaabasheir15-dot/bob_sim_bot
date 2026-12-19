// اسم حيوان نبات جماد بلد: one letter, five boxes, 60 seconds. "انتهيت!" gives the other 5 seconds.
// Then both see each other's answers and can strike out a wrong one. Unique answer 10, same answer 5.
import { ring, setRing, esc } from './util.js';
import { pack, pickLetter } from './packs.js';
import { anpVerdict, loadDict } from './referee.js';
import { t } from '../i18n.js';

const CATS = ['اسم', 'حيوان', 'نبات', 'جماد', 'بلد'];
const FILL = 60000, STOP = 5000, REVIEW = 12000, SCORE = 4500, ROUNDS = 5;
function newRound(s, api) {
  const L = pickLetter(s.lang, s.letters);
  s.r++; s.letter = L; s.letters.push(L); s.st = 'fill'; s.dl = api.now() + FILL; s.ph++; s.done = Array(s.n).fill(false);
  s._a = Array.from({ length: s.n }, () => ['', '', '', '', '']); s.rev = null; s.pts = null;
  s._bot = Array.from({ length: s.n }, () => ({ at: api.now() + 25000 + api.rnd(25000) }));
}
function toReview(s, api) {
  // the referee: 'no' = no points (not a word / wrong letter), 'ok' = sure (cannot be struck), '?' = the opponent may strike it
  const P = pack(s.lang), ver = s._a.map((row) => row.map((w, i) => anpVerdict(w, i, s.letter, s.lang)));
  const auto = ver.map((row) => row.map((v) => v === 'no'));
  s.rev = { a: s._a.map((row) => row.map((w) => String(w).trim().slice(0, 24))), auto, sure: ver.map((row) => row.map((v) => v === 'ok')), bad: s._a.map(() => [0, 0, 0, 0, 0]) };
  s.st = 'review'; s.dl = api.now() + REVIEW; s.ph++;
}
function score(s, api) {
  const R = s.rev, norm = pack(s.lang).norm, ok = (p, i) => !R.auto[p][i] && !R.bad[p][i];
  const all = [...Array(s.n).keys()];
  s.pts = all.map((p) => CATS.map((_, i) => (!ok(p, i) ? 0 : all.some((q) => q !== p && ok(q, i) && norm(R.a[q][i]) === norm(R.a[p][i])) ? 5 : 10)));
  for (const p of all) s.sc[p] += s.pts[p].reduce((a, b) => a + b, 0);
  s.st = 'score'; s.dl = api.now() + SCORE; s.ph++; s.ev = { id: (s.ev ? s.ev.id : 0) + 1, k: 'score' };
}
export default {
  id: 'anp', name: 'اسم حيوان نبات', icon: '✎', color: '#7dff9b', botName: 'الشاطر',
  desc: 'حرف واحد و5 خانات: اسم، حيوان، نبات، جماد، بلد. الإجابة التي لم يكتبها أحد غيرك بـ10.',
  init: (api) => (loadDict(api.lang), { lang: api.lang, n: api.n || 2, st: 'pause', dl: api.now() + 1500, r: 0, letters: [], sc: Array(api.n || 2).fill(0), ph: 1, rounds: ROUNDS, cats: CATS }),
  tick(s, api) {
    const now = api.now();
    if (s.st === 'pause' && now >= s.dl) newRound(s, api);
    else if ((s.st === 'fill' || s.st === 'stop') && now >= s.dl + api.grace()) toReview(s, api);
    else if (s.st === 'review' && now >= s.dl) score(s, api);
    else if (s.st === 'score' && now >= s.dl) {
      if (s.r >= ROUNDS) { const best = Math.max(...s.sc); s.st = 'over'; s.over = { w: s.sc.filter((x) => x === best).length > 1 ? -1 : s.sc.indexOf(best) }; s.dl = 0; s.ph++; }
      else newRound(s, api);
    }
  },
  act(s, who, a, api) {
    if (!(who >= 0 && who < s.n)) return;
    if (a.k === 'draft' || a.k === 'done') {
      if (s.st !== 'fill' && s.st !== 'stop') return;
      if (Array.isArray(a.a)) s._a[who] = CATS.map((_, i) => String(a.a[i] || '').slice(0, 24));
      if (a.k === 'done' && !s.done[who]) {
        s.done[who] = true;
        if (s.st === 'fill') { s.st = 'stop'; s.by = who; s.dl = Math.min(s.dl, api.now() + STOP); s.ph++; s.ev = { id: (s.ev ? s.ev.id : 0) + 1, k: 'stop', who }; }
        if (s.done.every(Boolean)) toReview(s, api);
      }
    }
    if (a.k === 'flag' && s.st === 'review') { const i = a.i | 0, p = a.p == null ? (who === 0 ? 1 : 0) : a.p | 0; if (p !== who && p >= 0 && p < s.n && i >= 0 && i < 5 && !(s.rev.sure && s.rev.sure[p][i])) s.rev.bad[p][i] = s.rev.bad[p][i] ? 0 : 1; }
  },
  bot(s, api, who = 1) {
    if ((s.st !== 'fill' && s.st !== 'stop') || s.done[who]) return null;
    if (s.st === 'fill' && api.now() < s._bot[who].at) return null;
    const row = pack(s.lang).anp[s.letter] || ['', '', '', '', ''];
    const a = row.map((list) => { const w = list.split(' ').filter(Boolean); return w.length && Math.random() < 0.8 ? api.pick(w) : ''; });
    return { k: 'done', a };
  },
  view(el, s, ctx) {
    if (!el.firstChild) loadDict(s.lang);
    const me = ctx.me, n = s.n || 2, others = [...Array(n).keys()].filter((i) => i !== me), nm = (i) => (ctx.name ? ctx.name(i) : ctx.them());
    if (!el.firstChild) {
      el.innerHTML = `<div class="g-anp"><div class="anp-top">${ring(76, '<div class="tile" data-let>؟</div>')}<div><div class="g-sub" data-sub></div><div class="anp-r" data-r></div></div></div>
        <div class="anp-fill" data-fill>${CATS.map((c, i) => `<label><span>${t(c)}</span><input maxlength="24" autocomplete="off" data-c="${i}"></label>`).join('')}<button class="btn-gold" data-done>${t('انتهيت!')}</button></div>
        <div class="anp-rev hidden" data-rev></div></div>`;
      let tSend = 0;
      const draft = () => [...el.querySelectorAll('[data-c]')].map((x) => x.value);
      el.querySelector('[data-fill]').addEventListener('input', () => { clearTimeout(tSend); tSend = setTimeout(() => ctx.act({ k: 'draft', a: draft() }), 700); });
      el.querySelector('[data-done]').addEventListener('click', () => { clearTimeout(tSend); ctx.act({ k: 'done', a: draft() }); ctx.sound('tap'); });
      el.querySelector('[data-rev]').addEventListener('click', (e) => { const b = e.target.closest('[data-flag]'); if (b) { const [p, i] = b.dataset.flag.split(':'); ctx.act({ k: 'flag', p: +p, i: +i }); ctx.sound('tap'); } });
      el._draft = draft;
    }
    const L = el.querySelector('[data-let]'), shown = s.letter && s.st !== 'pause' ? s.letter.toUpperCase() : '…';
    if (L.textContent !== shown) { L.textContent = shown; ctx.pop(L); }
    setRing(el, s, s.st === 'fill' ? FILL : s.st === 'stop' ? STOP : s.st === 'review' ? REVIEW : 0);
    el.querySelector('[data-r]').textContent = s.r ? t('جولة {n} من {k}', { n: s.r, k: s.rounds }) : '';
    const fill = el.querySelector('[data-fill]'), rev = el.querySelector('[data-rev]');
    const filling = s.st === 'fill' || s.st === 'stop';
    if (el.dataset.round !== String(s.r) && filling) { el.dataset.round = s.r; el.querySelectorAll('[data-c]').forEach((x) => { x.value = ''; x.placeholder = t('{c} بحرف {L}', { c: x.previousElementSibling.textContent, L: s.letter.toUpperCase() }); }); ctx.sound('letter'); }
    fill.classList.toggle('hidden', !filling && s.st !== 'pause'); rev.classList.toggle('hidden', !(s.st === 'review' || s.st === 'score'));
    const iDone = s.done && s.done[me];
    el.querySelectorAll('[data-c]').forEach((x) => { x.disabled = !filling || iDone; });
    el.querySelector('[data-done]').disabled = !filling || iDone;
    const sub = el.querySelector('[data-sub]');
    const waiting = s.done ? others.filter((k) => !s.done[k]) : others, pp = { p: (s.st === 'stop' && s.by !== me ? nm(s.by) : (waiting.length ? waiting : others).map(nm).join('، ')), L: (s.letter || '').toUpperCase() };
    sub.textContent = s.st === 'fill' ? (iDone ? t('بانتظار {p}…', pp) : t('املأ الخانات بحرف {L}', pp)) : s.st === 'stop' ? (s.by === me ? t('قلت انتهيت! أمام {p} ثوانٍ', pp) : t('انتهى {p}! أسرع وأكمل', pp)) : s.st === 'review' ? t('إذا كانت هناك إجابة خاطئة لـ{p} اضغط عليها', { p: n > 2 ? t('أحد اللاعبين') : nm(others[0]) }) : s.st === 'score' ? t('نقاط الجولة') : t('استعد…');
    if (s.rev && (s.st === 'review' || s.st === 'score')) {
      const R = s.rev;
      rev.style.setProperty('--ac', n); rev.innerHTML = `<div class="anp-h"><span></span><b>${t('أنت')}</b>${others.map((k) => `<b>${esc(nm(k))}</b>`).join('')}</div>` + CATS.map((c, i) => {
        const cell = (p, mine) => { const bad = R.auto[p][i] || R.bad[p][i], sure = R.sure && R.sure[p][i], pts = s.pts ? s.pts[p][i] : null;
          const tag = R.auto[p][i] && R.a[p][i] ? `<i class="refx" title="${t('رفضها الحكم')}">⚖</i>` : sure ? `<i class="refok" title="${t('أكّدها الحكم')}">✓</i>` : '';
          return `<${mine ? 'div' : 'button'} class="anp-c ${bad ? 'bad' : 'ok'}${sure ? ' sure' : ''}" ${mine ? '' : `data-flag="${p}:${i}"`} ${!mine && (R.auto[p][i] || sure || s.st !== 'review') ? 'disabled' : ''}>${tag}${esc(R.a[p][i] || '—')}${pts !== null ? `<em>${pts}</em>` : ''}</${mine ? 'div' : 'button'}>`; };
        return `<div class="anp-row"><span>${t(c)}</span>${cell(me, true)}${others.map((k) => cell(k, false)).join('')}</div>`;
      }).join('');
    }
    if (ctx.newEv(s)) {
      if (s.ev.k === 'stop' && s.ev.who !== me) { ctx.toast(t('قال {p} انتهيت! أمامك 5 ثوانٍ', { p: nm(s.ev.who) })); ctx.sound('bad'); ctx.act({ k: 'draft', a: el._draft() }); }
      if (s.ev.k === 'score') { const sum = (k) => s.pts[k].reduce((a, b) => a + b, 0), m = sum(me); ctx.sound(others.every((k) => m >= sum(k)) ? 'good' : 'bad'); }
    }
    // last chance: send what I typed just before the boxes close
    if (s.st === 'stop' && !iDone && el.dataset.lastSent !== String(s.ph)) { el.dataset.lastSent = s.ph; ctx.act({ k: 'draft', a: el._draft() }); }
  },
};
