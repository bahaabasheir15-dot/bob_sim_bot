// People made of Quaternius "Universal Base Characters" with the "Universal Animation Library" (both CC0).
// assets/chars/chars.json holds the two bodies and the hair styles (base64 .glb) and compact animation clips.
// The bodies come without clothes: a region map (made here from the skin weights) lets one toon shader
// paint shirt, sleeves, trousers, shoes and skin in each person's own colours.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { ramp, REAL } from './toon.js';

let PACK = null;
export const hasChars = () => !!PACK;

const b64buf = (s) => { const r = atob(s), u = new Uint8Array(r.length); for (let i = 0; i < r.length; i++) u[i] = r.charCodeAt(i); return u.buffer; };
const b64arr = (s, T) => new T(b64buf(s));

export async function loadChars(url = 'chars/chars.json') {
  try {
    const j = await fetch(url).then((r) => { if (!r.ok) throw new Error('chars ' + r.status); return r.json(); });
    const L = new GLTFLoader();
    const parse = (s) => L.parseAsync(b64buf(s), '');
    const [m, f, h] = await Promise.all([parse(j.body_m), parse(j.body_f), parse(j.hair)]);
    PACK = { bodies: { m: prepBody(m.scene), f: prepBody(f.scene) }, hair: {} };
    h.scene.traverse((o) => { if (o.isMesh) PACK.hair[o.name.replace(/_\d+$/, '')] = o; });
    // clips per body: the hip motion is scaled to the body's own hip height (the clips were made on a 0.917 m mannequin)
    for (const B of Object.values(PACK.bodies)) {
      B.clips = {};
      const k = B.pelvisZ / 0.917;
      for (const [name, c] of Object.entries(j.anims)) {
        const tracks = c.t.map(([bone, kind, vals, frames]) => {
          const t = Array.from(b64arr(frames, Uint16Array), (f) => f / 30);
          const v = b64arr(vals, Int16Array);
          if (kind === 'q') return new THREE.QuaternionKeyframeTrack(bone + '.quaternion', t, Array.from(v, (x) => x / 32767));
          return new THREE.VectorKeyframeTrack(bone + '.position', t, Array.from(v, (x) => (x / 1000) * k));
        });
        B.clips[name] = new THREE.AnimationClip(name, c.d, tracks);
      }
    }
    return true;
  } catch (e) {
    console.warn('characters not loaded, simple people instead', e);
    PACK = null;
    return false;
  }
}

// ---------------------------------------------------------------- body template + region map
// regions: 0 skin, 1 chest/back, 2 upper arm, 3 forearm, 4 hips/thighs, 5 shins, 6 feet
const REGION = (n) => /^spine|^clavicle/.test(n) ? 1 : /^upperarm/.test(n) ? 2 : /^lowerarm/.test(n) ? 3 : /^pelvis|^thigh/.test(n) ? 4 : /^calf/.test(n) ? 5 : /^foot|^ball/.test(n) ? 6 : 0;
function prepBody(scene) {
  let skin = null; const extra = [];
  scene.traverse((o) => { if (o.isSkinnedMesh) { if (!skin || o.geometry.index.count > skin.geometry.index.count) { if (skin) extra.push(skin); skin = o; } else extra.push(o); } });
  const bones = skin.skeleton.bones, reg = bones.map((b) => REGION(b.name));
  const g = skin.geometry, uv = g.attributes.uv, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, idx = g.index.array;
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d'); x.fillStyle = 'rgb(0,0,0)'; x.fillRect(0, 0, S, S);
  const vr = new Uint8Array(uv.count);
  for (let i = 0; i < uv.count; i++) { let best = 0, w = -1; for (let k = 0; k < 4; k++) { const ww = sw.getComponent(i, k); if (ww > w) { w = ww; best = si.getComponent(i, k); } } vr[i] = reg[best]; }
  // a triangle takes the region most of its corners have; drawn with a thick edge so seams stay covered
  const order = [0, 6, 5, 4, 3, 2, 1];
  for (const r of order) {
    const col = `rgb(${r * 36},${r * 36},${r * 36})`; x.fillStyle = x.strokeStyle = col; x.lineWidth = 2.5; x.lineJoin = 'round';
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t], b = idx[t + 1], d = idx[t + 2];
      const rr = vr[a] === vr[b] || vr[a] === vr[d] ? vr[a] : vr[b] === vr[d] ? vr[b] : vr[a];
      if (rr !== r) continue;
      x.beginPath(); x.moveTo(uv.getX(a) * S, uv.getY(a) * S); x.lineTo(uv.getX(b) * S, uv.getY(b) * S); x.lineTo(uv.getX(d) * S, uv.getY(d) * S); x.closePath(); x.fill(); x.stroke();
    }
  }
  const rgn = new THREE.CanvasTexture(c); rgn.flipY = false; rgn.minFilter = rgn.magFilter = THREE.NearestFilter; rgn.generateMipmaps = false;
  // where the pelvis rests, to scale the clips' hip motion to this body
  let pelvis = null; scene.traverse((o) => { if (o.isBone && o.name === 'pelvis') pelvis = o; });
  // average colour of the bare skin in the texture: skin tones are set relative to it
  const img = skin.material.map.image, cc = document.createElement('canvas'); cc.width = cc.height = 64;
  const gx = cc.getContext('2d', { willReadFrequently: true }); gx.drawImage(img, 0, 0, 64, 64);
  const px = gx.getImageData(0, 0, 64, 64).data, rp = x.getImageData(0, 0, S, S).data;
  let sr = 0, sg = 0, sb = 0, n = 0;
  for (let yy = 0; yy < 64; yy++) for (let xx = 0; xx < 64; xx++) {
    if (rp[((yy * 4) * S + xx * 4) * 4] !== 0) continue;
    const i = (yy * 64 + xx) * 4; sr += px[i]; sg += px[i + 1]; sb += px[i + 2]; n++;
  }
  const skinRef = new THREE.Color().setRGB(sr / n / 255, sg / n / 255, sb / n / 255, THREE.SRGBColorSpace);
  return { scene, skinName: skin.name, extraNames: extra.map((e) => e.name), map: skin.material.map, rgn, skinRef, pelvisZ: pelvis ? pelvis.position.z : 0.95 };
}

// ---------------------------------------------------------------- materials
const BODY_KEY = 'charbody2';
function bodyMat(T, o) {
  const m = REAL ? new THREE.MeshStandardMaterial({ map: T.map, roughness: 0.8, metalness: 0 }) : new THREE.MeshToonMaterial({ map: T.map, gradientMap: ramp });
  const U = {
    rgnMap: { value: T.rgn }, skinRef: { value: T.skinRef }, cShirt: { value: new THREE.Color(o.shirt || '#3d6fb0') }, cPants: { value: new THREE.Color(o.pants || '#2b2b33') },
    cShoes: { value: new THREE.Color(o.shoes || '#222') }, cSkin: { value: new THREE.Color(o.skin || '#c99673') },
    jeans: { value: o.jeans ? 1 : 0 }, leather: { value: o.leatherTop ? 1 : 0 },
    sleeves: { value: o.sleeves ? 1 : 0 }, longPants: { value: o.shorts ? 0 : 1 }, robe: { value: o.robe ? 1 : 0 },
  };
  m.userData.U = U;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform sampler2D rgnMap; uniform vec3 skinRef, cShirt, cPants, cShoes, cSkin; uniform float sleeves, longPants, robe, jeans, leather;
float hsh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnz(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hsh(i), hsh(i + vec2(1, 0)), f.x), mix(hsh(i + vec2(0, 1)), hsh(i + 1.0), f.x), f.y); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        float rid = floor(texture2D(rgnMap, vMapUv).r * 255.0 / 36.0 + 0.5);
        float lum = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)), ref = dot(skinRef, vec3(0.3, 0.59, 0.11));
        float sh = clamp(1.0 + (lum - ref) * 0.8, 0.75, 1.15);
        bool shirt = rid > 0.5 && rid < 2.5 || (rid > 2.5 && rid < 3.5 && sleeves > 0.5) || (robe > 0.5 && rid > 3.5 && rid < 5.5);
        if (shirt) diffuseColor.rgb = cShirt * sh;
        else if ((rid > 3.5 && rid < 4.5) || (rid > 4.5 && rid < 5.5 && longPants > 0.5)) diffuseColor.rgb = cPants * sh;
        else if (rid > 5.5) diffuseColor.rgb = cShoes * sh;
        else diffuseColor.rgb = min(diffuseColor.rgb / max(skinRef, vec3(0.02)) * cSkin, vec3(1.0));
        // cloth: a fine weave, soft folds and a little wear, so the clothes read as fabric and not flat paint
        float cloth = rid > 0.5 ? 1.0 : 0.0;
        if (cloth > 0.5) {
          vec2 fu = vMapUv * 1400.0;
          float weave = sin(fu.x) * sin(fu.y);
          bool isPants = !shirt && rid > 3.5 && rid < 5.5;
          float twill = sin((fu.x + fu.y) * 0.7);
          float tex = isPants && jeans > 0.5 ? twill * 0.07 : weave * 0.035;
          float folds = vnz(vMapUv * 40.0) * 0.6 + vnz(vMapUv * 95.0) * 0.4;
          float wear = vnz(vMapUv * 18.0);
          diffuseColor.rgb *= (1.0 + tex) * (0.86 + folds * 0.24);
          if (isPants && jeans > 0.5) diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.25, 1.3, 1.35), smoothstep(0.55, 0.9, wear) * 0.5);
          if (rid > 5.5) diffuseColor.rgb *= 0.92 + vnz(vMapUv * 300.0) * 0.12;
        } else {
          // skin: tiny tone variation instead of one flat colour
          diffuseColor.rgb *= 0.95 + vnz(vMapUv * 220.0) * 0.07;
        }
        `)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = cloth < 0.5 ? 0.52 : rid > 5.5 ? 0.45 : (shirt && leather > 0.5) ? 0.38 : 0.9;`);
  };
  m.customProgramCacheKey = () => BODY_KEY;
  return m;
}
const hairMats = {};
function hairMat(src, color) {
  const k = src.uuid + color;
  if (!hairMats[k]) hairMats[k] = REAL ? new THREE.MeshStandardMaterial({ map: src.map, color: new THREE.Color(color), roughness: 0.6, metalness: 0, alphaTest: src.alphaTest || 0.3, transparent: false, side: THREE.DoubleSide })
    : new THREE.MeshToonMaterial({ map: src.map, color: new THREE.Color(color), gradientMap: ramp, alphaTest: src.alphaTest || 0.3, transparent: false, side: THREE.DoubleSide });
  return hairMats[k];
}

// ---------------------------------------------------------------- a person
// o: { female, skinTint, shirt, pants, shoes, sleeves, shorts, robe, hair: style name or null, hairColor, beard, scale }
export function makeCharacter(o) {
  const T = PACK.bodies[o.female ? 'f' : 'm'];
  const root = SkeletonUtils.clone(T.scene);
  let mesh = null; const bones = {};
  const bm = bodyMat(T, o);
  root.traverse((n) => {
    if (n.isBone) bones[n.name] = n;
    if (n.isSkinnedMesh) {
      n.frustumCulled = false; n.castShadow = o.shadow !== false; n.userData.toon = true;
      if (n.name === T.skinName) { n.material = bm; mesh = n; } else n.material = hairMat(n.material, o.hairColor || '#2a1d14'); // eyes / brows keep their texture, tinted like the hair
      if (/eye/i.test(n.material.name || '')) n.material = REAL ? new THREE.MeshStandardMaterial({ map: n.material.map, roughness: 0.25 }) : new THREE.MeshToonMaterial({ map: n.material.map, gradientMap: ramp });
    }
  });
  root.updateMatrixWorld(true);
  const head = bones.Head;
  const addHair = (name, color) => {
    const src = PACK.hair[name]; if (!src || !head) return;
    const hm = new THREE.Mesh(src.geometry, hairMat(src.material, color)); hm.userData.toon = true; hm.castShadow = false;
    hm.position.copy(src.position); hm.quaternion.copy(src.quaternion); hm.scale.copy(src.scale);
    root.add(hm); hm.updateMatrixWorld(true); head.attach(hm);
  };
  if (o.hair) addHair(o.hair, o.hairColor || '#2a1d14');
  if (o.beard) addHair('Hair_Beard', o.hairColor || '#2a1d14');
  const mixer = new THREE.AnimationMixer(root);
  return { root, mesh, bones, mixer, mat: bm, clips: T.clips, actions: {}, cur: null, T };
}

// a group fixed to a bone whose axes match the character's own (y up, z forward) in the rest pose,
// so props made for the old people (mask, bag, hood) keep their offsets
export function socket(c, bone, off = [0, 0, 0], s = 1) {
  const b = c.bones[bone]; c.root.updateMatrixWorld(true);
  const q = new THREE.Quaternion(), rq = new THREE.Quaternion(); b.getWorldQuaternion(q); c.root.getWorldQuaternion(rq);
  const inv = q.invert().multiply(rq);
  const g = new THREE.Group(); g.quaternion.copy(inv); g.position.set(...off).applyQuaternion(inv); g.scale.setScalar(s); b.add(g);
  return g;
}
// the right hand: -y points where the hand points (forward when aiming), +z up; guns are built that way
export function handSocket(c) {
  const g = new THREE.Group(); g.quaternion.setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI); g.position.set(0, 0.08, 0.01); c.bones.hand_r.add(g);
  return g;
}

// arms of a pose sampled from a clip, laid over whatever the legs are doing (aim while walking)
const ARM_BONES = ['clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r', 'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l'];
export function armPose(c, clipName, t = 0.5) {
  const T = c.T; T.arms = T.arms || {};
  if (!T.arms[clipName]) {
    const out = [], clip = c.clips[clipName];
    for (const tr of clip ? clip.tracks : []) {
      const [b, p] = tr.name.split('.');
      if (p === 'quaternion' && ARM_BONES.includes(b)) { const v = tr.createInterpolant().evaluate(Math.min(t, clip.duration)); out.push([b, new THREE.Quaternion(v[0], v[1], v[2], v[3]).normalize()]); }
    }
    T.arms[clipName] = out;
  }
  return T.arms[clipName];
}
export function layArms(c, pose, w) { for (const [b, q] of pose) if (c.bones[b]) c.bones[b].quaternion.slerp(q, w); }

// play a clip (cross fade); loop or hold the last frame
export function play(c, name, fade = 0.2, once = false, speed = 1) {
  if (c.curName === name && !once) { if (c.cur) c.cur.timeScale = speed; return c.cur; }
  const clip = c.clips[name]; if (!clip) return null;
  let a = c.actions[name];
  if (!a) { a = c.actions[name] = c.mixer.clipAction(clip); }
  a.reset(); a.timeScale = speed;
  a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = once;
  a.enabled = true; a.setEffectiveWeight(1);
  if (c.cur && c.cur !== a) c.cur.crossFadeTo(a, fade, false); else a.fadeIn(fade);
  a.play();
  c.cur = a; c.curName = name;
  return a;
}
export const clipNames = () => (PACK ? Object.keys(PACK.bodies.m.clips) : []);
