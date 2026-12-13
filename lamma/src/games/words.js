// حروف وكلمات: a letter shows up; the fastest valid word takes the round. First to 5.
// Fair over slow networks: each answer carries the player's own reaction time; the host waits about one
// round trip after the first answer and gives the round to the fastest reaction.
import { norm, LETTERS, isArabic, h, esc, ring, setRing } from './util.js';

const ROUND = 20000, PAUSE = 3500, TARGET = 5;
const BOT = {
  ا: 'اسد ارنب اسكندرية امريكا انف ابريق', ب: 'بيت باب بطة بحر برتقان بلح بقرة', ت: 'تفاح تمر تمساح تليفون ترابيزة توت',
  ج: 'جمل جزر جبنة جبل جزمة جرس', ح: 'حصان حمار حلم حديقة حوت حجر', خ: 'خروف خيار خبز خوخ خاتم خيمة',
  د: 'دب دجاجة دولاب دبوس دكتور دقيق', ر: 'رمان راديو رجل رصاص رز ريشة', ز: 'زرافة زيتون زر زبدة زهرة',
  س: 'سمك سيارة سرير سكر سلم سماء', ش: 'شمس شجرة شباك شاي شنطة شوكة', ص: 'صقر صابون صندوق صورة صحن',
  ط: 'طيارة طماطم طاولة طبق طريق طوب', ع: 'عصفور عنب عربية عسل عين عصير', ف: 'فيل فراولة فلوس فستان فول فرن',
  ق: 'قطة قلم قمر قميص قلب قهوة', ك: 'كلب كرسي كتاب كورة كوباية', ل: 'لبن ليمون لعبة لحمة لسان',
  م: 'موز مصر مكتب مفتاح مطبخ مخدة', ن: 'نمر نار نخلة نضارة نجمة نهر', ه: 'هرم هدية هدهد هلال هندسة',
  و: 'ورد وزة ولد وسادة ورقة', ي: 'يمامة يد يوسفي يخت يوم ياسمين',
};
export function check(word, letter, used) {
  const w = norm(word);
  if (w.length < 2) return 'اكتب كلمة حرفين أو أكتر';
  if (!isArabic(w)) return 'اكتب بالعربي بس';
  if (w[0] !== norm(letter)) return 'لازم تبدأ بحرف ' + letter;
  if (used.includes(w)) return 'الكلمة دي اتقالت قبل كده';
  return '';
}
function newRound(s, api) {
  let L; do L = api.pick(LETTERS); while (L === s.letter);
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
  init: (api) => ({ st: 'pause', dl: api.now() + 1500, n: 0, letter: '', used: [], last: null, ch: [2, 2], sc: [0, 0], ph: 1, target: TARGET, dur: ROUND }),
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
      if (check(a.w, s.letter, s.used) || s._pend.some((p) => p.who === who)) return;
      s._pend.push({ who, w: norm(a.w), rt: a.rt });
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
    const list = (BOT[s.letter] || '').split(' ').filter((w) => w && !s.used.includes(norm(w)));
    return list.length ? { k: 'w', w: api.pick(list), n: s.n } : null;
  },
  view(el, s, ctx) {
    const me = ctx.me, o = 1 - me;
    if (!el.firstChild) {
      el.innerHTML = `<div class="g-words">${ring(150, '<div class="tile big" data-let>؟</div>')}<div class="g-sub" data-sub></div><div class="g-err" data-err></div><div class="chips" data-chips></div><button class="btn-ghost danger hidden" data-ch></button><form class="g-input" data-f><input maxlength="30" autocomplete="off" enterkeyhint="send" data-in><button class="btn-gold">ابعت</button></form></div>`;
      const f = el.querySelector('[data-f]'), inp = el.querySelector('[data-in]');
      f.addEventListener('submit', (e) => {
        e.preventDefault(); const st = ctx.state();
        if (st.st !== 'round') return ctx.err(el, 'استنى الحرف الجاي');
        if (el.dataset.sent === String(st.n)) return ctx.err(el, 'بعتّ كلمتك.. بنشوف مين أسرع');
        const bad = check(inp.value, st.letter, st.used); if (bad) return ctx.err(el, bad);
        el.dataset.sent = st.n; ctx.act({ k: 'w', w: inp.value, n: st.n }); inp.value = ''; ctx.err(el, '');
      });
      el.querySelector('[data-ch]').addEventListener('click', () => ctx.act({ k: 'ch' }));
    }
    const L = el.querySelector('[data-let]'), shown = s.st === 'round' ? s.letter : '…';
    if (L.textContent !== shown) { L.textContent = shown; ctx.pop(L); if (s.st === 'round') { ctx.sound('letter'); ctx.err(el, ''); } }
    L.classList.toggle('dim', s.st !== 'round');
    setRing(el, s, s.st === 'round' ? ROUND : 0);
    el.querySelector('[data-sub]').textContent = s.n ? 'جولة ' + s.n + ' · أول واحد يوصل ' + TARGET : 'استعد…';
    const sent = s.st === 'round' && el.dataset.sent === String(s.n), inp = el.querySelector('[data-in]');
    inp.disabled = s.st !== 'round' || sent;
    inp.placeholder = sent ? 'بعتّ كلمتك.. بنشوف مين أسرع' : s.st === 'round' ? 'اكتب كلمة بحرف ' + s.letter + '…' : 'استنى الحرف الجاي…';
    const canCh = s.last && s.last.who === o && s.ch[me] > 0 && s.last.n >= s.n - (s.st === 'round' ? 1 : 0);
    const chb = el.querySelector('[data-ch]'); chb.classList.toggle('hidden', !canCh); chb.textContent = 'اعترض على «' + (s.last ? s.last.w : '') + '»: مش كلمة (' + s.ch[me] + ')';
    if (ctx.newEv(s)) {
      const ev = s.ev, chips = el.querySelector('[data-chips]');
      if (ev.k === 'win') { chips.prepend(h('span', ev.who === me ? 'm' : 't', esc(ev.w))); ctx.sound(ev.who === me ? 'good' : 'bad'); ctx.bubble(ev.who, ev.w); if (ev.who !== me && el.dataset.sent === String(s.n)) ctx.toast(ctx.them() + ' سبقك بكلمة'); }
      if (ev.k === 'none') chips.prepend(h('span', 's', 'محدش لحق «' + ev.letter + '»'));
      if (ev.k === 'void') { const sp = [...chips.children].find((x) => x.textContent === ev.w); if (sp) sp.className = 'x'; ctx.toast((ev.who === me ? 'اعترضت على' : ctx.them() + ' اعترض على') + ' «' + ev.w + '» — النقطة اتلغت'); }
      while (chips.children.length > 12) chips.lastChild.remove();
    }
  },
};
