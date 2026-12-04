// People: player body, civilians, police on foot.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { G, R, rr, ri, pick, clamp, TAU, angLerp, damp, NB, HALF, ROAD, P, roadC, groundY, collide, los, NAV, GN, cellOf, bfs, fieldDir } from './core.js';
import { mat, canvasTex } from './world.js';
import { Snd } from './audio.js';

// ---------------------------------------------------------------- shared geometry
const GEO = {
  torso: new THREE.CapsuleGeometry(0.2, 0.36, 4, 10),
  head: new THREE.SphereGeometry(0.15, 14, 12),
  hairCap: new THREE.SphereGeometry(0.158, 14, 10, 0, TAU, 0, Math.PI * 0.55),
  leg: new THREE.CapsuleGeometry(0.085, 0.72, 4, 8),
  arm: new THREE.CapsuleGeometry(0.066, 0.5, 4, 8),
  hand: new THREE.SphereGeometry(0.065, 8, 6),
  shoe: new THREE.BoxGeometry(0.15, 0.1, 0.28),
  eye: new THREE.SphereGeometry(0.022, 6, 4),
  robe: new THREE.CylinderGeometry(0.22, 0.34, 1.05, 12, 1, false),
  scarf: new THREE.SphereGeometry(0.19, 12, 10),
  capTop: new THREE.CylinderGeometry(0.17, 0.165, 0.09, 14),
  brim: new THREE.BoxGeometry(0.24, 0.02, 0.14),
  mask: new THREE.SphereGeometry(0.165, 14, 12),
  box: new THREE.BoxGeometry(1, 1, 1),
};
GEO.leg.translate(0, -0.42, 0); GEO.arm.translate(0, -0.3, 0);

const humanMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 });
// merge several primitive parts into one vertex-coloured mesh (one draw call)
function partsMesh(parts, sh) {
  const geos = parts.map(([geo, c, x, y, z, sx = 1, sy = 1, sz = 1]) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.scale(sx, sy, sz); g.translate(x, y, z);
    const n = g.attributes.position.count, cl = new THREE.Color(c), arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { arr[i * 3] = cl.r; arr[i * 3 + 1] = cl.g; arr[i * 3 + 2] = cl.b; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    return g;
  });
  const m = new THREE.Mesh(mergeGeometries(geos), humanMat); m.castShadow = sh;
  return m;
}
export function makeHuman(o) {
  const g = new THREE.Group(), sh = o.shadow !== false;
  const body = new THREE.Group(); g.add(body);
  const parts = [
    [GEO.torso, o.shirt, 0, 1.32, 0, 1.25, 1, 0.78],
    [GEO.head, o.skin, 0, 1.8, 0, 1, 1.12, 1],
    [GEO.eye, '#14100c', -0.055, 1.83, 0.135], [GEO.eye, '#14100c', 0.055, 1.83, 0.135],
  ];
  if (o.hair) parts.push([GEO.hairCap, o.hair, 0, 1.83, -0.012]);
  if (o.scarf) parts.push([GEO.scarf, o.scarf, 0, 1.79, -0.03, 1, 1.15, 1]);
  if (o.cap) { parts.push([GEO.capTop, o.cap, 0, 1.99, 0]); parts.push([GEO.brim, o.cap, 0, 1.95, 0.15]); }
  if (o.robe) parts.push([GEO.robe, o.robe, 0, 0.62, 0]);
  if (o.belt) parts.push([GEO.box, o.belt, 0, 1.0, 0, 0.5, 0.07, 0.32]);
  body.add(partsMesh(parts, sh));
  const leg = (x) => { const l = new THREE.Group(); l.position.set(x, 0.98, 0); body.add(l); l.add(partsMesh([[GEO.leg, o.pants, 0, 0, 0], [GEO.shoe, o.shoes, 0, -0.9, 0.05]], sh)); return l; };
  const arm = (x) => { const a = new THREE.Group(); a.position.set(x, 1.56, 0); body.add(a); a.add(partsMesh([[GEO.arm, o.sleeve || o.shirt, 0, 0, 0], [GEO.hand, o.skin, 0, -0.66, 0]], sh)); return a; };
  return { g, body, legL: leg(-0.12), legR: leg(0.12), armL: arm(-0.31), armR: arm(0.31), phase: R() * TAU, robe: !!o.robe, down: 0, stepT: 0 };
}
export function animHuman(h, speed, dt, aim = false) {
  if (h.down > 0) {
    h.down -= dt;
    h.body.rotation.x = Math.max(-Math.PI / 2, h.body.rotation.x - dt * 8);
    h.body.position.y = Math.max(0.18, h.body.position.y - dt * 2);
    return;
  }
  if (h.body.rotation.x !== 0) { h.body.rotation.x = Math.min(0, h.body.rotation.x + dt * 4); h.body.position.y = 0; }
  h.phase += dt * (2.2 + speed * 1.6);
  const a = Math.min(1, speed / 3) * (h.robe ? 0.4 : 0.8);
  const s = Math.sin(h.phase) * a;
  h.legL.rotation.x = s; h.legR.rotation.x = -s; h.armL.rotation.x = -s * 0.9;
  h.armR.rotation.x = aim ? lerpA(h.armR.rotation.x, -Math.PI / 2, damp(18, dt)) : s * 0.9;
  h.body.position.y = Math.abs(Math.cos(h.phase)) * 0.05 * Math.min(1, speed / 3);
  // footsteps
  if (speed > 0.6) {
    const ph = Math.floor(h.phase / Math.PI);
    if (ph !== h.stepT) { h.stepT = ph; return true; }
  }
  return false;
}
const lerpA = (a, b, t) => a + (b - a) * t;
export function knock(h, secs = 3) { h.down = secs; }

// guns held in the right hand (barrel along -y of the arm group)
export function makeGun(kind) {
  const g = new THREE.Group();
  const dark = '#1b1c20', metal = { metalness: 0.8, roughness: 0.35 };
  const add = (sx, sy, sz, x, y, z, c = dark) => { const m = new THREE.Mesh(GEO.box, mat(c, metal)); m.scale.set(sx, sy, sz); m.position.set(x, y, z); g.add(m); return m; };
  if (kind === 'pistol') { add(0.05, 0.22, 0.08, 0, -0.75, 0.02); add(0.045, 0.06, 0.12, 0, -0.68, -0.06); }
  if (kind === 'smg') { add(0.06, 0.42, 0.09, 0, -0.82, 0.02); add(0.05, 0.08, 0.2, 0, -0.74, -0.1); add(0.04, 0.12, 0.05, 0, -0.62, 0.06); }
  if (kind === 'shotgun') { add(0.06, 0.7, 0.07, 0, -0.95, 0.03); add(0.07, 0.25, 0.09, 0, -0.62, 0.02, '#5a3b22'); add(0.07, 0.18, 0.06, 0, -1.05, -0.03, '#5a3b22'); }
  g.visible = false;
  return g;
}

const exclTex = canvasTex(64, 64, (g) => { g.fillStyle = '#ffd23d'; g.beginPath(); g.arc(32, 32, 28, 0, TAU); g.fill(); g.fillStyle = '#1b1400'; g.font = '900 46px Tahoma'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', 32, 35); });
export function exclaim() { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: exclTex, depthTest: false, fog: false })); s.scale.set(0.55, 0.55, 1); s.position.y = 2.45; s.visible = false; s.renderOrder = 11; return s; }

// ---------------------------------------------------------------- player
export function makePlayer() {
  const h = makeHuman({ shirt: '#23242b', sleeve: '#23242b', pants: '#2b3f66', skin: '#b07a52', hair: '#1b130d', shoes: '#f2f2f2' });
  const mk = new THREE.Group(); h.body.add(mk);
  const m = new THREE.Mesh(GEO.mask, mat('#0e0e12', { roughness: 0.9 })); m.position.set(0, 1.81, 0); m.scale.set(1, 1.12, 1); mk.add(m);
  const slit = new THREE.Mesh(GEO.box, mat('#c8946c')); slit.scale.set(0.22, 0.05, 0.05); slit.position.set(0, 1.835, 0.135); mk.add(slit);
  mk.visible = false;
  const bag = new THREE.Mesh(GEO.box, mat('#5b3a22', { roughness: 0.9 })); bag.scale.set(0.4, 0.42, 0.2); bag.position.set(0, 1.3, -0.26); bag.castShadow = true; bag.visible = false; h.body.add(bag);
  const hood = new THREE.Mesh(GEO.scarf, mat('#23242b')); hood.position.set(0, 1.72, -0.09); hood.scale.set(1.05, 0.7, 0.9); h.body.add(hood);
  const guns = {};
  for (const k of ['pistol', 'shotgun', 'smg']) { guns[k] = makeGun(k); h.armR.add(guns[k]); }
  G.scene.add(h.g);
  G.player = {
    h, mask: mk, bag, guns, pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, masked: false, loot: 0, stamina: 100,
    sprinting: false, robT: 0, robTarget: null, alarmTick: 0, hp: 100, hurtT: 0, weapon: null, car: null, aimT: 0, fireCd: 0, pickT: 0, pickCar: null,
  };
  return G.player;
}

// ---------------------------------------------------------------- civilians
const SKIN = ['#8d5a3b', '#b07a52', '#c99673', '#6e4630', '#d4a582'];
export function spawnCivs(n) {
  for (let k = 0; k < n; k++) {
    const type = R();
    const o = { skin: pick(SKIN), shoes: '#3a2e26', shadow: false };
    if (type < 0.3) Object.assign(o, { shirt: pick(['#e8e1d0', '#6f8fa8', '#8a6f52', '#c9c3b5']), robe: pick(['#e8e1d0', '#6f8fa8', '#8a6f52', '#3d4a5c']), pants: '#5a5146', cap: R() < 0.5 ? '#f2efe6' : null, hair: '#2a2018' });
    else if (type < 0.55) Object.assign(o, { shirt: pick(['#7a3f5c', '#2f5b73', '#9b6b3c', '#4a4a6a']), robe: pick(['#262434', '#4b3c5e', '#2f4a45']), pants: '#262434', scarf: pick(['#c94f6d', '#e0b04a', '#4a7fb0', '#f0eadc', '#5c3d6e']) });
    else Object.assign(o, { shirt: pick(['#d94f3d', '#3d7fd9', '#e8c547', '#ffffff', '#4fb07a', '#e07b39']), pants: pick(['#2b3f66', '#3a3a3a', '#6b5a45']), hair: '#1b130d' });
    const h = makeHuman(o);
    const b = pick(G.blocks);
    const c = { h, b, t: R() * 100, dir: R() < 0.5 ? 1 : -1, speed: rr(1.1, 1.6), see: 0, cool: 0, ex: exclaim(), flee: 0, panic: 0 };
    h.g.add(c.ex); G.scene.add(h.g); G.civs.push(c);
  }
}
function perimPos(b, t) {
  const x0 = b.x0 + 1.1, z0 = b.z0 + 1.1, x1 = b.x1 - 1.1, z1 = b.z1 - 1.1, w = x1 - x0, d = z1 - z0, L = 2 * (w + d);
  t = ((t % L) + L) % L;
  if (t < w) return [x0 + t, z0, 1, 0];
  if (t < w + d) return [x1, z0 + (t - w), 0, 1];
  if (t < 2 * w + d) return [x1 - (t - w - d), z1, -1, 0];
  return [x0, z1 - (t - 2 * w - d), 0, -1];
}
// called when a gunshot or crash happens: nearby people panic
export function scare(x, z, r = 30) {
  for (const c of G.civs) { const d = Math.hypot(c.h.g.position.x - x, c.h.g.position.z - z); if (d < r) { c.panic = 7; c.flee = 7; } }
}
export function updateCivs(dt, playing) {
  const p = G.player;
  for (const c of G.civs) {
    const g = c.h.g;
    if (c.h.down > 0) { animHuman(c.h, 0, dt); if (c.h.down <= 0) c.flee = 6; continue; }
    let sp = c.speed;
    const dx = p.pos.x - g.position.x, dz = p.pos.z - g.position.z, d = Math.hypot(dx, dz);
    if (playing && (G.wanted > 0 || (p.weapon && p.aimT > 0)) && d < 12) c.flee = 3;
    if (c.flee > 0) {
      c.flee -= dt; sp = 3.8;
      const pp = perimPos(c.b, c.t);
      if ((pp[2] * dx + pp[3] * dz) * c.dir > 0) c.dir = -c.dir;
    }
    c.panic = Math.max(0, c.panic - dt);
    c.t += c.dir * sp * dt;
    const [x, z, ddx, ddz] = perimPos(c.b, c.t);
    g.position.set(x, 0.22, z);
    g.rotation.y = Math.atan2(ddx * c.dir, ddz * c.dir);
    animHuman(c.h, sp, dt);
    if (c.panic > 0) { c.h.armL.rotation.x = -2.6; c.h.armR.rotation.x = -2.6; }
    // witnesses
    c.cool -= dt;
    let seeing = false;
    const suspicious = p.masked || (p.weapon && p.aimT > 0);
    if (playing && suspicious && G.wanted === 0 && !p.car && c.cool <= 0 && d < 15 && los(x, z, p.pos.x, p.pos.z)) seeing = true;
    c.see = seeing ? c.see + dt : Math.max(0, c.see - dt);
    c.ex.visible = c.see > 0.05;
    if (c.see > 1.4) { c.see = 0; c.cool = 10; G.lastKnown.set(p.pos.x, p.pos.z); G.hooks.setWanted(1, p.weapon && p.aimT > 0 ? 'مواطن شافك شايل سلاح وبلّغ!' : 'مواطن شافك بالقناع وبلّغ!'); }
  }
}

// ---------------------------------------------------------------- police on foot
const lightRed = new THREE.MeshBasicMaterial({ color: 0xff2a3a }), lightBlue = new THREE.MeshBasicMaterial({ color: 0x2a6cff });
export function spawnCop(x, z, state = 'patrol') {
  const h = makeHuman({ shirt: '#f1f1ee', pants: '#1c1f2c', skin: pick(SKIN), shoes: '#111', cap: '#14161f', belt: '#14161f' });
  const l = new THREE.Mesh(GEO.box, lightBlue); l.scale.set(0.1, 0.07, 0.1); l.position.set(0.24, 1.6, 0); h.body.add(l);
  const gun = makeGun('pistol'); h.armR.add(gun);
  const c = { h, state, node: nearestNode(x, z), prev: null, ex: exclaim(), lightM: l, gun, see: false, sightT: 0, stuckT: 0, lastP: new THREE.Vector2(x, z), wander: null, wanderT: 0, catchT: 0, hp: 100, fireT: rr(0.5, 1.5), dead: 0 };
  h.g.add(c.ex); h.g.position.set(x, groundY(x, z), z);
  G.scene.add(h.g); G.cops.push(c);
  return c;
}
export function nearestNode(x, z) { return [clamp(Math.round((x + HALF - ROAD / 2) / P), 0, NB), clamp(Math.round((z + HALF - ROAD / 2) / P), 0, NB)]; }
export function removeCop(c) { G.scene.remove(c.h.g); const i = G.cops.indexOf(c); if (i >= 0) G.cops.splice(i, 1); }
export function hurtCop(c, dmg) {
  if (c.dead) return;
  c.hp -= dmg; c.state = 'chase';
  if (c.hp <= 0) { c.dead = 6; knock(c.h, 99); c.ex.visible = false; }
}
function copSees(c) {
  const p = G.player, g = c.h.g, dx = p.pos.x - g.position.x, dz = p.pos.z - g.position.z, d = Math.hypot(dx, dz);
  if (d > (G.wanted > 0 ? 36 : 26)) return false;
  if (G.wanted === 0 && d > 5) { const fx = Math.sin(g.rotation.y), fz = Math.cos(g.rotation.y); if ((fx * dx + fz * dz) / d < 0.42) return false; }
  return los(g.position.x, g.position.z, p.pos.x, p.pos.z);
}
const desiredCops = () => [3, 4, 5, 7, 8, 9][G.wanted];
export function copsSeePlayer() { return G.cops.some((c) => !c.dead && c.see); }

export function updateCops(dt) {
  const p = G.player;
  const alive = G.cops.filter((c) => !c.dead);
  if (alive.length < desiredCops()) {
    for (let tries = 0; tries < 6; tries++) {
      const i = ri(0, NB), j = ri(0, NB), x = roadC(i), z = roadC(j), d = Math.hypot(x - p.pos.x, z - p.pos.z);
      if (d > 45 && d < 120 && !los(x, z, p.pos.x, p.pos.z)) { spawnCop(x, z, G.wanted > 0 ? 'chase' : 'patrol'); break; }
    }
  } else if (alive.length > desiredCops() && G.wanted === 0) {
    const c = alive.find((c) => c.state === 'patrol' && Math.hypot(c.h.g.position.x - p.pos.x, c.h.g.position.z - p.pos.z) > 60);
    if (c) removeCop(c);
  }
  let anySee = false;
  for (const c of G.cops) {
    if (c.dead) { c.see = false; continue; }
    c.sightT -= dt;
    if (c.sightT <= 0) { c.sightT = 0.18 + R() * 0.08; c.see = copSees(c); }
    if (c.see) anySee = true;
  }
  const suspicious = p.masked || (p.weapon && p.aimT > 0);
  if (G.wanted === 0 && suspicious && anySee && !p.car) { G.lastKnown.set(p.pos.x, p.pos.z); G.hooks.setWanted(p.weapon && p.aimT > 0 ? 2 : 1, p.weapon && p.aimT > 0 ? 'البوليس شافك شايل سلاح!' : 'البوليس شافك بالقناع!'); }
  if (G.wanted > 0) {
    if (anySee || G.hooks.carSees()) { G.seenT = 0; G.lastKnown.set(p.pos.x, p.pos.z); }
    else {
      G.seenT += dt;
      const need = (7 + 2.5 * G.wanted) * (1 - 0.13 * G.save.up.contacts) * (p.masked ? 1.25 : 0.7) * (p.car ? 1.2 : 1);
      if (G.seenT > need) { G.hooks.setWanted(G.wanted - 1); if (G.wanted > 0) G.hooks.toast('نجمة نزلت.. كمّل استخبى', 'good'); }
    }
    NAV.chaseT -= dt;
    const [gx, gz] = cellOf(G.lastKnown.x, G.lastKnown.y), src = gz * GN + gx;
    if (NAV.chaseT <= 0 || src !== NAV.chaseSrc) { bfs([src], NAV.chase); NAV.chaseSrc = src; NAV.chaseT = 0.35; }
  }
  const blink = Math.floor(G.time * 6) % 2;
  const armed = G.wanted >= 3;
  for (const c of G.cops.slice()) {
    const g = c.h.g, pos = g.position;
    if (c.dead) { c.dead -= dt; animHuman(c.h, 0, dt); if (c.dead <= 0) removeCop(c); continue; }
    if (c.h.down > 0) { animHuman(c.h, 0, dt); continue; }
    let dirx = 0, dirz = 0, sp = 2.4;
    const dxp = p.pos.x - pos.x, dzp = p.pos.z - pos.z, dp = Math.hypot(dxp, dzp);
    c.gun.visible = armed && c.state === 'chase';
    let aim = false;
    if (c.state === 'chase') {
      sp = 5.3 + 0.35 * G.wanted;
      if (c.see && dp < 16) {
        dirx = dxp / dp; dirz = dzp / dp; c.wander = null;
        if (armed && dp < 22 && dp > 4) { aim = true; sp = 2.2; }
      } else {
        const f = fieldDir(pos.x, pos.z, NAV.chase);
        if (f && f[2] > 2) { dirx = f[0]; dirz = f[1]; c.wander = null; }
        else {
          c.wanderT -= dt;
          if (!c.wander || c.wanderT <= 0) { c.wander = [G.lastKnown.x + rr(-14, 14), G.lastKnown.y + rr(-14, 14)]; c.wanderT = rr(2, 4); }
          const wx = c.wander[0] - pos.x, wz = c.wander[1] - pos.z, wd = Math.hypot(wx, wz) || 1; dirx = wx / wd; dirz = wz / wd; sp = 3.2;
        }
      }
      // shooting at the player
      if (aim) {
        c.fireT -= dt;
        if (c.fireT <= 0) {
          c.fireT = rr(0.9, 1.5);
          const hitChance = 0.5 * (1 - dp / 30) * (p.car ? 0.8 : Math.hypot(p.vel.x, p.vel.z) > 6 ? 0.55 : 1);
          G.hooks.copShot(c, R() < hitChance);
        }
      }
    } else if (c.state === 'return') {
      const f = fieldDir(pos.x, pos.z, NAV.road);
      if (f && f[2] > 0) { dirx = f[0]; dirz = f[1]; }
      else { c.state = 'patrol'; c.node = nearestNode(pos.x, pos.z); c.prev = null; }
    } else {
      const tx = roadC(c.node[0]) + 1.2, tz = roadC(c.node[1]) + 1.2, dx = tx - pos.x, dz = tz - pos.z, d = Math.hypot(dx, dz);
      if (d < 1.2) {
        const opts = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [c.node[0] + a, c.node[1] + b]).filter(([a, b]) => a >= 0 && b >= 0 && a <= NB && b <= NB && !(c.prev && c.prev[0] === a && c.prev[1] === b));
        c.prev = c.node; c.node = pick(opts);
      } else { dirx = dx / d; dirz = dz / d; }
    }
    for (const o of G.cops) { if (o === c || o.dead) continue; const sx = pos.x - o.h.g.position.x, sz = pos.z - o.h.g.position.z, sd = sx * sx + sz * sz; if (sd < 1.4 && sd > 1e-4) { dirx += (sx / sd) * 0.4; dirz += (sz / sd) * 0.4; } }
    let vl = Math.hypot(dirx, dirz); if (vl > 1) { dirx /= vl; dirz /= vl; vl = 1; }
    pos.x += dirx * sp * dt; pos.z += dirz * sp * dt;
    collide(pos, 0.4);
    pos.y = groundY(pos.x, pos.z);
    if (aim) g.rotation.y = Math.atan2(dxp, dzp);
    else if (vl > 0.1) g.rotation.y = angLerp(g.rotation.y, Math.atan2(dirx, dirz), damp(10, dt));
    animHuman(c.h, vl * sp, dt, aim);
    c.ex.visible = c.see && (c.state === 'chase' || suspicious);
    c.lightM.material = c.state === 'chase' ? (blink ? lightRed : lightBlue) : lightBlue;
    c.stuckT += dt;
    if (c.stuckT > 1.5) { const moved = Math.hypot(pos.x - c.lastP.x, pos.z - c.lastP.y); c.lastP.set(pos.x, pos.z); c.stuckT = 0; if (moved < 0.5 && vl > 0.1) { pos.x += rr(-1.5, 1.5); pos.z += rr(-1.5, 1.5); collide(pos, 0.4); } }
    // arrest on foot (in a car the vehicle code decides)
    if (!p.car && dp < 1.3 && (G.wanted > 0 || suspicious)) {
      if (G.wanted === 0) G.hooks.setWanted(1, 'البوليس مسكك متلبس!');
      c.catchT += dt;
      if (c.catchT > 0.6) { G.hooks.busted(); return; }
    } else c.catchT = Math.max(0, c.catchT - dt);
  }
}

// ---------------------------------------------------------------- market dealer
export function spawnDealer() {
  const m = G.market;
  const h = makeHuman({ shirt: '#2a2d22', sleeve: '#2a2d22', pants: '#1d1d1d', skin: '#8d5a3b', hair: '#111', shoes: '#111' });
  h.g.position.set(m.dealer[0], 0.22, m.dealer[1]); h.g.rotation.y = 0;
  G.scene.add(h.g); m.h = h;
  const gun = makeGun('smg'); h.armL.add(gun); gun.visible = true; h.armL.rotation.x = -0.4;
}
export function idleDealer(dt) { const h = G.market.h; if (!h) return; h.phase += dt; h.body.rotation.y = Math.sin(h.phase * 0.4) * 0.3; }
