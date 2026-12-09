// City buildings made of the modular "Downtown City MegaKit" by Quaternius (CC0).
// The kit is packed by scripts/build_city_kit.py into assets/city (kit.json with the geometry in base64, kit.jpg).
// Every block gets one merged mesh drawn with a single toon material that reads a texture array.
// Far blocks hide their kit mesh: a plain textured box (built in world.js) stands in for them.
import * as THREE from 'three';
import { G, R, pick } from './core.js';
import { ramp , REAL } from './toon.js';

let KIT = null;
export const hasKit = () => !!KIT;

export async function loadKit(base = 'city/') {
  try {
    const [meta, img] = await Promise.all([
      fetch(base + 'kit.json').then((r) => { if (!r.ok) throw new Error('kit.json ' + r.status); return r.json(); }),
      new Promise((ok, bad) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => bad(new Error('kit.jpg')); im.src = base + 'kit.jpg'; }),
    ]);
    // the geometry travels inside kit.json as base64
    const raw = atob(meta.bin), bin = new Uint8Array(raw.length).buffer, bv = new Uint8Array(bin);
    for (let i = 0; i < raw.length; i++) bv[i] = raw.charCodeAt(i);
    const p = meta.parts;
    const A = (T, k) => new T(bin, p[k][0], p[k][1]);
    KIT = { meta, pos: A(Float32Array, 'pos'), uv: A(Float32Array, 'uv'), idx: A(Uint16Array, 'idx'), nrm: A(Int8Array, 'nrm'), kind: A(Uint8Array, 'kind') };
    // the atlas is a 4x4 grid of 512 px tiles: copy it into the layers of a texture array
    const T = img.width / 4, c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
    const n = 16, data = new Uint8Array(T * T * 4 * n);
    // glTF texture coords start at the top row, like the image: copy the tiles as they are
    for (let l = 0; l < n; l++) data.set(g.getImageData((l % 4) * T, Math.floor(l / 4) * T, T, T).data, l * T * T * 4);
    const tex = new THREE.DataArrayTexture(data, T, T, n);
    tex.format = THREE.RGBAFormat; tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true; tex.anisotropy = 4; tex.needsUpdate = true;
    KIT.tex = tex;
    KIT.mat = makeMat(tex);
    return true;
  } catch (e) {
    console.warn('city kit not loaded, plain buildings instead', e);
    KIT = null;
    return false;
  }
}

// toon material; per vertex: kit = (kind, layer, lit), kuv = texture coords, color = tint
const U = { kitTex: { value: null }, kitNight: { value: 0 } };
function makeMat(tex) {
  U.kitTex.value = tex;
  const m = REAL ? new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.82, metalness: 0 }) : new THREE.MeshToonMaterial({ color: 0xffffff, vertexColors: true, gradientMap: ramp });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.kitTex = U.kitTex; sh.uniforms.kitNight = U.kitNight;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 kit;\nattribute vec2 kuv;\nvarying vec2 vKuv;\nvarying vec3 vKit;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvKuv = kuv; vKit = kit;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nprecision highp sampler2DArray;\nuniform sampler2DArray kitTex;\nuniform float kitNight;\nvarying vec2 vKuv;\nvarying vec3 vKit;')
      .replace('#include <map_fragment>', 'diffuseColor.rgb *= texture(kitTex, vec3(vKuv, floor(vKit.y + 0.5))).rgb;')
      .replace('#include <emissivemap_fragment>', 'if (vKit.x > 7.5) totalEmissiveRadiance += diffuseColor.rgb * (0.35 + vKit.z * kitNight * 2.2);');
  };
  m.customProgramCacheKey = () => 'citykit1';
  return m;
}
export function setCityNight(n) { U.kitNight.value = n; }

// ---------------------------------------------------------------- building recipes
// pieces are 2 m wide and 3 m tall, face at local z = 0 looking to +z, wall going in to z = -0.2
const STYLES = {
  brick: {
    plain: 'Brick_Plain_3', wins: [['Brick_Window_Square_Single', 'Brick_Window_Square_Single'], ['Brick_Window_Trim_Single', 'Brick_Plain_3']],
    shop: ['Metal_FirstFloor_Window'], gwall: 'Brick_BottomTrim', door: ['DoorFrame_Wooden', 'DoorFrame_Metal_Single'],
    corner: ['Brick_CornerColumn_Bottom', 'Brick_CornerColumn_Center', 'Brick_CornerColumn_Top'], cornerAt: true, cornice: 'Cornice_Brick_Center', corniceH: 1,
  },
  metal: {
    plain: 'Metal_Plain_3', wins: [['Metal_FullWindow', 'Metal_FullWindow'], ['Metal_Window_Half', 'Metal_FullWindow']],
    shop: ['Metal_FirstFloor_Window'], gwall: 'Metal_FirstFloor_Wall', door: ['DoorFrame_Metal_Single'],
    corner: ['Metal_Column_Bottom', 'Metal_Column_Center', 'Metal_Column_Top'], cornerAt: false, cornice: 'Cornice_Metal_Center', corniceH: 1,
  },
  trim: {
    plain: 'Trim_Plain_3', wins: [['Trim_Window', 'Trim_Plain_3'], ['Trim_Window', 'Trim_Window']],
    shop: ['Trim_FirstFloor_Window_001'], gwall: 'Trim_FirstFloor_Wall', door: ['DoorFrame_Trim', 'DoorFrame_Wooden'],
    corner: ['Trim_Column_Bottom', 'Trim_Column_Center', 'Trim_Column_Top'], cornerAt: false, cornice: 'Cornice_Trim_Center', corniceH: 1,
  },
};
// colours: wall tint (multiplies the brick / trim texture), trim, accent (green trim pieces)
const WALLS = {
  brick: ['#ffffff', '#f0d8c8', '#d9b49a', '#ffe0c0', '#c8a48a', '#e8c8a8'],
  metal: ['#ffffff', '#e8eef4', '#d8d0c4'],
  trim: ['#ffffff', '#f4e2c8', '#ffd8b0', '#e0e8e0', '#f0c8b8', '#d8e4f0'],
};
const ACCENT = ['#5f8a6a', '#8a3a32', '#2f4a6a', '#3a3a40', '#7a5a2a'];

// the picture behind each window: two lit rooms and a dark one (layers of the atlas)
const ROOMS = [8, 8, 9, 9, 9, 10];

export function pickStyle(big) {
  const s = R();
  return big ? (s < 0.4 ? 'metal' : s < 0.75 ? 'brick' : 'trim') : (s < 0.5 ? 'brick' : s < 0.8 ? 'trim' : 'metal');
}

const faceInfo = (B, f) => {
  if (f === '+z') return { ox: B.x0, oz: B.z1, ax: 1, az: 0, nx: 0, nz: 1, len: B.x1 - B.x0 };
  if (f === '-z') return { ox: B.x1, oz: B.z0, ax: -1, az: 0, nx: 0, nz: -1, len: B.x1 - B.x0 };
  if (f === '+x') return { ox: B.x1, oz: B.z1, ax: 0, az: -1, nx: 1, nz: 0, len: B.z1 - B.z0 };
  return { ox: B.x0, oz: B.z0, ax: 0, az: 1, nx: -1, nz: 0, len: B.z1 - B.z0 };
};

// lay out the pieces of one building: list of [piece, rotY, x, y, z, tint, lit]
export function planBuilding(B, out, shops) {
  const S = STYLES[B.kit], y0 = 0.22, F = B.floors;
  const tint = { wall: new THREE.Color(pick(WALLS[B.kit])), trim: new THREE.Color(pick(['#ffffff', '#f2f0ea', '#e8e4dc'])), acc: new THREE.Color(pick(ACCENT)) };
  const pat = pick(S.wins);
  const blocked = (G.targets || []).filter((t) => Math.abs(t.x - (B.x0 + B.x1) / 2) < (B.x1 - B.x0) / 2 + 3 && Math.abs(t.z - (B.z0 + B.z1) / 2) < (B.z1 - B.z0) / 2 + 3);
  for (const f of ['+x', '-x', '+z', '-z']) {
    const s = faceInfo(B, f), n = Math.round(s.len / 2), ry = Math.atan2(s.nx, s.nz), outer = B.faces.includes(f);
    const doorAt = outer ? Math.floor(n / 2) : -1;
    for (let k = 0; k < n; k++) {
      const a = k * 2 + 1, x = s.ox + s.ax * a, z = s.oz + s.az * a;
      const nearTarget = blocked.some((t) => Math.hypot((t.ox ?? t.x) - (x + s.nx * 1.3), (t.oz ?? t.z) - (z + s.nz * 1.3)) < 3.4);
      const opening = B.room && B.room.f === f && a > B.room.a0 && a < B.room.a1; // the shop's glass front goes here
      for (let fl = 0; fl < F; fl++) {
        let p;
        if (!outer) p = fl < 2 ? 'Brick_Plain_3' : (KIT.meta.pieces['LP_' + pat[k % 2]] ? 'LP_' + pat[k % 2] : 'Brick_Plain_3');
        else if (fl === 0) {
          if (opening) continue;
          if (nearTarget) p = S.gwall;
          else if (k === doorAt) p = pick(S.door);
          else if (R() < 0.7) { p = pick(S.shop); if (R() < 0.45) shops.push([x + s.nx * 0.6, z + s.nz * 0.6, ry, pick(['#b23a3a', '#2f6f8f', '#c98b2b', '#3f7f4f', '#7a3f8f', '#d9d2c0'])]); }
          else p = S.gwall;
        } else { p = pat[k % 2]; if (fl >= 2 && KIT.meta.pieces['LP_' + p]) p = 'LP_' + p; }
        out.push([p, ry, x, y0 + fl * 3, z, tint, R() < 0.5 ? 1 : 0, ROOMS[Math.floor(R() * ROOMS.length)]]);
      }
      out.push([S.cornice, ry, x, y0 + F * 3, z, tint, 0]);
    }
  }
  // corners: bottom / middle / top column pieces
  const C = [[B.x1, B.z1, 0], [B.x0, B.z1, -Math.PI / 2], [B.x0, B.z0, Math.PI], [B.x1, B.z0, Math.PI / 2]];
  for (const [x, z, ry] of C) for (let fl = 0; fl < F; fl++) out.push([fl === 0 ? S.corner[0] : fl === F - 1 ? S.corner[2] : S.corner[1], ry, x, y0 + fl * 3, z, tint, 0]);
}

// merge the pieces of one block into a single mesh
const KIND_W = 0, KIND_PALE = 1, KIND_IN = 2, KIND_TRIM = 3, KIND_DARK = 4, KIND_GREEN = 5;
const cIn = new THREE.Color(0.5, 0.48, 0.46), cDark = new THREE.Color(0.28, 0.28, 0.3), cOne = new THREE.Color(1, 1, 1), cPale = new THREE.Color(1, 0.97, 0.92);
export function mergeBlock(list) {
  const P = KIT.meta.pieces;
  let nv = 0, ni = 0;
  const st = (G.kitStat = G.kitStat || {});
  for (const it of list) { const e = P[it[0]]; if (!e) continue; nv += e.v[1]; ni += e.i[1]; st[it[0]] = (st[it[0]] || 0) + e.i[1] / 3; }
  const pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), colr = new Float32Array(nv * 3), kit = new Uint8Array(nv * 3);
  const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  let v = 0, i = 0;
  for (const [name, ry, x, y, z, tint, lit, room] of list) {
    const e = P[name]; if (!e) continue;
    const c = Math.cos(ry), s = Math.sin(ry), [v0, vn] = e.v, [i0, inn] = e.i;
    for (let k = 0; k < vn; k++) {
      const q = v0 + k, o = (v + k) * 3;
      const px = KIT.pos[q * 3], py = KIT.pos[q * 3 + 1], pz = KIT.pos[q * 3 + 2];
      pos[o] = x + px * c + pz * s; pos[o + 1] = y + py; pos[o + 2] = z - px * s + pz * c;
      const nx = KIT.nrm[q * 3] / 127, ny = KIT.nrm[q * 3 + 1] / 127, nz = KIT.nrm[q * 3 + 2] / 127;
      nrm[o] = nx * c + nz * s; nrm[o + 1] = ny; nrm[o + 2] = -nx * s + nz * c;
      uv[(v + k) * 2] = KIT.uv[q * 2]; uv[(v + k) * 2 + 1] = KIT.uv[q * 2 + 1];
      const kd = KIT.kind[q * 2];
      const cc = kd === KIND_W ? tint.wall : kd === KIND_PALE ? cPale : kd === KIND_IN ? cIn : kd === KIND_TRIM ? tint.trim : kd === KIND_DARK ? cDark : kd === KIND_GREEN ? tint.acc : cOne;
      colr[o] = cc.r; colr[o + 1] = cc.g; colr[o + 2] = cc.b;
      const win = kd === 8 && room !== undefined;
      kit[o] = kd; kit[o + 1] = win ? room : KIT.kind[q * 2 + 1]; kit[o + 2] = lit && !(win && room === 10) ? 255 : 0;
    }
    for (let k = 0; k < inn; k++) idx[i + k] = KIT.idx[i0 + k] + v;
    v += vn; i += inn;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  g.setAttribute('kuv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.BufferAttribute(colr, 3));
  // kind and layer as plain numbers, the lit flag as 0..1
  const ka = new Float32Array(nv * 3);
  for (let k = 0; k < nv; k++) { ka[k * 3] = kit[k * 3]; ka[k * 3 + 1] = kit[k * 3 + 1]; ka[k * 3 + 2] = kit[k * 3 + 2] / 255; }
  g.setAttribute('kit', new THREE.BufferAttribute(ka, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeBoundingSphere(); g.computeBoundingBox();
  const m = new THREE.Mesh(g, KIT.mat);
  m.castShadow = false; m.receiveShadow = true; m.userData.toon = true;
  return { mesh: m, tris: ni / 3 };
}

// show the detailed kit only near the camera
const blocks = [];
let near = 150;
export function addKitBlock(mesh, cx, cz) { blocks.push({ mesh, cx, cz }); }
export function setKitRange(r) { near = r; }
export function updateCity(cam) {
  for (const b of blocks) b.mesh.visible = Math.hypot(b.cx - cam.position.x, b.cz - cam.position.z) < near;
}
