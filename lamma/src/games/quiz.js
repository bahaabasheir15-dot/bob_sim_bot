// مين الأسرع: 10 questions, 4 answers, 12 seconds. A right answer scores 100 + up to 50 for speed.
import { pack, freshQuiz, markSeen } from './packs.js';
import { t } from '../i18n.js';
import { shuffle, ring, setRing, esc } from './util.js';

const Q_MS = 12000, SHOW = 3200, COUNT = 10;
function nextQ(s, api) {
  if (s.i >= COUNT) { const best = Math.max(...s.sc), top = s.sc.filter((x) => x === best).length; s.st = 'over'; s.over = { w: top > 1 ? -1 : s.sc.indexOf(best) }; s.dl = 0; s.ph++; return; }
  const q = s._qs[s.i]; s.i++; markSeen(s.lang, q[0]);
  const opts = shuffle(q.slice(1)); s._c = opts.indexOf(q[1]);
  s.q = { t: q[0], o: opts }; s.st = 'q'; s.c = -1; s.pick = Array(s.n).fill(-1); s.got = Array(s.n).fill(0); s.dl = api.now() + Q_MS; s.ph++;
  s._bot = Array.from({ length: s.n }, () => ({ at: api.now() + 2500 + api.rnd(6500), right: Math.random() < 0.62 }));
}
function reveal(s, api) { s.st = 'show'; s.c = s._c; s.dl = api.now() + SHOW; s.ph++; s.ev = { id: (s.ev ? s.ev.id : 0) + 1, k: 'show' }; }
export default {
  id: 'quiz', name: 'من الأسرع', icon: '؟', color: '#4dd8ff', botName: 'الفهلوي',
  desc: '10 أسئلة ثقافة عامة.. الإجابة الصحيحة الأسرع تحصل على نقاط أكثر.',
  init: (api) => ({ lang: api.lang, n: api.n || 2, st: 'pause', dl: api.now() + 1500, i: 0, sc: Array(api.n || 2).fill(0), ph: 1, _qs: freshQuiz(api.lang).slice(0, COUNT), count: COUNT }),
  tick(s, api) {
    const now = api.now();
    if ((s.st === 'pause' || s.st === 'show') && now >= s.dl) nextQ(s, api);
    else if (s.st === 'q' && (now >= s.dl + api.grace() || s.pick.every((x) => x >= 0))) reveal(s, api);
  },
  act(s, who, a) {
    if (a.k !== 'a' || s.st !== 'q' || !(who >= 0 && who < s.n) || s.pick[who] >= 0 || a.rt > Q_MS + 400) return;
    const i = a.i | 0; if (i < 0 || i > 3) return;
    s.pick[who] = i;
    if (i === s._c) { const p = 100 + Math.round(50 * Math.max(0, 1 - a.rt / Q_MS)); s.got[who] = p; s.sc[who] += p; }
  },
  bot(s, api, who = 1) {
    const b = s._bot && s._bot[who];
    if (s.st !== 'q' || !b || s.pick[who] >= 0 || api.now() < b.at) return null;
    const wrong = [0, 1, 2, 3].filter((x) => x !== s._c);
    return { k: 'a', i: b.right ? s._c : api.pick(wrong) };
  },
  view(el, s, ctx) {
    const me = ctx.me, n = s.n || 2, others = [...Array(n).keys()].filter((i) => i !== me), o = others[0], nm = (i) => (ctx.name ? ctx.name(i) : ctx.them());
    if (!el.firstChild) {
      el.innerHTML = `<div class="g-quiz" dir="${pack(s.lang).dir}"><div class="qz-top">${ring(58, '<b data-n></b>')}<div class="qz-q" data-q>${t('استعد…')}</div></div><div class="qz-opts" data-o>${[0, 1, 2, 3].map((i) => `<button data-i="${i}"><i>${(s.lang === 'ar' ? 'أبجد' : 'ABCD')[i]}</i><span></span><em></em></button>`).join('')}</div><div class="g-sub" data-sub></div></div>`;
      el.querySelector('[data-o]').addEventListener('click', (e) => { const b = e.target.closest('button'); const st = ctx.state(); if (!b || st.st !== 'q' || st.pick[me] >= 0) return; ctx.act({ k: 'a', i: +b.dataset.i }); b.classList.add('sel'); ctx.sound('tap'); });
    }
    const q = s.q;
    if (q && el.dataset.q !== String(s.i)) { el.dataset.q = s.i; el.querySelector('[data-q]').textContent = q.t; ctx.pop(el.querySelector('[data-q]')); el.querySelectorAll('[data-i]').forEach((b, i) => { b.className = ''; b.querySelector('span').textContent = q.o[i]; b.querySelector('em').textContent = ''; }); }
    el.querySelector('[data-n]').textContent = s.i ? s.i + '/' + s.count : '';
    setRing(el, s, s.st === 'q' ? Q_MS : 0);
    el.querySelectorAll('[data-i]').forEach((b, i) => {
      b.disabled = s.st !== 'q' || (s.pick && s.pick[me] >= 0);
      if (s.st === 'show') { b.classList.toggle('ok', i === s.c); b.classList.toggle('no', s.pick[me] === i && i !== s.c); b.querySelector('em').textContent = (s.pick[me] === i ? '👤' : '') + others.filter((k) => s.pick[k] === i).map(() => '👥').join(''); }
      if (s.st === 'q' && s.pick[me] === i) b.classList.add('sel');
    });
    const sub = el.querySelector('[data-sub]');
    if (s.st === 'q') { const wait = others.filter((k) => s.pick[k] < 0), done = others.filter((k) => s.pick[k] >= 0); sub.textContent = s.pick[me] >= 0 ? (wait.length ? t('بانتظار {p}…', { p: wait.map(nm).join('، ') }) : '') : (done.length ? t('أجاب {p}! أسرع', { p: nm(done[0]) }) : t('اختر الإجابة')); }
    if (s.st === 'show') sub.innerHTML = (s.got[me] ? '<b class="good">+' + s.got[me] + '</b> ' : '<b class="bad">0</b> ') + t('لك') + others.map((k) => ' · ' + esc(nm(k)) + ' ' + (s.got[k] ? '+' + s.got[k] : '0')).join('');
    if (ctx.newEv(s) && s.ev.k === 'show') ctx.sound(s.got[me] ? 'good' : 'bad');
  },
};
