// The buzzer game inside the majlis: 2 or 4 players, everyone else in the room watches.
// The phone that starts it runs the game (the same logic as the room version, games/buzz.js) and sends the
// state on the room topic; players send their presses to it. Empty places can be filled with computer players.
import { scrub } from './scrub.js';
import { MJ, MJH, mjSend, members } from './majlis.js';
import { P, me, reward } from './econ.js';
import { buzzCore } from './games/buzz.js';
import { isBot, randomBot, botCard } from './bots.js';
import { t } from './i18n.js';
import { esc } from './games/util.js';

let U = null, loop = 0, lastBeat = 0, lastBody = '', paid = '';
export const BZ = { on: false }; // { on, gid, host, n, pl: [{uid, name, bot}], s, at, hide }
const api = {
  now: () => Date.now(), rnd: (n) => Math.floor(Math.random() * n), pick: (a) => a[Math.floor(Math.random() * a.length)],
  grace: () => 600, get lang() { return BZ.lang || 'ar'; },
};
export const bzMine = () => BZ.on && BZ.host === P.uid;
export const bzIdx = () => (BZ.on ? BZ.pl.findIndex((p) => p.uid === P.uid) : -1);
const ctx = {
  get me() { return bzIdx(); },
  state: () => BZ.s,
  act: (a) => bzAct(a),
  name: (i) => (BZ.pl[i] ? (BZ.pl[i].uid === P.uid ? t('أنت') : BZ.pl[i].name) : '?'),
  sound: (k) => U && U.sound(k),
  pop: (el) => { if (!el) return; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); },
  newEv: (s) => { if (!s.ev) return false; const k = BZ.gid + ':' + s.ev.id; if (ctx._ev === k) return false; ctx._ev = k; return true; },
};
export function bzInit(u, lang) {
  U = u; BZ.lang = lang;
  MJH.bz = (f, d) => bzIn(f, d);
  MJH.bza = (f, d) => bzActIn(f, d);
  MJH.leave = () => { if (bzMine()) bzEnd(); bzClear(); };
}
function bzClear() { clearInterval(loop); loop = 0; Object.assign(BZ, { on: false, gid: '', s: null, pl: [], hide: false }); lastBody = ''; }

// ---------------------------------------------------------- host side
const wire = () => { const s = BZ.s, o = {}; if (s) { for (const k in s) if (k[0] !== '_') o[k] = s[k]; if (s.dl) o.dlLeft = Math.max(0, s.dl - Date.now()); } return o; };
function beat(force) {
  if (!bzMine()) return;
  const body = JSON.stringify([BZ.pl, BZ.s && { ...wire(), dlLeft: 0 }]);
  if (!force && body === lastBody && Date.now() - lastBeat < 2000) return;
  lastBody = body; lastBeat = Date.now();
  mjSend('bz', { gid: BZ.gid, n: BZ.n, pl: BZ.pl, s: BZ.s ? wire() : null });
  if (U) U.bzRender();
}
export function bzStart(n) {
  if (BZ.on) { U.toast(t('توجد لعبة باز جارية في المجلس')); return false; }
  Object.assign(BZ, { on: true, gid: Math.random().toString(36).slice(2, 9), host: P.uid, n: n === 4 ? 4 : 2, pl: [{ uid: P.uid, name: me().name || '?', bot: 0 }], s: null, at: Date.now(), hide: false });
  mjSend('chat', { x: t('بدأ تحدي الباز ({n} لاعبين).. ادخل والعب 🔔', { n: BZ.n }) });
  clearInterval(loop); loop = setInterval(hostTick, 150); beat(true); return true;
}
function hostTick() {
  if (!bzMine()) { clearInterval(loop); return; }
  const s = BZ.s;
  if (s) {
    buzzCore.tick(s, api);
    BZ.pl.forEach((p, i) => { if (p.bot && s.st !== 'over') { const a = buzzCore.bot(s, i, api); if (a) buzzCore.act(s, i, a, api); } });
    if (s.st === 'over') payOut();
  } else if (BZ.pl.length >= BZ.n) bzGo();
  beat(false);
}
export function bzGo() { // start the questions; empty places get computer players
  if (!bzMine() || BZ.s) return;
  const skip = new Set(BZ.pl.map((p) => p.uid)), here = members().filter((m) => isBot(m.uid) && !skip.has(m.uid));
  while (BZ.pl.length < BZ.n) {
    const m = here.shift(), b = m ? { uid: m.uid, name: m.name } : botCard(randomBot(skip));
    skip.add(b.uid); BZ.pl.push({ uid: b.uid, name: b.name, bot: 1 });
  }
  BZ.s = buzzCore.init(api, BZ.n); beat(true);
}
export function bzAgain() { if (!bzMine()) return; BZ.s = buzzCore.init(api, BZ.n); BZ.gid = BZ.gid.slice(0, 6) + Math.random().toString(36).slice(2, 4); paid = ''; beat(true); }
export function bzEnd() { if (bzMine()) mjSend('bz', { gid: BZ.gid, end: 1 }); bzClear(); if (U) U.bzRender(); }
function bzActIn(f, d) { // a player's press, at the host
  if (!bzMine() || d.gid !== BZ.gid || !d.a || typeof d.a !== 'object') return;
  const a = d.a, i = BZ.pl.findIndex((p) => p.uid === f.uid);
  if (a.k === 'join' && i < 0 && !BZ.s && BZ.pl.length < BZ.n) { BZ.pl.push({ uid: f.uid, name: String(f.name || '?').slice(0, 16), bot: 0 }); beat(true); return; }
  if (a.k === 'leave' && i > 0 && !BZ.s) { BZ.pl.splice(i, 1); beat(true); return; }
  if (BZ.s && i >= 0 && (a.k === 'bz' || a.k === 'a')) { buzzCore.act(BZ.s, i, { k: a.k, i: a.i | 0 }, api); beat(true); }
}

// ---------------------------------------------------------- everyone
export function bzAct(a) {
  if (!BZ.on) return;
  if (bzMine()) { if (a.k === 'leave') { bzEnd(); return; } if (BZ.s) { buzzCore.act(BZ.s, 0, a, api); beat(true); } return; }
  mjSend('bza', { gid: BZ.gid, a });
}
function bzIn(f, d) {
  const gid = String(d.gid || '').slice(0, 12); if (!gid) return;
  if (d.end) { if (BZ.on && BZ.host === f.uid) { bzClear(); U.toast(t('انتهت لعبة الباز')); U.bzRender(); } return; }
  if (bzMine()) return; // one game at a time: ours stays
  if (BZ.on && BZ.host !== f.uid && Date.now() - BZ.at < 10000) return;
  const pl = (Array.isArray(d.pl) ? d.pl : []).slice(0, 4).map((p) => ({ uid: String(p.uid || '').slice(0, 12), name: String(p.name || '?').slice(0, 16), bot: p.bot ? 1 : 0 }));
  const s0 = d.s && typeof d.s === 'object' ? scrub(d.s) : null, s = s0 && Array.isArray(s0.sc) ? s0 : null;
  if (s && s.dlLeft !== undefined) s.dl = Date.now() + (+s.dlLeft || 0);
  const fresh = BZ.gid !== gid;
  Object.assign(BZ, { on: true, gid, host: f.uid, n: d.n === 4 ? 4 : 2, pl, s, at: Date.now() });
  if (fresh) { BZ.hide = false; if (!BZ.s) U.sound('msg'); }
  if (s && s.st === 'over') payOut();
  if (!loop) loop = setInterval(() => { if (!BZ.on || bzMine()) return; if (Date.now() - BZ.at > 10000) { bzClear(); U.bzRender(); } }, 2000);
  U.bzRender();
}
function payOut() { // each player gets the normal game reward once
  const s = BZ.s, i = bzIdx(); if (!s || s.st !== 'over' || !s.over || i < 0 || paid === BZ.gid) return;
  paid = BZ.gid; const win = s.over.w === i;
  const others = BZ.pl.filter((p) => p.uid !== P.uid).map((p) => p.name).join('، ');
  const rw = reward('buzz', win ? 'win' : 'lose', { sc: [s.sc[i], Math.max(...s.sc.filter((_, k) => k !== i))], them: others, bot: BZ.pl.every((p) => p.bot || p.uid === P.uid) });
  U.sound(win ? 'win' : 'lose'); U.toast((win ? '🏆 ' + t('فزت!') : t('خسرت')) + ' · +' + rw.c);
}

// ---------------------------------------------------------- the panel in the majlis
export function bzHtml() {
  if (!BZ.on || BZ.hide) return BZ.on ? `<button class="bz-pill" data-bzshow>🔔 ${t('الباز')}</button>` : '';
  return '<div class="mjbz" data-mjbz><div class="bz-head"><b>🔔 ' + t('الباز') + '</b><small data-bzn></small><button class="ic" data-bzhide aria-label="' + t('صغّر') + '">–</button></div><div class="bz-body" data-bzbody></div></div>';
}
export function bzPaint(root) {
  const box = root && root.querySelector('[data-bzbody]'); if (!box) return;
  const mine = bzMine(), i = bzIdx(), s = BZ.s;
  root.querySelector('[data-bzn]').textContent = t('{n} لاعبين', { n: BZ.n });
  if (!s) { // waiting for players
    if (box._g) { box._g = null; box.innerHTML = ''; }
    const slots = [...Array(BZ.n)].map((_, k) => { const p = BZ.pl[k]; return `<span class="${p ? 'on' : ''}">${p ? esc(p.uid === P.uid ? t('أنت') : p.name) : t('مكان فارغ')}</span>`; }).join('');
    const btns = mine ? `<button class="btn-gold" data-bzgo>${BZ.pl.length < BZ.n ? t('ابدأ (الباقي حاسوب)') : t('ابدأ')}</button><button class="btn-ghost danger" data-bzend>${t('إلغاء')}</button>`
      : i >= 0 ? `<button class="btn-ghost" data-bzleave>${t('اخرج من اللعبة')}</button>` : BZ.pl.length < BZ.n ? `<button class="btn-gold" data-bzjoin>${t('العب')}</button>` : `<small>${t('اكتمل عدد اللعبة.. شاهد')}</small>`;
    const h = `<div class="bz-wait"><p>${t('من يعرف الإجابة يضغط الزر أولاً ثم يجيب.. الصحيح +1 والخطأ -1، وأول من يصل إلى 10 يفوز.')}</p><div class="bz-slots">${slots}</div><div class="row2">${btns}</div></div>`;
    if (box._h !== h) { box._h = h; box.innerHTML = h; }
    return;
  }
  if (box._g !== BZ.gid) { box._g = BZ.gid; box._h = ''; box.innerHTML = '<div class="g-host"></div><div class="bz-over" data-bzover></div>'; }
  buzzCore.view(box.firstChild, s, ctx);
  const ov = box.querySelector('[data-bzover]'), w = s.over ? BZ.pl[s.over.w] : null;
  const h = s.st === 'over' && w ? `<b>🏆 ${esc(w.uid === P.uid ? t('أنت الفائز!') : t('فاز {p}', { p: w.name }))}</b>${mine ? `<div class="row2"><button class="btn-gold" data-bzagain>${t('مباراة أخرى')}</button><button class="btn-ghost" data-bzend>${t('إغلاق')}</button></div>` : ''}` : '';
  if (ov._h !== h) { ov._h = h; ov.innerHTML = h; ov.classList.toggle('on', !!h); }
}
// clicks inside the panel; true when handled
export function bzClick(tg) {
  if (tg.closest('[data-bzhide]')) { BZ.hide = true; U.bzRender(true); return true; }
  if (tg.closest('[data-bzshow]')) { BZ.hide = false; U.bzRender(true); return true; }
  if (tg.closest('[data-bzjoin]')) { bzAct({ k: 'join' }); U.sound('tap'); return true; }
  if (tg.closest('[data-bzleave]')) { bzAct({ k: 'leave' }); U.sound('tap'); return true; }
  if (tg.closest('[data-bzgo]')) { bzGo(); return true; }
  if (tg.closest('[data-bzagain]')) { bzAgain(); return true; }
  if (tg.closest('[data-bzend]')) { bzEnd(); return true; }
  return false;
}
export const bzKey = () => (BZ.on ? BZ.gid + (BZ.hide ? 'h' : '') : '');
