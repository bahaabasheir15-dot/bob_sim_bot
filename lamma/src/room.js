// The room: two players, one of them (the host) runs the game and sends the other a snapshot of it.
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
import { tunesInit, tuneStart, tuneStop, TUNES } from './tunes.js';
import { GAMES } from './games/index.js';
import { t, LANG } from './i18n.js';

const PFX = 'lamma-room-';
const ICE = { iceServers: [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:stun2.l.google.com:19302'] },
  { urls: 'stun:stun.cloudflare.com:3478' },
  { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp' },
], sdpSemantics: 'unified-plan' };
export const OPTS = () => (typeof window !== 'undefined' && window.__peerOpts) || { debug: 0, config: ICE, pingInterval: 4000 };

export const RM = {
  st: 'idle', // idle | wait (room made, nobody yet) | lobby (both in, picking a game) | game
  host: false, bot: false, code: '', me: {}, them: { name: t('صديقك'), av: '🙂', frame: '' },
  peer: null, conn: null, relay: null, other: '', remoteId: '', greeted: false,
  gameId: '', gs: null, themMic: false, chat: [], ui: null,
};
export const NET = { rtt: 0, last: 0 };
const ui = (k, ...a) => RM.ui && RM.ui[k] && RM.ui[k](...a);
export const meIdx = () => (RM.host || RM.bot ? 0 : 1);
export const p2pOn = () => !!(RM.conn && RM.conn.open);
const linked = () => p2pOn() || !!RM.other;
export const roomOn = () => RM.bot || linked();
const send = (o) => {
  if (p2pOn()) try { RM.conn.send(o); return; } catch (e) { /* fall back */ }
  if (RM.relay && RM.other) RM.relay.send(o);
};
let beat = null, loop = null, tHello = null, tJoin = null, tOpen = null, lastIn = 0, seq = 0, gotSeq = -1, lastSent = '';
const seenAt = {}; // guest: when each game phase first showed up here (for fair reaction times)

// ------------------------------------------------ the game loop (host)
const api = {
  now: () => Date.now(),
  rnd: (n) => Math.floor(Math.random() * n),
  pick: (a) => a[Math.floor(Math.random() * a.length)],
  grace: () => (RM.bot ? 0 : Math.min(1500, NET.rtt + 250)),
  get bot() { return RM.bot; },
  get lang() { return LANG; },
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
  if (!same || force) send({ t: 'snap', seq: ++seq, game: RM.gameId, s: pub, st: RM.st });
  if (!same) ui('render');
}
// the match stake (coins): chosen in the game sheet; a friend who joins by code plays for the host's stake
let STAKE = null;
export function setStake(n) { STAKE = n == null ? null : Math.max(0, Math.floor(+n || 0)); }
function matchStake() {
  if (!STAKE) return 0; if (RM.bot) return STAKE;
  const th = RM.them || {}, o = th.stk == null ? STAKE : th.stk, cap = th.cap == null ? STAKE : th.cap;
  return Math.max(0, Math.min(STAKE, o, cap));
}
function startGame(id) {
  const G = GAMES.find((g) => g.id === id); if (!G) return;
  RM.gameId = id; RM.st = 'game'; RM.gs = G.init(api); RM.gs.stake = matchStake(); RM.gs.sc = RM.gs.sc || [0, 0]; RM.gs.ph = RM.gs.ph || 1; RM.gs.phT = Date.now(); RM.gs.gid = Math.random().toString(36).slice(2, 8);
  lastSent = ''; broadcast(true); ui('render');
  clearInterval(loop);
  loop = setInterval(() => {
    const g = game(); if (!g || !RM.gs) return;
    const ph = RM.gs.ph;
    g.tick(RM.gs, api);
    if (RM.bot && !RM.gs.over && g.bot) { const a = g.bot(RM.gs, api); if (a) doAct(1, a, Date.now() - RM.gs.phT); }
    if (RM.gs.ph !== ph) RM.gs.phT = Date.now();
    broadcast(false);
  }, 150);
}
function doAct(who, a, rt) {
  const g = game(); if (!g || !RM.gs || !a || typeof a !== 'object') return;
  const ph = RM.gs.ph;
  g.act(RM.gs, who, Object.assign({}, a, { rt: Math.max(0, +rt || 0) }), api);
  if (RM.gs.ph !== ph) RM.gs.phT = Date.now();
  broadcast(false);
}
// what the screen calls when this player does something in the game
export function act(a) {
  if (!RM.gs || RM.st !== 'game') return;
  if (RM.host || RM.bot) doAct(0, a, Date.now() - RM.gs.phT);
  else send({ t: 'act', a, ph: RM.gs.ph, rt: Date.now() - (seenAt[RM.gs.ph] || Date.now()) });
}
// pick a game in the room (either player; the host starts it)
export function pickGame(id) {
  if (RM.host || RM.bot) startGame(id); else send({ t: 'pick', id });
}
export function toLobby() {
  clearInterval(loop); RM.gs = null; RM.gameId = '';
  if (RM.bot) { leave(); return; }
  RM.st = 'lobby'; if (RM.host) send({ t: 'lobby' }); else send({ t: 'tolobby' });
  ui('render');
}

// ------------------------------------------------ link
function startBeat() {
  if (beat) return;
  beat = setInterval(() => {
    if (!linked()) return;
    send({ t: 'ping', ts: Date.now() });
    if (RM.host && RM.st === 'game') broadcast(true);
    if (RM.host && RM.st === 'lobby') send({ t: 'lobby' });
    ui('net');
    if (lastIn && Date.now() - lastIn > 15000) gone();
  }, 1000);
}
function gone() {
  lastIn = 0; clearInterval(loop);
  if (RM.gs && RM.gs.stake && RM.gs.st !== 'over') ui('forfeit', RM.gs.stake); // the other one left a match for coins: the stake is yours
  const c = RM.conn; RM.conn = null; try { if (c) c.close(); } catch (e) { /* closed */ }
  RM.other = ''; RM.remoteId = ''; RM.greeted = false; stopVoice(); if (R.music && R.music.by === 1) musicOff(false);
  RM.gs = null; RM.gameId = '';
  if (RM.host) { RM.st = 'wait'; addChat(-1, t('غادر {p}', { p: RM.them.name })); ui('toast', t('غادر {p} — الغرفة ما زالت مفتوحة بنفس الرمز', { p: RM.them.name })); }
  else if (RM.st !== 'idle') { RM.st = 'idle'; ui('status', t('غادر صديقك أو انقطع اتصاله')); }
  ui('render');
}
const hello = () => ({ t: 'hi', p: Object.assign({}, RM.me, { photo: undefined, stk: STAKE, cap: RM.cap }), pid: RM.peer && RM.peer.open ? RM.peer.id : '' });
function wire(conn) {
  const old = RM.conn; RM.conn = conn;
  if (old && old !== conn) try { old.close(); } catch (e) { /* closed */ }
  conn.on('open', () => { if (RM.conn !== conn) return; if (!RM.host) conn.send(hello()); startBeat(); ui('net'); });
  conn.on('data', (d) => { if (RM.conn !== conn) return; lastIn = Date.now(); onData(d); });
  conn.on('close', () => { if (RM.conn !== conn) return; RM.conn = null; if (!linked()) gone(); else ui('net'); });
  conn.on('error', () => { /* the relay keeps going */ });
}
function relayIn(d, from) {
  if (!d || typeof d !== 'object') return;
  if (d.t === 'hi') {
    if (RM.host && RM.other && RM.other !== from && lastIn && Date.now() - lastIn < 15000) return; // full
    RM.other = from;
  } else if (from !== RM.other) return;
  lastIn = Date.now(); startBeat(); onData(d);
}
const cleanP = (p) => ({ name: String((p && p.name) || t('صديقك')).slice(0, 16), av: String((p && p.av) || '🙂').slice(0, 4), frame: String((p && p.frame) || '').slice(0, 20), lv: Math.max(1, Math.min(999, +(p && p.lv) || 1)), vip: !!(p && p.vip),
  dice: String((p && p.dice) || '').slice(0, 12), bubble: String((p && p.bubble) || '').slice(0, 12), ent: String((p && p.ent) || '').slice(0, 12), charm: Math.max(0, +(p && p.charm) || 0),
  stk: p && p.stk != null ? Math.max(0, Math.floor(+p.stk || 0)) : null, cap: p && p.cap != null ? Math.max(0, Math.floor(+p.cap || 0)) : null,
  uid: String((p && p.uid) || '').replace(/\D/g, '').slice(0, 10), sex: p && (p.sex === 'm' || p.sex === 'f') ? p.sex : '', age: Math.max(0, Math.min(120, +(p && p.age) || 0)), deco: String((p && p.deco) || '').slice(0, 12), fx: String((p && p.fx) || '').slice(0, 12), bday: !!(p && p.bday),
  ...Object.fromEntries(['bg', 'tok', 'card', 'hang', 'ride'].map((k) => [k, String((p && p[k]) || '').replace(/[^a-z0-9]/g, '').slice(0, 12)])), vid: String((p && p.vid) || '').replace(/\D/g, '').slice(0, 10) });
const okPhoto = (x) => typeof x === 'string' && x.length < 40000 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(x);
function onData(d) {
  if (!d || typeof d !== 'object') return;
  switch (d.t) {
    case 'ping': send({ t: 'pong', ts: d.ts }); return;
    case 'pong': { const r = Date.now() - d.ts; NET.rtt = NET.rtt ? NET.rtt * 0.7 + r * 0.3 : r; NET.last = Date.now(); ui('net'); return; }
    case 'bye': gone(); return;
    case 'pid': if (RM.host && d.pid) RM.remoteId = String(d.pid); return;
    case 'chat': if (!RM.mutedThem) addChat(1, String(d.x || '').slice(0, 140)); return;
    case 'react': if (!RM.mutedThem) ui('react', 1, String(d.e || '').slice(0, 4)); return;
    case 'mic': RM.themMic = !!d.on; if (!d.on) R.themTalk = false; ui('render'); return;
    case 'vt': R.themTalk = !!d.on; R.themTalkT = performance.now() + 4000; return;
    case 'music': musicFrom(d); return;
    case 'gift': ui('gift', 1, String(d.id || '').slice(0, 12), Math.max(1, Math.min(520, +d.q || 1))); return;
    case 'ph': if (okPhoto(d.d)) { RM.them.photo = d.d; ui('photo'); } return;
    case 'hi': {
      if (RM.blocked && d.p && RM.blocked(String(d.p.uid || ''))) { send({ t: 'bye' }); if (!RM.host) { leave(); ui('status', t('لقد حظرت هذا الشخص')); ui('render'); } return; }
      const ph = RM.greeted ? RM.them.photo : ''; RM.them = cleanP(d.p); RM.them.photo = ph; if (RM.host && d.pid) RM.remoteId = String(d.pid);
      if (RM.me && RM.me.photo) setTimeout(() => send({ t: 'ph', d: RM.me.photo }), 400);
      if (RM.greeted) { if (RM.host) send(hello()); ui('render'); return; }
      RM.greeted = true; clearInterval(tHello);
      if (RM.host) { send(hello()); RM.st = 'lobby'; send({ t: 'lobby' }); } else { RM.st = 'lobby'; ui('status', ''); }
      if (R.music && R.music.by === 0) shareMusic();
      addChat(-1, t('دخل {p} الغرفة', { p: RM.them.name })); ui('sound', 'join'); ui('enter', RM.them); ui('render');
      return;
    }
  }
  if (RM.host) {
    if (d.t === 'act' && RM.gs && d.ph === RM.gs.ph) doAct(1, d.a, d.rt);
    else if (d.t === 'act' && RM.gs) doAct(1, d.a, 1e9); // from an older phase: the game ignores it as late
    if (d.t === 'pick') startGame(String(d.id));
    if (d.t === 'tolobby' && RM.st === 'game' && RM.gs && RM.gs.over) { clearInterval(loop); RM.gs = null; RM.gameId = ''; RM.st = 'lobby'; send({ t: 'lobby' }); ui('render'); }
    return;
  }
  // guest: mirror the host
  if (d.t === 'lobby') { if (RM.st !== 'lobby') { RM.st = 'lobby'; RM.gs = null; RM.gameId = ''; ui('render'); } return; }
  if (d.t === 'snap') {
    if (d.seq <= gotSeq) return;
    gotSeq = d.seq;
    const s = d.s;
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

export function leave() {
  if (linked()) send({ t: 'bye' });
  clearInterval(beat); beat = null; clearInterval(loop); clearInterval(tHello); clearTimeout(tJoin); clearTimeout(tOpen);
  NET.rtt = 0; NET.last = 0; gotSeq = -1; lastIn = 0;
  stopVoice(); musicOff(false);
  try { if (RM.conn) RM.conn.close(); } catch (e) { /* closed */ }
  try { if (RM.peer) RM.peer.destroy(); } catch (e) { /* gone */ }
  const r = RM.relay; if (r) setTimeout(() => { try { r.close(); } catch (e) { /* gone */ } }, 600);
  Object.assign(RM, { st: 'idle', host: false, bot: false, mm: false, code: '', them: { name: t('صديقك'), av: '🙂', frame: '' }, peer: null, conn: null, relay: null, other: '', remoteId: '', greeted: false, gameId: '', gs: null, themMic: false, chat: [], mutedThem: false });
  ui('render');
}
function keepAlive(peer) {
  peer.on('disconnected', () => { if (RM.peer === peer && !peer.destroyed) setTimeout(() => { try { if (peer.disconnected && !peer.destroyed) peer.reconnect(); } catch (e) { /* later */ } }, 600); });
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => {
  const p = RM.peer; if (!document.hidden && p && p.disconnected && !p.destroyed) try { p.reconnect(); } catch (e) { /* ignore */ }
});

export function hostRoom(me) {
  leave(); RM.host = true; RM.me = me;
  const code = String(1000 + Math.floor(Math.random() * 9000));
  ui('status', t('جارٍ إنشاء الغرفة…'));
  const ready = () => { if (RM.st !== 'idle' || RM.code) return; clearTimeout(tOpen); RM.code = code; RM.st = 'wait'; ui('status', ''); ui('render'); };
  const rl = RM.relay = relayOpen(code, 'h', (d, f) => { if (RM.relay === rl) relayIn(d, f); }, () => { if (RM.relay === rl && rl.up()) ready(); });
  const peer = new Peer(PFX + code, OPTS()); RM.peer = peer; listenCalls(peer); keepAlive(peer);
  peer.on('open', ready);
  peer.on('connection', (c) => { if (p2pOn()) { c.close(); return; } wire(c); });
  peer.on('error', () => { /* the relay is enough */ });
  tOpen = setTimeout(() => { if (!RM.code) ui('status', t('الخادم بطيء.. ما زلنا نحاول (تأكد من اتصالك بالإنترنت)')); }, 10000);
}
export function joinRoom(me, code) {
  setStake(null);
  leave(); RM.host = false; RM.me = me; RM.code = code; RM.remoteId = PFX + code;
  ui('status', t('جارٍ الاتصال بالخادم…'));
  const t0 = Date.now();
  const rl = RM.relay = relayOpen(code, 'g', (d, f) => { if (RM.relay === rl) relayIn(d, f); }, () => { if (RM.relay === rl && !linked() && rl.up()) ui('status', t('نبحث عن الغرفة {c}…', { c: code })); });
  tHello = setInterval(() => {
    if (RM.greeted) { clearInterval(tHello); return; }
    if (RM.relay) RM.relay.send(hello());
    const s = (Date.now() - t0) / 1000;
    if (s > 20) ui('status', t('لم نجد الغرفة {c} بعد. تأكد من الرمز وأن صديقك فتح الغرفة. (نواصل المحاولة تلقائياً)', { c: code }));
    if (s > 180) { clearInterval(tHello); ui('status', t('لم نجد الغرفة. أنشئوا غرفة جديدة وحاولوا مرة أخرى.')); }
  }, 2000);
  const peer = new Peer(OPTS()); RM.peer = peer; listenCalls(peer); keepAlive(peer);
  let tries = 0;
  const direct = () => { if (RM.peer !== peer || p2pOn() || ++tries > 3) return; wire(peer.connect(PFX + code, { reliable: true })); tJoin = setTimeout(direct, 8000); };
  peer.on('open', () => { direct(); if (RM.other) send({ t: 'pid', pid: peer.id }); });
  peer.on('error', () => { /* the relay is enough */ });
}
// practice: the phone plays as player 2
export function botRoom(me, gameId, persona) {
  leave(); RM.bot = true; RM.host = true; RM.me = me; RM.mm = !!persona;
  const G = GAMES.find((g) => g.id === gameId);
  RM.them = persona ? { ...persona, av: '' } : { name: t((G && G.botName) || 'الحاسوب'), av: '🤖', frame: '', lv: 1 };
  if (persona && Math.random() < 0.6) setTimeout(() => RM.bot && addChat(1, ['السلام عليكم', 'هيا بنا 🔥', 'بالتوفيق 🤝', 'هاي 👋', 'جاهز؟'][Math.floor(Math.random() * 5)]), 2500);
  startGame(gameId);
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
  addChat(0, x); send({ t: 'chat', x });
  if (RM.bot && Math.random() < 0.5) setTimeout(() => RM.bot && addChat(1, (() => { const b = BOT_TALK(); return b[Math.floor(Math.random() * b.length)]; })()), 1200 + Math.random() * 1500);
}
export function react(e) { ui('react', 0, e); send({ t: 'react', e }); }
export function gift(id, q = 1) { ui('gift', 0, id, q); send({ t: 'gift', id, q }); }

// ------------------------------------------------ voice and music
const R = { ac: null, bus: null, vol: 0.5, spk: true, mic: false, micStream: null, outCall: null, inCalls: [], voices: [], meMeter: null, themMeter: null, myTalk: false, hangT: 0, themTalk: false, themTalkT: 0,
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
  const t = now < R.hangT; if (t !== R.myTalk) { R.myTalk = t; send({ t: 'vt', on: t }); }
  if (R.themTalk && now > R.themTalkT) R.themTalk = false;
  return { me: R.myTalk, them: R.spk && RM.themMic && (R.themTalk || level(R.themMeter) > 0.02) };
}
function listenCalls(peer) {
  peer.on('call', (call) => {
    call.answer();
    const k = (call.metadata && call.metadata.k) || 'voice';
    call.on('stream', (st) => {
      const a = new Audio(); a.srcObject = st; a.autoplay = true;
      if (k === 'music') { if (R.musicIn) { R.musicIn.pause(); R.musicIn.srcObject = null; } R.musicIn = a; a.volume = R.vol; }
      else { a.muted = !R.spk || RM.mutedThem; R.voices.push(a); R.themMeter = meter(st); }
      a.play().catch(() => {});
    });
    R.inCalls.push(call);
  });
}
function stopVoice() {
  try { if (R.outCall) R.outCall.close(); } catch (e) { /* closed */ }
  for (const c of R.inCalls) try { c.close(); } catch (e) { /* closed */ }
  R.inCalls.length = 0; R.outCall = null;
  for (const a of R.voices) { a.pause(); a.srcObject = null; } R.voices.length = 0; R.themMeter = R.meMeter = null;
  if (R.micStream) { R.micStream.getTracks().forEach((t) => t.stop()); R.micStream = null; }
  R.mic = false; RM.themMic = false;
}
export async function mic(on) {
  if (!on) { if (R.micStream) R.micStream.getTracks().forEach((t) => { t.enabled = false; }); R.mic = false; send({ t: 'mic', on: false }); ui('render'); return false; }
  if (RM.bot) { ui('toast', t('الميكروفون للعب مع صديقك')); return false; }
  if (!linked()) { ui('toast', t('انتظر دخول صديقك إلى الغرفة')); return false; }
  if (!RM.peer || !RM.peer.open || !RM.remoteId) { ui('toast', t('الصوت يحتاج اتصالاً مباشراً.. غير متاح على هذه الشبكة الآن')); return false; }
  if (!p2pOn()) ui('toast', t('شبكتكم لا تسمح بالاتصال المباشر.. قد لا يصل الصوت'));
  try {
    audio();
    if (!R.micStream) R.micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    R.micStream.getTracks().forEach((t) => { t.enabled = true; }); if (!R.meMeter) R.meMeter = meter(R.micStream);
    if (!R.outCall) { R.outCall = RM.peer.call(RM.remoteId, R.micStream, { metadata: { k: 'voice' } }); R.outCall.on('close', () => { R.outCall = null; }); }
    R.mic = true; send({ t: 'mic', on: true }); ui('render'); return true;
  } catch (e) { ui('toast', t('الميكروفون غير متاح.. اسمح للتطبيق باستخدام الميكروفون')); R.mic = false; ui('render'); return false; }
}
export function speaker(on) { R.spk = on; for (const a of R.voices) a.muted = !on || RM.mutedThem; ui('render'); }
// mute the other player: no voice, chat or reactions from them
export function muteThem(on) { RM.mutedThem = !!on; for (const a of R.voices) a.muted = !R.spk || RM.mutedThem; ui('render'); }
export function volume(v) { R.vol = v; if (R.bus) R.bus.gain.value = v; if (R.musicIn) R.musicIn.volume = v; }
function musicOff(tell) {
  tuneStop();
  if (R.fileEl) { R.fileEl.pause(); try { URL.revokeObjectURL(R.fileEl.src); } catch (e) { /* ignore */ } R.fileEl = null; }
  try { if (R.fileCall) R.fileCall.close(); } catch (e) { /* closed */ } R.fileCall = null;
  if (R.musicIn) { R.musicIn.pause(); R.musicIn.srcObject = null; R.musicIn = null; }
  R.music = null; if (tell) send({ t: 'music', k: 'off' }); ui('render');
}
function shareMusic() {
  const m = R.music; if (!m) return;
  if (m.k === 'tune') send({ t: 'music', k: 'tune', id: m.id });
  if (m.k === 'file') { send({ t: 'music', k: 'file', name: m.name }); streamFile(); }
  if (m.k === 'yt') send({ t: 'music', k: 'yt', id: m.id, off: Date.now() - m.at });
}
function streamFile() {
  if (!R.fileDest || !linked() || !RM.peer || !RM.peer.open || !RM.remoteId) return;
  try { if (R.fileCall) R.fileCall.close(); } catch (e) { /* closed */ }
  R.fileCall = RM.peer.call(RM.remoteId, R.fileDest.stream, { metadata: { k: 'music' } });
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
function musicFrom(d) {
  if (d.k === 'off') { musicOff(false); return; }
  tuneStop(); if (R.fileEl) { R.fileEl.pause(); R.fileEl = null; } try { if (R.fileCall) R.fileCall.close(); } catch (e) { /* closed */ }
  if (d.k === 'tune') { audio(); tuneStart(d.id); R.music = { k: 'tune', id: d.id, name: (TUNES.find((x) => x.id === d.id) || {}).name, by: 1 }; }
  if (d.k === 'file') R.music = { k: 'file', name: String(d.name || t('أغنية')).slice(0, 40), by: 1 };
  if (d.k === 'yt') { if (!/^[\w-]{11}$/.test(String(d.id))) return; R.music = { k: 'yt', id: String(d.id), at: Date.now() - Math.max(0, Math.min(36e5, +d.off || 0)), name: 'YouTube', by: 1 }; }
  ui('toast', t('شغّل {p}: {m}', { p: RM.them.name, m: t(R.music.name) })); ui('render');
}
