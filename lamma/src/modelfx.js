// Effects written into a model's own materials (onBeforeCompile), for models that have no skeleton:
//  - rig:  a dragon rig done in the vertex shader on one solid mesh (no bones): the wings beat in two joints
//          (shoulder, then elbow a little later, so the tips whip), the tail waves, the neck rears up and lunges
//          when it breathes fire, the legs paddle. All of it is our own motion, written here.
//  - ice:  the skin turns to frosted blue ice (dark parts deep blue, light parts white frost), with a cold glow
// rig R (in the model's own units, the glTF scene space; the head points to +x, the wings spread along z):
//   wing: z0, z1 (shoulder bend from |z| z0 to z1), y0, y1 (only above y0), py, pz (shoulder line), ez (elbow |z|)
//   tail: tx (the tail starts at x < tx)
//   head: hx, hy (neck pivot), x0, x1 (the head and neck are x > x0)
//   legs: ly (feet are y < ly)
import * as THREE from 'three';

const f = (v) => (+v).toFixed(4);
function rigGLSL(R) {
  return `
uniform mat4 uM, uMi; uniform float uT, uF1, uF2, uTail; uniform vec2 uHead;
void rotYZ(inout vec3 p, inout vec3 n, float py, float pz, float a){ float c = cos(a), s = sin(a); float dz = p.z - pz, dy = p.y - py;
  p.y = py + dz * s + dy * c; p.z = pz + dz * c - dy * s; n = vec3(n.x, n.z * s + n.y * c, n.z * c - n.y * s); }
void rotXY(inout vec3 p, inout vec3 n, float px, float py, float a){ float c = cos(a), s = sin(a); float dx = p.x - px, dy = p.y - py;
  p.x = px + dx * c - dy * s; p.y = py + dx * s + dy * c; n = vec3(n.x * c - n.y * s, n.x * s + n.y * c, n.z); }
void rotXZ(inout vec3 p, inout vec3 n, float px, float a){ float c = cos(a), s = sin(a); float dx = p.x - px;
  p.x = px + dx * c + p.z * s; p.z = -dx * s + p.z * c; n = vec3(n.x * c + n.z * s, n.y, -n.x * s + n.z * c); }
void dfm(inout vec3 p, inout vec3 n){
  vec3 p0 = p; float sz = sign(p0.z), az = abs(p0.z);
  float wing = smoothstep(${f(R.z0)}, ${f(R.z1)}, az) * smoothstep(${f(R.y0)}, ${f(R.y1)}, p0.y);
  float tip = smoothstep(${f(R.ez)}, ${f(R.ez + 0.1)}, az) * wing;
  float s = max(0., ${f(R.tx)} - p0.x), tail = smoothstep(0., 0.1, s) * (1. - wing);
  float head = smoothstep(${f(R.x0)}, ${f(R.x1)}, p0.x) * smoothstep(${f(R.hy - 0.12)}, ${f(R.hy)}, p0.y) * (1. - smoothstep(${f(R.z0)}, ${f(R.z0 + 0.04)}, az));
  float leg = smoothstep(${f(R.ly)}, ${f(R.ly - 0.1)}, p0.y) * (1. - tail) * (1. - wing);
  // wings: the outer part bends at the elbow first, then the whole wing turns at the shoulder
  if (tip > 0.) rotYZ(p, n, ${f(R.py)}, sz * ${f(R.ez)}, uF2 * tip * sz);
  if (wing > 0.) rotYZ(p, n, ${f(R.py)}, sz * ${f(R.pz)}, uF1 * wing * sz);
  // tail: a travelling wave, bigger toward the tip
  if (tail > 0.) { p.z += uTail * pow(s, 1.3) * sin(uT * 2.6 - s * 7.) * tail; p.y += uTail * 0.45 * s * sin(uT * 1.9 - s * 5. + 1.) * tail; }
  // neck and head: rear up / lunge (pitch) and look around (yaw)
  if (head > 0.) { rotXY(p, n, ${f(R.hx)}, ${f(R.hy)}, uHead.x * head); rotXZ(p, n, ${f(R.hx)}, uHead.y * head); }
  // legs paddle a little
  if (leg > 0.) p.x += leg * 0.018 * sin(uT * 3.1 + p0.z * 30. + p0.x * 12.);
}
`;
}
const ICE = `
float l = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
diffuseColor.rgb = mix(vec3(0.12, 0.36, 0.74) * (0.55 + 2.2 * l), vec3(0.84, 0.95, 1.0), smoothstep(0.28, 0.62, l));
`;

export function modelFx(model, { rig = null, ice = false } = {}) {
  const U = { uT: { value: 0 }, uF1: { value: 0 }, uF2: { value: 0 }, uTail: { value: 0 }, uHead: { value: new THREE.Vector2() } };
  model.updateMatrixWorld(true);
  const inv = model.matrixWorld.clone().invert(), code = rig ? rigGLSL(rig) : '';
  model.traverse((o) => {
    if (!o.isMesh) return;
    const M = inv.clone().multiply(o.matrixWorld), Mi = M.clone().invert();
    o.material = [].concat(o.material).map((m0) => {
      const m = m0.clone();
      if (ice) { m.roughness = 0.28; m.metalness = 0.15; m.envMapIntensity = 2.2; m.emissive = new THREE.Color(0x2a6cff); m.emissiveIntensity = 0.18; if ('clearcoat' in m) { m.clearcoat = 0.8; m.clearcoatRoughness = 0.15; } }
      m.onBeforeCompile = (sh) => {
        if (rig) {
          Object.assign(sh.uniforms, U, { uM: { value: M }, uMi: { value: Mi } });
          sh.vertexShader = code + sh.vertexShader
            .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n{ vec3 mp = (uM * vec4(position, 1.)).xyz, mn = mat3(uM) * objectNormal; dfm(mp, mn); objectNormal = normalize(mat3(uMi) * mn); }')
            .replace('#include <begin_vertex>', '#include <begin_vertex>\n{ vec3 mp = (uM * vec4(transformed, 1.)).xyz, mn = vec3(0., 1., 0.); dfm(mp, mn); transformed = (uMi * vec4(mp, 1.)).xyz; }');
        }
        if (ice) sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n' + ICE);
      };
      m.customProgramCacheKey = () => 'modelfx' + (rig ? 'R' : '') + (ice ? 'I' : '');
      return m;
    });
    if (o.material.length === 1) o.material = o.material[0];
    if (rig) o.frustumCulled = false;
  });
  // the motion: t = seconds, p = progress of the show 0..1, breath = breathing fire now
  const sm = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  let ph = 0, last = 0, rear = 0, lunge = 0;
  const upd = (t, p = 0.5, breath = false, manual = null) => {
    if (!rig) return;
    const dt = Math.max(0, Math.min(0.1, t - last)); last = t; const k = rig.speed || 1;
    if (manual) { U.uT.value = t; U.uF1.value = manual.f1 ?? 0; U.uF2.value = manual.f2 ?? 0; U.uTail.value = manual.tail ?? 0; U.uHead.value.set(manual.hp ?? 0, manual.hy ?? 0); return; }
    // wing beat: strong and fast when it is born, calm while it hovers, wide and slow while it comes close or breathes
    const born = 1 - sm(0.1, 0.2, p), close = sm(0.34, 0.42, p) * (1 - sm(0.7, 0.8, p));
    const speed = (4.2 + born * 3 - close * 1.4) * k, amp = 0.5 + born * 0.25 - close * 0.18, bias = 0.06 + close * 0.2 + (breath ? 0.12 : 0);
    ph += dt * speed;
    U.uF1.value = bias + amp * Math.sin(ph); U.uF2.value = (0.1 + 0.55 * amp * Math.sin(ph - 0.9)) * (rig.tip ?? 1); // the tip follows the shoulder a little later
    U.uT.value = t; U.uTail.value = (0.22 + (breath ? 0.1 : 0) + born * 0.1) * (rig.tailAmp ?? 1);
    // neck: rears up just before each breath, lunges forward while breathing, otherwise looks around slowly
    const pre = (P0) => sm(P0 - 0.06, P0, p) * (1 - sm(P0, P0 + 0.02, p)); // (a stray "0 * undefined" here once made the head NaN: it vanished)
    rear += ((pre(0.3) + pre(0.66)) * 0.32 - rear) * Math.min(1, dt * 8);
    lunge += ((breath ? -0.16 + Math.sin(t * 22) * 0.02 : 0) - lunge) * Math.min(1, dt * 7);
    U.uHead.value.set(rear + lunge + Math.sin(t * 1.3) * 0.05, Math.sin(t * 0.7) * 0.16 * (breath ? 0.4 : 1));
    if (!Number.isFinite(U.uHead.value.x + U.uHead.value.y)) U.uHead.value.set(0, 0);
  };
  // where a point of the head is now (model units): the same neck turn as the shader, so the fire leaves the real mouth
  upd.head = (v) => {
    if (!rig) return v; const a = U.uHead.value.x, b = U.uHead.value.y, px = rig.hx, py = rig.hy;
    let dx = v.x - px, dy = v.y - py; const x1 = px + dx * Math.cos(a) - dy * Math.sin(a), y1 = py + dx * Math.sin(a) + dy * Math.cos(a);
    dx = x1 - px; return new THREE.Vector3(px + dx * Math.cos(b) + v.z * Math.sin(b), y1, -dx * Math.sin(b) + v.z * Math.cos(b));
  };
  upd.beat = () => Math.sin(ph); // the wing beat (+1 = wings up), for the body to rise and fall with it
  return upd;
}
