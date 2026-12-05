// Two-player team mode: one phone makes a room and gets a 4-digit code, the other types it in.
// The two games talk directly (WebRTC through the free PeerJS broker); each runs its own city (same seed)
// and shows the other player walking, driving and shooting in it. Team play on top:
//  - revive your friend when they go down, heal them, ride in their car (and shoot from the window),
//  - text chat with quick phrases, voice chat (microphone), mark your spot on their map, jump to them.
// No accounts or personal data are sent: only a nickname, the outfit, positions and what you type or say.
import * as THREE from 'three';
import { Peer } from 'peerjs';
import { G, angLerp, damp, lerp, clamp } from './core.js';
import { makeHuman, animHuman, makeGun, holdInHand, pose } from './actors.js';
import { makeCarModel, place } from './vehicles.js';
import { remoteShot } from './weapons.js';
import { outfitOpts } from './progress.js';
import { canvasTex } from './world.js';
import { Snd } from './audio.js';

const PFX = 'dashgrab-room-';
const OPTS = () => (typeof window !== 'undefined' && window.__peerOpts) || { debug: 0 }; // tests point this at a local broker
export const MP = { peer: null, conn: null, host: false, code: '', status: '', remote: null, onStatus: null, onChat: null, name: '', mic: false, spk: true, team: false, invIn: false, invOut: 0, onInvite: null };
const say = (s) => { MP.status = s; if (MP.onStatus) MP.onStatus(s); };
const toast = (t, c) => G.hooks.toast && G.hooks.toast(t, c);

export function mpLeave() {
  mpUnride(true);
  try { if (MP.conn) MP.conn.close(); } catch (e) { /* closed */ }
  try { if (MP.peer) MP.peer.destroy(); } catch (e) { /* gone */ }
  stopVoice();
  MP.peer = null; MP.conn = null; MP.team = false; MP.invIn = false; dropRemote(); say('');
}
function wire(conn) {
  MP.conn = conn;
  conn.on('open', () => { say('متوصل! دوس "ابدأ"'); send({ t: 'hi', name: MP.name, outfit: G.save.pg.outfit }); });
  conn.on('data', onData);
  conn.on('close', () => { say('صاحبك خرج'); MP.conn = null; MP.team = false; MP.invIn = false; if (MP.onInvite) MP.onInvite(null); mpUnride(true); dropRemote(); stopVoice(); toast('صاحبك خرج من اللعبة', 'bad'); });
  conn.on('error', () => say('الاتصال وقع، جرّب تاني'));
}
function listenCalls(peer) {
  // the friend turned their microphone on: take the call (we do not have to send anything back on it)
  peer.on('call', (call) => { call.answer(); call.on('stream', playVoice); inCalls.push(call); });
}
export function mpHost(name) {
  mpLeave(); MP.host = true; MP.name = name;
  const code = String(1000 + Math.floor(Math.random() * 9000));
  say('بنعمل الأوضة…');
  const peer = new Peer(PFX + code, OPTS()); MP.peer = peer; listenCalls(peer);
  peer.on('open', () => { MP.code = code; say('الكود: ' + code + ' — ابعته لصاحبك واستنى'); });
  peer.on('connection', (c) => { if (MP.conn) { c.close(); return; } wire(c); });
  peer.on('error', (e) => { if (e.type === 'unavailable-id') mpHost(name); else say(errMsg(e)); });
}
export function mpJoin(name, code) {
  mpLeave(); MP.host = false; MP.name = name; MP.code = code;
  say('بندور على الأوضة…');
  const peer = new Peer(OPTS()); MP.peer = peer; listenCalls(peer);
  peer.on('open', () => wire(peer.connect(PFX + code, { reliable: true })));
  peer.on('error', (e) => say(e.type === 'peer-unavailable' ? 'مفيش أوضة بالكود ده' : errMsg(e)));
}
const errMsg = (e) => (e.type === 'network' || e.type === 'server-error' || e.type === 'socket-error' ? 'مفيش نت أو السيرفر مش راد' : e.type === 'browser-incompatible' ? 'الجهاز ده مش بيدعم اللعب مع صاحب' : 'حصلت مشكلة: ' + e.type);
const send = (o) => { if (MP.conn && MP.conn.open) try { MP.conn.send(o); } catch (e) { /* dropped */ } };
export const mpOn = () => !!(MP.conn && MP.conn.open);

// ---------------------------------------------------------------- voice
let micStream = null, outCall = null;
const inCalls = [], voices = [];
function playVoice(stream) {
  const a = new Audio(); a.srcObject = stream; a.autoplay = true; a.muted = !MP.spk; a.play().catch(() => {}); voices.push(a);
  toast('صوت صاحبك وصل', 'good');
}
function stopVoice() {
  try { if (outCall) outCall.close(); } catch (e) { /* closed */ }
  for (const c of inCalls) try { c.close(); } catch (e) { /* closed */ }
  inCalls.length = 0; outCall = null;
  for (const a of voices) { a.pause(); a.srcObject = null; } voices.length = 0;
  if (micStream) { micStream.getTracks().forEach((t) => t.stop()); micStream = null; }
  MP.mic = false;
}
export async function mpMic(on) {
  if (!on) { if (micStream) micStream.getTracks().forEach((t) => { t.enabled = false; }); MP.mic = false; return false; }
  if (!mpOn()) { toast('مش متوصل بحد'); return false; }
  try {
    if (!micStream) micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    micStream.getTracks().forEach((t) => { t.enabled = true; });
    if (!outCall) { outCall = MP.peer.call(MP.conn.peer, micStream); outCall.on('close', () => { outCall = null; }); }
    MP.mic = true; return true;
  } catch (e) {
    toast('المايك مش متاح.. اسمح للعبة تستخدم المايك', 'bad'); MP.mic = false; return false;
  }
}
export function mpSpeaker(on) { MP.spk = on; for (const a of voices) a.muted = !on; }

// ---------------------------------------------------------------- the other player
const tagTex = (name, team) => canvasTex(256, 64, (g) => { g.fillStyle = 'rgba(10,10,20,.7)'; g.fillRect(0, 0, 256, 64); g.fillStyle = team ? '#7fe0ff' : '#e8e8e8'; g.font = '900 36px Cairo, Tahoma'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText(name, 128, 34); });
const bubbleTex = (text) => canvasTex(512, 96, (g) => {
  g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.roundRect(4, 4, 504, 72, 24); g.fill();
  g.beginPath(); g.moveTo(240, 76); g.lineTo(256, 94); g.lineTo(272, 76); g.fill();
  g.fillStyle = '#16122a'; let fs = 40; g.font = `900 ${fs}px Cairo, Tahoma`; while (g.measureText(text).width > 480 && fs > 18) { fs -= 2; g.font = `900 ${fs}px Cairo, Tahoma`; }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText(text, 256, 42);
});
const beamMat = new THREE.MeshBasicMaterial({ color: 0x7fe0ff, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
function makeRemote(name, outfit) {
  dropRemote();
  const h = makeHuman(outfitOpts(outfit)); G.scene.add(h.g);
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tagTex(name || 'صاحبك'), depthTest: false, fog: false })); tag.scale.set(1.6, 0.4, 1); tag.position.y = 2.35; tag.renderOrder = 12; h.g.add(tag);
  const bub = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, fog: false })); bub.scale.set(2.6, 0.49, 1); bub.position.y = 2.85; bub.renderOrder = 13; bub.visible = false; h.g.add(bub);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 60, 10, 1, true), beamMat.clone()); G.scene.add(beam);
  MP.remote = { h, tag, bub, bubT: 0, beam, guns: {}, name: name || 'صاحبك', x: 0, z: 0, y: 0.22, yaw: 0, spd: 0, tx: 0, tz: 0, ty: 0.22, tyaw: 0, car: null, carKey: '', seen: false, aim: false, w: null, hp: 100, down: false, rd: false, stars: 0 };
}
function retag() { const r = MP.remote; if (!r) return; if (r.tag.material.map) r.tag.material.map.dispose(); r.tag.material.map = tagTex(r.name + (MP.team ? ' ★' : ''), MP.team); r.tag.material.needsUpdate = true; }
function joinTeam() {
  MP.team = true; MP.invIn = false; MP.invOut = 0; retag(); if (MP.onInvite) MP.onInvite(null);
  toast('بقيتوا فريق واحد! علامته ظهرت على الخريطة', 'good'); Snd.cash();
}
export function mpLeaveTeam() { if (!MP.team) return; send({ t: 'lv' }); MP.team = false; mpUnride(true); retag(); toast('سبت الفريق'); }
export function mpInvite() { if (MP.team || MP.invOut > 0) return; MP.invOut = 20; send({ t: 'inv' }); toast('بعتّله طلب ينضم لفريقك..'); Snd.click(); }
export function mpAnswer(yes) {
  if (!MP.invIn) return; MP.invIn = false; if (MP.onInvite) MP.onInvite(null);
  send({ t: yes ? 'acc' : 'ref' }); if (yes) joinTeam();
}
function dropRemote() {
  const r = MP.remote; if (!r) return;
  G.scene.remove(r.h.g); G.scene.remove(r.beam); if (r.car) G.scene.remove(r.car.g);
  MP.remote = null;
}
function showBubble(text) {
  const r = MP.remote; if (!r) return;
  if (r.bub.material.map) r.bub.material.map.dispose();
  r.bub.material.map = bubbleTex(text); r.bub.material.needsUpdate = true; r.bub.visible = true; r.bubT = 5;
}
function onData(d) {
  if (!d || typeof d !== 'object') return;
  const p = G.player;
  if (d.t === 'hi') { makeRemote(String(d.name || '').slice(0, 16), d.outfit); toast(MP.remote.name + ' دخل معاك!', 'good'); return; }
  const r = MP.remote; if (!r) return;
  if (d.t === 's') {
    r.tx = +d.x || 0; r.tz = +d.z || 0; r.ty = +d.y || 0.22; r.tyaw = +d.a || 0; r.spd = +d.v || 0; r.aim = !!d.aim; r.w = d.w || null; r.stars = d.st | 0; r.hp = clamp(+d.hp || 0, 0, 100); r.rd = !!d.rd;
    if (!!d.dn && !r.down && MP.team) toast(r.name + ' وقع! روح قوّمه بسرعة', 'bad');
    r.down = !!d.dn;
    if (!r.seen) { r.x = r.tx; r.z = r.tz; r.yaw = r.tyaw; r.seen = true; }
    const ck = d.c ? d.c.m + d.c.k + d.c.b : '';
    if (ck !== r.carKey) {
      if (r.car) { G.scene.remove(r.car.g); r.car = null; }
      if (d.c) { const g = makeCarModel(d.c.m, d.c.k, d.c.b); G.scene.add(g); r.car = { g, kind: 'remote', x: d.c.x, z: d.c.z, h: d.c.h, steer: 0, fwd: 0, vx: 0, vz: 0, slip: 0, boost: false }; }
      r.carKey = ck;
    }
    if (r.car && d.c) { r.car.tx = d.c.x; r.car.tz = d.c.z; r.car.th = d.c.h; r.car.steer = d.c.s || 0; r.car.tf = d.c.f || 0; }
  } else if (d.t === 'sh') remoteShot(d.k, d.mx, d.my, d.mz, d.dx, d.dz, d.r);
  else if (d.t === 'ch') { const text = String(d.m || '').slice(0, 80); if (!text) return; showBubble(text); Snd.click(); if (MP.onChat) MP.onChat(r.name, text); }
  else if (d.t === 'inv') { if (MP.team) { send({ t: 'acc' }); return; } MP.invIn = true; if (MP.onInvite) MP.onInvite(r.name); Snd.click(); }
  else if (d.t === 'acc') { if (!MP.team) joinTeam(); }
  else if (d.t === 'ref') { MP.invOut = 0; toast(r.name + ' رفض ينضم لفريقك', 'bad'); }
  else if (d.t === 'lv') { MP.team = false; mpUnride(true); retag(); toast(r.name + ' ساب الفريق', 'bad'); }
  else if (!MP.team) return; // the rest is for teammates only
  else if (d.t === 'rv') {
    if (!p.downed) return;
    p.downed = false; p.downT = 0; p.h.down = 0; p.hp = Math.max(p.hp, 50); p.regenT = 3;
    toast(r.name + ' قوّمك! يلا بينا', 'good'); Snd.cash();
  } else if (d.t === 'hl') { if (!p.downed) { p.hp = Math.min(100, p.hp + 35); toast(r.name + ' عالجك (+35)', 'good'); Snd.coin(); } }
  else if (d.t === 'pg') { if (G.hooks.setWaypoint) G.hooks.setWaypoint(+d.x, +d.z); toast(r.name + ' علّملك مكانه على الخريطة', 'good'); Snd.click(); }
}
// hooks for our own shots (main puts it in G.hooks)
export const mpShot = (k, mx, my, mz, dx, dz, r) => { if (mpOn()) send({ t: 'sh', k, mx, my, mz, dx, dz, r }); };
export function mpChat(text) {
  text = String(text || '').trim().slice(0, 80); if (!text || !mpOn()) return false;
  send({ t: 'ch', m: text }); return true;
}
export function mpPing() { if (!MP.team) { toast('ضمه لفريقك الأول'); return; } const p = G.player; send({ t: 'pg', x: +p.pos.x.toFixed(1), z: +p.pos.z.toFixed(1) }); toast('بعتّ مكانك لصاحبك'); }
export function mpGoTo() {
  const p = G.player, f = mpWhere(); if (!f) return;
  if (!MP.team) { toast('ضمه لفريقك الأول'); return; }
  if (G.wanted > 0) { toast('مينفعش وانت مطلوب.. اهرب الأول', 'bad'); return; }
  if (p.car || p.ride) { toast('انزل الأول'); return; }
  const off = MP.remote.car ? 2.6 : 1.4;
  p.pos.set(f.x + off, 0.22, f.z + off * 0.5); p.vel.set(0, 0, 0); toast('وصلت عند صاحبك', 'good');
}
// can the friend still come and pick us up? (they are connected, standing and not far)
export const mpCanRevive = () => { const r = MP.remote, p = G.player; return !!(mpOn() && MP.team && r && r.seen && !r.down && Math.hypot(r.x - p.pos.x, r.z - p.pos.z) < 120); };

// ---------------------------------------------------------------- what the action button does near the friend
let reviveT = 0, healCd = 0;
export function mpMate(px, pz) {
  const r = MP.remote; if (!mpOn() || !r || !r.seen || G.player.ride) return null;
  if (!MP.team) {
    // first stand in front of them and ask them into your team
    const x = r.car ? r.car.x : r.x, z = r.car ? r.car.z : r.z;
    if (Math.hypot(x - px, z - pz) > (r.car ? 3.6 : 2.5)) return null;
    return MP.invOut > 0 ? { label: 'مستني رده…', off: true } : { label: 'ضمه لفريقك', act: mpInvite };
  }
  if (r.car) {
    if (Math.hypot(r.car.x - px, r.car.z - pz) < 3.6 && !r.rd) return { label: 'اركب مع صاحبك', act: mpRide };
    return null;
  }
  if (Math.hypot(r.x - px, r.z - pz) > 2.3) return null;
  if (r.down) return { label: 'قوّم صاحبك', hold: true };
  if (r.hp < 95) return { label: healCd > 0 ? 'استنى ' + Math.ceil(healCd) : 'عالج صاحبك', off: healCd > 0, act: () => { if (healCd > 0) return; healCd = 25; send({ t: 'hl' }); toast('عالجت صاحبك', 'good'); Snd.coin(); } };
  return null;
}
export function mpReviveTick(dt) {
  reviveT += dt;
  if (reviveT >= 2.5) { reviveT = 0; send({ t: 'rv' }); toast('قوّمت صاحبك!', 'good'); if (MP.remote) MP.remote.down = false; return 1; }
  return reviveT / 2.5;
}
export const mpReviveReset = () => { reviveT = 0; };

// ---------------------------------------------------------------- riding in the friend's car
const seat = (c, side = 1) => { const fx = Math.cos(c.h), fz = Math.sin(c.h); return [c.x - fx * 0.25 - fz * 0.42 * side, c.z - fz * 0.25 + fx * 0.42 * side]; };
export function mpRide() {
  const p = G.player, r = MP.remote; if (!r || !r.car) return;
  p.ride = true; p.h.g.visible = false; p.vel.set(0, 0, 0);
  toast('ركبت مع صاحبك! تقدر تضرب من الشباك', 'good'); Snd.click();
}
export function mpUnride(silent) {
  const p = G.player; if (!p || !p.ride) return;
  p.ride = false; p.h.g.visible = true;
  const r = MP.remote;
  if (r && r.car) { const fx = Math.cos(r.car.h), fz = Math.sin(r.car.h); p.pos.set(r.car.x - fz * 2.2, 0.22, r.car.z + fx * 2.2); }
  p.vel.set(0, 0, 0); p.h.g.position.copy(p.pos);
  if (!silent) toast('نزلت');
}
export const mpRideCar = () => (G.player.ride && MP.remote && MP.remote.car) || null;
export function rideTick() {
  const p = G.player, c = mpRideCar();
  if (!c) { mpUnride(); return; }
  const [x, z] = seat(c); p.pos.set(x, 0.22, z); p.vel.set(c.vx, 0, c.vz);
  p.yaw = Math.atan2(Math.cos(c.h), Math.sin(c.h)); p.h.g.position.copy(p.pos);
}

let sendT = 0;
export function updateMP(dt) {
  healCd = Math.max(0, healCd - dt); if (MP.invOut > 0) MP.invOut = Math.max(0, MP.invOut - dt);
  if (!mpOn() || G.state !== 'play' && G.state !== 'pause') return;
  const p = G.player;
  sendT -= dt;
  if (sendT <= 0) {
    sendT = 1 / 12;
    const c = p.car, h = p.h.g;
    send({ t: 's', x: +p.pos.x.toFixed(2), z: +p.pos.z.toFixed(2), y: +p.pos.y.toFixed(2), a: +h.rotation.y.toFixed(3), v: +Math.hypot(p.vel.x, p.vel.z).toFixed(2), aim: !!(p.weapon && p.aimT > 0), w: p.weapon || null, dn: !!p.downed, st: G.wanted, hp: Math.round(p.hp), rd: !!p.ride,
      c: c ? { m: c.model, k: c.col, b: c.body || null, x: +c.x.toFixed(2), z: +c.z.toFixed(2), h: +c.h.toFixed(3), s: +(c.steer || 0).toFixed(2), f: +(c.fwd || 0).toFixed(1) } : null });
  }
  const r = MP.remote; if (!r || !r.seen) return;
  // smooth the other player towards the last state we got
  const k = damp(12, dt);
  r.x = lerp(r.x, r.tx, k); r.z = lerp(r.z, r.tz, k); r.y = lerp(r.y, r.ty, k); r.yaw = angLerp(r.yaw, r.tyaw, k);
  const g = r.h.g;
  if (r.bubT > 0) { r.bubT -= dt; if (r.bubT <= 0) r.bub.visible = false; }
  r.beam.material.color.setHex(r.down ? 0xff4d5e : 0x7fe0ff);
  if (r.car) {
    const cr = r.car, ox = cr.x, oz = cr.z;
    cr.x = lerp(cr.x, cr.tx ?? cr.x, k); cr.z = lerp(cr.z, cr.tz ?? cr.z, k); cr.h = angLerp(cr.h, cr.th ?? cr.h, k); place(cr);
    if (dt > 0) { cr.vx = (cr.x - ox) / dt; cr.vz = (cr.z - oz) / dt; } cr.fwd = cr.tf || Math.hypot(cr.vx, cr.vz);
    g.visible = false; r.beam.position.set(cr.x, 30, cr.z);
  } else if (r.rd && p.car) {
    // the friend rides with us: sit them in our passenger seat
    const [x, z] = seat(p.car); g.visible = true; g.position.set(x, 0.02, z); g.rotation.y = Math.atan2(Math.cos(p.car.h), Math.sin(p.car.h));
    for (const gun of Object.values(r.guns)) gun.visible = false;
    r.h.down = 0; pose(r.h, 'sit'); animHuman(r.h, 0, dt); r.beam.position.set(x, 30, z);
  } else {
    g.visible = true; g.position.set(r.x, r.y, r.z); g.rotation.y = r.yaw;
    if (r.w && !r.guns[r.w]) { const gun = makeGun(r.w); holdInHand(r.h, gun); r.guns[r.w] = gun; }
    for (const [kk, gun] of Object.entries(r.guns)) gun.visible = kk === r.w;
    r.h.down = r.down ? 0.5 : 0;
    animHuman(r.h, r.spd, dt, r.aim);
    r.beam.position.set(r.x, 30, r.z);
  }
  r.beam.visible = MP.team && (r.down || Math.hypot(r.beam.position.x - p.pos.x, r.beam.position.z - p.pos.z) > 14); // teammates only: a guide from afar, not a glare up close
}
// where the other player is (for the minimap and the team panel), or null
export const mpWhere = () => (MP.remote && MP.remote.seen ? { x: MP.remote.car ? MP.remote.car.x : MP.remote.x, z: MP.remote.car ? MP.remote.car.z : MP.remote.z, name: MP.remote.name, hp: MP.remote.hp, down: MP.remote.down, stars: MP.remote.stars, team: MP.team } : null);
