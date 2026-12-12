// DASH GRAB — original mobile 3D heist game. Main loop, input, HUD, game flow.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { icon } from './icons.js';
import { toonify } from './toon.js';
import { loadChars } from './chars.js';
import { loadProps } from './props.js';
import { setupHeist, updateHeist, shotCam, camWatching, isSilent, robK, fuseNear, fuseTick, fuseReset } from './heist.js';
import { spawnDogs, spawnPickups, updateExtras, scareDogs } from './extras.js';
import { setupLife, updateLife, lifeDebug } from './life.js';
import { startIntro, updateIntro, stopIntro } from './intro.js';
import { buildLands, syncLands, landStations, updateLands, HOUSE, PLOT_PRICE, AREA_BOX, LAND_SPAWN, plots } from './lands.js';
import { W, wHost, wJoin, wBot, wLeave, wSend, wChallenge, wAgain, wMe, wOn, ROUND_S } from './words.js';
import { MP, mpHost, mpJoin, mpLeave, mpOn, updateMP, mpShot, mpWhere, mpMate, mpReviveTick, mpReviveReset, mpUnride, mpRideCar, rideTick, mpCanRevive, mpChat, mpPing, mpGoTo, mpMic, mpSpeaker, mpAnswer, mpLeaveTeam, mpTalking, mpShop, mpWanted, mpFriend, mpCopShot, mpBustFriend, mpHurtCop, mpGhostPolice, mpGhostCars, isGuest, shared, updateShared } from './mp.js';
import { loadKit, updateCity, setKitRange } from './city.js';
import { installIcons } from './ui-icons.js';
import { EMOTES, emoteById, clearEmote } from './emotes.js';
import { online, initOnline, register, login, logout, resetPass, claimName, nameError, errText, setAvatar, pushStats, cloudLoad, cloudSave, topPlayers } from './online.js';
import { hooks as PH, ev as pEv, gainXP, pg, xpNeed, MAX_LV, boostOn, MAIN, mainCur, daily, dailyList, DAILY_ALL, progOf, countOf, claimMain, claimDaily, claimable, checkMissions, OUTFITS, PACKS, emoteOfMonth, emotePrice, buyEmote, pass, passTier, passDaysLeft, passReward, rewardText, claimPass, buyPassPrem, passClaimable, PASS_TIERS, PASS_PTS, PASS_PRICE, MONTHS, GEM_PACKS, buyPack, buyOutfit, buySkin, unifyChar, PLAYER_FIT } from './progress.js';
import { SKINS, skinById, applySkin, skinIcon } from './skins.js';
import { AV, AV_LABEL, AV_NAMES, drawAvatar, randomAvatar, cleanAvatar } from './avatar.js';
import { G, $, R, rr, clamp, lerp, fmt, TAU, angLerp, damp, HALF, WORLD, BLOCK, NB, ROAD, P, FD, FZ0, roadC, groundY, collide, segEntry, los, buildNav, persist, curProfile, defSave, getProfiles, setProfiles, profKey, peekSave, UPG, BAG, WEAPONS, ARMOR_PRICE, BASE, RECRUIT_PRICE, GOODS, pick, GUARD_PRICE, MY_CARS, DRUGS, MANAGER_PRICE, DIST_CUT, DIST_SEC, ITEMS, DROPS, ITEM_W, HEALS, VESTS, HELMS, NADES } from './core.js';
import { dressPlayer } from './actors.js';
import { updateHQ, ensureMyCar, syncGuards, guardDown, guardsNear, farmState, wholesale, carriedDrugs, now, autoRun, distRun, distLeft, spawnOfficeNPC } from './hq.js';
import { Snd } from './audio.js';
import { buildWorld, updateDayNight, marker, inRoom, roomLocal, updateLights, lightState, hasLight, buildCheckpoints } from './world.js';
import { makePlayer, spawnCivs, updateCivs, updateCops, removeCop, animHuman, spawnDealer, idleDealer, syncGang, updateGang, spawnBuyers, updateBuyers, hurtMember, spawnCop, pose, hurtCop } from './actors.js';
import { makeCarModel, spawnCars, updateCars, nearestCar, enterCar, exitCar, pickTick, setupCarLights, policeCarSees } from './vehicles.js';
import { setupFX, updatePlayerGun, copShot, damagePlayer, smoke, memberShot, magOf, startReload, flame } from './weapons.js';
import { updateFX, throwNade, driveBy } from './weapons.js';

// ---------------------------------------------------------------- renderer
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: (window.devicePixelRatio || 1) < 2, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping;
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
// colour grade: a bit more saturation and contrast for a brighter, livelier look
composer.addPass(new ShaderPass({
  uniforms: { tDiffuse: { value: null }, sat: { value: 1.22 }, con: { value: 1.06 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform float sat; uniform float con; varying vec2 vUv; void main(){ vec4 c = texture2D(tDiffuse, vUv); float l = dot(c.rgb, vec3(0.299, 0.587, 0.114)); vec3 o = mix(vec3(l), c.rgb, sat); o = (o - 0.5) * con + 0.5; gl_FragColor = vec4(clamp(o, 0.0, 1.0), c.a); }',
}));

const mapC = $('map'), mapG = mapC.getContext('2d');
function applyQuality() {
  const hq = G.save.hq;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, hq ? 1.6 : 1));
  renderer.shadowMap.enabled = hq; sun.castShadow = hq;
  sun.shadow.mapSize.set(hq ? 2048 : 1024, hq ? 2048 : 1024);
  setKitRange(hq ? 150 : 100);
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
// things in the bag (besides cash): weight in kilos and value
const itemsW = (it) => Object.entries(it || {}).reduce((a, [k, n]) => a + (ITEMS[k] ? ITEMS[k].w * n : 0), 0);
const itemsV = (it, sellOnly) => Object.entries(it || {}).reduce((a, [k, n]) => a + (ITEMS[k] && !(sellOnly && ITEMS[k].build) ? ITEMS[k].v * n : 0), 0);
const capW = () => ITEM_W[S().up.bag];
const carry = () => G.player.items || (G.player.items = {});
const stash = () => S().inv || (S().inv = {});
const maxStamina = () => 100 * (1 + 0.25 * S().up.stamina);
let camYaw = Math.PI, camPitch = 0.3, shakeT = 0, lookIdle = 0;
const PITCH_UP = -0.85; // how far up you can look (aim at roofs and windows)
const last = {};
// progress: counters + XP (both saved)
const EV = (k, n = 1) => { pEv(k, n); persist(); };
const XP = (n) => { gainXP(n); persist(); };
G.ev = EV; G.xp = XP;
const XP_ROB = { hardware: 30, kiosk: 20, atm: 40, jewel: 70, bank: 140 };

// traffic offences add up (crashes, smashing things, hitting people); at 10 the police come for you
function violation(n, why) {
  return; // traffic offences (crashes, damage) no longer bring the police or messages
  // eslint-disable-next-line no-unreachable
  if (G.wanted > 0 || G.state !== 'play') return;
  G.viol = (G.viol || 0) + n;
  if (G.viol >= 10) { G.viol = 0; G.violWarn = false; const p = G.player; G.lastKnown.set(p.pos.x, p.pos.z); setWanted(1, 'مخالفات كتير (' + why + ')! البوليس عايزك', 8); }
  else if (G.viol >= 6 && !G.violWarn) { G.violWarn = true; toast('خلي بالك: مخالفاتك ' + Math.round(G.viol) + ' من 10', 'bad'); }
}
function setWanted(n, why, eta = 20) {
  n = clamp(n, 0, 5);
  if (mpWanted(n, why, eta)) return; // shared team game, guest's phone: the host keeps the team's stars
  if (n > G.wanted && why) { toast(why, 'bad'); Snd.alert(); }
  if (n > 0) G.peak = Math.max(G.peak || 0, n);
  if (n === 0 && G.wanted > 0) { const pk = G.peak || G.wanted; G.peak = 0; EV('escape'); if (pk >= 3) EV('escape3'); if (pk >= 5) EV('escape5'); XP(25 * pk); }
  if (n === 0 && G.wanted > 0) { toast('هربت منهم!', 'good'); Snd.cash(); if (S().tut === 1) setTut(2); }
  // reinforcements need time to reach the scene; only nearby patrols react at once
  if (G.wanted === 0 && n > 0) G.policeETA = eta + 2 * S().up.contacts;
  if (n === 0) { G.policeETA = 0; G.hostile = false; }
  G.wanted = n; G.seenT = 0;
  const p = G.player;
  if (n > 0) for (const c of G.cops) if (!c.dead && c.state !== 'chase' && (G.policeETA <= 0 || Math.hypot(c.h.g.position.x - p.pos.x, c.h.g.position.z - p.pos.z) < 40)) c.state = 'chase';
  if (n === 0) for (const c of G.cops) if (c.state === 'chase' || c.state === 'search') c.state = 'return';
}
// a crime is reported if police can see or hear it, or (usually) by witnesses
function crime(level, msg, certain = false) {
  const p = G.player;
  if (G.wanted > 0 && level <= G.wanted) { G.seenT = 0; G.lastKnown.set(p.pos.x, p.pos.z); return; }
  const copNear = G.cops.some((c) => !c.dead && Math.hypot(c.h.g.position.x - p.pos.x, c.h.g.position.z - p.pos.z) < 45 && los(c.h.g.position.x, c.h.g.position.z, p.pos.x, p.pos.z));
  const witness = G.civs.some((c) => c.h.down <= 0 && Math.hypot(c.h.g.position.x - p.pos.x, c.h.g.position.z - p.pos.z) < 26);
  if (certain || copNear || (witness && R() < 0.75)) { G.lastKnown.set(p.pos.x, p.pos.z); setWanted(Math.max(G.wanted, level), msg, copNear ? 8 : 20); }
}
function setTut(n) { if (S().tut < n) { S().tut = n; persist(); } }

// ---------------------------------------------------------------- HUD
const ui = {
  cash: $('cash'), loot: $('loot'), cap: $('cap'), bagBar: $('bagBar').firstElementChild, stam: $('stam').firstElementChild,
  hp: $('hpBar'), ar: $('arBar'), stars: [...$('stars').children], obj: $('obj'), toast: $('toast'), act: $('bAct'), actLbl: $('actLbl'),
  mask: $('bMask'), sprint: $('bSprint'), fire: $('bFire'), weapon: $('bWeapon'), wName: $('wName'), wAmmo: $('wAmmo'), flash: $('flash'),
  joy: $('joy'), knob: $('knob'), joyHint: $('joyHint'), speed: $('speed'), clock: $('clock'), hurt: $('hurt'),
  eta: $('eta'), hid: $('hidHint'), goods: $('goodsRow'), reload: $('bReload'), nitro: $('bNitro'), nitroBar: $('nitroBar'), hitm: $('hitm'),
  pedals: [$('bGas'), $('bBrake'), $('bLeft'), $('bRight')], aim: $('bAim'), jump: $('bJump'), crouch: $('bCrouch'), xh: $('xhair'),
};
let toastT = 0;
// notifications: a short stack of small cards; the same text twice in a row just refreshes the card
const NT_IC = { money: '$', bad: '!', good: '✓', '': 'i' };
function toast(text, cls = '') {
  const box = ui.toast, top = box.lastElementChild;
  if (top && top.dataset.t === text && !top.classList.contains('out')) { clearTimeout(top._t); top._t = setTimeout(() => ntGone(top), 3200); return; }
  const d = document.createElement('div'); d.className = 'nt ' + cls; d.dataset.t = text;
  const i = document.createElement('i'); i.textContent = NT_IC[cls] || 'i'; const sp = document.createElement('span'); sp.textContent = text;
  d.append(i, sp); box.append(d);
  while (box.children.length > 3) box.firstElementChild.remove();
  d._t = setTimeout(() => ntGone(d), cls === 'bad' ? 3600 : 3000);
}
function ntGone(d) { d.classList.add('out'); setTimeout(() => d.remove(), 360); }
function setText(el, key, v) { if (last[key] !== v) { last[key] = v; el.textContent = v; } }
function setW(el, key, pct) { const v = clamp(pct, 0, 100).toFixed(1) + '%'; if (last[key] !== v) { last[key] = v; el.style.width = v; } }
let msT = 0;
function updateHUD(dt) {
  const p = G.player, s = S();
  setText(ui.cash, 'cash', fmt(s.cash)); setText(ui.loot, 'loot', fmt(p.loot)); setText(ui.cap, 'cap', '/ ' + fmt(capNow()));
  setW(ui.bagBar, 'bw', (p.loot / capNow()) * 100); setW(ui.stam, 'st', (p.stamina / maxStamina()) * 100);
  setW(ui.hp.firstElementChild, 'hp', p.hp); setW(ui.ar.firstElementChild, 'ar', s.armor);
  ui.hp.classList.toggle('low', p.hp < 35);
  ui.hurt.classList.toggle('low', p.hp < 35 && !p.downed && !p.car);
  // gear on the body and its level next to the bars
  const vOn = s.vestLv > 0 && s.armor > 0, hOn = s.helmLv > 0 && s.helm > 0;
  if (last.gear !== '' + vOn + hOn + s.vestLv + s.helmLv) {
    last.gear = '' + vOn + hOn + s.vestLv + s.helmLv;
    p.vest.visible = vOn; p.helm.visible = hOn;
    if (vOn) p.vest.children.forEach((m) => m.material.color.set(VESTS[s.vestLv].col));
    if (hOn) p.helm.material.color.set(HELMS[s.helmLv].col);
    $('gearT').textContent = (hOn ? '⛑' + s.helmLv + ' ' : '') + (vOn ? '🦺' + s.vestLv : '');
  }
  if (!p.downed && last.dn) downBar(null); last.dn = p.downed;
  const nk = s.nadeK || 'frag', nn = s.nades.frag + s.nades.smoke;
  $('bNade').classList.toggle('hidden', !!p.car || G.state !== 'play' || nn === 0);
  setText($('nadeIc'), 'nic', NADES[nk].ic); setText($('nadeN'), 'nn', '' + s.nades[nk]);
  const hn = s.heals.band + s.heals.kit; $('bHeal').classList.toggle('hidden', !!p.car || G.state !== 'play'); $('bHeal').classList.toggle('alt', hn === 0);
  setText($('healN'), 'hn', s.heals.kit + ' ✚ ' + s.heals.band + ' 🩹');
  const P = pg(); setText($('lvB'), 'lv', 'Lv ' + P.lv); setW($('xpBar').firstElementChild, 'xp', P.lv >= MAX_LV ? 100 : (P.xp / xpNeed(P.lv)) * 100);
  setText($('gemT'), 'gem', '◆ ' + P.gems); $('xpBar').classList.toggle('boost', boostOn());
  msT -= dt; if (msT <= 0) { msT = 1; checkMissions(); $('msBtn').classList.toggle('on', claimable()); }
  if (last.w !== G.wanted) { last.w = G.wanted; ui.stars.forEach((e, i) => e.classList.toggle('on', i < G.wanted)); ui.flash.classList.toggle('on', G.wanted > 0); }
  ui.mask.classList.toggle('on', p.masked); setText(ui.mask, 'mk', p.masked ? 'اقلع' : 'قناع');
  ui.sprint.classList.toggle('on', p.sprinting || (!!p.car && G.input.sprint)); setText(ui.sprint, 'sp', p.car ? 'فرامل' : 'جري');
  const owned = Object.keys(WEAPONS).filter((k) => s.guns[k]);
  ui.weapon.classList.toggle('hidden', owned.length === 0 || !!p.car);
  setText(ui.wName, 'wn', p.weapon ? WEAPONS[p.weapon].name : 'إيدك');
  setText(ui.wAmmo, 'wa', p.weapon ? (p.reloadT > 0 ? 'تعمير..' : magOf(p.weapon) + ' / ' + (s.ammo[p.weapon] - magOf(p.weapon))) : '—');
  ui.reload.classList.toggle('hidden', !p.weapon || !!p.car);
  ui.reload.classList.toggle('on', p.reloadT > 0);
  const drv = !!p.car && S().drive === 'btn';
  for (const e of ui.pedals) e.classList.toggle('hidden', !drv);
  ui.nitro.classList.toggle('hidden', !p.car);
  if (p.car) setW(ui.nitroBar, 'nb', (p.nitro === undefined ? 1 : p.nitro) * 100);
  ui.mask.classList.toggle('hidden', !!p.car);
  ui.fire.classList.toggle('hidden', !p.weapon || (!!p.car && !driveBy())); ui.fire.classList.toggle('car', !!p.car);
  ui.fire.classList.toggle('on', G.input.fire);
  ui.aim.classList.toggle('hidden', !p.weapon || !!p.car); ui.aim.classList.toggle('on', !!p.ads);
  ui.jump.classList.toggle('hidden', !!p.car); ui.crouch.classList.toggle('hidden', !!p.car); ui.crouch.classList.toggle('on', !!p.crouch);
  $('emoBtn').classList.toggle('hidden', !!p.car);
  ui.speed.classList.toggle('hidden', !p.car);
  if (p.car) setText(ui.speed.firstElementChild, 'kmh', String(Math.round(Math.abs(p.car.fwd) * 3.6)));
  const hh = Math.floor(G.tod), mm = Math.floor((G.tod - hh) * 60);
  setText(ui.clock, 'clk', String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0'));
  if (G.standoff && !last.so && !p.downed) toast('البوليس: "ارفع إيدك! سلّم نفسك!"', 'bad');
  last.so = G.standoff;
  const showEta = G.wanted > 0 && G.policeETA > 0;
  ui.eta.classList.toggle('hidden', !showEta);
  if (showEta) setText(ui.eta, 'eta', '🚨 البوليس جاي خلال ' + Math.ceil(G.policeETA) + ' ثانية');
  ui.hid.classList.toggle('hidden', !p.hidden);
  const dr = Object.keys(DRUGS).filter((k) => s.prod[k] > 0).map((k) => DRUGS[k].name + ' ' + s.prod[k]).join(' · ');
  ui.goods.classList.toggle('hidden', s.goods <= 0 && s.crew <= 0 && !dr);
  setText(ui.goods, 'gd', (s.goods > 0 ? 'بضاعة: ' + s.goods + '  ' : '') + (dr ? dr + '  ' : '') + (s.crew > 0 ? 'رجالتك: ' + s.crew : ''));
}
function hurtFlash() { if (G.player && !G.player.car) G.player.hitT = 0.3; ui.hurt.classList.add('on'); setTimeout(() => ui.hurt.classList.remove('on'), 80); shakeT = Math.max(shakeT, 0.25); }

// minimap: heading-up (turns with the camera), zoomed around the player, pictogram icons
let mapBase = null;
const MAP_SPAN = 150; // metres across the minimap
function buildMapBase() {
  const size = 640, s = size / WORLD, c = document.createElement('canvas'); c.width = size; c.height = Math.round((WORLD + FD) * s);
  const g = c.getContext('2d');
  g.fillStyle = '#2a5a86'; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#3a3654'; g.fillRect(0, FD * s, size, size); // city streets
  // forest (north): dark green, roads and village
  g.fillStyle = '#2f5a2e'; g.fillRect(0, 0, size, FD * s);
  g.fillStyle = '#6a6470'; g.fillRect((HALF - 5) * s, (-258 - FZ0) * s, 10 * s, (FD - 258 + HALF + 166) * s);
  g.fillStyle = '#8a6a48'; g.fillRect((HALF - 116) * s, (-258 - FZ0) * s, 232 * s, 12 * s);
  g.fillStyle = '#b08a5a'; for (const v of G.village || []) g.fillRect((v.x + HALF - 4) * s, (v.z - FZ0 - 3.5) * s, 8 * s, 7 * s);
  for (const k of Object.keys(G.farms)) { const b = G.farms[k].block; g.fillStyle = k === 'shabu' ? '#6a6a78' : '#4f8a2a'; g.fillRect((b.x0 + HALF) * s, (b.z0 - FZ0) * s, BLOCK * s, BLOCK * s); }
  g.save(); g.translate(0, FD * s);
  for (const b of G.blocks) { g.fillStyle = b.type === 'city' ? '#8c84a0' : b.type === 'market' ? '#7a6248' : b.type === 'hq' ? '#7a4a48' : b.type === 'farmS' ? '#6a6a78' : b.type === 'farmH' || b.type === 'farmC' ? '#4f7a2a' : '#5f9a48'; g.fillRect((b.x0 + HALF) * s, (b.z0 + HALF) * s, BLOCK * s, BLOCK * s); }
  g.fillStyle = '#c4bcd6';
  for (const b of G.buildings) g.fillRect((b.x0 + HALF) * s + 1, (b.z0 + HALF) * s + 1, (b.x1 - b.x0) * s - 2, (b.z1 - b.z0) * s - 2);
  g.restore();
  mapBase = c;
}
function mapIcons() {
  const L = [];
  if (G.area === 'lands') {
    const h = home();
    for (const pl of plots) { const q = pl.st[0]; L.push({ q, t: pl.i === h.plot ? 'home' : 'plot', dim: h.plot >= 0 && pl.i !== h.plot }); }
    for (const e of G.landExits) L.push({ q: e, t: 'exit' });
    return L;
  }
  for (const t of G.targets) L.push({ q: t, t: t.type, dim: t.cd > 0 || t.tt.tools > S().up.tools });
  L.push({ q: G.safehouse, t: 'safe' }, { q: G.fence, t: 'fence' }, { q: G.market, t: 'market' }, { q: G.hq, t: 'hq' });
  for (const e of G.exits || []) L.push({ q: e, t: 'exit' });
  for (const k of Object.keys(DRUGS)) L.push({ q: G.farms[k].a, t: FARM_ICON[k], dim: !S().biz[k].own });
  if (Math.hypot(G.stash.x - G.player.pos.x, G.stash.z - G.player.pos.z) < 45) L.push({ q: G.stash, t: 'stash', small: true }, { q: G.office, t: 'office', small: true }, { q: G.garageQ, t: 'garage', small: true });
  if (G.waypoint) L.push({ q: G.waypoint, t: 'way' });
  for (const q of G.posts || []) L.push({ q, t: 'post' });
  for (const h of G.hides) if (G.wanted > 0 || Math.hypot(h.x - G.player.pos.x, h.z - G.player.pos.z) < 40) L.push({ q: h, t: 'hide', small: true });
  if (sellable() > 0) for (const b of G.buyers) if (b.leaving <= 0) L.push({ q: b, t: 'buyer' });
  return L;
}
let mapYaw = null, curObj = { at: null };
const FARM_ICON = { hash: 'farmH', coke: 'farmC', shabu: 'farmS' };
const RIM = new Set(['exit', 'way', 'hq', 'safe', 'fence', 'market', 'farmH', 'farmC', 'farmS']);
const sellable = () => S().goods + carriedDrugs();
function drawMap(dt) {
  const size = mapC.width; if (!size) return;
  if (!mapBase) buildMapBase();
  const p = G.player, k = size / MAP_SPAN, c = size / 2, g = mapG;
  // camera forward points up
  mapYaw = mapYaw === null ? camYaw : angLerp(mapYaw, camYaw, damp(10, dt));
  const fx = -Math.sin(mapYaw), fz = -Math.cos(mapYaw), rot = -Math.PI / 2 - Math.atan2(fz, fx);
  const cs = Math.cos(rot), sn = Math.sin(rot);
  const M = (x, z) => { const dx = (x - p.pos.x) * k, dz = (z - p.pos.z) * k; return [c + dx * cs - dz * sn, c + dx * sn + dz * cs]; };
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#2a5a86'; g.fillRect(0, 0, size, size);
  g.save(); g.translate(c, c); g.rotate(rot); g.translate(-p.pos.x * k, -p.pos.z * k);
  if (G.area === 'lands') { g.fillStyle = '#d6bd86'; g.fillRect(-146 * k, 724 * k, 282 * k, 116 * k); g.fillStyle = '#5f8f48'; g.fillRect(-140 * k, 730 * k, 270 * k, 104 * k); g.fillStyle = '#3c3a42'; g.fillRect(-136 * k, 776 * k, 262 * k, 12 * k); g.fillStyle = '#8a6a48'; g.fillRect(-162 * k, 779 * k, 28 * k, 6 * k); for (const pl of plots) { g.fillStyle = pl.i === home().plot ? '#3dff8a' : 'rgba(255,200,61,.55)'; const z0 = pl.fz > 0 ? pl.frontZ - 30 : pl.frontZ; g.fillRect((pl.cx - 17) * k, z0 * k, 34 * k, 30 * k); } }
  else { const bs = (WORLD * k) / mapBase.width; g.drawImage(mapBase, -HALF * k, FZ0 * k, mapBase.width * bs, mapBase.height * bs); }
  if (G.waypoint) { const pts = routePts(); g.strokeStyle = 'rgba(255,225,74,.9)'; g.lineWidth = size / 45; g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, z], i) => (i ? g.lineTo(x * k, z * k) : g.moveTo(x * k, z * k))); g.stroke(); }
  if (G.wanted > 0) { g.strokeStyle = 'rgba(255,77,94,.85)'; g.lineWidth = size / 70; g.beginPath(); g.arc(G.lastKnown.x * k, G.lastKnown.y * k, 30 * k, 0, TAU); g.stroke(); }
  g.restore();
  const blink = Math.floor(G.time * 4) % 2, d = size / 150;
  const dot = (x, z, r, col) => { const [X, Y] = M(x, z); g.fillStyle = col; g.beginPath(); g.arc(X, Y, r, 0, TAU); g.fill(); };
  // icons (kept upright); far ones are clamped to the rim
  const o = curObj;
  for (const it of mapIcons()) {
    let [X, Y] = M(it.q.x, it.q.z); const dx = X - c, dy = Y - c, r = Math.hypot(dx, dy), rim = c - 11 * d;
    const isObj = o.at === it.q;
    if (r > rim) { if (!isObj && !RIM.has(it.t)) continue; X = c + (dx / r) * rim; Y = c + (dy / r) * rim; }
    const sz = (it.small ? 13 : isObj ? 22 : 17) * d;
    g.globalAlpha = it.dim ? 0.35 : 1;
    g.drawImage(icon(it.t, 64), X - sz / 2, Y - sz / 2, sz, sz);
  }
  g.globalAlpha = 1;
  { const f = mpWhere(); if (f && f.team) { const [X, Y] = M(f.x, f.z), dx = X - c, dy = Y - c, r = Math.hypot(dx, dy), rim = c - 11 * d, s = r > rim ? rim / r : 1, sz = 20 * d; if (!f.down || blink) g.drawImage(icon('mate', 64), c + dx * s - sz / 2, c + dy * s - sz / 2, sz, sz); } }
  for (const m of G.gang) if (!G.player.car) dot(m.h.g.position.x, m.h.g.position.z, 2.4 * d, '#ff6b6b');
  for (const cp of G.cops) if (!cp.dead) dot(cp.h.g.position.x, cp.h.g.position.z, 3 * d, cp.state === 'chase' ? (blink ? '#ff4d5e' : '#4da3ff') : '#9fc3ff');
  for (const car of [...G.cars, ...mpGhostCars()]) if (car.kind === 'police' || car.kind === 'ghost') { const [X, Y] = M(car.x, car.z); g.fillStyle = blink ? '#ff4d5e' : '#4da3ff'; g.fillRect(X - 4 * d, Y - 4 * d, 8 * d, 8 * d); }
  // player arrow, relative to the map rotation
  g.save(); g.translate(c, c); g.rotate(rot + Math.PI / 2 + Math.atan2(Math.cos(p.yaw), Math.sin(p.yaw)));
  g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 1.5 * d;
  g.beginPath(); g.moveTo(0, -8 * d); g.lineTo(6 * d, 6 * d); g.lineTo(0, 3 * d); g.lineTo(-6 * d, 6 * d); g.closePath(); g.stroke(); g.fill();
  g.restore();
  // north marker on the rim
  const [nx, ny] = M(p.pos.x, p.pos.z - 1000), nd = Math.hypot(nx - c, ny - c), rr2 = c - 7 * d;
  g.fillStyle = '#ffc83d'; g.font = `900 ${11 * d}px Tahoma`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('N', c + ((nx - c) / nd) * rr2, c + ((ny - c) / nd) * rr2);
}

// ---------------------------------------------------------------- checkpoints: cops stop you and look in the car
function updatePosts(dt) {
  const p = G.player, s = S();
  for (const q of G.posts) {
    q.cops = q.cops.filter((c) => G.cops.includes(c) && !c.dead);
    const d = Math.hypot(q.x - p.pos.x, q.z - p.pos.z);
    // man the post again when you are away and calm
    if (q.cops.length < 2 && G.wanted === 0 && (d > 70 || !q.init)) {
      q.init = true;
      for (const side of [-1, 1]) {
        if (q.cops.length >= 2) break;
        const o = side * (ROAD / 2 - 1.6), x = q.axis === 'x' ? q.x + side * 1.2 : q.x + o, z = q.axis === 'x' ? q.z + o : q.z + side * 1.2;
        const c = spawnCop(x, z, 'post'); c.post = q; c.face = q.axis === 'x' ? (side > 0 ? Math.PI : 0) : (side > 0 ? -Math.PI / 2 : Math.PI / 2); q.cops.push(c);
      }
    }
    if (d > 26) { q.checked = false; continue; }
    if (q.checked || G.wanted > 0 || !q.cops.some((c) => c.state === 'post')) continue;
    if (d > (p.car ? 8 : 3.5)) continue;
    q.checked = true;
    const hot = s.goods + carriedDrugs() > 0, guns = Object.values(s.guns).some(Boolean) && p.weapon;
    if (p.car) {
      const sp = Math.abs(p.car.fwd) * 3.6;
      if (sp > 35) { G.lastKnown.set(p.pos.x, p.pos.z); setWanted(2, 'كسرت الكمين! البوليس وراك', 4); continue; }
      toast('كمين! العسكري بيبص في العربية...', 'bad');
      setTimeout(() => {
        if (G.state !== 'play' || G.wanted > 0) return;
        if (hot && R() < 0.6) { G.lastKnown.set(p.pos.x, p.pos.z); setWanted(2, 'لقوا البضاعة في العربية!', 3); }
        else if (p.loot > 0 && R() < 0.35) { G.lastKnown.set(p.pos.x, p.pos.z); setWanted(1, 'لقوا فلوس مسروقة في الشنطة!', 3); }
        else { toast('"عدّي يا باشا"', 'good'); EV('post'); XP(20); }
      }, 1300);
    } else {
      if (hot && R() < 0.4) { G.lastKnown.set(p.pos.x, p.pos.z); setWanted(1, 'العسكري فتّشك ولقى البضاعة!', 3); }
      else if (guns && R() < 0.5) { G.lastKnown.set(p.pos.x, p.pos.z); setWanted(1, 'العسكري شاف السلاح معاك!', 3); }
      else toast('العسكري بصلك وسابك تعدّي', 'good');
    }
  }
}
// running a red light in front of the police
let inCross = null;
let bridgeT = 0;
function checkRedLight() {
  bridgeT -= 1 / 60;
  const p = G.player, c = p.car; if (!c) { inCross = null; return; }
  const i = Math.round((c.x + HALF - ROAD / 2) / P), j = Math.round((c.z + HALF - ROAD / 2) / P);
  const inside = Math.abs(c.x - roadC(i)) < ROAD / 2 && Math.abs(c.z - roadC(j)) < ROAD / 2 && hasLight(i, j);
  // running a red light is not punished (no stars, no messages)
  inCross = inside ? i + ',' + j : null;
}

// GPS: an L-shaped route along the streets from you to the waypoint
const nearRoad = (v) => roadC(clamp(Math.round((v + HALF - 6) / (WORLD - 12) * NB), 0, NB));
function routePts() {
  const p = G.player, w = G.waypoint, px = p.pos.x, pz = p.pos.z;
  const rxp = nearRoad(px), rzp = nearRoad(pz), rxt = nearRoad(w.x), rzt = nearRoad(w.z);
  return Math.abs(px - rxp) < Math.abs(pz - rzp)
    ? [[px, pz], [rxp, pz], [rxp, rzt], [w.x, rzt], [w.x, w.z]]
    : [[px, pz], [px, rzp], [rxt, rzp], [rxt, w.z], [w.x, w.z]];
}
let wayMark = null;
function setWaypoint(x, z) {
  if (x === null) { G.waypoint = null; if (wayMark) { wayMark.beam.visible = wayMark.ring.visible = false; } return; }
  G.waypoint = { x: clamp(x, -HALF + 2, HALF - 2), z: clamp(z, FZ0 + 2, HALF - 2) };
  if (!wayMark) wayMark = marker(scene, 0, 0, 0xffe14a, 1.2);
  wayMark.beam.position.x = wayMark.ring.position.x = G.waypoint.x; wayMark.beam.position.z = wayMark.ring.position.z = G.waypoint.z;
  wayMark.beam.visible = wayMark.ring.visible = true;
}
// full-screen map: drag to move, pinch / buttons to zoom, tap to put a waypoint
const bmC = $('bmap'), bmG = bmC.getContext('2d'), BM = { x: 0, z: 0, s: 1, ptrs: new Map(), down: null, pinch: 0 };
const PLACE_NAME = { exit: 'خروج', hardware: 'أدوات بناء', forest: 'غابة النيل', post: 'كمين', hq: 'المقر', safe: 'المخبأ', fence: 'التاجر', market: 'السوق السودة', farmH: 'الحشيش', farmC: 'الكوكايين', farmS: 'معمل الشابو', way: 'العلامة' };
function bmFit() { const r = Math.min(2, devicePixelRatio || 1); bmC.width = innerWidth * r; bmC.height = innerHeight * r; BM.min = Math.min(bmC.width, bmC.height) / WORLD * 0.9; BM.s = clamp(BM.s, BM.min, BM.min * 8); }
function openBigMap() {
  if (G.state !== 'play') return;
  if (G.area === 'lands') { toast('الخريطة الكبيرة للمدينة بس'); return; }
  G.state = 'bigmap'; quiet(); show('bigmap'); bmFit();
  BM.s = BM.min * 2.2; BM.x = G.player.pos.x; BM.z = G.player.pos.z; drawBigMap();
}
const bmToWorld = (sx, sy) => [BM.x + (sx - bmC.width / 2) / BM.s, BM.z + (sy - bmC.height / 2) / BM.s];
function drawBigMap() {
  if (!mapBase) buildMapBase();
  const g = bmG, W = bmC.width, H = bmC.height, s = BM.s, d = Math.min(2, devicePixelRatio || 1);
  BM.x = clamp(BM.x, -HALF, HALF); BM.z = clamp(BM.z, FZ0, HALF);
  const M = (x, z) => [W / 2 + (x - BM.x) * s, H / 2 + (z - BM.z) * s];
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#2a5a86'; g.fillRect(0, 0, W, H);
  const [ox, oy] = M(-HALF, FZ0); g.imageSmoothingEnabled = true; g.drawImage(mapBase, ox, oy, WORLD * s, (WORLD + FD) * s);
  if (G.bridge) { const [bx, by] = M(HALF, G.bridge.z - 5); g.fillStyle = '#7a3a3a'; g.fillRect(bx, by, 132 * s, 10 * s); }
  if (G.waypoint) { const pts = routePts(); g.strokeStyle = 'rgba(255,225,74,.95)'; g.lineWidth = Math.max(4 * d, 3.5 * s); g.lineJoin = 'round'; g.lineCap = 'round'; g.beginPath(); pts.forEach(([x, z], i) => { const [X, Y] = M(x, z); i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.stroke(); }
  if (G.wanted > 0) { const [X, Y] = M(G.lastKnown.x, G.lastKnown.y); g.strokeStyle = 'rgba(255,77,94,.85)'; g.lineWidth = 3 * d; g.beginPath(); g.arc(X, Y, 30 * s, 0, TAU); g.stroke(); }
  const sz = clamp(9 * s, 22 * d, 40 * d);
  g.font = `900 ${12 * d}px Cairo, Tahoma`; g.textAlign = 'center'; g.textBaseline = 'top';
  for (const it of mapIcons()) {
    const [X, Y] = M(it.q.x, it.q.z), z2 = it.small ? sz * 0.7 : sz;
    if (X < -40 || Y < -40 || X > W + 40 || Y > H + 40) continue;
    g.globalAlpha = it.dim ? 0.45 : 1; g.drawImage(icon(it.t, 64), X - z2 / 2, Y - z2 / 2, z2, z2);
    if (PLACE_NAME[it.t]) { g.globalAlpha = 1; g.lineWidth = 3 * d; g.strokeStyle = 'rgba(0,0,0,.75)'; g.strokeText(PLACE_NAME[it.t], X, Y + z2 / 2 + 2 * d); g.fillStyle = '#fff'; g.fillText(PLACE_NAME[it.t], X, Y + z2 / 2 + 2 * d); }
  }
  g.globalAlpha = 1;
  for (const car of [...G.cars, ...mpGhostCars()]) if (car.kind === 'police' || car.kind === 'ghost') { const [X, Y] = M(car.x, car.z); g.fillStyle = '#4da3ff'; g.fillRect(X - 4 * d, Y - 4 * d, 8 * d, 8 * d); }
  if (G.myCarObj && G.cars.includes(G.myCarObj) && G.player.car !== G.myCarObj) { const [X, Y] = M(G.myCarObj.x, G.myCarObj.z); g.fillStyle = '#ff5a5a'; g.strokeStyle = '#fff'; g.lineWidth = 2 * d; g.beginPath(); g.arc(X, Y, 6 * d, 0, TAU); g.fill(); g.stroke(); }
  // you: an arrow in the direction you face
  const p = G.player, [X, Y] = M(p.pos.x, p.pos.z);
  g.save(); g.translate(X, Y); g.rotate(Math.PI - p.yaw);
  g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 2 * d; const a = 11 * d;
  g.beginPath(); g.moveTo(0, -a); g.lineTo(a * 0.75, a * 0.75); g.lineTo(0, a * 0.35); g.lineTo(-a * 0.75, a * 0.75); g.closePath(); g.stroke(); g.fill();
  g.restore();
  // north
  g.fillStyle = '#ffc83d'; g.font = `900 ${16 * d}px Tahoma`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N ▲', W - 40 * d, H - 26 * d);
}
const bmXY = (e) => { const r = Math.min(2, devicePixelRatio || 1); return [e.clientX * r, e.clientY * r]; };
bmC.addEventListener('pointerdown', (e) => {
  bmC.setPointerCapture(e.pointerId); BM.ptrs.set(e.pointerId, bmXY(e));
  if (BM.ptrs.size === 1) BM.down = { xy: bmXY(e), t: performance.now(), moved: false };
  else { BM.down = null; const [a, b] = [...BM.ptrs.values()]; BM.pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); }
});
bmC.addEventListener('pointermove', (e) => {
  if (!BM.ptrs.has(e.pointerId)) return;
  const prev = BM.ptrs.get(e.pointerId), cur = bmXY(e); BM.ptrs.set(e.pointerId, cur);
  if (BM.ptrs.size === 1) {
    BM.x -= (cur[0] - prev[0]) / BM.s; BM.z -= (cur[1] - prev[1]) / BM.s;
    if (BM.down && Math.hypot(cur[0] - BM.down.xy[0], cur[1] - BM.down.xy[1]) > 12) BM.down.moved = true;
  } else if (BM.ptrs.size === 2) {
    const [a, b] = [...BM.ptrs.values()], dd = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (BM.pinch > 0) BM.s = clamp(BM.s * dd / BM.pinch, BM.min, BM.min * 8);
    BM.pinch = dd;
  }
  drawBigMap();
});
const bmUp = (e) => {
  if (!BM.ptrs.has(e.pointerId)) return;
  BM.ptrs.delete(e.pointerId);
  if (BM.down && !BM.down.moved && performance.now() - BM.down.t < 500) {
    const [sx, sy] = BM.down.xy, [x, z] = bmToWorld(sx, sy);
    const w = G.waypoint, d = w ? Math.hypot(w.x - x, w.z - z) * BM.s : 1e9;
    if (d < 30) { setWaypoint(null); toast('اتمسحت العلامة'); } else { setWaypoint(x, z); Snd.click(); }
    drawBigMap();
  }
  BM.down = null; if (BM.ptrs.size < 2) BM.pinch = 0;
};
bmC.addEventListener('pointerup', bmUp); bmC.addEventListener('pointercancel', bmUp);
bmC.addEventListener('wheel', (e) => { e.preventDefault(); BM.s = clamp(BM.s * (e.deltaY < 0 ? 1.15 : 0.87), BM.min, BM.min * 8); drawBigMap(); }, { passive: false });
$('mapWrap').addEventListener('click', () => { Snd.init(); openBigMap(); });
addEventListener('resize', () => { if (G.state === 'bigmap') { bmFit(); drawBigMap(); } });

// objective text + arrow
function nearestTarget(types) {
  let best = null, bd = 1e9; const p = G.player;
  for (const t of G.targets) { if (!types.includes(t.type) || t.cd > 0 || t.tt.tools > S().up.tools) continue; const d = Math.hypot(t.x - p.pos.x, t.z - p.pos.z); if (d < bd) { bd = d; best = t; } }
  return best;
}
function nearestOf(list) { let best = null, bd = 1e9; const p = G.player; for (const q of list) { const d = Math.hypot(q.x - p.pos.x, q.z - p.pos.z); if (d < bd) { bd = d; best = q; } } return best; }
const cheapestUpgrade = () => Math.min(...UPG.map((u) => (S().up[u.id] < u.costs.length ? u.costs[S().up[u.id]] : 1e9)));
function objective() {
  const p = G.player, s = S(), T = s.tut;
  if (G.area === 'lands') {
    const h = home(), pl = plots[h.plot], bd = pl && pl.st.find((q) => q.k === 'board');
    if (h.plot < 0) return { text: s.cash >= PLOT_PRICE ? 'اختار بيت واشتريه من <b>اللوحة الصفرا</b>' : 'محتاج ' + fmt(PLOT_PRICE) + ' تشتري بيت.. اسرق في <b>المدينة</b> الأول', at: plots[0].st[0] };
    if (h.lv < 3) { const nx = HOUSE[h.lv + 1]; return { text: needOk(nx.need, nx.cash) ? 'معاك كل اللي محتاجه.. <b>' + (h.lv ? 'طوّر' : 'ابني') + ' بيتك</b> من لوحة الأرض' : 'بيتك جاهز.. ولما تجمع مواد بنا تقدر تطوّره لـ<b>' + nx.name + '</b>', at: bd }; }
    return { text: 'بيتك جاهز.. خزّن فلوسك وسلاحك واطلع اسرق', at: null };
  }
  if (p.hidden) return { text: 'انت مستخبي.. استنى لحد ما <b>النجوم</b> تخلص', at: null };
  if (G.wanted > 0) {
    if (p.car) return { text: 'اهرب بالعربية! ابعد عن البوليس', at: null };
    const h = nearestOf(G.hides);
    return { text: 'اهرب! اركب عربية أو <b>استخبى</b> في صندوق زبالة واقلع القناع', at: h && Math.hypot(h.x - p.pos.x, h.z - p.pos.z) < 60 ? h : null };
  }
  if (G.waypoint) return { text: 'روح <b>للعلامة</b> اللي حطيتها · ' + Math.round(Math.hypot(G.waypoint.x - p.pos.x, G.waypoint.z - p.pos.z)) + ' م', at: G.waypoint };
  if (T === 0) return { text: 'البس القناع واسرق <b>الكشك</b> (العلامة الصفرا)', at: nearestTarget(['kiosk']) };
  if (T <= 2 && p.loot > 0) return { text: 'اطلع من المدينة من <b>بوابة الخروج</b> (العلامة الخضرا) عشان الغنيمة تتحسبلك', at: nearestExit() };
  if (T <= 3 && s.cash >= cheapestUpgrade()) return { text: 'روح <b>المخبأ</b> واشتري أول تطوير (العلامة الزرقا)', at: G.safehouse };
  if (p.loot >= capNow() * 0.75 || itemsW(carry()) >= capW() * 0.8) return { text: 'الشنطة قربت تتملي، اطلع من <b>بوابة الخروج</b>', at: nearestExit() };
  if (s.income >= 200 && G.time % 40 < 12) return { text: 'المقر جاب دخل ' + fmt(s.income) + '، روح <b>المقر</b> خده', at: G.hq };
  for (const k of Object.keys(DRUGS)) {
    const b = s.biz[k]; if (!b.own) continue;
    if (b.field === 'ready' && G.time % 30 < 12) return { text: DRUGS[k].farm + ': المحصول جاهز، روح <b>' + DRUGS[k].b + '</b>', at: G.farms[k].a };
    if (b.done > 0 && G.time % 30 < 12) return { text: DRUGS[k].farm + ': البضاعة اتجهزت، روح <b>خدها</b>', at: G.farms[k].b };
  }
  if (sellable() > 0 && p.loot === 0) { const b = nearestOf(G.buyers.filter((q) => q.leaving <= 0)); if (b) return { text: 'بيع <b>البضاعة</b> للزبون (العلامة البنفسجي)', at: b }; }
  if (s.base === 0 && s.cash >= BASE[0].price && p.loot === 0 && G.time % 50 < 14) return { text: 'معاك فلوس تشتري <b>مقر للعصابة</b> (العلم الأحمر)', at: G.hq };
  if (s.base > 0 && s.crew < BASE[s.base - 1].slots && s.cash >= RECRUIT_PRICE + 500 && p.loot === 0 && G.time % 50 < 12) return { text: 'جنّد رجالة جداد من <b>المقر</b>', at: G.hq };
  const noGun = !Object.values(s.guns).some(Boolean);
  if (noGun && s.cash >= WEAPONS.pistol.price && p.loot === 0 && G.time % 50 < 14) return { text: 'معاك فلوس تشتري سلاح من <b>السوق السودة</b> (العلامة البرتقالي)', at: G.market };
  if (p.loot === 0 && s.cash >= cheapestUpgrade() && T >= 4 && G.time % 60 < 12) return { text: 'معاك فلوس، طوّر عدّتك في <b>المخبأ</b>', at: G.safehouse };
  const types = s.up.tools >= 2 ? ['bank', 'jewel'] : s.up.tools >= 1 ? ['jewel', 'atm'] : ['atm', 'kiosk'];
  const t = nearestTarget(types) || nearestTarget(['bank', 'jewel', 'atm', 'kiosk']);
  if (!t) return { text: 'كل المحلات اتسرقت. استنى شوية أو بيع اللي معاك', at: p.loot > 0 ? G.fence : null };
  return { text: 'اسرق <b>' + t.tt.name + '</b> (' + t.name + ')', at: t };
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
  if (e.pointerType === 'mouse' && e.button === 2 && G.player.weapon && !G.player.car) { G.player.ads = true; return; }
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
    const k = (S().sens || 1) * (G.player.ads ? (scoped() ? S().scopeSens || 0.35 : 0.55) : 1);
    camYaw -= (e.clientX - lookP[0]) * 0.0065 * k; camPitch = clamp(camPitch + (e.clientY - lookP[1]) * 0.0056 * k * (S().invY ? -1 : 1), PITCH_UP, 0.9);
    lookIdle = 1.3;
    lookP = [e.clientX, e.clientY];
  }
});
function endPointer(e) {
  if (e.pointerType === 'mouse') { I.fire = false; if (e.button === 2) G.player.ads = false; }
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
holdBtn(ui.reload, () => startReload(), () => {});
holdBtn($('bHeal'), () => startHeal(), () => {});
// grenade: tap throws the chosen one, the small ⇄ swaps frag / smoke
// the throw: wind-up and toss (Mixamo "toss grenade"); the grenade leaves the hand at the release point of the move
const TOSS = 1.4, TOSS_AT = 0.6;
function nadeThrow() {
  const s = S(), p = G.player; if (p.throwT > 0 || p.car || p.downed || p.hidden) return;
  let k = s.nadeK || 'frag'; if (!s.nades[k]) { k = k === 'frag' ? 'smoke' : 'frag'; s.nadeK = k; }
  if (!s.nades[k]) return;
  stopEmote(); stopHeal(); Snd.reload(); p.throwT = TOSS; p.throwK = k; p.ads = false;
}
function tossTick(dt) {
  const p = G.player; if (!(p.throwT > 0)) return;
  const t0 = p.throwT; p.throwT = Math.max(0, p.throwT - dt);
  if (p.car || p.downed) { p.throwT = 0; return; }
  if (t0 > TOSS_AT && p.throwT <= TOSS_AT) throwNade(p.throwK);
}
function nadeSwap() { const s = S(); s.nadeK = (s.nadeK || 'frag') === 'frag' ? 'smoke' : 'frag'; toast(NADES[s.nadeK].ic + ' ' + NADES[s.nadeK].name + ' (' + s.nades[s.nadeK] + ')'); }
$('nadeSw').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); nadeSwap(); });
holdBtn($('bNade'), () => nadeThrow(), () => {});
holdBtn(ui.aim, () => toggleAds(), () => {});
holdBtn(ui.jump, () => { I.jumpEdge = true; }, () => {});
holdBtn(ui.crouch, () => toggleCrouch(), () => {});
holdBtn(ui.nitro, () => { I.nitro = true; }, () => { I.nitro = false; });
holdBtn($('bGas'), () => { I.gas = true; }, () => { I.gas = false; });
holdBtn($('bBrake'), () => { I.brake = true; }, () => { I.brake = false; });
holdBtn($('bLeft'), () => { I.left = true; }, () => { I.left = false; });
holdBtn($('bRight'), () => { I.right = true; }, () => { I.right = false; });
$('pauseBtn').addEventListener('click', () => { if (G.state === 'play') openPause(); });
$('msBtn').addEventListener('click', () => { if (G.state === 'play') { Snd.init(); Snd.click(); openMissions('play'); } });
addEventListener('keydown', (e) => {
  if (e.target && e.target.tagName === 'INPUT') return;
  const k = e.key.toLowerCase(); Snd.init();
  if (I.keys[k]) return; I.keys[k] = true;
  if (G.state !== 'play') { if ((k === 'escape' && G.state === 'pause') || ((k === 'm' || k === 'escape') && G.state === 'bigmap')) startPlay(); return; }
  if (k === 'e') { I.action = true; I.actionEdge = true; }
  if (k === 'q') toggleMask();
  if (k === 'i' && G.state === 'play') openBag();
  if (k === 'f') I.fire = true;
  if (k === 'r') startReload();
  if (k === ' ') { e.preventDefault(); I.jumpEdge = true; }
  if (k === 'x' || k === 'control') toggleCrouch();
  if (k === 'z') toggleAds();
  if (k === 'g' || k === 'b') openEmotes();
  if (k === 'h' || k === '4') startHeal();
  if (k === 'q') nadeThrow();
  if (k === 'v') nadeSwap();
  if (k === 'c') cycleWeapon();
  if (k === 'escape' || k === 'p') openPause();
  if (k === 'm') openBigMap();
  if ((k === 't' || k === 'enter') && mpOn()) { e.preventDefault(); openChat(); }
});
addEventListener('keyup', (e) => { if (e.target && e.target.tagName === 'INPUT') return; const k = e.key.toLowerCase(); I.keys[k] = false; if (k === 'e') I.action = false; if (k === 'f') I.fire = false; });
addEventListener('blur', () => { I.keys = {}; I.action = I.sprint = I.fire = false; if (G.state === 'play') openPause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && G.state === 'play') openPause(); });

function toggleMask() {
  if (G.state !== 'play') return;
  const p = G.player;
  if (p.masked) { toast('القناع مش هيتقلع غير لما تطلع برا المدينة من بوابة الخروج', 'bad'); return; }
  p.masked = true; Snd.click(); p.mask.visible = true;
  toast('لبست القناع.. مش هتقدر تقلعه غير لما تطلع برا المدينة');
}
function cycleWeapon() {
  if (G.state !== 'play' || G.player.car) return;
  const owned = [null, ...Object.keys(WEAPONS).filter((k) => S().guns[k])];
  const p = G.player, i = owned.indexOf(p.weapon);
  p.weapon = owned[(i + 1) % owned.length]; Snd.reload();
  toast(p.weapon ? 'مسكت ' + WEAPONS[p.weapon].name : 'شلت السلاح');
}

function toggleAds() { const p = G.player; if (G.state !== 'play' || !p.weapon || p.car) return; p.ads = !p.ads; Snd.click(); }
function toggleCrouch() {
  const p = G.player; if (G.state !== 'play' || p.car) return;
  // crouch while sprinting = a forward roll
  if (p.sprinting && !p.air && !(p.slideT > 0)) { p.slideT = 0.95; p.slideV = Math.max(8.5, Math.hypot(p.vel.x, p.vel.z) * 1.15); p.crouch = false; Snd.step(p.pos.x, p.pos.z, true, false); return; }
  p.crouch = !p.crouch;
}
// ---------------------------------------------------------------- emotes
function emoteOwned(E) { const P = pg(); return E.free || (P.emotes || []).includes(E.id); }
function playEmote(id) {
  const p = G.player, E = emoteById(id); if (!E || p.car || p.downed || p.robTarget) return;
  if (!emoteOwned(E)) { toast(E.pass ? 'الرقصة دي من باس الشهر' : 'اشتري الرقصة دي من المتجر', 'bad'); return; }
  p.crouch = false; p.ads = false; p.h.em = { id, t: 0 }; p.emId = id;
}
function stopEmote() { const p = G.player; if (p.h.em) { clearEmote(p.h); p.emId = null; } }
function openEmotes() {
  if (G.state !== 'play' || G.player.car) return;
  const ring = $('emoRing'); ring.innerHTML = '';
  const list = EMOTES, n = list.length, R0 = Math.min(innerWidth, innerHeight) * 0.36;
  list.forEach((E, i) => {
    const a = (i / n) * TAU - Math.PI / 2, b = document.createElement('button');
    b.style.left = Math.cos(a) * R0 + 'px'; b.style.top = Math.sin(a) * R0 + 'px';
    const own = emoteOwned(E); if (!own) b.classList.add('lock');
    b.innerHTML = '<em>' + (EMO_IC[E.id] || '★') + '</em>' + E.name; b.dataset.e = E.id;
    ring.append(b);
  });
  $('emoName').textContent = 'اختار رقصة.. الرقصات المقفولة في المتجر وباس الشهر';
  $('emoWheel').classList.remove('hidden');
}
const EMO_IC = { yes: '👍', no: '🙅', cool: '😎', phone: '📱', wave: '👋', party: '🕺', clap: '👏', laugh: '😂', flex: '💪', robot: '🤖', shuffle: '👟', kungfu: '🥋', ball: '⚽', salute: '🫡', march: '🥁', hiphop: '🎧', victory: '🏆', fake: '💀', spin: '🌟', magic: '✨', king: '👑' };
function closeEmotes() { $('emoWheel').classList.add('hidden'); }
$('emoRing').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; e.stopPropagation(); const E = emoteById(b.dataset.e); if (!emoteOwned(E)) { $('emoName').textContent = E.name + ': ' + (E.pass ? 'من باس الشهر' : '◆ ' + E.gems + ' في المتجر'); return; } closeEmotes(); playEmote(E.id); });
$('emoWheel').addEventListener('pointerdown', (e) => { e.stopPropagation(); if (e.target.id === 'emoWheel') closeEmotes(); });
$('emoX').addEventListener('click', (e) => { e.stopPropagation(); closeEmotes(); });
$('emoBtn').addEventListener('pointerdown', (e) => e.stopPropagation());
$('emoBtn').addEventListener('click', () => { Snd.init(); Snd.click(); if ($('emoWheel').classList.contains('hidden')) openEmotes(); else closeEmotes(); });
// ---------------------------------------------------------------- crosshair and damage numbers
let xBloom = 0;
const dmgList = [], _v = new THREE.Vector3();
function dmgNum(x, y, z, n, crit) {
  const e = document.createElement('span'); e.textContent = Math.max(1, Math.round(n)); if (crit) e.className = 'crit';
  $('dmgNums').append(e); dmgList.push({ e, x: x + rr(-0.3, 0.3), y, z: z + rr(-0.3, 0.3), t: 0 });
  while (dmgList.length > 12) dmgList.shift().e.remove();
}
// looking through the sniper's scope
function scoped() { const p = G.player; return !!(p.ads && p.weapon && WEAPONS[p.weapon].scope && !p.car); }
// ---------------------------------------------------------------- healing (bandage / first aid kit)
function startHeal() {
  const p = G.player, s = S(); if (p.healT > 0 || p.car || p.downed || G.state !== 'play') return;
  if (p.hp >= 100) { toast('صحتك كاملة'); return; }
  const k = s.heals.kit > 0 && (p.hp < 70 || s.heals.band <= 0) ? 'kit' : s.heals.band > 0 ? 'band' : null;
  if (!k) { toast('معاكش علاج! اشتري من السوق السودة أو لم علب الإسعاف الخضرا', 'bad'); return; }
  stopEmote(); p.healK = k; p.healT = HEALS[k].time;
}
function stopHeal(msg) { const p = G.player; if (!(p.healT > 0)) return; p.healT = 0; $('healBar').classList.add('hidden'); $('bHeal').classList.remove('on'); if (msg) toast(msg); }
function updateHeal(dt) {
  const p = G.player;
  if (!(p.healT > 0)) return;
  if (p.car || p.downed || p.hidden) { stopHeal(); return; }
  const H = HEALS[p.healK]; p.healT -= dt;
  $('healBar').classList.remove('hidden'); $('bHeal').classList.add('on');
  $('healBar').firstElementChild.textContent = 'بتعالج بـ' + H.name + ' ' + Math.max(0, p.healT).toFixed(1);
  $('healBar').querySelector('i').style.width = ((1 - p.healT / H.time) * 100).toFixed(1) + '%';
  if (p.healT <= 0) {
    S().heals[p.healK]--; p.hp = Math.min(100, p.hp + H.hp); stopHeal(); toast('+' + H.hp + ' صحة', 'good'); Snd.coin(); persist();
  }
}
// kill feed (top right) and where a shot that hit you came from
function feed(who, weapon, head) {
  const d = document.createElement('div');
  d.innerHTML = 'انت <b>' + weapon + '</b> ← ' + who + (head ? ' <em>🎯 في الراس</em>' : '');
  const f = $('kfeed'); f.prepend(d); while (f.children.length > 4) f.lastChild.remove();
  setTimeout(() => d.remove(), 4600);
}
function dmgDir(x, z) {
  const p = G.player, dx = x - p.pos.x, dz = z - p.pos.z;
  const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw), rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
  const a = Math.atan2(dx * rx + dz * rz, dx * fx + dz * fz);
  const e = document.createElement('i'); e.style.transform = 'rotate(' + a.toFixed(3) + 'rad)';
  $('dmgDir').appendChild(e); setTimeout(() => e.remove(), 1300);
}
function updateAimHud(dt) {
  const p = G.player, armed = G.state === 'play' && p.weapon && !p.car && !p.hidden && !p.downed;
  const sc = armed && scoped();
  if (sc !== !!p.scoped) { p.scoped = sc; $('scope').classList.toggle('hidden', !sc); if (!p.hidden) p.h.g.visible = !sc; }
  ui.xh.classList.toggle('hidden', !armed || sc);
  xBloom = Math.max(0, xBloom - dt * 40);
  if (armed) {
    const W = WEAPONS[p.weapon], mv = Math.hypot(p.vel.x, p.vel.z);
    const sp = (6 + (1 - W.acc) * 30 + mv * 1.6 + (p.air ? 14 : 0) + xBloom) * (p.ads ? 0.45 : 1) * (p.crouch ? 0.75 : 1);
    ui.xh.style.setProperty('--sp', sp.toFixed(1) + 'px'); p.spreadPx = sp;
    ui.xh.classList.toggle('lock', !!p.lock); ui.xh.classList.toggle('ads', !!p.ads);
  }
  for (let i = dmgList.length - 1; i >= 0; i--) {
    const d = dmgList[i]; d.t += dt;
    if (d.t > 0.9) { d.e.remove(); dmgList.splice(i, 1); continue; }
    _v.set(d.x, d.y + d.t * 1.2, d.z).project(camera);
    if (_v.z > 1) { d.e.style.display = 'none'; continue; }
    d.e.style.display = ''; d.e.style.left = ((_v.x + 1) / 2) * innerWidth + 'px'; d.e.style.top = ((1 - _v.y) / 2) * innerHeight + 'px';
    d.e.style.opacity = d.t < 0.6 ? 1 : 1 - (d.t - 0.6) / 0.3;
  }
}
// ---------------------------------------------------------------- player on foot
function updatePlayer(dt) {
  const p = G.player, K = I.keys;
  let jx = I.jx, jy = I.jy;
  if (K.w || K.arrowup) jy -= 1; if (K.s || K.arrowdown) jy += 1; if (K.a || K.arrowleft) jx -= 1; if (K.d || K.arrowright) jx += 1;
  let mag = Math.hypot(jx, jy); if (mag > 1) { jx /= mag; jy /= mag; mag = 1; }
  const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw), rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
  const mx = fx * -jy + rx * jx, mz = fz * -jy + rz * jx;
  const wantSprint = (I.sprint || K.shift) && mag > 0.2 && !p.ads;
  if (wantSprint && p.crouch) p.crouch = false;
  if (!p.weapon) p.ads = false;
  // emotes end as soon as you move, shoot, jump or aim
  const emE = p.h.em && emoteById(p.h.em.id);
  if (p.h.em && ((mag > 0.2 && !(emE && emE.move)) || I.fire || I.jumpEdge || p.ads || p.crouch || p.robTarget)) stopEmote();
  p.sprinting = wantSprint && p.stamina > 1 && p.h.down <= 0 && !(p.healT > 0);
  if (p.sprinting) p.stamina = Math.max(0, p.stamina - 22 * dt);
  else p.stamina = Math.min(maxStamina(), p.stamina + (mag > 0.2 ? 10 : 18) * dt);
  let sp = 5.0 * (1 + 0.07 * S().up.speed) * (p.sprinting ? 1.6 : 1) * (1 - 0.12 * (p.loot / capNow()) - 0.15 * Math.min(1, itemsW(carry()) / capW()));
  if (p.robTarget || p.pickCar || p.h.down > 0) sp = 0;
  if (p.healT > 0) sp *= 0.45; // healing: you can only walk slowly
  if (p.weapon && I.fire) sp *= 0.82;
  if (p.throwT > 0) sp *= 0.4;
  if (p.crouch) sp *= 0.55; if (p.ads) sp *= 0.72;
  if (p.h.em && emE && emE.move) sp = Math.min(sp, p.sprinting ? 4.3 : 2.9); // with the ball at your feet: a jog
  // jump: pressed a moment before landing still counts (buffer), and so does a moment after walking off a kerb (coyote time)
  if (I.jumpEdge) { I.jumpEdge = false; p.jumpBuf = 0.15; }
  p.jumpBuf = Math.max(0, (p.jumpBuf || 0) - dt);
  p.coyote = p.air ? Math.max(0, (p.coyote || 0) - dt) : 0.12;
  if (p.jumpBuf > 0 && p.coyote > 0 && !(p.air && p.vy > 0) && p.h.down <= 0 && !p.robTarget && !p.pickCar && p.stamina > 4 && !(p.slideT > 0)) {
    p.jumpBuf = 0; p.coyote = 0; p.air = true; p.airT = 0; p.vy = p.sprinting ? 6.6 : 6.2; p.crouch = false; p.stamina -= 4; Snd.step(p.pos.x, p.pos.z, true, false);
  }
  // slide: sprint + crouch; keeps the run's speed and loses it to friction, ends crouched
  if (p.slideT > 0) {
    p.slideT -= dt; sp = 0; p.slideV = Math.max(2.5, p.slideV - 6.5 * dt);
    const ry = p.yaw; p.vel.x = Math.sin(ry) * p.slideV; p.vel.z = Math.cos(ry) * p.slideV;
    if (p.slideT <= 0) p.crouch = true;
  }
  // weight: speeding up takes a moment (longer into a sprint), stopping is a little quicker, and little control in the air
  const wantV = Math.hypot(mx * sp, mz * sp), curV = Math.hypot(p.vel.x, p.vel.z);
  const a = damp(p.air ? 3 : wantV < curV ? 16 : p.sprinting ? 9 : 13, dt);
  if (!(p.slideT > 0)) { p.vel.x = lerp(p.vel.x, mx * sp, a); p.vel.z = lerp(p.vel.z, mz * sp, a); }
  p.pos.x += p.vel.x * dt; p.pos.z += p.vel.z * dt;
  collide(p.pos, 0.4);
  const gy = groundY(p.pos.x, p.pos.z);
  if (p.air) {
    p.airT = (p.airT || 0) + dt;
    p.vy -= (p.vy > 0 ? 17 : 24) * dt; p.pos.y += p.vy * dt; // falls faster than it rises: a heavier, less floaty jump
    if (p.pos.y <= gy && p.vy < 0) { p.pos.y = gy; p.air = false; p.landT = p.airT > 0.9 ? 0.45 : 0.25; if (p.airT > 0.9) shakeT = Math.max(shakeT, 0.12); Snd.step(p.pos.x, p.pos.z, true, gy > 0); }
  } else if (p.pos.y - gy > 0.6) { p.air = true; p.airT = 0; p.vy = 0; } // walked off something high
  else p.pos.y = lerp(p.pos.y, gy, damp(20, dt));
  if (p.landT > 0) { p.vel.x *= 1 - Math.min(1, dt * 5); p.vel.z *= 1 - Math.min(1, dt * 5); }
  p.landT = Math.max(0, (p.landT || 0) - dt);
  const spd = Math.hypot(p.vel.x, p.vel.z);
  if (p.weapon && (p.ads || p.aimT > 0) && !(p.slideT > 0) && !G.camLockYaw) p.yaw = angLerp(p.yaw, camYaw + Math.PI, damp(p.ads ? 16 : 12, dt)); // aiming: face where the camera looks
  else if (spd > 0.3 && !(p.weapon && I.fire) && !(p.slideT > 0)) p.yaw = angLerp(p.yaw, Math.atan2(p.vel.x, p.vel.z), damp(p.sprinting ? 7 : p.air ? 4 : 11, dt));
  // standing still for a while without a gun: fold the arms
  p.idleT = spd < 0.2 && !p.weapon && !p.crouch && !p.h.em && !p.robTarget ? (p.idleT || 0) + dt : 0;
  p.hitT = Math.max(0, (p.hitT || 0) - dt);
  // which whole-body clip plays (also sent to the teammate)
  tossTick(dt);
  const longGun = p.weapon && ['smg', 'rifle', 'shotgun', 'sniper'].includes(p.weapon);
  p.h.reloading = !!(p.reloadT > 0 && longGun); p.h.poseSpd = p.weapon ? 3.3 / WEAPONS[p.weapon].reload : 1;
  p.pc = p.throwT > 0 && !p.air ? 'Grenade_Toss' : p.h.reloading && spd < 0.5 && !p.air && !p.crouch ? 'Rifle_Reload' : p.slideT > 0 ? (p.slideT > 0.72 ? 'Slide_Start' : p.slideT < 0.18 ? 'Slide_Exit' : 'Slide_Loop')
    : p.air ? (p.airT < 0.18 && p.vy > 0 ? 'Jump_Start' : 'NinjaJump_Idle_Loop') : p.landT > 0.08 ? 'Jump_Land'
    : p.hitT > 0 && spd < 2 ? 'Hit_Chest'
    : p.crouch ? (spd > 0.3 ? 'Crouch_Fwd_Loop' : 'Crouch_Idle_Loop') : p.idleT > 7 ? 'Idle_FoldArms_Loop' : null;
  p.h.poseClip = p.pc;
  p.h.g.position.copy(p.pos); p.h.g.rotation.y = p.yaw;
  const step = animHuman(p.h, spd, dt, !!p.weapon && (p.aimT > 0 || p.ads)) && !p.air;
  if (step) Snd.step(p.pos.x, p.pos.z, p.sprinting, groundY(p.pos.x, p.pos.z) > 0);
  if (p.robTarget || p.pickCar) pose(p.h, 'grab');
  p.bag.visible = p.loot > 0;
  const f = 0.7 + 0.6 * (p.loot / capNow()); p.bag.scale.set(0.4 * f, 0.42 * f, 0.2 * f);
}

// ---------------------------------------------------------------- interaction
let interact = null;
const gangNear = () => G.gang.filter((m) => !G.player.car && Math.hypot(m.h.g.position.x - G.player.pos.x, m.h.g.position.z - G.player.pos.z) < 8).length;
const robTime = (t) => robK(t) * t.tt.time * (1 - 0.15 * S().up.tools) * (G.player.weapon ? 0.65 : 1) * (1 - 0.08 * Math.min(4, gangNear()));
function updateInteract(dt) {
  const p = G.player, px = p.pos.x, pz = p.pos.z;
  interact = null;
  let label = 'اسرق', off = true, prog = 0;
  if (p.downed) {
    label = 'واقع'; off = true;
  } else if (p.hidden) {
    interact = { kind: 'unhide' }; label = 'اطلع'; off = false;
    if (I.actionEdge) unhide(false);
  } else if (p.ride) {
    interact = { kind: 'unride' }; label = 'انزل'; off = false;
    if (I.actionEdge) mpUnride();
  } else if (p.car) {
    interact = { kind: 'exit' }; label = 'انزل'; off = false;
    if (I.actionEdge) { if (Math.abs(p.car.fwd) < 7) exitCar(); else toast('هدّي السرعة الأول'); }
  } else if (G.area === 'lands') {
    let best = null, bd = 2.4;
    for (const q of landStations()) { const d = Math.hypot(q.x - px, q.z - pz); if (d < bd) { bd = d; best = q; } }
    if (best) { interact = { kind: 'land', q: best }; label = best.label; off = false; if (I.actionEdge) { if (best.k === 'stash') openBag('stash', 'home'); else openHome(best); } }
  } else {
    { const m = mpMate(px, pz); if (m) interact = { kind: 'mate', m }; }
    if (!interact) { const ft = fuseNear(px, pz); if (ft) interact = { kind: 'fuse', t: ft }; }
    if (!interact) for (const t of G.targets) if (Math.hypot(t.x - px, t.z - pz) < 2.4) { interact = { kind: 'target', t }; break; }
    if (!interact && Math.hypot(G.fence.x - px, G.fence.z - pz) < 3) interact = { kind: 'fence' };
    if (!interact && Math.hypot(G.safehouse.x - px, G.safehouse.z - pz) < 3) interact = { kind: 'safe' };
    if (!interact && Math.hypot(G.market.x - px, G.market.z - pz) < 3) interact = { kind: 'market' };
    if (!interact && Math.hypot(G.hq.x - px, G.hq.z - pz) < 3) interact = { kind: 'hq' };
    if (!interact && Math.hypot(G.stash.x - px, G.stash.z - pz) < 2.2) interact = { kind: 'stash' };
    if (!interact && Math.hypot(G.office.x - px, G.office.z - pz) < 2.2) interact = { kind: 'office' };
    if (!interact) for (const k of Object.keys(DRUGS)) { const F = G.farms[k]; if (Math.hypot(F.a.x - px, F.a.z - pz) < 3 || Math.hypot(F.b.x - px, F.b.z - pz) < 3) { interact = { kind: 'farm', k }; break; } }
    if (!interact) for (const b of G.buyers) if (b.leaving <= 0 && Math.hypot(b.x - px, b.z - pz) < 2.6) { interact = { kind: 'buyer', b }; break; }
    if (!interact) for (const h of G.hides) if (Math.hypot(h.x - px, h.z - pz) < 1.9) { interact = { kind: 'hide', h }; break; }
    if (!interact) { const c = nearestCar(px, pz); if (c) interact = { kind: 'car', c }; }
    // police have you at gunpoint: give up?
    if (G.standoff) interact = { kind: 'surrender' };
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
        if (!t.tt.hold) {
          if (p.crack && p.crack.t === t) { label = 'دوس!'; off = false; prog = p.crack.hits / p.crack.need; if (I.actionEdge) crackTap(); }
          else if (I.actionEdge && !off) startCrack(t);
        } else if (I.action && !off) { robTick(t, dt); prog = p.robTarget ? p.robT / robTime(t) : 0; } else stopRob();
      } else if (k === 'fuse') {
        const t = interact.t; const cut = t.fuse.cut > 0;
        label = cut ? 'مفصولة' : 'افصل الكهربا'; off = cut;
        if (I.action && !cut) prog = fuseTick(t, dt); else { fuseReset(t); prog = cut ? 1 : 0; }
      } else if (k === 'mate') {
        const m = interact.m; label = m.label; off = !!m.off;
        if (m.hold) { if (I.action) prog = mpReviveTick(dt); else mpReviveReset(); } else if (I.actionEdge && m.act) m.act();
      } else if (k === 'fence') { label = 'بيع'; off = p.loot <= 0; if (I.actionEdge) sell(); }
      else if (k === 'safe') { label = 'ادخل'; off = false; if (I.actionEdge) enterSafe(); }
      else if (k === 'market') { label = 'اشتري'; off = false; if (I.actionEdge) openMarket(); }
      else if (k === 'hq') { label = 'المقر'; off = false; if (I.actionEdge) openBase(); }
      else if (k === 'stash') { label = 'المخزن'; off = S().base === 0; if (I.actionEdge) { if (S().base === 0) toast('اشتري المقر الأول'); else openBase('stash'); } }
      else if (k === 'office') { label = 'المكتب'; off = S().base === 0; if (I.actionEdge) { if (S().base === 0) toast('اشتري المقر الأول'); else openBase('office'); } }
      else if (k === 'farm') { label = S().biz[interact.k].own ? 'المزرعة' : 'اشتري'; if (interact.k === 'shabu') label = S().biz.shabu.own ? 'المعمل' : 'اشتري'; off = false; if (I.actionEdge) openBase('farm:' + interact.k); }
      else if (k === 'buyer') { label = 'بيع'; off = S().goods <= 0; if (I.actionEdge) sellGoods(interact.b); }
      else if (k === 'surrender') { label = 'سلّم'; off = false; if (I.actionEdge) endRun('busted', 'surrender'); }
      else if (k === 'hide') { label = 'استخبى'; off = false; if (I.actionEdge) hide(interact.h); }
      else if (k === 'car') {
        const c = interact.c;
        off = false;
        if (c.kind === 'wreck' || c.hp <= 0) { label = 'بايظة'; off = true; }
        else if (c.kind === 'parked' && c.locked) { label = 'اكسر'; if (I.action) prog = pickTick(c, dt); else p.pickCar = null; }
        else { label = c.kind === 'traffic' ? 'اخطف' : 'اركب'; if (I.actionEdge) enterCar(c); }
      }
    }
    if (!interact || interact.kind !== 'target') stopRob();
    if (!interact || interact.kind !== 'fuse') for (const t of G.targets) fuseReset(t);
    if (p.crack && (!interact || interact.t !== p.crack.t)) stopCrack();
    if (!interact || interact.kind !== 'car') p.pickCar = null;
    if (!interact || interact.kind !== 'mate') mpReviveReset();
  }
  I.actionEdge = false;
  setText(ui.actLbl, 'lbl', label);
  ui.act.classList.toggle('off', off);
  const pv = (clamp(prog, 0, 1) * 100).toFixed(1) + '%';
  if (last.prog !== pv) { last.prog = pv; ui.act.style.setProperty('--p', pv); }
}
function startAlarm(t) {
  const p = G.player;
  if (t.alarmed) return;
  t.alarmed = true; G.lastKnown.set(p.pos.x, p.pos.z); mpShop('a', t);
  Snd.glass(t.x, t.z);
  const rec = camWatching(t), silent = isSilent(t);
  const stars = Math.max(G.wanted + (G.wanted > 0 ? 1 : 0), t.tt.stars) + (rec ? 1 : 0);
  // power cut: no bell, and the police only hear about it later
  if (silent) setWanted(stars, 'الكهربا مفصولة.. الإنذار ساكت، خلّص بسرعة', 32 - 5 * t.tt.stars + 15);
  else { Snd.bellOn(t.x, t.z); setWanted(stars, rec ? 'الكاميرا صورتك! جرس الإنذار ضرب' : p.weapon ? 'إيدك فوق! جرس الإنذار ضرب' : 'جرس الإنذار ضرب! البوليس جاي', 32 - 5 * t.tt.stars); }
}
function finishRob(t, bonus = 1, note = '') {
  const p = G.player;
  const amt = Math.round(rr(t.tt.loot[0], t.tt.loot[1]) * bonus / 10) * 10;
  let take = Math.min(amt, capNow() - p.loot);
  // team game: half of the job goes to your teammate's bag
  const half = mpShop('d', t, take);
  if (half > 0) { take -= half; note += ' — نص الفلوس لصاحبك ($' + half + ')'; }
  p.loot += take; t.cd = t.tt.cd;
  // the goods on the shelves: as much as the bag still holds
  const got = [];
  for (const [k, a, b] of DROPS[t.type] || []) {
    let n = Math.round(rr(a - 0.49, b + 0.49) * Math.max(1, bonus)); const w = ITEMS[k].w;
    n = Math.min(n, Math.floor((capW() - itemsW(carry())) / w + 1e-6));
    if (n > 0) { carry()[k] = (carry()[k] || 0) + n; got.push(ITEMS[k].ic + ' ' + n); }
  }
  if (got.length) note += ' + ' + got.join('  ');
  else if ((DROPS[t.type] || []).length) note += ' (الشنطة مليانة حاجات)';
  S().stats.heists++; S().stats.best = Math.max(S().stats.best, take); EV('rob_' + t.type); XP(XP_ROB[t.type] || 20);
  Snd.register(); Snd.coin(); toast('+' + fmt(take) + (take < amt ? ' (الشنطة اتملت)' : '') + note, 'money');
  if (S().tut === 0) setTut(1);
  p.robTarget = null; p.robT = 0;
}
// the kiosk: hold the button while the cashier fills your bag
function robTick(t, dt) {
  const p = G.player;
  if (p.robTarget !== t) { p.robTarget = t; p.robT = 0; startAlarm(t); }
  p.robT += dt;
  p.yaw = Math.atan2(t.x - p.pos.x, t.z - p.pos.z);
  if (p.robT >= robTime(t)) finishRob(t);
}
// ATM / jewellery / bank: a timing lock. A needle sweeps round the dial; tap while it is in the green
const CRACK = { atm: { need: 2, sp: 2.6, w: 0.75, title: 'اخترق الصراف' }, jewel: { need: 3, sp: 3.0, w: 0.65, title: 'اكسر الفاترينات' }, bank: { need: 4, sp: 3.3, w: 0.55, title: 'افتح الخزنة' } };
const crackC = $('crack'), crackG = crackC.getContext('2d');
function startCrack(t) {
  const C = CRACK[t.type], tools = S().up.tools, gang = Math.min(3, gangNear());
  G.player.crack = { t, hits: 0, miss: 0, need: C.need, ang: 0, sp: C.sp * (1 - 0.08 * tools), w: C.w * (1 + 0.1 * tools + 0.08 * gang), zone: rr(1.5, 5) };
  startAlarm(t); Snd.lockpick(t.x, t.z);
  crackC.classList.remove('hidden');
}
function stopCrack() { G.player.crack = null; crackC.classList.add('hidden'); }
function crackTap() {
  const k = G.player.crack, t = k.t;
  const d = Math.abs(Math.atan2(Math.sin(k.ang - k.zone), Math.cos(k.ang - k.zone)));
  if (d < k.w / 2) {
    k.hits++; Snd.lockpick(t.x, t.z); Snd.coin(); k.flash = 0.25; k.good = true;
    if (k.hits >= k.need) { const clean = k.miss === 0; if (clean) EV('clean'); stopCrack(); finishRob(t, clean ? 1.25 : 1, clean ? ' · شغل نضيف +25%' : ''); return; }
    k.zone = k.ang + rr(1.6, 4.6); k.sp *= -1.12; // next lock turns the other way, a bit faster
  } else {
    k.miss++; k.flash = 0.3; k.good = false; shakeT = Math.max(shakeT, 0.2); Snd.empty();
    G.policeETA = Math.max(0, G.policeETA - 4);
    toast('غلطت! البوليس هيوصل أسرع', 'bad');
  }
}
function drawCrack(dt) {
  const k = G.player.crack; if (!k) return;
  k.ang += k.sp * dt; k.flash = Math.max(0, (k.flash || 0) - dt);
  const s = crackC.width, c = s / 2, R0 = s * 0.36, g = crackG;
  g.clearRect(0, 0, s, s);
  g.fillStyle = 'rgba(15,14,30,.82)'; g.beginPath(); g.arc(c, c, s * 0.47, 0, TAU); g.fill();
  g.lineWidth = s * 0.07; g.strokeStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.arc(c, c, R0, 0, TAU); g.stroke();
  g.strokeStyle = '#3dff8a'; g.beginPath(); g.arc(c, c, R0, k.zone - k.w / 2 - Math.PI / 2, k.zone + k.w / 2 - Math.PI / 2); g.stroke();
  g.strokeStyle = k.flash > 0 ? (k.good ? '#3dff8a' : '#ff4d5e') : '#ffc83d'; g.lineWidth = s * 0.03; g.lineCap = 'round';
  g.beginPath(); g.moveTo(c, c); g.lineTo(c + Math.sin(k.ang) * R0 * 1.12, c - Math.cos(k.ang) * R0 * 1.12); g.stroke();
  for (let i = 0; i < k.need; i++) { g.fillStyle = i < k.hits ? '#3dff8a' : 'rgba(255,255,255,.25)'; g.beginPath(); g.arc(c + (i - (k.need - 1) / 2) * s * 0.09, c + s * 0.12, s * 0.028, 0, TAU); g.fill(); }
  g.fillStyle = '#fff'; g.font = `900 ${s * 0.075}px Cairo, Tahoma`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(CRACK[k.t.type].title, c, c - s * 0.08);
}
function stopRob() { const p = G.player; if (p.robTarget) { p.robTarget = null; p.robT = 0; } }
function sell() {
  const p = G.player;
  const iv = itemsV(carry(), true);
  if (p.loot <= 0 && iv <= 0) { toast('مفيش حاجة تتباع'); return; }
  if (G.wanted > 0) { toast('التاجر مش هيتعامل معاك والبوليس وراك!', 'bad'); return; }
  if (p.masked) { toast('التاجر مبيتعاملش مع ملثمين.. اطلع برا المدينة وبيع عند التاجر الكبير', 'bad'); return; }
  if (iv > 0) { for (const k of Object.keys(carry())) if (!ITEMS[k].build) delete carry()[k]; p.loot += iv; }
  EV('fence'); EV('earn', p.loot); XP(Math.round(p.loot / 40));
  S().cash += p.loot; S().stats.earned += p.loot; toast('بعت بـ ' + fmt(p.loot), 'money'); Snd.cash(); Snd.register();
  p.loot = 0; if (S().tut <= 2) setTut(3); persist();
}
function enterSafe() {
  if (G.wanted > 0) { toast('مينفعش تدخل والبوليس وراك، هتكشف المخبأ!', 'bad'); return; }
  G.player.hp = 100; openShop();
}

// shot down: alone you get arrested; with your crew around you lie on the ground while they fight
function playerDown() {
  const p = G.player;
  if (p.ride) mpUnride(true);
  if (p.car || (!G.gang.length && !guardsNear(p.pos.x, p.pos.z) && !mpCanRevive()) || G.wanted === 0) { endRun('busted', 'shot'); return; }
  stopHeal(); p.downed = true; p.downT = 0; p.h.down = 1e9; p.h.crawl = true; p.vel.set(0, 0, 0); stopRob(); stopEmote(); G.hostile = true;
  I.fire = false;
  toast(G.gang.length ? 'اتصبت! رجالتك بيحموك.. لو وقعوا هيقبضوا عليك' : guardsNear(p.pos.x, p.pos.z) ? 'اتصبت! حراس المقر بيحموك..' : 'اتصبت! استنى صاحبك يقوّمك', 'bad');
}
// lying on the ground: you can crawl slowly (towards the friend who will lift you up)
function crawl(dt) {
  const p = G.player, K = I.keys;
  let jx = I.jx, jy = I.jy;
  if (K.w || K.arrowup) jy -= 1; if (K.s || K.arrowdown) jy += 1; if (K.a || K.arrowleft) jx -= 1; if (K.d || K.arrowright) jx += 1;
  const mag = Math.min(1, Math.hypot(jx, jy)); if (mag > 0) { const m = Math.hypot(jx, jy); jx /= m; jy /= m; }
  const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw), rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
  const sp = mag > 0.2 ? 0.8 * mag : 0, mx = (fx * -jy + rx * jx) * sp, mz = (fz * -jy + rz * jx) * sp;
  const a = damp(4, dt); p.vel.x = lerp(p.vel.x, mx, a); p.vel.z = lerp(p.vel.z, mz, a);
  p.pos.x += p.vel.x * dt; p.pos.z += p.vel.z * dt; collide(p.pos, 0.4);
  p.pos.y = lerp(p.pos.y, groundY(p.pos.x, p.pos.z), damp(20, dt));
  const spd = Math.hypot(p.vel.x, p.vel.z);
  if (spd > 0.15) p.yaw = angLerp(p.yaw, Math.atan2(p.vel.x, p.vel.z), damp(2.5, dt)); // turning on the ground is slow
  p.pc = undefined; p.h.g.position.copy(p.pos); p.h.g.rotation.y = p.yaw;
  animHuman(p.h, spd, dt);
}
function downBar(msg, frac) {
  const b = $('downBar'); b.classList.toggle('hidden', !msg); if (!msg) return;
  b.firstElementChild.textContent = msg; b.querySelector('i').style.width = (clamp(frac, 0, 1) * 100).toFixed(1) + '%';
}
function updateDowned(dt) {
  const p = G.player;
  crawl(dt);
  // a policeman standing over you puts the cuffs on (unless your crew shoots him first)
  const near = G.cops.find((c) => !c.dead && !c.ghost && Math.hypot(c.h.g.position.x - p.pos.x, c.h.g.position.z - p.pos.z) < 2.2);
  p.finT = near ? (p.finT || 0) + dt : Math.max(0, (p.finT || 0) - dt);
  if (p.finT > 0) { downBar('شرطي فوق راسك بيكلبشك! ' + Math.max(0, 3 - p.finT).toFixed(1), 1 - p.finT / 3); if (p.finT >= 3) { p.finT = 0; endRun('busted', 'shot'); } return; }
  { const helpers = G.gang.length || guardsNear(p.pos.x, p.pos.z);
    if (helpers) downBar('واقع! رجالتك بيحموك ويقوّموك', Math.min(1, (p.downT || 0) / 2));
    else downBar('واقع وبتنزف.. ازحف لصاحبك يقوّمك ' + Math.max(0, 45 - (p.downT || 0)).toFixed(0), 1 - (p.downT || 0) / 45); }
  const helpers = G.gang.length || guardsNear(p.pos.x, p.pos.z);
  if (!helpers && !mpCanRevive()) { endRun('busted', 'gangDown'); return; }
  if (!helpers) { p.downT = (p.downT || 0) + dt; if (p.downT > 45) endRun('busted', 'gangDown'); return; } // only the friend can help: wait for them
  const copsNear = G.cops.some((c) => !c.dead && Math.hypot(c.h.g.position.x - p.pos.x, c.h.g.position.z - p.pos.z) < 30);
  p.downT = (p.downT || 0) + dt;
  if (!copsNear && p.downT > 2) {
    p.downed = false; p.downT = 0; p.h.down = 0; p.hp = 40; p.regenT = 4;
    toast('رجالتك قوّموك! اهربوا بسرعة', 'good'); Snd.cash();
  }
}

// hiding inside a dumpster: police can't see you while you're in
function hide(h) {
  const p = G.player;
  if (G.wanted > 0 && (G.cops.some((c) => !c.dead && c.see) || policeCarSees())) { toast('البوليس شايفك! ابعد عن عينهم الأول', 'bad'); return; }
  stopRob(); p.hidden = h; p.h.g.visible = false; p.vel.set(0, 0, 0);
  p.pos.set(h.x, groundY(h.x, h.z), h.z);
  Snd.doorShut(h.x, h.z); toast('استخبيت.. محدش شايفك', 'good');
}
function unhide(found) {
  const p = G.player, h = p.hidden; if (!h) return;
  p.hidden = null; p.h.g.visible = true; p.yaw = h.yaw;
  Snd.doorOpen(h.x, h.z);
  if (found) { toast('عسكري فتّش الصندوق ولقاك! اجري!', 'bad'); Snd.alert(); G.seenT = 0; G.lastKnown.set(p.pos.x, p.pos.z); for (const c of G.cops) if (!c.dead) c.state = 'chase'; }
}
// selling goods to a customer
function sellGoods(b) {
  const s = S(), p = G.player;
  if (sellable() <= 0) { toast('معكش بضاعة. ازرع في المزارع أو هات من المعلمة'); return; }
  if (G.wanted > 0) { toast('"البوليس وراك! ابعد عني"', 'bad'); return; }
  if (p.masked) { toast('الزبون خاف منك وانت ملثم', 'bad'); return; }
  const dk = ['coke', 'shabu', 'hash'].find((k) => s.prod[k] > 0);
  const n = Math.min(dk ? s.prod[dk] : s.goods, b.want * (dk ? 2 : 1)), range = dk ? DRUGS[dk].retail : GOODS.sell;
  const price = Math.round(rr(range[0], range[1]) / 5) * 5, cash = n * price;
  if (dk) s.prod[dk] -= n; else s.goods -= n;
  s.cash += cash; s.stats.earned += cash; EV('sell', n); EV('earn', cash); XP(n * 2);
  Snd.cash(); toast('بعت ' + n + ' ' + (dk ? DRUGS[dk].name : 'بضاعة') + ' بـ ' + fmt(cash), 'money');
  b.leaving = 6; b.h.g.rotation.y += Math.PI;
  // a cop who sees the deal calls it in
  if (G.cops.some((c) => !c.dead && Math.hypot(c.h.g.position.x - p.pos.x, c.h.g.position.z - p.pos.z) < 24 && los(c.h.g.position.x, c.h.g.position.z, p.pos.x, p.pos.z))) {
    G.lastKnown.set(p.pos.x, p.pos.z); setWanted(1, 'البوليس شافك وانت بتبيع!', 6);
  }
  setTimeout(() => spawnBuyers(), 15000);
}

// ---------------------------------------------------------------- camera
const ZOOM = { pistol: 14, smg: 16, shotgun: 10, rifle: 22, sniper: 46 };
const camTarget = new THREE.Vector3(), head = new THREE.Vector3(), lookAhead = new THREE.Vector3();
let camRoll = 0, camDist = 7.5, bobT = 0, colD = 7.5, shoulder = 0;
// dynamic camera: lags behind, looks ahead in the direction of motion, leans into turns, widens with speed
function updateCamera(dt) {
  const p = G.player, car = p.car || mpRideCar();
  const tps = S().camStyle !== 'top' && !G.indoors; // close behind the shoulder (default) or the higher classic view
  if (car) head.set(car.x, 1.6, car.z); else head.set(p.pos.x, p.pos.y + (tps ? 1.55 : 1.7) - (p.crouch ? 0.45 : 0), p.pos.z);
  lookIdle -= dt;
  const free = lookId === null && lookIdle <= 0, shk = S().shake !== false;
  const spd = car ? Math.abs(car.fwd) : Math.hypot(p.vel.x, p.vel.z);
  if (car) {
    const behind = Math.atan2(-Math.cos(car.h), -Math.sin(car.h));
    // heading follows with a lag that grows with speed, so you see the car swing in a turn
    if (free) camYaw = angLerp(camYaw, behind, damp(Math.abs(car.fwd) > 1 ? 2.2 + Math.min(2, spd * 0.05) : 0.8, dt));
  } else if (free && S().camAuto !== false && spd > 2 && Math.abs(I.jx) < 0.6 && !p.robTarget && !I.fire && !p.hidden) {
    camYaw = angLerp(camYaw, p.yaw + Math.PI, damp(p.sprinting ? 1.6 : 0.9, dt));
  }
  // look-ahead: aim the camera a little in front of where you are going
  const la = car ? Math.min(5, spd * 0.16) : Math.min(1.2, spd * 0.15);
  const vx = car ? car.vx : p.vel.x, vz = car ? car.vz : p.vel.z, vl = Math.hypot(vx, vz) || 1;
  lookAhead.lerp(camTarget.set((vx / vl) * la, 0, (vz / vl) * la), damp(3, dt));
  head.add(lookAhead);
  const hx = head.x, hz = head.z; // the player's own head, for the wall test
  // over-the-shoulder on foot (more when aiming), centred in a car
  shoulder = lerp(shoulder, car || G.indoors ? 0 : p.ads && p.weapon ? 0.7 : p.weapon && (p.aimT > 0 || I.fire) ? (tps ? 0.75 : 0.8) : tps ? 0.55 : 0.45, damp(p.ads ? 10 : 5, dt));
  head.x += Math.cos(camYaw) * shoulder; head.z -= Math.sin(camYaw) * shoulder;
  // distance and height react to speed (pull back and drop lower when going fast)
  const port = innerHeight > innerWidth ? 1.2 : 1;
  const wantD = (car ? 8.8 + spd * 0.11 : tps ? 3.9 + (p.sprinting ? 0.7 : 0) + (p.weapon && p.aimT > 0 ? -1.0 : 0) : 7.4 + (p.sprinting ? 1.0 : 0) + (p.weapon && p.aimT > 0 ? -1.2 : 0)) * port * (S().camFar || 1);
  camDist = lerp(camDist, !car && p.ads && p.weapon ? Math.min(wantD, 2.3 * port) : wantD, damp(car ? 2.5 : p.ads ? 10 : 4, dt));
  if (G.indoors) camDist = lerp(camDist, 7, damp(4, dt));
  const pw = car ? clamp(camPitch * 0.8 - spd * 0.003, 0.12, 0.8) : G.indoors ? Math.max(camPitch, 0.95) : tps ? clamp(camPitch * 0.8, -0.7, 0.62) : Math.max(camPitch, -0.7);
  // looking up: the camera drops only a little and tilts up the rest, so the crosshair can go above the horizon
  const pitch = car || G.indoors ? pw : Math.max(pw, tps ? -0.1 : 0.05), lookUp = pitch - pw;
  const dx = Math.sin(camYaw) * Math.cos(pitch), dy = Math.sin(pitch), dz = Math.cos(camYaw) * Math.cos(pitch);
  let dist = camDist;
  const ex = head.x + dx * camDist, ez = head.z + dz * camDist;
  for (const b of G.colliders) { if (b.h < head.y + dy * camDist * 0.5) continue; const t = segEntry(hx, hz, ex, ez, b, 0); if (t >= 0 && t * camDist < dist) dist = Math.max(1.4, t * camDist - 0.35); }
  // walls pull the camera in fast; it eases back out slowly (no popping)
  colD = dist < colD ? lerp(colD, dist, damp(22, dt)) : lerp(colD, dist, damp(2.5, dt));
  camTarget.set(head.x + dx * colD, Math.max(0.7, head.y + dy * colD + 0.4), head.z + dz * colD);
  // inside a shop: keep the camera under the ceiling and between the walls
  const shop = !car && G.targets.find((t) => inRoom(t, p.pos.x, p.pos.z, -0.3));
  if (shop) {
    const r = shop.room; let [lx, lz] = roomLocal(shop, camTarget.x, camTarget.z);
    const plz = roomLocal(shop, p.pos.x, p.pos.z)[1];
    lz = Math.max(lz, -r.D + 0.3); if (plz < -1.2) lz = Math.min(lz, -0.35); // deep inside: the camera stays in the room
    if (lz < 0.5) lx = clamp(lx, -r.H + 0.3, r.H - 0.3);
    camTarget.set(r.cx + r.nz * lx + r.nx * lz, Math.min(camTarget.y, 2.7), r.cz - r.nx * lx + r.nz * lz);
  }
  G.inShop = shop || null;
  camera.position.lerp(camTarget, damp(car ? 7 : 11, dt));
  // walking/running bob
  if (shk && !car && spd > 0.5) { bobT += dt * spd * 1.9; camera.position.y += Math.sin(bobT) * 0.012 * Math.min(1.5, spd / 4); }
  if (shk && car && spd > 18) { camera.position.x += rr(-1, 1) * 0.012 * (spd - 18) / 10; camera.position.y += rr(-1, 1) * 0.012 * (spd - 18) / 10; }
  if (shakeT > 0) { shakeT -= dt; if (shk) camera.position.x += rr(-1, 1) * shakeT * 0.6; camera.position.y += rr(-1, 1) * shakeT * 0.6; }
  camera.lookAt(head.x, head.y + (car ? 0.1 : tps ? 0.12 : 0.3) + Math.tan(Math.min(1.2, lookUp)) * colD, head.z);
  // lean into turns
  const wantRoll = car ? clamp(-car.steer * spd * 0.006 - car.slip * 0.02, -0.09, 0.09) : clamp(-I.jx * spd * 0.006, -0.03, 0.03);
  camRoll = lerp(camRoll, wantRoll, damp(4, dt));
  camera.rotateZ(camRoll);
  const fov = (innerHeight > innerWidth ? 72 : 62) + (car ? Math.min(14, spd * 0.42) + (car.boost ? 8 : 0) : p.ads && p.weapon ? -(ZOOM[p.weapon] || 16) : p.sprinting ? 5 : 0);
  if (Math.abs(camera.fov - fov) > 0.1) { camera.fov = lerp(camera.fov, fov, damp(p.ads ? 9 : 3, dt)); camera.updateProjectionMatrix(); }
  const L = G.lights.dir;
  sun.position.set(head.x + L.x * 90, L.y * 90, head.z + L.z * 90); sun.target.position.set(head.x, 0, head.z);
  Snd.listener.x = head.x; Snd.listener.z = head.z; Snd.listener.yaw = camYaw;
}

// ---------------------------------------------------------------- the world map, ways out of the city, and the bag
const nearestExit = () => { const p = G.player; let b = null, bd = 1e9; for (const e of (G.area === 'lands' ? G.landExits : G.exits) || []) { const d = Math.hypot(e.x - p.pos.x, e.z - p.pos.z); if (d < bd) { bd = d; b = e; } } return b; };
let exitT = 0, cityEntry = 0, exitArmed = false;
function updateExits(dt) {
  const p = G.player, e = nearestExit(), bar = $('exitBar');
  const x = p.car ? p.car.x : p.pos.x, z = p.car ? p.car.z : p.pos.z;
  const de = e ? Math.hypot(e.x - x, e.z - z) : 1e9;
  if (de > 11) exitArmed = true; // you have to walk away from the gate once before it lets you out
  const inZone = exitArmed && !p.downed && !p.hidden && !p.ride && de < 7;
  if (!inZone) { if (exitT > 0) bar.classList.add('hidden'); exitT = 0; return; }
  exitT += dt; bar.classList.remove('hidden');
  bar.innerHTML = '<b>' + (G.area === 'lands' ? 'راجع لخريطة العالم' : 'خارج من المدينة') + '</b><i style="width:' + Math.min(100, (exitT / 2) * 100).toFixed(0) + '%"></i>';
  if (exitT >= 2) { exitT = 0; bar.classList.add('hidden'); if (G.area === 'lands') { G.area = 'city'; G.areaBox = null; respawn(); persist(); openWorld('رجعت من أراضي العصابات'); } else leaveCity(e); }
}
function leaveCity(e) {
  const p = G.player, s = S();
  const cash = p.loot, it = carry(), n = Object.values(it).reduce((a, b) => a + b, 0);
  const lines = [];
  if (cash > 0) { s.cash += cash; s.stats.earned += cash; EV('earn', cash); XP(Math.round(cash / 40)); lines.push('الفلوس اللي في الشنطة اتحسبت: +' + fmt(cash)); }
  if (n > 0) { for (const [k, v] of Object.entries(it)) stash()[k] = (stash()[k] || 0) + v; lines.push('اتحط في مخزنك ' + n + ' حاجة: ' + Object.entries(it).map(([k, v]) => ITEMS[k].ic + v).join(' ')); }
  if (G.wanted > 0) { const pk = Math.max(G.peak || 0, G.wanted); EV('escape'); if (pk >= 3) EV('escape3'); if (pk >= 5) EV('escape5'); XP(25 * pk); lines.push('هربت من البوليس برا المدينة!'); }
  p.loot = 0; p.items = {};
  if (p.car) exitCar();
  cityEntry = Math.max(0, G.exits.indexOf(e));
  respawn(); Snd.cash(); persist();
  openWorld(lines.length ? lines.join('<br>') : 'طلعت من المدينة');
}
function openWorld(msg) {
  G.state = 'world'; quiet(); flushCloud(false); $('hud').classList.add('hidden');
  const s = S(), n = Object.values(stash()).reduce((a, b) => a + b, 0);
  $('wmCash').textContent = fmt(s.cash); $('wmStash').textContent = n + ' حاجة'; $('wmLv').textContent = 'ليفل ' + pg().lv;
  $('wmMsg').innerHTML = msg || '';
  show('world');
}
function enterCity() {
  const e = (G.exits || [])[cityEntry] || G.exits[0], p = G.player;
  G.area = 'city'; G.areaBox = null;
  respawn();
  // come in through the gate you left from, a few steps inside the city
  const ix = e.x + (Math.abs(e.x) > Math.abs(e.z) ? Math.sign(-e.x) * 14 : 0), iz = e.z + (Math.abs(e.z) > Math.abs(e.x) ? Math.sign(-e.z) * 14 : 0);
  exitArmed = false;
  p.pos.set(ix, 0.22, iz); camYaw = Math.atan2(-ix, -iz) + Math.PI;
  for (const m of G.gang) m.h.g.position.set(ix + rr(-2, 2), 0.22, iz + rr(-2, 2));
  startPlay();
  toast('دخلت مدينة السرقة.. البس القناع واسرق، واطلع من أي بوابة خروج بالغنيمة');
}
// ---------------------------------------------------------------- the gang lands: your plot and your house
const home = () => { const s = S(); if (!s.home) s.home = { plot: -1, lv: 0, safe: 0, arm: {}, farm: null }; if (s.home.plot >= 0 && s.home.lv < 1) s.home.lv = 1; return s.home; };
let landsKey = '';
function syncHome() { const h = home(), k = h.plot + ':' + h.lv; if (k !== landsKey) { landsKey = k; syncLands(h); } }
function enterLands() {
  const p = G.player;
  respawn();
  G.area = 'lands'; G.areaBox = AREA_BOX; syncHome();
  p.pos.set(LAND_SPAWN.x, 0, LAND_SPAWN.z); camYaw = Math.PI * 1.5; p.yaw = Math.PI / 2; exitArmed = false;
  for (const m of G.gang) m.h.g.position.set(LAND_SPAWN.x - 2 + rr(-1, 1), 0, LAND_SPAWN.z + rr(-2, 2));
  startPlay();
  const h = home();
  toast(h.plot < 0 ? 'أهلاً في أراضي العصابات.. اختار قطعة أرض واشتريها من اللوحة الصفرا' : 'أهلاً في أرضك.. بيتك في قطعة ' + (h.plot + 1));
}
const have = (k) => (S().inv && S().inv[k]) || 0;
const needOk = (need, cash) => S().cash >= (cash || 0) && Object.entries(need || {}).every(([k, n]) => have(k) >= n);
const needHtml = (need, cash) => '<div class="needs">' + (cash ? `<span class="${S().cash >= cash ? 'ok' : 'no'}">💵 ${fmt(cash)}</span>` : '') + Object.entries(need || {}).map(([k, n]) => `<span class="${have(k) >= n ? 'ok' : 'no'}">${ITEMS[k].ic} ${have(k)}/${n}</span>`).join('') + '</div>';
function payNeed(need, cash) { S().cash -= cash || 0; for (const [k, n] of Object.entries(need || {})) { S().inv[k] -= n; if (S().inv[k] <= 0) delete S().inv[k]; } }
const WORKSHOP = [
  { id: 'ap', name: 'ذخيرة مسدس × 24', ic: '🔫', need: { steel: 1 }, cash: 60, give: (s) => { s.ammo.pistol += 24; } },
  { id: 'as', name: 'خرطوش × 10', ic: '🎯', need: { steel: 1 }, cash: 120, give: (s) => { s.ammo.shotgun += 10; } },
  { id: 'am', name: 'رصاص رشاش × 60', ic: '💥', need: { steel: 2 }, cash: 200, give: (s) => { s.ammo.smg += 60; } },
  { id: 'pistol', name: 'مسدس', ic: '🔫', gun: true, need: { steel: 5, tools: 1 }, cash: 500 },
  { id: 'shotgun', name: 'خرطوش (بندقية)', ic: '🪓', gun: true, need: { steel: 8, wood: 3, tools: 2 }, cash: 1200 },
  { id: 'smg', name: 'رشاش', ic: '⚔️', gun: true, need: { steel: 12, tools: 3 }, cash: 2000 },
];
const FARM = { cost: 500, grow: 180, yield: 20 };
let homeSt = null, homeT = 0;
function openHome(st) { homeSt = st; G.state = 'home'; quiet(); renderHome(); show('home'); }
function renderHome() {
  const st = homeSt, h = home(), s = S(), mine = st.pl && st.pl.i === h.plot;
  let t = '', b = '';
  if (st.k === 'board') {
    t = 'قطعة ' + (st.pl.i + 1);
    if (!mine) {
      if (h.plot >= 0) b = `<p>انت عندك أرض بالفعل: <b>قطعة ${h.plot + 1}</b>. كل لاعب ليه قطعة واحدة.</p>`;
      else b = `<p>قطعة أرض ${34}×${30} متر على الشارع الرئيسي، وعليها بيت جاهز تسكن فيه علطول: خزنة للفلوس، ومخزن سلاح، ومخزن حاجات. بعد كده تطوّر البيت بمواد البنا اللي بتسرقها.</p>${needHtml({}, PLOT_PRICE)}<button class="bigbtn" data-a="buy" ${s.cash >= PLOT_PRICE ? '' : 'disabled'}>اشتري البيت بـ ${fmt(PLOT_PRICE)}</button>`;
    } else {
      b = `<div class="hmLv"><b>${HOUSE[h.lv].name}</b><span>مستوى ${h.lv} من 3</span></div>`;
      const nx = HOUSE[h.lv + 1];
      if (nx) b += `<h3>${h.lv ? 'طوّر لـ' : 'ابني'} ${nx.name}</h3><p class="hmGive">بيفتحلك: ${nx.gives}</p>${needHtml(nx.need, nx.cash)}<button class="bigbtn" data-a="build" ${needOk(nx.need, nx.cash) ? '' : 'disabled'}>${h.lv ? 'طوّر البيت' : 'ابني البيت'}</button>${needOk(nx.need, nx.cash) ? '' : '<p class="hmNote">ناقصك حاجات.. اسرق محلات <b>أدوات البناء</b> في المدينة واطلع بيها</p>'}`;
      else b += '<p>بيتك على أعلى مستوى.</p>';
    }
  } else if (st.k === 'safe') {
    t = 'الخزنة';
    b = `<p>الفلوس اللي في الخزنة محدش ياخدها لو اتقبض عليك.</p><div class="hmBig"><span>في الخزنة <b>${fmt(h.safe)}</b></span><span>معاك <b>${fmt(s.cash)}</b></span></div>
      <div class="row2"><button class="bigbtn" data-a="dep1">حط $1,000</button><button class="bigbtn" data-a="depA">حط الكل</button></div><div class="row2"><button class="bigbtn alt" data-a="wd1">خد $1,000</button><button class="bigbtn alt" data-a="wdA">خد الكل</button></div>`;
  } else if (st.k === 'arm') {
    t = 'مخزن السلاح';
    b = '<p>السلاح اللي هنا مبيضيعش لو اتقبض عليك. اللي معاك بس هو اللي بيضيع.</p>' + Object.keys(WEAPONS).map((k) => { const W = WEAPONS[k], c = s.guns[k], a = h.arm[k]; return `<div class="hmRow"><b>${W.name}</b><span>${c ? 'معاك' : a ? 'في المخزن' : 'معندكش'}</span>${c ? `<button data-a="store:${k}">خزّنه</button>` : a ? `<button data-a="take:${k}">خده</button>` : '<span></span>'}</div>`; }).join('');
  } else if (st.k === 'work') {
    t = 'الورشة';
    b = '<p>صنّع سلاحك وذخيرتك من الحديد والعدّة.</p>' + WORKSHOP.map((r) => { const owned = r.gun && (s.guns[r.id] || h.arm[r.id]); return `<div class="hmRow"><b>${r.ic} ${r.name}</b>${needHtml(r.need, r.cash)}${owned ? '<span>عندك</span>' : `<button data-a="craft:${r.id}" ${needOk(r.need, r.cash) ? '' : 'disabled'}>صنّع</button>`}</div>`; }).join('');
  } else if (st.k === 'farm') {
    t = 'الصوبة';
    const f = h.farm, k = f && f.t0 ? Math.min(1, (Date.now() - f.t0) / (f.grow * 1000)) : 0;
    b = `<p>ازرع ${DRUGS.hash.name} في الصوبة وبيعه للزباين في المدينة. الزرعة بتكبر حتى لو اللعبة مقفولة.</p><div class="hmBig"><span>معاك <b>${s.prod.hash}</b> ${DRUGS.hash.name}</span></div>`;
    if (!f) b += `${needHtml({}, FARM.cost)}<button class="bigbtn" data-a="plant" ${s.cash >= FARM.cost ? '' : 'disabled'}>ازرع (${FARM.yield} وحدة في ${FARM.grow / 60} دقايق)</button>`;
    else if (k < 1) b += `<div class="hmProg"><i style="width:${(k * 100).toFixed(0)}%"></i></div><p>بتكبر.. فاضل ${Math.ceil((1 - k) * f.grow)} ثانية</p>`;
    else b += `<button class="bigbtn" data-a="harvest">احصد ${FARM.yield} وحدة</button>`;
  }
  $('hmTitle').textContent = t; $('hmBody').innerHTML = b;
}
$('hmBody').addEventListener('click', (e) => {
  const bt = e.target.closest('[data-a]'); if (!bt || bt.disabled) return; Snd.click();
  const a = bt.dataset.a, h = home(), s = S();
  if (a === 'buy') { if (h.plot >= 0 || s.cash < PLOT_PRICE) return; s.cash -= PLOT_PRICE; h.plot = homeSt.pl.i; h.lv = 1; syncHome(); Snd.cash(); toast('اشتريت قطعة ' + (h.plot + 1) + ' وبيتك جاهز! ادخل البيت', 'money'); homeSt = plots[h.plot].st.find((q) => q.k === 'board'); }
  else if (a === 'build') { const nx = HOUSE[h.lv + 1]; if (!nx || !needOk(nx.need, nx.cash)) return; payNeed(nx.need, nx.cash); h.lv++; syncHome(); const pl = plots[h.plot]; for (let k = 0; k < 14; k++) { const [x, z] = pl.toW(rr(-8, 8), rr(14, 28)); smoke(x, rr(0.5, 3), z); } Snd.cash(); Snd.register(); toast('خلصت بنا ' + HOUSE[h.lv].name + '!', 'good'); XP(150 * h.lv); homeSt = pl.st.find((q) => q.k === 'board'); }
  else if (a.startsWith('dep') || a.startsWith('wd')) { const all = a.endsWith('A'); if (a.startsWith('dep')) { const v = all ? s.cash : Math.min(1000, s.cash); s.cash -= v; h.safe += v; } else { const v = all ? h.safe : Math.min(1000, h.safe); h.safe -= v; s.cash += v; } Snd.coin(); }
  else if (a.startsWith('store:')) { const k = a.slice(6); s.guns[k] = false; h.arm[k] = true; if (G.player.weapon === k) G.player.weapon = null; }
  else if (a.startsWith('take:')) { const k = a.slice(5); h.arm[k] = false; s.guns[k] = true; }
  else if (a.startsWith('craft:')) { const r = WORKSHOP.find((q) => q.id === a.slice(6)); if (!r || !needOk(r.need, r.cash)) return; payNeed(r.need, r.cash); if (r.gun) s.guns[r.id] = true; else r.give(s); Snd.reload(); toast('صنّعت ' + r.name, 'good'); }
  else if (a === 'plant') { if (s.cash < FARM.cost) return; s.cash -= FARM.cost; h.farm = { t0: Date.now(), grow: FARM.grow }; toast('زرعت.. ارجع بعد ' + FARM.grow / 60 + ' دقايق', 'good'); }
  else if (a === 'harvest') { s.prod.hash += FARM.yield; h.farm = null; Snd.cash(); toast('حصدت ' + FARM.yield + ' ' + DRUGS.hash.name + '.. بيعه للزباين في المدينة', 'money'); }
  persist(); renderHome();
});
let bagMode = 'carry', bagFrom = 'play', bagSel = null;
function openBag(tab, from) {
  bagFrom = from || (G.state === 'world' ? 'world' : 'play'); bagMode = tab || (bagFrom === 'play' ? 'carry' : 'stash');
  if (bagFrom === 'play' || bagFrom === 'home') { G.state = 'bag'; quiet(); }
  renderBag(); show('bag');
  if (bagFrom !== 'play') $('world').classList.remove('hidden'); // the panel slides over the world map
}
function renderBag() {
  const p = G.player, it = bagMode === 'carry' ? carry() : stash();
  const market = bagFrom === 'market';
  for (const b of $('bagTabs').children) b.classList.toggle('on', b.dataset.t === bagMode);
  $('bagTitle').textContent = market ? 'التاجر الكبير' : bagMode === 'carry' ? 'الشنطة' : 'المخزن';
  const w = itemsW(carry());
  $('bagSum').innerHTML = bagMode === 'carry'
    ? `<span>فلوس مسروقة <b>${fmt(p.loot)}</b> / <b>${fmt(capNow())}</b></span><span>الوزن <b>${w.toFixed(1)}</b> / <b>${capW()}</b> كيلو</span><span>قيمة الحاجات <b>${fmt(itemsV(it))}</b></span>`
    : `<span>فلوسك <b>${fmt(S().cash)}</b></span><span>قيمة المخزن <b>${fmt(itemsV(it))}</b></span>`;
  $('bagWBar').style.width = (bagMode === 'carry' ? Math.min(100, (w / capW()) * 100) : 0) + '%';
  $('bagWBar').parentElement.style.display = bagMode === 'carry' ? '' : 'none';
  const keys = Object.keys(it).filter((k) => it[k] > 0 && ITEMS[k]);
  if (!keys.includes(bagSel)) bagSel = keys[0] || null;
  const slots = Math.max(12, Math.ceil(keys.length / 6) * 6);
  let h = keys.map((k) => `<button class="slot${ITEMS[k].build ? ' build' : ''}${k === bagSel ? ' sel' : ''}" data-k="${k}" title="${ITEMS[k].name}">${ITEMS[k].ic}<b>${it[k]}</b></button>`).join('');
  for (let i = keys.length; i < slots; i++) h += '<div class="slot empty"></div>';
  $('bagList').innerHTML = h;
  const k = bagSel, I2 = k && ITEMS[k];
  $('bagDet').innerHTML = I2 ? `<span class="e">${I2.ic}</span><b>${I2.name} × ${it[k]}</b>${market && bagMode === 'stash' ? `<button data-sell="${k}">بيع ${fmt(I2.v * it[k])}</button>` : '<span></span>'}<small>${fmt(I2.v)} للواحدة • ${I2.w} كيلو</small>${I2.build ? '<em>مواد بنا — خليها لبيتك</em>' : ''}`
    : `<span class="e">${bagMode === 'carry' ? '🎒' : '📦'}</span><b>${bagMode === 'carry' ? 'الشنطة فاضية' : 'المخزن فاضي'}</b><span></span><small>${bagMode === 'carry' ? 'اسرق المحلات عشان تملاها' : 'اللي بتطلع بيه من المدينة بيتحط هنا'}</small>`;
  $('bagNote').textContent = market ? 'مواد البنا (الخشب والأسمنت والطوب والحديد) هتحتاجها لما أراضي العصابات تفتح، فكّر قبل ما تبيعها'
    : bagMode === 'carry' ? 'الحاجات اللي معاك بتتحفظ في المخزن لما تطلع من بوابة الخروج. لو اتقبض عليك أو اتصبت بتضيع'
    : 'تقدر تبيع اللي في المخزن عند التاجر الكبير في خريطة العالم';
  $('bagSellAll').classList.toggle('hidden', !(market && bagMode === 'stash'));
}
function sellStash(k) {
  const st = stash(), keys = k ? [k] : Object.keys(st).filter((q) => ITEMS[q] && !ITEMS[q].build);
  let cash = 0; for (const q of keys) { if (!ITEMS[q]) continue; cash += ITEMS[q].v * (st[q] || 0); delete st[q]; }
  if (cash <= 0) { toast('مفيش حاجة تتباع'); return; }
  S().cash += cash; S().stats.earned += cash; EV('earn', cash); XP(Math.round(cash / 40)); Snd.cash(); persist();
  toast('بعت بـ ' + fmt(cash), 'money'); renderBag();
}
$('bagList').addEventListener('click', (e) => { const b = e.target.closest('[data-k]'); if (b) { Snd.click(); bagSel = b.dataset.k; renderBag(); } });
$('bagDet').addEventListener('click', (e) => { const b = e.target.closest('[data-sell]'); if (b) { Snd.click(); sellStash(b.dataset.sell); } });
$('bagTabs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; Snd.click(); bagMode = b.dataset.t; renderBag(); });

// ---------------------------------------------------------------- game flow overlays
const OVS = ['home', 'intro', 'world', 'bag', 'menu', 'coop', 'words', 'help', 'pause', 'settings', 'profiles', 'account', 'avatar', 'ranks', 'missions', 'store', 'bigmap', 'shop', 'market', 'base', 'busted', 'wasted', 'confirm', 'loading'];
let helpBack = 'menu';
function show(id) { for (const o of OVS) $(o).classList.toggle('hidden', o !== id); }
function hideAll() { for (const o of OVS) $(o).classList.add('hidden'); }
const clock = new THREE.Clock();
function startPlay() { hideAll(); $('hud').classList.remove('hidden'); G.state = 'play'; clock.getDelta(); onResize(); }
function quiet() { closeEmotes(); if (G.player) { G.player.ads = false; } $('xhair').classList.add('hidden'); Snd.sirenAt(false); Snd.engineSet(false); Snd.screechSet(0); Snd.bellOff(); I.action = I.sprint = I.fire = false; I.jx = I.jy = 0; joyId = lookId = null; ui.joy.classList.remove('on'); }
function openPause() {
  G.state = 'pause'; quiet(); flushCloud(false);
  const st = S().stats;
  $('pStats').innerHTML = 'سرقت ' + st.heists + ' مرة · كسبت ' + fmt(st.earned) + ' · سرقت ' + st.cars + ' عربية · اتقبض عليك ' + st.busted + ' مرة';
  syncToggles(); show('pause'); $('pMis').classList.toggle('on', claimable()); $('pPass').classList.toggle('on', passClaimable());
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
const GUN_DESC = { pistol: 'ضربة متوسطة ومظبوطة', shotgun: 'قوي جداً من قريب', smg: 'سريع جداً بس بيطيش', rifle: 'أوتوماتيك وبيوصل لبعيد', sniper: 'بسكوب، طلقة واحدة توقّع من بعيد' };
function openMarket() {
  if (G.wanted > 0) { toast('"امشي من هنا، البوليس وراك!"', 'bad'); return; }
  G.state = 'market'; quiet(); renderMarket(); show('market');
}
function renderMarket() {
  const s = S();
  $('mkCash').textContent = fmt(s.cash);
  $('mkTalk').textContent = pick(['"أهلاً يا حبيبي.. عايز سلاح ولا بضاعة؟ بس بسرعة."', '"المعلمة مبتستناش حد. اختار."', '"البضاعة دي نضيفة، بيعها بعيد عن البوليس."']);
  const rows = [];
  for (const [k, w] of Object.entries(WEAPONS)) {
    const own = s.guns[k];
    rows.push('<div class="up"><div><h3>' + w.name + '</h3><p>' + (own ? 'معاك · ذخيرة ' + s.ammo[k] : GUN_DESC[k]) + '</p></div>' +
      (own ? '<button data-m="ammo:' + k + '"' + (s.cash < w.packPrice ? ' disabled' : '') + '>+' + w.pack + ' · ' + fmt(w.packPrice) + '</button>' : '<button data-m="gun:' + k + '"' + (s.cash < w.price ? ' disabled' : '') + '>' + fmt(w.price) + '</button>') + '</div>');
  }
  rows.push('<div class="up"><div><h3>بضاعة × ' + GOODS.pack + '</h3><p>تتباع للزباين بـ ' + fmt(GOODS.sell[0]) + '–' + fmt(GOODS.sell[1]) + ' للواحدة · معاك ' + s.goods + ' / ' + GOODS.max + '</p></div><button data-m="goods"' + (s.cash < GOODS.price * GOODS.pack || s.goods + GOODS.pack > GOODS.max ? ' disabled' : '') + '>' + fmt(GOODS.price * GOODS.pack) + '</button></div>');
  for (const k of Object.keys(DRUGS)) if (s.prod[k] > 0) rows.push('<div class="up"><div><h3>بيع ' + DRUGS[k].name + ' جملة</h3><p>' + s.prod[k] + ' × ' + fmt(wholesale(k)) + ' · أرخص من القطاعي بس مرة واحدة ومن غير بوليس</p></div><button data-m="whole:' + k + '">' + fmt(s.prod[k] * wholesale(k)) + '</button></div>');
  for (const [k, H] of Object.entries(HEALS)) rows.push('<div class="up"><div><h3>' + H.ic + ' ' + H.name + '</h3><p>+' + H.hp + ' صحة في ' + H.time + ' ثانية · معاك ' + s.heals[k] + '</p></div><button data-m="heal:' + k + '"' + (s.cash < H.price ? ' disabled' : '') + '>' + fmt(H.price) + '</button></div>');
  for (let l = 1; l <= 3; l++) {
    const V = VESTS[l], cur = s.vestLv === l && s.armor > 0;
    rows.push('<div class="up"><div><h3>🦺 ' + V.name + '</h3><p>بيشيل ' + Math.round(V.abs * 100) + '% من الضرب' + (cur ? ' · لابسه ' + Math.round(s.armor) + '%' : '') + '</p></div><button data-m="vest:' + l + '"' + (s.cash < V.price || (cur && s.armor >= 100) ? ' disabled' : '') + '>' + fmt(V.price) + '</button></div>');
  }
  for (let l = 1; l <= 3; l++) {
    const H = HELMS[l], cur = s.helmLv === l && s.helm > 0;
    rows.push('<div class="up"><div><h3>⛑ ' + H.name + '</h3><p>كل ضربة تقل ' + Math.round(H.red * 100) + '%' + (cur ? ' · لابسها ' + Math.round(s.helm) + '%' : '') + '</p></div><button data-m="helm:' + l + '"' + (s.cash < H.price || (cur && s.helm >= 100) ? ' disabled' : '') + '>' + fmt(H.price) + '</button></div>');
  }
  for (const [k, N] of Object.entries(NADES)) rows.push('<div class="up"><div><h3>' + N.ic + ' ' + N.name + ' × 2</h3><p>' + (k === 'frag' ? 'بتنفجر بعد ثانيتين وبتوقّع اللي حواليها' : 'سحابة دخان، البوليس مش بيعرف يضرب جواها') + ' · معاك ' + s.nades[k] + '</p></div><button data-m="nade:' + k + '"' + (s.cash < N.price * 2 ? ' disabled' : '') + '>' + fmt(N.price * 2) + '</button></div>');
  $('mkList').innerHTML = rows.join('');
}
$('mkList').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-m]'); if (!b || b.disabled) return;
  const s = S(), [what, k] = b.dataset.m.split(':');
  if (what === 'gun') { const w = WEAPONS[k]; if (s.cash < w.price) return; s.cash -= w.price; s.guns[k] = true; s.ammo[k] += w.pack; G.player.weapon = k; EV('gun'); XP(20); }
  if (what === 'ammo') { const w = WEAPONS[k]; if (s.cash < w.packPrice) return; s.cash -= w.packPrice; s.ammo[k] += w.pack; }
  if (what === 'whole') { const n = s.prod[k], c = n * wholesale(k); if (n <= 0) return; s.prod[k] = 0; s.cash += c; s.stats.earned += c; EV('sell', n); EV('earn', c); XP(n); toast('المعلمة خدت ' + n + ' ' + DRUGS[k].name + ' بـ ' + fmt(c), 'money'); }
  if (what === 'heal') { const H = HEALS[k]; if (s.cash < H.price) return; s.cash -= H.price; s.heals[k]++; }
  if (what === 'vest') { const V = VESTS[+k]; if (s.cash < V.price) return; s.cash -= V.price; s.vestLv = +k; s.armor = 100; }
  if (what === 'helm') { const H = HELMS[+k]; if (s.cash < H.price) return; s.cash -= H.price; s.helmLv = +k; s.helm = 100; }
  if (what === 'nade') { const N = NADES[k]; if (s.cash < N.price * 2) return; s.cash -= N.price * 2; s.nades[k] += 2; }
  if (what === 'goods') { const c = GOODS.price * GOODS.pack; if (s.cash < c || s.goods + GOODS.pack > GOODS.max) return; s.cash -= c; s.goods += GOODS.pack; spawnBuyers(); toast('خد البضاعة وبيعها للزباين (العلامة البنفسجي)'); }
  persist(); Snd.reload(); Snd.cash(); renderMarket();
});
let baseMode = 'hq', baseT = 0;
function openBase(mode = 'hq') {
  if (mode === 'hq' && G.wanted > 0) { toast('مينفعش تفتح حسابات المقر والبوليس وراك! حارب أو استخبى', 'bad'); return; }
  const p = G.player;
  if (mode === 'hq') p.hp = 100;
  baseMode = mode; G.state = 'base'; quiet(); renderBase(); show('base');
}
const row = (title, desc, btn, data, dis) => '<div class="up"><div><h3>' + title + '</h3><p>' + desc + '</p></div><button data-b="' + data + '"' + (dis ? ' disabled' : '') + '>' + btn + '</button></div>';
function renderBase() {
  const s = S();
  $('bsCash').textContent = fmt(s.cash);
  const rows = [];
  if (baseMode === 'stash') {
    $('bsTitle').textContent = 'المخزن';
    $('bsTxt').innerHTML = 'اللي في المخزن في أمان: البوليس مبيقدرش ياخده لو اتقبض عليك. فلوس المخزن: <b style="direction:ltr;display:inline-block">' + fmt(s.stash.cash) + '</b>';
    rows.push(row('حط فلوس', 'معاك ' + fmt(s.cash), 'حط ' + fmt(Math.min(s.cash, 10000)), 'dep', s.cash < 1));
    rows.push(row('حط كل الفلوس', 'الغرامات بتتحسب من اللي معاك بس', 'حط الكل', 'depAll', s.cash < 1));
    rows.push(row('خد فلوس', 'في المخزن ' + fmt(s.stash.cash), 'خد ' + fmt(Math.min(s.stash.cash, 10000)), 'wd', s.stash.cash < 1));
    rows.push(row('خد كل الفلوس', '', 'خد الكل', 'wdAll', s.stash.cash < 1));
    for (const [k, w] of Object.entries(WEAPONS)) {
      if (s.guns[k]) rows.push(row(w.name, 'معاك · ذخيرة ' + s.ammo[k], 'خزّنه', 'gIn:' + k));
      else if (s.stash.guns[k]) rows.push(row(w.name, 'في المخزن · ذخيرة ' + s.stash.ammo[k], 'خده', 'gOut:' + k));
    }
    for (const k of Object.keys(DRUGS)) {
      if (s.prod[k] > 0) rows.push(row(DRUGS[k].name, 'معاك ' + s.prod[k], 'خزّن', 'dIn:' + k));
      if (s.stash.prod[k] > 0) rows.push(row(DRUGS[k].name + ' (مخزّن)', 'في المخزن ' + s.stash.prod[k], 'خد', 'dOut:' + k));
    }
    $('bsBack').textContent = 'رجوع';
  } else if (baseMode === 'office') {
    for (const k of Object.keys(DRUGS)) autoRun(k); distRun();
    $('bsTitle').textContent = 'المكتب';
    $('bsBack').textContent = 'رجوع';
    $('bsTxt').innerHTML = 'من هنا تدير المزارع: حط رجّالة في كل مزرعة وحطلهم فلوس تشغيل، وهما يزرعوا ويحصدوا ويجهّزوا لوحدهم لحد ما الفلوس تخلص. انت تروح المزرعة تاخد البضاعة الجاهزة. ' +
      'وبعدين يا تبيعها بنفسك، يا تديها <b>للموزّع</b> هنا: بيبيعها قطاعي وياخد ' + Math.round(DIST_CUT * 100) + '% ويسيبلك الباقي.';
    for (const k of Object.keys(DRUGS)) {
      const D = DRUGS[k], b = s.biz[k];
      if (!b.own) { rows.push(row(D.farm, 'لسه مش بتاعتك · اشتريها من عند المزرعة', 'مقفولة', 'x', true)); continue; }
      const f = farmState(k);
      const st = b.field === 'grow' ? D.a + ' ' + Math.round(f.growK * 100) + '%' : b.field === 'ready' ? 'المحصول جاهز' : 'الأرض فاضية';
      const pr = b.proc > 0 ? ' · بيتجهز ' + b.proc + ' (' + Math.round(f.procK * 100) + '%)' : '';
      rows.push(row(D.farm + ' · رجّالة ' + b.men + '/2', st + pr + ' · جاهز للاستلام: <b>' + (b.done || 0) + '</b>' + (b.men >= 2 ? ' · اتنين بيشتغلوا أسرع' : ''), b.men >= 2 ? 'كامل' : 'شغّل واحد ' + fmt(MANAGER_PRICE), 'men:' + k, b.men >= 2 || s.cash < MANAGER_PRICE));
      rows.push(row('ميزانية ' + D.name, 'فلوس التشغيل: <b style="direction:ltr;display:inline-block">' + fmt(b.fund) + '</b> · كل دفعة ' + fmt(D.batch) + ' = ' + Math.floor(b.fund / D.batch) + ' دفعات' + (b.men ? '' : ' · محتاج رجّالة الأول'), 'حط ' + fmt(D.batch * 5), 'fund:' + k, s.cash < D.batch * 5));
      if (b.fund > 0) rows.push(row('اسحب ميزانية ' + D.name, '', 'اسحب ' + fmt(b.fund), 'unfund:' + k));
    }
    const left = distLeft();
    rows.push(row('الموزّع', (left ? 'معاه ' + left + ' لسه بيبيعهم (حوالي ' + Math.ceil(left * DIST_SEC / 60) + ' دقيقة) · ' : 'مستني بضاعة · ') + 'جمعلك: <b style="direction:ltr;display:inline-block">' + fmt(s.dist.cash) + '</b>', 'خد ' + fmt(s.dist.cash), 'distCol', s.dist.cash < 1));
    for (const k of Object.keys(DRUGS)) if (s.prod[k] > 0) rows.push(row('ادي ' + DRUGS[k].name + ' للموزّع', 'معاك ' + s.prod[k] + ' · هيرجعلك حوالي ' + fmt(Math.round(s.prod[k] * ((DRUGS[k].retail[0] + DRUGS[k].retail[1]) / 2) * (1 - DIST_CUT))), 'اديله ' + s.prod[k], 'dist:' + k));
  } else if (baseMode.startsWith('farm:')) {
    const k = baseMode.slice(5), f = farmState(k), b = f.b, D = f.D;
    $('bsTitle').textContent = D.farm;
    $('bsBack').textContent = 'رجوع';
    if (!b.own) {
      $('bsTxt').innerHTML = 'اشتري ' + D.farm + ' وابدأ: ' + D.a + ' ← ' + D.b + ' ← ' + D.c + ' ← بيع. كل دفعة بـ ' + fmt(D.batch) + ' وبتطلع ' + D.yield + ' ' + D.name + ' تتباع قطاعي بـ ' + fmt(D.retail[0]) + '–' + fmt(D.retail[1]) + ' للواحدة.';
      rows.push(row('اشتري ' + D.farm, 'الوقت بيعدّي حتى واللعبة مقفولة', fmt(D.price), 'fBuy:' + k, s.cash < D.price));
    } else {
      $('bsTxt').innerHTML = (b.men > 0 ? '<b>رجّالتك شغالين في المزرعة لوحدهم</b> (الميزانية ' + fmt(b.fund) + '). ' : '') + '١. ' + D.a + ' (' + D.grow + ' ث) ← ٢. ' + D.b + ' ← ٣. ' + D.c + ' (' + D.proc + ' ث) ← ٤. خد البضاعة وبيعها: جملة للمعلمة أو قطاعي للزباين.';
      if (b.field === 'empty') rows.push(row('١. ' + D.a, 'دفعة جديدة · ' + D.yield + ' ' + D.name, D.a + ' ' + fmt(D.batch), 'fA:' + k, s.cash < D.batch));
      else if (b.field === 'grow') rows.push(row('١. ' + D.a, 'شغال.. ' + Math.round(f.growK * 100) + '%', 'فاضل ' + f.growLeft + ' ث', 'x', true));
      else rows.push(row('٢. ' + D.b, 'المحصول جاهز!', D.b + ' +' + D.yield, 'fB:' + k));
      if (b.proc > 0) rows.push(row('٣. ' + D.c, 'بيتجهز ' + b.proc + '.. ' + Math.round(f.procK * 100) + '%', 'فاضل ' + f.procLeft + ' ث', 'x', true));
      else rows.push(row('٣. ' + D.c, 'خام: ' + b.raw, D.c + ' ' + b.raw, 'fC:' + k, b.raw <= 0));
      rows.push(row('٤. البضاعة الجاهزة', b.done > 0 ? b.done + ' ' + D.name + ' مستنياك' : 'لسه مفيش', 'خد ' + (b.done || 0), 'fD:' + k, !(b.done > 0)));
    }
  } else {
    const lv = s.base, B = lv > 0 ? BASE[lv - 1] : null;
    $('bsTitle').textContent = 'مقر العصابة';
    $('bsBack').textContent = 'اطلع';
    $('bsTxt').innerHTML = lv === 0 ? 'المكان ده فاضي. اشتريه: بوابة بتفتح لوحدها، جراج، بيت بمخزن، حراس، ورجالة بيمشوا معاك.' :
      B.name + ' · رجالتك ' + s.crew + ' من ' + B.slots + ' · حراس ' + s.guards + ' من ' + B.slots + (B.income ? ' · دخل ' + fmt(B.income) + ' كل ساعة في اللعبة' : '') + '<br>لما يتقبض عليك هتطلع من جوه البيت، وعربيتك هتستناك في الجراج.';
    if (lv < BASE.length) { const nb = BASE[lv]; rows.push(row(lv === 0 ? 'اشتري المقر' : 'كبّر المقر', nb.name + ' · ' + nb.slots + ' رجالة و' + nb.slots + ' حراس' + (nb.income ? ' · دخل ' + fmt(nb.income) + '/ساعة' : ''), fmt(nb.price), 'up', s.cash < nb.price)); }
    if (lv > 0) {
      rows.push(row('جنّد واحد', 'بيمشي وراك بمسدس، وبيضرب البوليس لما الضرب يبدأ', s.crew >= B.slots ? 'مليان' : fmt(RECRUIT_PRICE), 'rec', s.cash < RECRUIT_PRICE || s.crew >= B.slots));
      rows.push(row('حارس للمقر', 'واقف في المقر بشوتجن أو رشاش، بيضرب أي بوليس يقرب لما تبقى مطلوب', s.guards >= B.slots ? 'مليان' : fmt(GUARD_PRICE), 'guard', s.cash < GUARD_PRICE || s.guards >= B.slots));
      for (const c of MY_CARS) {
        const mine = s.myCar === c.body;
        rows.push(row('عربية ' + c.name, mine ? 'دي عربيتك · بتستناك في الجراج كل مرة' : 'عربيتك الخاصة: مفتوحة، أقوى، وبترجع الجراج لو باظت', mine ? 'هاتها الجراج' : fmt(c.price), (mine ? 'carHome:' : 'car:') + c.body, !mine && s.cash < c.price));
      }
      if (B.income) rows.push(row('الدخل', 'اللي اتجمع من البزنس', 'خد ' + fmt(s.income), 'col', s.income < 1));
    }
  }
  $('bsList').innerHTML = rows.join('');
}
$('bsList').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-b]'); if (!b || b.disabled) return;
  const s = S(), [w, k] = b.dataset.b.split(':'), p = G.player;
  if (w === 'up') { const nb = BASE[s.base]; if (!nb || s.cash < nb.price) return; s.cash -= nb.price; s.base++; toast(s.base === 1 ? 'المقر بقى بتاعك!' : 'المقر كبر!', 'good'); }
  if (w === 'rec') { if (s.cash < RECRUIT_PRICE || s.crew >= BASE[s.base - 1].slots) return; s.cash -= RECRUIT_PRICE; s.crew++; syncGang(); }
  if (w === 'guard') { if (s.cash < GUARD_PRICE || s.guards >= BASE[s.base - 1].slots) return; s.cash -= GUARD_PRICE; s.guards++; syncGuards(); toast('حارس جديد في المقر', 'good'); }
  if (w === 'car') { const c = MY_CARS.find((x) => x.body === k); if (!c || s.cash < c.price) return; s.cash -= c.price; s.myCar = c.body; persist(); ensureMyCar(true); toast('عربيتك الجديدة في الجراج!', 'good'); }
  if (w === 'carHome') { ensureMyCar(true); toast('عربيتك رجعت الجراج', 'good'); }
  if (w === 'col') { EV('earn', Math.floor(s.income)); s.cash += Math.floor(s.income); s.stats.earned += Math.floor(s.income); s.income = 0; }
  // stash
  if (w === 'dep') { const n = Math.min(s.cash, 10000); s.cash -= n; s.stash.cash += n; }
  if (w === 'depAll') { s.stash.cash += s.cash; s.cash = 0; }
  if (w === 'wd') { const n = Math.min(s.stash.cash, 10000); s.stash.cash -= n; s.cash += n; }
  if (w === 'wdAll') { s.cash += s.stash.cash; s.stash.cash = 0; }
  if (w === 'gIn') { s.stash.guns[k] = true; s.stash.ammo[k] += s.ammo[k]; s.guns[k] = false; s.ammo[k] = 0; if (p.weapon === k) p.weapon = null; }
  if (w === 'gOut') { s.guns[k] = true; s.ammo[k] += s.stash.ammo[k]; s.stash.guns[k] = false; s.stash.ammo[k] = 0; if (!p.weapon) p.weapon = k; }
  if (w === 'dIn') { s.stash.prod[k] += s.prod[k]; s.prod[k] = 0; }
  if (w === 'dOut') { s.prod[k] += s.stash.prod[k]; s.stash.prod[k] = 0; }
  // office
  if (w === 'men' && DRUGS[k]) { const bz = s.biz[k]; if (!bz.own || bz.men >= 2 || s.cash < MANAGER_PRICE) return; s.cash -= MANAGER_PRICE; bz.men++; bz.fundAt = now(); toast('حطيت راجل في ' + DRUGS[k].farm, 'good'); }
  if (w === 'fund' && DRUGS[k]) { const bz = s.biz[k], n = DRUGS[k].batch * 5; if (s.cash < n) return; s.cash -= n; autoRun(k); if (bz.field === 'empty' && bz.fund < DRUGS[k].batch) bz.fundAt = now(); bz.fund += n; autoRun(k); toast('حطيت ' + fmt(n) + ' ميزانية لـ' + DRUGS[k].farm, 'good'); }
  if (w === 'unfund' && DRUGS[k]) { const bz = s.biz[k]; s.cash += bz.fund; bz.fund = 0; }
  if (w === 'dist' && DRUGS[k]) { const n = s.prod[k]; if (n <= 0) return; distRun(); if (distLeft() === 0) s.dist.t = now(); s.dist[k] += n; s.prod[k] = 0; toast('الموزّع خد ' + n + ' ' + DRUGS[k].name + ' وهيبيعهم', 'good'); }
  if (w === 'distCol') { const c = s.dist.cash; s.cash += c; s.stats.earned += c; s.dist.cash = 0; EV('earn', c); toast('خدت ربحك من الموزّع ' + fmt(c), 'money'); }
  // farms
  if (k && DRUGS[k] && w.startsWith('f')) {
    const bz = s.biz[k], D = DRUGS[k];
    if (w === 'fBuy') { if (s.cash < D.price || bz.own) return; s.cash -= D.price; bz.own = true; toast(D.farm + ' بقت بتاعتك!', 'good'); }
    if (w === 'fA') { if (s.cash < D.batch || bz.field !== 'empty') return; s.cash -= D.batch; bz.field = 'grow'; bz.t0 = now(); toast(D.a + '.. ارجع بعد ' + D.grow + ' ثانية', 'good'); }
    if (w === 'fB') { if (bz.field !== 'ready') return; bz.field = 'empty'; bz.raw += D.yield; toast(D.b + ': +' + D.yield + ' خام', 'good'); }
    if (w === 'fC') { if (bz.raw <= 0 || bz.proc > 0) return; bz.proc = bz.raw; bz.raw = 0; bz.t1 = now(); toast(D.c + '.. هيخلص بعد ' + D.proc + ' ثانية', 'good'); }
    if (w === 'fD') { if (!(bz.done > 0)) return; s.prod[k] += bz.done; toast('خدت ' + bz.done + ' ' + D.name + '. بيعها للمعلمة جملة أو للزباين قطاعي', 'money'); bz.done = 0; spawnBuyers(); }
  }
  persist(); Snd.cash(); renderBase();
});
function syncToggles() {
  const s = 'الصوت: ' + (S().sound ? 'شغال' : 'مقفول');
  $('mSound').textContent = s; $('pSound').textContent = s;
  $('pQual').textContent = 'الجودة: ' + (S().hq ? 'عالية' : 'خفيفة');
  $('pDrive').textContent = 'سواقة العربية: ' + (S().drive === 'btn' ? 'زراير' : 'جويستيك');
  const f = S().camFar || 1;
  $('sFar').textContent = 'بعد الكاميرا: ' + (f < 0.95 ? 'قريبة' : f > 1.1 ? 'بعيدة' : 'عادي');
  $('sInv').textContent = 'فوق/تحت: ' + (S().invY ? 'معكوس' : 'عادي');
  $('sStyle').textContent = 'زاوية الكاميرا: ' + (S().camStyle === 'top' ? 'من فوق' : 'ورا الكتف');
  $('sAuto').textContent = 'الكاميرا تلف ورايا: ' + (S().camAuto === false ? 'لأ' : 'أيوه');
  $('sShake').textContent = 'اهتزاز الكاميرا: ' + (S().shake === false ? 'مقفول' : 'شغال');
  $('sAimH').textContent = 'مساعدة التنشين: ' + (S().aimHelp === false ? 'مقفولة' : 'شغالة');
  $('sBlood').textContent = 'الدم: ' + (S().blood === false ? 'مخفي' : 'ظاهر');
}
function profName() { const P = getProfiles(); return (P.list.find((x) => x.id === P.cur) || P.list[0]).name; }
function menuStats() {
  $('mProf').textContent = 'اللاعب: ' + profName();
  $('mMis').classList.toggle('on', claimable());
  renderAccountBits();
  const s = S();
  $('menuStats').innerHTML = s.stats.heists > 0 ? '<span>الفلوس <b style="direction:ltr;display:inline-block">' + fmt(s.cash) + '</b></span><span>السرقات <b>' + s.stats.heists + '</b></span><span>أكبر سرقة <b style="direction:ltr;display:inline-block">' + fmt(s.stats.best) + '</b></span>' : '<span>مدينة على النيل، محلات مليانة فلوس، وبوليس صاحي.</span>';
}
function openMenu() { G.state = 'menu'; quiet(); menuStats(); syncToggles(); show('menu'); $('hud').classList.add('hidden'); }
function penalty(kind, why) {
  const p = G.player, s = S();
  const soft = why === 'surrender';
  const fine = Math.floor(s.cash * (kind === 'wasted' ? 0.15 : soft ? 0.05 : 0.1)), lost = p.loot;
  s.cash -= fine;
  let gunsLost = 0;
  if (kind === 'busted') { s.stats.busted++; if (!soft) for (const k of Object.keys(WEAPONS)) if (s.guns[k]) { gunsLost++; s.guns[k] = false; s.ammo[k] = 0; } if (gunsLost) p.weapon = null; }
  persist();
  const money = (v) => '<b style="color:#fff;direction:ltr;display:inline-block">' + fmt(v) + '</b>';
  return (lost > 0 ? (kind === 'busted' ? 'البوليس صادر الغنيمة اللي معاك: ' : 'الغنيمة ضاعت: ') + money(lost) + '<br>' : '') +
    (fine > 0 ? (kind === 'busted' ? 'ودفعت غرامة ' : 'ودفعت للمستشفى ') + money(fine) + '.' : 'المرة الجاية خليك أسرع، أو اقلع القناع وانت بعيد عن عينهم.') +
    (gunsLost ? '<br>والبوليس صادر سلاحك (خزّنه في مخزن المقر عشان يبقى في أمان).' : '') + lostMember(kind) + lostGoods(kind);
}
function lostMember(kind) {
  const s = S(); if (s.crew <= 0 || R() > 0.5) return '';
  s.crew--; persist(); syncGang();
  return '<br>' + (kind === 'busted' ? 'واتقبض على واحد من رجالتك.' : 'وواحد من رجالتك اتصاب ومشي.');
}
function lostGoods(kind) { const s = S(), n = s.goods + carriedDrugs(); if (kind !== 'busted' || n <= 0) return ''; s.goods = 0; for (const k of Object.keys(s.prod)) s.prod[k] = 0; persist(); return '<br>والبوليس صادر البضاعة اللي معاك (' + n + ').'; }
const WHY = {
  surrender: 'سلّمت نفسك من غير مقاومة، فالغرامة أخف وسابولك الذخيرة.<br>',
  shot: 'اتصبت ومكانش معاك حد يحميك، فالبوليس قبض عليك.<br>',
  gangDown: 'رجالتك وقعوا وانت مصاب على الأرض، فالبوليس قبض عليك.<br>',
};
function endRun(kind, why) {
  if (G.state !== 'play') return;
  G.state = kind; quiet(); Snd.bust();
  $(kind === 'busted' ? 'bustTxt' : 'wastedTxt').innerHTML = (WHY[why] || '') + penalty(kind, why);
  if (G.player.car) exitCar();
  if (G.player.hidden) { G.player.hidden = null; G.player.h.g.visible = true; }
  if (G.player.downed) { G.player.downed = false; G.player.h.down = 0; }
  G.player.loot = 0; G.player.items = {}; if (kind === 'wasted') { S().armor = 0; S().helm = 0; persist(); }
  stopRob(); show(kind); $('hud').classList.add('hidden');
}
function respawn() {
  const p = G.player;
  const home = S().base > 0 ? G.hqSpawn : G.safehouse;
  p.pos.set(home.x, 0.22, home.z + 1.5); p.vel.set(0, 0, 0); p.yaw = 0; camYaw = Math.PI; p.hidden = null;
  G.policeETA = 0; G.hostile = false; G.copReinT = 0; G.pcReinT = 0; p.downed = false; p.h.down = 0; p.healT = 0; $('healBar').classList.add('hidden');
  for (const m of G.gang) { m.h.g.position.set(home.x + rr(-2, 2), 0.22, home.z + rr(1, 3)); m.h.down = 0; }
  p.masked = false; p.mask.visible = false; p.stamina = maxStamina(); p.hp = 100; p.h.down = 0; p.h.g.visible = true;
  G.wanted = 0; G.seenT = 0; last.w = -1;
  for (const c of G.cops.slice()) removeCop(c);
  for (const c of G.cars.slice()) if (c.kind === 'police') { G.scene.remove(c.g); G.cars.splice(G.cars.indexOf(c), 1); }
  for (const t of G.targets) t.alarmed = false;
  ensureMyCar(true); syncGuards();
}
const click = (id, fn) => $(id).addEventListener('click', () => { Snd.init(); Snd.click(); fn(); });
let introSeen = false;
function playIntro() { introSeen = true; G.state = 'intro'; quiet(); hideAll(); $('hud').classList.add('hidden'); updateDayNight(0, true); startIntro(); show('intro'); }
function endIntro() { stopIntro(); updateDayNight(0, true); openWorld(); }
click('mPlay', () => (introSeen ? openWorld() : playIntro()));
click('inSkip', () => { if (G.state === 'intro') endIntro(); });
click('wmIntro', () => playIntro());
click('wmCity', () => enterCity());
click('wmLands', () => enterLands());
click('wmMarket', () => openBag('stash', 'market'));
click('wmBag', () => openBag('stash', 'world'));
click('wmMenu', () => openMenu());
click('bagBtn', () => { if (G.state === 'play') openBag(); });
click('bagBack', () => { if (bagFrom === 'play' || bagFrom === 'home') startPlay(); else openWorld(); });
click('hmBack', () => startPlay());
click('bagSellAll', () => sellStash());
click('mHelp', () => { helpBack = 'menu'; show('help'); });
// two-player test
const mpName = () => (online.player && online.player.name) || (meProf() && meProf().name) || 'لاعب';
MP.onStatus = (s) => { $('coopSt').textContent = s; $('cGo').classList.toggle('hidden', !mpOn()); };
click('mCoop', () => { show('coop'); MP.onStatus(MP.status); });
click('cHost', () => mpHost(mpName()));
click('cJoin', () => { const c = $('cCode').value.replace(/\D/g, ''); if (c.length !== 4) { $('coopSt').textContent = 'اكتب الكود 4 أرقام'; return; } mpJoin(mpName(), c); });
click('cGo', () => openWorld());
// letters and words duel
W.ui = {
  status: (t) => { $('wdSt').textContent = t; },
  feed: (t, c) => { const d = document.createElement('div'); d.textContent = t; if (c) d.className = c; $('wdFeed').prepend(d); },
  sound: (k) => { if (k === 'good') Snd.cash(); else if (k === 'bad') Snd.alert(); else Snd.click(); },
  render: wdRender,
};
function wdRender() {
  const on = wOn() && W.st !== 'idle' && W.st !== 'wait', m = wMe(), o = 1 - m;
  $('wdSetup').classList.toggle('hidden', on); $('wdGame').classList.toggle('hidden', !on);
  if (!on) return;
  $('wdThN').textContent = W.them; $('wdMeS').textContent = W.sc[m]; $('wdThS').textContent = W.sc[o];
  const L = $('wdLet'), shown = W.st === 'round' ? W.letter : W.st === 'over' ? (W.winner === m ? '🏆' : '✖') : '…';
  if (L.textContent !== shown) { L.textContent = shown; L.classList.remove('pop'); void L.offsetWidth; L.classList.add('pop'); }
  $('wdRound').textContent = W.st === 'over' ? 'خلص الماتش' : W.n ? 'جولة ' + W.n + ' · أول واحد يوصل 5' : 'استعد…';
  const canCh = W.last && W.last.who === o && W.ch[m] > 0 && W.last.n >= W.n - (W.st === 'round' ? 1 : 0);
  $('wdCh').classList.toggle('hidden', !canCh); $('wdCh').textContent = 'اعترض: مش كلمة (' + W.ch[m] + ')';
  $('wdAgain').classList.toggle('hidden', W.st !== 'over');
  $('wdIn').disabled = W.st !== 'round'; if (W.st === 'round') { $('wdErr').textContent = ''; $('wdIn').focus(); }
}
setInterval(() => { if (G.state !== 'words') return; const left = W.st === 'round' ? Math.max(0, W.endsAt - Date.now()) / (ROUND_S * 1000) : 0; $('wdTime').style.width = (left * 100).toFixed(1) + '%'; $('wdTime').style.background = left < 0.25 ? 'var(--red)' : 'var(--green)'; }, 100);
const wdSend = () => { const bad = wSend($('wdIn').value); $('wdErr').textContent = bad; if (!bad) $('wdIn').value = ''; };
click('mWords', () => { G.state = 'words'; quiet(); show('words'); $('wdSt').textContent = ''; $('wdFeed').textContent = ''; wdRender(); });
click('wdHost', () => wHost(mpName()));
click('wdJoin', () => { const c = $('wdCode').value.replace(/\D/g, ''); if (c.length !== 4) { $('wdSt').textContent = 'اكتب الكود 4 أرقام'; return; } wJoin(mpName(), c); });
click('wdBot', () => { $('wdFeed').textContent = ''; wBot(mpName()); });
click('wdSend', wdSend);
$('wdIn').addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') wdSend(); });
click('wdCh', () => wChallenge());
click('wdAgain', () => { $('wdFeed').textContent = ''; wAgain(); });
click('wdBack', () => { wLeave(); openMenu(); });
click('cBack', () => { if (!mpOn()) mpLeave(); openMenu(); });
// team panel, chat and voice in the game
const QUICK = ['تعالى هنا', 'ساعدني!', 'البوليس ورايا!', 'يلا نسرق', 'استناني', 'تمام', 'ركّبني معاك', 'اهرب!'];
$('chatQuick').innerHTML = QUICK.map((q) => `<button data-q="${q}">${q}</button>`).join('');
function chatLine(who, text, me) {
  const d = document.createElement('div'); if (me) d.className = 'me';
  const b = document.createElement('b'); b.textContent = who + ': '; d.append(b, document.createTextNode(text));
  const log = $('chatLog'); log.append(d); while (log.children.length > 5) log.firstChild.remove();
  setTimeout(() => { d.style.opacity = '0'; setTimeout(() => d.remove(), 1000); }, 9000);
}
MP.onChat = (who, text) => chatLine(who, text, false);
function sendChat(text) { if (mpChat(text)) chatLine('انت', String(text).trim().slice(0, 80), true); }
function openChat() { $('chatBox').classList.remove('hidden'); }
function closeChat() { $('chatBox').classList.add('hidden'); $('chatIn').blur(); }
for (const id of ['team', 'chatBox']) $(id).addEventListener('pointerdown', (e) => e.stopPropagation());
$('chatQuick').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; sendChat(b.dataset.q); closeChat(); });
click('chatSend', () => { sendChat($('chatIn').value); $('chatIn').value = ''; closeChat(); });
$('chatIn').addEventListener('keydown', (e) => { if (e.key === 'Enter') { sendChat($('chatIn').value); $('chatIn').value = ''; closeChat(); } else if (e.key === 'Escape') closeChat(); });
click('chatX', closeChat);
click('tmChat', () => ($('chatBox').classList.contains('hidden') ? openChat() : closeChat()));
const syncTmBtns = () => { $('tmMic').classList.toggle('on', MP.mic); $('tmMic').classList.toggle('off', !MP.mic); $('tmSpk').classList.toggle('on', MP.spk); $('tmSpk').classList.toggle('off', !MP.spk); };
click('tmMic', async () => { await mpMic(!MP.mic); syncTmBtns(); toast(MP.mic ? 'المايك شغال' : 'المايك مقفول'); });
click('tmSpk', () => { mpSpeaker(!MP.spk); syncTmBtns(); toast(MP.spk ? 'صوت صاحبك شغال' : 'كتمت صوت صاحبك'); });
click('tmPing', () => mpPing());
click('tmGo', () => mpGoTo());
click('tmLeave', () => mpLeaveTeam());
MP.onInvite = (name) => { $('invBox').classList.toggle('hidden', !name); if (name) $('invTxt').textContent = name + ' عايز يضمك لفريقه'; };
click('invYes', () => mpAnswer(true));
click('invNo', () => mpAnswer(false));
$('invBox').addEventListener('pointerdown', (e) => e.stopPropagation());
let teamT = 0;
function updateTeamHud(dt) {
  if (mpOn()) { const tk = mpTalking(); $('tmAv').classList.toggle('talk', tk.mate); $('tmMic').classList.toggle('talk', tk.me); $('tmAv').classList.toggle('muted', !MP.spk); }
  teamT -= dt; if (teamT > 0) return; teamT = 0.25;
  const on = mpOn() && G.state === 'play', f = on && mpWhere();
  $('team').classList.toggle('hidden', !on);
  if (!on) { $('chatBox').classList.add('hidden'); return; }
  syncTmBtns();
  if (!f) { $('tmName').textContent = 'مستني صاحبك…'; $('tmDist').textContent = ''; $('tmAv').firstChild.nodeValue = '؟'; return; }
  $('tmAv').firstChild.nodeValue = (String(f.name || '؟').trim()[0] || '؟').toUpperCase();
  const p = G.player, d = Math.round(Math.hypot(f.x - p.pos.x, f.z - p.pos.z));
  $('tmName').textContent = f.name + (f.stars ? ' ' + '★'.repeat(f.stars) : '');
  $('team').classList.toggle('solo', !f.team);
  if (!f.team) { $('tmDist').textContent = 'مش في فريقك'; $('tmHp').firstElementChild.style.width = '0%'; return; }
  $('tmDist').textContent = f.down ? 'واقع!' : d + ' م';
  $('tmHp').classList.toggle('down', !!f.down); $('tmHp').firstElementChild.style.width = (f.down ? 100 : f.hp) + '%';
}
click('hBack', () => show(helpBack));
click('mSound', () => { S().sound = !S().sound; Snd.setOn(S().sound); persist(); syncToggles(); });
click('pSound', () => { S().sound = !S().sound; Snd.setOn(S().sound); persist(); syncToggles(); });
click('pQual', () => { S().hq = !S().hq; persist(); applyQuality(); syncToggles(); });
click('pResume', () => startPlay());
click('pSet', () => openSettings('pause'));
click('mSet', () => openSettings('menu'));
click('mProf', () => openProfiles());
click('setBack', () => { persist(); setBackTo === 'pause' ? openPause() : openMenu(); });
click('sFar', () => { const v = S().camFar || 1; S().camFar = v < 0.95 ? 1 : v < 1.1 ? 1.25 : 0.82; persist(); syncToggles(); });
click('sInv', () => { S().invY = !S().invY; persist(); syncToggles(); });
click('sStyle', () => { S().camStyle = S().camStyle === 'top' ? 'tps' : 'top'; persist(); syncToggles(); });
click('sAuto', () => { S().camAuto = S().camAuto === false; persist(); syncToggles(); });
click('sAimH', () => { S().aimHelp = S().aimHelp === false; persist(); syncToggles(); });
click('sBlood', () => { S().blood = S().blood === false; persist(); syncToggles(); });
click('sShake', () => { S().shake = S().shake === false; persist(); syncToggles(); });
click('sLayout', () => openLayout());
click('prBack', () => openMenu());
click('prAdd', () => {
  const name = $('prName').value.trim().slice(0, 16) || 'اللاعب ' + (getProfiles().list.length + 1);
  const P = getProfiles(), id = 'p' + Date.now().toString(36);
  P.list.push({ id, name, t: Date.now() }); P.cur = id; setProfiles(P);
  // the new player starts fresh but keeps this device's sound/quality choice
  const d = defSave(); d.sound = S().sound; d.hq = S().hq; d.autoQ = S().autoQ;
  try { localStorage.setItem(profKey(id), JSON.stringify(d)); } catch (e) { /* ignore */ }
  location.reload();
});
click('pDrive', () => { S().drive = S().drive === 'btn' ? 'joy' : 'btn'; persist(); syncToggles(); });
click('pHelp', () => { helpBack = 'pause'; show('help'); });
click('pMenu', () => openMenu());
click('pReset', () => show('confirm'));
// test money (temporary, for trying everything)
click('pMoney', () => { S().cash += 1000000; persist(); Snd.cash(); toast('+$1,000,000 للتجربة', 'money'); openPause(); });
click('cNo', () => show('pause'));
click('cYes', () => { const o = S(); G.save = defSave(); for (const k of ['sound', 'hq', 'autoQ', 'sens', 'invY', 'camFar', 'camStyle', 'camAuto', 'shake', 'btnScale', 'layout', 'drive', 'aimHelp', 'blood', 'scopeSens']) G.save[k] = o[k]; persist(); G.player.loot = 0; G.player.weapon = null; for (const t of G.targets) t.cd = 0; if (G.player.car) exitCar(); syncGang(); respawn(); openMenu(); });
click('sBack', () => startPlay());
click('mkBack', () => startPlay());
click('bsBack', () => startPlay());
click('bmBack', () => startPlay());
click('bmClear', () => { setWaypoint(null); drawBigMap(); });
click('bmIn', () => { BM.s = clamp(BM.s * 1.4, BM.min, BM.min * 8); drawBigMap(); });
click('bmOut', () => { BM.s = clamp(BM.s / 1.4, BM.min, BM.min * 8); drawBigMap(); });
click('bmMe', () => { BM.x = G.player.pos.x; BM.z = G.player.pos.z; drawBigMap(); });
click('bOk', () => { respawn(); openWorld('اتقبض عليك وخرجت برا المدينة. الشنطة راحت'); });
click('wOk', () => { respawn(); openWorld('خرجت من المستشفى. الشنطة راحت'); });

G.hooks = {
  mpShot, setWaypoint, toast, mpShop, mpFriend, mpCopShot, mpBustFriend, mpHurtCop, mpGhostPolice, mpIsGuest: isGuest,
  addLoot: (v) => { const p = G.player, take = Math.max(0, Math.min(v, capNow() - p.loot)); p.loot += take; return take; }, setWanted, crime, copShot, damagePlayer, hurtFlash, smoke, feed, dmgDir, stopHeal,
  busted: (why) => endRun('busted', why), wasted: () => endRun('wasted'), playerDown,
  shake: (k) => { shakeT = Math.max(shakeT, k * 0.5); },
  carSees: policeCarSees, scareDogs, shotCam, violation, memberShot, unhide, guardDown, flame,
  recoil: (k) => { const p = G.player, m = (p.ads ? 0.55 : 1) * (p.crouch ? 0.7 : 1); camPitch = clamp(camPitch - k * m, PITCH_UP, 0.9); shakeT = Math.max(shakeT, k * 2 * m); camYaw += rr(-1, 1) * k * 0.25 * m; xBloom = Math.min(26, xBloom + 9); },
  dmgNum,
  hitMark: (kind) => { ui.hitm.className = ''; void ui.hitm.offsetWidth; ui.hitm.className = 'on ' + kind; },
};

// marker beams fade out when the camera is close so they do not wash the screen
const near = (q) => clamp((Math.hypot(q.x - camera.position.x, q.z - camera.position.z) - 6) / 14, 0, 1);

// pictogram signs floating over places (sprites)
const signs = [];
const signMat = {};
function addSignSprite(q, t, y, range, scale = 1.6, extra = {}) {
  if (!signMat[t]) { const tx = new THREE.CanvasTexture(icon(t, 128)); tx.colorSpace = THREE.SRGBColorSpace; signMat[t] = tx; }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: signMat[t], transparent: true, depthWrite: false, fog: false }));
  s.scale.set(scale, scale, 1); s.position.set(q.x, y, q.z); s.renderOrder = 9; scene.add(s);
  signs.push(Object.assign({ s, q, y, range }, extra));
}
function makeSigns() {
  for (const t of G.targets) addSignSprite(t, t.type, 5.6, 70, 1.7);
  addSignSprite(G.safehouse, 'safe', 6.4, 90, 2); addSignSprite(G.fence, 'fence', 5.6, 90, 2);
  addSignSprite(G.market, 'market', 5.2, 90, 2); addSignSprite(G.hq, 'hq', 7, 110, 2.4);
  for (const h of G.hides) addSignSprite(h, 'hide', 2.4, 22, 0.9);
  for (const k of Object.keys(DRUGS)) addSignSprite(G.farms[k].a, FARM_ICON[k], 4.5, 110, 2.2);
  addSignSprite(G.stash, 'stash', 2.6, 12, 0.8); addSignSprite(G.office, 'office', 2.6, 12, 0.8); addSignSprite(G.garageQ, 'garage', 4.4, 40, 1.3);
  for (let i = 0; i < 3; i++) addSignSprite({ x: 0, z: 0, leaving: 1 }, 'buyer', 2.75, 60, 0.9, { buyer: i });
}

// ---------------------------------------------------------------- main loop
let toonT = 0, menuAng = 0, mapT = 0, fpsT = 0, fpsN = 0;
// ---------------------------------------------------------------- settings
let setBackTo = 'menu';
function slider(id, min, max, get, set, show) {
  const el = $(id), fill = el.firstElementChild, knob = el.lastElementChild;
  const upd = () => { const f = clamp((get() - min) / (max - min), 0, 1); fill.style.width = f * 100 + '%'; knob.style.left = f * 100 + '%'; $(id + 'V').textContent = show(get()); };
  const at = (e) => { const r = el.getBoundingClientRect(); set(min + clamp((e.clientX - r.left) / r.width, 0, 1) * (max - min)); upd(); };
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ } el.dn = true; at(e); });
  el.addEventListener('pointermove', (e) => { if (el.dn) at(e); });
  const up = () => { if (el.dn) { el.dn = false; persist(); } };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  return upd;
}
const scopeUpd = slider('sScope', 0.1, 1, () => S().scopeSens || 0.35, (v) => { S().scopeSens = Math.round(v * 20) / 20; }, (v) => v.toFixed(2).replace(/0$/, ''));
const sensUpd = slider('sSens', 0.3, 2.5, () => S().sens || 1, (v) => { S().sens = Math.round(v * 20) / 20; }, (v) => v.toFixed(2).replace(/0$/, ''));
const sizeUpd = slider('sSize', 0.7, 1.5, () => S().btnScale || 1, (v) => { S().btnScale = Math.round(v * 20) / 20; applyLayout(); }, (v) => Math.round(v * 100) + '%');
function openSettings(from) { setBackTo = from; G.state = 'settings'; quiet(); syncToggles(); show('settings'); sensUpd(); scopeUpd(); sizeUpd(); }

// ---------------------------------------------------------------- moveable, resizable controls
const LAY_IDS = ['bAct', 'bSprint', 'bMask', 'bFire', 'bAim', 'bJump', 'bCrouch', 'bWeapon', 'bReload', 'bHeal', 'bNade', 'bNitro', 'bGas', 'bBrake', 'bLeft', 'bRight'];
let laySel = null, layDrag = null;
const hudEl = $('hud');
function applyLayout() {
  const L = S().layout || {}, g = S().btnScale || 1;
  for (const id of LAY_IDS) {
    const e = $(id);
    if (!e.dataset.w) { const cs = getComputedStyle(e); e.dataset.w = parseFloat(cs.width) || 64; e.dataset.h = parseFloat(cs.height) || 64; e.dataset.f = parseFloat(cs.fontSize) || 15; }
    const q = L[id] || {}, k = g * (q.s || 1), w = e.dataset.w * k, h = e.dataset.h * k;
    e.style.width = w + 'px'; e.style.height = h + 'px'; e.style.fontSize = e.dataset.f * k + 'px';
    if (id === 'bAct') e.firstElementChild.style.fontSize = 17 * k + 'px';
    // a moved button leaves its (maybe scaled) group so its spot is exact on screen
    if (!e.home) e.home = e.parentElement;
    const want = q.x !== undefined ? hudEl : e.home; if (e.parentElement !== want) want.appendChild(e);
    if (q.x !== undefined) Object.assign(e.style, { position: 'fixed', left: q.x * innerWidth - w / 2 + 'px', top: q.y * innerHeight - h / 2 + 'px', right: 'auto', bottom: 'auto' });
    else Object.assign(e.style, { position: '', left: '', top: '', right: '', bottom: '' });
  }
}
addEventListener('resize', () => applyLayout());
function openLayout() {
  G.state = 'layout'; quiet(); hideAll();
  $('hud').classList.remove('hidden'); $('layBar').classList.remove('hidden'); document.body.classList.add('laying');
  for (const id of LAY_IDS) $(id).classList.remove('hidden');
  laySel = null; applyLayout();
}
function closeLayout() {
  $('layBar').classList.add('hidden'); document.body.classList.remove('laying');
  if (laySel) laySel.classList.remove('sel'); laySel = null; layDrag = null;
  persist(); openSettings(setBackTo);
}
hudEl.addEventListener('pointerdown', (e) => {
  if (G.state !== 'layout') return;
  e.stopPropagation(); e.preventDefault();
  const b = e.target.closest('.rb'); if (!b || !LAY_IDS.includes(b.id)) return;
  if (laySel) laySel.classList.remove('sel'); laySel = b; b.classList.add('sel');
  const r = b.getBoundingClientRect();
  layDrag = { id: b.id, pid: e.pointerId, ox: e.clientX - (r.left + r.width / 2), oy: e.clientY - (r.top + r.height / 2) };
  try { b.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ }
}, true);
hudEl.addEventListener('pointermove', (e) => {
  if (G.state !== 'layout' || !layDrag || e.pointerId !== layDrag.pid) return;
  e.stopPropagation();
  const L = S().layout || (S().layout = {});
  L[layDrag.id] = Object.assign(L[layDrag.id] || {}, { x: clamp((e.clientX - layDrag.ox) / innerWidth, 0.03, 0.97), y: clamp((e.clientY - layDrag.oy) / innerHeight, 0.04, 0.97) });
  applyLayout();
}, true);
const layUp = (e) => { if (G.state !== 'layout') return; e.stopPropagation(); if (layDrag && e.pointerId === layDrag.pid) layDrag = null; };
hudEl.addEventListener('pointerup', layUp, true); hudEl.addEventListener('pointercancel', layUp, true);
const laySize = (d) => {
  if (!laySel) { toast('دوس على زرار الأول'); return; }
  const L = S().layout || (S().layout = {}); const q = L[laySel.id] || (L[laySel.id] = {});
  q.s = clamp(Math.round(((q.s || 1) + d) * 10) / 10, 0.6, 1.8); applyLayout();
};
click('lMinus', () => laySize(-0.1));
click('lPlus', () => laySize(0.1));
click('lReset', () => { S().layout = {}; applyLayout(); toast('رجعت الأماكن الأصلية'); });
click('lDone', () => closeLayout());

// ---------------------------------------------------------------- player profiles
function openProfiles() {
  G.state = 'profiles'; quiet(); show('profiles'); $('prName').value = '';
  renderProfiles();
}
function renderProfiles() {
  const P = getProfiles();
  $('prList').innerHTML = P.list.map((x) => {
    const sv = x.id === P.cur ? S() : peekSave(x.id) || {}, st = sv.stats || {};
    const info = 'الفلوس ' + fmt(sv.cash || 0) + ' · سرقات ' + (st.heists || 0) + (sv.base ? ' · المقر مستوى ' + sv.base : '');
    const cur = x.id === P.cur;
    return '<div class="prow' + (cur ? ' cur' : '') + '"><div><b></b><small style="direction:rtl">' + info + '</small></div>' +
      (x.uid ? '<span title="متوصل بحساب أونلاين">☁</span>' : '') + (cur ? '<button data-rn="' + x.id + '">غيّر الاسم</button><span style="color:var(--gold)">بتلعب دلوقتي</span>' :
        '<button class="go" data-go="' + x.id + '">العب</button><button class="del" data-del="' + x.id + '">امسح</button>') + '</div>';
  }).join('');
  // names go in as text, never as markup
  [...$('prList').querySelectorAll('.prow b')].forEach((b, i) => { b.textContent = P.list[i].name; });
}
$('prList').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  Snd.click(); const P = getProfiles();
  if (b.dataset.go) { persist(); P.cur = b.dataset.go; setProfiles(P); location.reload(); return; }
  if (b.dataset.del) {
    if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'متأكد؟ دوس تاني'; return; }
    P.list = P.list.filter((x) => x.id !== b.dataset.del); setProfiles(P);
    try { localStorage.removeItem(profKey(b.dataset.del)); } catch (er) { /* ignore */ }
    renderProfiles(); return;
  }
  if (b.dataset.rn) {
    if (P.list.find((q) => q.id === b.dataset.rn).uid) { openAccount('profiles'); return; }
    const typed = $('prName').value.trim().slice(0, 16);
    let name = typed;
    if (!name) { try { name = (prompt('اسم اللاعب', profName()) || '').trim().slice(0, 16); } catch (er) { name = ''; } }
    if (!name) return;
    const x = P.list.find((q) => q.id === b.dataset.rn); x.name = name; setProfiles(P); $('prName').value = ''; renderProfiles();
  }
});

// ---------------------------------------------------------------- online account
let acMode = 'in', acBack = 'menu', acting = false, pendingAv = randomAvatar();
let cloudDirty = false, cloudBusy = false;
const myStats = () => { const s = S(); return { lv: pg().lv, earned: s.stats.earned || 0, heists: s.stats.heists || 0, best: s.stats.best || 0, base: s.base || 0 }; };
const meProf = () => { const P = getProfiles(); return P.list.find((x) => x.id === P.cur); };
const linkedHere = () => { const m = meProf(); return !!(online.user && online.player && m && m.uid === online.user.uid); };
G.onPersist = () => { if (linkedHere()) cloudDirty = true; };
async function flushCloud(force) {
  if (!linkedHere() || cloudBusy || (!cloudDirty && !force)) return;
  cloudBusy = true; cloudDirty = false;
  try { await cloudSave(G.save); await pushStats(myStats()); G.cloudOk = Date.now(); } catch (e) { cloudDirty = true; }
  cloudBusy = false;
}
setInterval(() => flushCloud(false), 20000);
document.addEventListener('visibilitychange', () => { if (document.hidden) flushCloud(false); });
const keepSettings = (d) => { const o = S(); for (const k of ['sound', 'hq', 'autoQ', 'sens', 'invY', 'camFar', 'camStyle', 'camAuto', 'shake', 'btnScale', 'layout', 'drive', 'aimHelp', 'blood', 'scopeSens']) d[k] = o[k]; return d; };
const writeSave = (id, sv) => { try { localStorage.setItem(profKey(id), JSON.stringify(sv)); } catch (e) { /* ignore */ } };
function onUser(u) {
  renderAccountBits(); if (G.state === 'account') renderAccount();
  if (!u || acting || !linkedHere()) return;
  // signed in on this device already: take the cloud copy if it is newer (played on another phone), else upload ours
  cloudLoad().then((c) => {
    if (c && c.t > (S().savedAt || 0) + 2000 && (G.state === 'menu' || G.state === 'loading')) { writeSave(curProfile(), Object.assign(c.save, { savedAt: c.t })); location.reload(); return; }
    flushCloud(true);
  }).catch(() => {});
}
// make the open profile this account's (or start a fresh profile when it already belongs to another account)
function linkProfile() {
  const P = getProfiles(), uid = online.user.uid; let me = P.list.find((x) => x.id === P.cur);
  if (me.uid && me.uid !== uid) { me = { id: 'p' + Date.now().toString(36), name: '', t: Date.now() }; P.list.push(me); P.cur = me.id; writeSave(me.id, keepSettings(defSave())); }
  me.uid = uid; me.name = online.player ? online.player.name : me.name; setProfiles(P);
  return me;
}
function renderAccountBits() {
  const t = $('mAccT'), c = $('mAv');
  c.classList.toggle('hidden', !online.player);
  if (!online.on) t.textContent = 'حسابي أونلاين';
  else if (!online.user) t.textContent = 'سجّل دخول واحفظ أونلاين';
  else if (!online.player) t.textContent = 'كمّل حسابك: اختار اسم';
  else { t.textContent = online.player.name + (linkedHere() ? ' · محفوظ أونلاين' : ' · الملف ده مش بتاع حسابك'); drawAvatar(c.getContext('2d'), online.player.avatar, c.width); }
}
function openAccount(from) { acBack = from || 'menu'; G.state = 'account'; quiet(); show('account'); $('acErr').textContent = $('acErr2').textContent = ''; renderAccount(); }
function renderAccount() {
  const on = online.on, u = online.user;
  $('acOff').classList.toggle('hidden', on);
  $('acOut').classList.toggle('hidden', !on || !!u);
  $('acIn').classList.toggle('hidden', !on || !u);
  if (!on) return;
  if (!u) {
    const nw = acMode === 'new';
    $('acNewBox').classList.toggle('hidden', !nw); $('acForgot').classList.toggle('hidden', nw);
    $('acTabIn').classList.toggle('on', !nw); $('acTabNew').classList.toggle('on', nw);
    $('acGo').textContent = nw ? 'اعمل الحساب' : 'ادخل';
    $('acPass').autocomplete = nw ? 'new-password' : 'current-password';
    drawAvatar($('acAv').getContext('2d'), pendingAv, 168);
  } else {
    const p = online.player;
    drawAvatar($('acMeAv').getContext('2d'), p ? p.avatar : pendingAv, 168);
    $('acMeName').textContent = p ? p.name : 'اختار اسم للاعب بتاعك';
    $('acMeInfo').textContent = !p ? 'الاسم لازم يبقى مش متكرر' : (linkedHere() ? 'تقدمك متوصل بالحساب وبيتحفظ أونلاين' : 'الملف المفتوح دلوقتي مش بتاع الحساب ده') + (G.cloudOk ? ' · آخر حفظ ' + new Date(G.cloudOk).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }) : '');
    $('acRename').textContent = p ? 'غيّر الاسم' : 'احجز الاسم';
    $('acAvEdit2').disabled = !p; $('acSync').disabled = !p;
  }
}
const busy = (el, on, txt) => { el.disabled = on; if (on) { el.dataset.t = el.textContent; el.textContent = txt || 'استنى…'; } else if (el.dataset.t) el.textContent = el.dataset.t; };
click('mAcc', () => openAccount('menu'));
click('acBack', () => { if (acBack === 'profiles') openProfiles(); else openMenu(); });
click('acTabIn', () => { acMode = 'in'; $('acErr').textContent = ''; renderAccount(); });
click('acTabNew', () => { acMode = 'new'; $('acErr').textContent = ''; renderAccount(); });
click('acForgot', async () => {
  const e = $('acEmail').value.trim(); if (!e) { $('acErr').textContent = 'اكتب الإيميل الأول'; return; }
  try { await resetPass(e); $('acErr').textContent = 'بعتنالك رسالة على الإيميل تغيّر بيها الباسورد'; } catch (er) { $('acErr').textContent = errText(er); }
});
click('acGo', async () => {
  const email = $('acEmail').value.trim(), pass = $('acPass').value, err = $('acErr'), btn = $('acGo');
  err.textContent = '';
  if (!email || !pass) { err.textContent = 'اكتب الإيميل والباسورد'; return; }
  if (acMode === 'new') { const ne = nameError($('acName').value); if (ne) { err.textContent = ne; return; } }
  busy(btn, true); acting = true;
  try {
    if (acMode === 'new') {
      await register(email, pass, $('acName').value, pendingAv, myStats());
      linkProfile(); persist(); await cloudSave(G.save);
    } else {
      await login(email, pass);
      const c = await cloudLoad(), P = getProfiles();
      let me = P.list.find((x) => x.uid === online.user.uid);
      if (!me) { me = { id: 'p' + Date.now().toString(36), name: online.player ? online.player.name : 'لاعب', t: Date.now(), uid: online.user.uid }; P.list.push(me); }
      if (online.player) me.name = online.player.name;
      P.cur = me.id; setProfiles(P);
      const local = peekSave(me.id);
      if (c && (!local || c.t > (local.savedAt || 0))) writeSave(me.id, Object.assign(c.save, { savedAt: c.t }));
      else if (!local) writeSave(me.id, keepSettings(defSave()));
    }
    location.reload();
  } catch (e) { err.textContent = errText(e); acting = false; busy(btn, false); }
});
click('acRename', async () => {
  const n = $('acNewName').value, err = $('acErr2'), btn = $('acRename'); err.textContent = '';
  const ne = nameError(n); if (ne) { err.textContent = ne; return; }
  busy(btn, true);
  try {
    const first = !online.player;
    await claimName(n, online.player ? online.player.avatar : pendingAv, myStats());
    const P = getProfiles();
    if (first) linkProfile(); else { const me = P.list.find((x) => x.uid === online.user.uid); if (me) { me.name = online.player.name; setProfiles(P); } }
    $('acNewName').value = ''; flushCloud(true);
  } catch (e) { err.textContent = errText(e); }
  busy(btn, false); renderAccount(); renderAccountBits();
});
click('acSync', async () => { const b = $('acSync'); busy(b, true); await flushCloud(true); busy(b, false); $('acErr2').textContent = G.cloudOk ? 'اتحفظ أونلاين ✓' : 'مفيش نت'; renderAccount(); });
click('acOutBtn', async () => {
  acting = true; await flushCloud(true);
  try { await logout(); } catch (e) { /* ignore */ }
  const P = getProfiles(); let loc = P.list.find((x) => !x.uid);
  if (!loc) { loc = { id: 'p' + Date.now().toString(36), name: 'لاعب', t: Date.now() }; P.list.push(loc); writeSave(loc.id, keepSettings(defSave())); }
  P.cur = loc.id; setProfiles(P); location.reload();
});

// picture maker
let avWork = null, avDone = null;
const AVK = Object.keys(AV);
$('avRows').innerHTML = AVK.map((k) => '<div class="avr"><span>' + AV_LABEL[k] + '</span><button data-k="' + k + '" data-d="-1">◀</button><em id="avv_' + k + '"></em><button data-k="' + k + '" data-d="1">▶</button></div>').join('');
function renderAv() {
  drawAvatar($('avC').getContext('2d'), avWork, 300);
  for (const k of AVK) { const e = $('avv_' + k); if (AV_NAMES[k]) e.textContent = AV_NAMES[k][avWork[k]]; else e.innerHTML = '<i style="background:' + AV[k][avWork[k]] + '"></i>'; }
}
function openAvatar(cur, done) { avWork = cleanAvatar(cur); avDone = done; G.state = 'avatar'; show('avatar'); renderAv(); }
$('avRows').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; Snd.click(); const k = b.dataset.k, n = AV[k].length; avWork[k] = (avWork[k] + Number(b.dataset.d) + n) % n; renderAv(); });
click('avRand', () => { avWork = randomAvatar(); renderAv(); });
click('avOk', () => avDone(avWork));
click('acAvEdit', () => openAvatar(pendingAv, (a) => { pendingAv = a; G.state = 'account'; show('account'); renderAccount(); }));
click('acAvEdit2', () => openAvatar(online.player.avatar, async (a) => {
  G.state = 'account'; show('account');
  try { await setAvatar(a); $('acErr2').textContent = 'الصورة اتغيرت ✓'; } catch (e) { $('acErr2').textContent = errText(e); }
  renderAccount(); renderAccountBits();
}));

// ranking: every player's name and picture
async function openRanks() {
  G.state = 'ranks'; quiet(); show('ranks');
  const list = $('rkList'), txt = $('rkTxt'); list.innerHTML = '';
  if (!online.on) { txt.textContent = 'الترتيب محتاج الحسابات الأونلاين تبقى متوصلة بالسيرفر.'; return; }
  txt.textContent = 'بيحمّل…';
  try {
    const L = await topPlayers(50);
    txt.textContent = L.length ? 'أكتر اللاعبين كسبوا فلوس' : 'لسه مفيش لاعبين، كن الأول!';
    L.forEach((p, i) => {
      const row = document.createElement('div'); row.className = 'rk' + (online.user && p.uid === online.user.uid ? ' me' : '');
      const n = document.createElement('b'); n.textContent = String(i + 1);
      const c = document.createElement('canvas'); c.width = c.height = 92; drawAvatar(c.getContext('2d'), p.avatar, 92);
      const d = document.createElement('div'), st = document.createElement('strong'), sm = document.createElement('small');
      st.textContent = String(p.name || '').slice(0, 16);
      sm.textContent = 'مستوى ' + ((p.avatar && Number(p.avatar.lv)) || 1) + ' · كسب ' + fmt(Number(p.earned) || 0) + ' · سرقات ' + (Number(p.heists) || 0) + (p.base ? ' · مقر مستوى ' + Number(p.base) : '');
      d.append(st, sm); row.append(n, c, d); list.append(row);
    });
  } catch (e) { txt.textContent = errText(e); }
}
click('mRank', () => openRanks());
click('rkBack', () => openMenu());

// ---------------------------------------------------------------- levels, missions, store
PH.onLevel = (lv, cash) => { toast('مستوى جديد ' + lv + '! +' + fmt(cash) + ' و +10 ◆', 'money'); Snd.cash(); Snd.coin(); };
PH.onMission = (t) => { setTimeout(() => toast('خلصت مهمة: ' + t + ' · استلم جايزتك', 'good'), 900); Snd.coin(); };
let misBack = 'menu', stBack = 'menu', stTab = 'wear';
const backTo = (w) => (w === 'pause' ? openPause() : w === 'play' ? startPlay() : openMenu());
const rewardTxt = (m) => [m.xp ? '+' + m.xp + ' XP' : '', m.cash ? fmt(m.cash) : '', m.gems ? '◆ ' + m.gems : ''].filter(Boolean).join(' · ');
function openMissions(from) { misBack = from; G.state = 'missions'; quiet(); show('missions'); renderMissions(); }
function mRow(m, cur, max, state, key) {
  const pct = Math.min(100, (cur / max) * 100), b = state === 'go' ? '<button class="go" data-c="' + key + '">استلم</button>' : state === 'got' ? '<button disabled>تم ✓</button>' : '<button disabled style="direction:ltr">' + (max > 1 ? fmtN(cur) + '/' + fmtN(max) : '—') + '</button>';
  return '<div class="mrow ' + (state === 'go' ? 'done' : state === 'got' ? 'got' : '') + '"><b>' + m.t + '</b>' + b + '<small>' + rewardTxt(m) + '</small><div class="pb"><i style="width:' + pct + '%"></i></div></div>';
}
const fmtN = (n) => (n >= 1000 ? (n >= 1e6 ? (n / 1e6).toFixed(n % 1e6 ? 1 : 0) + 'M' : Math.round(n / 1000) + 'k') : String(n));
function renderMissions() {
  const P = pg(), need = xpNeed(P.lv);
  $('msLv').textContent = 'مستوى ' + P.lv;
  $('msXpI').style.width = (P.lv >= MAX_LV ? 100 : (P.xp / need) * 100) + '%';
  $('msXpT').textContent = P.lv >= MAX_LV ? 'أعلى مستوى' : fmtN(P.xp) + ' / ' + fmtN(need) + ' XP';
  $('msBoost').textContent = boostOn() ? 'XP مضاعف شغال لحد ' + new Date(P.boost).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }) : '';
  const m = mainCur();
  $('msMain').innerHTML = m ? mRow(m, m.st ? countOf(m, P.cnt) : countOf(m, P.cnt), m.st ? 1 : m.n, progOf(m, P.cnt) >= 1 ? 'go' : '', 'main') + '<p class="hint">مهمة ' + (P.main + 1) + ' من ' + MAIN.length + '</p>' : '<p>خلصت كل المهمات الأساسية! استنى مهمات جديدة في التحديث الجاي.</p>';
  const d = daily(), L = dailyList();
  $('msDaily').innerHTML = L.map((x) => mRow(x, countOf(x, d.c), x.n, d.got.includes(x.id) ? 'got' : progOf(x, d.c) >= 1 ? 'go' : '', x.id)).join('') +
    mRow(DAILY_ALL, L.filter((x) => d.got.includes(x.id)).length, 3, d.got.includes('all') ? 'got' : L.every((x) => d.got.includes(x.id)) ? 'go' : '', 'all');
  const nx = new Date(); nx.setHours(24, 0, 0, 0); const h = Math.max(0, Math.floor((nx - Date.now()) / 3600000)), mi = Math.floor(((nx - Date.now()) % 3600000) / 60000);
  $('msReset').textContent = '(بتتجدد بعد ' + h + ' ساعة و ' + mi + ' دقيقة)';
}
$('missions').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-c]'); if (!b) return;
  const got = b.dataset.c === 'main' ? claimMain() : claimDaily(b.dataset.c);
  if (got) { persist(); Snd.cash(); toast('استلمت: ' + rewardTxt(got), 'money'); flushCloud(true); }
  renderMissions();
});
click('msBack', () => backTo(misBack));
click('mMis', () => openMissions('menu'));
click('pMis', () => openMissions('pause'));

// store
function openStore(from) { stBack = from; G.state = 'store'; quiet(); show('store'); renderStore(); }
function drawFit(c, f) {
  const g = c.getContext('2d'), o = Object.assign({ skin: '#b07a52' }, f.o), W = c.width, k = W / 46;
  g.clearRect(0, 0, W, c.height); g.save(); g.scale(k, k); g.lineJoin = 'round';
  const box = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); g.strokeStyle = '#15121f'; g.lineWidth = 1.5; g.strokeRect(x, y, w, h); };
  box(14, 48, 8, 18, o.pants); box(24, 48, 8, 18, o.pants);
  box(12, 64, 10, 5, o.shoes); box(24, 64, 10, 5, o.shoes);
  const top = o.jacket || o.shirt;
  box(4, 24, 7, o.shortSleeve ? 10 : 22, o.shortSleeve ? o.shirt : top); box(35, 24, 7, o.shortSleeve ? 10 : 22, o.shortSleeve ? o.shirt : top);
  if (o.shortSleeve) { box(5, 34, 5, 12, o.skin); box(36, 34, 5, 12, o.skin); }
  box(11, 22, 24, 28, top);
  if (o.jacket) { g.fillStyle = o.shirt; g.fillRect(20, 23, 6, 26); }
  if (o.belt) { g.fillStyle = o.belt; g.fillRect(11, 46, 24, 3); }
  if (o.necklace) { g.strokeStyle = o.necklace; g.lineWidth = 1.5; g.beginPath(); g.arc(23, 24, 6, 0.2, Math.PI - 0.2); g.stroke(); }
  if (o.logo) { g.fillStyle = o.logo; g.font = '900 8px Tahoma'; g.textAlign = 'center'; g.fillText('★', 23, 38); }
  g.beginPath(); g.arc(23, 12, 9, 0, Math.PI * 2); g.fillStyle = o.skin; g.fill(); g.strokeStyle = '#15121f'; g.lineWidth = 1.5; g.stroke();
  if (o.cap) { g.fillStyle = o.cap; g.beginPath(); g.arc(23, 10, 9, Math.PI, 0); g.fill(); g.stroke(); g.fillRect(23, 8, 12, 2.5); }
  else { g.fillStyle = '#1b130d'; g.beginPath(); g.arc(23, 9, 8.5, Math.PI, 0); g.fill(); }
  g.restore();
}
function useSkin(id) { pg().skin = id; const p = G.player; if (p) for (const g of Object.values(p.guns)) applySkin(g, id); }
function renderStore() {
  const P = pg(), s = S();
  $('stCash').textContent = fmt(s.cash); $('stGems').textContent = '◆ ' + P.gems;
  for (const b of $('stTabs').children) b.classList.toggle('on', b.dataset.t === stTab);
  const L = $('stList'); L.innerHTML = '';
  const row = (icon, name, desc, btn, dis, data, on) => {
    const r = document.createElement('div'); r.className = 'srow' + (on ? ' on' : '');
    const d = document.createElement('div'), bb = document.createElement('b'), sm = document.createElement('small');
    bb.textContent = name; sm.textContent = desc; d.append(bb, sm);
    const bt = document.createElement('button'); bt.textContent = btn; bt.disabled = !!dis; bt.dataset.a = data; if (on) bt.className = 'alt';
    r.append(icon, d, bt); L.append(r);
  };
  const gi = (t) => { const e = document.createElement('div'); e.className = 'gi'; e.textContent = t; return e; };
  $('passTop').classList.toggle('hidden', stTab !== 'pass');
  if (stTab === 'pass') { renderPass(); return; }
  if (stTab === 'emo') {
    const om = emoteOfMonth();
    $('stHint').textContent = 'الرقصات بتظهر في زرار 😊 تحت. رقصة الشهر (' + om.name + ') بنص التمن لحد آخر الشهر.';
    const own = P.emotes || [];
    for (const E of EMOTES) {
      const have = E.free || own.includes(E.id), c = E.gems ? emotePrice(E) : 0, half = E === om;
      const desc = have ? (E.free ? 'مجانية' : 'بتاعتك') : E.pass ? 'بتيجي من باس الشهر بس' : (half ? 'عرض الشهر: بدل ◆ ' + E.gems : 'السعر ◆ ' + c);
      row(gi(EMO_IC[E.id] || '★'), E.name, desc, have ? 'جرّبها' : E.pass ? 'الباس' : '◆ ' + c, !have && (E.pass ? false : P.gems < c), (have ? 'tryE:' : E.pass ? 'toPass:' : 'buyE:') + E.id, half && !have);
      if (half && !have) L.lastElementChild.querySelector('button').classList.remove('alt');
    }
    return;
  }
  if (stTab === 'wear') {
    $('stHint').textContent = 'الشخصية واحدة للكل: الجندي بأحسن حركة. غيّر شكل سلاحك من تبويب الاسكنات.';
    for (const f of OUTFITS.filter((x) => x.id === PLAYER_FIT)) {
      if (f.pass && !P.outfits.includes(f.id)) continue; // pass outfits show up once you own them
      const c = document.createElement('canvas'); c.width = 92; c.height = 140; drawFit(c, f);
      const own = P.outfits.includes(f.id), worn = P.outfit === f.id, lock = P.lv < (f.lv || 1);
      const price = f.gems ? '◆ ' + f.gems : f.cash ? fmt(f.cash) : 'مجاني';
      row(c, f.name, own ? (worn ? 'لابسه دلوقتي' : 'بتاعك') : lock ? 'بيفتح في مستوى ' + f.lv : 'السعر ' + price,
        own ? (worn ? 'لابسه' : 'البس') : lock ? '🔒 Lv ' + f.lv : price, worn || (!own && (lock || (f.gems ? P.gems < f.gems : s.cash < (f.cash || 0)))), (own ? 'wear:' : 'buyF:') + f.id, worn);
    }
  } else if (stTab === 'skin') {
    $('stHint').textContent = 'الاسكن بيتحط على كل أسلحتك مرة واحدة، وصاحبك في الأونلاين بيشوفه.';
    const own = P.skins || ['std'];
    for (const k of SKINS) {
      const have = k.free || own.includes(k.id), on = (P.skin || 'std') === k.id;
      row(skinIcon(k), k.name, (have ? (on ? 'متركّب دلوقتي · ' : 'بتاعك · ') : '') + k.desc, on ? 'متركّب' : have ? 'ركّبه' : '◆ ' + k.gems, on || (!have && P.gems < k.gems), (have ? 'useS:' : 'buyS:') + k.id, on);
    }
  } else if (stTab === 'packs') {
    $('stHint').textContent = 'الباكيجات بتتشتري بالجواهر ◆. الجواهر بتكسبها من المهمات وكل مستوى جديد.';
    for (const k of PACKS) {
      const done = k.once && P.packs.includes(k.id);
      row(gi(k.give.cash ? '$' : k.give.boost ? '×2' : k.give.outfit ? '★' : 'XP'), k.name, k.desc + (k.once ? ' · مرة واحدة' : ''), done ? 'اتشترى' : '◆ ' + k.gems, done || P.gems < k.gems, 'pack:' + k.id);
    }
  } else {
    $('stHint').textContent = 'شحن الجواهر بالفلوس الحقيقية لسه مش متفعّل: محتاج اللعبة تتنزل على جوجل بلاي الأول. لحد كده اكسب الجواهر من المهمات والمستويات.';
    for (const k of GEM_PACKS) row(gi('◆'), k.gems + ' جوهرة', k.tag || '', k.price, false, 'gem:' + k.gems);
  }
}
function renderPass() {
  const P = pass(), t = passTier(), pp = pg(), m = MONTHS[+P.s.slice(5) - 1];
  const inT = t >= PASS_TIERS ? PASS_PTS : P.pts - t * PASS_PTS;
  $('passTop').innerHTML = `<div class="pt1"><div><b>باس شهر ${m}</b><br><small>باقي ${passDaysLeft()} يوم · كل XP بتاخده بيطلّعك في الباس</small></div>`
    + (P.prem ? '<span style="font-weight:900;color:#ffe6a8">المميز ✓</span>' : `<button data-a="ppbuy" ${pp.gems >= PASS_PRICE ? '' : 'disabled'}>افتح المميز ◆ ${PASS_PRICE}</button>`)
    + `</div><div class="ptBar"><i style="width:${(inT / PASS_PTS) * 100}%"></i></div><small>المستوى ${t} / ${PASS_TIERS} · ${t >= PASS_TIERS ? 'خلّصت الباس!' : inT + ' / ' + PASS_PTS + ' للمستوى الجاي'}</small>`;
  $('stHint').textContent = 'المسار المجاني لكل الناس، والمميز فيه لبس ورقصات مش موجودة في المتجر. الباس بيتجدد أول كل شهر.';
  const L = $('stList'); L.innerHTML = '<div class="prow head"><span></span><span>مجاني</span><span>مميز ★</span></div>';
  const cell = (prem, i) => {
    const r = passReward(prem, i), got = (prem ? P.gotP : P.got).includes(i), can = i <= t && !got && (!prem || P.prem);
    const lock = i > t || (prem && !P.prem);
    return `<div class="pcell${prem ? ' prem' : ''}${lock && !got ? ' lock' : ''}"><span>${rewardText(r)}</span>${got ? '<span class="ok">✓ استلمت</span>' : can ? `<button data-a="${prem ? 'pp' : 'pc'}:${i}">استلم</button>` : ''}</div>`;
  };
  let h = '';
  for (let i = 1; i <= PASS_TIERS; i++) h += `<div class="prow${i <= t ? ' reach' : ''}"><em>${i}</em>${cell(false, i)}${cell(true, i)}</div>`;
  L.insertAdjacentHTML('beforeend', h);
}
$('passTop').addEventListener('click', (e) => { const b = e.target.closest('button[data-a]'); if (!b || b.disabled) return; if (buyPassPrem()) { Snd.cash(); toast('فتحت الباس المميز! استلم جوايزك', 'money'); persist(); flushCloud(true); renderStore(); } });
click('pPass', () => { stTab = 'pass'; openStore('pause'); });
$('stTabs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; Snd.click(); stTab = b.dataset.t; renderStore(); });
$('stList').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-a]'); if (!b || b.disabled) return;
  const [a, id] = b.dataset.a.split(':');
  if (a === 'wear') { pg().outfit = id; dressPlayer(id); toast('لبست ' + OUTFITS.find((x) => x.id === id).name, 'good'); }
  if (a === 'buyF') { if (buyOutfit(id)) { pg().outfit = id; dressPlayer(id); Snd.cash(); toast('اشتريت ' + OUTFITS.find((x) => x.id === id).name + ' ولبسته', 'money'); } }
  if (a === 'pack') { const k = PACKS.find((x) => x.id === id); if (buyPack(id)) { Snd.cash(); toast('اشتريت ' + k.name, 'money'); if (k.give.outfit) { pg().outfit = k.give.outfit; dressPlayer(k.give.outfit); } } }
  if (a === 'gem') { toast('الدفع لسه مش متفعّل، قريباً', 'bad'); return; }
  if (a === 'buyS') { if (buySkin(id)) { Snd.cash(); useSkin(id); toast('اشتريت اسكن ' + skinById(id).name + ' وركّبته', 'money'); } }
  if (a === 'useS') { useSkin(id); toast('ركّبت اسكن ' + skinById(id).name, 'good'); }
  if (a === 'buyE') { if (buyEmote(id)) { Snd.cash(); toast('اشتريت رقصة ' + emoteById(id).name + '! لاقيها في زرار 😊', 'money'); } }
  if (a === 'tryE') { backTo(stBack); if (G.state !== 'play') { toast('ادخل اللعبة وجرّبها من زرار 😊'); return; } playEmote(id); return; }
  if (a === 'toPass') { stTab = 'pass'; }
  if (a === 'pc' || a === 'pp') { const r = claimPass(a === 'pp', +id); if (r) { Snd.coin(); toast('استلمت: ' + rewardText(r), 'money'); if (r.outfit) { pg().outfit = r.outfit; dressPlayer(r.outfit); } } }
  Snd.click(); persist(); flushCloud(true); renderStore();
});
click('stBack', () => backTo(stBack));
click('mStore', () => openStore('menu'));
click('pStore', () => openStore('pause'));

let driveM = 0;
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (G.state === 'loading') return;
  G.time += dt;
  const playing = G.state === 'play', p = G.player;
  if (playing || G.state === 'menu' || G.state === 'intro') { updateDayNight(dt); updateCars(dt); updateCivs(dt, playing); updateExtras(dt); updateHeist(dt); updateLife(dt); updateMP(dt); updateShared(dt); updateTeamHud(dt); if (playing) updateExits(dt); idleDealer(dt); updateBuyers(dt); }
  if (playing) {
    for (const t of G.targets) if (t.cd > 0) t.cd = Math.max(0, t.cd - dt);
    G.viol = Math.max(0, (G.viol || 0) - dt * 0.08); if (G.viol < 4) G.violWarn = false;
    // 4 stars and up: every police unit knows where you are
    if (G.wanted >= 4 && !p.hidden) { G.lastKnown.set(p.pos.x, p.pos.z); G.seenT = 0; if (!G.revealed) { G.revealed = true; toast('مكانك مكشوف لكل البوليس!', 'bad'); } }
    else if (G.wanted < 4) G.revealed = false;
    p.hurtT -= dt;
    if (p.downed) { updateDowned(dt); if (G.state !== 'play') return; }
    else if (p.hidden) { p.vel.set(0, 0, 0); }
    else if (p.ride) rideTick(dt); else if (!p.car) updatePlayer(dt); else { p.pos.set(p.car.x, 0, p.car.z); p.yaw = Math.atan2(Math.cos(p.car.h), Math.sin(p.car.h)); p.vel.set(p.car.vx, 0, p.car.vz); }
    updateLights(); updatePosts(dt); checkRedLight(dt);
    if (p.car) { driveM += Math.abs(p.car.fwd) * dt; if (driveM >= 100) { driveM -= 100; pEv('drive', 100); } }
    if (G.area === 'lands') { syncHome(); updateLands(home()); } else updateHQ(dt);
    updateInteract(dt); updatePlayerGun(dt); updateHeal(dt); updateAimHud(dt); updateCops(dt); updateGang(dt);
    // gang HQ business income: per game hour (25 s)
    if (S().base > 0 && BASE[S().base - 1].income) { const s = S(); s.income = Math.min(BASE[s.base - 1].income * 12, s.income + (BASE[s.base - 1].income / 25) * dt); }
    p.regenT = (p.regenT || 0) - dt;
    if (p.regenT <= 0 && p.hp < 100 && !p.downed) p.hp = Math.min(100, p.hp + (G.wanted ? 2 : 6) * dt);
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
      drawMap(dt); drawCrack(dt);
      if (G.waypoint && Math.hypot(G.waypoint.x - p.pos.x, G.waypoint.z - p.pos.z) < 7) { setWaypoint(null); toast('وصلت للعلامة', 'good'); }
      if (wayMark && wayMark.beam.visible) wayMark.beam.material.opacity = 0.3 * near(G.waypoint);
      const o = objective(), key = o.text + (o.at ? 1 : 0); curObj = o;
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
  } else if (G.state === 'base' && (baseMode.startsWith('farm:') || baseMode === 'office')) {
    baseT -= dt; if (baseT <= 0) { baseT = 1; renderBase(); }
  } else if (G.state === 'home' && homeSt && homeSt.k === 'farm') {
    homeT -= dt; if (homeT <= 0) { homeT = 1; renderHome(); }
  } else if (G.state === 'layout') {
    } else if (G.state === 'intro') {
    arrow.visible = false;
    if (!updateIntro(dt, camera)) endIntro();
    const L = G.lights.dir; sun.position.set(camera.position.x + L.x * 90, L.y * 90, camera.position.z + L.z * 90); sun.target.position.set(camera.position.x, 0, camera.position.z);
  } else if (G.state === 'menu') {
    arrow.visible = false;
    menuAng += dt * 0.05;
    camera.position.set(Math.cos(menuAng) * 95, 46, Math.sin(menuAng) * 95); camera.lookAt(0, 6, 0);
    const L = G.lights.dir; sun.position.set(L.x * 90, L.y * 90, L.z * 90); sun.target.position.set(0, 0, 0);
    Snd.listener.x = camera.position.x; Snd.listener.z = camera.position.z;
  }
  updateCity(camera);
  updateFX(dt);
  toonT -= dt; if (toonT <= 0) { toonT = 0.5; toonify(scene); }
  const pulse = 0.18 + Math.sin(G.time * 3) * 0.06;
  for (const t of G.targets) {
    const avail = t.cd <= 0, locked = t.tt.tools > S().up.tools;
    t.beam.visible = avail && !locked; t.beam.material.opacity = pulse * near(t);
    t.ring.material.opacity = avail ? (locked ? 0.25 : 0.85) : 0.15;
    if (t.sign) { const v = 0.85 + G.night * 1.4 + (t.alarmed && avail ? (Math.floor(G.time * 8) % 2) * 0.8 : 0); t.sign.material.color.setScalar(v); }
    const dark = isSilent(t);
    if (t.sign && dark) t.sign.material.color.setScalar(0.12);
    if (t.room) t.room.lamp.color.setHex(dark ? 0x2a2620 : 0xfff4dc);
    t.front.material.emissiveIntensity = dark ? 0.02 : t.alarmed && avail ? (Math.floor(G.time * 8) % 2 ? 2 : 0.1) : 0.25 + G.night * 0.45;
  }
  for (const q of [G.safehouse, G.fence, G.market, G.hq]) q.beam.material.opacity = (pulse + 0.05) * near(q);
  // floating pictograms over places
  for (const sp of signs) {
    if (sp.buyer !== undefined) { const b = G.buyers[sp.buyer]; sp.q = b ? b : { x: 0, z: 0, leaving: 1 }; if (b) sp.s.position.set(b.x, sp.y, b.z); }
    const q = sp.q, d = Math.hypot(q.x - camera.position.x, q.z - camera.position.z);
    let vis = d < sp.range;
    if (q.tt) vis = vis && q.cd <= 0;
    if (sp.buyer !== undefined) vis = vis && sellable() > 0 && q.leaving <= 0;
    sp.s.visible = vis && G.state === 'play';
    if (vis) { sp.s.position.y = sp.y + Math.sin(G.time * 2 + q.x) * 0.15; sp.s.material.opacity = clamp((d - 4) / 6, 0, 1); }
  }
  if (S().hq) composer.render(); else renderer.render(scene, camera);
}

// ---------------------------------------------------------------- boot
// a close button (X, top right) on every menu card: it does what the menu's own back button does
const CLOSE_BY = { help: 'hBack', pause: 'pResume', settings: 'setBack', profiles: 'prBack', account: 'acBack', avatar: 'avOk', ranks: 'rkBack', missions: 'msBack', store: 'stBack', shop: 'sBack', market: 'mkBack', base: 'bsBack', confirm: 'cNo' };
function addCloseButtons() {
  for (const [ov, back] of Object.entries(CLOSE_BY)) {
    const card = document.querySelector('#' + ov + ' .card'); if (!card) continue;
    const x = document.createElement('button'); x.className = 'xbtn'; x.dataset.ic = 'close'; x.setAttribute('aria-label', 'قفل');
    x.addEventListener('click', () => $(back).click());
    card.prepend(x);
  }
}
installIcons(); addCloseButtons();

async function boot() {
  const bar = $('loadBar'), step = (v) => { bar.style.width = v + '%'; return new Promise((r) => setTimeout(r, 20)); };
  try { await Promise.race([Promise.all([document.fonts.load('900 54px Cairo', 'كشك'), document.fonts.load('900 54px Cairo', 'ATM')]), new Promise((r) => setTimeout(r, 2500))]); } catch (e) { /* ignore */ }
  await step(10);
  await Promise.all([loadKit(), loadChars(), loadProps()]); await step(20);
  buildWorld(scene, renderer); buildLands(scene); await step(55);
  for (const q of [G.safehouse, G.fence, G.market, G.hq]) Object.assign(q, marker(scene, q.x, q.z, q.color));
  Object.assign(G.stash, marker(scene, G.stash.x, G.stash.z, G.stash.color, 0.6)); G.stash.beam.visible = false;
  Object.assign(G.office, marker(scene, G.office.x, G.office.z, G.office.color, 0.6)); G.office.beam.visible = false;
  spawnOfficeNPC();
  for (const k of Object.keys(DRUGS)) for (const q of [G.farms[k].a, G.farms[k].b]) Object.assign(q, marker(scene, q.x, q.z, q.color, 0.7));
  G.garageQ = { x: G.garage.px, z: G.garage.pz };
  buildCheckpoints(scene, () => makeCarModel('police', '#f3f3f3'));
  buildNav(); await step(70);
  const uni = unifyChar(); if (uni) { persist(); setTimeout(() => toast('الشخصية بقت الجندي للكل — رجعنالك تمن اللبس: ' + [uni.gems ? '◆ ' + uni.gems : '', uni.cash ? fmt(uni.cash) : ''].filter(Boolean).join(' + '), 'money'), 4000); }
  makePlayer(); spawnCivs(32); setupHeist(); setupLife(); spawnDogs(7); spawnPickups(7, 7); spawnDealer(); setupCarLights(scene); setupFX(scene); spawnCars(); await step(85);
  respawn(); syncGang(); syncGuards(); spawnBuyers(); makeSigns();
  respawn();
  applyQuality(); applyLayout();
  initOnline(onUser);
  toonify(scene);
  renderer.compile(scene, camera);
  await step(100);
  openMenu();
}
frame();
boot().catch((e) => { $('loadTxt').textContent = 'حصلت مشكلة: ' + e.message; console.error(e); });

// hooks for automated tests
window.__game = { updCam: (dt) => updateCamera(dt), skin: (id) => useSkin(id), G, dress: (id) => { pg().outfit = id; dressPlayer(id); }, life: lifeDebug, mp: { mpFriend, isGuest, shared, MP, mpMate, mpTalking, mpReviveTick, mpChat, mpPing, mpMic, mpWhere }, setPlayerDown: () => playerDown(), finishRob, startAlarm, hurtCopT: hurtCop,  updateLife, startPlay, setWanted: (n) => setWanted(n, "test"), enterCar, exitCar, syncGang, damage: (d) => damagePlayer(d, "gun"), hurtMember, respawn, openBase, ensureMyCar, syncGuards, openBigMap, setWaypoint, openSettings, openLayout, openProfiles, openAccount, openRanks, online, openMissions, openStore, pg, applyLayout, three: { renderer, scene, camera }, animH: animHuman, spawnCopT: spawnCop, cam: (y, pt) => { camYaw = y; if (pt !== undefined) camPitch = pt; } };
