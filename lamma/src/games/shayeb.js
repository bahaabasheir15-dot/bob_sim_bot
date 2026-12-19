// الشايب (4 players): a 49-card deck (three kings removed, the king of spades is "the Shayeb", it has no pair).
// Everyone throws away pairs of the same rank. In turn, you take one hidden card from the next player who still has cards;
// a new pair goes out. Whoever empties their hand finishes (1st, 2nd, 3rd). The one left with the Shayeb is 4th.
// Phases (s.phase): MATCH_CREATE / BUY_IN happen in the room (stake), then DEAL_AND_PAIR_CLEAR -> TURN_DRAW -> SETTLEMENT;
// REWARD_DISPATCH is main.js result() with settleShayeb (paid once per match key).
// Pure luck and memory: nothing about a player's money or VIP changes how the cards are dealt.
import { ring, setRing, esc } from './util.js';
import { t } from '../i18n.js';
import { mountShayeb3D, webglOk } from './shayeb3d.js';

const MOVE = 12000, DEAL = 3500, SH = 'K♠';
const SUITS = ['♠', '♥', '♦', '♣'], RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const rk = (c) => c.slice(0, -1), red = (c) => c.endsWith('♥') || c.endsWith('♦');
function shuffle(a, api) { for (let i = a.length - 1; i > 0; i--) { const j = api.rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
// throw away every pair in a hand (keeps the order of what is left)
function dropPairs(h) {
  const seen = new Map(), out = [];
  h.forEach((c, i) => { const r = rk(c); if (seen.has(r)) { out.push(seen.get(r), i); seen.delete(r); } else seen.set(r, i); });
  const gone = new Set(out); return { left: h.filter((_, i) => !gone.has(i)), pairs: out.length / 2 };
}
const active = (s) => s.h.map((h, i) => (h.length ? i : -1)).filter((i) => i >= 0);
function nextActive(s, from) { for (let k = 1; k <= s.n; k++) { const i = (from + k) % s.n; if (s.h[i].length) return i; } return -1; }
function finishCheck(s, i) { if (!s.h[i].length && !s.out.includes(i)) { s.out.push(i); s.sc[i] = s.n - s.out.length + 1; } }
function endIfDone(s) {
  const a = active(s);
  if (a.length <= 1) {
    const last = a.length ? a[0] : [...Array(s.n).keys()].find((i) => !s.out.includes(i));
    if (last != null && !s.out.includes(last)) { s.out.push(last); s.sc[last] = 0; }
    s.st = 'over'; s.phase = 'SETTLEMENT'; s.over = { w: s.out[0], order: s.out.slice(), loser: last }; s.dl = 0; return true;
  }
  return false;
}
function setTurn(s, api, who) {
  s.turn = who; s.from = nextActive(s, who); s.ph++; s.dl = api.now() + MOVE;
  if (s.from >= 0) shuffle(s.h[s.from], api); // the one being drawn from mixes their cards
}
function draw(s, who, idx, api) {
  const f = s.from; if (f < 0 || !s.h[f].length) return;
  const i = Math.max(0, Math.min(s.h[f].length - 1, idx | 0)), c = s.h[f].splice(i, 1)[0];
  s.h[who].push(c);
  const d = dropPairs(s.h[who]); s.h[who] = d.left; s.pairs += d.pairs;
  s.ev = { id: (s.ev ? s.ev.id : 0) + 1, k: c === SH ? 'sh' : d.pairs ? 'pair' : 'draw', by: who, from: f, c: d.pairs || c === SH ? c : '' };
  if (c === SH) s.shAt = who;
  finishCheck(s, f); finishCheck(s, who);
  if (endIfDone(s)) return;
  setTurn(s, api, nextActive(s, who));
}
const face = (c, cls = '') => (c === SH ? `<span class="shc face sh ${cls}"><b>K</b><i>♠</i><em>👴</em><small>${t('الشايب')}</small></span>`
  : `<span class="shc face ${red(c) ? 'red' : ''} ${cls}"><b>${rk(c)}</b><i>${c.slice(-1)}</i></span>`);
const back = (cls = '', attr = '') => `<button class="shc back ${cls}" ${attr}><i></i></button>`;

// 3D table unless this phone has no WebGL or the player chose the flat view (button in the game header)
const use3d = () => { try { return localStorage.getItem('lamma_sh2d') !== '1' && webglOk(); } catch (e) { return false; } };
const setMode = (d3) => { try { localStorage.setItem('lamma_sh2d', d3 ? '0' : '1'); } catch (e) { /* storage blocked */ } };
const PIC = 'shayeb/';
function remount(el, ctx) {
  try {
    if (el._sh3) el._sh3.dispose();
    el._sh3 = mountShayeb3D(el.querySelector('[data-st]'), (i) => ctx.act({ k: 'd', i }), () => { if (!el.isConnected || !el._last) return; const [ls, lc] = el._last; el._sh3 = null; remount(el, lc); if (el._sh3) el._sh3.update(ls, lc.me); });
    return true;
  } catch (e) { el._sh3 = null; return false; }
}
function view3d(el, s, ctx) {
  const me = ctx.me, n = s.n, nm = (i) => (i === me ? t('أنت') : ctx.name ? ctx.name(i) : ctx.them());
  el._last = [s, ctx];
  if (el.firstChild && (!el._sh3 || el._sh3.dead()) && el.querySelector('[data-st]')) remount(el, ctx); // table lost (GL context taken back): build it again
  if (!el.firstChild) {
    el.innerHTML = `<div class="g-sh g3"><div class="sh-head">${ring(48, '<b data-t>👴</b>')}<div class="g-sub" data-sub></div><button class="sh-mode" data-shmode>2D</button></div>
      <div class="sh3" data-st><div class="sh3-chips" data-chips></div><div class="sh3-pop" data-pop></div></div><div class="sh-pile" data-pile></div></div>`;
    el.querySelector('[data-shmode]').addEventListener('click', () => { setMode(false); if (el._sh3) el._sh3.dispose(); el._sh3 = null; el.innerHTML = ''; GAME.view(el, ctx.state ? ctx.state() || s : s, ctx); });
    if (!remount(el, ctx)) { setMode(false); el.innerHTML = ''; return; }
  }
  if (el._sh3) el._sh3.update(s, me);
  const sides = n === 4 ? ['me', 'r', 'top', 'l'] : n === 3 ? ['me', 'r', 'l'] : ['me', 'top'];
  const medal = (i) => { const k = s.out.indexOf(i); if (k < 0) return ''; if (s.st === 'over' && i === s.over.loser) return `<img class="fez" src="${PIC}fez.webp" alt="">`; return k < 3 ? `<img class="md" src="${PIC}medal_${['gold', 'silver', 'bronze'][k]}.webp" alt="">` : ''; };
  el.querySelector('[data-chips]').innerHTML = [...Array(n).keys()].map((i) => `<div class="sh3-chip c-${sides[(i - me + n) % n]}${s.st === 'play' && s.turn === i ? ' turn' : ''}${s.st === 'play' && s.turn === me && s.from === i ? ' pick' : ''}"><b>${esc(nm(i))}</b><em>${(s.h[i] || []).length}</em>${medal(i)}</div>`).join('');
  el.querySelector('[data-pile]').innerHTML = `<span>${s.st === 'deal' ? t('رمي الأزواج…') : t('أزواج خرجت: {n}', { n: s.pairs })}</span>`;
  const myTurn = s.st === 'play' && s.turn === me;
  const sub = s.st === 'deal' ? t('توزيع الورق ورمي الأزواج…') : s.st === 'over' ? (s.over.loser === me ? t('الشايب معك! 👴😂') : t('بقي الشايب مع {p} 👴', { p: nm(s.over.loser) }))
    : myTurn ? t('دورك: اسحب ورقة من {p}', { p: nm(s.from) }) : t('{a} يسحب من {b}…', { a: nm(s.turn), b: nm(s.from) });
  el.querySelector('[data-sub]').textContent = sub;
  el.querySelector('.g-sh').classList.toggle('mine', myTurn);
  setRing(el, s, s.st === 'play' ? MOVE : 0);
  const pop = el.querySelector('[data-pop]');
  if (s.st === 'over' && !pop.dataset.end) {
    pop.dataset.end = 1; pop.className = 'sh3-pop on end';
    pop.innerHTML = `<img src="${PIC}shayeb_laugh.webp" alt=""><span>${s.over.loser === me ? t('الشايب معك! 👴😂') : t('بقي الشايب مع {p} 👴', { p: nm(s.over.loser) })}</span>`;
    if (ctx.bubble) ctx.bubble(s.over.loser, '👴😂');
  }
  if (ctx.newEv(s)) {
    const ev = s.ev;
    if (ev.k === 'sh' && (ev.by === me || ev.from === me)) {
      ctx.sound(ev.by === me ? 'lose' : 'win');
      if (ev.by === me && s.st !== 'over') { pop.className = 'sh3-pop on'; pop.innerHTML = `<img src="${PIC}shayeb_laugh.webp" alt=""><span>${t('سحبت الشايب! 👴😂')}</span>`; clearTimeout(el._pt); el._pt = setTimeout(() => { if (!pop.dataset.end) pop.className = 'sh3-pop'; }, 1800); }
    } else if (ev.k === 'pair') ctx.sound('tap');
  }
}

const GAME = {
  id: 'shayeb', name: 'الشايب', icon: '👴', color: '#c58bff', botName: 'سالم', only4: true,
  desc: '4 لاعبين: تخلّص من أزواج الأوراق واسحب ورقة من جارك.. ومن يبقى معه الشايب يخسر. المركز الأول 37.5% من الـ Pool والثاني والثالث 31.25% لكل منهما.',
  init(api) {
    const n = Math.max(2, Math.min(4, api.n || 4)), deck = [];
    for (const r of RANKS) for (const su of SUITS) if (r !== 'K' || su === '♠') deck.push(r + su);
    shuffle(deck, api);
    const h = Array.from({ length: n }, () => []); deck.forEach((c, i) => h[i % n].push(c));
    const s = { phase: 'DEAL_AND_PAIR_CLEAR', n, h, out: [], pairs: 0, sc: Array(n).fill(0), ph: 1, st: 'deal', dl: api.now() + DEAL, turn: 0, from: -1, shAt: h.findIndex((x) => x.includes(SH)) };
    for (let i = 0; i < n; i++) { const d = dropPairs(h[i]); h[i] = d.left; s.pairs += d.pairs; }
    return s;
  },
  tick(s, api) {
    const now = api.now();
    if (s.st === 'deal' && now >= s.dl) {
      s.st = 'play'; s.phase = 'TURN_DRAW'; for (let i = 0; i < s.n; i++) finishCheck(s, i);
      if (!endIfDone(s)) setTurn(s, api, s.h[0].length ? 0 : nextActive(s, 0));
    }
    if (s.st === 'play' && s.from >= 0 && now >= s.dl + api.grace()) draw(s, s.turn, api.rnd(s.h[s.from].length), api);
  },
  act(s, who, a, api) {
    if (a.k !== 'd' || s.st !== 'play' || s.turn !== who || !(who >= 0)) return;
    draw(s, who, a.i | 0, api);
  },
  bot(s, api, who = 1) {
    if (s.st !== 'play' || s.turn !== who || s.from < 0) return null;
    if (!s._bt || s._bt.ph !== s.ph) s._bt = { ph: s.ph, at: api.now() + 1800 + api.rnd(1700) } // a bot thinks a little, like a person;
    return api.now() >= s._bt.at ? { k: 'd', i: api.rnd(s.h[s.from].length) } : null;
  },
  view(el, s, ctx) {
    const want3d = use3d();
    if (el.firstChild && !!el.firstChild.classList.contains('g3') !== want3d) { if (el._sh3) el._sh3.dispose(); el._sh3 = null; el.innerHTML = ''; }
    if (want3d) { view3d(el, s, ctx); return; }
    const me = ctx.me, n = s.n, nm = (i) => (i === me ? t('أنت') : ctx.name ? ctx.name(i) : ctx.them());
    if (!el.firstChild) {
      el.innerHTML = `<div class="g-sh"><div class="sh-head">${ring(56, '<b data-t>👴</b>')}<div class="g-sub" data-sub></div><button class="sh-mode" data-shmode>3D</button></div>
        <div class="sh-table" data-tbl></div><div class="sh-pile" data-pile></div><div class="sh-mine" data-mine></div></div>`;
      el.querySelector('[data-shmode]').addEventListener('click', () => { setMode(true); el.innerHTML = ''; GAME.view(el, ctx.state ? ctx.state() || s : s, ctx); });
      el.querySelector('[data-tbl]').addEventListener('click', (e) => { const b = e.target.closest('[data-di]'); if (b && !b.disabled) ctx.act({ k: 'd', i: +b.dataset.di }); });
    }
    // seats around the table, from my left: the one I draw from is usually the next seat
    const pos = (i) => (n === 4 ? ['me', 'r', 'top', 'l'] : n === 3 ? ['me', 'r', 'l'] : ['me', 'top'])[(i - me + n) % n];
    const myTurn = s.st === 'play' && s.turn === me;
    const place = (i) => { const k = s.out.indexOf(i); return k < 0 ? '' : s.st === 'over' && i === s.over.loser ? '👴' : ['🥇', '🥈', '🥉', ''][k] || ''; };
    el.querySelector('[data-tbl]').innerHTML = [...Array(n).keys()].filter((i) => i !== me).map((i) => {
      const cnt = s.h[i].length, pick = myTurn && s.from === i;
      const cards = pick ? s.h[i].map((_, k) => back('big', `data-di="${k}"`)).join('') : Array.from({ length: Math.min(cnt, 8) }, () => back('sm', 'disabled')).join('');
      return `<div class="sh-seat p-${pick ? 'pick' : pos(i)}${s.turn === i && s.st === 'play' ? ' turn' : ''}"><div class="sh-nm"><b>${esc(nm(i))}</b><em>${cnt}</em>${place(i) ? `<i>${place(i)}</i>` : ''}</div><div class="sh-fan${pick ? ' pickfan' : ''}">${cards}</div></div>`;
    }).join('');
    const ev = s.ev, pr = ev && ev.k === 'pair' && ev.c ? ev.c : '';
    el.querySelector('[data-pile]').innerHTML = `<span>${s.st === 'deal' ? t('رمي الأزواج…') : t('أزواج خرجت: {n}', { n: s.pairs })}</span>${pr ? `<div class="sh-drop" data-k="${ev.id}">${face(pr)}${face(rk(pr) + (pr.endsWith('♠') ? '♣' : '♠'))}</div>` : ''}`;
    const pun = el.querySelector('.sh-pun');
    if (s.st === 'over' && !pun) { const d = document.createElement('div'); d.className = 'sh-pun'; d.innerHTML = `<b>👴</b><span>${s.over.loser === me ? t('الشايب معك! 👴😂') : t('بقي الشايب مع {p} 👴', { p: nm(s.over.loser) })}</span>`; el.firstChild.appendChild(d); if (ctx.bubble) ctx.bubble(s.over.loser, '👴😂'); }
    const mine = s.h[me] || [];
    el.querySelector('[data-mine]').innerHTML = `<div class="sh-myfan">${mine.map((c, k) => face(c, s.ev && s.ev.by === me && k === mine.length - 1 && s.ev.k === 'draw' ? 'new' : '')).join('')}</div>${place(me) ? `<p class="sh-done">${place(me)} ${s.out.indexOf(me) === 0 ? t('خرجت أولاً!') : t('خرجت من اللعب')}</p>` : ''}`;
    const sub = s.st === 'deal' ? t('توزيع الورق ورمي الأزواج…') : s.st === 'over' ? (s.over.loser === me ? t('الشايب معك! 👴😂') : t('بقي الشايب مع {p} 👴', { p: nm(s.over.loser) }))
      : myTurn ? t('دورك: اسحب ورقة من {p}', { p: nm(s.from) }) : t('{a} يسحب من {b}…', { a: nm(s.turn), b: nm(s.from) });
    el.querySelector('[data-sub]').textContent = sub;
    el.querySelector('.g-sh').classList.toggle('mine', myTurn);
    setRing(el, s, s.st === 'play' ? MOVE : 0);
    if (ctx.newEv(s)) { const ev = s.ev; if (ev.k === 'sh' && (ev.by === me || ev.from === me)) ctx.sound(ev.by === me ? 'lose' : 'win'); else if (ev.k === 'pair') ctx.sound('tap'); }
  },
};
export default GAME;
