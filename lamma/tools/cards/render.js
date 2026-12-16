// Renders one Lamma Legends card picture (see src/cardart.js). Opened by render.cjs in headless Chromium:
// render.html?id=<card>&r=<rarity>&w=<px>&h=<px>  ->  window.__png (data URL)
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { LUXURY_THEMES, initLuxuryScene, buildLuxuryAsset } from '../../src/LuxuryDesignEngine.js';
import { cardArtBuilders, SCENES, backdrop } from '../../src/cardart.js';
import { modelFx } from '../../src/modelfx.js';

const q = new URLSearchParams(location.search), id = q.get('id'), W = +(q.get('w') || 960), H = +(q.get('h') || 1280), look = SCENES[q.get('r') || 'common'];
const c = document.createElement('canvas'); document.body.appendChild(c);
const clear = q.get('bg') === '0', r = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: clear, preserveDrawingBuffer: true }); if (clear) r.setClearColor(0, 0); r.setPixelRatio(1); r.setSize(W, H, false); r.outputColorSpace = THREE.SRGBColorSpace;
const sc = new THREE.Scene(), L = initLuxuryScene(r, sc, LUXURY_THEMES.royal_gold_purple); r.toneMappingExposure = 0.95;
L.keyLight.color.set(look.key); L.keyLight.intensity = 2.2; L.keyLight.shadow.mapSize.set(2048, 2048); L.rimLight.intensity = 6; L.rimLight.position.set(-2.5, 2.5, -2);
const fill = new THREE.DirectionalLight(0xffffff, 0.6); fill.position.set(-1, 0.5, 6); sc.add(fill);
const rim2 = new THREE.DirectionalLight(look.ray, 2.2); rim2.position.set(3, 3, -4); sc.add(rim2);
const cam = new THREE.PerspectiveCamera(32, W / H, 0.1, 60); cam.position.set(0, 0.45, 9); cam.lookAt(0, 0.25, 0);
if (!clear) backdrop(sc, look);

function place(obj, fitH = 3.0, fitW = 2.7) {
  const w = new THREE.Group(); w.add(obj); w.updateMatrixWorld(true);
  const b = new THREE.Box3(), tmp = new THREE.Box3(); obj.traverse((o) => { if (!o.isMesh || o.userData.nofit || [].concat(o.material).some((m) => m.blending === THREE.AdditiveBlending)) return; o.geometry.computeBoundingBox(); tmp.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld); b.union(tmp); });
  if (b.isEmpty()) b.setFromObject(obj); const s = b.getSize(new THREE.Vector3()), k = Math.min(fitH / s.y, fitW / Math.max(s.x, s.z * 0.8)) * ({ golden_lion: 1.55, star_storm: 1.9 }[id] || 1);
  w.scale.setScalar(k); w.updateMatrixWorld(true); const b2 = b.clone().applyMatrix4(new THREE.Matrix4().makeScale(k, k, k)), ctr = b2.getCenter(new THREE.Vector3());
  w.position.set(-ctr.x, 0.3 - ctr.y, -ctr.z * 0.5); sc.add(w);
  return 0.3 - (b2.max.y - b2.min.y) / 2;
}
function done() {
  const composer = new EffectComposer(r); composer.setPixelRatio(1); composer.setSize(W, H); composer.addPass(new RenderPass(sc, cam));
  if (clear) { r.render(sc, cam); window.__png = c.toDataURL('image/png'); return; }
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(W, H), 0.38, 0.45, 0.9)); composer.addPass(new OutputPass());
  composer.render(); window.__png = c.toDataURL('image/png');
}
const B = cardArtBuilders[id];
if (typeof B === 'function') { place(buildLuxuryAsset('card_' + id)); done(); }
else {
  new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load('/assets/' + B.model, (g) => {
    const m = g.scene;
    if (B.lava) m.traverse((o) => { if (o.isMesh) { const a = [].concat(o.material).map((mm) => { const n = mm.clone(); n.color = new THREE.Color(0xff8a40); n.emissive = new THREE.Color(0xff3a00); n.emissiveMap = mm.map || null; n.emissiveIntensity = 2.2; n.roughness = 0.45; return n; }); o.material = Array.isArray(o.material) ? a : a[0]; } });
    if (B.pose || B.ice) { const fx = modelFx(m, { ice: !!B.ice, rig: B.pose ? { z0: 0.11, z1: 0.22, y0: -0.2, y1: -0.12, py: 0.12, pz: 0.11, ez: 0.28, tx: 0.06, hx: 0.3, hy: 0.02, x0: 0.29, x1: 0.38, ly: -0.2 } : null }); if (B.pose) fx(B.pose.t || 0, 0.5, false, B.pose); }
    if (B.prep) B.prep(m);
    const w = new THREE.Group(); w.add(m); w.rotation.set(...(B.rot || [0, 0, 0]));
    place(w, B.fit || 3, 4.0);
    const tint = B.fire || B.frost; if (tint) { const sp = (x, y, s, o) => { const t = new THREE.Sprite(new THREE.SpriteMaterial({ color: new THREE.Color(tint).multiplyScalar(1.4), transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, map: new THREE.CanvasTexture((() => { const cc = document.createElement('canvas'); cc.width = cc.height = 64; const gg = cc.getContext('2d'), gr = gg.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, '#fff'); gr.addColorStop(1, 'rgba(255,255,255,0)'); gg.fillStyle = gr; gg.fillRect(0, 0, 64, 64); return cc; })()) })); t.position.set(x, y, -1.2); t.scale.setScalar(s); sc.add(t); };
      sp(0, 0.3, 6, B.ice ? 0.15 : 0.3); for (let i = 0; i < 40; i++) sp((Math.random() - 0.5) * 4, -1.2 + Math.random() * 3.4, 0.05 + Math.random() * 0.1, 0.9); }
    done();
  }, undefined, (e) => { window.__err = String(e); });
}
