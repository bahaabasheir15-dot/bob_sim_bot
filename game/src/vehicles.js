// Cars: models, traffic, parked cars, player driving, police cars.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { G, R, rr, ri, pick, clamp, lerp, TAU, angDiff, damp, NB, HALF, ROAD, P, BLOCK, roadC, collide, los, NAV, fieldDir, FZ0 } from './core.js';
import { mat, canvasTex, glowTex, lightState, hasLight } from './world.js';
import { Snd } from './audio.js';
import { hasProps, carProp } from './props.js';
import { knock, hurtCop, spawnCop, makeHuman, animHuman, pose } from './actors.js';

// ---------------------------------------------------------------- models
function shapeGeo(pts, depth, bevel) {
  const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) { const p = pts[i]; if (p.length === 4) s.quadraticCurveTo(p[0], p[1], p[2], p[3]); else s.lineTo(p[0], p[1]); }
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 8 });
  g.translate(0, 0, -depth / 2);
  return g.toNonIndexed();
}
const box = (sx, sy, sz, x, y, z) => { const g = new THREE.BoxGeometry(sx, sy, sz).toNonIndexed(); g.translate(x, y, z); return g; };
const strip = (g) => { for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k); return g; };
const merge = (list) => mergeGeometries(list.map(strip));

// three body styles: a sedan, an SUV and a Cairo microbus. All about 4.5 x 1.9 m so the physics is shared.
const SPEC = {
  sedan: { body: [[-2.15, 0.32], [2.1, 0.32], [2.3, 0.36, 2.28, 0.62], [2.15, 0.86], [1.15, 0.98], [-1.7, 1.0], [-2.22, 0.98, -2.24, 0.7], [-2.15, 0.32]], roof: [[-0.98, 1.43], [0.38, 1.41], [0.36, 1.48], [-0.98, 1.5]], glass: [[-1.55, 0.96], [1.12, 0.96], [0.36, 1.44], [-0.97, 1.46]], roofY: 1.5, pillarX: -0.3, wheel: 0.36 },
  suv: { body: [[-2.2, 0.42], [2.15, 0.42], [2.32, 0.48, 2.3, 0.8], [2.2, 1.05], [1.35, 1.12], [-2.15, 1.14], [-2.28, 1.1, -2.28, 0.8], [-2.2, 0.42]], roof: [[-2.1, 1.78], [0.62, 1.76], [0.6, 1.84], [-2.1, 1.86]], glass: [[-2.12, 1.1], [1.3, 1.1], [0.62, 1.78], [-2.1, 1.8]], roofY: 1.86, pillarX: -0.55, wheel: 0.42 },
  sport: { body: [[-2.2, 0.28], [2.15, 0.28], [2.38, 0.32, 2.35, 0.5], [2.2, 0.7], [1.2, 0.82], [-1.8, 0.86], [-2.25, 0.84, -2.26, 0.6], [-2.2, 0.28]], roof: [[-1.1, 1.18], [0.1, 1.17], [0.08, 1.22], [-1.1, 1.24]], glass: [[-1.75, 0.82], [1.15, 0.8], [0.1, 1.18], [-1.1, 1.22]], roofY: 1.24, pillarX: -0.5, wheel: 0.37 },
  van: { body: [[-2.25, 0.4], [2.2, 0.4], [2.36, 0.46, 2.34, 0.8], [2.3, 1.15], [-2.25, 1.15], [-2.3, 1.1, -2.3, 0.8], [-2.25, 0.4]], roof: [[-2.25, 2.02], [1.55, 2.02], [1.98, 1.95], [2.02, 2.0], [-2.25, 2.1]], glass: [[-2.22, 1.15], [2.28, 1.15], [1.85, 1.98], [-2.22, 2.0]], roofY: 2.1, pillarX: 0.9, wheel: 0.4 },
};
const plateTex = canvasTex(128, 40, (g) => { g.fillStyle = '#f4f4f0'; g.fillRect(0, 0, 128, 40); g.fillStyle = '#3a6fd0'; g.fillRect(0, 0, 128, 10); g.fillStyle = '#111'; g.font = '900 22px Tahoma'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('٤٧٣ ن ه س', 64, 26); g.strokeStyle = '#111'; g.lineWidth = 3; g.strokeRect(1, 1, 126, 38); });
function buildCG(sp) {
  const body = shapeGeo(sp.body, 1.76, 0.08);
  const roof = shapeGeo(sp.roof, 1.62, 0.03);
  const pillar = box(0.1, 0.5, 1.66, sp.pillarX, sp.roofY - 0.3, 0);
  const bodyTop = sp.body.reduce((m, p) => Math.max(m, p[p.length - 1]), 0);
  const mirrors = merge([box(0.12, 0.1, 0.2, 1.0, bodyTop + 0.08, 1.0), box(0.12, 0.1, 0.2, 1.0, bodyTop + 0.08, -1.0)]);
  const glass = shapeGeo(sp.glass, 1.58, 0.04);
  const w = sp.wheel;
  const seams = [];
  for (const sz of [1, -1]) for (const x of sp === SPEC.van ? [1.3, -0.2] : [0.95, -0.45]) seams.push(box(0.03, bodyTop - 0.5, 0.02, x, 0.25 + bodyTop / 2, sz * 0.97));
  const dark = merge([box(0.18, 0.24, 1.9, 2.3, w + 0.08, 0), box(0.18, 0.24, 1.9, -2.29, w + 0.08, 0), box(0.06, 0.2, 1.1, 2.35, w + 0.28, 0), ...seams,
    box(4.2, 0.12, 1.84, 0, w - 0.04, 0)]);
  const tires = [], rims = [];
  for (const [x, z] of [[1.38, 0.84], [-1.38, 0.84], [1.38, -0.84], [-1.38, -0.84]]) {
    const t = new THREE.CylinderGeometry(w, w, 0.26, 20).toNonIndexed(); t.rotateX(Math.PI / 2); t.translate(x, w, z); tires.push(t);
    const r = new THREE.CylinderGeometry(w * 0.62, w * 0.62, 0.27, 10).toNonIndexed(); r.rotateX(Math.PI / 2); r.translate(x, w, z); rims.push(r);
    const hub = new THREE.CylinderGeometry(w * 0.2, w * 0.2, 0.29, 8).toNonIndexed(); hub.rotateX(Math.PI / 2); hub.translate(x, w, z); rims.push(hub);
  }
  const hy = w + 0.32;
  const head = merge([box(0.06, 0.14, 0.36, 2.3, hy, 0.62), box(0.06, 0.14, 0.36, 2.3, hy, -0.62)]);
  const tail = merge([box(0.06, 0.16, 0.34, -2.28, hy + 0.04, 0.66), box(0.06, 0.16, 0.34, -2.28, hy + 0.04, -0.66)]);
  const plates = merge([box(0.03, 0.17, 0.52, 2.4, w + 0.12, 0), box(0.03, 0.17, 0.52, -2.4, w + 0.18, 0)]);
  const stripe = box(3.9, 0.12, 1.95, 0.05, bodyTop - 0.28, 0);
  const ry = sp.roofY;
  const bar = box(0.3, 0.12, 1.0, sp.pillarX, ry + 0.06, 0);
  const lightL = box(0.28, 0.12, 0.42, sp.pillarX, ry + 0.14, 0.27), lightR = box(0.28, 0.12, 0.42, sp.pillarX, ry + 0.14, -0.27);
  const taxiSign = box(0.5, 0.18, 0.2, sp.pillarX, ry + 0.1, 0);
  return { shell: merge([body, roof, pillar, mirrors]), glass, dark: merge([dark, ...tires]), rims: merge(rims), head, tail, plates, stripe, bar, lightL, lightR, taxiSign, side: bodyTop - 0.28 };
}
const CGS = { sedan: buildCG(SPEC.sedan), suv: buildCG(SPEC.suv), van: buildCG(SPEC.van), sport: buildCG(SPEC.sport) };
const MAT = {
  glass: new THREE.MeshPhysicalMaterial({ color: 0x0e141c, metalness: 0.9, roughness: 0.06, envMapIntensity: 1.6 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.85 }),
  rim: new THREE.MeshStandardMaterial({ color: 0xb8bcc4, metalness: 1, roughness: 0.25 }),
  head: new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff4d6).multiplyScalar(3) }),
  tail: new THREE.MeshBasicMaterial({ color: 0x9a1010 }),
  tailOn: new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff2020).multiplyScalar(3) }),
  red: new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff1a2a).multiplyScalar(5) }), blue: new THREE.MeshBasicMaterial({ color: new THREE.Color(0x1a55ff).multiplyScalar(5) }), off: new THREE.MeshBasicMaterial({ color: 0x331a1a }),
  coneTex: glowTex,
};
const paint = new Map();
function paintMat(c) {
  if (!paint.has(c)) paint.set(c, new THREE.MeshPhysicalMaterial({ color: c, metalness: 0.55, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.07, envMapIntensity: 1.3 }));
  return paint.get(c);
}
const policeTex = canvasTex(256, 64, (g) => { g.fillStyle = '#1d3f8f'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#fff'; g.font = '900 40px Cairo, Tahoma'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText('شرطة', 128, 34); });

const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.5 });
export function makeCarModel(kind, color, body) {
  if (hasProps('car1')) return makeKitCar(kind, color, body);
  const g = new THREE.Group();
  const CG = CGS[kind === 'police' || kind === 'taxi' ? 'sedan' : body || pick(['sedan', 'sedan', 'suv', 'van'])];
  const add = (geo, m, sh = false) => { const x = new THREE.Mesh(geo, m); x.castShadow = sh; g.add(x); return x; };
  add(CG.shell, paintMat(color), true); add(CG.glass, MAT.glass); add(CG.dark, MAT.dark, true); add(CG.rims, MAT.rim);
  add(CG.head, MAT.head); add(CG.plates, plateMat);
  const tail = add(CG.tail, MAT.tail);
  const parts = { tail };
  if (kind === 'taxi') { add(CG.stripe, mat('#111111', { roughness: 0.5 })); add(CG.taxiSign, new THREE.MeshBasicMaterial({ color: 0xffe9a8 })); }
  if (kind === 'police') {
    add(CG.stripe, paintMat('#1d3f8f')); add(CG.bar, MAT.dark);
    parts.lL = add(CG.lightL, MAT.red); parts.lR = add(CG.lightR, MAT.blue);
    for (const s of [1, -1]) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.35), new THREE.MeshBasicMaterial({ map: policeTex, toneMapped: false, color: 0xcccccc })); pl.position.set(-0.3, CG.side, s * 0.99); pl.rotation.y = s > 0 ? 0 : Math.PI; g.add(pl); }
  }
  // headlight glow on the road (night)
  const cone = new THREE.Mesh(new THREE.PlaneGeometry(9, 5), new THREE.MeshBasicMaterial({ map: glowTex, color: 0xfff0c8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  cone.rotation.x = -Math.PI / 2; cone.position.set(6.2, 0.06, 0); g.add(cone); parts.cone = cone;
  g.userData.parts = parts;
  return g;
}

// the packed car models (assets/props): front at +x, wheels that roll and steer
const KIT_FOR = { suv: ['car5'], van: ['car2'], sport: ['car3'], sedan: ['car3', 'car4'] };
function makeKitCar(kind, color, body) {
  const k = kind === 'police' ? 'cop' : kind === 'taxi' ? 'taxi' : pick(KIT_FOR[body] || ['car1', 'car2', 'car3', 'car3', 'car4', 'car4', 'car5', 'car5']);
  const cp = carProp(k, kind === 'car' ? color : null);
  const g = new THREE.Group(); g.add(cp.g);
  const add = (geo, m) => { const x = new THREE.Mesh(geo, m); g.add(x); return x; };
  const L = cp.L / 2, hy = Math.min(0.9, cp.H * 0.5), wz = cp.W / 2 - 0.32;
  const parts = { wheels: cp.wheels, front: cp.front, wr: cp.r };
  parts.tail = add(merge([box(0.04, 0.12, 0.3, -L + 0.03, hy, wz), box(0.04, 0.12, 0.3, -L + 0.03, hy, -wz)]), MAT.tail);
  if (kind === 'police') {
    const ry = cp.H - 0.05;
    parts.lL = add(box(0.22, 0.09, 0.36, -0.05, ry, 0.26), MAT.red); parts.lR = add(box(0.22, 0.09, 0.36, -0.05, ry, -0.26), MAT.blue);
    for (const s of [1, -1]) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.3), new THREE.MeshBasicMaterial({ map: policeTex, toneMapped: false, color: 0xcccccc })); pl.position.set(-0.35, 0.72, s * (cp.W / 2 + 0.01)); pl.rotation.y = s > 0 ? 0 : Math.PI; g.add(pl); }
  }
  const cone = new THREE.Mesh(new THREE.PlaneGeometry(9, 5), new THREE.MeshBasicMaterial({ map: glowTex, color: 0xfff0c8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  cone.rotation.x = -Math.PI / 2; cone.position.set(6.2, 0.06, 0); g.add(cone); parts.cone = cone;
  g.userData.parts = parts;
  return g;
}

// ---------------------------------------------------------------- car objects
const COLORS = ['#b8282c', '#1f4f9c', '#e6e6e6', '#202226', '#7b8088', '#c9962f', '#2f6b4a', '#5a2f6b', '#d8d3c2'];
function newCar(kind, x, z, h, color, body) {
  const model = kind === 'police' ? 'police' : color === 'taxi' ? 'taxi' : 'car';
  const c = color === 'taxi' ? '#f3f3ef' : kind === 'police' ? '#f3f3f3' : color || pick(COLORS);
  const g = makeCarModel(model, c, body);
  G.scene.add(g);
  const car = { g, kind, model, col: c, body, x, z, h, vx: 0, vz: 0, fwd: 0, steer: 0, slip: 0, hp: 100, locked: R() < 0.6, alarm: R() < 0.35, max: kind === 'police' ? 30 : 27, acc: kind === 'police' ? 15 : 12, wait: 0, honkT: 0, stuckT: 0, revT: 0, crew: kind === 'police' ? 2 : 0, deployed: false, smokeT: 0, braking: false };
  place(car);
  G.cars.push(car);
  return car;
}
// your own car: unlocked, no alarm, tougher, faster; it waits for you in the HQ garage
const MYSPEC = { sedan: [30, 14, 160], suv: [31, 15, 220], sport: [37, 17, 170] };
export function spawnOwnedCar(def, x, z, h) {
  const c = newCar('parked', x, z, h, def.color, def.body);
  const [mx, ac, hp] = MYSPEC[def.body] || MYSPEC.sedan;
  Object.assign(c, { mine: true, locked: false, alarm: false, max: mx, acc: ac, hp, hpMax: hp });
  return c;
}
export function removeOwnedCar(c) { removeCar(c); }
export function place(c) {
  const pp = c.g.userData.parts;
  if (pp && pp.wheels) { // roll the wheels by the distance moved, steer the front ones
    const d = (c.x - c.g.position.x) * Math.cos(c.h) + (c.z - c.g.position.z) * Math.sin(c.h);
    if (Math.abs(d) < 5) for (const w of pp.wheels) w.rotation.z -= d / pp.wr;
    const st = -(c.steer || 0) * 0.5; for (const w of pp.front) w.rotation.y = st;
  }
  c.g.position.set(c.x, 0, c.z);
  if (c.kind === 'player') { c.g.rotation.order = 'YXZ'; c.g.rotation.set(c.roll || 0, -c.h, c.pitch || 0); }
  else c.g.rotation.set(0, -c.h, 0);
}
const LANE = 2.8, PARK = ROAD / 2 - 1.25;
function spawnTraffic(far = false) {
  for (let tries = 0; tries < 20; tries++) {
    const axis = R() < 0.5 ? 'x' : 'z', dir = R() < 0.5 ? 1 : -1, road = ri(0, NB), c = roadC(road);
    const lane = axis === 'x' ? c + dir * LANE : c - dir * LANE;
    if (axis === 'x' && road === 4) continue; // the bridge road east is closed
    const s = far ? -dir * (HALF + 2) : rr(-HALF, HALF);
    const x = axis === 'x' ? s : lane, z = axis === 'x' ? lane : s;
    if (G.cars.some((o) => Math.hypot(o.x - x, o.z - z) < 9)) continue;
    const h = axis === 'x' ? (dir > 0 ? 0 : Math.PI) : dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    const car = newCar('traffic', x, z, h, R() < 0.35 ? 'taxi' : null);
    Object.assign(car, { axis, dir, lane, road, vmax: rr(8, 12), v: 0 });
    return car;
  }
  return null;
}
function spawnParked() {
  for (let tries = 0; tries < 30; tries++) {
    const axis = R() < 0.5 ? 'x' : 'z', road = ri(0, NB), c = roadC(road), side = R() < 0.5 ? 1 : -1;
    const blk = ri(0, NB - 1), s = -HALF + ROAD + blk * P + rr(5, BLOCK - 5);
    const lane = c + side * PARK;
    const x = axis === 'x' ? s : lane, z = axis === 'x' ? lane : s;
    if (Math.abs(x) > HALF - 3 || Math.abs(z) > HALF - 3) continue;
    if (G.cars.some((o) => Math.hypot(o.x - x, o.z - z) < 7)) continue;
    const h = axis === 'x' ? (side > 0 ? 0 : Math.PI) : side > 0 ? -Math.PI / 2 : Math.PI / 2;
    return newCar('parked', x, z, h, R() < 0.25 ? 'taxi' : null);
  }
  return null;
}
export function spawnCars() {
  for (let k = 0; k < 18; k++) spawnTraffic();
  for (let k = 0; k < 20; k++) spawnParked();
}
function removeCar(c) { G.scene.remove(c.g); const i = G.cars.indexOf(c); if (i >= 0) G.cars.splice(i, 1); }

// ---------------------------------------------------------------- physics
function drive(c, thr, st, hb, dt) {
  const fx = Math.cos(c.h), fz = Math.sin(c.h);
  let fwd = c.vx * fx + c.vz * fz;
  let latx = c.vx - fx * fwd, latz = c.vz - fz * fwd;
  c.braking = false;
  if (c.hp <= 0) thr = 0;
  const bo = c.boost ? 1 : 0, mx = c.max * (1 + 0.38 * bo), ac = c.acc * (1 + 1.1 * bo);
  if (thr > 0) { if (fwd < -0.5) { fwd = Math.min(0, fwd + 22 * thr * dt); c.braking = true; } else fwd += ac * thr * Math.max(0, 1 - fwd / mx) * dt; }
  else if (thr < 0) { if (fwd > 0.5) { fwd = Math.max(0, fwd + 26 * thr * dt); c.braking = true; } else fwd = Math.max(-9, fwd + 9 * thr * dt); }
  else fwd -= Math.sign(fwd) * Math.min(Math.abs(fwd), 2.5 * dt);
  if (hb) { fwd -= Math.sign(fwd) * Math.min(Math.abs(fwd), 9 * dt); c.braking = true; }
  // steering: quick at low speed, calmer at high speed, returns to centre faster than it turns in
  c.steer = lerp(c.steer, st, damp(Math.abs(st) > Math.abs(c.steer) ? 6 : 10, dt));
  const steerMax = 0.62 * (1 - Math.min(0.62, Math.abs(fwd) / 38)) * (hb ? 1.25 : 1);
  c.h += ((fwd * Math.tan(c.steer * steerMax)) / 2.7) * dt;
  // grip: the handbrake lets the back slide (drift); off the handbrake the grip comes back progressively
  c.grip = lerp(c.grip === undefined ? 8 : c.grip, hb ? 1.3 : 8, damp(hb ? 10 : 2.5, dt));
  const k = Math.exp(-c.grip * dt);
  latx *= k; latz *= k;
  c.vx = Math.cos(c.h) * fwd + latx; c.vz = Math.sin(c.h) * fwd + latz;
  c.x += c.vx * dt; c.z += c.vz * dt;
  c.fwd = fwd; c.slip = Math.hypot(latx, latz);
}
function wallHit(c) {
  const fx = Math.cos(c.h), fz = Math.sin(c.h);
  let impact = 0;
  for (const off of [1.25, -1.25]) {
    const p = { x: c.x + fx * off, z: c.z + fz * off }, ox = p.x, oz = p.z;
    const n = collide(p, 1.0);
    if (!n) continue;
    c.x += p.x - ox; c.z += p.z - oz;
    const nl = Math.hypot(n[0], n[1]) || 1, nx = n[0] / nl, nz = n[1] / nl, vn = c.vx * nx + c.vz * nz;
    if (vn < 0) { c.vx -= vn * nx * 1.35; c.vz -= vn * nz * 1.35; impact = Math.max(impact, -vn); }
  }
  return impact;
}
const circles = (c) => { const fx = Math.cos(c.h), fz = Math.sin(c.h); return [[c.x + fx * 1.25, c.z + fz * 1.25], [c.x - fx * 1.25, c.z - fz * 1.25]]; };
function carCar(a, b) {
  if (Math.abs(a.x - b.x) > 6 || Math.abs(a.z - b.z) > 6) return 0;
  let impact = 0;
  for (const p of circles(a)) for (const q of circles(b)) {
    const dx = p[0] - q[0], dz = p[1] - q[1], d = Math.hypot(dx, dz);
    if (d >= 2.0 || d < 1e-4) continue;
    const nx = dx / d, nz = dz / d, push = (2.0 - d) / 2;
    a.x += nx * push; a.z += nz * push; b.x -= nx * push; b.z -= nz * push;
    const rv = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
    if (rv < 0) { const j = -rv * 0.8; a.vx += nx * j; a.vz += nz * j; b.vx -= nx * j; b.vz -= nz * j; impact = Math.max(impact, -rv); }
  }
  if (impact > 0 && b.kind === 'traffic') toParked(b);
  if (impact > 0 && a.kind === 'traffic') toParked(a);
  return impact;
}
function toParked(c) { if (c.kind !== 'traffic') return; c.kind = 'parked'; c.locked = false; const fx = Math.cos(c.h), fz = Math.sin(c.h); c.vx += fx * c.v; c.vz += fz * c.v; ejectDriver(c, false); }

// ---------------------------------------------------------------- drivers that run away
const runners = [];
function ejectDriver(c, jacked) {
  const side = Math.sin(c.h), cs = Math.cos(c.h);
  const h = makeHuman({ shirt: pick(['#3d7fd9', '#e8e1d0', '#d94f3d', '#555']), pants: '#2b2b33', skin: pick(['#8d5a3b', '#b07a52', '#c99673']), shoes: '#222', hair: '#1b130d', shadow: false });
  const x = c.x - side * 1.6, z = c.z + cs * 1.6;
  h.g.position.set(x, 0, z); G.scene.add(h.g);
  if (jacked) knock(h, 1.2);
  runners.push({ h, t: 9, ax: x - c.x, az: z - c.z });
}
function updateRunners(dt) {
  for (const r of runners.slice()) {
    r.t -= dt;
    if (r.h.down > 0) { animHuman(r.h, 0, dt); continue; }
    const d = Math.hypot(r.ax, r.az) || 1, sp = 4.2;
    const p = r.h.g.position; p.x += (r.ax / d) * sp * dt; p.z += (r.az / d) * sp * dt;
    const o = { x: p.x, z: p.z }; if (collide(o, 0.4)) { const t = r.ax; r.ax = -r.az; r.az = t; } p.x = o.x; p.z = o.z;
    r.h.g.rotation.y = Math.atan2(r.ax, r.az);
    animHuman(r.h, sp, dt); pose(r.h, 'handsUp');
    if (r.t <= 0) { G.scene.remove(r.h.g); runners.splice(runners.indexOf(r), 1); }
  }
}

// ---------------------------------------------------------------- player car control
export const headSpot = new THREE.SpotLight(0xfff0d0, 0, 45, 0.5, 0.6, 1.4);
export const flashLight = new THREE.PointLight(0xff2a3a, 0, 16, 1.8);
export function setupCarLights(scene) { scene.add(headSpot); scene.add(headSpot.target); scene.add(flashLight); }

export function nearestCar(px, pz) {
  let best = null, bd = 3.4;
  for (const c of G.cars) {
    if (c.kind === 'police' && c.crew > 0) continue;
    const d = Math.hypot(c.x - px, c.z - pz);
    if (d < bd) { bd = d; best = c; }
  }
  return best;
}
export function enterCar(c) {
  const p = G.player, wasTraffic = c.kind === 'traffic';
  if (wasTraffic) {
    c.vx = Math.cos(c.h) * c.v; c.vz = Math.sin(c.h) * c.v;
    ejectDriver(c, true);
    G.hooks.crime(1, 'خطفت عربية من صاحبها!');
    G.save.stats.cars++; if (G.ev) { G.ev('car'); G.xp(15); }
  } else if (c.kind === 'police') { G.hooks.crime(2, 'سرقت عربية بوليس!'); }
  c.kind = 'player'; c.locked = false;
  p.car = c; p.h.g.visible = false;
  Snd.doorOpen(c.x, c.z); setTimeout(() => Snd.doorShut(c.x, c.z), 350);
  if (wasTraffic) spawnTraffic(true);
}
export function exitCar() {
  const p = G.player, c = p.car;
  if (!c) return;
  const sx = -Math.sin(c.h), sz = Math.cos(c.h);
  for (const s of [-1, 1, 0]) {
    const pt = s === 0 ? { x: c.x - Math.cos(c.h) * 3.4, z: c.z - Math.sin(c.h) * 3.4 } : { x: c.x + sx * 1.9 * s, z: c.z + sz * 1.9 * s };
    const o = { x: pt.x, z: pt.z };
    if (!collide(o, 0.4) || s === 0) { p.pos.set(o.x, 0, o.z); break; }
  }
  p.h.g.visible = true; p.car = null; c.kind = c.hp > 0 ? 'parked' : 'wreck';
  p.vel.set(0, 0, 0);
  Snd.doorShut(c.x, c.z); Snd.engineSet(false); Snd.screechSet(0);
  headSpot.intensity = 0;
}
// break into a locked parked car (hold the action button)
export function pickTick(c, dt) {
  const p = G.player;
  if (p.pickCar !== c) { p.pickCar = c; p.pickT = 0; }
  p.pickT += dt;
  if (Math.random() < dt * 9) Snd.lockpick(c.x, c.z);
  const need = 2.4 * (1 - 0.15 * G.save.up.tools);
  if (p.pickT >= need) {
    p.pickCar = null; p.pickT = 0; c.locked = false;
    if (c.alarm) { G.hooks.crime(1, 'إنذار العربية اشتغل!'); for (let i = 0; i < 6; i++) Snd.honk(c.x, c.z); }
    Snd.glass(c.x, c.z);
    G.save.stats.cars++; if (G.ev) { G.ev('car'); G.xp(15); }
    enterCar(c);
  }
  return p.pickT / need;
}

function updatePlayerCar(c, dt) {
  const I = G.input, K = I.keys;
  let thr = -I.jy, st = I.jx;
  if (G.save.drive === 'btn') { thr = I.gas ? 1 : I.brake ? -1 : 0; st = (I.right ? 1 : 0) - (I.left ? 1 : 0); }
  if (K.w || K.arrowup) thr = 1; if (K.s || K.arrowdown) thr = -1; if (K.a || K.arrowleft) st = -1; if (K.d || K.arrowright) st = 1;
  if (Math.abs(thr) < 0.15) thr = 0;
  const hb = I.sprint || K[' '] || K.shift;
  // nitro: hold for a burst, refills slowly
  const p = G.player; p.nitro = p.nitro === undefined ? 1 : p.nitro;
  c.boost = (I.nitro || K.n) && p.nitro > 0.02 && c.hp > 0 && c.fwd > 2;
  if (c.boost) { thr = 1; p.nitro = Math.max(0, p.nitro - dt / 3.2); c.nitroT = (c.nitroT || 0) - dt; if (c.nitroT <= 0) { c.nitroT = 0.04; G.hooks.flame(c); } }
  else p.nitro = Math.min(1, p.nitro + dt / 14);
  const f0 = c.fwd;
  drive(c, thr, st, hb, dt);
  // body lean: rolls in turns, dives under braking, squats under acceleration
  const acc = (c.fwd - f0) / Math.max(dt, 1e-3);
  c.roll = lerp(c.roll || 0, clamp(-c.steer * c.fwd * 0.0045 - (hb ? Math.sign(c.steer) * c.slip * 0.004 : 0), -0.09, 0.09), damp(6, dt));
  c.pitch = lerp(c.pitch || 0, clamp(-acc * 0.0035, -0.06, 0.06), damp(6, dt));
  const imp = wallHit(c);
  if (imp > 3) { Snd.crash(c.x, c.z, imp / 14); c.hp -= Math.max(0, imp - 5) * 0.9; G.hooks.shake(Math.min(1, imp / 15)); if (imp > 7) G.hooks.violation(1, 'تخريب'); }
  // the engine and the tyres
  const sp = Math.abs(c.fwd), gear = sp < 8 ? sp / 8 : sp < 16 ? (sp - 8) / 8 : sp < 24 ? (sp - 16) / 8 : (sp - 24) / 8;
  Snd.engineSet(c.hp > 0, 0.25 + gear * 0.75 + Math.min(1, sp / 30) * 0.4, Math.abs(thr));
  Snd.screechSet(c.slip > 3.2 || (hb && sp > 6) ? clamp(c.slip / 14, 0.04, 0.12) : 0);
  // pedestrians
  hitPeople(c);
  // arrest while sitting in a slow car
  if (G.wanted > 0) {
    const near = G.cops.some((k) => !k.dead && Math.hypot(k.h.g.position.x - c.x, k.h.g.position.z - c.z) < 3.2) || G.cars.some((o) => o.kind === 'police' && Math.hypot(o.x - c.x, o.z - c.z) < 5);
    if (near && sp < 2.5) { c.arrestT = (c.arrestT || 0) + dt; if (c.arrestT > 1.8) { c.arrestT = 0; G.hooks.busted(); } }
    else c.arrestT = 0;
  }
  if (c.hp <= 0 && !c.deadMsg) { c.deadMsg = true; G.hooks.toast('العربية باظت! انزل منها', 'bad'); }
}
function hitPeople(c) {
  const sp = Math.hypot(c.vx, c.vz);
  if (sp < 3) return;
  const pts = circles(c);
  const near = (x, z) => pts.some((q) => Math.hypot(q[0] - x, q[1] - z) < 1.5);
  for (const v of G.civs) {
    if (v.h.down > 0) continue;
    const gp = v.h.g.position;
    if (near(gp.x, gp.z)) {
      knock(v.h, 4); Snd.hit(gp.x, gp.z); v.flee = 8;
      if (c.kind === 'player') { G.hooks.violation(4, 'خبط مواطنين'); G.hooks.crime(1, 'خبطت حد بالعربية!'); }
    }
  }
  for (const k of G.cops) {
    if (k.dead || k.h.down > 0) continue;
    const gp = k.h.g.position;
    if (near(gp.x, gp.z)) {
      knock(k.h, 3); Snd.hit(gp.x, gp.z); hurtCop(k, sp * 5);
      if (c.kind === 'player') G.hooks.crime(Math.min(5, Math.max(2, G.wanted + 1)), 'خبطت عسكري!', true);
    }
  }
}

// ---------------------------------------------------------------- police cars
// police cars on the hunt: 1 car at 2-3 stars, 2 at 4-5. A new one only comes after a gap
const policeWanted = () => (G.wanted >= 2 && G.policeETA <= 0 ? (G.wanted >= 4 ? 2 : 1) : 0);
export function policeCarSees() {
  const p = G.player, f = G.hooks.mpFriend ? G.hooks.mpFriend() : null;
  const sees = (x, z) => G.cars.some((c) => c.kind === 'police' && c.crew > 0 && Math.hypot(c.x - x, c.z - z) < 40 && los(c.x, c.z, x, z));
  return (!p.hidden && sees(p.pos.x, p.pos.z)) || (!!f && !f.hidden && sees(f.pos.x, f.pos.z));
}
function spawnPoliceCar() {
  const p = G.player;
  for (let tries = 0; tries < 10; tries++) {
    const i = ri(0, NB), j = ri(0, NB), x = roadC(i), z = roadC(j), d = Math.hypot(x - p.pos.x, z - p.pos.z);
    if (d > 60 && d < 140 && !los(x, z, p.pos.x, p.pos.z) && !G.cars.some((o) => Math.hypot(o.x - x, o.z - z) < 8)) {
      const c = newCar('police', x, z, Math.atan2(p.pos.z - z, p.pos.x - x));
      c.locked = false; return c;
    }
  }
  return null;
}
function updatePoliceCar(c, dt) {
  // chase whichever of the team is closer (in a shared team game the teammate counts too)
  let p = G.player;
  const f = G.hooks.mpFriend ? G.hooks.mpFriend() : null;
  if (f && !f.hidden && !f.downed && (p.hidden || p.downed || Math.hypot(f.pos.x - c.x, f.pos.z - c.z) < Math.hypot(p.pos.x - c.x, p.pos.z - c.z))) p = { pos: f.pos, car: f.car ? { vx: f.vel.x, vz: f.vel.z } : null };
  const dx = p.pos.x - c.x, dz = p.pos.z - c.z, d = Math.hypot(dx, dz);
  let tx, tz, thr = 1;
  if (G.wanted === 0 || c.crew === 0) { drive(c, 0, 0, true, dt); return; }
  if (d < 40 && los(c.x, c.z, p.pos.x, p.pos.z)) { tx = p.pos.x + (p.car ? p.car.vx * 0.6 : 0); tz = p.pos.z + (p.car ? p.car.vz * 0.6 : 0); }
  else { const f = fieldDir(c.x, c.z, NAV.chase, 3); if (f) { tx = c.x + f[0] * 8; tz = c.z + f[1] * 8; } else { tx = G.lastKnown.x; tz = G.lastKnown.y; } }
  const want = Math.atan2(tz - c.z, tx - c.x), diff = angDiff(c.h, want);
  let st = clamp(diff * 2.2, -1, 1);
  if (Math.abs(diff) > 1.1) thr = Math.abs(c.fwd) > 12 ? -0.6 : 0.5;
  // on foot: stop next to the player and send the officers out
  if (!p.car && d < 14) { thr = c.fwd > 1 ? -1 : 0; if (!c.deployed && Math.abs(c.fwd) < 2) { c.deployed = true; for (let k = 0; k < c.crew; k++) { const o = spawnCop(c.x - Math.sin(c.h) * (k ? 1.8 : -1.8), c.z + Math.cos(c.h) * (k ? 1.8 : -1.8), 'chase'); o.fromCar = c; } c.crew = 0; } }
  // unstick by reversing
  if (c.revT > 0) { c.revT -= dt; thr = -1; st = -st; }
  else if (thr > 0 && Math.abs(c.fwd) < 1.2) { c.stuckT += dt; if (c.stuckT > 1.4) { c.stuckT = 0; c.revT = 1.1; } }
  else c.stuckT = 0;
  drive(c, thr, st, false, dt);
  const imp = wallHit(c); if (imp > 6) Snd.crash(c.x, c.z, imp / 20);
  hitPeople(c);
}

// ---------------------------------------------------------------- traffic
function updateTraffic(c, dt) {
  const p = G.player;
  let block = false;
  const fx = Math.cos(c.h), fz = Math.sin(c.h);
  const check = (x, z) => { const dx = x - c.x, dz = z - c.z, ahead = dx * fx + dz * fz, lat = Math.abs(dx * fz - dz * fx); return ahead > 1.5 && ahead < 9 && lat < 1.7; };
  const playing = G.state === 'play';
  const pBlock = playing && !p.car && check(p.pos.x, p.pos.z);
  if (pBlock) block = true;
  if (!block) for (const o of G.cars) { if (o !== c && check(o.x, o.z)) { block = true; break; } }
  if (!block) for (const k of G.civs) if (k.h.down <= 0 && check(k.h.g.position.x, k.h.g.position.z)) { block = true; break; }
  if (!block) for (const k of G.cops) if (!k.dead && check(k.h.g.position.x, k.h.g.position.z)) { block = true; break; }
  // traffic lights: stop at the line on red (and on amber if there is room)
  let red = false;
  if (!block && c.road >= 1 && c.road <= NB - 1) {
    const s0 = c.axis === 'x' ? c.x : c.z, u = (s0 + HALF - ROAD / 2) / P;
    const kn = c.dir > 0 ? Math.floor(u) + 1 : Math.ceil(u) - 1;
    const stop = roadC(kn) - c.dir * (ROAD / 2 + 1.4), dist = (stop - s0) * c.dir;
    if (dist > -0.5 && dist < 8) {
      const i = c.axis === 'x' ? kn : c.road, j = c.axis === 'x' ? c.road : kn;
      if (hasLight(i, j)) { const st = lightState(i, j, c.axis); if (st === 'r' || (st === 'y' && dist > 2.5)) { block = true; red = true; } }
    }
  }
  if (block) { c.wait += dt; if (c.wait > 3 && !pBlock && !red) block = false; if (pBlock && c.wait > 1.2 && c.honkT <= 0) { Snd.honk(c.x, c.z); c.honkT = 4; } }
  else c.wait = 0;
  c.honkT -= dt;
  c.v = lerp(c.v, block ? 0 : c.vmax, damp(block ? 6 : 1.5, dt));
  c.braking = block && c.v > 0.5;
  if (c.axis === 'x') c.x += c.dir * c.v * dt; else c.z += c.dir * c.v * dt;
  const s = c.axis === 'x' ? c.x : c.z;
  if (s > HALF + 3 || s < -HALF - 3) {
    // leave the map and come back from the other edge
    if (c.axis === 'x') c.x = -c.dir * (HALF + 2); else c.z = -c.dir * (HALF + 2);
  }
}

// ---------------------------------------------------------------- per-frame
export function updateCars(dt) {
  const p = G.player, playing = G.state === 'play';
  // police car population
  const guest = G.hooks.mpIsGuest && G.hooks.mpIsGuest(); // shared team game: the host's phone runs the police cars
  if (playing) {
    // every police car counts, also the ones whose crew already got out
    const pc = G.cars.filter((c) => c.kind === 'police').length;
    G.pcReinT = (G.pcReinT || 0) - dt;
    if (pc < policeWanted() && !guest && G.pcReinT <= 0) { if (spawnPoliceCar()) G.pcReinT = rr(20, 30); }
    for (const c of G.cars.filter((c) => c.kind === 'police')) {
      const d = Math.hypot(c.x - p.pos.x, c.z - p.pos.z);
      if ((G.wanted === 0 || c.crew === 0) && d > 70 && !los(c.x, c.z, p.pos.x, p.pos.z)) removeCar(c);
    }
    // wrecks and abandoned cars far away are cleaned up and replaced by parked ones
    for (const c of G.cars.filter((c) => (c.kind === 'wreck' || (c.kind === 'parked' && c.hp < 60)) && c !== p.car && !c.mine)) {
      if (Math.hypot(c.x - p.pos.x, c.z - p.pos.z) > 120) { removeCar(c); spawnParked(); }
    }
    const traffic = G.cars.filter((c) => c.kind === 'traffic').length;
    if (traffic < 13 && R() < dt) spawnTraffic(true);
  }
  for (const c of G.cars) {
    if (c.kind === 'traffic') updateTraffic(c, dt);
    else if (c.kind === 'player') { if (playing) updatePlayerCar(c, dt); }
    else if (c.kind === 'police') { if (playing && !guest) updatePoliceCar(c, dt); }
    else { if (Math.abs(c.vx) + Math.abs(c.vz) > 0.05) { drive(c, 0, 0, true, dt); wallHit(c); } }
  }
  // collisions between moving cars
  for (const a of G.cars) {
    if (a.kind !== 'player' && a.kind !== 'police') continue;
    for (const b of G.cars) {
      if (a === b) continue;
      const imp = carCar(a, b);
      if (imp > 3) { Snd.crash((a.x + b.x) / 2, (a.z + b.z) / 2, imp / 14); a.hp -= imp * (a.kind === 'player' ? 0.6 : 1.6); b.hp -= imp * (b.kind === 'player' ? 0.6 : 1.6); if (a.kind === 'player') G.hooks.shake(Math.min(1, imp / 14)); if ((a.kind === 'player' || b.kind === 'player') && imp > 5) G.hooks.violation(2, 'حوادث'); if (a.kind === 'player' && b.kind === 'police') G.hooks.crime(Math.max(2, G.wanted), 'خبطت عربية البوليس!', true); }
    }
  }
  // the player on foot is pushed by cars
  if (!p.car && !p.ride && playing) {
    for (const c of G.cars) {
      for (const q of circles(c)) {
        const dx = p.pos.x - q[0], dz = p.pos.z - q[1], d = Math.hypot(dx, dz);
        if (d < 1.4 && d > 1e-4) {
          p.pos.x = q[0] + (dx / d) * 1.4; p.pos.z = q[1] + (dz / d) * 1.4;
          const sp = Math.hypot(c.vx, c.vz) + (c.kind === 'traffic' ? c.v : 0);
          if (sp > 7 && p.hurtT <= 0) { G.hooks.damagePlayer(sp * 2.2, 'car'); knock(p.h, 1.2); }
        }
      }
    }
  }
  // visuals: position, lights, smoke
  const n = G.night, blink = Math.floor(G.time * 7) % 2;
  let nearestPolice = null, npd = 1e9;
  for (const c of G.cars) {
    if (c.kind !== 'traffic') { c.x = clamp(c.x, -HALF - 30, HALF + 30); c.z = clamp(c.z, FZ0 - 2, HALF + 30); }
    place(c);
    const parts = c.g.userData.parts;
    const lit = c.kind === 'traffic' || c.kind === 'player' || c.kind === 'police';
    parts.cone.material.opacity = lit ? n * 0.55 : 0;
    parts.tail.material = c.braking || (lit && n > 0.5) ? MAT.tailOn : MAT.tail;
    if (c.model === 'police') {
      const on = c.crew > 0 && G.wanted > 0 || c.kind === 'player';
      parts.lL.material = on && blink ? MAT.red : MAT.off; parts.lR.material = on && !blink ? MAT.blue : MAT.off;
      if (on && c.kind === 'police') { const d = Math.hypot(c.x - p.pos.x, c.z - p.pos.z); if (d < npd) { npd = d; nearestPolice = c; } }
    }
    if (c.hp < 35) { c.smokeT -= dt; if (c.smokeT <= 0) { c.smokeT = 0.12; G.hooks.smoke(c.x + Math.cos(c.h) * 1.8, 1.1, c.z + Math.sin(c.h) * 1.8, c.hp <= 0); } }
  }
  // flashing light from the nearest police car
  if (nearestPolice && npd < 60) { flashLight.position.set(nearestPolice.x, 2.2, nearestPolice.z); flashLight.color.set(blink ? 0xff2a3a : 0x2a5aff); flashLight.intensity = 30 * (0.4 + n); }
  else flashLight.intensity = 0;
  G.nearestPolice = nearestPolice;
  // the player's headlights light the road at night
  if (p.car) {
    const c = p.car, fx = Math.cos(c.h), fz = Math.sin(c.h);
    headSpot.position.set(c.x + fx * 2.2, 1.0, c.z + fz * 2.2); headSpot.target.position.set(c.x + fx * 14, 0, c.z + fz * 14);
    headSpot.intensity = n * 120;
  } else headSpot.intensity = 0;
  // traffic hum
  let tn = 1e9; for (const c of G.cars) if (c.kind === 'traffic' && c !== p.car) tn = Math.min(tn, Math.hypot(c.x - Snd.listener.x, c.z - Snd.listener.z));
  Snd.trafficSet(playing ? clamp(1 - tn / 35, 0, 1) * 0.25 : 0.05);
  updateRunners(dt);
}
