// 3D gift stage (three.js): real PBR models (polished gold, cut gems, crystal) on a lit podium, with a soft
// UnrealBloom (strength 0.45) so gems, crowns and light rings glow. GiftStageController runs inside its own
// requestAnimationFrame loop, which only runs while a gift is on stage (no battery cost otherwise).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { SavePass } from 'three/examples/jsm/postprocessing/SavePass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
// the project's visual reference: themes, materials, lighting and the asset registry
import { LUXURY_THEMES, initLuxuryScene, createMetalMaterial, createGemMaterial, createOrnamentTexture, registerAsset, buildLuxuryAsset } from './LuxuryDesignEngine.js';

// how strong each gift's show is (keyed by the gift id of econ.js GIFTS)
export const GIFT_CATALOG = {
  rose: { tier: 'common', glow: 0xf43f5e, duration: 3200, shake: 0.02, theme: 'royal_gold_purple' },
  tea: { tier: 'common', glow: 0x7cc8ff, duration: 3200, shake: 0.04, theme: 'celestial_sapphire' },
  heart: { tier: 'common', glow: 0xff2a55, duration: 3200, shake: 0.03, theme: 'royal_gold_purple' },
  cake: { tier: 'epic', glow: 0xb07bff, duration: 3800, shake: 0.06, theme: 'royal_gold_purple' },
  crown: { tier: 'epic', glow: 0xf59e0b, duration: 3800, shake: 0.06, theme: 'royal_gold_purple' },
  car: { tier: 'epic', glow: 0x38bdf8, duration: 3800, shake: 0.08, theme: 'celestial_sapphire' },
  ring: { tier: 'epic', glow: 0xfde68a, duration: 3800, shake: 0.06, theme: 'imperial_emerald' },
  rocket: { tier: 'mythic', glow: 0x0ea5e9, duration: 5200, shake: 0.14, theme: 'celestial_sapphire' },
};

// ------------------------------------------------------------------ textures drawn once in code
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
const radial = (stops) => canvasTex(128, 128, (g) => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); stops.forEach(([o, c]) => q.addColorStop(o, c)); g.fillStyle = q; g.fillRect(0, 0, 128, 128); });
let TX = null;
function textures() {
  if (TX) return TX;
  TX = {
    dot: radial([[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,255,255,.8)'], [1, 'rgba(255,255,255,0)']]),
    pad: radial([[0, 'rgba(255,240,200,1)'], [0.35, 'rgba(255,200,90,.85)'], [0.62, 'rgba(255,170,40,.25)'], [0.7, 'rgba(255,220,140,.9)'], [0.74, 'rgba(255,170,40,.1)'], [1, 'rgba(0,0,0,0)']]),
    beam: canvasTex(16, 128, (g) => { const q = g.createLinearGradient(0, 0, 0, 128); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(0.5, 'rgba(255,255,255,.35)'); q.addColorStop(1, 'rgba(255,255,255,.9)'); g.fillStyle = q; g.fillRect(0, 0, 16, 128); }),
    bg: canvasTex(64, 128, (g) => { const q = g.createRadialGradient(32, 52, 4, 32, 60, 90); q.addColorStop(0, '#3a1f78'); q.addColorStop(0.45, '#1c0d42'); q.addColorStop(1, '#06030f'); g.fillStyle = q; g.fillRect(0, 0, 64, 128); }),
  };
  return TX;
}

// ------------------------------------------------------------------ materials
let TH = LUXURY_THEMES.royal_gold_purple; // theme of the model being built
// polished gold: the engine's metal material, always gold, with a little inner warmth so bloom catches it
const gold = () => { const m = createMetalMaterial(TH, '#ffc94a'); m.emissive = new THREE.Color(0x4a2a00); m.emissiveIntensity = 0.3; m.envMapIntensity = 1.5; return m; };
// cut gem: the engine's gem material (glowing, light passes through), with flat facets
const gem = (color, glow = 0.5) => { const m = createGemMaterial(color); m.flatShading = true; m.emissiveIntensity = glow; m.envMapIntensity = 2.2; return m; };
const hot = (hex, k) => { const c = new THREE.Color(hex); return c.multiplyScalar(k); }; // HDR colour: brighter than white, so bloom catches it
const glowMat = (hex, k = 2.5, extra = {}) => new THREE.MeshBasicMaterial({ color: hot(hex, k), toneMapped: false, ...extra });
// faceted crystal: a normal map of random cut facets drawn in code, so flat faces sparkle like cut glass
let FACETS = null;
function facetMap() {
  if (FACETS) return FACETS;
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); const N = 7, P = [];
  for (let y = 0; y <= N; y++) for (let x = 0; x <= N; x++) P.push([x * 256 / N + (x % N ? (Math.random() - 0.5) * 22 : 0), y * 256 / N + (y % N ? (Math.random() - 0.5) * 22 : 0)]);
  const tri = (a, b, d) => { const v = new THREE.Vector3((Math.random() - 0.5) * 1.1, (Math.random() - 0.5) * 1.1, 1).normalize(); g.fillStyle = `rgb(${(v.x * 0.5 + 0.5) * 255 | 0},${(v.y * 0.5 + 0.5) * 255 | 0},${(v.z * 0.5 + 0.5) * 255 | 0})`; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.lineTo(...d); g.closePath(); g.fill(); };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * (N + 1) + x; tri(P[i], P[i + 1], P[i + N + 2]); tri(P[i], P[i + N + 2], P[i + N + 1]); }
  FACETS = new THREE.CanvasTexture(c); FACETS.wrapS = FACETS.wrapT = THREE.RepeatWrapping; return FACETS;
}
const crystal = (color, glow, map = null) => new THREE.MeshPhysicalMaterial({ color, map, metalness: 0.25, roughness: 0.03, clearcoat: 1, clearcoatRoughness: 0.02, normalMap: facetMap(), normalScale: new THREE.Vector2(1.2, 1.2), emissive: color, emissiveIntensity: glow, envMapIntensity: 3, iridescence: 0.6, iridescenceIOR: 1.6, specularIntensity: 1 });
// cut crystal (the look of the reference rose): flat facets, light passes through, a soft inner glow
const cutCrystal = (color, glowHex, glow = 0.22) => { const m = createGemMaterial(color, glowHex); Object.assign(m, { flatShading: true, emissiveIntensity: glow, roughness: 0.03, transmission: 0.32, thickness: 0.5, ior: 1.6, iridescence: 0.35, envMapIntensity: 1.5, side: THREE.DoubleSide, specularIntensity: 1 }); return m; };
// brilliant-cut diamond (faceted lathe)
const diamondGeo = (s) => new THREE.LatheGeometry([[0.001, -0.62], [0.5, 0], [0.56, 0.06], [0.4, 0.26], [0.001, 0.26]].map(([x, y]) => new THREE.Vector2(x * s, y * s)), 8);

// ------------------------------------------------------------------ the gift models (each about 1 unit in radius)
function giftModel(id) {
  const root = new THREE.Group(); root.userData.tick = null;
  if (id === 'rose') { // crystal rose: faceted pink crystal petals, polished gold stem with curls, crystal leaves
    const pink = cutCrystal(0xf0306f, 0xd0104e, 0.42); pink.transmission = 0.18, leafM = cutCrystal(0x22c56c, 0x0b8a3e, 0.3);
    const head = new THREE.Group(); head.position.y = 0.62; const N = 30;
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1), pv = new THREE.Group(); pv.rotation.y = i * 2.39996; // golden angle spiral
      const m = new THREE.Mesh(petalGeo(0.3 + 0.75 * t, 0.36 + 0.55 * t, 1.35 - 0.75 * t, 0.1 + 0.85 * t, 4, 5), pink);
      m.position.set(0, -0.1 * t, 0.02 + 0.2 * t); m.rotation.x = -(0.05 + 1.3 * Math.pow(t, 1.5)); pv.add(m); head.add(pv);
    }
    for (let k = 0; k < 5; k++) { const sp = new THREE.Group(); sp.rotation.y = (k / 5) * Math.PI * 2 + 0.3; const m = new THREE.Mesh(leafGeo(0.14, 0.42, 3, 5), leafM); m.position.set(0, -0.12, 0.1); m.rotation.x = 1.75; sp.add(m); head.add(sp); }
    const g = gold(); const tube = (pts, r) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q))), 48, r, 10), g);
    const stem = tube([[0, 0.55, 0], [0.06, 0, 0.02], [-0.08, -0.6, 0], [0.04, -1.2, 0], [0.12, -1.5, 0]], 0.045);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.12, 10), g); tip.position.set(0.14, -1.56, 0); tip.rotation.z = 2.6;
    root.add(head, stem, tip);
    // branches with crystal leaves (like the reference: three on each side)
    for (const [y, side, len, rot] of [[0.05, 1, 0.55, 0.5], [-0.25, -1, 0.6, -0.45], [-0.55, 1, 0.5, 0.65], [-0.8, -1, 0.5, -0.6], [0.25, -1, 0.35, -0.3]]) {
      const x0 = Math.sin(y * 2) * 0.05, br = tube([[x0, y, 0], [x0 + side * len * 0.45, y + 0.12, 0.05], [x0 + side * len, y + 0.05, 0.08]], 0.018); root.add(br);
      const lf = new THREE.Mesh(leafGeo(0.24, 0.5, 3, 6), leafM); lf.position.set(x0 + side * len, y + 0.05, 0.08); lf.rotation.set(0.35, side * 0.4, -side * (1.2 + rot * 0.3)); root.add(lf);
    }
    for (const [y, side] of [[-1.05, 1], [-1.3, -1]]) { const c = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.014, 8, 24, Math.PI * 1.6), g); c.position.set(side * 0.13, y, 0); c.rotation.z = side * 0.8; root.add(c); } // gold curls
    root.userData.tick = (dt, e) => { head.rotation.y = Math.sin(e * 0.001) * 0.12; };
    return root;
  }
  if (id === 'heart') { // ruby heart with a bevelled cut
    const s = new THREE.Shape(); s.moveTo(0, -0.9); s.bezierCurveTo(-1.25, -0.05, -0.95, 0.95, 0, 0.42); s.bezierCurveTo(0.95, 0.95, 1.25, -0.05, 0, -0.9);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: true, bevelThickness: 0.22, bevelSize: 0.16, bevelSegments: 2, curveSegments: 9 }); g.center();
    const m = new THREE.Mesh(g, cutCrystal(0xff2a55, 0xb0002a, 0.28));
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 12), glowMat(0xff4060, 3)); core.position.z = 0.1;
    root.add(m, core); root.userData.tick = (dt, e) => { const k = 1 + Math.max(0, Math.sin(e * 0.009)) * 0.06; m.scale.setScalar(k); };
    return root;
  }
  if (id === 'cake') { // crystal gift box with gold ribbons: the lid pops and fireworks fly out
    const orn = createOrnamentTexture(TH, 'diamonds'); const box = new THREE.Mesh(new RoundedBoxGeometry(1.3, 1.1, 1.3, 3, 0.06), crystal(0xffffff, 0.15, orn)); box.position.y = -0.25;
    const rib = gold(); const r1 = new THREE.Mesh(new THREE.BoxGeometry(1.34, 1.12, 0.2), rib), r2 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.12, 1.34), rib); r1.position.y = r2.position.y = -0.25;
    const lid = new THREE.Group(); lid.position.y = 0.38;
    const lb = new THREE.Mesh(new RoundedBoxGeometry(1.45, 0.3, 1.45, 3, 0.05), crystal(0xffffff, 0.15, orn)); const l1 = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.32, 0.2), rib), l2 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.32, 1.48), rib);
    const bowG = new THREE.TorusGeometry(0.22, 0.07, 12, 32); const b1 = new THREE.Mesh(bowG, rib), b2 = new THREE.Mesh(bowG, rib); b1.position.set(-0.2, 0.3, 0); b2.position.set(0.2, 0.3, 0); b1.rotation.y = b2.rotation.y = Math.PI / 2; b1.rotation.z = 0.5; b2.rotation.z = -0.5;
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), rib); knot.position.y = 0.22; lid.add(lb, l1, l2, b1, b2, knot);
    const inner = new THREE.PointLight(0xd0a0ff, 0, 6); inner.position.y = 0.2;
    const fw = burstPoints(220, [0xffd36b, 0xff6bd6, 0x7cd8ff, 0xffffff], 0.1); fw.visible = false;
    root.add(box, r1, r2, lid, inner, fw);
    root.userData.tick = (dt, e, p) => { if (p > 0.32) { const o = Math.min(1, (p - 0.32) / 0.12); lid.position.y = 0.38 + o * 0.9; lid.rotation.z = o * 0.5; inner.intensity = 25 * o; if (!fw.visible) { fw.visible = true; } fw.userData.step(dt); } };
    return root;
  }
  if (id === 'crown') { // polished gold crown, gems all round, red velvet inside
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.76, 0.46, 64, 1, true), gold()); band.material.side = THREE.DoubleSide;
    const vel = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.72, 0.42, 48, 1, true), new THREE.MeshStandardMaterial({ color: 0x5a0614, roughness: 0.9, side: THREE.BackSide }));
    const top = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.05, 12, 64), gold()); top.rotation.x = Math.PI / 2; top.position.y = 0.23;
    const bot = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.06, 12, 64), gold()); bot.rotation.x = Math.PI / 2; bot.position.y = -0.23;
    root.add(band, vel, top, bot);
    const C = [0xe0123a, 0x2a6ae0, 0x18b04a];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2, sp = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.62, 4), gold());
      sp.position.set(Math.cos(a) * 0.84, 0.53, Math.sin(a) * 0.84); sp.rotation.z = -Math.cos(a) * 0.14; sp.rotation.x = Math.sin(a) * 0.14;
      const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), new THREE.MeshPhysicalMaterial({ color: 0xfff8ee, roughness: 0.15, clearcoat: 1, iridescence: 0.8, envMapIntensity: 2 }));
      pearl.position.set(Math.cos(a) * 0.86, 0.88, Math.sin(a) * 0.86);
      const g = new THREE.Mesh(new THREE.OctahedronGeometry(0.1), gem(C[i % 3], 0.6)); g.position.set(Math.cos(a) * 0.83, 0, Math.sin(a) * 0.83); g.lookAt(Math.cos(a) * 3, 0, Math.sin(a) * 3); g.scale.set(1, 1.3, 0.6);
      root.add(sp, pearl, g);
    }
    const big = new THREE.Mesh(diamondGeo(0.32), gem(0xe9fbff, 0.5)); big.position.y = 1.05; root.add(big);
    root.userData.tick = (dt) => { big.rotation.y += dt * 2; };
    return root;
  }
  if (id === 'car') { // lightning orb: glass sphere with live arcs on a gold stand
    const glass = new THREE.Mesh(new THREE.SphereGeometry(0.85, 48, 32), new THREE.MeshPhysicalMaterial({ color: 0x9fdcff, roughness: 0, metalness: 0, transparent: true, opacity: 0.22, clearcoat: 1, envMapIntensity: 3, depthWrite: false }));
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), glowMat(0xbfe8ff, 4));
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.55, 0.35, 32), gold()); stand.position.y = -0.98;
    const lip = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.05, 12, 40), gold()); lip.rotation.x = Math.PI / 2; lip.position.y = -0.8;
    const N = 6, SEG = 10, pos = new Float32Array(N * SEG * 2 * 3);
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const arcs = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: hot(0x9fd8ff, 4), toneMapped: false, transparent: true }));
    let acc = 0;
    const zap = () => { let o = 0; for (let b = 0; b < N; b++) { const d = new THREE.Vector3().randomDirection(); let prev = new THREE.Vector3();
      for (let s = 1; s <= SEG; s++) { const p = d.clone().multiplyScalar((s / SEG) * 0.82).add(new THREE.Vector3().randomDirection().multiplyScalar(s < SEG ? 0.07 : 0)); pos.set([prev.x, prev.y, prev.z, p.x, p.y, p.z], o); o += 6; prev = p; } }
      lg.attributes.position.needsUpdate = true; };
    zap(); root.add(glass, core, arcs, stand, lip);
    root.userData.tick = (dt) => { acc += dt; if (acc > 0.06) { acc = 0; zap(); arcs.material.opacity = 0.6 + Math.random() * 0.4; } };
    return root;
  }
  if (id === 'ring') { // gold band with a brilliant diamond in four prongs
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.1, 24, 96), gold()); band.position.y = -0.35;
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.1, 0.18, 16), gold()); seat.position.y = 0.32;
    const d = new THREE.Mesh(diamondGeo(0.75), gem(0xeafcff, 0.55)); d.position.y = 0.82;
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4, pr = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.42, 8), gold()); pr.position.set(Math.cos(a) * 0.25, 0.62, Math.sin(a) * 0.25); pr.rotation.z = Math.cos(a) * 0.5; pr.rotation.x = -Math.sin(a) * 0.5; root.add(pr); }
    root.add(band, seat, d); root.userData.tick = (dt) => { d.rotation.y += dt * 1.5; };
    return root;
  }
  if (id === 'tea') { // meteor: a glowing core that streaks in from the sky with a long trail
    const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), new THREE.MeshStandardMaterial({ color: 0x2a3550, roughness: 0.6, metalness: 0.4, flatShading: true, emissive: 0x2a6aff, emissiveIntensity: 0.9 }));
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 16), glowMat(0xa8d8ff, 3.5));
    const trail = trailPoints(160, 0x8cc8ff); const g = new THREE.Group(); g.add(rock, core); root.add(g, trail);
    const from = new THREE.Vector3(3.2, 4.2, -2);
    root.userData.tick = (dt, e, p) => { const k = Math.min(1, p / 0.3), ease = 1 - Math.pow(1 - k, 3); g.position.copy(from).multiplyScalar(1 - ease); rock.rotation.x += dt * 3; trail.userData.step(dt, g.position, k < 1); };
    return root;
  }
  // rocket = galaxy gem (mythic): crystal core in two gold rings, a spiral galaxy and a pedestal
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.72, 1), crystal(0x1e7fff, 0.4));
  const halo = gold(); halo.emissive = new THREE.Color(0xca8a04); halo.emissiveIntensity = 0.6;
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.05, 16, 96), halo), ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.38, 0.035, 16, 96), halo); ring2.rotation.y = Math.PI / 2;
  const ped = new THREE.Mesh(new RoundedBoxGeometry(1.6, 0.2, 1.6, 4, 0.05), halo); ped.position.y = -1.15;
  const gal = galaxyPoints(900); root.add(core, ring1, ring2, ped, gal);
  root.userData.tick = (dt) => { ring1.rotation.x += dt * 3; ring2.rotation.z -= dt * 2.5; gal.rotation.y += dt * 0.8; core.rotation.y -= dt; };
  return root;
}
// every gift is registered in the engine's ASSET_BUILDERS as gift_<id> and built with buildLuxuryAsset
for (const id of ['rose', 'tea', 'heart', 'cake', 'crown', 'car', 'ring', 'rocket']) registerAsset('gift_' + id, (theme) => { TH = theme; return giftModel(id); });
function buildGiftMesh(id) {
  const theme = LUXURY_THEMES[(GIFT_CATALOG[id] || {}).theme] || LUXURY_THEMES.royal_gold_purple;
  const m = buildLuxuryAsset('gift_' + id, theme);
  m.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return m;
}
// a petal: a plane bent into a cup, narrow at the base, rounded at the top, its edge curled outward
function petalGeo(w, h, cup, curl, sx = 14, sy = 18) {
  const g = new THREE.PlaneGeometry(w, h, sx, sy), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = p.getY(i) / h + 0.5, u = p.getX(i) / (w / 2);
    const width = Math.pow(Math.max(0, Math.sin(Math.min(1, v * 1.08) * Math.PI * 0.62 + 0.25)), 0.9) * (v > 0.82 ? Math.sqrt(Math.max(0, 1 - ((v - 0.82) / 0.2) ** 2)) * 0.25 + 0.75 : 1);
    const x = u * (w / 2) * width;
    let z = -cup * u * u * (w / 2) * 0.9 * (0.4 + 0.6 * v);            // sides wrap toward the centre
    z += curl * Math.pow(Math.max(0, v - 0.55) / 0.45, 2.2) * h * 0.38; // top rolls outward
    z += Math.sin(u * 3.1 + v * 4) * 0.006;                              // a little natural wave
    p.setXYZ(i, x, v * h, z);
  }
  g.computeVertexNormals(); return g;
}
// a leaf: pointed at both ends, folded along the middle vein
function leafGeo(w, h, sx = 8, sy = 14) {
  const g = new THREE.PlaneGeometry(w, h, sx, sy), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const v = p.getY(i) / h + 0.5, u = p.getX(i) / (w / 2); p.setXYZ(i, u * (w / 2) * Math.pow(Math.max(0, Math.sin(v * Math.PI)), 0.8), v * h, -Math.abs(u) * w * 0.18 + Math.sin(v * Math.PI) * 0.03); }
  g.computeVertexNormals(); return g;
}
// ------------------------------------------------------------------ particle helpers
function pointsMat(color, size) { return new THREE.PointsMaterial({ color: hot(color, 1.6), size, map: textures().dot, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, vertexColors: false }); }
function burstPoints(n, cols, size) { // fireworks out of the box
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), vel = [];
  for (let i = 0; i < n; i++) { pos[i * 3 + 1] = 0.3; const v = new THREE.Vector3().randomDirection(); v.y = Math.abs(v.y) * 1.6 + 0.4; vel.push(v.multiplyScalar(2 + Math.random() * 2.5)); const c = hot(cols[i % cols.length], 2); col.set([c.r, c.g, c.b], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = pointsMat(0xffffff, size); m.vertexColors = true; m.color = new THREE.Color(1, 1, 1);
  const p = new THREE.Points(g, m);
  p.userData.step = (dt) => { for (let i = 0; i < n; i++) { const v = vel[i]; pos[i * 3] += v.x * dt; pos[i * 3 + 1] += v.y * dt; pos[i * 3 + 2] += v.z * dt; v.y -= 2.2 * dt; v.multiplyScalar(0.985); } g.attributes.position.needsUpdate = true; m.opacity = Math.max(0, m.opacity - dt * 0.35); };
  return p;
}
function trailPoints(n, color) {
  const pos = new Float32Array(n * 3), life = new Float32Array(n); let k = 0;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const p = new THREE.Points(g, pointsMat(color, 0.22));
  p.userData.step = (dt, at, emitting) => { if (emitting) for (let j = 0; j < 4; j++) { pos.set([at.x + (Math.random() - 0.5) * 0.2, at.y + (Math.random() - 0.5) * 0.2, at.z], k * 3); life[k] = 1; k = (k + 1) % n; }
    for (let i = 0; i < n; i++) { life[i] = Math.max(0, life[i] - dt * 1.4); if (!life[i]) pos[i * 3 + 1] = -99; } g.attributes.position.needsUpdate = true; };
  return p;
}
function galaxyPoints(n) {
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const arm = i % 3, r = 0.9 + Math.pow(Math.random(), 1.4) * 1.6, a = arm * 2.094 + r * 2.2 + (Math.random() - 0.5) * 0.5;
    pos.set([Math.cos(a) * r, (Math.random() - 0.5) * 0.12, Math.sin(a) * r], i * 3); const c = hot(Math.random() < 0.6 ? 0xb48cff : 0x7cd8ff, 1.8); col.set([c.r, c.g, c.b], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = pointsMat(0xffffff, 0.07); m.vertexColors = true; m.color = new THREE.Color(1, 1, 1);
  const p = new THREE.Points(g, m); p.rotation.x = 0.35; return p;
}

// ------------------------------------------------------------------ the stage (podium, light pad, beams, swirl, floating crystals)
function buildStage(theme = LUXURY_THEMES.royal_gold_purple) {
  TH = theme; const T = textures(), st = new THREE.Group();
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.8, 0.35, 96), new THREE.MeshPhysicalMaterial({ color: new THREE.Color(theme.secondaryHex).multiplyScalar(0.55), metalness: 0.6, roughness: 0.3, clearcoat: 1, envMapIntensity: 0.12 })); floor.position.y = -1.95;
  const rim0 = new THREE.Mesh(new THREE.TorusGeometry(3.62, 0.025, 8, 160), glowMat(theme.auraColor, 2.2)); rim0.rotation.x = Math.PI / 2; rim0.position.y = -1.77;
  const pod = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 1.95, 0.22, 96), new THREE.MeshPhysicalMaterial({ color: 0x20124a, metalness: 0.7, roughness: 0.25, clearcoat: 1, envMapIntensity: 0.15 })); pod.position.y = -1.62;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.045, 12, 160), gold()); rim.rotation.x = Math.PI / 2; rim.position.y = -1.5;
  const rimGlow = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.02, 8, 160), glowMat(0xffc85a, 3)); rimGlow.rotation.x = Math.PI / 2; rimGlow.position.y = -1.49;
  const pad = new THREE.Mesh(new THREE.CircleGeometry(1.8, 64), new THREE.MeshBasicMaterial({ map: T.pad, color: hot(0xffd28a, 0.9), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); pad.rotation.x = -Math.PI / 2; pad.position.y = -1.48;
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.7, 3.6, 64, 1, true), new THREE.MeshBasicMaterial({ map: T.beam, color: hot(0xffc870, 0.16), transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false })); pillar.position.y = 0.3;
  const pd = podium(theme); pd.scale.setScalar(0.78); pd.position.y = -0.62; st.add(pd); // smaller and lower: the gift stays the hero
  // golden swirl rings made of light
  const sw = new THREE.Group(); for (let i = 0; i < 2; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(1.75 + i * 0.25, 0.01, 6, 200), glowMat(0xffd27a, 1.5, { transparent: true, opacity: 0.55 })); r.rotation.x = Math.PI / 2 - 0.35 - i * 0.12; r.rotation.y = i * 0.4; sw.add(r); }
  const swp = new Float32Array(240 * 3); for (let i = 0; i < 240; i++) { const a = Math.random() * Math.PI * 2, r = 1.7 + Math.random() * 0.4; swp.set([Math.cos(a) * r, (Math.random() - 0.5) * 0.15, Math.sin(a) * r], i * 3); }
  const swg = new THREE.BufferGeometry(); swg.setAttribute('position', new THREE.BufferAttribute(swp, 3)); const sparks = new THREE.Points(swg, pointsMat(0xffd27a, 0.06)); sparks.rotation.x = 0.35; sw.add(sparks); st.add(sw);
  // floating crystals and dust
  const cr = []; const CC = [0xb07bff, 0xffc94a, 0x7cd8ff, 0xff8ad8];
  for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.06 + Math.random() * 0.07), gem(CC[i % 4], 0.8)); m.scale.y = 1.5; m.userData = { a: Math.random() * 6.28, r: 2 + Math.random() * 1.2, y: -0.5 + Math.random() * 3, s: 0.1 + Math.random() * 0.25 }; cr.push(m); st.add(m); }
  const dp = new Float32Array(260 * 3); for (let i = 0; i < 260; i++) dp.set([(Math.random() - 0.5) * 9, -1.5 + Math.random() * 7, -3 + Math.random() * 4], i * 3);
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); const dust = new THREE.Points(dg, pointsMat(0xfff0d0, 0.05)); st.add(dust);
  st.userData.tick = (dt, t) => { sw.rotation.y += dt * 0.9; for (const m of cr) { const u = m.userData; u.a += dt * u.s; m.position.set(Math.cos(u.a) * u.r, u.y + Math.sin(t + u.a) * 0.15, Math.sin(u.a) * u.r * 0.6 - 0.5); m.rotation.y += dt * 1.5; } dust.material.opacity = 0.65 + Math.sin(t * 3) * 0.3; pad.material.opacity = 0.85 + Math.sin(t * 4) * 0.15; };
  return st;
}

// tiered podium: dark lacquer, polished gold trims, purple neon bands, gold studs with gems, a glowing top
function podium(theme) {
  const T = textures(), g = new THREE.Group(), au = gold(), dark = new THREE.MeshPhysicalMaterial({ color: 0x1c0a3a, metalness: 0, roughness: 0.5, clearcoat: 0.5, clearcoatRoughness: 0.2, envMapIntensity: 0.04 });
  const neon = glowMat(theme.auraColor, 2.6);
  const tiers = [[2.25, 2.35, 0.34, -2.32], [1.9, 2.0, 0.28, -2.01], [1.62, 1.68, 0.2, -1.77]];
  for (const [rt, rb, h, y] of tiers) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, 96), dark); c.position.y = y; g.add(c);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(rt + 0.012, rb + 0.012, h * 0.22, 96, 1, true), neon); band.position.y = y - h * 0.05; g.add(band);
    for (const [r, yy] of [[rt, y + h / 2]]) { const tr = new THREE.Mesh(new THREE.TorusGeometry(r, 0.018, 8, 128), au); tr.rotation.x = Math.PI / 2; tr.position.y = yy; g.add(tr); }
  }
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, st = new THREE.Mesh(new THREE.OctahedronGeometry(0.075), au); st.scale.set(1, 1.5, 0.5); st.position.set(Math.cos(a) * 2.33, -2.3, Math.sin(a) * 2.33); st.lookAt(Math.cos(a) * 5, -2.3, Math.sin(a) * 5); g.add(st);
    const gm = new THREE.Mesh(new THREE.OctahedronGeometry(0.035), gem(theme.auraColor, 1)); gm.position.set(Math.cos(a) * 2.38, -2.3, Math.sin(a) * 2.38); g.add(gm); }
  const top = new THREE.Mesh(new THREE.CircleGeometry(1.62, 96), new THREE.MeshPhysicalMaterial({ color: 0x140826, metalness: 0, roughness: 0.4, clearcoat: 0.6, envMapIntensity: 0.05 })); top.rotation.x = -Math.PI / 2; top.position.y = -1.665; g.add(top);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.022, 8, 160), glowMat(0xffd27a, 3)); ring.rotation.x = Math.PI / 2; ring.position.y = -1.655; g.add(ring);
  const pad = new THREE.Mesh(new THREE.CircleGeometry(1.5, 64), new THREE.MeshBasicMaterial({ map: T.pad, color: hot(0xffd28a, 0.16), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); pad.rotation.x = -Math.PI / 2; pad.position.y = -1.65; g.add(pad);
  // soft light shafts from above
  for (const [x, rz, w] of [[0, 0, 1.6], [-1.3, -0.18, 0.7], [1.3, 0.18, 0.7]]) { const sh = new THREE.Mesh(new THREE.PlaneGeometry(w, 7), new THREE.MeshBasicMaterial({ map: T.beam, color: hot(0xd8c0ff, 0.045), transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false })); sh.position.set(x, 1.6, -1.6); sh.rotation.z = rz + Math.PI; g.add(sh); }
  return g;
}
// ------------------------------------------------------------------ renderer, bloom and the loop
let R = null; // { renderer, scene, camera, composer, canvas, stage }
function setup() {
  if (R) return R;
  const canvas = document.createElement('canvas'); canvas.className = 'g3d';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(); // transparent: the gift appears over the real room
  const lights = initLuxuryScene(renderer, scene, LUXURY_THEMES.royal_gold_purple); // tone mapping, soft shadows, environment, key + rim light
  renderer.shadowMap.enabled = false; renderer.setClearColor(0x000000, 0); // nothing to receive a shadow now that the gift floats over the game
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  const stage = buildStage(); scene.add(stage);
  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }); // smooth edges
  const composer = new EffectComposer(renderer, rt);
  const rp = new RenderPass(scene, camera); rp.clearAlpha = 0; composer.addPass(rp);
  const save = new SavePass(new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType })); composer.addPass(save); // remember where the objects are (alpha)
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.45, 0.5, 0.88); composer.addPass(bloom); composer.addPass(new OutputPass());
  // keep the objects solid and let the glow add light over the game (premultiplied: colour without alpha = added light)
  const keep = new ShaderPass({ uniforms: { tDiffuse: { value: null }, tSave: { value: null } }, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform sampler2D tDiffuse,tSave;varying vec2 vUv;void main(){vec4 c=texture2D(tDiffuse,vUv);float a=clamp(texture2D(tSave,vUv).a,0.,1.);gl_FragColor=vec4(c.rgb*mix(.9,1.,a),a);}' });
  keep.uniforms.tSave.value = save.renderTarget.texture; // set after: ShaderPass clones its uniforms
  composer.addPass(keep);
  const dim = document.createElement('div'); dim.className = 'g3dbg'; document.body.appendChild(dim);
  document.body.appendChild(canvas);
  R = { renderer, scene, camera, composer, canvas, stage, bloom, lights, save, dim };
  addEventListener('resize', fit); fit();
  return R;
}
function fit() {
  if (!R) return; const w = innerWidth, h = innerHeight, dpr = Math.min(window.devicePixelRatio || 1, 2);
  R.renderer.setPixelRatio(dpr); R.renderer.setSize(w, h, false); R.composer.setPixelRatio(dpr); R.composer.setSize(w, h); R.save.renderTarget.setSize(w * dpr, h * dpr);
  R.camera.aspect = w / h; R.camera.position.set(0, 0.55, w / h < 0.7 ? 8.4 : 7); R.camera.lookAt(0, -0.25, 0); R.camera.updateProjectionMatrix();
  if (ctl) ctl.baseCameraPos.copy(R.camera.position);
}

/**
 * Runs gift shows on the stage, one after another (a queue).
 */
export class GiftStageController {
  constructor(scene, camera) { this.scene = scene; this.camera = camera; this.baseCameraPos = camera.position.clone(); this.activeShow = null; this.queue = []; }
  enqueueGift(giftId, senderName = '', extra = {}) {
    const config = GIFT_CATALOG[giftId]; if (!config) return;
    this.queue.push({ config: { ...config, id: giftId }, senderName, extra }); if (!this.activeShow) this._startNext();
  }
  _startNext() {
    if (!this.queue.length) { this.activeShow = null; this.camera.position.copy(this.baseCameraPos); return; }
    const { config, senderName, extra } = this.queue.shift();
    const stageGroup = new THREE.Group(), holder = new THREE.Group(), giftMesh = buildGiftMesh(config.id); holder.add(giftMesh); stageGroup.add(holder);
    // ground shockwave
    const shockwave = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.6, 96), new THREE.MeshBasicMaterial({ color: hot(config.glow, 0.6), side: THREE.DoubleSide, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    shockwave.rotation.x = -Math.PI / 2; shockwave.position.y = -1.9; stageGroup.add(shockwave);
    // rising sparks
    const n = config.tier === 'mythic' ? 180 : config.tier === 'epic' ? 110 : 55, positions = new Float32Array(n * 3), velocities = [];
    for (let i = 0; i < n; i++) { positions.set([(Math.random() - 0.5) * 0.6, -1.3 + Math.random() * 0.4, (Math.random() - 0.5) * 0.6], i * 3); velocities.push({ vx: (Math.random() - 0.5) * 2.8, vy: 1.5 + Math.random() * 3.2, vz: (Math.random() - 0.5) * 2.8 }); }
    const pGeo = new THREE.BufferGeometry(); pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const particles = new THREE.Points(pGeo, pointsMat(config.glow, config.tier === 'mythic' ? 0.16 : 0.12)); stageGroup.add(particles);
    const spotlight = new THREE.PointLight(config.glow, 4, 6); spotlight.position.set(0, 0.6, 2.2); stageGroup.add(spotlight);
    this.scene.add(stageGroup);
    const th = LUXURY_THEMES[config.theme] || LUXURY_THEMES.royal_gold_purple;
    if (R) { R.lights.keyLight.color.setHex(th.glowColor).lerp(new THREE.Color(0xffffff), 0.45); R.lights.rimLight.color.setHex(th.auraColor); R.bloom.strength = th.bloomStrength; }
    window.dispatchEvent(new CustomEvent('gift-show-start', { detail: { config, senderName, ...extra } }));
    // entrance: a burst of light the gift is born from
    const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: textures().dot, color: hot(config.glow, 3), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    flash.scale.setScalar(0.01); stageGroup.add(flash);
    // where the gift lands: the receiver's seat on screen -> a point in the scene
    let target = null;
    if (extra && extra.toXY) { const v = new THREE.Vector3((extra.toXY.x / innerWidth) * 2 - 1, -(extra.toXY.y / innerHeight) * 2 + 1, 0.5).unproject(this.camera).sub(this.camera.position).normalize(); const d = -this.camera.position.z / v.z; target = this.camera.position.clone().add(v.multiplyScalar(d)); }
    this.activeShow = { config, stageGroup, holder, giftMesh, shockwave, particles, velocities, flash, target, startTime: performance.now() };
  }
  update(dt) {
    if (!this.activeShow) return;
    const show = this.activeShow; show.t = (show.t || 0) + dt * 1000; const elapsed = show.t, // own clock: a slow first frame (shader compile) does not skip the show
      progress = Math.min(1, elapsed / show.config.duration);
    // 1. elastic pop-in, float and turn, shrink out at the end
    const inK = Math.min(1, progress / 0.2), back = 1 + 2.2 * Math.pow(inK - 1, 3) + 1.2 * Math.pow(inK - 1, 2); // ease-out-back
    const outK = progress > 0.8 ? Math.min(1, (progress - 0.8) / 0.2) : 0, fly = outK * outK * (3 - 2 * outK);
    const s = Math.max(0.001, back * (1 - fly * 0.88));
    show.holder.scale.setScalar(s); show.holder.rotation.y += dt * (show.config.tier === 'mythic' ? 1.4 : 0.8) * (1 - inK * 0.5);
    const bob = Math.sin(elapsed * 0.003) * 0.1;
    if (show.target && fly > 0) show.holder.position.set(show.target.x * fly, bob * (1 - fly) + show.target.y * fly, 0); else show.holder.position.set(0, bob, 0);
    const fp = Math.min(1, progress / 0.25); show.flash.scale.setScalar(0.5 + fp * 7); show.flash.material.opacity = (1 - fp) * (1 - fp);
    if (show.giftMesh.userData.tick) show.giftMesh.userData.tick(dt, elapsed, progress);
    // 2. ground wave
    const wk = Math.min(1, progress / 0.4); show.shockwave.scale.setScalar(0.3 + wk * 1.5); show.shockwave.material.opacity = (1 - wk) * 0.8;
    // 3. sparks
    const a = show.particles.geometry.attributes.position;
    for (let i = 0; i < show.velocities.length; i++) { const v = show.velocities[i]; a.array[i * 3] += v.vx * dt; a.array[i * 3 + 1] += v.vy * dt; a.array[i * 3 + 2] += v.vz * dt; v.vy -= 1.6 * dt; }
    a.needsUpdate = true; show.particles.material.opacity = 1 - progress * 0.9;
    // 4. camera shake at the start of strong gifts
    if (progress < 0.22 && show.config.shake > 0) { const p = show.config.shake * (1 - progress / 0.22); this.camera.position.set(this.baseCameraPos.x + (Math.random() - 0.5) * p, this.baseCameraPos.y + (Math.random() - 0.5) * p, this.baseCameraPos.z); }
    else this.camera.position.copy(this.baseCameraPos);
    // 5. end of show: clean up, next one
    if (progress >= 1) {
      this.scene.remove(show.stageGroup); show.stageGroup.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
      window.dispatchEvent(new CustomEvent('gift-show-end')); this._startNext();
    }
  }
}

let ctl = null, raf = 0, last = 0, t0 = 0, hideT = 0;
function loop(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  ctl.update(dt); R.stage.userData.tick(dt, (now - t0) / 1000); R.composer.render(dt);
  if (ctl.activeShow) raf = requestAnimationFrame(loop);
  else { raf = 0; R.canvas.classList.remove('on'); R.dim.classList.remove('on'); }
}
// public: play a gift on the stage. Returns false when this phone has no WebGL (the caller then uses the 2D effect).
export function playGift3D(id, senderName, extra) {
  try { setup(); } catch (e) { console.warn('gift3d', e && e.message); return false; }
  if (!ctl) { ctl = new GiftStageController(R.scene, R.camera); fit(); }
  clearTimeout(hideT); R.canvas.classList.add('on'); R.dim.classList.add('on');
  ctl.enqueueGift(id, senderName, extra);
  if (!raf) { last = t0 = performance.now(); raf = requestAnimationFrame(loop); }
  return true;
}
export const giftShowing = () => !!(ctl && ctl.activeShow);

// public: still pictures of the 3D models for the gift sheet (rendered once with a small renderer, then freed)
let thumbs = null;
export function giftThumbs3D(ids, size = 128) {
  if (thumbs) return thumbs;
  thumbs = {};
  let r;
  try {
    const c = document.createElement('canvas'); r = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setSize(size, size, false); r.outputColorSpace = THREE.SRGBColorSpace; r.setClearColor(0x000000, 0);
    const sc = new THREE.Scene(); const L = initLuxuryScene(r, sc, LUXURY_THEMES.royal_gold_purple); r.shadowMap.enabled = false; L.keyLight.color.lerp(new THREE.Color(0xffffff), 0.45);
    const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 50); cam.position.set(0, 0.6, 5.6); cam.lookAt(0, 0, 0);
    for (const id of ids) {
      const m = buildGiftMesh(id); m.rotation.y = -0.5; if (id === 'tea' && m.userData.tick) m.userData.tick(0.016, 2000, 1);
      if (id === 'cake' || id === 'car') m.userData.tick && m.userData.tick(0.07, 0, 0);
      sc.add(m); r.render(sc, cam); thumbs[id] = c.toDataURL('image/png'); sc.remove(m);
      m.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    }
  } catch (e) { thumbs = {}; }
  if (r) { r.dispose(); r.forceContextLoss(); }
  return thumbs;
}
