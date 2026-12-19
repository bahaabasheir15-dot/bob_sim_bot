// 3D dice roll for Ludo: a real rounded die tumbles over the board and lands on the rolled value,
// then a lion leaps out of it with a roar (packed alpha video ui/dice/roar.mp4).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { webglOk } from './games/shayeb3d.js';
import { alphaVideo } from './vidgift.js';
import { P } from './econ.js';
import { initLuxuryScene } from './LuxuryDesignEngine.js';

// body colour, edge/pip colour, pip glow, metal
const SKINS = {
  '': ['#f6f1e4', '#151515', 0, 0.05], classic: ['#f6f1e4', '#151515', 0, 0.05],
  gold: ['#f2c14e', '#7a3fe0', 1, 0.9], ruby: ['#8e0c1f', '#ffd36b', 0, 0.3],
  neon: ['#0d0a24', '#3dfff0', 1, 0.2], night: ['#141a4a', '#ffd36b', 1, 0.25], vip: ['#121212', '#f2c14e', 0, 0.6],
  lion: ['#e8b448', '#7a0d12', 0, 0.85, 'lion'], tiger: ['#dfe8f5', '#1a6dff', 1, 0.75, 'tiger'], falcon: ['#8a5a2b', '#ffd36b', 0, 0.8, 'falcon'],
  icedragon: ['#9fd4ff', '#ffffff', 1, 0.35, 'icedragon'], phoenix: ['#d2471b', '#ffe27a', 1, 0.6, 'phoenix'],
  pegasus: ['#f5f1ea', '#d4a017', 0, 0.45, 'pegasus'], pharaoh: ['#1b3d8f', '#f2c14e', 0, 0.7, 'pharaoh'],
  // full reveal videos (their own light ball, animal and vortex): the 6th value is 1
  eagle: ['#d4a73a', '#151515', 0, 0.9, 'eagle', 1], panther: ['#1a1622', '#a46bff', 1, 0.5, 'panther', 1], wolf: ['#d5dde8', '#2f6dff', 1, 0.7, 'wolf', 1],
  cobra: ['#2e6b40', '#30d27a', 1, 0.4, 'cobra', 1], stallion: ['#141414', '#e8b448', 0, 0.6, 'stallion', 1], firedragon: ['#2b2422', '#ff5a1f', 1, 0.3, 'firedragon', 1],
  shark: ['#134a78', '#f6f6f6', 0, 0.4, 'shark', 1], scorpion: ['#c9a35c', '#1d4fb8', 0, 0.6, 'scorpion', 1], bull: ['#6e4a33', '#c0142c', 0, 0.7, 'bull', 1],
  elephant: ['#ece6dc', '#b0654a', 0, 0.3, 'elephant', 1],
};
// premium dice: an emblem on the faces and an animal that leaps out with a roar when the die lands
for (const k in SKINS) SKINS[k].id = k;
const EXTRA = { cobra: { edge: '#e8b448' }, stallion: { edge: '#e8b448' }, elephant: { edge: '#d8b25a' }, vip: { edge: '#e8b448' }, night: { stars: 1 }, ruby: { edge: '#c9a04a' }, neon: { edge: '#b44dff' }, gold: { gem: 1 } };
const EMB = {}, FX = Object.fromEntries(Object.entries(SKINS).filter(([, v]) => v[4]).map(([k, v]) => [k, `ui/dice/${v[4]}.mp4`]));
function emblem(id) { if (!EMB[id]) { const im = new Image(); im.src = `ui/dice/${id}_face.webp`; EMB[id] = im; } return EMB[id]; }
export function preloadDice(skin) { const sk = SKINS[skin]; if (sk && sk[4]) emblem(sk[4]); }
const PIPS = { 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]], 5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]] };

function faceTex(n, sk) {
  const [body, pip, glow] = sk, c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  const gr = g.createRadialGradient(128, 110, 20, 128, 128, 190); gr.addColorStop(0, body); gr.addColorStop(1, shade(body, -0.25)); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const ex = EXTRA[sk.id] || {};
  if (ex.stars) { let seed = n * 97; const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280); g.fillStyle = 'rgba(255,240,200,.75)'; for (let k = 0; k < 26; k++) { g.beginPath(); g.arc(rnd() * 256, rnd() * 256, 0.6 + rnd() * 1.6, 0, Math.PI * 2); g.fill(); } }
  if (ex.edge) { g.strokeStyle = ex.edge; g.lineWidth = 10; g.shadowColor = ex.edge; g.shadowBlur = 8; g.strokeRect(16, 16, 224, 224); g.lineWidth = 2; g.strokeRect(30, 30, 196, 196); g.shadowBlur = 0; }
  const em = sk[4] && emblem(sk[4]);
  if (em && em.complete && em.naturalWidth) {
    if (n === 1) { g.save(); g.shadowColor = 'rgba(80,30,0,.6)'; g.shadowBlur = 14; g.drawImage(em, 22, 22, 212, 212); g.restore(); const ri = g.createRadialGradient(128, 128, 96, 128, 128, 128); ri.addColorStop(0, 'rgba(0,0,0,0)'); ri.addColorStop(1, 'rgba(90,40,0,.45)'); g.fillStyle = ri; g.fillRect(0, 0, 256, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
    g.globalAlpha = 0.22; g.drawImage(em, 28, 28, 200, 200); g.globalAlpha = 1;
  }
  for (const [x, y] of PIPS[n]) {
    const px = 64 + x * 64, py = 64 + y * 64, r = n === 1 ? 30 : 22;
    if (glow) { g.shadowColor = pip; g.shadowBlur = 18; }
    const pg = g.createRadialGradient(px - 6, py - 6, 2, px, py, r); pg.addColorStop(0, shade(pip, 0.35)); pg.addColorStop(1, pip);
    g.fillStyle = pg; g.beginPath(); g.arc(px, py, r, 0, Math.PI * 2); g.fill(); g.shadowBlur = 0;
    g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 3; g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function shade(hex, k) { const n = parseInt(hex.slice(1), 16); const f = (v) => Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; }

// box face order: +x,-x,+y,-y,+z,-z  -> values (opposite faces sum to 7)
const FACE_VAL = [3, 4, 2, 5, 1, 6];
const FACE_N = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

let busy = null;
// host: element to cover (the board). value 1..6. skin: dice skin id. onLand: called when the die stops.
export function rollDice3D(host, value, skin, onLand) {
  if (busy) busy();
  if (!host || !webglOk()) { if (onLand) onLand(); return; }
  const sk = SKINS[skin] || SKINS[''];
  const wrap = document.createElement('div'); wrap.className = 'd3roll';
  const cv = document.createElement('canvas'); wrap.appendChild(cv); host.appendChild(wrap);
  const W = host.clientWidth || 300, H = host.clientHeight || 300, dpr = Math.min(2, window.devicePixelRatio || 1);
  let r;
  try { r = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true }); } catch (e) { wrap.remove(); if (onLand) onLand(); return; }
  r.setPixelRatio(dpr); r.setSize(W, H, false); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, W / H, 0.1, 50);
  cam.position.set(0, 7, 6.2); cam.lookAt(0, 0, 0);
  initLuxuryScene(r, scene); r.shadowMap.enabled = false;
  const mats = FACE_VAL.map((v) => new THREE.MeshStandardMaterial({ map: faceTex(v, sk), metalness: sk[3], roughness: 0.28 }));
  const geo = new RoundedBoxGeometry(1.4, 1.4, 1.4, 6, 0.2), die = new THREE.Mesh(geo, mats); scene.add(die);
  // soft shadow under the die
  const sc = document.createElement('canvas'); sc.width = sc.height = 64; const sg = sc.getContext('2d'); const rg = sg.createRadialGradient(32, 32, 2, 32, 32, 32); rg.addColorStop(0, 'rgba(0,0,0,.55)'); rg.addColorStop(1, 'rgba(0,0,0,0)'); sg.fillStyle = rg; sg.fillRect(0, 0, 64, 64);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false })); shadow.rotation.x = -Math.PI / 2; shadow.position.y = -0.72; scene.add(shadow);

  // final orientation: the face showing `value` points at the camera (slightly up toward it), with a random twist
  const fi = FACE_VAL.indexOf(value), n = new THREE.Vector3(...FACE_N[fi]);
  const toCam = cam.position.clone().normalize().lerp(new THREE.Vector3(0, 1, 0), 0.35).normalize();
  const qf = new THREE.Quaternion().setFromUnitVectors(n, toCam);
  qf.premultiply(new THREE.Quaternion().setFromAxisAngle(toCam, (Math.random() - 0.5) * 0.6));
  const axis = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(), spin = Math.PI * (9 + Math.random() * 3);
  const sx = (Math.random() < 0.5 ? -1 : 1) * (1.8 + Math.random() * 0.8), sz = -1.4; // comes rolling in from the side
  const DS = 0.62; die.scale.setScalar(DS); shadow.scale.setScalar(DS); shadow.position.y = -0.72 * DS; // smaller die
  // the die's size on screen, so the light and the animal are sized from it
  const dpx = (() => { const a = new THREE.Vector3(-0.75 * DS, 0, 0).project(cam), b2 = new THREE.Vector3(0.75 * DS, 0, 0).project(cam); return Math.abs(b2.x - a.x) * W / 2; })();
  wrap.style.setProperty('--ds', `${Math.max(30, dpx)}px`);
  // timeline (like the reference): spin in place ~1s -> land -> X flash -> the die turns into a ball of light -> the animal grows out of it, holds, shrinks back in -> the die shows the number
  const T = 1900, t0 = performance.now(); let raf = 0, done = false, landed = false, vid = null, fade = 1;
  const end = () => { if (done) return; done = true; if (!landed) { landed = true; if (onLand) onLand(); } cancelAnimationFrame(raf); busy = null; if (vid) vid.stop(); if (scene.environment) scene.environment.dispose(); r.dispose(); geo.dispose(); mats.forEach((m) => { m.map.dispose(); m.dispose(); }); wrap.remove(); };
  busy = end;
  const ease = (x) => 1 - Math.pow(1 - x, 3);
  const fx = (cls) => { const d = document.createElement('i'); d.className = cls; wrap.appendChild(d); return d; };
  const frame = (now) => {
    if (done) return; if (!wrap.isConnected) { end(); return; }
    const t = Math.min(1, (now - t0) / T), e = ease(t);
    // drops in, spins in place, one small bounce
    // thrown in from the side: two bounces on the board, then it rolls to the centre and stops
    const h = t < 0.4 ? 1.8 * (1 - t / 0.4) ** 2 : t < 0.68 ? 0.55 * Math.sin(Math.PI * (t - 0.4) / 0.28) : t < 0.86 ? 0.16 * Math.sin(Math.PI * (t - 0.68) / 0.18) : 0;
    die.position.set(sx * (1 - e), h, sz * (1 - e));
    die.quaternion.copy(qf).multiply(new THREE.Quaternion().setFromAxisAngle(axis, spin * (1 - e)));
    shadow.position.x = die.position.x; shadow.position.z = die.position.z; shadow.material.opacity = 1 - Math.min(0.7, h / 1.8);
    cv.style.opacity = fade;
    r.render(scene, cam);
    if (t >= 1 && !landed) { landed = true; if (onLand) onLand(); show(); }
    raf = requestAnimationFrame(frame);
  };
  const A = (el, kf, ms, delay = 0, easing = 'ease-out') => el.animate(kf, { duration: ms, delay, easing, fill: 'both' });
  const show = () => {
    const fl = fx('d3flash'); A(fl, [{ transform: 'translate(-50%,-50%) scale(.3) rotate(0deg)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(1.5) rotate(25deg)', opacity: 0 }], 420);
    if (!FX[skin]) { setTimeout(end, 700); return; }
    if (sk[5]) { // the video carries its own light ball, animal and vortex: the die melts away while it plays, then comes back
      const ft = performance.now(); let back = 0;
      const fd = () => { if (done) return; const k = performance.now() - ft; fade = back ? Math.min(1, (performance.now() - back) / 350) : Math.max(0, 1 - k / 300); requestAnimationFrame(fd); }; fd();
      const lc = document.createElement('canvas'); lc.className = 'd3lion full'; lc.width = 512; lc.height = 288; wrap.appendChild(lc);
      const vv = alphaVideo(lc, FX[skin], () => { back = performance.now(); setTimeout(end, 600); });
      if (!vv) { back = performance.now(); setTimeout(end, 500); return; }
      vid = vv; if (P.sound === false) vv.video.muted = true;
      A(lc, [{ opacity: 0 }, { opacity: 1 }], 150);
      setTimeout(end, 8000);
      return;
    }
    const ball = fx('d3ball');
    A(ball, [{ transform: 'translate(-50%,-50%) scale(.2)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: 0.12 }, { transform: 'translate(-50%,-50%) scale(1.25)', opacity: 1, offset: 0.2 }, { transform: 'translate(-50%,-50%) scale(1.1)', opacity: 0.75, offset: 0.85 }, { transform: 'translate(-50%,-50%) scale(.3)', opacity: 0 }], 3300, 150);
    // the die melts into the light, comes back at the end
    const ft = performance.now(); const fd = () => { if (done) return; const k = performance.now() - ft; fade = k < 500 ? 1 - 0.85 * (k / 500) : k < 2900 ? 0.15 : Math.min(1, 0.15 + 0.85 * ((k - 2900) / 400)); if (k < 3400) requestAnimationFrame(fd); }; fd();
    setTimeout(() => {
      if (done) return;
      const lc = document.createElement('canvas'); lc.className = 'd3lion'; lc.width = 512; lc.height = 288; wrap.appendChild(lc);
      const vv = alphaVideo(lc, FX[skin], () => {}); if (!vv) return;
      vid = vv; if (P.sound === false) vv.video.muted = true;
      A(lc, [{ transform: 'translate(-50%,-50%) scale(.1)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1.08)', opacity: 1, offset: 0.17 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: 0.24 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: 0.78 }, { transform: 'translate(-50%,-50%) scale(.1)', opacity: 0 }], 2600, 0, 'ease-in-out');
    }, 420);
    setTimeout(end, 4000);
  };
  raf = requestAnimationFrame(frame);
  setTimeout(end, 7000); // never stay longer than this
}

// a still picture of a die (top face = v) for the small dice pictures
export function diceStill(skin, v, size = 320) {
  const sk = SKINS[skin] || SKINS[''], cv = document.createElement('canvas');
  const r = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, preserveDrawingBuffer: true }); r.setSize(size, size, false); r.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50); cam.position.set(0, 4.2, 3.6); cam.lookAt(0, 0, 0);
  initLuxuryScene(r, scene); r.shadowMap.enabled = false;
  const die = new THREE.Mesh(new RoundedBoxGeometry(1.4, 1.4, 1.4, 6, 0.2), FACE_VAL.map((x) => new THREE.MeshStandardMaterial({ map: faceTex(x, sk), metalness: sk[3], roughness: 0.28 }))); scene.add(die);
  const n = new THREE.Vector3(...FACE_N[FACE_VAL.indexOf(v)]); die.quaternion.setFromUnitVectors(n, new THREE.Vector3(0, 1, 0));
  // turn it so two side faces show (three-quarter view)
  die.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 4));
  r.render(scene, cam); const url = cv.toDataURL('image/png'); r.dispose(); return url;
}
