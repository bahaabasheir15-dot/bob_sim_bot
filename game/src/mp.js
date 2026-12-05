// Two-player test mode: one phone makes a room and gets a 4-digit code, the other types it in.
// The two games talk directly (WebRTC through the free PeerJS broker); each runs its own city (same seed)
// and shows the other player walking, driving and shooting in it. No accounts or personal data are sent:
// only a nickname, the outfit and positions.
import * as THREE from 'three';
import { Peer } from 'peerjs';
import { G, angLerp, damp, lerp } from './core.js';
import { makeHuman, animHuman, makeGun, holdInHand } from './actors.js';
import { makeCarModel, place } from './vehicles.js';
import { remoteShot } from './weapons.js';
import { outfitOpts } from './progress.js';
import { canvasTex } from './world.js';

const PFX = 'dashgrab-room-';
const OPTS = () => (typeof window !== 'undefined' && window.__peerOpts) || { debug: 0 }; // tests point this at a local broker
export const MP = { peer: null, conn: null, host: false, code: '', status: '', remote: null, onStatus: null, name: '' };
const say = (s) => { MP.status = s; if (MP.onStatus) MP.onStatus(s); };

export function mpLeave() {
  try { if (MP.conn) MP.conn.close(); } catch (e) { /* closed */ }
  try { if (MP.peer) MP.peer.destroy(); } catch (e) { /* gone */ }
  MP.peer = null; MP.conn = null; dropRemote(); say('');
}
function wire(conn) {
  MP.conn = conn;
  conn.on('open', () => { say('متوصل! دوس "ابدأ"'); send({ t: 'hi', name: MP.name, outfit: G.save.pg.outfit }); });
  conn.on('data', onData);
  conn.on('close', () => { say('صاحبك خرج'); MP.conn = null; dropRemote(); if (G.hooks.toast) G.hooks.toast('صاحبك خرج من اللعبة', 'bad'); });
  conn.on('error', () => say('الاتصال وقع، جرّب تاني'));
}
export function mpHost(name) {
  mpLeave(); MP.host = true; MP.name = name;
  const code = String(1000 + Math.floor(Math.random() * 9000));
  say('بنعمل الأوضة…');
  const peer = new Peer(PFX + code, OPTS()); MP.peer = peer;
  peer.on('open', () => { MP.code = code; say('الكود: ' + code + ' — ابعته لصاحبك واستنى'); });
  peer.on('connection', (c) => { if (MP.conn) { c.close(); return; } wire(c); });
  peer.on('error', (e) => { if (e.type === 'unavailable-id') mpHost(name); else say(errMsg(e)); });
}
export function mpJoin(name, code) {
  mpLeave(); MP.host = false; MP.name = name; MP.code = code;
  say('بندور على الأوضة…');
  const peer = new Peer(OPTS()); MP.peer = peer;
  peer.on('open', () => wire(peer.connect(PFX + code, { reliable: false })));
  peer.on('error', (e) => say(e.type === 'peer-unavailable' ? 'مفيش أوضة بالكود ده' : errMsg(e)));
}
const errMsg = (e) => (e.type === 'network' || e.type === 'server-error' || e.type === 'socket-error' ? 'مفيش نت أو السيرفر مش راد' : e.type === 'browser-incompatible' ? 'الجهاز ده مش بيدعم اللعب مع صاحب' : 'حصلت مشكلة: ' + e.type);
const send = (o) => { if (MP.conn && MP.conn.open) try { MP.conn.send(o); } catch (e) { /* dropped */ } };
export const mpOn = () => !!(MP.conn && MP.conn.open);

// ---------------------------------------------------------------- the other player
const tagTex = (name) => canvasTex(256, 64, (g) => { g.fillStyle = 'rgba(10,10,20,.7)'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#7fe0ff'; g.font = '900 36px Cairo, Tahoma'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText(name, 128, 34); });
function makeRemote(name, outfit) {
  dropRemote();
  const h = makeHuman(outfitOpts(outfit)); G.scene.add(h.g);
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tagTex(name || 'صاحبك'), depthTest: false, fog: false })); tag.scale.set(1.6, 0.4, 1); tag.position.y = 2.35; tag.renderOrder = 12; h.g.add(tag);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 60, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0x7fe0ff, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  G.scene.add(beam);
  const guns = {};
  MP.remote = { h, tag, beam, guns, name: name || 'صاحبك', x: 0, z: 0, y: 0.22, yaw: 0, spd: 0, tx: 0, tz: 0, ty: 0.22, tyaw: 0, car: null, carKey: '', seen: false, aim: false, w: null };
}
function dropRemote() {
  const r = MP.remote; if (!r) return;
  G.scene.remove(r.h.g); G.scene.remove(r.beam); if (r.car) G.scene.remove(r.car.g);
  MP.remote = null;
}
function onData(d) {
  if (!d || typeof d !== 'object') return;
  if (d.t === 'hi') { makeRemote(String(d.name || '').slice(0, 16), d.outfit); if (G.hooks.toast) G.hooks.toast((MP.remote.name) + ' دخل معاك!', 'good'); return; }
  const r = MP.remote; if (!r) return;
  if (d.t === 's') {
    r.tx = +d.x || 0; r.tz = +d.z || 0; r.ty = +d.y || 0.22; r.tyaw = +d.a || 0; r.spd = +d.v || 0; r.aim = !!d.aim; r.w = d.w || null; r.down = !!d.dn; r.stars = d.st | 0;
    if (!r.seen) { r.x = r.tx; r.z = r.tz; r.yaw = r.tyaw; r.seen = true; }
    const ck = d.c ? d.c.m + d.c.k + d.c.b : '';
    if (ck !== r.carKey) {
      if (r.car) { G.scene.remove(r.car.g); r.car = null; }
      if (d.c) { const g = makeCarModel(d.c.m, d.c.k, d.c.b); G.scene.add(g); r.car = { g, kind: 'remote', x: r.tx, z: r.tz, h: d.c.h, steer: 0 }; }
      r.carKey = ck;
    }
    if (r.car && d.c) { r.car.tx = d.c.x; r.car.tz = d.c.z; r.car.th = d.c.h; r.car.steer = d.c.s || 0; }
  } else if (d.t === 'sh') remoteShot(d.k, d.mx, d.my, d.mz, d.dx, d.dz, d.r);
}
// hook for our own shots (main puts it in G.hooks)
export const mpShot = (k, mx, my, mz, dx, dz, r) => { if (mpOn()) send({ t: 'sh', k, mx, my, mz, dx, dz, r }); };

let sendT = 0;
export function updateMP(dt) {
  if (!mpOn() || G.state !== 'play' && G.state !== 'pause') return;
  const p = G.player;
  sendT -= dt;
  if (sendT <= 0) {
    sendT = 1 / 12;
    const c = p.car, h = p.h.g;
    send({ t: 's', x: +p.pos.x.toFixed(2), z: +p.pos.z.toFixed(2), y: +p.pos.y.toFixed(2), a: +h.rotation.y.toFixed(3), v: +Math.hypot(p.vel.x, p.vel.z).toFixed(2), aim: !!(p.weapon && p.aimT > 0), w: p.weapon || null, dn: !!p.downed, st: G.wanted,
      c: c ? { m: c.model, k: c.col, b: c.body || null, x: +c.x.toFixed(2), z: +c.z.toFixed(2), h: +c.h.toFixed(3), s: +(c.steer || 0).toFixed(2) } : null });
  }
  const r = MP.remote; if (!r || !r.seen) return;
  // smooth the other player towards the last state we got
  const k = damp(12, dt);
  r.x = lerp(r.x, r.tx, k); r.z = lerp(r.z, r.tz, k); r.y = lerp(r.y, r.ty, k); r.yaw = angLerp(r.yaw, r.tyaw, k);
  const g = r.h.g;
  if (r.car) {
    const cr = r.car; cr.x = lerp(cr.x, cr.tx ?? cr.x, k); cr.z = lerp(cr.z, cr.tz ?? cr.z, k); cr.h = angLerp(cr.h, cr.th ?? cr.h, k); place(cr);
    g.visible = false; r.beam.position.set(cr.x, 30, cr.z);
  } else {
    g.visible = true; g.position.set(r.x, r.y, r.z); g.rotation.y = r.yaw;
    if (r.w && !r.guns[r.w]) { const gun = makeGun(r.w); holdInHand(r.h, gun); r.guns[r.w] = gun; }
    for (const [kk, gun] of Object.entries(r.guns)) gun.visible = kk === r.w;
    r.h.down = r.down ? 0.5 : 0;
    animHuman(r.h, r.spd, dt, r.aim);
    r.beam.position.set(r.x, 30, r.z);
  }
  r.beam.visible = Math.hypot(r.beam.position.x - p.pos.x, r.beam.position.z - p.pos.z) > 14; // a guide from afar, not a glare up close
}
// where the other player is (for the minimap), or null
export const mpWhere = () => (MP.remote && MP.remote.seen ? { x: MP.remote.car ? MP.remote.car.x : MP.remote.x, z: MP.remote.car ? MP.remote.car.z : MP.remote.z, name: MP.remote.name } : null);
