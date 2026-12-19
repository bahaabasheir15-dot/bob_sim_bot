// Shooting, effects (muzzle flash, tracers, sparks, smoke) and player damage.
import * as THREE from 'three';
import { G, R, rr, clamp, WEAPONS, segEntry, los, persist, VESTS, HELMS, groundY, collide } from './core.js';
import { glowTex, canvasTex } from './world.js';
import { Snd } from './audio.js';
import { hurtCop, knock, scare, hurtMember } from './actors.js';

// ---------------------------------------------------------------- particles
const smokeTex = canvasTex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
const parts = [];
let scene = null;
export const muzzleLight = new THREE.PointLight(0xffc070, 0, 12, 2);
const tracers = [];
let lockT = 0;
export function setupFX(sc) {
  scene = sc;
  scene.add(muzzleLight);
  for (let i = 0; i < 90; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false }));
    s.visible = false; scene.add(s); parts.push({ s, life: 0, max: 1, vx: 0, vy: 0, vz: 0, grow: 0 });
  }
  for (let i = 0; i < 12; i++) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 1], 3));
    const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xfff0c0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    l.visible = false; l.frustumCulled = false; scene.add(l); tracers.push({ l, life: 0 });
  }
}
function emit(x, y, z, { color = 0xffffff, size = 1, life = 1, vx = 0, vy = 0, vz = 0, grow = 1, additive = false, opacity = 0.7, map = smokeTex }) {
  const p = parts.find((q) => q.life <= 0) || parts[Math.floor(R() * parts.length)];
  const m = p.s.material;
  m.color.set(color); m.blending = additive ? THREE.AdditiveBlending : THREE.NormalBlending; m.map = map; m.opacity = opacity; m.needsUpdate = true;
  p.s.position.set(x, y, z); p.s.scale.setScalar(size); p.s.visible = true;
  Object.assign(p, { life, max: life, vx, vy, vz, grow, o0: opacity });
}
export function smoke(x, y, z, dark) { emit(x + rr(-0.3, 0.3), y, z + rr(-0.3, 0.3), { color: dark ? 0x222222 : 0x9a9a9a, size: 0.8, life: 1.6, vy: 1.6, vx: rr(-0.4, 0.4), vz: rr(-0.4, 0.4), grow: 1.4, opacity: 0.55 }); }
export function flash(x, y, z) {
  emit(x, y, z, { color: 0xffc070, size: 0.9, life: 0.06, additive: true, opacity: 1, map: glowTex, grow: 0 });
  muzzleLight.position.set(x, y, z); muzzleLight.intensity = 25;
}
function dust(x, z) {
  for (let i = 0; i < 3; i++) emit(x, 0.05, z, { color: 0x8c8172, size: 0.22, life: 0.5, vx: rr(-0.8, 0.8), vy: rr(0.8, 1.8), vz: rr(-0.8, 0.8), grow: 1.8, opacity: 0.55 });
}
function sparks(x, y, z) {
  for (let i = 0; i < 4; i++) emit(x, y, z, { color: 0xffd080, size: 0.18, life: 0.25, vx: rr(-3, 3), vy: rr(1, 4), vz: rr(-3, 3), additive: true, opacity: 1, map: glowTex, grow: 0 });
  emit(x, y, z, { color: 0xb8a88f, size: 0.4, life: 0.7, vy: 0.4, grow: 1.5, opacity: 0.5 });
}
// blood: a spray of red drops that fall, and a dark stain left on the ground (switchable in the settings)
const stains = [];
export function blood(x, y, z, dx = 0, dz = 0, n = 7) {
  if (G.save.blood === false) return;
  for (let i = 0; i < n; i++) emit(x + rr(-0.1, 0.1), y + rr(-0.15, 0.15), z + rr(-0.1, 0.1), { color: R() < 0.5 ? 0x8a0a10 : 0xb3121c, size: rr(0.08, 0.16), life: rr(0.45, 0.8), vx: dx * rr(1, 3) + rr(-0.8, 0.8), vy: rr(0.4, 2.2), vz: dz * rr(1, 3) + rr(-0.8, 0.8), grow: 0, opacity: 0.95 });
  emit(x, y, z, { color: 0x9a0d16, size: 0.45, life: 0.25, grow: 2.5, opacity: 0.55 });
  if (!G.scene) return;
  let st = stains.find((q) => q.life <= 0);
  if (!st) {
    if (stains.length >= 24) return;
    const m = new THREE.Mesh(new THREE.CircleGeometry(1, 10), new THREE.MeshBasicMaterial({ color: 0x5a0508, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.rotation.x = -Math.PI / 2; G.scene.add(m); st = { m, life: 0 }; stains.push(st);
  }
  st.life = 14; st.m.visible = true; st.m.scale.setScalar(rr(0.18, 0.34));
  st.m.position.set(x + dx * rr(0.3, 0.9), 0.03, z + dz * rr(0.3, 0.9));
}
// a bullet streak: a short bright dash that flies from the muzzle to the impact (only some bullets show one, like real tracer rounds)
let trN = 0;
export function tracer(ax, ay, az, bx, by, bz, force = false) {
  if (!force && R() > 0.34) return;
  const t = tracers.find((q) => q.life <= 0) || tracers[0];
  const L = Math.hypot(bx - ax, by - ay, bz - az) || 1;
  Object.assign(t, { ax, ay, az, dx: (bx - ax) / L, dy: (by - ay) / L, dz: (bz - az) / L, L, s: 0.6, life: L / 300 + 0.02 });
  t.l.visible = true; streak(t);
}
function streak(t) {
  const a = t.l.geometry.attributes.position, s1 = Math.min(t.L, t.s), s0 = Math.max(0, Math.min(t.L, t.s - 2.4));
  a.setXYZ(0, t.ax + t.dx * s0, t.ay + t.dy * s0, t.az + t.dz * s0); a.setXYZ(1, t.ax + t.dx * s1, t.ay + t.dy * s1, t.az + t.dz * s1); a.needsUpdate = true;
}
export function updateFX(dt) {
  for (const p of parts) {
    if (p.life <= 0) continue;
    p.life -= dt;
    if (p.life <= 0) { p.s.visible = false; continue; }
    p.s.position.x += p.vx * dt; p.s.position.y += p.vy * dt; p.s.position.z += p.vz * dt;
    p.vy -= p.grow === 0 ? 9 * dt : 0;
    p.s.scale.multiplyScalar(1 + p.grow * dt);
    p.s.material.opacity = p.o0 * (p.life / p.max);
  }
  for (const t of tracers) { if (t.life > 0) { t.life -= dt; t.s += 300 * dt; if (t.life <= 0 || t.s - 2.4 > t.L) { t.life = 0; t.l.visible = false; } else streak(t); } }
  for (const st of stains) if (st.life > 0) { st.life -= dt; st.m.material.opacity = Math.min(0.75, st.life / 3); if (st.life <= 0) st.m.visible = false; }
  muzzleLight.intensity = Math.max(0, muzzleLight.intensity - dt * 400);
  updateNades(dt);
}

// ---------------------------------------------------------------- aiming
const tmp = new THREE.Vector3(), _o = new THREE.Vector3(), _d = new THREE.Vector3(), _hp = new THREE.Vector3(), _ndc = new THREE.Vector3();
export const XH_Y = 0.12; // the crosshair sits at 44% of the screen height
// a ray from the camera through the crosshair, pushed off by (ox, oy) pixels of spread
function aimRay(ox = 0, oy = 0) {
  const cam = G.camera;
  _ndc.set(ox / (innerWidth / 2), XH_Y - oy / (innerHeight / 2), 0.5).unproject(cam);
  cam.getWorldPosition(_o); _d.subVectors(_ndc, _o).normalize();
  return { o: _o.clone(), d: _d.clone() };
}
// distance along the ray to a sphere (or -1)
function hitSphere(o, d, cx, cy, cz, r) {
  const ox = o.x - cx, oy = o.y - cy, oz = o.z - cz, b = ox * d.x + oy * d.y + oz * d.z, c = ox * ox + oy * oy + oz * oz - r * r, h = b * b - c;
  if (h < 0) return -1; const t = -b - Math.sqrt(h); return t > 0 ? t : -1;
}
// distance along the ray to an upright capsule (x, z, from y0 to y1, radius r), and how close it passes
function hitCapsule(o, d, x, z, y0, y1, r) {
  // closest approach in the ground plane, then check the height there
  const ox = o.x - x, oz = o.z - z, a = d.x * d.x + d.z * d.z;
  if (a < 1e-6) return { t: -1, miss: 9 };
  const tc = -(ox * d.x + oz * d.z) / a, px = ox + d.x * tc, pz = oz + d.z * tc, m = Math.hypot(px, pz);
  let t = tc - Math.sqrt(Math.max(0, r * r - m * m) / a);
  const y = o.y + d.y * t;
  if (y < y0 - r * 0.5 || y > y1 + r * 0.3) return { t: -1, miss: 9 };
  return { t: m <= r && t > 0 ? t : -1, miss: m, tc };
}
// the first wall (building, fence...) along the ray, in 3D: boxes stand on the ground up to their height
function wallT(o, d, maxT) {
  let best = maxT;
  for (const b of G.colliders) {
    if (b.off || b.h < 0.9) continue;
    let t0 = 0, t1 = best, ok = true;
    for (const [oo, dd, lo, hi] of [[o.x, d.x, b.x0, b.x1], [o.z, d.z, b.z0, b.z1], [o.y, d.y, -1, b.h]]) {
      if (Math.abs(dd) < 1e-9) { if (oo < lo || oo > hi) { ok = false; break; } continue; }
      let ta = (lo - oo) / dd, tb = (hi - oo) / dd; if (ta > tb) { const q = ta; ta = tb; tb = q; }
      if (ta > t0) t0 = ta; if (tb < t1) t1 = tb; if (t0 > t1) { ok = false; break; }
    }
    if (ok && t0 > 0 && t0 < best) best = t0;
  }
  return best;
}
// everyone a bullet can hit
function targets() {
  const out = [];
  for (const c of G.cops) if (!c.dead) out.push({ obj: c, h: c.h, isCop: true });
  for (const c of G.civs) if (c.h.down <= 0) out.push({ obj: c, h: c.h, isCop: false });
  return out;
}
const headPos = (h, v) => { const b = h.char && h.char.bones.Head; if (b) return b.getWorldPosition(v).add(tmp.set(0, 0.07, 0)); const g = h.g.position; return v.set(g.x, g.y + 1.68, g.z); };
// trace one bullet: what it hits first (person: body or head, wall, ground) and where
function trace(ray, range, assist) {
  const p = G.player, o = ray.o, d = ray.d;
  // skip what is between the camera and the player
  const t0 = Math.max(0, (p.pos.x - o.x) * d.x + (p.pos.y + 1.3 - o.y) * d.y + (p.pos.z - o.z) * d.z - 0.4);
  const maxT = t0 + range;
  let best = null, bt = wallT(tmp.copy(o).addScaledVector(d, t0), d, range) + t0, what = bt < maxT ? 'wall' : 'air';
  if (d.y < -1e-3) { const tg = (0.02 - o.y) / d.y; if (tg > t0 && tg < bt) { bt = tg; what = 'ground'; } }
  let near = null, nm = 9;
  for (const T of targets()) {
    const g = T.h.g.position;
    if (Math.hypot(g.x - p.pos.x, g.z - p.pos.z) > range) continue;
    headPos(T.h, _hp);
    const th = hitSphere(o, d, _hp.x, _hp.y, _hp.z, 0.15);
    if (th > t0 && th < bt) { bt = th; best = T; what = 'head'; }
    const cb = hitCapsule(o, d, g.x, g.z, g.y + 0.12, g.y + 1.45, 0.27);
    if (cb.t > t0 && cb.t < bt) { bt = cb.t; best = T; what = 'body'; }
    else if (assist && cb.tc > t0 && cb.tc < bt) { const m = cb.miss / Math.max(1, cb.tc / 12); if (m < assist && m < nm) { nm = m; near = { T, t: cb.tc }; } }
  }
  // aim help: a bullet that only just missed someone still finds the body
  if (!best && near) { best = near.T; bt = near.t; what = 'body'; }
  return { T: best, t: Math.min(bt, maxT), what, pt: tmp.copy(o).addScaledVector(d, Math.min(bt, maxT)).clone() };
}
function rayWall(ax, az, bx, bz) {
  let t = 1;
  for (const b of G.colliders) { const e = segEntry(ax, az, bx, bz, b, 1.2); if (e >= 0 && e < t) t = e; }
  return t;
}

// ---------------------------------------------------------------- player shooting
let copHitCd = 0;
// bullets loaded in the gun (the rest of G.save.ammo is spare)
export const magOf = (k) => { const p = G.player; p.mag = p.mag || {}; if (p.mag[k] === undefined) p.mag[k] = Math.min(WEAPONS[k].mag, G.save.ammo[k]); p.mag[k] = Math.min(p.mag[k], G.save.ammo[k]); return p.mag[k]; };
export function startReload() {
  const p = G.player, k = p.weapon; if (!k || p.reloadT > 0 || p.car) return;
  const W = WEAPONS[k];
  if (magOf(k) >= W.mag || G.save.ammo[k] <= magOf(k)) return;
  p.reloadT = W.reload; p.reloadK = k; Snd.reload();
}
export function updatePlayerGun(dt) {
  const p = G.player, I = G.input;
  p.fireCd -= dt; p.aimT = Math.max(0, p.aimT - dt); copHitCd -= dt;
  for (const k of Object.keys(p.guns)) p.guns[k].visible = !p.car && !p.hidden && !p.h.em && !(p.throwT > 0) && p.weapon === k;
  if (p.reloadT > 0) {
    p.reloadT -= dt;
    if (p.reloadK !== p.weapon) p.reloadT = 0;
    else if (p.reloadT <= 0) { p.mag[p.reloadK] = Math.min(WEAPONS[p.reloadK].mag, G.save.ammo[p.reloadK]); Snd.reload(); }
  }
  // what the crosshair is on (red when on someone), and where the arms point the gun
  lockT -= dt;
  const db = driveBy(), armed = p.weapon && (!p.car || db) && !p.hidden && !p.downed;
  if (armed && lockT <= 0) {
    lockT = 0.05;
    const tr = trace(aimRay(), WEAPONS[p.weapon].range, 0);
    p.lock = tr.T; p.aimPt = tr.pt;
    const sh = tmp.set(p.pos.x, p.pos.y + 1.45, p.pos.z);
    p.h.aimDir = p.aimFix || (p.h.aimDir || new THREE.Vector3()).subVectors(tr.what === 'air' ? aimRay().o.addScaledVector(aimRay().d, 60) : tr.pt, sh).normalize();
  }
  if (!armed) { p.lock = null; p.h.aimDir = null; }
  if (!p.weapon || (p.car && !db) || p.hidden || p.downed || p.h.down > 0) { p.firedOnce = false; return; }
  const W = WEAPONS[p.weapon];
  if (!I.fire) { p.firedOnce = false; return; }
  p.aimT = Math.max(p.aimT, 2.5);
  if (p.healT > 0 && G.hooks.stopHeal) G.hooks.stopHeal('وقفت العلاج عشان ضربت نار');
  if ((!W.auto && p.firedOnce) || p.fireCd > 0 || p.reloadT > 0) return;
  if (G.save.ammo[p.weapon] <= 0) {
    if (!p.firedOnce) { Snd.empty(); G.hooks.toast('خلصت الذخيرة! اشتري من السوق السودة', 'bad'); }
    p.firedOnce = true; return;
  }
  if (magOf(p.weapon) <= 0) { if (!p.firedOnce) Snd.empty(); p.firedOnce = true; startReload(); return; }
  p.firedOnce = true; p.fireCd = W.rate; G.save.ammo[p.weapon]--; p.mag[p.weapon]--;
  G.hooks.recoil(W.kick);
  if (p.mag[p.weapon] <= 0 && G.save.ammo[p.weapon] > 0) startReload();
  if (!G.hostile && G.cops.some((c) => !c.dead && Math.hypot(c.h.g.position.x - p.pos.x, c.h.g.position.z - p.pos.z) < 60)) { G.hostile = true; G.hooks.toast('ضربت نار.. البوليس هيرد بالنار!', 'bad'); }
  // where the bullets go: rays through the crosshair, spread inside its gap (bloom, moving, jumping)
  const spPx = (p.spreadPx || 8) * (W.scope && p.ads ? 0.05 : 0.8);
  const ray0 = aimRay();
  let dx = ray0.d.x, dz = ray0.d.z;
  const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
  if (!p.car) p.yaw = Math.atan2(dx, dz);
  const rx = dz, rz = -dx; // right of the aim direction
  let mx = p.pos.x + dx * (p.car ? 1.3 : 0.95) - rx * 0.31, my = p.pos.y + (p.car ? 1.25 : 1.5), mz = p.pos.z + dz * (p.car ? 1.3 : 0.95) - rz * 0.31;
  const gun = p.guns[p.weapon], mzl = gun && gun.visible && gun.userData.muzzle;
  if (mzl && !p.car) { mzl.getWorldPosition(tmp); if (Math.hypot(tmp.x - p.pos.x, tmp.z - p.pos.z) < 2) { mx = tmp.x; my = tmp.y; mz = tmp.z; } } // from the real end of the barrel
  flash(mx, my, mz);
  Snd.gun(p.weapon, p.pos.x, p.pos.z);
  scare(p.pos.x, p.pos.z, 40);
  if (G.hooks.mpShot) G.hooks.mpShot(p.weapon, mx, my, mz, dx, dz, W.range);
  const assist = G.save.aimHelp === false ? 0 : p.ads ? 0.18 : 0.4;
  let hitAny = false, crit = false, tg = null;
  trN++;
  for (let k = 0; k < W.pellets; k++) {
    let ox, oy;
    if (W.pellets > 1) { const a = R() * Math.PI * 2, r = Math.sqrt(R()) * (p.ads ? 26 : 38); ox = Math.cos(a) * r; oy = Math.sin(a) * r; }
    else { const a = R() * Math.PI * 2, r = Math.sqrt(R()) * spPx; ox = Math.cos(a) * r; oy = Math.sin(a) * r; }
    const tr = trace(aimRay(ox, oy), W.range, assist);
    // the bullet really leaves the muzzle: a wall between the muzzle and the aim point stops it there
    const ex = tr.pt.x, ez = tr.pt.z, tw = rayWall(mx, mz, ex, ez);
    let { pt, what, T } = tr;
    if (tw < 0.98) { pt = new THREE.Vector3(lerpN(mx, ex, tw), lerpN(my, pt.y, tw), lerpN(mz, ez, tw)); what = 'wall'; T = null; }
    tracer(mx, my, mz, pt.x, pt.y, pt.z, k === 0 && (trN % 3 === 1 || W.scope));
    if (G.dbgShots) G.dbgShots.push(what + ':' + pt.y.toFixed(2));
    if (T) {
      hitAny = true; tg = T;
      const g = T.h.g.position, d = Math.hypot(g.x - p.pos.x, g.z - p.pos.z);
      const head = what === 'head'; if (head) crit = true;
      const dmg = W.dmg * (head ? (W.scope ? 2.5 : 2) : 1) * (W.pellets > 1 ? 1 - d / (W.range * 1.4) : 1 - 0.25 * d / W.range);
      if (G.hooks.dmgNum) G.hooks.dmgNum(pt.x, pt.y + 0.3, pt.z, dmg, head);
      if (T.isCop) { hurtCop(T.obj, dmg); if (copHitCd <= 0) { copHitCd = 4; G.hooks.crime(Math.min(5, Math.max(3, G.wanted + 1)), 'ضربت نار على البوليس!', true); } }
      else { knock(T.obj.h, 5); T.obj.flee = 9; G.hooks.crime(Math.max(2, G.wanted), 'ضربت نار على مواطن!'); }
      if (k === 0 || R() < 0.3) Snd.hit(pt.x, pt.z);
      blood(pt.x, pt.y, pt.z, dx, dz, head ? 11 : W.pellets > 1 ? 3 : 7);
    } else if (what === 'wall') { sparks(pt.x, pt.y, pt.z); if (R() < 0.35) Snd.ricochet(pt.x, pt.z); }
    else if (what === 'ground') dust(pt.x, pt.z);
  }
  if (!hitAny && G.hooks.shotCam) G.hooks.shotCam(p.pos.x, p.pos.z, dx, dz, W.range);
  if (hitAny) { G.hooks.hitMark(tg.obj.dead ? 'kill' : crit ? 'crit' : 'hit'); if (tg.obj.dead && G.hooks.feed) G.hooks.feed(tg.isCop ? 'شرطي' : 'مواطن', W.name, crit); }
  if (G.wanted === 0) G.hooks.crime(2, 'ضرب نار في الشارع!');
  persist();
}
const lerpN = (a, b, t) => a + (b - a) * t;
// shooting out of the car window: only one-handed guns (pistol, small machine gun)
export const driveBy = () => { const p = G.player; return !!(p.car && (p.weapon === 'pistol' || p.weapon === 'smg')); };

// ---------------------------------------------------------------- grenades
const nades = [], smokes = [];
const nadeGeo = new THREE.CylinderGeometry(0.055, 0.06, 0.13, 10);
const nadeMat = { frag: new THREE.MeshStandardMaterial({ color: 0x3f4a2c, roughness: 0.6, metalness: 0.3 }), smoke: new THREE.MeshStandardMaterial({ color: 0x8a8f96, roughness: 0.5, metalness: 0.4 }) };
export const inSmoke = (x, z) => smokes.some((s) => s.t > 0 && Math.hypot(s.x - x, s.z - z) < s.r);
export function throwNade(kind) {
  const p = G.player, s = G.save;
  if (!s.nades[kind] || p.car || p.downed || p.hidden || G.state !== 'play') return false;
  s.nades[kind]--; persist();
  G.camera.getWorldDirection(tmp);
  const hl = Math.hypot(tmp.x, tmp.z) || 1, fx = tmp.x / hl, fz = tmp.z / hl;
  const m = new THREE.Mesh(nadeGeo, nadeMat[kind]); m.castShadow = true; scene.add(m);
  const n = { kind, m, x: p.pos.x + fx * 0.6, y: p.pos.y + 1.6, z: p.pos.z + fz * 0.6, vx: fx * 13 + p.vel.x * 0.5, vy: 4.5 + clamp(tmp.y + 0.3, -0.3, 0.8) * 7, vz: fz * 13 + p.vel.z * 0.5, t: kind === 'frag' ? 2.1 : 1.4, spin: 0 };
  nades.push(n); p.yaw = Math.atan2(fx, fz);
  return true;
}
const _np = { x: 0, z: 0 };
function updateNades(dt) {
  for (let i = nades.length - 1; i >= 0; i--) {
    const n = nades[i]; n.t -= dt;
    n.vy -= 17 * dt; n.x += n.vx * dt; n.y += n.vy * dt; n.z += n.vz * dt;
    _np.x = n.x; _np.z = n.z; collide(_np, 0.12);
    if (_np.x !== n.x) { n.vx *= -0.45; n.x = _np.x; } if (_np.z !== n.z) { n.vz *= -0.45; n.z = _np.z; }
    const gy = groundY(n.x, n.z) + 0.065;
    if (n.y < gy) { n.y = gy; if (Math.abs(n.vy) > 1.2) { n.vy = -n.vy * 0.35; Snd.hit(n.x, n.z); } else n.vy = 0; n.vx *= 0.6; n.vz *= 0.6; }
    n.spin += Math.hypot(n.vx, n.vz) * dt * 3;
    n.m.position.set(n.x, n.y, n.z); n.m.rotation.set(n.spin, 0, n.spin * 0.6);
    if (n.t <= 0) { scene.remove(n.m); nades.splice(i, 1); if (n.kind === 'frag') explode(n.x, n.z); else smokes.push({ x: n.x, z: n.z, r: 0.5, t: 13, em: 0 }); }
  }
  for (const s of smokes) {
    if (s.t <= 0) continue;
    s.t -= dt; s.r = Math.min(5.5, s.r + dt * 5); s.em -= dt;
    if (s.em <= 0 && s.t > 2) {
      s.em = 0.09;
      for (let k = 0; k < 2; k++) { const a = R() * 6.283, d = Math.sqrt(R()) * s.r * 0.8; emit(s.x + Math.cos(a) * d, rr(0.4, 2.2), s.z + Math.sin(a) * d, { color: R() < 0.5 ? 0xd8dbe0 : 0xb9bec6, size: rr(2.2, 3.4), life: rr(2.5, 3.5), vy: rr(0.05, 0.3), vx: rr(-0.2, 0.2), vz: rr(-0.2, 0.2), grow: 0.25, opacity: 0.75 }); }
    }
  }
}
function explode(x, z) {
  const p = G.player, y = groundY(x, z) + 0.4;
  emit(x, y + 0.4, z, { color: 0xffb050, size: 4.5, life: 0.25, additive: true, opacity: 1, map: glowTex, grow: 1 });
  muzzleLight.position.set(x, y + 1, z); muzzleLight.intensity = 260;
  for (let k = 0; k < 10; k++) emit(x + rr(-0.6, 0.6), y + rr(0, 0.8), z + rr(-0.6, 0.6), { color: k < 4 ? 0xff7a30 : 0x2b2622, size: rr(1, 2), life: rr(0.6, 1.6), vy: rr(1, 3.5), vx: rr(-2, 2), vz: rr(-2, 2), grow: 1.2, additive: k < 4, opacity: k < 4 ? 0.9 : 0.7 });
  sparks(x, y, z); sparks(x, y + 0.3, z);
  Snd.crash(x, z, 1.5); scare(x, z, 50);
  if (G.hooks.shake) G.hooks.shake(Math.max(0.15, 0.6 - Math.hypot(p.pos.x - x, p.pos.z - z) * 0.03));
  const R0 = 7;
  for (const c of G.cops) {
    if (c.dead) continue;
    const d = Math.hypot(c.h.g.position.x - x, c.h.g.position.z - z); if (d > R0 || !los(x, z, c.h.g.position.x, c.h.g.position.z)) continue;
    const dmg = 130 * (1 - d / R0); hurtCop(c, dmg); blood(c.h.g.position.x, 1.1, c.h.g.position.z, 0, 0, 6);
    if (G.hooks.dmgNum) G.hooks.dmgNum(c.h.g.position.x, 1.6, c.h.g.position.z, dmg, false);
    if (c.dead && G.hooks.feed) G.hooks.feed('شرطي', 'قنبلة', false);
  }
  for (const c of G.civs) { const d = Math.hypot(c.h.g.position.x - x, c.h.g.position.z - z); if (d < 6) { knock(c.h, 5); c.flee = 9; } }
  for (const m of [...G.gang]) { const d = Math.hypot(m.h.g.position.x - x, m.h.g.position.z - z); if (d < R0) hurtMember(m, 60 * (1 - d / R0)); }
  const dp = Math.hypot(p.pos.x - x, p.pos.z - z);
  if (dp < R0 && !p.car && los(x, z, p.pos.x, p.pos.z)) damagePlayer(85 * (1 - dp / R0), 'nade');
  if (G.cops.some((c) => !c.dead && Math.hypot(c.h.g.position.x - x, c.h.g.position.z - z) < 30)) G.hostile = true;
  G.hooks.crime(Math.max(3, G.wanted), 'فجّرت قنبلة!');
}

// ---------------------------------------------------------------- police shooting at the player
export function copShot(c, hit, member) {
  const p = G.player, g = c.h.g;
  if (member) {
    const t = member.h.g.position, dx = t.x - g.position.x, dz = t.z - g.position.z, d = Math.hypot(dx, dz) || 1;
    const mx = g.position.x + (dx / d) * 0.9 + (dz / d) * 0.31, mz = g.position.z + (dz / d) * 0.9 - (dx / d) * 0.31, my = g.position.y + 1.5;
    flash(mx, my, mz); Snd.gun('pistol', g.position.x, g.position.z);
    if (hit) { tracer(mx, my, mz, t.x, 1.2, t.z); Snd.hit(t.x, t.z); blood(t.x, 1.2, t.z, dx / d, dz / d, 5); hurtMember(member, rr(14, 24)); }
    else tracer(mx, my, mz, t.x + rr(-2, 2), rr(0.2, 2), t.z + rr(-2, 2));
    return;
  }
  const dx = p.pos.x - g.position.x, dz = p.pos.z - g.position.z, d = Math.hypot(dx, dz) || 1;
  if (hit && (inSmoke(p.pos.x, p.pos.z) || inSmoke(g.position.x, g.position.z))) hit = false; // they cannot see you in the smoke
  const mx = g.position.x + (dx / d) * 0.9 + (dz / d) * 0.31, mz = g.position.z + (dz / d) * 0.9 - (dx / d) * 0.31, my = g.position.y + 1.5;
  flash(mx, my, mz);
  Snd.gun('pistol', g.position.x, g.position.z);
  if (hit) {
    tracer(mx, my, mz, p.pos.x, p.pos.y + 1.2, p.pos.z);
    if (p.car) { p.car.hp -= 3; Snd.hit(p.pos.x, p.pos.z); if (p.car.hp < 25) damagePlayer(5, 'gun'); }
    else { damagePlayer(rr(8, 13), 'gun'); blood(p.pos.x, p.pos.y + 1.2, p.pos.z, dx / d, dz / d, 5); if (G.hooks.dmgDir) G.hooks.dmgDir(g.position.x, g.position.z); }
  } else {
    const ox = rr(-2, 2), oz = rr(-2, 2);
    tracer(mx, my, mz, p.pos.x + ox, p.pos.y + rr(0.2, 2), p.pos.z + oz);
    if (R() < 0.4) Snd.ricochet(p.pos.x + ox, p.pos.z + oz);
  }
}
// a gang member shoots at a cop
export function memberShot(m, c, hit) {
  const g = m.h.g, t = c.h.g.position;
  const dx = t.x - g.position.x, dz = t.z - g.position.z, d = Math.hypot(dx, dz) || 1;
  const mx = g.position.x + (dx / d) * 0.9 - (dz / d) * 0.3, mz = g.position.z + (dz / d) * 0.9 + (dx / d) * 0.3, my = g.position.y + 1.4;
  flash(mx, my, mz);
  Snd.gun('pistol', g.position.x, g.position.z);
  scare(g.position.x, g.position.z, 30);
  G.hostile = true;
  if (hit) { tracer(mx, my, mz, t.x, 1.3, t.z); hurtCop(c, 28); Snd.hit(t.x, t.z); blood(t.x, 1.25, t.z, dx / d, dz / d, 5); }
  else tracer(mx, my, mz, t.x + rr(-2, 2), rr(0.3, 2), t.z + rr(-2, 2));
}
export function damagePlayer(dmg, src) {
  const p = G.player;
  if (G.state !== 'play' || p.downed) return;
  if (src === 'car' && p.hurtT > 0) return;
  const s = G.save;
  // helmet first (makes the hit smaller and wears a little), then the vest takes its share
  if (s.helm > 0 && s.helmLv > 0) { dmg *= 1 - HELMS[s.helmLv].red; s.helm = Math.max(0, s.helm - dmg * 0.35); if (s.helm <= 0) G.hooks.toast('الخوذة اتكسرت!', 'bad'); }
  const a = s.vestLv > 0 ? Math.min(s.armor, dmg * VESTS[s.vestLv].abs) : 0;
  s.armor -= a; p.hp -= dmg - a; p.hurtT = 0.6; p.regenT = 6;
  if (a > 0 && s.armor <= 0) G.hooks.toast('الصديري اتقطع!', 'bad');
  Snd.hurt(); G.hooks.hurtFlash();
  if (p.hp <= 0) { p.hp = 0; G.hooks.playerDown(); }
}
// nitro flames from the exhaust
export function flame(c) {
  const bx = c.x - Math.cos(c.h) * 2.4, bz = c.z - Math.sin(c.h) * 2.4;
  emit(bx, 0.45, bz, { color: R() < 0.5 ? 0x4aa8ff : 0xffa040, size: 0.45, life: 0.22, vx: -Math.cos(c.h) * 4 + c.vx * 0.8, vz: -Math.sin(c.h) * 4 + c.vz * 0.8, grow: 0.4, additive: true, opacity: 0.9, map: glowTex });
}

// a shot fired by the other player in a two-player game: flash, sound and a tracer to the first wall
export function remoteShot(kind, mx, my, mz, dx, dz, range) {
  flash(mx, my, mz); Snd.gun(kind, mx, mz);
  const ex = mx + dx * range, ez = mz + dz * range, t = rayWall(mx, mz, ex, ez), hx = lerpN(mx, ex, t), hz = lerpN(mz, ez, t);
  tracer(mx, my, mz, hx, my, hz); if (t < 1) sparks(hx, my, hz);
  scare(mx, mz, 30);
}
