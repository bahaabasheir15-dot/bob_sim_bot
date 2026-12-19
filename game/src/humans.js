// Procedural people, v4: one continuous skinned body per person with smooth joints and a painted texture
// (face, hair, clothes). Every person is one draw call.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { R, rr, pick, TAU } from './core.js';

// bones: 0 hips, 1 spine, 2 head, 3/4 thigh L/R, 5/6 shin L/R, 7/8 upper arm L/R, 9/10 forearm L/R
// bind positions are absolute (model space)
const HIP = 0.95, KNEE = 0.51, SH = 1.47, ELB = 1.18, NECK = 1.57;

// texture atlas regions in a 512 x 256 canvas
const REG = {
  head: [0, 0, 256, 160], torso: [256, 0, 128, 160], arm: [384, 0, 64, 160], leg: [448, 0, 64, 160],
  hair: [0, 160, 128, 96], robe: [128, 160, 128, 96], shoe: [256, 160, 64, 96], hat: [320, 160, 64, 48],
  skin: [320, 208, 32, 48], dark: [352, 208, 32, 48], white: [384, 160, 32, 32], gold: [416, 160, 32, 32], black: [448, 160, 32, 32], lens: [480, 160, 32, 32],
  scarf: [384, 192, 128, 64],
};
const AW = 512, AH = 256;
const uvOf = (reg, u, v) => [(reg[0] + u * reg[2]) / AW, 1 - (reg[1] + v * reg[3]) / AH];

// ---------------------------------------------------------------- geometry builders
const parts = [];
// generic tube: rings along an axis; each ring {y, rx, rz, cx, cz, v, b:[boneA, boneB, wB], f (front bulge), bk (back flatten)}
function tube(rings, seg, reg, disp) {
  const pos = [], uv = [], si = [], sw = [], idx = [];
  for (let r = 0; r < rings.length; r++) {
    const g = rings[r];
    for (let k = 0; k <= seg; k++) {
      const u = k / seg, th = (u - 0.5) * TAU; // u=0.5 is the front (+z)
      const s = Math.sin(th), c = Math.cos(th);
      let x = g.rx * s, z = g.rz * c;
      if (c > 0 && g.f) z *= 1 + g.f * Math.pow(c, 2);
      if (c < 0 && g.bk) z *= 1 - g.bk;
      let px = (g.cx || 0) + x, py = g.y, pz = (g.cz || 0) + z;
      if (disp) { const d = disp(th, g.y, s, c); px += s * d; pz += c * d; }
      pos.push(px, py, pz);
      uv.push(...uvOf(reg, u, g.v));
      const [a, b, w] = g.b; si.push(a, b, 0, 0); sw.push(1 - w, w, 0, 0);
    }
  }
  for (let r = 0; r < rings.length - 1; r++) for (let k = 0; k < seg; k++) {
    const a = r * (seg + 1) + k, b = a + seg + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  g.setIndex(idx);
  // rings may run either way; fix the winding so faces point outwards
  if (rings[0].y < rings[rings.length - 1].y) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } g.setIndex(idx); }
  g.computeVertexNormals();
  return g;
}
// a small rigid piece (sphere/box) with one colour swatch from the atlas
function solid(geo, reg, bone, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0) {
  const g = (geo.index ? geo.toNonIndexed() : geo.clone());
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  g.scale(sx, sy, sz); if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); g.translate(x, y, z);
  const n = g.attributes.position.count, [u, v] = uvOf(reg, 0.5, 0.5);
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2).map((_, i) => (i % 2 ? v : u)), 2));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(n * 4).map((_, i) => (i % 4 ? 0 : bone)), 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(new Float32Array(n * 4).map((_, i) => (i % 4 ? 0 : 1)), 4));
  // the merge needs every part indexed
  const idx = []; for (let i = 0; i < n; i++) idx.push(i); g.setIndex(idx);
  return g;
}
const SPH = new THREE.SphereGeometry(1, 10, 8), BOX = new THREE.BoxGeometry(1, 1, 1), CYL = new THREE.CylinderGeometry(1, 1, 1, 14);
const lerp = (a, b, t) => a + (b - a) * t;
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// head profile: y, half-width, half-depth (face points to +z)
const HEAD = [[1.535, 0.05, 0.055], [1.6, 0.053, 0.058], [1.625, 0.07, 0.08], [1.64, 0.082, 0.095], [1.665, 0.092, 0.104], [1.695, 0.097, 0.11], [1.725, 0.1, 0.112], [1.75, 0.101, 0.112], [1.78, 0.1, 0.11], [1.815, 0.096, 0.104], [1.85, 0.087, 0.095], [1.88, 0.072, 0.079], [1.905, 0.048, 0.054], [1.92, 0.02, 0.024], [1.925, 0.001, 0.001]];
const HTOP = 1.925, HBOT = 1.535;
const headV = (y) => (HTOP - y) / (HTOP - HBOT);
function headDisp(th, y, s, c) {
  if (c <= 0) return 0;
  const a = Math.abs(th);
  let d = 0;
  d += 0.024 * Math.exp(-((y - 1.705) ** 2) / 0.00025) * Math.exp(-(a * a) / 0.012) * (y > 1.69 ? 1 : 0.6); // nose
  d += 0.008 * Math.exp(-((y - 1.778) ** 2) / 0.00015) * Math.exp(-(a * a) / 0.25); // brow ridge
  d -= 0.008 * Math.exp(-((y - 1.748) ** 2) / 0.0001) * Math.exp(-((a - 0.38) ** 2) / 0.02); // eye sockets
  d += 0.006 * Math.exp(-((y - 1.715) ** 2) / 0.0004) * Math.exp(-((a - 0.62) ** 2) / 0.04); // cheekbones
  d += 0.007 * Math.exp(-((y - 1.635) ** 2) / 0.0002) * Math.exp(-(a * a) / 0.05); // chin
  d += 0.004 * Math.exp(-((y - 1.668) ** 2) / 0.00008) * Math.exp(-(a * a) / 0.04); // lips
  return d;
}
const headR = (y) => { for (let i = 0; i < HEAD.length - 1; i++) { const a = HEAD[i], b = HEAD[i + 1]; if (y >= a[0] && y <= b[0]) { const t = (y - a[0]) / (b[0] - a[0]); return [lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; } } return [0.001, 0.001]; };

// ---------------------------------------------------------------- texture painting
function shade(hex, k) { const c = new THREE.Color(hex); c.multiplyScalar(k); return '#' + c.getHexString(); }
function noise(g, x, y, w, h, n, col, a) { g.fillStyle = col; for (let i = 0; i < n; i++) { g.globalAlpha = a * R(); g.fillRect(x + R() * w, y + R() * h, 1 + R() * 2, 1 + R() * 2); } g.globalAlpha = 1; }
function paint(o) {
  const cv = document.createElement('canvas'); cv.width = AW; cv.height = AH;
  const g = cv.getContext('2d');
  const sk = o.skin, skD = shade(sk, 0.78), skL = shade(sk, 1.12);
  // swatches
  const sw = (reg, col) => { g.fillStyle = col; g.fillRect(reg[0], reg[1], reg[2], reg[3]); };
  sw(REG.skin, sk); sw(REG.dark, '#151518'); sw(REG.white, '#f2efe8'); sw(REG.gold, '#e8b83a'); sw(REG.black, '#0c0c0e'); sw(REG.lens, '#101820');
  sw(REG.hat, o.cap || o.kufi || '#222');
  // ---------------- head (u: 0..1 around, front at 0.5; v: top..neck)
  const [hx, hy, hw, hh] = REG.head;
  const HX = (th) => hx + (th / TAU + 0.5) * hw, HYv = (y) => hy + headV(y) * hh;
  let grd = g.createLinearGradient(0, hy, 0, hy + hh); grd.addColorStop(0, sk); grd.addColorStop(0.85, sk); grd.addColorStop(1, skD);
  g.fillStyle = grd; g.fillRect(hx, hy, hw, hh);
  noise(g, hx, hy, hw, hh, 300, skD, 0.05);
  // cheeks and jaw shading
  g.fillStyle = shade(sk, 0.9); g.globalAlpha = 0.35;
  for (const s of [-1, 1]) { g.beginPath(); g.ellipse(HX(s * 0.95), HYv(1.69), 14, 22, 0, 0, TAU); g.fill(); }
  g.globalAlpha = 1;
  if (o.female || o.blush) { g.fillStyle = '#d9707a'; g.globalAlpha = 0.18; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(HX(s * 0.6), HYv(1.705), 9, 6, 0, 0, TAU); g.fill(); } g.globalAlpha = 1; }
  // hair painted on the scalp
  if (o.hair && !o.scarf) {
    g.fillStyle = o.hair;
    g.beginPath(); g.moveTo(hx, hy);
    const pts = 40;
    for (let i = 0; i <= pts; i++) {
      const th = (i / pts - 0.5) * TAU, a = Math.abs(th);
      // hairline: low at the back, sideburns at the ears, high on the forehead
      let y = a > 2.2 ? 1.64 : a > 1.45 ? lerp(1.66, 1.72, (2.2 - a) / 0.75) : a > 1.15 ? 1.72 : lerp(1.83, 1.8, (a - 0) / 1.15);
      if (o.bald) y = Math.max(y, a > 1.5 ? 1.75 : 1.88);
      g.lineTo(HX(th), HYv(y));
    }
    g.lineTo(hx + hw, hy); g.closePath(); g.fill();
    noise(g, hx, hy, hw, HYv(1.66) - hy, 500, shade(o.hair, 1.6), 0.25);
  }
  // eyes
  const eyeY = HYv(1.748);
  for (const s of [-1, 1]) {
    const ex = HX(s * 0.37);
    g.fillStyle = '#f4f0ea'; g.beginPath(); g.ellipse(ex, eyeY, 6.5, 3.2, 0, 0, TAU); g.fill();
    g.fillStyle = o.eyes || pick(['#3b2414', '#5a3a1e', '#2a1a10', '#4a5a2a']); g.beginPath(); g.arc(ex + s * 0.3, eyeY, 2.9, 0, TAU); g.fill();
    g.fillStyle = '#050403'; g.beginPath(); g.arc(ex + s * 0.3, eyeY, 1.4, 0, TAU); g.fill();
    g.fillStyle = '#fff'; g.fillRect(ex + s * 0.3 - 1.4, eyeY - 1.6, 1, 1);
    g.strokeStyle = shade(sk, 0.45); g.lineWidth = o.female ? 1.8 : 1.2;
    g.beginPath(); g.ellipse(ex, eyeY, 6.8, 3.4, 0, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
    if (o.female) { g.strokeStyle = '#120c08'; g.lineWidth = 1; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(ex + s * (2 + k * 1.4), eyeY - 3.2); g.lineTo(ex + s * (3 + k * 1.8), eyeY - 5); g.stroke(); } }
    g.strokeStyle = shade(sk, 0.82); g.lineWidth = 1; g.beginPath(); g.ellipse(ex, eyeY + 1, 6, 3.6, 0, Math.PI * 0.15, Math.PI * 0.85); g.stroke();
    // eyebrows
    g.strokeStyle = o.brows || o.hair || '#2a1d14'; g.lineWidth = o.female ? 2 : 3.2; g.lineCap = 'round';
    g.beginPath(); g.moveTo(ex - s * 6, HYv(1.772)); g.quadraticCurveTo(ex + s * 1, HYv(1.781), ex + s * 8, HYv(1.774)); g.stroke();
  }
  // nose shading and nostrils
  g.strokeStyle = shade(sk, 0.75); g.lineWidth = 1.4;
  g.beginPath(); g.moveTo(HX(0.11), HYv(1.745)); g.quadraticCurveTo(HX(0.14), HYv(1.715), HX(0.1), HYv(1.7)); g.stroke();
  g.fillStyle = shade(sk, 0.45); for (const s of [-1, 1]) { g.beginPath(); g.ellipse(HX(s * 0.07), HYv(1.699), 2, 1.2, 0, 0, TAU); g.fill(); }
  // mouth
  const my = HYv(1.667), lip = o.lips || (o.female ? '#b83a4e' : shade(sk, 0.68));
  g.fillStyle = lip; g.beginPath(); g.moveTo(HX(-0.26), my); g.quadraticCurveTo(HX(-0.1), my - 4, HX(0), my - 2.4); g.quadraticCurveTo(HX(0.1), my - 4, HX(0.26), my); g.quadraticCurveTo(HX(0), my + 5, HX(-0.26), my); g.fill();
  g.strokeStyle = shade(sk, 0.4); g.lineWidth = 1.1; g.beginPath(); g.moveTo(HX(-0.25), my); g.quadraticCurveTo(HX(0), my + 1, HX(0.25), my); g.stroke();
  // facial hair
  const fh = o.beard || o.mustache;
  if (o.stubble && !o.beard) { g.fillStyle = o.stubble; g.globalAlpha = 0.16; g.beginPath(); g.moveTo(HX(-1.3), HYv(1.72)); g.quadraticCurveTo(HX(-0.8), HYv(1.69), HX(-0.3), HYv(1.685)); g.lineTo(HX(0.3), HYv(1.685)); g.quadraticCurveTo(HX(0.8), HYv(1.69), HX(1.3), HYv(1.72)); g.lineTo(HX(1.2), HYv(1.6)); g.lineTo(HX(-1.2), HYv(1.6)); g.closePath(); g.fill(); g.globalAlpha = 1; }
  if (o.beard) {
    g.fillStyle = o.beard; g.globalAlpha = 0.95;
    g.beginPath(); g.moveTo(HX(-1.35), HYv(1.735));
    g.quadraticCurveTo(HX(-0.9), HYv(1.69), HX(-0.35), HYv(1.69)); g.quadraticCurveTo(HX(0), HYv(1.678), HX(0.35), HYv(1.69));
    g.quadraticCurveTo(HX(0.9), HYv(1.69), HX(1.35), HYv(1.735)); g.lineTo(HX(1.2), HYv(1.6)); g.lineTo(HX(-1.2), HYv(1.6)); g.closePath(); g.fill();
    g.globalAlpha = 1; g.save(); g.clip(); noise(g, HX(-1.3), HYv(1.735), HX(1.3) - HX(-1.3), HYv(1.6) - HYv(1.735), 400, shade(o.beard, 1.7), 0.3); g.restore();
    // keep the lips visible
    g.fillStyle = lip; g.beginPath(); g.ellipse(HX(0), my, 9, 2.6, 0, 0, TAU); g.fill();
  }
  if (fh) { g.fillStyle = o.mustache || o.beard; g.beginPath(); g.moveTo(HX(-0.33), my - 1); g.quadraticCurveTo(HX(0), my - 9, HX(0.33), my - 1); g.quadraticCurveTo(HX(0), my - 4, HX(-0.33), my - 1); g.fill(); }
  // hijab: cover everything but the face oval
  if (o.scarf) {
    g.fillStyle = o.scarf;
    g.beginPath(); g.rect(hx, hy, hw, hh);
    g.ellipse(HX(0), HYv(1.715), (HX(1.05) - HX(0)), (HYv(1.635) - HYv(1.8)) / 2 + 2, 0, 0, TAU, true);
    g.fill('evenodd');
    g.strokeStyle = shade(o.scarf, 0.75); g.lineWidth = 2; g.beginPath(); g.ellipse(HX(0), HYv(1.715), (HX(1.05) - HX(0)), (HYv(1.635) - HYv(1.8)) / 2 + 2, 0, 0, TAU); g.stroke();
    for (let i = 0; i < 14; i++) { g.strokeStyle = shade(o.scarf, 0.85); g.globalAlpha = 0.5; g.beginPath(); const x = hx + R() * hw; g.moveTo(x, hy); g.lineTo(x + rr(-10, 10), hy + hh); g.stroke(); } g.globalAlpha = 1;
  }
  // ---------------- torso (u around, front 0.5; v: y 1.6 at top .. 0.84 at bottom)
  const [tx, ty, tw, th_] = REG.torso;
  const TY = (y) => ty + ((1.6 - y) / (1.6 - 0.84)) * th_, TX = (u) => tx + u * tw;
  const shirt = o.shirt, pants = o.pants;
  g.fillStyle = shirt; g.fillRect(tx, ty, tw, th_);
  if (o.pattern === 'stripes') { g.fillStyle = shade(shirt, 0.7); for (let x = 0; x < tw; x += 8) g.fillRect(tx + x, ty, 3, th_); }
  if (o.pattern === 'plaid') { g.fillStyle = shade(shirt, 0.65); g.globalAlpha = 0.5; for (let x = 0; x < tw; x += 14) g.fillRect(tx + x, ty, 4, th_); for (let y = 0; y < th_; y += 14) g.fillRect(tx, ty + y, tw, 4); g.globalAlpha = 1; }
  noise(g, tx, ty, tw, th_, 400, shade(shirt, 0.8), 0.15);
  // fabric folds
  g.strokeStyle = shade(shirt, 0.82); g.lineWidth = 2; g.globalAlpha = 0.5;
  for (let i = 0; i < 9; i++) { const x = TX(rr(0.1, 0.9)), y = TY(rr(1.05, 1.35)); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + rr(-6, 6), y + 8, x + rr(-10, 10), y + rr(12, 20)); g.stroke(); }
  g.globalAlpha = 1;
  // collar / neckline
  if (o.collar) {
    g.fillStyle = shade(shirt, 1.12);
    g.beginPath(); g.moveTo(TX(0.4), TY(1.6)); g.lineTo(TX(0.47), TY(1.5)); g.lineTo(TX(0.5), TY(1.54)); g.lineTo(TX(0.53), TY(1.5)); g.lineTo(TX(0.6), TY(1.6)); g.closePath(); g.fill();
    g.strokeStyle = shade(shirt, 0.6); g.lineWidth = 1; g.beginPath(); g.moveTo(TX(0.5), TY(1.54)); g.lineTo(TX(0.5), TY(0.99)); g.stroke();
    g.fillStyle = shade(shirt, 0.55); for (let y = 1.48; y > 1.0; y -= 0.09) { g.beginPath(); g.arc(TX(0.505), TY(y), 1.4, 0, TAU); g.fill(); }
  } else if (!o.jacket) {
    g.fillStyle = sk; g.beginPath(); g.ellipse(TX(0.5), TY(1.6), 11, 7, 0, 0, TAU); g.fill();
    g.strokeStyle = shade(shirt, 0.7); g.lineWidth = 2; g.beginPath(); g.ellipse(TX(0.5), TY(1.6), 11, 7, 0, 0, Math.PI); g.stroke();
  }
  if (o.logo) { g.fillStyle = o.logo; g.font = '900 13px Tahoma'; g.textAlign = 'center'; g.fillText(pick(['★', '7', 'NILE', '◆', '10']), TX(0.5), TY(1.32)); }
  if (o.police) {
    g.fillStyle = shade(shirt, 0.86); for (const u of [0.42, 0.58]) g.fillRect(TX(u) - 7, TY(1.42), 14, 11);
    g.fillStyle = '#e8b83a'; g.beginPath(); g.moveTo(TX(0.42), TY(1.44)); g.lineTo(TX(0.42) + 4, TY(1.41)); g.lineTo(TX(0.42), TY(1.37)); g.lineTo(TX(0.42) - 4, TY(1.41)); g.closePath(); g.fill();
    g.fillStyle = '#1d2a4a'; g.fillRect(TX(0.55), TY(1.36), 12, 4);
    g.fillStyle = '#1d2a4a'; for (const u of [0.25, 0.75]) g.fillRect(TX(u) - 6, TY(1.6), 12, 7);
  }
  if (o.jacket) {
    const jk = o.jacket;
    g.fillStyle = jk; g.fillRect(tx, ty, TX(0.43) - tx, th_ - (TY(0.84) - TY(1.0))); g.fillRect(TX(0.57), ty, tx + tw - TX(0.57), th_ - (TY(0.84) - TY(1.0)));
    noise(g, tx, ty, tw, TY(1.0) - ty, 300, shade(jk, 1.4), 0.12);
    g.fillStyle = shade(jk, 0.75); g.beginPath(); g.moveTo(TX(0.43), TY(1.6)); g.lineTo(TX(0.47), TY(1.6)); g.lineTo(TX(0.43), TY(1.3)); g.fill(); g.beginPath(); g.moveTo(TX(0.57), TY(1.6)); g.lineTo(TX(0.53), TY(1.6)); g.lineTo(TX(0.57), TY(1.3)); g.fill();
    g.strokeStyle = shade(jk, 0.6); g.lineWidth = 1.5; g.beginPath(); g.moveTo(TX(0.43), TY(1.6)); g.lineTo(TX(0.43), TY(1.0)); g.moveTo(TX(0.57), TY(1.6)); g.lineTo(TX(0.57), TY(1.0)); g.stroke();
    if (!o.collar) { g.fillStyle = sk; g.beginPath(); g.ellipse(TX(0.5), TY(1.6), 8, 6, 0, 0, TAU); g.fill(); }
    g.fillStyle = shade(jk, 0.7); for (const u of [0.32, 0.68]) g.fillRect(TX(u) - 6, TY(1.12), 12, 2);
  }
  if (o.necklace) { g.strokeStyle = o.necklace; g.lineWidth = 2; g.beginPath(); g.ellipse(TX(0.5), TY(1.58), 12, 10, 0, 0.2, Math.PI - 0.2); g.stroke(); g.fillStyle = o.necklace; g.beginPath(); g.arc(TX(0.5), TY(1.48), 2.5, 0, TAU); g.fill(); }
  // shading under the chest and at the sides
  grd = g.createLinearGradient(tx, 0, tx + tw, 0);
  grd.addColorStop(0, 'rgba(0,0,0,.25)'); grd.addColorStop(0.3, 'rgba(0,0,0,0)'); grd.addColorStop(0.7, 'rgba(0,0,0,0)'); grd.addColorStop(1, 'rgba(0,0,0,.25)');
  g.fillStyle = grd; g.fillRect(tx, ty, tw, th_);
  // trousers below the belt
  const by = TY(1.0);
  g.fillStyle = pants; g.fillRect(tx, by, tw, ty + th_ - by);
  if (o.jeans) { noise(g, tx, by, tw, ty + th_ - by, 300, shade(pants, 1.4), 0.25); g.strokeStyle = '#d9a24a'; g.globalAlpha = 0.6; g.lineWidth = 1; g.beginPath(); g.moveTo(TX(0.5), by); g.lineTo(TX(0.5), TY(0.88)); g.stroke(); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(TX(0.5 + s * 0.1), by + 1); g.quadraticCurveTo(TX(0.5 + s * 0.17), TY(0.94), TX(0.5 + s * 0.24), by + 1); g.stroke(); } g.globalAlpha = 1; }
  g.fillStyle = o.belt || '#2a1d14'; g.fillRect(tx, by - 3, tw, 5);
  g.fillStyle = o.police ? '#e8b83a' : '#bfb8a8'; g.fillRect(TX(0.5) - 4, by - 4, 8, 7);
  // ---------------- arms: sleeve, skin, hand (v: shoulder 1.52 .. finger tips 0.8)
  const [ax, ay, aw, ah] = REG.arm, AY = (y) => ay + ((1.52 - y) / (1.52 - 0.8)) * ah;
  const sleeve = o.jacket || o.sleeve || shirt;
  g.fillStyle = sk; g.fillRect(ax, ay, aw, ah);
  noise(g, ax, ay, aw, ah, 200, skD, 0.12);
  const cuff = o.shortSleeve ? 1.3 : 0.93;
  g.fillStyle = sleeve; g.fillRect(ax, ay, aw, AY(cuff) - ay);
  noise(g, ax, ay, aw, AY(cuff) - ay, 200, shade(sleeve, 0.8), 0.15);
  g.strokeStyle = shade(sleeve, 0.7); g.lineWidth = 2; for (let i = 0; i < 4; i++) { const y = AY(rr(1.12, 1.24)); g.beginPath(); g.moveTo(ax + R() * aw, y); g.lineTo(ax + R() * aw, y + 3); g.stroke(); }
  g.fillStyle = shade(sleeve, 0.8); g.fillRect(ax, AY(cuff) - 3, aw, 3);
  if (o.police) { g.fillStyle = '#1d2a4a'; g.fillRect(ax + aw * 0.4, AY(1.44), aw * 0.2, 8); }
  if (o.watch) { g.fillStyle = '#c9c2b0'; g.fillRect(ax, AY(0.925), aw, 3); }
  // knuckles / fingers
  g.strokeStyle = shade(sk, 0.7); g.lineWidth = 1; for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(ax + aw * (0.35 + k * 0.08), AY(0.85)); g.lineTo(ax + aw * (0.35 + k * 0.08), AY(0.8)); g.stroke(); }
  if (o.female) { g.fillStyle = '#b83a4e'; g.fillRect(ax + aw * 0.35, AY(0.805), aw * 0.3, 2); }
  // ---------------- legs (v: hip 1.0 .. ground 0)
  const [lx, ly, lw, lh] = REG.leg, LY = (y) => ly + ((1.0 - y) / 1.0) * lh;
  g.fillStyle = o.legs || pants; g.fillRect(lx, ly, lw, lh);
  if (o.legs) { g.fillStyle = pants; g.fillRect(lx, ly, lw, LY(o.hem || 0.45) - ly); }
  noise(g, lx, ly, lw, lh, 300, shade(o.legs || pants, o.jeans ? 1.5 : 0.75), o.jeans ? 0.3 : 0.15);
  if (o.jeans) { g.strokeStyle = '#d9a24a'; g.globalAlpha = 0.5; g.beginPath(); g.moveTo(lx + lw * 0.25, ly); g.lineTo(lx + lw * 0.25, LY(0.1)); g.moveTo(lx + lw * 0.75, ly); g.lineTo(lx + lw * 0.75, LY(0.1)); g.stroke(); g.globalAlpha = 1; }
  if (o.police) { g.fillStyle = '#c22d36'; g.fillRect(lx + lw * 0.2, ly, 2, LY(0.1) - ly); g.fillRect(lx + lw * 0.8, ly, 2, LY(0.1) - ly); }
  g.strokeStyle = shade(o.legs || pants, 0.7); g.lineWidth = 2; g.globalAlpha = 0.6; for (let i = 0; i < 5; i++) { const y = LY(rr(0.45, 0.58)); g.beginPath(); g.moveTo(lx + R() * lw, y); g.lineTo(lx + R() * lw, y + 3); g.stroke(); } g.globalAlpha = 1;
  g.fillStyle = shade(pants, 0.75); g.fillRect(lx, LY(0.12), lw, LY(0.09) - LY(0.12));
  // ---------------- shoes (u around: 0.5 = sole)
  const [sx, sy, sww, shh] = REG.shoe;
  g.fillStyle = o.shoes; g.fillRect(sx, sy, sww, shh);
  g.fillStyle = o.sole || (o.shoes === '#f2f2f2' ? '#d8d8d8' : '#121212'); g.fillRect(sx + sww * 0.3, sy, sww * 0.4, shh);
  if (o.shoes === '#f2f2f2') { g.fillStyle = o.stripe || '#c22d36'; g.fillRect(sx + sww * 0.1, sy + shh * 0.4, 4, shh * 0.3); g.fillRect(sx + sww * 0.85, sy + shh * 0.4, 4, shh * 0.3); }
  g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(sx, sy, sww * 0.08, shh);
  // ---------------- hair shell / long hair (strands)
  if (o.hair) {
    const [qx, qy, qw, qh] = REG.hair;
    g.fillStyle = o.hair; g.fillRect(qx, qy, qw, qh);
    g.strokeStyle = shade(o.hair, 1.8); g.globalAlpha = 0.3; g.lineWidth = 1;
    for (let i = 0; i < 90; i++) { const x = qx + R() * qw; g.beginPath(); g.moveTo(x, qy); g.quadraticCurveTo(x + rr(-4, 4), qy + qh / 2, x + rr(-6, 6), qy + qh); g.stroke(); }
    g.strokeStyle = shade(o.hair, 0.5); g.globalAlpha = 0.4;
    for (let i = 0; i < 60; i++) { const x = qx + R() * qw; g.beginPath(); g.moveTo(x, qy); g.lineTo(x + rr(-4, 4), qy + qh); g.stroke(); }
    g.globalAlpha = 1;
  }
  // ---------------- robe / skirt
  const rc = o.robe || o.skirt;
  if (rc) {
    const [rx, ry, rw, rh] = REG.robe;
    g.fillStyle = rc; g.fillRect(rx, ry, rw, rh);
    noise(g, rx, ry, rw, rh, 300, shade(rc, 0.8), 0.15);
    g.strokeStyle = shade(rc, 0.75); g.lineWidth = 3; g.globalAlpha = 0.45;
    for (let x = 6; x < rw; x += rr(8, 16)) { g.beginPath(); g.moveTo(rx + x, ry + rh * 0.35); g.lineTo(rx + x + rr(-3, 3), ry + rh); g.stroke(); }
    g.globalAlpha = 1;
    if (o.robe) {
      g.fillStyle = shade(rc, 0.7); g.fillRect(rx + rw * 0.5 - 1, ry, 2, rh * 0.22);
      if (o.trim) { g.fillStyle = o.trim; g.fillRect(rx, ry + rh - 5, rw, 3); g.fillRect(rx + rw * 0.5 - 3, ry, 6, rh * 0.24); }
    }
  }
  if (o.scarf) { const [qx, qy, qw, qh] = REG.scarf; g.fillStyle = o.scarf; g.fillRect(qx, qy, qw, qh); g.strokeStyle = shade(o.scarf, 0.8); g.globalAlpha = 0.5; for (let x = 0; x < qw; x += 9) { g.beginPath(); g.moveTo(qx + x, qy); g.lineTo(qx + x + 4, qy + qh); g.stroke(); } g.globalAlpha = 1; }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 2;
  return tex;
}

// ---------------------------------------------------------------- body
const mats = [];
export function buildHuman(o) {
  const F = !!o.female;
  const hx = F ? 0.088 : 0.098, shx = F ? 0.172 : 0.192;
  const P = [];
  const W = (a, b, w) => [a, b, w];
  // torso + pelvis: y 0.84 .. 1.6, blended hips->spine around 1.05, spine->head at the neck
  const T = F
    ? [[0.84, 0.03, 0.03], [0.86, 0.13, 0.1], [0.92, 0.165, 0.115], [0.99, 0.162, 0.112], [1.08, 0.128, 0.095], [1.16, 0.13, 0.098], [1.26, 0.148, 0.105, 0.3], [1.33, 0.155, 0.11, 0.35], [1.4, 0.165, 0.1, 0.1], [1.46, 0.165, 0.088], [1.5, 0.13, 0.078], [1.53, 0.09, 0.066], [1.56, 0.06, 0.055], [1.6, 0.048, 0.05]]
    : [[0.84, 0.03, 0.03], [0.86, 0.12, 0.1], [0.92, 0.152, 0.11], [0.99, 0.155, 0.11], [1.08, 0.148, 0.105], [1.18, 0.155, 0.11], [1.28, 0.172, 0.118, 0.12], [1.36, 0.186, 0.12, 0.1], [1.42, 0.2, 0.108], [1.47, 0.19, 0.092], [1.505, 0.15, 0.08], [1.535, 0.1, 0.07], [1.57, 0.062, 0.058], [1.6, 0.052, 0.054]];
  const bulk = o.heavy ? 1.12 : 1;
  P.push(tube(T.map(([y, rx, rz, f]) => ({ y, rx: rx * bulk, rz: rz * bulk * (o.heavy && y > 1.0 && y < 1.3 ? 1.12 : 1), f: f || 0.05, bk: 0.12, cz: 0, v: (1.6 - y) / 0.76,
    b: y < 1.0 ? W(0, 1, 0) : y < 1.12 ? W(0, 1, sm(1.0, 1.12, y)) : y > 1.54 ? W(1, 2, sm(1.54, 1.6, y) * 0.5) : W(1, 1, 0) })), 22, REG.torso));
  // head with neck stump
  const hr = [];
  for (const [y] of HEAD) { const [rx, rz] = headR(y); hr.push({ y, rx, rz, cz: 0.012, v: headV(y), b: y < 1.6 ? W(1, 2, sm(1.55, 1.6, y)) : W(2, 2, 0) }); }
  // extra rings in the face area for detail
  const dense = [];
  for (let i = 0; i < hr.length; i++) { dense.push(hr[i]); if (i < hr.length - 1 && hr[i].y >= 1.62 && hr[i].y < 1.8) { const y = (hr[i].y + hr[i + 1].y) / 2, [rx, rz] = headR(y); dense.push({ y, rx, rz, cz: 0.012, v: headV(y), b: W(2, 2, 0) }); } }
  P.push(tube(dense, 28, REG.head, headDisp));
  // ears
  for (const s of [-1, 1]) P.push(solid(SPH, REG.skin, 2, s * 0.1, 1.725, 0.0, 0.014, 0.03, 0.022));
  // hair volume on top
  if (o.hair && !o.scarf && !o.bald) {
    const hs = [];
    for (const y of [1.79, 1.81, 1.84, 1.87, 1.895, 1.912]) { const [rx, rz] = headR(y); hs.push({ y: y + 0.01, rx: rx + 0.011, rz: rz + 0.012, cz: 0.006, v: (1.95 - y) / 0.16, b: W(2, 2, 0) }); }
    hs.push({ y: 1.932, rx: 0.036, rz: 0.04, cz: 0.004, v: 0.1, b: W(2, 2, 0) }, { y: 1.938, rx: 0.001, rz: 0.001, cz: 0.004, v: 0, b: W(2, 2, 0) });
    P.push(tube(hs, 20, REG.hair));
  }
  if (o.longHair) P.push(tube([[1.86, 0.09, 0.05], [1.75, 0.105, 0.06], [1.62, 0.11, 0.05], [1.5, 0.12, 0.04], [1.4, 0.1, 0.03], [1.38, 0.001, 0.001]].map(([y, rx, rz]) => ({ y, rx, rz, cz: -0.065, v: (1.86 - y) / 0.48, b: y > 1.58 ? W(2, 2, 0) : W(1, 2, 0.3) })), 14, REG.hair));
  if (o.scarf) {
    // hijab volume and the drape over the shoulders
    const hs = [];
    for (const y of [1.6, 1.66, 1.72, 1.78, 1.84, 1.89, 1.925, 1.945]) { const [rx, rz] = headR(Math.min(y, 1.92)); const k = y > 1.92 ? 0.3 : 1; hs.push({ y, rx: (rx + 0.016) * k, rz: (rz + 0.016) * k, cz: -0.012, bk: 0, v: (1.945 - y) / 0.35, b: y < 1.62 ? W(1, 2, 0.5) : W(2, 2, 0) }); }
    // the front of this shell would hide the face, so it only wraps the back half (u 0..0.25 and 0.75..1 are drawn)
    const shell = tube(hs, 24, REG.scarf);
    cutFront(shell, 0.62);
    P.push(shell);
    P.push(tube([[1.62, 0.085, 0.085], [1.55, 0.15, 0.12], [1.46, 0.215, 0.14], [1.4, 0.22, 0.145], [1.38, 0.2, 0.13]].map(([y, rx, rz]) => ({ y, rx, rz, cz: -0.005, v: (1.62 - y) / 0.24, b: y > 1.58 ? W(1, 2, 0.4) : W(1, 1, 0) })), 22, REG.scarf));
  }
  if (o.cap) { P.push(solid(CYL, REG.hat, 2, 0, 1.885, 0.0, 0.118, 0.1, 0.13)); P.push(solid(BOX, REG.hat, 2, 0, 1.845, 0.12, 0.17, 0.016, 0.1, 0.2)); if (o.badge) P.push(solid(BOX, REG.gold, 2, 0, 1.895, 0.132, 0.03, 0.03, 0.01)); }
  if (o.kufi) { const hs = []; for (const y of [1.84, 1.87, 1.9, 1.92, 1.935]) { const [rx, rz] = headR(Math.min(y, 1.92)); hs.push({ y: y + 0.006, rx: rx + 0.01, rz: rz + 0.012, cz: 0.006, v: 0.5, b: W(2, 2, 0) }); } hs.push({ y: 1.944, rx: 0.001, rz: 0.001, v: 0.5, b: W(2, 2, 0) }); P.push(tube(hs, 18, REG.hat)); }
  if (o.glasses) { for (const s of [-1, 1]) P.push(solid(BOX, REG.lens, 2, s * 0.038, 1.748, 0.118, 0.034, 0.024, 0.006)); P.push(solid(BOX, REG.black, 2, 0, 1.752, 0.12, 0.11, 0.006, 0.006)); for (const s of [-1, 1]) P.push(solid(BOX, REG.black, 2, s * 0.095, 1.75, 0.06, 0.005, 0.005, 0.12)); }
  if (o.earrings) for (const s of [-1, 1]) P.push(solid(SPH, REG.gold, 2, s * 0.103, 1.69, 0.004, 0.009, 0.013, 0.009));
  // arms: one tube from the shoulder to the finger tips, blended at the elbow
  for (const [s, ub, fb] of [[-1, 7, 9], [1, 8, 10]]) {
    const ax = s * shx;
    const A = [[1.49, 0.015, 0.015], [1.475, 0.048, 0.05], [1.445, 0.062, 0.062], [1.4, 0.06, 0.058], [1.3, 0.052, 0.05], [1.2, 0.046, 0.046], [1.16, 0.047, 0.045], [1.08, 0.044, 0.04], [0.98, 0.036, 0.032], [0.93, 0.03, 0.026], [0.9, 0.044, 0.02], [0.86, 0.046, 0.019], [0.82, 0.036, 0.015], [0.8, 0.012, 0.008]];
    P.push(tube(A.map(([y, rx, rz]) => ({ y, rx: rx * (F ? 0.9 : 1) * (o.heavy ? 1.12 : 1), rz: rz * (F ? 0.9 : 1), cx: ax, v: (1.52 - y) / 0.72, b: y > 1.22 ? W(ub, ub, 0) : y > 1.14 ? W(ub, fb, sm(1.22, 1.14, y)) : W(fb, fb, 0) })), 12, REG.arm));
    P.push(solid(SPH, REG.skin, fb, ax - s * 0.012, 0.885, 0.03, 0.014, 0.03, 0.014, 0.3));
  }
  // legs: hip to ankle, blended at the knee; shoes
  for (const [s, tb, kb] of [[-1, 3, 5], [1, 4, 6]]) {
    const lx = s * hx;
    const Lg = [[1.02, 0.06, 0.06], [0.98, 0.09, 0.092], [0.88, 0.085, 0.088], [0.74, 0.075, 0.078], [0.6, 0.062, 0.064], [0.53, 0.056, 0.058], [0.48, 0.055, 0.057], [0.38, 0.058, 0.062, 0], [0.26, 0.046, 0.05], [0.14, 0.036, 0.04], [0.09, 0.034, 0.038], [0.07, 0.02, 0.02]];
    const wide = o.wide ? 1.15 : 1;
    P.push(tube(Lg.map(([y, rx, rz]) => ({ y, rx: rx * (y < 0.5 ? wide : 1) * (o.heavy ? 1.1 : 1), rz: rz * (y < 0.5 ? wide : 1), cx: lx, cz: y < 0.45 ? -0.005 : 0, bk: y < 0.45 && y > 0.2 ? -0.15 : 0, v: (1.0 - y), b: y > KNEE + 0.05 ? W(tb, tb, 0) : y > KNEE - 0.05 ? W(tb, kb, sm(KNEE + 0.05, KNEE - 0.05, y)) : W(kb, kb, 0) })), 14, REG.leg));
    // shoe: a tube along +z (heel to toe), rotated so the sole faces down
    const sh = tube([[0, 0.002, 0.002], [0.01, 0.042, 0.04], [0.06, 0.048, 0.05], [0.14, 0.05, 0.045], [0.2, 0.048, 0.036], [0.245, 0.04, 0.026], [0.26, 0.002, 0.002]].map(([y, rx, rz], i) => ({ y, rx, rz, cz: 0, v: i / 6, b: W(kb, kb, 0) })), 12, REG.shoe);
    sh.rotateX(Math.PI / 2); sh.translate(lx, 0.05, -0.07);
    P.push(sh);
  }
  // robe (galabeya) or skirt over the legs
  if (o.robe) P.push(tube([[1.54, 0.07, 0.06], [1.5, 0.17, 0.115], [1.44, 0.215, 0.14], [1.3, 0.212, 0.152], [1.0, 0.21, 0.15], [0.6, 0.245, 0.175], [0.2, 0.28, 0.2], [0.07, 0.29, 0.21], [0.065, 0.2, 0.15]].map(([y, rx, rz]) => ({ y, rx: rx * bulk, rz: rz * bulk, v: (1.54 - y) / 1.47, b: y > 1.05 ? W(1, 1, 0) : W(0, 1, 0.35) })), 24, REG.robe));
  if (o.skirt) P.push(tube([[1.02, 0.16, 0.12], [0.9, 0.2, 0.15], [0.6, 0.25, 0.19], [0.42, 0.27, 0.2], [0.41, 0.2, 0.15]].map(([y, rx, rz]) => ({ y, rx, rz, v: (1.02 - y) / 0.61, b: W(0, 1, 0.1) })), 22, REG.robe));
  if (o.robe) for (const s of [-1, 1]) {
    // wide sleeves of the galabeya
    P.push(tube([[1.5, 0.07, 0.07], [1.4, 0.075, 0.072], [1.25, 0.08, 0.078], [1.18, 0.08, 0.078], [1.0, 0.085, 0.08], [0.97, 0.08, 0.075]].map(([y, rx, rz]) => ({ y, rx, rz, cx: s * shx, v: (1.5 - y) / 0.53, b: y > 1.2 ? W(s < 0 ? 7 : 8, s < 0 ? 7 : 8, 0) : W(s < 0 ? 7 : 8, s < 0 ? 9 : 10, sm(1.2, 1.12, y)) })), 12, REG.robe));
  }

  const geo = mergeGeometries(P);
  const tex = paint(o);
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.78, metalness: 0 });
  mats.push(mat);
  const mesh = new THREE.SkinnedMesh(geo, mat);
  mesh.castShadow = o.shadow !== false; mesh.frustumCulled = false;
  const BON = [[-1, 0, HIP, 0], [0, 0, 1.15 - HIP, 0], [1, 0, NECK - 1.15, 0], [0, -hx, 0, 0], [0, hx, 0, 0], [3, 0, KNEE - HIP, 0], [4, 0, KNEE - HIP, 0], [1, -shx, SH - 1.15, 0], [1, shx, SH - 1.15, 0], [7, 0, ELB - SH, 0], [8, 0, ELB - SH, 0]];
  const bones = BON.map(() => new THREE.Bone());
  BON.forEach(([par, x, y, z], i) => { bones[i].position.set(x, y, z); if (par >= 0) bones[par].add(bones[i]); });
  mesh.add(bones[0]); bones[0].updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones));
  return { mesh, bones };
}
// drop the triangles of a head shell that would cover the face (front sector)
function cutFront(g, keep) {
  const uv = g.attributes.uv, pos = g.attributes.position, idx = g.index.array, out = [];
  for (let i = 0; i < idx.length; i += 3) {
    let front = 0, low = 0;
    for (let k = 0; k < 3; k++) { const v = idx[i + k]; const z = pos.getZ(v), x = pos.getX(v), y = pos.getY(v); if (z > 0 && Math.abs(Math.atan2(x, z)) < keep * 1.6) front++; if (y < 1.83) low++; }
    if (front >= 2 && low >= 1) continue;
    out.push(idx[i], idx[i + 1], idx[i + 2]);
  }
  g.setIndex(out); void uv;
}
