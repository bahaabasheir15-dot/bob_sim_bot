// Gift lab: a stand-alone test bench for ONE 3D gift (the crystal rose) over the real game room.
// Not part of the game build. We tune the look here; only when the user approves it is it moved into src/gift3d.js.
// Rules being tested (from the user):
//  - the gift is medium/small and floats in the middle of the scene, not filling the screen
//  - transparent stage: the room and the players stay visible behind; only a light halo base and orbit rings
//  - balanced light: the gift and the rings stand out without burning the room behind
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { SavePass } from 'three/examples/jsm/postprocessing/SavePass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { LUXURY_THEMES, initLuxuryScene, createMetalMaterial, createGemMaterial } from '../src/LuxuryDesignEngine.js';

const TH = LUXURY_THEMES.royal_gold_purple;
const P = Object.fromEntries(new URLSearchParams(location.search)); // ?still=1&t=1.5 for screenshots
// ---------------------------------------------------------------- tuning knobs (one place)
const K = {
  giftScale: 0.55,   // the rose is ~2.7 units tall -> ~1.5 units on screen (about a quarter of the view height)
  giftY: 0.12,       // middle of the scene
  baseY: -0.82,      // light base just under the stem tip
  camZ: 9,           // camera distance (portrait)
  exposure: 1.0,
  bloom: 0.45, bloomRadius: 0.35, bloomThreshold: 0.82,
  glowOverRoom: 0.55, // how much of the glow is added over the room (1 = all of it)
};

// ---------------------------------------------------------------- small helpers
const hot = (hex, k) => new THREE.Color(hex).multiplyScalar(k); // brighter than white: bloom catches it
const glowMat = (hex, k, extra = {}) => new THREE.MeshBasicMaterial({ color: hot(hex, k), toneMapped: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, ...extra });
function radial(stops, size = 128) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d');
  const q = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2); for (const [o, col] of stops) q.addColorStop(o, col);
  g.fillStyle = q; g.fillRect(0, 0, size, size); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const DOT = radial([[0, 'rgba(255,255,255,1)'], [0.2, 'rgba(255,255,255,.85)'], [0.5, 'rgba(255,255,255,.18)'], [1, 'rgba(255,255,255,0)']], 64);
const POOL = radial([[0, 'rgba(255,236,200,.9)'], [0.35, 'rgba(255,200,120,.35)'], [0.7, 'rgba(190,120,255,.12)'], [1, 'rgba(0,0,0,0)']]);
const pointsMat = (hex, size, k = 1.4) => new THREE.PointsMaterial({ color: hot(hex, k), size, map: DOT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });

// ---------------------------------------------------------------- materials (from the engine)
const gold = () => { const m = createMetalMaterial(TH, '#ffc94a'); m.emissive = new THREE.Color(0x4a2a00); m.emissiveIntensity = 0.25; m.envMapIntensity = 1.4; return m; };
const cutCrystal = (color, glowHex, glow) => { const m = createGemMaterial(color, glowHex); Object.assign(m, { flatShading: true, emissiveIntensity: glow, roughness: 0.03, transmission: 0.2, thickness: 0.5, ior: 1.6, iridescence: 0.35, envMapIntensity: 1.5, side: THREE.DoubleSide, specularIntensity: 1 }); return m; };

// ---------------------------------------------------------------- geometry
function petalGeo(w, h, cup, curl, sx, sy) {
  const g = new THREE.PlaneGeometry(w, h, sx, sy), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = p.getY(i) / h + 0.5, u = p.getX(i) / (w / 2);
    const width = Math.pow(Math.max(0, Math.sin(Math.min(1, v * 1.08) * Math.PI * 0.62 + 0.25)), 0.9) * (v > 0.82 ? Math.sqrt(Math.max(0, 1 - ((v - 0.82) / 0.2) ** 2)) * 0.25 + 0.75 : 1);
    let z = -cup * u * u * (w / 2) * 0.9 * (0.4 + 0.6 * v);
    z += curl * Math.pow(Math.max(0, v - 0.55) / 0.45, 2.2) * h * 0.38;
    p.setXYZ(i, u * (w / 2) * width, v * h, z);
  }
  g.computeVertexNormals(); return g;
}
function leafGeo(w, h, sx, sy) {
  const g = new THREE.PlaneGeometry(w, h, sx, sy), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const v = p.getY(i) / h + 0.5, u = p.getX(i) / (w / 2); p.setXYZ(i, u * (w / 2) * Math.pow(Math.max(0, Math.sin(v * Math.PI)), 0.8), v * h, -Math.abs(u) * w * 0.18 + Math.sin(v * Math.PI) * 0.03); }
  g.computeVertexNormals(); return g;
}

// ---------------------------------------------------------------- the crystal rose
function rose() {
  const root = new THREE.Group(), pink = cutCrystal(0xf0306f, 0xd0104e, 0.42), leafM = cutCrystal(0x22c56c, 0x0b8a3e, 0.3), g = gold();
  const head = new THREE.Group(); head.position.y = 0.62; const N = 30;
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1), pv = new THREE.Group(); pv.rotation.y = i * 2.39996; // golden-angle spiral
    const m = new THREE.Mesh(petalGeo(0.3 + 0.75 * t, 0.36 + 0.55 * t, 1.35 - 0.75 * t, 0.1 + 0.85 * t, 4, 5), pink);
    m.position.set(0, -0.1 * t, 0.02 + 0.2 * t); m.rotation.x = -(0.05 + 1.3 * Math.pow(t, 1.5)); pv.add(m); head.add(pv);
  }
  for (let k = 0; k < 5; k++) { const sp = new THREE.Group(); sp.rotation.y = (k / 5) * Math.PI * 2 + 0.3; const m = new THREE.Mesh(leafGeo(0.14, 0.42, 3, 5), leafM); m.position.set(0, -0.12, 0.1); m.rotation.x = 1.75; sp.add(m); head.add(sp); }
  const tube = (pts, r) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q))), 48, r, 10), g);
  root.add(head, tube([[0, 0.55, 0], [0.06, 0, 0.02], [-0.08, -0.6, 0], [0.04, -1.2, 0], [0.12, -1.5, 0]], 0.045));
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.12, 10), g); tip.position.set(0.14, -1.56, 0); tip.rotation.z = 2.6; root.add(tip);
  for (const [y, side, len, rot] of [[0.05, 1, 0.55, 0.5], [-0.25, -1, 0.6, -0.45], [-0.55, 1, 0.5, 0.65], [-0.8, -1, 0.5, -0.6], [0.25, -1, 0.35, -0.3]]) {
    const x0 = Math.sin(y * 2) * 0.05; root.add(tube([[x0, y, 0], [x0 + side * len * 0.45, y + 0.12, 0.05], [x0 + side * len, y + 0.05, 0.08]], 0.018));
    const lf = new THREE.Mesh(leafGeo(0.24, 0.5, 3, 6), leafM); lf.position.set(x0 + side * len, y + 0.05, 0.08); lf.rotation.set(0.35, side * 0.4, -side * (1.2 + rot * 0.3)); root.add(lf);
  }
  for (const [y, side] of [[-1.05, 1], [-1.3, -1]]) { const c = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.014, 8, 24, Math.PI * 1.6), g); c.position.set(side * 0.13, y, 0); c.rotation.z = side * 0.8; root.add(c); }
  root.position.y = -0.03; // centre the model (stem tip -1.62, head top ~1.15)
  root.userData.tick = (t) => { head.rotation.y = Math.sin(t * 1.1) * 0.12; };
  return root;
}

// ---------------------------------------------------------------- light stage: no podium, no backdrop
function lightBase() {
  const g = new THREE.Group(); g.position.y = K.baseY;
  const pool = new THREE.Mesh(new THREE.CircleGeometry(0.95, 64), new THREE.MeshBasicMaterial({ map: POOL, color: hot(0xffffff, 0.55), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  pool.rotation.x = -Math.PI / 2; g.add(pool);
  const ring = (r, w, hex, k, op) => { const m = new THREE.Mesh(new THREE.RingGeometry(r - w, r, 128), glowMat(hex, k, { opacity: op, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; g.add(m); return m; };
  const r1 = ring(0.7, 0.012, 0xffd27a, 1.6, 0.9), r2 = ring(0.92, 0.006, TH.auraColor, 1.5, 0.55);
  // rising motes
  const n = 50, pos = new Float32Array(n * 3), sp = [];
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 0.65; pos.set([Math.cos(a) * r, Math.random() * 1.6, Math.sin(a) * r], i * 3); sp.push(0.25 + Math.random() * 0.35); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const motes = new THREE.Points(pg, pointsMat(0xffe2a8, 0.05, 1.2)); g.add(motes);
  g.userData.tick = (t, dt) => {
    r1.material.opacity = 0.75 + Math.sin(t * 3) * 0.15; r2.rotation.z += dt * 0.3; pool.material.opacity = 0.85 + Math.sin(t * 2) * 0.1;
    const a = pg.attributes.position; for (let i = 0; i < n; i++) { let y = a.getY(i) + sp[i] * dt; if (y > 1.6) y = 0; a.setY(i, y); } a.needsUpdate = true;
    motes.material.opacity = 0.8;
  };
  return g;
}
function orbits() {
  const g = new THREE.Group(); g.position.y = K.giftY + 0.1;
  const rings = [];
  for (const [r, tx, tz, hex, k] of [[1.0, 1.25, 0.25, 0xffd27a, 1.8], [1.12, 1.4, -0.35, 0xffc0e8, 1.5]]) {
    const piv = new THREE.Group(); piv.rotation.set(tx, 0, tz);
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.007, 6, 200), glowMat(hex, k, { opacity: 0.8 })); piv.add(m);
    // a few bright beads riding the ring
    const bp = new Float32Array(3 * 3); for (let i = 0; i < 3; i++) { const a = i * 2.1; bp.set([Math.cos(a) * r, Math.sin(a) * r, 0], i * 3); }
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(bp, 3)); const beads = new THREE.Points(bg, pointsMat(hex, 0.12, 2)); piv.add(beads);
    // fine dust along the ring
    const dp = new Float32Array(120 * 3); for (let i = 0; i < 120; i++) { const a = Math.random() * 6.283, rr = r + (Math.random() - 0.5) * 0.06; dp.set([Math.cos(a) * rr, Math.sin(a) * rr, (Math.random() - 0.5) * 0.04], i * 3); }
    const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); piv.add(new THREE.Points(dg, pointsMat(hex, 0.03, 1.1)));
    g.add(piv); rings.push(piv);
  }
  g.userData.tick = (t, dt) => { rings[0].rotation.y += dt * 0.6; rings[1].rotation.y -= dt * 0.45; };
  return g;
}

// ---------------------------------------------------------------- renderer: transparent, glow adds light over the room
const canvas = document.getElementById('g');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, premultipliedAlpha: true });
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const L = initLuxuryScene(renderer, scene, TH);
renderer.shadowMap.enabled = false; renderer.setClearColor(0x000000, 0); renderer.toneMappingExposure = K.exposure;
L.keyLight.color.setHex(0xfff1dc); L.keyLight.intensity = 1.8; L.rimLight.intensity = 3;
const fill = new THREE.PointLight(0xff9cc4, 2.2, 6); fill.position.set(0.6, 0.6, 2.2); scene.add(fill); // pink fill: the petals read from the front

const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
const holder = new THREE.Group(), gift = rose(); holder.add(gift); holder.position.y = K.giftY; scene.add(holder);
const base = lightBase(), orb = orbits(); scene.add(base, orb);
// soft aura behind the gift: a dark-violet veil that fades to nothing, so the gift reads on any room (even a white board)
const VEIL = radial([[0, 'rgba(16,6,36,.7)'], [0.45, 'rgba(22,8,48,.42)'], [0.75, 'rgba(30,10,60,.12)'], [1, 'rgba(30,10,60,0)']]);
const veil = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), new THREE.MeshBasicMaterial({ map: VEIL, transparent: true, depthWrite: false, toneMapped: false }));
veil.position.set(0, K.giftY, -1.2); veil.renderOrder = -2; scene.add(veil);
const halo = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), new THREE.MeshBasicMaterial({ map: POOL, color: hot(0xffb6dc, 0.2), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
halo.position.set(0, K.giftY + 0.25, -1.1); halo.renderOrder = -1; scene.add(halo);
const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: DOT, color: hot(0xffd6ec, 1.3), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
flash.position.y = K.giftY; scene.add(flash);

const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
const rp = new RenderPass(scene, camera); rp.clearAlpha = 0; composer.addPass(rp);
const save = new SavePass(new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType })); composer.addPass(save);
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), K.bloom, K.bloomRadius, K.bloomThreshold); composer.addPass(bloom);
composer.addPass(new OutputPass());
const keep = new ShaderPass({ uniforms: { tDiffuse: { value: null }, tSave: { value: null }, uOut: { value: K.glowOverRoom } },
  vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'uniform sampler2D tDiffuse,tSave;uniform float uOut;varying vec2 vUv;void main(){vec4 c=texture2D(tDiffuse,vUv);float a=clamp(texture2D(tSave,vUv).a,0.,1.);gl_FragColor=vec4(c.rgb*mix(uOut,1.,a),a);}' });
keep.uniforms.tSave.value = save.renderTarget.texture; composer.addPass(keep);

function fit() {
  const w = innerWidth, h = innerHeight, dpr = Math.min(devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); composer.setPixelRatio(dpr); composer.setSize(w, h); save.renderTarget.setSize(w * dpr, h * dpr);
  camera.aspect = w / h; camera.position.set(0, 0.35, w / h < 0.7 ? K.camZ : K.camZ * 0.8); camera.lookAt(0, 0, 0); camera.updateProjectionMatrix();
}
addEventListener('resize', fit); fit();

// ---------------------------------------------------------------- animation (time in seconds)
let prev = 0;
function frame(t) {
  const dt = Math.min(0.1, Math.max(0, t - prev)); prev = t;
  const k = Math.min(1, t / 0.6), back = 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2); // ease-out-back entrance
  holder.scale.setScalar(Math.max(0.001, back * K.giftScale)); holder.rotation.y = t * 0.5; holder.position.y = K.giftY + Math.sin(t * 1.6) * 0.04;
  const f = Math.min(1, t / 0.5); flash.scale.setScalar(0.3 + f * 3); flash.material.opacity = (1 - f) * (1 - f);
  const show = Math.min(1, t / 0.4); orb.scale.setScalar(0.6 + 0.4 * show); base.scale.setScalar(0.5 + 0.5 * show); veil.material.opacity = show; halo.material.opacity = show * (0.85 + Math.sin(t * 2.2) * 0.15);
  gift.userData.tick(t); base.userData.tick(t, dt); orb.userData.tick(t, dt);
  composer.render(dt);
}
window.labRender = (t) => { prev = Math.max(0, t - 0.05); frame(t); return true; };
if (P.still) { frame(0); window.labRender(+P.t || 1.5); window.labReady = true; }
else { const t0 = performance.now(); const loop = (now) => { frame((now - t0) / 1000); requestAnimationFrame(loop); }; requestAnimationFrame(loop); window.labReady = true; }
