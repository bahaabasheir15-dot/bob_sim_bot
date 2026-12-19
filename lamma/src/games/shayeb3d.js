// الشايب in 3D: a royal table, real cards with the game's own pictures, and the moves of the game animated
// (deal, draw with an arc, pairs thrown with a gold burst, the Shayeb's laugh). The rules stay in shayeb.js:
// this file only draws the state it is given and sends a tap on a card back as an action.
// Built on LuxuryDesignEngine (theme, scene setup, metal material, ornament texture, registered shapes, bloom).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { LUXURY_THEMES, initLuxuryScene, createMetalMaterial, createOrnamentTexture, registerAsset, buildLuxuryAsset } from '../LuxuryDesignEngine.js';

const TH = LUXURY_THEMES.royal_gold_purple;
const DIR = 'shayeb/';
const CW = 0.9, CH = 1.35, CT = 0.014; // card size (world units)
const SUIT = { '♠': 's', '♥': 'h', '♦': 'd', '♣': 'c' };
const rk = (c) => c.slice(0, -1), su = (c) => c.slice(-1), red = (c) => c.endsWith('♥') || c.endsWith('♦');

// ---------------------------------------------------------------- pictures
const IMG = {};
function img(name) {
  if (IMG[name]) return IMG[name];
  const im = new Image(); im.src = DIR + name + '.webp'; IMG[name] = im; return im;
}
const ready = (im) => im.complete && im.naturalWidth > 0;
const TL = new THREE.TextureLoader();
const TEX = {};
function tex(name) { if (!TEX[name]) { const t = TL.load(DIR + name + '.webp'); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; TEX[name] = t; } return TEX[name]; }

// the front of a card: its own picture (court cards and the Shayeb) or the plain face with rank and suit
const FACE = {};
function faceTex(c) {
  if (FACE[c]) return FACE[c];
  const cv = document.createElement('canvas'); cv.width = 300; cv.height = 450;
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const r = rk(c), s = su(c), art = c === 'K♠' ? 'shayeb' : r === 'J' || r === 'Q' ? r.toLowerCase() + '_' + SUIT[s] : '';
  const need = [img(art || 'face'), img('suit_' + SUIT[s])];
  const draw = () => {
    const g = cv.getContext('2d'); g.clearRect(0, 0, 300, 450);
    g.drawImage(need[0], 0, 0, 300, 450);
    const col = red(c) ? '#b3172e' : '#1d1130', si = need[1];
    const corner = (x, y, rot) => {
      g.save(); g.translate(x, y); g.rotate(rot);
      if (art) { g.fillStyle = 'rgba(255,248,232,.92)'; g.beginPath(); g.roundRect(-4, -6, 54, 86, 10); g.fill(); g.strokeStyle = '#c99a1c'; g.lineWidth = 2; g.stroke(); }
      g.fillStyle = col; g.font = '900 40px Cairo, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'top';
      g.fillText(r, 23, -2); if (ready(si)) g.drawImage(si, 6, 40, 34, 34);
      g.restore();
    };
    if (c !== 'K♠') { corner(28, 34, 0); corner(272, 416, Math.PI); }
    if (!art && ready(si)) { const z = r === 'A' ? 150 : 110; g.drawImage(si, 150 - z / 2, 225 - z / 2, z, z); }
    t.needsUpdate = true;
  };
  need.forEach((im) => { if (!ready(im)) im.addEventListener('load', draw, { once: true }); });
  draw();
  FACE[c] = t; return t;
}

// ---------------------------------------------------------------- shapes (registered in the engine)
let cardGeo = null;
registerAsset('shayeb_card', (theme) => {
  cardGeo = cardGeo || new RoundedBoxGeometry(CW, CH, CT, 2, 0.05);
  const edge = new THREE.MeshPhysicalMaterial({ color: 0xb9ab8c, roughness: 0.6, metalness: 0.1 });
  const back = new THREE.MeshPhysicalMaterial({ map: tex('back'), color: 0xa89f90, roughness: 0.6, clearcoat: 0.15, clearcoatRoughness: 0.5, envMapIntensity: 0.4 });
  // the face shows its picture as it is (no reflections or glow), so it stays readable under the table light on every phone
  const front = new THREE.MeshBasicMaterial({ color: 0xd2ccc0, toneMapped: false });
  // RoundedBoxGeometry has one material group per side: +x -x +y -y +z(front) -z(back)
  const m = new THREE.Mesh(cardGeo, [edge, edge, edge, edge, front, back]);
  m.castShadow = true; m.userData.front = front; void theme; return m;
});
registerAsset('shayeb_table', (theme) => {
  const g = new THREE.Group();
  const orn = createOrnamentTexture(theme, 'rings');
  const felt = new THREE.MeshStandardMaterial({ color: 0x4a1d86, roughness: 0.92, metalness: 0.02, map: orn });
  const top = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 0.16, 72), felt); top.receiveShadow = true; g.add(top);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(3.62, 0.16, 18, 96), createMetalMaterial(theme)); rim.rotation.x = Math.PI / 2; rim.position.y = 0.08; g.add(rim);
  const inner = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.025, 8, 96), createMetalMaterial(theme)); inner.rotation.x = Math.PI / 2; inner.position.y = 0.085; g.add(inner);
  const gemM = new THREE.MeshPhysicalMaterial({ color: 0xa855f7, emissive: 0x7c3aed, emissiveIntensity: 0.6, roughness: 0.1, clearcoat: 1 });
  for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2, gm = new THREE.Mesh(new THREE.OctahedronGeometry(0.09), gemM); gm.position.set(Math.cos(a) * 3.62, 0.25, Math.sin(a) * 3.62); g.add(gm); }
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.4, 2.2, 32), createMetalMaterial(theme, '#5b3a0e')); base.position.y = -1.2; g.add(base);
  return g;
});

// ---------------------------------------------------------------- the stage
const SIDES = { 4: ['me', 'r', 'top', 'l'], 3: ['me', 'r', 'l'], 2: ['me', 'top'] };
const SEAT = { me: new THREE.Vector3(0, 0, 2.9), r: new THREE.Vector3(2.75, 0, -0.1), top: new THREE.Vector3(0, 0, -2.75), l: new THREE.Vector3(-2.75, 0, -0.1) };
const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);

// checked ONCE: every check opens a new GL context, and a phone keeps only a few; checking on every move used up the
// contexts and the phone took the table's own context back (the table vanished and was dealt again)
let glOk = null;
export function webglOk() {
  if (glOk !== null) return glOk;
  try { const c = document.createElement('canvas'); const g = c.getContext('webgl2') || c.getContext('webgl'); glOk = !!g; const x = g && g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } catch (e) { glOk = false; }
  return glOk;
}

// mount(box, onPick) -> { update(state, me, names), dispose() }
export function mountShayeb3D(box, onPick, onDead) {
  const canvas = document.createElement('canvas'); canvas.className = 'sh3c'; box.appendChild(canvas);
  // the phone can take the GL context back (too many WebGL layers, app in background): rebuild the table instead of a blank screen
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (alive) { dispose(); if (onDead) setTimeout(onDead, 50); } });
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: (devicePixelRatio || 1) < 2, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const L = initLuxuryScene(renderer, scene, TH);
  L.keyLight.position.set(2, 9, 6); L.keyLight.intensity = 1.25; renderer.toneMappingExposure = 0.82; L.keyLight.shadow.mapSize.set(512, 512);
  Object.assign(L.keyLight.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5 }); L.rimLight.position.set(0, 3, -4);
  const fill = new THREE.HemisphereLight(0xffe9c4, 0x2a0f52, 0.35); scene.add(fill);
  // background: a dark royal room glow
  const bg = document.createElement('canvas'); bg.width = 8; bg.height = 256; const bgc = bg.getContext('2d');
  const gr = bgc.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#120726'); gr.addColorStop(0.55, '#2a0f52'); gr.addColorStop(1, '#0d051c'); bgc.fillStyle = gr; bgc.fillRect(0, 0, 8, 256);
  const bgt = new THREE.CanvasTexture(bg); bgt.colorSpace = THREE.SRGBColorSpace; scene.background = bgt;
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 60);
  const table = buildLuxuryAsset('shayeb_table', TH); table.position.y = -0.08; scene.add(table);
  // light effects (additive pictures on a black background)
  const fxMat = (name) => new THREE.SpriteMaterial({ map: tex(name), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 });
  const ring = new THREE.Sprite(fxMat('fx_ring')); ring.scale.set(2.2, 2.2, 1); scene.add(ring);
  const bursts = [];
  const composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), TH.bloomStrength * 0.4, 0.3, 0.98); composer.addPass(bloom); composer.addPass(new OutputPass());

  const cards = new Map(); // card id -> mesh with userData { from, to, t0, dur, arc }
  const dummy = new THREE.Object3D(), ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const useBloom = false; // the bloom pass cost most of the frame on phones; the gold already shines from the environment light
  let lastDraw = 0, W = 1, H = 1, st = null, me = 0, pickable = [], shake = 0, lastEv = 0, first = true, alive = true, raf = 0, offSince = 0;

  function fit() {
    const r = box.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height);
    const dpr = Math.min(devicePixelRatio || 1, 1.35); // sharp enough on a phone, much less work per frame
    renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); composer.setPixelRatio(dpr); composer.setSize(W, H);
    camera.aspect = W / H; const far = W / H < 0.75; camera.fov = far ? 50 : 40;
    camera.position.set(0, far ? 9.2 : 8, far ? 7.4 : 6.4); camera.lookAt(0, 0, 0.55); camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(fit); ro.observe(box); fit();

  // where a card should be: face-up in my hand, a back in the others' fans, a spread fan in front of me to pick from
  function place(c, side, k, n, mode) {
    const q = new THREE.Quaternion(), p = new THREE.Vector3();
    if (mode === 'mine' || mode === 'mineTurn') { // on my turn my hand rises toward me
      const up = mode === 'mineTurn', sp = Math.min(up ? 0.66 : 0.62, 5.2 / Math.max(1, n)), x = (k - (n - 1) / 2) * sp;
      p.set(x, (up ? 1.75 : 1.25) + Math.abs(x) * -0.05, (up ? 3.55 : 3.25) - Math.abs(x) * 0.04);
      dummy.position.copy(p); dummy.lookAt(camera.position); dummy.rotateZ(-x * 0.06); q.copy(dummy.quaternion);
    } else if (mode === 'pick') {
      // the cards I draw from come up close and big in front of me, so it is clear it is my turn
      const sp = Math.min(1.0, 6.2 / Math.max(1, n)), x = (k - (n - 1) / 2) * sp;
      p.set(x, 2.55 + Math.sin((k / Math.max(1, n - 1)) * Math.PI) * 0.14, 2.05);
      dummy.position.copy(p); dummy.lookAt(camera.position); dummy.rotateY(Math.PI); dummy.rotateZ(x * 0.05); q.copy(dummy.quaternion);
    } else {
      const s = SEAT[side], perp = new THREE.Vector3(-s.z, 0, s.x).normalize(), sp = Math.min(0.32, 3 / Math.max(1, n));
      p.copy(s).addScaledVector(perp, (k - (n - 1) / 2) * sp); p.y = 0.75;
      dummy.position.copy(p); dummy.lookAt(0, 0.75, 0); dummy.rotateY(Math.PI); dummy.rotateX(0.25); q.copy(dummy.quaternion); // faces toward the holder, backs toward the table
      dummy.position.set(0, 0, 0);
    }
    return { p, q };
  }
  function moveTo(m, target, delay = 0, dur = 0.55, arc = 0) {
    const u = m.userData, now = performance.now() / 1000;
    if (u.to && u.to.p.distanceToSquared(target.p) < 1e-5 && u.to.q.angleTo(target.q) < 1e-3) return;
    u.from = { p: m.position.clone(), q: m.quaternion.clone() }; u.to = target; u.t0 = now + delay; u.dur = dur; u.arc = arc;
  }
  function cardMesh(c) {
    let m = cards.get(c); if (m) return m;
    m = buildLuxuryAsset('shayeb_card', TH); m.userData.id = c; m.userData.front.map = faceTex(c); m.userData.front.needsUpdate = true;
    m.position.set(0, 0.2, 0); m.quaternion.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)); scene.add(m); cards.set(c, m); return m;
  }
  function burst(at) {
    const sp = new THREE.Sprite(fxMat('fx_burst')); sp.position.copy(at); sp.scale.set(0.2, 0.2, 1); scene.add(sp); bursts.push({ sp, t0: performance.now() / 1000 });
  }

  function update(s, myIdx) {
    st = s; me = myIdx;
    const n = s.n, sides = SIDES[n] || SIDES[4], side = (i) => sides[(i - me + n) % n];
    const myTurn = s.st === 'play' && s.turn === me, from = myTurn ? s.from : -1;
    const seen = new Set(); pickable = [];
    for (let i = 0; i < n; i++) {
      const h = s.h[i] || [], mode = i === me ? (myTurn ? 'mineTurn' : 'mine') : i === from ? 'pick' : 'seat';
      h.forEach((c, k) => {
        seen.add(c); const m = cardMesh(c), tg = place(c, side(i), k, h.length, mode);
        const moved = m.userData.owner != null && m.userData.owner !== i; m.userData.owner = i; m.userData.idx = k;
        if (m.userData.next) m.userData.next.tg = tg;
        else if (moved && i === me) { // I drew it: lift it to the middle face-up so I see what I got, then into my hand
          dummy.position.set(0, 2.2, 2.2); dummy.lookAt(camera.position); const show = { p: dummy.position.clone(), q: dummy.quaternion.clone() }; dummy.position.set(0, 0, 0);
          moveTo(m, show, 0, 0.9, 0.8); m.userData.next = { tg, at: performance.now() / 1000 + 2.0 };
        } else moveTo(m, tg, first ? (i * 13 + k) * 0.06 : 0, moved ? 1.1 : mode === 'pick' ? 0.7 : 0.6, moved ? 1.0 : 0);
        if (mode === 'pick') pickable.push(m);
      });
    }
    // cards that left every hand = a pair thrown away: up to the middle, then gone in a gold burst
    for (const [c, m] of cards) if (!seen.has(c) && !m.userData.gone) {
      m.userData.gone = performance.now() / 1000 + 1.9; // the pair stays in the middle long enough to be seen
      dummy.position.set(su(c) === '♠' || su(c) === '♣' ? -0.35 : 0.35, 1.6, 0.2); dummy.lookAt(camera.position);
      moveTo(m, { p: dummy.position.clone(), q: dummy.quaternion.clone() }, 0.3, 0.9, 0.5); dummy.position.set(0, 0, 0);
    }
    first = false;
    const ev = s.ev; if (ev && ev.id !== lastEv) { lastEv = ev.id; if (ev.k === 'sh' && ev.by === me) shake = 0.6; }
    // the glow under whoever is to play
    const ts = s.st === 'play' ? side(s.turn) : ''; ring.visible = !!ts; if (ts) { const p = SEAT[ts]; ring.position.set(p.x * 0.92, 0.12, p.z * 0.92); }
  }

  function frame() {
    if (!alive) return;
    raf = requestAnimationFrame(frame);
    // the game screen can be moved in the page for a moment (chat, sheets): wait instead of throwing the table away
    if (!canvas.isConnected) { if (!offSince) offSince = performance.now(); else if (performance.now() - offSince > 4000) dispose(); return; }
    offSince = 0;
    if (document.hidden) return;
    const now = performance.now() / 1000;
    for (const [c, m] of cards) {
      const u = m.userData;
      if (u.to && u.from) {
        const p = Math.min(1, Math.max(0, (now - u.t0) / u.dur)), e = ease(p);
        m.position.lerpVectors(u.from.p, u.to.p, e); m.position.y += Math.sin(Math.PI * p) * (u.arc || 0);
        m.quaternion.slerpQuaternions(u.from.q, u.to.q, e);
        if (p >= 1) { u.from = null; m.position.copy(u.to.p); m.quaternion.copy(u.to.q); }
      }
      if (u.next && !u.from && now >= u.next.at) { const tg = u.next.tg; u.next = null; moveTo(m, tg, 0, 0.8, 0.3); }
      if (u.gone && now > u.gone) { burst(m.position.clone()); scene.remove(m); cards.delete(c); }
    }
    // a soft hover of the cards I can pick
    pickable.forEach((m, k) => { if (!m.userData.from && m.userData.to) m.position.y = m.userData.to.p.y + Math.sin(now * 3 + k) * 0.03; });
    for (let k = bursts.length - 1; k >= 0; k--) {
      const b = bursts[k], a = (now - b.t0) / 0.8; if (a >= 1) { scene.remove(b.sp); b.sp.material.dispose(); bursts.splice(k, 1); continue; }
      const z = 0.4 + a * 1.4; b.sp.scale.set(z, z, 1); b.sp.material.opacity = 0.6 * (1 - a);
    }
    ring.material.opacity = ring.visible ? 0.4 + Math.sin(now * 2) * 0.06 : 0;
    let cx = 0, cy = 0; if (shake > 0) { shake = Math.max(0, shake - 1 / 60); cx = (Math.random() - 0.5) * shake * 0.4; cy = (Math.random() - 0.5) * shake * 0.4; }
    // draw only while something moves; a still table is drawn a few times a second (the turn glow), not 60
    const busy = shake > 0 || bursts.length || [...cards.values()].some((m) => m.userData.from || m.userData.next || m.userData.gone) || pickable.length;
    if (!busy && now - lastDraw < 0.12) return; lastDraw = now;
    camera.position.x = cx; const y0 = camera.position.y; camera.position.y = y0 + cy;
    if (useBloom) composer.render(); else renderer.render(scene, camera); camera.position.y = y0; camera.position.x = 0;
  }
  raf = requestAnimationFrame(frame);

  canvas.addEventListener('pointerdown', (e) => {
    if (!pickable.length) return;
    const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera); const hit = ray.intersectObjects(pickable, false)[0]; if (!hit) return;
    const m = hit.object; m.position.y += 0.25; onPick(m.userData.idx);
  });

  function dispose() {
    if (!alive) return; alive = false; cancelAnimationFrame(raf); ro.disconnect();
    scene.traverse((o) => { if (o.geometry && o.geometry !== cardGeo) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach((mm) => { if (mm.map && !Object.values(TEX).includes(mm.map) && !Object.values(FACE).includes(mm.map)) mm.map.dispose(); mm.dispose(); }); });
    composer.dispose && composer.dispose(); renderer.dispose(); canvas.remove();
  }
  return { update, dispose, canvas, dead: () => !alive };
}
