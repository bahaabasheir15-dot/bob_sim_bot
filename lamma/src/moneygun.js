// The money gun gift (مسدس الفلوس): a polished gold pistol with an emerald grip and a stack of bills in a crystal
// tray. During the show it fires: every shot kicks the gun back, flashes at the muzzle and throws a few banknotes
// that spin, flutter and fall. Built with the LuxuryDesignEngine materials and registered as 'gift_gun'.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { createMetalMaterial, createGemMaterial, createOrnamentTexture, registerAsset } from './LuxuryDesignEngine.js';

let billTex = null;
// a banknote drawn in code: green guilloche paper, a gold border, a portrait oval and the value in the corners
function billTexture() {
  if (billTex) return billTex;
  const c = document.createElement('canvas'); c.width = 256; c.height = 120; const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 256, 120); bg.addColorStop(0, '#0f5132'); bg.addColorStop(0.5, '#1f8a55'); bg.addColorStop(1, '#0c4a2c');
  g.fillStyle = bg; g.fillRect(0, 0, 256, 120);
  g.strokeStyle = 'rgba(190,255,210,0.16)'; g.lineWidth = 1; // guilloche waves
  for (let k = 0; k < 14; k++) { g.beginPath(); for (let x = 0; x <= 256; x += 4) { const y = 8 + k * 8 + Math.sin(x * 0.07 + k) * 3; if (x) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); }
  g.strokeStyle = '#e9c46a'; g.lineWidth = 5; g.strokeRect(5, 5, 246, 110);
  g.strokeStyle = 'rgba(233,196,106,0.6)'; g.lineWidth = 1.5; g.strokeRect(13, 13, 230, 94);
  const ov = g.createRadialGradient(128, 60, 6, 128, 60, 40); ov.addColorStop(0, '#d9f7e4'); ov.addColorStop(1, '#2f9a62');
  g.fillStyle = ov; g.beginPath(); g.ellipse(128, 60, 30, 38, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#e9c46a'; g.lineWidth = 3; g.stroke();
  g.fillStyle = '#f5e3a3'; g.font = 'bold 26px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('100', 42, 36); g.fillText('100', 214, 84); g.font = 'bold 34px Georgia, serif'; g.fillStyle = '#0d4d2d'; g.fillText('$', 128, 62);
  billTex = new THREE.CanvasTexture(c); billTex.colorSpace = THREE.SRGBColorSpace; billTex.anisotropy = 4;
  return billTex;
}
let dotTex = null;
function glowDot() {
  if (dotTex) return dotTex;
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.3, 'rgba(255,240,180,0.8)'); q.addColorStop(1, 'rgba(255,200,80,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64);
  dotTex = new THREE.CanvasTexture(c); return dotTex;
}

export function moneyGunModel(theme) {
  const root = new THREE.Group();
  const gold = createMetalMaterial(theme, '#ffc94a'); gold.emissive = new THREE.Color(0x4a2a00); gold.emissiveIntensity = 0.3; gold.envMapIntensity = 1.6;
  const engraved = createMetalMaterial(theme, '#f2b630'); engraved.map = createOrnamentTexture(theme, 'diamonds'); engraved.envMapIntensity = 1.5;
  const dark = createMetalMaterial(theme, '#20162e'); dark.roughness = 0.35; dark.envMapIntensity = 1.2;
  const emerald = createGemMaterial(0x10b981, 0x047857); emerald.flatShading = true; emerald.emissiveIntensity = 0.45; emerald.envMapIntensity = 2.2;
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xeafff4, roughness: 0.02, transmission: 0.6, thickness: 0.2, transparent: true, opacity: 0.35, clearcoat: 1, envMapIntensity: 2.5, depthWrite: false });

  const pivot = new THREE.Group(); root.add(pivot); // stays side-on to the camera while the stage turns the gift
  const gun = new THREE.Group(); pivot.add(gun);
  const slide = new THREE.Mesh(new RoundedBoxGeometry(1.55, 0.36, 0.34, 4, 0.06), engraved); slide.position.set(0.15, 0.26, 0);
  const frame = new THREE.Mesh(new RoundedBoxGeometry(1.25, 0.2, 0.3, 3, 0.05), gold); frame.position.set(0.02, 0.0, 0);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.6, 32), gold); barrel.rotation.z = Math.PI / 2; barrel.position.set(1.15, 0.26, 0);
  const muzzle = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.04, 14, 36), gold); muzzle.rotation.y = Math.PI / 2; muzzle.position.set(1.45, 0.26, 0);
  const bore = new THREE.Mesh(new THREE.CircleGeometry(0.1, 24), new THREE.MeshBasicMaterial({ color: 0x0a0a0a })); bore.rotation.y = Math.PI / 2; bore.position.set(1.452, 0.26, 0);
  const grip = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.95, 0.3, 4, 0.08), dark); grip.position.set(-0.42, -0.38, 0); grip.rotation.z = -0.28;
  const guard = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 10, 28, Math.PI), gold); guard.position.set(0.05, -0.12, 0); guard.rotation.z = Math.PI;
  const trigger = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.06), gold); trigger.position.set(0.02, -0.16, 0); trigger.rotation.z = 0.25;
  const hammer = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.12), gold); hammer.position.set(-0.62, 0.36, 0); hammer.rotation.z = 0.4;
  gun.add(slide, frame, barrel, muzzle, bore, grip, guard, trigger, hammer);
  for (const [x, y] of [[-0.36, -0.15], [-0.48, -0.55]]) for (const z of [0.16, -0.16]) { const e = new THREE.Mesh(new THREE.OctahedronGeometry(0.075), emerald); e.position.set(x, y, z); e.scale.set(1, 1.3, 0.45); gun.add(e); }
  const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.08, 24), gold); pommel.position.set(-0.56, -0.86, 0); pommel.rotation.z = -0.28; gun.add(pommel);
  // the bill tray on top: a crystal window with a stack of banknotes inside
  const tray = new THREE.Mesh(new RoundedBoxGeometry(0.9, 0.24, 0.42, 3, 0.04), glass); tray.position.set(0.05, 0.56, 0);
  const notes = new THREE.Group(); notes.position.set(0.05, 0.47, 0);
  const noteM = new THREE.MeshStandardMaterial({ map: billTexture(), roughness: 0.55, metalness: 0.05, emissive: 0x0a3a20, emissiveIntensity: 0.25 });
  for (let i = 0; i < 7; i++) { const n = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.018, 0.36), noteM); n.position.y = i * 0.026; n.rotation.y = (Math.random() - 0.5) * 0.06; notes.add(n); }
  const trayRim = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.03, 0.46), gold); trayRim.position.set(0.05, 0.69, 0);
  gun.add(tray, notes, trayRim);
  gun.rotation.z = 0.18; gun.position.set(-0.35, -0.05, 0);

  // muzzle flash + light
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowDot(), color: new THREE.Color(0xfff1b0).multiplyScalar(2.4), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  flash.scale.setScalar(0.01); pivot.add(flash);
  const light = new THREE.PointLight(0x8affc0, 0, 5); pivot.add(light);

  // the flying banknotes: one instanced mesh, each note with its own velocity, spin and flutter
  const N = 90, billGeo = new THREE.PlaneGeometry(0.84, 0.4, 6, 1);
  { const p = billGeo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, Math.sin(x * 4) * 0.04); } billGeo.computeVertexNormals(); } // a gentle wave, like real paper
  const billM = new THREE.MeshStandardMaterial({ map: billTexture(), side: THREE.DoubleSide, roughness: 0.6, metalness: 0.05, emissive: 0x0f5132, emissiveIntensity: 0.35 });
  const bills = new THREE.InstancedMesh(billGeo, billM, N); bills.instanceMatrix.setUsage(THREE.DynamicDrawUsage); bills.frustumCulled = false; pivot.add(bills);
  const B = []; const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), P = new THREE.Vector3();
  for (let i = 0; i < N; i++) B.push({ on: false, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Vector3(), w: new THREE.Vector3(), age: 0, life: 1 });
  const hide = () => { for (let i = 0; i < N; i++) { M.makeScale(0, 0, 0); bills.setMatrixAt(i, M); } bills.instanceMatrix.needsUpdate = true; };
  hide();
  const tipLocal = new THREE.Vector3(1.5, 0.26, 0);
  let next = 0, shotT = 0, kick = 0;
  function fire() {
    const tip = gun.localToWorld(tipLocal.clone()); pivot.worldToLocal(tip);
    const dir = new THREE.Vector3(Math.cos(gun.rotation.z), Math.sin(gun.rotation.z), 0);
    for (let k = 0; k < 2; k++) {
      const b = B[next]; next = (next + 1) % N;
      b.on = true; b.age = 0; b.life = 1.6 + Math.random() * 0.9; b.p.copy(tip);
      b.v.copy(dir).multiplyScalar(3.2 + Math.random() * 2.2).add(new THREE.Vector3((Math.random() - 0.5) * 0.8, 0.6 + Math.random() * 1.6, (Math.random() - 0.5) * 2.4));
      b.r.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); b.w.set((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 5, (Math.random() - 0.5) * 6);
    }
    flash.position.copy(tip); flash.scale.setScalar(0.9 + Math.random() * 0.4); flash.material.opacity = 1;
    light.position.copy(tip); light.intensity = 14; kick = 1; shotT = 0;
  }
  root.userData.tick = (dt, e, p) => {
    const par = root.parent; pivot.rotation.y = -(par ? par.rotation.y : 0) + Math.sin(e * 0.0015) * 0.25; // face the camera, with a slow sway
    // shoot between 15% and 85% of the show, faster in the middle
    if (p > 0.15 && p < 0.85) { shotT += dt; const gap = 0.16 - 0.06 * Math.sin(((p - 0.15) / 0.7) * Math.PI); if (shotT > gap) fire(); }
    kick = Math.max(0, kick - dt * 9); gun.position.x = -0.35 - kick * 0.12; gun.rotation.z = 0.18 + kick * 0.12; trigger.rotation.z = 0.25 + kick * 0.5;
    flash.material.opacity = Math.max(0, flash.material.opacity - dt * 9); light.intensity = Math.max(0, light.intensity - dt * 70);
    notes.position.y = 0.47 - kick * 0.02;
    const t = e / 1000; dt = Math.min(dt, 0.05);
    for (let i = 0; i < N; i++) {
      const b = B[i]; if (!b.on) { M.makeScale(0, 0, 0); bills.setMatrixAt(i, M); continue; }
      b.age += dt; if (b.age > b.life) { b.on = false; M.makeScale(0, 0, 0); bills.setMatrixAt(i, M); continue; }
      b.v.y -= 3.2 * dt; b.v.multiplyScalar(1 - 1.6 * dt); // gravity and air: paper slows fast, then drifts down
      b.v.x += Math.sin(t * 3 + i) * 0.6 * dt; // flutter
      b.p.addScaledVector(b.v, dt); b.r.addScaledVector(b.w, dt); b.w.multiplyScalar(1 - 0.8 * dt);
      const sc = Math.min(1, b.age / 0.08) * (b.age > b.life - 0.3 ? (b.life - b.age) / 0.3 : 1);
      Q.setFromEuler(E.set(b.r.x, b.r.y, b.r.z)); S.setScalar(sc); P.copy(b.p); M.compose(P, Q, S); bills.setMatrixAt(i, M);
    }
    bills.instanceMatrix.needsUpdate = true;
  };
  return root;
}
registerAsset('gift_gun', (theme) => moneyGunModel(theme));
