// Friends, search by ID and the leaderboard without our own server: every phone keeps its public card as a
// "retained" message on the same free MQTT brokers the rooms use (the broker hands the last copy to anyone who
// asks). Friend requests and invites go to a mailbox topic per pair of players. This works for testing with
// friends, but anyone could write fake cards: a real server is needed before a public launch.
import mqtt from 'mqtt/dist/mqtt.esm';
import { battleState } from './battle.js';
import { isBot, botByUid, botCard, botOnline, boardBots } from './bots.js';
import { P, save, me, level, totals, dayK, weekK, perNow, vipTier } from './econ.js';
import { LEG, addCard } from './legends.js';
import { botRp } from './rank.js';

const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
const urls = () => (typeof window !== 'undefined' && window.__relayUrls) || BROKERS;
const ROOT = 'lamma/s1/';
export const topic = (k) => ROOT + k;
const T = { card: (u) => ROOT + 'p/' + u, lb: (u) => ROOT + 'lb/' + u, on: (u) => ROOT + 'on/' + u, mb: (to, from) => ROOT + 'mb/' + to + '/' + from };
export const SOC = { up: false, online: {}, invites: [], ui: null };
let clients = [], timer = 0;
const subs = new Map(); // topic -> Set of callbacks
const fire = (k, ...a) => { if (SOC.ui && SOC.ui[k]) SOC.ui[k](...a); };
const okUid = (u) => /^\d{6,10}$/.test(String(u || ''));
export const summary = () => { const m = me(), tt = totals(); return { uid: P.uid, name: m.name, sex: P.sex, age: m.age, lv: level(), xp: P.xp, w: tt.w, n: tt.n, charm: P.priv && !P.priv.gifts ? 0 : P.charm, ps: P.priv && !P.priv.stats ? 1 : 0, pg: P.priv && !P.priv.gifts ? 1 : 0, deco: P.deco, frame: P.frame, vip: m.vip, vid: P.vid || '', card: P.card || '', pnl: P.pnl || '', rp: P.rp || 0 }; };

function onMsg(topic, buf) {
  const txt = buf.toString(); let d = null;
  if (txt) try { d = JSON.parse(txt); } catch (e) { return; }
  const set = subs.get(topic); if (set) for (const f of set) try { f(d, topic); } catch (e) { /* one bad message must not stop the others */ }
  for (const [k, fs] of subs) if (k.endsWith('/+') && topic.startsWith(k.slice(0, -1)) && topic.indexOf('/', k.length - 1) < 0) for (const f of fs) try { f(d, topic); } catch (e) { /* skip */ }
}
export function sub(topic, f) {
  if (!subs.has(topic)) { subs.set(topic, new Set()); for (const c of clients) if (c.connected) c.subscribe(topic, { qos: 0 }); }
  subs.get(topic).add(f);
  return () => { const s = subs.get(topic); if (!s) return; s.delete(f); if (!s.size) { subs.delete(topic); for (const c of clients) if (c.connected) try { c.unsubscribe(topic); } catch (e) { /* gone */ } } };
}
export function pub(topic, obj, retain = true) {
  const s = obj === null ? '' : JSON.stringify(obj);
  for (const c of clients) if (c.connected) try { c.publish(topic, s, { qos: 0, retain }); } catch (e) { /* next broker */ }
}

// delete everything this player left on the brokers: public card, leaderboard row, online mark, ID, messages
export function wipeSocial() {
  const u = P.uid; if (!okUid(u)) return;
  pub(T.card(u), null); pub(T.lb(u), null); pub(T.on(u), null);
  if (P.vid) pub(ROOT + 'id/' + P.vid, null);
  const others = new Set([...(P.friends || []), ...(P.reqOut || []), ...(P.reqIn || [])].map((x) => x && x.uid).filter(okUid));
  for (const k of Object.keys(P.dms || {})) if (okUid(k)) others.add(k);
  for (const o of others) { pub(ROOT + 'dm/' + o + '/' + u, null); pub(T.mb(o, u), null); }
  pub(ROOT + 'w/' + u, null); for (const x of (P.wall && P.wall.posts) || []) { pub(ROOT + 'wi/' + u + '/' + x.id, null); } // the profile page
}
// start once when the app opens
export function socialStart() {
  if (clients.length) return;
  clients = urls().map((u) => {
    let c; try { c = mqtt.connect(u, { clientId: 'ls_' + P.uid + '_' + Math.random().toString(36).slice(2, 6), clean: true, keepalive: 30, reconnectPeriod: 4000, connectTimeout: 8000 }); } catch (e) { return null; }
    c.on('connect', () => { for (const k of subs.keys()) c.subscribe(k, { qos: 0 }); SOC.up = true; publishMe(); if (SOC.wallUp) SOC.wallUp(); fire('change'); });
    c.on('close', () => { SOC.up = clients.some((x) => x && x.connected); });
    c.on('error', () => { /* retries by itself */ });
    c.on('message', onMsg);
    return c;
  }).filter(Boolean);
  sub(ROOT + 'mb/' + P.uid + '/+', mailbox);
  sub(ROOT + 'dm/' + P.uid + '/+', dmIn);
  watchFriends();
  clearInterval(timer); timer = setInterval(() => publishMe(true), 60000);
  save();
}
// my public card (with the photo), my leaderboard line and "I am online"
export function publishMe(onlyOnline) {
  if (!P.name || !clients.length) return;
  const sm = summary(), t = Date.now();
  if (!P.priv || P.priv.online) pub(T.on(P.uid), { ...sm, t });
  if (onlyOnline) return;
  P.rpx = Math.max(+P.rpx || 0, +P.rp || 0);
  const tg = Object.entries(P.gifts || {}).sort((a, b) => b[1] - a[1]).slice(0, 4);
  pub(T.card(P.uid), { ...sm, fx: P.fx, bday: me().bday, photo: P.photo || '', vt: vipTier(), flag: P.flag || '', bio: String((P.wall && P.wall.bio) || '').slice(0, 160), tg, ac: (P.ach || []).slice(0, 12), gv: P.priv && !P.priv.gifts ? 0 : P.given || 0, rpx: P.rpx, t });
  pub(T.lb(P.uid), { ...sm, sup: P.supV || 0, bk: P.bsk || '', bs: P.bsv || 0, ...perNow(), t });
  if (P.vid) pub(ROOT + 'id/' + P.vid, { uid: P.uid, t });
}
// is a pretty ID still free? (somebody active in the last 60 days owns it -> taken)
export function idFree(v, ms = 2500) {
  return new Promise((res) => {
    let got = null; const off = sub(ROOT + 'id/' + v, (d) => { if (d && d.uid) got = d; });
    const off2 = sub(T.card(v), (d) => { if (d && d.name) got = got || { uid: v, t: +d.t || Date.now() }; });
    setTimeout(() => { off(); off2(); res(!got || got.uid === P.uid || Date.now() - (+got.t || 0) > 60 * 864e5); }, ms);
  });
}
export function claimId(v) { pub(ROOT + 'id/' + v, { uid: P.uid, t: Date.now() }); publishMe(); }
// a typed ID: a player's own ID, or a pretty ID someone bought
export function resolveId(v, ms = 3000) {
  if (isBot(v)) return Promise.resolve(String(v));
  return new Promise((res) => {
    let done = false; const fin = (u) => { if (done) return; done = true; off(); res(u); };
    const off = sub(ROOT + 'id/' + v, (d) => { if (d && okUid(d.uid)) fin(String(d.uid)); });
    setTimeout(() => fin(v), ms);
  });
}

// ------------------------------------------------ friends
const seen = new Set();
function mailbox(d, topic) {
  const from = topic.split('/').pop(); if (!d || !okUid(from) || from === P.uid) return;
  const key = from + ':' + d.k + ':' + d.t; if (seen.has(key)) return; seen.add(key);
  pub(T.mb(P.uid, from), null); // read: clear it
  if (P.blocked.includes(from)) return;
  const who = clean({ ...(d.from || {}), uid: from });
  if (d.k === 'req') {
    if (isFriend(from)) { send(from, 'acc'); return; }
    if (P.reqOut.some((x) => x.uid === from)) { addFriend(who); send(from, 'acc'); return; } // both asked
    if (!P.reqIn.some((x) => x.uid === from)) { P.reqIn.unshift(clean(who)); save(); fire('request', who); }
  } else if (d.k === 'acc') {
    if (P.reqOut.some((x) => x.uid === from) || isFriend(from)) { addFriend(who); fire('accepted', who); }
  } else if (d.k === 'del') {
    P.friends = P.friends.filter((x) => x.uid !== from); P.reqOut = P.reqOut.filter((x) => x.uid !== from); save(); fire('change');
  } else if (d.k === 'inv' && Date.now() - (+d.t || 0) < 180000 && /^\d{4}$/.test(String(d.code))) {
    SOC.invites = SOC.invites.filter((x) => x.uid !== from); SOC.invites.unshift({ ...who, code: String(d.code), t: d.t }); fire('invite', SOC.invites[0]);
  }
}
const clean = (x) => ({ uid: String(x.uid), name: String(x.name || '?').slice(0, 16), sex: x.sex === 'f' || x.sex === 'm' ? x.sex : '', lv: +x.lv || 1, deco: String(x.deco || '').slice(0, 12), frame: String(x.frame || '').slice(0, 20), vip: !!x.vip, age: +x.age || 0, vid: String(x.vid || '').replace(/\D/g, '').slice(0, 10) });
function send(to, k, extra) { pub(T.mb(to, P.uid), { k, t: Date.now(), from: summary(), ...(extra || {}) }); }
export const isFriend = (u) => P.friends.some((x) => x.uid === u);
function addFriend(x) {
  P.friends = [clean(x), ...P.friends.filter((f) => f.uid !== x.uid)];
  P.reqIn = P.reqIn.filter((r) => r.uid !== x.uid); P.reqOut = P.reqOut.filter((r) => r.uid !== x.uid);
  save(); watchFriends(); fire('change');
}
export function askFriend(x) {
  if (!okUid(x.uid) || x.uid === P.uid || isFriend(x.uid)) return false;
  if (P.reqIn.some((r) => r.uid === x.uid)) { acceptFriend(x.uid); return true; }
  P.reqOut = [clean(x), ...P.reqOut.filter((r) => r.uid !== x.uid)]; save();
  if (isBot(x.uid)) { if (Math.random() < 0.75) setTimeout(() => { if (P.reqOut.some((r) => r.uid === x.uid)) { addFriend(clean(x)); fire('accepted', clean(x)); } }, 4000 + Math.random() * 20000); fire('change'); return true; }
  send(x.uid, 'req'); fire('change'); return true;
}
export function acceptFriend(uid) { const r = P.reqIn.find((x) => x.uid === uid); if (!r) return; addFriend(r); send(uid, 'acc'); }
export function declineFriend(uid) { P.reqIn = P.reqIn.filter((x) => x.uid !== uid); save(); fire('change'); }
export function removeFriend(uid) { P.friends = P.friends.filter((x) => x.uid !== uid); P.reqOut = P.reqOut.filter((x) => x.uid !== uid); save(); send(uid, 'del'); fire('change'); }
export function invite(uid, code) { send(uid, 'inv', { code }); }

// ---- private messages between friends. Each sender keeps his last 20 messages to one friend as a retained
// message (dm/<to>/<from>), so a friend who was offline still gets them when he opens the app.
// A message: { id, me (1 = I sent it), x (text), t, k: 't' text | 'mj' majlis invite, rid, rn (majlis name) }
const DMAX = 60;
const thread = (u) => { if (!P.dms || typeof P.dms !== 'object') P.dms = {}; if (!Array.isArray(P.dms[u])) P.dms[u] = []; return P.dms[u]; };
export const dmThreads = () => Object.keys(P.dms || {}).filter((u) => (P.dms[u] || []).length).map((u) => ({ uid: u, last: P.dms[u][P.dms[u].length - 1] })).sort((a, b) => b.last.t - a.last.t);
export const dmUnread = (u) => { const r = (P.dmR || {}); const one = (k) => (P.dms[k] || []).filter((m) => !m.me && m.t > (r[k] || 0)).length; if (!P.dms) return 0; return u ? one(u) : Object.keys(P.dms).reduce((a, k) => a + one(k), 0); };
export function dmRead(u) { if (!P.dmR) P.dmR = {}; const l = (P.dms && P.dms[u]) || []; if (l.length && (P.dmR[u] || 0) < l[l.length - 1].t) { P.dmR[u] = l[l.length - 1].t; save(); fire('change'); } }
const BOTSAY = ['أهلا 👋', 'تمام الحمد لله', 'هيا نلعب', 'حسناً 😄', 'مشغول قليلاً الآن.. لاحقاً', 'تسلم ❤️', 'قادم حالاً'];
export function dmSend(to, msg) {
  if (!okUid(to)) return '';
  const m = { id: Math.random().toString(36).slice(2, 10), me: 1, t: Date.now(), k: msg.k === 'mj' || msg.k === 'cd' ? msg.k : 't', x: String(msg.x || '').slice(0, 300) };
  if (m.k === 'mj') { m.rid = String(msg.rid || '').slice(0, 12); m.rn = String(msg.rn || '').slice(0, 24); }
  if (m.k === 'cd') m.id2 = String(msg.id || '').slice(0, 30); // a Legends card given to this friend
  const l = thread(to); l.push(m); if (l.length > DMAX) l.splice(0, l.length - DMAX); if (!P.dmR) P.dmR = {}; P.dmR[to] = m.t; save();
  if (isBot(to)) { setTimeout(() => { const r = { id: Math.random().toString(36).slice(2, 10), me: 0, t: Date.now(), k: 't', x: BOTSAY[Math.floor(Math.random() * BOTSAY.length)] }; thread(to).push(r); save(); const b = P.friends.find((f) => f.uid === to) || { uid: to, name: '?' }; fire('dm', b, r); }, 2500 + Math.random() * 6000); fire('change'); return m.id; }
  pub(ROOT + 'dm/' + to + '/' + P.uid, { from: summary(), list: l.filter((x) => x.me).slice(-20).map(({ me: _m, ...r }) => r) });
  fire('change'); return m.id;
}
function dmIn(d, topic) {
  const from = topic.split('/').pop(); if (!d || !okUid(from) || from === P.uid || P.blocked.includes(from) || !isFriend(from) || !Array.isArray(d.list)) return;
  const l = thread(from), have = new Set(l.map((m) => m.id));
  for (const r of d.list) if (r && typeof r.id === 'string') r.id = r.id.slice(0, 12); let got = null;
  for (const r of d.list.slice(-20)) {
    if (!r || typeof r.id !== 'string' || have.has(r.id) || !(+r.t)) continue;
    const m = { id: r.id.slice(0, 12), me: 0, t: Math.min(Date.now(), +r.t), k: r.k === 'mj' || r.k === 'cd' ? r.k : 't', x: String(r.x || '').slice(0, 300) };
    if (m.k === 'mj') { m.rid = String(r.rid || '').replace(/[^\d]/g, '').slice(0, 12); m.rn = String(r.rn || '').slice(0, 24); }
    if (m.k === 'cd') { m.id2 = String(r.id2 || ''); if (!LEG[m.id2]) continue; P.cdGot = P.cdGot || []; const ck = from + ':' + m.id; if (P.cdGot.includes(ck)) continue; P.cdGot.push(ck); P.cdGot = P.cdGot.slice(-500); addCard(m.id2); } // the card arrives once: messages are kept by id
    l.push(m); got = m;
  }
  if (!got) return;
  l.sort((a, b) => a.t - b.t); if (l.length > DMAX) l.splice(0, l.length - DMAX); save();
  const who = P.friends.find((f) => f.uid === from) || { ...(d.from || {}), uid: from };
  if (Date.now() - got.t < 10 * 60000) fire('dm', who, got); else fire('change');
}
export function block(x) {
  if (!P.blocked.includes(x.uid)) P.blocked.push(x.uid);
  if (isFriend(x.uid)) removeFriend(x.uid);
  P.reqIn = P.reqIn.filter((r) => r.uid !== x.uid); P.blockedInfo = { ...(P.blockedInfo || {}), [x.uid]: x.name }; save(); fire('change');
}
export function unblock(uid) { P.blocked = P.blocked.filter((u) => u !== uid); save(); fire('change'); }
export function toggleMute(uid) { const i = P.muted.indexOf(uid); if (i < 0) P.muted.push(uid); else P.muted.splice(i, 1); save(); return i < 0; }

// who of my friends is online (their "online" line is younger than 2.5 minutes)
let friendSubs = [];
function watchFriends() {
  for (const u of friendSubs) u(); friendSubs = [];
  for (const f of P.friends) friendSubs.push(sub(T.on(f.uid), (d) => {
    if (!d) return; SOC.online[f.uid] = +d.t || 0;
    const x = P.friends.find((y) => y.uid === f.uid); if (x) Object.assign(x, clean({ ...d, uid: f.uid }));
    fire('presence');
  }));
}
export const isOnline = (u) => (isBot(u) ? botOnline(u) : Date.now() - (SOC.online[u] || 0) < 150000);
export const lastSeen = (u) => SOC.online[u] || 0;

// ------------------------------------------------ look up a card / the leaderboard
const CARDS = {}; // uid -> { c, t }: a card seen in the last 2 minutes is served at once
export function fetchCard(uid, ms = 5000) {
  const hit = CARDS[uid]; if (hit && Date.now() - hit.t < 120000) return Promise.resolve(hit.c);
  return fetchCard0(uid, ms).then((c) => { if (c) CARDS[uid] = { c, t: Date.now() }; return c; });
}
// a typed ID: asks for the player's own card and for a pretty ID at the same time; the first answer wins
export function findPlayer(v, ms = 4500) {
  v = String(v); if (isBot(v)) return fetchCard(v);
  const hit = CARDS[v]; if (hit && Date.now() - hit.t < 120000) return Promise.resolve(hit.c);
  return new Promise((res) => {
    let done = false; const fin = (c) => { if (done) return; done = true; offId(); res(c); };
    const offId = sub(ROOT + 'id/' + v, (d) => { if (d && okUid(d.uid) && String(d.uid) !== v) fetchCard(String(d.uid), ms).then((c) => c && fin(c)); });
    fetchCard(v, ms).then((c) => { if (c) fin(c); });
    setTimeout(() => fin(null), ms + 300);
  });
}
function fetchCard0(uid, ms) {
  return new Promise((res) => {
    if (isBot(uid)) { const b = botByUid(uid); res(b ? { ...botCard(b), xp: b.xp, w: b.w, n: Math.round(b.w * 1.8), charm: b.charm, gv: Math.round(b.charm * 0.6), flag: b.flag || '', vt: b.vip ? 1 + (b.lv % 3) : 0, rp: botRp(b), rpx: botRp(b) + (b.lv % 7) * 40 } : null); return; }
    if (!okUid(uid)) { res(null); return; }
    let done = false; const off = sub(T.card(uid), (d) => { if (done || !d || !d.name) return; done = true; off(); res({ ...clean({ ...d, uid }), vid: String(d.vid || '').replace(/\D/g, '').slice(0, 10), card: String(d.card || '').slice(0, 12), pnl: String(d.pnl || '').replace(/[^a-z]/g, '').slice(0, 12), fx: String(d.fx || '').slice(0, 12), charm: +d.charm || 0, w: +d.w || 0, n: +d.n || 0, bday: !!d.bday, flag: /^(\p{RI}{2}|🌍)$/u.test(String(d.flag || '')) ? String(d.flag) : '', vt: Math.max(0, Math.min(3, +d.vt || 0)), bio: String(d.bio || '').slice(0, 160), tg: Array.isArray(d.tg) ? d.tg.slice(0, 4).filter((x) => Array.isArray(x)).map((x) => [String(x[0]).slice(0, 24), +x[1] || 0]) : [], ac: Array.isArray(d.ac) ? d.ac.slice(0, 12).map((x) => String(x).slice(0, 8)) : [], gv: +d.gv || 0, rp: +d.rp || 0, rpx: +d.rpx || 0, photo: typeof d.photo === 'string' && d.photo.length < 60000 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(d.photo) ? d.photo : '', t: +d.t || 0 }); });
    setTimeout(() => { if (!done) { done = true; off(); res(null); } }, ms);
  });
}
// everyone's photo. Kept on the phone (lamma_ph, the newest ~1.2 MB) so friends' photos show at once on the
// next start; refreshed from their public card once per app start. A failed fetch is tried again after 20 s.
const PHOTOS = {}, PH_TRY = {}, PH_KEY = 'lamma_ph', PH_MAX = 1200000;
let phDisk = null;
const phLoad = () => { if (phDisk) return phDisk; try { phDisk = JSON.parse(localStorage.getItem(PH_KEY) || '{}') || {}; } catch (e) { phDisk = {}; } return phDisk; };
let phT = 0;
function phSave() {
  clearTimeout(phT); phT = setTimeout(() => {
    const d = phLoad(), keys = Object.keys(d).sort((a, b) => (d[b].t || 0) - (d[a].t || 0)); let tot = 0; const out = {};
    const fr = new Set((P.friends || []).map((f) => f.uid));
    for (const k of [...keys.filter((k) => fr.has(k)), ...keys.filter((k) => !fr.has(k))]) { const n = (d[k].p || '').length; if (tot + n > PH_MAX) continue; tot += n; out[k] = d[k]; }
    phDisk = out; try { localStorage.setItem(PH_KEY, JSON.stringify(out)); } catch (e) { /* storage full: memory only */ }
  }, 1500);
}
export function photoOf(uid, onNew) {
  if (!uid) return ''; uid = String(uid); if (uid === P.uid) return P.photo || '';
  if (isBot(uid)) return '';
  const disk = phLoad()[uid];
  if (!(uid in PHOTOS) && disk && typeof disk.p === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(disk.p)) PHOTOS[uid] = disk.p;
  const busy = PH_TRY[uid] && (PH_TRY[uid] === 1 || Date.now() - PH_TRY[uid] < 20000);
  if (!busy && !(PH_TRY[uid] === 2)) {
    PH_TRY[uid] = 1;
    fetchCard(uid).then((c) => {
      if (!c || !c.name) { PH_TRY[uid] = Date.now(); return; } // nothing yet: try again later
      PH_TRY[uid] = 2; NAMES[uid] = String(c.name).slice(0, 16);
      const old = PHOTOS[uid] || '';
      PHOTOS[uid] = c.photo || '';
      if (c.photo) phLoad()[uid] = { p: c.photo, t: Date.now() }; else delete phLoad()[uid];
      phSave();
      if (onNew && c.photo !== old) onNew(uid);
    });
  }
  return PHOTOS[uid] || '';
}
// photos of all friends, fetched a little after the brokers connect (so the friends list shows them)
export function warmPhotos(onNew) { (P.friends || []).forEach((f, i) => setTimeout(() => photoOf(f.uid, onNew), 300 + i * 120)); }
// the name on someone's public card (filled by photoOf / fetchCard)
const NAMES = {};
export const nameOf = (uid) => NAMES[uid] || '';
const perOf = (d) => { const a = d.dk === dayK(), b = d.wk === weekK(), n = (x) => Math.max(0, +x || 0); return { dc: a ? n(d.dc) : 0, ds: a ? n(d.ds) : 0, wc: b ? n(d.wc) : 0, ws: b ? n(d.ws) : 0 }; };
export function fetchBoard(ms = 3500) {
  return new Promise((res) => {
    const all = new Map(), month = Date.now() - 30 * 864e5;
    const off = sub(ROOT + 'lb/+', (d, topic) => { const u = topic.split('/').pop(); if (!d || !okUid(u) || (+d.t || 0) < month || P.blocked.includes(u)) return; all.set(u, { ...clean({ ...d, uid: u }), xp: +d.xp || 0, rp: Math.max(0, Math.min(99999, +d.rp || 0)), w: +d.w || 0, charm: +d.charm || 0, sup: Math.max(0, +d.sup || 0), bs: d.bk && d.bk === battleState().key ? Math.max(0, +d.bs || 0) : 0, ...perOf(d) }); });
    setTimeout(() => { off(); const me1 = { ...clean(summary()), xp: P.xp, rp: P.rp || 0, w: totals().w, charm: P.charm, sup: P.supV || 0, bs: P.bsk === battleState().key ? P.bsv || 0 : 0, ...perNow() }; all.set(P.uid, me1); res([...all.values(), ...boardBots().filter((b) => !P.blocked.includes(b.uid))]); }, ms);
  });
}
