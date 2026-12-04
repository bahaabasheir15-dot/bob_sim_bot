// NILE HEIST (سطو النيل) — original mobile 3D heist game. Main loop, input, HUD, game flow.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { G, $, R, rr, clamp, lerp, fmt, TAU, angLerp, damp, HALF, WORLD, BLOCK, groundY, collide, segEntry, los, buildNav, persist, defSave, UPG, BAG, WEAPONS, ARMOR_PRICE } from './core.js';
import { Snd } from './audio.js';
import { buildWorld, updateDayNight, marker } from './world.js';
import { makePlayer, spawnCivs, updateCivs, updateCops, removeCop, animHuman, spawnDealer, idleDealer } from './actors.js';
import { spawnCars, updateCars, nearestCar, enterCar, exitCar, pickTick, setupCarLights, policeCarSees } from './vehicles.js';
import { setupFX, updateFX, updatePlayerGun, copShot, damagePlayer, smoke } from './weapons.js';

// ---------------------------------------------------------------- renderer
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: (window.devicePixelRatio || 1) < 2, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 1500);
G.renderer = renderer; G.scene = scene; G.camera = camera;

const hemi = new THREE.HemisphereLight(0xffd6b0, 0x4b3f63, 1.1);
const sun = new THREE.DirectionalLight(0xffb27a, 2.6);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -50, right: 50, top: 50, bottom: -50, near: 1, far: 260 });
sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05;
scene.add(hemi, sun, sun.target);
G.lights = { sun, hemi, dir: new THREE.Vector3(-1, 0.6, 0.3) };

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.45, 0.4, 1.05);
composer.addPass(bloom);
composer.addPass(new OutputPass());

const mapC = $('map'), mapG = mapC.getContext('2d');
function applyQuality() {
  const hq = G.save.hq;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, hq ? 1.6 : 1));
  renderer.shadowMap.enabled = hq; sun.castShadow = hq;
  sun.shadow.mapSize.set(hq ? 2048 : 1024, hq ? 2048 : 1024);
  if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  scene.traverse((o) => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => (m.needsUpdate = true)); });
  onResize();
}
function onResize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h);
  camera.aspect = w / h; camera.fov = h > w ? 72 : 62; camera.updateProjectionMatrix();
  const mw = $('mapWrap').clientWidth || 140, px = Math.round(mw * Math.min(2, window.devicePixelRatio || 1));
  if (mapC.width !== px) mapC.width = mapC.height = px;
}
addEventListener('resize', onResize);

// ---------------------------------------------------------------- state helpers
const S = () => G.save;
const capNow = () => BAG[S().up.bag];
const maxStamina = () => 100 * (1 + 0.25 * S().up.stamina);
let camYaw = Math.PI, camPitch = 0.3, shakeT = 0;
const last = {};

function setWanted(n, why) {
  n = clamp(n, 0, 5);
  if (n > G.wanted && why) { toast(why, 'bad'); Snd.alert(); }
  if (n === 0 && G.wanted > 0) { toast('هربت منهم!', 'good'); Snd.cash(); if (S().tut === 1) setTut(2); }
  G.wanted = n; G.seenT = 0;
  if (n > 0) for (const c of G.cops) if (!c.dead && c.state !== 'chase') c.state = 'chase';
  if (n === 0) for (const c of G.cops) if (c.state === 'chase' || c.state === 'search') c.state = 'return';
}
// a crime is reported if police can see or hear it, or (usually) by witnesses
function crime(level, msg, certain = false) {
  const p = G.player;
  if (G.wanted > 0 && level <= G.wanted) { G.seenT = 0; G.lastKnown.set(p.pos.x, p.pos.z); return; }
  const copNear = G.cops.some((c) => !c.dead && Math.hypot(c.h.g.position.x - p.pos.x, c.h.g.position.z - p.pos.z) < 45 && los(c.h.g.position.x, c.h.g.position.z, p.pos.x, p.pos.z));
  const witness = G.civs.some((c) => c.h.down <= 0 && Math.hypot(c.h.g.position.x - p.pos.x, c.h.g.position.z - p.pos.z) < 26);
  if (certain || copNear || (witness && R() < 0.75)) { G.lastKnown.set(p.pos.x, p.pos.z); setWanted(Math.max(G.wanted, level), msg); }
}
function setTut(n) { if (S().tut < n) { S().tut = n; persist(); } }

// ---------------------------------------------------------------- HUD
const ui = {
  cash: $('cash'), loot: $('loot'), cap: $('cap'), bagBar: $('bagBar').firstElementChild, stam: $('stam').firstElementChild,
  hp: $('hpBar'), ar: $('arBar'), stars: [...$('stars').children], obj: $('obj'), toast: $('toast'), act: $('bAct'), actLbl: $('actLbl'),
  mask: $('bMask'), sprint: $('bSprint'), fire: $('bFire'), weapon: $('bWeapon'), wName: $('wName'), wAmmo: $('wAmmo'), flash: $('flash'),
  joy: $('joy'), knob: $('knob'), joyHint: $('joyHint'), speed: $('speed'), clock: $('clock'), hurt: $('hurt'),
};
let toastT = 0;
function toast(text, cls = '') { ui.toast.textContent = text; ui.toast.className = 'show ' + cls; toastT = 2.4; }
function setText(el, key, v) { if (last[key] !== v) { last[key] = v; el.textContent = v; } }
function setW(el, key, pct) { const v = clamp(pct, 0, 100).toFixed(1) + '%'; if (last[key] !== v) { last[key] = v; el.style.width = v; } }
function updateHUD(dt) {
  const p = G.player, s = S();
  setText(ui.cash, 'cash', fmt(s.cash)); setText(ui.loot, 'loot', fmt(p.loot)); setText(ui.cap, 'cap', '/ ' + fmt(capNow()));
  setW(ui.bagBar, 'bw', (p.loot / capNow()) * 100); setW(ui.stam, 'st', (p.stamina / maxStamina()) * 100);
  setW(ui.hp.firstElementChild, 'hp', p.hp); setW(ui.ar.firstElementChild, 'ar', s.armor);
  ui.hp.classList.toggle('low', p.hp < 35);
  if (last.w !== G.wanted) { last.w = G.wanted; ui.stars.forEach((e, i) => e.classList.toggle('on', i < G.wanted)); ui.flash.classList.toggle('on', G.wanted > 0); }
  ui.mask.classList.toggle('on', p.masked); setText(ui.mask, 'mk', p.masked ? 'اقلع' : 'قناع');
  ui.sprint.classList.toggle('on', p.sprinting || (!!p.car && G.input.sprint)); setText(ui.sprint, 'sp', p.car ? 'فرامل' : 'جري');
  const owned = Object.keys(WEAPONS).filter((k) => s.guns[k]);
  ui.weapon.classList.toggle('hidden', owned.length === 0 || !!p.car);
  setText(ui.wName, 'wn', p.weapon ? WEAPONS[p.weapon].name : 'إيدك');
  setText(ui.wAmmo, 'wa', p.weapon ? String(s.ammo[p.weapon]) : '—');
  ui.fire.classList.toggle('hidden', !p.weapon || !!p.car);
  ui.fire.classList.toggle('on', G.input.fire);
  ui.speed.classList.toggle('hidden', !p.car);
  if (p.car) setText(ui.speed.firstElementChild, 'kmh', String(Math.round(Math.abs(p.car.fwd) * 3.6)));
  const hh = Math.floor(G.tod), mm = Math.floor((G.tod - hh) * 60);
  setText(ui.clock, 'clk', String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0'));
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) ui.toast.className = ''; }
}
function hurtFlash() { ui.hurt.classList.add('on'); setTimeout(() => ui.hurt.classList.remove('on'), 80); shakeT = Math.max(shakeT, 0.25); }

// minimap
let mapBase = null;
function buildMapBase(size) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), s = size / WORLD;
  g.fillStyle = '#2c2a3e'; g.fillRect(0, 0, size, size);
  for (const b of G.blocks) { g.fillStyle = b.type === 'city' ? '#6b6377' : b.type === 'market' ? '#5a4a3a' : '#4f7a3f'; g.fillRect((b.x0 + HALF) * s, (b.z0 + HALF) * s, BLOCK * s, BLOCK * s); }
  g.fillStyle = '#8e86a0';
  for (const b of G.buildings) g.fillRect((b.x0 + HALF) * s, (b.z0 + HALF) * s, (b.x1 - b.x0) * s, (b.z1 - b.z0) * s);
  mapBase = c;
}
function drawMap() {
  const size = mapC.width; if (!size) return;
  if (!mapBase || mapBase.width !== size) buildMapBase(size);
  const s = size / WORLD, X = (x) => (x + HALF) * s, Z = (z) => (z + HALF) * s, d = size / 150, p = G.player;
  mapG.drawImage(mapBase, 0, 0);
  const dot = (x, z, r, c) => { mapG.fillStyle = c; mapG.beginPath(); mapG.arc(X(x), Z(z), r, 0, TAU); mapG.fill(); };
  for (const t of G.targets) dot(t.x, t.z, 3.2 * d, t.cd > 0 || t.tt.tools > S().up.tools ? 'rgba(255,255,255,.25)' : t.tt.css);
  for (const q of [G.safehouse, G.fence, G.market]) { dot(q.x, q.z, 5 * d, '#fff'); dot(q.x, q.z, 3.8 * d, q.css); }
  if (G.wanted > 0) { mapG.strokeStyle = 'rgba(255,77,94,.8)'; mapG.lineWidth = 2 * d; mapG.beginPath(); mapG.arc(X(G.lastKnown.x), Z(G.lastKnown.y), 84 * s, 0, TAU); mapG.stroke(); }
  const blink = Math.floor(G.time * 4) % 2;
  for (const c of G.cops) if (!c.dead) dot(c.h.g.position.x, c.h.g.position.z, 2.6 * d, c.state === 'chase' ? (blink ? '#ff4d5e' : '#4da3ff') : '#9fc3ff');
  for (const c of G.cars) if (c.kind === 'police') { mapG.fillStyle = blink ? '#ff4d5e' : '#4da3ff'; mapG.fillRect(X(c.x) - 3 * d, Z(c.z) - 3 * d, 6 * d, 6 * d); }
  mapG.save(); mapG.translate(X(p.pos.x), Z(p.pos.z)); mapG.rotate(-p.yaw + Math.PI);
  mapG.fillStyle = '#fff'; mapG.strokeStyle = '#000'; mapG.lineWidth = 1.5 * d;
  mapG.beginPath(); mapG.moveTo(0, -6 * d); mapG.lineTo(4.5 * d, 5 * d); mapG.lineTo(0, 2.5 * d); mapG.lineTo(-4.5 * d, 5 * d); mapG.closePath(); mapG.stroke(); mapG.fill();
  mapG.restore();
}

// objective text + arrow
function nearestTarget(types) {
  let best = null, bd = 1e9; const p = G.player;
  for (const t of G.targets) { if (!types.includes(t.type) || t.cd > 0 || t.tt.tools > S().up.tools) continue; const d = Math.hypot(t.x - p.pos.x, t.z - p.pos.z); if (d < bd) { bd = d; best = t; } }
  return best;
}
const cheapestUpgrade = () => Math.min(...UPG.map((u) => (S().up[u.id] < u.costs.length ? u.costs[S().up[u.id]] : 1e9)));
function objective() {
  const p = G.player, s = S(), T = s.tut;
  if (G.wanted > 0) return { text: p.car ? 'اهرب بالعربية! ابعد عن البوليس' : 'اهرب! اركب أي عربية أو استخبى واقلع القناع', at: null };
  if (T === 0) return { text: 'البس القناع واسرق <b>الكشك</b> (العلامة الصفرا)', at: nearestTarget(['kiosk']) };
  if (T <= 2 && p.loot > 0) return { text: (p.masked ? 'اقلع القناع وروح ' : 'روح ') + '<b>للتاجر</b> وبيع الغنيمة (العلامة الخضرا)', at: G.fence };
  if (T <= 3 && s.cash >= cheapestUpgrade()) return { text: 'روح <b>المخبأ</b> واشتري أول تطوير (العلامة الزرقا)', at: G.safehouse };
  if (p.loot >= capNow() * 0.75) return { text: 'الشنطة قربت تتملي، روح <b>للتاجر</b>', at: G.fence };
  const noGun = !Object.values(s.guns).some(Boolean);
  if (noGun && s.cash >= WEAPONS.pistol.price && p.loot === 0 && G.time % 50 < 14) return { text: 'معاك فلوس تشتري سلاح من <b>السوق السودة</b> (العلامة البرتقالي)', at: G.market };
  if (p.loot === 0 && s.cash >= cheapestUpgrade() && T >= 4 && G.time % 60 < 12) return { text: 'معاك فلوس، طوّر عدّتك في <b>المخبأ</b>', at: G.safehouse };
  const types = s.up.tools >= 2 ? ['bank', 'jewel'] : s.up.tools >= 1 ? ['jewel', 'atm'] : ['atm', 'kiosk'];
  const t = nearestTarget(types) || nearestTarget(['bank', 'jewel', 'atm', 'kiosk']);
  if (!t) return { text: 'كل المحلات اتسرقت. استنى شوية أو بيع اللي معاك', at: p.loot > 0 ? G.fence : null };
  return { text: 'اسرق <b>' + t.tt.name + '</b>', at: t };
}
const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.8, 4), new THREE.MeshBasicMaterial({ color: 0xffc83d, fog: false, depthTest: false, transparent: true }));
arrow.geometry.rotateX(Math.PI / 2); arrow.renderOrder = 10; scene.add(arrow);

// ---------------------------------------------------------------- input
const touchL = $('touch'), I = G.input;
let joyId = null, joyO = [0, 0], lookId = null, lookP = [0, 0];
touchL.addEventListener('pointerdown', (e) => {
  Snd.init();
  if (G.state !== 'play') return;
  if (e.pointerType === 'mouse' && e.button === 0 && G.player.weapon) I.fire = true;
  if (e.clientX < innerWidth * 0.45 && joyId === null && e.pointerType !== 'mouse') {
    joyId = e.pointerId; joyO = [e.clientX, e.clientY];
    ui.joy.style.left = e.clientX + 'px'; ui.joy.style.top = e.clientY + 'px'; ui.joy.classList.add('on'); ui.joyHint.classList.add('hidden');
  } else if (lookId === null) { lookId = e.pointerId; lookP = [e.clientX, e.clientY]; }
  try { touchL.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ }
});
touchL.addEventListener('pointermove', (e) => {
  if (e.pointerId === joyId) {
    let dx = e.clientX - joyO[0], dy = e.clientY - joyO[1]; const d = Math.hypot(dx, dy), m = 55;
    if (d > m) { dx *= m / d; dy *= m / d; }
    I.jx = dx / m; I.jy = dy / m; ui.knob.style.transform = `translate(${dx}px,${dy}px)`;
  } else if (e.pointerId === lookId) {
    camYaw -= (e.clientX - lookP[0]) * 0.0065; camPitch = clamp(camPitch + (e.clientY - lookP[1]) * 0.004, 0.02, 0.9);
    lookP = [e.clientX, e.clientY];
  }
});
function endPointer(e) {
  if (e.pointerType === 'mouse') I.fire = false;
  if (e.pointerId === joyId) { joyId = null; I.jx = I.jy = 0; ui.knob.style.transform = ''; ui.joy.classList.remove('on'); }
  if (e.pointerId === lookId) lookId = null;
}
touchL.addEventListener('pointerup', endPointer); touchL.addEventListener('pointercancel', endPointer);
touchL.addEventListener('contextmenu', (e) => e.preventDefault());
function holdBtn(el, on, off) {
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); Snd.init(); try { el.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ } on(); });
  const up = (e) => { e.preventDefault(); off(); };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
  el.addEventListener('contextmenu', (e) => e.preventDefault());
}
holdBtn(ui.act, () => { I.action = true; I.actionEdge = true; }, () => { I.action = false; });
holdBtn(ui.sprint, () => { I.sprint = true; }, () => { I.sprint = false; });
holdBtn(ui.fire, () => { I.fire = true; }, () => { I.fire = false; });
holdBtn(ui.mask, () => toggleMask(), () => {});
holdBtn(ui.weapon, () => cycleWeapon(), () => {});
$('pauseBtn').addEventListener('click', () => { if (G.state === 'play') openPause(); });
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase(); Snd.init();
  if (I.keys[k]) return; I.keys[k] = true;
  if (G.state !== 'play') { if (k === 'escape' && G.state === 'pause') startPlay(); return; }
  if (k === 'e') { I.action = true; I.actionEdge = true; }
  if (k === 'q') toggleMask();
  if (k === 'f') I.fire = true;
  if (k === 'r') cycleWeapon();
  if (k === 'escape' || k === 'p') openPause();
});
addEventListener('keyup', (e) => { const k = e.key.toLowerCase(); I.keys[k] = false; if (k === 'e') I.action = false; if (k === 'f') I.fire = false; });
addEventListener('blur', () => { I.keys = {}; I.action = I.sprint = I.fire = false; if (G.state === 'play') openPause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && G.state === 'play') openPause(); });

function toggleMask() {
  if (G.state !== 'play') return;
  const p = G.player; p.masked = !p.masked; Snd.click(); p.mask.visible = p.masked;
  if (p.masked) toast('لبست القناع، خلي بالك من العيون');
}
function cycleWeapon() {
  if (G.state !== 'play' || G.player.car) return;
  const owned = [null, ...Object.keys(WEAPONS).filter((k) => S().guns[k])];
  const p = G.player, i = owned.indexOf(p.weapon);
  p.weapon = owned[(i + 1) % owned.length]; Snd.reload();
  toast(p.weapon ? 'مسكت ' + WEAPONS[p.weapon].name : 'شلت السلاح');
}

// ---------------------------------------------------------------- player on foot
function updatePlayer(dt) {
  const p = G.player, K = I.keys;
  let jx = I.jx, jy = I.jy;
  if (K.w || K.arrowup) jy -= 1; if (K.s || K.arrowdown) jy += 1; if (K.a || K.arrowleft) jx -= 1; if (K.d || K.arrowright) jx += 1;
  let mag = Math.hypot(jx, jy); if (mag > 1) { jx /= mag; jy /= mag; mag = 1; }
  const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw), rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
  const mx = fx * -jy + rx * jx, mz = fz * -jy + rz * jx;
  const wantSprint = (I.sprint || K.shift) && mag > 0.2;
  p.sprinting = wantSprint && p.stamina > 1 && p.h.down <= 0;
  if (p.sprinting) p.stamina = Math.max(0, p.stamina - 22 * dt);
  else p.stamina = Math.min(maxStamina(), p.stamina + (mag > 0.2 ? 10 : 18) * dt);
  let sp = 5.0 * (1 + 0.07 * S().up.speed) * (p.sprinting ? 1.6 : 1) * (1 - 0.2 * (p.loot / capNow()));
  if (p.robTarget || p.pickCar || p.h.down > 0) sp = 0;
  if (p.weapon && I.fire) sp *= 0.6;
  const a = damp(12, dt);
  p.vel.x = lerp(p.vel.x, mx * sp, a); p.vel.z = lerp(p.vel.z, mz * sp, a);
  p.pos.x += p.vel.x * dt; p.pos.z += p.vel.z * dt;
  collide(p.pos, 0.4);
  p.pos.y = lerp(p.pos.y, groundY(p.pos.x, p.pos.z), damp(20, dt));
  const spd = Math.hypot(p.vel.x, p.vel.z);
  if (spd > 0.3 && !(p.weapon && I.fire)) p.yaw = angLerp(p.yaw, Math.atan2(p.vel.x, p.vel.z), damp(14, dt));
  p.h.g.position.copy(p.pos); p.h.g.rotation.y = p.yaw;
  const step = animHuman(p.h, spd, dt, !!p.weapon && p.aimT > 0);
  if (step) Snd.step(p.pos.x, p.pos.z, p.sprinting, groundY(p.pos.x, p.pos.z) > 0);
  if (p.robTarget || p.pickCar) { p.h.armL.rotation.x = -1.3 + Math.sin(G.time * 18) * 0.2; p.h.armR.rotation.x = -1.3 - Math.sin(G.time * 18) * 0.2; }
  p.bag.visible = p.loot > 0;
  const f = 0.7 + 0.6 * (p.loot / capNow()); p.bag.scale.set(0.4 * f, 0.42 * f, 0.2 * f);
}

// ---------------------------------------------------------------- interaction
let interact = null;
const robTime = (t) => t.tt.time * (1 - 0.15 * S().up.tools) * (G.player.weapon ? 0.65 : 1);
function updateInteract(dt) {
  const p = G.player, px = p.pos.x, pz = p.pos.z;
  interact = null;
  let label = 'اسرق', off = true, prog = 0;
  if (p.car) {
    interact = { kind: 'exit' }; label = 'انزل'; off = false;
    if (I.actionEdge) { if (Math.abs(p.car.fwd) < 7) exitCar(); else toast('هدّي السرعة الأول'); }
  } else {
    for (const t of G.targets) if (Math.hypot(t.x - px, t.z - pz) < 2.4) { interact = { kind: 'target', t }; break; }
    if (!interact && Math.hypot(G.fence.x - px, G.fence.z - pz) < 3) interact = { kind: 'fence' };
    if (!interact && Math.hypot(G.safehouse.x - px, G.safehouse.z - pz) < 3) interact = { kind: 'safe' };
    if (!interact && Math.hypot(G.market.x - px, G.market.z - pz) < 3) interact = { kind: 'market' };
    if (!interact) { const c = nearestCar(px, pz); if (c) interact = { kind: 'car', c }; }
    if (interact) {
      const k = interact.kind;
      if (k === 'target') {
        const t = interact.t;
        off = !p.masked || t.cd > 0 || t.tt.tools > S().up.tools || p.loot >= capNow();
        label = t.cd > 0 ? 'اتسرق' : 'اسرق';
        if (I.actionEdge) {
          if (!p.masked) toast('البس القناع الأول!', 'bad');
          else if (t.cd > 0) toast('اتسرق من شوية.. استنى ' + Math.ceil(t.cd) + ' ثانية');
          else if (t.tt.tools > S().up.tools) toast('محتاج عدّة فتح مستوى ' + t.tt.tools + ' من المخبأ', 'bad');
          else if (p.loot >= capNow()) toast('الشنطة مليانة! روح بيع', 'bad');
        }
        if (I.action && !off) { robTick(t, dt); prog = p.robTarget ? p.robT / robTime(t) : 0; } else stopRob();
      } else if (k === 'fence') { label = 'بيع'; off = p.loot <= 0; if (I.actionEdge) sell(); }
      else if (k === 'safe') { label = 'ادخل'; off = false; if (I.actionEdge) enterSafe(); }
      else if (k === 'market') { label = 'اشتري'; off = false; if (I.actionEdge) openMarket(); }
      else if (k === 'car') {
        const c = interact.c;
        off = false;
        if (c.kind === 'wreck' || c.hp <= 0) { label = 'بايظة'; off = true; }
        else if (c.kind === 'parked' && c.locked) { label = 'اكسر'; if (I.action) prog = pickTick(c, dt); else p.pickCar = null; }
        else { label = c.kind === 'traffic' ? 'اخطف' : 'اركب'; if (I.actionEdge) enterCar(c); }
      }
    }
    if (!interact || interact.kind !== 'target') stopRob();
    if (!interact || interact.kind !== 'car') p.pickCar = null;
  }
  I.actionEdge = false;
  setText(ui.actLbl, 'lbl', label);
  ui.act.classList.toggle('off', off);
  const pv = (clamp(prog, 0, 1) * 100).toFixed(1) + '%';
  if (last.prog !== pv) { last.prog = pv; ui.act.style.setProperty('--p', pv); }
}
function robTick(t, dt) {
  const p = G.player;
  if (p.robTarget !== t) {
    p.robTarget = t; p.robT = 0;
    if (!t.alarmed) {
      t.alarmed = true; G.lastKnown.set(p.pos.x, p.pos.z);
      Snd.glass(t.x, t.z); Snd.bellOn(t.x, t.z);
      setWanted(Math.max(G.wanted + (G.wanted > 0 ? 1 : 0), t.tt.stars), p.weapon ? 'إيدك فوق! جرس الإنذار ضرب' : 'جرس الإنذار ضرب! البوليس جاي');
    }
  }
  p.robT += dt;
  p.yaw = Math.atan2(t.x - p.pos.x, t.z - p.pos.z);
  if (p.robT >= robTime(t)) {
    const amt = Math.round(rr(t.tt.loot[0], t.tt.loot[1]) / 10) * 10, take = Math.min(amt, capNow() - p.loot);
    p.loot += take; t.cd = t.tt.cd;
    S().stats.heists++; S().stats.best = Math.max(S().stats.best, take); persist();
    Snd.register(); Snd.coin(); toast('+' + fmt(take) + (take < amt ? ' (الشنطة اتملت)' : ''), 'money');
    if (S().tut === 0) setTut(1);
    p.robTarget = null; p.robT = 0;
  }
}
function stopRob() { const p = G.player; if (p.robTarget) { p.robTarget = null; p.robT = 0; } }
function sell() {
  const p = G.player;
  if (p.loot <= 0) { toast('مفيش حاجة تتباع'); return; }
  if (G.wanted > 0) { toast('التاجر مش هيتعامل معاك والبوليس وراك!', 'bad'); return; }
  if (p.masked) { toast('اقلع القناع الأول، التاجر مبيتعاملش مع ملثمين', 'bad'); return; }
  S().cash += p.loot; S().stats.earned += p.loot; toast('بعت بـ ' + fmt(p.loot), 'money'); Snd.cash(); Snd.register();
  p.loot = 0; if (S().tut <= 2) setTut(3); persist();
}
function enterSafe() {
  if (G.wanted > 0) { toast('مينفعش تدخل والبوليس وراك، هتكشف المخبأ!', 'bad'); return; }
  const p = G.player; if (p.masked) { p.masked = false; p.mask.visible = false; }
  p.hp = 100; openShop();
}

// ---------------------------------------------------------------- camera
const camTarget = new THREE.Vector3(), head = new THREE.Vector3();
function updateCamera(dt) {
  const p = G.player, car = p.car;
  if (car) head.set(car.x, 1.6, car.z); else head.set(p.pos.x, p.pos.y + 1.7, p.pos.z);
  if (car) {
    const behind = Math.atan2(-Math.cos(car.h), -Math.sin(car.h));
    if (lookId === null) camYaw = angLerp(camYaw, behind, damp(Math.abs(car.fwd) > 1 ? 3.5 : 0.8, dt));
  } else if (lookId === null && Math.hypot(p.vel.x, p.vel.z) > 2 && Math.abs(I.jx) < 0.6 && !p.robTarget && !I.fire) {
    camYaw = angLerp(camYaw, p.yaw + Math.PI, damp(0.9, dt));
  }
  const want = (car ? 9.5 + Math.abs(car.fwd) * 0.08 : 7.5) * (innerHeight > innerWidth ? 1.2 : 1);
  const pitch = car ? Math.max(0.18, camPitch * 0.8) : camPitch;
  const dx = Math.sin(camYaw) * Math.cos(pitch), dy = Math.sin(pitch), dz = Math.cos(camYaw) * Math.cos(pitch);
  let dist = want;
  const ex = head.x + dx * want, ez = head.z + dz * want;
  for (const b of G.colliders) { if (b.h < head.y + dy * want * 0.5) continue; const t = segEntry(head.x, head.z, ex, ez, b, 0); if (t >= 0 && t * want < dist) dist = Math.max(1.4, t * want - 0.35); }
  camTarget.set(head.x + dx * dist, head.y + dy * dist + 0.4, head.z + dz * dist);
  camera.position.lerp(camTarget, damp(car ? 9 : 14, dt));
  if (shakeT > 0) { shakeT -= dt; camera.position.x += rr(-1, 1) * shakeT * 0.6; camera.position.y += rr(-1, 1) * shakeT * 0.6; }
  camera.lookAt(head.x, head.y + 0.1, head.z);
  const fov = (innerHeight > innerWidth ? 72 : 62) + (car ? Math.min(10, Math.abs(car.fwd) * 0.35) : 0);
  if (Math.abs(camera.fov - fov) > 0.1) { camera.fov = lerp(camera.fov, fov, damp(4, dt)); camera.updateProjectionMatrix(); }
  const L = G.lights.dir;
  sun.position.set(head.x + L.x * 90, L.y * 90, head.z + L.z * 90); sun.target.position.set(head.x, 0, head.z);
  Snd.listener.x = head.x; Snd.listener.z = head.z; Snd.listener.yaw = camYaw;
}

// ---------------------------------------------------------------- game flow overlays
const OVS = ['menu', 'help', 'pause', 'shop', 'market', 'busted', 'wasted', 'confirm', 'loading'];
let helpBack = 'menu';
function show(id) { for (const o of OVS) $(o).classList.toggle('hidden', o !== id); }
function hideAll() { for (const o of OVS) $(o).classList.add('hidden'); }
const clock = new THREE.Clock();
function startPlay() { hideAll(); $('hud').classList.remove('hidden'); G.state = 'play'; clock.getDelta(); onResize(); }
function quiet() { Snd.sirenAt(false); Snd.engineSet(false); Snd.screechSet(0); Snd.bellOff(); I.action = I.sprint = I.fire = false; I.jx = I.jy = 0; joyId = lookId = null; ui.joy.classList.remove('on'); }
function openPause() {
  G.state = 'pause'; quiet();
  const st = S().stats;
  $('pStats').innerHTML = 'سرقت ' + st.heists + ' مرة · كسبت ' + fmt(st.earned) + ' · سرقت ' + st.cars + ' عربية · اتقبض عليك ' + st.busted + ' مرة';
  syncToggles(); show('pause');
}
function openShop() { G.state = 'shop'; quiet(); renderShop(); show('shop'); }
function renderShop() {
  $('shopCash').textContent = fmt(S().cash);
  $('upList').innerHTML = UPG.map((u) => {
    const l = S().up[u.id], max = l >= u.costs.length, cost = max ? 0 : u.costs[l];
    const pips = u.costs.map((_, i) => '<i class="' + (i < l ? 'on' : '') + '"></i>').join('');
    return '<div class="up"><div><h3>' + u.name + '</h3><p>' + u.desc + '</p><div class="pips">' + pips + '</div></div><button data-u="' + u.id + '"' + (max || S().cash < cost ? ' disabled' : '') + '>' + (max ? 'كامل' : fmt(cost)) + '</button></div>';
  }).join('');
}
$('upList').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-u]'); if (!b || b.disabled) return;
  const u = UPG.find((x) => x.id === b.dataset.u), l = S().up[u.id];
  if (l >= u.costs.length || S().cash < u.costs[l]) return;
  S().cash -= u.costs[l]; S().up[u.id]++; if (S().tut <= 3) setTut(4); persist(); Snd.cash(); renderShop();
});
const GUN_DESC = { pistol: 'ضربة متوسطة ومظبوطة', shotgun: 'قوي جداً من قريب', smg: 'سريع جداً بس بيطيش' };
function openMarket() {
  if (G.wanted > 0) { toast('"امشي من هنا، البوليس وراك!"', 'bad'); return; }
  G.state = 'market'; quiet(); renderMarket(); show('market');
}
function renderMarket() {
  const s = S();
  $('mkCash').textContent = fmt(s.cash);
  const rows = [];
  for (const [k, w] of Object.entries(WEAPONS)) {
    const own = s.guns[k];
    rows.push('<div class="up"><div><h3>' + w.name + '</h3><p>' + (own ? 'معاك · ذخيرة ' + s.ammo[k] : GUN_DESC[k]) + '</p></div>' +
      (own ? '<button data-m="ammo:' + k + '"' + (s.cash < w.packPrice ? ' disabled' : '') + '>+' + w.pack + ' · ' + fmt(w.packPrice) + '</button>' : '<button data-m="gun:' + k + '"' + (s.cash < w.price ? ' disabled' : '') + '>' + fmt(w.price) + '</button>') + '</div>');
  }
  rows.push('<div class="up"><div><h3>درع واقي</h3><p>بيشيل جزء من الضرب · دلوقتي ' + Math.round(s.armor) + '%</p></div><button data-m="armor"' + (s.cash < ARMOR_PRICE || s.armor >= 100 ? ' disabled' : '') + '>' + fmt(ARMOR_PRICE) + '</button></div>');
  $('mkList').innerHTML = rows.join('');
}
$('mkList').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-m]'); if (!b || b.disabled) return;
  const s = S(), [what, k] = b.dataset.m.split(':');
  if (what === 'gun') { const w = WEAPONS[k]; if (s.cash < w.price) return; s.cash -= w.price; s.guns[k] = true; s.ammo[k] += w.pack; G.player.weapon = k; }
  if (what === 'ammo') { const w = WEAPONS[k]; if (s.cash < w.packPrice) return; s.cash -= w.packPrice; s.ammo[k] += w.pack; }
  if (what === 'armor') { if (s.cash < ARMOR_PRICE) return; s.cash -= ARMOR_PRICE; s.armor = 100; }
  persist(); Snd.reload(); Snd.cash(); renderMarket();
});
function syncToggles() {
  const s = 'الصوت: ' + (S().sound ? 'شغال' : 'مقفول');
  $('mSound').textContent = s; $('pSound').textContent = s;
  $('pQual').textContent = 'الجودة: ' + (S().hq ? 'عالية' : 'خفيفة');
}
function menuStats() {
  const s = S();
  $('menuStats').innerHTML = s.stats.heists > 0 ? '<span>الفلوس <b style="direction:ltr;display:inline-block">' + fmt(s.cash) + '</b></span><span>السرقات <b>' + s.stats.heists + '</b></span><span>أكبر سرقة <b style="direction:ltr;display:inline-block">' + fmt(s.stats.best) + '</b></span>' : '<span>مدينة على النيل، محلات مليانة فلوس، وبوليس صاحي.</span>';
}
function openMenu() { G.state = 'menu'; quiet(); menuStats(); syncToggles(); show('menu'); $('hud').classList.add('hidden'); }
function penalty(kind) {
  const p = G.player, s = S();
  const fine = Math.floor(s.cash * (kind === 'wasted' ? 0.15 : 0.1)), lost = p.loot;
  s.cash -= fine; if (kind === 'busted') { s.stats.busted++; for (const k of Object.keys(WEAPONS)) s.ammo[k] = Math.floor(s.ammo[k] / 2); }
  persist();
  const money = (v) => '<b style="color:#fff;direction:ltr;display:inline-block">' + fmt(v) + '</b>';
  return (lost > 0 ? (kind === 'busted' ? 'البوليس صادر الغنيمة اللي معاك: ' : 'الغنيمة ضاعت: ') + money(lost) + '<br>' : '') +
    (fine > 0 ? (kind === 'busted' ? 'ودفعت غرامة ' : 'ودفعت للمستشفى ') + money(fine) + '.' : 'المرة الجاية خليك أسرع، أو اقلع القناع وانت بعيد عن عينهم.') +
    (kind === 'busted' && Object.values(s.guns).some(Boolean) ? '<br>وأخدوا نص ذخيرتك.' : '');
}
function endRun(kind) {
  if (G.state !== 'play') return;
  G.state = kind; quiet(); Snd.bust();
  $(kind === 'busted' ? 'bustTxt' : 'wastedTxt').innerHTML = penalty(kind);
  if (G.player.car) exitCar();
  G.player.loot = 0; if (kind === 'wasted') { S().armor = 0; persist(); }
  stopRob(); show(kind); $('hud').classList.add('hidden');
}
function respawn() {
  const p = G.player;
  p.pos.set(G.safehouse.x, 0.22, G.safehouse.z + 1.5); p.vel.set(0, 0, 0); p.yaw = 0; camYaw = Math.PI;
  p.masked = false; p.mask.visible = false; p.stamina = maxStamina(); p.hp = 100; p.h.down = 0; p.h.g.visible = true;
  G.wanted = 0; G.seenT = 0; last.w = -1;
  for (const c of G.cops.slice()) removeCop(c);
  for (const c of G.cars.slice()) if (c.kind === 'police') { G.scene.remove(c.g); G.cars.splice(G.cars.indexOf(c), 1); }
  for (const t of G.targets) t.alarmed = false;
}
const click = (id, fn) => $(id).addEventListener('click', () => { Snd.init(); Snd.click(); fn(); });
click('mPlay', () => startPlay());
click('mHelp', () => { helpBack = 'menu'; show('help'); });
click('hBack', () => show(helpBack));
click('mSound', () => { S().sound = !S().sound; Snd.setOn(S().sound); persist(); syncToggles(); });
click('pSound', () => { S().sound = !S().sound; Snd.setOn(S().sound); persist(); syncToggles(); });
click('pQual', () => { S().hq = !S().hq; persist(); applyQuality(); syncToggles(); });
click('pResume', () => startPlay());
click('pHelp', () => { helpBack = 'pause'; show('help'); });
click('pMenu', () => openMenu());
click('pReset', () => show('confirm'));
click('cNo', () => show('pause'));
click('cYes', () => { const snd = S().sound, hq = S().hq; G.save = defSave(); G.save.sound = snd; G.save.hq = hq; persist(); G.player.loot = 0; G.player.weapon = null; for (const t of G.targets) t.cd = 0; if (G.player.car) exitCar(); respawn(); openMenu(); });
click('sBack', () => startPlay());
click('mkBack', () => startPlay());
click('bOk', () => { respawn(); startPlay(); });
click('wOk', () => { respawn(); startPlay(); });

G.hooks = {
  toast, setWanted, crime, copShot, damagePlayer, hurtFlash, smoke,
  busted: () => endRun('busted'), wasted: () => endRun('wasted'),
  shake: (k) => { shakeT = Math.max(shakeT, k * 0.5); },
  carSees: policeCarSees,
};

// marker beams fade out when the camera is close so they do not wash the screen
const near = (q) => clamp((Math.hypot(q.x - camera.position.x, q.z - camera.position.z) - 6) / 14, 0, 1);

// ---------------------------------------------------------------- main loop
let menuAng = 0, mapT = 0, fpsT = 0, fpsN = 0;
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (G.state === 'loading') return;
  G.time += dt;
  const playing = G.state === 'play', p = G.player;
  if (playing || G.state === 'menu') { updateDayNight(dt); updateCars(dt); updateCivs(dt, playing); idleDealer(dt); }
  if (playing) {
    for (const t of G.targets) if (t.cd > 0) t.cd = Math.max(0, t.cd - dt);
    p.hurtT -= dt;
    if (!p.car) updatePlayer(dt); else { p.pos.set(p.car.x, 0, p.car.z); p.yaw = Math.atan2(Math.cos(p.car.h), Math.sin(p.car.h)); p.vel.set(p.car.vx, 0, p.car.vz); }
    updateInteract(dt); updatePlayerGun(dt); updateCops(dt);
    p.regenT = (p.regenT || 0) - dt;
    if (p.regenT <= 0 && p.hp < 100) p.hp = Math.min(100, p.hp + (G.wanted ? 2 : 6) * dt);
    if (!p.robTarget) Snd.bellOff();
    if (G.wanted > 0) {
      let sx = 0, sz = 0, sd = 1e9;
      const pc = G.nearestPolice; if (pc) { sx = pc.x; sz = pc.z; sd = Math.hypot(pc.x - p.pos.x, pc.z - p.pos.z); }
      for (const c of G.cops) if (!c.dead && c.state === 'chase') { const d = Math.hypot(c.h.g.position.x - p.pos.x, c.h.g.position.z - p.pos.z); if (d < sd * 0.7) { sd = d; sx = c.h.g.position.x; sz = c.h.g.position.z; } }
      Snd.sirenAt(sd < 150, sx, sz);
    } else Snd.sirenAt(false);
    Snd.ambience(dt, G.night);
    if (G.state === 'play') {
      updateCamera(dt); updateHUD(dt);
      if (S().tut === 1 && G.wanted === 0) setTut(2);
      mapT -= dt; if (mapT <= 0) { mapT = 0.1; drawMap(); }
      const o = objective(), key = o.text + (o.at ? 1 : 0);
      if (last.obj !== key) { last.obj = key; ui.obj.innerHTML = o.text; }
      if (o.at && Math.hypot(o.at.x - p.pos.x, o.at.z - p.pos.z) > 5) {
        arrow.visible = true; const ay = (p.car ? 2.6 : p.pos.y + 2.75) + Math.sin(G.time * 4) * 0.08;
        arrow.position.set(p.pos.x, ay, p.pos.z); arrow.lookAt(o.at.x, ay, o.at.z);
      } else arrow.visible = false;
      if (S().hq && !S().autoQ) {
        fpsT += dt; fpsN++;
        if (fpsT > 6) { const fps = fpsN / fpsT; S().autoQ = true; if (fps < 30) { S().hq = false; applyQuality(); toast('خففت الجودة عشان اللعبة تبقى أنعم'); } persist(); }
      }
    }
  } else if (G.state === 'menu') {
    arrow.visible = false;
    menuAng += dt * 0.05;
    camera.position.set(Math.cos(menuAng) * 95, 46, Math.sin(menuAng) * 95); camera.lookAt(0, 6, 0);
    const L = G.lights.dir; sun.position.set(L.x * 90, L.y * 90, L.z * 90); sun.target.position.set(0, 0, 0);
    Snd.listener.x = camera.position.x; Snd.listener.z = camera.position.z;
  }
  updateFX(dt);
  const pulse = 0.18 + Math.sin(G.time * 3) * 0.06;
  for (const t of G.targets) {
    const avail = t.cd <= 0, locked = t.tt.tools > S().up.tools;
    t.beam.visible = avail && !locked; t.beam.material.opacity = pulse * near(t);
    t.ring.material.opacity = avail ? (locked ? 0.25 : 0.85) : 0.15;
    t.front.material.emissiveIntensity = t.alarmed && avail ? (Math.floor(G.time * 8) % 2 ? 2 : 0.1) : 0.25 + G.night * 0.45;
  }
  for (const q of [G.safehouse, G.fence, G.market]) q.beam.material.opacity = (pulse + 0.05) * near(q);
  if (S().hq) composer.render(); else renderer.render(scene, camera);
}

// ---------------------------------------------------------------- boot
async function boot() {
  const bar = $('loadBar'), step = (v) => { bar.style.width = v + '%'; return new Promise((r) => setTimeout(r, 20)); };
  try { await Promise.race([Promise.all([document.fonts.load('900 54px Cairo', 'كشك'), document.fonts.load('900 54px Cairo', 'ATM')]), new Promise((r) => setTimeout(r, 2500))]); } catch (e) { /* ignore */ }
  await step(15);
  buildWorld(scene, renderer); await step(55);
  for (const q of [G.safehouse, G.fence, G.market]) Object.assign(q, marker(scene, q.x, q.z, q.color));
  buildNav(); await step(70);
  makePlayer(); spawnCivs(24); spawnDealer(); setupCarLights(scene); setupFX(scene); spawnCars(); await step(85);
  respawn();
  applyQuality();
  renderer.compile(scene, camera);
  await step(100);
  openMenu();
}
frame();
boot().catch((e) => { $('loadTxt').textContent = 'حصلت مشكلة: ' + e.message; console.error(e); });

// hooks for automated tests
window.__game = { G, startPlay, setWanted: (n) => setWanted(n, 'test'), enterCar, exitCar };
