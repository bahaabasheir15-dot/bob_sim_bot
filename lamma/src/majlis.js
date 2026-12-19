// المجلس: public voice rooms with 15 mic seats. Without our own server: every room keeps its card, its live
// count and each member's presence as retained MQTT messages (like friends and the leaderboard); chat, gifts,
// stickers and entrances are plain messages on the room's topic. Voice goes phone to phone (WebRTC): everyone
// on a seat with the mic on calls every member. Fine for a group of friends; a big public launch needs a server.
import { Peer } from 'peerjs';
import { sub, pub, photoOf, isFriend } from './social.js';
import { OPTS, audio } from './room.js';
import { dayK, weekK, P, save, me, level, GIFTS, payGift, gotGift, addMsg, myStickers, track } from './econ.js';
import { scene, hang } from './art.js';
import { giftImg } from './fx.js';
import { t } from './i18n.js';
import { skel, empty } from './states.js';
import { esc } from './games/util.js';
import { giftValue, battleState } from './battle.js';
import { isBot, botByUid, botCard, randomBot, botRoomInfo, botRooms, say as bsay, replyTo, cheapGifts } from './bots.js';
import { LEG, legCount } from './legends.js';
import { miniCard } from './legendsui.js';
import { relayTalk, relayQuiet, relayHear, relayDeaf, relayMute, relayLevel, relayTalking, relayWake } from './vrelay.js';

const ROOT = 'lamma/s1/mj/';
const SEATS = 15, LIVE = 80000, BEAT = 25000;
export const PIN_SLOTS = 3, PIN_H = 2, PIN_BASE = 200, PIN_STEP = 100;
export const FLAGS = ['🇪🇬', '🇸🇦', '🇦🇪', '🇰🇼', '🇶🇦', '🇯🇴', '🇲🇦', '🇩🇿', '🇹🇳', '🇮🇶', '🇱🇧', '🇸🇾', '🇵🇸', '🇱🇾', '🇸🇩', '🇮🇹'];
export const MCATS = [['chat', 'دردشة'], ['watch', 'مشاهدة جماعية'], ['fun', 'منطقة المرح'], ['games', 'ألعاب'], ['music', 'موسيقى']];
const RL = {}; // per-person message counter (flood guard)
export const MJH = {}; // extra message handlers by kind (the majlis buzzer game)
export const MJ = { open: false, rid: '', info: null, mem: {}, cnt: null, chat: [], seat: 0, mic: false, g: 0, top: {}, list: null, pins: {}, tab: 'disc', cat: 'rec', spoke: {}, q: '', flag: '' };
let U = null, offs = [], beat = 0, peer = null, micStream = null, calls = new Map(), voices = new Map(), seen = new Set(), joinedAt = 0;
export function mjInit(u) { U = u; }
const okId = (u) => /^\d{5,10}$/.test(String(u || ''));
const VT = (r, u) => ROOT + 'v/' + r + '/' + u; // voice through the relay
const rcalls = new Map(); // pid -> the direct call I receive from him
// the direct line of a speaker plays now (then his relay copy is not played)
const p2pLive = (uid) => { const m = MJ.mem[uid], c = m && m.pid && rcalls.get(m.pid), pc = c && c.peerConnection; return !!pc && ['connected', 'completed'].includes(pc.iceConnectionState) && voices.has(m.pid); };
export { relayWake };
const T = { mb: (r, u) => ROOT + 'mb/' + r + '/' + u, info: (r) => ROOT + 'i/' + r, cnt: (r) => ROOT + 'c/' + r, mem: (r, u) => ROOT + 'm/' + r + '/' + u, x: (r) => ROOT + 'x/' + r, pin: (i) => ROOT + 'pin/' + i };
const card = () => { const m = me(); return { uid: P.uid, vid: P.vid || '', name: m.name, sex: P.sex, lv: level(), frame: P.frame, deco: P.deco, vip: m.vip, ride: P.ride, ent: P.ent, bubble: P.bubble, age: m.age }; };
const cleanM = (d, u) => ({ uid: u, vid: String(d.vid || '').replace(/\D/g, '').slice(0, 10), name: String(d.name || '?').slice(0, 16), sex: d.sex === 'f' || d.sex === 'm' ? d.sex : '', lv: +d.lv || 1, frame: String(d.frame || '').slice(0, 20), deco: String(d.deco || '').slice(0, 12), vip: !!d.vip,
  ride: String(d.ride || '').slice(0, 12), ent: String(d.ent || '').slice(0, 12), bubble: String(d.bubble || '').slice(0, 12), age: +d.age || 0, seat: Math.max(0, Math.min(SEATS, +d.seat || 0)), st: +d.st || 0, mic: !!d.mic, mu: !!d.mu, pid: String(d.pid || '').slice(0, 64), t: +d.t || 0 });
const cleanInfo = (d, r) => d && d.name ? { rid: r, name: String(d.name).slice(0, 24), ann: String(d.ann || '').slice(0, 80), bg: String(d.bg || '').slice(0, 12), hang: String(d.hang || '').slice(0, 12), flag: FLAGS.includes(d.flag) ? d.flag : '🌍', cat: String(d.cat || 'chat').slice(0, 8),
  owner: cleanM(d.owner || {}, r), t: +d.t || 0, made: +d.made || 0, adm: Array.isArray(d.adm) ? d.adm.map(String).filter(okId).slice(0, 10) : [], st: cleanSt(d.st), set: cleanSet(d.set), ban: cleanBan(d.ban) } : null;
const cleanBan = (b) => { const o = {}, now = Date.now(); if (b && typeof b === 'object') for (const [u, v] of Object.entries(b).slice(0, 200)) if (okId(u) && +v > now) o[u] = +v; return o; };
// the owner's room settings: seats locked (only owner/admins sit), chat for admins only, taps on/off, gifts on/off, a welcome line
const cleanSet = (x) => ({ lock: !!(x && x.lock), chat: !!(x && x.chat), tap: !(x && (x.tap === 0 || x.tap === false)), gift: !(x && (x.gift === 0 || x.gift === false)), wel: String((x && x.wel) || '').slice(0, 100), req: !!(x && x.req), slow: x && [5, 10, 30].includes(+x.slow) ? +x.slow : 0, thx: String((x && x.thx) || '').slice(0, 100), ls: (x && Array.isArray(x.ls) ? x.ls : []).map((n) => +n).filter((n) => n >= 2 && n <= SEATS).slice(0, SEATS) });
export const roomSet = () => (MJ.info && MJ.info.set) || cleanSet(null);
const cleanTp = (a) => (Array.isArray(a) ? a.filter((y) => y && okId(y.uid)).slice(0, 10).map((y) => ({ uid: String(y.uid), name: String(y.name || '?').slice(0, 16), sex: y.sex === 'f' || y.sex === 'm' ? y.sex : '', v: Math.max(0, +y.v || 0) })) : []);
export const dayKey = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
// a room's saved totals: support (gift value), taps, and the battle (this one bk/bp, the last one pk/pp)
const cleanSt = (x) => (x && typeof x === 'object' ? { g: Math.max(0, +x.g || 0), tap: Math.max(0, +x.tap || 0), bk: /^\d{4}-\d{2}$/.test(x.bk) ? x.bk : '', bp: Math.max(0, +x.bp || 0), pk: /^\d{4}-\d{2}$/.test(x.pk) ? x.pk : '', pp: Math.max(0, +x.pp || 0), dk: /^\d{4}-\d{2}-\d{2}$/.test(x.dk) ? x.dk : '', dt: cleanTp(x.dt), gdk: String(x.gdk || '').slice(0, 10), dg: Math.max(0, +x.dg || 0), gwk: String(x.gwk || '').slice(0, 8), wg: Math.max(0, +x.wg || 0),
  tp: Array.isArray(x.tp) ? x.tp.filter((y) => y && okId(y.uid)).slice(0, 10).map((y) => ({ uid: String(y.uid), name: String(y.name || '?').slice(0, 16), sex: y.sex === 'f' || y.sex === 'm' ? y.sex : '', v: Math.max(0, +y.v || 0) })) : [] } : null);
function mergeSt(x) {
  if (!x) return; MJ.g = Math.max(MJ.g || 0, x.g || 0); MJ.tap = Math.max(MJ.tap || 0, x.tap || 0);
  if (x.bk) { if (!MJ.bk || x.bk > MJ.bk) { MJ.bk = x.bk; MJ.bp = x.bp || 0; } else if (x.bk === MJ.bk) MJ.bp = Math.max(MJ.bp || 0, x.bp || 0); }
  if (x.pk) { if (!MJ.pk || x.pk > MJ.pk) { MJ.pk = x.pk; MJ.pp = x.pp || 0; } else if (x.pk === MJ.pk) MJ.pp = Math.max(MJ.pp || 0, x.pp || 0); }
  if (x.gdk === dayK()) { if (MJ.gdk !== x.gdk) { MJ.gdk = x.gdk; MJ.dg = 0; } MJ.dg = Math.max(MJ.dg || 0, x.dg || 0); }
  if (x.gwk === weekK()) { if (MJ.gwk !== x.gwk) { MJ.gwk = x.gwk; MJ.wg = 0; } MJ.wg = Math.max(MJ.wg || 0, x.wg || 0); }
  if (x.dk === dayKey()) { if (MJ.dk !== x.dk) { MJ.dk = x.dk; MJ.topD = {}; } for (const y of x.dt || []) { const o = MJ.topD[y.uid]; if (!o || o.v < y.v) MJ.topD[y.uid] = { name: y.name, sex: y.sex, v: y.v }; } }
  for (const y of x.tp || []) { const o = MJ.top[y.uid]; if (!o || o.v < y.v) MJ.top[y.uid] = { name: y.name, sex: y.sex, v: y.v }; }
  rollBattle();
}
function rollBattle() { // a battle that ended becomes 'the last battle'; a new one starts from zero
  const b = battleState();
  if (MJ.bk && MJ.bk !== b.key) { if (!MJ.pk || MJ.bk >= MJ.pk) { MJ.pk = MJ.bk; MJ.pp = MJ.bp || 0; } MJ.bk = ''; MJ.bp = 0; }
  if (b.on && !MJ.bk) { MJ.bk = b.key; MJ.bp = 0; }
}
export const topList = (n = 10) => Object.entries(MJ.top).filter(([, x]) => x.v > 0).sort((a, b) => b[1].v - a[1].v).slice(0, n).map(([uid, x]) => ({ uid, name: x.name, sex: x.sex, v: x.v }));
export const topDay = (n = 10) => (MJ.dk === dayKey() ? Object.entries(MJ.topD || {}).filter(([, x]) => x.v > 0).sort((a, b) => b[1].v - a[1].v).slice(0, n).map(([uid, x]) => ({ uid, name: x.name, sex: x.sex, v: x.v })) : []);
function addTop(uid, name, sex, v) {
  const x = MJ.top[uid] || { name, sex, v: 0 }; x.v += v; MJ.top[uid] = x;
  if (MJ.dk !== dayKey()) { MJ.dk = dayKey(); MJ.topD = {}; } const y = MJ.topD[uid] || { name, sex, v: 0 }; y.v += v; MJ.topD[uid] = y;
}
export const roomSt = () => ({ dk: MJ.dk || '', dt: topDay(10), gdk: MJ.gdk || '', dg: MJ.dg || 0, gwk: MJ.gwk || '', wg: MJ.wg || 0, g: MJ.g || 0, tap: MJ.tap || 0, bk: MJ.bk || '', bp: MJ.bp || 0, pk: MJ.pk || '', pp: MJ.pp || 0, tp: topList(10) });
// the room's level grows with all the support it ever got
export const ROOM_LV = [0, 2000, 6000, 15000, 40000, 100000, 250000, 600000, 1500000, 4000000, 10000000];
export function roomLevel(g = MJ.g || 0) { let l = 1; while (l < ROOM_LV.length && g >= ROOM_LV[l]) l++; const a = ROOM_LV[l - 1], b = ROOM_LV[l]; return { lv: l, at: g, from: a, to: b || 0, p: b ? (g - a) / (b - a) : 1 }; }
function addSupport(v) { MJ.g = (MJ.g || 0) + v; const dk = dayK(), wk = weekK(); if (MJ.gdk !== dk) { MJ.gdk = dk; MJ.dg = 0; } if (MJ.gwk !== wk) { MJ.gwk = wk; MJ.wg = 0; } MJ.dg += v; MJ.wg += v; rollBattle(); if (MJ.bk) MJ.bp = (MJ.bp || 0) + v; }
// roles: the owner, admins the owner picks (help run the room), everyone else
export const roleOf = (u) => (u === MJ.rid ? 'owner' : MJ.info && (MJ.info.adm || []).includes(u) ? 'admin' : '');
export const canMod = () => isOwner() || roleOf(P.uid) === 'admin';
export const canModOn = (u) => !!u && u !== MJ.rid && u !== P.uid && (isOwner() || (roleOf(P.uid) === 'admin' && roleOf(u) !== 'admin'));
const live = (m) => m && Date.now() - m.t < LIVE;
export const members = () => Object.values(MJ.mem).filter(live);
export const isOwner = () => MJ.rid === P.uid;
export const seatOf = (n) => { const ms = members().filter((m) => m.seat === n).sort((a, b) => (a.uid === MJ.rid ? -1 : b.uid === MJ.rid ? 1 : a.st - b.st)); return ms[0] || null; };

// ------------------------------------------------ list of rooms
// the list shows at once (the computer rooms and the last list), then fills in as the rooms answer
let lastReal = [];
export function loadList(ms = 2600, onMore) {
  return new Promise((res) => {
    const info = {}, cnt = {}, pins = {};
    const o1 = sub(ROOT + 'i/+', (d, tp) => { const r = tp.split('/').pop(); const x = okId(r) && cleanInfo(d, r); if (x && Date.now() - x.t < 30 * 864e5) info[r] = x; });
    const o2 = sub(ROOT + 'c/+', (d, tp) => { const r = tp.split('/').pop(); if (d && okId(r)) cnt[r] = { n: Math.max(0, Math.min(999, +d.n || 0)), ...cleanSt(d), t: +d.t || 0, top: Array.isArray(d.top) ? d.top.slice(0, 5) : [] }; });
    const o3 = sub(ROOT + 'pin/+', (d, tp) => { const i = +tp.split('/').pop(); if (d && i >= 1 && i <= PIN_SLOTS && okId(d.rid)) pins[i] = { rid: String(d.rid), name: String(d.name || '').slice(0, 24), until: Math.min(+d.until || 0, Date.now() + PIN_H * 3600e3), bid: Math.min(+d.bid || 0, PIN_BASE * 50), by: String(d.by || '') }; });
    const build = () => {
      MJ.pins = pins;
      MJ.list = Object.values(info).filter((x) => !P.blocked.includes(x.rid)).map((x) => { const c = cnt[x.rid], on = c && Date.now() - c.t < LIVE; return { ...x, n: on ? c.n : 0, ...listSt(c, x.st), pin: Object.entries(pins).find(([, p]) => p.rid === x.rid && p.until > Date.now()) }; });
      const realIds = new Set(MJ.list.map((x) => x.rid));
      for (const x of lastReal) if (!realIds.has(x.rid)) { MJ.list.push(x); realIds.add(x.rid); }
      for (const x of botRooms()) if (!realIds.has(x.rid) && !P.blocked.includes(x.rid)) { const c = cnt[x.rid], on = c && Date.now() - c.t < LIVE; MJ.list.push({ ...x, n: on ? Math.max(c.n, x.n) : x.n, ...listSt(c, botSt(x)) }); }
    };
    const fast = Math.min(600, ms);
    setTimeout(() => { build(); res(MJ.list); }, fast);
    setTimeout(() => { o1(); o2(); o3(); build(); lastReal = MJ.list.filter((x) => !isBot(x.rid)); if (onMore) onMore(MJ.list); }, ms);
  });
}
// the totals a room card shows: the best of the live count and the owner's saved copy (a battle that ended counts as the last one)
function listSt(c, st) {
  const a = c || {}, b = st || {}, bs = battleState(), o = { g: Math.max(a.g || 0, b.g || 0), tap: Math.max(a.tap || 0, b.tap || 0), bp: 0, pp: 0, dg: 0, wg: 0 };
  for (const x of [a, b]) { if (x.gdk === dayK()) o.dg = Math.max(o.dg, x.dg || 0); if (x.gwk === weekK()) o.wg = Math.max(o.wg, x.wg || 0); }
  for (const x of [a, b]) {
    if (x.bk && x.bk === bs.key) o.bp = Math.max(o.bp, x.bp || 0);
    if (x.bk && x.bk === bs.last) o.pp = Math.max(o.pp, x.bp || 0);
    if (x.pk && x.pk === bs.last) o.pp = Math.max(o.pp, x.pp || 0);
  }
  return o;
}
// the computer rooms get steady numbers of their own (from their ID), so the lists are never empty
const hash = (s, k) => { let h = 2166136261 ^ k; for (const ch of String(s)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return ((h >>> 0) % 10000) / 10000; };
function botSt(x) {
  const bs = battleState(), g = x.g || 0, day = bs.on ? Math.min(7, new Date().getDate()) : 0;
  const dn = Math.floor(Date.now() / 864e5), dg = Math.round(g * 0.02 * hash(x.rid + dn, 4) ** 2), wg = Math.round(dg * 2 + g * 0.08 * hash(x.rid + Math.floor((dn + 3) / 7), 5) ** 2);
  return { gdk: dayK(), dg, gwk: weekK(), wg, g, tap: Math.round(g * (0.2 + hash(x.rid, 1))), bk: bs.key, bp: Math.round(g * (0.3 + 2.2 * hash(x.rid, 2) ** 2) * day / 7), pk: bs.last, pp: Math.round(g * (0.4 + 2.6 * hash(x.rid, 3) ** 2)) };
}
export function myRoomInfo() { return P.mjName ? { name: P.mjName, ann: P.mjAnn, bg: P.bg, hang: P.hang, flag: P.mjFlag, cat: P.mjCat || 'chat', owner: card(), t: Date.now(), made: P.mjMade || Date.now(), adm: P.mjAdm || [], st: P.mjSt || null, set: P.mjSet || null, ban: cleanBan(P.mjBans) } : null; }
export function saveMyRoom(name, ann, flag, cat) {
  P.mjName = String(name).trim().slice(0, 24); P.mjAnn = String(ann || '').trim().slice(0, 80); P.mjFlag = flag; P.mjCat = cat; if (!P.mjMade) P.mjMade = Date.now(); save();
  pub(T.info(P.uid), myRoomInfo());
}
// pin a room to the top: free slot = base price, taken slot = outbid it
export async function pinRoom(slot) {
  const p = MJ.pins[slot], taken = p && p.until > Date.now(), price = taken ? p.bid + PIN_STEP : PIN_BASE;
  if (!P.mjName) return { err: 'أنشئ مجلسك أولاً' };
  if (taken && p.rid === P.uid) return { err: 'مجلسك مثبت هنا بالفعل' };
  if (P.gems < price) return { err: 'الجواهر غير كافية' };
  P.gems -= price; P.hist.unshift({ k: 'pin', id: String(slot), name: 'تثبيت المجلس', c: 0, g: price, t: Date.now() }); save();
  const x = { rid: P.uid, name: P.mjName, until: Date.now() + PIN_H * 3600e3, bid: price, by: P.uid }; pub(T.pin(slot), x); MJ.pins[slot] = x;
  return { price };
}

// ------------------------------------------------ inside a room
function dedup(d) { const k = d && d.id; if (!k || seen.has(k)) return false; seen.add(k); if (seen.size > 400) seen = new Set([...seen].slice(-200)); return true; }
export function mjSend(k, extra) { send(k, extra); }
function send(k, extra) { const id = Math.random().toString(36).slice(2, 10); pub(T.x(MJ.rid), { id, k, from: card(), t: Date.now(), ...(extra || {}) }, false); botReact(k, card(), extra || {}); return id; }
function presence() { if (!MJ.rid) return; const mu = MJ.music && MJ.music.by === P.uid ? { k: MJ.music.k, id: MJ.music.id || '', name: MJ.music.name, off: Date.now() - MJ.music.at } : null;
  pub(T.mem(MJ.rid, P.uid), { ...card(), seat: MJ.seat, st: MJ.st || 0, mic: MJ.mic, mu: MJ.muted ? 1 : 0, pid: peer && peer.open ? peer.id : '', mus: mu, scr: MJ.scr && MJ.scr.by === P.uid ? scrWire() : null, t: Date.now() }); }
function leaderBeat() {
  const ms = members(); rollBattle();
  if (isOwner()) { P.mjSt = roomSt(); save(); pub(T.info(P.uid), myRoomInfo()); } // the owner keeps the room's totals in the profile (saved and backed up)
  const lead = [P.uid, ...ms.filter((m) => !isBot(m.uid)).map((m) => m.uid)].sort()[0]; if (lead !== P.uid) return; // one member keeps the count up to date
  const top = Object.entries(MJ.top).sort((a, b) => b[1].v - a[1].v).slice(0, 5).map(([u, x]) => ({ uid: u, name: x.name, sex: x.sex, v: x.v }));
  pub(T.cnt(MJ.rid), { n: ms.length + 1, ...roomSt(), top, t: Date.now() });
}
export function enter(rid) {
  if (MJ.rid === rid) { MJ.open = true; return ''; }
  const ban = (P.mjBan || {})[rid]; if (ban && ban > Date.now()) return ban - Date.now() > 400 * 864e5 ? 'أنت محظور من هذا المجلس' : 'طُردت من هذا المجلس.. يمكنك العودة بعد انتهاء المدة';
  leaveRoom(); joinedAt = Date.now();
  Object.assign(MJ, { open: true, rid, info: null, mem: {}, cnt: null, chat: [], welShown: 0, seat: rid === P.uid ? 1 : 0, st: Date.now(), mic: false, muted: false, g: 0, tap: 0, bk: '', bp: 0, pk: '', pp: 0, top: {} });
  if (rid === P.uid) mergeSt(cleanSt(P.mjSt));
  if (rid === P.uid) pub(T.info(P.uid), myRoomInfo());
  const bi = isBot(rid) && botRoomInfo(rid); if (bi) { MJ.info = cleanInfo(bi, rid); mergeSt(botSt(bi)); }
  if (!MJ.info) { const li = rid === P.uid ? myRoomInfo() : (MJ.list || []).find((x) => x.rid === rid); if (li) MJ.info = cleanInfo(li, rid); } // show the room at once, the live card follows
  MJ.botWant = bi ? Math.min(14, Math.max(4, bi.n)) : 2 + Math.floor(Math.random() * 6); botStart = Date.now();
  offs.push(sub(T.info(rid), (d) => { const x = cleanInfo(d, rid); if (x && x.ban[P.uid] && rid !== P.uid) { P.mjBan = P.mjBan || {}; P.mjBan[rid] = Math.min(x.ban[P.uid], Date.now() + 30 * 60e3); save(); /* kept 30 min at most: the owner's list bans again at the next visit */ U.toast(t('أنت محظور من هذا المجلس')); setTimeout(() => U.mjKicked(), 50); return; } if (x) { MJ.info = x; mergeSt(x.st); enforce(); botLocks(); if (x.set.wel && !MJ.welShown) { MJ.welShown = 1; line(null, '📌 ' + x.set.wel); } U.mjRender(); } }));
  MJ.mbs = {};
  offs.push(sub(ROOT + 'mb/' + rid + '/+', (d, tp) => { const u = tp.split('/').pop(); if (!okId(u)) return; if (!d) delete MJ.mbs[u]; else MJ.mbs[u] = { ...cleanM(d, u), j: +d.j || 0 }; }));
  offs.push(sub(T.cnt(rid), (d) => { if (!d) return; mergeSt(cleanSt(d)); if (!MJ.cnt) { for (const x of Array.isArray(d.top) ? d.top : []) if (okId(x.uid)) MJ.top[x.uid] = { name: String(x.name || '?').slice(0, 16), sex: x.sex, v: +x.v || 0 }; } MJ.cnt = d; U.mjRender(); }));
  offs.push(sub(ROOT + 'm/' + rid + '/+', (d, tp) => {
    const u = tp.split('/').pop(); if (!okId(u) || u === P.uid) return;
    if (!d) { delete MJ.mem[u]; hangUp(u); if (MJ.music && MJ.music.by === u) MJ.music = null; if (MJ.scr && MJ.scr.by === u) MJ.scr = null; U.mjRender(); return; }
    const m = cleanM(d, u), old = MJ.mem[u]; MJ.mem[u] = m;
    if (!MJ.music && d.mus && u !== P.uid && live(m)) musicIn(m, { ...d.mus, quiet: true }); // joined while music plays
    if (d.scr && live(m) && (!MJ.scr || MJ.scr.by === u)) scrIn(m, { ...d.scr, quiet: true }); // joined while the screen is on
    if (live(m)) { if (!old || old.pid !== m.pid) callOne(m); }
    if (live(m) && MJ.seat && m.seat === MJ.seat && !(isOwner() && MJ.seat === 1) && (m.uid === MJ.rid || m.st < MJ.st)) { MJ.seat = 0; MJ.mic = false; micOff(); presence(); U.toast(t('هذا المقعد مأخوذ.. اختر مقعداً آخر')); }
    U.mjRender();
  }));
  offs.push(sub(T.x(rid), (d) => {
    if (!d || !dedup(d) || !d.from || !okId(d.from.uid) || d.from.uid === P.uid) return;
    { const b = (RL[d.from.uid] = RL[d.from.uid] || { n: 0, t: 0 }); if (Date.now() - b.t > 5000) { b.t = Date.now(); b.n = 0; } if (++b.n > 15) return; } // flood guard: 15 messages / 5 s per person
    const f = cleanM(d.from, d.from.uid); if (P.blocked.includes(f.uid)) return;
    if (!isBot(f.uid)) botReact(d.k, f, d);
    const muted = P.muted.includes(f.uid);
    if (d.k === 'set') setIn(f, d);
    if (d.k === 'chat' && !muted && chatOk(f)) { line(f, String(d.x || '').slice(0, 140)); MJ.chat[MJ.chat.length - 1].mid = d.id; U.sound('msg'); }
    if (d.k === 'del') delIn(f, d);
    if (d.k === 'stk' && !muted && chatOk(f)) { line(f, '', String(d.e || '').slice(0, 8)); U.mjSticker(String(d.e || '').slice(0, 8)); }
    if (d.k === 'enter' && Date.now() - joinedAt > 1500) { line(null, t('{p} دخل المجلس', { p: f.name })); U.mjEntry(f); }
    if (d.k === 'gift') giftIn(f, d);
    if (d.k === 'music') musicIn(f, d);
    if (d.k === 'scr') scrIn(f, d);
    if (d.k === 'card' && !muted && LEG[String(d.id)]) { line(f, '', '', null, String(d.id)); U.sound('coin'); }
    if (d.k === 'game' && /^\d{4}$/.test(String(d.code))) line(f, '', '', { code: String(d.code), gid: String(d.gid || '').slice(0, 12), bot: isBot(f.uid) ? f.uid : '' });
    if (MJH[d.k] && d.k !== 'leave') MJH[d.k](f, d); // 'leave' is a local hook only
    if (d.k === 'call' && (f.uid === MJ.rid || roleOf(f.uid) === 'admin')) { line(null, t('📣 {a} يستدعي أعضاء المجلس', { a: f.name })); U.sound('join'); }
    if (d.k === 'join') line(null, t('انضم {p} إلى أعضاء المجلس 🎉', { p: f.name }));
    if (d.k === 'mbout' && d.to === P.uid && (f.uid === MJ.rid || roleOf(f.uid) === 'admin')) { P.mjJoined = (P.mjJoined || []).filter((x) => x !== MJ.rid); save(); U.toast(t('أزالك {a} من أعضاء المجلس', { a: f.name })); }
    if (d.k === 'mod') modIn(f, d);
    if (d.k === 'sreq') reqIn(f, d);
    if (d.k === 'sok' || d.k === 'sno') reqAns(f, d);
    if (d.k === 'role') roleIn(f, d);
    if (d.k === 'tap') { const n = Math.max(1, Math.min(40, +d.n || 1)); MJ.tap = (MJ.tap || 0) + n; if (U.mjTap) U.mjTap(n); }
    if (d.k === 'kick' && d.to === P.uid && (f.uid === MJ.rid || roleOf(f.uid) === 'admin')) { MJ.seat = 0; MJ.mic = false; micOff(); presence(); U.toast(t('أنزلك صاحب المجلس من الميكروفون')); }
    U.mjRender();
  }));
  newPeer(); relayHear(VT(rid, '+'), P.uid, (uid) => { const m = MJ.mem[uid]; return uid !== MJ.rid && (!m || !m.seat || m.mu) || P.blocked.includes(uid) || P.muted.includes(uid) || p2pLive(uid); }); // only seated, unmuted people are heard relayMute(MJ.spkOff);
  clearInterval(vtick); vtick = setInterval(voiceWatch, 6000);
  presence(); setTimeout(() => send('enter'), 400);
  line(null, t('أهلاً بك في المجلس.. اجلس على مقعد لتتحدث'));
  clearInterval(beat); beat = setInterval(() => { presence(); leaderBeat(); }, BEAT); setTimeout(leaderBeat, 3000);
  clearInterval(botTick); botTick = setInterval(director, 3200); setTimeout(director, 300);
  return '';
}
export function leaveRoom() {
  if (!MJ.rid) return;
  if (MJH.leave) MJH.leave();
  pub(T.mem(MJ.rid, P.uid), null); micOff(); MJ.music = null; MJ.scr = null;
  for (const o of offs) o(); offs = []; clearInterval(beat); clearInterval(botTick); clearInterval(vtick);
  for (const c of calls.values()) try { c.close(); } catch (e) { /* closed */ } calls.clear();
  for (const k of [...voices.keys()]) stopAudio(k);
  relayDeaf(); relayQuiet(); rcalls.clear();
  try { if (peer) peer.destroy(); } catch (e) { /* gone */ } peer = null;
  Object.assign(MJ, { open: false, rid: '', info: null, mem: {}, cnt: null, chat: [], seat: 0, mic: false });
}
function line(f, x, stk, game, cd) { if (f && f.uid) MJ.spoke[f.uid] = Date.now(); // the seat of whoever writes pulses briefly
  const l = MJ.chat[MJ.chat.length - 1]; if (!f && !game && l && !l.f && l.x === x && Date.now() - l.t < 6000) { l.t = Date.now(); return; } MJ.chat.push({ f, x, stk, game, cd, t: Date.now() }); if (MJ.chat.length > 80) MJ.chat.shift(); }
export function say(x) { x = String(x || '').trim().slice(0, 140); if (!x) return '';
  if (roomSet().chat && !canMod()) return 'الدردشة للمشرفين فقط الآن';
  const sl = roomSet().slow; if (sl && !canMod() && Date.now() - lastSay < sl * 1000) return 'الوضع البطيء مفعّل.. انتظر قليلاً قبل رسالتك التالية';
  lastSay = Date.now(); line({ ...card() }, x); MJ.chat[MJ.chat.length - 1].mid = send('chat', { x }); track('chat'); return ''; }
let lastSay = 0, reqOk = 0, thxAt = 0;
// the owner or an admin deletes a chat message (for everyone)
export const canDel = (c) => !!(c && c.f && c.mid && (c.f.uid === P.uid ? false : canModOn(c.f.uid)));
export function delMsg(mid) {
  const c = MJ.chat.find((x) => x.mid === mid); if (!canDel(c)) return false;
  send('del', { mid, to: c.f.uid }); audit(P.name, 'del', c.f.name, ''); c.f = null; c.x = t('🗑 حذف {a} رسالة', { a: P.name }); c.mid = ''; return true;
}
function delIn(f, d) {
  if (!(f.uid === MJ.rid || roleOf(f.uid) === 'admin')) return; const c = MJ.chat.find((x) => x.mid === d.mid); if (!c || !c.f) return;
  audit(f.name, 'del', c.f.name, ''); c.f = null; c.x = t('🗑 حذف {a} رسالة', { a: f.name }); c.mid = '';
}
export function sticker(e) { if (!myStickers().includes(e)) return; line({ ...card() }, '', e); send('stk', { e }); U.mjSticker(e); }
export function shareCard(id) { if (!LEG[id] || !legCount(id)) return; send('card', { id }); line({ ...card() }, '', '', null, id); }
export function shareGame(code, gid) { send('game', { code, gid }); line({ ...card() }, '', '', { code, gid, mine: 1 }); }
export function kick(uid) { modAct('down', uid); }
// moderation by the owner or an admin: take down from the seat, mute, unmute, put out of the room (30 minutes)
const MODS = { down: 'أنزل {b} من الميكروفون', mute: 'أغلق ميكروفون {b}', unmute: 'فتح ميكروفون {b}', out: 'طرد {b} من المجلس' };
export const BAN_DUR = [[30, '30 دقيقة'], [1440, 'يوم'], [10080, 'أسبوع'], [0, 'دائم']];
export const BAN_WHY = ['شتائم أو كلام بذيء', 'مضايقة الأعضاء', 'إزعاج وتكرار', 'محتوى غير لائق', 'سبب آخر'];
const banMs = (min) => (+min > 0 ? Math.min(+min, 10080) * 60e3 : 3650 * 864e5);
// the moderation log: every action of the owner and the admins (the owner's phone keeps the last 60)
export function audit(who, act, target, why) {
  const e = { t: Date.now(), who: String(who || '?').slice(0, 20), act, b: String(target || '').slice(0, 20), why: String(why || '').slice(0, 40) };
  MJ.audit = [e, ...(MJ.audit || [])].slice(0, 60);
  if (isOwner()) { P.mjAudit = [e, ...(P.mjAudit || [])].slice(0, 60); save(); }
}
export const auditList = () => (isOwner() ? P.mjAudit || [] : MJ.audit || []);
function addBan(uid, until, name) { if (!isOwner() || !okId(uid)) return; P.mjBanN = { ...(P.mjBanN || {}), [uid]: String(name || '').slice(0, 20) }; P.mjBans = { ...cleanBan(P.mjBans), [uid]: until }; save(); pub(T.info(P.uid), myRoomInfo()); }
export function unban(uid) { if (!isOwner()) return false; const b = cleanBan(P.mjBans); delete b[uid]; P.mjBans = b; save(); pub(T.info(P.uid), myRoomInfo()); audit(P.name, 'unban', uid, ''); return true; }
export const banList = () => Object.entries(cleanBan(isOwner() ? P.mjBans : MJ.info && MJ.info.ban)).map(([uid, until]) => ({ uid, until, name: (P.mjBanN || {})[uid] || '' }));
export function modAct(k, uid, dur = 30, why = '') {
  if (!MODS[k] || !canModOn(uid)) return false;
  const b = (MJ.mem[uid] || {}).name || '?'; send('mod', { m: k, to: uid, dur, why: String(why).slice(0, 40), b }); line(null, P.name + ' ' + t(MODS[k], { b }) + (why ? ' · ' + t(why) : ''));
  audit(P.name, k, b, why); if (k === 'out') addBan(uid, Date.now() + banMs(dur), b);
  const m = MJ.mem[uid]; if (m) { if (k === 'down') m.seat = 0; if (k === 'mute') m.mu = true; if (k === 'unmute') m.mu = false; if (k === 'out') m.t = 0; } // show it at once
  botMod(k, uid); return true;
}
// the computer members obey the owner too: the phone that plays them applies the order (seat, mic, out for 30 minutes)
const botMu = {}, botBan = {};
function botMod(k, uid) {
  if (!isBot(uid) || !iLead()) return; const b = botByUid(uid), m = MJ.mem[uid]; if (!b) return;
  if (k === 'mute') botMu[uid] = 1; if (k === 'unmute') delete botMu[uid];
  if (k === 'out') { botBan[uid] = Date.now() + 30 * 60e3; // computer members come back after half an hour
 delete MJ.mem[uid]; pub(T.mem(MJ.rid, uid), null, false); return; }
  botPres(b, k === 'down' ? 0 : (m && m.seat) || 0, m && m.st);
}
function modIn(f, d) {
  const k = d.m;
  if (!MODS[k] || !(f.uid === MJ.rid || roleOf(f.uid) === 'admin')) return;
  if (roleOf(f.uid) === 'admin' && roleOf(d.to) === 'admin') return; // an admin cannot act on another admin
  if (d.to === MJ.rid) return;
  botMod(k, d.to); const why = String(d.why || '').slice(0, 40), bn = (MJ.mem[d.to] || {}).name || String(d.b || '?').slice(0, 20);
  audit(f.name, k, d.to === P.uid ? P.name : bn, why); if (k === 'out') addBan(d.to, Date.now() + banMs(d.dur), bn);
  if (d.to !== P.uid) { line(null, f.name + ' ' + t(MODS[k], { b: bn }) + (why ? ' · ' + t(why) : '')); return; }
  if (k === 'down') { MJ.seat = 0; MJ.mic = false; micOff(); presence(); U.toast(t('أنزلك {a} من الميكروفون', { a: f.name })); }
  if (k === 'mute') { MJ.muted = true; if (MJ.mic) micOff(); MJ.mic = false; presence(); U.toast(t('أغلق {a} ميكروفونك', { a: f.name })); }
  if (k === 'unmute') { MJ.muted = false; presence(); U.toast(t('فتح لك {a} الميكروفون.. يمكنك التحدث', { a: f.name })); }
  if (k === 'out') { P.mjBan = P.mjBan || {}; P.mjBan[MJ.rid] = Date.now() + Math.min(banMs(d.dur), 30 * 60e3); save(); U.toast(t('طردك {a} من المجلس', { a: f.name }) + (why ? ' · ' + t(why) : '')); setTimeout(() => U.mjKicked(), 50); }
}
// the owner makes someone an admin (or takes it back); the list lives in the room card
export function setAdmin(uid, on) {
  if (!isOwner() || !okId(uid) || uid === P.uid) return false;
  const a = (P.mjAdm || []).filter((x) => x !== uid); if (on) { if (a.length >= 10) return false; a.push(uid); }
  P.mjAdm = a; save(); if (MJ.info) MJ.info.adm = a.slice(); pub(T.info(P.uid), myRoomInfo());
  send('role', { to: uid, on: on ? 1 : 0 }); line(null, t(on ? 'جعل {a} {b} مشرفاً 🛡' : 'ألغى {a} إشراف {b}', { a: P.name, b: (MJ.mem[uid] || {}).name || '?' })); return true;
}
export function setRoom(o) {
  if (!canMod()) return false;
  const st = cleanSet({ ...roomSet(), ...o });
  if (isOwner()) { P.mjSet = st; save(); pub(T.info(P.uid), myRoomInfo()); }
  if (MJ.info) MJ.info.set = { ...st }; send('set', { set: st }); enforce(); botLocks(); return true;
}
// the owner or an admin changed the settings: everyone applies them at once (the owner's phone also keeps them)
function setIn(f, d) {
  if (!d.set || !(f.uid === MJ.rid || roleOf(f.uid) === 'admin')) return;
  const st = cleanSet(d.set); if (MJ.info) MJ.info.set = st;
  if (isOwner()) { P.mjSet = st; save(); pub(T.info(P.uid), myRoomInfo()); }
  enforce(); botLocks();
}
// locked seats / all seats locked: whoever is not the owner or an admin leaves the seat (and the mic)
export const seatLocked = (n) => n !== 1 && (roomSet().lock || roomSet().ls.includes(n));
function enforce() {
  if (MJ.seat && MJ.seat !== 1 && !canMod() && seatLocked(MJ.seat)) { MJ.seat = 0; MJ.mic = false; micOff(); presence(); U.toast(t('أُقفل المقعد.. نزلت من الميكروفون')); }
}
// the computer members obey the locks too
function botLocks() { if (!MJ.rid || !iLead()) return; for (const m of botsIn()) if (m.seat && m.uid !== MJ.rid && seatLocked(m.seat)) { const b = botByUid(m.uid); if (b) botPres(b, 0, m.st); } }
const chatOk = (f) => !roomSet().chat || f.uid === MJ.rid || roleOf(f.uid) === 'admin';
export function modAll(k) { // mute / unmute / take down everyone on the seats the caller may act on
  let n = 0; for (const m of members()) if (m.seat && canModOn(m.uid) && (k !== 'unmute' || m.mu) && (k !== 'mute' || !m.mu)) { modAct(k, m.uid); n++; } return n;
}
function roleIn(f, d) {
  if (f.uid !== MJ.rid) return; const b = d.to === P.uid ? P.name : (MJ.mem[d.to] || {}).name || '?';
  if (MJ.info) { const a = (MJ.info.adm || []).filter((x) => x !== d.to); if (d.on) a.push(String(d.to)); MJ.info.adm = a; }
  line(null, t(d.on ? 'جعل {a} {b} مشرفاً 🛡' : 'ألغى {a} إشراف {b}', { a: f.name, b }));
  if (d.to === P.uid) U.toast(d.on ? t('أصبحت مشرفاً في المجلس 🛡') : t('أُلغي إشرافك'));
}
// taps (تكبيس): everyone can press the heart; the room counts them (sent in small batches)
let tapQ = 0, tapT = 0;
export function tapRoom() {
  if (!roomSet().tap) return false;
  MJ.tap = (MJ.tap || 0) + 1; tapQ++; P.taps = (P.taps || 0) + 1;
  if (!tapT) tapT = setTimeout(() => { tapT = 0; if (tapQ && MJ.rid) send('tap', { n: Math.min(40, tapQ) }); tapQ = 0; }, 1500);
  return true;
}
export function sit(n) {
  if (n === 1 && !isOwner()) return 'هذا المقعد لصاحب المجلس';
  if (seatLocked(n) && !canMod() && MJ.seat !== n) return roomSet().lock ? 'المقاعد مقفلة.. صاحب المجلس فقط يمكنه فتحها' : 'هذا المقعد مقفل';
  const s = seatOf(n); if (s && s.uid !== P.uid) return 'هذا المقعد مشغول';
  if (!isMember() && !canMod() && MJ.seat !== n) return 'انضم إلى المجلس أولاً لتصعد إلى المايك';
  if (roomSet().req && !canMod() && !MJ.seat && reqOk !== n) { send('sreq', { n }); return 'أُرسل طلبك لصاحب المجلس.. انتظر الموافقة'; }
  reqOk = 0; MJ.seat = n; MJ.st = Date.now(); presence(); return '';
}
export function stand() { MJ.seat = 0; MJ.mic = false; micOff(); presence(); }
// seat by request: a listener asks, the owner or an admin answers (the first answer wins)
function reqIn(f, d) {
  const n = Math.max(2, Math.min(SEATS, +d.n || 2)); MJ.reqs = (MJ.reqs || []).filter((r) => r.uid !== f.uid);
  if (canMod()) { MJ.reqs.push({ uid: f.uid, name: f.name, n, t: Date.now() }); MJ.reqs = MJ.reqs.slice(-6); U.sound('join'); }
}
export function seatReply(uid, ok) {
  const r = (MJ.reqs || []).find((x) => x.uid === uid); MJ.reqs = (MJ.reqs || []).filter((x) => x.uid !== uid);
  if (!r || !canMod()) return; send(ok ? 'sok' : 'sno', { to: uid, n: r.n });
  line(null, t(ok ? 'وافق {a} على جلوس {b}' : 'رفض {a} طلب {b}', { a: P.name, b: r.name }));
}
function reqAns(f, d) {
  if (!(f.uid === MJ.rid || roleOf(f.uid) === 'admin')) return; MJ.reqs = (MJ.reqs || []).filter((x) => x.uid !== d.to);
  if (d.to !== P.uid) return;
  if (d.k === 'sno') { U.toast(t('رفض {a} طلب المقعد', { a: f.name })); return; }
  const n = Math.max(2, Math.min(SEATS, +d.n || 2)); let free = seatOf(n) ? 0 : n;
  for (let i = 2; !free && i <= SEATS; i++) if (!seatOf(i) && !seatLocked(i)) free = i;
  if (!free) { U.toast(t('لا يوجد مقعد فارغ الآن')); return; }
  reqOk = free; const er = sit(free); if (!er) U.toast(t('وافق {a}.. أنت الآن على المقعد', { a: f.name }));
}
export const reqHtml = () => (canMod() ? (MJ.reqs || []).filter((r) => Date.now() - r.t < 5 * 60e3 && !members().some((m) => m.uid === r.uid && m.seat)).map((r) => `<p class="mreq"><img class="ici" src="ui/ic/mod_req.webp" alt=""> <b>${esc(r.name)}</b> ${t('يطلب مقعداً')} <button class="btn-gold sm" data-sreq="${esc(r.uid)}|1">${t('قبول')}</button><button class="btn-ghost sm" data-sreq="${esc(r.uid)}|0">${t('رفض')}</button></p>`).join('') : '');
// membership: a member belongs to the room (listed in its members, the room is in "my rooms"), not just passing by
export const isMember = (rid = MJ.rid) => rid === P.uid || (P.mjJoined || []).includes(rid);
export function joinRoom() {
  if (!MJ.rid || isMember()) return false;
  P.mjJoined = [...(P.mjJoined || []).filter((x) => x !== MJ.rid), MJ.rid].slice(-50); if (!P.follow.includes(MJ.rid)) P.follow.push(MJ.rid); save();
  const j = Date.now(); pub(T.mb(MJ.rid, P.uid), { ...card(), j, t: j }); MJ.mbs[P.uid] = { ...card(), uid: P.uid, j };
  send('join'); line(null, t('انضم {p} إلى أعضاء المجلس 🎉', { p: P.name })); return true;
}
export function quitRoom() {
  if (!MJ.rid || MJ.rid === P.uid) return; P.mjJoined = (P.mjJoined || []).filter((x) => x !== MJ.rid); save();
  pub(T.mb(MJ.rid, P.uid), null); delete MJ.mbs[P.uid];
}
export function dropMember(uid) { // the owner or an admin takes someone out of the members
  if (!canModOn(uid) || !okId(uid)) return false; pub(T.mb(MJ.rid, uid), null); delete (MJ.mbs || {})[uid]; send('mbout', { to: uid }); return true;
}
// the members list: real members, the owner first; a computer room also lists the computer people sitting in it
export function memberList() {
  const o = Object.values(MJ.mbs || {}).filter((m) => m.uid !== MJ.rid);
  if (isBot(MJ.rid)) for (const m of members()) if (isBot(m.uid) && m.uid !== MJ.rid && !o.some((x) => x.uid === m.uid)) o.push({ ...m, j: 0 });
  const ow = MJ.rid === P.uid ? { ...card(), uid: P.uid } : MJ.mem[MJ.rid] || (MJ.info && MJ.info.owner && { ...MJ.info.owner, uid: MJ.rid });
  return [ow, ...o.sort((a, b) => (b.lv || 1) - (a.lv || 1))].filter(Boolean).map(withPhoto);
}
export const memberCount = () => memberList().length + (isBot(MJ.rid) ? 20 + Math.floor(hash(MJ.rid, 9) * 600) : 0);
export function follow() { const i = P.follow.indexOf(MJ.rid); if (i < 0) P.follow.push(MJ.rid); else P.follow.splice(i, 1); save(); return i < 0; }
function giftIn(f, d) {
  const gf = GIFTS.find((x) => x.id === d.gid); if (!gf || !okId(d.to)) return;
  const q = Math.max(1, Math.min(520, +d.q || 1)), v = giftValue(gf) * q; addSupport(v);
  addTop(f.uid, f.name, f.sex, v);
  const to = d.to === P.uid ? P.name : (MJ.mem[d.to] || {}).name || '?';
  const gq = t(gf.n) + (q > 1 ? ' ×' + q : '');
  line(null, t('أرسل {a} {g} إلى {b}', { a: f.name, g: gq, b: to }));
  if (d.to === P.uid) { const sh = gotGift(gf, f.name, q); const won = sh.g ? t('+{n} جوهرة', { n: sh.g }) : t('+{n} عملة', { n: sh.c }); addMsg('act', t('هدية من {n}', { n: f.name }), t('أرسل لك {n} {g} في المجلس (+{c} جاذبية)', { n: f.name, g: gq, c: gf.ch * q }) + ' · ' + won); U.toast(t('أرسل لك {n} {g}', { n: f.name, g: gq }) + ' · ' + won); }
  U.mjGift(gf, d.to, f, q);
  const th = roomSet().thx; if (isOwner() && th && !isBot(f.uid) && Date.now() - thxAt > 8000) { thxAt = Date.now(); const x = th.replace(/\{name\}/g, f.name).slice(0, 140); setTimeout(() => { if (MJ.rid) { line({ ...card() }, x); send('chat', { x }); } }, 900); }
}
export const GIFT_MIN = 30; let giftTs = [];
export function giveGift(gid, to, q = 1) {
  const gf = GIFTS.find((x) => x.id === gid); if (!gf) return 'الهدية غير موجودة';
  if (!roomSet().gift) return 'الهدايا مغلقة في هذا المجلس';
  giftTs = giftTs.filter((x) => Date.now() - x < 60e3); if (giftTs.length >= GIFT_MIN) return 'تمهّل قليلاً.. الحد {n} هدية في الدقيقة'; giftTs.push(Date.now());
  const err = payGift(gf, (MJ.mem[to] || {}).name, q); if (err) return err;
  const v = giftValue(gf) * q; addSupport(v); addTop(P.uid, P.name, P.sex, v);
  send('gift', { gid, to, q }); line(null, t('أرسل {a} {g} إلى {b}', { a: P.name, g: t(gf.n) + (q > 1 ? ' ×' + q : ''), b: (MJ.mem[to] || {}).name || '?' })); U.mjGift(gf, to, { ...card(), photo: P.photo }, q); return '';
}

// ------------------------------------------------ voice (phone to phone)
function play(pid, st) { stopAudio(pid); const a = new Audio(); a.srcObject = st; a.autoplay = true; a.setAttribute('playsinline', ''); a.style.display = 'none'; document.body.appendChild(a); a.muted = !!MJ.spkOff; voices.set(pid, a); a.play().catch(() => {}); meters.set(pid, meterOf(st)); }
function stopAudio(pid) { const a = voices.get(pid); if (a) { a.pause(); a.srcObject = null; a.remove(); voices.delete(pid); } dropMeter(pid); }
// voice level of each speaker (0..1), read by the 3D stage to size the pulse ring; an analyser only listens, it plays nothing
const meters = new Map();
function meterOf(stream) { try { const ac = audio(), src = ac.createMediaStreamSource(stream), an = ac.createAnalyser(); an.fftSize = 256; src.connect(an); return { an, src, buf: new Uint8Array(256) }; } catch (e) { return null; } }
function dropMeter(k) { const m = meters.get(k); if (m) { try { m.src.disconnect(); } catch (e) { /* gone */ } meters.delete(k); } }
export function voiceLevel(k) { const m = meters.get(k); if (!m) return 0; m.an.getByteTimeDomainData(m.buf); let s = 0; for (let i = 0; i < m.buf.length; i++) { const d = (m.buf[i] - 128) / 128; s += d * d; } return Math.min(1, Math.sqrt(s / m.buf.length) * 7); }
// the voice link: one peer per phone; it comes back by itself after the network drops (common on mobile data)
let vtick = 0;
function newPeer() {
  try { if (peer && !peer.destroyed) peer.destroy(); } catch (e) { /* gone */ }
  const p = new Peer(OPTS()); peer = p;
  p.on('open', () => { if (peer === p) { presence(); if (MJ.mic) for (const m of members()) callOne(m); } });
  p.on('call', (c) => { c.answer(); rcalls.set(c.peer, c); c.on('stream', (st) => play(c.peer, st)); c.on('close', () => stopAudio(c.peer)); c.on('error', () => stopAudio(c.peer)); });
  p.on('disconnected', () => setTimeout(() => { try { if (peer === p && p.disconnected && !p.destroyed) p.reconnect(); } catch (e) { /* later */ } }, 1000));
  p.on('error', (e) => { const k = e && e.type; if (peer === p && ['network', 'server-error', 'socket-error', 'socket-closed', 'unavailable-id'].includes(k)) setTimeout(() => { if (peer === p && MJ.rid && !p.open) newPeer(); }, 4000); });
}
// every few seconds: rebuild a dead link, and call again anyone I'm not connected to while I'm on the mic
function voiceWatch() {
  if (!MJ.rid) return;
  if (!peer || peer.destroyed) { newPeer(); return; }
  if (peer.disconnected) { try { peer.reconnect(); } catch (e) { newPeer(); } return; }
  if (!MJ.mic || !peer.open) return;
  for (const m of members()) {
    if (!m.pid || isBot(m.uid)) continue;
    const c = calls.get(m.uid), pc = c && c.peerConnection, st = pc ? pc.iceConnectionState : '';
    if (!c || (!c.open && Date.now() - (c._t || 0) > 12000) || st === 'failed' || st === 'closed') callOne(m);
  }
}
function hangUp(uid) { const c = calls.get(uid); if (c) { try { c.close(); } catch (e) { /* closed */ } calls.delete(uid); } }
function callOne(m) {
  if (!MJ.mic || !micStream || !peer || !peer.open || !m.pid) return;
  hangUp(m.uid); try { const c = peer.call(m.pid, outStream(), { metadata: { k: 'mj' } }); if (!c) return; c._t = Date.now(); c.on('error', () => { if (calls.get(m.uid) === c) calls.delete(m.uid); }); c.on('close', () => { if (calls.get(m.uid) === c) calls.delete(m.uid); }); calls.set(m.uid, c); } catch (e) { /* later */ }
}
// ------------------------------------------------ room music
// a song from the phone: only someone on the mic; it is mixed into his voice line, so everyone hears it with him
// a YouTube link: everyone opens the official player at the same second (main.js shows it from MJ.music)
let mix = null; // { ac, dest, el, url }
const outStream = () => (mix ? mix.dest.stream : micStream);
function swapTrack() { const tr = outStream() && outStream().getAudioTracks()[0]; if (!tr) return; if (MJ.mic && MJ.rid) relayTalk(outStream(), VT(MJ.rid, P.uid), P.uid);
  for (const c of calls.values()) { try { const sd = c.peerConnection && c.peerConnection.getSenders().find((x) => x.track && x.track.kind === 'audio'); if (sd) sd.replaceTrack(tr); } catch (e) { /* ignore */ } } }
function stopMix() { if (!mix) return; const m = mix; mix = null; try { m.el.pause(); URL.revokeObjectURL(m.url); m.ac.close(); } catch (e) { /* ignore */ } swapTrack(); }
export function musicSong(file) {
  if (!file) return '';
  if (!MJ.mic || !micStream) return 'افتح الميكروفون أولاً ليسمع الجميع الأغنية';
  stopMix(); const AC = window.AudioContext || window.webkitAudioContext; const ac = new AC(), dest = ac.createMediaStreamDestination();
  ac.createMediaStreamSource(micStream).connect(dest);
  const url = URL.createObjectURL(file), el = new Audio(url); el.loop = true; const src = ac.createMediaElementSource(el);
  const toRoom = ac.createGain(); toRoom.gain.value = 0.55; src.connect(toRoom); toRoom.connect(dest);
  const me2 = ac.createGain(); me2.gain.value = 0.6; src.connect(me2); me2.connect(ac.destination);
  mix = { ac, dest, el, url }; el.play().catch(() => {}); ac.resume && ac.resume(); swapTrack();
  MJ.music = { k: 'file', name: String(file.name || 'أغنية').replace(/\.[^.]+$/, '').slice(0, 40), by: P.uid, at: Date.now() };
  send('music', { m: 'file', name: MJ.music.name }); presence(); U.mjRender(); return '';
}
export function musicYt(id) {
  if (!/^[\w-]{11}$/.test(String(id))) return 'هذا الرابط ليس رابط يوتيوب';
  if (!MJ.seat) return 'اجلس على مقعد أولاً';
  stopMix(); MJ.music = { k: 'yt', id, name: 'YouTube', by: P.uid, at: Date.now() };
  send('music', { m: 'yt', vid: id }); presence(); U.mjRender(); return '';
}
// ---- shared screen (نتفرج سوا): one controller, everyone follows his position
const scrWire = () => ({ vid: MJ.scr.vid, pos: Math.round(MJ.scr.pos * 10) / 10, at: MJ.scr.at, pz: MJ.scr.pz ? 1 : 0, title: MJ.scr.title || '' });
export const canScreen = () => canMod(); // the shared screen: the owner and the admins only
export function scrStart(id) {
  if (!/^[\w-]{11}$/.test(String(id))) return 'هذا الرابط ليس رابط يوتيوب';
  if (!canScreen()) return 'الشاشة للمالك والمشرفين فقط';
  if (MJ.music && MJ.music.k === 'yt') musicStop();
  MJ.scr = { vid: id, by: P.uid, pos: 0, at: Date.now(), pz: 0, title: '' };
  send('scr', scrWire()); presence(); line(null, t('شغّل {p} الشاشة', { p: P.name })); U.mjRender(); return '';
}
// the controller's player moved: tell the room (quiet = just a heartbeat)
export function scrState(pos, paused, quiet) {
  if (!MJ.scr || MJ.scr.by !== P.uid) return;
  MJ.scr.pos = +pos || 0; MJ.scr.at = Date.now(); MJ.scr.pz = paused ? 1 : 0;
  send('scr', scrWire()); if (!quiet) presence();
}
export function scrTitle(x) { if (MJ.scr && MJ.scr.by === P.uid && x && MJ.scr.title !== x) { MJ.scr.title = String(x).slice(0, 80); send('scr', scrWire()); presence(); } }
export function scrStop(why) {
  if (!MJ.scr) return;
  if (MJ.scr.by === P.uid || canMod()) send('scr', { off: 1, why: why || '' });
  MJ.scr = null; presence(); U.mjRender();
}
function scrIn(f, d) {
  if (d.off) { if (MJ.scr && (MJ.scr.by === f.uid || f.uid === MJ.rid || roleOf(f.uid) === 'admin')) { MJ.scr = null; if (!d.quiet) line(null, d.why === 'adult' ? t('أُغلقت الشاشة: هذا المحتوى ممنوع هنا') : t('أغلق {p} الشاشة', { p: f.name })); U.mjRender(); } return; }
  const vid = String(d.vid || ''); if (!/^[\w-]{11}$/.test(vid)) return;
  if (f.uid !== MJ.rid && roleOf(f.uid) !== 'admin') return; // only the owner and the admins run the screen
   // only one controller (the owner can take over)
  const fresh = !MJ.scr || MJ.scr.vid !== vid;
  MJ.scr = { vid, by: f.uid, pos: Math.max(0, +d.pos || 0), at: Math.min(Date.now(), +d.at || Date.now()), pz: d.pz ? 1 : 0, title: String(d.title || '').slice(0, 80), byName: f.name };
  if (fresh && !d.quiet) line(null, t('شغّل {p} الشاشة', { p: f.name }));
  U.mjRender();
}
export const canStopMusic = () => !MJ.music || MJ.music.by === P.uid || canMod();
export function musicStop() { if (!canStopMusic()) return false; stopMix(); if (MJ.music) send('music', { m: 'off' }); MJ.music = null; presence(); U.mjRender(); }
function musicIn(f, d) {
  const k = d.m || d.k;
  if (k === 'off') { if (MJ.music && MJ.music.by !== f.uid && f.uid !== MJ.rid && roleOf(f.uid) !== 'admin') return; if (MJ.music && MJ.music.by === P.uid) stopMix(); MJ.music = null; U.mjRender(); return; } // only who started it, the owner or an admin stop it
  if (MJ.music && MJ.music.by === P.uid) stopMix(); // someone else took over the music
  const vid = String(d.vid || d.id || '');
  if (k === 'yt' && false && /^[\w-]{11}$/.test(vid)) MJ.music = { k: 'yt', id: vid, name: 'YouTube', by: f.uid, at: Date.now() - Math.max(0, Math.min(36e5, +d.off || 0)) };
  else if (k === 'file') MJ.music = { k: 'file', name: String(d.name || 'أغنية').slice(0, 40), by: f.uid, at: Date.now() };
  else return;
  if (!d.quiet) line(null, t('شغّل {p} موسيقى', { p: f.name }));
  U.mjRender();
}
const loud = (on) => { try { if (window.LammaAudio) window.LammaAudio.speaker(!!on); } catch (e) { /* browser */ } };
export async function micOn() {
  if (!MJ.seat) { // pressing the mic while listening takes the first free seat (like "take the mic")
    const f = []; for (let n = 2; n <= SEATS; n++) if (!seatOf(n)) f.push(n);
    if (isOwner()) f.unshift(1);
    const err = f.length ? sit(f[0]) : 'كل المقاعد مشغولة'; if (err) return err;
  }
  if (MJ.muted) return 'أغلق المشرف ميكروفونك';
  try {
    if (!micStream) micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: P.mjNs !== 0, autoGainControl: true } });
  } catch (e) { return 'الميكروفون غير متاح.. اسمح للتطبيق باستخدام الميكروفون'; }
  micStream.getTracks().forEach((x) => { x.enabled = true; }); MJ.mic = true; loud(true); presence(); relayTalk(outStream(), VT(MJ.rid, P.uid), P.uid); if (!meters.has('me')) meters.set('me', meterOf(micStream));
  if (!peer || !peer.open) return ''; // the voice goes through the relay until the direct line is ready
  for (const m of members()) callOne(m);
  return '';
}
export function micOff() {
  if (mix) { stopMix(); if (MJ.music && MJ.music.by === P.uid) { send('music', { m: 'off' }); MJ.music = null; } }
  MJ.mic = false; relayQuiet(); for (const c of calls.values()) try { c.close(); } catch (e) { /* closed */ } calls.clear();
  dropMeter('me'); if (micStream) { micStream.getTracks().forEach((x) => x.stop()); micStream = null; } loud(false);
}
export function speakerToggle() { MJ.spkOff = !MJ.spkOff; for (const a of voices.values()) a.muted = MJ.spkOff; relayMute(MJ.spkOff); return !MJ.spkOff; }
export const talkingPids = () => [...voices.keys()];

// ------------------------------------------------ views
const bars = '<i class="bars"><b></b><b></b><b></b></i>';
export function roomCard(r) {
  const ow = withPhoto({ ...(r.owner || {}), uid: r.rid }), fr = isFriend(r.rid);
  return `<button class="mjc${fr ? ' fr' : ''}" data-mjgo="${r.rid}" data-mjk="${esc((r.name + ' ' + r.rid + ' ' + (ow.name || '')).toLowerCase())}"><span class="mjc-bg">${scene(r.bg)}</span>${r.pin ? '<i class="pinb">📌</i>' : ''}<em class="mjn">${bars}${r.n}</em>
    ${r.bp ? `<i class="mjc-bt">${U.tierBadge ? U.tierBadge(r.bp, 1, true) : ''}</i>` : ''}${fr ? `<i class="mjc-fr">${t('صديقك')}</i>` : ''}<span class="mjc-tx"><span class="mjc-ow">${U.avHtml(ow, 26)}<em>${esc(ow.name || '')}</em></span><b>${r.flag} ${esc(r.name)}</b><small>${esc(r.ann || t('أهلاً بكم'))}</small></span></button>`;
}
// the search box filters the cards already on screen (no re-render, so the keyboard stays open)
export function mjFilter(q) { MJ.q = String(q || '').trim().toLowerCase().slice(0, 30); let n = 0;
  document.querySelectorAll('#page .mjgrid .mjc').forEach((c) => { const ok = !MJ.q || (c.dataset.mjk || '').includes(MJ.q); c.style.display = ok ? '' : 'none'; if (ok) n++; });
  const e = document.querySelector('#page [data-mjnone]'); if (e) e.hidden = n > 0; }
export function listPage() {
  const tabs = [['disc', 'اكتشاف'], ['pop', 'شائعة'], ['mine', 'غرفتي']];
  const cats = [['rec', 'الموصى بها'], ['fun', 'منطقة المرح'], ['top', 'أفضل الأندية'], ['new', 'الصاعدة']];
  let body = '';
  if (!MJ.list) { body = skel('card', 6); U.loadMj(); }
  else {
    let l = MJ.list.slice();
    if (MJ.tab === 'mine') l = l.filter((r) => r.rid === P.uid || P.follow.includes(r.rid) || (P.mjJoined || []).includes(r.rid));
    else if (MJ.tab === 'pop') l.sort((a, b) => b.g - a.g || b.n - a.n);
    else {
      if (MJ.cat === 'fun') l = l.filter((r) => r.cat === 'fun' || r.cat === 'games');
      if (MJ.cat === 'top') l.sort((a, b) => b.g - a.g); else if (MJ.cat === 'new') l.sort((a, b) => b.made - a.made); else l.sort((a, b) => b.n - a.n || b.t - a.t);
    }
    if (MJ.flag) l = l.filter((r) => r.flag === MJ.flag);
    l.sort((a, b) => (isFriend(b.rid) ? 1 : 0) - (isFriend(a.rid) ? 1 : 0)); // friends' rooms first
    if (MJ.tab !== 'mine') l.sort((a, b) => (b.pin ? 1 : 0) - (a.pin ? 1 : 0));
    const fl = [...new Set(MJ.list.map((r) => r.flag))].filter(Boolean).slice(0, 10);
    const flags = fl.length > 1 ? `<div class="chips mjfl"><button data-mjflag="" class="${MJ.flag ? '' : 'on'}">🌍 ${t('الكل')}</button>${fl.map((f) => `<button data-mjflag="${f}" class="${MJ.flag === f ? 'on' : ''}">${f}</button>`).join('')}</div>` : '';
    const q = MJ.q ? (x) => (x.name + ' ' + x.rid + ' ' + ((x.owner || {}).name || '')).toLowerCase().includes(MJ.q) : () => true;
    body = flags + (l.length ? `<div class="mjgrid">${l.map(roomCard).join('')}</div><p class="note" data-mjnone ${l.some(q) ? 'hidden' : ''}>${t('لا يوجد مجلس بهذا الاسم')}</p>` : MJ.tab === 'mine'
      ? empty({ icon: '🛋️', title: t('لا توجد مجالس هنا بعد'), sub: t('أنشئ مجلسك أو تابع مجالس أصدقائك بالقلب ❤') })
      : empty({ icon: '🎙️', title: t('لا توجد مجالس نشطة الآن'), sub: t('افتح مجلسك وادعُ أصدقاءك'), btn: t('تحديث'), attrs: 'data-mjre' }));
  }
  const mine = P.mjName ? `<button class="btn-gold" data-mjgo="${P.uid}">${t('ادخل مجلسي')}</button>` : `<button class="btn-gold" data-mjnew>${t('أنشئ مجلسك')}</button>`;
  return `<div class="mjtop">${tabs.map(([k, n]) => `<button data-mjt="${k}" class="${MJ.tab === k ? 'on' : ''}">${t(n)}</button>`).join('')}<button class="ic" data-golb="mj" aria-label="${t('المتصدرين')}">🏆</button><button class="ic" data-mjfind>🔍</button></div>
    <div class="mjq"><button class="mjq1" data-mjnewbies><span>🛋️</span><b>${t('جديد هنا')}</b></button><button class="mjq2" data-go="fr"><span>✈️</span><b>${t('ابحث عن أصدقاء')}</b></button></div>
    <div class="mjsq"><input type="search" maxlength="30" placeholder="${t('ابحث باسم المجلس أو صاحبه أو الـ ID')}" value="${esc(MJ.q)}" data-mjsq></div>
    ${MJ.tab === 'disc' ? `<div class="chips">${cats.map(([k, n]) => `<button data-mjc="${k}" class="${MJ.cat === k ? 'on' : ''}">${t(n)}</button>`).join('')}</div>` : ''}
    ${body}<div class="row2">${mine}<button class="btn-ghost" data-mjre>↻ ${t('تحديث')}</button></div>`;
}
// what each seat shows: empty, taken, talking (voice level or a fresh chat line), mic off, room owner, VIP
export function seatStates() {
  const out = [], now = Date.now();
  for (let n = 1; n <= SEATS; n++) {
    const mine = n === MJ.seat, m = mine ? { ...card(), mic: MJ.mic, uid: P.uid } : seatOf(n);
    if (!m) { out.push({ n, st: 'empty' }); continue; }
    const lvl = mine ? (MJ.mic ? voiceLevel('me') : 0) : m.mic ? Math.max(m.pid ? voiceLevel(m.pid) : 0, relayLevel(m.uid)) : 0, chat = now - (MJ.spoke[m.uid] || 0) < 1800;
    out.push({ n, uid: m.uid, st: 'taken', owner: m.uid === MJ.rid, vip: !!m.vip, mic: !!m.mic, me: mine, lvl, talk: lvl > 0.06 || chat });
  }
  return out;
}
// the empty-seat icons: thin line drawings, so the round glass seat stays light
const sic = (body) => `<svg class="sic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
export const SEAT_IC = {
  mic: sic('<rect x="9" y="2.8" width="6" height="11.4" rx="3"/><path d="M5.8 11.2a6.2 6.2 0 0 0 12.4 0M12 17.4v3.2M9 20.6h6"/>'),
  lock: sic('<path d="M7.6 10.6V8.2a4.4 4.4 0 0 1 8.8 0v2.4"/><rect x="5.2" y="10.6" width="13.6" height="10" rx="3"/><circle cx="12" cy="15" r="1.3" fill="currentColor" stroke="none"/><path d="M12 16.2v1.9"/>'),
  unlock: sic('<path d="M7.6 10.6V8.2a4.4 4.4 0 0 1 8.5-1.6"/><rect x="5.2" y="10.6" width="13.6" height="10" rx="3"/><circle cx="12" cy="15" r="1.3" fill="currentColor" stroke="none"/><path d="M12 16.2v1.9"/>'),
};
// account deleted: take down my own majlis and my place in the one I am in
export function mjWipe() {
  try { if (MJ.rid) { pub(T.mem(MJ.rid, P.uid), null); pub(T.mb(MJ.rid, P.uid), null); } } catch (e) { /* offline */ }
  pub(T.info(P.uid), null); pub(T.cnt(P.uid), null); pub(T.mb(P.uid, P.uid), null);
}
export function seatsHtml() {
  let h = '';
  for (let n = 1; n <= SEATS; n++) {
    const s0 = n === MJ.seat ? { ...card(), mic: MJ.mic, uid: P.uid } : seatOf(n), m = s0 && withPhoto(s0);
    const talk = m && m.uid !== P.uid && m.mic && ((m.pid && voices.has(m.pid)) || relayTalking(m.uid));
    h += `<button class="mseat ${m ? 'full' : 'free'} ${!m && seatLocked(n) ? 'locked' : ''} ${m && m.uid === P.uid ? 'me' : ''} ${talk ? 'talk' : ''} ${m && m.vip ? 'vip' : ''} ${m && m.uid === MJ.rid ? 'host' : ''} ${m && !m.mic ? 'muted' : ''}" data-ms="${n}" aria-label="${m ? esc(m.name) : t('مقعد فارغ {n}', { n })}"><span class="ms-av"><i class="ms-ring"></i>${m ? U.avHtml(m, 52) : `<span class="mic0 ${n === 1 ? 'own0' : ''}">${n === 1 ? U.I.crown : seatLocked(n) ? SEAT_IC.lock : SEAT_IC.mic}</span>`}${m ? `<i class="mon ${m.mic ? '' : 'off'}">${m.mic ? U.I.mic : U.I.micOff}</i>` : ''}${n === 1 && m ? `<i class="own">${U.I.crown}</i>` : ''}${m && roleOf(m.uid) === 'admin' ? '<i class="adm">🛡</i>' : ''}</span><small>${m ? esc(m.name) : n === 1 ? t('صاحب المجلس') : n}</small></button>`;
  }
  return h;
}
// photos: from each person's public card (cached), so every seat, the people bar and the banners show real photos
const withPhoto = (m) => (m.photo ? m : { ...m, photo: photoOf(m.uid, () => U.mjRender()) });
// everyone in the room (me first, then newest), with photos
export function npHtml() { const m = MJ.music; if (!m) return ''; const who = m.by === P.uid ? P.name : (MJ.mem[m.by] || {}).name || '';
  return `<i class="disc"></i><b>${esc(m.k === 'yt' ? t('يوتيوب') : m.name)}</b><small>${esc(who)}</small><span class="eq"><i></i><i></i><i></i><i></i></span>`; }
export function peopleHtml() {
  const all = [{ ...card(), uid: P.uid, photo: P.photo, t: Infinity }, ...members().filter((m) => m.uid !== P.uid).sort((a, b) => (b.st || 0) - (a.st || 0))];
  return all.map((m) => `<span title="${esc(m.name)}" data-mju="${esc(m.uid)}">${U.avHtml({ ...withPhoto(m), deco: '', vip: false, frame: m.vip ? m.frame : '' }, 30)}</span>`).join('');
}
// everyone in the room, for the list sheet: host first, then the seats in order, then the listeners
export function listHtml() {
  const all = [{ ...card(), uid: P.uid, photo: P.photo, seat: MJ.seat || 0, mic: !!MJ.mic, st: Infinity }, ...members().filter((m) => m.uid !== P.uid)];
  const rank = (m) => (m.uid === MJ.rid ? 0 : roleOf(m.uid) === 'admin' ? 0.5 : m.seat ? m.seat : 100);
  all.sort((a, b) => rank(a) - rank(b) || (b.lv || 1) - (a.lv || 1));
  const row = (m) => {
    const tags = [m.uid === MJ.rid ? `<em class="pl-host">${U.I.crown}${t('صاحب المجلس')}</em>` : roleOf(m.uid) === 'admin' ? `<em class="pl-adm">🛡 ${t('مشرف')}</em>` : '', (m.uid === P.uid ? MJ.muted : m.mu) ? '<em class="pl-mu">🔇</em>' : '', m.seat ? `<em>${t('مقعد {n}', { n: m.seat })}</em>` : `<em class="pl-ls">${t('مستمع')}</em>`,
      m.seat ? `<em class="pl-mic ${m.mic ? 'on' : ''}">${m.mic ? U.I.mic : U.I.micOff}</em>` : '', m.vip ? '<em class="vipp">VIP</em>' : ''].join('');
    const sx = m.sex === 'f' ? '<i class="sx f">♀</i>' : m.sex === 'm' ? '<i class="sx m">♂</i>' : '';
    return `<button class="plrow ${m.uid === P.uid ? 'me' : ''}" data-plu="${esc(m.uid)}">${U.avHtml(withPhoto(m), 44)}<span class="pl-t"><b>${esc(m.name)}${m.uid === P.uid ? ` <small>(${t('أنت')})</small>` : ''} ${sx}</b><span class="pl-g"><em class="pl-lv">${t('مستوى {n}', { n: m.lv || 1 })}</em>${m.age ? `<em>${t('{n} سنة', { n: m.age })}</em>` : ''}${tags}</span></span><i class="pl-go">‹</i></button>`;
  };
  return `<div class="plist"><h3>${t('الحاضرون في المجلس')} <small>(${all.length})</small></h3><div class="pl-rows">${all.map(row).join('')}</div></div>`;
}
export function chatHtml() {
  return MJ.chat.slice(-30).map((c) => c.cd && c.f ? `<p class="mcard"><b data-mju="${esc(c.f.uid)}">${esc(c.f.name)}</b> ${t('يستعرض بطاقته')} ${miniCard(c.cd)}</p>` : c.game ? `<p class="mgame">${c.f ? `<b>${esc(c.f.name)}</b>` : ''} ${t('يريد أن يلعب {g}', { g: U.gameName(c.game.gid) })} <button class="btn-gold sm" ${c.game.bot ? `data-mjbotg="${esc(c.game.bot)}|${esc(c.game.gid)}"` : `data-mjjoin="${c.game.code}"`}>${c.game.mine ? t('بانتظارك') : t('العب معاه')}</button></p>`
    : !c.f ? `<p class="sys">${esc(c.x)}</p>` : `<p class="${c.stk ? 'stkl' : 'bb-' + esc(String(c.f.bubble || 'x').replace(/[^a-z0-9]/gi, ''))}">${canDel(c) ? `<i class="mdel" data-mdel="${esc(c.mid)}"><img class="ici" src="ui/ic/mod_del.webp" alt=""></i>` : ''}<b data-mju="${esc(c.f.uid)}">${esc(c.f.name)}</b>${c.stk ? `<span class="bigstk">${esc(c.stk)}</span>` : esc(c.x)}</p>`).join('') + reqHtml();
}
// who the gift goes to: one person in the room, or everyone on the seats
export function giftTargets() {
  const all = members().filter((m) => m.uid !== P.uid).map(withPhoto);
  const rank = (m) => (m.uid === MJ.rid ? 0 : m.seat ? m.seat : 100);
  return all.sort((a, b) => rank(a) - rank(b));
}
export function giftToNow() {
  const ts = giftTargets(), seated = ts.filter((m) => m.seat);
  if (MJ.giftTo === 'all' && seated.length) return 'all';
  if (MJ.giftTo && ts.some((m) => m.uid === MJ.giftTo)) return MJ.giftTo;
  const d = ts.find((m) => m.uid === MJ.rid) || seated[0] || ts[0]; return d ? d.uid : '';
}
export function giftToHtml() {
  const g = giftToNow(); if (!g) return `<span class="gt-n">${t('لا أحد')}</span>`;
  if (g === 'all') return `<span class="gt-all">👥</span><span class="gt-n">${t('كل من على المقاعد')}</span>`;
  const m = withPhoto(MJ.mem[g] || { uid: g, name: '?' });
  return `${U.avHtml({ ...m, deco: '', vip: false, frame: '' }, 26)}<span class="gt-n">${esc(m.name)}</span>`;
}
export function giftToList() {
  const ts = giftTargets(), g = giftToNow(), seated = ts.filter((m) => m.seat).length;
  const row = (m) => `<button data-gto="${esc(m.uid)}" class="${g === m.uid ? 'on' : ''}">${U.avHtml({ ...m, deco: '', vip: false, frame: '' }, 30)}<span><b>${esc(m.name)}</b><small>${m.uid === MJ.rid ? '👑 ' + t('صاحب المجلس') : m.seat ? t('مقعد {n}', { n: m.seat }) : t('مستمع')}</small></span></button>`;
  return (seated > 1 ? `<button data-gto="all" class="${g === 'all' ? 'on' : ''}"><span class="gt-all">👥</span><span><b>${t('كل من على المقاعد')}</b><small>${t('{n} أشخاص', { n: seated })}</small></span></button>` : '') + (ts.map(row).join('') || `<small>${t('لا يوجد أحد غيرك في المجلس')}</small>`);
}
export function roomView() {
  const i = MJ.info || { name: '…', bg: '', hang: '', flag: '', ann: '' }, ms = members().length + 1;
  const top = Object.entries(MJ.top).sort((a, b) => b[1].v - a[1].v).slice(0, 4);
  return `<div class="mjbg">${scene(i.bg, true)}</div>${hang(i.hang)}
    <div class="mjbar"><button class="ic" data-mjmin aria-label="${t('صغّر المجلس')}"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg></button><button class="ic mjoff" data-mjx aria-label="${t('اخرج من المجلس')}"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button><button class="ic" data-mjmenu aria-label="${t('قائمة المجلس')}">⋯</button><button class="ic" data-mjinv aria-label="${t('ادعُ أصدقاءك')}">${U.I.addf || '＋'}</button><button class="ic" data-mjshare>${U.I.share}</button>
      <button class="mjname" data-mjinfo aria-label="${t('معلومات المجلس')}"><b>${esc(i.flag || '')} ${esc(i.name)}</b><small><i class="mjlv">Lv.${roomLevel().lv}</i>${roomSet().lock ? ' 🔒' : ''} ID ${esc((i.owner && i.owner.vid) || MJ.rid)}</small></button>
      ${isOwner() ? '' : isMember() ? `<button class="mjmb on" data-mjinfo aria-label="${t('عضو')}"><img class="ici" src="ui/ic/check.webp" alt="">${t('عضو')}</button>` : `<button class="mjmb" data-mjmb>＋ ${t('انضم')}</button>`}</div>
    <div class="mjrow"><button class="mjcount" data-mjlist aria-label="${t('الحاضرون في المجلس')}">👤 ${ms}</button><span class="mjppl">${peopleHtml()}</span><span class="mjg">🏆 ${U.fmt(MJ.g)}</span><span class="mjtn">❤ <b data-mjtapn>${U.fmt(MJ.tap || 0)}</b></span></div><div class="mjbt" data-mjbt></div>
    <div class="mjtop3" data-mjtop3>${top3Html()}</div>
    ${i.ann ? `<div class="mjann">📢 ${esc(i.ann)}</div>` : ''}
    ${MJ.scr ? '<div class="mjscr-slot"></div>' : ''}
    <div class="bzslot" data-bzslot></div>
    <div class="mjnp" data-mjnp></div>
    <div class="mjstage"><div class="mseats">${seatsHtml()}</div></div>
    <div class="mjlog" data-mjlog>${chatHtml()}</div>
    <div class="mjstk" data-mjstks>${U.shHead('😀 ' + t('ستيكرات'))}${myStickers().map((e) => `<button data-mjs="${e}">${e}</button>`).join('')}<button class="more" data-go2shop="stk">＋</button></div>
    <div class="mjgifts" data-mjgs>${U.shHead('🎁 ' + t('الهدايا'))}<div class="gwal"><span data-mjwal>${U.wallet()}</span><small class="gnote">${t('يذهب نصف ثمن الهدية لمن تهديه')}</small></div>
      ${U.giftTabs()}<div class="glist gsel" data-tab="${U.gTab()}" data-empty="${t('الحقيبة فارغة.. اشترِ هدايا من المتجر')}" data-mjglist>${U.giftBtns('mjg')}</div>
      <div class="gbar"><button class="gto" data-gtopick>${giftToHtml()}<i class="dd">▾</i></button><button class="gqb" data-gqpick>×<b data-gqn>${U.gq()}</b><i class="dd">▾</i></button><button class="btn-gold gsend" data-gsend>${t('أرسل')}</button></div></div>
    <div class="gpop" data-gpop></div>
    <div class="mjms" data-mjms>${U.shHead('📺 ' + t('شاشة المشاهدة الجماعية'))}<small>${t('ضع رابط فيديو يوتيوب ليُعرض على الشاشة لدى كل من في المجلس في اللحظة نفسها. المحتوى +18 ممنوع.')}</small>
      ${canScreen() ? `<form class="ytf" data-mjscf><input dir="ltr" placeholder="${t('ضع رابط يوتيوب')}" data-mjscu><button class="btn-gold sm">${t('اعرض')}</button></form>${MJ.scr ? `<button class="btn-ghost danger" data-mjscstop>${U.I.stop}${t('أوقف الشاشة')}</button>` : ''}` : `<p class="note">🔒 ${t('تشغيل الشاشة للمالك والمشرفين فقط')}</p>`}
      <b>${t('موسيقى للمجلس')}</b><small>${t('الأغنية من هاتفك تصل للجميع عبر ميكروفونك')}</small>
      <label class="btn-ghost">${U.I.song}${t('أغنية من هاتفك')}<input type="file" accept="audio/*" hidden data-mjsong></label><button class="btn-ghost danger" data-mjmstop>${U.I.stop}${t('أوقف الموسيقى')}</button></div>
    <div class="mjgames" data-mjgm>${U.shHead('🎮 ' + t('ألعاب'))}<div class="bzpick"><span>${U.art ? U.art('buzz') : '🔔'}</span><b>${t('الباز في المجلس')}<small>${t('أسئلة لـ 2 أو 4 والباقون يشاهدون')}</small></b><button class="btn-gold sm" data-bzst="2">2</button><button class="btn-gold sm" data-bzst="4">4</button></div><b>${t('العب مع حد من المجلس')}</b><div class="pick">${U.gamesPick()}</div></div>
    <div class="mjbot"><button class="ic gift-b" data-mjgift>🎁</button><button class="ic" data-mjgame>🎮</button><button class="ic" data-mjmus aria-label="${t('شاشة المشاهدة الجماعية')}">📺</button>
      <form class="mjin" data-mjform><input maxlength="140" placeholder="${t('قل شيئاً…')}" data-mjtx></form>
      <button class="ic" data-mjstk>😀</button><button class="ic ${MJ.spkOff ? 'off' : ''}" data-mjspk>${MJ.spkOff ? U.I.spkOff : U.I.spk}</button><button class="ic ${MJ.mic ? 'on' : ''}" data-mjmic>${MJ.mic ? U.I.mic : U.I.micOff}</button></div>
    <div class="gfx" data-mjfx></div>`;
}

// ------------------------------------------------ bots in the room
// One real phone in the room (the same "leader" that keeps the count) plays all the bots: it publishes their
// presence and their messages on the room topic, so every phone in the room sees the same bots.
let botTick = 0, botStart = 0;
const botLast = {}, thanked = {}; // uid -> last presence beat; bot+sender -> last thank-you
const botsIn = () => members().filter((m) => isBot(m.uid));
const iLead = () => !!MJ.rid && [P.uid, ...members().filter((m) => !isBot(m.uid)).map((m) => m.uid)].sort()[0] === P.uid;
const freeSeat = () => { const f = []; for (let n = 2; n <= SEATS; n++) if (!seatOf(n) && MJ.seat !== n && !seatLocked(n)) f.push(n); return f.length ? f[Math.floor(Math.random() * f.length)] : 0; };
function botPres(b, seat, st) { botLast[b.uid] = Date.now(); pub(T.mem(MJ.rid, b.uid), { ...botCard(b), seat, st: st || Date.now(), mic: false, mu: botMu[b.uid] ? 1 : 0, pid: '', t: Date.now() }, false); }
function botSend(b, k, extra) { pub(T.x(MJ.rid), { id: Math.random().toString(36).slice(2, 10), k, from: botCard(b), t: Date.now(), ...(extra || {}) }, false); }
const later = (ms, f) => setTimeout(() => { if (MJ.rid && iLead()) f(); }, ms);
function botEnter(b, quiet) {
  const seat = b.uid === MJ.rid ? 1 : Math.random() < 0.55 ? freeSeat() : 0;
  botPres(b, seat); if (!quiet) { later(500, () => botSend(b, 'enter')); if (Math.random() < 0.5) later(2500 + Math.random() * 4000, () => { if (!roomSet().chat) botSend(b, 'chat', { x: bsay('hi') }); }); }
}
function botLeave(m) { const b = botByUid(m.uid); if (!b) return; if (Math.random() < 0.3 && !roomSet().chat) botSend(b, 'chat', { x: bsay('bye') }); later(1200, () => pub(T.mem(MJ.rid, b.uid), null, false)); }
function director() {
  if (!MJ.rid || !iLead() || document.hidden) return;
  botLocks();
  const inn = botsIn(), have = new Set([P.uid, ...members().map((m) => m.uid), ...Object.keys(botBan).filter((u) => botBan[u] > Date.now())]);
  for (const m of inn) if (Date.now() - (botLast[m.uid] || 0) > 30000) botPres(botByUid(m.uid) || m, m.seat, m.st); // keep them alive
  if (isBot(MJ.rid) && !MJ.mem[MJ.rid]) { const o = botByUid(MJ.rid); if (o) botEnter(o, true); }
  // the first seconds: fill the room quietly, as if they were already there
  if (Date.now() - botStart < 9000 && inn.length < MJ.botWant * 0.75) { for (let i = 0; i < 3; i++) { const b = randomBot(have); if (b) { have.add(b.uid); botEnter(b, true); } } return; }
  const r = Math.random();
  if (inn.length < MJ.botWant && r < 0.22) { const b = randomBot(have); if (b) botEnter(b); return; }
  if (inn.length > 2 && r > 0.95 && Date.now() - botStart > 40000) { const c = inn.filter((x) => x.uid !== MJ.rid); const m = c[Math.floor(Math.random() * c.length)]; if (m) botLeave(m); return; }
  if (!inn.length) return;
  const b = botByUid(inn[Math.floor(Math.random() * inn.length)].uid); if (!b) return;
  const x = Math.random();
  if (x < 0.30 * b.chat) { if (!roomSet().chat) botSend(b, 'chat', { x: bsay('chat') }); }
  else if (x < 0.36) { const s = myStickers(); if (s.length) botSend(b, 'stk', { e: s[Math.floor(Math.random() * s.length)] }); }
  else if (x < 0.42) { // a small gift to someone on a seat (sometimes a real person)
    const seated = members().filter((m) => m.seat && m.uid !== b.uid).map((m) => m.uid).concat(MJ.seat ? [P.uid] : []);
    const real = seated.filter((u) => !isBot(u)), pool = real.length && Math.random() < 0.25 ? real : seated.filter((u) => isBot(u));
    const g = cheapGifts(); if (pool.length && g.length) botSend(b, 'gift', { gid: g[Math.floor(Math.random() * g.length)].id, to: pool[Math.floor(Math.random() * pool.length)] });
  } else if (x < 0.48) { const m = MJ.mem[b.uid]; if (m && m.uid !== MJ.rid) botPres(b, m.seat ? (Math.random() < 0.4 ? 0 : m.seat) : freeSeat()); }
  else if (x < 0.49) { const gid = ['ludo', 'domino', 'xo', 'football', 'words', 'quiz'][Math.floor(Math.random() * 6)]; botSend(b, 'game', { code: String(1000 + Math.floor(Math.random() * 9000)), gid }); }
}
// bots answer people: a hello, a question, a gift
function botReact(k, f, d) {
  if (!MJ.rid || isBot(f.uid) || !iLead()) return;
  const inn = botsIn(); if (!inn.length) return;
  const one = () => botByUid(inn[Math.floor(Math.random() * inn.length)].uid);
  if (roomSet().chat) return;
  if (k === 'chat' && (Math.random() < 0.6 || /سلام|ازي|إزي|عامل|اخبار|أخبار|هلا|مساء|صباح/.test(String(d.x)))) { const b = one(), x = b && replyTo(d.x, f.name); if (x) later(1500 + Math.random() * 3500, () => botSend(b, 'chat', { x })); }
  if (k === 'enter' && Math.random() < 0.7) { const b = one(); if (b) later(2000 + Math.random() * 3000, () => botSend(b, 'chat', { x: bsay('welcome', { n: f.name }) })); }
  if (k === 'gift' && isBot(d.to) && Date.now() - (thanked[d.to + f.uid] || 0) > 9000) { thanked[d.to + f.uid] = Date.now(); const b = botByUid(d.to); if (b) later(1800 + Math.random() * 2500, () => botSend(b, 'chat', { x: bsay('thanks') })); }
}

// the three biggest supporters of this room (gold, silver, bronze crowns)
export function top3Html() {
  return Object.entries(MJ.top).filter(([, x]) => x.v > 0).sort((a, b) => b[1].v - a[1].v).slice(0, 3)
    .map(([u, x], i) => `<span class="m${i + 1}" data-mju="${esc(u)}">${U.I.crown}${U.avHtml({ ...withPhoto({ uid: u, name: x.name, sex: x.sex }), deco: '', vip: false, frame: '' }, 22)}<b>${esc(x.name)}</b><em>${U.fmt(x.v)}</em></span>`).join('');
}

// room menu helpers
export function clearChat() { MJ.chat.length = 0; }
export async function voiceReset() { const was = MJ.mic; if (was) micOff(); if (micStream) { micStream.getTracks().forEach((x) => x.stop()); micStream = null; } loud(!!was); return was ? micOn() : ''; }
let lastCall = 0;
export function callMembers() { if (!canMod()) return 'هذا للمالك والمشرفين'; if (Date.now() - lastCall < 10 * 60e3) return 'يمكنك الاستدعاء مرة كل 10 دقائق'; lastCall = Date.now(); send('call', {}); line(null, t('📣 {a} يستدعي أعضاء المجلس', { a: P.name || '' })); return ''; }
