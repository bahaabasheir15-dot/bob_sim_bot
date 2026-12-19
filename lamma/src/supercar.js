// The sports car gift: a real 3D car (assets/gifts/stingray.glb) that performs a short stunt show
// on its own: it races in from the side and brakes with tyre smoke, revs twice with flames from the
// exhaust, drifts a full circle in a cloud of smoke, then does a burnout and launches out of the screen.
// No orbit rings or light ribbons around it: the stage is hidden for this gift (GIFT_CATALOG.drive/clean).
// The model keeps its own PBR paint and clearcoat; the scene light and reflections come from the
// LuxuryDesignEngine (initLuxuryScene), and the fallback body uses createMetalMaterial.
// Model: "Corvette Stingray" by Harri3D, CC BY 4.0 (credit shown in the settings page).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { LUXURY_THEMES, createMetalMaterial, registerAsset } from './LuxuryDesignEngine.js';
import { assetReady } from './assets.js';

export const CAR_URL = 'gifts/stingray.glb';
export const CAR_SOUND = 'gifts/stingray.mp3';
export const CAR_SECONDS = 7.5; // the show and its sound track are made for this length

// ------------------------------------------------------------------ textures drawn once in code
let TEX = null;
function textures() {
  if (TEX) return TEX;
  const mk = (size, draw) => { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const radial = (stops) => (g, s) => { const q = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); stops.forEach(([o, c]) => q.addColorStop(o, c)); g.fillStyle = q; g.fillRect(0, 0, s, s); };
  TEX = {
    // a soft, uneven puff of smoke (several blurred blobs)
    puff: mk(128, (g, s) => {
      for (let i = 0; i < 9; i++) { const a = Math.random() * 6.283, r = Math.random() * s * 0.16, x = s / 2 + Math.cos(a) * r, y = s / 2 + Math.sin(a) * r, R = s * (0.2 + Math.random() * 0.14);
        const q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, 'rgba(255,255,255,0.55)'); q.addColorStop(0.6, 'rgba(255,255,255,0.18)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, s, s); }
    }),
    dot: mk(64, radial([[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,255,255,.75)'], [1, 'rgba(255,255,255,0)']])),
    shadow: mk(128, radial([[0, 'rgba(0,0,0,.75)'], [0.55, 'rgba(0,0,0,.45)'], [1, 'rgba(0,0,0,0)']])),
    glow: mk(128, radial([[0, 'rgba(255,255,255,.9)'], [0.4, 'rgba(255,255,255,.35)'], [1, 'rgba(255,255,255,0)']])),
  };
  return TEX;
}

// ------------------------------------------------------------------ particles with their own size, colour and fade
// sizes are in model units (they scale with the gift), drawn as soft round sprites
class Puffs {
  constructor(n, map, additive) {
    this.n = n; this.k = 0;
    this.pos = new Float32Array(n * 3); this.col = new Float32Array(n * 3); this.size = new Float32Array(n); this.alpha = new Float32Array(n);
    this.vel = new Float32Array(n * 3); this.life = new Float32Array(n); this.L0 = new Float32Array(n); this.s0 = new Float32Array(n); this.s1 = new Float32Array(n); this.a0 = new Float32Array(n);
    this.c0 = new Float32Array(n * 3); this.c1 = new Float32Array(n * 3); this.grav = new Float32Array(n); this.drag = new Float32Array(n);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('aCol', new THREE.BufferAttribute(this.col, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1)); g.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: map }, uScale: { value: 400 } }, transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: 'attribute vec3 aCol;attribute float aSize;attribute float aAlpha;uniform float uScale;varying vec3 vCol;varying float vA;'
        + 'void main(){vCol=aCol;vA=aAlpha;vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;float s=length(modelMatrix[0].xyz);gl_PointSize=aAlpha>0.001?aSize*s*uScale/max(0.1,-mv.z):0.;}',
      fragmentShader: 'uniform sampler2D map;varying vec3 vCol;varying float vA;void main(){vec4 t=texture2D(map,gl_PointCoord);gl_FragColor=vec4(vCol*t.rgb,t.a*vA);}',
    });
    this.pts = new THREE.Points(g, mat); this.pts.frustumCulled = false; this.g = g;
    const v2 = new THREE.Vector2();
    this.pts.onBeforeRender = (r, s, cam) => { r.getDrawingBufferSize(v2); mat.uniforms.uScale.value = v2.y * 0.5 * cam.projectionMatrix.elements[5]; };
  }
  // p: position, v: velocity, life (s), s0 -> s1 size, c0 -> c1 colour (THREE.Color, may be brighter than 1), a0 start opacity
  emit(p, v, life, s0, s1, c0, c1, a0, grav = 0, drag = 0.98) {
    const i = this.k; this.k = (this.k + 1) % this.n;
    this.pos.set([p.x, p.y, p.z], i * 3); this.vel.set([v.x, v.y, v.z], i * 3);
    this.life[i] = this.L0[i] = life; this.s0[i] = s0; this.s1[i] = s1; this.a0[i] = a0; this.grav[i] = grav; this.drag[i] = drag;
    this.c0.set([c0.r, c0.g, c0.b], i * 3); this.c1.set([c1.r, c1.g, c1.b], i * 3);
  }
  step(dt) {
    const { pos, vel, life, L0 } = this;
    for (let i = 0; i < this.n; i++) {
      if (life[i] <= 0) { this.alpha[i] = 0; continue; }
      life[i] -= dt; const f = 1 - Math.max(0, life[i]) / L0[i], dk = Math.pow(this.drag[i], dt * 60); // f: 0 at birth, 1 at the end
      vel[i * 3] *= dk; vel[i * 3 + 1] = vel[i * 3 + 1] * dk - this.grav[i] * dt; vel[i * 3 + 2] *= dk;
      pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
      this.size[i] = this.s0[i] + (this.s1[i] - this.s0[i]) * Math.sqrt(f);
      this.alpha[i] = life[i] > 0 ? this.a0[i] * Math.min(1, f * 8) * (1 - f) * (1 - f) : 0;
      for (let c = 0; c < 3; c++) this.col[i * 3 + c] = this.c0[i * 3 + c] + (this.c1[i * 3 + c] - this.c0[i * 3 + c]) * f;
    }
    for (const k of ['position', 'aCol', 'aSize', 'aAlpha']) this.g.attributes[k].needsUpdate = true;
  }
}

// ------------------------------------------------------------------ a simple car, shown only if the model file fails to load
function fallbackCar() {
  const g = new THREE.Group(), paint = createMetalMaterial(LUXURY_THEMES.royal_gold_purple, '#b3121e'), dark = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.6 });
  paint.roughness = 0.25; paint.metalness = 0.6;
  const body = new THREE.Mesh(new RoundedBoxGeometry(1.9, 0.5, 4.4, 4, 0.2), paint); body.position.y = 0.55; g.add(body);
  const cab = new THREE.Mesh(new RoundedBoxGeometry(1.5, 0.45, 1.9, 4, 0.2), new THREE.MeshPhysicalMaterial({ color: 0x0b0b12, roughness: 0.05, metalness: 0.2, clearcoat: 1 })); cab.position.set(0, 0.95, -0.2); g.add(cab);
  const fb = new THREE.Object3D(); fb.name = 'FrontBumper'; fb.position.set(0, 0.5, 2.2); const bb = new THREE.Object3D(); bb.name = 'BackBumper'; bb.position.set(0, 0.5, -2.2); g.add(fb, bb);
  for (const [n, x, z] of [['DEF-Wheel.Ft.L', 0.9, 1.4], ['DEF-Wheel.Ft.R', -0.9, 1.4], ['DEF-Wheel.Bk.L', 0.9, -1.4], ['DEF-Wheel.Bk.R', -0.9, -1.4]]) {
    const w = new THREE.Group(); w.name = n; const t = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.28, 28), dark); t.rotation.z = Math.PI / 2; t.position.set(x, 0.36, z); w.add(t); g.add(w);
  }
  return g;
}

// ------------------------------------------------------------------ the show
const sm = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const lerp = (a, b, k) => a + (b - a) * k;
const angLerp = (a, b, k) => { let d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; return a + d * k; };
const CAR_LEN = 3.5, GROUND = -1.0; // length of the car and the height of the road, in gift units

function buildCar() {
  const root = new THREE.Group(), T = textures();
  const gl = assetReady(CAR_URL, 'gltf');
  const src = gl ? gl.scene.clone(true) : fallbackCar();
  // materials: copies, so the loaded model stays as it is for the next show
  const lights = [], tails = [];
  src.traverse((o) => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    o.material = [].concat(o.material).map((m) => { const c = m.clone(); if ('envMapIntensity' in c) c.envMapIntensity = 1.6; return c; });
    if (o.material.length === 1) o.material = o.material[0];
    for (const m of [].concat(o.material)) {
      if (m.name === 'Light') { m.emissiveIntensity = 2.2; lights.push(m); }
      if (m.name === 'Glass_Red') { m.emissive = new THREE.Color(0xff1020); m.emissiveIntensity = 0.5; tails.push(m); }
      if (m.name === 'Shadow') o.visible = false; // the model's black floor plate; a soft shadow is drawn instead
    }
  });
  // size and direction: the car is CAR_LEN long, stands on y = 0 and its nose points to +z
  const wrap = new THREE.Group(); wrap.add(src);
  const centre = (re) => { const b = new THREE.Box3(); src.traverse((o) => { if (o.isMesh && re.test(o.parent ? o.parent.name + '|' + o.name : o.name)) b.expandByObject(o); }); if (b.isEmpty()) src.traverse((o) => { if (re.test(o.name)) b.expandByPoint(o.getWorldPosition(new THREE.Vector3())); }); return b.isEmpty() ? null : b.getCenter(new THREE.Vector3()); };
  wrap.updateMatrixWorld(true);
  const f = centre(/^FrontBumper/), r = centre(/^BackBumper/);
  if (f && r) { const d = f.clone().sub(r); src.rotation.y = -Math.atan2(d.x, d.z); }
  wrap.updateMatrixWorld(true);
  let box = new THREE.Box3().setFromObject(wrap); const size = box.getSize(new THREE.Vector3());
  src.scale.multiplyScalar(CAR_LEN / (size.z || 1)); wrap.updateMatrixWorld(true);
  box = new THREE.Box3().setFromObject(wrap); const c = box.getCenter(new THREE.Vector3());
  src.position.x -= c.x; src.position.z -= c.z; src.position.y -= box.min.y; wrap.updateMatrixWorld(true);
  box = new THREE.Box3().setFromObject(wrap); const W = box.max.x - box.min.x, H = box.max.y - box.min.y, front = box.max.z, back = box.min.z;

  // wheels: each one gets a pivot at its centre so it can spin around the axle (the brakes stay still)
  const wheels = []; const axle = new THREE.Vector3(1, 0, 0);
  const wheelNodes = []; src.traverse((o) => { if (/^DEF-Wheel\.(Ft|Bk)\.[LR]/.test(o.name) && !/Brake/.test(o.name)) wheelNodes.push(o); });
  for (const w of wheelNodes) {
    const b = new THREE.Box3().setFromObject(w); if (b.isEmpty()) continue;
    const wc = b.getCenter(new THREE.Vector3()), parent = w.parent, piv = new THREE.Group();
    piv.position.copy(parent.worldToLocal(wc.clone())); parent.add(piv); piv.updateMatrixWorld(true); piv.attach(w);
    const q = piv.getWorldQuaternion(new THREE.Quaternion()).invert(), ax = axle.clone().applyQuaternion(q).normalize(); // the axle in the pivot's own space
    wheels.push({ piv, ax, rear: /Bk/.test(w.name), c: wrap.worldToLocal(wc.clone()), rad: Math.max(0.05, (b.max.y - b.min.y) / 2), a: 0 });
  }
  const wheelR = wheels.length ? wheels[0].rad : 0.36;

  // rig: position and heading on the road -> body: squat, roll and shake -> the car
  const rig = new THREE.Group(), body = new THREE.Group(); rig.add(body); body.add(wrap); root.add(rig); rig.position.y = GROUND;
  // marks that move with the car: rear tyres on the road, exhaust pipes, headlights
  const mark = (x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); body.add(o); return o; };
  const rearW = wheels.filter((w) => w.rear); const tyreX = rearW.length ? Math.max(...rearW.map((w) => Math.abs(w.c.x))) : W * 0.42, tyreZ = rearW.length ? rearW[0].c.z : back + CAR_LEN * 0.2;
  const tyres = [mark(tyreX, 0.05, tyreZ), mark(-tyreX, 0.05, tyreZ)];
  const pipes = [mark(W * 0.08, H * 0.27, back + 0.03), mark(-W * 0.08, H * 0.27, back + 0.03)];
  const heads = [mark(W * 0.36, H * 0.48, front - 0.12), mark(-W * 0.36, H * 0.48, front - 0.12)];
  // headlight flares (soft light, no lines) and a soft shadow + coloured glow on the road under the car
  const flareM = new THREE.SpriteMaterial({ map: T.glow, color: new THREE.Color(1.6, 1.7, 2.0), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const flares = heads.map((h) => { const s = new THREE.Sprite(flareM); s.scale.setScalar(0.5); h.add(s); return s; });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.5, CAR_LEN * 1.15), new THREE.MeshBasicMaterial({ map: T.shadow, transparent: true, depthWrite: false, opacity: 0.8 }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.01; rig.add(shadow);
  const under = new THREE.Mesh(new THREE.PlaneGeometry(W * 2.2, CAR_LEN * 1.6), new THREE.MeshBasicMaterial({ map: T.glow, color: new THREE.Color(1.1, 0.08, 0.22), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  under.rotation.x = -Math.PI / 2; under.position.y = 0.02; rig.add(under);
  // lights: a white light that sweeps over the paint, a red light behind the car when it brakes
  const sweep = new THREE.PointLight(0xffffff, 0, 6, 1.6); root.add(sweep);
  const brakeL = new THREE.PointLight(0xff2030, 0, 3, 2); brakeL.position.set(0, H * 0.5, back - 0.4); body.add(brakeL);
  const fireL = new THREE.PointLight(0xff7a20, 0, 3, 2); fireL.position.set(0, H * 0.3, back - 0.3); body.add(fireL);

  const smoke = new Puffs(520, T.puff, false), fire = new Puffs(260, T.dot, true);
  root.add(smoke.pts, fire.pts);
  const R = Math.random, v = new THREE.Vector3(), dir = new THREE.Vector3(), up = new THREE.Vector3();
  const cSmoke0 = new THREE.Color(0.86, 0.85, 0.87), cSmoke1 = new THREE.Color(0.46, 0.44, 0.52);
  const cF0 = new THREE.Color(3.2, 2.6, 1.6), cF1 = new THREE.Color(1.6, 0.25, 0.05), cSp = new THREE.Color(3, 1.9, 0.6), cBlue = new THREE.Color(0.6, 1.0, 2.6);
  const puffSmoke = (rate, dt, push) => { // tyre smoke from both rear tyres
    let n = rate * dt; while (n > 0) { if (n < 1 && R() > n) break; n -= 1;
      const t = tyres[(R() * 2) | 0]; t.getWorldPosition(v); root.worldToLocal(v);
      dir.set((R() - 0.5) * 0.9, 0.25 + R() * 0.45, (R() - 0.5) * 0.9).add(push);
      smoke.emit(v, dir, 1.2 + R() * 1.0, 0.3 + R() * 0.2, 1.2 + R() * 0.8, cSmoke0, cSmoke1, 0.26 + R() * 0.14, -0.12, 0.965); }
  };
  const flame = (n, power) => { // flames out of the exhaust, backwards
    body.updateMatrixWorld(true); up.set(0, 0, -1).transformDirection(body.matrixWorld); // the car's back, in gift units (root has no rotation)
    for (let i = 0; i < n; i++) { const p = pipes[i % 2]; p.getWorldPosition(v); root.worldToLocal(v); const s = (2.2 + R() * 2.4) * power;
      dir.copy(up).multiplyScalar(s).add(new THREE.Vector3((R() - 0.5) * 0.5, (R() - 0.3) * 0.4, (R() - 0.5) * 0.5));
      fire.emit(v, dir, 0.1 + R() * 0.16, 0.28 * power + R() * 0.12, 0.08, R() < 0.2 ? cBlue : cF0, cF1, 0.95, 0, 0.9); }
  };
  const sparks = (n) => { for (let i = 0; i < n; i++) { const p = pipes[i % 2]; p.getWorldPosition(v); root.worldToLocal(v); dir.copy(up).multiplyScalar(1 + R() * 2).add(new THREE.Vector3((R() - 0.5) * 2, R() * 2.2, (R() - 0.5) * 2)); fire.emit(v, dir, 0.4 + R() * 0.5, 0.07, 0.03, cSp, cF1, 1, 4.5, 0.99); } };

  // the timeline, in seconds (CAR_SECONDS long); heading 0 = nose to the camera, -PI/2 = nose to the left
  const HOLD0 = -0.85, HOLD1 = -0.45, DR = 0.75, LAUNCH = -Math.PI / 2 + 0.55;
  const driftHead = (ph) => Math.atan2(-Math.cos(ph), -Math.sin(ph)) - 0.8;
  const pose = (t) => { // where the car is and where its nose points at time t
    if (t < 1.3) { const k = sm(0, 1.3, t), e = 1 - Math.pow(1 - Math.min(1, t / 1.3), 2.4); return [lerp(7.5, 0, e), 0, lerp(-0.4, 0, k), angLerp(-Math.PI / 2, HOLD0, sm(0.75, 1.3, t))]; }
    if (t < 3.35) return [0, 0, 0, lerp(HOLD0, HOLD1, sm(1.3, 3.35, t))];
    if (t < 5.45) { const k = sm(3.35, 5.45, t), ph = k * Math.PI * 2, hd = driftHead(ph); return [-DR * Math.sin(ph), 0, DR * (Math.cos(ph) - 1), angLerp(HOLD1, hd, sm(3.35, 3.7, t))]; }
    const h = angLerp(driftHead(Math.PI * 2), LAUNCH, sm(5.45, 5.85, t)); if (t < 5.95) return [0, 0, 0, h];
    const s = t - 5.95, d = 1.2 * s * s * s + 3.2 * s * s; return [Math.sin(LAUNCH) * d, 0, Math.cos(LAUNCH) * d, h];
  };
  let tt = 0, lastX = 0, lastZ = 0, popT = [1.95, 2.05, 2.9, 3.0, 5.2], popI = 0;
  root.userData.tick = (dt, e, p) => {
    tt = (p == null ? tt + dt : p * CAR_SECONDS); dt = Math.min(dt, 0.05);
    const [x, , z, h] = pose(tt); rig.position.x = x; rig.position.z = z; rig.rotation.y = h;
    const sp = Math.hypot(x - lastX, z - lastZ) / Math.max(dt, 1e-3); lastX = x; lastZ = z;
    // body: squat when it revs or launches, dive when it brakes, roll in the drift, a little engine shake
    const rev = Math.max(sm(1.6, 1.8, tt) * (1 - sm(1.95, 2.25, tt)), sm(2.5, 2.7, tt) * (1 - sm(2.85, 3.15, tt)));
    const brake = sm(0.7, 0.9, tt) * (1 - sm(1.25, 1.55, tt)), drift = sm(3.4, 3.8, tt) * (1 - sm(5.2, 5.5, tt)), burn = sm(5.5, 5.7, tt) * (1 - sm(5.95, 6.1, tt)), go = sm(5.95, 6.2, tt);
    const shake = (tt > 1.3 && tt < 6.2 ? 0.004 + rev * 0.012 + burn * 0.015 : 0) * (R() - 0.5);
    body.rotation.x = -rev * 0.035 - burn * 0.04 - go * 0.05 * (1 - sm(6.6, 7.2, tt)) + brake * 0.05 + shake; // front up = negative
    body.rotation.z = drift * 0.07 + shake * 0.5; body.position.y = Math.abs(shake) * 0.3;
    root.userData.shakeNow = rev * 0.012 + burn * 0.02 + go * 0.03 * (1 - sm(6.3, 7, tt));
    // wheels turn with the speed; in the burnout they spin in place
    const spin = burn > 0.05 ? 28 : sp / wheelR * (drift > 0.1 ? 1.4 : 1); for (const w of wheels) { w.a += (w.rear || burn < 0.05 ? spin : sp / wheelR) * dt; w.piv.quaternion.setFromAxisAngle(w.ax, w.a); }
    // lights: headlights bright, flash on the revs; tail lights red when braking
    const flash = 0.55 + rev * 0.9 + go * 0.4; for (const m of lights) m.emissiveIntensity = 2 + flash * 2; for (const f of flares) f.scale.setScalar((0.45 + flash * 0.55) * (0.95 + R() * 0.1));
    flareM.opacity = Math.min(1, 0.5 + flash * 0.4);
    const br = Math.max(brake, sm(5.45, 5.6, tt) * (1 - sm(5.9, 6.0, tt))); for (const m of tails) m.emissiveIntensity = 0.5 + br * 3; brakeL.intensity = br * 3;
    under.material.opacity = (0.16 + drift * 0.22 + rev * 0.2 + Math.sin(tt * 6) * 0.03) * (1 - sm(6.4, 7, tt));
    // a white light sweeps over the paint from side to side
    const sw = (tt * 0.55) % 1; sweep.position.set(lerp(-3.5, 3.5, sw) + x, GROUND + 2.6, z + 2.2); sweep.intensity = 14 * Math.sin(sw * Math.PI);
    // smoke: braking, drift and burnout; flames: revs, pops and launch
    up.set(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), h);
    if (brake > 0.2) puffSmoke(50 * brake, dt, up.clone().multiplyScalar(-1.2));
    if (drift > 0.05) puffSmoke(70 * drift, dt, up.clone().multiplyScalar(0.8));
    if (burn > 0.05 || (go > 0 && tt < 6.6)) puffSmoke(burn > 0.05 ? 110 : 60, dt, up.clone().multiplyScalar(1.6));
    if (rev > 0.6) flame(Math.ceil(70 * dt), 0.8);
    if (go > 0.05 && tt < 6.9) flame(Math.ceil(110 * dt), 1.15);
    while (popI < popT.length && tt >= popT[popI]) { flame(26, 1.2); sparks(14); popI++; }
    const fl = Math.max(rev > 0.6 ? 0.8 : 0, go > 0.05 && tt < 6.9 ? 1 : 0); fireL.intensity = fl * (2.5 + R() * 2);
    smoke.step(dt); fire.step(dt);
    // the shadow fades as the car leaves
    shadow.material.opacity = 0.8 * (1 - sm(6.6, 7.3, tt));
  };
  root.userData.tick(0.016, 0, 0);
  return root;
}

registerAsset('gift_stingray', () => buildCar());
