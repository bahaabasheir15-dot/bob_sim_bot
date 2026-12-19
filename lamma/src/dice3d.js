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
  '': ['#fbf7ee', '#c3121e', 0, 0.1], classic: ['#fbf7ee', '#c3121e', 0, 0.1],
  gold: ['#f2c14e', '#5a2a00', 0, 0.9], ruby: ['#c3123a', '#ffffff', 0, 0.35],
  neon: ['#16103a', '#3dfff0', 1, 0.2], night: ['#1d1650', '#ffc83d', 1, 0.3], vip: ['#7a5cff', '#ffe07a', 1, 0.5],
};
const PIPS = { 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]], 5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]] };

function faceTex(n, sk) {
  const [body, pip, glow] = sk, c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  const gr = g.createRadialGradient(128, 110, 20, 128, 128, 190); gr.addColorStop(0, body); gr.addColorStop(1, shade(body, -0.25)); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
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
  const axis = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(), spin = Math.PI * (5 + Math.random() * 2);
  const sx = (Math.random() < 0.5 ? -1 : 1) * (1.6 + Math.random()), sz = -1.2;
  const T = 1150, t0 = performance.now(); let raf = 0, done = false, landed = false, vid = null;
  const end = () => { if (done) return; done = true; if (!landed) { landed = true; if (onLand) onLand(); } cancelAnimationFrame(raf); busy = null; if (vid) vid.stop(); if (scene.environment) scene.environment.dispose(); r.dispose(); geo.dispose(); mats.forEach((m) => { m.map.dispose(); m.dispose(); }); wrap.remove(); };
  busy = end;
  const ease = (x) => 1 - Math.pow(1 - x, 3);
  const frame = (now) => {
    if (done) return; if (!wrap.isConnected) { end(); return; }
    const t = Math.min(1, (now - t0) / T), e = ease(t);
    // two bounces on the way in
    const h = t < 0.45 ? 3.2 * (1 - t / 0.45) ** 2 : t < 0.75 ? 0.9 * Math.sin(Math.PI * (t - 0.45) / 0.3) : t < 0.92 ? 0.25 * Math.sin(Math.PI * (t - 0.75) / 0.17) : 0;
    die.position.set(sx * (1 - e), h, sz * (1 - e));
    die.quaternion.copy(qf).multiply(new THREE.Quaternion().setFromAxisAngle(axis, spin * (1 - e)));
    shadow.position.x = die.position.x; shadow.position.z = die.position.z; shadow.material.opacity = 1 - Math.min(0.7, h / 3.2);
    r.render(scene, cam);
    if (t >= 1 && !landed) { landed = true; if (onLand) onLand(); lion(); }
    raf = requestAnimationFrame(frame);
  };
  const lion = () => {
    const lc = document.createElement('canvas'); lc.className = 'd3lion'; lc.width = 512; lc.height = 288; wrap.appendChild(lc);
    const vv = alphaVideo(lc, 'ui/dice/roar.mp4', () => setTimeout(end, 120));
    if (!vv) { setTimeout(end, 700); return; }
    vid = vv; if (P.sound === false) vv.video.muted = true;
    wrap.classList.add('roar');
  };
  raf = requestAnimationFrame(frame);
  setTimeout(end, 6000); // never stay longer than this
}
