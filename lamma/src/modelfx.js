// Effects written into a model's own materials (onBeforeCompile), for models that have no skeleton:
//  - flap: the vertex shader bends the wings up and down around the shoulders (one solid mesh, no bones)
//  - ice:  the skin turns to frosted blue ice (dark parts deep blue, light parts white frost), with a cold glow
// flap F (in the model's own units, the glTF scene space):
//   z0, z1   the wing starts to bend at |z| = z0 and bends fully from |z| = z1 (wings spread along z)
//   y0, y1   only parts above y0 bend, fully above y1 (keeps legs and tail still)
//   py, pz   the shoulder line: y = py, |z| = pz (the axis the wings turn around, parallel to x)
//   amp, bias, speed   angle = bias + amp * sin(t * speed), in radians
import * as THREE from 'three';

const GLSL = `
uniform float uFlap; uniform mat4 uM, uMi; uniform vec4 uW; uniform vec2 uP;
float flapAng(vec3 p){ return uFlap * smoothstep(uW.x, uW.y, abs(p.z)) * smoothstep(uW.z, uW.w, p.y) * sign(p.z); }
vec3 flapPos(vec3 p){ float f = flapAng(p), c = cos(f), s = sin(f); float pz = sign(p.z) * uP.y, dz = p.z - pz, dy = p.y - uP.x;
  return vec3(p.x, uP.x + dz * s + dy * c, pz + dz * c - dy * s); }
vec3 flapNor(vec3 p, vec3 n){ float f = flapAng(p), c = cos(f), s = sin(f); return vec3(n.x, n.z * s + n.y * c, n.z * c - n.y * s); }
`;
const ICE = `
float l = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
diffuseColor.rgb = mix(vec3(0.12, 0.36, 0.74) * (0.55 + 2.2 * l), vec3(0.84, 0.95, 1.0), smoothstep(0.28, 0.62, l));
`;

export function modelFx(model, { flap = null, ice = false } = {}) {
  const U = { value: 0 };
  model.updateMatrixWorld(true);
  const inv = model.matrixWorld.clone().invert();
  const W = flap ? new THREE.Vector4(flap.z0, flap.z1, flap.y0, flap.y1) : null, PV = flap ? new THREE.Vector2(flap.py, flap.pz) : null;
  model.traverse((o) => {
    if (!o.isMesh) return;
    const M = inv.clone().multiply(o.matrixWorld), Mi = M.clone().invert();
    o.material = [].concat(o.material).map((m0) => {
      const m = m0.clone();
      if (ice) { m.roughness = 0.28; m.metalness = 0.15; m.envMapIntensity = 2.2; m.emissive = new THREE.Color(0x2a6cff); m.emissiveIntensity = 0.18; if ('clearcoat' in m) { m.clearcoat = 0.8; m.clearcoatRoughness = 0.15; } }
      m.onBeforeCompile = (sh) => {
        if (flap) {
          Object.assign(sh.uniforms, { uFlap: U, uM: { value: M }, uMi: { value: Mi }, uW: { value: W }, uP: { value: PV } });
          sh.vertexShader = GLSL + sh.vertexShader
            .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n{ vec3 mp = (uM * vec4(position, 1.)).xyz; objectNormal = normalize(mat3(uMi) * flapNor(mp, mat3(uM) * objectNormal)); }')
            .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = (uMi * vec4(flapPos((uM * vec4(transformed, 1.)).xyz), 1.)).xyz;');
        }
        if (ice) sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n' + ICE);
      };
      m.customProgramCacheKey = () => 'modelfx' + (flap ? 'F' : '') + (ice ? 'I' : '');
      return m;
    });
    if (o.material.length === 1) o.material = o.material[0];
    if (flap) o.frustumCulled = false;
  });
  return (t) => { if (flap) U.value = (flap.bias || 0) + flap.amp * Math.sin(t * (flap.speed || 3.5)); };
}
