// Art for the Lamma Legends cards: one 3D still life per card, built from LuxuryDesignEngine materials
// (metal, gems, ornament textures) plus wood, stone, glass and light. No drawings: every picture is a render.
// The pictures are rendered once, offline, by tools/cards (high resolution, then scaled down) and shipped as
// assets/cards/<id>.webp, so the phone only shows images. Each builder is registered as `card_<id>`.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { LUXURY_THEMES, createMetalMaterial, createGemMaterial, createOrnamentTexture, registerAsset } from './LuxuryDesignEngine.js';

const TH = LUXURY_THEMES.royal_gold_purple;
const V2 = (x, y) => new THREE.Vector2(x, y), V3 = (x, y, z) => new THREE.Vector3(x, y, z);
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

// ------------------------------------------------------------------ textures (canvas, made once)
const TX = {};
function canvasTex(key, w, h, draw, repeat) {
  if (TX[key]) return TX[key];
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return (TX[key] = t);
}
const woodTex = (hex = '#6b3f1f') => canvasTex('wood' + hex, 256, 512, (g, w, h) => {
  g.fillStyle = hex; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) { const x = rnd() * w; g.strokeStyle = `rgba(${rnd() < 0.5 ? '20,8,0' : '255,210,160'},${0.05 + rnd() * 0.12})`; g.lineWidth = 1 + rnd() * 3; g.beginPath(); g.moveTo(x, 0); for (let y = 0; y <= h; y += 32) g.lineTo(x + Math.sin(y * 0.02 + i) * 6, y); g.stroke(); }
  for (let i = 0; i < 4; i++) { const x = rnd() * w, y = rnd() * h; g.strokeStyle = 'rgba(30,10,0,.35)'; for (let r = 3; r < 18; r += 4) { g.beginPath(); g.ellipse(x, y, r * 0.6, r * 1.6, 0, 0, 7); g.stroke(); } }
}, [1, 1]);
const stoneTex = (hex = '#8a8478') => canvasTex('stone' + hex, 512, 512, (g, w, h) => {
  g.fillStyle = hex; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) { const v = rnd() < 0.5 ? 0 : 255; g.fillStyle = `rgba(${v},${v},${v},${rnd() * 0.08})`; const s = 2 + rnd() * 10; g.fillRect(rnd() * w, rnd() * h, s, s); }
  g.strokeStyle = 'rgba(30,25,20,.55)'; g.lineWidth = 3; // block joints
  for (let r = 0; r < 6; r++) { const y = r * h / 6; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); for (let k = 0; k < 4; k++) { const x = ((k + (r % 2) * 0.5) * w) / 4; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + h / 6); g.stroke(); } }
}, [2, 1]);
const dotTex = () => canvasTex('dot', 128, 128, (g) => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.25, 'rgba(255,255,255,.55)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); });
const flameTex = () => canvasTex('flame', 128, 256, (g) => { g.save(); g.translate(64, 170); g.scale(1, 2.2); const q = g.createRadialGradient(0, 0, 0, 0, 0, 56); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.3, 'rgba(255,255,255,.6)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, 56, 0, 7); g.fill(); g.restore(); });
const starTex = () => canvasTex('star', 128, 128, (g) => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.12, 'rgba(255,255,255,.7)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(62, 4, 4, 120); g.fillRect(4, 62, 120, 4); });

// ------------------------------------------------------------------ materials
const metal = (hex, rough = 0.24) => { const m = createMetalMaterial(TH, hex); m.roughness = rough; return m; };
const GOLD = () => metal('#e9b84c', 0.2), STEEL = () => metal('#cfd6de', 0.26), IRON = () => metal('#5d636c', 0.42), BRONZE = () => metal('#b8783e', 0.3), BRASS = () => metal('#d6a94e', 0.28), SILVER = () => metal('#e6e9ee', 0.16);
const gem = (hex, k = 0.5) => { const m = createGemMaterial(hex); m.emissiveIntensity = k; return m; };
const std = (o) => new THREE.MeshStandardMaterial(o);
const WOOD = (hex) => std({ map: woodTex(hex), roughness: 0.72 });
const STONE = (hex) => std({ map: stoneTex(hex), roughness: 0.92 });
const LEATHER = (hex = '#5a3420') => std({ color: hex, roughness: 0.62 });
const CLOTH = (hex) => new THREE.MeshPhysicalMaterial({ color: hex, roughness: 0.85, sheen: 0.6, sheenColor: new THREE.Color(hex).offsetHSL(0, 0, 0.12), side: THREE.DoubleSide });
const GLASS = (tint = 0xffffff) => new THREE.MeshPhysicalMaterial({ color: tint, roughness: 0.04, metalness: 0, transmission: 1, thickness: 0.4, ior: 1.5, transparent: true, opacity: 0.5, side: THREE.DoubleSide });
const DARK = () => std({ color: 0x0b0b0e, roughness: 0.6 });
const glowMat = (hex, op = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(1.6), transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
const EMIT = (hex, k = 2) => std({ color: hex, emissive: hex, emissiveIntensity: k, roughness: 0.4 });

// ------------------------------------------------------------------ shape helpers
const nofit = (m) => { m.userData.nofit = 1; return m; };
const M = (geo, mat, p, r, s) => { const m = new THREE.Mesh(geo, mat); if (p) m.position.set(...p); if (r) m.rotation.set(...r); if (s) (typeof s === 'number' ? m.scale.setScalar(s) : m.scale.set(...s)); m.castShadow = m.receiveShadow = true; return m; };
const G = (...kids) => { const g = new THREE.Group(); for (const k of kids) if (k) g.add(k); return g; };
const lathe = (pts, mat, seg = 64, p, r, s) => M(new THREE.LatheGeometry(pts.map(([x, y]) => V2(x, y)), seg), mat, p, r, s);
const box = (w, h, d, mat, p, r, rad = 0.02) => M(new RoundedBoxGeometry(w, h, d, 3, Math.min(rad, w / 2.1, h / 2.1, d / 2.1)), mat, p, r);
const cyl = (rt, rb, h, mat, p, r, seg = 40) => M(new THREE.CylinderGeometry(rt, rb, h, seg), mat, p, r);
const sph = (rad, mat, p, s) => M(new THREE.SphereGeometry(rad, 48, 32), mat, p, null, s);
const tor = (R, r, mat, p, rot, arc = Math.PI * 2) => M(new THREE.TorusGeometry(R, r, 20, 96, arc), mat, p, rot);
const tube = (pts, r, mat, seg = 80) => M(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => V3(...q))), seg, r, 16), mat);
const shape = (pts) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); return s; };
const extrude = (shp, depth, mat, p, r, bev = 0.02) => { const g = new THREE.ExtrudeGeometry(shp, { depth, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: 4, curveSegments: 48 }); g.center(); return M(g, mat, p, r); };
function sprite(tex, hex, size, p, op = 1) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: new THREE.Color(hex).multiplyScalar(1.5), transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); s.scale.set(...(Array.isArray(size) ? size : [size, size, 1])); if (p) s.position.set(...p); return s; }
const glow = (hex, size, p, op = 0.6) => sprite(dotTex(), hex, size, p, op);
function flame(p, h = 0.5, light = 3) { // a still flame: layered sprites, white core, warm light
  const g = G(sprite(flameTex(), 0xff5a10, [h * 0.7, h * 1.4, 1], [0, h * 0.45, 0], 0.9), sprite(flameTex(), 0xffa020, [h * 0.5, h * 1.05, 1], [0, h * 0.38, 0], 0.95), sprite(flameTex(), 0xfff0c0, [h * 0.26, h * 0.62, 1], [0, h * 0.26, 0], 1), glow(0xff8a2a, h * 2.6, [0, h * 0.4, 0], 0.35));
  if (light) { const L = new THREE.PointLight(0xff9a40, light, 4, 1.6); L.position.y = h * 0.5; g.add(L); } g.position.set(...p); return g;
}
function sparkles(n, hex, spread, p = [0, 0, 0], size = 0.12) { const g = G(); for (let i = 0; i < n; i++) g.add(sprite(starTex(), hex, size * (0.4 + rnd()), [p[0] + (rnd() - 0.5) * spread[0], p[1] + (rnd() - 0.5) * spread[1], p[2] + (rnd() - 0.5) * spread[2]], 0.5 + rnd() * 0.5)); return g; }
// bend a mesh along a circle in the XY plane (for horns and spouts made straight first)
function bend(mesh, R) { const a = mesh.geometry.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), th = y / R; a.setXY(i, (R - x) * -Math.cos(th) + R, (R - x) * Math.sin(th)); } a.needsUpdate = true; mesh.geometry.computeVertexNormals(); return mesh; }
const ring = (n, f) => Array.from({ length: n }, (_, i) => f((i / n) * Math.PI * 2, i));

// ------------------------------------------------------------------ pieces used by more than one card
function heater(face, rim, scale = 1) { // a knight's heater shield
  const half = []; for (let i = 0; i <= 20; i++) { const k = i / 20; half.push([0.8 * (1 - Math.pow(k, 1.8)), 0.95 - k * 2.2]); }
  const s = shape([[-0.8, 0.95], [0.8, 0.95], ...half.slice(1).map(([x, y]) => [x, y]), ...half.slice(0, -1).reverse().map(([x, y]) => [-x, y])]);
  const g = G(extrude(s, 0.08, face, [0, 0, 0.02], null, 0.03)); const back = extrude(s, 0.06, rim, [0, 0, -0.04], null, 0.03); back.scale.set(1.07, 1.05, 1); g.add(back); g.scale.setScalar(scale); return g;
}
function sword(blade, guard, grip, pommel, len = 2.4) {
  const bl = extrude(shape([[0, len * 0.5], [0.09, len * 0.42], [0.11, -len * 0.5], [-0.11, -len * 0.5], [-0.09, len * 0.42]]), 0.03, blade, [0, len * 0.5 + 0.06, 0], null, 0.018);
  return G(bl, box(0.7, 0.09, 0.12, guard, [0, 0.02, 0], null, 0.04), sph(0.06, guard, [0.36, 0.02, 0]), sph(0.06, guard, [-0.36, 0.02, 0]), cyl(0.055, 0.06, 0.5, grip, [0, -0.25, 0]), ...[0, 1, 2, 3].map((i) => tor(0.062, 0.012, guard, [0, -0.08 - i * 0.11, 0], [Math.PI / 2, 0, 0])), sph(0.1, pommel, [0, -0.56, 0]));
}
function coins(n, spread, p = [0, 0, 0]) { const g = G(), gm = GOLD(); for (let i = 0; i < n; i++) { const c = cyl(0.09, 0.09, 0.022, gm, [p[0] + (rnd() - 0.5) * spread, p[1] + rnd() * 0.08 + Math.max(0, 0.25 - Math.hypot((rnd() - 0.5) * spread, 0)) * 0.4, p[2] + (rnd() - 0.5) * spread * 0.6], [rnd() * 0.8 - 0.4, rnd() * 3, rnd() * 0.8 - 0.4], 32); g.add(c); } return g; }
function cushion(hex) { const c = box(2.2, 0.36, 1.6, CLOTH(hex), [0, -1.05, 0], null, 0.16); const g = G(c); for (const [x, z] of [[-1.05, 0.75], [1.05, 0.75], [-1.05, -0.75], [1.05, -0.75]]) g.add(cyl(0.02, 0.07, 0.24, GOLD(), [x, -1.25, z])); return g; }

// ------------------------------------------------------------------ the 50 builders
const B = {
  // ---------------- common
  guard_helm() { const st = STEEL(), gd = GOLD();
    const dome = lathe([[0, 1.12], [0.3, 1.1], [0.55, 0.98], [0.72, 0.72], [0.8, 0.3], [0.8, -0.2], [0.74, -0.62], [0.62, -0.86], [0.6, -0.9]], st);
    const g = G(dome, tor(0.6, 0.035, gd, [0, -0.9, 0], [Math.PI / 2, 0, 0]), tor(0.81, 0.03, gd, [0, 0.3, 0], [Math.PI / 2, 0, 0]));
    g.add(box(0.95, 0.05, 0.1, DARK(), [0, 0.12, 0.78], [0, 0, 0], 0.02), box(0.06, 0.5, 0.1, DARK(), [0, -0.18, 0.79], null, 0.02));
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) g.add(cyl(0.022, 0.022, 0.1, DARK(), [0.22 + j * 0.1, -0.25 - i * 0.1, 0.72], [Math.PI / 2, 0, 0], 12));
    g.add(tor(0.95, 0.06, gd, [0, 0.1, 0], [0, Math.PI / 2, 0], Math.PI)); g.children[g.children.length - 1].rotation.z = 0;
    const crest = G(); for (let i = 0; i < 9; i++) { const a = -0.9 + i * 0.22; crest.add(M(new THREE.ConeGeometry(0.09, 0.7, 12), CLOTH('#a3121e'), [0, 1.15 + Math.cos(a) * 0.25, Math.sin(a) * 0.7], [a, 0, 0])); } g.add(crest);
    ring(14, (a) => g.add(sph(0.03, gd, [Math.sin(a) * 0.77, -0.55, Math.cos(a) * 0.77]))); g.rotation.y = -0.45; return g; },
  iron_shield() { const g = heater(IRON(), BRONZE()), gd = BRONZE();
    g.add(sph(0.24, gd, [0, 0.1, 0.12], [1, 1, 0.5]), box(0.14, 1.9, 0.05, gd, [0, -0.1, 0.1], null, 0.02), box(1.45, 0.14, 0.05, gd, [0, 0.35, 0.1], null, 0.02));
    for (let i = 0; i < 10; i++) { const k = i / 9; g.add(sph(0.035, gd, [-0.72 + k * 1.44, 0.86, 0.12])); } g.rotation.set(0.05, -0.35, 0.08); return g; },
  bronze_dagger() { const br = BRONZE(), g = sword(br, GOLD(), LEATHER(), gem(0xc0141e), 1.5); g.rotation.z = -0.75; g.rotation.y = 0.3; return g; },
  lucky_horseshoe() { const gd = GOLD(), t = tor(0.78, 0.17, gd, null, null, Math.PI * 1.42); t.scale.z = 0.55; t.rotation.z = -Math.PI * 0.21 + Math.PI; const g = G(t);
    for (let i = 0; i < 8; i++) { const a = Math.PI - Math.PI * 0.21 + 0.25 + i * 0.5; g.add(cyl(0.035, 0.035, 0.2, DARK(), [Math.cos(a) * 0.78, Math.sin(a) * 0.78, 0], [Math.PI / 2, 0, 0], 12)); }
    g.add(sparkles(16, 0xffe9a0, [2.4, 2.4, 1])); g.rotation.set(0.15, -0.3, Math.PI); g.add(glow(0xffc040, 3, [0, 0, -0.6], 0.25)); return g; },
  old_lantern() { const br = BRASS(), g = G();
    g.add(lathe([[0, 0.98], [0.08, 0.98], [0.12, 0.9], [0.5, 0.62], [0.52, 0.56], [0, 0.56]], br), lathe([[0, -0.75], [0.52, -0.75], [0.55, -0.68], [0.46, -0.62], [0, -0.62]], br));
    for (const a of [0, 1, 2, 3]) { const x = Math.cos(a * Math.PI / 2 + Math.PI / 4) * 0.44, z = Math.sin(a * Math.PI / 2 + Math.PI / 4) * 0.44; g.add(cyl(0.025, 0.025, 1.2, br, [x, -0.04, z])); }
    g.add(M(new THREE.CylinderGeometry(0.42, 0.42, 1.18, 4, 1, true), GLASS(0xffe2b0), [0, -0.04, 0], [0, Math.PI / 4, 0]), tor(0.22, 0.035, br, [0, 1.15, 0], null), cyl(0.09, 0.1, 0.35, std({ color: 0xf2e6c8, roughness: 0.6 }), [0, -0.45, 0]), flame([0, -0.27, 0], 0.42, 6));
    g.add(glow(0xffa040, 2.6, [0, -0.1, 0], 0.45)); g.rotation.y = 0.3; return g; },
  hunting_bow() { const w = WOOD('#5b331a'), g = G();
    const limb = []; for (let i = 0; i <= 20; i++) { const k = i / 20 * 2 - 1; limb.push([-0.35 + 0.35 * k * k - (Math.abs(k) > 0.85 ? (Math.abs(k) - 0.85) * 0.8 : 0) * -1, k * 1.25, 0]); }
    g.add(tube(limb, 0.045, w), cyl(0.07, 0.07, 0.32, LEATHER('#2e1a10'), [-0.35, 0, 0]), M(new THREE.CylinderGeometry(0.006, 0.006, 2.5, 6), std({ color: 0xeee6d0 }), [0.0, 0, 0]));
    for (const [y, rz] of [[0.15, 0.5], [-0.05, 0.62]]) { const a = G(cyl(0.02, 0.02, 2.2, WOOD('#a0703c')), M(new THREE.ConeGeometry(0.06, 0.2, 4), STEEL(), [0, 1.18, 0]), ...[0, 1, 2].map((i) => M(new THREE.PlaneGeometry(0.1, 0.32), CLOTH('#9b1c1c'), [0, -0.95, 0], [0, i * 2.1, 0]))); a.rotation.z = rz; a.position.y = y; g.add(a); }
    g.rotation.set(0, -0.2, -0.25); return g; },
  brass_key() { const b = BRASS(), g = G(tor(0.36, 0.06, b, [0, 0.8, 0]));
    for (const a of [0, 1, 2, 3]) g.add(tor(0.13, 0.03, b, [Math.cos(a * Math.PI / 2) * 0.16, 0.8 + Math.sin(a * Math.PI / 2) * 0.16, 0]));
    g.add(cyl(0.065, 0.065, 1.7, b, [0, -0.3, 0]), tor(0.09, 0.03, b, [0, 0.38, 0], [Math.PI / 2, 0, 0]), tor(0.09, 0.03, b, [0, -1.0, 0], [Math.PI / 2, 0, 0]), box(0.34, 0.09, 0.08, b, [0.2, -0.95, 0]), box(0.09, 0.2, 0.08, b, [0.33, -1.03, 0]), box(0.26, 0.08, 0.08, b, [0.16, -1.17, 0]), sph(0.05, gem(0x1e7bff), [0, 0.8, 0.03]));
    const tas = G(cyl(0.03, 0.08, 0.45, CLOTH('#9a1022'), [0, -0.3, 0]), sph(0.06, GOLD(), [0, -0.05, 0])); tas.position.set(-0.45, 0.55, 0); tas.rotation.z = -0.3; g.add(tas, sparkles(8, 0xffe6a0, [2, 2.6, 0.6]));
    g.rotation.set(0.1, -0.3, -0.5); return g; },
  compass() { const gd = GOLD(), g = G(cyl(0.9, 0.92, 0.16, gd, [0, 0, 0], [Math.PI / 2, 0, 0], 64), tor(0.9, 0.05, gd, [0, 0, 0.08]), tor(0.9, 0.05, gd, [0, 0, -0.08]));
    const face = canvasTex('rose', 512, 512, (c) => { c.fillStyle = '#efe2c2'; c.fillRect(0, 0, 512, 512); c.translate(256, 256); c.strokeStyle = '#6b4a22'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 230, 0, 7); c.stroke(); c.beginPath(); c.arc(0, 0, 200, 0, 7); c.stroke();
      for (let i = 0; i < 72; i++) { c.save(); c.rotate(i * Math.PI / 36); c.beginPath(); c.moveTo(0, -230); c.lineTo(0, i % 2 ? -215 : -205); c.stroke(); c.restore(); }
      for (let i = 0; i < 8; i++) { c.save(); c.rotate(i * Math.PI / 4); c.fillStyle = i % 2 ? '#b89a62' : '#7a1a1a'; c.beginPath(); c.moveTo(0, i % 2 ? -120 : -185); c.lineTo(22, 0); c.lineTo(-22, 0); c.fill(); c.restore(); }
      c.fillStyle = '#4a2c10'; c.font = 'bold 44px serif'; c.textAlign = 'center'; c.fillText('N', 0, -150); });
    g.add(M(new THREE.CircleGeometry(0.84, 64), std({ map: face, roughness: 0.6, color: 0xb8ab90 }), [0, 0, 0.085]), M(new THREE.SphereGeometry(0.84, 48, 16, 0, Math.PI * 2, 0, 0.5), GLASS(), [0, 0, -0.3], [Math.PI / 2, 0, 0]));
    const nd = G(M(new THREE.ConeGeometry(0.06, 0.62, 4), EMIT(0xd01818, 0.3), [0, 0.31, 0]), M(new THREE.ConeGeometry(0.06, 0.62, 4), SILVER(), [0, -0.31, 0], [Math.PI, 0, 0]), sph(0.05, gd)); nd.position.z = 0.15; nd.rotation.z = -0.5; g.add(nd);
    g.add(tor(0.16, 0.04, gd, [0, 1.02, 0]), sph(0.08, gd, [0, 0.93, 0]));
    const lid = G(cyl(0.9, 0.92, 0.1, gd, null, [Math.PI / 2, 0, 0], 64), M(new THREE.CircleGeometry(0.8, 64), std({ map: createOrnamentTexture(TH, 'rings'), metalness: 0.8, roughness: 0.3, color: 0xffd890 }), [0, 0, 0.055])); lid.position.set(0, 1.85, -0.35); lid.rotation.x = -0.5; g.add(lid);
    g.rotation.set(-0.35, 0.25, 0); g.scale.setScalar(0.95); return g; },
  campfire() { const g = G(), bark = WOOD('#3b2414'), st = STONE('#6f6a62');
    ring(5, (a) => { const l = cyl(0.09, 0.11, 1.3, bark, [Math.cos(a) * 0.32, -0.55, Math.sin(a) * 0.32]); l.rotation.set(Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55); g.add(l); });
    ring(11, (a) => g.add(M(new THREE.DodecahedronGeometry(0.2, 1), st, [Math.cos(a) * 0.95, -1.05, Math.sin(a) * 0.95], [rnd(), rnd(), rnd()], [1, 0.7, 1])));
    g.add(flame([0, -1.0, 0], 2.0, 10), flame([0.22, -1.0, 0.1], 1.3, 0), flame([-0.25, -1.0, -0.05], 1.4, 0), flame([0.05, -1.0, 0.2], 1.1, 0), sparkles(28, 0xffa040, [1.4, 2.4, 0.8], [0, 0.5, 0], 0.08), M(new THREE.CircleGeometry(0.5, 32), EMIT(0xff5a00, 3), [0, -1.0, 0], [-Math.PI / 2, 0, 0])); return g; },
  water_well() { const st = STONE('#8f877a'), w = WOOD('#5a3820'), g = G();
    g.add(lathe([[0.75, -1.1], [0.78, -0.4], [0.86, -0.36], [0.86, -0.28], [0.62, -0.28], [0.62, -1.1]], st, 48), M(new THREE.CircleGeometry(0.62, 48), new THREE.MeshPhysicalMaterial({ color: 0x0a3a5a, roughness: 0.05, clearcoat: 1 }), [0, -0.5, 0], [-Math.PI / 2, 0, 0]));
    g.add(box(0.1, 1.5, 0.1, w, [-0.7, 0.4, 0]), box(0.1, 1.5, 0.1, w, [0.7, 0.4, 0]), cyl(0.06, 0.06, 1.5, w, [0, 0.95, 0], [0, 0, Math.PI / 2]));
    const roof = (s) => box(1.9, 0.06, 0.85, WOOD('#7a2c1a'), [0, 1.45, s * 0.33], [s * 0.75, 0, 0]); g.add(roof(1), roof(-1));
    g.add(tube([[0, 0.92, 0], [0, 0.4, 0.02], [0, -0.05, 0]], 0.015, std({ color: 0xbfa070 })), lathe([[0.16, -0.35], [0.2, -0.05], [0, -0.05]], w, 24, [0, -0.05, 0]), cyl(0.18, 0.15, 0.25, w, [0, -0.2, 0]), tor(0.17, 0.012, IRON(), [0, -0.12, 0], [Math.PI / 2, 0, 0]));
    g.rotation.y = 0.5; return g; },
  village_gate() { const st = STONE('#9a907e'), w = WOOD('#6a4122'), g = G();
    g.add(box(0.45, 2.2, 0.45, st, [-1.0, -0.15, 0]), box(0.45, 2.2, 0.45, st, [1.0, -0.15, 0]), box(0.55, 0.12, 0.55, st, [-1.0, 0.98, 0]), box(0.55, 0.12, 0.55, st, [1.0, 0.98, 0]));
    g.add(tor(1.0, 0.09, w, [0, 0.95, 0], null, Math.PI), box(2.5, 0.14, 0.2, w, [0, 0.95, 0]));
    for (const s of [-1, 1]) { const d = G(); for (let i = 0; i < 5; i++) d.add(box(0.15, 1.75, 0.06, w, [s * (0.1 + i * 0.16), -0.38, 0])); d.add(box(0.8, 0.08, 0.07, IRON(), [s * 0.42, 0.1, 0.03]), box(0.8, 0.08, 0.07, IRON(), [s * 0.42, -0.85, 0.03])); d.position.x = s * 0.68; d.rotation.y = s * -0.9; d.position.x -= s * 0.68; g.add(d); }
    for (const s of [-1, 1]) g.add(flame([s * 1.0, 1.05, 0], 0.32, 3), glow(0xffa040, 1.2, [s * 1.0, 1.2, 0], 0.5));
    g.add(nofit(M(new THREE.PlaneGeometry(1.6, 3), STONE('#7d7466'), [0, -1.24, 1.2], [-Math.PI / 2, 0, 0]))); g.rotation.y = -0.25; return g; },
  stone_bridge() { const st = STONE('#a0937c'), g = G();
    const s = shape([[-1.6, 0], [1.6, 0], [1.6, -1], [0.9, -1], ...Array.from({ length: 17 }, (_, i) => { const a = (i / 16) * Math.PI; return [Math.cos(a) * 0.9, -1 + Math.sin(a) * 0.72]; }), [-0.9, -1], [-1.6, -1]]);
    g.add(extrude(s, 0.8, st, [0, 0, 0], null, 0.02)); for (let i = 0; i < 11; i++) for (const z of [-0.36, 0.36]) g.add(box(0.18, 0.2, 0.1, st, [-1.5 + i * 0.3, 0.6, z]));
    g.add(nofit(M(new THREE.PlaneGeometry(6, 3), new THREE.MeshPhysicalMaterial({ color: 0x1a5a7a, roughness: 0.08, clearcoat: 1, metalness: 0.1 }), [0, -0.98, 0], [-Math.PI / 2, 0, 0])));
    g.add(flame([1.45, 0.72, 0.36], 0.22, 2), flame([-1.45, 0.72, 0.36], 0.22, 2)); g.rotation.set(0.1, -0.55, 0); return g; },
  watchtower() { const st = STONE('#9b927f'), g = G(lathe([[0.62, -1.3], [0.5, 0.6], [0.66, 0.66], [0.66, 0.85], [0, 0.85]], st, 32));
    ring(10, (a, i) => { if (i % 2) g.add(box(0.2, 0.22, 0.2, st, [Math.cos(a) * 0.6, 0.95, Math.sin(a) * 0.6], [0, -a, 0])); });
    g.add(M(new THREE.ConeGeometry(0.72, 0.8, 24), WOOD('#7a2a1a'), [0, 1.48, 0]), cyl(0.015, 0.015, 0.55, IRON(), [0, 2.1, 0]), M(new THREE.PlaneGeometry(0.4, 0.22), CLOTH('#b8141e'), [0.2, 2.25, 0]));
    for (const [y, a] of [[0.25, 0.3], [-0.45, -0.2]]) g.add(box(0.16, 0.3, 0.1, EMIT(0xffa040, 2.2), [Math.sin(a) * 0.55, y, Math.cos(a) * 0.55], [0, a, 0]), glow(0xffa040, 0.7, [Math.sin(a) * 0.62, y, Math.cos(a) * 0.62], 0.5));
    return g; },
  spell_book() { const lt = LEATHER('#4a1730'), gd = GOLD(), g = G(box(1.35, 1.8, 0.36, lt, [0, 0, 0], null, 0.05), box(1.28, 1.72, 0.3, std({ color: 0xe8dcc0, roughness: 0.9 }), [0.05, 0, 0]));
    for (const [x, y] of [[-0.6, 0.83], [0.6, 0.83], [-0.6, -0.83], [0.6, -0.83]]) g.add(box(0.22, 0.22, 0.4, gd, [x, y, 0], null, 0.03));
    g.add(M(new THREE.CircleGeometry(0.42, 6), gd, [0, 0, 0.185]), tor(0.42, 0.03, gd, [0, 0, 0.19]), M(new THREE.OctahedronGeometry(0.2, 0), gem(0x6b2cff, 0.9), [0, 0, 0.24], null, [1, 1.3, 0.6]), box(0.2, 0.5, 0.42, gd, [0.7, 0, 0], null, 0.03));
    const runes = G(); ring(3, (a, i) => runes.add(tor(1.0 + i * 0.18, 0.008, glowMat(0xb48cff, 0.7), null, [Math.PI / 2 + 0.3 * i, a, 0]))); runes.position.y = 0.2; g.add(runes, sparkles(20, 0xc8a8ff, [2.4, 2.6, 1.4]));
    g.rotation.set(0.1, -0.5, 0.06); return g; },
  woodcutter_axe() { const w = WOOD('#6b4526'), g = G(cyl(0.75, 0.82, 0.9, WOOD('#4a2e18'), [0, -0.85, 0], null, 40), M(new THREE.CircleGeometry(0.75, 40), std({ color: 0xc9a070, roughness: 0.8 }), [0, -0.399, 0], [-Math.PI / 2, 0, 0]));
    for (let r = 0.1; r < 0.75; r += 0.12) g.add(M(new THREE.RingGeometry(r, r + 0.012, 48), std({ color: 0x8a6038 }), [0, -0.397, 0], [-Math.PI / 2, 0, 0]));
    const ax = G(cyl(0.06, 0.07, 2.2, w, [0, 0.6, 0]), extrude(shape([[-0.1, 0.25], [0.15, 0.22], [0.55, 0.42], [0.62, 0], [0.55, -0.42], [0.15, -0.22], [-0.1, -0.25]]), 0.1, STEEL(), [0.25, 1.45, 0], null, 0.025));
    ax.rotation.z = 0.5; ax.position.set(-0.2, -0.65, 0); g.add(ax); g.rotation.y = -0.4; return g; },
  smith_hammer() { const ir = IRON(), g = G(extrude(shape([[-1.0, 0.3], [0.6, 0.3], [1.1, 0.12], [0.6, 0.0], [0.35, -0.1], [0.3, -0.5], [0.55, -0.7], [-0.55, -0.7], [-0.35, -0.5], [-0.4, -0.1], [-1.0, 0.1]]), 0.6, ir, [0, -0.6, 0], null, 0.03));
    g.add(box(0.9, 0.08, 0.1, EMIT(0xff5a10, 2.5), [0, -0.22, 0.05], [0, 0.3, 0], 0.04), glow(0xff6a20, 1.4, [0, -0.15, 0.1], 0.55));
    const h = G(box(0.6, 0.26, 0.26, ir, [0, 0, 0], null, 0.05), cyl(0.05, 0.06, 1.4, WOOD('#7a5030'), [0, -0.72, 0])); h.position.set(0.25, 0.55, 0.1); h.rotation.z = 0.9; g.add(h, sparkles(30, 0xffb040, [1.6, 1.4, 1], [0, 0.4, 0], 0.07)); g.rotation.y = -0.35; return g; },
  fishing_boat() { const w = WOOD('#6e4424'), g = G();
    const hull = M(new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), w, [0, -0.55, 0], null, [1.6, 0.6, 0.55]); hull.material.side = THREE.DoubleSide; g.add(hull, box(3.1, 0.06, 1.0, WOOD('#8a5a30'), [0, -0.56, 0], null, 0.02));
    g.add(cyl(0.04, 0.05, 2.4, w, [0, 0.6, 0])); const sail = new THREE.PlaneGeometry(1.3, 1.8, 12, 12), a = sail.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, Math.sin((a.getX(i) / 1.3 + 0.5) * Math.PI) * 0.22); sail.computeVertexNormals(); g.add(M(sail, CLOTH('#efe2c4'), [0.7, 0.75, 0]));
    g.add(nofit(M(new THREE.PlaneGeometry(7, 4), new THREE.MeshPhysicalMaterial({ color: 0x15627e, roughness: 0.1, clearcoat: 1 }), [0, -0.85, 0], [-Math.PI / 2, 0, 0])), flame([-1.2, -0.45, 0], 0.18, 1.5)); g.rotation.y = -0.6; return g; },
  merchant_chest() { const w = WOOD('#5e3a1e'), ir = IRON(), g = G(box(1.8, 0.95, 1.05, w, [0, -0.45, 0], null, 0.04));
    const lid = M(new THREE.CylinderGeometry(0.53, 0.53, 1.8, 32, 1, false, 0, Math.PI), w, [0, 0.03, 0], [0, 0, Math.PI / 2]); lid.rotation.set(0, 0, Math.PI / 2); g.add(lid);
    for (const x of [-0.6, 0, 0.6]) g.add(box(0.1, 0.97, 1.08, ir, [x, -0.45, 0], null, 0.02), M(new THREE.TorusGeometry(0.54, 0.035, 8, 40, Math.PI), ir, [x, 0.03, 0], [0, Math.PI / 2, 0]));
    g.add(box(0.28, 0.34, 0.08, GOLD(), [0, -0.1, 0.55], null, 0.03), cyl(0.04, 0.04, 0.1, DARK(), [0, -0.12, 0.6], [Math.PI / 2, 0, 0], 12), coins(26, 1.6, [0, -0.95, 0.95])); g.rotation.set(0.12, -0.45, 0); return g; },
  war_horn() { const iv = std({ color: 0xb8a582, roughness: 0.5 }), g = G();
    const h = lathe([[0.04, 0], [0.06, 0.4], [0.1, 0.9], [0.16, 1.4], [0.26, 1.9], [0.4, 2.25], [0.42, 2.3], [0.36, 2.3]], iv, 48); bend(h, 1.4); g.add(h);
    for (const y of [0.35, 1.0, 1.7]) { const b = lathe([[0.06 + y * 0.07, y - 0.05], [0.09 + y * 0.075, y], [0.06 + y * 0.07, y + 0.05]], GOLD(), 48); bend(b, 1.4); g.add(b); }
    const st = tube([[0.1, 0.4, 0], [0.9, -0.3, 0.2], [1.5, 0.7, 0]], 0.02, LEATHER('#3a2010')); g.add(st); g.position.x = -0.5; g.rotation.set(0.2, 0.3, -0.6); const o = G(g); return o; },
  treasure_map() { const pp = std({ color: 0xe8d6a8, roughness: 0.9, side: THREE.DoubleSide }), w = WOOD('#5a341a'), g = G();
    const map = canvasTex('map', 512, 384, (c) => { c.fillStyle = '#e7d3a2'; c.fillRect(0, 0, 512, 384); c.fillStyle = 'rgba(120,80,30,.15)'; for (let i = 0; i < 300; i++) c.fillRect(rnd() * 512, rnd() * 384, 3, 3);
      c.strokeStyle = '#7a4a1a'; c.lineWidth = 4; c.beginPath(); for (let a = 0; a <= 6.3; a += 0.2) { const r = 120 + Math.sin(a * 3) * 30 + rnd() * 18; c.lineTo(256 + Math.cos(a) * r * 1.3, 192 + Math.sin(a) * r * 0.9); } c.closePath(); c.fillStyle = '#d9bf84'; c.fill(); c.stroke();
      c.setLineDash([12, 10]); c.strokeStyle = '#8a1a1a'; c.beginPath(); c.moveTo(140, 270); c.bezierCurveTo(200, 120, 300, 300, 360, 150); c.stroke(); c.setLineDash([]); c.lineWidth = 8; c.beginPath(); c.moveTo(345, 135); c.lineTo(375, 165); c.moveTo(375, 135); c.lineTo(345, 165); c.stroke(); });
    const sheet = new THREE.PlaneGeometry(2.2, 1.5, 24, 4), a = sheet.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, Math.sin(a.getX(i) * 2.2) * 0.04);
    sheet.computeVertexNormals(); g.add(M(sheet, std({ map, color: 0xa89a80, roughness: 0.9, side: THREE.DoubleSide })));
    for (const x of [-1.15, 1.15]) g.add(cyl(0.13, 0.13, 1.6, pp, [x, 0, 0.05]), cyl(0.05, 0.05, 1.9, w, [x, 0, 0.05]), sph(0.07, GOLD(), [x, 0.97, 0.05]), sph(0.07, GOLD(), [x, -0.97, 0.05]));
    g.add(coins(8, 0.8, [0.6, -0.95, 0.4])); g.rotation.set(-0.35, -0.2, 0.05); return g; },
  hourglass() { const gl = GLASS(), w = WOOD('#4a2a16'), gd = GOLD(), g = G();
    g.add(lathe([[0.04, 0], [0.2, 0.08], [0.45, 0.35], [0.5, 0.65], [0.42, 0.9], [0.3, 1.0]], gl, 48), lathe([[0.04, 0], [0.2, -0.08], [0.45, -0.35], [0.5, -0.65], [0.42, -0.9], [0.3, -1.0]], gl, 48));
    const sand = std({ color: 0xe8b860, roughness: 0.8, emissive: 0x3a2000, emissiveIntensity: 0.3 }); g.add(lathe([[0, -0.98], [0.4, -0.9], [0.44, -0.7], [0, -0.45]], sand, 48), lathe([[0, 0.05], [0.25, 0.25], [0.38, 0.45], [0, 0.45]], sand, 48), cyl(0.012, 0.012, 0.6, sand, [0, -0.3, 0]));
    for (const y of [1.06, -1.06]) g.add(cyl(0.72, 0.72, 0.12, w, [0, y, 0], null, 48), tor(0.72, 0.03, gd, [0, y, 0], [Math.PI / 2, 0, 0]));
    ring(3, (a) => { const p = tube(Array.from({ length: 9 }, (_, i) => [Math.cos(a) * 0.6 + Math.sin(i) * 0.02, -1 + i * 0.25, Math.sin(a) * 0.6]), 0.04, gd); g.add(p); });
    g.rotation.set(0.12, 0.3, 0); return g; },
  coin_purse() { const lt = LEATHER('#6a3a1c'), g = G(lathe([[0, -0.95], [0.5, -0.9], [0.8, -0.55], [0.85, -0.1], [0.6, 0.35], [0.22, 0.6], [0.18, 0.66], [0.32, 0.95], [0.3, 1.0]], lt, 48));
    g.add(tor(0.21, 0.05, GOLD(), [0, 0.64, 0], [Math.PI / 2, 0, 0]), tube([[0.2, 0.64, 0.05], [0.45, 0.4, 0.3], [0.5, 0.0, 0.42]], 0.025, GOLD()), sph(0.07, GOLD(), [0.5, -0.02, 0.42]), coins(34, 2.2, [0.4, -1.0, 0.55])); g.rotation.y = 0.4; return g; },
  candelabra() { const gd = GOLD(), g = G(lathe([[0, -1.2], [0.55, -1.2], [0.5, -1.1], [0.18, -1.0], [0.08, -0.7], [0.12, -0.6], [0.06, -0.4], [0.06, 0.2], [0, 0.2]], gd));
    for (const s of [-1, 1]) g.add(tube([[0, -0.1, 0], [s * 0.4, -0.15, 0], [s * 0.72, 0.05, 0], [s * 0.75, 0.3, 0]], 0.04, gd));
    for (const x of [-0.75, 0, 0.75]) { const y = x ? 0.3 : 0.45; g.add(lathe([[0, y], [0.16, y + 0.02], [0.12, y + 0.1], [0, y + 0.1]], gd, 32), cyl(0.07, 0.07, 0.6, std({ color: 0xf5ecd8, roughness: 0.55 }), [x, y + 0.4, 0]), flame([x, y + 0.7, 0], 0.34, 2.2)); }
    return g; },
  khanjar() { const sv = metal('#c8ccd2', 0.3), gd = GOLD(), g = G();
    const sh = lathe([[0.02, -0.9], [0.13, -0.6], [0.16, 0], [0.14, 0.5], [0.12, 0.55], [0, 0.55]], sv, 32); bend(sh, 1.8); sh.scale.z = 0.5; g.add(sh);
    for (const y of [-0.2, 0.2, 0.45]) { const b = lathe([[0.15, y - 0.03], [0.18, y], [0.15, y + 0.03]], gd, 32); bend(b, 1.8); b.scale.z = 0.5; g.add(b); }
    g.add(cyl(0.1, 0.12, 0.5, gd, [0, 0.82, 0]), lathe([[0, 1.05], [0.25, 1.12], [0.3, 1.25], [0, 1.3]], sv, 32, [0, 0, 0], null, [1, 1, 0.5]), sph(0.07, gem(0x1c8a3a), [0, 0.78, 0.1]), tube([[-0.2, 0.0, 0], [-0.5, 0.4, 0.2], [-0.4, 0.9, 0.1]], 0.02, CLOTH('#3a1e12')));
    g.rotation.set(0, 0.3, -0.35); return g; },
  dallah() { const b = BRASS(), g = G(lathe([[0, -1.05], [0.62, -1.05], [0.66, -0.98], [0.58, -0.9], [0.66, -0.6], [0.7, -0.35], [0.6, -0.1], [0.34, 0.05], [0.26, 0.2], [0.3, 0.45], [0.34, 0.55], [0.18, 0.62], [0.2, 0.75], [0.08, 0.9], [0.05, 1.05], [0.09, 1.1], [0, 1.18]], b));
    const sp = lathe([[0.11, 0], [0.09, 0.4], [0.06, 0.9], [0.075, 1.0], [0.05, 1.02]], b, 24); bend(sp, -1.1); sp.position.set(0.45, -0.4, 0); sp.rotation.z = -0.1; g.add(sp);
    g.add(tube([[-0.3, 0.38, 0], [-0.75, 0.3, 0], [-0.8, -0.2, 0], [-0.58, -0.55, 0]], 0.04, b), tor(0.6, 0.025, GOLD(), [0, -0.62, 0], [Math.PI / 2, 0, 0]), tor(0.29, 0.02, GOLD(), [0, 0.4, 0], [Math.PI / 2, 0, 0]));
    for (const [x, z] of [[1.05, 0.5], [-0.95, 0.65]]) g.add(lathe([[0, -1.05], [0.14, -1.05], [0.2, -0.85], [0.21, -0.78], [0.19, -0.78], [0.12, -0.98], [0, -0.98]], std({ color: 0xf4efe6, roughness: 0.3 }), 32, [x, 0, z]), cyl(0.15, 0.15, 0.01, std({ color: 0x5a3010 }), [x, -0.83, z]));
    for (let i = 0; i < 6; i++) g.add(sprite(dotTex(), 0xffffff, 0.3 + i * 0.08, [1.2 + Math.sin(i) * 0.06, 0.62 + i * 0.13, 0], 0.12)); g.rotation.y = -0.3; return g; },

  // ---------------- rare
  emperor_crown() { const gd = GOLD(), g = G(cushion('#5a0c2a'));
    const band = lathe([[0.7, -0.55], [0.74, -0.55], [0.76, -0.15], [0.72, -0.15]], gd, 96); g.add(band, tor(0.75, 0.04, gd, [0, -0.55, 0], [Math.PI / 2, 0, 0]), tor(0.75, 0.04, gd, [0, -0.15, 0], [Math.PI / 2, 0, 0]));
    const gc = [0xd41428, 0x1e6bff, 0x18b060]; ring(8, (a, i) => { g.add(M(new THREE.OctahedronGeometry(0.075, 0), gem(gc[i % 3], 0.6), [Math.sin(a) * 0.77, -0.35, Math.cos(a) * 0.77], [0, a, 0], [1, 1.3, 0.6]));
      const pt = M(new THREE.ConeGeometry(0.13, 0.5, 4), gd, [Math.sin(a) * 0.72, 0.1, Math.cos(a) * 0.72]); g.add(pt, sph(0.06, std({ color: 0xfaf4ea, roughness: 0.18, metalness: 0.1 }), [Math.sin(a) * 0.72, 0.38, Math.cos(a) * 0.72])); });
    g.add(sph(0.66, CLOTH('#7a0c22'), [0, -0.2, 0], [1, 0.75, 1]));
    for (const r of [0, Math.PI / 2]) g.add(tor(0.72, 0.035, gd, [0, -0.15, 0], [0, r, 0], Math.PI));
    g.add(sph(0.14, gd, [0, 0.6, 0]), box(0.06, 0.32, 0.06, gd, [0, 0.82, 0]), box(0.22, 0.06, 0.06, gd, [0, 0.86, 0]), sparkles(18, 0xfff0c0, [2.4, 2, 1.6]));
    g.position.y = 0.15; g.rotation.x = 0.12; return g; },
  ruby_scepter() { const gd = GOLD(), g = G(cyl(0.06, 0.07, 2.6, gd, [0, -0.3, 0]));
    for (const y of [-1.4, -0.6, 0.2, 0.75]) g.add(tor(0.085, 0.03, gd, [0, y, 0], [Math.PI / 2, 0, 0]));
    g.add(sph(0.14, gd, [0, -1.65, 0]), lathe([[0.07, 0.95], [0.22, 1.1], [0.18, 1.2], [0, 1.2]], gd, 48));
    ring(5, (a) => { const c = M(new THREE.ConeGeometry(0.03, 0.45, 8), gd, [Math.sin(a) * 0.2, 1.35, Math.cos(a) * 0.2]); c.rotation.set(Math.cos(a) * -0.4, 0, Math.sin(a) * 0.4); g.add(c); });
    g.add(M(new THREE.IcosahedronGeometry(0.3, 0), gem(0xd0102a, 0.9), [0, 1.48, 0], null, [1, 1.25, 1]), glow(0xff2040, 1.8, [0, 1.48, 0], 0.5), sparkles(14, 0xffb0c0, [1.6, 3, 1], [0, 0.6, 0]));
    g.rotation.z = -0.4; g.position.y = -0.1; return g; },
  celestial_sword() { const bl = metal('#cfe6ff', 0.12); bl.emissive = new THREE.Color(0x3d8cff); bl.emissiveIntensity = 0.35; const g = sword(bl, GOLD(), LEATHER('#1a2350'), gem(0x3a9cff, 1), 2.4);
    g.add(box(0.03, 2.1, 0.07, glowMat(0x7fc8ff), [0, 1.2, 0], null, 0.01), glow(0x5ab0ff, 3.2, [0, 1.2, -0.3], 0.35), sparkles(26, 0xbfe0ff, [2.2, 3.6, 1], [0, 0.8, 0], 0.16)); g.rotation.z = 0.45; g.position.y = -0.4; return g; },
  thunder_hammer() { const st = STEEL(), gd = GOLD(), g = G(box(1.3, 0.75, 0.75, st, [0, 0.9, 0], null, 0.1));
    for (const x of [-0.5, 0.5]) g.add(box(0.12, 0.8, 0.8, gd, [x, 0.9, 0], null, 0.04));
    g.add(M(new THREE.CircleGeometry(0.22, 6), EMIT(0x40c8ff, 2.5), [0, 0.9, 0.38]), cyl(0.08, 0.09, 1.9, LEATHER('#2a1a12'), [0, -0.45, 0]), sph(0.13, gd, [0, -1.45, 0]));
    for (let k = 0; k < 4; k++) { const pts = [[0, 0.9, 0]]; let x = 0, y = 0.9; const dx = k % 2 ? 1 : -1, dy = k < 2 ? 1 : -1; for (let i = 0; i < 6; i++) { x += dx * (0.18 + rnd() * 0.12); y += dy * (rnd() * 0.25 - 0.02); pts.push([x, y, (rnd() - 0.5) * 0.4]); } g.add(tube(pts, 0.018, glowMat(0x9ee8ff), 60)); }
    g.add(glow(0x50c8ff, 3.4, [0, 0.9, -0.3], 0.4), sparkles(22, 0xc8f4ff, [2.6, 2.2, 1], [0, 0.8, 0])); g.rotation.set(0.1, -0.4, -0.25); return g; },
  elixir() { const g = G(lathe([[0, -1], [0.42, -0.98], [0.66, -0.7], [0.7, -0.35], [0.55, -0.02], [0.18, 0.2], [0.15, 0.7], [0.2, 0.78], [0.19, 0.82]], GLASS(0xffeefa), 64));
    g.add(lathe([[0, -0.95], [0.4, -0.93], [0.61, -0.7], [0.65, -0.38], [0.5, -0.1], [0, -0.1]], EMIT(0xd02cff, 1.6), 64), cyl(0.15, 0.13, 0.28, WOOD('#8a5a30'), [0, 0.92, 0]), tor(0.5, 0.03, GOLD(), [0, -0.5, 0], [Math.PI / 2, 0, 0]), tor(0.18, 0.025, GOLD(), [0, 0.75, 0], [Math.PI / 2, 0, 0]));
    for (let i = 0; i < 14; i++) g.add(sph(0.02 + rnd() * 0.04, EMIT(0xffa8ff, 2), [(rnd() - 0.5) * 0.8, -0.85 + rnd() * 0.7, (rnd() - 0.5) * 0.5]));
    g.add(glow(0xd040ff, 3, [0, -0.5, 0], 0.5), sparkles(20, 0xffc8ff, [2.2, 2.6, 1.2])); return g; },
  sacred_amulet() { const gd = GOLD(), g = G(cyl(0.75, 0.75, 0.12, gd, [0, -0.15, 0], [Math.PI / 2, 0, 0], 8), tor(0.78, 0.05, gd, [0, -0.15, 0.06], null), tor(0.55, 0.03, gd, [0, -0.15, 0.08], null));
    ring(8, (a) => g.add(sph(0.06, gem(0x2a8cff, 0.6), [Math.cos(a) * 0.66, -0.15 + Math.sin(a) * 0.66, 0.1])));
    g.add(M(new THREE.CylinderGeometry(0.34, 0.42, 0.2, 8), gem(0x0ea860, 0.8), [0, -0.15, 0.14], [Math.PI / 2, 0, 0]), glow(0x40ff9a, 2, [0, -0.15, 0.3], 0.35));
    const ch = []; for (let i = 0; i < 26; i++) { const a = Math.PI * (i / 25); ch.push([Math.cos(a) * 0.75, 0.62 + Math.sin(a) * 0.7, 0]); } ch.forEach((p, i) => g.add(tor(0.05, 0.014, gd, p, [0, i % 2 ? Math.PI / 2 : 0, Math.atan2(p[1] - 0.62, p[0]) + Math.PI / 2])));
    g.add(sparkles(16, 0xd8ffe8, [2.2, 2.6, 1])); g.rotation.set(0, -0.25, 0); return g; },
  golden_lion: { model: 'gifts/lion.glb', fit: 3.0, rot: [0, 0.95, 0], prep(m) { const gd = metal('#e2ac45', 0.28); m.traverse((o) => { if (o.isMesh) { const old = o.material; const mm = gd.clone(); if (old && old.normalMap) mm.normalMap = old.normalMap; o.material = mm; o.castShadow = true; } }); } },
  magic_lamp() { const gd = GOLD(), g = G(lathe([[0, -0.45], [0.4, -0.45], [0.42, -0.4], [0.22, -0.3], [0.6, -0.1], [0.72, 0.1], [0.55, 0.3], [0.25, 0.38], [0.28, 0.5], [0.12, 0.62], [0.1, 0.75], [0, 0.82]], gd, 64, null, null, [1.25, 1, 0.8]));
    const sp = lathe([[0.16, 0], [0.1, 0.5], [0.06, 0.9], [0.08, 0.95], [0.05, 0.97]], gd, 24); bend(sp, -0.9); sp.position.set(0.7, 0.05, 0); sp.rotation.z = -0.35; g.add(sp);
    g.add(tube([[-0.7, 0.25, 0], [-1.05, 0.25, 0], [-1.05, -0.1, 0], [-0.75, -0.18, 0]], 0.045, gd), sph(0.06, gem(0xd0102a), [0, 0.12, 0.58]));
    for (let i = 0; i < 18; i++) { const k = i / 17; g.add(sprite(dotTex(), k < 0.5 ? 0xb46cff : 0x6ac8ff, 0.3 + k * 0.9, [1.35 + Math.sin(k * 6) * 0.25 * k, 0.85 + k * 1.3, Math.cos(k * 6) * 0.2], 0.28 - k * 0.12)); }
    g.add(sparkles(24, 0xe0c8ff, [1.4, 2, 1], [1.4, 1.4, 0])); g.position.set(-0.35, -0.3, 0); g.rotation.y = -0.2; return g; },
  royal_ring() { const gd = GOLD(), g = G(tor(0.62, 0.11, gd, [0, -0.35, 0], [Math.PI / 2 - 0.35, 0, 0]));
    g.add(lathe([[0, -0.2], [0.2, 0.05], [0.25, 0.08], [0, 0.08]], gd, 6, [0, 0.27, 0.2]), M(new THREE.LatheGeometry([V2(0, -0.22), V2(0.33, 0.04), V2(0.33, 0.08), V2(0.2, 0.2), V2(0, 0.2)], 16), gem(0xe8f4ff, 0.4), [0, 0.4, 0.2]));
    ring(6, (a) => g.add(M(new THREE.ConeGeometry(0.03, 0.3, 8), gd, [Math.sin(a) * 0.27, 0.42, 0.2 + Math.cos(a) * 0.27])));
    for (const s of [-1, 1]) g.add(sph(0.07, gem(0x1e6bff, 0.7), [s * 0.35, 0.15, 0.25]));
    g.add(glow(0xbfe6ff, 2, [0, 0.45, 0.25], 0.45), sparkles(20, 0xffffff, [2, 1.8, 1], [0, 0.3, 0], 0.18), cushion('#1a1a5a')); g.rotation.y = 0.2; return g; },
  crystal_rose() { const g = G(), rose = gem(0xd8142e, 0.5); rose.transmission = 0.6;
    for (let i = 0; i < 16; i++) { const a = i * 2.4, k = i / 16, r = 0.12 + k * 0.32; const p = M(new THREE.SphereGeometry(0.3, 24, 12, 0, Math.PI * 0.8, 0, Math.PI * 0.55), rose, [Math.cos(a) * r * 0.35, 0.55 + (1 - k) * 0.12, Math.sin(a) * r * 0.35], [0, -a, 0], [0.7 + k * 0.6, 0.9 + k * 0.3, 0.7 + k * 0.6]); p.material.side = THREE.DoubleSide; g.add(p); }
    const gm = gem(0x18a050, 0.3); g.add(tube([[0, 0.45, 0], [0.04, -0.2, 0], [-0.02, -0.9, 0]], 0.03, gm));
    for (const s of [-1, 1]) { const l = M(new THREE.SphereGeometry(0.18, 20, 10), gm, [s * 0.18, -0.3, 0], [0, 0, s * 0.9], [0.5, 1, 0.12]); g.add(l); }
    g.add(lathe([[0.95, -1.0], [0.95, 0.6], [0.8, 1.1], [0.45, 1.38], [0, 1.45]], GLASS(), 64), cyl(1.05, 1.12, 0.22, WOOD('#3a1e10'), [0, -1.1, 0], null, 64), tor(1.06, 0.035, GOLD(), [0, -1.0, 0], [Math.PI / 2, 0, 0]), glow(0xff3050, 2.4, [0, 0.55, 0], 0.4), sparkles(12, 0xffd0d8, [1.6, 2, 1.4], [0, 0.2, 0])); return g; },
  knight_crest() { const g = heater(metal('#1d3f9a', 0.3), GOLD(), 0.85);
    g.add(box(0.06, 1.7, 0.04, GOLD(), [0, -0.05, 0.11]), box(1.2, 0.06, 0.04, GOLD(), [0, 0.3, 0.11]), M(new THREE.OctahedronGeometry(0.16, 0), gem(0xd01428), [0, 0.3, 0.16]));
    for (const s of [-1, 1]) { const sw = sword(STEEL(), GOLD(), LEATHER(), gem(0xd01428), 1.9); sw.rotation.z = s * 0.75; sw.position.set(0, -0.35, -0.2); g.add(sw); }
    g.add(sparkles(14, 0xfff0c0, [2.6, 2.6, 1])); g.rotation.y = -0.25; return g; },
  royal_treasure() { const w = WOOD('#4a2a14'), gd = GOLD(), g = G(box(1.9, 0.9, 1.1, w, [0, -0.6, 0], null, 0.04));
    for (const x of [-0.65, 0, 0.65]) g.add(box(0.1, 0.92, 1.13, gd, [x, -0.6, 0], null, 0.02));
    const lid = G(M(new THREE.CylinderGeometry(0.55, 0.55, 1.9, 32, 1, false, 0, Math.PI), w, [0, 0, 0], [0, 0, Math.PI / 2])); lid.children[0].rotation.set(Math.PI / 2, Math.PI / 2, 0); lid.position.set(0, -0.15, -0.55); lid.rotation.x = -1.2; g.add(lid);
    g.add(coins(70, 1.5, [0, -0.2, 0]), coins(30, 2.6, [0, -1.05, 0.9]));
    for (const [c, p] of [[0xd0102a, [-0.3, 0.05, 0.1]], [0x1e6bff, [0.35, 0.0, 0.2]], [0x18b060, [0.05, 0.1, -0.1]]]) g.add(M(new THREE.OctahedronGeometry(0.13, 0), gem(c, 0.8), p));
    g.add(glow(0xffc040, 3.2, [0, 0.1, 0], 0.5), sparkles(30, 0xfff0b0, [2.4, 1.6, 1.6], [0, 0.3, 0])); g.rotation.set(0.18, -0.4, 0); return g; },
  dragon_egg() { const tex = canvasTex('scales', 512, 512, (c) => { c.fillStyle = '#2a0e08'; c.fillRect(0, 0, 512, 512); for (let y = 0; y < 18; y++) for (let x = 0; x < 18; x++) { const cx = x * 30 + (y % 2) * 15, cy = y * 30; const q = c.createRadialGradient(cx, cy - 6, 2, cx, cy, 18); q.addColorStop(0, '#d0582a'); q.addColorStop(0.6, '#7a2210'); q.addColorStop(1, '#ffb040'); c.fillStyle = q; c.beginPath(); c.arc(cx, cy, 16, 0, Math.PI); c.fill(); } }, [2, 1]);
    const egg = lathe(Array.from({ length: 25 }, (_, i) => { const k = i / 24, a = k * Math.PI; return [Math.sin(a) * 0.72 * (1 - k * 0.22), -Math.cos(a) * 1.05]; }), new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.35, metalness: 0.3, clearcoat: 0.8, emissive: 0xff5010, emissiveMap: tex, emissiveIntensity: 0.25 }), 64);
    const g = G(egg); ring(9, (a) => g.add(M(new THREE.DodecahedronGeometry(0.28, 1), STONE('#4a4440'), [Math.cos(a) * 0.75, -1.05, Math.sin(a) * 0.75], [rnd(), rnd(), rnd()], [1, 0.6, 1])));
    g.add(flame([0, -1.25, 0.6], 0.5, 4), glow(0xff6a20, 3, [0, -0.3, -0.4], 0.45), sparkles(26, 0xffa040, [2, 2.6, 1.2], [0, 0.3, 0], 0.08)); return g; },
  astrolabe() { const b = BRASS(), gd = GOLD(), g = G();
    for (const [R, rx, ry] of [[1.0, 0, 0], [0.88, Math.PI / 2, 0.4], [0.76, 0.6, 1.2], [1.12, 1.25, 0.2]]) g.add(tor(R, 0.035, R > 1 ? gd : b, null, [rx, ry, 0]));
    g.add(sph(0.38, new THREE.MeshPhysicalMaterial({ color: 0x1a4ab0, roughness: 0.2, clearcoat: 1, emissive: 0x0a2060, emissiveIntensity: 0.6, map: createOrnamentTexture(LUXURY_THEMES.celestial_sapphire, 'rings') })), cyl(0.02, 0.02, 2.6, gd, null, [0, 0, 0.4]));
    g.add(lathe([[0, -1.6], [0.6, -1.6], [0.5, -1.45], [0.12, -1.3], [0.08, -1.0], [0, -1.0]], b), cyl(0.04, 0.04, 0.6, b, [0, -1.0, 0]), sparkles(24, 0xffe8b0, [2.6, 2.6, 2]));
    g.rotation.y = 0.3; g.position.y = 0.15; return g; },
  sun_shield() { const gd = GOLD(), g = G(cyl(1.05, 1.05, 0.12, gd, [0, 0, 0], [Math.PI / 2, 0, 0], 96), tor(1.05, 0.06, metal('#c9832c', 0.25)));
    const st = []; for (let i = 0; i < 32; i++) { const a = (i / 32) * Math.PI * 2, r = i % 2 ? 0.45 : 0.9; st.push([Math.cos(a) * r, Math.sin(a) * r]); } g.add(extrude(shape(st), 0.06, metal('#ffcf6a', 0.18), [0, 0, 0.1], null, 0.015));
    g.add(sph(0.3, gem(0xff7a10, 0.9), [0, 0, 0.18], [1, 1, 0.5]), glow(0xffb030, 4, [0, 0, -0.4], 0.45), sparkles(18, 0xfff0b0, [2.6, 2.6, 1])); g.rotation.set(0.05, -0.35, 0); return g; },

  // the pack the cards come in (shown on the cards page, rendered without a backdrop)
  card_pack() { const foil = new THREE.MeshPhysicalMaterial({ map: createOrnamentTexture(TH, 'diamonds'), metalness: 0.75, roughness: 0.22, clearcoat: 1, iridescence: 0.6, iridescenceIOR: 1.6 }), gd = GOLD(), g = G(box(1.7, 2.4, 0.16, foil, [0, 0, 0], null, 0.06));
    for (const y of [1.13, -1.13]) g.add(box(1.74, 0.14, 0.2, metal('#c9962e', 0.3), [0, y, 0], null, 0.03));
    g.add(box(0.2, 2.42, 0.2, gd, [0, 0, 0], null, 0.03), box(1.72, 0.2, 0.2, gd, [0, 0.15, 0], null, 0.03));
    for (const s of [-1, 1]) g.add(tor(0.22, 0.06, gd, [s * 0.2, 0.34, 0.12], [0, 0, s * 0.6]), M(new THREE.ConeGeometry(0.08, 0.5, 4), gd, [s * 0.18, -0.15, 0.12], [0, 0, s * 0.35 + Math.PI]));
    g.add(sph(0.12, gem(0xd01428, 0.8), [0, 0.15, 0.16]), sparkles(22, 0xfff0c0, [2.4, 3, 1])); g.rotation.set(0.05, -0.35, 0.12); return g; },

  // ---------------- ultra rare
  dark_dragon: { model: 'gifts/dragon.glb', fit: 3.3, rot: [0.15, -0.6, 0], pose: { f1: 0.55, f2: -0.25, tail: 0.15, hp: 0.25, t: 0.6 }, fire: 0xff6a20 },
  ice_dragon: { model: 'gifts/dragon.glb', fit: 3.3, rot: [0.15, 0.6, 0], ice: true, pose: { f1: 0.45, f2: -0.35, tail: -0.2, hp: 0.15, hy: 0.1, t: 1.2 }, frost: 0x9fe8ff },
  flame_dragon: { model: 'gifts/dragon.glb', fit: 3.3, rot: [0.1, -0.2, 0], lava: true, pose: { f1: 0.65, f2: -0.15, tail: 0.25, hp: 0.3, t: 2.1 }, fire: 0xff8a20 },
  star_storm() { const n = 9000, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), c = new THREE.Color();
    for (let i = 0; i < n; i++) { const arm = i % 3, r = Math.pow(rnd(), 1.6) * 1.9, a = arm * 2.094 + r * 2.6 + (rnd() - 0.5) * 0.6; pos.set([Math.cos(a) * r, (rnd() - 0.5) * 0.18 * (2 - r), Math.sin(a) * r], i * 3); c.setHSL(r < 0.4 ? 0.12 : rnd() < 0.5 ? 0.75 : 0.58, 0.85, 0.55 + (1.9 - r) * 0.2); col.set([c.r * 1.6, c.g * 1.6, c.b * 1.6], i * 3); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.034, map: dotTex(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    const g = G(pts, glow(0xfff0c8, 0.7, [0, 0, 0], 0.8), glow(0xffb060, 1.6, [0, 0, 0], 0.3), glow(0x8a4cff, 5, [0, 0, -0.5], 0.4)); g.rotation.set(0.55, 0, 0.35); return g; },
  cosmic_portal() { const st = STONE('#5a5070'), gd = GOLD(), g = G(tor(1.15, 0.16, st), tor(1.15, 0.05, gd, [0, 0, 0.14]), tor(1.31, 0.03, gd));
    ring(12, (a) => g.add(M(new THREE.OctahedronGeometry(0.07, 0), gem(0x8a4cff, 1.2), [Math.cos(a) * 1.15, Math.sin(a) * 1.15, 0.17])));
    const sw = canvasTex('swirl', 512, 512, (c) => { const q = c.createRadialGradient(256, 256, 0, 256, 256, 256); q.addColorStop(0, '#ffffff'); q.addColorStop(0.15, '#7ad8ff'); q.addColorStop(0.5, '#5a1cb0'); q.addColorStop(1, '#0a0420'); c.fillStyle = q; c.fillRect(0, 0, 512, 512); c.translate(256, 256);
      for (let k = 0; k < 7; k++) { c.rotate(0.9); c.strokeStyle = `rgba(${k % 2 ? '170,120,255' : '120,220,255'},.45)`; c.lineWidth = 6; c.beginPath(); for (let a = 0; a < 12; a += 0.1) c.lineTo(Math.cos(a) * a * 20, Math.sin(a) * a * 20); c.stroke(); } });
    g.add(M(new THREE.CircleGeometry(1.0, 64), new THREE.MeshBasicMaterial({ map: sw, toneMapped: false }), [0, 0, -0.02]), glow(0x8a6cff, 4.5, [0, 0, -0.4], 0.5), sparkles(40, 0xc8e8ff, [3, 3, 1.5], [0, 0, 0.3], 0.1));
    g.add(box(2.8, 0.25, 0.9, st, [0, -1.5, 0], null, 0.05)); g.rotation.y = -0.3; g.position.y = 0.2; return g; },
  throne_of_light() { const gd = GOLD(), mb = std({ color: 0xf4efe8, roughness: 0.25, metalness: 0.05 }), vel = CLOTH('#6a0c2e'), g = G();
    g.add(box(2.4, 0.2, 1.6, mb, [0, -1.4, 0.2], null, 0.03), box(2.0, 0.2, 1.3, mb, [0, -1.2, 0.1], null, 0.03), box(1.4, 0.5, 1.0, gd, [0, -0.85, 0], null, 0.05), box(1.3, 0.14, 0.95, vel, [0, -0.54, 0.02], null, 0.06));
    const back = []; for (let i = 0; i <= 20; i++) { const a = (i / 20) * Math.PI; back.push([Math.cos(a) * 0.7, 1.2 + Math.sin(a) * 0.5 + (i === 10 ? 0.3 : 0)]); } g.add(extrude(shape([[0.7, -0.6], ...back, [-0.7, -0.6]]), 0.16, gd, [0, 0.35, -0.45], null, 0.03));
    g.add(extrude(shape([[0.55, -0.5], ...back.map(([x, y]) => [x * 0.78, y * 0.86]), [-0.55, -0.5]]), 0.06, vel, [0, 0.3, -0.33], null, 0.02));
    for (const s of [-1, 1]) g.add(box(0.2, 0.45, 1.0, gd, [s * 0.78, -0.4, 0.05], null, 0.05), sph(0.13, gd, [s * 0.78, -0.12, 0.5]));
    g.add(M(new THREE.OctahedronGeometry(0.2, 0), gem(0x2a8cff, 1.0), [0, 1.65, -0.35]), glow(0xfff4d0, 5.5, [0, 0.6, -0.9], 0.3), sparkles(34, 0xfff8e0, [3, 3.6, 1.6], [0, 0.4, 0])); g.rotation.y = -0.3; return g; },
  eternity_gem() { const g = G(), pts = [V2(0, -1.0), V2(0.98, 0.15), V2(1.0, 0.22), V2(0.62, 0.55), V2(0, 0.55)];
    const m = gem(0x3cc8ff, 0.7); m.flatShading = true; const d = M(new THREE.LatheGeometry(pts, 16), m); g.add(d, tor(1.0, 0.04, GOLD(), [0, 0.2, 0], [Math.PI / 2, 0, 0]));
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; g.add(M(new THREE.PlaneGeometry(0.12, 4.5), glowMat(0x9ae8ff, 0.12), [0, 0, -0.5], [0, 0, a])); }
    g.add(glow(0x7ad8ff, 4.5, [0, 0, -0.5], 0.55), sparkles(30, 0xe0f8ff, [3, 3, 1.5])); g.rotation.set(0.35, 0.3, 0.1); return g; },
  crystal_palace() { const g = G(M(new THREE.DodecahedronGeometry(1.1, 1), STONE('#4a4a62'), [0, -1.45, 0], null, [1.6, 0.5, 1.1]));
    const cols = [0x7ad8ff, 0xb48cff, 0xe0f4ff];
    for (let i = 0; i < 13; i++) { const x = (rnd() - 0.5) * 1.9 * (i ? 1 : 0), z = (rnd() - 0.5) * 0.9 * (i ? 1 : 0), h = i ? 0.6 + rnd() * 1.4 * (1 - Math.abs(x) / 1.2) : 2.4, r = 0.08 + h * 0.08;
      g.add(cyl(r, r, h, gem(cols[i % 3], 0.7), [x, -1.1 + h / 2, z], [0, rnd(), 0], 6), M(new THREE.ConeGeometry(r, r * 2.4, 6), gem(cols[i % 3], 0.9), [x, -1.1 + h + r * 1.2, z])); }
    g.add(glow(0xa0d8ff, 4.5, [0, 0.2, -0.6], 0.5), sparkles(40, 0xe8f8ff, [3, 3.6, 1.6], [0, 0.3, 0])); return g; },
  oracle_orb() { const gd = GOLD(), g = G(sph(0.8, new THREE.MeshPhysicalMaterial({ color: 0xd8c8ff, roughness: 0.02, transmission: 0.95, thickness: 1.2, ior: 1.45, transparent: true })));
    const n = 900, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = i * 0.13, r = 0.05 + (i / n) * 0.62; pos.set([Math.cos(a) * r, (rnd() - 0.5) * 0.25, Math.sin(a) * r], i * 3); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const p = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.04, map: dotTex(), color: 0xc8a0ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); p.rotation.x = 0.5; g.add(p, glow(0xff9af0, 1.2, [0, 0, 0], 0.8));
    ring(4, (a) => { const c = tube([[Math.cos(a) * 0.3, -1.25, Math.sin(a) * 0.3], [Math.cos(a) * 0.55, -0.95, Math.sin(a) * 0.55], [Math.cos(a) * 0.62, -0.55, Math.sin(a) * 0.62], [Math.cos(a) * 0.45, -0.3, Math.sin(a) * 0.45]], 0.045, gd); g.add(c); });
    g.add(lathe([[0, -1.6], [0.7, -1.6], [0.62, -1.45], [0.3, -1.35], [0.32, -1.22], [0, -1.22]], gd), glow(0xa06cff, 4, [0, 0, -0.5], 0.5), sparkles(30, 0xeed8ff, [2.8, 3, 1.4])); g.position.y = 0.2; return g; },
  legend_crest() { const gd = GOLD(), g = G(cyl(0.85, 0.85, 0.16, gd, null, [Math.PI / 2, 0, 0], 96), M(new THREE.CircleGeometry(0.7, 96), std({ map: createOrnamentTexture(TH, 'rings'), metalness: 0.6, roughness: 0.3 }), [0, 0, 0.09]), tor(0.85, 0.05, gd, [0, 0, 0.06]));
    g.add(M(new THREE.OctahedronGeometry(0.32, 0), gem(0x9a3cff, 1.1), [0, 0, 0.3], null, [1, 1.3, 0.55]));
    for (const s of [-1, 1]) { for (let i = 0; i < 9; i++) { const a = -1.3 + i * 0.3; g.add(M(new THREE.SphereGeometry(0.11, 16, 8), metal('#d9b04a', 0.25), [s * Math.cos(a) * 1.05, Math.sin(a) * 1.05, 0], [0, 0, s * (a + 1.2)], [0.45, 1, 0.25])); } const sw = sword(STEEL(), gd, LEATHER(), gem(0xd01428), 1.6); sw.rotation.z = s * 0.7; sw.position.set(0, -0.2, -0.3); g.add(sw); }
    const cr = G(); ring(5, (a) => cr.add(M(new THREE.ConeGeometry(0.08, 0.35, 4), gd, [Math.sin(a) * 0.32, 0.12, Math.cos(a) * 0.32]))); cr.add(cyl(0.34, 0.36, 0.16, gd, null, null, 48)); cr.position.y = 1.15; g.add(cr, glow(0xc080ff, 5, [0, 0.2, -0.6], 0.5), sparkles(30, 0xfff0d0, [3, 3.4, 1.5]));
    g.position.y = -0.1; return g; },
};

// ------------------------------------------------------------------ the scene each card is shot in
// bg: [centre, edge] colours of the backdrop; ray / mote: light colours; ground: a soft pool of light under the subject
export const SCENES = { common: { bg: ['#6a4a2a', '#140c06'], ray: 0xffd8a0, mote: 0xffe0b0, key: 0xfff0dc },
  rare: { bg: ['#5a2a7a', '#0c0418'], ray: 0xffe0a0, mote: 0xffe6b0, key: 0xfff4e0 },
  ultra: { bg: ['#2a3a9a', '#04020e'], ray: 0xc8b0ff, mote: 0xd8e8ff, key: 0xf0f0ff } };

export function backdrop(sc, look) {
  const grad = canvasTex('bg' + look.bg.join(), 512, 640, (c) => { const q = c.createRadialGradient(256, 260, 10, 256, 300, 420); q.addColorStop(0, look.bg[0]); q.addColorStop(1, look.bg[1]); c.fillStyle = q; c.fillRect(0, 0, 512, 640);
    const v = c.createRadialGradient(256, 300, 150, 256, 320, 420); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.65)'); c.fillStyle = v; c.fillRect(0, 0, 512, 640);
    for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(255,255,255,${rnd() * 0.5})`; const s = rnd() * 1.8; c.fillRect(rnd() * 512, rnd() * 640, s, s); } });
  const g = G(M(new THREE.PlaneGeometry(14, 17.5), new THREE.MeshBasicMaterial({ map: grad, toneMapped: false }), [0, 0.3, -5]));
  for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.2 + (rnd() - 0.5) * 0.08; const r = M(new THREE.PlaneGeometry(1.2 + rnd() * 1.2, 14), new THREE.MeshBasicMaterial({ map: canvasTex('ray', 64, 256, (c) => { const q = c.createLinearGradient(0, 0, 0, 256); q.addColorStop(0, 'rgba(255,255,255,.9)'); q.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = q; c.fillRect(0, 0, 64, 256); const h = c.createLinearGradient(0, 0, 64, 0); h.addColorStop(0, 'rgba(0,0,0,1)'); h.addColorStop(0.5, 'rgba(0,0,0,0)'); h.addColorStop(1, 'rgba(0,0,0,1)'); c.globalCompositeOperation = 'destination-out'; c.fillStyle = h; c.fillRect(0, 0, 64, 256); }), color: new THREE.Color(look.ray), transparent: true, opacity: 0.035 + rnd() * 0.04, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), [Math.sin(a) * 7, 6.5 - Math.cos(a) * 7 + 7, -3.5], [0, 0, a]); g.add(r); }
  g.add(sparkles(70, look.mote, [7, 9, 3], [0, 0.4, -1.5], 0.06));
  const pool = M(new THREE.CircleGeometry(2.2, 64), new THREE.MeshBasicMaterial({ map: dotTex(), color: new THREE.Color(look.ray).multiplyScalar(0.22), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), [0, -1.55, 0], [-Math.PI / 2, 0, 0]); g.add(pool);
  sc.add(g);
}

export const cardArtBuilders = B;
for (const id of Object.keys(B)) if (typeof B[id] === 'function') registerAsset('card_' + id, () => { seed = 7 + id.length * 131; return B[id](); });
