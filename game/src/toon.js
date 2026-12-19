// The game now uses a realistic look (REAL = true): lit materials keep their physical shading and nothing gets an ink outline.
// With REAL = false it goes back to the old cartoon look: flat banded (cel) shading and a dark ink outline around people and cars.
export const REAL = true;
import * as THREE from 'three';

// 3-tone ramp: shadow / mid / light
export const ramp = (() => {
  const d = new Uint8Array([90, 90, 90, 255, 175, 175, 175, 255, 255, 255, 255, 255]);
  const t = new THREE.DataTexture(d, 3, 1, THREE.RGBAFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
  return t;
})();

const cache = new Map();
const keep = (m) => (m.metalness > 0.7 && m.roughness < 0.15) || m.transmission > 0; // glass and water keep their shine
function toonMat(m) {
  if (cache.has(m)) return cache.get(m);
  let out = m;
  if ((m.isMeshStandardMaterial || m.isMeshPhysicalMaterial) && !keep(m)) {
    out = new THREE.MeshToonMaterial({
      color: m.color.clone(), map: m.map, vertexColors: m.vertexColors, gradientMap: ramp,
      emissive: m.emissive.clone(), emissiveMap: m.emissiveMap, emissiveIntensity: m.emissiveIntensity,
      transparent: m.transparent, opacity: m.opacity, side: m.side, alphaTest: m.alphaTest, normalMap: m.normalMap,
      depthWrite: m.depthWrite, polygonOffset: m.polygonOffset, polygonOffsetFactor: m.polygonOffsetFactor, polygonOffsetUnits: m.polygonOffsetUnits,
    });
    // car paint: a touch brighter so the colours pop
    if (m.isMeshPhysicalMaterial && m.clearcoat > 0) out.color.multiplyScalar(1.12);
  }
  cache.set(m, out);
  return out;
}

// ink outline: the back faces pushed out along the normals, drawn flat dark
const inkCache = {};
function inkMat(w) {
  if (inkCache[w]) return inkCache[w];
  const m = new THREE.MeshBasicMaterial({ color: 0x15121f, side: THREE.BackSide });
  m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed += normal * ' + w.toFixed(4) + ';'); };
  m.customProgramCacheKey = () => 'ink' + w;
  inkCache[w] = m;
  return m;
}
export function addInk(o, w) {
  let ink;
  if (o.isSkinnedMesh) { ink = new THREE.SkinnedMesh(o.geometry, inkMat(w)); ink.bind(o.skeleton, o.bindMatrix); }
  else ink = new THREE.Mesh(o.geometry, inkMat(w));
  ink.position.copy(o.position); ink.quaternion.copy(o.quaternion); ink.scale.copy(o.scale);
  ink.castShadow = false; ink.receiveShadow = false; ink.frustumCulled = o.frustumCulled;
  ink.userData.toon = true; ink.userData.ink = true;
  o.userData.inkMesh = ink;
  o.parent.add(ink);
}

export function toonify(root) {
  if (REAL) return;
  const todo = [];
  root.traverse((o) => { if (o.isMesh && !o.userData.toon) todo.push(o); });
  for (const o of todo) {
    o.userData.toon = true;
    const m = o.material;
    if (Array.isArray(m) || !m) continue;
    const carPaint = m.isMeshPhysicalMaterial && m.clearcoat > 0;
    o.material = toonMat(m);
    if (o.isSkinnedMesh) addInk(o, 0.014);
    else if (carPaint && !o.isInstancedMesh) addInk(o, 0.035);
  }
}
// keep the outline visible only while its owner is
export function syncInk(root) {
  root.traverse((o) => { const k = o.userData.inkMesh; if (k) k.visible = o.visible; });
}
