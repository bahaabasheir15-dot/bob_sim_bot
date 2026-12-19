// Street life and pickups made from the packed models: stray dogs on the sidewalks,
// first-aid kits (+health) and ammo boxes (+ammo for the guns you own) that come back after a while.
import * as THREE from 'three';
import { G, R, rr, pick, TAU, WEAPONS } from './core.js';
import { hasProps, propModel, propAnims } from './props.js';
import { perimPos } from './actors.js';
import { Snd } from './audio.js';
import { canvasTex } from './world.js';

const dogs = [], items = [];
// ---------------------------------------------------------------- dogs
export function spawnDogs(n) {
  if (!hasProps('dog')) return;
  const clips = {};
  for (const a of propAnims('dog')) clips[a.name.replace(/^.*Dog1_/, '')] = a;
  for (let k = 0; k < n; k++) {
    const g = new THREE.Group(), m = propModel('dog', true);
    m.rotation.y = Math.PI / 2; // the model looks along -x
    m.scale.setScalar(rr(0.85, 1.1));
    m.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.frustumCulled = false; } });
    g.add(m); G.scene.add(g);
    const mixer = new THREE.AnimationMixer(m);
    const d = { g, mixer, clips, act: null, cur: '', b: pick(G.blocks), t: R() * 200, dir: R() < 0.5 ? 1 : -1, state: 'walk', stateT: rr(4, 12), flee: 0, barkT: rr(5, 20), sp: rr(0.9, 1.3) };
    play(d, 'Walk');
    dogs.push(d);
  }
}
function play(d, name, speed = 1) {
  if (d.cur === name) { d.act.timeScale = speed; return; }
  const c = d.clips[name]; if (!c) return;
  const a = d.mixer.clipAction(c); a.reset(); a.timeScale = speed; a.play();
  if (d.act) d.act.crossFadeTo(a, 0.25, false); else a.fadeIn(0.2);
  d.act = a; d.cur = name;
}
export function scareDogs(x, z, r = 30) { for (const d of dogs) if (Math.hypot(d.g.position.x - x, d.g.position.z - z) < r) { d.flee = 6; d.state = 'walk'; } }
function updateDogs(dt) {
  const p = G.player;
  for (const d of dogs) {
    d.stateT -= dt; d.flee = Math.max(0, d.flee - dt);
    if (d.stateT <= 0 && !d.flee) { d.state = pick(['walk', 'walk', 'walk', 'sit', 'idle']); d.stateT = d.state === 'walk' ? rr(6, 16) : rr(3, 8); if (R() < 0.3) d.dir = -d.dir; }
    let sp = 0;
    if (d.flee) { sp = 4.6; play(d, 'Run', 1.1); }
    else if (d.state === 'walk') { sp = d.sp; play(d, 'Walk', d.sp / 1.1); }
    else play(d, d.state === 'sit' ? 'Sit_Loop' : 'Idle');
    d.t += d.dir * sp * dt;
    const [x, z, dx, dz] = perimPos(d.b, d.t + 1.2); // a little off the people's path
    d.g.position.set(x, 0.22, z);
    if (sp > 0) d.g.rotation.y = Math.atan2(dx * d.dir, dz * d.dir);
    // bark at the player when close (now and then)
    d.barkT -= dt;
    const dp = p ? Math.hypot(p.pos.x - x, p.pos.z - z) : 99;
    if (d.barkT <= 0 && dp < 9 && !d.flee && G.state === 'play') { d.barkT = rr(8, 18); if (d.clips.Bark && d.state !== 'walk') play(d, 'Bark'); Snd.bark && Snd.bark(x, z); }
    if (dp < 70) d.mixer.update(dt);
  }
}

// ---------------------------------------------------------------- pickups
const ringTex = canvasTex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 8, 32, 32, 31); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.7, 'rgba(255,255,255,0.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
export function spawnPickups(nMed, nAmmo) {
  const kinds = [];
  if (hasProps('medkit')) for (let i = 0; i < nMed; i++) kinds.push('medkit');
  if (hasProps('ammo')) for (let i = 0; i < nAmmo; i++) kinds.push('ammo');
  for (const k of kinds) {
    const g = new THREE.Group(), m = propModel(k); m.position.y = 0.05; g.add(m);
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), new THREE.MeshBasicMaterial({ map: ringTex, color: k === 'medkit' ? 0x46ff7a : 0xffc640, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; g.add(ring);
    G.scene.add(g);
    const it = { k, g, m, ring, back: 0 };
    placeItem(it); items.push(it);
  }
}
function placeItem(it) {
  const b = pick(G.blocks), [x, z] = perimPos(b, R() * 400);
  it.g.position.set(x, 0.22, z); it.g.visible = true; it.back = 0;
}
function updatePickups(dt) {
  const p = G.player, s = G.save;
  for (const it of items) {
    if (it.back > 0) { it.back -= dt; if (it.back <= 0) placeItem(it); continue; }
    it.m.rotation.y += dt * 1.2; it.m.position.y = 0.05 + Math.sin(G.time * 2.4 + it.g.position.x) * 0.04;
    it.ring.material.opacity = 0.55 + Math.sin(G.time * 4) * 0.25;
    if (!p || p.car || G.state !== 'play') continue;
    if (Math.hypot(p.pos.x - it.g.position.x, p.pos.z - it.g.position.z) > 1.3) continue;
    if (it.k === 'medkit') {
      if (s.heals.kit >= 5) continue;
      s.heals.kit++; G.hooks.toast('لقيت علبة إسعاف ✚ (دوس زرار العلاج)', 'good');
    } else {
      const own = Object.keys(WEAPONS).filter((k) => s.guns[k]);
      if (!own.length) continue;
      for (const k of own) s.ammo[k] += Math.ceil(WEAPONS[k].pack / 2);
      G.hooks.toast('لقيت ذخيرة!', 'good');
    }
    Snd.coin(); it.g.visible = false; it.back = rr(60, 120);
  }
}
export function updateExtras(dt) { updateDogs(dt); updatePickups(dt); }
