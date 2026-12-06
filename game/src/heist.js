// Heist details at every shop (our own take on the street-robbery genre):
// - a CCTV camera over the shop: rob in front of a working camera and you are recorded (+1 star).
//   Shoot it first to break it.
// - a fuse box on the wall beside the shop: hold the button to cut the power for a while.
//   Camera off, lights off and the alarm bell stays silent (the police come later).
// - a cashier: point a gun at them and they cower (faster job, no silent alarm).
//   Leave them alone and they press the silent alarm (+1 star).
import * as THREE from 'three';
import { G, R, rr, clamp, los, TAU } from './core.js';
import { mat, canvasTex, inRoom } from './world.js';
import { makeHuman, animHuman, pose } from './actors.js';
import { Snd } from './audio.js';

const POWER_OFF = 100, FUSE_TIME = 2.6;
const ledOn = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff2030).multiplyScalar(4) }), ledOff = new THREE.MeshBasicMaterial({ color: 0x220808 });
const camBody = mat('#3a3d44', { roughness: 0.5, metalness: 0.4 }), camDark = mat('#121316', { roughness: 0.4 });
const warnTex = canvasTex(64, 64, (g) => { g.fillStyle = '#f2c230'; g.beginPath(); g.moveTo(32, 4); g.lineTo(62, 58); g.lineTo(2, 58); g.closePath(); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.moveTo(36, 16); g.lineTo(24, 38); g.lineTo(33, 38); g.lineTo(28, 54); g.lineTo(42, 30); g.lineTo(33, 30); g.closePath(); g.fill(); });
const SKINS = ['#8d5a3b', '#b07a52', '#c99673', '#6e4630', '#d4a582'];

function makeCCTV() {
  const g = new THREE.Group();
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.3), camDark); arm.position.z = 0.15; g.add(arm);
  const head = new THREE.Group(); head.position.z = 0.32; g.add(head);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.15, 0.36), camBody); body.position.z = 0.1; head.add(body);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 12), camDark); lens.rotation.x = Math.PI / 2; lens.position.z = 0.3; head.add(lens);
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), ledOn); led.position.set(0.05, 0.09, 0.22); head.add(led);
  head.rotation.x = 0.45; // looks down at the door
  return { g, head, led };
}
function makeFuse() {
  const g = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.7, 0.18), mat('#7d8288', { roughness: 0.6, metalness: 0.5 })); box.castShadow = true; g.add(box);
  const st = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.22), new THREE.MeshBasicMaterial({ map: warnTex, transparent: true })); st.position.set(0, 0.1, 0.092); g.add(st);
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 6), mat('#4a4d52')); pipe.position.set(0.12, -0.75, -0.04); g.add(pipe);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: 0x40ff70 })); lamp.position.set(-0.15, 0.25, 0.1); g.add(lamp);
  return { g, lamp };
}
const wpos = (grp, x, y, z) => grp.localToWorld(new THREE.Vector3(x, y, z));

export function setupHeist() {
  for (const t of G.targets) {
    const grp = t.grp; if (!grp) continue;
    grp.updateMatrixWorld(true);
    const atm = t.type === 'atm';
    // camera
    const r = t.room, c = makeCCTV();
    if (r) { c.g.position.set(r.H - 0.15, 2.8, -0.35); c.g.rotation.y = Math.PI + 0.6; c.head.rotation.x = 0.35; } // inside, up in the front corner, watching the counter
    else { c.g.position.set(-1.0, 2.55, 0.27); c.g.rotation.y = 0.35; }
    grp.add(c.g); c.g.updateMatrixWorld(true);
    t.cctv = { ...c, ok: true, w: c.head.getWorldPosition(new THREE.Vector3()) };
    // fuse box (not on the ATMs)
    if (!atm) {
      const f = makeFuse(), fx = r ? -r.H - 0.7 : -3.0; f.g.position.set(fx, 1.3, 0.12); grp.add(f.g);
      t.fuse = { ...f, w: wpos(grp, fx, 0, 0.9), cut: 0, prog: 0 };
      // the cashier
      const h = makeHuman({ female: R() < 0.4, skin: SKINS[Math.floor(R() * SKINS.length)], shirt: t.type === 'bank' ? '#2a3550' : t.type === 'jewel' ? '#1d1d22' : '#b8462e', pants: '#24242a', shoes: '#111', hair: '#1b130d', shadow: false });
      const lp = r ? [t.type === 'kiosk' ? -0.4 : t.type === 'bank' ? 0.05 : 0, 0, -r.D + 0.72] : [0.3, 0, 0.55]; // behind the counter
      const w = wpos(grp, ...lp); h.g.position.set(w.x, 0.22, w.z); h.g.rotation.y = Math.atan2(t.nx, t.nz);
      G.scene.add(h.g);
      t.clerk = { h, scared: 0, silent: 0, done: false };
    }
  }
}
// a shot along (dx, dz) from (x, z): breaks the first working camera it passes close to
export function shotCam(x, z, dx, dz, range) {
  let best = null, bd = range;
  for (const t of G.targets) {
    const c = t.cctv; if (!c || !c.ok) continue;
    const vx = c.w.x - x, vz = c.w.z - z, along = vx * dx + vz * dz; if (along <= 0 || along > bd) continue;
    const off = Math.abs(vx * dz - vz * dx); if (off > 0.35 + along * 0.06) continue;
    best = t; bd = along;
  }
  if (!best) return false;
  applyCam(best); Snd.glass(best.cctv.w.x, best.cctv.w.z); G.hooks.toast('كسرت الكاميرا!', 'good');
  if (G.hooks.mpShop) G.hooks.mpShop('c', best);
  return true;
}
const powered = (t) => !t.fuse || t.fuse.cut <= 0;
export const camWatching = (t) => !!(t.cctv && t.cctv.ok && powered(t));
export const isSilent = (t) => !powered(t);
// faster job when the cashier is too scared to move
export const robK = (t) => (t.clerk && t.clerk.scared > 0 ? 0.7 : 1);
// the fuse box nearest the player within reach
export function fuseNear(px, pz) { for (const t of G.targets) if (t.fuse && Math.hypot(t.fuse.w.x - px, t.fuse.w.z - pz) < 1.3) return t; return null; }
// hold to cut; returns progress 0..1
export function fuseTick(t, dt) {
  const f = t.fuse; if (f.cut > 0) return 1;
  f.prog += dt / FUSE_TIME;
  if (R() < dt * 6) Snd.lockpick(f.w.x, f.w.z);
  if (f.prog >= 1) { f.prog = 0; applyFuse(t); Snd.thump(f.w.x, f.w.z, 60, 0.4, 0.6); G.hooks.toast('فصلت الكهربا! الكاميرا والإنذار مقفولين', 'good'); if (G.hooks.mpShop) G.hooks.mpShop('f', t); return 1; }
  return f.prog;
}
export function fuseReset(t) { if (t && t.fuse && t.fuse.cut <= 0) t.fuse.prog = 0; }

export function updateHeist(dt) {
  const p = G.player; if (!p) return;
  const aiming = p.weapon && p.aimT > 0 && !p.car;
  for (const t of G.targets) {
    if (t.fuse && t.fuse.cut > 0) { t.fuse.cut -= dt; t.fuse.lamp.material.color.setHex(0xff3030); if (t.fuse.cut <= 0) t.fuse.lamp.material.color.setHex(0x40ff70); }
    if (t.cctv) t.cctv.led.visible = camWatching(t) && Math.floor(G.time * 2) % 2 === 0;
    const k = t.clerk; if (!k) continue;
    const d = Math.hypot(k.h.g.position.x - p.pos.x, k.h.g.position.z - p.pos.z);
    k.h.g.visible = d < 90;
    if (d > 60) continue;
    // a gun pointed at them, close and in sight: they cower
    if (aiming && d < 9 && (inRoom(t, p.pos.x, p.pos.z, -0.3) || los(p.pos.x, p.pos.z, k.h.g.position.x, k.h.g.position.z))) { if (k.scared <= 0) G.hooks.toast('الكاشير رفع إيده.. مش هيضرب إنذار', 'good'); k.scared = 12; }
    k.scared = Math.max(0, k.scared - dt);
    // being robbed and not scared: the silent alarm
    const robbing = p.robTarget === t || (p.crack && p.crack.t === t);
    if (robbing && k.scared <= 0 && !k.done) { k.silent += dt; if (k.silent > 1.6) { k.done = true; G.lastKnown.set(p.pos.x, p.pos.z); G.hooks.setWanted(G.wanted + 1, 'الكاشير داس زرار الإنذار السري!', 10); } }
    if (!robbing && t.cd <= 0) { k.silent = 0; k.done = false; }
    animHuman(k.h, 0, dt);
    if (k.scared > 0 || (t.cd > 0 && t.cd > t.tt.cd - 15)) pose(k.h, 'cower');
    else if (d < 6) pose(k.h, 'talk');
  }
}

// the same changes when they come from your teammate's game
export function applyCam(t) { const c = t.cctv; if (!c || !c.ok) return; c.ok = false; c.led.material = ledOff; c.head.rotation.x = 1.25; c.head.rotation.z = 0.5; }
export function applyFuse(t) { if (t.fuse) { t.fuse.cut = POWER_OFF; t.fuse.prog = 0; } }
