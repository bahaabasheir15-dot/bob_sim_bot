// People: player body, civilians, police on foot.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { G, R, rr, ri, pick, clamp, TAU, angLerp, damp, NB, HALF, ROAD, P, roadC, groundY, collide, los, NAV, GN, cellOf, bfs, fieldDir } from './core.js';
import { mat, canvasTex } from './world.js';
import { Snd } from './audio.js';

// ---------------------------------------------------------------- people: one skinned mesh per person
// Every body part is rigidly bound to one bone, so a whole person is a single draw call with real joints
// (hips, knees, shoulders, elbows, neck).
const lathe = (prof, seg = 12) => new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), seg);
// tapered limb with rounded ends, from y=0 down to y=-len
function limb(r1, r2, len, seg = 10) {
  const prof = [[0.001, r1 * 0.9], [r1 * 0.7, r1 * 0.6], [r1, 0], [((r1 + r2) / 2) * 1.04, -len * 0.45], [r2, -len], [r2 * 0.7, -len - r2 * 0.6], [0.001, -len - r2 * 0.9]];
  return lathe(prof.reverse(), seg);
}
const GEO = {
  head: new THREE.SphereGeometry(0.118, 18, 14),
  jaw: new THREE.SphereGeometry(0.095, 14, 10),
  nose: new THREE.ConeGeometry(0.022, 0.06, 6),
  ear: new THREE.SphereGeometry(0.03, 8, 6),
  eyeW: new THREE.SphereGeometry(0.019, 8, 6),
  eye: new THREE.SphereGeometry(0.011, 6, 4),
  hairCap: new THREE.SphereGeometry(0.126, 16, 10, 0, TAU, 0, Math.PI * 0.4),
  hairBack: new THREE.SphereGeometry(0.124, 14, 10, Math.PI * 0.6, Math.PI * 0.8, Math.PI * 0.3, Math.PI * 0.45),
  hairLong: new THREE.CapsuleGeometry(0.11, 0.26, 4, 10),
  scarf: new THREE.SphereGeometry(0.15, 14, 10),
  neck: new THREE.CylinderGeometry(0.048, 0.055, 0.12, 10),
  shoulder: new THREE.SphereGeometry(0.068, 10, 8),
  thigh: limb(0.088, 0.066, 0.42), shin: limb(0.064, 0.048, 0.4),
  upper: limb(0.058, 0.047, 0.27), fore: limb(0.046, 0.036, 0.24),
  hand: new THREE.SphereGeometry(0.045, 8, 6),
  shoe: new THREE.CapsuleGeometry(0.055, 0.17, 3, 8),
  capTop: new THREE.CylinderGeometry(0.13, 0.125, 0.085, 16),
  brim: new THREE.BoxGeometry(0.2, 0.018, 0.12),
  box: new THREE.BoxGeometry(1, 1, 1),
  sph: new THREE.SphereGeometry(1, 10, 8),
  mask: new THREE.SphereGeometry(0.128, 16, 12),
};
GEO.nose.rotateX(Math.PI / 2 + 0.35); GEO.shoe.rotateX(Math.PI / 2);
// torso profiles (radius, height) for men and women
const TORSO_M = lathe([[0.001, 0.9], [0.14, 0.92], [0.155, 1.0], [0.148, 1.12], [0.165, 1.28], [0.18, 1.4], [0.17, 1.47], [0.11, 1.52], [0.05, 1.54], [0.001, 1.545]], 14);
const TORSO_F = lathe([[0.001, 0.9], [0.15, 0.92], [0.162, 0.98], [0.122, 1.12], [0.15, 1.27], [0.152, 1.36], [0.14, 1.45], [0.1, 1.5], [0.045, 1.52], [0.001, 1.525]], 14);
const PELVIS = lathe([[0.001, 0.8], [0.12, 0.82], [0.155, 0.9], [0.15, 0.98], [0.001, 1.0]], 14);
const ROBE = lathe([[0.3, 0.08], [0.32, 0.1], [0.27, 0.5], [0.2, 1.0], [0.19, 1.3], [0.15, 1.45]], 16);
const SKIRT = lathe([[0.26, 0.42], [0.27, 0.45], [0.2, 0.8], [0.16, 1.0]], 16);
const JACKET = lathe([[0.16, 0.92], [0.17, 1.0], [0.162, 1.12], [0.178, 1.28], [0.192, 1.4], [0.18, 1.47], [0.12, 1.52], [0.06, 1.545]], 14);

const humanMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 });
// bones: 0 hips, 1 spine, 2 head, 3/4 thigh L/R, 5/6 shin L/R, 7/8 upper arm L/R, 9/10 forearm L/R
const BONES = [
  [-1, 0, 0.95, 0], [0, 0, 0.2, 0], [1, 0, 0.42, 0],
  [0, -0.1, 0, 0], [0, 0.1, 0, 0], [3, 0, -0.44, 0], [4, 0, -0.44, 0],
  [1, -0.21, 0.32, 0], [1, 0.21, 0.32, 0], [7, 0, -0.29, 0], [8, 0, -0.29, 0],
];
function partGeo([geo, c, bone, x, y, z, sx = 1, sy = 1, sz = 1, ry = 0]) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  g.scale(sx, sy, sz); if (ry) g.rotateY(ry); g.translate(x, y, z);
  const n = g.attributes.position.count, cl = new THREE.Color(c), col = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { col[i * 3] = cl.r; col[i * 3 + 1] = cl.g; col[i * 3 + 2] = cl.b; si[i * 4] = bone; sw[i * 4] = 1; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  return g;
}
export function makeHuman(o) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const F = !!o.female, sk = o.skin, top = o.shirt, sl = o.sleeve || o.shirt, pa = o.pants;
  const hx = F ? 0.088 : 0.1, shx = F ? 0.185 : 0.21;
  const P = [];
  // torso, hips, neck (bone 1 spine / 0 hips)
  P.push([F ? TORSO_F : TORSO_M, top, 1, 0, 0, 0, F ? 1.08 : 1.15, 1, 0.72]);
  if (o.jacket) { P.push([JACKET, o.jacket, 1, 0, 0, 0, 1.17, 1, 0.76]); P.push([GEO.box, top, 1, 0, 1.3, 0.125, 0.07, 0.36, 0.02]); }
  P.push([PELVIS, pa, 0, 0, 0, 0, F ? 1.12 : 1.1, 1, 0.78]);
  if (o.belt) P.push([GEO.box, o.belt, 0, 0, 0.99, 0, 0.36, 0.06, 0.25]);
  P.push([GEO.neck, sk, 1, 0, 1.56, 0]);
  for (const s of [-1, 1]) P.push([GEO.shoulder, o.jacket || sl, 1, s * (shx - 0.012), 1.455, 0, 0.95, 0.85, 0.95]);
  // head (bone 2)
  const HY = 1.715;
  P.push([GEO.head, sk, 2, 0, HY, 0, 0.9, 1.08, 1]);
  P.push([GEO.jaw, sk, 2, 0, HY - 0.055, 0.018, 0.82, 0.8, 0.95]);
  P.push([GEO.nose, o.skinD || sk, 2, 0, HY - 0.005, 0.113]);
  for (const s of [-1, 1]) {
    P.push([GEO.ear, sk, 2, s * 0.105, HY, -0.005, 0.5, 1, 0.8]);
    P.push([GEO.eyeW, '#f2eee6', 2, s * 0.04, HY + 0.025, 0.093]);
    P.push([GEO.eye, '#20140c', 2, s * 0.04, HY + 0.025, 0.108]);
    P.push([GEO.box, o.hair || '#2a1d14', 2, s * 0.042, HY + 0.058, 0.1, 0.05, 0.012, 0.015, -s * 0.12]);
  }
  P.push([GEO.box, F ? '#a8434d' : '#6b3e33', 2, 0, HY - 0.07, 0.098, 0.05, 0.012, 0.012]);
  if (o.beard) P.push([GEO.jaw, o.beard, 2, 0, HY - 0.07, 0.03, 0.86, 0.72, 0.92]);
  if (o.mustache) P.push([GEO.box, o.mustache, 2, 0, HY - 0.045, 0.105, 0.075, 0.018, 0.02]);
  if (o.hair && !o.scarf) { P.push([GEO.hairCap, o.hair, 2, 0, HY + 0.03, -0.012, 0.95, 1, 1.02]); P.push([GEO.hairBack, o.hair, 2, 0, HY + 0.005, -0.004, 0.96, 1.05, 1.02]); }
  if (o.longHair) P.push([GEO.hairLong, o.hair, 2, 0, HY - 0.12, -0.075, 1.15, 1, 0.55]);
  if (o.scarf) { P.push([GEO.scarf, o.scarf, 2, 0, HY + 0.005, -0.02, 0.88, 1.1, 0.92]); P.push([GEO.scarf, o.scarf, 1, 0, 1.5, -0.01, 1.25, 0.5, 0.9]); }
  if (o.cap) { P.push([GEO.capTop, o.cap, 2, 0, HY + 0.11, 0]); P.push([GEO.brim, o.cap, 2, 0, HY + 0.08, 0.13]); if (o.badge) P.push([GEO.box, o.badge, 2, 0, HY + 0.12, 0.128, 0.04, 0.035, 0.01]); }
  if (o.kufi) P.push([GEO.hairCap, o.kufi, 2, 0, HY + 0.045, -0.008, 0.98, 0.85, 1.02]);
  if (o.glasses) for (const s of [-1, 1]) P.push([GEO.box, '#0b0b0e', 2, s * 0.042, HY + 0.025, 0.112, 0.05, 0.03, 0.01]);
  if (o.earrings) for (const s of [-1, 1]) P.push([GEO.sph, o.earrings, 2, s * 0.108, HY - 0.04, 0, 0.012, 0.018, 0.012]);
  if (o.necklace) P.push([GEO.box, o.necklace, 1, 0, 1.47, 0.1, 0.12, 0.012, 0.02]);
  if (o.robe) P.push([ROBE, o.robe, 1, 0, 0, 0, 1, 1, 0.82]);
  if (o.skirt) P.push([SKIRT, o.skirt, 0, 0, 0, 0, 1, 1, 0.85]);
  // legs: thigh on 3/4, shin + shoe on 5/6
  for (const [s, t, k] of [[-1, 3, 5], [1, 4, 6]]) {
    P.push([GEO.thigh, pa, t, s * hx, 0.95, 0]);
    P.push([GEO.shin, o.socks || pa, k, s * hx, 0.51, 0]);
    P.push([GEO.shoe, o.shoes, k, s * hx, 0.06, 0.05, 1, 0.8, 1]);
  }
  // arms: upper on 7/8, forearm + hand on 9/10
  for (const [s, u, f] of [[-1, 7, 9], [1, 8, 10]]) {
    P.push([GEO.upper, o.jacket || sl, u, s * shx, 1.47, 0]);
    P.push([GEO.fore, o.shortSleeve ? sk : o.jacket || sl, f, s * shx, 1.18, 0]);
    P.push([GEO.hand, sk, f, s * shx, 0.89, 0.005, 0.85, 1.3, 0.65]);
  }
  const geo = mergeGeometries(P.map(partGeo));
  const mesh = new THREE.SkinnedMesh(geo, humanMat);
  mesh.castShadow = o.shadow !== false; mesh.frustumCulled = false;
  const bones = BONES.map(() => new THREE.Bone());
  BONES.forEach(([par, x, y, z], i) => {
    bones[i].position.set(i === 3 || i === 4 ? x * (hx / 0.1) : i === 7 || i === 8 ? x * (shx / 0.21) : x, y, z);
    if (par >= 0) bones[par].add(bones[i]);
  });
  mesh.add(bones[0]); bones[0].updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones));
  body.add(mesh);
  return { g, body, mesh, bones, spine: bones[1], head: bones[2], legL: bones[3], legR: bones[4], kneeL: bones[5], kneeR: bones[6], armL: bones[7], armR: bones[8], elbowL: bones[9], elbowR: bones[10], phase: R() * TAU, robe: !!(o.robe || o.skirt), down: 0, stepT: 0 };
}
// attach an object to the hand (objects are modelled relative to the shoulder, hand ~0.62 below it)
export function holdInHand(h, obj, left = false) { (left ? h.elbowL : h.elbowR).add(obj); obj.position.y += 0.4; }
export function animHuman(h, speed, dt, aim = false) {
  if (h.down > 0) {
    h.down -= dt;
    h.body.rotation.x = Math.max(-Math.PI / 2, h.body.rotation.x - dt * 8);
    h.body.position.y = Math.max(0.18, h.body.position.y - dt * 2);
    h.kneeL.rotation.x = h.kneeR.rotation.x = 0.3;
    return;
  }
  if (h.body.rotation.x !== 0) { h.body.rotation.x = Math.min(0, h.body.rotation.x + dt * 4); h.body.position.y = 0; }
  h.phase += dt * (2.2 + speed * 1.55);
  const run = Math.min(1, Math.max(0, (speed - 3) / 3));
  const a = Math.min(1, speed / 3) * (h.robe ? 0.45 : 0.75 + run * 0.2);
  const sn = Math.sin(h.phase), cs = Math.cos(h.phase), s = sn * a;
  h.legL.rotation.x = s; h.legR.rotation.x = -s;
  h.kneeL.rotation.x = a * (0.25 + run * 0.9) * Math.max(0, -cs) + 0.05;
  h.kneeR.rotation.x = a * (0.25 + run * 0.9) * Math.max(0, cs) + 0.05;
  h.armL.rotation.x = -s * 0.85; h.armL.rotation.z = -0.06;
  h.elbowL.rotation.x = -0.15 - a * (0.35 + run * 0.9);
  if (aim) { h.armR.rotation.x = lerpA(h.armR.rotation.x, -Math.PI / 2, damp(18, dt)); h.elbowR.rotation.x = lerpA(h.elbowR.rotation.x, 0, damp(18, dt)); }
  else { h.armR.rotation.x = s * 0.85; h.elbowR.rotation.x = -0.15 - a * (0.35 + run * 0.9); }
  h.armR.rotation.z = 0.06;
  h.spine.rotation.y = -s * 0.18; h.spine.rotation.x = run * 0.12;
  h.head.rotation.y = s * 0.12;
  h.body.position.y = Math.abs(cs) * 0.045 * Math.min(1, speed / 3);
  if (speed < 0.3) { const br = Math.sin(G.time * 1.6 + h.phase) * 0.015; h.spine.rotation.x = br; h.armL.rotation.x *= 0.9; }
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
  const h = makeHuman({ shirt: '#e9e4da', jacket: '#20232c', pants: '#2b4a7a', skin: '#b07a52', skinD: '#9c6a46', hair: '#1b130d', shoes: '#f2f2f2', beard: '#1b130d' });
  const mk = new THREE.Group(); h.head.add(mk);
  const m = new THREE.Mesh(GEO.mask, mat('#0e0e12', { roughness: 0.9 })); m.position.set(0, 0.15, 0.005); m.scale.set(0.95, 1.12, 1.05); mk.add(m);
  const slit = new THREE.Mesh(GEO.box, mat('#c8946c')); slit.scale.set(0.17, 0.04, 0.04); slit.position.set(0, 0.17, 0.11); mk.add(slit);
  mk.visible = false;
  const bag = new THREE.Mesh(GEO.box, mat('#5b3a22', { roughness: 0.9 })); bag.scale.set(0.4, 0.42, 0.2); bag.position.set(0, 0.12, -0.24); bag.castShadow = true; bag.visible = false; h.spine.add(bag);
  const hood = new THREE.Mesh(GEO.scarf, mat('#20232c')); hood.position.set(0, 0.33, -0.1); hood.scale.set(0.95, 0.55, 0.8); h.spine.add(hood);
  const guns = {};
  for (const k of ['pistol', 'shotgun', 'smg']) { guns[k] = makeGun(k); holdInHand(h, guns[k]); }
  G.scene.add(h.g);
  G.player = {
    h, mask: mk, bag, guns, pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, masked: false, loot: 0, stamina: 100,
    sprinting: false, robT: 0, robTarget: null, alarmTick: 0, hp: 100, hurtT: 0, weapon: null, car: null, aimT: 0, fireCd: 0, pickT: 0, pickCar: null, hidden: null,
  };
  return G.player;
}

// ---------------------------------------------------------------- civilians
const SKIN = ['#8d5a3b', '#b07a52', '#c99673', '#6e4630', '#d4a582'];
export function spawnCivs(n) {
  for (let k = 0; k < n; k++) {
    const type = R();
    const o = { skin: pick(SKIN), shoes: pick(['#3a2e26', '#1c1c1c', '#6b4a2e']), shadow: false };
    const grey = R() < 0.3;
    if (type < 0.28) Object.assign(o, { shirt: pick(['#f2ece0', '#7fa6c8', '#9a7a55', '#d8d2c4']), robe: pick(['#f2ece0', '#7fa6c8', '#9a7a55', '#4a5a72', '#b8c4c8']), pants: '#5a5146', kufi: R() < 0.5 ? '#f7f4ea' : null, hair: grey ? '#9a958c' : '#2a2018', mustache: grey ? '#b5afa5' : '#2a2018', beard: R() < 0.3 ? (grey ? '#c8c2b8' : '#2a2018') : null });
    else if (type < 0.52) Object.assign(o, { female: true, shirt: pick(['#9a4a72', '#2f6f93', '#b8783c', '#5a5a8a', '#3f8a6a']), robe: pick(['#2a2840', '#5a466e', '#2f5a52', '#7a2f45', '#1f3a5a']), pants: '#262434', scarf: pick(['#e0607d', '#f2c04a', '#4a8fd0', '#f7f0e2', '#7a4d8e', '#2fa38a']) });
    else if (type < 0.66) Object.assign(o, { female: true, shirt: pick(['#ffffff', '#f08080', '#7fd0ff', '#ffd166']), skirt: pick(['#2b3f66', '#7a2f45', '#3a3a3a']), pants: '#d9b8a0', socks: '#c9a088', hair: pick(['#1b130d', '#4a2a18']), longHair: true, shortSleeve: true });
    else Object.assign(o, { shirt: pick(['#e85a48', '#3d8ae8', '#f2d050', '#ffffff', '#4fc07f', '#f08a3f', '#8a5ae0']), jacket: R() < 0.3 ? pick(['#2a2a30', '#5a4632', '#2f4a6a']) : null, pants: pick(['#2b4a7a', '#3a3a3a', '#7a6650', '#d8cfb8']), hair: '#1b130d', shortSleeve: R() < 0.5, mustache: R() < 0.3 ? '#1b130d' : null });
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
  const h = makeHuman({ shirt: '#f4f4f0', pants: '#1c1f2c', skin: pick(SKIN), shoes: '#111', cap: '#14161f', badge: '#e8c14a', belt: '#14161f', mustache: R() < 0.6 ? '#1b130d' : null, hair: '#1b130d', glasses: R() < 0.25 });
  const l = new THREE.Mesh(GEO.box, lightBlue); l.scale.set(0.08, 0.06, 0.08); l.position.set(0.17, 0.3, 0.06); h.spine.add(l);
  const gun = makeGun('pistol'); holdInHand(h, gun);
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
  if (G.player.hidden) return false;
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
  // reinforcements are on their way: nobody new spawns until they "arrive"
  if (G.policeETA > 0 && G.wanted > 0) {
    G.policeETA -= dt;
    if (G.policeETA <= 0) { G.policeETA = 0; for (const c of G.cops) if (!c.dead && c.state !== 'chase') c.state = 'chase'; G.hooks.toast('البوليس وصل!', 'bad'); Snd.alert(); }
  }
  if (G.policeETA > 0 && G.wanted > 0) { /* wait */ }
  else if (alive.length < desiredCops()) {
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
    if (c.see && G.wanted > 0 && c.state !== 'chase') c.state = 'chase';
  }
  const suspicious = p.masked || (p.weapon && p.aimT > 0);
  if (G.wanted === 0 && suspicious && anySee && !p.car) { G.lastKnown.set(p.pos.x, p.pos.z); G.hooks.setWanted(p.weapon && p.aimT > 0 ? 2 : 1, p.weapon && p.aimT > 0 ? 'البوليس شافك شايل سلاح!' : 'البوليس شافك بالقناع!'); }
  if (G.wanted > 0) {
    if (anySee || G.hooks.carSees()) { G.seenT = 0; G.lastKnown.set(p.pos.x, p.pos.z); }
    else if (G.policeETA <= 0 || G.cops.some((c) => !c.dead && c.state === 'chase')) {
      G.seenT += dt * (p.hidden ? 1.6 : 1);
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
    // a searching cop walking right past your hiding place may check it
    if (p.hidden && c.state === 'chase' && Math.hypot(pos.x - p.hidden.x, pos.z - p.hidden.z) < 1.8 && R() < dt * 0.35) { G.hooks.unhide(true); return; }
    // arrest on foot (in a car the vehicle code decides)
    if (!p.car && !p.hidden && dp < 1.3 && (G.wanted > 0 || suspicious)) {
      if (G.wanted === 0) G.hooks.setWanted(1, 'البوليس مسكك متلبس!');
      c.catchT += dt;
      if (c.catchT > 0.6) { G.hooks.busted(); return; }
    } else c.catchT = Math.max(0, c.catchT - dt);
  }
}

// ---------------------------------------------------------------- the dealer: "المعلمة" sells guns and goods
export function spawnDealer() {
  const m = G.market;
  const h = makeHuman({ female: true, shirt: '#2a1a24', robe: '#8f1d34', pants: '#111', skin: '#a8714c', hair: '#120c08', longHair: true, shoes: '#111', glasses: true, earrings: '#ffd34d', necklace: '#ffd34d' });
  h.g.position.set(m.dealer[0], 0.22, m.dealer[1]); h.g.rotation.y = 0;
  G.scene.add(h.g); m.h = h;
  const gun = makeGun('smg'); holdInHand(h, gun, true); gun.visible = true;
  // two armed bodyguards
  m.guards = [];
  for (const dx of [-1.6, 1.6]) {
    const gh = makeHuman({ shirt: '#1a1a1a', jacket: '#26262c', pants: '#1d1d1d', skin: pick(SKIN), shoes: '#111', glasses: true, hair: '#111', beard: '#111' });
    gh.g.position.set(m.dealer[0] + dx, 0.22, m.dealer[1] - 0.6); G.scene.add(gh.g);
    const sg = makeGun('shotgun'); holdInHand(gh, sg); sg.visible = true;
    m.guards.push(gh);
  }
}
export function idleDealer(dt) {
  const m = G.market, h = m.h; if (!h) return;
  h.phase += dt;
  animHuman(h, 0, dt);
  h.armL.rotation.x = -0.5; h.elbowL.rotation.x = -0.9; h.armR.rotation.x = -0.3; h.elbowR.rotation.x = -1.6; h.armR.rotation.z = -0.5;
  h.head.rotation.y = Math.sin(h.phase * 0.4) * 0.5;
  const p = G.player;
  if (p && p.pos) { const d = Math.hypot(p.pos.x - h.g.position.x, p.pos.z - h.g.position.z); if (d < 9) h.g.rotation.y = angLerp(h.g.rotation.y, Math.atan2(p.pos.x - h.g.position.x, p.pos.z - h.g.position.z), damp(3, dt)); }
  for (const gh of m.guards) { animHuman(gh, 0, dt); gh.armR.rotation.x = -0.7; gh.elbowR.rotation.x = -0.9; gh.armL.rotation.x = -0.6; gh.elbowL.rotation.x = -1.2; }
}

// ---------------------------------------------------------------- gang members
const GANG_LOOK = [
  { shirt: '#c22d36', jacket: '#1d1e24', pants: '#2a2a2e', beard: '#1b130d', hair: '#1b130d' },
  { shirt: '#c22d36', pants: '#3a3226', mustache: '#1b130d', hair: '#1b130d', shortSleeve: true },
  { shirt: '#1d1e24', jacket: '#5a1c22', pants: '#1d1e24', hair: '#2a1d14', glasses: true },
  { shirt: '#c22d36', pants: '#2b3f66', beard: '#2a1d14', kufi: '#c22d36' },
  { shirt: '#1d1e24', jacket: '#c22d36', pants: '#2a2a2e', hair: '#1b130d' },
  { shirt: '#c22d36', jacket: '#3a3a40', pants: '#3a3a40', mustache: '#1b130d', hair: '#1b130d', glasses: true },
];
export function syncGang() {
  const want = G.save.crew;
  while (G.gang.length > want) { const m = G.gang.pop(); G.scene.remove(m.h.g); }
  while (G.gang.length < want) {
    const k = G.gang.length, look = Object.assign({ skin: pick(SKIN), shoes: '#111' }, GANG_LOOK[k % GANG_LOOK.length]);
    const h = makeHuman(look);
    const gun = makeGun(k % 3 === 2 ? 'smg' : 'pistol'); holdInHand(h, gun);
    const p = G.player, a = (k / 6) * TAU;
    h.g.position.set(p.pos.x + Math.cos(a) * 2.5, 0.22, p.pos.z + Math.sin(a) * 2.5);
    G.scene.add(h.g);
    G.gang.push({ h, gun, slot: k, fireT: rr(0.5, 1.5), aimT: 0, vel: new THREE.Vector2() });
  }
}
function memberTarget(m) {
  let best = null, bd = 24;
  const g = m.h.g.position;
  for (const c of G.cops) { if (c.dead) continue; const d = Math.hypot(c.h.g.position.x - g.x, c.h.g.position.z - g.z); if (d < bd && los(g.x, g.z, c.h.g.position.x, c.h.g.position.z)) { bd = d; best = c; } }
  return best ? { c: best, d: bd } : null;
}
export function updateGang(dt) {
  const p = G.player;
  for (const m of G.gang) {
    const g = m.h.g, pos = g.position;
    if (p.car) { g.visible = false; const a = (m.slot / 6) * TAU; pos.set(p.pos.x + Math.cos(a) * 2.2, 0.22, p.pos.z + Math.sin(a) * 2.2); continue; }
    const cam = G.camera.position;
    g.visible = Math.hypot(cam.x - pos.x, cam.z - pos.z) > 2.2;
    if (m.h.down > 0) { animHuman(m.h, 0, dt); continue; }
    // formation behind the player
    // fan out beside the player (not between the player and the camera)
    const side = (m.slot % 2 ? 1 : -1) * (1.5 + Math.floor(m.slot / 2) * 1.0), back = 0.4 + Math.floor(m.slot / 2) * 0.9;
    const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
    const tx = p.pos.x - fx * back + fz * side, tz = p.pos.z - fz * back - fx * side;
    let dx = tx - pos.x, dz = tz - pos.z; const d = Math.hypot(dx, dz);
    if (d > 45) { pos.set(tx, groundY(tx, tz), tz); collide(pos, 0.4); continue; }
    let sp = d > 6 ? 7.2 : d > 1.2 ? Math.min(5.5, d * 2) : 0;
    const tg = G.wanted >= 2 ? memberTarget(m) : null;
    m.gun.visible = G.wanted >= 2 || (p.weapon && p.aimT > 0);
    let aim = false;
    if (tg && tg.d < 24) {
      aim = true; sp *= 0.6;
      m.fireT -= dt;
      if (m.fireT <= 0) { m.fireT = rr(0.8, 1.5); G.hooks.memberShot(m, tg.c, R() < 0.5 * (1 - tg.d / 34)); }
    }
    if (d > 0.01) { dx /= d; dz /= d; }
    m.vel.x = lerpA(m.vel.x, dx * sp, damp(8, dt)); m.vel.y = lerpA(m.vel.y, dz * sp, damp(8, dt));
    pos.x += m.vel.x * dt; pos.z += m.vel.y * dt;
    for (const o of G.gang) { if (o === m) continue; const sx = pos.x - o.h.g.position.x, sz = pos.z - o.h.g.position.z, sd = Math.hypot(sx, sz); if (sd < 0.8 && sd > 1e-3) { pos.x += (sx / sd) * (0.8 - sd) * 0.5; pos.z += (sz / sd) * (0.8 - sd) * 0.5; } }
    collide(pos, 0.4);
    pos.y = lerpA(pos.y, groundY(pos.x, pos.z), damp(20, dt));
    const spd = Math.hypot(m.vel.x, m.vel.y);
    if (aim) g.rotation.y = Math.atan2(tg.c.h.g.position.x - pos.x, tg.c.h.g.position.z - pos.z);
    else if (spd > 0.4) g.rotation.y = angLerp(g.rotation.y, Math.atan2(m.vel.x, m.vel.y), damp(10, dt));
    else g.rotation.y = angLerp(g.rotation.y, p.yaw, damp(3, dt));
    animHuman(m.h, spd, dt, aim);
  }
}

// ---------------------------------------------------------------- customers for the goods
export function spawnBuyers() {
  const need = 3;
  while (G.buyers.length < need) {
    for (let tries = 0; tries < 30; tries++) {
      const b = pick(G.blocks.filter((q) => q.type === 'city'));
      const side = ri(0, 3), t = rr(0.2, 0.8);
      const x = side === 0 ? lerpA(b.x0, b.x1, t) : side === 1 ? lerpA(b.x0, b.x1, t) : side === 2 ? b.x0 + 1.2 : b.x1 - 1.2;
      const z = side === 0 ? b.z0 + 1.2 : side === 1 ? b.z1 - 1.2 : lerpA(b.z0, b.z1, t);
      const p = G.player;
      if (p && Math.hypot(x - p.pos.x, z - p.pos.z) < 30) continue;
      if (G.buyers.some((q) => Math.hypot(q.x - x, q.z - z) < 50)) continue;
      const h = makeHuman({ skin: pick(SKIN), shirt: pick(['#3a3a40', '#5a4a3a', '#2f4a3a']), jacket: pick(['#1d1e24', '#4a3a2a', null]), pants: '#2a2a2e', shoes: '#111', hair: '#1b130d', kufi: R() < 0.5 ? '#2a2a2e' : null, shadow: false });
      h.g.position.set(x, 0.22, z); h.g.rotation.y = side === 0 ? Math.PI : side === 1 ? 0 : side === 2 ? -Math.PI / 2 : Math.PI / 2;
      G.scene.add(h.g);
      G.buyers.push({ h, x, z, want: ri(2, 6), color: 0xc77dff, css: '#c77dff', leaving: 0 });
      break;
    }
    if (G.buyers.length < need) break;
  }
}
export function updateBuyers(dt) {
  for (const b of G.buyers.slice()) {
    if (b.leaving > 0) {
      b.leaving -= dt; const g = b.h.g;
      g.position.x += Math.sin(g.rotation.y) * 1.4 * dt; g.position.z += Math.cos(g.rotation.y) * 1.4 * dt; collide(g.position, 0.4);
      animHuman(b.h, 1.4, dt);
      if (b.leaving <= 0) { G.scene.remove(g); G.buyers.splice(G.buyers.indexOf(b), 1); }
      continue;
    }
    animHuman(b.h, 0, dt);
    b.h.armL.rotation.x = -0.3; b.h.elbowL.rotation.x = -1.4; b.h.armR.rotation.x = -0.3; b.h.elbowR.rotation.x = -1.4;
    b.h.head.rotation.y = Math.sin(G.time * 0.7 + b.x) * 0.7;
  }
}
