// Models made by others, packed by scripts/props (assets/props/props.json, each a base64 .glb):
// cars (textured traffic cars; police car and taxi: Quaternius, CC0), guns (low-poly weapons pack),
// a dog with its animations, an ammo box and a first-aid kit.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

let PROPS = null;
export const hasProps = (k) => !!(PROPS && PROPS[k]);
const b64buf = (s) => { const r = atob(s), u = new Uint8Array(r.length); for (let i = 0; i < r.length; i++) u[i] = r.charCodeAt(i); return u.buffer; };

export async function loadProps(url = 'props/props.json') {
  try {
    const j = await fetch(url).then((r) => { if (!r.ok) throw new Error('props ' + r.status); return r.json(); });
    const L = new GLTFLoader(), out = {};
    await Promise.all(Object.entries(j).map(async ([k, v]) => {
      const g = await L.parseAsync(b64buf(v.b64), '');
      g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; const ms = Array.isArray(o.material) ? o.material : [o.material]; for (const m of ms) { m.roughness = 0.55; if (m.map) m.map.anisotropy = 4; } } });
      out[k] = { scene: g.scene, anims: g.animations, size: v.size };
    }));
    PROPS = out;
    return true;
  } catch (e) { console.warn('props not loaded', e); PROPS = null; return false; }
}
export const propSize = (k) => PROPS[k].size;
// a copy that shares geometry; materials shared too unless tinted
export function propModel(k, skinned = false) { return skinned ? SkeletonUtils.clone(PROPS[k].scene) : PROPS[k].scene.clone(true); }
export const propAnims = (k) => PROPS[k].anims;

// ---- cars: a body tinted to the wanted colour (white/grey cars only), wheels that turn
const TINTABLE = { car3: 1, car4: 1, car5: 1 };
const tints = new Map();
function tinted(m, color) {
  const k = m.uuid + color;
  if (!tints.has(k)) { const n = m.clone(); n.color = new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.18); tints.set(k, n); }
  return tints.get(k);
}
export function carProp(k, color) {
  const g = propModel(k), wheels = [];
  g.traverse((o) => {
    if (!o.isMesh) return;
    if (/^wheel_/.test(o.name)) { o.rotation.order = 'YZX'; wheels.push(o); }
    if (color && TINTABLE[k] && !/mirror|glass/i.test(o.material.name || '')) o.material = Array.isArray(o.material) ? o.material.map((m) => tinted(m, color)) : tinted(o.material, color);
  });
  const sz = PROPS[k].size;
  return { g, wheels, front: wheels.filter((w) => w.position.x > 0), r: Math.max(0.3, Math.min(...wheels.map((w) => w.position.y)) || 0.35), L: sz[0], H: sz[1], W: sz[2] };
}
