// "حروف وكلمات": a two-player word duel. A letter shows up; the first player to send a word that starts
// with it takes the round. First to 5 points wins. The room works like the team mode (4-digit code over
// PeerJS) but on its own connection, so it does not touch the city game. One phone (the host) runs the
// match and tells the other one what happened. Words are not checked against a dictionary: the other player
// can object to a word ("مش كلمة") twice per match, which cancels that point.
import { Peer } from 'peerjs';
import { tunesInit, tuneStart, tuneStop, TUNES } from './tunes.js';
import { relayOpen } from './relay.js';

const PFX = 'dashgrab-words-';
// more ways through home routers and mobile networks: several STUN servers plus the free PeerJS relay
export const ICE = { iceServers: [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:stun2.l.google.com:19302'] },
  { urls: 'stun:stun.cloudflare.com:3478' },
  { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp' },
], sdpSemantics: 'unified-plan' };
const OPTS = () => (typeof window !== 'undefined' && window.__peerOpts) || { debug: 0, config: ICE, pingInterval: 4000 };
let tJoin = null, tOpen = null;
// Android pauses the app while you send the code on WhatsApp: the link to the broker drops. Reconnect it
// (same room code) as soon as the player is back.
function keepAlive(peer) {
  peer.on('disconnected', () => { if (W.peer === peer && !peer.destroyed) setTimeout(() => { try { if (peer.disconnected && !peer.destroyed) peer.reconnect(); } catch (e) { /* retry next time */ } }, 600); });
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => {
  const p = W.peer; if (!document.hidden && p && p.disconnected && !p.destroyed) try { p.reconnect(); } catch (e) { /* ignore */ }
});
export const LETTERS = 'ا ب ت ج ح خ د ر ز س ش ص ط ع ف ق ك ل م ن ه و ي'.split(' ');
export const TARGET = 5, ROUND_S = 20, PAUSE_S = 4, CHALLENGES = 2;

// words the practice bot knows (also a fair sample of what counts)
const BOT = {
  ا: 'اسد ارنب اسكندرية امريكا انف اخ ام ابريق', ب: 'بيت باب بطة بحر برتقان بلح بنطلون بقرة', ت: 'تفاح تمر تمساح تليفون ترابيزة تونس توت',
  ج: 'جمل جزر جبنة جبل جزمة جرس جيب', ح: 'حصان حمار حلم حديقة حوت حمام حجر', خ: 'خروف خيار خبز خوخ خاتم خريطة خيمة',
  د: 'دب دجاجة دولاب دبوس دمياط دكتور دقيق', ر: 'رمان راديو رجل رصاص رز ريشة رغيف', ز: 'زرافة زيتون زر زبدة زهرة زلطة',
  س: 'سمك سيارة سرير سكر سلم سماء سوهاج', ش: 'شمس شجرة شباك شاي شنطة شوكة شارع', ص: 'صقر صابون صندوق صورة صحن صبح',
  ط: 'طيارة طماطم طاولة طبق طنطا طريق طوب', ع: 'عصفور عنب عربية عسل عين عمارة عصير', ف: 'فيل فراولة فلوس فستان فول فار فرن',
  ق: 'قطة قلم قمر قميص قلب قهوة قطر', ك: 'كلب كرسي كتاب كورة كمثرى كوباية كبدة', ل: 'لبن ليمون لعبة لحمة لسان لوح',
  م: 'موز مصر مكتب مفتاح مطبخ مخدة مرايه', ن: 'نمر نار نخلة نضارة نجمة نهر نعناع', ه: 'هرم هدية هدهد هلال هوا هندسة',
  و: 'ورد وزة ولد وش وسادة ورقة وحش', ي: 'يمامة يد يوسفي يخت يمن يوم ياسمين',
};

const norm = (s) => String(s || '').replace(/[ً-ْـ]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/\s+/g, ' ').trim();
// a word is fine if it is Arabic, two letters or more, starts with the letter and was not used before
export function check(word, letter, used) {
  const w = norm(word);
  if (w.length < 2) return 'اكتب كلمة حرفين أو أكتر';
  if (!/^[ء-ي ]+$/.test(w)) return 'اكتب بالعربي بس';
  if (w[0] !== norm(letter)) return 'لازم تبدأ بحرف ' + letter;
  if (used.includes(w)) return 'الكلمة دي اتقالت قبل كده';
  return '';
}

export const W = {
  peer: null, conn: null, relay: null, other: '', remoteId: '', host: false, bot: false, code: '', name: '', them: 'صاحبك',
  st: 'idle', // idle | wait (room made) | ready | round | pause | over
  themMic: false, chat: [],
  sc: [0, 0], n: 0, letter: '', endsAt: 0, used: [], last: null, ch: [CHALLENGES, CHALLENGES], winner: -1,
  ui: null, // set by the screen: { status(s), render(), feed(text, cls), bad(msg) }
};
const me = () => (W.host || W.bot ? 0 : 1); // the host is player 0
const ui = (k, ...a) => W.ui && W.ui[k] && W.ui[k](...a);
// two ways to reach the friend: the direct WebRTC channel (fast, but many networks block it) and the relay
export const p2pOn = () => !!(W.conn && W.conn.open);
const linked = () => p2pOn() || !!W.other;
const send = (o) => {
  if (p2pOn()) try { W.conn.send(o); return; } catch (e) { /* fall back to the relay */ }
  if (W.relay && W.other) W.relay.send(o);
};
let tRound = null, tNext = null, tBot = null;
let tJudge = null, beat = null, seq = 0, gotSeq = -1, lastIn = 0, tHello = null;
const clearT = () => { clearTimeout(tRound); clearTimeout(tNext); clearTimeout(tBot); clearTimeout(tJudge); tJudge = null; };
// network: round-trip time measured with pings both ways (shown in the room and used to be fair)
export const NET = { rtt: 0, last: 0 };
const grace = () => Math.min(1500, NET.rtt + 250);
function startBeat() {
  if (beat) return;
  beat = setInterval(() => {
    if (!linked()) return;
    send({ t: 'ping', ts: Date.now() });
    if (W.host && W.st !== 'idle' && W.st !== 'wait') share(null, true); // the guest re-syncs every second even if a message was late
    ui('net');
    if (lastIn && Date.now() - lastIn > 15000) gone(); // nothing heard for 15 s: the friend is gone
  }, 1000);
}
// the friend left or the link died
function gone() {
  clearT(); lastIn = 0;
  const c = W.conn; W.conn = null; try { if (c) c.close(); } catch (e) { /* closed */ }
  W.other = ''; W.remoteId = ''; W.greeted = false; stopVoice(); if (R.music && R.music.by === 1) musicOff(false);
  if (W.host) { W.st = 'wait'; Object.assign(W, { sc: [0, 0], n: 0, used: [], last: null, winner: -1 }); ui('toast', W.them + ' خرج — الأوضة لسه مفتوحة بنفس الكود'); addChat(-1, W.them + ' خرج'); ui('render'); }
  else if (W.st !== 'idle') { W.st = 'idle'; ui('status', 'صاحبك خرج أو النت قطع عنده'); ui('render'); }
}

export function wLeave() {
  if (linked()) send({ t: 'bye' });
  clearT(); clearInterval(beat); beat = null; clearInterval(tHello); clearTimeout(tJoin); clearTimeout(tOpen); NET.rtt = 0; NET.last = 0; gotSeq = -1; lastIn = 0; pend.length = 0;
  stopVoice(); musicOff(false);
  try { if (W.conn) W.conn.close(); } catch (e) { /* closed */ }
  try { if (W.peer) W.peer.destroy(); } catch (e) { /* gone */ }
  const r = W.relay; if (r) setTimeout(() => { try { r.close(); } catch (e) { /* gone */ } }, 600); // let the goodbye out first
  Object.assign(W, { them: 'صاحبك', themMic: false, chat: [], peer: null, conn: null, relay: null, other: '', remoteId: '', greeted: false, bot: false, st: 'idle', code: '', sc: [0, 0], n: 0, letter: '', used: [], last: null, winner: -1 });
  ui('render');
}
function hello() { return { t: 'hi', name: W.name, pid: W.peer && W.peer.open ? W.peer.id : '' }; }
function wire(conn) {
  const old = W.conn; W.conn = conn;
  if (old && old !== conn) try { old.close(); } catch (e) { /* closed */ }
  conn.on('open', () => { if (W.conn !== conn) return; if (!W.host) conn.send(hello()); startBeat(); ui('net'); });
  conn.on('data', (d) => { if (W.conn !== conn) return; lastIn = Date.now(); onData(d); });
  // the direct channel closed: carry on over the relay if we still have it
  conn.on('close', () => { if (W.conn !== conn) return; W.conn = null; if (!linked()) gone(); else ui('net'); });
  conn.on('error', () => { /* the relay keeps the game going */ });
}
function relayIn(d, from) {
  if (!d || typeof d !== 'object') return;
  if (d.t === 'hi') {
    if (W.host && W.other && W.other !== from && lastIn && Date.now() - lastIn < 15000) return; // the room is full
    W.other = from;
  } else if (from !== W.other) return; // an old guest or another room with the same code
  lastIn = Date.now(); startBeat();
  onData(d);
}
const errMsg = (e) => (e.type === 'network' || e.type === 'server-error' || e.type === 'socket-error' ? 'مفيش نت أو السيرفر مش راد' : e.type === 'browser-incompatible' ? 'الجهاز ده مش بيدعم اللعب مع صاحب' : 'حصلت مشكلة: ' + e.type);

export function wHost(name) {
  wLeave(); W.host = true; W.name = name;
  const code = String(1000 + Math.floor(Math.random() * 9000));
  ui('status', 'بنعمل الأوضة…');
  const ready = () => { if (W.st !== 'idle' || W.code) return; clearTimeout(tOpen); W.code = code; W.st = 'wait'; ui('status', ''); ui('render'); };
  const rl = W.relay = relayOpen(code, 'h', (d, f) => { if (W.relay === rl) relayIn(d, f); }, () => { if (W.relay === rl && rl.up()) ready(); });
  // the direct way too, when the networks allow it (also needed for voice)
  const peer = new Peer(PFX + code, OPTS()); W.peer = peer; listenCalls(peer); keepAlive(peer);
  peer.on('open', ready);
  peer.on('connection', (c) => { if (p2pOn()) { c.close(); return; } wire(c); });
  peer.on('error', () => { /* the relay is enough to play */ });
  tOpen = setTimeout(() => { if (!W.code) ui('status', 'السيرفر بطيء.. لسه بنحاول (اتأكد إن النت شغال)'); }, 10000);
}
export function wJoin(name, code) {
  wLeave(); W.host = false; W.name = name; W.code = code; W.remoteId = PFX + code;
  ui('status', 'بنكلم السيرفر…');
  const t0 = Date.now();
  const rl = W.relay = relayOpen(code, 'g', (d, f) => { if (W.relay === rl) relayIn(d, f); }, () => { if (W.relay === rl && !linked() && rl.up()) ui('status', 'بندور على الأوضة ' + code + '…'); });
  // say hello every 2 s until the host answers (it may be in WhatsApp right now)
  tHello = setInterval(() => {
    if (linked()) { clearInterval(tHello); return; }
    if (W.relay) W.relay.send(hello());
    const s = (Date.now() - t0) / 1000;
    if (s > 20) ui('status', 'لسه مش لاقيين الأوضة ' + code + '. اتأكد من الكود، وإن صاحبك فاتح اللعبة على شاشة الأوضة. (بنحاول لوحدنا)');
    if (s > 180) { clearInterval(tHello); ui('status', 'مالقيناش الأوضة. اعملوا أوضة جديدة وجربوا تاني.'); }
  }, 2000);
  const peer = new Peer(OPTS()); W.peer = peer; listenCalls(peer); keepAlive(peer);
  let tries = 0;
  const direct = () => { if (W.peer !== peer || p2pOn() || ++tries > 3) return; wire(peer.connect(PFX + code, { reliable: true })); tJoin = setTimeout(direct, 8000); };
  peer.on('open', () => { direct(); if (W.other) send({ t: 'pid', pid: peer.id }); });
  peer.on('error', () => { /* the relay is enough to play */ });
}
// practice against the phone
export function wBot(name) { wLeave(); W.bot = true; W.host = true; W.name = name; W.them = 'الكمبيوتر'; startMatch(); }
// the room comes before the match: chat, voice and music
function room(d) {
  if (d.t === 'chat') { addChat(1, String(d.x || '').slice(0, 120)); return true; }
  if (d.t === 'react') { ui('react', 1, String(d.e || '').slice(0, 4)); return true; }
  if (d.t === 'mic') { W.themMic = !!d.on; if (!d.on) R.themTalk = false; ui('render'); return true; }
  if (d.t === 'vt') { R.themTalk = !!d.on; R.themTalkT = performance.now() + 4000; return true; }
  if (d.t === 'music') { musicFrom(d); return true; }
  return false;
}

function onData(d) {
  if (!d || typeof d !== 'object') return;
  if (d.t === 'ping') { send({ t: 'pong', ts: d.ts }); return; }
  if (d.t === 'pong') { const r = Date.now() - d.ts; NET.rtt = NET.rtt ? NET.rtt * 0.7 + r * 0.3 : r; NET.last = Date.now(); ui('net'); return; }
  if (room(d)) return;
  if (d.t === 'bye') { gone(); return; }
  if (d.t === 'pid') { if (W.host && d.pid) W.remoteId = String(d.pid); return; }
  if (d.t === 'hi') {
    W.them = String(d.name || 'صاحبك').slice(0, 16);
    if (W.host && d.pid) W.remoteId = String(d.pid);
    if (W.greeted) { if (W.host) send(hello()); return; } // the same hello again (sent both ways or repeated)
    W.greeted = true; clearInterval(tHello);
    if (W.host) { send(hello()); startMatch(); } else { ui('status', 'متوصل مع ' + W.them); ui('render'); }
    if (R.music && R.music.by === 0) shareMusic(); // a friend who joins hears what is already playing
    addChat(-1, W.them + ' دخل الأوضة');
    return;
  }
  if (W.host) {
    if (d.t === 'ans') answer(1, String(d.w || '').slice(0, 30), d.n, +d.rt || 0);
    if (d.t === 'ch') challenge(1);
    if (d.t === 'again') startMatch();
    return;
  }
  // the guest just mirrors what the host says
  if (d.t === 'late') { W.sent = null; ui('late', d.why === 'beat' ? W.them + ' سبقك بكلمة' : 'اتأخرت.. الجولة كانت خلصت'); ui('render'); return; }
  if (d.t === 'state') {
    if (d.seq <= gotSeq) return; // an older message that arrived late
    gotSeq = d.seq;
    const newRound = d.n !== W.n || (d.st === 'round' && W.st !== 'round');
    Object.assign(W, { st: d.st, sc: d.sc, n: d.n, letter: d.letter, used: d.used, last: d.last, ch: d.ch, winner: d.winner });
    if (d.st === 'round' && newRound) W.seenAt = Date.now(); // my reaction time counts from when I saw the letter
    if (d.st !== 'round') W.sent = null;
    const ends = Date.now() + (d.left || 0) * 1000 - NET.rtt / 2;
    if (newRound || Math.abs(ends - W.endsAt) > 400) W.endsAt = ends;
    if (d.ev) event(d.ev);
    ui('render');
  }
}
function event(ev) { ui('event', ev, ev.who === me()); }

// ------------------------------------------------ host side: the match
function share(ev, quiet) {
  const left = W.st === 'round' ? Math.max(0, (W.endsAt - Date.now()) / 1000) : 0;
  send({ t: 'state', seq: ++seq, st: W.st, sc: W.sc, n: W.n, letter: W.letter, used: W.used, last: W.last, ch: W.ch, winner: W.winner, left, ev });
  if (ev) event(ev);
  if (!quiet) ui('render');
}
function startMatch() {
  clearT(); pend.length = 0; Object.assign(W, { sc: [0, 0], n: 0, used: [], last: null, ch: [CHALLENGES, CHALLENGES], winner: -1, st: 'pause' });
  ui('status', ''); share(null); tNext = setTimeout(nextRound, 1500);
}
function nextRound() {
  clearT();
  const prev = W.letter; let L; do L = LETTERS[Math.floor(Math.random() * LETTERS.length)]; while (L === prev);
  W.n++; W.letter = L; W.st = 'round'; W.endsAt = Date.now() + ROUND_S * 1000; W.t0 = Date.now(); pend.length = 0;
  share(null);
  // the guest saw the letter a little later than me: give their answer that much extra time
  tRound = setTimeout(() => { if (W.st !== 'round' || tJudge) return; W.st = 'pause'; share({ k: 'none', letter: W.letter }); tNext = setTimeout(nextRound, PAUSE_S * 1000); }, ROUND_S * 1000 + (W.bot ? 0 : grace()));
  if (W.bot) {
    const list = (BOT[L] || '').split(' ').filter((w) => w && !W.used.includes(norm(w)));
    if (list.length && Math.random() < 0.85) tBot = setTimeout(() => answer(1, list[Math.floor(Math.random() * list.length)], W.n, Date.now() - W.t0), (5 + Math.random() * 10) * 1000);
  }
}
// Fair judging over a slow network: each answer carries the player's own reaction time (from the moment
// they saw the letter). The first valid answer opens a short window (about one round trip); then the
// fastest reaction wins, whichever answer reached this phone first.
const pend = [];
function answer(who, word, n, rt) {
  const late = (why) => { if (who === 1 && !W.bot) send({ t: 'late', why, n }); };
  if (n !== W.n || W.st !== 'round' || rt > ROUND_S * 1000 + 300) { late('end'); return; }
  if (check(word, W.letter, W.used) || pend.some((p) => p.who === who)) return;
  pend.push({ who, w: word, rt });
  if (W.bot) { judge(); return; }
  if (!tJudge) tJudge = setTimeout(judge, grace());
}
function judge() {
  tJudge = null; if (W.st !== 'round' || !pend.length) return;
  pend.sort((a, b) => a.rt - b.rt);
  const win = pend[0];
  for (const p of pend.slice(1)) if (p.who === 1 && !W.bot) send({ t: 'late', why: 'beat', n: W.n });
  pend.length = 0; award(win.who, win.w);
}
function award(who, word) {
  clearT();
  const w = norm(word); W.used.push(w); W.sc[who]++; W.last = { who, w, n: W.n };
  if (W.sc[who] >= TARGET) { W.st = 'over'; W.winner = who; share({ k: 'win', who, w }); share({ k: 'over', who }); return; }
  W.st = 'pause'; share({ k: 'win', who, w });
  tNext = setTimeout(nextRound, PAUSE_S * 1000);
}
function challenge(who) {
  const L = W.last;
  // you can object until the round after that word ends
  if (!L || L.who === who || L.n < W.n - (W.st === 'round' ? 1 : 0) || W.ch[who] <= 0) return;
  if (tJudge) return; // not while a round is being judged
  W.ch[who]--; W.sc[L.who]--; W.used = W.used.filter((x) => x !== L.w); W.last = null;
  if (W.st === 'round') { share({ k: 'void', who, w: L.w }); return; }
  W.winner = -1; clearT(); W.st = 'pause'; share({ k: 'void', who, w: L.w });
  tNext = setTimeout(nextRound, 2000);
}

// ------------------------------------------------ what the screen calls
export function wSend(word) {
  if (W.st !== 'round') return 'استنى الحرف الجاي';
  const bad = check(word, W.letter, W.used); if (bad) return bad;
  if (W.sent === W.n) return 'بعتّ كلمتك.. استنى النتيجة';
  if (W.host) answer(0, word, W.n, Date.now() - W.t0);
  else { W.sent = W.n; send({ t: 'ans', w: word, n: W.n, rt: Date.now() - (W.seenAt || Date.now()) }); ui('render'); }
  return '';
}
export function wChallenge() {
  if (W.host) challenge(0); else send({ t: 'ch' });
}
export function wAgain() { if (W.host) startMatch(); else send({ t: 'again' }); }
export const wMe = me;
export const wOn = () => W.bot || linked();

// ------------------------------------------------ room: chat
export const QUICK = ['يلا بينا 🔥', 'سهلة دي 😎', 'حظ بس 😂', 'مستحيل!', 'شاطر 👏', 'ماتش كمان؟', 'استنى عليا', 'بالتوفيق 🤝'];
export const EMOJI = ['😂', '😎', '🔥', '👏', '😡', '😭', '❤️', '🤝'];
function addChat(who, x) {
  if (!x) return; W.chat.push({ who, x, t: Date.now() }); if (W.chat.length > 60) W.chat.shift();
  ui('chat', who, x);
}
export function wChat(x) {
  x = String(x || '').trim().slice(0, 120); if (!x) return;
  addChat(0, x); send({ t: 'chat', x });
  if (W.bot && Math.random() < 0.5) setTimeout(() => addChat(1, QUICK[Math.floor(Math.random() * QUICK.length)]), 1200 + Math.random() * 1500);
}
export function wReact(e) { ui('react', 0, e); send({ t: 'react', e }); }

// ------------------------------------------------ room: one audio context for voice levels and music
const R = { ac: null, bus: null, vol: 0.6, spk: true, mic: false, micStream: null, outCall: null, inCalls: [], voices: [], meMeter: null, themMeter: null, myTalk: false, hangT: 0, themTalk: false, themTalkT: 0,
  music: null, fileEl: null, fileCall: null, musicIn: null };
export const ROOM = R;
function audio() {
  if (!R.ac) {
    const AC = window.AudioContext || window.webkitAudioContext; R.ac = new AC();
    R.bus = R.ac.createGain(); R.bus.gain.value = R.vol; R.bus.connect(R.ac.destination); tunesInit(R.ac, R.bus);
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
// who is talking right now (the glow around the seat)
export function wTalking() {
  const now = performance.now();
  if (R.mic && level(R.meMeter) > 0.03) R.hangT = now + 350;
  const t = now < R.hangT; if (t !== R.myTalk) { R.myTalk = t; send({ t: 'vt', on: t }); }
  if (R.themTalk && now > R.themTalkT) R.themTalk = false;
  return { me: R.myTalk, them: R.spk && W.themMic && (R.themTalk || level(R.themMeter) > 0.02) };
}
function listenCalls(peer) {
  peer.on('call', (call) => {
    call.answer();
    const k = (call.metadata && call.metadata.k) || 'voice';
    call.on('stream', (st) => {
      const a = new Audio(); a.srcObject = st; a.autoplay = true;
      if (k === 'music') { if (R.musicIn) { R.musicIn.pause(); R.musicIn.srcObject = null; } R.musicIn = a; a.volume = R.vol; }
      else { a.muted = !R.spk; R.voices.push(a); R.themMeter = meter(st); }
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
  R.mic = false; W.themMic = false;
}
export async function wMic(on) {
  if (!on) { if (R.micStream) R.micStream.getTracks().forEach((t) => { t.enabled = false; }); R.mic = false; send({ t: 'mic', on: false }); ui('render'); return false; }
  if (!linked()) { ui('toast', W.bot ? 'المايك للعب مع صاحبك بس' : 'استنى صاحبك يدخل الأوضة'); return false; }
  if (!W.peer || !W.peer.open || !W.remoteId) { ui('toast', 'الصوت محتاج اتصال مباشر.. مش متاح على الشبكة دي دلوقتي'); return false; }
  if (!p2pOn()) ui('toast', 'النت عندكم مش بيسمح باتصال مباشر.. الصوت ممكن مايوصلش');
  try {
    audio();
    if (!R.micStream) R.micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    R.micStream.getTracks().forEach((t) => { t.enabled = true; }); if (!R.meMeter) R.meMeter = meter(R.micStream);
    if (!R.outCall) { R.outCall = W.peer.call(W.remoteId, R.micStream, { metadata: { k: 'voice' } }); R.outCall.on('close', () => { R.outCall = null; }); }
    R.mic = true; send({ t: 'mic', on: true }); ui('render'); return true;
  } catch (e) { ui('toast', 'المايك مش متاح.. اسمح للعبة تستخدم المايك'); R.mic = false; ui('render'); return false; }
}
export function wSpeaker(on) { R.spk = on; for (const a of R.voices) a.muted = !on; ui('render'); }
export function wVolume(v) { R.vol = v; if (R.bus) R.bus.gain.value = v; if (R.musicIn) R.musicIn.volume = v; }

// ------------------------------------------------ room: music. Built-in tunes play on both phones;
// a song from your phone is streamed to your friend over the call.
export { TUNES };
function musicOff(tell) {
  tuneStop();
  if (R.fileEl) { R.fileEl.pause(); URL.revokeObjectURL(R.fileEl.src); R.fileEl = null; }
  try { if (R.fileCall) R.fileCall.close(); } catch (e) { /* closed */ } R.fileCall = null;
  if (R.musicIn) { R.musicIn.pause(); R.musicIn.srcObject = null; R.musicIn = null; }
  R.music = null; if (tell) send({ t: 'music', k: 'off' }); ui('render');
}
function shareMusic() {
  const m = R.music; if (!m) return;
  if (m.k === 'tune') send({ t: 'music', k: 'tune', id: m.id });
  if (m.k === 'file') { send({ t: 'music', k: 'file', name: m.name }); streamFile(); }
}
function streamFile() {
  if (!R.fileDest || !linked() || !W.peer || !W.peer.open || !W.remoteId) return;
  try { if (R.fileCall) R.fileCall.close(); } catch (e) { /* closed */ }
  R.fileCall = W.peer.call(W.remoteId, R.fileDest.stream, { metadata: { k: 'music' } });
}
export function wTune(id) {
  musicOff(false); audio(); tuneStart(id);
  R.music = { k: 'tune', id, name: (TUNES.find((x) => x.id === id) || {}).name, by: 0 }; shareMusic(); ui('render');
}
export function wSong(file) {
  if (!file) return; musicOff(false); audio();
  const el = new Audio(); el.src = URL.createObjectURL(file); el.loop = true; el.crossOrigin = 'anonymous';
  const src = R.ac.createMediaElementSource(el); src.connect(R.bus);
  R.fileDest = R.ac.createMediaStreamDestination(); src.connect(R.fileDest);
  R.fileEl = el; el.play().catch(() => ui('toast', 'الملف ده مش بيشتغل'));
  R.music = { k: 'file', name: String(file.name || 'أغنية').replace(/\.[^.]+$/, '').slice(0, 40), by: 0 }; shareMusic(); ui('render');
}
export function wMusicOff() { musicOff(true); }
function musicFrom(d) {
  if (d.k === 'off') { musicOff(false); return; }
  // the friend started something: stop mine and follow theirs
  tuneStop(); if (R.fileEl) { R.fileEl.pause(); R.fileEl = null; } try { if (R.fileCall) R.fileCall.close(); } catch (e) { /* closed */ }
  if (d.k === 'tune') { audio(); tuneStart(d.id); R.music = { k: 'tune', id: d.id, name: (TUNES.find((x) => x.id === d.id) || {}).name, by: 1 }; }
  if (d.k === 'file') R.music = { k: 'file', name: String(d.name || 'أغنية').slice(0, 40), by: 1 };
  ui('toast', W.them + ' شغّل: ' + R.music.name); ui('render');
}
