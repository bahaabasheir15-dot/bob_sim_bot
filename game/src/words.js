// "حروف وكلمات": a two-player word duel. A letter shows up; the first player to send a word that starts
// with it takes the round. First to 5 points wins. The room works like the team mode (4-digit code over
// PeerJS) but on its own connection, so it does not touch the city game. One phone (the host) runs the
// match and tells the other one what happened. Words are not checked against a dictionary: the other player
// can object to a word ("مش كلمة") twice per match, which cancels that point.
import { Peer } from 'peerjs';

const PFX = 'dashgrab-words-';
const OPTS = () => (typeof window !== 'undefined' && window.__peerOpts) || { debug: 0 };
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
  peer: null, conn: null, host: false, bot: false, code: '', name: '', them: 'صاحبك',
  st: 'idle', // idle | wait (room made) | ready | round | pause | over
  sc: [0, 0], n: 0, letter: '', endsAt: 0, used: [], last: null, ch: [CHALLENGES, CHALLENGES], winner: -1,
  ui: null, // set by the screen: { status(s), render(), feed(text, cls), bad(msg) }
};
const me = () => (W.host || W.bot ? 0 : 1); // the host is player 0
const ui = (k, ...a) => W.ui && W.ui[k] && W.ui[k](...a);
const send = (o) => { if (W.conn && W.conn.open) try { W.conn.send(o); } catch (e) { /* dropped */ } };
let tRound = null, tNext = null, tBot = null;
const clearT = () => { clearTimeout(tRound); clearTimeout(tNext); clearTimeout(tBot); };

export function wLeave() {
  clearT();
  try { if (W.conn) W.conn.close(); } catch (e) { /* closed */ }
  try { if (W.peer) W.peer.destroy(); } catch (e) { /* gone */ }
  Object.assign(W, { peer: null, conn: null, bot: false, st: 'idle', sc: [0, 0], n: 0, letter: '', used: [], last: null, winner: -1 });
  ui('render');
}
function wire(conn) {
  W.conn = conn;
  conn.on('open', () => { send({ t: 'hi', name: W.name }); });
  conn.on('data', onData);
  conn.on('close', () => { clearT(); W.conn = null; if (W.st !== 'idle') { W.st = 'idle'; ui('status', 'صاحبك خرج'); ui('render'); } });
  conn.on('error', () => ui('status', 'الاتصال وقع، جرّب تاني'));
}
const errMsg = (e) => (e.type === 'network' || e.type === 'server-error' || e.type === 'socket-error' ? 'مفيش نت أو السيرفر مش راد' : e.type === 'browser-incompatible' ? 'الجهاز ده مش بيدعم اللعب مع صاحب' : 'حصلت مشكلة: ' + e.type);

export function wHost(name) {
  wLeave(); W.host = true; W.name = name;
  const code = String(1000 + Math.floor(Math.random() * 9000));
  ui('status', 'بنعمل الأوضة…');
  const peer = new Peer(PFX + code, OPTS()); W.peer = peer;
  peer.on('open', () => { W.code = code; W.st = 'wait'; ui('status', 'الكود: ' + code + ' — ابعته لصاحبك واستنى'); ui('render'); });
  peer.on('connection', (c) => { if (W.conn) { c.close(); return; } wire(c); });
  peer.on('error', (e) => { if (e.type === 'unavailable-id') wHost(name); else ui('status', errMsg(e)); });
}
export function wJoin(name, code) {
  wLeave(); W.host = false; W.name = name; W.code = code;
  ui('status', 'بندور على الأوضة…');
  const peer = new Peer(OPTS()); W.peer = peer;
  peer.on('open', () => wire(peer.connect(PFX + code, { reliable: true })));
  peer.on('error', (e) => ui('status', e.type === 'peer-unavailable' ? 'مفيش أوضة بالكود ده' : errMsg(e)));
}
// practice against the phone
export function wBot(name) { wLeave(); W.bot = true; W.host = true; W.name = name; W.them = 'الكمبيوتر'; startMatch(); }

function onData(d) {
  if (!d || typeof d !== 'object') return;
  if (d.t === 'hi') {
    W.them = String(d.name || 'صاحبك').slice(0, 16);
    if (W.host) { send({ t: 'hi', name: W.name }); startMatch(); } else { ui('status', 'متوصل مع ' + W.them); ui('render'); }
    return;
  }
  if (W.host) {
    if (d.t === 'ans') answer(1, String(d.w || '').slice(0, 30));
    if (d.t === 'ch') challenge(1);
    if (d.t === 'again') startMatch();
    return;
  }
  // the guest just mirrors what the host says
  if (d.t === 'state') {
    Object.assign(W, { st: d.st, sc: d.sc, n: d.n, letter: d.letter, used: d.used, last: d.last, ch: d.ch, winner: d.winner });
    W.endsAt = Date.now() + (d.left || 0) * 1000;
    if (d.ev) event(d.ev);
    ui('render');
  }
}
function event(ev) {
  const mine = ev.who === me();
  if (ev.k === 'win') ui('feed', (mine ? 'انت' : W.them) + ': ' + ev.w, mine ? 'good' : 'bad');
  if (ev.k === 'none') ui('feed', 'محدش لحق حرف ' + ev.letter, '');
  if (ev.k === 'void') ui('feed', (mine ? 'انت اعترضت' : W.them + ' اعترض') + ' على "' + ev.w + '" — النقطة اتلغت', 'warn');
  if (ev.k === 'over') ui('feed', ev.who === me() ? 'كسبت الماتش!' : W.them + ' كسب الماتش', ev.who === me() ? 'good' : 'bad');
  ui('sound', ev.k === 'win' || ev.k === 'over' ? (mine ? 'good' : 'bad') : 'tick');
}

// ------------------------------------------------ host side: the match
function share(ev) {
  const left = W.st === 'round' ? Math.max(0, (W.endsAt - Date.now()) / 1000) : 0;
  send({ t: 'state', st: W.st, sc: W.sc, n: W.n, letter: W.letter, used: W.used, last: W.last, ch: W.ch, winner: W.winner, left, ev });
  if (ev) event(ev);
  ui('render');
}
function startMatch() {
  clearT(); Object.assign(W, { sc: [0, 0], n: 0, used: [], last: null, ch: [CHALLENGES, CHALLENGES], winner: -1, st: 'pause' });
  ui('status', ''); share(null); tNext = setTimeout(nextRound, 1500);
}
function nextRound() {
  clearT();
  const prev = W.letter; let L; do L = LETTERS[Math.floor(Math.random() * LETTERS.length)]; while (L === prev);
  W.n++; W.letter = L; W.st = 'round'; W.endsAt = Date.now() + ROUND_S * 1000;
  share(null);
  tRound = setTimeout(() => { if (W.st !== 'round') return; W.st = 'pause'; share({ k: 'none', letter: W.letter }); tNext = setTimeout(nextRound, PAUSE_S * 1000); }, ROUND_S * 1000);
  if (W.bot) {
    const list = (BOT[L] || '').split(' ').filter((w) => w && !W.used.includes(norm(w)));
    if (list.length && Math.random() < 0.85) tBot = setTimeout(() => answer(1, list[Math.floor(Math.random() * list.length)]), (5 + Math.random() * 10) * 1000);
  }
}
function answer(who, word) {
  if (W.st !== 'round' || check(word, W.letter, W.used)) return; // late or not valid: the sender already saw why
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
  W.ch[who]--; W.sc[L.who]--; W.used = W.used.filter((x) => x !== L.w); W.last = null;
  if (W.st === 'round') { share({ k: 'void', who, w: L.w }); return; }
  W.winner = -1; clearT(); W.st = 'pause'; share({ k: 'void', who, w: L.w });
  tNext = setTimeout(nextRound, 2000);
}

// ------------------------------------------------ what the screen calls
export function wSend(word) {
  if (W.st !== 'round') return 'استنى الحرف الجاي';
  const bad = check(word, W.letter, W.used); if (bad) return bad;
  if (W.host) answer(0, word); else send({ t: 'ans', w: word });
  return '';
}
export function wChallenge() {
  if (W.host) challenge(0); else send({ t: 'ch' });
}
export function wAgain() { if (W.host) startMatch(); else send({ t: 'again' }); }
export const wMe = me;
export const wOn = () => W.bot || !!(W.conn && W.conn.open);
