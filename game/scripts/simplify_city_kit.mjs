// Second step after build_city_kit.py: lower the triangle count of the heavy kit pieces (window frames)
// with meshoptimizer's simplifier (2 cm error).
// usage: node scripts/simplify_city_kit.mjs assets/city   (needs `npm i meshoptimizer` somewhere on NODE_PATH)
import fs from 'fs';
import path from 'path';
import { MeshoptSimplifier } from 'meshoptimizer';

const dir = process.argv[2];
const meta = JSON.parse(fs.readFileSync(path.join(dir, 'kit.json')));
const bin = fs.readFileSync(path.join(dir, 'kit.bin'));

const buf = bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength);
const P = meta.parts;
const pos = new Float32Array(buf, P.pos[0], P.pos[1]), idx = new Uint16Array(buf, P.idx[0], P.idx[1]);
await MeshoptSimplifier.ready;
const out = [];
let before = 0, after = 0;
for (const [name, e] of Object.entries(meta.pieces)) {
  const [v0, vn] = e.v, [i0, inn] = e.i;
  const ind = new Uint32Array(idx.subarray(i0, i0 + inn));
  const vp = pos.slice(v0 * 3, (v0 + vn) * 3);
  let res = ind;
  if (inn / 3 > 120) {
    const target = Math.max(60 * 3, Math.floor(inn * 0.3 / 3) * 3);
    [res] = MeshoptSimplifier.simplify(ind, vp, 3, target, 0.02, []);
  }
  before += inn / 3; after += res.length / 3;
  e.i = [out.reduce((a, r) => a + r.length, 0), res.length];
  out.push(res);
}
const all = new Uint16Array(out.reduce((a, r) => a + r.length, 0));
let o = 0; for (const r of out) { all.set(r, o); o += r.length; }
// rebuild the bin: pos, uv, idx, nrm, kind
const take = (k, T) => new T(buf, P[k][0], P[k][1]);
const arrays = [['pos', take('pos', Float32Array)], ['uv', take('uv', Float32Array)], ['idx', all], ['nrm', take('nrm', Int8Array)], ['kind', take('kind', Uint8Array)]];
const chunks = []; let off = 0; const parts = {};
for (const [k, a] of arrays) {
  const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), pad = (4 - (b.length % 4)) % 4;
  parts[k] = [off, a.length]; chunks.push(b, Buffer.alloc(pad)); off += b.length + pad;
}
meta.parts = parts; meta.tris = after; meta.simplified = true;
// the geometry goes into kit.json as base64 (the web host serves .json, not .bin)
meta.bin = Buffer.concat(chunks).toString('base64');
fs.rmSync(path.join(dir, 'kit.bin'));
fs.writeFileSync(path.join(dir, 'kit.json'), JSON.stringify(meta));
console.log('tris', before, '->', after);
for (const n of ['Trim_Window', 'Brick_Window_Trim_Single', 'Metal_FullWindow', 'Brick_Window_Square_Single', 'Metal_Window_Half', 'Metal_FirstFloor_Window', 'Cornice_Trim_Center']) console.log(n, meta.pieces[n].i[1] / 3);
