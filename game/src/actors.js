// People: player body, civilians, police on foot.
import * as THREE from 'three';
import { emoteById, emoteOverlay, turn } from './emotes.js';
import { wearSoldier, updateSoldier } from './soldier.js';
const _rq = new THREE.Quaternion();
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { G, R, rr, ri, pick, persist, clamp, TAU, angLerp, damp, NB, HALF, ROAD, P, roadC, groundY, collide, los, NAV, GN, cellOf, bfs, fieldDir, WEAPONS } from './core.js';
import { mat, canvasTex } from './world.js';
import { Snd } from './audio.js';
import { buildHuman } from './humans.js';
import { outfitOpts } from './progress.js';
import { hasProps, propModel } from './props.js';
import { holdLongGun, LONG } from './gunhold.js';
import { applySkin } from './skins.js';
import { hasChars, makeCharacter, play, socket, handSocket, armPose, layArms } from './chars.js';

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
  if (hasChars()) return makeCharHuman(o);
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  if (o.socks && !o.legs) { o.legs = o.socks; o.hem = 0.45; }
  const { mesh, bones } = buildHuman(o);
  body.add(mesh);
  bones[2].scale.setScalar(1.22); // cartoon proportions: a bigger head
  return { g, body, mesh, bones, spine: bones[1], head: bones[2], legL: bones[3], legR: bones[4], kneeL: bones[5], kneeR: bones[6], armL: bones[7], armR: bones[8], elbowL: bones[9], elbowR: bones[10], phase: R() * TAU, robe: !!(o.robe || o.skirt), down: 0, stepT: 0 };
}

// ---- the same person made of the Quaternius character (skinned body + animation clips)
const HAIR_M = ['Hair_Buzzed', 'Hair_SimpleParted', 'Hair_SimpleParted'], HAIR_F = ['Hair_Long', 'Hair_Buns', 'Hair_BuzzedFemale'];
function makeCharHuman(o) {
  const female = !!o.female;
  let hair = female ? (o.longHair ? 'Hair_Long' : pick(HAIR_F)) : pick(HAIR_M), hairColor = o.hair || '#1b130d';
  if (o.scarf) { hair = 'Hair_Long'; hairColor = o.scarf; } // a head scarf: the long hair in the scarf's colour
  if (o.kufi || o.cap || o.police) hair = female ? hair : 'Hair_Buzzed';
  const c = makeCharacter({
    female, skin: o.skin, shirt: o.robe || o.jacket || o.shirt, pants: o.skirt || o.pants || o.legs, shoes: o.shoes,
    jeans: !!o.jeans || (o.pants || '').toLowerCase() === '#2b4a7a', leatherTop: !!o.jacket && /^#(3a2418|5a4632|4a3a2a|15151a)$/i.test(o.jacket), sleeves: !o.shortSleeve || !!o.robe || !!o.jacket, shorts: false, robe: !!(o.robe || o.skirt), hair, hairColor,
    beard: !female && !!(o.beard || o.stubble || o.mustache), shadow: o.shadow,
  });
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body); body.add(c.root);
  // sockets in the old people's spaces: head (bone at the neck, 1.22 scale), chest (0.2 above the hips), hand
  const head = socket(c, 'Head', [0, -0.06, 0.01], 0.95), spine = socket(c, 'spine_03', [0, -0.15, 0]), hand = handSocket(c);
  const dummy = () => new THREE.Object3D();
  const cap = o.cap || (o.police ? '#14161f' : null);
  if (cap) {
    const ct = new THREE.Mesh(GEO.capTop, mat(cap, { roughness: 0.8 })); ct.position.set(0, 0.245, -0.005); ct.scale.set(1.02, 0.75, 1.1); head.add(ct);
    const br = new THREE.Mesh(GEO.brim, mat(cap, { roughness: 0.8 })); br.position.set(0, 0.225, 0.13); head.add(br);
    if (o.police) { const bd = new THREE.Mesh(GEO.box, mat('#e8c14a', { metalness: 0.6, roughness: 0.4 })); bd.scale.set(0.05, 0.04, 0.02); bd.position.set(0, 0.27, 0.125); head.add(bd); }
  } else if (o.kufi) { const k = new THREE.Mesh(GEO.capTop, mat(o.kufi, { roughness: 0.9 })); k.position.set(0, 0.25, -0.01); k.scale.set(0.98, 0.9, 1.05); head.add(k); }
  if (o.badge) { const bd = new THREE.Mesh(GEO.box, mat(o.badge, { metalness: 0.6, roughness: 0.4 })); bd.scale.set(0.06, 0.07, 0.02); bd.position.set(-0.09, 0.17, 0.13); spine.add(bd); }
  const h = { g, body, char: c, mesh: c.mesh, bones: c.bones, spine, head, handR: hand, elbowR: hand, elbowL: hand, armL: dummy(), armR: dummy(), legL: dummy(), legR: dummy(), kneeL: dummy(), kneeR: dummy(),
    phase: R() * TAU, robe: !!(o.robe || o.skirt), down: 0, stepT: 0, aimW: 0, poseClip: null, far: 0 };
  if (o.model) wearSoldier(h, o.model);
  return h;
}
// named poses for people standing still or busy (old procedural people bend their arms instead)
export function pose(h, kind, t = G.time) {
  if (h.char) {
    const clip = { guard: 'Pistol_Idle_Loop', dealer: 'Pistol_Idle_Loop', talk: 'Idle_Talking_Loop', work: 'PickUp_Table', grab: 'Interact', cower: 'Crouch_Idle_Loop', sit: 'Sitting_Idle_Loop', handsUp: 'Crouch_Idle_Loop' }[kind];
    if (clip) h.poseClip = clip;
    return;
  }
  if (kind === 'handsUp' || kind === 'cower') { h.armL.rotation.x = -2.6; h.armR.rotation.x = -2.6; }
  else if (kind === 'dealer') { h.armL.rotation.x = -0.5; h.elbowL.rotation.x = -0.9; h.armR.rotation.x = -0.3; h.elbowR.rotation.x = -1.6; h.armR.rotation.z = -0.5; h.head.rotation.y = Math.sin(h.phase * 0.4) * 0.5; }
  else if (kind === 'guard') { h.armR.rotation.x = -0.7; h.elbowR.rotation.x = -0.9; h.armL.rotation.x = -0.6; h.elbowL.rotation.x = -1.2; }
  else if (kind === 'talk') { h.armL.rotation.x = -0.3; h.elbowL.rotation.x = -1.4; h.armR.rotation.x = -0.3; h.elbowR.rotation.x = -1.4; h.head.rotation.y = Math.sin(t) * 0.7; }
  else if (kind === 'work') { h.spine.rotation.x = 0.5 + Math.sin(t * 2) * 0.15; h.armR.rotation.x = -0.9 + Math.sin(t * 4) * 0.5; h.armL.rotation.x = -0.6; }
  else if (kind === 'grab') { h.armL.rotation.x = -1.3 + Math.sin(t * 18) * 0.2; h.armR.rotation.x = -1.3 - Math.sin(t * 18) * 0.2; }
  else if (kind === 'look') h.head.rotation.y = Math.sin(t) * 0.5;
}
// attach an object to the hand (objects are modelled relative to the shoulder, hand ~0.62 below it)
export function holdInHand(h, obj, left = false) {
  if (h.char) { h.handR.add(obj); obj.position.y += 0.66; return; } // the new people hold everything in the right hand
  (left ? h.elbowL : h.elbowR).add(obj); obj.position.y += 0.4;
}
// Locomotion: idle, walk, jog and sprint all run together on one shared step phase; their weights follow the speed
// and the phase moves by the distance covered, so the feet stay planted at any speed (no ice-skating).
// Other clips (aim, fall, talk, work...) fade in over it.
// metres one full step cycle covers in each clip (natural speed x clip length)
const LOCO = [['Idle_Loop', 0], ['Walk_Loop', 1.15], ['Jog_Fwd_Loop', 4.0], ['Sprint_Loop', 6.8]];
function locoWeights(s) {
  const w = [0, 0, 0, 0], ramp = (x, a, b) => clamp((x - a) / (b - a), 0, 1);
  const iw = ramp(s, 0.15, 0.9), wj = ramp(s, 2.0, 3.2), js = ramp(s, 5.6, 7.0);
  w[0] = 1 - iw; w[1] = iw * (1 - wj); w[2] = iw * wj * (1 - js); w[3] = iw * wj * js;
  return w;
}
function charState(h) {
  const c = h.char;
  if (!h.loco) {
    h.loco = LOCO.map(([n, v]) => { const a = c.mixer.clipAction(c.clips[n]); a.play(); a.timeScale = n === 'Idle_Loop' ? 1 : 0; a.setEffectiveWeight(0); return { a, d: c.clips[n].duration, dist: v * c.clips[n].duration, idle: n === 'Idle_Loop' }; });
    h.loco[0].a.time = R() * h.loco[0].d;
    h.sp = {}; h.lw = [1, 0, 0, 0]; h.ph = R(); h.lastYaw = h.g.rotation.y; h.bank = 0;
  }
  return h.loco;
}
// moving with a long gun: forward, backwards or sideways (when aiming you face the camera and can strafe), walk or run
// [clip, natural speed in m/s after retargeting]
const RIFLE = { f: [['Rifle_Walk', 0.9, 2.2], ['Rifle_Run', 4.37]], b: [['Rifle_WalkBack', 1.0, 1.8], ['Rifle_RunBack', 2.5]], r: [['Rifle_StrafeR_Walk', 0.68, 1.6], ['Rifle_StrafeR', 2.99]], l: [['Rifle_StrafeL_Walk', 1.25, 1.6], ['Rifle_StrafeL', 2.55]] };
function rifleMove(h, speed, dt) {
  const gp = h.g.position; if (!h._lp) { h._lp = gp.clone(); h._lv = new THREE.Vector2(); }
  const k = damp(10, dt), ivx = (gp.x - h._lp.x) / Math.max(dt, 1e-3), ivz = (gp.z - h._lp.z) / Math.max(dt, 1e-3); h._lp.copy(gp);
  h._lv.x += (ivx - h._lv.x) * k; h._lv.y += (ivz - h._lv.y) * k;
  const ry = h.g.rotation.y, fw = h._lv.x * Math.sin(ry) + h._lv.y * Math.cos(ry), sd = -h._lv.x * Math.cos(ry) + h._lv.y * Math.sin(ry);
  let a = Math.atan2(sd, fw) * 57.3;
  // hysteresis: keep the current direction until clearly another one
  const cur = h._rdir || 'f', lim = 8;
  const pick = Math.abs(a) <= 55 ? 'f' : Math.abs(a) >= 125 ? 'b' : a > 0 ? 'r' : 'l';
  const inCur = cur === 'f' ? Math.abs(a) <= 55 + lim : cur === 'b' ? Math.abs(a) >= 125 - lim : cur === 'r' ? a > 0 && Math.abs(a) > 55 - lim && Math.abs(a) < 125 + lim : a < 0 && Math.abs(a) > 55 - lim && Math.abs(a) < 125 + lim;
  const dir = inCur ? cur : pick; h._rdir = dir;
  const [w, r] = RIFLE[dir], c = speed < w[2] ? w : r;
  return [c[0], clamp(speed / c[1], 0.6, 1.9)];
}
function animChar(h, speed, dt, aim) {
  const c = h.char, loco = charState(h);
  const d = G.player ? Math.hypot(h.g.position.x - G.player.pos.x, h.g.position.z - G.player.pos.z) : 0;
  // the clip that should play over the legs, if any
  const armed = h.handR.children.some((x) => x.visible);
  let want = null, spdK = 1;
  const E = h.em && h.down <= 0 ? emoteById(h.em.id) : null; h.spd = speed;
  const long = armed && h.handR.children.some((x) => x.visible && LONG[x.userData.kind]); // holding a long gun: rifle run and jump (Mixamo, retargeted)
  if (h.down > 0) { h.down -= dt; want = h.crawl ? 'Crawl_Loop' : 'Death01'; }
  else if (h.poseClip) want = long && (h.poseClip === 'Jump_Start' || h.poseClip === 'NinjaJump_Idle_Loop') && c.clips.Rifle_Jump ? 'Rifle_Jump' : long && h.poseClip === 'Hit_Chest' && c.clips.Rifle_Hit ? 'Rifle_Hit' : c.clips[h.poseClip] ? h.poseClip : h.poseClip === 'Grenade_Toss' ? 'Spell_Simple_Shoot' : h.poseClip;
  else if (E && E.clip !== 'Idle_Loop') { want = E.clip; spdK = E.speed || 1; } // Idle_Loop is the legs' own idle action: overlay only
  else if (long && speed >= 0.4 && !E && c.clips.Rifle_Walk) { const r = rifleMove(h, speed, dt); want = r[0]; spdK = r[1]; }
  else if (speed < 0.3) want = long ? (aim && c.clips.Rifle_Aim_Idle ? 'Rifle_Aim_Idle' : null) : aim ? 'Pistol_Aim_Neutral' : armed ? 'Pistol_Idle_Loop' : null; // long guns: the arms are set by holdLongGun
  const over = !!h.poseClip; h.poseClip = null;
  h.natOk = !want && !E && h.down <= 0 && !armed && h.aimW <= 0 && !h.em;
  if (want && !c.clips[want]) want = null;
  if (want && !h.sp[want]) {
    const a = c.mixer.clipAction(c.clips[want]); if (a) {
      const once = want === 'Death01' || want === 'Jump_Land' || want === 'Rifle_Jump' || want === 'Grenade_Toss' || want === 'Rifle_Hit';
      a.reset(); a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = once; a.timeScale = 1; a.play();
      h.sp[want] = { a, w: 0 };
    }
  }
  if (want && h.sp[want]) h.sp[want].a.timeScale = want === 'Crouch_Fwd_Loop' ? clamp(speed / 2.2, 0.5, 1.6) : want === 'Crawl_Loop' ? (speed > 0.1 ? clamp(speed / 0.75, 0.5, 1.4) : 0.04) : want === 'Dribble_Loop' ? (speed > 0.3 ? clamp(speed / 2.9, 0.6, 1.5) : 0.7) : want === 'Rifle_Reload' ? h.poseSpd || 1 : spdK;
  let ws = 0;
  for (const [n, e] of Object.entries(h.sp)) {
    e.w = clamp(e.w + (n === want ? dt : -dt) / (n === 'Death01' ? 0.15 : n === 'Crawl_Loop' ? 0.45 : 0.32), 0, 1);
    if (e.w <= 0 && n !== want) { e.a.stop(); delete h.sp[n]; continue; }
    ws += e.w;
  }
  const k = Math.max(0, 1 - ws);
  for (const e of Object.values(h.sp)) e.a.setEffectiveWeight(ws > 1 ? e.w / ws : e.w);
  // legs: weights follow the speed (smoothed), the step phase follows the distance
  const tw = locoWeights(h.down > 0 ? 0 : speed);
  for (let i = 0; i < 4; i++) h.lw[i] += (tw[i] - h.lw[i]) * damp(5.5, dt); // gentle hand-over between idle, walk, jog and sprint
  let dist = 0, wm = 0;
  for (let i = 1; i < 4; i++) { dist += loco[i].dist * h.lw[i]; wm += h.lw[i]; }
  dist = wm > 0.01 ? dist / wm : loco[1].dist;
  const ph0 = h.ph;
  h.ph = (h.ph + (Math.max(speed, wm > 0.05 ? 0.4 : 0) * dt) / dist) % 1;
  for (let i = 0; i < 4; i++) { const L = loco[i]; L.a.setEffectiveWeight(h.lw[i] * k); if (!L.idle) L.a.time = h.ph * L.d; }
  // lean into turns
  let dy = h.g.rotation.y - h.lastYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); h.lastYaw = h.g.rotation.y;
  h.bank += (clamp((-dy / Math.max(dt, 1e-3)) * speed * 0.012, -0.12, 0.12) - h.bank) * damp(4, dt);
  h.body.rotation.z = h.down > 0 ? 0 : h.bank;
  // weight: the chest leans forward while speeding up and into a sprint, and back a little when braking
  const acc = (speed - (h.lastSpd ?? speed)) / Math.max(dt, 1e-3); h.lastSpd = speed;
  const leanT = h.down > 0 || E || over ? 0 : clamp(acc * 0.012, -0.06, 0.07);
  h.lean = (h.lean || 0) + (leanT - (h.lean || 0)) * damp(6, dt);
  // far people move their joints less often
  h.far += dt;
  const every = d > 70 ? 0.2 : d > 35 ? 0.066 : 0;
  h.aimW = clamp(h.aimW + (aim && h.down <= 0 && (speed >= 0.3 || over) ? dt : -dt) * 8, 0, 1);
  const lg = !E && h.down <= 0 ? h.handR.children.find((x) => x.visible && LONG[x.userData.kind]) : null;
  h.gunW = clamp((h.gunW || 0) + (aim ? dt : -dt) * 7, 0, 1);
  h.rifleW = 0; for (const [n, e] of Object.entries(h.sp)) if (n.startsWith('Rifle_')) h.rifleW += e.w; h.rifleW = Math.min(1, h.rifleW);
  if (h.far >= every) { c.mixer.update(h.far); h.far = 0; h.ltOn = false; if (lg) holdLongGun(h, lg.userData.kind, h.gunW, h.aimDir); else if (h.aimW > 0) layArms(c, armPose(c, 'Pistol_Aim_Neutral'), h.aimW); if (E) emoteOverlay(h, dt); if (Math.abs(h.lean) > 0.005) { _rq.setFromEuler(h.g.rotation); turn(c, 'spine_01', 1, 0, 0, h.lean * 0.45, _rq); turn(c, 'spine_02', 1, 0, 0, h.lean * 0.55, _rq); } }
  else if (E) h.em.t += dt;
  // a footstep at each half of the cycle
  if (h.down > 0 || speed <= 0.6) return false;
  return Math.floor(ph0 * 2) !== Math.floor(h.ph * 2) || h.ph < ph0;
}
export function animHuman(h, speed, dt, aim = false) {
  if (h.char) { const st = animChar(h, speed, dt, aim); if (h.sol) updateSoldier(h, speed, dt); return st; }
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
// packed gun models: muzzle at +x, top +y, centred; turned to the old layout and moved so the grip sits where the old grip was
const GRIP = { pistol: [-0.066, -0.045], smg: [0.0, -0.045], shotgun: [-0.37, -0.07], rifle: [-0.15, -0.05] };
const GUN_Q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(-1, 0, 0)));
export function makeGun(kind, skin) {
  const g = makeGun0(kind); g.userData.kind = kind;
  // where the barrel ends (for the muzzle flash), and a scope on the sniper
  const bb = new THREE.Box3().setFromObject(g), mz = new THREE.Object3D(); mz.position.set(0, bb.min.y + 0.02, (bb.min.z + bb.max.z) / 2 + 0.01); g.add(mz); g.userData.muzzle = mz;
  if (kind === 'sniper') {
    const sm = new THREE.MeshStandardMaterial({ color: 0x15161a, metalness: 0.7, roughness: 0.35 });
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.3, 14), sm); tube.position.set(0, bb.min.y * 0.38 + bb.max.y * 0.62, bb.max.z + 0.035);
    const e1 = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.026, 0.07, 14), sm); e1.position.set(0, tube.position.y - 0.17, tube.position.z);
    const e2 = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.06, 14), sm); e2.position.set(0, tube.position.y + 0.17, tube.position.z);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.03, 14), new THREE.MeshStandardMaterial({ color: 0x3a6cff, metalness: 1, roughness: 0.05, emissive: 0x0a1a55 }));
    lens.rotation.x = Math.PI / 2; lens.position.set(0, tube.position.y - 0.206, tube.position.z); lens.userData.noSkin = true;
    for (const x of [tube, e1, e2, lens]) { x.castShadow = true; g.add(x); }
  }
  applySkin(g, skin || 'std');
  return g;
}
function makeGun0(kind) {
  if (kind === 'sniper' && hasProps('rifle')) { const g = makeGun0('rifle'); g.children[0].scale.multiplyScalar(1.18); return g; }
  if (hasProps(kind)) {
    const g = new THREE.Group(), m = propModel(kind);
    m.quaternion.copy(GUN_Q);
    const [gx, gy] = GRIP[kind];
    m.position.copy(new THREE.Vector3(gx, gy, 0).applyQuaternion(GUN_Q).negate()).add(new THREE.Vector3(0, -0.7, 0));
    m.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    g.add(m); g.visible = false;
    return g;
  }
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
  const h = makeHuman(outfitOpts(G.save.pg.outfit));
  const mk = new THREE.Group(); h.head.add(mk);
  const m = new THREE.Mesh(GEO.mask, mat('#0e0e12', { roughness: 0.9 })); m.position.set(0, 0.15, 0.005); m.scale.set(0.95, 1.12, 1.05); mk.add(m);
  const slit = new THREE.Mesh(GEO.box, mat('#c8946c')); slit.scale.set(0.17, 0.04, 0.04); slit.position.set(0, 0.17, 0.11); mk.add(slit);
  mk.visible = false;
  const bag = new THREE.Mesh(GEO.box, mat('#5b3a22', { roughness: 0.9 })); bag.scale.set(0.4, 0.42, 0.2); bag.position.set(0, 0.12, -0.24); bag.castShadow = true; bag.visible = false; h.spine.add(bag);
  const hood = new THREE.Mesh(GEO.scarf, mat('#20232c')); hood.userData.hood = true; hood.visible = !h.wantSol; hood.position.set(0, 0.33, -0.1); hood.scale.set(0.95, 0.55, 0.8); h.spine.add(hood);
  // vest and helmet (coloured by level, shown while they last)
  const vest = new THREE.Group(); vest.userData.gear = 'vest'; h.spine.add(vest);
  const vb = new THREE.Mesh(GEO.box, mat('#2f3a4a', { roughness: 0.85 })); vb.scale.set(0.44, 0.4, 0.3); vb.position.set(0, 0.1, 0.01); vb.castShadow = true; vest.add(vb);
  for (const x of [-0.12, 0.12]) { const pk = new THREE.Mesh(GEO.box, vb.material); pk.scale.set(0.11, 0.12, 0.05); pk.position.set(x, 0.04, 0.17); vest.add(pk); }
  vest.visible = false;
  const helm = new THREE.Mesh(new THREE.SphereGeometry(0.155, 18, 10, 0, TAU, 0, Math.PI / 2), mat('#364052', { roughness: 0.6, metalness: 0.2 }));
  helm.userData.gear = 'helm'; helm.position.set(0, 0.2, 0); helm.scale.set(1.02, 0.95, 1.12); helm.castShadow = true; helm.visible = false; h.head.add(helm);
  const guns = {};
  for (const k of Object.keys(WEAPONS)) { guns[k] = makeGun(k, G.save.pg.skin); holdInHand(h, guns[k]); }
  G.scene.add(h.g);
  G.player = {
    h, mask: mk, bag, guns, vest, helm, pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, masked: false, loot: 0, stamina: 100,
    sprinting: false, robT: 0, robTarget: null, alarmTick: 0, hp: 100, hurtT: 0, weapon: null, car: null, aimT: 0, fireCd: 0, pickT: 0, pickCar: null, hidden: null,
  };
  return G.player;
}

// change the player's clothes: a new body, with the mask, bag, hood and guns moved over
export function dressPlayer(id) {
  const p = G.player, old = p.h, nh = makeHuman(outfitOpts(id));
  const move = (a, b) => { for (const c of [...a.children]) if (!c.isBone) b.add(c); };
  move(old.head, nh.head); move(old.spine, nh.spine); move(old.elbowR, nh.elbowR); if (old.elbowL !== old.elbowR) move(old.elbowL, nh.elbowL);
  nh.g.position.copy(old.g.position); nh.g.rotation.copy(old.g.rotation); nh.g.visible = old.g.visible;
  nh.down = old.down; nh.body.rotation.copy(old.body.rotation); nh.body.position.copy(old.body.position);
  for (const c of nh.spine.children) if (c.userData.hood) c.visible = !nh.wantSol;
  G.scene.remove(old.g); G.scene.add(nh.g); p.h = nh;
  if (!old.char) old.mesh.geometry.dispose();
}

// ---------------------------------------------------------------- civilians
const SKIN = ['#8d5a3b', '#b07a52', '#c99673', '#6e4630', '#d4a582'];
export function civLook() {
  const type = R();
  const o = { skin: pick(SKIN), shoes: pick(['#3a2e26', '#1c1c1c', '#6b4a2e', '#f2f2f2']), shadow: false, collar: R() < 0.4, pattern: R() < 0.2 ? pick(['stripes', 'plaid']) : null, stubble: R() < 0.4 ? '#1b130d' : null, heavy: R() < 0.2 };
  const grey = R() < 0.3;
  if (type < 0.28) Object.assign(o, { shirt: pick(['#f2ece0', '#7fa6c8', '#3d5a40', '#5a3a5a']), robe: pick(['#f2ece0', '#7fa6c8', '#3d5a40', '#4a5a72', '#b8c4c8']), trim: R() < 0.4 ? '#c9a24a' : null, pants: '#5a5146', kufi: R() < 0.5 ? '#f7f4ea' : null, hair: grey ? '#9a958c' : '#2a2018', mustache: grey ? '#b5afa5' : '#2a2018', beard: R() < 0.3 ? (grey ? '#c8c2b8' : '#2a2018') : null });
  else if (type < 0.52) Object.assign(o, { female: true, shirt: pick(['#9a4a72', '#2f6f93', '#b8783c', '#5a5a8a', '#3f8a6a']), robe: pick(['#2a2840', '#5a466e', '#2f5a52', '#7a2f45', '#1f3a5a']), pants: '#262434', scarf: pick(['#e0607d', '#f2c04a', '#4a8fd0', '#f7f0e2', '#7a4d8e', '#2fa38a']) });
  else if (type < 0.66) Object.assign(o, { female: true, shirt: pick(['#ffffff', '#f08080', '#7fd0ff', '#ffd166']), skirt: pick(['#2b3f66', '#7a2f45', '#3a3a3a']), pants: '#d9b8a0', socks: '#c9a088', hair: pick(['#1b130d', '#4a2a18']), longHair: true, shortSleeve: true });
  else Object.assign(o, { shirt: pick(['#e85a48', '#3d8ae8', '#f2d050', '#ffffff', '#4fc07f', '#f08a3f', '#8a5ae0']), jacket: R() < 0.3 ? pick(['#2a2a30', '#5a4632', '#2f4a6a']) : null, pants: pick(['#2b4a7a', '#3a3a3a', '#7a6650', '#d8cfb8', '#34507f']), hair: pick(['#1b130d', '#2a1d14', '#120c08']), logo: R() < 0.3 ? '#fff' : null, shortSleeve: R() < 0.5, mustache: R() < 0.3 ? '#1b130d' : null });
  return o;
}
export function spawnCivs(n) {
  for (let k = 0; k < n; k++) {
    const h = makeHuman(civLook());
    const b = pick(G.blocks);
    const c = { h, b, t: R() * 100, dir: R() < 0.5 ? 1 : -1, speed: rr(1.1, 1.6), see: 0, cool: 0, ex: exclaim(), flee: 0, panic: 0 };
    h.g.add(c.ex); G.scene.add(h.g); G.civs.push(c);
  }
}
export function perimPos(b, t) {
  const x0 = b.x0 + 1.1, z0 = b.z0 + 1.1, x1 = b.x1 - 1.1, z1 = b.z1 - 1.1, w = x1 - x0, d = z1 - z0, L = 2 * (w + d);
  t = ((t % L) + L) % L;
  if (t < w) return [x0 + t, z0, 1, 0];
  if (t < w + d) return [x1, z0 + (t - w), 0, 1];
  if (t < 2 * w + d) return [x1 - (t - w - d), z1, -1, 0];
  return [x0, z1 - (t - 2 * w - d), 0, -1];
}
// called when a gunshot or crash happens: nearby people panic
export function scare(x, z, r = 30) {
  if (G.hooks.scareDogs) G.hooks.scareDogs(x, z, r);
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
    // now and then people stop for a moment (look around, or talk on the way)
    if (c.pauseT === undefined) { c.pauseT = 0; c.nextPause = rr(8, 40); c.talk = false; }
    if (c.flee > 0) c.pauseT = 0;
    else if (c.pauseT > 0) { c.pauseT -= dt; sp = 0; }
    else if ((c.nextPause -= dt) <= 0) { c.pauseT = rr(2, 7); c.nextPause = rr(15, 45); c.talk = R() < 0.4; }
    // speed changes smoothly (starting, stopping, breaking into a run)
    c.v = c.v === undefined ? sp : c.v + (sp - c.v) * damp(3, dt);
    c.t += c.dir * c.v * dt;
    const [x, z, ddx, ddz] = perimPos(c.b, c.t);
    g.position.set(x, 0.22, z);
    g.rotation.y = angLerp(g.rotation.y, Math.atan2(ddx * c.dir, ddz * c.dir), damp(c.v > 2 ? 9 : 6, dt));
    animHuman(c.h, c.v, dt);
    if (c.panic > 0) pose(c.h, 'handsUp');
    else if (c.pauseT > 0 && c.talk) pose(c.h, 'talk');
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
  G.copSeq = (G.copSeq || 0) + 1;
  const h = makeHuman({ shirt: '#f4f4f0', pants: '#1c1f2c', skin: pick(SKIN), shoes: '#111', cap: '#14161f', badge: '#e8c14a', belt: '#14161f', police: true, collar: true, mustache: R() < 0.6 ? '#1b130d' : null, stubble: '#1b130d', hair: '#1b130d', glasses: R() < 0.25 });
  const l = new THREE.Mesh(GEO.box, lightBlue); l.scale.set(0.08, 0.06, 0.08); l.position.set(0.17, 0.3, 0.06); h.spine.add(l);
  const gun = makeGun('pistol'); holdInHand(h, gun);
  const c = { h, state, node: nearestNode(x, z), prev: null, ex: exclaim(), lightM: l, gun, see: false, sightT: 0, stuckT: 0, lastP: new THREE.Vector2(x, z), wander: null, wanderT: 0, catchT: 0, hp: 100, fireT: rr(0.5, 1.5), dead: 0 };
  c.id = G.copSeq;
  h.g.add(c.ex); h.g.position.set(x, groundY(x, z), z);
  G.scene.add(h.g); G.cops.push(c);
  return c;
}
const SIDE = ROAD / 2 + 1.2; // distance from the road centre line to the middle of the sidewalk
export function nearestNode(x, z) { return [clamp(Math.round((x + HALF - ROAD / 2) / P), 0, NB), clamp(Math.round((z + HALF - ROAD / 2) / P), 0, NB)]; }
export function removeCop(c) { G.scene.remove(c.h.g); const i = G.cops.indexOf(c); if (i >= 0) G.cops.splice(i, 1); }
export function hurtCop(c, dmg) {
  if (c.dead) return;
  if (c.ghost) { if (G.hooks.mpHurtCop) G.hooks.mpHurtCop(c, dmg); c.state = 'chase'; return; } // a copy of your teammate's cop: their game decides
  realHurtCop(c, dmg);
}
export function realHurtCop(c, dmg) {
  if (c.dead) return;
  c.hp -= dmg; c.state = 'chase';
  if (c.hp <= 0) { if (G.ev) { G.ev('cop'); G.xp(15); } c.dead = 6; knock(c.h, 99); c.ex.visible = false; }
}
// the people the police can go after: you, and in a shared team game also your teammate (played on the other phone)
const meT = { pos: null, vel: null, car: false, hidden: false, downed: false, masked: false, aiming: false, me: true };
function copTargets() {
  const p = G.player;
  meT.pos = p.pos; meT.vel = p.vel; meT.car = !!p.car; meT.hidden = !!p.hidden; meT.downed = !!p.downed; meT.masked = !!p.masked; meT.aiming = !!(p.weapon && p.aimT > 0);
  const f = G.hooks.mpFriend ? G.hooks.mpFriend() : null;
  return f ? [meT, f] : [meT];
}
function copSees(c, t = meT) {
  if (t.hidden) return false;
  const g = c.h.g, dx = t.pos.x - g.position.x, dz = t.pos.z - g.position.z, d = Math.hypot(dx, dz);
  if (d > (G.wanted > 0 ? 36 : 26)) return false;
  if (G.wanted === 0 && d > 5) { const fx = Math.sin(g.rotation.y), fz = Math.cos(g.rotation.y); if ((fx * dx + fz * dz) / d < 0.42) return false; }
  return los(g.position.x, g.position.z, t.pos.x, t.pos.z);
}
// officers on foot: a few patrols, and more as the stars go up. Reinforcements come one by one with a gap,
// not straight away when one falls, and never in sight
const desiredCops = () => [3, 3, 4, 5, 6, 7][G.wanted];
export function copsSeePlayer() { return G.cops.some((c) => !c.dead && c.see); }

export function updateCops(dt) {
  if (G.hooks.mpGhostPolice && G.hooks.mpGhostPolice(dt)) return; // shared team game on the guest's phone: the host runs the police
  const p = G.player, T = copTargets();
  const alive = G.cops.filter((c) => !c.dead && !c.post);
  // reinforcements are on their way: nobody new spawns until they "arrive"
  if (G.policeETA > 0 && G.wanted > 0) {
    G.policeETA -= dt;
    if (G.policeETA <= 0) { G.policeETA = 0; for (const c of G.cops) if (!c.dead && c.state !== 'chase') c.state = 'chase'; G.hooks.toast('البوليس وصل!', 'bad'); Snd.alert(); }
  }
  G.copReinT = (G.copReinT || 0) - dt;
  if (G.policeETA > 0 && G.wanted > 0) { /* wait */ }
  else if (alive.length < desiredCops() && G.copReinT <= 0) {
    G.copReinT = G.wanted > 0 ? rr(9, 15) - G.wanted : rr(1, 2);
    for (let tries = 0; tries < 6; tries++) {
      const i = ri(0, NB), j = ri(0, NB), x = roadC(i), z = roadC(j), d = Math.hypot(x - p.pos.x, z - p.pos.z);
      if (d > 60 && d < 130 && !los(x, z, p.pos.x, p.pos.z)) { const qx = i === NB ? -1 : 1, qz = j === NB ? -1 : 1; const c = spawnCop(x + qx * SIDE, z + qz * SIDE, G.wanted > 0 ? 'chase' : 'patrol'); c.node = [i, j]; c.q = [qx, qz]; break; }
    }
  } else if (alive.length > desiredCops() && G.wanted === 0) {
    const c = alive.find((c) => c.state === 'patrol' && Math.hypot(c.h.g.position.x - p.pos.x, c.h.g.position.z - p.pos.z) > 60);
    if (c) removeCop(c);
  }
  let anySee = false;
  for (const c of G.cops) {
    if (c.dead) { c.see = false; continue; }
    c.sightT -= dt;
    if (c.sightT <= 0) {
      c.sightT = 0.18 + R() * 0.08; c.see = false;
      let bd = 1e9; const gp = c.h.g.position;
      for (const t of T) { const d = Math.hypot(t.pos.x - gp.x, t.pos.z - gp.z); if (copSees(c, t) && (!c.see || d < bd)) { c.see = true; bd = d; c.tgt = t; } }
      if (!c.see) { c.tgt = T[0]; for (const t of T) if (!t.downed && Math.hypot(t.pos.x - gp.x, t.pos.z - gp.z) < Math.hypot(c.tgt.pos.x - gp.x, c.tgt.pos.z - gp.z)) c.tgt = t; }
    }
    if (!c.tgt) c.tgt = meT;
    if (c.see) anySee = true;
    if (c.see && G.wanted > 0 && c.state !== 'chase') c.state = 'chase';
  }
  const suspicious = p.masked || (p.weapon && p.aimT > 0);
  // the teammate seen masked or holding a gun
  if (G.wanted === 0 && T.length > 1) { const f = T[1]; if ((f.masked || f.aiming) && !f.car && G.cops.some((c) => !c.dead && c.see && c.tgt === f)) { G.lastKnown.set(f.pos.x, f.pos.z); G.hooks.setWanted(f.aiming ? 2 : 1, f.aiming ? 'البوليس شاف صاحبك شايل سلاح!' : 'البوليس شاف صاحبك لابس قناع!', 8); } }
  if (G.wanted === 0 && suspicious && anySee && !p.car && G.cops.some((c) => !c.dead && c.see && c.tgt === meT)) { G.lastKnown.set(p.pos.x, p.pos.z); G.hooks.setWanted(p.weapon && p.aimT > 0 ? 2 : 1, p.weapon && p.aimT > 0 ? 'البوليس شافك شايل سلاح!' : 'البوليس شافك بالقناع!'); }
  if (G.wanted > 0) {
    if (anySee || G.hooks.carSees()) { G.seenT = 0; const sc = G.cops.find((c) => !c.dead && c.see); const lt = sc ? sc.tgt : meT; G.lastKnown.set(lt.pos.x, lt.pos.z); }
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
  const hostile = G.hostile; // the player (or the gang) opened fire: police shoot back
  G.standoff = false;
  for (const c of G.cops.slice()) {
    const g = c.h.g, pos = g.position;
    if (c.dead) { c.dead -= dt; animHuman(c.h, 0, dt); if (c.dead <= 0) removeCop(c); continue; }
    if (c.h.down > 0) { animHuman(c.h, 0, dt); continue; }
    let dirx = 0, dirz = 0, sp = 2.4;
    const tg0 = c.tgt || meT, tp = tg0.pos;
    const dxp = tp.x - pos.x, dzp = tp.z - pos.z, dp = Math.hypot(dxp, dzp);
    c.gun.visible = c.state === 'chase' && G.wanted > 0;
    let aim = false, ax = dxp, az = dzp;
    if (c.state === 'chase') {
      sp = 5.0 + 0.3 * G.wanted;
      if (c.see && dp < 18 && !tg0.downed) {
        dirx = dxp / dp; dirz = dzp / dp; c.wander = null;
        aim = dp < 15;
        // close in carefully with the gun raised, ordering you to give up
        if (!hostile && dp < 7) { sp = dp > 1.1 ? 1.5 : 0; if (tg0.me) G.standoff = true; }
      } else {
        const f = fieldDir(pos.x, pos.z, NAV.chase);
        if (tg0.downed && dp < 6) { dirx = dxp / (dp || 1); dirz = dzp / (dp || 1); sp = dp > 2 ? 2 : 0; }
        else if (f && f[2] > 2) { dirx = f[0]; dirz = f[1]; c.wander = null; }
        else {
          c.wanderT -= dt;
          if (!c.wander || c.wanderT <= 0) { c.wander = [G.lastKnown.x + rr(-14, 14), G.lastKnown.y + rr(-14, 14)]; c.wanderT = rr(2, 4); }
          const wx = c.wander[0] - pos.x, wz = c.wander[1] - pos.z, wd = Math.hypot(wx, wz) || 1; dirx = wx / wd; dirz = wz / wd; sp = 3.2;
        }
      }
      // open fire only once the shooting started: at you or at your men, whoever is closest in sight
      if (hostile) {
        let tg = null, td = 24;
        if (c.see && !tg0.downed && dp < td) { tg = 'player'; td = dp; }
        for (const m of G.gang) {
          if (p.car) break;
          const mx = m.h.g.position.x - pos.x, mz = m.h.g.position.z - pos.z, md = Math.hypot(mx, mz);
          if (md < td && los(pos.x, pos.z, m.h.g.position.x, m.h.g.position.z)) { tg = m; td = md; }
        }
        for (const m of G.guardsL) {
          const mx = m.h.g.position.x - pos.x, mz = m.h.g.position.z - pos.z, md = Math.hypot(mx, mz);
          if (md < td && los(pos.x, pos.z, m.h.g.position.x, m.h.g.position.z)) { tg = m; td = md; }
        }
        if (tg) {
          aim = true; sp = Math.min(sp, td > 10 ? 2.4 : 0.8);
          if (tg !== 'player') { ax = tg.h.g.position.x - pos.x; az = tg.h.g.position.z - pos.z; }
          c.fireT -= dt;
          if (c.fireT <= 0) {
            c.fireT = rr(0.9, 1.5);
            const moving = tg === 'player' ? Math.hypot(tg0.vel.x, tg0.vel.z) > 6 : false;
            const hitChance = 0.5 * (1 - td / 30) * (tg === 'player' && tg0.car ? 0.8 : moving ? 0.55 : 1);
            if (tg === 'player' && !tg0.me) G.hooks.mpCopShot(c, R() < hitChance); else G.hooks.copShot(c, R() < hitChance, tg === 'player' ? null : tg);
          }
        }
      }
    } else if (c.state === 'post') {
      // standing at a checkpoint, facing the road
      c.gun.visible = true;
      g.rotation.y = angLerp(g.rotation.y, c.face, damp(4, dt));
    } else {
      // patrol along the sidewalks: walk from corner to corner of the blocks, crossing only at the crossings
      if (c.state === 'return' || !c.q) { c.state = 'patrol'; c.node = nearestNode(pos.x, pos.z); c.q = [pos.x >= roadC(c.node[0]) ? 1 : -1, pos.z >= roadC(c.node[1]) ? 1 : -1]; }
      const tx = roadC(c.node[0]) + c.q[0] * SIDE, tz = roadC(c.node[1]) + c.q[1] * SIDE, dx = tx - pos.x, dz = tz - pos.z, d = Math.hypot(dx, dz);
      if (d < 1.2) {
        const opts = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => { const x = c.node[0] + a, z = c.node[1] + b; return x >= 0 && z >= 0 && x <= NB && z <= NB && !(c.prev && c.prev[0] === x && c.prev[1] === z); });
        const [a, b] = pick(opts);
        c.prev = c.node; c.node = [c.node[0] + a, c.node[1] + b];
        // arrive at the near corner of the next crossing, staying on the same side of the street
        if (a) c.q[0] = -a; if (b) c.q[1] = -b;
        c.q = c.q.map((q, k) => (c.node[k] === 0 ? 1 : c.node[k] === NB ? -1 : q));
      } else { dirx = dx / d; dirz = dz / d; sp = 1.9; }
    }
    for (const o of G.cops) { if (o === c || o.dead) continue; const sx = pos.x - o.h.g.position.x, sz = pos.z - o.h.g.position.z, sd = sx * sx + sz * sz; if (sd < 1.4 && sd > 1e-4) { dirx += (sx / sd) * 0.4; dirz += (sz / sd) * 0.4; } }
    let vl = Math.hypot(dirx, dirz); if (vl > 1) { dirx /= vl; dirz /= vl; vl = 1; }
    pos.x += dirx * sp * dt; pos.z += dirz * sp * dt;
    collide(pos, 0.4);
    pos.y = groundY(pos.x, pos.z);
    if (aim) g.rotation.y = Math.atan2(ax, az);
    else if (vl > 0.1) g.rotation.y = angLerp(g.rotation.y, Math.atan2(dirx, dirz), damp(10, dt));
    animHuman(c.h, vl * sp, dt, aim);
    c.ex.visible = c.see && (c.state === 'chase' || suspicious);
    c.lightM.material = c.state === 'chase' ? (blink ? lightRed : lightBlue) : lightBlue;
    c.stuckT += dt;
    if (c.stuckT > 1.5) { const moved = Math.hypot(pos.x - c.lastP.x, pos.z - c.lastP.y); c.lastP.set(pos.x, pos.z); c.stuckT = 0; if (moved < 0.5 && vl > 0.1) { pos.x += rr(-1.5, 1.5); pos.z += rr(-1.5, 1.5); collide(pos, 0.4); } }
    // a searching cop walking right past your hiding place may check it
    if (p.hidden && c.state === 'chase' && Math.hypot(pos.x - p.hidden.x, pos.z - p.hidden.z) < 1.8 && R() < dt * 0.35) { G.hooks.unhide(true); return; }
    c.aimNow = aim;
    // the teammate is arrested by the same rules; their phone shows the "busted" screen
    if (!tg0.me) {
      if (!tg0.car && !tg0.hidden && !tg0.downed && dp < 1.3 && G.wanted > 0) { c.catchT += dt; if (c.catchT > 1.4) { c.catchT = 0; G.hooks.mpBustFriend(); } }
      else c.catchT = Math.max(0, c.catchT - dt);
      continue;
    }
    // arrest on foot (in a car the vehicle code decides)
    if (!p.car && !p.hidden && !p.downed && dp < 1.3 && (G.wanted > 0 || suspicious)) {
      if (G.wanted === 0) G.hooks.setWanted(1, 'البوليس مسكك متلبس!');
      c.catchT += dt;
      if (c.catchT > 1.4) { G.hooks.busted('caught'); return; }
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
  pose(h, 'dealer');
  const p = G.player;
  if (p && p.pos) { const d = Math.hypot(p.pos.x - h.g.position.x, p.pos.z - h.g.position.z); if (d < 9) h.g.rotation.y = angLerp(h.g.rotation.y, Math.atan2(p.pos.x - h.g.position.x, p.pos.z - h.g.position.z), damp(3, dt)); }
  for (const gh of m.guards) { animHuman(gh, 0, dt); pose(gh, 'guard'); }
}

// ---------------------------------------------------------------- gang members
const GANG_LOOK = [
  { shirt: '#c22d36', jacket: '#1d1e24', pants: '#2a2a2e', logo: '#fff', beard: '#1b130d', hair: '#1b130d' },
  { shirt: '#c22d36', pants: '#3a3226', mustache: '#1b130d', hair: '#1b130d', shortSleeve: true },
  { shirt: '#1d1e24', jacket: '#5a1c22', pants: '#1d1e24', hair: '#2a1d14', glasses: true },
  { shirt: '#c22d36', pants: '#2b3f66', jeans: true, beard: '#2a1d14', kufi: '#c22d36', heavy: true },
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
    G.gang.push({ h, gun, slot: k, fireT: rr(0.5, 1.5), aimT: 0, vel: new THREE.Vector2(), hp: 100 });
  }
}
function memberTarget(m) {
  let best = null, bd = 24;
  const g = m.h.g.position;
  for (const c of G.cops) { if (c.dead) continue; const d = Math.hypot(c.h.g.position.x - g.x, c.h.g.position.z - g.z); if (d < bd && los(g.x, g.z, c.h.g.position.x, c.h.g.position.z)) { bd = d; best = c; } }
  return best ? { c: best, d: bd } : null;
}
// a gang member is hit by police fire
export function hurtMember(m, dmg) {
  m.hp -= dmg;
  if (m.hp > 0) return;
  if (m.guard) { m.h.down = 999; corpses.push({ h: m.h, t: 6 }); G.hooks.guardDown(m); return; }
  const i = G.gang.indexOf(m); if (i >= 0) G.gang.splice(i, 1);
  m.h.down = 999; corpses.push({ h: m.h, t: 6 });
  G.save.crew = Math.max(0, G.save.crew - 1); persist();
  G.hooks.toast(G.gang.length ? 'واحد من رجالتك وقع! فاضل ' + G.gang.length : 'رجالتك كلهم وقعوا!', 'bad');
}
const corpses = [];
export function updateGang(dt) {
  const p = G.player;
  for (const c of corpses.slice()) { c.t -= dt; animHuman(c.h, 0, dt); if (c.t <= 0) { G.scene.remove(c.h.g); corpses.splice(corpses.indexOf(c), 1); } }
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
    const tg = G.hostile && G.wanted > 0 ? memberTarget(m) : null;
    m.gun.visible = G.wanted > 0 || (p.weapon && p.aimT > 0);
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
    pose(b.h, 'talk', G.time * 0.7 + b.x);
  }
}
