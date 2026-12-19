// 3D gift stage (three.js): real PBR models (polished gold, cut gems, crystal) on a lit podium, with a soft
// UnrealBloom (strength 0.45) so gems, crowns and light rings glow. GiftStageController runs inside its own
// requestAnimationFrame loop, which only runs while a gift is on stage (no battery cost otherwise).
import { PIC_GIFTS, picId, picImg } from './giftpics.js';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { SavePass } from 'three/examples/jsm/postprocessing/SavePass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
// the project's visual reference: themes, materials, lighting and the asset registry
import { GIFT_SPECS } from './giftspecs.js';
import { playVideoGift } from './vidgift.js';
import { AudioManager } from './audio.js';
import { loadAsset, assetReady } from './assets.js';
import { modelFx } from './modelfx.js'; // dragon rig (wings, tail, neck, legs) and ice skin for models without a skeleton
import './moneygun.js'; // registers gift_gun (the money gun)
import { CAR_URL, CAR_SOUND, CAR_SECONDS } from './supercar.js'; // registers gift_stingray (the sports car)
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
  gun: { tier: 'epic', glow: 0x22c55e, duration: 5200, shake: 0.05, theme: 'royal_gold_purple' },
  rocket: { tier: 'mythic', glow: 0x0ea5e9, duration: 5200, shake: 0.14, theme: 'celestial_sapphire' },
  // drive: the model moves itself (no pop-in, no turning, no flight to the receiver); clean: no stage rings, base or sparks
  stingray: { tier: 'mythic', glow: 0xff2a3c, duration: CAR_SECONDS * 1000, shake: 0, theme: 'royal_gold_purple', drive: 1, clean: 1, model: CAR_URL, sound: CAR_SOUND, thumb: 'gifts/stingray.png' },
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
    const pink = cutCrystal(0xf0306f, 0xd0104e, 0.42), leafM = cutCrystal(0x22c56c, 0x0b8a3e, 0.3); pink.transmission = 0.18;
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
// ------------------------------------------------------------------ the gift template (giftspecs.js -> a 3D model)
// One builder for every gift made from a spec: a cut-crystal body (primary), polished metal bones (secondary),
// light and fire (glow -> particle), with optional wings, horns, spikes and flames. tick() beats the wings,
// sways the tail and runs the fire; the stage does the pop-in, the float, the fly-to-receiver and the bloom.
const metal = (hex) => { const m = createMetalMaterial(TH, '#' + new THREE.Color(hex).getHexString()); m.emissive = new THREE.Color(hex).multiplyScalar(0.12); m.emissiveIntensity = 1; m.envMapIntensity = 1.6; return m; };
function specModel(spec) {
  const S = spec, root = new THREE.Group(), kind = S.body || 'bird', bird = kind === 'bird', dragon = kind === 'dragon', creature = bird || dragon || kind === 'beast';
  const body = cutCrystal(S.primary, S.primary, 0.16); body.side = THREE.DoubleSide;
  const tipM = cutCrystal(S.glow, S.glow, 0.28); tipM.side = THREE.DoubleSide;
  const bone = metal(S.secondary); bone.side = THREE.DoubleSide;
  const tube = (pts, r, m = bone) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q))), 40, r, 8), m);
  const tips = []; // empty points at feather / horn / claw tips: the fire is born there
  const mark = (parent, x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); parent.add(o); tips.push(o); return o; };
  const fig = new THREE.Group(); root.add(fig);
  // aura behind the body
  const aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: textures().dot, color: hot(S.glow, 0.7), transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  aura.scale.setScalar(2.6); aura.position.set(0, 0.2, -0.6); fig.add(aura);
  let torso = fig, chest = null, head = null, jaw = null, mouth = null, tail = null; const wings = [], spin = [];
  if (creature) {
    // body: a crystal teardrop, a chest gem, a head with glowing eyes
    const T = dragon ? 1.12 : 1;
    torso = new THREE.Mesh(new THREE.LatheGeometry([[0.001, -0.72], [0.2, -0.6], [0.34, -0.32], [0.38, -0.02], [0.33, 0.28], [0.22, 0.48], [0.13, 0.6], [0.001, 0.64]].map(([x, y]) => new THREE.Vector2(x * T, y * T)), 14), body);
    torso.rotation.x = 0.12; fig.add(torso);
    if (dragon) for (let i = 0; i < 8; i++) { // metal belly plates down the front
      const y = -0.62 + i * 0.16, r = 0.36 * T * Math.sin(Math.PI * (0.15 + 0.75 * (i / 7))) + 0.02, pl = new THREE.Mesh(new RoundedBoxGeometry(r * 1.1, 0.12, 0.05, 2, 0.02), bone);
      pl.position.set(0, y, r * 0.93 + 0.05); pl.rotation.x = 0.12 - (i - 3.5) * 0.06; fig.add(pl);
    } else { chest = new THREE.Mesh(diamondGeo(0.42), gem(S.glow, 0.55)); chest.position.set(0, 0.08, 0.34); chest.rotation.x = Math.PI / 2; fig.add(chest); }
    head = new THREE.Group(); head.position.set(0, dragon ? 0.95 : 0.84, dragon ? 0.14 : 0.08); fig.add(head);
    if (dragon) {
      const neck = tube([[0, -0.45, -0.1], [0, -0.22, -0.02], [0, 0, 0]], 0.13, body); head.add(neck);
      const skull = new THREE.Mesh(new THREE.IcosahedronGeometry(0.25, 1), body); skull.scale.set(1, 0.82, 1.05); head.add(skull);
      const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.17, 0.36, 8), body); snout.rotation.x = Math.PI / 2; snout.position.set(0, -0.02, 0.27); head.add(snout);
      jaw = new THREE.Group(); jaw.position.set(0, -0.1, 0.1); head.add(jaw);
      const jw = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.13, 0.32, 8), bone); jw.rotation.x = Math.PI / 2; jw.position.set(0, -0.02, 0.17); jaw.add(jw);
      for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) { const th = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.06, 5), glowMat(0xffffff, 1.2)); th.position.set(sx * (0.05 - k * 0.01), 0.04, 0.3 - k * 0.07); jaw.add(th); }
      mouth = new THREE.Object3D(); mouth.position.set(0, -0.06, 0.48); head.add(mouth);
      for (const sx of [-1, 1]) { // big swept horns, small cheek horns, a frill of crystal spikes
        head.add(tube([[sx * 0.12, 0.12, -0.04], [sx * 0.26, 0.36, -0.16], [sx * 0.3, 0.58, -0.38], [sx * 0.22, 0.72, -0.56]], 0.04)); mark(head, sx * 0.22, 0.74, -0.58);
        head.add(tube([[sx * 0.18, 0.02, -0.02], [sx * 0.34, 0.12, -0.14], [sx * 0.42, 0.18, -0.3]], 0.022)); mark(head, sx * 0.42, 0.18, -0.32);
        for (let k = 0; k < 3; k++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.2 - k * 0.04, 5), tipM); sp.position.set(sx * (0.2 + k * 0.03), -0.1 - k * 0.08, -0.06 - k * 0.04); sp.rotation.z = sx * -1.9; sp.rotation.x = -0.3; head.add(sp); }
      }
      const crest = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.36, 5), tipM); crest.position.set(0, 0.26, -0.02); crest.rotation.x = -0.35; head.add(crest);
    } else {
      head.add(new THREE.Mesh(new THREE.IcosahedronGeometry(bird ? 0.22 : 0.3, 1), body));
      const beak = new THREE.Mesh(new THREE.ConeGeometry(bird ? 0.07 : 0.11, bird ? 0.3 : 0.2, 10), bone); beak.position.set(0, -0.05, 0.27); beak.rotation.x = Math.PI / 2 + 0.35; head.add(beak);
      mouth = new THREE.Object3D(); mouth.position.set(0, -0.08, 0.42); head.add(mouth);
    }
    for (const sx of [-1, 1]) { const eye = new THREE.Mesh(new THREE.SphereGeometry(dragon ? 0.04 : 0.035, 10, 8), glowMat(S.glow, 3)); eye.position.set(sx * (dragon ? 0.13 : 0.1), dragon ? 0.07 : 0.04, dragon ? 0.19 : 0.17); head.add(eye); }
    if (bird) for (let i = 0; i < 5; i++) { // crest: metal quills with crystal tips, fanned up and back
      const a = -0.7 + i * 0.35, q = new THREE.Group(); q.rotation.set(-0.5, 0, a * 0.8); q.position.set(0, 0.12, -0.08); head.add(q);
      const h = 0.42 + (2 - Math.abs(i - 2)) * 0.1; q.add(tube([[0, 0, 0], [0, h * 0.5, -0.04], [0, h, -0.1]], 0.012));
      const f = new THREE.Mesh(leafGeo(0.09, 0.2, 3, 4), tipM); f.position.set(0, h - 0.02, -0.1); f.rotation.x = -0.2; q.add(f); mark(q, 0, h + 0.15, -0.12);
    }
    if (S.horns && !dragon) for (const sx of [-1, 1]) { const hz = tube([[sx * 0.12, 0.12, -0.02], [sx * 0.26, 0.34, -0.1], [sx * 0.22, 0.56, -0.26]], 0.035); head.add(hz); mark(head, sx * 0.22, 0.58, -0.27); }
    if (S.spikes) for (let i = 0; i < 6; i++) { const t = i / 5, sp = new THREE.Mesh(new THREE.ConeGeometry(0.06 - t * 0.02, 0.26 - t * 0.08, 6), tipM); sp.position.set(0, -0.35 + t * 0.85, -0.3 + t * 0.06); sp.rotation.x = -1.2; fig.add(sp); mark(fig, 0, -0.35 + t * 0.85, -0.45); }
    if (dragon) for (const sx of [-1, 1]) { // arms and legs with crystal claws
      for (const [from, to, r] of [[[0.24, 0.3, 0.12], [0.34, 0.0, 0.36], 0.05], [[0.28, -0.5, 0.05], [0.36, -0.92, 0.2], 0.075]]) {
        const [x0, y0, z0] = from, [x1, y1, z1] = to; fig.add(tube([[sx * x0, y0, z0], [sx * (x0 + x1) / 2 + sx * 0.08, (y0 + y1) / 2, (z0 + z1) / 2 - 0.04], [sx * x1, y1, z1]], r, body));
        for (let k = -1; k <= 1; k++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.12, 5), bone); c.position.set(sx * x1 + k * 0.04, y1 - 0.04, z1 + 0.05); c.rotation.x = 2.2; fig.add(c); }
        mark(fig, sx * x1, y1 - 0.1, z1 + 0.08);
      }
    }
    // wings
    if (S.wings && dragon) for (const side of [1, -1]) { // bat wings: a metal arm, four finger bones and a glowing crystal membrane
      const w = new THREE.Group(); w.position.set(0.3 * side, 0.4, -0.12); w.scale.x = side; fig.add(w); wings.push(w);
      const sh = [0, 0], el = [0.62, 0.42], wr = [1.2, 0.78], fing = [[2.15, 0.95], [2.05, 0.18], [1.65, -0.38], [1.0, -0.62]], root2 = [0.05, -0.48];
      w.add(tube([[0, 0, 0], [el[0], el[1], -0.06], [wr[0], wr[1], -0.12]], 0.05));
      for (const [fx, fy] of fing) { w.add(tube([[wr[0], wr[1], -0.12], [(wr[0] + fx) / 2, (wr[1] + fy) / 2 + 0.06, -0.14], [fx, fy, -0.12]], 0.022)); mark(w, fx, fy, -0.12); }
      const thumb = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.18, 5), bone); thumb.position.set(wr[0], wr[1] + 0.09, -0.1); w.add(thumb);
      const outl = [sh, el, wr, fing[0]]; // membrane outline: scallops between the finger tips, pulled toward the wrist
      const pts = [fing[0], fing[1], fing[2], fing[3], root2];
      for (let i = 1; i < pts.length; i++) { const [ax, ay] = pts[i - 1], [bx, by] = pts[i], mx = (ax + bx) / 2, my = (ay + by) / 2; outl.push([mx + (wr[0] - mx) * 0.24, my + (wr[1] - my) * 0.24], pts[i]); }
      const shp = new THREE.Shape(outl.map(([x, y]) => new THREE.Vector2(x, y))), mg = new THREE.ShapeGeometry(shp, 12), pa = mg.attributes.position;
      for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i); pa.setZ(i, -0.12 - 0.16 * Math.sin(Math.min(1, Math.hypot(x - wr[0], y - wr[1]) / 1.4) * Math.PI)); }
      mg.computeVertexNormals();
      const memM = cutCrystal(S.wing || S.glow, S.glow, 0.22); memM.transparent = true; memM.opacity = 0.8; memM.side = THREE.DoubleSide; w.add(new THREE.Mesh(mg, memM));
    } else if (S.wings) for (const side of [1, -1]) { // feathered wings: a metal arm and two layers of feathers fanned from the shoulder
      const w = new THREE.Group(); w.position.set(0.26 * side, 0.32, -0.08); w.scale.x = side; fig.add(w); wings.push(w);
      const arm = [[0, 0, 0], [0.45, 0.36, -0.05], [0.95, 0.55, -0.12], [1.38, 0.86, -0.18]];
      w.add(tube(arm, 0.035)); const cv = new THREE.CatmullRomCurve3(arm.map((q) => new THREE.Vector3(...q)));
      const N = 11;
      for (let i = 0; i < N; i++) {
        const t = 0.08 + (i / (N - 1)) * 0.92, p = cv.getPoint(t), th = (168 - 118 * t) * Math.PI / 180, len = 0.62 + 0.55 * Math.sin(t * Math.PI * 0.85);
        const fl = new THREE.Group(); fl.position.copy(p); fl.rotation.z = -th; w.add(fl);
        fl.add(new THREE.Mesh(leafGeo(0.2 + t * 0.06, len, 4, 8), i >= N - 3 ? tipM : body)); mark(fl, 0, len, 0);
        if (i % 2 === 0) { const cf = new THREE.Group(); cf.position.copy(p); cf.position.z += 0.04; cf.rotation.z = -(th - 0.25); w.add(cf); cf.add(new THREE.Mesh(leafGeo(0.14, len * 0.42, 3, 5), bone)); }
      }
    }
    // tail
    tail = new THREE.Group(); tail.position.set(0, -0.62, -0.1); fig.add(tail);
    if (bird) for (let i = 0; i < 7; i++) { // long metal plumes ending in crystal "eyes" with a glowing gem
      const dx = (i - 3) / 3, pl = new THREE.Group(); tail.add(pl);
      const pts = [[0, 0, 0], [dx * 0.22, -0.45, -0.05], [dx * 0.6, -0.85, -0.12], [dx * 0.95, -1.08 + Math.abs(dx) * 0.2, -0.18]];
      pl.add(tube(pts, 0.016));
      const end = new THREE.Vector3(...pts[3]), f = new THREE.Mesh(leafGeo(0.24, 0.5, 4, 6), tipM); f.position.copy(end); f.rotation.z = Math.PI - dx * 0.6; pl.add(f);
      const b = dx * 0.6, dir = new THREE.Vector3(-Math.sin(b), -Math.cos(b), 0);
      const g = new THREE.Mesh(new THREE.OctahedronGeometry(0.06), gem(S.glow, 1)); g.position.copy(end).addScaledVector(dir, 0.24).z += 0.03; pl.add(g);
      const tp = end.clone().addScaledVector(dir, 0.5); mark(pl, tp.x, tp.y, tp.z);
    }
    if (dragon) { // a long tapering tail with crystal spikes and a spade tip
      const P = [[0, 0, 0], [0.08, -0.4, -0.15], [-0.12, -0.85, -0.22], [0.04, -1.3, -0.12], [0.26, -1.66, 0.02]], cv = new THREE.CatmullRomCurve3(P.map((q) => new THREE.Vector3(...q)));
      for (let k = 0; k < 4; k++) tail.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([cv.getPoint(k / 4), cv.getPoint((k + 0.5) / 4), cv.getPoint((k + 1.04) / 4)]), 12, 0.11 - k * 0.022, 8), k % 2 ? body : body));
      for (let k = 1; k < 8; k++) { const q = cv.getPoint(k / 8), sp = new THREE.Mesh(new THREE.ConeGeometry(0.035 - k * 0.003, 0.14 - k * 0.008, 5), tipM); sp.position.copy(q).z -= 0.08; sp.rotation.x = -1.3; tail.add(sp); }
      const end = cv.getPoint(1), spade = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), tipM); spade.scale.set(0.9, 1.4, 0.3); spade.position.copy(end); spade.rotation.z = -0.6; tail.add(spade);
      mark(tail, end.x + 0.08, end.y - 0.12, end.z);
    }
  } else if (kind === 'gem') { // a giant brilliant: a 16-facet cut crystal in a metal girdle set with small stones
    const s = 2.3, g = new THREE.Mesh(new THREE.LatheGeometry([[0.001, -0.62], [0.5, 0], [0.56, 0.06], [0.47, 0.17], [0.3, 0.27], [0.001, 0.27]].map(([x, y]) => new THREE.Vector2(x * s, y * s)), 16), gem(S.primary, 0.28));
    g.position.y = 0.15; fig.add(g); spin.push([g, 0.9]);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.56 * s + 0.02, 0.045, 12, 96), bone); band.rotation.x = Math.PI / 2; band.position.y = 0.15 + 0.03 * s; fig.add(band);
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, st = new THREE.Mesh(new THREE.OctahedronGeometry(0.06), gem(i % 2 ? S.glow : S.particle, 0.9)); st.position.set(Math.cos(a) * (0.56 * s + 0.07), band.position.y, Math.sin(a) * (0.56 * s + 0.07)); band.parent.add(st); spin.push([st, 0]); mark(fig, st.position.x, st.position.y, st.position.z); }
    const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: textures().dot, color: hot(S.glow, 0.8), transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); core.scale.setScalar(1.1); core.position.y = 0.1; fig.add(core);
    mark(fig, 0, 0.15 + 0.27 * s, 0); mark(fig, 0, 0.15 - 0.62 * s, 0);
  } else if (kind === 'crown') { // a royal crown: metal band, eight points with stones, a crystal cap, an orb and cross on top
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.8, 0.46, 48, 1, true), bone); band.position.y = -0.4; fig.add(band);
    for (const y of [-0.63, -0.17]) { const r = new THREE.Mesh(new THREE.TorusGeometry(y < -0.3 ? 0.81 : 0.87, 0.04, 10, 96), bone); r.rotation.x = Math.PI / 2; r.position.y = y; fig.add(r); }
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.8, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), cutCrystal(S.primary, S.primary, 0.1)); cap.scale.y = 0.75; cap.position.y = -0.2; fig.add(cap);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a), tall = i % 2 === 0;
      const pt = new THREE.Mesh(new THREE.ConeGeometry(0.13, tall ? 0.62 : 0.4, 4), bone); pt.position.set(x * 0.86, -0.17 + (tall ? 0.31 : 0.2), z * 0.86); pt.rotation.y = a; fig.add(pt);
      const top = new THREE.Mesh(new THREE.SphereGeometry(tall ? 0.075 : 0.055, 14, 10), gem(tall ? S.glow : 0xffffff, 0.8)); top.position.set(x * 0.86, -0.17 + (tall ? 0.66 : 0.44), z * 0.86); fig.add(top); mark(fig, top.position.x, top.position.y + 0.08, top.position.z);
      const st = new THREE.Mesh(diamondGeo(tall ? 0.26 : 0.18), gem(tall ? S.primary : S.glow, 0.7)); st.position.set(x * 0.87, -0.4, z * 0.87); st.rotation.set(Math.PI / 2, 0, 0); st.lookAt(x * 3, -0.4, z * 3); st.rotateX(Math.PI / 2); fig.add(st);
    }
    for (let i = 0; i < 4; i++) { const arch = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.03, 8, 48, Math.PI), bone); arch.scale.y = 0.75; arch.position.y = -0.2; arch.rotation.y = (i / 4) * Math.PI; fig.add(arch); }
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 14), bone); orb.position.y = 0.48; fig.add(orb);
    const cross = new THREE.Group(); cross.position.y = 0.72; fig.add(cross);
    const cb = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.07, 0.07, 2, 0.02), bone); cb.position.y = 0.05; cross.add(new THREE.Mesh(new RoundedBoxGeometry(0.07, 0.34, 0.07, 2, 0.02), bone), cb);
    const cg = new THREE.Mesh(new THREE.OctahedronGeometry(0.06), gem(S.glow, 1.2)); cg.position.set(0, 0.05, 0.05); cross.add(cg); mark(cross, 0, 0.24, 0);
    fig.rotation.x = 0.28; fig.position.y = 0.15; fig.scale.setScalar(1.25);
  }
  // fire: particles born at the tips that rise and fade from the particle colour to the glow colour
  const particles = (n, size) => {
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), life = new Float32Array(n), vel = new Float32Array(n * 3);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = pointsMat(0xffffff, size); m.vertexColors = true; m.color = new THREE.Color(1, 1, 1);
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; root.add(pts); for (let i = 0; i < n; i++) pos[i * 3 + 1] = -99;
    return { pts, g, pos, col, life, vel, n, k: 0 };
  };
  const runP = (q, dt, drag, grav, cA, cB, L0) => { const { pos, col, life, vel, n } = q, cT = new THREE.Color(), dk = Math.pow(drag, dt * 60);
    for (let i = 0; i < n; i++) {
      if (life[i] <= 0) continue; life[i] -= dt; const L = Math.max(0, life[i]);
      pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt; vel[i * 3] *= dk; vel[i * 3 + 1] = vel[i * 3 + 1] * dk - grav * dt; vel[i * 3 + 2] *= dk;
      const f = Math.min(1, L / L0); cT.copy(cB).lerp(cA, f).multiplyScalar(Math.min(1, L * 2.2)); col.set([cT.r, cT.g, cT.b], i * 3);
      if (life[i] <= 0) pos[i * 3 + 1] = -99;
    }
    q.g.attributes.position.needsUpdate = true; q.g.attributes.color.needsUpdate = true; };
  const emit = (q, x, y, z, vx, vy, vz, l) => { q.pos.set([x, y, z], q.k * 3); q.vel.set([vx, vy, vz], q.k * 3); q.life[q.k] = l; q.k = (q.k + 1) % q.n; };
  const cA = hot(S.particle, 1.5), cB = hot(S.glow, 1.15), v = new THREE.Vector3(), v2 = new THREE.Vector3(), R = Math.random;
  let fire = null;
  if (S.fire) { fire = particles(520, 0.075); fire.step = (dt, rate) => {
    root.updateMatrixWorld(true); const born = Math.min(60, Math.floor(rate * dt) + (R() < (rate * dt) % 1 ? 1 : 0));
    for (let j = 0; j < born; j++) {
      const src = tips.length && R() < 0.85 ? tips[(R() * tips.length) | 0] : torso; src.getWorldPosition(v); root.worldToLocal(v);
      if (src === torso) v.add(new THREE.Vector3((R() - 0.5) * 0.5, -0.4 + R() * 0.6, -0.1));
      emit(fire, v.x + (R() - 0.5) * 0.08, v.y, v.z + (R() - 0.5) * 0.08, (R() - 0.5) * 0.35, 0.6 + R() * 0.9, (R() - 0.5) * 0.2, 0.6 + R() * 0.7);
    }
    runP(fire, dt, 0.98, 0, cA, cB, 0.9); }; }
  // breath: a cone of flame from the mouth toward the camera (dragon), in two bursts
  let breath = null;
  if (S.breath && (mouth || S.mouth)) { breath = particles(700, 0.12); const cW = hot(S.particle, 1.25), cY = hot(S.glow, 1.35);
    breath.step = (dt, on) => {
      if (on) { root.updateMatrixWorld(true); mouth.getWorldPosition(v); root.worldToLocal(v); head.getWorldPosition(v2); root.worldToLocal(v2); const d = v.clone().sub(v2).normalize(); d.y -= 0.12; d.x += Math.sin(tt * 1.6) * 0.08; d.normalize(); // straight out of the mouth, a slow small sweep
        for (let j = 0; j < Math.min(40, 420 * dt + 1); j++) { const sp = 2.6 + R() * 1.6; emit(breath, v.x, v.y, v.z, (d.x + (R() - 0.5) * 0.22) * sp, (d.y + (R() - 0.5) * 0.18) * sp, (d.z + (R() - 0.5) * 0.22) * sp, 0.4 + R() * 0.3); } }
      runP(breath, dt, 0.955, -0.9, R() < 0.5 ? cW : cY, cB, 0.55);
    }; }
  // blaze: the gift is born from an explosion of flame (the first second of the show)
  let blaze = null, blazed = false;
  if (S.blaze) { blaze = particles(900, 0.13); blaze.step = (dt) => {
    if (!blazed) { blazed = true; for (let j = 0; j < 900; j++) { const u = R() * 2 - 1, a = R() * Math.PI * 2, r = Math.sqrt(1 - u * u), sp = 1.4 + R() * 3.4; emit(blaze, (R() - 0.5) * 0.3, (R() - 0.5) * 0.3, 0, r * Math.cos(a) * sp, u * sp * 0.9 + 0.4, r * Math.sin(a) * sp * 0.4, 0.7 + R() * 0.9); } }
    runP(blaze, dt, 0.93, -0.6, cA, cB, 1.1); }; }
  // fountain: sparks thrown up from the gift that fall back (gold coins of light)
  let fount = null;
  if (S.fountain) { fount = particles(S.fountain, 0.07); const cF = hot(S.secondary, 1.7), cF2 = hot(S.secondary, 0.9);
    fount.step = (dt, p) => { if (p > 0.08 && p < 0.86) for (let j = 0; j < Math.min(30, S.fountain * dt * 0.9 + 1); j++) { const a = R() * Math.PI * 2, s2 = 0.6 + R() * 1.1; emit(fount, (R() - 0.5) * 0.3, 0.9, (R() - 0.5) * 0.3, Math.cos(a) * s2, 2.4 + R() * 1.4, Math.sin(a) * s2, 1.1 + R() * 0.8); }
      runP(fount, dt, 0.99, 3.2, cF, cF2, 1.6); }; }
  // ---- stage effects of the template (ideas from premium-gift-renderer.js, kept inside this one system)
  const fxs = [];
  if (S.trails) for (let i = 0; i < S.trails; i++) fxs.push(ribbon(S.trail || S.glow, i, S.trails)); // light ribbons spiralling up around the gift
  if (S.sparkle) fxs.push(sparkCloud(S.sparkle, S.particle, 2.4)); // a slow cloud of sparkles turning around it
  if (S.petals) fxs.push(petalCloud(S.petals, S.glow, S.primary)); // soft glowing petals floating around
  if (S.rings) for (let i = 0; i < S.rings; i++) fxs.push(glowRing(S.trail || S.glow, 0.8 + i * 0.32, i));
  if (S.rays) fxs.push(lightRays(S.rays, S.glow)); // long light rays turning behind the gift
  if (S.pulse !== false) { const L = new THREE.PointLight(S.glow, 3, 5, 2); L.position.set(0, 0.4, 0.9); L.userData.step = (dt, t) => { L.intensity = 2.5 + Math.sin(t * 11) * 0.8; }; fxs.push(L); }
  for (const f of fxs) root.add(f);
  // a real 3D model (GLB/GLTF with its own animations) replaces the built body when the file loads
  let mixer = null, mwrap = null, lean = 0, fxUpd = null, mdl = null;
  // loaded only when the gift is sent (playGift3D waits for it); the built body stays if the file fails
  if (S.model) { const gl = GLB_READY.get(S.model); if (gl) {
    const m = cloneSkinned(gl.scene), wrap = new THREE.Group(); fitModel(m, S.modelSize || 2.6); wrap.add(m);
    if (S.modelRot) wrap.rotation.set(...S.modelRot); wrap.position.y = S.modelY || 0;
    m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; for (const mt of [].concat(o.material)) { if ('envMapIntensity' in mt) mt.envMapIntensity = S.envI ?? 1.5; if (S.emis != null && mt.emissive) mt.emissiveIntensity *= S.emis; } } });
    fig.visible = false; root.add(wrap); mwrap = wrap; mdl = m;
    if (S.rig || S.ice) fxUpd = modelFx(m, { rig: S.rig, ice: S.ice });
    // mouthM / headM: the mouth and the back of the head in the model's own units, so the breath comes out of the real mouth
    if (S.mouthM) { root.updateMatrixWorld(true); const at = (a) => root.worldToLocal(m.localToWorld(new THREE.Vector3(...a))); const mo = at(S.mouthM), hd = at(S.headM || S.mouthM);
      S.mouth = mo.toArray(); S.breathDir = mo.clone().sub(hd).normalize().toArray(); }
    if (gl.animations && gl.animations.length) { mixer = new THREE.AnimationMixer(m); const c = gl.animations.find((a) => S.anim && a.name.includes(S.anim)) || gl.animations[0]; const act = mixer.clipAction(c); act.timeScale = S.animSpeed || 1; act.play(); }
    if (S.mouth === 'auto') { wrap.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(wrap), h = b.max.y - b.min.y; S.mouth = [(b.min.x + b.max.x) / 2, b.max.y - h * 0.22, b.max.z - 0.05]; }
    if (S.mouth) { mouth = new THREE.Object3D(); mouth.position.set(...S.mouth); root.add(mouth); head = new THREE.Object3D(); const bd = S.breathDir || [0, -0.4, 1]; head.position.set(S.mouth[0] - bd[0] * 0.3, S.mouth[1] - bd[1] * 0.3, S.mouth[2] - bd[2] * 0.3); root.add(head); }
    if (S.fire) tips.length = 0, tips.push(...(S.fireAt || []).map(([x, y, z]) => { const o = new THREE.Object3D(); o.position.set(x, y, z); root.add(o); return o; }));
  } }
  root.scale.setScalar(S.scale || 1);
  const sm = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  const breathOn = (p) => (p > 0.3 && p < 0.56) || (p > 0.66 && p < 0.76);
  let tt = 0;
  root.userData.tick = (dt, e, p) => {
    tt += dt; const P = p == null ? 0.5 : p, flap = Math.sin(tt * (dragon ? 4.2 : 6.5));
    for (const w of wings) { w.rotation.z = (dragon ? 0.05 : 0.12) + flap * (dragon ? 0.42 : 0.32); w.rotation.y = -0.15 + flap * 0.12; }
    if (creature) { fig.position.y = -flap * 0.05; head.rotation.x = Math.sin(tt * 2.1) * 0.08; tail.rotation.z = Math.sin(tt * 1.7) * (dragon ? 0.16 : 0.08); tail.rotation.x = Math.sin(tt * 2.3) * 0.05; }
    aura.material.opacity = 0.16 + Math.sin(tt * 3) * 0.05; if (chest) chest.rotation.z += dt * 1.5;
    for (const [o, sp] of spin) if (sp) o.rotation.y += dt * sp;
    if (kind === 'gem') fig.rotation.z = Math.sin(tt * 0.9) * 0.08;
    if (kind === 'crown') fig.rotation.y += dt * 0.9;
    // face the camera (the stage turns its holder; a dragon breathing fire must look at you) with a slow sway
    if (S.face) { let acc = 0; for (let o = root.parent; o; o = o.parent) acc += o.rotation.y; root.rotation.y = -acc + Math.sin(tt * 0.8) * 0.32; }
    // approach: halfway through the show the gift flies up close to the camera, then goes back
    if (S.approach) { let acc = 0; for (let o = root.parent; o; o = o.parent) acc += o.rotation.y; const a = sm(0.36, 0.5, P) * (1 - sm(0.66, 0.8, P)), Z = a * 1.7; root.position.set(-Z * Math.sin(acc), -a * 0.25 + (S.modelLift || 0), Z * Math.cos(acc)); }
    const br = breath && breathOn(P); if (jaw) jaw.rotation.x = br ? 0.45 + Math.sin(tt * 30) * 0.04 : 0.06;
    if (head && S.breath) head.rotation.x += br ? 0.18 : 0;
    if (fire) fire.step(dt, P < 0.18 ? 520 : 190); // a burst of flame when the gift is born
    if (breath) breath.step(dt, br);
    if (blaze) blaze.step(dt);
    if (fount) fount.step(dt, P);
    for (const f of fxs) if (f.userData.step) f.userData.step(dt, tt, P);
    if (mixer) mixer.update(dt);
    if (fxUpd) fxUpd(tt, P, !!br);
    // a model with no animation of its own: it hovers, sways and leans toward you when it breathes fire
    if (S.idle && mwrap) { lean += ((br ? 0.16 : 0) - lean) * Math.min(1, dt * 6); mwrap.position.y = (S.modelY || 0) + Math.sin(tt * 1.7) * 0.07; mwrap.rotation.x = (S.modelRot ? S.modelRot[0] : 0) + lean + Math.sin(tt * 1.3) * 0.03; mwrap.rotation.z = (S.modelRot ? S.modelRot[2] : 0) + Math.sin(tt * 1.1) * 0.04;
      if (fxUpd && fxUpd.beat) mwrap.position.y += Math.sin(Math.asin(Math.max(-1, Math.min(1, fxUpd.beat()))) - 1.2) * 0.045; } // the body lifts a little on each down-beat
    // the flame follows the real mouth while the neck rears and lunges
    if (fxUpd && fxUpd.head && S.mouthM && mouth && mdl) {
      root.updateMatrixWorld(true); const at = (a) => root.worldToLocal(mdl.localToWorld(fxUpd.head(new THREE.Vector3(...a))));
      const mo = at(S.mouthM), hd = at(S.headM || S.mouthM), d = mo.clone().sub(hd).normalize();
      mouth.position.copy(mo); if (head) head.position.copy(mo).addScaledVector(d, -0.3);
    }
  };
  return root;
}
function lightRays(n, color) { // long thin light rays behind the gift, turning slowly and flickering
  const grp = new THREE.Group(); grp.position.set(0, 0.2, -0.8); const mats = [];
  for (let i = 0; i < n; i++) { const m = new THREE.MeshBasicMaterial({ map: textures().beam, color: hot(color, 1.2), transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    const r = new THREE.Mesh(new THREE.PlaneGeometry(0.16 + (i % 3) * 0.08, 4.2 + (i % 2) * 1.2), m); r.rotation.z = (i / n) * Math.PI; grp.add(r); mats.push(m); }
  grp.userData.step = (dt, t, p) => { let acc = 0; for (let o = grp.parent; o; o = o.parent) acc += o.rotation.y; grp.rotation.y = -acc; grp.rotation.z += dt * 0.35; const vis = Math.min(1, p * 5) * Math.min(1, (1 - p) * 6); mats.forEach((m, i) => { m.opacity = vis * (0.13 + 0.09 * Math.sin(t * 5 + i * 1.7)); }); };
  return grp;
}
// ---- gift sounds go through the AudioManager (made on the phone, or files loaded once): 'roar@0.2+gifts/x.mp3@1.8'
export function stopGiftSounds() { AudioManager.stopAll(); }
function giftSound(spec) { AudioManager.play(spec); }

// ---- template effects
function ribbon(color, i, n) { // a glowing ribbon that spirals up around the gift (a real strip, not a 1px line)
  const N = 26, pos = new Float32Array(N * 2 * 3), col = new Float32Array(N * 2 * 3), idx = [];
  for (let k = 0; k < N - 1; k++) { const a = k * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx);
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; const c = hot(color, 1.6), ph = (i / n) * Math.PI * 2;
  mesh.userData.step = (dt, t, p) => {
    const vis = Math.min(1, p * 8) * Math.min(1, (1 - p) * 8);
    for (let k = 0; k < N; k++) { const u = k / (N - 1), a = ph + t * 1.7 + u * 2.6, r = 0.35 + u * 0.95, y = -0.9 + u * 2.1 + Math.sin(t * 2 + u * 5) * 0.08, w = 0.05 * Math.sin(u * Math.PI);
      const x = Math.cos(a) * r, z = Math.sin(a) * r; pos.set([x, y - w, z, x, y + w, z], k * 6); const b = Math.sin(u * Math.PI) * vis; col.set([c.r * b, c.g * b, c.b * b, c.r * b, c.g * b, c.b * b], k * 6); }
    g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true;
  };
  return mesh;
}
function sparkCloud(n, color, radius) {
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, r = Math.pow(Math.random(), 0.46) * radius; pos.set([Math.cos(a) * r, (Math.random() - 0.3) * radius * 1.3, Math.sin(a) * r], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(g, pointsMat(color, 0.05)); pts.userData.step = (dt, t, p) => { pts.rotation.y -= dt * 1.15; pts.rotation.x = Math.sin(t * 0.3) * 0.15; pts.material.opacity = Math.min(1, p * 6) * Math.min(1, (1 - p) * 6); };
  return pts;
}
function petalCloud(n, cA, cB) {
  const grp = new THREE.Group(), geo = leafGeo(0.1, 0.22, 3, 4);
  const mats = [cA, cB].map((c) => new THREE.MeshBasicMaterial({ color: hot(c, 0.9), transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  const spin = [];
  for (let i = 0; i < n; i++) { const m = new THREE.Mesh(geo, mats[i % 2]), a = Math.random() * Math.PI * 2, r = 0.5 + Math.random() * 1.5;
    m.position.set(Math.cos(a) * r, -0.8 + Math.random() * 2.1, Math.sin(a) * r); m.rotation.set(Math.random() * 1.4, Math.random() * 6.3, Math.random() * 1.4); m.scale.setScalar(0.5 + Math.random() * 1.2); grp.add(m); spin.push((Math.random() - 0.5) * 2); }
  grp.userData.step = (dt, t, p) => { grp.rotation.y += dt * 0.24; grp.children.forEach((m, i) => { m.rotation.z += dt * spin[i]; m.position.y += Math.sin(t * 1.3 + i) * dt * 0.05; }); const o = 0.6 * Math.min(1, p * 6) * Math.min(1, (1 - p) * 6); for (const mt of mats) mt.opacity = o; };
  return grp;
}
function glowRing(color, radius, i) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.016, 8, 96), glowMat(color, 1.4, { transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending }));
  m.position.y = -0.4 + i * 0.25; m.rotation.x = Math.PI / 2 + i * 0.25;
  m.userData.step = (dt, t, p) => { m.rotation.z += dt * (1.2 + i * 0.5); m.scale.setScalar(0.8 + Math.sin(t * 4 + i) * 0.1); m.material.opacity = 0.7 * Math.min(1, p * 6) * Math.min(1, (1 - p) * 6); };
  return m;
}
// models come from the asset loader (loaded once, time limit, retry; null if it fails)
const GLB_READY = { get: (u) => assetReady(u, 'gltf'), has: (u) => !!assetReady(u, 'gltf') };
const loadModel = (url) => loadAsset(url, 'gltf');
function fitModel(m, size) { m.updateMatrixWorld(true); m.traverse((o) => { if (o.isSkinnedMesh) { o.skeleton.update(); o.computeBoundingBox(); } }); const b = new THREE.Box3().setFromObject(m), s = b.getSize(new THREE.Vector3()), k = size / (Math.max(s.x, s.y, s.z) || 1); m.scale.multiplyScalar(k); m.updateMatrixWorld(true); m.traverse((o) => { if (o.isSkinnedMesh) o.computeBoundingBox(); }); b.setFromObject(m); m.position.sub(b.getCenter(new THREE.Vector3())); }
// every gift is registered in the engine's ASSET_BUILDERS as gift_<id> and built with buildLuxuryAsset
for (const id of ['rose', 'tea', 'heart', 'cake', 'crown', 'car', 'ring', 'rocket']) registerAsset('gift_' + id, (theme) => { TH = theme; return giftModel(id); });
// gifts made from the template (giftspecs.js)
// every gift is shown clean, like the car: the gift itself, its light and its own effect (fire, breath, blaze) only;
// no stage rings, sparkle clouds, rays, ribbons, petals or fountains around it
for (const sp of Object.values(GIFT_SPECS)) Object.assign(sp, { clean: true, trails: 0, sparkle: 0, petals: 0, rings: 0, rays: 0, fountain: 0 });
for (const c of Object.values(GIFT_CATALOG)) c.clean = 1;
for (const [id, sp] of Object.entries(GIFT_SPECS)) {
  GIFT_CATALOG[id] = { clean: sp.clean ? 1 : 0, tier: sp.tier || 'mythic', glow: sp.glow, duration: Math.round((sp.duration || 5) * 1000), shake: sp.tier === 'common' ? 0.03 : sp.tier === 'epic' ? 0.07 : 0.13, theme: 'royal_gold_purple' };
  registerAsset('gift_' + id, (theme) => { TH = theme; return specModel(sp); });
}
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

// ------------------------------------------------------------------ the stage (approved in lab/gift_lab.js)
// No podium and no backdrop: the room and the players stay visible. The gift is medium size and floats in the middle,
// over a light halo base, with two orbit rings around it and a soft violet veil behind so it reads on any room.
// every gift runs the same five phases (as parts of its duration; for a 7.2 s gift: 0.25 / 1.1 / 3.8 / 5.8 / 7.2 s)
export const GIFT_PHASES = [['enter', 0.035], ['appear', 0.153], ['ability', 0.528], ['peak', 0.806], ['exit', 1]];
const phaseAt = (p) => (GIFT_PHASES.find(([, end]) => p < end) || GIFT_PHASES[4])[0];
export const STAGE = { giftScale: 0.55, giftY: 0.12, baseY: -0.82, camZ: 9, glowOverRoom: 0.55 };
function radialTex(stops, size = 128) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d');
  const q = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2); for (const [o, col] of stops) q.addColorStop(o, col);
  g.fillStyle = q; g.fillRect(0, 0, size, size); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function buildStage(theme = LUXURY_THEMES.royal_gold_purple) {
  TH = theme; const st = new THREE.Group(), K = STAGE;
  const POOL = radialTex([[0, 'rgba(255,236,200,.9)'], [0.35, 'rgba(255,200,120,.35)'], [0.7, 'rgba(190,120,255,.12)'], [1, 'rgba(0,0,0,0)']]);
  const VEIL = radialTex([[0, 'rgba(16,6,36,.7)'], [0.45, 'rgba(22,8,48,.42)'], [0.75, 'rgba(30,10,60,.12)'], [1, 'rgba(30,10,60,0)']]);
  const add = (hex, k, extra = {}) => new THREE.MeshBasicMaterial({ color: hot(hex, k), toneMapped: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, ...extra });
  // veil and halo behind the gift
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), new THREE.MeshBasicMaterial({ map: VEIL, transparent: true, depthWrite: false, toneMapped: false }));
  veil.position.set(0, K.giftY, -1.2); veil.renderOrder = -2;
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), add(0xffb6dc, 0.2, { map: POOL })); halo.position.set(0, K.giftY + 0.25, -1.1); halo.renderOrder = -1;
  st.add(veil, halo);
  // light base under the gift
  const base = new THREE.Group(); base.position.y = K.baseY; st.add(base);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(0.95, 64), add(0xffffff, 0.55, { map: POOL })); pool.rotation.x = -Math.PI / 2; base.add(pool);
  const ring = (r, w, hex, k, op) => { const m = new THREE.Mesh(new THREE.RingGeometry(r - w, r, 128), add(hex, k, { opacity: op, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; base.add(m); return m; };
  const r1 = ring(0.7, 0.012, 0xffd27a, 1.6, 0.9), r2 = ring(0.92, 0.006, theme.auraColor, 1.5, 0.55);
  const n = 50, mp = new Float32Array(n * 3), sp = [];
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 0.65; mp.set([Math.cos(a) * r, Math.random() * 1.6, Math.sin(a) * r], i * 3); sp.push(0.25 + Math.random() * 0.35); }
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(mp, 3)); const motes = new THREE.Points(mg, pointsMat(0xffe2a8, 0.05)); base.add(motes);
  // two orbit rings with bright beads and fine dust
  const orb = new THREE.Group(); orb.position.y = K.giftY + 0.1; st.add(orb); const rings = [];
  for (const [r, tx, tz, hex, k] of [[1.0, 1.25, 0.25, 0xffd27a, 1.8], [1.12, 1.4, -0.35, 0xffc0e8, 1.5]]) {
    const piv = new THREE.Group(); piv.rotation.set(tx, 0, tz);
    piv.add(new THREE.Mesh(new THREE.TorusGeometry(r, 0.007, 6, 200), add(hex, k, { opacity: 0.8 })));
    const bp = new Float32Array(9); for (let i = 0; i < 3; i++) { const a = i * 2.1; bp.set([Math.cos(a) * r, Math.sin(a) * r, 0], i * 3); }
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(bp, 3)); piv.add(new THREE.Points(bg, pointsMat(hex, 0.12)));
    const dp = new Float32Array(360); for (let i = 0; i < 120; i++) { const a = Math.random() * 6.283, rr = r + (Math.random() - 0.5) * 0.06; dp.set([Math.cos(a) * rr, Math.sin(a) * rr, (Math.random() - 0.5) * 0.04], i * 3); }
    const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); piv.add(new THREE.Points(dg, pointsMat(hex, 0.03)));
    orb.add(piv); rings.push(piv);
  }
  const fades = []; st.traverse((o) => { if (o.material) { o.material.transparent = true; fades.push([o.material, o.material.opacity]); } });
  // show: 0..1 (grows in), gone: 0..1 (fades out while the gift flies to the receiver)
  st.userData.tick = (dt, t, show = 1, gone = 0) => {
    rings[0].rotation.y += dt * 0.6; rings[1].rotation.y -= dt * 0.45;
    r1.rotation.z += 0; r2.rotation.z += dt * 0.3;
    const a = mg.attributes.position; for (let i = 0; i < n; i++) { let y = a.getY(i) + sp[i] * dt; if (y > 1.6) y = 0; a.setY(i, y); } a.needsUpdate = true;
    orb.scale.setScalar(0.6 + 0.4 * show); base.scale.setScalar(0.5 + 0.5 * show);
    const k = show * (1 - gone); for (const [m, o] of fades) m.opacity = o * k;
    halo.material.opacity *= 0.85 + Math.sin(t * 2.2) * 0.15; r1.material.opacity *= 0.85 + Math.sin(t * 3) * 0.15;
  };
  return st;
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
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  const stage = buildStage(); scene.add(stage);
  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }); // smooth edges
  const composer = new EffectComposer(renderer, rt);
  const rp = new RenderPass(scene, camera); rp.clearAlpha = 0; composer.addPass(rp);
  const save = new SavePass(new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType })); composer.addPass(save); // remember where the objects are (alpha)
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.45, 0.35, 0.82); composer.addPass(bloom); composer.addPass(new OutputPass());
  // keep the objects solid and let the glow add light over the game (premultiplied: colour without alpha = added light)
  const keep = new ShaderPass({ uniforms: { tDiffuse: { value: null }, tSave: { value: null } }, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform sampler2D tDiffuse,tSave;varying vec2 vUv;void main(){vec4 c=texture2D(tDiffuse,vUv);float a=clamp(texture2D(tSave,vUv).a,0.,1.);gl_FragColor=vec4(c.rgb*mix(' + STAGE.glowOverRoom.toFixed(2) + ',1.,a),a);}' });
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
  R.camera.aspect = w / h; R.camera.position.set(0, 0.35, w / h < 0.7 ? STAGE.camZ : STAGE.camZ * 0.8); R.camera.lookAt(0, 0, 0); R.camera.updateProjectionMatrix();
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
    if (!this.queue.length) { this.activeShow = null; this.camera.position.copy(this.baseCameraPos); if (R) R.stage.visible = true; return; }
    const { config, senderName, extra } = this.queue.shift();
    const stageGroup = new THREE.Group(), holder = new THREE.Group(), giftMesh = buildGiftMesh(config.id); holder.add(giftMesh); stageGroup.add(holder);
    // ground shockwave
    const shockwave = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.68, 96), new THREE.MeshBasicMaterial({ color: hot(config.glow, 0.6), side: THREE.DoubleSide, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    shockwave.rotation.x = -Math.PI / 2; shockwave.position.y = STAGE.baseY; stageGroup.add(shockwave);
    // rising sparks
    const n = config.tier === 'mythic' ? 180 : config.tier === 'epic' ? 110 : 55, positions = new Float32Array(n * 3), velocities = [];
    for (let i = 0; i < n; i++) { positions.set([(Math.random() - 0.5) * 0.4, STAGE.baseY + Math.random() * 0.2, (Math.random() - 0.5) * 0.4], i * 3); velocities.push({ vx: (Math.random() - 0.5) * 1.4, vy: 0.8 + Math.random() * 1.6, vz: (Math.random() - 0.5) * 1.4 }); }
    const pGeo = new THREE.BufferGeometry(); pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const particles = new THREE.Points(pGeo, pointsMat(config.glow, config.tier === 'mythic' ? 0.16 : 0.12)); stageGroup.add(particles);
    const spotlight = new THREE.PointLight(config.glow, 4, 6); spotlight.position.set(0, 0.6, 2.2); stageGroup.add(spotlight);
    if (config.clean) { shockwave.visible = false; particles.visible = false; spotlight.intensity = 0; }
    if (R) R.stage.visible = !config.clean;
    this.scene.add(stageGroup);
    const th = LUXURY_THEMES[config.theme] || LUXURY_THEMES.royal_gold_purple;
    if (R) { R.lights.keyLight.color.setHex(th.glowColor).lerp(new THREE.Color(0xffffff), 0.45); R.lights.rimLight.color.setHex(th.auraColor); R.bloom.strength = th.bloomStrength; }
    window.dispatchEvent(new CustomEvent('gift-show-start', { detail: { config, senderName, ...extra } }));
    const sp = GIFT_SPECS[config.id] || config; if (sp && sp.sound) giftSound(sp.sound);
    // entrance: a burst of light the gift is born from
    const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: textures().dot, color: hot(config.glow, 1.3), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    flash.scale.setScalar(0.01); stageGroup.add(flash); if (config.clean) flash.visible = false;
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
    const inK = Math.min(1, progress / 0.22), back = 1 - Math.pow(1 - inK, 3); // soft ease-out (no overshoot)
    const outK = progress > 0.78 ? Math.min(1, (progress - 0.78) / 0.22) : 0, fly = outK * outK * (3 - 2 * outK), shrink = outK * outK * outK; // ease-in shrink
    const ratio = back * (1 - shrink * 0.9), s = Math.max(0.001, ratio * STAGE.giftScale);
    if (show.config.drive) { show.holder.scale.setScalar(STAGE.giftScale); show.holder.position.set(0, STAGE.giftY, 0); } // the model drives itself
    else {
      show.holder.scale.setScalar(s); show.holder.rotation.y += dt * (show.config.tier === 'mythic' ? 1.4 : 0.8) * (1 - inK * 0.5);
      const bob = Math.sin(elapsed * 0.0028) * 0.1 * ratio; // the float grows and fades with the gift
      const gy = STAGE.giftY + bob * 0.4;
      if (show.target && fly > 0) show.holder.position.set(show.target.x * fly, gy * (1 - fly) + show.target.y * fly, 0); else show.holder.position.set(0, gy, 0);
    }
    show.stageShow = Math.min(1, progress / 0.12); show.stageGone = fly;
    const fp = Math.min(1, progress / 0.25); show.flash.scale.setScalar(0.3 + fp * 3); show.flash.position.y = STAGE.giftY; show.flash.material.opacity = (1 - fp) * (1 - fp);
    if (show.giftMesh.userData.tick) show.giftMesh.userData.tick(dt, elapsed, progress);
    // 2. ground wave
    const wk = Math.min(1, progress / 0.4); show.shockwave.scale.setScalar(0.3 + wk * 1.5); show.shockwave.material.opacity = (1 - wk) * 0.8;
    // 3. sparks
    const a = show.particles.geometry.attributes.position;
    for (let i = 0; i < show.velocities.length; i++) { const v = show.velocities[i]; a.array[i * 3] += v.vx * dt; a.array[i * 3 + 1] += v.vy * dt; a.array[i * 3 + 2] += v.vz * dt; v.vy -= 1.6 * dt; }
    a.needsUpdate = true; show.particles.material.opacity = 1 - progress * 0.9;
    // 4. camera shake at the start of strong gifts
    const own = show.giftMesh.userData.shakeNow || 0; // a gift can shake the camera itself (the car on its revs and launch)
    if (own > 0) this.camera.position.set(this.baseCameraPos.x + (Math.random() - 0.5) * own, this.baseCameraPos.y + (Math.random() - 0.5) * own, this.baseCameraPos.z);
    else if (progress < 0.22 && show.config.shake > 0) { const p = show.config.shake * (1 - progress / 0.22); this.camera.position.set(this.baseCameraPos.x + (Math.random() - 0.5) * p, this.baseCameraPos.y + (Math.random() - 0.5) * p, this.baseCameraPos.z); }
    else this.camera.position.copy(this.baseCameraPos);
    // phase change: tell the page once per phase (not every frame)
    const ph = phaseAt(progress); if (show.phase !== ph) { show.phase = ph; window.dispatchEvent(new CustomEvent('gift-phase', { detail: { id: show.config.id, phase: ph } })); }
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
  ctl.update(dt); const sh = ctl.activeShow; R.stage.userData.tick(dt, (now - t0) / 1000, sh ? sh.stageShow ?? 0 : 0, sh ? sh.stageGone ?? 0 : 1); R.composer.render(dt);
  if (ctl.activeShow) raf = requestAnimationFrame(loop);
  else { raf = 0; R.canvas.classList.remove('on'); }
}
// public: play a gift on the stage. Returns false when this phone has no WebGL (the caller then uses the 2D effect).
// picture gifts: the owner's own art shown as a glowing card that pops in, floats and flies to the receiver (no WebGL needed)
const IMG_GIFTS = Object.fromEntries(['rose', 'perfume', 'bouquet', 'heart', 'ring', 'crown', 'cup', 'orb', 'chest', 'palace'].map((k) => ['i' + k, `ui/gift_${k}.webp`]));
for (const [n] of PIC_GIFTS) IMG_GIFTS[picId(n)] = picImg(n);
const imgQ = []; let imgBusy = false;
function imgNext() {
  const j = imgQ.shift(); if (!j) { imgBusy = false; return; } imgBusy = true;
  const el = document.createElement('div'); el.className = 'igshow';
  const esc = (x) => String(x || '').replace(/[<>&"]/g, '');
  el.innerHTML = `<i class="ig-ray"></i><img src="${IMG_GIFTS[j.id]}" alt=""><b>${esc(j.ex.gift)}</b><small>${esc(j.from)}${j.ex.to ? ' ← ' + esc(j.ex.to) : ''}</small>`;
  document.body.appendChild(el);
  const p = j.ex.toXY;
  setTimeout(() => { if (p) { el.style.setProperty('--tx', (p.x - innerWidth / 2) + 'px'); el.style.setProperty('--ty', (p.y - innerHeight / 2) + 'px'); } el.classList.add('go'); }, 2600);
  setTimeout(() => { el.remove(); window.dispatchEvent(new CustomEvent('gift-show-end')); imgNext(); }, 3300);
}
export function playGift3D(id, senderName, extra) {
  const vs = GIFT_SPECS[id]; if (vs && vs.video) return playVideoGift(id, vs.video, senderName, { ...(extra || {}), zoom: vs.vzoom || 1 });
  if (IMG_GIFTS[id]) { imgQ.push({ id, from: senderName, ex: extra || {} }); if (!imgBusy) imgNext(); return true; }
  try { setup(); } catch (e) { console.warn('gift3d', e && e.message); return false; }
  // a gift with a real 3D model: load it first (at most 4 s; if it fails the built body plays)
  const sp = GIFT_SPECS[id] || GIFT_CATALOG[id]; if (sp && sp.sound) AudioManager.preload(sp.sound);
  if (sp && sp.model && !GLB_READY.has(sp.model) && !(extra && extra._w)) {
    Promise.race([loadModel(sp.model), new Promise((r) => setTimeout(r, 12000))]).then(() => playGift3D(id, senderName, { ...(extra || {}), _w: 1 })); return true;
  }
  if (!ctl) { ctl = new GiftStageController(R.scene, R.camera); fit(); }
  clearTimeout(hideT); R.canvas.classList.add('on'); // no dark backdrop: the room stays visible
  ctl.enqueueGift(id, senderName, extra);
  if (!raf) { last = t0 = performance.now(); raf = requestAnimationFrame(loop); }
  return true;
}
export const giftShowing = () => !!(ctl && ctl.activeShow);

// public: still pictures of the 3D models for the gift sheet (rendered once with a small renderer, then freed)
let thumbs = null;
export function giftThumbs3D(ids, size = 128) {
  for (const sp of [...Object.values(GIFT_SPECS), ...Object.values(GIFT_CATALOG)]) if (sp.model) loadModel(sp.model); // start loading the real models now, so a gift never waits
  if (thumbs) return thumbs;
  thumbs = {};
  let r;
  try {
    const c = document.createElement('canvas'); r = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setSize(size, size, false); r.outputColorSpace = THREE.SRGBColorSpace; r.setClearColor(0x000000, 0);
    const sc = new THREE.Scene(); const L = initLuxuryScene(r, sc, LUXURY_THEMES.royal_gold_purple); r.shadowMap.enabled = false; L.keyLight.color.lerp(new THREE.Color(0xffffff), 0.45);
    const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 50); cam.position.set(0, 0.6, 5.6); cam.lookAt(0, 0, 0);
    for (const id of ids) {
      const th = (GIFT_SPECS[id] || GIFT_CATALOG[id] || {}).thumb; if (th) { thumbs[id] = th; continue; } // a picture rendered from the real model
      const m = buildGiftMesh(id); m.rotation.y = -0.5; if (id === 'tea' && m.userData.tick) m.userData.tick(0.016, 2000, 1);
      if (id === 'cake' || id === 'car') m.userData.tick && m.userData.tick(0.07, 0, 0); if (GIFT_SPECS[id] && m.userData.tick) for (let k = 0; k < 40; k++) m.userData.tick(0.03, k * 30, 0.5);
      sc.add(m); r.render(sc, cam); thumbs[id] = c.toDataURL('image/png'); sc.remove(m);
      m.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    }
  } catch (e) { thumbs = {}; }
  if (r) { r.dispose(); r.forceContextLoss(); }
  return thumbs;
}
