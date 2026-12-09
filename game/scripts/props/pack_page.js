import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
const TEX = {}; window.setTex = (list) => { for (const u of list) TEX[u.split('/').pop().toLowerCase()] = u; };
const H = 'http://127.0.0.1:8770/';
const tl = new THREE.TextureLoader();
async function load(url) {
  const mgr = new THREE.LoadingManager(); mgr.setURLModifier((u) => { if (/^data:|^blob:/.test(u) || /\.(fbx|glb)$/i.test(u)) return u; const k = decodeURIComponent(u.split(/[\\/]/).pop()).toLowerCase(); return TEX[k] ? H + encodeURI(TEX[k]) : u; });
  if (/\.fbx$/i.test(url)) { const o = await new FBXLoader(mgr).loadAsync(H + encodeURI(url)); return { obj: o, anims: o.animations }; }
  const g = await new GLTFLoader().loadAsync(H + encodeURI(url)); return { obj: g.scene, anims: g.animations };
}
// shrink a texture to <= max px, as jpeg
function shrink(t, max) {
  if (!t || !t.image) return null;
  const im = t.image, s = Math.min(1, max / Math.max(im.width, im.height));
  const c = document.createElement('canvas'); c.width = Math.max(4, Math.round(im.width * s)); c.height = Math.max(4, Math.round(im.height * s));
  c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
  const n = new THREE.CanvasTexture(c); n.flipY = t.flipY; n.colorSpace = t.colorSpace; n.wrapS = t.wrapS; n.wrapT = t.wrapT; n.userData.mimeType = 'image/jpeg';
  return n;
}
window.pack = async (sp) => {
  const { obj, anims } = await load(sp.url);
  await new Promise((r) => setTimeout(r, 800));
  const mapOver = sp.map ? await tl.loadAsync(H + encodeURI(sp.map)) : null; if (mapOver) { mapOver.colorSpace = THREE.SRGBColorSpace; mapOver.flipY = !!sp.flip; }
  const cache = new Map();
  obj.traverse((o) => {
    if (!o.isMesh) return;
    const conv = (m) => {
      if (cache.has(m)) return cache.get(m);
      const map = mapOver || (m.map ? shrink(m.map, sp.tex || 512) : null);
      const n = new THREE.MeshStandardMaterial({ name: m.name, color: map ? 0xffffff : (m.color || new THREE.Color(1, 1, 1)), map, roughness: 0.6, metalness: 0, emissiveMap: m.emissiveMap ? shrink(m.emissiveMap, 128) : null, emissive: m.emissiveMap ? 0xffffff : 0x000000 });
      if (sp.keepColor && m.color && map) n.color.copy(m.color);
      cache.set(m, n); return n;
    };
    o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material);
    if (sp.drop && sp.drop.test(o.name)) o.visible = false;
  });
  const root = new THREE.Group(); const inner = new THREE.Group(); root.add(inner); inner.add(obj);
  for (const [ax, a] of sp.rot || []) inner.rotateOnWorldAxis(new THREE.Vector3(ax === 'x' ? 1 : 0, ax === 'y' ? 1 : 0, ax === 'z' ? 1 : 0), a);
  root.updateMatrixWorld(true);
  const box = new THREE.Box3(); obj.traverse((o) => { if (o.isMesh && o.visible) box.expandByObject(o); });
  const sz = box.getSize(new THREE.Vector3()), s = sp.len / sz.x;
  root.scale.setScalar(s);
  const c = box.getCenter(new THREE.Vector3());
  inner.position.set(-c.x, sp.ground ? -box.min.y : -c.y, -c.z);
  if (sp.origin) inner.position.set(0, 0, 0); // guns keep their own origin (the grip)
  root.updateMatrixWorld(true);
  // bake: flatten to one group of meshes in the final space (keeps skinned meshes as they are)
  const out = new THREE.Group(); out.name = sp.key;
  if (anims && anims.length && sp.anims) {
    root.name = sp.key; const keepA = anims.filter((a) => !sp.anims.length || sp.anims.some((n) => a.name.endsWith(n))); const ex = await new GLTFExporter().parseAsync(root, { binary: true, animations: keepA, maxTextureSize: sp.tex || 512 });
    return { key: sp.key, b64: b64(ex), size: sz.multiplyScalar(s).toArray() };
  }
  obj.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    const g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld);
    const keep = ['position', 'normal', 'uv']; for (const k of Object.keys(g.attributes)) if (!keep.includes(k)) g.deleteAttribute(k);
    const gm = mergeVertices(g, 1e-4); gm.groups = g.groups;
    const m = new THREE.Mesh(gm, o.material); m.name = o.name;
    if (sp.wheels && sp.wheels.test(o.name)) { gm.computeBoundingBox(); const wc = gm.boundingBox.getCenter(new THREE.Vector3()); gm.translate(-wc.x, -wc.y, -wc.z); m.position.copy(wc); m.name = 'wheel_' + o.name; }
    out.add(m);
  });
  const ex = await new GLTFExporter().parseAsync(out, { binary: true, maxTextureSize: sp.tex || 512 });
  return { key: sp.key, b64: b64(ex), size: sz.toArray().map((v) => v * s), tris: 0 };
};
function b64(buf) { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }
// preview: every packed item in a row along z, seen from +z side and from above
window.preview = async (items, cam = 'side') => {
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(1400, 500);
  const sc = new THREE.Scene(); sc.background = new THREE.Color('#7a96b8'); sc.add(new THREE.HemisphereLight('#fff', '#556', 2)); const d = new THREE.DirectionalLight('#fff', 2); d.position.set(3, 6, 5); sc.add(d);
  sc.add(new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(-1, 0.05, 2), 2, 0xff0000));
  let x = 0;
  for (const it of items) {
    const bin = Uint8Array.from(atob(it.b64), (c) => c.charCodeAt(0)).buffer;
    const g = await new GLTFLoader().parseAsync(bin, '');
    const o = g.scene; const sc0 = it.view || 1; o.scale.setScalar(sc0); if (cam === 'front') { o.position.z = -x; x += 3; } else { o.position.x = x + it.size[0] * sc0 / 2; x += it.size[0] * sc0 + 0.6; } sc.add(o);
  }
  const c = new THREE.PerspectiveCamera(30, 1400 / 500, 0.1, 500);
  if (cam === 'front') { c.position.set(9, 2.5, 4); c.lookAt(0, 0.6, -x / 2 + 1.5); } else if (cam === 'side') { c.position.set(x / 2, 1.5, x * 0.95); c.lookAt(x / 2, 0.6, 0); } else { c.position.set(x / 2, x * 0.5, x * 0.6); c.lookAt(x / 2, 0, 0); }
  r.render(sc, c); return r.domElement.toDataURL('image/jpeg', 0.85);
};
