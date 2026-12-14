// 3D icons: every line icon (I) and every game picture (GAME_ART) is rebuilt as a real 3D object from its own SVG
// (strokes become rounded gold rods, filled shapes become extruded enamel / gold plates), lit with the
// LuxuryDesignEngine scene and rendered once to an image. The images are cached on the phone, so later starts are
// instant. Until they are ready (or if WebGL is missing) the flat SVG inside each icon stays visible.
import * as THREE from 'three';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LUXURY_THEMES, initLuxuryScene, createMetalMaterial } from './LuxuryDesignEngine.js';
import { RAW_I, RAW_GA } from './icons.js';
import { RAW_RANK } from './rank.js';

const TH = LUXURY_THEMES.royal_gold_purple;
const VER = 'ic3d_v4';
const ICON_PX = 112, ART_PX = 200;

// materials: engine metal with small local tweaks (same idea as gold() / gem() in gift3d.js)
const FINISH = {
  gold: () => { const m = createMetalMaterial(TH, '#ffc94a'); m.emissive = new THREE.Color(0x4a2a00); m.emissiveIntensity = 0.32; m.envMapIntensity = 1.6; return m; },
  pearl: () => { const m = createMetalMaterial(TH, '#f3eefc'); m.metalness = 0.75; m.roughness = 0.2; m.emissive = new THREE.Color(0x2a2040); m.emissiveIntensity = 0.25; m.envMapIntensity = 1.5; return m; },
};
// a coloured enamel plate (game pictures): engine metal, less metallic, full clear coat
function enamel(hex, op = 1) {
  const c = new THREE.Color(hex); const white = c.r + c.g + c.b > 2.6;
  const m = createMetalMaterial(TH, hex);
  m.metalness = white ? 0.55 : 0.25; m.roughness = 0.24; m.clearcoat = 1; m.clearcoatRoughness = 0.06; m.envMapIntensity = 1.3;
  if (op < 0.99) { m.transparent = true; m.opacity = op; }
  return m;
}
const isCur = (v) => !v || /currentcolor/i.test(v);

// stroke path -> chain of capsules (round caps and joins, like stroke-linecap="round")
function strokeGeo(pts, r) {
  const parts = []; const up = new THREE.Vector3(0, 1, 0);
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i]; const d = new THREE.Vector3().subVectors(b, a); const L = d.length();
    if (L < 1e-4) continue;
    const g = new THREE.CapsuleGeometry(r, L, 3, 10);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d.normalize()));
    g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    parts.push(g.index ? g.toNonIndexed() : g);
  }
  if (!parts.length) return null;
  const m = mergeGeometries(parts); parts.forEach((g) => g.dispose()); return m;
}

// SVG text -> a flat label on a little plate (only a few game pictures have one letter)
function textMesh(el, z) {
  const fs = +el.getAttribute('font-size') || 12; const s = el.textContent || '';
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d');
  x.fillStyle = el.getAttribute('fill') || '#000'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = `900 ${Math.round(96 * Math.min(1, 2.2 / Math.max(1, s.length)))}px Cairo,Tahoma,sans-serif`; x.fillText(s, 64, 70);
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
  const p = new THREE.Mesh(new THREE.PlaneGeometry(fs * 1.25, fs * 1.25), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false }));
  const ax = +el.getAttribute('x') || 0, ay = +el.getAttribute('y') || 0;
  p.position.set(ax, ay - fs * 0.36, z); p.rotation.x = Math.PI; // the group is flipped (SVG y goes down)
  return p;
}

// build one SVG as a 3D group. kind 'icon': everything in the finish material; 'art': enamel colours
function build(svg, kind, finish) {
  const root = new THREE.Group(); const flip = new THREE.Group(); flip.rotation.x = Math.PI; root.add(flip);
  const data = new SVGLoader().parse(svg);
  const metal = FINISH[finish] ? FINISH[finish]() : FINISH.gold();
  const LAYER = kind === 'icon' ? 0 : 1.15; let layer = 0;
  for (const p of data.paths) {
    const st = p.userData.style || {}; const op = (st.opacity ?? 1) * 1;
    const fill = st.fill, stroke = st.stroke;
    const z = -layer * LAYER; // before the flip: negative z ends up toward the camera
    if (fill && fill !== 'none' && fill !== 'transparent') {
      const shapes = SVGLoader.createShapes(p);
      if (shapes.length) {
        const depth = kind === 'icon' ? 1.6 : 2.2;
        const g = new THREE.ExtrudeGeometry(shapes, { depth, bevelEnabled: true, bevelThickness: 0.45, bevelSize: 0.4, bevelSegments: 3, curveSegments: 18 });
        g.translate(0, 0, z - 0.45);
        const mat = kind === 'icon' || isCur(fill) ? metal : enamel(fill, (st.fillOpacity ?? 1) * op);
        flip.add(new THREE.Mesh(g, mat));
      }
      layer++;
    }
    if (stroke && stroke !== 'none' && stroke !== 'transparent') {
      const w = (st.strokeWidth || 1) * (kind === 'icon' ? 1.08 : 1.15);
      const zz = z - (fill && fill !== 'none' ? LAYER * 0.6 : 0);
      const mat = kind === 'icon' || isCur(stroke) ? metal : enamel(stroke, (st.strokeOpacity ?? 1) * op);
      for (const sp of p.subPaths) {
        const pts = sp.getPoints(kind === 'icon' ? 14 : 18).map((v) => new THREE.Vector3(v.x, v.y, zz));
        if (pts.length > 2 && sp.autoClose) pts.push(pts[0].clone());
        // closed shapes (circles, rects) that SVGLoader returns as one subpath: close them when the ends nearly meet
        if (pts.length > 2 && pts[0].distanceTo(pts[pts.length - 1]) < 0.6) pts[pts.length - 1].copy(pts[0]);
        const sh = p.userData.node && /^(rect|circle|ellipse|polygon)$/i.test(p.userData.node.nodeName) && pts.length > 2;
        if (sh && pts[0].distanceTo(pts[pts.length - 1]) > 1e-3) pts.push(pts[0].clone());
        const g = strokeGeo(pts, w / 2); if (g) flip.add(new THREE.Mesh(g, mat));
      }
      if (!(fill && fill !== 'none')) layer += kind === 'icon' ? 0 : 0.5;
    }
  }
  if (kind === 'art') {
    const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
    doc.querySelectorAll('text').forEach((el) => flip.add(textMesh(el, -layer * LAYER - 0.2)));
  }
  return root;
}

let R = null, SC = null, CAM = null;
function setup() {
  const c = document.createElement('canvas');
  R = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true, preserveDrawingBuffer: true });
  R.outputColorSpace = THREE.SRGBColorSpace; R.setClearColor(0x000000, 0);
  SC = new THREE.Scene(); const L = initLuxuryScene(R, SC, TH); R.shadowMap.enabled = false;
  L.keyLight.color.lerp(new THREE.Color(0xffffff), 0.5); L.keyLight.intensity = 2.6;
  const fill = new THREE.DirectionalLight(0xfff1d6, 1.1); fill.position.set(-3, -1, 6); SC.add(fill);
  CAM = new THREE.PerspectiveCamera(24, 1, 0.1, 2000);
}
function shot(obj, px, tilt) {
  R.setSize(px, px, false);
  obj.rotation.set(tilt[0], tilt[1], 0); obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj); const ctr = box.getCenter(new THREE.Vector3()); const sz = box.getSize(new THREE.Vector3());
  obj.position.sub(ctr); obj.updateMatrixWorld(true);
  const half = Math.max(sz.x, sz.y) / 2 * 1.06; const dist = half / Math.tan(THREE.MathUtils.degToRad(CAM.fov / 2)) + sz.z;
  CAM.position.set(0, 0, dist); CAM.near = dist / 50; CAM.far = dist * 4; CAM.lookAt(0, 0, 0); CAM.updateProjectionMatrix();
  SC.add(obj); R.render(SC, CAM); SC.remove(obj);
  let url = R.domElement.toDataURL('image/webp', 0.92); if (!/^data:image\/webp/.test(url)) url = R.domElement.toDataURL('image/png');
  obj.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.map) o.material.map.dispose(); });
  return url;
}

// the jobs: key -> [svg, kind, finish, px, tilt]
function jobs() {
  const J = {};
  for (const k in RAW_I) {
    J['i-' + k] = [RAW_I[k], 'icon', 'gold', ICON_PX, [0.32, -0.38]];
    J['p-' + k] = [RAW_I[k], 'icon', 'pearl', ICON_PX, [0.32, -0.38]];
  }
  for (const k in RAW_RANK) J['g-' + k] = [RAW_RANK[k], 'art', '', 160, [0.3, -0.35]];
  for (const k in RAW_GA) {
    J['g-' + k] = [RAW_GA[k], 'art', '', ART_PX, [0.42, -0.42]];
    if (k === 'words') J['g-words_en'] = [RAW_GA[k].replace('>ح<', '>A<'), 'art', '', ART_PX, [0.42, -0.42]];
  }
  return J;
}

function css(map) {
  let s = '';
  for (const key in map) {
    const [t, ...rest] = key.split('-'); const k = rest.join('-'); const u = `url(${map[key]})`;
    if (t === 'i') s += `.ic3d .i3d[data-ic="${k}"]{background-image:${u}}`;
    else if (t === 'p') s += `.ic3d :is(.btn-gold,.pc-cam,.on-gold) .i3d[data-ic="${k}"]{background-image:${u}}`;
    else s += `.ic3d .ga3d[data-ga="${k}"]{background-image:${u}}`;
  }
  let el = document.getElementById('ic3d-css'); if (!el) { el = document.createElement('style'); el.id = 'ic3d-css'; document.head.appendChild(el); }
  el.textContent = s; document.documentElement.classList.add('ic3d');
}

// render everything (in small slices so the screen never freezes), cache it, then switch the icons to 3D
export function startIcons3D() {
  if (typeof document === 'undefined') return;
  let cache = null;
  try { cache = JSON.parse(localStorage.getItem(VER) || 'null'); } catch (e) { cache = null; }
  const J = jobs();
  if (cache && Object.keys(J).every((k) => cache[k])) { css(cache); return; }
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith('ic3d_') && k !== VER) localStorage.removeItem(k); } } catch (e) { /* ignore */ }
  const out = {}; const keys = Object.keys(J); let i = 0;
  try { setup(); } catch (e) { return; }
  const step = () => {
    const t0 = performance.now();
    try {
      while (i < keys.length && performance.now() - t0 < 24) { const [svg, kind, fin, px, tilt] = J[keys[i]]; out[keys[i]] = shot(build(svg, kind, fin), px, tilt); i++; }
    } catch (e) { i = keys.length + 1; }
    if (i < keys.length) { setTimeout(step, 16); return; }
    try { R.dispose(); R.forceContextLoss(); } catch (e) { /* ignore */ }
    if (i > keys.length) return; // failed: keep the flat icons
    css(out);
    try { localStorage.setItem(VER, JSON.stringify(out)); } catch (e) { /* storage full: render again next start */ }
  };
  setTimeout(step, 400);
}
