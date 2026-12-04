// NILE HEIST (سطو النيل) — original mobile 3D heist game.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// ---------------------------------------------------------------- utils
const $ = (id) => document.getElementById(id);
function mulberry(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const R = mulberry(20261204);
const rr = (a, b) => a + (b - a) * R();
const ri = (a, b) => Math.floor(rr(a, b + 1));
const pick = (a) => a[Math.floor(R() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const fmt = (n) => '$' + Math.round(n).toLocaleString('en-US');
const TAU = Math.PI * 2;
function angLerp(a, b, t) {
  const d = ((((b - a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
  return a + d * t;
}
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// ---------------------------------------------------------------- save
const SAVE_KEY = 'nileheist_v1';
const defSave = () => ({ cash: 0, up: { speed: 0, stamina: 0, bag: 0, tools: 0, contacts: 0 }, stats: { earned: 0, heists: 0, busted: 0, best: 0 }, tut: 0, sound: true, hq: true });
let save = defSave();
try {
  const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
  if (s) { const d = defSave(); save = Object.assign(d, s, { up: Object.assign(d.up, s.up || {}), stats: Object.assign(d.stats, s.stats || {}) }); }
} catch (e) { /* storage unavailable */ }
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* ignore */ } }

const UPG = [
  { id: 'speed', name: 'كوتشي جري', desc: 'سرعة أعلى في المشي والجري', costs: [400, 1200, 3000, 7000] },
  { id: 'stamina', name: 'لياقة', desc: 'نفَس أطول في الجري', costs: [300, 900, 2500, 6000] },
  { id: 'bag', name: 'شنطة أكبر', desc: 'تشيل غنيمة أكتر', costs: [300, 1000, 3000, 8000] },
  { id: 'tools', name: 'عدّة فتح', desc: 'سرقة أسرع. مستوى 1 يفتح المجوهرات، و2 يفتح البنوك', costs: [500, 1500, 4000, 9000] },
  { id: 'contacts', name: 'معارف', desc: 'البوليس بينساك أسرع لما تهرب', costs: [400, 1200, 3500, 8000] },
];
const BAG = [600, 1500, 4000, 10000, 25000];
const TT = {
  kiosk: { name: 'الكشك', sign: 'كشك', color: 0xffc83d, css: '#ffc83d', loot: [120, 200], time: 2.5, stars: 1, cd: 90, tools: 0 },
  atm: { name: 'الصراف', sign: 'ATM', color: 0x39c6ff, css: '#39c6ff', loot: [250, 420], time: 4, stars: 1, cd: 120, tools: 0 },
  jewel: { name: 'محل المجوهرات', sign: 'مجوهرات', color: 0xff5fa2, css: '#ff5fa2', loot: [800, 1300], time: 6, stars: 2, cd: 180, tools: 1 },
  bank: { name: 'البنك', sign: 'بنك', color: 0xb98cff, css: '#b98cff', loot: [2600, 4200], time: 10, stars: 3, cd: 300, tools: 2 },
};

// ---------------------------------------------------------------- audio
const Snd = {
  ac: null, master: null, siren: null,
  init() {
    if (this.ac) { if (this.ac.state === 'suspended') this.ac.resume(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ac = new AC();
      this.master = this.ac.createGain();
      this.master.gain.value = save.sound ? 0.6 : 0;
      this.master.connect(this.ac.destination);
      const o = this.ac.createOscillator(); o.type = 'square'; o.frequency.value = 740;
      const lfo = this.ac.createOscillator(); lfo.type = 'triangle'; lfo.frequency.value = 1.4;
      const lg = this.ac.createGain(); lg.gain.value = 170; lfo.connect(lg); lg.connect(o.frequency);
      const f = this.ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400;
      const g = this.ac.createGain(); g.gain.value = 0;
      o.connect(f); f.connect(g); g.connect(this.master); o.start(); lfo.start();
      this.siren = g;
    } catch (e) { this.ac = null; }
  },
  tone(f, d, type = 'sine', v = 0.2, f2 = null, delay = 0) {
    if (!this.ac) return;
    const t = this.ac.currentTime + delay;
    const o = this.ac.createOscillator(), g = this.ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + d + 0.05);
  },
  coin() { this.tone(988, 0.1, 'square', 0.1); this.tone(1319, 0.25, 'square', 0.1, null, 0.09); },
  cash() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.2, 'triangle', 0.16, null, i * 0.08)); },
  click() { this.tone(660, 0.05, 'triangle', 0.12); },
  alarm() { this.tone(1500, 0.1, 'square', 0.06); },
  bust() { this.tone(420, 0.7, 'sawtooth', 0.18, 90); },
  honk() { this.tone(392, 0.25, 'square', 0.07); this.tone(330, 0.25, 'square', 0.05); },
  alert() { this.tone(880, 0.12, 'sine', 0.15); this.tone(660, 0.18, 'sine', 0.12, null, 0.12); },
  setSiren(v) { if (this.siren) this.siren.gain.setTargetAtTime(v, this.ac.currentTime, 0.25); },
  setOn(on) { if (this.master) this.master.gain.value = on ? 0.6 : 0; },
};

// ---------------------------------------------------------------- renderer / scene
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: (window.devicePixelRatio || 1) < 2, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
function applyQuality() {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, save.hq ? 1.75 : 1));
  renderer.shadowMap.enabled = save.hq;
  sun.castShadow = save.hq;
  scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
  onResize();
}
const scene = new THREE.Scene();
const FOG = 0xe9a47c;
scene.fog = new THREE.Fog(FOG, 70, 300);
const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 1200);

const hemi = new THREE.HemisphereLight(0xffd6b0, 0x4b3f63, 1.15);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffb27a, 2.6);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
const sc = sun.shadow.camera; sc.left = -45; sc.right = 45; sc.top = 45; sc.bottom = -45; sc.near = 1; sc.far = 220;
sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.04;
scene.add(sun); scene.add(sun.target);
const SUN_OFF = new THREE.Vector3(-70, 55, -25);

// sky dome
{
  const g = new THREE.SphereGeometry(900, 32, 16);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { sunDir: { value: SUN_OFF.clone().normalize() } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: `varying vec3 vP; uniform vec3 sunDir;
      void main(){ float h = vP.y;
        vec3 top = vec3(0.13,0.13,0.33); vec3 mid = vec3(0.93,0.52,0.38); vec3 low = vec3(0.98,0.80,0.55);
        vec3 c = mix(low, mid, smoothstep(-0.02,0.12,h)); c = mix(c, top, smoothstep(0.1,0.6,h));
        float s = max(dot(vP, normalize(sunDir*vec3(1.0,0.25,1.0))),0.0);
        c += vec3(1.0,0.6,0.3)*pow(s,24.0)*0.9 + vec3(1.0,0.9,0.7)*pow(s,900.0)*2.0;
        gl_FragColor = vec4(c,1.0); }`,
  });
  scene.add(new THREE.Mesh(g, m));
}

// ---------------------------------------------------------------- materials / textures
const matCache = new Map();
function mat(color, opts) {
  const k = color + (opts ? JSON.stringify(opts) : '');
  if (!matCache.has(k)) matCache.set(k, new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.85 }, opts || {})));
  return matCache.get(k);
}
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
const winMap = canvasTex(256, 256, (g) => {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const x = i * 64, y = j * 64;
    g.fillStyle = '#ddd5c6'; g.fillRect(x, y + 58, 64, 6);
    g.fillStyle = '#463f3a'; g.fillRect(x + 13, y + 11, 38, 40);
    g.fillStyle = '#56637a'; g.fillRect(x + 15, y + 13, 34, 36);
    g.fillStyle = '#7d8ba3'; g.fillRect(x + 15, y + 13, 34, 10);
    g.fillStyle = '#3c3530'; g.fillRect(x + 31, y + 13, 2, 36);
    g.fillStyle = '#a79c88'; g.fillRect(x + 10, y + 50, 44, 5);
  }
});
winMap.wrapS = winMap.wrapT = THREE.RepeatWrapping;
const winEmi = canvasTex(256, 256, (g) => {
  g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    if (R() < 0.42) { g.fillStyle = pick(['#ffbf66', '#ffd28f', '#ffe2b0', '#fff0d6', '#ffcf9e']); g.fillRect(i * 64 + 15, j * 64 + 13, 34, 36); }
  }
});
winEmi.wrapS = winEmi.wrapT = THREE.RepeatWrapping;
const wallMat = new THREE.MeshStandardMaterial({ map: winMap, emissiveMap: winEmi, emissive: 0xffffff, emissiveIntensity: 0.9, vertexColors: true, roughness: 0.9 });
const plainMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });

function signTex(text, bg, fg) {
  return canvasTex(256, 96, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12);
    g.fillStyle = fg; g.font = '900 54px Cairo, Tahoma, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.direction = 'rtl'; g.fillText(text, w / 2, h / 2 + 4);
  });
}

// ---------------------------------------------------------------- geometry builder
class Geo {
  constructor() { this.P = []; this.N = []; this.U = []; this.C = []; }
  quad(a, b, c, d, n, ua, ub, uc, ud, col) {
    const vs = [[a, ua], [b, ub], [c, uc], [a, ua], [c, uc], [d, ud]];
    for (const [p, u] of vs) { this.P.push(p[0], p[1], p[2]); this.N.push(n[0], n[1], n[2]); this.U.push(u[0], u[1]); this.C.push(col.r, col.g, col.b); }
  }
  box(x0, y0, z0, x1, y1, z1, col, opt = {}) {
    const su = opt.su || 0, sv = opt.sv || 0, ou = opt.ou || 0, ov = opt.ov || 0, top = opt.top !== false, colTop = opt.colTop || col;
    const w = x1 - x0, d = z1 - z0, h = y1 - y0;
    const uv = (len) => [[ou, ov], [ou + len * su, ov], [ou + len * su, ov + h * sv], [ou, ov + h * sv]];
    let u = uv(w);
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], ...u, col);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], ...u, col);
    u = uv(d);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], ...u, col);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], ...u, col);
    if (top) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], [0, 0], [0, 0], [0, 0], [0, 0], colTop);
  }
  mesh(material) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.U, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3));
    g.computeBoundingSphere();
    return new THREE.Mesh(g, material);
  }
}
const col = (hex) => new THREE.Color(hex).convertSRGBToLinear();

// ---------------------------------------------------------------- world layout
const NB = 6, BLOCK = 28, ROAD = 12, P = BLOCK + ROAD, WORLD = NB * P + ROAD, HALF = WORLD / 2, SW = 2.6;
const roadC = (i) => -HALF + ROAD / 2 + i * P; // road centre line i = 0..NB
const blocks = [];
const colliders = []; // {x0,z0,x1,z1,h}
const buildings = [];
const targets = [];
let safehouse, fence;
const PARKS = { '1,1': 'safe', '4,4': 'fence', '3,0': 'park', '0,4': 'park' };

function groundY(x, z) {
  const lx = x + HALF - ROAD, lz = z + HALF - ROAD;
  if (lx < 0 || lz < 0) return 0;
  const mx = lx % P, mz = lz % P;
  if (lx >= NB * P || lz >= NB * P) return 0;
  return mx < BLOCK && mz < BLOCK ? 0.22 : 0;
}

const props = { tanks: [], acs: [], palms: [], lights: [], dashes: [], zebra: [], benches: [] };

function buildWorld() {
  const walls = new Geo(), stone = new Geo();
  const palette = ['#e8d2aa', '#dcbc8f', '#cfa77a', '#f0e4cc', '#cbb9a0', '#bd9470', '#e3c6b2', '#d9d1c1', '#c79c84', '#e9dcc0'];
  for (let i = 0; i < NB; i++) for (let j = 0; j < NB; j++) {
    const x0 = -HALF + ROAD + i * P, z0 = -HALF + ROAD + j * P;
    const b = { i, j, x0, z0, x1: x0 + BLOCK, z1: z0 + BLOCK, type: PARKS[i + ',' + j] || 'city' };
    blocks.push(b);
    // sidewalk slab + curb
    stone.box(x0, 0, z0, b.x1, 0.22, b.z1, col('#b7ada0'), { colTop: col('#c9c0b3') });
    if (b.type !== 'city') {
      stone.box(x0 + SW, 0.22, z0 + SW, b.x1 - SW, 0.26, b.z1 - SW, col('#6f8a46'), { colTop: col('#7d9a4f') });
      continue;
    }
    const ix0 = x0 + SW, iz0 = z0 + SW, ix1 = b.x1 - SW, iz1 = b.z1 - SW;
    const lots = [];
    if (R() < 0.24) lots.push({ x0: ix0, z0: iz0, x1: ix1, z1: iz1, big: true, faces: ['+x', '-x', '+z', '-z'] });
    else {
      const half = (ix1 - ix0 - 1) / 2;
      for (let a = 0; a < 2; a++) for (let c = 0; c < 2; c++) {
        lots.push({ x0: ix0 + a * (half + 1), z0: iz0 + c * (half + 1), x1: ix0 + a * (half + 1) + half, z1: iz0 + c * (half + 1) + half, big: false, faces: [a ? '+x' : '-x', c ? '+z' : '-z'] });
      }
    }
    for (const L of lots) {
      const h = L.big ? rr(12, 24) : 7 + Math.pow(R(), 1.6) * 27;
      const hh = Math.round(h / 3.5) * 3.5 + 0.6;
      const tint = col(pick(palette));
      const roof = tint.clone().multiplyScalar(0.78);
      walls.box(L.x0, 0.22, L.z0, L.x1, hh, L.z1, tint, { su: 1 / 16, sv: 1 / 14, ou: ri(0, 3) * 0.25, ov: ri(0, 3) * 0.25, colTop: roof });
      // parapet
      stone.box(L.x0, hh, L.z0, L.x1, hh + 0.5, L.z0 + 0.3, roof); stone.box(L.x0, hh, L.z1 - 0.3, L.x1, hh + 0.5, L.z1, roof);
      stone.box(L.x0, hh, L.z0, L.x0 + 0.3, hh + 0.5, L.z1, roof); stone.box(L.x1 - 0.3, hh, L.z0, L.x1, hh + 0.5, L.z1, roof);
      const B = Object.assign({}, L, { h: hh, block: b, used: false });
      buildings.push(B); colliders.push(B);
      const nt = ri(1, 3);
      for (let k = 0; k < nt; k++) props.tanks.push([rr(L.x0 + 1.2, L.x1 - 1.2), hh, rr(L.z0 + 1.2, L.z1 - 1.2)]);
      const na = ri(0, 3);
      for (let k = 0; k < na; k++) props.acs.push([rr(L.x0 + 1, L.x1 - 1), hh, rr(L.z0 + 1, L.z1 - 1), R() * TAU]);
    }
  }
  // street lights on every block, two per side
  for (const b of blocks) {
    for (const f of [0.28, 0.72]) {
      props.lights.push([lerp(b.x0, b.x1, f), b.z0 + 0.5, 0]);
      props.lights.push([lerp(b.x0, b.x1, f), b.z1 - 0.5, Math.PI]);
      props.lights.push([b.x0 + 0.5, lerp(b.z0, b.z1, f), -Math.PI / 2]);
      props.lights.push([b.x1 - 0.5, lerp(b.z0, b.z1, f), Math.PI / 2]);
    }
  }
  // lane dashes and zebra crossings
  for (let r = 0; r <= NB; r++) {
    const c = roadC(r);
    for (let s = 0; s < NB; s++) {
      const a = roadC(s) + ROAD / 2 + 3.5, e = roadC(s + 1) - ROAD / 2 - 3.5;
      for (let t = a + 1; t < e; t += 5) { props.dashes.push([t, c, 0]); props.dashes.push([c, t, 1]); }
    }
    for (let q = 0; q <= NB; q++) {
      const cq = roadC(q);
      for (const side of [-1, 1]) {
        const off = side * (ROAD / 2 + 1.6);
        for (let k = -2.5; k <= 2.5; k += 1) {
          props.zebra.push([cq + off, c + k * 1.8, 0]); // crossing a road that runs along z (stripes along x)
          props.zebra.push([c + k * 1.8, cq + off, 1]);
        }
      }
    }
  }
  scene.add(Object.assign(walls.mesh(wallMat), { castShadow: true, receiveShadow: true }));
  const st = stone.mesh(plainMat); st.receiveShadow = true; st.castShadow = true; scene.add(st);

  // ground: asphalt + desert
  const asph = new THREE.Mesh(new THREE.PlaneGeometry(WORLD + 30, WORLD + 30), mat('#3a3a42', { roughness: 0.95 }));
  asph.rotation.x = -Math.PI / 2; asph.receiveShadow = true; scene.add(asph);
  const desert = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), mat('#c9a271', { roughness: 1 }));
  desert.rotation.x = -Math.PI / 2; desert.position.y = -0.06; scene.add(desert);
  // city edge wall (low, decorative)
  const edge = new Geo();
  const E = HALF + 2, ec = col('#a8907a');
  edge.box(-E, 0, -E - 1, E, 1.1, -E, ec); edge.box(-E, 0, E, E, 1.1, E + 1, ec);
  edge.box(-E - 1, 0, -E, -E, 1.1, E, ec); edge.box(E, 0, -E, E + 1, 1.1, E, ec);
  scene.add(edge.mesh(plainMat));
  // the Nile to the east
  const river = new THREE.Mesh(new THREE.PlaneGeometry(110, 2400), new THREE.MeshStandardMaterial({ color: 0x3a6f8f, roughness: 0.15, metalness: 0.35 }));
  river.rotation.x = -Math.PI / 2; river.position.set(HALF + 70, -0.02, 0); scene.add(river);
  const bank = new Geo(); bank.box(HALF + 12, 0, -1200, HALF + 15, 0.6, 1200, col('#bfa684'));
  bank.box(HALF + 125, 0, -1200, HALF + 128, 0.6, 1200, col('#bfa684'));
  scene.add(bank.mesh(plainMat));
  // distant towers across the river
  const far = new Geo();
  for (let k = 0; k < 26; k++) { const z = -320 + k * 26 + rr(-6, 6), w = rr(8, 16), h = rr(14, 60); far.box(HALF + 140, 0, z, HALF + 140 + w, h, z + w, col(pick(palette)), { su: 1 / 16, sv: 1 / 14 }); }
  scene.add(far.mesh(wallMat));
  // pyramids on the western horizon
  const pyrM = mat('#d9a86c', { roughness: 1, flatShading: true });
  for (const [x, z, s] of [[-HALF - 330, -60, 95], [-HALF - 300, 70, 80], [-HALF - 260, 160, 42]]) {
    const p = new THREE.Mesh(new THREE.ConeGeometry(s * 1.05, s, 4, 1), pyrM);
    p.position.set(x, s / 2 - 1, z); p.rotation.y = Math.PI / 4; scene.add(p);
  }
  // dunes
  for (let k = 0; k < 18; k++) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(rr(30, 70), 12, 6, 0, TAU, 0, Math.PI / 2), mat('#c69a64', { roughness: 1 }));
    const a = rr(Math.PI * 0.55, Math.PI * 1.45), r = rr(HALF + 90, HALF + 420);
    d.position.set(Math.cos(a) * r, -2, Math.sin(a) * r); d.scale.y = rr(0.12, 0.3); scene.add(d);
  }

  // special places
  const sb = blocks.find((b) => b.type === 'safe'), fb = blocks.find((b) => b.type === 'fence');
  {
    const cx = (sb.x0 + sb.x1) / 2, cz = (sb.z0 + sb.z1) / 2;
    const g = new Geo();
    const H = { x0: cx - 5, z0: cz - 7, x1: cx + 5, z1: cz + 1, h: 5.2 };
    g.box(H.x0, 0.22, H.z0, H.x1, H.h, H.z1, col('#e9dcc4'), { colTop: col('#8e7d6a') });
    g.box(cx - 1.3, 0.22, H.z1, cx + 1.3, 3.2, H.z1 + 0.15, col('#2f6fd6'));
    g.box(H.x0 - 0.3, H.h, H.z0 - 0.3, H.x1 + 0.3, H.h + 0.4, H.z1 + 0.3, col('#7a6a58'));
    const m = g.mesh(plainMat); m.castShadow = true; m.receiveShadow = true; scene.add(m);
    colliders.push(H);
    safehouse = { x: cx, z: H.z1 + 1.8, color: 0x4da3ff, css: '#4da3ff' };
    addSign('المخبأ', '#1f4fa3', '#fff', cx, 4.1, H.z1 + 0.18, 0, 0);
    for (let k = 0; k < 7; k++) props.palms.push([rr(sb.x0 + 4, sb.x1 - 4), rr(cz + 5, sb.z1 - 4)]);
  }
  {
    const cx = (fb.x0 + fb.x1) / 2, cz = (fb.z0 + fb.z1) / 2;
    const g = new Geo();
    for (const [dx, dz] of [[-3, -2], [3, -2], [-3, 2], [3, 2]]) g.box(cx + dx - 0.12, 0.22, cz + dz - 0.12, cx + dx + 0.12, 3, cz + dz + 0.12, col('#6b4a2d'));
    g.box(cx - 2.6, 0.22, cz - 1.4, cx + 2.6, 1.1, cz + 0.4, col('#8a5a32'));
    const m = g.mesh(plainMat); m.castShadow = true; scene.add(m);
    const tent = new THREE.Mesh(new THREE.ConeGeometry(4.6, 1.8, 4), mat('#1f8a52', { flatShading: true }));
    tent.position.set(cx, 3.8, cz); tent.rotation.y = Math.PI / 4; tent.scale.z = 0.75; tent.castShadow = true; scene.add(tent);
    for (let k = 0; k < 6; k++) { const crate = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), mat(pick(['#a87447', '#8e6037', '#b88a52']))); crate.position.set(cx + rr(-2.2, 2.2), 0.62, cz + rr(-1.6, 1.6) - 0.2); crate.rotation.y = R(); crate.castShadow = true; scene.add(crate); }
    colliders.push({ x0: cx - 2.7, z0: cz - 1.5, x1: cx + 2.7, z1: cz + 0.5, h: 1.2 });
    fence = { x: cx, z: cz + 2.4, color: 0x3dff8a, css: '#3dff8a' };
    addSign('التاجر', '#145c36', '#fff', cx, 3.0, cz + 2.05, 0, 0, 3.4);
    for (let k = 0; k < 8; k++) { const a = R() * TAU, r = rr(7, 10); props.palms.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); }
  }
  for (const b of blocks.filter((b) => b.type === 'park')) {
    for (let k = 0; k < 12; k++) props.palms.push([rr(b.x0 + 4, b.x1 - 4), rr(b.z0 + 4, b.z1 - 4)]);
    const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
    const fnt = new THREE.Mesh(new THREE.CylinderGeometry(3, 3.3, 0.7, 24), mat('#cdbfa8')); fnt.position.set(cx, 0.55, cz); fnt.castShadow = true; scene.add(fnt);
    const wtr = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.7, 0.1, 24), new THREE.MeshStandardMaterial({ color: 0x4f9fc4, roughness: 0.1, metalness: 0.3, emissive: 0x0e3448 })); wtr.position.set(cx, 0.88, cz); scene.add(wtr);
    colliders.push({ x0: cx - 3, z0: cz - 3, x1: cx + 3, z1: cz + 3, h: 0.9 });
  }

  placeTargets();
  buildInstances();
}

function addSign(text, bg, fg, x, y, z, nx, rotY, w = 4) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.375), new THREE.MeshStandardMaterial({ map: signTex(text, bg, fg), emissive: 0xffffff, emissiveMap: null, emissiveIntensity: 0.0, roughness: 0.6 }));
  m.material.emissiveMap = m.material.map; m.material.emissiveIntensity = 0.55;
  m.position.set(x, y, z); m.rotation.y = rotY; scene.add(m);
  return m;
}

const faceN = { '+x': [1, 0], '-x': [-1, 0], '+z': [0, 1], '-z': [0, -1] };
function placeTargets() {
  const want = [['bank', 3], ['jewel', 5], ['atm', 6], ['kiosk', 8]];
  const pool = shuffle(buildings.slice());
  for (const [type, n] of want) {
    let got = 0;
    const order = type === 'bank' ? pool.filter((b) => b.big).concat(pool.filter((b) => !b.big)) : pool;
    for (const b of order) {
      if (got >= n) break;
      if (b.used) continue;
      // keep targets spread apart
      const f = pick(b.faces), [nx, nz] = faceN[f];
      const cx = nx ? (nx > 0 ? b.x1 : b.x0) : (b.x0 + b.x1) / 2;
      const cz = nz ? (nz > 0 ? b.z1 : b.z0) : (b.z0 + b.z1) / 2;
      const door = { x: cx + nx * 1.3, z: cz + nz * 1.3 };
      if (targets.some((t) => Math.hypot(t.x - door.x, t.z - door.z) < 22)) continue;
      if (Math.hypot(door.x - safehouse.x, door.z - safehouse.z) < 30) continue;
      b.used = true; got++;
      targets.push(makeTarget(type, b, cx, cz, nx, nz, door));
    }
  }
}

const TEX_SIGN = {};
function makeTarget(type, b, cx, cz, nx, nz, door) {
  const tt = TT[type];
  const rotY = Math.atan2(nx, nz);
  const grp = new THREE.Group(); grp.position.set(cx, 0.22, cz); grp.rotation.y = rotY; scene.add(grp);
  const front = new THREE.Mesh(new THREE.BoxGeometry(type === 'atm' ? 1.6 : 4.6, type === 'atm' ? 2.2 : 3, 0.3), mat('#2a2a35', { emissive: tt.color, emissiveIntensity: 0.35 }));
  front.position.set(0, type === 'atm' ? 1.1 : 1.5, 0.12); grp.add(front);
  if (type !== 'atm') {
    const aw = new THREE.Mesh(new THREE.BoxGeometry(5, 0.14, 1.5), mat(tt.css)); aw.position.set(0, 3.25, 0.75); aw.rotation.x = 0.28; aw.castShadow = true; grp.add(aw);
  } else {
    const scr = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.6, 0.05), new THREE.MeshBasicMaterial({ color: 0x9fe8ff })); scr.position.set(0, 1.5, 0.3); grp.add(scr);
  }
  TEX_SIGN[type] = TEX_SIGN[type] || signTex(tt.sign, '#1d1a33', tt.css);
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(4, 1.5), new THREE.MeshBasicMaterial({ map: TEX_SIGN[type] }));
  sg.position.set(0, type === 'atm' ? 3 : 4.25, 0.18); grp.add(sg);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 70, 16, 1, true), new THREE.MeshBasicMaterial({ color: tt.color, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  beam.position.set(door.x, 35, door.z); scene.add(beam);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.35, 32), new THREE.MeshBasicMaterial({ color: tt.color, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(door.x, groundY(door.x, door.z) + 0.04, door.z); scene.add(ring);
  return { type, tt, x: door.x, z: door.z, cd: 0, beam, ring, front, alarmed: false };
}

function placeMarker(p) {
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 70, 16, 1, true), new THREE.MeshBasicMaterial({ color: p.color, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  beam.position.set(p.x, 35, p.z); scene.add(beam);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.3, 1.75, 32), new THREE.MeshBasicMaterial({ color: p.color, transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(p.x, groundY(p.x, p.z) + 0.05, p.z); scene.add(ring);
  p.beam = beam; p.ring = ring;
}

function buildInstances() {
  const dummy = new THREE.Object3D();
  const inst = (geo, m, list, set, shadow = false) => {
    const im = new THREE.InstancedMesh(geo, m, list.length);
    list.forEach((it, k) => { dummy.position.set(0, 0, 0); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); set(it); dummy.updateMatrix(); im.setMatrixAt(k, dummy.matrix); });
    im.castShadow = shadow; im.receiveShadow = false; scene.add(im); return im;
  };
  inst(new THREE.CylinderGeometry(0.65, 0.65, 1.3, 10), mat('#dcdcdc', { roughness: 0.5, metalness: 0.3 }), props.tanks, (t) => dummy.position.set(t[0], t[1] + 0.65 + 0.4, t[2]), true);
  inst(new THREE.BoxGeometry(1, 0.7, 0.7), mat('#9aa0a6'), props.acs, (t) => { dummy.position.set(t[0], t[1] + 0.35, t[2]); dummy.rotation.y = t[3]; }, true);
  // palms: trunk + crown merged
  const trunk = new THREE.CylinderGeometry(0.16, 0.26, 7, 7); trunk.translate(0, 3.5, 0);
  const leafs = [];
  for (let k = 0; k < 7; k++) { const l = new THREE.BoxGeometry(0.5, 0.06, 3.2); l.translate(0, 0, 1.5); l.rotateX(0.45); l.rotateY((k / 7) * TAU); l.translate(0, 7, 0); leafs.push(l); }
  const crown = mergeGeometries(leafs);
  const pl = props.palms.map((p) => [p[0], p[1], rr(0.8, 1.15), R() * TAU, rr(-0.12, 0.12)]);
  const setPalm = (p) => { dummy.position.set(p[0], 0.24, p[1]); dummy.scale.setScalar(p[2]); dummy.rotation.set(p[4], p[3], 0); };
  inst(trunk, mat('#7b5b3d'), pl, setPalm, true);
  inst(crown, mat('#3f7a35', { side: THREE.DoubleSide }), pl, setPalm, true);
  // street lights
  const spots = targets.concat([safehouse, fence]);
  props.lights = props.lights.filter((l) => !spots.some((t) => Math.hypot(t.x - l[0], t.z - l[1]) < 4.5));
  const pole = new THREE.CylinderGeometry(0.08, 0.11, 6, 6); pole.translate(0, 3, 0);
  const arm = new THREE.BoxGeometry(0.1, 0.1, 1.4); arm.translate(0, 6, -0.6);
  const poleG = mergeGeometries([pole, arm]);
  inst(poleG, mat('#3b3d45', { metalness: 0.5, roughness: 0.5 }), props.lights, (l) => { dummy.position.set(l[0], 0.22, l[1]); dummy.rotation.y = l[2]; });
  const bulb = new THREE.BoxGeometry(0.35, 0.12, 0.6); bulb.translate(0, 5.92, -1.2);
  inst(bulb, new THREE.MeshBasicMaterial({ color: 0xffe2a8 }), props.lights, (l) => { dummy.position.set(l[0], 0.22, l[1]); dummy.rotation.y = l[2]; });
  // road paint
  const paint = new THREE.MeshStandardMaterial({ color: 0xe9e4d6, roughness: 0.8 });
  const dash = new THREE.PlaneGeometry(2.6, 0.18); dash.rotateX(-Math.PI / 2);
  inst(dash, paint, props.dashes, (d) => { dummy.position.set(d[0], 0.02, d[1]); dummy.rotation.y = d[2] ? Math.PI / 2 : 0; });
  const zb = new THREE.PlaneGeometry(2.4, 0.9); zb.rotateX(-Math.PI / 2);
  inst(zb, paint, props.zebra, (d) => { dummy.position.set(d[0], 0.021, d[1]); dummy.rotation.y = d[2] ? Math.PI / 2 : 0; });
}

// ---------------------------------------------------------------- collision / sight
function collide(p, r) {
  for (const b of colliders) {
    if (p.x < b.x0 - r || p.x > b.x1 + r || p.z < b.z0 - r || p.z > b.z1 + r) continue;
    const cx = clamp(p.x, b.x0, b.x1), cz = clamp(p.z, b.z0, b.z1);
    const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
    if (d2 > 1e-8) { const d = Math.sqrt(d2); if (d < r) { p.x = cx + (dx / d) * r; p.z = cz + (dz / d) * r; } }
    else {
      const l = p.x - b.x0, rt = b.x1 - p.x, t = p.z - b.z0, bt = b.z1 - p.z, m = Math.min(l, rt, t, bt);
      if (m === l) p.x = b.x0 - r; else if (m === rt) p.x = b.x1 + r; else if (m === t) p.z = b.z0 - r; else p.z = b.z1 + r;
    }
  }
  p.x = clamp(p.x, -HALF + 0.8, HALF - 0.8); p.z = clamp(p.z, -HALF + 0.8, HALF - 0.8);
}
function segEntry(ax, az, bx, bz, b, minH = 2) {
  if (b.h < minH) return -1;
  let t0 = 0, t1 = 1;
  const dx = bx - ax, dz = bz - az;
  for (const [a, d, lo, hi] of [[ax, dx, b.x0, b.x1], [az, dz, b.z0, b.z1]]) {
    if (Math.abs(d) < 1e-9) { if (a < lo || a > hi) return -1; }
    else { let ta = (lo - a) / d, tb = (hi - a) / d; if (ta > tb) { const s = ta; ta = tb; tb = s; } if (ta > t0) t0 = ta; if (tb < t1) t1 = tb; if (t0 > t1) return -1; }
  }
  return t0;
}
function los(ax, az, bx, bz) { for (const b of colliders) if (segEntry(ax, az, bx, bz, b) >= 0) return false; return true; }

// ---------------------------------------------------------------- nav grid (flow fields)
const CS = 2, GN = Math.ceil(WORLD / CS);
let blocked, fieldRoad, fieldChase;
const cellOf = (x, z) => [clamp(Math.floor((x + HALF) / CS), 0, GN - 1), clamp(Math.floor((z + HALF) / CS), 0, GN - 1)];
const cellC = (gx) => -HALF + gx * CS + CS / 2;
function buildNav() {
  blocked = new Uint8Array(GN * GN);
  for (let gz = 0; gz < GN; gz++) for (let gx = 0; gx < GN; gx++) {
    const x = cellC(gx), z = cellC(gz);
    for (const b of colliders) if (x > b.x0 - 0.7 && x < b.x1 + 0.7 && z > b.z0 - 0.7 && z < b.z1 + 0.7) { blocked[gz * GN + gx] = 1; break; }
  }
  fieldRoad = new Uint16Array(GN * GN); fieldChase = new Uint16Array(GN * GN);
  const src = [];
  for (let i = 0; i <= NB; i++) for (let j = 0; j <= NB; j++) { const [gx, gz] = cellOf(roadC(i), roadC(j)); src.push(gz * GN + gx); }
  bfs(src, fieldRoad);
}
const queue = new Int32Array(GN * GN);
const NB8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
function bfs(sources, out) {
  out.fill(65535);
  let h = 0, t = 0;
  for (const s of sources) { out[s] = 0; queue[t++] = s; }
  while (h < t) {
    const c = queue[h++], cx = c % GN, cz = (c / GN) | 0, v = out[c] + 1;
    for (let k = 0; k < 4; k++) {
      const nx = cx + NB8[k][0], nz = cz + NB8[k][1];
      if (nx < 0 || nz < 0 || nx >= GN || nz >= GN) continue;
      const n = nz * GN + nx;
      if (blocked[n] || out[n] <= v) continue;
      out[n] = v; queue[t++] = n;
    }
  }
}
function fieldDir(x, z, field) {
  const [gx, gz] = cellOf(x, z);
  let best = field[gz * GN + gx], bx = -1, bz = -1;
  for (let k = 0; k < 8; k++) {
    const nx = gx + NB8[k][0], nz = gz + NB8[k][1];
    if (nx < 0 || nz < 0 || nx >= GN || nz >= GN) continue;
    const n = nz * GN + nx;
    if (blocked[n]) continue;
    if (k >= 4 && (blocked[gz * GN + nx] || blocked[nz * GN + gx])) continue;
    if (field[n] < best) { best = field[n]; bx = nx; bz = nz; }
  }
  if (bx < 0) return null;
  const dx = cellC(bx) - x, dz = cellC(bz) - z, d = Math.hypot(dx, dz) || 1;
  return [dx / d, dz / d, field[gz * GN + gx]];
}

// ---------------------------------------------------------------- characters
const boxG = new THREE.BoxGeometry(1, 1, 1);
function part(parent, c, sx, sy, sz, x, y, z, shadow = true, opts) {
  const m = new THREE.Mesh(boxG, mat(c, opts)); m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.castShadow = shadow; parent.add(m); return m;
}
function makeHuman(o) {
  const g = new THREE.Group(); const sh = o.shadow !== false;
  const body = new THREE.Group(); g.add(body);
  part(body, o.shirt, 0.52, 0.64, 0.3, 0, 1.3, 0, sh);
  part(body, o.skin, 0.3, 0.32, 0.3, 0, 1.79, 0, sh);
  part(body, '#1a1410', 0.05, 0.05, 0.02, -0.07, 1.82, 0.151, false);
  part(body, '#1a1410', 0.05, 0.05, 0.02, 0.07, 1.82, 0.151, false);
  if (o.hair) part(body, o.hair, 0.32, 0.1, 0.32, 0, 1.97, -0.01, false);
  if (o.scarf) part(body, o.scarf, 0.36, 0.4, 0.32, 0, 1.82, -0.04, sh);
  if (o.cap) { part(body, o.cap, 0.34, 0.1, 0.34, 0, 1.99, 0, false); part(body, o.cap, 0.3, 0.04, 0.16, 0, 1.95, 0.2, false); }
  if (o.robe) part(body, o.robe, 0.56, 1.05, 0.34, 0, 0.86, 0, sh);
  if (o.belt) part(body, o.belt, 0.54, 0.08, 0.32, 0, 1.02, 0, false);
  const leg = (x) => { const l = new THREE.Group(); l.position.set(x, 0.98, 0); body.add(l); part(l, o.pants, 0.2, 0.92, 0.22, 0, -0.46, 0, sh); part(l, o.shoes, 0.22, 0.12, 0.32, 0, -0.92, 0.05, false); return l; };
  const arm = (x) => { const a = new THREE.Group(); a.position.set(x, 1.57, 0); body.add(a); part(a, o.shirt, 0.15, 0.62, 0.17, 0, -0.3, 0, sh); part(a, o.skin, 0.13, 0.14, 0.15, 0, -0.66, 0, false); return a; };
  const h = { g, body, legL: leg(-0.14), legR: leg(0.14), armL: arm(-0.36), armR: arm(0.36), phase: R() * TAU, robe: !!o.robe };
  return h;
}
function animHuman(h, speed, dt) {
  h.phase += dt * (2.2 + speed * 1.5);
  const a = Math.min(1, speed / 3) * (h.robe ? 0.35 : 0.8);
  const s = Math.sin(h.phase) * a;
  h.legL.rotation.x = s; h.legR.rotation.x = -s; h.armL.rotation.x = -s * 0.9; h.armR.rotation.x = s * 0.9;
  h.body.position.y = Math.abs(Math.cos(h.phase)) * 0.06 * Math.min(1, speed / 3);
}

// player
const player = {
  h: null, pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, masked: false, loot: 0, stamina: 100,
  mask: null, bag: null, sprinting: false, robT: 0, robTarget: null, alarmTick: 0,
};
function makePlayer() {
  const h = makeHuman({ shirt: '#26262e', pants: '#2b3f66', skin: '#b07a52', hair: '#1b130d', shoes: '#f2f2f2' });
  const mk = new THREE.Group(); h.body.add(mk);
  part(mk, '#101014', 0.35, 0.36, 0.35, 0, 1.8, 0, false);
  part(mk, '#d9a37b', 0.26, 0.06, 0.02, 0, 1.83, 0.178, false);
  part(mk, '#101014', 0.08, 0.08, 0.08, 0, 2.02, 0, false);
  mk.visible = false;
  const bag = part(h.body, '#5b3a22', 0.42, 0.45, 0.2, 0, 1.3, -0.26, true);
  bag.visible = false;
  // hood
  part(h.body, '#26262e', 0.36, 0.18, 0.2, 0, 1.68, -0.14, false);
  player.h = h; player.mask = mk; player.bag = bag;
  scene.add(h.g);
}
// objective arrow
const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.8, 4), new THREE.MeshBasicMaterial({ color: 0xffc83d, fog: false, depthTest: false, transparent: true }));
arrow.geometry.rotateX(Math.PI / 2); arrow.renderOrder = 10;
scene.add(arrow);

const exclTex = canvasTex(64, 64, (g) => { g.fillStyle = '#ffd23d'; g.beginPath(); g.arc(32, 32, 28, 0, TAU); g.fill(); g.fillStyle = '#1b1400'; g.font = '900 46px Tahoma'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', 32, 35); });
function exclaim() { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: exclTex, depthTest: false, fog: false })); s.scale.set(0.6, 0.6, 1); s.position.y = 2.5; s.visible = false; s.renderOrder = 11; return s; }

// civilians
const civs = [];
const SKIN = ['#8d5a3b', '#b07a52', '#c99673', '#6e4630', '#d4a582'];
function spawnCivs() {
  const cityBlocks = blocks.slice();
  for (let k = 0; k < 22; k++) {
    const type = R();
    const o = { skin: pick(SKIN), shoes: '#3a2e26', shadow: false };
    if (type < 0.3) Object.assign(o, { shirt: pick(['#e8e1d0', '#6f8fa8', '#8a6f52', '#c9c3b5']), robe: pick(['#e8e1d0', '#6f8fa8', '#8a6f52', '#3d4a5c']), pants: '#5a5146', cap: R() < 0.5 ? '#f2efe6' : null });
    else if (type < 0.55) Object.assign(o, { shirt: pick(['#7a3f5c', '#2f5b73', '#9b6b3c', '#4a4a6a']), robe: pick(['#262434', '#4b3c5e', '#2f4a45']), pants: '#262434', scarf: pick(['#c94f6d', '#e0b04a', '#4a7fb0', '#f0eadc', '#5c3d6e']) });
    else Object.assign(o, { shirt: pick(['#d94f3d', '#3d7fd9', '#e8c547', '#ffffff', '#4fb07a', '#e07b39']), pants: pick(['#2b3f66', '#3a3a3a', '#6b5a45']), hair: '#1b130d' });
    const h = makeHuman(o);
    const b = pick(cityBlocks);
    const c = { h, b, t: R() * 100, dir: R() < 0.5 ? 1 : -1, speed: rr(1.1, 1.6), see: 0, cool: 0, ex: exclaim(), flee: 0 };
    h.g.add(c.ex);
    scene.add(h.g); civs.push(c);
  }
}
function perimPos(b, t) {
  const x0 = b.x0 + 1.1, z0 = b.z0 + 1.1, x1 = b.x1 - 1.1, z1 = b.z1 - 1.1, w = x1 - x0, d = z1 - z0, L = 2 * (w + d);
  t = ((t % L) + L) % L;
  if (t < w) return [x0 + t, z0, 1, 0];
  if (t < w + d) return [x1, z0 + (t - w), 0, 1];
  if (t < 2 * w + d) return [x1 - (t - w - d), z1, -1, 0];
  return [x0, z1 - (t - 2 * w - d), 0, -1];
}

// police
const cops = [];
const lightRed = new THREE.MeshBasicMaterial({ color: 0xff2a3a }), lightBlue = new THREE.MeshBasicMaterial({ color: 0x2a6cff });
function spawnCop(x, z) {
  const h = makeHuman({ shirt: '#f1f1ee', pants: '#1c1f2c', skin: pick(SKIN), shoes: '#111', cap: '#14161f', belt: '#14161f' });
  const l = new THREE.Mesh(boxG, lightRed); l.scale.set(0.12, 0.08, 0.12); l.position.set(0.28, 1.66, 0); h.body.add(l);
  const c = { h, state: 'patrol', node: null, prev: null, ex: exclaim(), lightM: l, see: false, sightT: 0, stuckT: 0, lastP: new THREE.Vector2(x, z), wander: null, wanderT: 0, catchT: 0 };
  h.g.add(c.ex);
  h.g.position.set(x, 0, z);
  c.node = nearestNode(x, z);
  scene.add(h.g); cops.push(c);
  return c;
}
function nearestNode(x, z) { return [clamp(Math.round((x + HALF - ROAD / 2) / P), 0, NB), clamp(Math.round((z + HALF - ROAD / 2) / P), 0, NB)]; }
function removeCop(c) { scene.remove(c.h.g); cops.splice(cops.indexOf(c), 1); }

// traffic
const cars = [];
function makeCar(colr, taxi) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(boxG, mat(colr, { roughness: 0.35, metalness: 0.4 })); body.scale.set(4.2, 0.75, 1.9); body.position.y = 0.72; body.castShadow = true; g.add(body);
  const cab = new THREE.Mesh(boxG, mat(taxi ? '#f2f2f2' : colr, { roughness: 0.35, metalness: 0.4 })); cab.scale.set(2.2, 0.65, 1.7); cab.position.set(-0.25, 1.4, 0); cab.castShadow = true; g.add(cab);
  const glass = new THREE.Mesh(boxG, mat('#1c2a3a', { roughness: 0.1, metalness: 0.8 })); glass.scale.set(2.25, 0.45, 1.72); glass.position.set(-0.25, 1.45, 0); g.add(glass);
  if (taxi) { const s = new THREE.Mesh(boxG, mat('#111')); s.scale.set(4.22, 0.14, 1.92); s.position.y = 0.8; g.add(s); }
  const wg = new THREE.CylinderGeometry(0.38, 0.38, 0.3, 12); wg.rotateX(Math.PI / 2);
  for (const [x, z] of [[1.35, 0.9], [-1.35, 0.9], [1.35, -0.9], [-1.35, -0.9]]) { const w = new THREE.Mesh(wg, mat('#151515')); w.position.set(x, 0.38, z); g.add(w); }
  const hl = new THREE.Mesh(boxG, new THREE.MeshBasicMaterial({ color: 0xfff1c4 })); hl.scale.set(0.05, 0.16, 1.5); hl.position.set(2.11, 0.8, 0); g.add(hl);
  const tl = new THREE.Mesh(boxG, new THREE.MeshBasicMaterial({ color: 0xff3030 })); tl.scale.set(0.05, 0.14, 1.5); tl.position.set(-2.11, 0.8, 0); g.add(tl);
  return g;
}
function spawnCars() {
  const cols = ['#c23b3b', '#2f5fa8', '#e0e0e0', '#2c2c2c', '#7a7f86', '#d9a441', '#3f7f5a'];
  for (let k = 0; k < 14; k++) {
    const taxi = R() < 0.35;
    const g = makeCar(taxi ? '#f4f4f0' : pick(cols), taxi);
    const axis = R() < 0.5 ? 'x' : 'z', dir = R() < 0.5 ? 1 : -1, road = ri(0, NB);
    const c = roadC(road);
    const lane = axis === 'x' ? c + dir * 2.8 : c - dir * 2.8;
    const car = { g, axis, dir, lane, s: rr(-HALF, HALF), v: 0, vmax: rr(8, 12), wait: 0, honkT: 0 };
    g.rotation.y = axis === 'x' ? (dir > 0 ? 0 : Math.PI) : (dir > 0 ? -Math.PI / 2 : Math.PI / 2);
    scene.add(g); cars.push(car);
  }
}
function carXZ(c) { return c.axis === 'x' ? [c.s, c.lane] : [c.lane, c.s]; }

// ---------------------------------------------------------------- game state
let state = 'loading';
let wanted = 0, seenT = 0, lastKnown = new THREE.Vector2(), chaseFieldT = 0, chaseSrc = -1;
let camYaw = Math.PI * 0.75, camPitch = 0.32, camDist = 7.5;
let time = 0;
const input = { jx: 0, jy: 0, action: false, actionEdge: false, sprint: false, keys: {} };

const capNow = () => BAG[save.up.bag];
function setWanted(n, why) {
  n = clamp(n, 0, 5);
  if (n > wanted && why) { toast(why, 'bad'); Snd.alert(); }
  if (n === 0 && wanted > 0) { toast('هربت منهم!', 'good'); Snd.cash(); if (save.tut === 1) setTut(2); }
  wanted = n; seenT = 0;
  if (n > 0) for (const c of cops) if (c.state !== 'chase') c.state = 'chase';
  if (n === 0) for (const c of cops) if (c.state === 'chase' || c.state === 'search') c.state = 'return';
}
function setTut(n) { if (save.tut < n) { save.tut = n; persist(); } }

// ---------------------------------------------------------------- HUD
const ui = {
  cash: $('cash'), loot: $('loot'), cap: $('cap'), bagBar: $('bagBar').firstElementChild, stam: $('stam').firstElementChild,
  stars: [...$('stars').children], obj: $('obj'), toast: $('toast'), act: $('bAct'), actLbl: $('actLbl'), mask: $('bMask'), sprint: $('bSprint'), flash: $('flash'),
  joy: $('joy'), knob: $('knob'), joyHint: $('joyHint'),
};
let toastT = 0;
function toast(text, cls = '') { ui.toast.textContent = text; ui.toast.className = 'show ' + cls; toastT = 2.4; }
const last = {};
function setText(el, key, v) { if (last[key] !== v) { last[key] = v; el.textContent = v; } }
function updateHUD(dt) {
  setText(ui.cash, 'cash', fmt(save.cash));
  setText(ui.loot, 'loot', fmt(player.loot));
  setText(ui.cap, 'cap', '/ ' + fmt(capNow()));
  const bw = Math.round((player.loot / capNow()) * 100) + '%';
  if (last.bw !== bw) { last.bw = bw; ui.bagBar.style.width = bw; }
  ui.stam.style.width = (player.stamina / maxStamina()) * 100 + '%';
  if (last.w !== wanted) { last.w = wanted; ui.stars.forEach((s, i) => s.classList.toggle('on', i < wanted)); ui.flash.classList.toggle('on', wanted > 0); }
  ui.mask.classList.toggle('on', player.masked);
  ui.mask.textContent = player.masked ? 'اقلع' : 'قناع';
  ui.sprint.classList.toggle('on', player.sprinting);
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) ui.toast.className = ''; }
}

// minimap
const mapC = $('map'), mapG = mapC.getContext('2d');
let mapBase = null;
function buildMapBase(size) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d');
  const s = size / WORLD;
  g.fillStyle = '#2c2a3e'; g.fillRect(0, 0, size, size);
  for (const b of blocks) { g.fillStyle = b.type === 'city' ? '#6b6377' : '#4f7a3f'; g.fillRect((b.x0 + HALF) * s, (b.z0 + HALF) * s, BLOCK * s, BLOCK * s); }
  g.fillStyle = '#8e86a0';
  for (const b of buildings) g.fillRect((b.x0 + HALF) * s, (b.z0 + HALF) * s, (b.x1 - b.x0) * s, (b.z1 - b.z0) * s);
  mapBase = c;
}
function drawMap() {
  const size = mapC.width;
  if (!mapBase || mapBase.width !== size) buildMapBase(size);
  const s = size / WORLD, X = (x) => (x + HALF) * s, Z = (z) => (z + HALF) * s;
  mapG.drawImage(mapBase, 0, 0);
  const dot = (x, z, r, c) => { mapG.fillStyle = c; mapG.beginPath(); mapG.arc(X(x), Z(z), r, 0, TAU); mapG.fill(); };
  const d = size / 150;
  for (const t of targets) dot(t.x, t.z, 3.2 * d, t.cd > 0 || t.tt.tools > save.up.tools ? 'rgba(255,255,255,.25)' : t.tt.css);
  for (const p of [safehouse, fence]) { dot(p.x, p.z, 5 * d, '#fff'); dot(p.x, p.z, 3.8 * d, p.css); }
  if (wanted > 0) { mapG.strokeStyle = 'rgba(255,77,94,.8)'; mapG.lineWidth = 2 * d; mapG.beginPath(); mapG.arc(X(lastKnown.x), Z(lastKnown.y), 14 * s * 6, 0, TAU); mapG.stroke(); }
  const blink = Math.floor(time * 4) % 2;
  for (const c of cops) dot(c.h.g.position.x, c.h.g.position.z, 2.8 * d, c.state === 'chase' ? (blink ? '#ff4d5e' : '#4da3ff') : '#9fc3ff');
  // player arrow
  mapG.save(); mapG.translate(X(player.pos.x), Z(player.pos.z)); mapG.rotate(-player.yaw + Math.PI);
  mapG.fillStyle = '#fff'; mapG.strokeStyle = '#000'; mapG.lineWidth = 1.5 * d;
  mapG.beginPath(); mapG.moveTo(0, -6 * d); mapG.lineTo(4.5 * d, 5 * d); mapG.lineTo(0, 2.5 * d); mapG.lineTo(-4.5 * d, 5 * d); mapG.closePath(); mapG.stroke(); mapG.fill();
  mapG.restore();
}

// objective
function nearestTarget(types) {
  let best = null, bd = 1e9;
  for (const t of targets) {
    if (!types.includes(t.type) || t.cd > 0 || t.tt.tools > save.up.tools) continue;
    const d = Math.hypot(t.x - player.pos.x, t.z - player.pos.z);
    if (d < bd) { bd = d; best = t; }
  }
  return best;
}
function cheapestUpgrade() { let m = 1e9; for (const u of UPG) { const l = save.up[u.id]; if (l < u.costs.length) m = Math.min(m, u.costs[l]); } return m; }
function objective() {
  if (wanted > 0) return { text: 'اهرب! ابعد عن عين البوليس واقلع القناع', at: null };
  const T = save.tut;
  if (T === 0) { const t = nearestTarget(['kiosk']); return { text: 'البس القناع واسرق <b>الكشك</b> (العلامة الصفرا)', at: t }; }
  if (T <= 2 && player.loot > 0) return { text: (player.masked ? 'اقلع القناع وروح ' : 'روح ') + '<b>للتاجر</b> وبيع الغنيمة (العلامة الخضرا)', at: fence };
  if (T <= 3 && save.cash >= cheapestUpgrade()) return { text: 'روح <b>المخبأ</b> واشتري أول تطوير (العلامة الزرقا)', at: safehouse };
  if (player.loot >= capNow() * 0.75) return { text: 'الشنطة قربت تتملي، روح <b>للتاجر</b>', at: fence };
  if (player.loot === 0 && save.cash >= cheapestUpgrade() * 1.0 && save.cash > 0 && T >= 4 && time % 60 < 12) return { text: 'معاك فلوس، طوّر عدّتك في <b>المخبأ</b>', at: safehouse };
  const types = save.up.tools >= 2 ? ['bank', 'jewel'] : save.up.tools >= 1 ? ['jewel', 'atm'] : ['atm', 'kiosk'];
  const t = nearestTarget(types) || nearestTarget(['bank', 'jewel', 'atm', 'kiosk']);
  if (!t) return { text: 'كل المحلات اتسرقت. استنى شوية أو بيع اللي معاك', at: player.loot > 0 ? fence : null };
  return { text: 'اسرق <b>' + t.tt.name + '</b>', at: t };
}

// ---------------------------------------------------------------- input
const touchL = $('touch');
let joyId = null, joyO = [0, 0], lookId = null, lookP = [0, 0];
touchL.addEventListener('pointerdown', (e) => {
  Snd.init();
  if (state !== 'play') return;
  if (e.clientX < innerWidth * 0.45 && joyId === null) {
    joyId = e.pointerId; joyO = [e.clientX, e.clientY];
    ui.joy.style.left = e.clientX + 'px'; ui.joy.style.top = e.clientY + 'px'; ui.joy.classList.add('on'); ui.joyHint.classList.add('hidden');
  } else if (lookId === null) { lookId = e.pointerId; lookP = [e.clientX, e.clientY]; }
  try { touchL.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ }
});
touchL.addEventListener('pointermove', (e) => {
  if (e.pointerId === joyId) {
    let dx = e.clientX - joyO[0], dy = e.clientY - joyO[1]; const d = Math.hypot(dx, dy), m = 55;
    if (d > m) { dx *= m / d; dy *= m / d; }
    input.jx = dx / m; input.jy = dy / m;
    ui.knob.style.transform = `translate(${dx}px,${dy}px)`;
  } else if (e.pointerId === lookId) {
    camYaw -= (e.clientX - lookP[0]) * 0.0065; camPitch = clamp(camPitch + (e.clientY - lookP[1]) * 0.004, 0.05, 0.9);
    lookP = [e.clientX, e.clientY];
  }
});
function endPointer(e) {
  if (e.pointerId === joyId) { joyId = null; input.jx = input.jy = 0; ui.knob.style.transform = ''; ui.joy.classList.remove('on'); }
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
holdBtn(ui.act, () => { input.action = true; input.actionEdge = true; }, () => { input.action = false; });
holdBtn(ui.sprint, () => { input.sprint = true; }, () => { input.sprint = false; });
holdBtn(ui.mask, () => toggleMask(), () => {});
$('pauseBtn').addEventListener('click', () => { if (state === 'play') openPause(); });

addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase(); Snd.init();
  if (input.keys[k]) return; input.keys[k] = true;
  if (state !== 'play') { if (k === 'escape' && state === 'pause') resume(); return; }
  if (k === 'e' || k === ' ') { input.action = true; input.actionEdge = true; }
  if (k === 'q') toggleMask();
  if (k === 'escape' || k === 'p') openPause();
});
addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase(); input.keys[k] = false;
  if (k === 'e' || k === ' ') input.action = false;
});
addEventListener('blur', () => { input.keys = {}; input.action = false; input.sprint = false; if (state === 'play') openPause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play') openPause(); });

function toggleMask() {
  if (state !== 'play') return;
  player.masked = !player.masked; Snd.click();
  player.mask.visible = player.masked;
  if (player.masked) toast('لبست القناع، خلي بالك من العيون', '');
}

// ---------------------------------------------------------------- update: player
const maxStamina = () => 100 * (1 + 0.25 * save.up.stamina);
let interact = null;
function updatePlayer(dt) {
  let jx = input.jx, jy = input.jy;
  const K = input.keys;
  if (K.w || K.arrowup) jy -= 1; if (K.s || K.arrowdown) jy += 1; if (K.a || K.arrowleft) jx -= 1; if (K.d || K.arrowright) jx += 1;
  let mag = Math.hypot(jx, jy); if (mag > 1) { jx /= mag; jy /= mag; mag = 1; }
  const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw), rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
  let mx = fx * -jy + rx * jx, mz = fz * -jy + rz * jx;
  const wantSprint = (input.sprint || K.shift) && mag > 0.2;
  player.sprinting = wantSprint && player.stamina > 1;
  if (player.sprinting) player.stamina = Math.max(0, player.stamina - 22 * dt);
  else player.stamina = Math.min(maxStamina(), player.stamina + (mag > 0.2 ? 10 : 18) * dt);
  let sp = 5.0 * (1 + 0.07 * save.up.speed) * (player.sprinting ? 1.6 : 1) * (1 - 0.2 * (player.loot / capNow()));
  if (player.robTarget) sp = 0;
  const tx = mx * sp, tz = mz * sp;
  const a = 1 - Math.exp(-dt * 12);
  player.vel.x = lerp(player.vel.x, tx, a); player.vel.z = lerp(player.vel.z, tz, a);
  player.pos.x += player.vel.x * dt; player.pos.z += player.vel.z * dt;
  collide(player.pos, 0.4);
  // cars push the player
  for (const c of cars) {
    const [cx, cz] = carXZ(c), hx = c.axis === 'x' ? 2.3 : 1.1, hz = c.axis === 'x' ? 1.1 : 2.3;
    const b = { x0: cx - hx, x1: cx + hx, z0: cz - hz, z1: cz + hz };
    const bx = player.pos.x, bz = player.pos.z;
    collidersTmp[0] = b; collideList(player.pos, 0.4, collidersTmp);
    if ((player.pos.x - bx) ** 2 + (player.pos.z - bz) ** 2 > 0.0004 && c.honkT <= 0) { Snd.honk(); c.honkT = 3; }
  }
  player.pos.y = lerp(player.pos.y, groundY(player.pos.x, player.pos.z), 1 - Math.exp(-dt * 20));
  const spd = Math.hypot(player.vel.x, player.vel.z);
  if (spd > 0.3) player.yaw = angLerp(player.yaw, Math.atan2(player.vel.x, player.vel.z), 1 - Math.exp(-dt * 14));
  const g = player.h.g; g.position.copy(player.pos); g.rotation.y = player.yaw;
  animHuman(player.h, spd, dt);
  if (player.robTarget) { player.h.armL.rotation.x = -1.3 + Math.sin(time * 18) * 0.2; player.h.armR.rotation.x = -1.3 - Math.sin(time * 18) * 0.2; }
  player.bag.visible = player.loot > 0;
  const f = 0.7 + 0.6 * (player.loot / capNow()); player.bag.scale.set(0.42 * f, 0.45 * f, 0.2 * f);
}
const collidersTmp = [null];
function collideList(p, r, list) {
  for (const b of list) {
    if (p.x < b.x0 - r || p.x > b.x1 + r || p.z < b.z0 - r || p.z > b.z1 + r) continue;
    const cx = clamp(p.x, b.x0, b.x1), cz = clamp(p.z, b.z0, b.z1);
    const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
    if (d2 > 1e-8) { const d = Math.sqrt(d2); if (d < r) { p.x = cx + (dx / d) * r; p.z = cz + (dz / d) * r; } }
    else { const l = p.x - b.x0, rt = b.x1 - p.x, t = p.z - b.z0, bt = b.z1 - p.z, m = Math.min(l, rt, t, bt); if (m === l) p.x = b.x0 - r; else if (m === rt) p.x = b.x1 + r; else if (m === t) p.z = b.z0 - r; else p.z = b.z1 + r; }
  }
}

function updateInteract(dt) {
  interact = null;
  const px = player.pos.x, pz = player.pos.z;
  for (const t of targets) if (Math.hypot(t.x - px, t.z - pz) < 2.4) { interact = { kind: 'target', t }; break; }
  if (!interact && Math.hypot(fence.x - px, fence.z - pz) < 3) interact = { kind: 'fence' };
  if (!interact && Math.hypot(safehouse.x - px, safehouse.z - pz) < 3) interact = { kind: 'safe' };
  let label = 'اسرق', off = true;
  if (interact) {
    if (interact.kind === 'target') {
      const t = interact.t;
      off = !player.masked || t.cd > 0 || t.tt.tools > save.up.tools || player.loot >= capNow();
      label = t.cd > 0 ? 'اتسرق' : 'اسرق';
      if (input.actionEdge) {
        if (!player.masked) toast('البس القناع الأول!', 'bad');
        else if (t.cd > 0) toast('اتسرق من شوية.. استنى ' + Math.ceil(t.cd) + ' ثانية', '');
        else if (t.tt.tools > save.up.tools) toast('محتاج عدّة فتح مستوى ' + t.tt.tools + ' من المخبأ', 'bad');
        else if (player.loot >= capNow()) toast('الشنطة مليانة! روح بيع', 'bad');
      }
      if (input.action && !off) robTick(t, dt); else stopRob();
    } else if (interact.kind === 'fence') {
      label = 'بيع'; off = player.loot <= 0;
      if (input.actionEdge) sell();
    } else {
      label = 'ادخل'; off = false;
      if (input.actionEdge) enterSafe();
    }
  } else stopRob();
  input.actionEdge = false;
  if (last.lbl !== label) { last.lbl = label; ui.actLbl.textContent = label; }
  ui.act.classList.toggle('off', off);
  const p = player.robTarget ? (player.robT / robTime(player.robTarget)) * 100 : 0;
  ui.act.style.setProperty('--p', p.toFixed(1) + '%');
}
const robTime = (t) => t.tt.time * (1 - 0.15 * save.up.tools);
function robTick(t, dt) {
  if (player.robTarget !== t) {
    player.robTarget = t; player.robT = 0;
    if (!t.alarmed) {
      t.alarmed = true;
      lastKnown.set(player.pos.x, player.pos.z);
      setWanted(Math.max(wanted + (wanted > 0 ? 1 : 0), t.tt.stars), 'جرس الإنذار ضرب! البوليس جاي');
    }
  }
  player.robT += dt;
  player.alarmTick -= dt; if (player.alarmTick <= 0) { Snd.alarm(); player.alarmTick = 0.3; }
  const fx = t.x - player.pos.x, fz = t.z - player.pos.z; player.yaw = Math.atan2(fx, fz);
  if (player.robT >= robTime(t)) {
    const amt = Math.round(rr(t.tt.loot[0], t.tt.loot[1]) / 10) * 10;
    const take = Math.min(amt, capNow() - player.loot);
    player.loot += take; t.cd = t.tt.cd; t.alarmed = false;
    save.stats.heists++; save.stats.best = Math.max(save.stats.best, take); persist();
    Snd.coin(); toast('+' + fmt(take) + (take < amt ? ' (الشنطة اتملت)' : ''), 'money');
    if (save.tut === 0) setTut(1);
    player.robTarget = null; player.robT = 0;
  }
}
function stopRob() { if (player.robTarget) { player.robTarget = null; player.robT = 0; } }
function sell() {
  if (player.loot <= 0) { toast('مفيش حاجة تتباع', ''); return; }
  if (wanted > 0) { toast('التاجر مش هيتعامل معاك والبوليس وراك!', 'bad'); return; }
  if (player.masked) { toast('اقلع القناع الأول، التاجر مبيتعاملش مع ملثمين', 'bad'); return; }
  save.cash += player.loot; save.stats.earned += player.loot;
  toast('بعت بـ ' + fmt(player.loot), 'money'); Snd.cash();
  player.loot = 0; if (save.tut <= 2) setTut(3); persist();
}
function enterSafe() {
  if (wanted > 0) { toast('مينفعش تدخل والبوليس وراك، هتكشف المخبأ!', 'bad'); return; }
  if (player.masked) { player.masked = false; player.mask.visible = false; }
  openShop();
}

// ---------------------------------------------------------------- update: AI
function updateCivs(dt, playing) {
  for (const c of civs) {
    const g = c.h.g;
    let sp = c.speed;
    const dx = player.pos.x - g.position.x, dz = player.pos.z - g.position.z, d = Math.hypot(dx, dz);
    if (playing && wanted > 0 && d < 10) { c.flee = 2; }
    if (c.flee > 0) { c.flee -= dt; sp = 3.6; const pp = perimPos(c.b, c.t); if ((pp[2] * dx + pp[3] * dz) * c.dir > 0) c.dir = -c.dir; }
    c.t += c.dir * sp * dt;
    const [x, z, ddx, ddz] = perimPos(c.b, c.t);
    g.position.set(x, 0.22, z);
    g.rotation.y = Math.atan2(ddx * c.dir, ddz * c.dir);
    animHuman(c.h, sp, dt);
    // witness
    c.cool -= dt;
    let seeing = false;
    if (playing && player.masked && wanted === 0 && c.cool <= 0 && d < 15 && los(x, z, player.pos.x, player.pos.z)) seeing = true;
    c.see = seeing ? c.see + dt : Math.max(0, c.see - dt);
    c.ex.visible = c.see > 0.05;
    if (c.see > 1.4) { c.see = 0; c.cool = 10; lastKnown.set(player.pos.x, player.pos.z); setWanted(1, 'مواطن شافك بالقناع وبلّغ!'); }
  }
}

function copSees(c) {
  const g = c.h.g, dx = player.pos.x - g.position.x, dz = player.pos.z - g.position.z, d = Math.hypot(dx, dz);
  if (d > (wanted > 0 ? 34 : 26)) return false;
  if (wanted === 0 && d > 5) { const fx = Math.sin(g.rotation.y), fz = Math.cos(g.rotation.y); if ((fx * dx + fz * dz) / d < 0.42) return false; }
  return los(g.position.x, g.position.z, player.pos.x, player.pos.z);
}
function desiredCops() { return [3, 4, 6, 8, 10, 12][wanted]; }
function updateCops(dt) {
  // spawn / despawn
  if (cops.length < desiredCops()) {
    for (let tries = 0; tries < 6; tries++) {
      const i = ri(0, NB), j = ri(0, NB), x = roadC(i), z = roadC(j), d = Math.hypot(x - player.pos.x, z - player.pos.z);
      if (d > 45 && d < 120 && !los(x, z, player.pos.x, player.pos.z)) { const c = spawnCop(x, z); if (wanted > 0) c.state = 'chase'; break; }
    }
  } else if (cops.length > desiredCops() && wanted === 0) {
    const c = cops.find((c) => c.state === 'patrol' && Math.hypot(c.h.g.position.x - player.pos.x, c.h.g.position.z - player.pos.z) > 60);
    if (c) removeCop(c);
  }
  // shared sight
  let anySee = false;
  for (const c of cops) {
    c.sightT -= dt;
    if (c.sightT <= 0) { c.sightT = 0.18 + R() * 0.08; c.see = copSees(c); }
    if (c.see) anySee = true;
  }
  if (wanted === 0 && player.masked && anySee) { lastKnown.set(player.pos.x, player.pos.z); setWanted(1, 'البوليس شافك بالقناع!'); }
  if (wanted > 0) {
    if (anySee) { seenT = 0; lastKnown.set(player.pos.x, player.pos.z); }
    else {
      seenT += dt;
      const need = (7 + 2.5 * wanted) * (1 - 0.13 * save.up.contacts) * (player.masked ? 1.25 : 0.7);
      if (seenT > need) { setWanted(wanted - 1); if (wanted > 0) toast('نجمة نزلت.. كمّل استخبى', 'good'); }
    }
    chaseFieldT -= dt;
    const [gx, gz] = cellOf(lastKnown.x, lastKnown.y); const src = gz * GN + gx;
    if (chaseFieldT <= 0 || src !== chaseSrc) { if (chaseFieldT <= 0 || src !== chaseSrc) { bfs([src], fieldChase); chaseSrc = src; chaseFieldT = 0.35; } }
  }
  const blink = Math.floor(time * 6) % 2;
  let nearest = 1e9;
  for (const c of cops.slice()) {
    const g = c.h.g, pos = g.position;
    let dirx = 0, dirz = 0, sp = 2.4;
    const dxp = player.pos.x - pos.x, dzp = player.pos.z - pos.z, dp = Math.hypot(dxp, dzp);
    if (c.state === 'chase') {
      sp = 5.4 + 0.35 * wanted;
      nearest = Math.min(nearest, dp);
      if (c.see && dp < 16) { dirx = dxp / dp; dirz = dzp / dp; c.wander = null; }
      else {
        const f = fieldDir(pos.x, pos.z, fieldChase);
        if (f && f[2] > 2) { dirx = f[0]; dirz = f[1]; c.wander = null; }
        else {
          // reached last known spot: search around it
          c.wanderT -= dt;
          if (!c.wander || c.wanderT <= 0) { c.wander = [lastKnown.x + rr(-14, 14), lastKnown.y + rr(-14, 14)]; c.wanderT = rr(2, 4); }
          const wx = c.wander[0] - pos.x, wz = c.wander[1] - pos.z, wd = Math.hypot(wx, wz) || 1; dirx = wx / wd; dirz = wz / wd; sp = 3.2;
        }
      }
    } else if (c.state === 'return') {
      const f = fieldDir(pos.x, pos.z, fieldRoad);
      if (f && f[2] > 0) { dirx = f[0]; dirz = f[1]; }
      else { c.state = 'patrol'; c.node = nearestNode(pos.x, pos.z); c.prev = null; }
    } else {
      // patrol between intersections
      const tx = roadC(c.node[0]) + 1.2, tz = roadC(c.node[1]) + 1.2, dx = tx - pos.x, dz = tz - pos.z, d = Math.hypot(dx, dz);
      if (d < 1.2) {
        const opts = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [c.node[0] + a, c.node[1] + b]).filter(([a, b]) => a >= 0 && b >= 0 && a <= NB && b <= NB && !(c.prev && c.prev[0] === a && c.prev[1] === b));
        c.prev = c.node; c.node = pick(opts);
      } else { dirx = dx / d; dirz = dz / d; }
    }
    // separation
    for (const o of cops) { if (o === c) continue; const sx = pos.x - o.h.g.position.x, sz = pos.z - o.h.g.position.z, sd = sx * sx + sz * sz; if (sd < 1.4 && sd > 1e-4) { dirx += sx / sd * 0.4; dirz += sz / sd * 0.4; } }
    const v = new THREE.Vector3(dirx, 0, dirz); if (v.lengthSq() > 1) v.normalize();
    pos.x += v.x * sp * dt; pos.z += v.z * sp * dt;
    collide(pos, 0.4);
    pos.y = groundY(pos.x, pos.z);
    if (v.lengthSq() > 0.01) g.rotation.y = angLerp(g.rotation.y, Math.atan2(v.x, v.z), 1 - Math.exp(-dt * 10));
    animHuman(c.h, v.length() * sp, dt);
    c.ex.visible = c.see && (c.state === 'chase' || player.masked);
    c.lightM.material = c.state === 'chase' ? (blink ? lightRed : lightBlue) : lightBlue;
    // stuck detection
    c.stuckT += dt;
    if (c.stuckT > 1.5) { const moved = Math.hypot(pos.x - c.lastP.x, pos.z - c.lastP.y); c.lastP.set(pos.x, pos.z); c.stuckT = 0; if (moved < 0.5 && v.lengthSq() > 0.01) { pos.x += rr(-1.5, 1.5); pos.z += rr(-1.5, 1.5); collide(pos, 0.4); } }
    // catching
    if (dp < 1.3 && (wanted > 0 || player.masked)) {
      if (wanted === 0) setWanted(1, 'البوليس مسكك متلبس!');
      c.catchT += dt;
      if (c.catchT > 0.55) { busted(); return; }
    } else c.catchT = Math.max(0, c.catchT - dt);
  }
  Snd.setSiren(wanted > 0 ? clamp(1 - nearest / 70, 0.02, 1) * 0.06 : 0);
}

function updateCars(dt) {
  for (const c of cars) {
    c.honkT -= dt;
    let block = false;
    const [cx, cz] = carXZ(c);
    const fx = c.axis === 'x' ? c.dir : 0, fz = c.axis === 'z' ? c.dir : 0;
    const check = (x, z) => { const dx = x - cx, dz = z - cz, ahead = dx * fx + dz * fz, lat = Math.abs(dx * fz - dz * fx); return ahead > 1.5 && ahead < 8 && lat < 1.6; };
    if (state === 'play' && check(player.pos.x, player.pos.z)) block = true;
    if (!block) for (const o of cars) { if (o === c) continue; const [ox, oz] = carXZ(o); if (check(ox, oz)) { block = true; break; } }
    if (!block) for (const k of civs) if (check(k.h.g.position.x, k.h.g.position.z)) { block = true; break; }
    if (!block) for (const k of cops) if (check(k.h.g.position.x, k.h.g.position.z)) { block = true; break; }
    if (block) { c.wait += dt; if (c.wait > 2.5 && !(state === 'play' && check(player.pos.x, player.pos.z))) block = false; }
    else c.wait = 0;
    c.v = lerp(c.v, block ? 0 : c.vmax, 1 - Math.exp(-dt * (block ? 6 : 1.5)));
    c.s += c.dir * c.v * dt;
    if (c.s > HALF + 25) c.s = -HALF - 25; if (c.s < -HALF - 25) c.s = HALF + 25;
    const [nx, nz] = carXZ(c); c.g.position.set(nx, 0, nz);
  }
}

// ---------------------------------------------------------------- camera
const camTarget = new THREE.Vector3();
function updateCamera(dt) {
  const head = new THREE.Vector3(player.pos.x, player.pos.y + 1.7, player.pos.z);
  if (!input.keys.mouse) { /* auto-follow when moving and not touching look */
    if (lookId === null && Math.hypot(player.vel.x, player.vel.z) > 2 && Math.abs(input.jx) < 0.6 && !player.robTarget) camYaw = angLerp(camYaw, player.yaw + Math.PI, 1 - Math.exp(-dt * 0.9));
  }
  const want = camDist * (portrait() ? 1.2 : 1);
  const dx = Math.sin(camYaw) * Math.cos(camPitch), dy = Math.sin(camPitch), dz = Math.cos(camYaw) * Math.cos(camPitch);
  let dist = want;
  const ex = head.x + dx * want, ez = head.z + dz * want;
  for (const b of colliders) { if (b.h < head.y + dy * want * 0.5) continue; const t = segEntry(head.x, head.z, ex, ez, b, 0); if (t >= 0 && t * want < dist) dist = Math.max(1.4, t * want - 0.35); }
  camTarget.set(head.x + dx * dist, head.y + dy * dist + 0.4, head.z + dz * dist);
  camera.position.lerp(camTarget, 1 - Math.exp(-dt * 14));
  camera.lookAt(head.x, head.y + 0.1, head.z);
  sun.position.set(player.pos.x + SUN_OFF.x, SUN_OFF.y, player.pos.z + SUN_OFF.z); sun.target.position.set(player.pos.x, 0, player.pos.z);
}
const portrait = () => innerHeight > innerWidth;

// ---------------------------------------------------------------- flow
function busted() {
  state = 'busted';
  Snd.bust(); Snd.setSiren(0);
  const fine = Math.floor(save.cash * 0.1);
  const lost = player.loot;
  save.cash -= fine; save.stats.busted++; persist();
  $('bustTxt').innerHTML = (lost > 0 ? 'البوليس صادر الغنيمة اللي معاك: <b style="color:#fff;direction:ltr;display:inline-block">' + fmt(lost) + '</b><br>' : '') + (fine > 0 ? 'ودفعت غرامة <b style="color:#fff;direction:ltr;display:inline-block">' + fmt(fine) + '</b> من فلوسك.' : 'المرة الجاية خليك أسرع، أو اقلع القناع وانت بعيد عن عينهم.');
  player.loot = 0; stopRob();
  show('busted'); $('hud').classList.add('hidden');
}
function respawn() {
  player.pos.set(safehouse.x, 0.22, safehouse.z + 1.5); player.vel.set(0, 0, 0); player.yaw = 0; camYaw = Math.PI;
  player.masked = false; player.mask.visible = false; player.stamina = maxStamina();
  wanted = 0; seenT = 0; last.w = -1;
  for (const c of cops.slice()) removeCop(c);
  for (const t of targets) t.alarmed = false;
}
const OVS = ['menu', 'help', 'pause', 'shop', 'busted', 'confirm', 'loading'];
let helpBack = 'menu';
function show(id) { for (const o of OVS) $(o).classList.toggle('hidden', o !== id); }
function hideAll() { for (const o of OVS) $(o).classList.add('hidden'); }
function startPlay() {
  hideAll(); $('hud').classList.remove('hidden'); state = 'play'; clock.getDelta(); onResize();
  camera.position.set(player.pos.x + Math.sin(camYaw) * 8, 5, player.pos.z + Math.cos(camYaw) * 8);
}
function openPause() {
  state = 'pause'; Snd.setSiren(0); input.action = false; input.sprint = false; input.jx = input.jy = 0; joyId = lookId = null; ui.joy.classList.remove('on');
  $('pStats').innerHTML = 'سرقت ' + save.stats.heists + ' مرة · كسبت ' + fmt(save.stats.earned) + ' · اتقبض عليك ' + save.stats.busted + ' مرة';
  syncToggles(); show('pause');
}
function resume() { startPlay(); }
function openShop() { state = 'shop'; Snd.setSiren(0); input.action = false; renderShop(); show('shop'); }
function renderShop() {
  $('shopCash').textContent = fmt(save.cash);
  $('upList').innerHTML = UPG.map((u) => {
    const l = save.up[u.id], max = l >= u.costs.length, cost = max ? 0 : u.costs[l];
    const pips = u.costs.map((_, i) => '<i class="' + (i < l ? 'on' : '') + '"></i>').join('');
    return '<div class="up"><div><h3>' + u.name + '</h3><p>' + u.desc + '</p><div class="pips">' + pips + '</div></div><button data-u="' + u.id + '"' + (max || save.cash < cost ? ' disabled' : '') + '>' + (max ? 'كامل' : fmt(cost)) + '</button></div>';
  }).join('');
}
$('upList').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-u]'); if (!b || b.disabled) return;
  const u = UPG.find((x) => x.id === b.dataset.u), l = save.up[u.id];
  if (l >= u.costs.length || save.cash < u.costs[l]) return;
  save.cash -= u.costs[l]; save.up[u.id]++; if (save.tut <= 3) setTut(4); persist(); Snd.cash(); renderShop();
});
function syncToggles() {
  const s = 'الصوت: ' + (save.sound ? 'شغال' : 'مقفول');
  $('mSound').textContent = s; $('pSound').textContent = s;
  $('pQual').textContent = 'الجودة: ' + (save.hq ? 'عالية' : 'خفيفة');
}
function menuStats() {
  $('menuStats').innerHTML = save.stats.heists > 0 ? '<span>الفلوس <b style="direction:ltr;display:inline-block">' + fmt(save.cash) + '</b></span><span>السرقات <b>' + save.stats.heists + '</b></span><span>أكبر سرقة <b style="direction:ltr;display:inline-block">' + fmt(save.stats.best) + '</b></span>' : '<span>مدينة على النيل، محلات مليانة فلوس، وبوليس صاحي.</span>';
}
function openMenu() { state = 'menu'; Snd.setSiren(0); menuStats(); syncToggles(); show('menu'); $('hud').classList.add('hidden'); }
const click = (id, fn) => $(id).addEventListener('click', () => { Snd.init(); Snd.click(); fn(); });
click('mPlay', () => startPlay());
click('mHelp', () => { helpBack = 'menu'; show('help'); });
click('hBack', () => { if (helpBack === 'pause') show('pause'); else show('menu'); });
click('mSound', () => { save.sound = !save.sound; Snd.setOn(save.sound); persist(); syncToggles(); });
click('pSound', () => { save.sound = !save.sound; Snd.setOn(save.sound); persist(); syncToggles(); });
click('pQual', () => { save.hq = !save.hq; persist(); applyQuality(); syncToggles(); });
click('pResume', () => resume());
click('pHelp', () => { helpBack = 'pause'; show('help'); });
click('pMenu', () => openMenu());
click('pReset', () => show('confirm'));
click('cNo', () => show('pause'));
click('cYes', () => { const snd = save.sound, hq = save.hq; save = defSave(); save.sound = snd; save.hq = hq; persist(); player.loot = 0; for (const t of targets) t.cd = 0; respawn(); openMenu(); });
click('sBack', () => startPlay());
click('bOk', () => { respawn(); startPlay(); });

// ---------------------------------------------------------------- main loop
const clock = new THREE.Clock();
let menuAng = 0, mapT = 0;
function onResize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = h > w ? 72 : 62; camera.updateProjectionMatrix();
  const mw = $('mapWrap').clientWidth || 140; const px = Math.round(mw * Math.min(2, window.devicePixelRatio || 1));
  if (mapC.width !== px) { mapC.width = mapC.height = px; }
}
addEventListener('resize', onResize);

function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (state === 'loading') return;
  time += dt;
  const playing = state === 'play';
  if (playing || state === 'menu') { updateCars(dt); updateCivs(dt, playing); }
  if (playing) {
    for (const t of targets) if (t.cd > 0) t.cd = Math.max(0, t.cd - dt);
    updatePlayer(dt); updateInteract(dt); updateCops(dt);
    if (state === 'play') {
      updateCamera(dt); updateHUD(dt);
      if (save.tut === 1 && wanted === 0) setTut(2);
      mapT -= dt; if (mapT <= 0) { mapT = 0.1; drawMap(); }
      const o = objective();
      if (last.obj !== o.text + (o.at ? 1 : 0)) { last.obj = o.text + (o.at ? 1 : 0); ui.obj.innerHTML = o.text; }
      if (o.at && Math.hypot(o.at.x - player.pos.x, o.at.z - player.pos.z) > 5) {
        arrow.visible = true; arrow.position.set(player.pos.x, player.pos.y + 2.75 + Math.sin(time * 4) * 0.08, player.pos.z);
        arrow.lookAt(o.at.x, player.pos.y + 2.75, o.at.z);
      } else arrow.visible = false;
    }
  } else if (state === 'menu') {
    arrow.visible = false;
    menuAng += dt * 0.05;
    camera.position.set(Math.cos(menuAng) * 95, 46, Math.sin(menuAng) * 95);
    camera.lookAt(0, 6, 0);
    sun.position.set(SUN_OFF.x, SUN_OFF.y, SUN_OFF.z); sun.target.position.set(0, 0, 0);
  }
  // marker animation
  const pulse = 0.18 + Math.sin(time * 3) * 0.06;
  for (const t of targets) {
    const avail = t.cd <= 0, locked = t.tt.tools > save.up.tools;
    t.beam.visible = avail && !locked; t.beam.material.opacity = pulse;
    t.ring.material.opacity = avail ? (locked ? 0.25 : 0.85) : 0.15;
    t.front.material.emissiveIntensity = t.alarmed ? (Math.floor(time * 8) % 2 ? 1.5 : 0.1) : 0.35;
  }
  for (const p of [safehouse, fence]) { p.beam.material.opacity = pulse + 0.05; }
  renderer.render(scene, camera);
}

// ---------------------------------------------------------------- boot
async function boot() {
  const bar = $('loadBar');
  try { await Promise.race([Promise.all([document.fonts.load('900 54px Cairo', 'كشك'), document.fonts.load('900 54px Cairo', 'ATM')]), new Promise((r) => setTimeout(r, 2500))]); } catch (e) { /* ignore */ }
  bar.style.width = '25%';
  await new Promise((r) => setTimeout(r, 30));
  buildWorld(); bar.style.width = '60%';
  placeMarker(safehouse); placeMarker(fence);
  await new Promise((r) => setTimeout(r, 30));
  buildNav(); bar.style.width = '80%';
  makePlayer(); spawnCivs(); spawnCars();
  respawn();
  applyQuality();
  bar.style.width = '100%';
  renderer.compile(scene, camera);
  state = 'menu'; openMenu();
}
frame();
boot().catch((e) => { $('loadTxt').textContent = 'حصلت مشكلة: ' + e.message; console.error(e); });

// debug hooks for automated testing
window.__game = { get state() { return state; }, player, cops, targets, setWanted: (n) => setWanted(n, 'test'), save: () => save, startPlay, fence, safehouse, input };
