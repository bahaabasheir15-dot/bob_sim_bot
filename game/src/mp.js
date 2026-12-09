// Two-player team mode: one phone makes a room and gets a 4-digit code, the other types it in.
// The two games talk directly (WebRTC through the free PeerJS broker); each runs its own city (same seed)
// and shows the other player walking, driving and shooting in it. Team play on top:
//  - revive your friend when they go down, heal them, ride in their car (and shoot from the window),
//  - text chat with quick phrases, voice chat (microphone), mark your spot on their map, jump to them.
// No accounts or personal data are sent: only a nickname, the outfit, positions and what you type or say.
import * as THREE from 'three';
import { Peer } from 'peerjs';
import { G, angLerp, damp, lerp, clamp, rr, R } from './core.js';
import { makeHuman, animHuman, makeGun, holdInHand, pose, spawnCop, removeCop, knock, realHurtCop } from './actors.js';
import { makeCarModel, place } from './vehicles.js';
import { remoteShot } from './weapons.js';
import { applySkin } from './skins.js';
import { outfitOpts } from './progress.js';
import { canvasTex } from './world.js';
import { Snd } from './audio.js';
import { clearEmote } from './emotes.js';
import { applyFuse, applyCam } from './heist.js';
import { flash, tracer } from './weapons.js';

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
// voice activity: who is talking right now (for the glow in the team card)
const meters = { me: null, mate: null };
function meter(stream) {
  try {
    const AC = window.AudioContext || window.webkitAudioContext; if (!meter.ac) meter.ac = new AC();
    const src = meter.ac.createMediaStreamSource(stream), an = meter.ac.createAnalyser(); an.fftSize = 512; src.connect(an);
    return { an, buf: new Uint8Array(an.fftSize) };
  } catch (e) { return null; }
}
function level(m) {
  if (!m) return 0; m.an.getByteTimeDomainData(m.buf);
  let s = 0; for (let i = 0; i < m.buf.length; i++) { const v = (m.buf[i] - 128) / 128; s += v * v; }
  return Math.sqrt(s / m.buf.length);
}
// my own level is measured here and sent to the friend as a flag, so the glow does not depend on their device
let myTalk = false, mateTalk = false, mateTalkT = 0, hangT = 0;
export function mpTalking() {
  if (meter.ac && meter.ac.state === 'suspended') meter.ac.resume().catch(() => {});
  const now = performance.now(), loud = MP.mic && level(meters.me) > 0.03;
  if (loud) hangT = now + 350; // keep the glow through short gaps between words
  const t = now < hangT;
  if (t !== myTalk) { myTalk = t; send({ t: 'vt', on: t }); }
  if (mateTalk && now > mateTalkT) mateTalk = false; // safety: a lost "stopped" message
  return { me: myTalk, mate: MP.spk && (mateTalk || level(meters.mate) > 0.02), mateMic: !!meters.mate };
}
function playVoice(stream) {
  const a = new Audio(); a.srcObject = stream; a.autoplay = true; a.muted = !MP.spk; a.play().catch(() => {}); voices.push(a); meters.mate = meter(stream);
  toast('صوت صاحبك وصل', 'good');
}
function stopVoice() {
  try { if (outCall) outCall.close(); } catch (e) { /* closed */ }
  for (const c of inCalls) try { c.close(); } catch (e) { /* closed */ }
  inCalls.length = 0; outCall = null;
  for (const a of voices) { a.pause(); a.srcObject = null; } voices.length = 0; meters.me = meters.mate = null;
  if (micStream) { micStream.getTracks().forEach((t) => t.stop()); micStream = null; }
  MP.mic = false;
}
export async function mpMic(on) {
  if (!on) { if (micStream) micStream.getTracks().forEach((t) => { t.enabled = false; }); MP.mic = false; return false; }
  if (!mpOn()) { toast('مش متوصل بحد'); return false; }
  try {
    if (!micStream) micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    micStream.getTracks().forEach((t) => { t.enabled = true; }); if (!meters.me) meters.me = meter(micStream);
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
  // one clock for both: the room maker's time of day (day/night) is the same on the friend's phone
  if (d.t === 's' && !MP.host && typeof d.td === 'number') { let df = d.td - G.tod; if (df > 12) df -= 24; if (df < -12) df += 24; if (Math.abs(df) > 0.08) G.tod = (G.tod + df + 24) % 24; }
  if (d.t === 's') {
    r.tx = +d.x || 0; r.tz = +d.z || 0; r.ty = +d.y || 0.22; r.tyaw = +d.a || 0; r.spd = +d.v || 0; r.aim = !!d.aim; r.w = d.w || null; r.sk = typeof d.sk === 'string' ? d.sk.slice(0, 12) : null; r.stars = d.st | 0; r.hp = clamp(+d.hp || 0, 0, 100); r.rd = !!d.rd; r.mk = !!d.mk; r.hd = !!d.hd; r.pc = typeof d.pc === 'string' ? d.pc.slice(0, 24) : null; r.em = typeof d.em === 'string' ? d.em.slice(0, 12) : null;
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
  else if (d.t === 'sp') onShop(d);
  else if (d.t === 'cr' && MP.host) { G.lastKnown.set(+d.x, +d.z); G.hooks.setWanted(Math.max(G.wanted, d.n | 0), d.why ? r.name + ': ' + d.why : null, +d.eta || 20); }
  else if (d.t === 'w' && !MP.host) onWorld(d);
  else if (d.t === 'hc' && MP.host) { const c = G.cops.find((k) => k.id === d.id); if (c) { realHurtCop(c, +d.dmg || 0); G.hostile = true; } }
  else if (d.t === 'cs' && !MP.host) copShotAtMe(d);
  else if (d.t === 'bu' && !MP.host) { if (G.state === 'play' && !p.downed) G.hooks.busted('caught'); }
  else if (d.t === 'rv') {
    if (!p.downed) return;
    p.downed = false; p.downT = 0; p.h.down = 0; p.hp = Math.max(p.hp, 50); p.regenT = 3;
    toast(r.name + ' قوّمك! يلا بينا', 'good'); Snd.cash();
  } else if (d.t === 'hl') { if (!p.downed) { p.hp = Math.min(100, p.hp + 35); toast(r.name + ' عالجك (+35)', 'good'); Snd.coin(); } }
  else if (d.t === 'vt') { mateTalk = !!d.on; mateTalkT = performance.now() + 8000; }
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
    send({ t: 's', x: +p.pos.x.toFixed(2), z: +p.pos.z.toFixed(2), y: +p.pos.y.toFixed(2), a: +h.rotation.y.toFixed(3), v: +Math.hypot(p.vel.x, p.vel.z).toFixed(2), aim: !!(p.weapon && p.aimT > 0), w: p.weapon || null, sk: G.save.pg.skin || undefined, dn: !!p.downed, st: G.wanted, hp: Math.round(p.hp), rd: !!p.ride, mk: !!p.masked, hd: !!p.hidden, pc: p.pc || undefined, em: (p.h && p.h.em && p.emId) || undefined, td: MP.host ? +G.tod.toFixed(3) : undefined,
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
    if (r.w && !r.guns[r.w]) { const gun = makeGun(r.w, r.sk); holdInHand(r.h, gun); r.guns[r.w] = gun; }
    for (const gun of Object.values(r.guns)) applySkin(gun, r.sk || 'std');
    for (const [kk, gun] of Object.entries(r.guns)) gun.visible = kk === r.w;
    r.h.down = r.down ? 0.5 : 0; r.h.crawl = true;
    r.h.poseClip = r.pc || null;
    if (r.em) { if (!r.h.em || r.h.em.id !== r.em) r.h.em = { id: r.em, t: 0 }; } else if (r.h.em) clearEmote(r.h);
    animHuman(r.h, r.spd, dt, r.aim);
    r.beam.position.set(r.x, 30, r.z);
  }
  r.beam.visible = MP.team && (r.down || Math.hypot(r.beam.position.x - p.pos.x, r.beam.position.z - p.pos.z) > 14); // teammates only: a guide from afar, not a glare up close
}
// where the other player is (for the minimap and the team panel), or null
export const mpWhere = () => (MP.remote && MP.remote.seen ? { x: MP.remote.car ? MP.remote.car.x : MP.remote.x, z: MP.remote.car ? MP.remote.car.z : MP.remote.z, name: MP.remote.name, hp: MP.remote.hp, down: MP.remote.down, stars: MP.remote.stars, team: MP.team } : null);

// ---------------------------------------------------------------- shared world (team play)
// The phone that made the room ("host") runs the police for both: one wanted level for the team, its cops and
// police cars chase whichever of you they see. The guest's own police is switched off; it shows the host's
// cops and police cars as copies, and its crimes and shots at cops go to the host. Robberies, alarms, cut
// power and broken cameras happen in both games, and every job's money is split half and half.
export const shared = () => !!(mpOn() && MP.team && MP.remote && MP.remote.seen);
export const isGuest = () => shared() && !MP.host;
const ti = (t) => G.targets.indexOf(t);
export function mpShop(k, t, v) {
  if (!shared()) return 0;
  const i = ti(t); if (i < 0) return 0;
  if (k === 'd') { const half = Math.floor(v / 20) * 10; send({ t: 'sp', k, i, v: half }); return half; } // your friend's share of the job
  send({ t: 'sp', k, i }); return 0;
}
function onShop(d) {
  const t = G.targets[d.i | 0]; if (!t) return;
  if (d.k === 'a') t.alarmed = true;
  else if (d.k === 'd') {
    t.cd = t.tt.cd; t.alarmed = true;
    const got = G.hooks.addLoot ? G.hooks.addLoot(Math.max(0, d.v | 0)) : 0;
    toast((MP.remote ? MP.remote.name : 'صاحبك') + ' سرق ' + t.name + ' — نصيبك +$' + got + (got < (d.v | 0) ? ' (الشنطة اتملت)' : ''), 'money'); Snd.coin();
  } else if (d.k === 'f') applyFuse(t);
  else if (d.k === 'c') applyCam(t);
}
// guest: a crime or a higher wanted level goes to the host, who owns the team's stars
export function mpWanted(n, why, eta) {
  if (!isGuest()) return false;
  if (n > G.wanted) {
    const p = G.player;
    send({ t: 'cr', n, why: why || '', eta, x: +p.pos.x.toFixed(1), z: +p.pos.z.toFixed(1) });
    if (why) toast(why, 'bad'); Snd.alert();
    G.wanted = n;
  }
  return true;
}
// host: what the police know about the guest (null when there is no shared game)
const friendT = { pos: { x: 0, z: 0 }, vel: { x: 0, z: 0 }, car: false, hidden: false, downed: false, masked: false, aiming: false, me: false };
let friendSafe = 0;
export function mpFriend() {
  if (!shared() || !MP.host || friendSafe > 0) return null;
  const r = MP.remote;
  friendT.pos.x = r.car ? r.car.x : r.x; friendT.pos.z = r.car ? r.car.z : r.z;
  friendT.vel.x = r.car ? r.car.vx : 0; friendT.vel.z = r.car ? r.car.vz : 0;
  friendT.car = !!r.car; friendT.hidden = !!r.hd; friendT.downed = !!r.down; friendT.masked = !!r.mk; friendT.aiming = !!r.aim;
  return friendT;
}
// host: a cop fires at the guest; draw it here and let the guest take the hit
export function mpCopShot(c, hit) {
  const g = c.h.g, f = friendT.pos, dx = f.x - g.position.x, dz = f.z - g.position.z, dd = Math.hypot(dx, dz) || 1;
  const mx = g.position.x + (dx / dd) * 0.9, mz = g.position.z + (dz / dd) * 0.9, my = g.position.y + 1.5;
  flash(mx, my, mz); Snd.gun('pistol', g.position.x, g.position.z);
  tracer(mx, my, mz, f.x + (hit ? 0 : rr(-2, 2)), hit ? 1.2 : rr(0.2, 2), f.z + (hit ? 0 : rr(-2, 2)));
  send({ t: 'cs', x: +mx.toFixed(2), y: +my.toFixed(2), z: +mz.toFixed(2), hit: !!hit });
}
function copShotAtMe(d) {
  const p = G.player; flash(d.x, d.y, d.z); Snd.gun('pistol', d.x, d.z);
  if (d.hit) {
    tracer(d.x, d.y, d.z, p.pos.x, p.pos.y + 1.2, p.pos.z);
    if (p.car) { p.car.hp -= 3; Snd.hit(p.pos.x, p.pos.z); if (p.car.hp < 25) G.hooks.damagePlayer(5, 'gun'); }
    else G.hooks.damagePlayer(rr(8, 13), 'gun');
  } else tracer(d.x, d.y, d.z, p.pos.x + rr(-2, 2), p.pos.y + rr(0.2, 2), p.pos.z + rr(-2, 2));
}
// host: the police caught the guest
export function mpBustFriend() { if (friendSafe > 0) return; send({ t: 'bu' }); friendSafe = 30; toast('البوليس قبض على ' + (MP.remote ? MP.remote.name : 'صاحبك') + '!', 'bad'); }
// guest: our shot at one of the host's cops
export function mpHurtCop(c, dmg) { send({ t: 'hc', id: c.id, dmg: Math.round(dmg) }); }

// ---- guest: copies of the host's police
const ghostCars = new Map();
G.copSeq = 0;
let wasGuest = false;
function onWorld(d) {
  const p = G.player;
  if (d.wd !== G.wanted) {
    if (d.wd === 0 && G.wanted > 0) { toast('هربتوا منهم!', 'good'); Snd.cash(); }
    else if (d.wd > G.wanted) Snd.alert();
    G.wanted = d.wd; G.seenT = 0;
  }
  G.policeETA = +d.eta || 0; if (d.lk) G.lastKnown.set(d.lk[0], d.lk[1]);
  if (!isGuest()) return;
  const seen = new Set();
  for (const [id, x, z, a, fl] of d.cops || []) {
    seen.add(id);
    let c = G.cops.find((k) => k.ghost && k.id === id);
    if (!c) { c = spawnCop(x, z, 'chase'); c.ghost = true; c.id = id; c.tx = x; c.tz = z; c.ta = a; }
    c.tx = x; c.tz = z; c.ta = a; c.fl = fl;
    if (fl & 4 && !c.dead) { c.dead = 6; knock(c.h, 99); c.ex.visible = false; }
  }
  for (const c of G.cops.slice()) if (c.ghost && !seen.has(c.id)) removeCop(c);
  const cs = new Set();
  for (const [id, x, z, h] of d.pc || []) {
    cs.add(id);
    let c = ghostCars.get(id);
    if (!c) { const g = makeCarModel('police', '#f3f3f3'); G.scene.add(g); c = { g, kind: 'ghost', model: 'police', x, z, h, steer: 0 }; ghostCars.set(id, c); }
    c.tx = x; c.tz = z; c.th = h;
  }
  for (const [id, c] of ghostCars) if (!cs.has(id)) { G.scene.remove(c.g); ghostCars.delete(id); }
}
export const mpGhostCars = () => ghostCars.values();
// called at the top of the police update: true = this phone shows the host's police instead of running its own
export function mpGhostPolice(dt) {
  const guest = isGuest();
  if (guest !== wasGuest) {
    wasGuest = guest;
    // switching: drop this phone's own police (not the checkpoint posts) or the copies
    for (const c of G.cops.slice()) if (guest ? !c.post : c.ghost) removeCop(c);
    if (guest) { for (const c of G.cars.slice()) if (c.kind === 'police') { G.scene.remove(c.g); G.cars.splice(G.cars.indexOf(c), 1); } }
    else { for (const c of ghostCars.values()) G.scene.remove(c.g); ghostCars.clear(); }
  }
  if (!guest) return false;
  const k = damp(10, dt);
  for (const c of G.cops) {
    if (!c.ghost) continue;
    const pos = c.h.g.position;
    if (c.dead) { animHuman(c.h, 0, dt); continue; }
    const ox = pos.x, oz = pos.z;
    pos.x = lerp(pos.x, c.tx, k); pos.z = lerp(pos.z, c.tz, k); pos.y = 0.22;
    c.h.g.rotation.y = angLerp(c.h.g.rotation.y, c.ta, k);
    const sp = dt > 0 ? Math.hypot(pos.x - ox, pos.z - oz) / dt : 0;
    c.state = c.fl & 1 ? 'chase' : 'patrol'; c.gun.visible = !!(c.fl & 1) && G.wanted > 0; c.see = !!(c.fl & 8);
    animHuman(c.h, sp, dt, !!(c.fl & 2));
    c.ex.visible = c.see && c.state === 'chase';
  }
  for (const c of ghostCars.values()) { c.x = lerp(c.x, c.tx, k); c.z = lerp(c.z, c.tz, k); c.h = angLerp(c.h, c.th, k); place(c); }
  return true;
}
// host: send the police and the team's wanted level to the guest
let worldT = 0;
function sendWorld(dt) {
  worldT -= dt; if (worldT > 0) return; worldT = 1 / 8;
  const cops = [];
  for (const c of G.cops) { if (c.post) continue; if (!c.id) c.id = ++G.copSeq; const g = c.h.g; cops.push([c.id, +g.position.x.toFixed(2), +g.position.z.toFixed(2), +g.rotation.y.toFixed(2), (c.state === 'chase' ? 1 : 0) | (c.aimNow ? 2 : 0) | (c.dead ? 4 : 0) | (c.see ? 8 : 0)]); }
  const pc = [];
  for (const c of G.cars) if (c.kind === 'police') { if (!c.id) c.id = ++G.copSeq; pc.push([c.id, +c.x.toFixed(2), +c.z.toFixed(2), +c.h.toFixed(3)]); }
  send({ t: 'w', wd: G.wanted, eta: +G.policeETA.toFixed(1), lk: [+G.lastKnown.x.toFixed(1), +G.lastKnown.y.toFixed(1)], cops, pc });
}
export function updateShared(dt) {
  friendSafe = Math.max(0, friendSafe - dt);
  if (shared() && MP.host) sendWorld(dt);
}
