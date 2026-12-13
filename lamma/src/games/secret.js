// كلمة السر: both players guess the same secret 4-letter word, 6 tries each, on their own board.
// Green = right letter in the right place, yellow = in the word elsewhere, grey = not in it.
// Fewer tries wins the round (same tries: the faster one). 3 rounds. You only see the other's colours.
import { norm, ring, setRing, esc } from './util.js';

const RAW = 'كتاب قلعة مطار حديد شارع قطار جبال كرسي مكتب بيضة شجرة تفاح نخلة سمكة قمصان بحار سحاب مدرس طبيب نجار ' +
  'حمام زرار شباك مفتاح ملعب مسجد قهوة زيتون لبنان مغرب عمان يمني سلطة شوكة معلقة طماطم خيار فلفل بصلة جزرة ' +
  'دجاج عصفر حصان غزال ثعلب ارنب قرود فيلة زرافة نمور اسود ذهبي فضية ساعة هدية حقيبة قميص بنطل حذاء نظارة ' +
  'مطبخ صالة سرير لحاف بطاطس رمان عنبر مشمش كمون فلوس دفتر قلمي مدرسة جامعة فصول طالب درجة سباق جائزة كورة ' +
  'ملكة امير قصور حدود سفينة مركب طيار صاروخ نجمة كوكب قمري شمسي غيوم مطرة ثلوج رياح رعود برقي جزيرة صحراء ' +
  'وادي هضبة بركان زلزل غابة حديقة زهرة وردة ياسمين ريحان نعناع ليمون موزة بلحة توتة فراخ كباب حلوى بسكوت شيكولا';
const KEYS = ['ض ص ق ف غ ع ه خ ح ج', 'ش س ي ب ل ا ت ن م ك', 'ظ ط ذ د ز ر و ث'].map((r) => r.split(' '));
const KEYSET = new Set(KEYS.flat());
const SKIP = new Set(['عصفر', 'بنطل', 'قلمي', 'مطره', 'برقي', 'حلوي', 'زلزل', 'يمني', 'شمسي', 'قمري', 'ذهبي']);
export const WORDS = [...new Set(RAW.split(' ').map(norm).filter((w) => w.length === 4 && [...w].every((c) => KEYSET.has(c)) && !SKIP.has(w)))];
const PLAY = 150000, SHOW = 5000, ROUNDS = 3, TRIES = 6, LEN = 4;
export function marks(g, w) {
  const m = Array(LEN).fill(0), rest = {};
  for (let i = 0; i < LEN; i++) if (g[i] === w[i]) m[i] = 2; else rest[w[i]] = (rest[w[i]] || 0) + 1;
  for (let i = 0; i < LEN; i++) if (m[i] !== 2 && rest[g[i]]) { m[i] = 1; rest[g[i]]--; }
  return m;
}
function newRound(s, api) {
  let w; do w = api.pick(WORDS); while (s._used.includes(w)); s._used.push(w); s._w = w;
  s.r++; s.st = 'play'; s.dl = api.now() + PLAY; s.ph++; s.g = [[], []]; s.m = [[], []]; s.solved = [0, 0]; s.t = [0, 0]; s.word = '';
  s._bot = { at: api.now() + 6000 + api.rnd(5000) };
}
function endRound(s, api) {
  const k = (p) => (s.solved[p] ? s.solved[p] * 1e7 + s.t[p] : 1e12);
  const w = k(0) === k(1) ? -1 : k(0) < k(1) ? 0 : 1;
  if (w >= 0) s.sc[w]++;
  s.word = s._w; s.rw = w; s.st = 'show'; s.dl = api.now() + SHOW; s.ph++; s.ev = { id: (s.ev ? s.ev.id : 0) + 1, k: 'round', w };
}
export default {
  id: 'secret', name: 'كلمة السر', icon: '🔑', color: '#c08bff', botName: 'المخمّن',
  desc: 'خمّن الكلمة السرية (4 حروف) في 6 محاولات.. الأقل محاولات يكسب الجولة.',
  init: (api) => ({ st: 'pause', dl: api.now() + 1500, r: 0, sc: [0, 0], ph: 1, rounds: ROUNDS, _used: [], g: [[], []], m: [[], []], solved: [0, 0] }),
  tick(s, api) {
    const now = api.now();
    if (s.st === 'pause' && now >= s.dl) newRound(s, api);
    else if (s.st === 'play') {
      const fin = (p) => s.solved[p] || s.m[p].length >= TRIES;
      if ((fin(0) && fin(1)) || now >= s.dl + api.grace()) endRound(s, api);
    } else if (s.st === 'show' && now >= s.dl) {
      if (s.r >= ROUNDS) { s.st = 'over'; s.over = { w: s.sc[0] === s.sc[1] ? -1 : s.sc[0] > s.sc[1] ? 0 : 1 }; s.dl = 0; s.ph++; }
      else newRound(s, api);
    }
  },
  act(s, who, a, api) {
    if (a.k !== 'g' || s.st !== 'play' || s.solved[who] || s.m[who].length >= TRIES) return;
    const g = norm(a.w); if (g.length !== LEN || !/^[ء-ي]+$/.test(g)) return;
    const m = marks(g, s._w);
    s.g[who].push(g); s.m[who].push(m);
    if (m.every((x) => x === 2)) { s.solved[who] = s.m[who].length; s.t[who] = a.rt; }
  },
  bot(s, api) {
    if (s.st !== 'play' || s.solved[1] || s.m[1].length >= TRIES || api.now() < s._bot.at) return null;
    s._bot.at = api.now() + 7000 + api.rnd(9000);
    const fits = WORDS.filter((w) => s.g[1].every((g, i) => marks(g, w).join() === s.m[1][i].join()) && !s.g[1].includes(w));
    return fits.length ? { k: 'g', w: api.pick(fits) } : null;
  },
  view(el, s, ctx) {
    const me = ctx.me, o = 1 - me;
    if (!el.firstChild) {
      el.innerHTML = `<div class="g-secret"><div class="sc-top">${ring(52, '<b data-r></b>')}<div class="g-sub" data-sub></div><div class="sc-mini" data-mini></div></div>
        <div class="sc-board" data-b></div><div class="g-err" data-err></div>
        <div class="kb" data-kb>${KEYS.map((r, i) => `<div>${i === 2 ? '<button data-k="ok" class="wide">ادخل</button>' : ''}${r.map((k) => `<button data-k="${k}">${k}</button>`).join('')}${i === 2 ? '<button data-k="del" class="wide">⌫</button>' : ''}</div>`).join('')}</div></div>`;
      el._cur = '';
      el.querySelector('[data-kb]').addEventListener('click', (e) => {
        const b = e.target.closest('[data-k]'); if (!b) return; const st = ctx.state(), k = b.dataset.k;
        if (st.st !== 'play' || st.solved[me] || st.m[me].length >= TRIES) return;
        ctx.sound('tap');
        if (k === 'del') el._cur = el._cur.slice(0, -1);
        else if (k === 'ok') { if (el._cur.length !== LEN) { ctx.err(el, 'الكلمة لازم تبقى ' + LEN + ' حروف'); return; } ctx.act({ k: 'g', w: el._cur }); el._pending = el._cur; el._cur = ''; ctx.err(el, ''); }
        else if (el._cur.length < LEN) el._cur += k;
        drawBoard(); });
    }
    const drawBoard = () => {
      const st = ctx.state(), rows = [];
      for (let r = 0; r < TRIES; r++) {
        const g = st.g ? st.g[me][r] : null, m = st.m ? st.m[me][r] : null;
        const txt = g || (r === (st.m ? st.m[me].length : 0) && st.st === 'play' ? (el._pending && !g ? el._pending : el._cur) : '');
        rows.push('<div class="sc-row">' + Array.from({ length: LEN }, (_, i) => `<i class="${m ? ['n', 'y', 'g'][m[i]] : txt[i] ? 'f' : ''}">${txt[i] || ''}</i>`).join('') + '</div>');
      }
      el.querySelector('[data-b]').innerHTML = rows.join('');
      // keyboard colours from what I learned
      const best = {};
      (st.g ? st.g[me] : []).forEach((g, r) => [...g].forEach((ch, i) => { best[ch] = Math.max(best[ch] ?? -1, st.m[me][r][i]); }));
      el.querySelectorAll('[data-k]').forEach((b) => { const v = best[b.dataset.k]; b.className = (b.classList.contains('wide') ? 'wide ' : '') + (v === undefined ? '' : ['n', 'y', 'g'][v]); });
    };
    if (s.g && s.g[me].length && el._pending === s.g[me][s.g[me].length - 1]) el._pending = '';
    if (el.dataset.round !== String(s.r)) { el.dataset.round = s.r; el._cur = ''; el._pending = ''; if (s.st === 'play') ctx.sound('letter'); }
    drawBoard();
    setRing(el, s, s.st === 'play' ? PLAY : 0);
    el.querySelector('[data-r]').textContent = s.r ? s.r + '/' + s.rounds : '';
    el.querySelector('[data-mini]').innerHTML = '<span>' + esc(ctx.them()) + '</span>' + Array.from({ length: TRIES }, (_, r) => { const m = s.m && s.m[o][r]; return '<p>' + (m ? m.map((x) => `<i class="${['n', 'y', 'g'][x]}"></i>`).join('') : '<i></i><i></i><i></i><i></i>') + '</p>'; }).join('');
    const sub = el.querySelector('[data-sub]');
    sub.innerHTML = s.st === 'play' ? (s.solved[me] ? 'حليتها في ' + s.solved[me] + '! مستنيين…' : s.m[me].length >= TRIES ? 'خلصت محاولاتك' : 'خمّن الكلمة (4 حروف)') : s.st === 'show' ? 'الكلمة كانت: <b class="word">' + esc(s.word) + '</b> · ' + (s.rw === me ? 'كسبت الجولة' : s.rw === o ? esc(ctx.them()) + ' كسب الجولة' : 'تعادل') : 'استعد…';
    if (ctx.newEv(s) && s.ev.k === 'round') ctx.sound(s.ev.w === me ? 'good' : 'bad');
  },
};
