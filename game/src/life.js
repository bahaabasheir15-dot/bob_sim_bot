// A living city: customers walk into the shops near you, browse, pay and leave; banks have a guard and a
// second teller, jewellers a second seller; people sit at the pavement cafés and sellers stand at their carts.
// Everyone reacts to a robbery (they crouch, then run out once it is over).
// Customers and café people come from small pools that follow the player, so the cost stays flat.
import { G, R, rr, pick, angLerp, damp } from './core.js';
import { makeHuman, animHuman, pose, civLook, makeGun, holdInHand } from './actors.js';
import { inRoom } from './world.js';

const POOL = 7, SITTERS = 6, WANT = { kiosk: 2, jewel: 2, bank: 3, hardware: 2 };
const L = { cust: [], sit: [], staff: [], vend: [], tick: 0 };
const toW = (r, lx, lz) => [r.cx + r.nz * lx + r.nx * lz, r.cz - r.nx * lx + r.nz * lz];
const yawOf = (dx, dz) => Math.atan2(dx, dz);
function person(o) { const h = makeHuman(o || civLook()); h.g.visible = false; G.scene.add(h.g); return h; }
const pdist = (x, z) => Math.hypot(x - G.player.pos.x, z - G.player.pos.z);

export const lifeDebug = L;
export function setupLife() {
  for (let i = 0; i < POOL; i++) L.cust.push({ h: person(), t: null, st: 'off', path: [], spot: -1, wait: 0, sp: 1.2 });
  for (let i = 0; i < SITTERS; i++) L.sit.push({ h: person(), cafe: null, seat: -1, st: 'off', fx: 0, fz: 0, t: 0 });
  for (const t of G.targets) {
    const r = t.room; if (!r) continue;
    const add = (lx, lz, fx, fz, kind, o) => {
      const h = person(o); const [x, z] = toW(r, lx, lz); h.g.position.set(x, 0.22, z);
      const [ax, az] = toW(r, lx + fx, lz + fz); h.g.rotation.y = yawOf(ax - x, az - z);
      L.staff.push({ h, t, kind, scared: 0, done: false, ph: R() * 10 }); return h;
    };
    const look = (shirt) => ({ female: R() < 0.4, skin: pick(['#8d5a3b', '#b07a52', '#c99673', '#6e4630']), shirt, pants: '#24242a', shoes: '#111', hair: '#1b130d', shadow: false });
    if (t.type === 'bank') {
      const g = add(-1.7, -0.6, 1, -0.3, 'guard', { skin: '#8d5a3b', shirt: '#2a2a30', pants: '#1c1f2c', shoes: '#111', cap: '#1d1f2a', badge: '#e8c14a', shadow: false });
      const gun = makeGun('pistol'); holdInHand(g, gun);
      add(-1.85, -r.D + 0.72, 0, 1, 'teller', look('#2a3550'));
    } else if (t.type === 'jewel') add(1.5, -r.D + 0.72, 0, 1, 'teller', look('#1d1d22'));
  }
  for (const c of G.carts || []) {
    const h = person({ ...civLook(), robe: null, skirt: null, female: false, shirt: pick(['#f2ece0', '#3d5a40', '#7fa6c8']), kufi: R() < 0.5 ? '#f2efe6' : null });
    h.g.position.set(c.vx, 0.22, c.vz); h.g.rotation.y = c.yaw;
    L.vend.push({ h, c, ph: R() * 10 });
  }
}

// is something scary happening at this shop?
function threat(t) {
  const p = G.player;
  if (p.robTarget === t || (p.crack && p.crack.t === t)) return true;
  if (t.cd > 0 && t.cd > t.tt.cd - 25) return true;
  const inside = inRoom(t, p.pos.x, p.pos.z, -1.5);
  return inside && ((p.weapon && p.aimT > 0) || G.wanted > 0);
}
function free(c) { c.st = 'off'; c.t = null; c.spot = -1; c.h.g.visible = false; }
function goTo(c, pts, next, sp = 1.2) { c.path = pts; c.next = next; c.sp = sp; c.st = 'walk'; }
function exitPath(c, run) {
  const r = c.t.room, g = c.h.g, side = R() < 0.5 ? -1 : 1;
  return [[g.position.x, g.position.z], toW(r, 0, -0.6), toW(r, 0, 1.4), toW(r, side * (run ? 12 : 5), 2.0)];
}
function spawnCustomer(c, t) {
  const r = t.room, used = new Set(L.cust.filter((q) => q.t === t).map((q) => q.spot));
  const freeSpots = r.spots.map((_, i) => i).filter((i) => !used.has(i));
  if (!freeSpots.length) return;
  const si = pick(freeSpots), sp = r.spots[si], side = R() < 0.5 ? -1 : 1;
  c.t = t; c.spot = si; c.h.g.visible = true;
  const [x, z] = toW(r, side * 5, 2.0); c.h.g.position.set(x, 0.22, z);
  goTo(c, [toW(r, side * 1.2, 1.6), toW(r, 0, 0.9), toW(r, 0, -0.6), toW(r, sp[0], sp[1])], 'stay', rr(1.05, 1.35));
}
function updateCustomer(c, dt) {
  const t = c.t, g = c.h.g, danger = threat(t);
  if (danger && (c.st === 'walk' || c.st === 'stay') && c.next !== 'off') { c.st = 'panic'; c.calm = 0; }
  if (c.st === 'panic') {
    pose(c.h, 'cower'); animHuman(c.h, 0, dt);
    c.calm = danger ? 0 : c.calm + dt;
    // once the robber has gone (or a while after the job) they run out
    if (c.calm > 1.5 || (!inRoom(t, G.player.pos.x, G.player.pos.z, -1.5) && !danger)) goTo(c, exitPath(c, true), 'off', 3.6);
    return;
  }
  if (c.st === 'walk') {
    const [tx, tz] = c.path[0], dx = tx - g.position.x, dz = tz - g.position.z, d = Math.hypot(dx, dz);
    if (d < 0.08) { c.path.shift(); if (!c.path.length) { if (c.next === 'off') return free(c); c.st = 'stay'; c.wait = rr(6, 14); } return; }
    const step = Math.min(d, c.sp * dt);
    g.position.x += dx / d * step; g.position.z += dz / d * step;
    g.rotation.y = angLerp(g.rotation.y, yawOf(dx, dz), damp(10, dt));
    animHuman(c.h, c.sp, dt);
    return;
  }
  if (c.st === 'stay') {
    const r = t.room, sp = r.spots[c.spot];
    const [ax, az] = toW(r, sp[0] + sp[2], sp[1] + sp[3]);
    g.rotation.y = angLerp(g.rotation.y, yawOf(ax - g.position.x, az - g.position.z), damp(6, dt));
    pose(c.h, sp[4] === 'grab' && c.wait % 4 > 1.5 ? 'look' : sp[4]); animHuman(c.h, 0, dt);
    c.wait -= dt;
    if (c.wait <= 0) {
      // another look around, or pay and go
      const used = new Set(L.cust.filter((q) => q.t === t).map((q) => q.spot));
      const others = r.spots.map((_, i) => i).filter((i) => !used.has(i) && r.spots[i][4] !== 'sit');
      if (others.length && R() < 0.4 && sp[4] !== 'sit') { c.spot = pick(others); const n = r.spots[c.spot]; goTo(c, [toW(r, n[0], n[1])], 'stay', 1.1); }
      else goTo(c, exitPath(c, false), 'off', rr(1.1, 1.4));
    }
  }
}

function updateStaff(s, dt) {
  const h = s.h, p = G.player, t = s.t, d = pdist(h.g.position.x, h.g.position.z);
  h.g.visible = d < 90; if (d > 60) return;
  const aiming = p.weapon && p.aimT > 0 && !p.car && d < 9 && inRoom(t, p.pos.x, p.pos.z, -1.5);
  if (aiming && s.scared <= 0 && s.kind === 'guard') G.hooks.toast('الحارس رمى سلاحه!', 'good');
  if (aiming) s.scared = 12;
  s.scared = Math.max(0, s.scared - dt);
  const robbing = p.robTarget === t || (p.crack && p.crack.t === t);
  // the bank guard calls it in unless you got the drop on him
  if (s.kind === 'guard') {
    if (robbing && s.scared <= 0 && !s.done) { s.call = (s.call || 0) + dt; if (s.call > 1.2) { s.done = true; G.lastKnown.set(p.pos.x, p.pos.z); G.hooks.setWanted(G.wanted + 1, 'حارس البنك بلّغ البوليس!', 10); } }
    if (!robbing && t.cd <= 0) { s.call = 0; s.done = false; }
    if (h.handR) h.handR.children.forEach((o) => { o.visible = s.scared <= 0; });
  }
  animHuman(h, 0, dt);
  if (s.scared > 0 || threat(t)) pose(h, 'cower');
  else if (s.kind === 'guard') pose(h, 'guard');
  else pose(h, Math.floor((G.time + s.ph) / 7) % 3 === 0 ? 'talk' : 'work');
}

function updateSitters(dt) {
  const p = G.player;
  const near = (G.cafes || []).filter((c) => pdist(c.x, c.z) < 45).sort((a, b) => pdist(a.x, a.z) - pdist(b.x, b.z)).slice(0, 2);
  for (const c of G.cafes || []) {
    const scary = pdist(c.x, c.z) < 14 && (G.wanted > 0 || (p.weapon && p.aimT > 0));
    if (scary) c.quiet = 25; else c.quiet = Math.max(0, c.quiet - dt);
  }
  for (const s of L.sit) {
    if (s.st === 'sit' && (!near.includes(s.cafe) || s.cafe.quiet > 0)) {
      if (s.cafe.quiet > 0 && pdist(s.h.g.position.x, s.h.g.position.z) < 45) { s.st = 'run'; s.t = 3.5; const sg = R() < 0.5 ? -1 : 1; s.fx = s.cafe.nz * sg; s.fz = -s.cafe.nx * sg; }
      else { s.st = 'off'; s.cafe = null; s.h.g.visible = false; }
    }
    if (s.st === 'run') {
      const g = s.h.g; s.t -= dt; g.position.x += s.fx * 3.8 * dt; g.position.z += s.fz * 3.8 * dt; g.rotation.y = angLerp(g.rotation.y, yawOf(s.fx, s.fz), damp(10, dt));
      animHuman(s.h, 3.8, dt); if (s.t <= 0) { s.st = 'off'; s.cafe = null; g.visible = false; }
      continue;
    }
    if (s.st === 'sit') { pose(s.h, 'sit'); animHuman(s.h, 0, dt); }
  }
  // fill the seats of the cafés near the player
  for (const c of near) {
    if (c.quiet > 0) continue;
    const taken = new Set(L.sit.filter((s) => s.cafe === c && s.st === 'sit').map((s) => s.seat));
    if (taken.size >= 3) continue;
    const s = L.sit.find((q) => q.st === 'off'); if (!s) break;
    const seats = c.seats.map((_, i) => i).filter((i) => !taken.has(i)), i = pick(seats), [x, z, yaw] = c.seats[i];
    s.cafe = c; s.seat = i; s.st = 'sit'; s.h.g.visible = true; s.h.g.position.set(x, 0.22, z); s.h.g.rotation.y = yaw;
  }
}

export function updateLife(dt) {
  const p = G.player; if (!p) return;
  // moving bits inside the shops near you: ceiling fans, chandeliers, clocks, flickering screens
  for (const t of G.targets) {
    const r = t.room; if (!r || pdist(t.x, t.z) > 40) continue;
    for (const f of r.fans) { if (f.clock) f.clock.rotation.z = -G.time * 0.1; else f.rotation.y += dt * (t.type === 'kiosk' ? (t.fuse && t.fuse.cut > 0 ? 0.3 : 7) : 0.15); }
    for (const sc of r.screens) sc.visible = !(t.fuse && t.fuse.cut > 0);
  }
  // customers: the three nearest open shops get some
  L.tick -= dt;
  if (L.tick <= 0) {
    L.tick = 0.8;
    const open = G.targets.filter((t) => t.room && t.cd <= 0 && !threat(t) && pdist(t.ox, t.oz) < 45 && !inRoom(t, p.pos.x, p.pos.z, -2))
      .sort((a, b) => pdist(a.ox, a.oz) - pdist(b.ox, b.oz)).slice(0, 3);
    for (const c of L.cust) if (c.t && c.st !== 'off' && pdist(c.h.g.position.x, c.h.g.position.z) > 70) free(c);
    for (const t of open) {
      const n = L.cust.filter((c) => c.t === t).length;
      if (n >= WANT[t.type] || R() < 0.35) continue;
      const c = L.cust.find((q) => q.st === 'off'); if (!c) break;
      spawnCustomer(c, t);
    }
  }
  for (const c of L.cust) if (c.st !== 'off') { if (pdist(c.h.g.position.x, c.h.g.position.z) < 60) updateCustomer(c, dt); }
  for (const s of L.staff) updateStaff(s, dt);
  updateSitters(dt);
  for (const v of L.vend) {
    const d = pdist(v.c.x, v.c.z); v.h.g.visible = d < 90; if (d > 55) continue;
    const scary = d < 14 && (G.wanted > 0 || (p.weapon && p.aimT > 0));
    animHuman(v.h, 0, dt); pose(v.h, scary ? 'cower' : Math.floor((G.time + v.ph) / 6) % 2 ? 'talk' : 'look');
  }
}
