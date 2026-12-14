// The majlis as a light 3D stage: a stepped dais (three tiers) with 15 seat pedestals, seen from the front
// and a little above. The people stay HTML (photo, name, mic badge) and sit on top of their pedestal: each
// seat button is placed where its pedestal is on screen, so taps, photos and the profile card work as before.
// - pedestals and their glow discs are two InstancedMeshes (one draw each for the 15 seats); the colour says
//   the seat's state: empty, taken, owner (gold), VIP (violet), mic off (dim red), talking (mint)
// - a pulse ring (also instanced) grows around whoever talks; its size follows the voice level
// - tapping the stage finds the pedestal (Raycaster) and opens that seat as if its button was tapped
// - a short camera move when the room opens, nothing moves after that unless someone talks
// - it only draws while the majlis is on screen, and frees every GPU object when the room closes
// Materials, light and tone come from the LuxuryDesignEngine (one look for every 3D object).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { LUXURY_THEMES, initLuxuryScene, createMetalMaterial, registerAsset, buildLuxuryAsset } from './LuxuryDesignEngine.js';

const N = 15, ROWS = 3, PER = 5;
// seat number -> [row, slot]; row 0 is the back tier, seat 1 (the owner's) in the middle of it
const ORDER = [[0, 2], [0, 1], [0, 3], [0, 0], [0, 4], [1, 0], [1, 1], [1, 2], [1, 3], [1, 4], [2, 0], [2, 1], [2, 2], [2, 3], [2, 4]];
const TIER_Y = [0.56, 0.3, 0.04], TIER_Z = [-2.3, -0.15, 2.0];
export function seatPos(n) { const [r, s] = ORDER[n - 1], spread = 1.66 + r * 0.05, x = (2 - s) * spread; return new THREE.Vector3(x, TIER_Y[r] + 0.12, TIER_Z[r] - Math.abs(2 - s) * 0.18); } // RTL: slot 0 on the right
const COL = { empty: 0x2c2358, taken: 0x5f4fb8, owner: 0xffc94a, vip: 0xc07bff, muted: 0x8a3c56, talk: 0x6fffd2 };

// the dais: three stepped tiers of dark lacquer with polished gold edges, registered in the engine like every shape
registerAsset('majlis_stage', (theme) => {
  const g = new THREE.Group(), gold = createMetalMaterial(theme, '#ffc94a'), body = createMetalMaterial(theme, '#1d1446');
  body.metalness = 0.15; body.roughness = 0.62; body.clearcoat = 0.4; body.envMapIntensity = 0.55; gold.emissive = new THREE.Color(0x3a2400); gold.emissiveIntensity = 0.35;
  for (let r = 0; r < ROWS; r++) {
    const w = 9.8 - r * 0.2, d = 2.15, h = TIER_Y[r] + 0.18;
    const slab = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, 0.08), body); slab.position.set(0, h / 2 - 0.18, TIER_Z[r]); slab.receiveShadow = true; g.add(slab);
    const rim = new THREE.Mesh(new RoundedBoxGeometry(w + 0.04, 0.05, 0.06, 2, 0.02), gold); rim.position.set(0, h - 0.18, TIER_Z[r] + d / 2); g.add(rim);
  }
  const back = new THREE.Mesh(new RoundedBoxGeometry(10.0, 0.08, 0.08, 2, 0.03), gold); back.position.set(0, TIER_Y[0] + 0.02, TIER_Z[0] - 1.07); g.add(back);
  return g;
});

export function createMajlisStage(theme = LUXURY_THEMES.royal_gold_purple) {
  const canvas = document.createElement('canvas'); canvas.className = 'mj3d';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75)); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.setClearColor(0, 0);
  const scene = new THREE.Scene(); initLuxuryScene(renderer, scene, theme); renderer.shadowMap.enabled = false; // no shadows: phones
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 60), camEnd = new THREE.Vector3(0, 8.6, 7.6), camStart = new THREE.Vector3(0, 12.5, 11.5), look = new THREE.Vector3(0, 0.1, -0.35);
  cam.position.copy(camStart); cam.lookAt(look);
  scene.add(buildLuxuryAsset('majlis_stage', theme));
  // 15 pedestals + 15 glow discs + 15 pulse rings: three draw calls
  const pedGeo = new THREE.CylinderGeometry(0.62, 0.7, 0.2, 40), ped = new THREE.InstancedMesh(pedGeo, createMetalMaterial(theme, '#ffffff'), N);
  ped.material.metalness = 0.25; ped.material.roughness = 0.42; ped.material.envMapIntensity = 0.5;
  const add = (c, o) => new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const disc = new THREE.InstancedMesh(new THREE.RingGeometry(0.5, 0.66, 48), add(0, 0.9), N), pulse = new THREE.InstancedMesh(new THREE.RingGeometry(0.62, 0.74, 48), add(0, 1), N);
  [disc, pulse].forEach((m) => { m.geometry.rotateX(-Math.PI / 2); m.frustumCulled = false; });
  scene.add(ped, disc, pulse);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), C = new THREE.Color(), pos = [];
  for (let n = 1; n <= N; n++) { const p = seatPos(n); pos.push(p); M.compose(p, Q, S.set(1, 1, 1)); ped.setMatrixAt(n - 1, M); M.compose(new THREE.Vector3(p.x, p.y + 0.105, p.z), Q, S); disc.setMatrixAt(n - 1, M); }
  let states = [], w = 0, h = 0, raf = 0, t0 = performance.now(), introUntil = t0 + 700, dirty = true, dead = false, onSeat = null;
  const ph = new Float32Array(N); // pulse phase per seat
  function paint(dt) {
    let anim = false;
    for (let i = 0; i < N; i++) {
      const s = states[i] || { st: 'empty' }, k = s.st === 'empty' ? 'empty' : s.talk ? 'talk' : s.owner ? 'owner' : s.vip ? 'vip' : !s.mic ? 'muted' : 'taken';
      ped.setColorAt(i, C.setHex(k === 'talk' ? COL.taken : COL[k]).multiplyScalar(k === 'empty' ? 0.7 : 1));
      disc.setColorAt(i, C.setHex(COL[k]).multiplyScalar(k === 'empty' ? 0.25 : k === 'talk' ? 1.4 : 0.8));
      const p = pos[i];
      if (s.talk) { anim = true; ph[i] = (ph[i] + dt * 1.6) % 1; const lv = Math.max(0.25, s.lvl || 0); const sc = 1 + ph[i] * (0.5 + lv * 0.9); M.compose(new THREE.Vector3(p.x, p.y + 0.11, p.z), Q, S.set(sc, 1, sc)); pulse.setColorAt(i, C.setHex(COL.talk).multiplyScalar((1 - ph[i]) * 1.2)); }
      else { ph[i] = 0; M.compose(p, Q, S.set(0.001, 1, 0.001)); pulse.setColorAt(i, C.setRGB(0, 0, 0)); }
      pulse.setMatrixAt(i, M);
    }
    for (const m of [ped, disc, pulse]) { if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    pulse.instanceMatrix.needsUpdate = true;
    return anim;
  }
  // screen position (px, inside the canvas) of the top of each pedestal, for the HTML seats
  const V = new THREE.Vector3();
  function screen() { cam.updateMatrixWorld(); return pos.map((p) => { V.set(p.x, p.y + 0.12, p.z).project(cam); return { x: (V.x + 1) / 2 * w, y: (1 - V.y) / 2 * h, s: Math.min(1, w / 400) * (0.74 + (p.z - TIER_Z[0]) / (TIER_Z[2] - TIER_Z[0]) * 0.2) }; }); }
  let last = performance.now(), onMove = null;
  function frame(now) {
    raf = 0; if (dead) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const k = Math.min(1, (now - t0) / 700), e = 1 - Math.pow(1 - k, 3); cam.position.lerpVectors(camStart, camEnd, e); cam.lookAt(look);
    if (states.refresh) states = states.refresh();
    const anim = paint(dt); renderer.render(scene, cam); dirty = false;
    if (now < introUntil && onMove) onMove(screen()); // seats follow the camera during the opening move
    if (anim || now < introUntil) raf = requestAnimationFrame(frame); // idle = no frames at all
  }
  const kick = () => { if (!raf && !dead && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  // tap on the stage -> the pedestal under the finger -> that seat
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  canvas.addEventListener('pointerup', (ev) => {
    const r = canvas.getBoundingClientRect(); ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, cam);
    const hit = ray.intersectObject(ped, false)[0]; if (hit && onSeat) onSeat(hit.instanceId + 1);
  });
  const vis = () => { if (!document.hidden) kick(); }; document.addEventListener('visibilitychange', vis);
  return {
    canvas,
    // size in CSS px; returns where each seat goes
    resize(W, H) { w = W; h = H; renderer.setSize(W, H, false); cam.aspect = W / H; const hf = Math.atan(Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * cam.aspect), far = Math.max(1, (5.0 / Math.tan(hf) + 1.6) / 11.48); camEnd.set(0, 8.6 * far, 7.6 * far); camStart.set(0, 12.5 * far, 11.5 * far); if (performance.now() >= introUntil) cam.position.copy(camEnd); cam.lookAt(look); cam.updateProjectionMatrix(); dirty = true; kick(); return screen(); },
    // seat states from majlis.js; a function so the pulse keeps reading the live voice level while it runs
    update(getStates) { const f = () => Object.assign(getStates(), { refresh: f }); states = f(); kick(); },
    intro() { t0 = performance.now(); introUntil = t0 + 700; cam.position.copy(camStart); kick(); },
    onSeat(fn) { onSeat = fn; }, onMove(fn) { onMove = fn; },
    seats: () => screen(),
    // called twice a second: starts the frames again when someone begins to talk
    poll() { if (states.refresh) { states = states.refresh(); if (states.some((x) => x.talk)) kick(); } },
    dispose() {
      dead = true; cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', vis);
      scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) for (const m of [].concat(o.material)) { for (const v of Object.values(m)) if (v && v.isTexture) v.dispose(); m.dispose(); } });
      if (scene.environment) scene.environment.dispose(); renderer.dispose(); renderer.forceContextLoss(); canvas.remove();
    },
  };
}
