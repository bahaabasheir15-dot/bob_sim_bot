// City, materials, day/night cycle, reflections.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { icon } from './icons.js';
import { hasKit, pickStyle, planBuilding, mergeBlock, addKitBlock, setCityNight } from './city.js';
import { G, R, rr, ri, pick, lerp, clamp, TAU, shuffle, NB, BLOCK, ROAD, P, WORLD, HALF, SW, roadC, groundY, TT, DRUGS, FD, FZ0 } from './core.js';

// ---------------------------------------------------------------- material helpers
const matCache = new Map();
export function mat(color, opts) {
  const k = color + (opts ? JSON.stringify(opts) : '');
  if (!matCache.has(k)) matCache.set(k, new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.85 }, opts || {})));
  return matCache.get(k);
}
export function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
const rep = (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const col = (hex) => new THREE.Color(hex);

function noisePaint(g, w, h, base, amount, n = 9000, size = 2) {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) {
    const v = Math.floor((R() - 0.5) * amount);
    g.fillStyle = v > 0 ? `rgba(255,255,255,${v / 255})` : `rgba(0,0,0,${-v / 255})`;
    g.fillRect(R() * w, R() * h, size, size);
  }
}

// facade textures: style 0 = old Cairo with wooden shutters, style 1 = modern glass
function facade(style) {
  const map = canvasTex(256, 256, (g) => {
    noisePaint(g, 256, 256, '#ffffff', 26, 5000, 2);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const x = i * 64, y = j * 64;
      g.fillStyle = 'rgba(0,0,0,.10)'; g.fillRect(x, y + 58, 64, 6);
      if (style === 0) {
        g.fillStyle = '#4a3b2e'; g.fillRect(x + 14, y + 10, 36, 42);
        g.fillStyle = '#5f7088'; g.fillRect(x + 16, y + 12, 32, 38);
        g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x + 16, y + 12, 32, 8);
        g.fillStyle = '#3c2f24'; g.fillRect(x + 31, y + 12, 2, 38);
        if ((i + j) % 3 === 0) { g.fillStyle = '#7b4d2a'; g.fillRect(x + 8, y + 10, 7, 42); g.fillRect(x + 49, y + 10, 7, 42); for (let s = 0; s < 8; s++) { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + 8, y + 12 + s * 5, 7, 1); g.fillRect(x + 49, y + 12 + s * 5, 7, 1); } }
        g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x + 10, y + 52, 44, 4);
      } else {
        g.fillStyle = '#41536b'; g.fillRect(x + 3, y + 6, 58, 50);
        g.fillStyle = '#6f87a6'; g.fillRect(x + 3, y + 6, 58, 16);
        g.fillStyle = '#2c3646'; g.fillRect(x + 31, y + 6, 2, 50);
      }
    }
  });
  rep(map);
  // roughness (G) and metalness (B)
  const rm = canvasTex(256, 256, (g) => {
    g.fillStyle = 'rgb(0,235,0)'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const x = i * 64, y = j * 64;
      g.fillStyle = 'rgb(0,30,170)';
      if (style === 0) g.fillRect(x + 16, y + 12, 32, 38); else g.fillRect(x + 3, y + 6, 58, 50);
    }
  }, false);
  rep(rm);
  const emi = canvasTex(256, 256, (g) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      if (R() < 0.45) {
        const c = pick(['#ffbf66', '#ffd28f', '#ffe2b0', '#fff0d6', '#ffcf9e', '#cfe3ff']);
        const gr = g.createLinearGradient(0, j * 64, 0, j * 64 + 60); gr.addColorStop(0, c); gr.addColorStop(1, '#7a5a30');
        g.fillStyle = gr;
        if (style === 0) g.fillRect(i * 64 + 16, j * 64 + 12, 32, 38); else g.fillRect(i * 64 + 3, j * 64 + 6, 58, 50);
      }
    }
  });
  rep(emi);
  return new THREE.MeshStandardMaterial({ map, roughnessMap: rm, metalnessMap: rm, roughness: 1, metalness: 1, emissiveMap: emi, emissive: 0xffffff, emissiveIntensity: 0.3, vertexColors: true, envMapIntensity: 1.2 });
}

function signTex(text, bg, fg) {
  return canvasTex(256, 96, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12);
    g.fillStyle = fg; g.font = '900 54px Cairo, Tahoma, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.direction = 'rtl'; g.fillText(text, w / 2, h / 2 + 4);
  });
}
export const glowTex = canvasTex(128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});

// ---------------------------------------------------------------- geometry builder
export class Geo {
  constructor() { this.P = []; this.N = []; this.U = []; this.C = []; }
  quad(a, b, c, d, n, ua, ub, uc, ud, cl) {
    for (const [p, u] of [[a, ua], [b, ub], [c, uc], [a, ua], [c, uc], [d, ud]]) { this.P.push(p[0], p[1], p[2]); this.N.push(n[0], n[1], n[2]); this.U.push(u[0], u[1]); this.C.push(cl.r, cl.g, cl.b); }
  }
  box(x0, y0, z0, x1, y1, z1, cl, opt = {}) {
    const su = opt.su || 0, sv = opt.sv || 0, ou = opt.ou || 0, ov = opt.ov || 0, tu = opt.tu || 0, colTop = opt.colTop || cl;
    const w = x1 - x0, d = z1 - z0, h = y1 - y0;
    const uv = (len) => [[ou, ov], [ou + len * su, ov], [ou + len * su, ov + h * sv], [ou, ov + h * sv]];
    if (opt.sides !== false) {
      let u = uv(w);
      this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], ...u, cl);
      this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], ...u, cl);
      u = uv(d);
      this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], ...u, cl);
      this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], ...u, cl);
    }
    if (opt.top !== false) {
      const t = (x, z) => [x * tu, z * tu];
      this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], t(x0, z1), t(x1, z1), t(x1, z0), t(x0, z0), colTop);
    }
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

// ---------------------------------------------------------------- sky + environment
const skyU = {
  sunDir: { value: new THREE.Vector3(-1, 0.1, 0.3).normalize() },
  top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, low: { value: new THREE.Color() },
  sunCol: { value: new THREE.Color() }, night: { value: 0 },
};
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
  vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader: `varying vec3 vP; uniform vec3 sunDir, top, mid, low, sunCol; uniform float night;
    float h3(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164)))*43758.5453); }
    void main(){ float h = vP.y;
      vec3 c = mix(low, mid, smoothstep(-0.05,0.15,h)); c = mix(c, top, smoothstep(0.12,0.7,h));
      float s = max(dot(vP, sunDir),0.0);
      c += sunCol*(pow(s,18.0)*0.6 + pow(s,1200.0)*3.0);
      vec3 md = -sunDir; float m = max(dot(vP, md),0.0);
      c += vec3(0.75,0.8,1.0)*pow(m,2400.0)*2.5*night + vec3(0.15,0.2,0.35)*pow(m,24.0)*0.4*night;
      vec3 q = floor(vP*260.0); float st = step(0.9975, h3(q)) * smoothstep(0.02,0.3,h) * night;
      c += vec3(st)*(0.6+0.4*h3(q+1.0));
      gl_FragColor = vec4(c,1.0); }`,
});
let pmrem = null, envRT = null, envScene = null, envT = 0, envNight = -1;

// ---------------------------------------------------------------- build
const props = { trees: [], pines: [], tlights: [], tanks: [], acs: [], dishes: [], palms: [], lights: [], dashes: [], zebra: [], balc: [], shops: [], awn: [] };
const dyn = {}; // dynamic materials updated by the day/night cycle
export const W = dyn;

export function buildWorld(scene, renderer) {
  scene.fog = new THREE.Fog(0xe9a47c, 70, 320);
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat));
  envScene = new THREE.Scene(); envScene.add(new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat));
  pmrem = new THREE.PMREMGenerator(renderer);

  const facades = [facade(0), facade(1)];
  dyn.facades = facades;
  const walls = [new Geo(), new Geo()], stone = new Geo(), walk = new Geo();
  const palette = ['#f2d08f', '#e8b878', '#e0976a', '#f5e6c8', '#d9b48a', '#cf8a62', '#f0c2b0', '#e6d6b8', '#d99a86', '#f4dca8', '#bcd6cf', '#e8a2a0', '#a9c7e0'];
  const PARKS = { '1,1': 'safe', '6,5': 'fence', '4,0': 'park', '3,6': 'park', '0,5': 'market', '3,3': 'hq', '7,1': 'park', '0,7': 'park', '7,7': 'park' };
  for (let i = 0; i < NB; i++) for (let j = 0; j < NB; j++) {
    const x0 = -HALF + ROAD + i * P, z0 = -HALF + ROAD + j * P;
    const b = { i, j, x0, z0, x1: x0 + BLOCK, z1: z0 + BLOCK, type: PARKS[i + ',' + j] || 'city' };
    G.blocks.push(b);
    walk.box(x0, 0, z0, b.x1, 0.22, b.z1, col('#cfc6b8'), { tu: 0.5 });
    if (b.type !== 'city') { stone.box(x0 + SW, 0.22, z0 + SW, b.x1 - SW, 0.26, b.z1 - SW, col('#5d7a3a'), { colTop: col('#6f8f45') }); continue; }
    const ix0 = x0 + SW, iz0 = z0 + SW, ix1 = b.x1 - SW, iz1 = b.z1 - SW;
    const lots = [];
    if (R() < 0.24) lots.push({ x0: ix0, z0: iz0, x1: ix1, z1: iz1, big: true, faces: ['+x', '-x', '+z', '-z'] });
    else {
      const half = (ix1 - ix0 - 1) / 2;
      for (let a = 0; a < 2; a++) for (let c = 0; c < 2; c++) lots.push({ x0: ix0 + a * (half + 1), z0: iz0 + c * (half + 1), x1: ix0 + a * (half + 1) + half, z1: iz0 + c * (half + 1) + half, big: false, faces: [a ? '+x' : '-x', c ? '+z' : '-z'] });
    }
    for (const L of lots) {
      // snap the lot to the kit's 2 m grid
      const nx = Math.floor((L.x1 - L.x0) / 2), nz = Math.floor((L.z1 - L.z0) / 2);
      const mx = (L.x0 + L.x1) / 2, mz = (L.z0 + L.z1) / 2;
      L.x0 = mx - nx; L.x1 = mx + nx; L.z0 = mz - nz; L.z1 = mz + nz;
      const kit = pickStyle(L.big), style = kit === 'metal' ? 1 : 0;
      const h = L.big ? rr(14, 30) : 7 + Math.pow(R(), 1.6) * 26;
      const floors = Math.max(2, Math.round((h - 0.22) / 3)), hh = 0.22 + floors * 3;
      const tint = col(style ? pick(['#d8dde2', '#c9d1d8', '#e6e2da']) : pick(kit === 'brick' ? ['#c87a5a', '#b8684a', '#d89878', '#a86048'] : palette));
      const roof = col('#5a5650');
      // plain textured box: shown far away (and casts the shadow), the kit walls cover it near the camera
      const I = 0.25;
      const B = Object.assign({}, L, { h: hh + 1, block: b, used: false, style, kit, floors });
      B.core = [L.x0 + I, L.z0 + I, L.x1 - I, hh + 0.4, L.z1 - I, tint, roof]; // emitted after the shops cut their rooms
      G.buildings.push(B); G.colliders.push(B);
      for (let k = ri(1, 3); k > 0; k--) props.tanks.push([rr(L.x0 + 1.2, L.x1 - 1.2), hh + 0.4, rr(L.z0 + 1.2, L.z1 - 1.2)]);
      for (let k = ri(0, 3); k > 0; k--) props.acs.push([rr(L.x0 + 1, L.x1 - 1), hh + 0.4, rr(L.z0 + 1, L.z1 - 1), R() * TAU]);
      for (let k = ri(0, 2); k > 0; k--) props.dishes.push([rr(L.x0 + 1, L.x1 - 1), hh + 0.4, rr(L.z0 + 1, L.z1 - 1), R() * TAU]);
    }
  }
  // street lights two per block side
  for (const b of G.blocks) for (const f of [0.28, 0.72]) {
    props.lights.push([lerp(b.x0, b.x1, f), b.z0 + 0.5, 0]);
    props.lights.push([lerp(b.x0, b.x1, f), b.z1 - 0.5, Math.PI]);
    props.lights.push([b.x0 + 0.5, lerp(b.z0, b.z1, f), -Math.PI / 2]);
    props.lights.push([b.x1 - 0.5, lerp(b.z0, b.z1, f), Math.PI / 2]);
  }
  // road paint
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
        for (let k = -2.5; k <= 2.5; k += 1) { props.zebra.push([cq + off, c + k * 1.8, 0]); props.zebra.push([c + k * 1.8, cq + off, 1]); }
      }
    }
  }
  const plain = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
  const st = stone.mesh(plain); st.receiveShadow = true; st.castShadow = true; scene.add(st);
  const tileMap = rep(canvasTex(256, 256, (g) => {
    noisePaint(g, 256, 256, '#d9d2c6', 30, 6000, 2);
    g.strokeStyle = 'rgba(60,50,40,.35)'; g.lineWidth = 3;
    for (let k = 0; k <= 256; k += 64) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, 256); g.stroke(); g.beginPath(); g.moveTo(0, k); g.lineTo(256, k); g.stroke(); }
  }));
  const wk = walk.mesh(new THREE.MeshStandardMaterial({ map: tileMap, vertexColors: true, roughness: 0.85 })); wk.receiveShadow = true; scene.add(wk);

  // asphalt
  const asphMap = rep(canvasTex(512, 512, (g) => {
    noisePaint(g, 512, 512, '#47474d', 40, 30000, 2);
    for (let i = 0; i < 18; i++) { g.fillStyle = `rgba(0,0,0,${rr(0.05, 0.14)})`; g.beginPath(); g.ellipse(R() * 512, R() * 512, rr(20, 70), rr(10, 40), R() * 3, 0, TAU); g.fill(); }
    g.strokeStyle = 'rgba(20,20,22,.5)'; g.lineWidth = 1.2;
    for (let i = 0; i < 14; i++) { let x = R() * 512, y = R() * 512; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += rr(-14, 14); y += rr(-14, 14); g.lineTo(x, y); } g.stroke(); }
  }));
  asphMap.repeat.set((WORLD + 30) / 10, (WORLD + 30) / 10);
  const asphRough = rep(canvasTex(256, 256, (g) => noisePaint(g, 256, 256, 'rgb(200,200,200)', 90, 9000, 3), false));
  asphRough.repeat.copy(asphMap.repeat);
  const asph = new THREE.Mesh(new THREE.PlaneGeometry(WORLD + 8, WORLD + 8), new THREE.MeshStandardMaterial({ map: asphMap, roughnessMap: asphRough, roughness: 1, metalness: 0 }));
  asph.rotation.x = -Math.PI / 2; asph.receiveShadow = true; scene.add(asph);
  dyn.asphalt = asph.material;
  const sandMap = rep(canvasTex(256, 256, (g) => noisePaint(g, 256, 256, '#c9a271', 40, 12000, 2)));
  sandMap.repeat.set(200, 200);
  // far shores: desert with the pyramids to the west, the other city to the east
  const shoreM = new THREE.MeshStandardMaterial({ map: sandMap, roughness: 1 });
  for (const [x0, x1] of [[-1400, -HALF - 230], [HALF + 128, 1400]]) { const d = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, 2400), shoreM); d.rotation.x = -Math.PI / 2; d.position.set((x0 + x1) / 2, 0.3, 0); scene.add(d); }
  const edge = new Geo(), E = HALF + 2, ec = col('#a8907a');
  edge.box(-E, 0, FZ0 - 3, E, 1.6, FZ0 - 2, ec); edge.box(-E - 1, 0, FZ0 - 2, -E, 1.1, -E, ec); edge.box(E, 0, FZ0 - 2, E + 1, 1.1, -E, ec); edge.box(-E, 0, E, E, 1.1, E + 1, ec); edge.box(-E - 1, 0, -E, -E, 1.1, E, ec); edge.box(E, 0, -E, E + 1, 1.1, E, ec);
  scene.add(edge.mesh(plain));

  // the Nile with moving normal map (reflects the sky)
  const nrm = rep(canvasTex(256, 256, (g) => {
    const img = g.createImageData(256, 256);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
      const a = Math.sin(x * 0.098 + Math.sin(y * 0.05) * 2) * 0.5 + Math.sin(y * 0.147 + x * 0.03) * 0.5;
      const b = Math.cos(y * 0.11 + Math.sin(x * 0.07) * 2) * 0.5 + Math.cos(x * 0.21 - y * 0.04) * 0.3;
      const i = (y * 256 + x) * 4; img.data[i] = 128 + a * 40; img.data[i + 1] = 128 + b * 40; img.data[i + 2] = 255; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }, false));
  nrm.repeat.set(10, 200);
  const water = new THREE.MeshStandardMaterial({ color: 0x1e4d66, roughness: 0.06, metalness: 0.25, normalMap: nrm, normalScale: new THREE.Vector2(0.35, 0.35), envMapIntensity: 1.5 });
  // the city sits on an island: water all around
  nrm.repeat.set(120, 120);
  const river = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), water);
  river.rotation.x = -Math.PI / 2; river.position.set(0, -0.7, 0); scene.add(river);
  dyn.waterNrm = nrm;
  const bank = new Geo(), qc = col('#b8a283'), E2 = HALF + 4;
  bank.box(-E2, -2, FZ0 - 4, E2, 0, FZ0 - 2, qc); bank.box(-E2, -2, E2 - 2, E2, 0, E2, qc);
  bank.box(-E2, -2, FZ0 - 4, -E2 + 2, 0, E2, qc); bank.box(E2 - 2, -2, FZ0 - 4, E2, 0, E2, qc);
  bank.box(HALF + 125, -2, -1200, HALF + 128, 0.6, 1200, col('#bfa684'));
  scene.add(bank.mesh(plain));
  buildBridge(scene, plain);
  const far = new Geo();
  for (let k = 0; k < 30; k++) { const z = -380 + k * 26 + rr(-6, 6), w = rr(8, 16), h = rr(14, 70); far.box(HALF + 140, 0, z, HALF + 140 + w, h, z + w, col(pick(palette)), { su: 1 / 16, sv: 1 / 14 }); }
  scene.add(far.mesh(facades[1]));
  // Cairo tower silhouette across the river
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.4, 110, 12), mat('#c8b89c', { roughness: 0.7 }));
  tower.position.set(HALF + 175, 55, -40); scene.add(tower);
  const towerTop = new THREE.Mesh(new THREE.CylinderGeometry(5, 3, 8, 12), mat('#8f7f68')); towerTop.position.set(HALF + 175, 112, -40); scene.add(towerTop);
  const pyrMap = rep(canvasTex(256, 256, (g) => { noisePaint(g, 256, 256, '#d9a86c', 60, 9000, 3); g.strokeStyle = 'rgba(90,60,30,.35)'; for (let y = 0; y < 256; y += 10) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); } }));
  for (const [x, z, s] of [[-HALF - 330, -60, 95], [-HALF - 300, 70, 80], [-HALF - 260, 160, 42]]) {
    const p = new THREE.Mesh(new THREE.ConeGeometry(s * 1.05, s, 4, 1), new THREE.MeshStandardMaterial({ map: pyrMap, roughness: 1, flatShading: true }));
    p.position.set(x, s / 2 - 1, z); p.rotation.y = Math.PI / 4; scene.add(p);
  }
  for (let k = 0; k < 18; k++) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(rr(30, 70), 12, 6, 0, TAU, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ map: sandMap, roughness: 1 }));
    const a = rr(Math.PI * 0.75, Math.PI * 1.25), r = rr(HALF + 330, HALF + 520);
    d.position.set(Math.cos(a) * r, -2, Math.sin(a) * r); d.scale.y = rr(0.12, 0.3); scene.add(d);
  }

  buildPlaces(scene, plain);
  placeTargets(scene);
  // building cores (plain textured boxes seen far away), with the walk-in shop rooms cut out of the ground floor
  for (const B of G.buildings) {
    const [x0, z0, x1, y1, z1, tint, roof] = B.core, o = { su: 1 / 8, sv: 1 / 12, colTop: roof }, w = walls[B.style];
    if (!B.room) { w.box(x0, 0.22, z0, x1, y1, z1, tint, o); continue; }
    for (const q of cutRect({ x0, z0, x1, z1 }, B.room.rect)) w.box(q.x0, 0.22, q.z0, q.x1, 3.22, q.z1, tint, { su: 1 / 8, sv: 1 / 12, top: false });
    w.box(x0, 3.22, z0, x1, y1, z1, tint, { ...o, ov: 3 / 12 });
  }
  for (let s = 0; s < 2; s++) { const m = walls[s].mesh(facades[s]); m.castShadow = true; m.receiveShadow = true; scene.add(m); }
  placeHides(scene, plain);
  placeStreetLife(scene, plain);
  addTrafficLights();
  buildKitCity(scene);
  buildInstances(scene);
  updateDayNight(0, true);
}

function buildKitCity(scene) {
  if (!hasKit()) { for (const B of G.buildings) addShops(B); return; }
  let tris = 0;
  for (const b of G.blocks) {
    const list = [];
    for (const B of G.buildings) if (B.block === b) planBuilding(B, list, props.awn);
    if (!list.length) continue;
    const { mesh, tris: t } = mergeBlock(list); tris += t;
    scene.add(mesh); addKitBlock(mesh, (b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2);
  }
  G.kitTris = tris;
}

function faceStart(B, f) {
  // returns origin corner, along-direction and outward normal, matching Geo.box uv orientation
  if (f === '+z') return { ox: B.x0, oz: B.z1, ax: 1, az: 0, nx: 0, nz: 1, len: B.x1 - B.x0 };
  if (f === '-z') return { ox: B.x1, oz: B.z0, ax: -1, az: 0, nx: 0, nz: -1, len: B.x1 - B.x0 };
  if (f === '+x') return { ox: B.x1, oz: B.z1, ax: 0, az: -1, nx: 1, nz: 0, len: B.z1 - B.z0 };
  return { ox: B.x0, oz: B.z0, ax: 0, az: 1, nx: -1, nz: 0, len: B.z1 - B.z0 };
}
function addShops(B) {
  for (const f of B.faces) {
    if (R() < 0.45) continue;
    const s = faceStart(B, f), cells = Math.floor(s.len / 4);
    for (let k = 0; k < cells; k++) {
      if (R() < 0.35) continue;
      const along = (k + 0.5) * 4, x = s.ox + s.ax * along, z = s.oz + s.az * along, ry = Math.atan2(s.nx, s.nz);
      props.shops.push([x + s.nx * 0.06, z + s.nz * 0.06, ry]);
      props.awn.push([x + s.nx * 0.6, z + s.nz * 0.6, ry, pick(['#b23a3a', '#2f6f8f', '#c98b2b', '#3f7f4f', '#7a3f8f', '#d9d2c0'])]);
    }
  }
}

export function addSign(scene, text, bg, fg, x, y, z, rotY, w = 4) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.375), new THREE.MeshStandardMaterial({ map: signTex(text, bg, fg), roughness: 0.6 }));
  m.material.emissiveMap = m.material.map; m.material.emissive = new THREE.Color(0xffffff); m.material.emissiveIntensity = 0.5;
  m.position.set(x, y, z); m.rotation.y = rotY; scene.add(m);
  (dyn.signs = dyn.signs || []).push(m.material);
  return m;
}

function buildPlaces(scene, plain) {
  const blocks = G.blocks;
  const sb = blocks.find((b) => b.type === 'safe'), fb = blocks.find((b) => b.type === 'fence'), mb = blocks.find((b) => b.type === 'market');
  {
    const cx = (sb.x0 + sb.x1) / 2, cz = (sb.z0 + sb.z1) / 2;
    const g = new Geo(), H = { x0: cx - 5, z0: cz - 7, x1: cx + 5, z1: cz + 1, h: 5.2 };
    g.box(H.x0, 0.22, H.z0, H.x1, H.h, H.z1, col('#e9dcc4'), { colTop: col('#8e7d6a') });
    g.box(cx - 1.3, 0.22, H.z1, cx + 1.3, 3.2, H.z1 + 0.15, col('#2f6fd6'));
    g.box(H.x0 - 0.3, H.h, H.z0 - 0.3, H.x1 + 0.3, H.h + 0.4, H.z1 + 0.3, col('#7a6a58'));
    const m = g.mesh(plain); m.castShadow = true; m.receiveShadow = true; scene.add(m);
    G.colliders.push(H);
    G.safehouse = { x: cx, z: H.z1 + 1.8, color: 0x4da3ff, css: '#4da3ff' };
    addSign(scene, 'المخبأ', '#1f4fa3', '#fff', cx, 4.1, H.z1 + 0.18, 0);
    for (let k = 0; k < 7; k++) props.palms.push([rr(sb.x0 + 4, sb.x1 - 4), rr(cz + 5, sb.z1 - 4)]);
  }
  {
    const cx = (fb.x0 + fb.x1) / 2, cz = (fb.z0 + fb.z1) / 2, g = new Geo();
    for (const [dx, dz] of [[-3, -2], [3, -2], [-3, 2], [3, 2]]) g.box(cx + dx - 0.12, 0.22, cz + dz - 0.12, cx + dx + 0.12, 3, cz + dz + 0.12, col('#6b4a2d'));
    g.box(cx - 2.6, 0.22, cz - 1.4, cx + 2.6, 1.1, cz + 0.4, col('#8a5a32'));
    const m = g.mesh(plain); m.castShadow = true; scene.add(m);
    const tent = new THREE.Mesh(new THREE.ConeGeometry(4.6, 1.8, 4), mat('#1f8a52', { flatShading: true }));
    tent.position.set(cx, 3.8, cz); tent.rotation.y = Math.PI / 4; tent.scale.z = 0.75; tent.castShadow = true; scene.add(tent);
    for (let k = 0; k < 6; k++) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), mat(pick(['#a87447', '#8e6037', '#b88a52']))); c.position.set(cx + rr(-2.2, 2.2), 0.62, cz + rr(-1.6, 1.6) - 0.2); c.rotation.y = R(); c.castShadow = true; scene.add(c); }
    G.colliders.push({ x0: cx - 2.7, z0: cz - 1.5, x1: cx + 2.7, z1: cz + 0.5, h: 1.2 });
    G.fence = { x: cx, z: cz + 2.4, color: 0x3dff8a, css: '#3dff8a' };
    addSign(scene, 'التاجر', '#145c36', '#fff', cx, 3.0, cz + 2.05, 0, 3.4);
    for (let k = 0; k < 8; k++) { const a = R() * TAU, r = rr(7, 10); props.palms.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); }
  }
  {
    // black market: a dim yard with a parked van and crates
    const cx = (mb.x0 + mb.x1) / 2, cz = (mb.z0 + mb.z1) / 2, g = new Geo();
    const wc = col('#7d6e60');
    g.box(mb.x0 + SW, 0.22, mb.z0 + SW, mb.x1 - SW, 3.2, mb.z0 + SW + 0.4, wc);
    g.box(mb.x0 + SW, 0.22, mb.z0 + SW, mb.x0 + SW + 0.4, 3.2, mb.z1 - SW, wc);
    g.box(mb.x1 - SW - 0.4, 0.22, mb.z0 + SW, mb.x1 - SW, 3.2, cz - 3, wc);
    g.box(mb.x1 - SW - 0.4, 0.22, cz + 3, mb.x1 - SW, 3.2, mb.z1 - SW, wc);
    g.box(mb.x0 + SW, 0.22, mb.z1 - SW - 0.4, mb.x1 - SW, 3.2, mb.z1 - SW, wc);
    const m = g.mesh(plain); m.castShadow = true; m.receiveShadow = true; scene.add(m);
    for (const w of [[mb.x0 + SW, mb.z0 + SW, mb.x1 - SW, mb.z0 + SW + 0.4], [mb.x0 + SW, mb.z0 + SW, mb.x0 + SW + 0.4, mb.z1 - SW], [mb.x1 - SW - 0.4, mb.z0 + SW, mb.x1 - SW, cz - 3], [mb.x1 - SW - 0.4, cz + 3, mb.x1 - SW, mb.z1 - SW], [mb.x0 + SW, mb.z1 - SW - 0.4, mb.x1 - SW, mb.z1 - SW]]) G.colliders.push({ x0: w[0], z0: w[1], x1: w[2], z1: w[3], h: 3.2 });
    const van = new Geo(); van.box(cx - 3.5, 0.6, cz - 1.1, cx + 1.5, 3, cz + 1.1, col('#2b2b30')); van.box(cx + 1.5, 0.6, cz - 1.1, cx + 3.3, 2.2, cz + 1.1, col('#2b2b30'));
    const vm = van.mesh(plain); vm.castShadow = true; scene.add(vm);
    for (const [x, z] of [[cx - 2.4, cz - 1.1], [cx - 2.4, cz + 1.1], [cx + 2.2, cz - 1.1], [cx + 2.2, cz + 1.1]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.3, 14), mat('#111')); w.rotation.x = Math.PI / 2; w.position.set(x, 0.67, z); scene.add(w); }
    G.colliders.push({ x0: cx - 3.5, z0: cz - 1.2, x1: cx + 3.3, z1: cz + 1.2, h: 3 });
    for (let k = 0; k < 7; k++) { const c = new THREE.Mesh(new THREE.BoxGeometry(1, 0.7, 0.7), mat(pick(['#3d4a33', '#4a3d2e', '#2e3a44']))); c.position.set(cx + rr(-3, 3), 0.57 + (k > 4 ? 0.7 : 0), cz + 2.6 + rr(-0.3, 0.6)); c.rotation.y = rr(-0.3, 0.3); c.castShadow = true; scene.add(c); }
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff9a3a })); lamp.position.set(cx + 1, 3.3, cz + 1.4); scene.add(lamp);
    G.market = { x: cx + 1, z: cz + 4, color: 0xff7a1a, css: '#ff7a1a', dealer: [cx + 1, cz + 3.2] };
    for (let k = 0; k < 4; k++) props.palms.push([rr(mb.x0 + 5, mb.x1 - 5), rr(mb.z0 + 5, cz - 4)]);
  }
  buildHQ(scene, plain, blocks.find((b) => b.type === 'hq'));
  buildForest(scene, plain);
  for (const b of blocks.filter((b) => b.type === 'park')) {
    for (let k = 0; k < 6; k++) props.palms.push([rr(b.x0 + 4, b.x1 - 4), rr(b.z0 + 4, b.z1 - 4)]);
    for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU, r = rr(7.5, 10); props.trees.push([(b.x0 + b.x1) / 2 + Math.cos(a) * r, (b.z0 + b.z1) / 2 + Math.sin(a) * r, rr(0.8, 1.2), 0]); }
    const g2 = new Geo(), cx2 = (b.x0 + b.x1) / 2, cz2 = (b.z0 + b.z1) / 2;
    // paths, flower beds and hedges
    g2.box(cx2 - 0.9, 0.26, b.z0 + SW, cx2 + 0.9, 0.28, b.z1 - SW, col('#d8c8a8')); g2.box(b.x0 + SW, 0.26, cz2 - 0.9, b.x1 - SW, 0.28, cz2 + 0.9, col('#d8c8a8'));
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const fx = cx2 + sx * 6.5, fz = cz2 + sz * 6.5;
      g2.box(fx - 1.6, 0.26, fz - 1.6, fx + 1.6, 0.45, fz + 1.6, col('#7a4a2a'));
      for (let q = 0; q < 9; q++) g2.box(fx - 1.3 + (q % 3) * 1, 0.45, fz - 1.3 + Math.floor(q / 3) * 1, fx - 0.9 + (q % 3) * 1, 0.75, fz - 0.9 + Math.floor(q / 3) * 1, col(pick(['#ff5a7a', '#ffd23d', '#ff8a3d', '#c77dff', '#ffffff'])));
      g2.box(cx2 + sx * 2.2 - 0.9, 0.26, cz2 + sz * 4 - 0.25, cx2 + sx * 2.2 + 0.9, 0.7, cz2 + sz * 4 + 0.25, col('#7a5a3a'));
    }
    for (const sz of [-1, 1]) g2.box(b.x0 + SW + 0.2, 0.26, (sz < 0 ? b.z0 + SW : b.z1 - SW - 0.7), cx2 - 1.2, 1.0, (sz < 0 ? b.z0 + SW + 0.7 : b.z1 - SW), col('#3f7a32'));
    const m2 = g2.mesh(plain); m2.receiveShadow = true; m2.castShadow = true; scene.add(m2);
    const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
    const fnt = new THREE.Mesh(new THREE.CylinderGeometry(3, 3.3, 0.7, 24), mat('#cdbfa8')); fnt.position.set(cx, 0.55, cz); fnt.castShadow = true; scene.add(fnt);
    const wtr = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.7, 0.1, 24), new THREE.MeshStandardMaterial({ color: 0x2f7fa4, roughness: 0.05, metalness: 0.3 })); wtr.position.set(cx, 0.88, cz); scene.add(wtr);
    G.colliders.push({ x0: cx - 3, z0: cz - 3, x1: cx + 3, z1: cz + 3, h: 0.9 });
  }
}

// ---------------------------------------------------------------- targets
const faceN = { '+x': [1, 0], '-x': [-1, 0], '+z': [0, 1], '-z': [0, -1] };
const TEX_SIGN = {};
// rectangle A minus rectangle C (axis aligned): up to four pieces
export function cutRect(A, C) {
  const x0 = Math.max(A.x0, C.x0), x1 = Math.min(A.x1, C.x1), z0 = Math.max(A.z0, C.z0), z1 = Math.min(A.z1, C.z1);
  if (x1 <= x0 || z1 <= z0) return [A];
  const out = [{ x0: A.x0, z0: A.z0, x1: x0, z1: A.z1 }, { x0: x1, z0: A.z0, x1: A.x1, z1: A.z1 }, { x0, z0: A.z0, x1, z1: z0 }, { x0, z0: z1, x1, z1: A.z1 }];
  return out.filter((q) => q.x1 - q.x0 > 0.01 && q.z1 - q.z0 > 0.01);
}
// walk-in shop rooms: width along the street (whole 2 m kit modules) and depth into the building
const ROOM = { kiosk: { w: 6, d: 4.2 }, jewel: { w: 8, d: 5.5 }, bank: { w: 10, d: 7 }, hardware: { w: 8, d: 5.6 } };
// position in the room's own frame: x along the shop front, z out of it (inside the room z < 0)
export function roomLocal(t, x, z) { const r = t.room, dx = x - r.cx, dz = z - r.cz; return [dx * r.nz - dz * r.nx, dx * r.nx + dz * r.nz]; }
export function inRoom(t, x, z, m = 0) { if (!t.room) return false; const [lx, lz] = roomLocal(t, x, z); return Math.abs(lx) < t.room.H - m && lz < -m && lz > -t.room.D + m; }
function placeTargets(scene) {
  const want = [['bank', 4], ['jewel', 7], ['hardware', 6], ['atm', 9], ['kiosk', 12]];
  const pool = shuffle(G.buildings.slice());
  const avoid = [G.safehouse, G.fence, G.market, G.hq, G.farms.hash.a, G.farms.coke.a, G.farms.shabu.a];
  for (const [type, n] of want) {
    let got = 0;
    const order = type === 'bank' ? pool.filter((b) => b.big).concat(pool.filter((b) => !b.big)) : pool;
    for (const b of order) {
      if (got >= n) break;
      if (b.used) continue;
      const f = pick(b.faces), [nx, nz] = faceN[f];
      let cx = nx ? (nx > 0 ? b.x1 : b.x0) : (b.x0 + b.x1) / 2;
      let cz = nz ? (nz > 0 ? b.z1 : b.z0) : (b.z0 + b.z1) / 2;
      let room = null;
      if (ROOM[type]) {
        // the room takes whole kit modules of this face, as near the middle as they fit
        const s = faceStart(b, f), deep = nx ? b.x1 - b.x0 : b.z1 - b.z0;
        const Wd = Math.min(ROOM[type].w, s.len - 4), D = Math.min(ROOM[type].d, deep - 2);
        const a0 = clamp(2 * Math.round((s.len - Wd) / 4), 2, s.len - Wd - 2), am = a0 + Wd / 2;
        cx = s.ox + s.ax * am; cz = s.oz + s.az * am;
        const H = Wd / 2, tx = nz, tz = -nx;
        const xs = [cx + tx * H, cx - tx * H, cx + tx * H - nx * D, cx - tx * H - nx * D], zs = [cz + tz * H, cz - tz * H, cz + tz * H - nz * D, cz - tz * H - nz * D];
        room = { f, a0, a1: a0 + Wd, cx, cz, nx, nz, H, D, rect: { x0: Math.min(...xs), z0: Math.min(...zs), x1: Math.max(...xs), z1: Math.max(...zs) } };
      }
      const dOff = 1.3;
      const door = { x: cx + nx * dOff, z: cz + nz * dOff };
      if (G.targets.some((t) => Math.hypot(t.ox - door.x, t.oz - door.z) < 22)) continue;
      if (avoid.some((a) => Math.hypot(door.x - a.x, door.z - a.z) < 30)) continue;
      b.used = true; got++;
      if (room) {
        b.room = room;
        // the building's collider becomes the lot minus the room
        const i = G.colliders.indexOf(b);
        if (i >= 0) G.colliders.splice(i, 1);
        for (const q of cutRect(b, room.rect)) G.colliders.push({ ...q, h: b.h });
      }
      G.targets.push(makeTarget(scene, type, cx, cz, nx, nz, door, room));
    }
  }
}
const SHOP_NAMES = {
  kiosk: ['كشك أبو علي', 'كشك الحاج سيد', 'كشك النيل', 'كشك الأمانة', 'كشك عم صابر'],
  hardware: ['أدوات بناء الأمل', 'مخزن الحديد والأسمنت', 'خشب وحديد الصعيدي', 'مواد بناء النصر'],
  atm: ['صراف آلي', 'ATM 24', 'صراف سريع'],
  jewel: ['مجوهرات الفيروز', 'مجوهرات اللؤلؤة', 'ذهب كليوباترا', 'مجوهرات الصفا'],
  bank: ['بنك النيل', 'بنك القاهرة الوطني', 'بنك الأهرام'],
};
function shopSignTex(type, name, css) {
  return canvasTex(512, type === 'atm' ? 224 : 152, (g) => {
    const W = 512, H = type === 'atm' ? 224 : 152;
    g.fillStyle = '#1a1730'; g.fillRect(0, 0, W, H);
    g.shadowColor = css; g.shadowBlur = 18; g.strokeStyle = css; g.lineWidth = 8; g.strokeRect(10, 10, W - 20, H - 20); g.shadowBlur = 0;
    const ic = icon(type, 128), isz = H - 40; g.drawImage(ic, W - isz - 24, 20, isz, isz);
    g.fillStyle = '#fff'; g.shadowColor = css; g.shadowBlur = 14; g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle';
    let fs = 64; g.font = `900 ${fs}px Cairo, Tahoma`; while (g.measureText(name).width > W - isz - 70 && fs > 28) { fs -= 4; g.font = `900 ${fs}px Cairo, Tahoma`; }
    g.fillText(name, (W - isz - 30) / 2 + 6, H / 2 + 4);
  });
}
const inMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
const goods = ['#d23b3b', '#f2c230', '#3a8fd2', '#3fae5a', '#f07a2a', '#e8e2d0', '#8a3fbf', '#2a2a30'];
const shopGlass = new THREE.MeshStandardMaterial({ color: 0xbfe6ff, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.22, depthWrite: false });
const gold = new THREE.MeshStandardMaterial({ color: 0xe2b84a, roughness: 0.25, metalness: 0.9 });
const glowW = new THREE.MeshBasicMaterial({ color: 0xfff1d0 }), glowB = new THREE.MeshBasicMaterial({ color: 0x6fd0ff }), leafM = new THREE.MeshStandardMaterial({ color: 0x3f8a3a, roughness: 0.8, flatShading: true });
const posterCache = {};
// a printed poster / sign with Arabic text (cached per text)
function posterTex(key, w, h, draw) { return posterCache[key] || (posterCache[key] = canvasTex(w, h, draw)); }
function poster(grp, key, x, y, z, ry, pw, ph, draw, basic = false) {
  const tex = posterTex(key, Math.round(pw * 160), Math.round(ph * 160), draw);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), basic ? new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }) : new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }));
  m.position.set(x, y, z); m.rotation.y = ry; grp.add(m); return m;
}
const txt = (bg, lines) => (g) => {
  const W = g.canvas.width, H = g.canvas.height; g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach(([t, c, sz, y]) => { g.fillStyle = c; g.font = `900 ${Math.round(H * sz)}px Cairo, Tahoma`; g.fillText(t, W / 2, H * y); });
};
function plant(grp, x, z, s = 1) {
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.2 * s, 0.15 * s, 0.4 * s, 8), mat('#8a4a2a')); pot.position.set(x, 0.2 * s, z); grp.add(pot);
  for (let k = 0; k < 3; k++) { const l = new THREE.Mesh(new THREE.ConeGeometry(0.28 * s, 0.9 * s, 6), leafM); l.position.set(x + rr(-0.06, 0.06), (0.75 + k * 0.25) * s, z + rr(-0.06, 0.06)); l.rotation.set(rr(-0.2, 0.2), R() * 3, rr(-0.2, 0.2)); grp.add(l); }
}
// the inside of a walk-in shop, in the shop's own frame (x along the front, z out of it, floor at 0)
// returns merged geometry, colliders [x0,z0,x1,z1,h], customer spots [x,z,faceX,faceZ,kind] and moving bits
function shopInterior(grp, type, H, D) {
  const g = new Geo(), C = [], gems = [], spots = [], fans = [], screens = [], lampM = glowW.clone();
  const floorC = col(type === 'bank' ? '#d8d2c6' : type === 'jewel' ? '#2b2530' : type === 'hardware' ? '#8a8680' : '#bfb4a2'), wallC = col(type === 'bank' ? '#e9e2d2' : type === 'jewel' ? '#efe2c8' : '#e6dcc4');
  const wood = col(type === 'kiosk' ? '#b08850' : '#6a4a32'), dark = col('#2a2a30'), T = 0.12;
  g.box(-H, 0, -D, H, 0.02, 0, floorC, { tu: 0.5 });
  // floor tiles: a checker of slightly different squares
  for (let x = -H; x < H - 0.01; x += 0.6) for (let z = -D; z < -0.01; z += 0.6) if ((Math.round((x + H) / 0.6) + Math.round((z + D) / 0.6)) % 2) g.box(x, 0.02, z, Math.min(H, x + 0.6), 0.022, Math.min(0, z + 0.6), floorC.clone().multiplyScalar(0.9), { sides: false });
  // walls: back, left, right; skirting and a painted dado
  g.box(-H, 0, -D, H, 3.0, -D + T, wallC); g.box(-H, 0, -D, -H + T, 3.0, 0, wallC); g.box(H - T, 0, -D, H, 3.0, 0, wallC);
  const dado = wallC.clone().multiplyScalar(0.82);
  g.box(-H, 0, -D + T, H, 1.0, -D + T + 0.01, dado); g.box(-H + T, 0, -D, -H + T + 0.01, 1.0, 0, dado); g.box(H - T - 0.01, 0, -D, H - T, 1.0, 0, dado);
  g.box(-H, 0, -D + T, H, 0.14, -D + T + 0.02, dark); g.box(-H + T, 0, -D, -H + T + 0.02, 0.14, 0, dark); g.box(H - T - 0.02, 0, -D, H - T, 0.14, 0, dark);
  // ceiling (seen from below), cornice, the front header over the glass, door frame, door mat
  const cl = col('#f4f0e6'), y = 3.0;
  g.quad([-H, y, -D], [H, y, -D], [H, y, 0], [-H, y, 0], [0, -1, 0], [0, 0], [1, 0], [1, 1], [0, 1], cl);
  g.box(-H, 2.88, -D + T, H, 3.0, -D + T + 0.06, cl); g.box(-H + T, 2.88, -D, -H + T + 0.06, 3.0, 0, cl); g.box(H - T - 0.06, 2.88, -D, H - T, 3.0, 0, cl);
  g.box(-H, 2.55, -0.18, H, 3.0, 0.04, col('#2b2b33'));
  g.box(-H, 0, -0.18, -0.8, 0.12, 0.04, dark); g.box(0.8, 0, -0.18, H, 0.12, 0.04, dark);
  g.box(-0.9, 0, -0.16, -0.8, 2.55, 0.02, dark); g.box(0.8, 0, -0.16, 0.9, 2.55, 0.02, dark);
  g.box(-0.7, 0.02, -1.1, 0.7, 0.035, -0.25, col(type === 'bank' ? '#6a2a2a' : '#3a3a40'));
  // ceiling lamps: lit panels in a grid
  for (let x = -H + 1; x < H - 0.5; x += 2) for (let z = -D + 1; z < -0.6; z += 2) { g.box(x - 0.35, 2.94, z - 0.35, x + 0.35, 3.0, z + 0.35, col('#d8d4ca')); const p = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6), lampM); p.rotation.x = Math.PI / 2; p.position.set(x, 2.935, z); grp.add(p); }
  const box = (x0, y0, z0, x1, y1, z1, c, solid = true) => { g.box(x0, y0, z0, x1, y1, z1, c); if (solid) C.push([x0, z0, x1, z1, y1]); };
  const items = (x0, z0, x1, z1, yy, along, mn = 0.14, mx = 0.3) => {
    const len = along ? x1 - x0 : z1 - z0;
    for (let u = 0.06; u < len - 0.12; u += rr(0.14, 0.26)) {
      const w = rr(0.08, 0.15), hh = rr(mn, mx), c = col(pick(goods)), lbl = c.clone().lerp(col('#ffffff'), 0.6);
      if (along) { g.box(x0 + u, yy, z0 + 0.04, x0 + u + w, yy + hh, z1 + 0.06, c); g.box(x0 + u + 0.01, yy + hh * 0.4, z1 + 0.06, x0 + u + w - 0.01, yy + hh * 0.65, z1 + 0.065, lbl); }
      else { g.box(x0 - 0.06, yy, z0 + u, x1 + 0.06, yy + hh, z0 + u + w, c); g.box(x1 + 0.06, yy + hh * 0.4, z0 + u + 0.01, x1 + 0.065, yy + hh * 0.65, z0 + u + w - 0.01, lbl); }
    }
  };
  const shelf = (x0, z0, x1, z1, h, rows) => {
    box(x0, 0, z0, x1, h, z1, wood);
    const along = x1 - x0 > z1 - z0;
    for (let r = 0; r < rows; r++) { const yy = 0.35 + r * ((h - 0.4) / rows); g.box(x0, yy - 0.03, z0, x1, yy, z1 + (along ? 0.05 : 0), col('#d8d0c0')); items(x0, z0, x1, z1, yy, along); }
  };
  const cz0 = -D + 1.15, cz1 = -D + 1.65; // the counter; the cashier stands between it and the back wall
  if (type === 'kiosk') {
    shelf(-H + 0.15, -D + T, H - 0.15, -D + 0.45, 2.3, 4);
    // cigarettes above the shelves
    for (let x = -H + 0.25; x < H - 0.3; x += 0.13) for (let r = 0; r < 2; r++) g.box(x, 2.34 + r * 0.17, -D + T, x + 0.1, 2.48 + r * 0.17, -D + T + 0.08, col(pick(['#e8e2d0', '#d23b3b', '#2a5aa0', '#f2c230', '#2a2a30'])));
    box(-H + 0.2, 0, cz0, H - 0.9, 1.0, cz1, wood); g.box(-H + 0.15, 1.0, cz0 - 0.05, H - 0.85, 1.05, cz1 + 0.05, col('#e8d9b0'));
    g.box(-H + 0.45, 1.05, cz0 + 0.1, -H + 0.85, 1.3, cz0 + 0.45, dark); g.box(-H + 0.5, 1.3, cz0 + 0.12, -H + 0.8, 1.5, cz0 + 0.16, col('#7fdcff')); // till
    for (let k = 0; k < 4; k++) { const x = -0.6 + k * 0.32; g.box(x, 1.05, cz1 - 0.3, x + 0.2, 1.32, cz1 - 0.1, col(pick(['#ff9fb8', '#ffe07a', '#9fe8a0', '#9fd8ff']))); g.box(x + 0.02, 1.32, cz1 - 0.28, x + 0.18, 1.36, cz1 - 0.12, col('#e8e8e8')); } // sweet jars
    g.box(0.65, 1.05, cz0 + 0.1, 0.95, 1.12, cz0 + 0.4, col('#c8c8cc')); // scale
    // ice cream freezer next to the counter
    box(H - 0.85, 0, cz0, H - 0.15, 0.85, cz1 + 0.1, col('#f2f4f6')); g.box(H - 0.83, 0.85, cz0 + 0.02, H - 0.17, 0.88, cz1 + 0.08, col('#3a7fd8'));
    shelf(-H + T, cz1 + 0.35, -H + 0.5, -0.3, 1.6, 3); // snack rack along the side wall
    // drinks fridge with a glass door full of bottles
    const fx0 = H - 0.75, fz0 = cz1 + 0.35, fz1 = cz1 + 1.05;
    box(fx0 + 0.25, 0, fz0, H - T, 1.95, fz1, col('#d9dee4'));
    g.box(fx0, 0, fz0, fx0 + 0.25, 0.2, fz1, col('#c62828')); g.box(fx0, 1.75, fz0, fx0 + 0.25, 1.95, fz1, col('#c62828'));
    for (let r = 0; r < 4; r++) for (let z = fz0 + 0.05; z < fz1 - 0.08; z += 0.12) g.box(fx0 + 0.08, 0.24 + r * 0.38, z, fx0 + 0.2, 0.24 + r * 0.38 + rr(0.22, 0.3), z + 0.08, col(pick(['#c62828', '#2e7d32', '#f9a825', '#1565c0', '#4e342e'])));
    const fg = new THREE.Mesh(new THREE.BoxGeometry(0.02, 1.55, fz1 - fz0), shopGlass); fg.position.set(fx0 - 0.01, 0.98, (fz0 + fz1) / 2); grp.add(fg);
    C.push([fx0, fz0, fx0 + 0.25, fz1, 1.95]);
    // chips bags hanging by the window
    for (const sx of [-1, 1]) { g.box(sx * 0.95, 2.38, -0.45, sx * (H - 0.2), 2.4, -0.43, dark); for (let x = 1.0; x < H - 0.25; x += 0.18) g.box(sx * x - 0.07, 2.0, -0.47, sx * x + 0.07, 2.36, -0.41, col(pick(['#f2c230', '#d23b3b', '#3a8fd2', '#3fae5a', '#f07a2a']))); }
    poster(grp, 'kiosk_offer', -H + T + 0.02, 1.95, -1.9, Math.PI / 2, 0.8, 0.55, txt('#d23b3b', [['عرض!', '#fff', 0.42, 0.36], ['2 بـ 15', '#ffe07a', 0.3, 0.76]]));
    poster(grp, 'kiosk_cola', 0, 2.72, -D + T + 0.01, 0, 1.6, 0.3, txt('#1a1a1a', [['مشروبات ساقعة • سجاير • شيبسي', '#ffe07a', 0.55, 0.52]]), true);
    // ceiling fan
    const fan = new THREE.Group(); fan.position.set(0.3, 2.75, -1.25);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.12, 8), mat('#d8d4ca')); fan.add(hub);
    for (let k = 0; k < 3; k++) { const bl = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.02, 0.12), mat('#8a6a4a')); bl.position.x = 0.36; const arm = new THREE.Group(); arm.rotation.y = k * TAU / 3; arm.add(bl); fan.add(arm); }
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.25, 4), mat('#d8d4ca')); rod.position.y = 0.13; fan.add(rod);
    grp.add(fan); fans.push(fan);
    // outside: a crate of water bottles and a newspaper rack on the pavement
    box(H + 0.15, 0, 0.1, H + 0.85, 0.45, 0.6, col('#2f6fd0'));
    for (let x = H + 0.2; x < H + 0.8; x += 0.11) for (let z = 0.15; z < 0.55; z += 0.11) g.box(x, 0.45, z, x + 0.08, 0.72, z + 0.08, col('#a8dcf0'));
    box(H + 1.0, 0, 0.05, H + 1.7, 1.2, 0.35, col('#5a5a60'));
    for (let r = 0; r < 3; r++) g.box(H + 1.05, 0.35 + r * 0.3, 0.35, H + 1.65, 0.6 + r * 0.3, 0.38, col(pick(['#f2efe6', '#e8e2d0', '#f6f0d8'])));
    spots.push([-1.15, -0.85, -1, 0, 'look'], [0.85, -1.0, 1, 0, 'grab'], [0.45, cz1 + 0.35, 0, -1, 'talk']);
  } else if (type === 'jewel') {
    g.box(-H + T, 1.0, -D + T, H - T, 2.4, -D + T + 0.03, col('#c9a14a'));
    // watches on the gold panel
    for (let x = -1.0; x <= 1.0; x += 0.4) for (let r = 0; r < 2; r++) { g.box(x - 0.08, 1.5 + r * 0.4, -D + T + 0.03, x + 0.08, 1.7 + r * 0.4, -D + T + 0.07, col('#2a2a30')); g.box(x - 0.05, 1.55 + r * 0.4, -D + T + 0.07, x + 0.05, 1.65 + r * 0.4, -D + T + 0.08, col('#f2efe6')); }
    shelf(-H + 0.3, -D + T, -H + 1.4, -D + 0.45, 2.1, 3); shelf(H - 1.4, -D + T, H - 0.3, -D + 0.45, 2.1, 3);
    box(-H + 0.3, 0, cz0, H - 0.3, 0.9, cz1, wood);
    const top = new THREE.Mesh(new THREE.BoxGeometry(2 * H - 0.6, 0.28, 0.5), shopGlass); top.position.set(0, 1.04, (cz0 + cz1) / 2); grp.add(top);
    for (const x of [-1.6, -0.6, 0.6, 1.6]) if (Math.abs(x) < H - 0.4) gems.push([x, 0.92, (cz0 + cz1) / 2]);
    // necklace busts on the counter
    for (const x of [-2.1, 2.1]) { g.box(x - 0.09, 1.18, cz0 + 0.15, x + 0.09, 1.5, cz0 + 0.3, col('#1d1d22')); g.box(x - 0.18, 1.18, cz0 + 0.1, x + 0.18, 1.3, cz0 + 0.35, col('#1d1d22')); const n = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.015, 6, 16), gold); n.position.set(x, 1.36, cz0 + 0.31); n.rotation.x = 0.3; grp.add(n); }
    for (const sx of [-1, 1]) {
      const x0 = sx < 0 ? -H + T : H - 0.75, x1 = sx < 0 ? -H + 0.75 : H - T;
      box(x0, 0, cz1 + 0.6, x1, 0.9, -0.5, wood);
      const vg = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.3, -0.5 - cz1 - 0.6), shopGlass); vg.position.set((x0 + x1) / 2, 1.05, (cz1 + 0.6 - 0.5) / 2); grp.add(vg);
      for (let zz = cz1 + 0.9; zz < -0.7; zz += 0.5) gems.push([(x0 + x1) / 2, 0.92, zz]);
      // mirror above the case
      g.box(sx < 0 ? -H + T : H - T - 0.02, 1.3, cz1 + 0.7, sx < 0 ? -H + T + 0.02 : H - T, 2.4, -0.6, col('#b8d0dc'));
    }
    // stools for the customers at the counter
    for (const x of [-1.1, 1.1]) { g.box(x - 0.04, 0, cz1 + 0.4, x + 0.04, 0.65, cz1 + 0.48, dark); g.box(x - 0.2, 0.65, cz1 + 0.24, x + 0.2, 0.72, cz1 + 0.64, col('#7a1f2f')); }
    g.box(-0.6, 0.022, cz1 + 0.1, 0.6, 0.03, -0.3, col('#7a1f2f')); // red carpet to the counter
    // chandelier
    const ch = new THREE.Group(); ch.position.set(0, 2.55, -D / 2);
    for (let k = 0; k < 8; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), lampM); b.position.set(Math.cos(k * TAU / 8) * 0.35, -0.05 * (k % 2), Math.sin(k * TAU / 8) * 0.35); ch.add(b); }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.02, 6, 24), gold); ring.rotation.x = Math.PI / 2; ch.add(ring);
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.45, 4), gold); chain.position.y = 0.22; ch.add(chain);
    grp.add(ch); fans.push(ch);
    poster(grp, 'jewel_gold', -H + T + 0.02, 2.65, -D / 2, Math.PI / 2, 1.2, 0.35, txt('#1a1420', [['ذهب عيار 21', '#e2b84a', 0.6, 0.52]]), true);
    poster(grp, 'jewel_sale', H - T - 0.02, 2.65, -D / 2, -Math.PI / 2, 1.2, 0.35, txt('#1a1420', [['خصم على المصنعية', '#ff9fd0', 0.5, 0.52]]), true);
    spots.push([-1.6, -1.3, -1, 0, 'look'], [1.6, -1.0, 1, 0, 'look'], [-1.1, cz1 + 0.75, 0, -1, 'talk'], [1.1, cz1 + 0.75, 0, -1, 'talk']);
  } else if (type === 'bank') {
    // bank: marble lobby, teller counter with a glass screen, the vault door behind
    g.box(-H + T, 0.02, -D + T, H - T, 0.03, cz0, col('#b8b0a2'));
    box(-H + T, 0, cz0, H - T - 1.1, 1.1, cz1, col('#8a7a66')); g.box(-H + T, 1.1, cz0 - 0.05, H - T - 1.05, 1.16, cz1 + 0.05, col('#e8e2d6'));
    box(H - T - 0.1, 0, cz0, H - T, 1.1, cz1, col('#8a7a66'));
    const pane = new THREE.Mesh(new THREE.BoxGeometry(2 * H - T - 1.15, 1.2, 0.03), shopGlass); pane.position.set((-H + T + H - T - 1.05) / 2, 1.78, (cz0 + cz1) / 2); grp.add(pane);
    const wins = [];
    for (let x = -H + 1.2; x < H - 1.4; x += 1.9) { g.box(x, 1.16, (cz0 + cz1) / 2 - 0.02, x + 0.06, 2.4, (cz0 + cz1) / 2 + 0.02, dark); wins.push(x + 0.95); }
    g.box(-H + T, 2.4, cz0, H - T - 1.05, 2.55, cz1, col('#2a3550'));
    wins.forEach((x, i) => {
      // monitor, keyboard and the window number
      g.box(x - 0.25, 1.16, cz0 + 0.05, x + 0.25, 1.2, cz0 + 0.3, dark); g.box(x - 0.03, 1.2, cz0 + 0.1, x + 0.03, 1.32, cz0 + 0.14, dark); g.box(x - 0.28, 1.32, cz0 + 0.08, x + 0.28, 1.66, cz0 + 0.12, dark);
      const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.28), glowB); sc.position.set(x, 1.49, cz0 + 0.07); sc.rotation.y = Math.PI; grp.add(sc); screens.push(sc);
      poster(grp, 'bank_w' + (i + 1), x, 2.47, cz1 + 0.01, 0, 0.3, 0.12, txt('#2a3550', [[String(i + 1), '#ffe07a', 0.8, 0.55]]), true);
    });
    g.box(-H + 0.8, 0.4, -D + T, -H + 2.6, 2.6, -D + T + 0.12, col('#6d7480')); // vault door
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.04, 6, 16), mat('#c8ccd2', { metalness: 0.8, roughness: 0.3 })); wheel.position.set(-H + 1.7, 1.5, -D + T + 0.17); grp.add(wheel);
    for (let k = 0; k < 3; k++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.04, 0.04), wheel.material); sp.position.copy(wheel.position); sp.rotation.z = k * Math.PI / 3; grp.add(sp); }
    // queue lane with posts and a red rope
    for (let z = -3.1; z <= -1.2; z += 0.95) { g.box(1.98, 0, z - 0.03, 2.04, 0.95, z + 0.03, col('#c9a14a')); if (z < -1.3) g.box(1.995, 0.8, z, 2.025, 0.85, z + 0.95, col('#a01a2a')); }
    // ATM on the left wall, waiting sofa, plants, clock and posters
    box(-H + T, 0, -3.0, -H + 0.6, 1.7, -2.2, col('#3a4048')); g.box(-H + 0.6, 1.1, -2.85, -H + 0.62, 1.5, -2.35, col('#7fdcff')); g.box(-H + 0.6, 0.85, -2.8, -H + 0.7, 0.95, -2.4, col('#20242c'));
    box(-H + T, 0, -1.6, -H + 0.6, 0.48, -0.5, col('#3b4a6a')); g.box(-H + T, 0.48, -1.6, -H + 0.25, 1.0, -0.5, col('#3b4a6a'));
    g.box(-H + 0.9, 0, -1.3, -H + 1.4, 0.4, -0.8, col('#6a4a32'));
    plant(grp, H - 0.45, -0.45); plant(grp, -H + 0.45, -1.95, 0.9);
    C.push([H - 0.65, -0.65, H - 0.25, -0.25, 1.2]);
    const clock = poster(grp, 'bank_clock', 1.5, 2.65, -D + T + 0.01, 0, 0.42, 0.42, (gc) => { const W = gc.canvas.width; gc.fillStyle = '#f6f2e8'; gc.beginPath(); gc.arc(W / 2, W / 2, W / 2 - 2, 0, TAU); gc.fill(); gc.strokeStyle = '#222'; gc.lineWidth = 5; gc.stroke(); for (let k = 0; k < 12; k++) { const a = k * TAU / 12; gc.fillStyle = '#222'; gc.fillRect(W / 2 + Math.cos(a) * W * 0.38 - 2, W / 2 + Math.sin(a) * W * 0.38 - 2, 5, 5); } });
    clock.material.transparent = true;
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.16, 0.01), mat('#111')); hand.geometry.translate(0, 0.07, 0); hand.position.set(1.5, 2.65, -D + T + 0.02); grp.add(hand); fans.push({ clock: hand });
    poster(grp, 'bank_queue', -0.4, 2.75, -D + T + 0.01, 0, 1.1, 0.3, txt('#120808', [['رقم 047 ← شباك 2', '#ff4a3a', 0.6, 0.52]]), true);
    poster(grp, 'bank_loan', H - T - 0.02, 1.8, -2.2, -Math.PI / 2, 0.9, 1.2, txt('#2a3550', [['قرض', '#ffe07a', 0.2, 0.3], ['بفايدة', '#fff', 0.12, 0.52], ['مناسبة', '#fff', 0.12, 0.68]]));
    spots.push([-H + 0.95, -2.6, -1, 0, 'grab'], [wins[0], cz1 + 0.4, 0, -1, 'talk'], [wins[wins.length - 1], cz1 + 0.4, 0, -1, 'talk'], [2.6, -3.0, 0, -1, 'look'], [2.6, -2.2, 0, -1, 'look'], [-H + 0.45, -1.05, 1, 0, 'sit']);
  } else if (type === 'hardware') {
    // building supplies: paint and tools on the back wall, wood rack, cement and bricks on pallets, steel bars, a counter
    const steelC = col('#7a7e86'), pallet = col('#a07a4a');
    box(-H + 0.15, 0, -D + T, H - 0.15, 2.4, -D + 0.5, col('#5a4a3a'));
    for (let r = 0; r < 4; r++) {
      const yy = 0.35 + r * 0.52; g.box(-H + 0.15, yy - 0.03, -D + T, H - 0.15, yy, -D + 0.55, col('#c8c0b0'));
      for (let x = -H + 0.3; x < H - 0.35; x += 0.26) {
        if (r < 2) { const c = col(pick(['#d23b3b', '#3a8fd2', '#f2c230', '#3fae5a', '#e8e2d0', '#f07a2a'])); g.box(x, yy, -D + 0.2, x + 0.2, yy + 0.24, -D + 0.42, c); g.box(x + 0.02, yy + 0.08, -D + 0.42, x + 0.18, yy + 0.16, -D + 0.425, col('#fff')); } // paint cans
        else { g.box(x, yy, -D + 0.25, x + 0.2, yy + rr(0.1, 0.3), -D + 0.45, col(pick(['#2a2a30', '#b8423a', '#f2c230', '#5a5e66']))); } // tool boxes
      }
    }
    // wood planks leaning on a rack along the left wall
    box(-H + T, 0, cz1 + 0.4, -H + 0.9, 2.5, -0.6, col('#6a4a32'));
    for (let z = cz1 + 0.5; z < -0.7; z += 0.16) g.box(-H + 0.92, 0, z, -H + 1.0, rr(2.0, 2.6), z + 0.12, col(pick(['#c8a070', '#b08850', '#d8b888'])));
    // pallets of cement bags and of bricks in the middle
    const pal = (x0, z0, x1, z1) => { box(x0, 0, z0, x1, 0.15, z1, pallet); };
    const cx = 0.2, czm = (cz1 + 0.6 - 0.8) / 2;
    pal(cx - 1.4, czm - 0.55, cx - 0.2, czm + 0.55);
    for (let r = 0; r < 4; r++) for (let k = 0; k < 2; k++) g.box(cx - 1.36 + k * 0.58, 0.15 + r * 0.2, czm - 0.5, cx - 0.82 + k * 0.58, 0.33 + r * 0.2, czm + 0.5, col(r % 2 ? '#d8d0c0' : '#c8c0b0'));
    C.push([cx - 1.4, czm - 0.55, cx - 0.2, czm + 0.55, 1.0]);
    pal(cx + 0.3, czm - 0.55, cx + 1.5, czm + 0.55);
    for (let r = 0; r < 5; r++) for (let k = 0; k < 4; k++) g.box(cx + 0.34 + k * 0.29, 0.15 + r * 0.14, czm - 0.5, cx + 0.6 + k * 0.29, 0.27 + r * 0.14, czm + 0.5, col(pick(['#b8523a', '#a8482f', '#c25a40'])));
    C.push([cx + 0.3, czm - 0.55, cx + 1.5, czm + 0.55, 0.9]);
    // steel bars on the right wall
    box(H - 0.7, 0, cz1 + 0.4, H - T, 0.4, -0.6, steelC);
    for (let k = 0; k < 9; k++) g.box(H - 0.66 + (k % 3) * 0.16, 0.4 + Math.floor(k / 3) * 0.08, cz1 + 0.45, H - 0.6 + (k % 3) * 0.16, 0.46 + Math.floor(k / 3) * 0.08, -0.65, col('#5a5e66'));
    // counter with the till and a scale
    box(-H + 0.5, 0, cz0, H - 1.0, 1.0, cz1, wood); g.box(-H + 0.45, 1.0, cz0 - 0.05, H - 0.95, 1.05, cz1 + 0.05, col('#d8c8a8'));
    g.box(-H + 0.75, 1.05, cz0 + 0.1, -H + 1.15, 1.3, cz0 + 0.45, dark); g.box(-H + 0.8, 1.3, cz0 + 0.12, -H + 1.1, 1.5, cz0 + 0.16, col('#7fdcff'));
    g.box(0.6, 1.05, cz0 + 0.1, 1.0, 1.1, cz0 + 0.45, col('#c8c8cc'));
    poster(grp, 'hw_sale', 0, 2.72, -D + T + 0.01, 0, 2.2, 0.32, txt('#1a1a1a', [['أسمنت • حديد • خشب • دهانات', '#ffb070', 0.55, 0.52]]), true);
    poster(grp, 'hw_off', -H + T + 0.02, 1.9, -1.5, Math.PI / 2, 0.8, 0.6, txt('#f07a2a', [['خصم', '#fff', 0.36, 0.34], ['10%', '#1a1a1a', 0.36, 0.74]]));
    plant(grp, H - 0.45, -0.45);
    C.push([H - 0.65, -0.65, H - 0.25, -0.25, 1.2]);
    spots.push([cx - 0.8, czm + 0.85, 0, -1, 'look'], [cx + 0.9, czm + 0.85, 0, -1, 'grab'], [-H + 1.5, -1.2, -1, 0, 'look'], [0.2, cz1 + 0.4, 0, -1, 'talk']);
  }
  return { g, C, gems, spots, fans, screens, lamp: lampM };
}
function makeTarget(scene, type, cx, cz, nx, nz, door, room) {
  const tt = TT[type];
  const grp = new THREE.Group(); grp.position.set(cx, 0.22, cz); grp.rotation.y = Math.atan2(nx, nz); scene.add(grp);
  const glass = new THREE.MeshStandardMaterial({ color: 0x1a1d26, roughness: 0.05, metalness: 0.8, emissive: tt.color, emissiveIntensity: 0.4, transparent: !!room, opacity: room ? 0.28 : 1, depthWrite: !room });
  let front, inside = null, x = door.x, z = door.z, lamp = null;
  const toW = (lx, lz) => [cx + nz * lx + nx * lz, cz - nx * lx + nz * lz];
  if (room) {
    const { H, D } = room, I = shopInterior(grp, type, H, D);
    const m = I.g.mesh(inMat); m.castShadow = true; grp.add(m);
    // glass front either side of the door
    const pw = H - 0.9;
    for (const sx of [-1, 1]) { const pane = new THREE.Mesh(new THREE.BoxGeometry(pw, 2.43, 0.05), glass); pane.position.set(sx * (0.9 + pw / 2), 1.335, -0.08); grp.add(pane); front = front || pane; }
    lamp = I.lamp;
    for (const [gx, gy, gz] of I.gems) { const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.08), new THREE.MeshBasicMaterial({ color: pick([0xff7ac0, 0x7ae8ff, 0xffe07a, 0xffffff]) })); gem.position.set(gx, gy + 0.08, gz); gem.rotation.y = R() * 3; grp.add(gem); }
    // colliders in world space: furniture and the two glass panes
    for (const [x0, z0, x1, z1, h] of I.C) { const a = toW(x0, z0), b = toW(x1, z1); G.colliders.push({ x0: Math.min(a[0], b[0]), z0: Math.min(a[1], b[1]), x1: Math.max(a[0], b[0]), z1: Math.max(a[1], b[1]), h: h + 0.22 }); }
    for (const [x0, x1] of [[-H, -0.8], [0.8, H]]) { const a = toW(x0, -0.16), b = toW(x1, 0.02); G.colliders.push({ x0: Math.min(a[0], b[0]), z0: Math.min(a[1], b[1]), x1: Math.max(a[0], b[0]), z1: Math.max(a[1], b[1]), h: 3.2 }); }
    // the job is done in front of the counter, inside
    [x, z] = toW(0, -D + 2.35);
    inside = { ...room, lamp, spots: I.spots, fans: I.fans, screens: I.screens };
  } else {
    front = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.2, 0.3), glass);
    front.position.set(0, 1.1, 0.12); grp.add(front);
  }
  if (type !== 'atm') {
    const aw = new THREE.Mesh(new THREE.BoxGeometry(5, 0.14, 1.5), mat(tt.css)); aw.position.set(0, 3.25, 0.75); aw.rotation.x = 0.28; aw.castShadow = true; grp.add(aw);
  } else {
    const scr = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.6, 0.05), new THREE.MeshBasicMaterial({ color: 0x9fe8ff })); scr.position.set(0, 1.5, 0.3); grp.add(scr);
  }
  // lit sign box: neon frame, pictogram and the shop's own name
  const name = pick(SHOP_NAMES[type]);
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(type === 'atm' ? 2.4 : 4.4, type === 'atm' ? 1.05 : 1.3), new THREE.MeshBasicMaterial({ map: shopSignTex(type, name, tt.css), toneMapped: false }));
  const box = new THREE.Mesh(new THREE.BoxGeometry(type === 'atm' ? 2.55 : 4.6, type === 'atm' ? 1.2 : 1.45, 0.22), mat('#15131f'));
  box.position.set(0, type === 'atm' ? 2.95 : 4.2, 0.08); sg.position.set(0, box.position.y, 0.2); grp.add(box, sg);
  if (type === 'bank') for (const bx of [-2.4, 2.4]) { const col_ = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 3.2, 12), mat('#ece6d8')); col_.position.set(bx, 1.6, 0.55); col_.castShadow = true; grp.add(col_); }
  // beam outside at the door (seen from afar), ring on the floor where the job is done
  const { beam, ring } = marker(scene, x, z, tt.color, 0.7);
  if (room) beam.position.set(door.x, 35, door.z);
  return { type, tt, name, x, z, ox: door.x, oz: door.z, cd: 0, beam, ring, front, sign: sg, alarmed: false, nx, nz, grp, room: inside };
}
export function marker(scene, x, z, color, r = 0.9) {
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 70, 16, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  beam.position.set(x, 35, z); scene.add(beam);
  const ring = new THREE.Mesh(new THREE.RingGeometry(r + 0.3, r + 0.7, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(x, groundY(x, z) + 0.04, z); scene.add(ring);
  return { beam, ring };
}



// ---------------------------------------------------------------- gang HQ: walled yard, sliding gate, garage, a house you can walk into
function buildHQ(scene, plain, hb) {
  const g = new Geo(), roof = new Geo();
  const ix0 = hb.x0 + SW, ix1 = hb.x1 - SW, iz0 = hb.z0 + SW, iz1 = hb.z1 - SW, T = 0.35, WH = 2.6;
  const wc = col('#c9a986'), wall = (x0, z0, x1, z1, h = WH, c = wc, collide = true) => { g.box(x0, 0.22, z0, x1, h, z1, c); if (collide) G.colliders.push({ x0, z0, x1, z1, h }); };
  // ground of the yard
  g.box(ix0, 0.22, iz0, ix1, 0.25, iz1, col('#b9b2a4'));
  const gx0 = ix1 - 8.3, gx1 = ix1 - 1.7;
  wall(ix0, iz0, ix1, iz0 + T); wall(ix0, iz0, ix0 + T, iz1); wall(ix1 - T, iz0, ix1, iz1);
  wall(ix0, iz1 - T, gx0, iz1); wall(gx1, iz1 - T, ix1, iz1);
  wall(gx0 - 0.25, iz1 - T - 0.1, gx0, iz1, 3.1, col('#8a6a4a'), false); wall(gx1, iz1 - T - 0.1, gx1 + 0.25, iz1, 3.1, col('#8a6a4a'), false);
  // driveway
  g.box(gx0 + 0.5, 0.25, iz0 + 9.4, gx1 - 0.5, 0.27, iz1, col('#5a5a60'));
  // garage (open to the south)
  const kx0 = ix1 - 8.6, kx1 = ix1 - 1.4, kz0 = iz0 + 0.4, kz1 = iz0 + 9.4, gc = col('#a8846a');
  wall(kx0, kz0, kx0 + 0.3, kz1, 3.4, gc); wall(kx1 - 0.3, kz0, kx1, kz1, 3.4, gc); wall(kx0, kz0, kx1, kz0 + 0.3, 3.4, gc);
  g.box(kx0, 3.4, kz0, kx1, 3.65, kz1, col('#6e5040'));
  g.box(kx0 + 0.3, 2.7, kz1 - 0.25, kx1 - 0.3, 3.4, kz1, col('#3b3f46'));
  g.box(kx0 + 0.3, 0.25, kz0 + 0.3, kx1 - 0.3, 0.26, kz1, col('#6a6a70'));
  for (let k = 0; k < 3; k++) g.box(kx0 + 0.35, 1 + k * 0.6, kz0 + 1 + k * 2, kx0 + 0.8, 1.08 + k * 0.6, kz0 + 2.5 + k * 2, col('#7a5a3a'));
  G.garage = { x0: kx0 + 0.3, z0: kz0 + 0.3, x1: kx1 - 0.3, z1: kz1 + 1.5, px: (kx0 + kx1) / 2, pz: kz0 + 4.6, h: Math.PI / 2 };
  // house: hollow, door in the south wall
  const hx0 = ix0 + 0.4, hx1 = ix0 + 12.4, hz0 = iz0 + 0.4, hz1 = iz0 + 9.4, HH = 3.6, hc = col('#d98a5c'), dcx = (hx0 + hx1) / 2;
  wall(hx0, hz0, hx1, hz0 + 0.3, HH, hc); wall(hx0, hz0, hx0 + 0.3, hz1, HH, hc); wall(hx1 - 0.3, hz0, hx1, hz1, HH, hc);
  wall(hx0, hz1 - 0.3, dcx - 0.95, hz1, HH, hc); wall(dcx + 0.95, hz1 - 0.3, hx1, hz1, HH, hc);
  g.box(dcx - 0.95, 2.5, hz1 - 0.3, dcx + 0.95, HH, hz1, hc);
  for (const x of [hx0 + 1.5, hx1 - 3.3]) g.box(x, 1.2, hz1, x + 1.8, 2.4, hz1 + 0.05, col('#20303f'));
  // inside
  g.box(hx0 + 0.3, 0.25, hz0 + 0.3, hx1 - 0.3, 0.28, hz1 - 0.3, col('#c8b49a'));
  g.box(hx0 + 3, 0.28, hz0 + 3, hx1 - 3, 0.29, hz1 - 3, col('#8f2a34'));
  g.box(hx0 + 3, 0.28, hz0 + 0.5, hx0 + 8, 0.75, hz0 + 1.4, col('#4a3a5a')); g.box(hx0 + 3, 0.75, hz0 + 0.5, hx0 + 8, 1.3, hz0 + 0.8, col('#4a3a5a'));
  G.colliders.push({ x0: hx0 + 3, z0: hz0 + 0.5, x1: hx0 + 8, z1: hz0 + 1.4, h: 1.3 });
  g.box(hx0 + 4.3, 0.28, hz0 + 2.6, hx0 + 6.8, 0.7, hz0 + 3.8, col('#6b4a2e'));
  G.colliders.push({ x0: hx0 + 4.3, z0: hz0 + 2.6, x1: hx0 + 6.8, z1: hz0 + 3.8, h: 0.7 });
  g.box(hx0 + 4.2, 1.4, hz0 + 0.31, hx0 + 6.9, 2.8, hz0 + 0.36, col('#0d0f14'));
  g.box(hx0 + 0.31, 1.2, hz0 + 2.5, hx0 + 0.4, 2.6, hz0 + 6.5, col('#4a3522'));
  for (let k = 0; k < 4; k++) g.box(hx0 + 0.4, 1.4 + k * 0.32, hz0 + 3 + k * 0.7, hx0 + 0.5, 1.5 + k * 0.32, hz0 + 4.2 + k * 0.7, col('#1b1c20'));
  // the stash safe
  g.box(hx1 - 1.6, 0.28, hz0 + 0.4, hx1 - 0.4, 1.5, hz0 + 1.4, col('#3a4048'));
  g.box(hx1 - 1.3, 0.6, hz0 + 1.4, hx1 - 0.7, 1.2, hz0 + 1.45, col('#b8a040'));
  G.colliders.push({ x0: hx1 - 1.6, z0: hz0 + 0.4, x1: hx1 - 0.4, z1: hz0 + 1.4, h: 1.5 });
  // office desk (east side): the clerk stands behind it, you talk to him in front
  g.box(hx1 - 3.6, 0.28, hz0 + 4.8, hx1 - 1.0, 1.0, hz0 + 5.7, col('#5a3a22'));
  g.box(hx1 - 3.3, 1.0, hz0 + 5.0, hx1 - 2.7, 1.35, hz0 + 5.4, col('#20242c'));
  g.box(hx1 - 1.9, 1.0, hz0 + 5.0, hx1 - 1.3, 1.04, hz0 + 5.5, col('#f2efe6'));
  G.colliders.push({ x0: hx1 - 3.6, z0: hz0 + 4.8, x1: hx1 - 1.0, z1: hz0 + 5.7, h: 1.0 });
  G.office = { x: hx1 - 2.3, z: hz0 + 6.7, color: 0x6ad1ff, css: '#6ad1ff' };
  G.officeDesk = { x: hx1 - 2.3, z: hz0 + 4.1 };
  // roof (hidden while you are inside)
  roof.box(hx0 - 0.2, HH, hz0 - 0.2, hx1 + 0.2, HH + 0.3, hz1 + 0.2, col('#7a4a38'));
  roof.box(hx0 - 0.2, HH + 0.3, hz0 - 0.2, hx1 + 0.2, HH + 0.8, hz0 + 0.1, col('#7a4a38'));
  roof.box(hx0 - 0.2, HH + 0.3, hz1 - 0.1, hx1 + 0.2, HH + 0.8, hz1 + 0.2, col('#7a4a38'));
  roof.box(hx0 + 1, HH + 0.3, hz0 + 1, hx0 + 1.15, HH + 5, hz0 + 1.15, col('#ddd'));
  const m = g.mesh(plain); m.castShadow = true; m.receiveShadow = true; scene.add(m);
  const rm = roof.mesh(plain); rm.castShadow = true; scene.add(rm);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.1), new THREE.MeshStandardMaterial({ color: 0xd8262f, side: THREE.DoubleSide, emissive: 0x400000 }));
  flag.position.set(hx0 + 2.0, HH + 4.3, hz0 + 1.07); scene.add(flag); dyn.flag = flag;
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe2a8 })); lamp.position.set(dcx, 3.3, hz0 + 4.5); scene.add(lamp);
  G.hqHouse = { x0: hx0, z0: hz0, x1: hx1, z1: hz1, roof: [rm, flag] };
  // sliding gate
  const gate = new THREE.Mesh(new THREE.BoxGeometry(gx1 - gx0, 2.4, 0.15), mat('#2b2e36', { metalness: 0.7, roughness: 0.4 }));
  gate.position.set((gx0 + gx1) / 2, 1.42, iz1 - 0.6); gate.castShadow = true; scene.add(gate);
  const gcol = { x0: gx0, z0: iz1 - 0.7, x1: gx1, z1: iz1 - 0.45, h: 2.4, gate: true, off: false };
  G.colliders.push(gcol);
  G.hqGate = { mesh: gate, col: gcol, open: 0, x: (gx0 + gx1) / 2, z: iz1, w: gx1 - gx0 };
  for (let k = 0; k < 4; k++) props.palms.push([rr(ix0 + 2, ix0 + 10), rr(iz0 + 12, iz1 - 2)]);
  G.hq = { x: dcx + 2.6, z: hz1 + 1.6, color: 0xff3d3d, css: '#ff3d3d', block: hb };
  G.stash = { x: hx1 - 1.0, z: hz0 + 2.3, color: 0xe8c14a, css: '#e8c14a' };
  G.hqSpawn = { x: dcx, z: hz0 + 5.5 };
  G.guardPosts = [[gx0 - 1.2, iz1 - 1.6], [gx1 - 0.3, iz1 - 1.6], [dcx - 2.2, hz1 + 1.0], [hx1 + 1.0, iz0 + 6], [ix0 + 2, iz1 - 2], [ix0 + 7, iz1 - 6]];
  addSign(scene, 'المقر', '#8f1d24', '#fff', dcx, 3.0, hz1 + 0.06, 0, 2.6);
}

// ---------------------------------------------------------------- farms and the lab
const FARM_COL = { hash: '#3d8a3a', coke: '#2f6b3f', shabu: '#7a7f88' };
function buildFarm(scene, plain, type, fb) {
  const g = new Geo(), ix0 = fb.x0 + SW, ix1 = fb.x1 - SW, iz0 = fb.z0 + SW, iz1 = fb.z1 - SW, cx = (ix0 + ix1) / 2;
  const fc = col(type === 'shabu' ? '#6a6f78' : '#8a6a4a');
  const fence = (x0, z0, x1, z1, h) => { g.box(x0, 0.22, z0, x1, h, z1, fc); G.colliders.push({ x0, z0, x1, z1, h }); };
  const H = type === 'shabu' ? 2.6 : 1.1;
  fence(ix0, iz0, ix1, iz0 + 0.15, H); fence(ix0, iz0, ix0 + 0.15, iz1, H); fence(ix1 - 0.15, iz0, ix1, iz1, H);
  fence(ix0, iz1 - 0.15, cx - 2, iz1, H); fence(cx + 2, iz1 - 0.15, ix1, iz1, H);
  if (type !== 'shabu') g.box(ix0 + 0.2, 0.22, iz0 + 0.2, ix1 - 0.2, 0.3, iz0 + 13, col('#5a3e26'));
  else g.box(ix0 + 0.2, 0.22, iz0 + 0.2, ix1 - 0.2, 0.26, iz1 - 0.2, col('#8a8a86'));
  // shed / lab building
  const sx0 = ix1 - 8, sx1 = ix1 - 1, sz0 = iz1 - 8, sz1 = iz1 - 3;
  g.box(sx0, 0.22, sz0, sx1, 3.2, sz1, col(type === 'shabu' ? '#cfd2d6' : '#b08a5a'), { colTop: col('#6a5040') });
  g.box(sx0 + 2.6, 0.22, sz1, sx0 + 4.4, 2.4, sz1 + 0.06, col('#3a2a1a'));
  G.colliders.push({ x0: sx0, z0: sz0, x1: sx1, z1: sz1, h: 3.2 });
  const plants = [];
  if (type === 'shabu') {
    // barrels and a camper van that serves as the lab
    g.box(ix0 + 2, 0.6, iz0 + 3, ix0 + 8, 3, iz0 + 5.2, col('#e8e2d6')); g.box(ix0 + 2, 0.22, iz0 + 3.2, ix0 + 8, 0.6, iz0 + 5, col('#222'));
    G.colliders.push({ x0: ix0 + 2, z0: iz0 + 3, x1: ix0 + 8, z1: iz0 + 5.2, h: 3 });
    for (let k = 0; k < 10; k++) plants.push([ix0 + 10 + (k % 5) * 1.3, iz0 + 3 + Math.floor(k / 5) * 1.4]);
  } else {
    for (let r = 0; r < 4; r++) for (let k = 0; k < 9; k++) plants.push([ix0 + 2 + k * 2.2, iz0 + 2 + r * 2.8]);
  }
  const m = g.mesh(plain); m.castShadow = true; m.receiveShadow = true; scene.add(m);
  let geo, pm;
  if (type === 'hash') { const leafs = []; for (let k = 0; k < 7; k++) { const l = new THREE.ConeGeometry(0.12, 0.9, 4); l.translate(0, 0.45, 0); l.rotateZ(0.5); l.rotateY((k / 7) * TAU); leafs.push(l); } const stem = new THREE.CylinderGeometry(0.03, 0.04, 1.2, 5); stem.translate(0, 0.6, 0); leafs.push(stem); geo = mergeGeometries(leafs.map((x) => x.toNonIndexed())); pm = mat('#4fa64a', { flatShading: true }); }
  else if (type === 'coke') { geo = new THREE.IcosahedronGeometry(0.55, 1); geo.translate(0, 0.55, 0); pm = mat('#2f7a3a', { flatShading: true }); }
  else { geo = new THREE.CylinderGeometry(0.35, 0.35, 0.95, 12); geo.translate(0, 0.48, 0); pm = mat('#2f5fa8', { metalness: 0.4, roughness: 0.4 }); }
  const im = new THREE.InstancedMesh(geo, pm, plants.length); im.castShadow = true; scene.add(im);
  G.farms[type] = { a: { x: type === 'shabu' ? ix0 + 5 : cx, z: type === 'shabu' ? iz0 + 6.6 : iz0 + 13.8, color: 0x9be36a, css: '#9be36a' }, b: { x: sx0 + 3.5, z: sz1 + 1.2, color: 0x9be36a, css: '#9be36a' }, plants, im, block: fb, grow: -1 };
  setFarmGrowth(type, 0);
  addSign(scene, DRUGS[type].farm, type === 'shabu' ? '#3a3f48' : '#2f5a2a', '#fff', sx0 + 3.5, 2.9, sz1 + 0.08, 0, 3.4);
}
const _d = new THREE.Object3D();
// k: 0 = empty field, 0..1 growing, 1 = ready
export function setFarmGrowth(type, k) {
  const F = G.farms[type]; if (!F || Math.abs(F.grow - k) < 0.01) return;
  F.grow = k;
  F.plants.forEach((p, i) => {
    const s = type === 'shabu' ? (k > 0 ? 1 : 0.001) : Math.max(0.001, 0.15 + k * 0.95 + ((i * 37) % 10) * 0.01);
    _d.position.set(p[0], 0.28, p[1]); _d.rotation.set(0, i * 1.7, 0); _d.scale.setScalar(s); _d.updateMatrix(); F.im.setMatrixAt(i, _d.matrix);
  });
  F.im.instanceMatrix.needsUpdate = true;
}

// ---------------------------------------------------------------- hiding spots (dumpsters against walls)
// street life: pavement cafés (tables, plastic chairs, a shisha) and food carts; the people come from life.js
function placeStreetLife(scene, plain) {
  const g = new Geo(), dark = col('#2a2a2a');
  const avoid = G.targets.map((t) => ({ x: t.ox, z: t.oz })).concat(G.hides, [G.safehouse, G.fence, G.market, G.hq]);
  G.cafes = []; G.carts = [];
  for (const B of shuffle(G.buildings.slice())) {
    if (G.cafes.length >= 10) break;
    if (B.room) continue;
    const f = pick(B.faces), s = faceStart(B, f);
    if (s.len < 8) continue;
    const along = s.len * rr(0.35, 0.65), wx = s.ox + s.ax * along, wz = s.oz + s.az * along;
    const cx = wx + s.nx * 1.0, cz = wz + s.nz * 1.0;
    if (avoid.some((a) => Math.hypot(a.x - cx, a.z - cz) < 9)) continue;
    if (G.cafes.some((c) => Math.hypot(c.x - cx, c.z - cz) < 35)) continue;
    const seats = [], chairC = col(pick(['#c62828', '#1e5fb0', '#e8e4da', '#2e7d32']));
    for (const o of [-1.3, 1.3]) {
      const tx = cx + s.ax * o, tz = cz + s.az * o;
      g.box(tx - 0.3, 0.92, tz - 0.3, tx + 0.3, 0.96, tz + 0.3, col('#d8d2c6')); g.box(tx - 0.04, 0.22, tz - 0.04, tx + 0.04, 0.92, tz + 0.04, dark);
      g.box(tx - 0.08, 0.96, tz - 0.08, tx + 0.08, 0.99, tz + 0.08, col('#f2efe6')); // tea tray
      for (const sd of [-1, 1]) {
        const sx = tx + s.ax * sd * 0.6, sz = tz + s.az * sd * 0.6, yaw = Math.atan2(-s.ax * sd, -s.az * sd);
        g.box(sx - 0.21, 0.62, sz - 0.21, sx + 0.21, 0.67, sz + 0.21, chairC);
        for (const [lx, lz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) g.box(sx + lx - 0.02, 0.22, sz + lz - 0.02, sx + lx + 0.02, 0.62, sz + lz + 0.02, chairC);
        const bx = sx + s.ax * sd * 0.2, bz = sz + s.az * sd * 0.2; // backrest away from the table
        g.box(bx - (s.az ? 0.2 : 0.02), 0.67, bz - (s.ax ? 0.2 : 0.02), bx + (s.az ? 0.2 : 0.02), 1.12, bz + (s.ax ? 0.2 : 0.02), chairC);
        seats.push([sx, sz, yaw]);
      }
    }
    // shisha by the wall
    const hx = cx - s.nx * 0.45, hz = cz - s.nz * 0.45;
    g.box(hx - 0.12, 0.22, hz - 0.12, hx + 0.12, 0.5, hz + 0.12, col('#2e7d8a')); g.box(hx - 0.025, 0.5, hz - 0.025, hx + 0.025, 1.05, hz + 0.025, col('#c9a14a')); g.box(hx - 0.07, 1.05, hz - 0.07, hx + 0.07, 1.12, hz + 0.07, col('#b84a2a'));
    G.cafes.push({ x: cx, z: cz, seats, nx: s.nx, nz: s.nz, quiet: 0 });
    addSign(scene, 'قهوة', '#5a3a22', '#ffe07a', wx + s.nx * 0.25, 2.7, wz + s.nz * 0.25, Math.atan2(s.nx, s.nz), 1.6);
  }
  // food carts on the kerb, with an umbrella
  const umb = [], tries = 400;
  for (let k = 0; k < tries && G.carts.length < 8; k++) {
    const b = pick(G.blocks); if (b.type !== 'city') continue;
    const side = ri(0, 3), fr = rr(0.35, 0.65), o = 0.55;
    const [x, z, ax, az, nx, nz] = side === 0 ? [lerp(b.x0, b.x1, fr), b.z0 + o, 1, 0, 0, -1] : side === 1 ? [lerp(b.x0, b.x1, fr), b.z1 - o, 1, 0, 0, 1] : side === 2 ? [b.x0 + o, lerp(b.z0, b.z1, fr), 0, 1, -1, 0] : [b.x1 - o, lerp(b.z0, b.z1, fr), 0, 1, 1, 0];
    if (avoid.concat(G.carts, G.cafes).some((a) => Math.hypot(a.x - x, a.z - z) < 14)) continue;
    const kind = pick(['fruit', 'foul', 'fruit']);
    const hx = ax ? 0.7 : 0.35, hz = az ? 0.7 : 0.35;
    g.box(x - hx, 0.55, z - hz, x + hx, 0.95, z + hz, col(kind === 'foul' ? '#2f6fa0' : '#3f8a4a'));
    for (const e of [-0.45, 0.45]) g.box(x + ax * e - 0.05, 0.22, z + az * e - 0.05, x + ax * e + 0.05, 0.55, z + az * e + 0.05, dark);
    if (kind === 'fruit') for (let i = 0; i < 26; i++) { const u = rr(-0.6, 0.6), v = rr(-0.25, 0.25), fx = x + ax * u + nx * v, fz = z + az * u + nz * v, c = col(pick(['#f28c1e', '#f2c230', '#d23b3b', '#7fbf3f'])); g.box(fx - 0.06, 0.95, fz - 0.06, fx + 0.06, 1.07 + R() * 0.05, fz + 0.06, c); }
    else { g.box(x - 0.22, 0.95, z - 0.22, x + 0.22, 1.45, z + 0.22, col('#b8bcc4')); g.box(x - 0.05, 1.45, z - 0.05, x + 0.05, 1.55, z + 0.05, dark); g.box(x + ax * 0.45 - 0.15, 0.95, z + az * 0.45 - 0.15, x + ax * 0.45 + 0.15, 1.05, z + az * 0.45 + 0.15, col('#e8d9b0')); }
    g.box(x - 0.02, 0.95, z - 0.02, x + 0.02, 2.1, z + 0.02, dark);
    umb.push([x, z, pick(['#d23b3b', '#f2c230', '#2f6fd0', '#e8e4da'])]);
    // the seller stands at the end of the cart, facing the pavement
    G.carts.push({ x, z, kind, vx: x + ax * 1.05, vz: z + az * 1.05, yaw: Math.atan2(-nx, -nz) });
  }
  const m = g.mesh(plain); m.castShadow = true; m.receiveShadow = true; scene.add(m);
  for (const [x, z, c] of umb) { const u = new THREE.Mesh(new THREE.ConeGeometry(1.0, 0.45, 8, 1, true), new THREE.MeshStandardMaterial({ color: c, side: THREE.DoubleSide, roughness: 0.8 })); u.position.set(x, 2.25, z); u.castShadow = true; scene.add(u); }
}
function placeHides(scene, plain) {
  const g = new Geo(), body = col('#2f7a46'), lid = col('#1f5a32'), dark = col('#2a2a2a');
  const avoid = G.targets.concat([G.safehouse, G.fence, G.market, G.hq, G.farms.hash.a, G.farms.coke.a, G.farms.shabu.a]);
  G.hides = [];
  for (const B of shuffle(G.buildings.slice())) {
    if (G.hides.length >= 18) break;
    const f = pick(B.faces), s = faceStart(B, f);
    const along = s.len * rr(0.25, 0.75), wx = s.ox + s.ax * along, wz = s.oz + s.az * along;
    const spot = { x: wx + s.nx * 1.75, z: wz + s.nz * 1.75 };
    if (avoid.some((a) => Math.hypot(a.x - spot.x, a.z - spot.z) < 9)) continue;
    if (G.hides.some((h) => Math.hypot(h.x - spot.x, h.z - spot.z) < 30)) continue;
    // box 1.8 wide along the wall, 1.0 deep
    const hx = s.ax ? 0.9 : 0.5, hz = s.az ? 0.9 : 0.5, cx = wx + s.nx * 0.55, cz = wz + s.nz * 0.55;
    g.box(cx - hx, 0.32, cz - hz, cx + hx, 1.3, cz + hz, body);
    g.box(cx - hx - 0.05, 1.3, cz - hz - 0.05, cx + hx + 0.05, 1.42, cz + hz + 0.05, lid);
    for (const [ax, az] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.box(cx + ax * (hx - 0.15) - 0.08, 0.22, cz + az * (hz - 0.15) - 0.08, cx + ax * (hx - 0.15) + 0.08, 0.34, cz + az * (hz - 0.15) + 0.08, dark);
    G.colliders.push({ x0: cx - hx, z0: cz - hz, x1: cx + hx, z1: cz + hz, h: 1.4 });
    G.hides.push(Object.assign(spot, { yaw: Math.atan2(s.nx, s.nz), color: 0x9aa3ad, css: '#9aa3ad' }));
  }
  const m = g.mesh(plain); m.castShadow = true; m.receiveShadow = true; scene.add(m);
}

// ---------------------------------------------------------------- instanced props
function buildInstances(scene) {
  const dummy = new THREE.Object3D();
  const inst = (geo, m, list, set, shadow = false, colors) => {
    const im = new THREE.InstancedMesh(geo, m, Math.max(1, list.length));
    im.count = list.length;
    list.forEach((it, k) => { dummy.position.set(0, 0, 0); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); set(it); dummy.updateMatrix(); im.setMatrixAt(k, dummy.matrix); if (colors) im.setColorAt(k, colors(it)); });
    im.castShadow = shadow; scene.add(im); return im;
  };
  inst(new THREE.CylinderGeometry(0.65, 0.65, 1.3, 12), mat('#e2e2e2', { roughness: 0.4, metalness: 0.5 }), props.tanks, (t) => dummy.position.set(t[0], t[1] + 1.05, t[2]), true);
  inst(new THREE.BoxGeometry(1, 0.7, 0.7), mat('#9aa0a6', { roughness: 0.5, metalness: 0.4 }), props.acs, (t) => { dummy.position.set(t[0], t[1] + 0.35, t[2]); dummy.rotation.y = t[3]; }, true);
  const dish = new THREE.SphereGeometry(0.5, 12, 6, 0, TAU, 0, Math.PI / 2.4); dish.rotateX(-1.1); dish.translate(0, 0.8, 0);
  inst(dish, mat('#eeeeee', { side: THREE.DoubleSide, roughness: 0.5 }), props.dishes, (t) => { dummy.position.set(t[0], t[1], t[2]); dummy.rotation.y = t[3]; });
  // balconies: slab + railing
  const slab = new THREE.BoxGeometry(2.6, 0.14, 0.9); const rail = new THREE.BoxGeometry(2.6, 0.9, 0.06); rail.translate(0, 0.5, 0.42);
  const railL = new THREE.BoxGeometry(0.06, 0.9, 0.9); railL.translate(-1.27, 0.5, 0); const railR = railL.clone(); railR.translate(2.54, 0, 0);
  inst(mergeGeometries([slab, rail, railL, railR]), mat('#6e655c', { roughness: 0.7 }), props.balc, (b) => { dummy.position.set(b[0], b[1], b[2]); dummy.rotation.y = b[3]; }, true);
  // ground floor shop windows (glow at night) and awnings
  const shopG = new THREE.PlaneGeometry(3.2, 2.3); shopG.translate(0, 1.4, 0);
  dyn.shopMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: true });
  inst(shopG, dyn.shopMat, props.shops, (s) => { dummy.position.set(s[0], 0.22, s[1]); dummy.rotation.y = s[2]; }, false, () => col(pick(['#ffd9a0', '#fff1d6', '#bfe3ff', '#ffc4a8', '#e8ffd6'])));
  const awn = new THREE.BoxGeometry(3.6, 0.1, 1.2); awn.rotateX(0.3); awn.translate(0, 2.95, 0);
  inst(awn, new THREE.MeshStandardMaterial({ roughness: 0.8 }), props.awn, (a) => { dummy.position.set(a[0], 0.22, a[1]); dummy.rotation.y = a[2]; }, true, (a) => col(a[3]));
  // palms
  const trunk = new THREE.CylinderGeometry(0.16, 0.26, 7, 7); trunk.translate(0, 3.5, 0);
  const leafs = [];
  for (let k = 0; k < 9; k++) { const l = new THREE.BoxGeometry(0.55, 0.05, 3.4); l.translate(0, 0, 1.6); l.rotateX(0.55 + (k % 2) * 0.25); l.rotateY((k / 9) * TAU); l.translate(0, 7, 0); leafs.push(l); }
  const crown = mergeGeometries(leafs);
  const pl = props.palms.map((p) => [p[0], p[1], rr(0.8, 1.15), R() * TAU, rr(-0.12, 0.12)]);
  const setPalm = (p) => { dummy.position.set(p[0], 0.24, p[1]); dummy.scale.setScalar(p[2]); dummy.rotation.set(p[4], p[3], 0); };
  inst(trunk, mat('#7b5b3d'), pl, setPalm, true);
  inst(crown, mat('#3f7a35', { side: THREE.DoubleSide }), pl, setPalm, true);
  // street trees on the sidewalks, clear of doors, hiding spots and lamps
  const keepClear = G.targets.concat([G.safehouse, G.fence, G.market, G.hq], G.hides);
  for (const b of G.blocks) {
    if (b.type !== 'city') continue;
    for (const f of [0.5]) for (const [x, z] of [[lerp(b.x0, b.x1, f), b.z0 + 1.1], [lerp(b.x0, b.x1, f), b.z1 - 1.1], [b.x0 + 1.1, lerp(b.z0, b.z1, f)], [b.x1 - 1.1, lerp(b.z0, b.z1, f)]]) {
      if (keepClear.some((t) => Math.hypot(t.x - x, t.z - z) < 4)) continue;
      props.trees.push([x, z, rr(0.75, 0.95), 1]);
    }
  }
  const tTrunk = new THREE.CylinderGeometry(0.14, 0.22, 2.6, 7); tTrunk.translate(0, 1.3, 0);
  const tTop = new THREE.IcosahedronGeometry(1.7, 1); tTop.scale(1, 0.85, 1); tTop.translate(0, 3.4, 0);
  const setT = (t) => { dummy.position.set(t[0], t[3] ? 0.22 : 0.24, t[1]); dummy.scale.setScalar(t[2]); dummy.rotation.y = t[0] * 1.3; };
  inst(tTrunk, mat('#6b4a2e'), props.trees, setT, true);
  inst(tTop, mat('#ffffff', { flatShading: true }), props.trees, setT, true, () => col(pick(['#3f8f3a', '#4fa246', '#2f7a36', '#5aa83e', '#6bb04a'])));
  // forest pines
  const pT = new THREE.CylinderGeometry(0.18, 0.3, 3, 6); pT.translate(0, 1.5, 0);
  const cones = []; for (let k = 0; k < 3; k++) { const c = new THREE.ConeGeometry(2.2 - k * 0.55, 3 - k * 0.4, 8); c.translate(0, 3 + k * 1.7, 0); cones.push(c); }
  const pTop = mergeGeometries(cones);
  const setP = (t) => { dummy.position.set(t[0], 0, t[1]); dummy.scale.setScalar(t[2]); dummy.rotation.y = t[0]; };
  inst(pT, mat('#5a3e26'), props.pines, setP, true);
  inst(pTop, mat('#ffffff', { flatShading: true }), props.pines, setP, true, () => col(pick(['#24603a', '#2d6e3c', '#1f5530', '#357a40'])));
  // traffic lights: pole, head, and one lamp that shows the colour for its direction
  const tp = new THREE.CylinderGeometry(0.09, 0.11, 3.6, 6); tp.translate(0, 1.8, 0);
  const th = new THREE.BoxGeometry(0.42, 1.1, 0.42); th.translate(0, 3.9, 0);
  const setTL = (t) => dummy.position.set(t[0], 0.22, t[1]);
  inst(mergeGeometries([tp, th]), mat('#2a2c33', { roughness: 0.5 }), props.tlights, setTL, true);
  const lamp = new THREE.SphereGeometry(0.26, 10, 8); lamp.translate(0, 3.9, 0);
  dyn.tl = inst(lamp, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), props.tlights, setTL, false, () => col('#ff2a2a'));
  dyn.tlList = props.tlights;
  // street lights (keep them clear of doors and markers)
  const spots = G.targets.concat([G.safehouse, G.fence, G.market, G.hq], G.hides);
  props.lights = props.lights.filter((l) => !G.blocks.some((b) => b.type !== 'city' && b.type !== 'park' && b.type !== 'safe' && b.type !== 'fence' && l[0] > b.x0 + 1 && l[0] < b.x1 - 1 && l[1] > b.z0 + 1 && l[1] < b.z1 - 1));
  props.lights = props.lights.filter((l) => !spots.some((t) => Math.hypot(t.x - l[0], t.z - l[1]) < 4.5));
  const pole = new THREE.CylinderGeometry(0.08, 0.11, 6, 6); pole.translate(0, 3, 0);
  const arm = new THREE.BoxGeometry(0.1, 0.1, 1.4); arm.translate(0, 6, -0.6);
  const setL = (l) => { dummy.position.set(l[0], 0.22, l[1]); dummy.rotation.y = l[2]; };
  inst(mergeGeometries([pole, arm]), mat('#3b3d45', { metalness: 0.6, roughness: 0.45 }), props.lights, setL);
  const bulb = new THREE.BoxGeometry(0.35, 0.12, 0.6); bulb.translate(0, 5.92, -1.2);
  dyn.bulbMat = new THREE.MeshBasicMaterial({ color: 0xffe2a8 });
  inst(bulb, dyn.bulbMat, props.lights, setL);
  // pools of light on the ground (visible at night)
  const pool = new THREE.PlaneGeometry(9, 9); pool.rotateX(-Math.PI / 2); pool.translate(0, 0.05, -1.6);
  dyn.poolMat = new THREE.MeshBasicMaterial({ map: glowTex, color: 0xffc98a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  dyn.pools = inst(pool, dyn.poolMat, props.lights, (l) => { dummy.position.set(l[0], 0.22, l[1]); dummy.rotation.y = l[2]; });
  // road paint
  const paint = new THREE.MeshStandardMaterial({ color: 0xe9e4d6, roughness: 0.7 });
  const dash = new THREE.PlaneGeometry(2.6, 0.18); dash.rotateX(-Math.PI / 2);
  inst(dash, paint, props.dashes, (d) => { dummy.position.set(d[0], 0.02, d[1]); dummy.rotation.y = d[2] ? Math.PI / 2 : 0; });
  const zb = new THREE.PlaneGeometry(2.4, 0.9); zb.rotateX(-Math.PI / 2);
  inst(zb, paint, props.zebra, (d) => { dummy.position.set(d[0], 0.021, d[1]); dummy.rotation.y = d[2] ? Math.PI / 2 : 0; });
}

// ---------------------------------------------------------------- day / night
const K = {
  day: { top: '#1f63c9', mid: '#7fb8f0', low: '#f2e6cc', sun: '#fff1d6', sunI: 2.9, hs: '#cfe4ff', hg: '#a08a6a', hI: 1.15, fog: '#bcd4ee', exp: 0.98 },
  gold: { top: '#2a2c66', mid: '#ff8a55', low: '#ffd488', sun: '#ffaa62', sunI: 2.7, hs: '#ffdcb8', hg: '#5e4c78', hI: 1.15, fog: '#f0a878', exp: 1.08 },
  night: { top: '#050820', mid: '#10204e', low: '#283466', sun: '#a8c0ff', sunI: 0.6, hs: '#4f63a0', hg: '#221f36', hI: 0.8, fog: '#141c3a', exp: 1.45 },
};
const tmpA = new THREE.Color(), tmpB = new THREE.Color();
function mix3(key, wDay, wGold, wNight, out) {
  out.set(K.day[key]).multiplyScalar(wDay);
  tmpA.set(K.gold[key]).multiplyScalar(wGold); out.add(tmpA);
  tmpB.set(K.night[key]).multiplyScalar(wNight); out.add(tmpB);
  return out;
}
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const sunDir = new THREE.Vector3();
export function updateDayNight(dt, force = false) {
  G.tod = (G.tod + dt / 25) % 24; // one game hour every 25 seconds
  const a = ((G.tod - 6) / 12) * Math.PI;
  const e = Math.sin(a);
  sunDir.set(Math.cos(a), Math.max(e, -0.4), 0.35).normalize();
  const wNight = smooth(0.05, -0.15, e), wDay = smooth(0.12, 0.45, e) * (1 - wNight), wGold = Math.max(0, 1 - wNight - wDay);
  G.night = wNight;
  skyU.sunDir.value.copy(sunDir);
  mix3('top', wDay, wGold, wNight, skyU.top.value); mix3('mid', wDay, wGold, wNight, skyU.mid.value); mix3('low', wDay, wGold, wNight, skyU.low.value);
  mix3('sun', wDay, wGold, 0, skyU.sunCol.value); skyU.night.value = wNight;
  const L = G.lights;
  if (L) {
    // the light comes from the sun by day and from the moon by night
    L.dir.copy(e > -0.05 ? sunDir : tmpV.copy(sunDir).multiplyScalar(-1)).setY(Math.max(0.25, Math.abs(sunDir.y)));
    L.dir.normalize();
    mix3('sun', wDay, wGold, wNight, L.sun.color); L.sun.intensity = K.day.sunI * wDay + K.gold.sunI * wGold + K.night.sunI * wNight;
    mix3('hs', wDay, wGold, wNight, L.hemi.color); mix3('hg', wDay, wGold, wNight, L.hemi.groundColor); L.hemi.intensity = K.day.hI * wDay + K.gold.hI * wGold + K.night.hI * wNight;
    mix3('fog', wDay, wGold, wNight, G.scene.fog.color);
    G.renderer.toneMappingExposure = K.day.exp * wDay + K.gold.exp * wGold + K.night.exp * wNight;
  }
  const n = wNight, dusk = Math.max(n, wGold * 0.5);
  for (const f of dyn.facades || []) f.emissiveIntensity = 0.12 + dusk * 1.5;
  setCityNight(dusk);
  if (dyn.shopMat) dyn.shopMat.color.setScalar(0.18 + dusk * 1.1);
  if (dyn.bulbMat) dyn.bulbMat.color.set(0xffe2a8).multiplyScalar(0.35 + dusk * 2.2);
  if (dyn.poolMat) dyn.poolMat.opacity = dusk * 0.5;
  for (const s of dyn.signs || []) s.emissiveIntensity = 0.3 + dusk * 0.9;
  // reflections follow the sky
  envT -= dt;
  if (force || (envT <= 0 && Math.abs(envNight - wNight - wGold * 0.3) > 0.04)) {
    envT = 2; envNight = wNight + wGold * 0.3;
    const rt = pmrem.fromScene(envScene, 0, 1, 2000);
    G.scene.environment = rt.texture;
    if (envRT) envRT.dispose();
    envRT = rt;
  }
  if (dyn.waterNrm) dyn.waterNrm.offset.y = (G.time * 0.004) % 1;
}
const tmpV = new THREE.Vector3();

// ---------------------------------------------------------------- traffic lights
// every inner crossing runs a 20 s cycle: east-west green 8 s, amber 2 s, then north-south the same
export function lightState(i, j, axis) {
  const t = (G.time + ((i * 7 + j * 13) % 20)) % 20;
  if (axis === 'x') return t < 8 ? 'g' : t < 10 ? 'y' : 'r';
  return t >= 10 && t < 18 ? 'g' : t >= 18 ? 'y' : 'r';
}
export const hasLight = (i, j) => i >= 1 && j >= 1 && i <= NB - 1 && j <= NB - 1;
function addTrafficLights() {
  for (let i = 1; i < NB; i++) for (let j = 1; j < NB; j++) {
    const x = roadC(i), z = roadC(j), o = ROAD / 2 + 0.9;
    props.tlights.push([x - o, z + o, i, j, 'x'], [x + o, z - o, i, j, 'x'], [x - o, z - o, i, j, 'z'], [x + o, z + o, i, j, 'z']);
  }
}
const TLC = { g: col('#2aff6a'), y: col('#ffc12a'), r: col('#ff2a2a') };
export function updateLights() {
  const im = dyn.tl; if (!im) return;
  let ch = false;
  dyn.tlList.forEach((t, k) => { const st = lightState(t[2], t[3], t[4]); if (t[5] !== st) { t[5] = st; im.setColorAt(k, TLC[st]); ch = true; } });
  if (ch) im.instanceColor.needsUpdate = true;
}

// ---------------------------------------------------------------- the forest: a second area north of the city with a village and the farms
const FARM_SPOT = { hash: [-110, -282], coke: [82, -282], shabu: [-14, -282] };
function buildForest(scene, plain) {
  const g = new Geo(), z0 = FZ0, z1 = -HALF;
  const gm = rep(canvasTex(256, 256, (c) => noisePaint(c, 256, 256, '#4f7a34', 45, 12000, 3)));
  gm.repeat.set(WORLD / 12, FD / 12);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(WORLD + 4, FD), new THREE.MeshStandardMaterial({ map: gm, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0.01, (z0 + z1) / 2 - 2); ground.receiveShadow = true; scene.add(ground);
  const road = col('#3d3c42'), dirt = col('#8a6a48');
  // main road from the city into the forest, then a cross road to the three farms
  g.box(-5, 0.0, -258, 5, 0.03, z1 + 6, road);
  for (let z = -255; z < z1; z += 6) g.box(-0.15, 0.03, z, 0.15, 0.04, z + 3, col('#f2e6cc'));
  g.box(-116, 0.0, -258, 116, 0.03, -246, dirt);
  // village around the entrance: wooden houses with pitched roofs
  const houses = [[-40, -205], [-62, -228], [-30, -232], [32, -206], [56, -224], [24, -230], [-64, -196], [66, -198]];
  G.village = houses.map(([x, z]) => ({ x, z }));
  for (const [x, z] of houses) {
    const w = rr(7, 9), d = rr(6, 7.5), wc = col(pick(['#b07a4a', '#9a6a40', '#c48a58', '#d8c09a'])), rc = col(pick(['#8a2f2a', '#5a3a2a', '#3a4a5a']));
    g.box(x - w / 2, 0, z - d / 2, x + w / 2, 3, z + d / 2, wc);
    for (let k = 0; k < 6; k++) { const t = k / 6; g.box(x - w / 2 - 0.3, 3 + t * 2, z - d / 2 - 0.3 + t * d / 2, x + w / 2 + 0.3, 3.3 + t * 2, z + d / 2 + 0.3 - t * d / 2, rc); }
    g.box(x - 0.6, 0, z + d / 2, x + 0.6, 2.1, z + d / 2 + 0.05, col('#3a2414'));
    for (const sx of [-1, 1]) g.box(x + sx * w / 4 - 0.5, 1.2, z + d / 2, x + sx * w / 4 + 0.5, 2.1, z + d / 2 + 0.05, col('#ffe2a0'));
    G.colliders.push({ x0: x - w / 2, z0: z - d / 2, x1: x + w / 2, z1: z + d / 2, h: 4 });
  }
  const m = g.mesh(plain); m.receiveShadow = true; m.castShadow = true; scene.add(m);
  addSign(scene, 'غابة النيل', '#2f5a2a', '#fff', 8, 3.2, z1 - 4, 0, 4);
  // farms in clearings
  for (const k of ['hash', 'coke', 'shabu']) { const [x, z] = FARM_SPOT[k]; buildFarm(scene, plain, k, { x0: x, z0: z, x1: x + BLOCK, z1: z + BLOCK }); }
  // trees everywhere else
  const clear = (x, z) => {
    if (z > z1 - 5) return false;
    if (Math.abs(x) < 9 && z > -262) return false;
    if (Math.abs(z + 252) < 10 && Math.abs(x) < 122) return false;
    for (const [fx, fz] of Object.values(FARM_SPOT)) if (x > fx - 5 && x < fx + BLOCK + 5 && z > fz - 5 && z < fz + BLOCK + 5) return false;
    for (const h of houses) if (Math.abs(x - h[0]) < 9 && Math.abs(z - h[1]) < 8) return false;
    if (Math.abs(x - 8) < 4 && Math.abs(z - (z1 - 4)) < 3) return false;
    return true;
  };
  for (let n = 0, tries = 0; n < 520 && tries < 6000; tries++) {
    const x = rr(-HALF + 2, HALF - 2), z = rr(z0 + 2, z1 - 6);
    if (!clear(x, z)) continue;
    if (R() < 0.75) props.pines.push([x, z, rr(0.85, 1.35)]); else props.trees.push([x, z, rr(1, 1.4), 0]);
    G.colliders.push({ x0: x - 0.35, z0: z - 0.35, x1: x + 0.35, z1: z + 0.35, h: 6 });
    n++;
  }
}

// ---------------------------------------------------------------- police checkpoints (كماين)
export function buildCheckpoints(scene, carModel) {
  G.posts = [];
  const spots = [];
  const used = new Set();
  while (spots.length < 3) {
    const j = ri(1, NB - 1), i = ri(0, NB - 1), key = i + ',' + j; if (used.has(key)) continue; used.add(key);
    spots.push({ x: (roadC(i) + roadC(i + 1)) / 2, z: roadC(j), axis: 'x' });
  }
  spots.push({ x: 0, z: -HALF - 26, axis: 'z' });
  const g = new Geo();
  for (const s of spots) {
    const ax = s.axis === 'x';
    // striped barriers on both edges of the road, lanes left open
    for (const side of [-1, 1]) {
      const o = side * (ROAD / 2 - 0.7);
      for (let k = 0; k < 4; k++) {
        const along = -1.8 + k * 0.9, cc = k % 2 ? col('#ffffff') : col('#e02a2a');
        if (ax) g.box(s.x + along, 0.6, s.z + o - 0.1, s.x + along + 0.9, 0.95, s.z + o + 0.1, cc);
        else g.box(s.x + o - 0.1, 0.6, s.z + along, s.x + o + 0.1, 0.95, s.z + along + 0.9, cc);
      }
      for (const along of [-1.6, 1.6]) { if (ax) g.box(s.x + along - 0.06, 0, s.z + o - 0.06, s.x + along + 0.06, 0.95, s.z + o + 0.06, col('#555')); else g.box(s.x + o - 0.06, 0, s.z + along - 0.06, s.x + o + 0.06, 0.95, s.z + along + 0.06, col('#555')); }
      if (ax) G.colliders.push({ x0: s.x - 1.8, z0: s.z + o - 0.15, x1: s.x + 1.8, z1: s.z + o + 0.15, h: 1 });
      else G.colliders.push({ x0: s.x + o - 0.15, z0: s.z - 1.8, x1: s.x + o + 0.15, z1: s.z + 1.8, h: 1 });
    }
    // cones leading in
    for (let k = 1; k <= 3; k++) for (const d of [-1, 1]) { const cx = ax ? s.x + d * (2.5 + k * 2) : s.x + (ROAD / 2 - 1.6 - k * 0.3), cz = ax ? s.z + (ROAD / 2 - 1.6 - k * 0.3) : s.z + d * (2.5 + k * 2); const cn = new THREE.Mesh(CONE, CONE_M); cn.position.set(cx, 0.35, cz); scene.add(cn); }
    // a parked police car next to it
    const car = carModel(); const cx = ax ? s.x + 7 : s.x - (ROAD / 2 - 1.4), cz = ax ? s.z - (ROAD / 2 - 1.4) : s.z + 7;
    car.position.set(cx, 0, cz); car.rotation.y = ax ? 0 : -Math.PI / 2; scene.add(car);
    G.colliders.push(ax ? { x0: cx - 2.3, z0: cz - 1, x1: cx + 2.3, z1: cz + 1, h: 1.5 } : { x0: cx - 1, z0: cz - 2.3, x1: cx + 1, z1: cz + 2.3, h: 1.5 });
    G.posts.push({ x: s.x, z: s.z, axis: s.axis, cops: [], checked: false, carG: car });
  }
  scene.add(g.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 })));
}
const CONE = new THREE.ConeGeometry(0.25, 0.7, 10), CONE_M = new THREE.MeshStandardMaterial({ color: 0xff6a1a });

// ---------------------------------------------------------------- the bridge east over the Nile to the other city (closed for now)
function buildBridge(scene, plain) {
  const g = new Geo(), z = roadC(4), x0 = HALF - 1, x1 = HALF + 132, W = ROAD / 2;
  const deck = col('#4a4950'), side = col('#cfc6b8'), steel = col('#b8423a');
  g.box(x0, -0.9, z - W - 1.4, x1, 0.02, z + W + 1.4, col('#8a8278'));
  g.box(x0, 0.02, z - W, x1, 0.05, z + W, deck);
  for (let x = x0 + 2; x < x1; x += 6) g.box(x, 0.05, z - 0.12, x + 3, 0.06, z + 0.12, col('#f2e6cc'));
  for (const s of [-1, 1]) {
    g.box(x0, 0.02, z + s * W, x1, 0.25, z + s * (W + 1.4), side);
    g.box(x0, 0.25, z + s * (W + 1.25), x1, 1.25, z + s * (W + 1.4), steel);
  }
  for (let x = x0 + 18; x < x1 - 4; x += 22) g.box(x - 1.2, -9, z - W - 1, x + 1.2, -0.9, z + W + 1, col('#9a9288'));
  // two towers with cables
  for (const tx of [x0 + 45, x0 + 95]) for (const s of [-1, 1]) g.box(tx - 0.8, 0.02, z + s * (W + 1.4) - 0.8, tx + 0.8, 22, z + s * (W + 1.4) + 0.8, steel);
  for (const tx of [x0 + 45, x0 + 95]) g.box(tx - 0.8, 19, z - W - 2.2, tx + 0.8, 21, z + W + 2.2, steel);
  scene.add(g.mesh(plain));
  const pts = [];
  for (const tx of [x0 + 45, x0 + 95]) for (const s of [-1, 1]) for (let k = 1; k <= 6; k++) { pts.push(tx, 21, z + s * (W + 1.4), tx - k * 3.5, 1.2, z + s * (W + 1.4), tx, 21, z + s * (W + 1.4), tx + k * 3.5, 1.2, z + s * (W + 1.4)); }
  const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  scene.add(new THREE.LineSegments(cg, new THREE.LineBasicMaterial({ color: 0xd8d0c8 })));
  // the closed gate at the city end
  const gb = new Geo(), gx = HALF - 3;
  for (let k = 0; k < 8; k++) gb.box(gx - 0.3, 0.6, z - W + k * 1.5, gx + 0.3, 1.4, z - W + (k + 1) * 1.5, k % 2 ? col('#ffffff') : col('#e02a2a'));
  for (const s of [-1, 1]) gb.box(gx - 0.4, 0, z + s * W - 0.4, gx + 0.4, 3.4, z + s * W + 0.4, col('#3a3a40'));
  gb.box(gx - 0.2, 3.4, z - W - 0.4, gx + 0.2, 3.8, z + W + 0.4, col('#3a3a40'));
  scene.add(gb.mesh(plain));
  G.colliders.push({ x0: gx - 0.5, z0: z - W - 1, x1: gx + 0.5, z1: z + W + 1, h: 3 });
  addSign(scene, 'خروج من المدينة', '#0f6b3a', '#fff', gx - 0.35, 2.6, z, -Math.PI / 2, 5);
  G.bridge = { x: gx - 4, z };
  buildExits(scene, plain, gx, z);
}
// ---------------------------------------------------------------- the ways out of the heist city (back to the world map)
function buildExits(scene, plain, bx, bz) {
  const W = ROAD / 2, steel = col('#2a2d33'), neon = new THREE.MeshBasicMaterial({ color: 0x3dff8a, toneMapped: false });
  G.exits = [{ x: bx - 6, z: bz, name: 'بوابة الجسر' }];
  // south and west: an arch over the end of the middle road
  const gates = [{ x: roadC(4), z: HALF - 1.2, ax: 'x', name: 'البوابة القبلية', ry: Math.PI }, { x: -HALF + 1.2, z: roadC(4), ax: 'z', name: 'البوابة الغربية', ry: Math.PI / 2 }];
  for (const q of gates) {
    const g = new Geo();
    for (const s of [-1, 1]) { const px = q.ax === 'x' ? q.x + s * (W + 0.6) : q.x, pz = q.ax === 'x' ? q.z : q.z + s * (W + 0.6); g.box(px - 0.5, 0, pz - 0.5, px + 0.5, 6, pz + 0.5, steel); }
    if (q.ax === 'x') g.box(q.x - W - 1.1, 5.4, q.z - 0.4, q.x + W + 1.1, 6.4, q.z + 0.4, steel); else g.box(q.x - 0.4, 5.4, q.z - W - 1.1, q.x + 0.4, 6.4, q.z + W + 1.1, steel);
    scene.add(g.mesh(plain));
    const bar = new THREE.Mesh(q.ax === 'x' ? new THREE.BoxGeometry(2 * W + 2.2, 0.12, 0.85) : new THREE.BoxGeometry(0.85, 0.12, 2 * W + 2.2), neon); bar.position.set(q.x, 5.35, q.z); scene.add(bar);
    addSign(scene, 'خروج من المدينة', '#0f6b3a', '#fff', q.x + (q.ax === 'z' ? 0.45 : 0), 4.2, q.z - (q.ax === 'x' ? 0.45 : 0), q.ry, 5);
    G.exits.push({ x: q.ax === 'x' ? q.x : q.x + 5, z: q.ax === 'x' ? q.z - 5 : q.z, name: q.name });
  }
  for (const e of G.exits) Object.assign(e, marker(scene, e.x, e.z, 0x3dff8a, 2.2));
}
