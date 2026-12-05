// Gang HQ life: the sliding gate, the walk-in house, garage auto-parking, your own car, paid guards, and the drug farms.
import { G, R, rr, pick, clamp, lerp, damp, angLerp, los, groundY, collide, persist, MY_CARS, DRUGS } from './core.js';
import { makeHuman, holdInHand, makeGun, animHuman } from './actors.js';
import { spawnOwnedCar, removeOwnedCar } from './vehicles.js';
import { setFarmGrowth } from './world.js';
import { Snd } from './audio.js';

const S = () => G.save;
const inBox = (b, x, z, m = 0) => x > b.x0 - m && x < b.x1 + m && z > b.z0 - m && z < b.z1 + m;
export const inHouse = (x, z) => !!G.hqHouse && inBox(G.hqHouse, x, z, -0.2);
export const inHQ = (x, z) => { const b = G.hq && G.hq.block; return !!b && inBox(b, x, z, -2.4); };

// ---------------------------------------------------------------- gate
function updateGate(dt) {
  const gt = G.hqGate, p = G.player; if (!gt) return;
  const dx = p.pos.x - gt.x, dz = p.pos.z - gt.z, d = Math.hypot(dx, dz);
  // opens for you (on foot or in a car); closes behind you once you are clear of the opening
  let want = d < (p.car ? 17 : 6.5) ? 1 : 0;
  // hiding inside from the police on foot: keep it shut unless you walk right up to it
  if (G.wanted > 0 && !p.car && inHQ(p.pos.x, p.pos.z) && p.pos.z < gt.z - 2.2) want = 0;
  const inGap = Math.abs(dx) < gt.w / 2 + 1.5 && Math.abs(dz) < 3.6;
  for (const c of G.cars) if (c.kind !== 'traffic' && Math.abs(c.x - gt.x) < gt.w / 2 + 1 && Math.abs(c.z - gt.z) < 3.4 && gt.open > 0.1) want = 1;
  if (inGap && gt.open > 0.1) want = 1;
  const prev = gt.open;
  gt.open = clamp(gt.open + (want ? 1 : -1) * dt * 0.9, 0, 1);
  if (prev === 0 && gt.open > 0) Snd.doorOpen(gt.x, gt.z);
  if (prev === 1 && gt.open < 1) Snd.doorShut(gt.x, gt.z);
  gt.mesh.position.x = gt.x - gt.open * (gt.w - 0.4);
  gt.col.off = gt.open > 0.65;
}

// ---------------------------------------------------------------- house: roof off while you are inside
function updateHouse() {
  const p = G.player, H = G.hqHouse; if (!H) return;
  const inside = !p.car && inHouse(p.pos.x, p.pos.z);
  if (G.indoors !== inside) { G.indoors = inside; for (const m of H.roof) m.visible = !inside; }
}

// ---------------------------------------------------------------- garage: a car rolling in brakes and parks itself
function updateGarage(dt) {
  const p = G.player, c = p.car, gr = G.garage; if (!gr) return;
  if (!c) return;
  const inside = c.x > gr.x0 && c.x < gr.x1 && c.z > gr.z0 && c.z < gr.z1 - 1.5;
  if (!inside) { c.inGarage = false; c.parkT = 0; return; }
  if (c.inGarage) return;
  c.parkT = (c.parkT || 0) + dt;
  const k = damp(4, dt);
  const want = Math.sin(c.h) >= 0 ? Math.PI / 2 : -Math.PI / 2;
  c.vx = lerp(c.vx, 0, k * 1.5); c.vz = lerp(c.vz, 0, k * 1.5); c.fwd = lerp(c.fwd, 0, k * 1.5);
  c.x = lerp(c.x, gr.px, k); c.z = lerp(c.z, gr.pz, k); c.h = angLerp(c.h, want, k);
  c.braking = true;
  if (c.parkT > 1.3 || (Math.hypot(c.x - gr.px, c.z - gr.pz) < 0.15 && Math.abs(c.fwd) < 0.3)) {
    c.x = gr.px; c.z = gr.pz; c.h = want; c.vx = c.vz = c.fwd = 0; c.inGarage = true;
    G.hooks.toast('ركنت في الجراج 🅿️', 'good');
    if (c.mine && c.hp < c.hpMax) { c.hp = c.hpMax; G.hooks.toast('ركنت في الجراج.. والميكانيكي صلّح عربيتك', 'good'); }
  }
}

// ---------------------------------------------------------------- your own car
export function ensureMyCar(force = false) {
  const s = S(), p = G.player;
  const def = MY_CARS.find((d) => d.body === s.myCar);
  if (!def || !G.garage) return;
  let c = G.myCarObj;
  if (c && !G.cars.includes(c)) c = null;
  const busy = c && p.car === c;
  if (c && !busy && (c.hp <= 0 || c.kind === 'wreck' || c.body !== def.body || (force && Math.hypot(c.x - G.garage.px, c.z - G.garage.pz) > 2))) { removeOwnedCar(c); c = null; }
  if (!c) {
    c = spawnOwnedCar(def, G.garage.px, G.garage.pz, Math.PI / 2);
    c.body = def.body; c.inGarage = true; G.myCarObj = c;
  }
}

// ---------------------------------------------------------------- guards
const GUARD_LOOK = [
  { shirt: '#1d1e24', jacket: '#2a2d33', pants: '#1d1e24', cap: '#111', beard: '#1b130d', hair: '#1b130d', glasses: true },
  { shirt: '#2a2d33', pants: '#1d1e24', mustache: '#1b130d', hair: '#1b130d', heavy: true, belt: true },
  { shirt: '#3a2e22', jacket: '#1d1e24', pants: '#2a2a2e', cap: '#3a2e22', stubble: true, hair: '#2a1d14' },
];
const SKINS = ['#c68f63', '#b37a52', '#d6a27a', '#9a6440'];
export function syncGuards() {
  const s = S(), want = s.base > 0 ? Math.min(s.guards, G.guardPosts.length) : 0;
  while (G.guardsL.length > want) { const m = G.guardsL.pop(); G.scene.remove(m.h.g); }
  while (G.guardsL.length < want) {
    const k = G.guardsL.length, post = G.guardPosts[k];
    const h = makeHuman(Object.assign({ skin: pick(SKINS), shoes: '#111' }, GUARD_LOOK[k % GUARD_LOOK.length]));
    const kind = k % 2 ? 'smg' : 'shotgun', gun = makeGun(kind); holdInHand(h, gun);
    h.g.position.set(post[0], 0.22, post[1]); h.g.rotation.y = 0;
    G.scene.add(h.g);
    G.guardsL.push({ h, gun, post, kind, fireT: rr(0.3, 1), hp: 120, guard: true, look: 0 });
  }
}
// guards in reach of the player (they count as backup when you go down near the HQ)
export const guardsNear = (x, z, r = 40) => G.guardsL.filter((m) => m.hp > 0 && Math.hypot(m.h.g.position.x - x, m.h.g.position.z - z) < r).length;
function guardTarget(m) {
  let best = null, bd = 32;
  const g = m.h.g.position;
  for (const c of G.cops) { if (c.dead) continue; const d = Math.hypot(c.h.g.position.x - g.x, c.h.g.position.z - g.z); if (d < bd && los(g.x, g.z, c.h.g.position.x, c.h.g.position.z)) { bd = d; best = c; } }
  return best ? { c: best, d: bd } : null;
}
function updateGuards(dt) {
  for (const m of G.guardsL) {
    const g = m.h.g, pos = g.position;
    if (m.h.down > 0) { animHuman(m.h, 0, dt); continue; }
    // defend the HQ: shoot police that come near while you are wanted
    const tg = G.wanted > 0 ? guardTarget(m) : null;
    m.gun.visible = true;
    let spd = 0, aim = false;
    if (tg) {
      aim = true; g.rotation.y = Math.atan2(tg.c.h.g.position.x - pos.x, tg.c.h.g.position.z - pos.z);
      m.fireT -= dt;
      if (m.fireT <= 0) { m.fireT = m.kind === 'smg' ? rr(0.35, 0.6) : rr(0.9, 1.3); G.hooks.memberShot(m, tg.c, R() < 0.6 * (1 - tg.d / 40)); }
    } else {
      const dx = m.post[0] - pos.x, dz = m.post[1] - pos.z, d = Math.hypot(dx, dz);
      if (d > 0.3) { spd = Math.min(3, d * 2); pos.x += (dx / d) * spd * dt; pos.z += (dz / d) * spd * dt; collide(pos, 0.4); g.rotation.y = angLerp(g.rotation.y, Math.atan2(dx, dz), damp(8, dt)); }
      else {
        // look around now and then
        m.look -= dt; if (m.look <= 0) { m.look = rr(3, 7); m.lookYaw = rr(-0.9, 0.9); }
        g.rotation.y = angLerp(g.rotation.y, m.lookYaw || 0, damp(2, dt));
      }
    }
    pos.y = groundY(pos.x, pos.z);
    animHuman(m.h, spd, dt, aim);
  }
}
// a guard is hit (called from the shared member damage code)
export function guardDown(m) {
  const i = G.guardsL.indexOf(m); if (i >= 0) G.guardsL.splice(i, 1);
  S().guards = Math.max(0, S().guards - 1); persist();
  G.hooks.toast('حارس من حراس المقر وقع! فاضل ' + G.guardsL.length, 'bad');
}

// ---------------------------------------------------------------- drug farms: grow -> harvest -> process -> collect -> sell
export const now = () => Date.now();
export function farmState(type) {
  const b = S().biz[type], D = DRUGS[type], t = now();
  const growK = b.field === 'grow' ? clamp((t - b.t0) / (D.grow * 1000), 0, 1) : b.field === 'ready' ? 1 : 0;
  const procK = b.proc > 0 ? clamp((t - b.t1) / (D.proc * 1000), 0, 1) : 0;
  return { b, D, growK, procK, growLeft: Math.ceil((1 - growK) * D.grow), procLeft: Math.ceil((1 - procK) * D.proc) };
}
let farmT = 0;
function updateFarms(dt) {
  farmT -= dt; if (farmT > 0) return; farmT = 0.5;
  for (const type of Object.keys(DRUGS)) {
    const f = farmState(type), b = f.b;
    if (b.field === 'grow' && f.growK >= 1) { b.field = 'ready'; persist(); G.hooks.toast(DRUGS[type].farm + ': المحصول جاهز!', 'good'); }
    if (b.proc > 0 && f.procK >= 1) { b.done = (b.done || 0) + b.proc; b.proc = 0; persist(); G.hooks.toast(DRUGS[type].farm + ': التجهيز خلص، روح خد البضاعة', 'good'); }
    setFarmGrowth(type, b.own ? (b.field === 'ready' ? 1 : b.field === 'grow' ? Math.max(0.02, f.growK) : 0) : 0);
  }
}
// wholesale price per unit at the dealer (cheaper than retail, but all at once and safe)
export const wholesale = (type) => Math.round(((DRUGS[type].retail[0] + DRUGS[type].retail[1]) / 2) * 0.6);
export const carriedDrugs = () => Object.values(S().prod).reduce((a, b) => a + b, 0);

export function updateHQ(dt) {
  updateGate(dt); updateHouse(); updateGarage(dt); updateGuards(dt); updateFarms(dt);
}
