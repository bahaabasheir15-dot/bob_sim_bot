// The room: 2 or 4 players. One of them (the host) runs the game and sends the others a snapshot of it;
// empty seats are played by the computer on the host's phone.
// Link: the direct WebRTC channel when the networks allow it, else a relay over public MQTT brokers.
// On top: chat, emoji reactions, voice (direct link only), room music, ping, and a practice bot.
//
// A game module is plain logic that only the host runs:
//   init(api) -> state            act(state, who, action, api)        tick(state, api)
//   bot(state, api) -> action|null (practice mode, plays as player 1)
// and a view that both phones run: view(el, state, ctx). Timers use state.dl (a deadline on the host's
// clock); the guest gets it as time left. Keys starting with "_" stay on the host (answers, secret words).
import { Peer } from 'peerjs';
import { relayOpen } from './relay.js';
import { scrub } from './scrub.js';
import { tunesInit, tuneStart, tuneStop, TUNES } from './tunes.js';
import { GAMES } from './games/index.js';
import { t, LANG } from './i18n.js';
import { skillScore } from './fair.js';

const PFX = 'lamma-room-';
const ICE = { iceServers: [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:stun2.l.google.com:19302'] },
  { urls: 'stun:stun.cloudflare.com:3478' },
  { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp' },
], sdpSemantics: 'unified-plan' };
export const OPTS = () => (typeof window !== 'undefined' && window.__peerOpts) || { debug: 0, config: ICE, pingInterval: 4000 };

export const RM = {
  st: 'idle', // idle | wait (room made, nobody yet) | lobby (players in, picking a game) | game
  host: false, bot: false, code: '', me: {}, them: { name: t('صديقك'), av: '🙂', frame: '' },
  peer: null, conn: null, relay: null, other: '', remoteId: '', greeted: false,
  gameId: '', gs: null, themMic: false, chat: [], ui: null,
  // seats: 2 or 4 players. seats[i] = the profile in seat i (0 = the host); bot seats have .bot = true
  n: 2, seats: [], mySeat: 0, micOn: {},
};
export const NET = { rtt: 0, last: 0 };
const ui = (k, ...a) => RM.ui && RM.ui[k] && RM.ui[k](...a);
export const meIdx = () => (RM.host || RM.bot ? 0 : RM.mySeat || 1);
// "side": where a seat sits on my screen (0 = me, then the others in seat order)
export const sideOf = (seat) => { const n = Math.max(2, RM.seats.length, RM.n); return (seat - meIdx() + n) % n; };
export const seatOf = (side) => { const n = Math.max(2, RM.seats.length, RM.n); return (meIdx() + side) % n; };
export const seatP = (seat) => (seat === meIdx() ? RM.me : RM.seats[seat]) || RM.them;
export const p2pOn = () => (RM.host ? GU.some((g) => g.conn && g.conn.open) : !!(RM.conn && RM.conn.open));
const linked = () => (RM.host ? GU.length > 0 : p2pOn() || !!RM.other);
export const roomOn = () => RM.bot || linked();
// the size of the next room / match (the game sheet sets it)
let NEXT_N = 2;
export function setSize(n) { NEXT_N = n === 4 ? 4 : 2; }
// host, before the game: change the room between 2 and 4 players (not below the people already in it)
export function roomSize(n) {
  n = n === 4 ? 4 : 2;
  if (!RM.host || RM.bot || RM.st === 'game') return false;
  if (RM.seats.filter((p) => p && !p.bot).length > n) return false;
  RM.n = n; pushSeats(); return true;
}
// who sits in an empty seat: a computer player (the screen gives a name and look)
let BOT_MAKER = null;
export function setBotMaker(f) { BOT_MAKER = f; }

// ------------------------------------------------ the link
// host: GU = the guests, each { k (its key), seat, conn (direct), rid (relay id), last, seen }
const GU = [];
let mid = 0, myK = '';
const seenIn = new Set(), seenOrder = [];
const fresh = (id) => { if (!id) return true; if (seenIn.has(id)) return false; seenIn.add(id); seenOrder.push(id); if (seenOrder.length > 500) seenIn.delete(seenOrder.shift()); return true; };
function relaySend(o) { if (RM.relay) try { RM.relay.send(o); } catch (e) { /* next time */ } }
function sendTo(g, o) {
  o = Object.assign({ mid: myK + (++mid) }, o);
  if (g.conn && g.conn.open) try { g.conn.send(o); return; } catch (e) { /* relay */ }
  relaySend(Object.assign({ to: g.k }, o));
}
function bcast(o) {
  o = Object.assign({ mid: myK + (++mid) }, o); let viaRelay = false;
  for (const g of GU) { if (g.conn && g.conn.open) try { g.conn.send(o); continue; } catch (e) { /* relay */ } viaRelay = true; }
  if (viaRelay) relaySend(o);
}
const send = (o) => {
  if (RM.host) { bcast(o); return; }
  o = Object.assign({ mid: myK + (++mid), k: myK }, o);
  if (RM.conn && RM.conn.open) try { RM.conn.send(o); return; } catch (e) { /* fall back */ }
  if (RM.relay && RM.other) RM.relay.send(o);
};
let beat = null, loop = null, tHello = null, tJoin = null, tOpen = null, lastIn = 0, seq = 0, gotSeq = -1, lastSent = '';
const seenAt = {}; // guest: when each game phase first showed up here (for fair reaction times)
const humans = () => RM.seats.filter((p) => p && !p.bot).length;
function themUpdate() {
  const mi = meIdx(), o = RM.seats.find((p, i) => i !== mi && p && !p.bot) || RM.seats.find((p, i) => i !== mi && p);
  if (o) RM.them = o;
  RM.themMic = Object.keys(RM.micOn).some((k) => +k !== mi && RM.micOn[k]);
  if (R.mic) callAll();
}
function seatsMsg() { return { t: 'seats', n: RM.n, list: RM.seats.map((p) => p && Object.assign({}, p, { photo: undefined })), ks: RM.seats.map((p, i) => (i === 0 ? '' : (GU.find((g) => g.seat === i) || {}).k || '')), pids: RM.seats.map((p, i) => (i === 0 ? (RM.peer && RM.peer.open ? RM.peer.id : '') : (GU.find((g) => g.seat === i) || {}).pid || '')), st: RM.st }; }
function pushSeats() { if (RM.host && !RM.bot) bcast(seatsMsg()); themUpdate(); ui('render'); }

// ------------------------------------------------ the game loop (host)
const api = {
  now: () => Date.now(),
  rnd: (n) => Math.floor(Math.random() * n),
  pick: (a) => a[Math.floor(Math.random() * a.length)],
  grace: () => (RM.bot ? 0 : Math.min(1500, NET.rtt + 250)),
  get bot() { return RM.bot; },
  get lang() { return LANG; },
  n: 2, guests: [1],
};
const game = () => GAMES.find((g) => g.id === RM.gameId);
function publicState(s, forGuest) {
  const o = {};
  for (const k in s) if (k[0] !== '_') o[k] = s[k];
  if (forGuest && s.dl) o.dlLeft = Math.max(0, s.dl - Date.now());
  return o;
}
function broadcast(force) {
  if (!RM.gs) return;
  const pub = publicState(RM.gs, true), body = JSON.stringify(publicState(RM.gs, false)); // the time left changes all the time; it is not a change
  const same = body === lastSent; lastSent = body;
  if ((!same || force) && GU.length) send({ t: 'snap', seq: ++seq, game: RM.gameId, s: pub, st: RM.st });
  if (!same) ui('render');
}
// the match stake (coins): chosen in the game sheet; friends who join by code play for the host's stake
let STAKE = null;
export const getStake = () => STAKE || 0;
export function setStake(n) { STAKE = n == null ? null : Math.max(0, Math.floor(+n || 0)); }
function matchStake() {
  if (!STAKE) return 0; if (RM.bot) return STAKE;
  let s = STAKE;
  for (const p of RM.seats) if (p && !p.bot && p !== RM.me) { const o = p.stk == null ? STAKE : p.stk, cap = p.cap == null ? STAKE : p.cap; s = Math.min(s, o, cap); }
  return Math.max(0, s);
}
const BOT_NAMES = ['سالم', 'نور', 'ريم', 'كريم', 'ليلى', 'عمر', 'هند', 'ياسر', 'سما', 'فارس'];
function fillSeats(n, G) {
  // humans keep their seats (host 0, guests 1..); the empty seats get computer players
  RM.seats = RM.seats.filter((p) => p && (!p.bot || RM.bot)).slice(0, n);
  const used = new Set(RM.seats.map((p) => p.name));
  for (let i = RM.seats.length; i < n; i++) {
    let p = BOT_MAKER ? BOT_MAKER(i, RM) : null;
    if (!p) { const nm = i === 1 ? t((G && G.botName) || 'الحاسوب') : t(BOT_NAMES.find((x) => !used.has(t(x))) || 'الحاسوب'); p = { name: nm, av: '🤖', frame: '', lv: 1 }; }
    used.add(p.name); RM.seats.push(Object.assign({}, p, { bot: true }));
  }
}
function startGame(id) {
  const G = GAMES.find((g) => g.id === id); if (!G) return;
  const n = G.only4 ? 4 : Math.max(RM.n === 4 ? 4 : 2, humans() > 2 ? 4 : 2);
  RM.n = n; fillSeats(n, G);
  api.n = n; api.guests = RM.seats.map((p, i) => (i > 0 && p && !p.bot ? i : -1)).filter((i) => i > 0);
  RM.gameId = id; RM.st = 'game'; RM.gs = G.init(api); RM.gs.stake = matchStake(); RM.gs.np = RM.gs.np || n; RM.gs.sc = RM.gs.sc || Array(n).fill(0); RM.gs.ph = RM.gs.ph || 1; RM.gs.phT = Date.now(); RM.gs.gid = Math.random().toString(36).slice(2, 8);
  pushSeats(); lastSent = ''; broadcast(true); ui('render');
  clearInterval(loop);
  loop = setInterval(() => {
    const g = game(); if (!g || !RM.gs) return;
    const ph = RM.gs.ph;
    g.tick(RM.gs, api); teamUp();
    if (!RM.gs.over && g.bot) RM.seats.forEach((p, i) => { if (i > 0 && p && p.bot && RM.gs && !RM.gs.over) { const a = g.bot(RM.gs, api, i); if (a) doAct(i, a, Date.now() - RM.gs.phT); } });
    if (RM.gs && RM.gs.ph !== ph) RM.gs.phT = Date.now();
    broadcast(false);
  }, 150);
}
// 4 players = 2 against 2: seats 0+2 and 1+3 are a team and share one score (each step adds what a player won to the
// partner too, so both always hold the team total); the winner of the match is the team with more points
const NATIVE_TEAMS = new Set(['xo', 'football', 'ludo', 'ludo4', 'shayeb']);
function teamUp() {
  const s = RM.gs; if (!s || !s.sc || s.sc.length !== 4 || NATIVE_TEAMS.has(RM.gameId)) return;
  s._tb = s._tb || [0, 0];
  for (const k of [0, 1]) { const a = k, b = k + 2, base = s._tb[k], tot = base + (s.sc[a] - base) + (s.sc[b] - base); s.sc[a] = s.sc[b] = tot; s._tb[k] = tot; }
  if (s.st === 'over' && s.over && !s.over.team) { const w = s.sc[0] === s.sc[1] ? -1 : s.sc[0] > s.sc[1] ? 0 : 1; s.over = w < 0 ? { w } : { w, team: [w, w + 2] }; }
}
function doAct(who, a, rt) {
  const g = game(); if (!g || !RM.gs || !a || typeof a !== 'object') return;
  const ph = RM.gs.ph;
  g.act(RM.gs, who, Object.assign({}, a, { rt: Math.max(0, +rt || 0) }), api);
  teamUp();
  if (RM.gs.ph !== ph) RM.gs.phT = Date.now();
  broadcast(false);
}
// what the screen calls when this player does something in the game
export function act(a) {
  if (!RM.gs || RM.st !== 'game') return;
  if (RM.host || RM.bot) doAct(0, a, Date.now() - RM.gs.phT);
  else send({ t: 'act', a, ph: RM.gs.ph, rt: Date.now() - (seenAt[RM.gs.ph] || Date.now()) });
}
// pick a game in the room (any player; the host starts it)
export function pickGame(id) {
  if (RM.host || RM.bot) startGame(id); else send({ t: 'pick', id });
}
function backToLobby() {
  clearInterval(loop); RM.gs = null; RM.gameId = '';
  RM.seats = RM.seats.filter((p) => p && !p.bot);
}
export function toLobby() {
  if (RM.bot) { backToLobby(); leave(); return; }
  if (RM.host) { backToLobby(); RM.st = GU.length ? 'lobby' : 'wait'; send({ t: 'lobby' }); pushSeats(); }
  else { send({ t: 'tolobby' }); }
  ui('render');
}
// the host can start before every seat is taken: the computer plays the empty ones
export const canStartNow = () => RM.host && !RM.bot && (RM.st === 'lobby' || RM.st === 'wait');

// ------------------------------------------------ link
function startBeat() {
  if (beat) return;
  beat = setInterval(() => {
    if (!linked()) return;
    send({ t: 'ping', ts: Date.now() });
    if (RM.host && RM.st === 'game') broadcast(true);
    if (RM.host && RM.st === 'lobby') { send({ t: 'lobby' }); bcast(seatsMsg()); }
    ui('net');
    if (RM.host) { for (const g of GU.slice()) if (Date.now() - g.last > 15000) dropGuest(g); }
    else if (lastIn && Date.now() - lastIn > 15000) gone();
  }, 1000);
}
// host: a guest left (or its phone went quiet)
function dropGuest(g, quiet) {
  const i = GU.indexOf(g); if (i < 0) return; GU.splice(i, 1);
  try { if (g.conn) g.conn.close(); } catch (e) { /* closed */ }
  const p = RM.seats[g.seat] || { name: t('صديقك') }; delete RM.micOn[g.seat];
  if (!quiet) addChat(-1, t('غادر {p}', { p: p.name }));
  if (!GU.length) { gone(); return; }
  if (RM.st === 'game' && RM.gs && RM.seats[g.seat]) { RM.seats[g.seat] = Object.assign({}, p, { bot: true }); ui('toast', t('غادر {p} — يكمل الحاسوب مكانه', { p: p.name })); }
  else { RM.seats.splice(g.seat, 1); GU.forEach((x) => { if (x.seat > g.seat) x.seat--; }); }
  pushSeats();
}
function gone() {
  lastIn = 0; clearInterval(loop);
  if (RM.gs && RM.gs.stake && RM.gs.st !== 'over') ui('forfeit', RM.gs.stake); // the others left a match for coins: the stake is yours
  if (RM.host) { for (const g of GU) try { if (g.conn) g.conn.close(); } catch (e) { /* closed */ } GU.length = 0; }
  const c = RM.conn; RM.conn = null; try { if (c) c.close(); } catch (e) { /* closed */ }
  RM.other = ''; RM.remoteId = ''; RM.greeted = false; stopVoice(); if (R.music && R.music.by === 1) musicOff(false);
  RM.gs = null; RM.gameId = ''; RM.micOn = {};
  if (RM.host) { RM.seats = [RM.me]; RM.st = 'wait'; addChat(-1, t('غادر {p}', { p: RM.them.name })); ui('toast', t('غادر {p} — الغرفة ما زالت مفتوحة بنفس الرمز', { p: RM.them.name })); }
  else if (RM.st !== 'idle') { RM.st = 'idle'; ui('status', t('غادر صديقك أو انقطع اتصاله')); }
  themUpdate(); ui('render');
}
const hello = () => ({ t: 'hi', k: myK, p: Object.assign({}, RM.me, { photo: undefined, stk: STAKE, cap: RM.cap, sk: skillScore() }), pid: RM.peer && RM.peer.open ? RM.peer.id : '' });
// guest: the direct link to the host
function wire(conn) {
  const old = RM.conn; RM.conn = conn;
  if (old && old !== conn) try { old.close(); } catch (e) { /* closed */ }
  conn.on('open', () => { if (RM.conn !== conn) return; conn.send(hello()); startBeat(); ui('net'); });
  conn.on('data', (d) => { if (RM.conn !== conn) return; lastIn = Date.now(); guestIn(d); });
  conn.on('close', () => { if (RM.conn !== conn) return; RM.conn = null; if (!linked()) gone(); else ui('net'); });
  conn.on('error', () => { /* the relay keeps going */ });
}
// host: a direct link from a guest; it says who it is in its first message
function wireGuest(conn) {
  let g = null;
  conn.on('data', (d) => {
    if (!d || typeof d !== 'object') return;
    if (!g || d.t === 'hi') { const k = String(d.k || ''); g = GU.find((x) => x.k === k) || null; if (!g && d.t === 'hi') g = addGuest(k, d); if (!g) return; if (g.conn && g.conn !== conn) try { g.conn.close(); } catch (e) { /* old */ } g.conn = conn; }
    hostIn(g, d);
  });
  conn.on('close', () => { if (g && g.conn === conn) g.conn = null; });
  conn.on('error', () => { /* the relay keeps going */ });
}
function addGuest(k, d) {
  if (!k) return null;
  if (RM.blocked && d.p && RM.blocked(String(d.p.uid || ''))) { relaySend({ t: 'bye', to: k }); return null; }
  const max = RM.n === 4 ? 4 : 2;
  if (RM.st === 'game' || RM.seats.filter((p) => p && !p.bot).length >= max) { relaySend({ t: 'full', to: k, busy: RM.st === 'game' }); return null; }
  const g = { k, seat: RM.seats.length, conn: null, rid: '', last: Date.now(), pid: '' };
  RM.seats.push(cleanP(d.p)); GU.push(g); return g;
}
function relayIn(d, from) {
  if (!d || typeof d !== 'object') return;
  if (RM.host) {
    let g = GU.find((x) => x.rid === from);
    if (!g && d.t === 'hi') { const k = String(d.k || ''); g = GU.find((x) => x.k === k) || addGuest(k, d); if (g) g.rid = from; }
    if (!g) return;
    hostIn(g, d); return;
  }
  if (d.to && d.to !== myK) return;
  if (!RM.other || d.t === 'seats' || d.t === 'hi') RM.other = from; else if (from !== RM.other) return;
  lastIn = Date.now(); startBeat(); guestIn(d);
}
const cleanP = (p) => ({ name: String((p && p.name) || t('صديقك')).slice(0, 16), av: String((p && p.av) || '🙂').slice(0, 4), frame: String((p && p.frame) || '').slice(0, 20), lv: Math.max(1, Math.min(999, +(p && p.lv) || 1)), vip: !!(p && p.vip),
  dice: String((p && p.dice) || '').slice(0, 12), bubble: String((p && p.bubble) || '').slice(0, 12), ent: String((p && p.ent) || '').slice(0, 12), charm: Math.max(0, +(p && p.charm) || 0),
  stk: p && p.stk != null ? Math.max(0, Math.floor(+p.stk || 0)) : null, cap: p && p.cap != null ? Math.max(0, Math.floor(+p.cap || 0)) : null,
  uid: String((p && p.uid) || '').replace(/\D/g, '').slice(0, 10), sex: p && (p.sex === 'm' || p.sex === 'f') ? p.sex : '', age: Math.max(0, Math.min(120, +(p && p.age) || 0)), deco: String((p && p.deco) || '').slice(0, 12), fx: String((p && p.fx) || '').slice(0, 12), bday: !!(p && p.bday),
  ...Object.fromEntries(['bg', 'tok', 'card', 'hang', 'ride'].map((k) => [k, String((p && p[k]) || '').replace(/[^a-z0-9]/g, '').slice(0, 12)])), vid: String((p && p.vid) || '').replace(/\D/g, '').slice(0, 10),
  bot: !!(p && p.bot) });
const okPhoto = (x) => typeof x === 'string' && x.length < 40000 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(x);
// host: a message from guest g
function hostIn(g, d) {
  if (!d || typeof d !== 'object' || !fresh(d.mid)) return;
  g.last = Date.now(); lastIn = Date.now(); startBeat();
  if (d.t === 'chat' || d.t === 'react' || d.t === 'gift') { const now = Date.now(); if (now - (g.rlT || 0) > 5000) { g.rlT = now; g.rlN = 0; } if (++g.rlN > 12) return; } // flood guard
  const w = g.seat, p = RM.seats[w];
  switch (d.t) {
    case 'ping': sendTo(g, { t: 'pong', ts: d.ts }); return;
    case 'pong': { const r = Date.now() - d.ts; NET.rtt = NET.rtt ? NET.rtt * 0.7 + r * 0.3 : r; NET.last = Date.now(); ui('net'); return; }
    case 'bye': dropGuest(g); return;
    case 'pid': if (d.pid) { g.pid = String(d.pid); if (w === 1) RM.remoteId = g.pid; pushSeats(); } return;
    case 'chat': { const x = String(d.x || '').slice(0, 140); bcast({ t: 'chat', w, x }); if (!RM.mutedThem) addChat(sideOf(w), x); return; }
    case 'react': { const e = String(d.e || '').slice(0, 4); bcast({ t: 'react', w, e }); if (!RM.mutedThem) ui('react', sideOf(w), e); return; }
    case 'mic': RM.micOn[w] = !!d.on; if (!d.on) R.talk[w] = 0; bcast({ t: 'mic', w, on: !!d.on }); themUpdate(); ui('render'); return;
    case 'vt': R.talk[w] = d.on ? performance.now() + 4000 : 0; bcast({ t: 'vt', w, on: !!d.on }); return;
    case 'music': musicFrom(d, w); bcast(Object.assign({}, d, { w })); return;
    case 'gift': { const id = String(d.id || '').slice(0, 12), q = Math.max(1, Math.min(520, +d.q || 1)), to = d.to == null ? 0 : d.to | 0; bcast({ t: 'gift', w, id, q, to }); ui('gift', sideOf(w), id, q, sideOf(to)); return; }
    case 'ph': if (okPhoto(d.d) && p) { p.photo = d.d; bcast({ t: 'ph', w, d: d.d }); ui('photo'); } return;
    case 'hi': {
      const ph = p && p.photo; RM.seats[w] = Object.assign(cleanP(d.p), { photo: ph }); if (d.pid) { g.pid = String(d.pid); if (w === 1) RM.remoteId = g.pid; }
      if (g.greeted) { pushSeats(); return; }
      g.greeted = true;
      // everyone's photos to the new one
      if (RM.me && RM.me.photo) setTimeout(() => sendTo(g, { t: 'ph', w: 0, d: RM.me.photo }), 400);
      RM.seats.forEach((q, i) => { if (i > 0 && i !== w && q && q.photo) setTimeout(() => sendTo(g, { t: 'ph', w: i, d: q.photo }), 600 + i * 200); });
      if (RM.st === 'wait') RM.st = 'lobby';
      send({ t: 'lobby' }); pushSeats();
      if (R.music) shareMusic();
      const np = RM.seats[w]; addChat(-1, t('دخل {p} الغرفة', { p: np.name })); ui('sound', 'join'); ui('enter', np); ui('render');
      return;
    }
    case 'act': if (RM.gs) doAct(w, d.a, d.ph === RM.gs.ph ? d.rt : 1e9); return; // from an older phase: the game ignores it as late
    case 'pick': if (RM.st !== 'game') startGame(String(d.id)); return;
    case 'tolobby': if (RM.st === 'game' && RM.gs && RM.gs.over) { backToLobby(); RM.st = 'lobby'; send({ t: 'lobby' }); pushSeats(); } return;
  }
}
// guest: a message from the host
function guestIn(d) {
  if (!d || typeof d !== 'object' || !fresh(d.mid)) return;
  if (d.to && d.to !== myK) return;
  // until the host gives me a seat, the room's messages to the others are not for me
  if (!RM.greeted && d.t !== 'seats' && d.t !== 'full' && !(d.t === 'bye' && d.to)) return;
  const w = d.w | 0, mine = d.w != null && w === meIdx();
  switch (d.t) {
    case 'ping': send({ t: 'pong', ts: d.ts }); return;
    case 'pong': { const r = Date.now() - d.ts; NET.rtt = NET.rtt ? NET.rtt * 0.7 + r * 0.3 : r; NET.last = Date.now(); ui('net'); return; }
    case 'bye': gone(); return;
    case 'full': clearInterval(tHello); leave(); ui('status', d.busy ? t('المباراة بدأت في هذه الغرفة.. انتظر حتى تنتهي ثم ادخل') : t('الغرفة ممتلئة')); ui('render'); return;
    case 'chat': if (!mine && !RM.mutedThem) addChat(sideOf(w), String(d.x || '').slice(0, 140)); return;
    case 'react': if (!mine && !RM.mutedThem) ui('react', sideOf(w), String(d.e || '').slice(0, 4)); return;
    case 'mic': if (!mine) { RM.micOn[w] = !!d.on; if (!d.on) R.talk[w] = 0; themUpdate(); ui('render'); } return;
    case 'vt': if (!mine) R.talk[w] = d.on ? performance.now() + 4000 : 0; return;
    case 'music': if (!mine) musicFrom(d, w); return;
    case 'gift': if (!mine) ui('gift', sideOf(w), String(d.id || '').slice(0, 12), Math.max(1, Math.min(520, +d.q || 1)), sideOf(d.to == null ? 0 : d.to | 0)); return;
    case 'ph': if (!mine && okPhoto(d.d) && RM.seats[w]) { RM.seats[w].photo = d.d; ui('photo'); } return;
    case 'seats': {
      const list = Array.isArray(d.list) ? d.list.slice(0, 4) : [], ks = Array.isArray(d.ks) ? d.ks : [];
      if (ks.indexOf(myK) < 1) return; // the seat list of a room I am not (yet) in
      const old = RM.seats; RM.n = d.n === 4 ? 4 : 2;
      RM.seats = list.map((p, i) => Object.assign(cleanP(p), { photo: (old.find((o) => o && o.uid && p && o.uid === p.uid && o.name === p.name) || {}).photo }));
      const mi = ks.indexOf(myK); if (mi > 0) RM.mySeat = mi;
      RM.pids = Array.isArray(d.pids) ? d.pids.map((x) => String(x || '')) : [];
      RM.remoteId = RM.pids[0] || RM.remoteId;
      if (!RM.greeted) {
        RM.greeted = true; clearInterval(tHello); RM.st = d.st === 'game' ? RM.st : 'lobby'; ui('status', '');
        if (RM.me && RM.me.photo) setTimeout(() => send({ t: 'ph', d: RM.me.photo }), 400);
        if (RM.peer && RM.peer.open) send({ t: 'pid', pid: RM.peer.id });
        if (R.music && R.music.by === 0) shareMusic();
        addChat(-1, t('دخلت الغرفة')); ui('sound', 'join'); ui('enter', RM.seats[0] || RM.them);
      }
      themUpdate(); ui('render'); return;
    }
    case 'lobby': if (RM.st !== 'lobby') { RM.st = 'lobby'; RM.gs = null; RM.gameId = ''; ui('render'); } return;
    case 'snap': {
      if (!(+d.seq > gotSeq)) return;
      const s = scrub(d.s); if (!s || typeof s !== 'object' || Array.isArray(s)) return;
      gotSeq = +d.seq;
      if (s.dlLeft !== undefined) s.dl = Date.now() + s.dlLeft - NET.rtt / 2;
      if (!RM.gs || RM.gs.gid !== s.gid) for (const k in seenAt) delete seenAt[k]; // a new match
      if (!seenAt[s.ph]) seenAt[s.ph] = Date.now();
      const same = RM.gs && JSON.stringify(Object.assign({}, RM.gs, { dl: 0, dlLeft: 0 })) === JSON.stringify(Object.assign({}, s, { dl: 0, dlLeft: 0 }));
      // keep my own clock unless it drifted
      if (RM.gs && s.dl && RM.gs.dl && Math.abs(RM.gs.dl - s.dl) < 400 && RM.gs.ph === s.ph) s.dl = RM.gs.dl;
      RM.gameId = d.game; RM.st = 'game'; RM.gs = s;
      if (!same) ui('render');
    }
  }
}

export function leave() {
  if (linked()) send({ t: 'bye' });
  clearInterval(beat); beat = null; clearInterval(loop); clearInterval(tHello); clearTimeout(tJoin); clearTimeout(tOpen);
  NET.rtt = 0; NET.last = 0; gotSeq = -1; lastIn = 0;
  stopVoice(); musicOff(false);
  for (const g of GU) try { if (g.conn) g.conn.close(); } catch (e) { /* closed */ } GU.length = 0;
  try { if (RM.conn) RM.conn.close(); } catch (e) { /* closed */ }
  try { if (RM.peer) RM.peer.destroy(); } catch (e) { /* gone */ }
  const r = RM.relay; if (r) setTimeout(() => { try { r.close(); } catch (e) { /* gone */ } }, 600);
  Object.assign(RM, { st: 'idle', host: false, bot: false, mm: false, code: '', them: { name: t('صديقك'), av: '🙂', frame: '' }, peer: null, conn: null, relay: null, other: '', remoteId: '', greeted: false, gameId: '', gs: null, themMic: false, chat: [], mutedThem: false, seats: [], mySeat: 0, micOn: {}, pids: [] });
  ui('render');
}
function keepAlive(peer) {
  peer.on('disconnected', () => { if (RM.peer === peer && !peer.destroyed) setTimeout(() => { try { if (peer.disconnected && !peer.destroyed) peer.reconnect(); } catch (e) { /* later */ } }, 600); });
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => {
  const p = RM.peer; if (!document.hidden && p && p.disconnected && !p.destroyed) try { p.reconnect(); } catch (e) { /* ignore */ }
});

export function hostRoom(me) {
  leave(); RM.host = true; RM.me = me; RM.n = NEXT_N; NEXT_N = 2; RM.seats = [me]; myK = 'h' + Math.random().toString(36).slice(2, 8);
  const code = String(1000 + Math.floor(Math.random() * 9000));
  ui('status', t('جارٍ إنشاء الغرفة…'));
  const ready = () => { if (RM.st !== 'idle' || RM.code) return; clearTimeout(tOpen); RM.code = code; RM.st = 'wait'; ui('status', ''); ui('render'); };
  const rl = RM.relay = relayOpen(code, 'h', (d, f) => { if (RM.relay === rl) relayIn(d, f); }, () => { if (RM.relay === rl && rl.up()) ready(); });
  const peer = new Peer(PFX + code, OPTS()); RM.peer = peer; listenCalls(peer); keepAlive(peer);
  peer.on('open', () => { ready(); if (GU.length) pushSeats(); });
  peer.on('connection', (c) => wireGuest(c));
  peer.on('error', () => { /* the relay is enough */ });
  tOpen = setTimeout(() => { if (!RM.code) ui('status', t('الخادم بطيء.. ما زلنا نحاول (تأكد من اتصالك بالإنترنت)')); }, 10000);
}
export function joinRoom(me, code) {
  setStake(null);
  leave(); RM.host = false; RM.me = me; RM.code = code; RM.remoteId = PFX + code; RM.mySeat = 1; myK = 'g' + Math.random().toString(36).slice(2, 10);
  ui('status', t('جارٍ الاتصال بالخادم…'));
  const t0 = Date.now();
  const rl = RM.relay = relayOpen(code, 'g', (d, f) => { if (RM.relay === rl) relayIn(d, f); }, () => { if (RM.relay === rl && !linked() && rl.up()) ui('status', t('نبحث عن الغرفة {c}…', { c: code })); });
  tHello = setInterval(() => {
    if (RM.greeted) { clearInterval(tHello); return; }
    if (RM.relay) RM.relay.send(Object.assign({ mid: myK + (++mid) }, hello()));
    const s = (Date.now() - t0) / 1000;
    if (s > 20) ui('status', t('لم نجد الغرفة {c} بعد. تأكد من الرمز وأن صديقك فتح الغرفة. (نواصل المحاولة تلقائياً)', { c: code }));
    if (s > 180) { clearInterval(tHello); ui('status', t('لم نجد الغرفة. أنشئوا غرفة جديدة وحاولوا مرة أخرى.')); }
  }, 2000);
  const peer = new Peer(OPTS()); RM.peer = peer; listenCalls(peer); keepAlive(peer);
  let tries = 0;
  const direct = () => { if (RM.peer !== peer || p2pOn() || ++tries > 3) return; wire(peer.connect(PFX + code, { reliable: true })); tJoin = setTimeout(direct, 8000); };
  peer.on('open', () => { direct(); if (RM.greeted) send({ t: 'pid', pid: peer.id }); });
  peer.on('error', () => { /* the relay is enough */ });
}
// practice: the phone plays every other seat
export function botRoom(me, gameId, persona) {
  leave(); RM.bot = true; RM.host = true; RM.me = me; RM.mm = !!persona; RM.n = NEXT_N; NEXT_N = 2; RM.seats = [me];
  const G = GAMES.find((g) => g.id === gameId);
  RM.them = persona ? { ...persona, av: '' } : { name: t((G && G.botName) || 'الحاسوب'), av: '🤖', frame: '', lv: 1 };
  const first = RM.them; const maker = BOT_MAKER;
  BOT_MAKER = (i, rm) => (i === 1 ? first : persona && maker ? maker(i, rm) : null);
  if (persona && Math.random() < 0.6) setTimeout(() => RM.bot && addChat(1, ['السلام عليكم', 'هيا بنا 🔥', 'بالتوفيق 🤝', 'هاي 👋', 'جاهز؟'][Math.floor(Math.random() * 5)]), 2500);
  startGame(gameId);
  BOT_MAKER = maker;
}

// ------------------------------------------------ chat and reactions
export const QUICK_AR = ['هيا بنا 🔥', 'هذه سهلة 😎', 'مجرد حظ 😂', 'مستحيل!', 'أحسنت 👏', 'مباراة أخرى؟', 'انتظرني', 'بالتوفيق 🤝', 'ستخسر 😏', 'GG 🏆'];
export const EMOJI = ['😂', '😎', '🔥', '👏', '😡', '😭', '❤️', '🤝', '🤯', '😴', '🥳', '👀'];
export const QUICK = () => QUICK_AR.map((q) => t(q));
const BOT_TALK = () => ['مجرد حظ 😂', 'أحسنت 👏', 'انتظرني', 'هيا بنا 🔥', 'ستخسر 😏'].map((q) => t(q));
function addChat(who, x) {
  if (!x) return; RM.chat.push({ who, x }); if (RM.chat.length > 80) RM.chat.shift();
  ui('chat', who, x);
}
export function chat(x) {
  x = String(x || '').trim().slice(0, 140); if (!x) return;
  addChat(0, x); send({ t: 'chat', w: meIdx(), x });
  if (RM.bot && Math.random() < 0.5) setTimeout(() => RM.bot && addChat(1, (() => { const b = BOT_TALK(); return b[Math.floor(Math.random() * b.length)]; })()), 1200 + Math.random() * 1500);
}
export function react(e) { ui('react', 0, e); send({ t: 'react', w: meIdx(), e }); }
export function gift(id, q = 1, to) { if (to == null || to < 0) to = Math.max(0, RM.seats.indexOf(RM.them)) || (meIdx() === 1 ? 0 : 1); ui('gift', 0, id, q, sideOf(to)); send({ t: 'gift', w: meIdx(), id, q, to }); }

// ------------------------------------------------ voice and music
const R = { ac: null, bus: null, vol: 0.5, spk: true, mic: false, micStream: null, outCalls: {}, inCalls: [], voices: [], meMeter: null, meters: [], myTalk: false, hangT: 0, talk: {},
  music: null, fileEl: null, fileDest: null, fileCall: null, musicIn: null };
export const AUDIO = R;
export { TUNES };
export function audio() {
  if (!R.ac) {
    const AC = window.AudioContext || window.webkitAudioContext; R.ac = new AC();
    R.master = R.ac.createGain(); R.master.gain.value = R.masterVol ?? 1; R.master.connect(R.ac.destination); // master volume (AudioManager)
    R.bus = R.ac.createGain(); R.bus.gain.value = R.vol; R.bus.connect(R.master); tunesInit(R.ac, R.bus);
  }
  if (R.ac.state === 'suspended') R.ac.resume().catch(() => {});
  return R.ac;
}
function meter(stream) {
  try { const src = audio().createMediaStreamSource(stream), an = R.ac.createAnalyser(); an.fftSize = 512; src.connect(an); return { an, buf: new Uint8Array(512) }; } catch (e) { return null; }
}
function level(m) {
  if (!m) return 0; m.an.getByteTimeDomainData(m.buf);
  let s = 0; for (let i = 0; i < m.buf.length; i++) { const v = (m.buf[i] - 128) / 128; s += v * v; } return Math.sqrt(s / m.buf.length);
}
export function talking() {
  const now = performance.now();
  if (R.mic && level(R.meMeter) > 0.03) R.hangT = now + 350;
  const t = now < R.hangT; if (t !== R.myTalk) { R.myTalk = t; send({ t: 'vt', w: meIdx(), on: t }); }
  // who else talks: the seat's own "talking" flag (several players) or the sound level (one other player)
  const seats = {}, lv = R.meters.reduce((m, x) => Math.max(m, level(x)), 0);
  for (const k in RM.micOn) if (RM.micOn[k] && +k !== meIdx()) seats[sideOf(+k)] = R.spk && (now < (R.talk[k] || 0) || (Object.keys(RM.micOn).length <= 2 && lv > 0.02));
  return { me: R.myTalk, them: Object.values(seats).some(Boolean), seats };
}
function listenCalls(peer) {
  peer.on('call', (call) => {
    call.answer();
    const k = (call.metadata && call.metadata.k) || 'voice';
    call.on('stream', (st) => {
      const a = new Audio(); a.srcObject = st; a.autoplay = true;
      if (k === 'music') { if (R.musicIn) { R.musicIn.pause(); R.musicIn.srcObject = null; } R.musicIn = a; a.volume = R.vol; }
      else { a.muted = !R.spk || RM.mutedThem; R.voices.push(a); const m = meter(st); if (m) R.meters.push(m); }
      a.play().catch(() => {});
    });
    R.inCalls.push(call);
  });
}
function stopVoice() {
  for (const k in R.outCalls) try { R.outCalls[k].close(); } catch (e) { /* closed */ }
  for (const c of R.inCalls) try { c.close(); } catch (e) { /* closed */ }
  R.inCalls.length = 0; R.outCalls = {}; R.meters = []; R.talk = {};
  for (const a of R.voices) { a.pause(); a.srcObject = null; } R.voices.length = 0; R.meMeter = null;
  if (R.micStream) { R.micStream.getTracks().forEach((t) => t.stop()); R.micStream = null; }
  R.mic = false; RM.themMic = false;
}
export async function mic(on) {
  if (!on) { if (R.micStream) R.micStream.getTracks().forEach((t) => { t.enabled = false; }); R.mic = false; RM.micOn[meIdx()] = false; send({ t: 'mic', w: meIdx(), on: false }); ui('render'); return false; }
  if (RM.bot) { ui('toast', t('الميكروفون للعب مع صديقك')); return false; }
  if (!linked()) { ui('toast', t('انتظر دخول صديقك إلى الغرفة')); return false; }
  if (!RM.peer || !RM.peer.open || !voiceTargets().length) { ui('toast', t('الصوت يحتاج اتصالاً مباشراً.. غير متاح على هذه الشبكة الآن')); return false; }
  if (!p2pOn()) ui('toast', t('شبكتكم لا تسمح بالاتصال المباشر.. قد لا يصل الصوت'));
  try {
    audio();
    if (!R.micStream) R.micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    R.micStream.getTracks().forEach((t) => { t.enabled = true; }); if (!R.meMeter) R.meMeter = meter(R.micStream);
    callAll();
    R.mic = true; RM.micOn[meIdx()] = true; send({ t: 'mic', w: meIdx(), on: true }); ui('render'); return true;
  } catch (e) { ui('toast', t('الميكروفون غير متاح.. اسمح للتطبيق باستخدام الميكروفون')); R.mic = false; ui('render'); return false; }
}
// voice goes straight to every other player's phone (each one calls the others)
function voiceTargets() {
  if (RM.host) return GU.map((g) => g.pid).filter(Boolean);
  return (RM.pids || []).filter((p, i) => p && i !== meIdx()).concat(RM.pids && RM.pids.length ? [] : [RM.remoteId]).filter(Boolean);
}
function callAll() {
  if (!R.micStream || !RM.peer || !RM.peer.open) return;
  for (const id of voiceTargets()) if (!R.outCalls[id]) { const c = RM.peer.call(id, R.micStream, { metadata: { k: 'voice' } }); if (!c) continue; R.outCalls[id] = c; c.on('close', () => { if (R.outCalls[id] === c) delete R.outCalls[id]; }); }
}
export function speaker(on) { R.spk = on; for (const a of R.voices) a.muted = !on || RM.mutedThem; ui('render'); }
// mute the other player: no voice, chat or reactions from them
export function muteThem(on) { RM.mutedThem = !!on; for (const a of R.voices) a.muted = !R.spk || RM.mutedThem; ui('render'); }
export function volume(v) { R.vol = v; if (R.bus) R.bus.gain.value = v; if (R.musicIn) R.musicIn.volume = v; }
function musicOff(tell) {
  tuneStop();
  if (R.fileEl) { R.fileEl.pause(); try { URL.revokeObjectURL(R.fileEl.src); } catch (e) { /* ignore */ } R.fileEl = null; }
  try { if (R.fileCall) [].concat(R.fileCall).forEach((c) => c && c.close()); } catch (e) { /* closed */ } R.fileCall = null;
  if (R.musicIn) { R.musicIn.pause(); R.musicIn.srcObject = null; R.musicIn = null; }
  R.music = null; if (tell) send({ t: 'music', w: meIdx(), k: 'off' }); ui('render');
}
function shareMusic() {
  const m = R.music; if (!m) return;
  if (m.k === 'tune') send({ t: 'music', w: meIdx(), k: 'tune', id: m.id });
  if (m.k === 'file') { send({ t: 'music', w: meIdx(), k: 'file', name: m.name }); streamFile(); }
  if (m.k === 'yt') send({ t: 'music', w: meIdx(), k: 'yt', id: m.id, off: Date.now() - m.at });
}
function streamFile() {
  if (!R.fileDest || !linked() || !RM.peer || !RM.peer.open) return;
  try { if (R.fileCall) [].concat(R.fileCall).forEach((c) => c && c.close()); } catch (e) { /* closed */ }
  R.fileCall = voiceTargets().map((id) => RM.peer.call(id, R.fileDest.stream, { metadata: { k: 'music' } })).filter(Boolean);
}
export function tune(id) {
  musicOff(false); audio(); tuneStart(id);
  R.music = { k: 'tune', id, name: (TUNES.find((x) => x.id === id) || {}).name, by: 0 }; shareMusic(); ui('render');
}
export function song(file) {
  if (!file) return; musicOff(false); audio();
  const el = new Audio(); el.src = URL.createObjectURL(file); el.loop = true;
  const src = R.ac.createMediaElementSource(el); src.connect(R.bus);
  R.fileDest = R.ac.createMediaStreamDestination(); src.connect(R.fileDest);
  R.fileEl = el; el.play().catch(() => ui('toast', t('هذا الملف لا يعمل')));
  R.music = { k: 'file', name: String(file.name || t('أغنية')).replace(/\.[^.]+$/, '').slice(0, 40), by: 0 }; shareMusic(); ui('render');
}
export function musicStop() { musicOff(true); }
// a YouTube link: both phones open the official player at the same second
export function ytMusic(id) {
  if (!/^[\w-]{11}$/.test(String(id))) return; musicOff(false);
  R.music = { k: 'yt', id, at: Date.now(), name: 'YouTube', by: 0 }; shareMusic(); ui('render');
}
function musicFrom(d, w) {
  if (d.k === 'off') { musicOff(false); return; }
  tuneStop(); if (R.fileEl) { R.fileEl.pause(); R.fileEl = null; } try { if (R.fileCall) [].concat(R.fileCall).forEach((c) => c && c.close()); } catch (e) { /* closed */ }
  if (d.k === 'tune') { audio(); tuneStart(d.id); R.music = { k: 'tune', id: d.id, name: (TUNES.find((x) => x.id === d.id) || {}).name, by: 1 }; }
  if (d.k === 'file') R.music = { k: 'file', name: String(d.name || t('أغنية')).slice(0, 40), by: 1 };
  if (d.k === 'yt') { if (!/^[\w-]{11}$/.test(String(d.id))) return; R.music = { k: 'yt', id: String(d.id), at: Date.now() - Math.max(0, Math.min(36e5, +d.off || 0)), name: 'YouTube', by: 1 }; }
  ui('toast', t('شغّل {p}: {m}', { p: (RM.seats[w] || RM.them).name, m: t(R.music.name) })); ui('render');
}
