// Gang HQ life: the sliding gate, the walk-in house, garage auto-parking, your own car, paid guards, and the drug farms.
import { G, R, rr, pick, clamp, lerp, damp, angLerp, los, groundY, collide, persist, MY_CARS, DRUGS, DIST_CUT, DIST_SEC } from './core.js';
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
// two men on a farm work a quarter faster
export const farmSpeed = (b) => (b.men >= 2 ? 0.75 : 1);
export function farmState(type) {
  const b = S().biz[type], D = DRUGS[type], t = now(), sp = farmSpeed(b);
  const growK = b.field === 'grow' ? clamp((t - b.t0) / (D.grow * 1000 * sp), 0, 1) : b.field === 'ready' ? 1 : 0;
  const procK = b.proc > 0 ? clamp((t - b.t1) / (D.proc * 1000 * sp), 0, 1) : 0;
  return { b, D, growK, procK, growLeft: Math.ceil((1 - growK) * D.grow * sp), procLeft: Math.ceil((1 - procK) * D.proc * sp) };
}
let farmT = 0;
function updateFarms(dt) {
  farmT -= dt; if (farmT > 0) return; farmT = 0.5;
  for (const type of Object.keys(DRUGS)) {
    const before = S().biz[type].done || 0;
    if (autoRun(type)) { persist(); const d = S().biz[type].done || 0; if (d > before) G.hooks.toast(DRUGS[type].farm + ': رجالتك جهّزوا بضاعة · الجاهز ' + d, 'good'); }
    const f = farmState(type), b = f.b;
    if (b.field === 'grow' && f.growK >= 1) { b.field = 'ready'; persist(); G.hooks.toast(DRUGS[type].farm + ': المحصول جاهز!', 'good'); }
    if (b.proc > 0 && f.procK >= 1) { b.done = (b.done || 0) + b.proc; b.proc = 0; persist(); G.hooks.toast(DRUGS[type].farm + ': التجهيز خلص، روح خد البضاعة', 'good'); }
    syncWorkers(type);
    setFarmGrowth(type, b.own ? (b.field === 'ready' ? 1 : b.field === 'grow' ? Math.max(0.02, f.growK) : 0) : 0);
  }
}
// farm run by your men: plant -> harvest -> process on their own while the budget lasts.
// Replays every step at its real time, so it also catches up after the game was closed.
export function autoRun(type, t = now()) {
  const b = S().biz[type], D = DRUGS[type];
  if (!b.own || !(b.men > 0)) return false;
  const sp = farmSpeed(b), g = D.grow * 1000 * sp, pr = D.proc * 1000 * sp;
  let changed = false;
  for (let it = 0; it < 500; it++) {
    let step = false;
    if (b.field === 'grow' && b.t0 + g <= t) { b.field = 'ready'; b.free = b.t0 + g; step = true; }
    if (b.field === 'ready') { b.raw += D.yield; b.field = 'empty'; b.rawAt = b.free = Math.min(t, b.free || t); step = true; }
    if (b.proc > 0 && b.t1 + pr <= t) { b.done = (b.done || 0) + b.proc; b.pfree = b.t1 + pr; b.proc = 0; step = true; }
    if (!(b.proc > 0) && b.raw > 0) { b.proc = b.raw; b.raw = 0; b.t1 = Math.min(t, Math.max(b.pfree || 0, b.rawAt || t)); step = true; }
    if (b.field === 'empty' && b.fund >= D.batch) { b.fund -= D.batch; b.field = 'grow'; b.t0 = Math.min(t, Math.max(b.free || 0, b.fundAt || 0)); step = true; }
    if (!step) break;
    changed = true;
  }
  return changed;
}
// the distributor sells what you hand him, a unit every few seconds, and keeps his cut
export function distRun(t = now()) {
  const d = S().dist, n = Object.keys(DRUGS).reduce((a, k) => a + d[k], 0);
  if (n <= 0) { d.t = t; return 0; }
  let sold = Math.floor((t - d.t) / (DIST_SEC * 1000)), cash = 0;
  if (sold <= 0) return 0;
  d.t += sold * DIST_SEC * 1000;
  for (const k of ['coke', 'shabu', 'hash']) {
    const m = Math.min(sold, d[k]); if (m <= 0) continue;
    d[k] -= m; sold -= m;
    cash += Math.round(m * ((DRUGS[k].retail[0] + DRUGS[k].retail[1]) / 2) * (1 - DIST_CUT));
  }
  d.cash += cash;
  return cash;
}
export const distLeft = () => Object.keys(DRUGS).reduce((a, k) => a + S().dist[k], 0);

// ---------------------------------------------------------------- the office clerk behind the desk
export function spawnOfficeNPC() {
  if (G.officeNPC || !G.officeDesk) return;
  const h = makeHuman({ skin: '#c68f63', shirt: '#e8e4dc', jacket: '#2a2f3e', pants: '#2a2f3e', collar: true, shoes: '#111', hair: '#1b130d', mustache: '#1b130d', glasses: true, watch: true });
  h.g.position.set(G.officeDesk.x, 0.22, G.officeDesk.z); h.g.rotation.y = 0;
  G.scene.add(h.g); G.officeNPC = h;
}

// wholesale price per unit at the dealer (cheaper than retail, but all at once and safe)
export const wholesale = (type) => Math.round(((DRUGS[type].retail[0] + DRUGS[type].retail[1]) / 2) * 0.6);
export const carriedDrugs = () => Object.values(S().prod).reduce((a, b) => a + b, 0);

// your men working on the farm (visible when you visit)
const workers = { hash: [], coke: [], shabu: [] };
function syncWorkers(type) {
  const want = S().biz[type].own ? S().biz[type].men || 0 : 0, L = workers[type], F = G.farms[type];
  while (L.length > want) G.scene.remove(L.pop().h.g);
  while (L.length < want) {
    const i = L.length, pl = F.plants[(i * 13 + 5) % F.plants.length];
    const h = makeHuman({ skin: pick(SKINS), shirt: pick(['#c22d36', '#3a5a2a', '#5a4a3a']), pants: '#2a2a2e', shoes: '#111', hair: '#1b130d', cap: i ? '#c22d36' : null, shortSleeve: true });
    h.g.position.set(pl[0] + 0.8, 0.22, pl[1] + 0.6); h.g.rotation.y = rr(0, 6.28); G.scene.add(h.g);
    L.push({ h, t: rr(0, 3) });
  }
}
function animWorkers(dt) {
  for (const L of Object.values(workers)) for (const w of L) {
    if (Math.hypot(w.h.g.position.x - G.player.pos.x, w.h.g.position.z - G.player.pos.z) > 70) continue;
    animHuman(w.h, 0, dt); w.t += dt;
    w.h.spine.rotation.x = 0.5 + Math.sin(w.t * 2) * 0.15; w.h.armR.rotation.x = -0.9 + Math.sin(w.t * 4) * 0.5; w.h.armL.rotation.x = -0.6;
  }
}
let distT = 0;
export function updateHQ(dt) {
  distT -= dt; if (distT <= 0) { distT = 1; if (distRun() > 0) persist(); }
  animWorkers(dt);
  if (G.officeNPC) { animHuman(G.officeNPC, 0, dt); G.officeNPC.head.rotation.y = Math.sin(G.time * 0.5) * 0.5; }
  updateGate(dt); updateHouse(); updateGarage(dt); updateGuards(dt); updateFarms(dt);
}
