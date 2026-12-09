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
// lock-on reticle that sits on whoever you would hit
const lockTex = canvasTex(128, 128, (g) => {
  g.strokeStyle = '#fff'; g.lineWidth = 8; g.lineCap = 'round';
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; g.beginPath(); g.arc(64, 64, 44, a - 0.42, a + 0.42); g.stroke(); }
  g.fillStyle = '#fff'; g.beginPath(); g.arc(64, 64, 6, 0, Math.PI * 2); g.fill();
});
let lockS = null, lockT = 0;
export function setupFX(sc) {
  scene = sc;
  lockS = new THREE.Sprite(new THREE.SpriteMaterial({ map: lockTex, depthTest: false, transparent: true, fog: false, toneMapped: false }));
  lockS.renderOrder = 12; lockS.visible = false; scene.add(lockS);
  scene.add(muzzleLight);
  for (let i = 0; i < 90; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false }));
    s.visible = false; scene.add(s); parts.push({ s, life: 0, max: 1, vx: 0, vy: 0, vz: 0, grow: 0 });
  }
  for (let i = 0; i < 12; i++) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 1], 3));
    const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xffe2a0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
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
export function tracer(ax, ay, az, bx, by, bz) {
  const t = tracers.find((q) => q.life <= 0) || tracers[0];
  const a = t.l.geometry.attributes.position; a.setXYZ(0, ax, ay, az); a.setXYZ(1, bx, by, bz); a.needsUpdate = true;
  t.l.visible = true; t.life = 0.06;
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
  for (const t of tracers) { if (t.life > 0) { t.life -= dt; if (t.life <= 0) t.l.visible = false; } }
  for (const st of stains) if (st.life > 0) { st.life -= dt; st.m.material.opacity = Math.min(0.75, st.life / 3); if (st.life <= 0) st.m.visible = false; }
  muzzleLight.intensity = Math.max(0, muzzleLight.intensity - dt * 400);
  updateNades(dt);
}

// ---------------------------------------------------------------- aiming
const tmp = new THREE.Vector3();
function findTarget(range) {
  const p = G.player, cam = G.camera, W = p.weapon && WEAPONS[p.weapon];
  // how close to the middle of the screen someone must be: aim help on gives a wide cone, a scope needs real aiming
  const coneMin = p.ads && W && W.scope ? 0.992 : p.ads ? (G.save.aimHelp === false ? 0.975 : 0.93) : G.save.aimHelp === false ? 0.9 : 0.55;
  cam.getWorldDirection(tmp); const ax = tmp.x, az = tmp.z, al = Math.hypot(ax, az) || 1;
  let best = null, bs = 1e9;
  const consider = (obj, x, z, isCop) => {
    const dx = x - p.pos.x, dz = z - p.pos.z, d = Math.hypot(dx, dz);
    if (d > range || d < 0.3) return;
    const cos = (dx * ax + dz * az) / (d * al);
    if (cos < coneMin) return;
    if (!los(p.pos.x, p.pos.z, x, z)) return;
    const score = (1 - cos) * 3 + d / range - (isCop ? 0.6 : 0);
    if (score < bs) { bs = score; best = { obj, x, z, d, isCop }; }
  };
  for (const c of G.cops) if (!c.dead) consider(c, c.h.g.position.x, c.h.g.position.z, true);
  for (const c of G.civs) if (c.h.down <= 0) consider(c, c.h.g.position.x, c.h.g.position.z, false);
  return best;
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
  for (const k of Object.keys(p.guns)) p.guns[k].visible = !p.car && !p.hidden && !p.h.em && p.weapon === k;
  if (p.reloadT > 0) {
    p.reloadT -= dt;
    if (p.reloadK !== p.weapon) p.reloadT = 0;
    else if (p.reloadT <= 0) { p.mag[p.reloadK] = Math.min(WEAPONS[p.reloadK].mag, G.save.ammo[p.reloadK]); Snd.reload(); }
  }
  // lock-on: show who the next shot goes to
  lockT -= dt;
  const db = driveBy(), armed = p.weapon && (!p.car || db) && !p.hidden && !p.downed;
  if (armed && lockT <= 0) { lockT = 0.08; p.lock = findTarget(WEAPONS[p.weapon].range); }
  if (!armed) p.lock = null;
  if (lockS) {
    const L = p.lock;
    lockS.visible = !!L && (p.aimT > 0 || G.wanted > 0 || I.fire);
    if (lockS.visible) {
      const pos = L.obj.h.g.position, s = 0.9 + Math.sin(G.time * 10) * 0.06;
      lockS.position.set(pos.x, pos.y + 1.15, pos.z); lockS.scale.set(s, s, 1);
      lockS.material.color.set(L.isCop ? 0xff3d52 : 0xffffff); lockS.material.rotation = G.time * 1.5;
    }
  }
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
  const tg = p.lock && !p.lock.obj.dead ? p.lock : findTarget(W.range);
  let hitAny = false, crit = false;
  let dx, dz;
  if (tg) { dx = tg.x - p.pos.x; dz = tg.z - p.pos.z; }
  else { G.camera.getWorldDirection(tmp); dx = tmp.x; dz = tmp.z; }
  const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
  if (!p.car) p.yaw = Math.atan2(dx, dz);
  const rx = dz, rz = -dx; // right of the aim direction
  const mx = p.pos.x + dx * (p.car ? 1.3 : 0.95) - rx * 0.31, my = p.pos.y + (p.car ? 1.25 : 1.5), mz = p.pos.z + dz * (p.car ? 1.3 : 0.95) - rz * 0.31;
  flash(mx, my, mz);
  Snd.gun(p.weapon, p.pos.x, p.pos.z);
  scare(p.pos.x, p.pos.z, 40);
  if (G.hooks.mpShot) G.hooks.mpShot(p.weapon, mx, my, mz, dx, dz, W.range);
  // stance: aiming down the sights and crouching steady the gun, jumping and running spoil it
  const mv = Math.hypot(p.vel.x, p.vel.z);
  const accK = p.car ? 0.7 : (p.ads ? 1.25 : 1) * (p.crouch ? 1.12 : 1) * (p.air ? 0.55 : 1) * (!p.ads && mv > 5.5 ? 0.85 : 1);
  const headP = W.pellets === 1 ? (p.ads ? (W.scope ? 0.55 : 0.32) : 0.12) + (p.crouch ? 0.06 : 0) : 0;
  for (let k = 0; k < W.pellets; k++) {
    const hitP = tg ? Math.min(0.97, W.acc * accK * (1 - (tg.d / W.range) * (p.ads ? 0.25 : 0.45))) : 0;
    if (tg && R() < hitP) {
      tracer(mx, my, mz, tg.x, 1.3, tg.z);
      hitAny = true;
      // a clean head hit now and then does double damage
      const head = R() < headP; if (head) crit = true;
      const dmg = W.dmg * (head ? 2 : 1) * (W.pellets > 1 ? 1 - tg.d / (W.range * 1.4) : 1);
      if (G.hooks.dmgNum) G.hooks.dmgNum(tg.x, head ? 2.0 : 1.5, tg.z, dmg, head);
      if (tg.isCop) { hurtCop(tg.obj, dmg); if (copHitCd <= 0) { copHitCd = 4; G.hooks.crime(Math.min(5, Math.max(3, G.wanted + 1)), 'ضربت نار على البوليس!', true); } }
      else { knock(tg.obj.h, 5); tg.obj.flee = 9; G.hooks.crime(Math.max(2, G.wanted), 'ضربت نار على مواطن!'); }
      Snd.hit(tg.x, tg.z);
      blood(tg.x, head ? 1.65 : 1.25, tg.z, dx, dz, head ? 11 : 7);
    } else {
      const sp = 0.12 + (1 - W.acc) * 0.3;
      const a = Math.atan2(dz, dx) + rr(-sp, sp), ex = p.pos.x + Math.cos(a) * W.range, ez = p.pos.z + Math.sin(a) * W.range;
      const t = rayWall(mx, mz, ex, ez), hx = lerpN(mx, ex, t), hz = lerpN(mz, ez, t);
      tracer(mx, my, mz, hx, my + rr(-0.3, 0.2), hz);
      if (t < 1) { sparks(hx, my, hz); if (R() < 0.4) Snd.ricochet(hx, hz); }
    }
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
