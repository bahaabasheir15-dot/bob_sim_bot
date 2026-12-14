// Cinematic visual effects on a full-screen canvas: additive light, glow sprites, sparks with motion streaks,
// shockwaves, light rays, lens flares, and gift objects drawn as real materials (ruby, diamond, polished gold)
// instead of cartoon pictures. Rendered at the phone's full pixel density.
import { giftThumbs3D, GIFT_CATALOG } from './gift3d.js';
const TAU = Math.PI * 2;
let cv = null, cx = null, W = 0, H = 0, DPR = 1, parts = [], jobs = [], raf = 0, last = 0;
const sprites = {};
function sprite(col) { // a soft glow dot, pre-rendered once per colour
  if (sprites[col]) return sprites[col];
  const s = document.createElement('canvas'); s.width = s.height = 64; const g = s.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.18, col); r.addColorStop(0.45, col.replace(/[\d.]+\)$/, '0.35)')); r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64); return (sprites[col] = s);
}
function ensure() {
  if (!cv) { cv = document.createElement('canvas'); cv.className = 'fxcv'; document.body.appendChild(cv); cx = cv.getContext('2d'); addEventListener('resize', size); }
  size();
}
function size() { DPR = Math.min(3, window.devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * DPR; cv.height = H * DPR; }
function run() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; // raf stays set while drawing, so emit() inside a job can't start a second loop
  cx.setTransform(DPR, 0, 0, DPR, 0, 0); cx.clearRect(0, 0, W, H);
  jobs = jobs.filter((j) => { j.t += dt; const alive = j.t < j.dur; if (alive) j.draw(j, dt); return alive; });
  cx.globalCompositeOperation = 'lighter';
  parts = parts.filter((p) => {
    p.life -= dt; if (p.life <= 0) return false;
    p.vx *= p.drag; p.vy = p.vy * p.drag + p.g * dt; const ox = p.x, oy = p.y; p.x += p.vx * dt; p.y += p.vy * dt;
    const k = Math.min(1, p.life / p.max) * (p.fadeIn ? Math.min(1, (p.max - p.life) / p.fadeIn) : 1);
    if (p.streak) { cx.strokeStyle = p.col.replace(/[\d.]+\)$/, (k * 0.9).toFixed(2) + ')'); cx.lineWidth = p.size * 0.5; cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(ox - p.vx * 0.05, oy - p.vy * 0.05); cx.lineTo(p.x, p.y); cx.stroke(); }
    const s = p.size * (p.grow ? 1 + (1 - k) * p.grow : 1) * (p.twinkle ? 0.6 + 0.4 * Math.sin(now / 90 + p.seed) : 1);
    cx.globalAlpha = k; cx.drawImage(sprite(p.col), p.x - s, p.y - s, s * 2, s * 2); cx.globalAlpha = 1;
    return true;
  });
  cx.globalCompositeOperation = 'source-over';
  raf = parts.length || jobs.length ? requestAnimationFrame(frame) : 0;
}
const rnd = (a, b) => a + Math.random() * (b - a);
function emit(n, o) {
  n = Math.min(n, 1600 - parts.length); // keep phones smooth
  for (let i = 0; i < n; i++) {
    const a = o.ang !== undefined ? o.ang + rnd(-o.spread, o.spread) : rnd(0, TAU), v = rnd(o.v0, o.v1);
    const life = rnd(o.l0, o.l1);
    parts.push({ x: o.x + rnd(-(o.jx || 0), o.jx || 0), y: o.y + rnd(-(o.jy || 0), o.jy || 0), vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: o.g || 0, drag: o.drag || 0.98, life, max: life,
      size: rnd(o.s0, o.s1), col: o.cols[Math.floor(Math.random() * o.cols.length)], streak: !!o.streak, grow: o.grow || 0, twinkle: !!o.twinkle, seed: Math.random() * 99, fadeIn: o.fadeIn || 0 });
  }
  run();
}
function job(dur, draw) { ensure(); jobs.push({ t: 0, dur, draw }); run(); }
// ---------------------------------------------------------------- materials
function gemGrad(g, x, y, r, c0, c1, c2) { const q = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.05, x, y, r * 1.1); q.addColorStop(0, c0); q.addColorStop(0.45, c1); q.addColorStop(1, c2); return q; }
function goldGrad(g, y0, y1) { const q = g.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, '#fff6cf'); q.addColorStop(0.22, '#ffd36b'); q.addColorStop(0.5, '#b97a12'); q.addColorStop(0.62, '#ffe39a'); q.addColorStop(1, '#7a4a05'); return q; }
function shine(g, r, t) { // a moving glint across the object
  const x = -r * 1.6 + ((t * 1.1) % 1) * r * 3.2; const q = g.createLinearGradient(x - r * 0.3, -r, x + r * 0.3, r);
  q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(0.5, 'rgba(255,255,255,.55)'); q.addColorStop(1, 'rgba(255,255,255,0)');
  g.save(); g.globalCompositeOperation = 'source-atop'; g.fillStyle = q; g.fillRect(-r * 2, -r * 2, r * 4, r * 4); g.restore();
}
function heartPath(g, r) { g.beginPath(); g.moveTo(0, r * 0.9); g.bezierCurveTo(-r * 1.25, r * 0.05, -r * 0.95, -r * 0.95, 0, -r * 0.42); g.bezierCurveTo(r * 0.95, -r * 0.95, r * 1.25, r * 0.05, 0, r * 0.9); g.closePath(); }
function facets(g, pts, cols) { for (let i = 0; i < pts.length; i++) { g.beginPath(); for (const p of pts[i]) g.lineTo(p[0], p[1]); g.closePath(); g.fillStyle = cols[i % cols.length]; g.fill(); } }
// each object is drawn centred on 0,0 with radius r
export const OBJ = {
  heart: (g, r, t) => { // ruby heart
    g.save(); heartPath(g, r); g.fillStyle = gemGrad(g, 0, 0, r, '#ffd0dc', '#e0123a', '#4a0010'); g.fill(); g.clip();
    g.globalAlpha = 0.35; facets(g, [[[0, -r * 0.42], [-r * 0.5, -r * 0.1], [0, r * 0.3]], [[0, -r * 0.42], [r * 0.5, -r * 0.1], [0, r * 0.3]], [[-r * 0.5, -r * 0.1], [0, r * 0.9], [0, r * 0.3]]], ['#ff8aa0', '#7a0020', '#b0102e']);
    g.globalAlpha = 1; shine(g, r, t); g.restore();
    g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.ellipse(-r * 0.45, -r * 0.35, r * 0.16, r * 0.08, -0.6, 0, TAU); g.fill();
  },
  gem: (g, r, t, c = ['#e9fbff', '#7fd8ff', '#1a5fae']) => { // brilliant-cut diamond
    g.save(); const top = -r * 0.45, gird = -r * 0.1;
    g.beginPath(); g.moveTo(-r, gird); g.lineTo(-r * 0.55, top); g.lineTo(r * 0.55, top); g.lineTo(r, gird); g.lineTo(0, r); g.closePath();
    g.fillStyle = gemGrad(g, 0, 0, r, c[0], c[1], c[2]); g.fill(); g.clip();
    const C = ['rgba(255,255,255,.55)', 'rgba(0,30,80,.35)', 'rgba(255,255,255,.2)', 'rgba(0,10,40,.25)'];
    facets(g, [[[-r * 0.55, top], [-r * 0.2, top], [-r * 0.45, gird]], [[-r * 0.2, top], [r * 0.2, top], [0, gird]], [[r * 0.2, top], [r * 0.55, top], [r * 0.45, gird]], [[-r, gird], [-r * 0.45, gird], [0, r]], [[-r * 0.45, gird], [0, gird], [0, r]], [[0, gird], [r * 0.45, gird], [0, r]], [[r * 0.45, gird], [r, gird], [0, r]]], C);
    shine(g, r, t); g.restore(); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = r * 0.02; g.stroke();
  },
  ring: (g, r, t) => { // gold band + diamond
    g.save(); g.lineWidth = r * 0.16; g.strokeStyle = goldGrad(g, -r * 0.2, r); g.beginPath(); g.ellipse(0, r * 0.35, r * 0.62, r * 0.6, 0, 0, TAU); g.stroke();
    g.lineWidth = r * 0.04; g.strokeStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.ellipse(0, r * 0.35, r * 0.62, r * 0.6, 0, Math.PI * 1.1, Math.PI * 1.5); g.stroke(); g.restore();
    g.save(); g.translate(0, -r * 0.45); OBJ.gem(g, r * 0.45, t); g.restore();
  },
  crown: (g, r, t) => { // polished gold crown with gems
    g.save(); g.beginPath(); g.moveTo(-r, r * 0.45); g.lineTo(-r * 1.02, -r * 0.45); g.lineTo(-r * 0.5, 0); g.lineTo(0, -r * 0.8); g.lineTo(r * 0.5, 0); g.lineTo(r * 1.02, -r * 0.45); g.lineTo(r, r * 0.45); g.closePath();
    g.fillStyle = goldGrad(g, -r * 0.8, r * 0.5); g.fill(); g.clip(); g.fillStyle = 'rgba(80,40,0,.35)'; g.fillRect(-r, r * 0.2, r * 2, r * 0.3); shine(g, r, t); g.restore();
    g.fillStyle = goldGrad(g, r * 0.3, r * 0.75); g.fillRect(-r * 1.02, r * 0.42, r * 2.04, r * 0.3);
    for (const [x, y, c] of [[0, r * 0.57, ['#ffe0e8', '#e0123a', '#4a0010']], [-r * 0.6, r * 0.57, ['#e0ffe8', '#18b04a', '#003a12']], [r * 0.6, r * 0.57, ['#e0f0ff', '#2a6ae0', '#001a4a']]]) { g.save(); g.translate(x, y); OBJ.gem(g, r * 0.15, t, c); g.restore(); }
    for (const [x, y] of [[-r * 1.02, -r * 0.45], [0, -r * 0.8], [r * 1.02, -r * 0.45]]) { g.fillStyle = gemGrad(g, x, y, r * 0.11, '#fff', '#ffd36b', '#8a5a00'); g.beginPath(); g.arc(x, y, r * 0.11, 0, TAU); g.fill(); }
  },
  rose: (g, r, t) => { // crystal rose: layered glass petals
    g.save(); g.fillStyle = 'rgba(30,120,60,.9)'; g.fillRect(-r * 0.04, r * 0.2, r * 0.08, r * 0.9);
    for (let k = 0; k < 3; k++) { const rr = r * (0.85 - k * 0.22), n = 5 + k; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + k * 0.6 + t * 0.15;
      g.save(); g.rotate(a); g.beginPath(); g.ellipse(0, -rr * 0.45, rr * 0.42, rr * 0.55, 0, 0, TAU); g.fillStyle = gemGrad(g, 0, -rr * 0.45, rr * 0.6, '#ffd6de', k === 2 ? '#ff2a50' : '#d0102e', '#3a0008'); g.globalAlpha = 0.82; g.fill(); g.restore(); } }
    g.globalAlpha = 1; g.restore();
  },
};
// small still picture of an object (for the gift sheet)
const thumbs = {};
export function objThumb(k, size = 96) {
  const key = k + size; if (thumbs[key]) return thumbs[key];
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); g.translate(size / 2, size / 2);
  const glow = g.createRadialGradient(0, 0, 0, 0, 0, size / 2); glow.addColorStop(0, 'rgba(255,220,150,.35)'); glow.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = glow; g.fillRect(-size, -size, size * 2, size * 2);
  if (OBJ[k]) OBJ[k](g, size * 0.34, 0.35); else { const F = THUMB[k]; if (F) F(g, size); }
  return (thumbs[key] = c.toDataURL());
}
const THUMB = { // light-only gifts: a still of their effect
  money: (g, s) => { for (let i = 0; i < 3; i++) { g.save(); g.rotate(-0.4 + i * 0.35); g.fillStyle = ['#0f5132', '#1f8a55', '#29a366'][i]; g.fillRect(-s * 0.3, -s * 0.13, s * 0.6, s * 0.26); g.strokeStyle = '#e9c46a'; g.lineWidth = s * 0.02; g.strokeRect(-s * 0.27, -s * 0.1, s * 0.54, s * 0.2); g.restore(); } },
  meteor: (g, s) => { const q = g.createLinearGradient(-s * 0.4, s * 0.3, s * 0.25, -s * 0.2); q.addColorStop(0, 'rgba(120,180,255,0)'); q.addColorStop(1, 'rgba(220,240,255,1)'); g.strokeStyle = q; g.lineWidth = s * 0.06; g.lineCap = 'round'; g.beginPath(); g.moveTo(-s * 0.4, s * 0.3); g.lineTo(s * 0.22, -s * 0.18); g.stroke(); dot(g, s * 0.22, -s * 0.18, s * 0.16, 'rgba(150,200,255,1)'); },
  fireworks: (g, s) => { for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; g.strokeStyle = i % 2 ? '#ffd36b' : '#ff6bd6'; g.lineWidth = s * 0.025; g.beginPath(); g.moveTo(Math.cos(a) * s * 0.08, Math.sin(a) * s * 0.08); g.lineTo(Math.cos(a) * s * 0.36, Math.sin(a) * s * 0.36); g.stroke(); dot(g, Math.cos(a) * s * 0.38, Math.sin(a) * s * 0.38, s * 0.05, 'rgba(255,220,150,1)'); } dot(g, 0, 0, s * 0.14, 'rgba(255,255,255,1)'); },
  storm: (g, s) => { g.strokeStyle = '#bfe6ff'; g.lineWidth = s * 0.03; g.shadowColor = '#4fb8ff'; g.shadowBlur = s * 0.15; g.beginPath(); let x = -s * 0.05, y = -s * 0.4; g.moveTo(x, y); for (let i = 0; i < 6; i++) { x += (i % 2 ? 1 : -1) * s * 0.09; y += s * 0.13; g.lineTo(x, y); } g.stroke(); g.shadowBlur = 0; },
  galaxy: (g, s) => { for (let i = 0; i < 220; i++) { const a = i * 0.21, rr = (i / 220) * s * 0.42; dot(g, Math.cos(a) * rr, Math.sin(a) * rr * 0.6, s * 0.018 + (1 - i / 220) * s * 0.02, i % 3 ? 'rgba(190,140,255,1)' : 'rgba(120,220,255,1)'); } dot(g, 0, 0, s * 0.12, 'rgba(255,255,255,1)'); },
};
function dot(g, x, y, r, col) { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, '#fff'); q.addColorStop(0.3, col); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }

// ---------------------------------------------------------------- building blocks
function rays(j, x, y, k, col, n = 14) { // rotating god-rays
  cx.save(); cx.globalCompositeOperation = 'lighter'; cx.translate(x, y); cx.rotate(j.t * 0.35);
  for (let i = 0; i < n; i++) { cx.rotate(TAU / n); const q = cx.createLinearGradient(0, 0, 0, -Math.max(W, H)); q.addColorStop(0, col.replace('A', (0.35 * k).toFixed(3))); q.addColorStop(1, col.replace('A', '0'));
    cx.fillStyle = q; cx.beginPath(); cx.moveTo(0, 0); cx.lineTo(-W * 0.06, -Math.max(W, H)); cx.lineTo(W * 0.06, -Math.max(W, H)); cx.closePath(); cx.fill(); }
  cx.restore();
}
function flare(x, y, k, col = '255,220,170') { // anamorphic lens flare
  cx.save(); cx.globalCompositeOperation = 'lighter';
  const q = cx.createLinearGradient(x - W * 0.6, y, x + W * 0.6, y); q.addColorStop(0, `rgba(${col},0)`); q.addColorStop(0.5, `rgba(${col},${0.7 * k})`); q.addColorStop(1, `rgba(${col},0)`);
  cx.fillStyle = q; cx.fillRect(x - W * 0.6, y - 2.5, W * 1.2, 5);
  cx.globalAlpha = k; cx.drawImage(sprite(`rgba(${col},1)`), x - 70, y - 70, 140, 140);
  for (const [f, s] of [[0.4, 16], [0.7, 26], [1.25, 12]]) { const fx = x + (W / 2 - x) * f * 2, fy = y + (H / 2 - y) * f * 2; cx.globalAlpha = k * 0.35; cx.drawImage(sprite('rgba(140,200,255,1)'), fx - s, fy - s, s * 2, s * 2); }
  cx.restore();
}
function shock(x, y, p, col = '255,215,140') { if (p <= 0 || p >= 1) return; cx.save(); cx.globalCompositeOperation = 'lighter'; cx.strokeStyle = `rgba(${col},${(1 - p) * 0.8})`; cx.lineWidth = 10 * (1 - p) + 1; cx.beginPath(); cx.arc(x, y, p * Math.max(W, H) * 0.6, 0, TAU); cx.stroke(); cx.restore(); }
function vignette(k) { const q = cx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.2, W / 2, H / 2, Math.max(W, H) * 0.75); q.addColorStop(0, `rgba(0,0,0,${0.25 * k})`); q.addColorStop(1, `rgba(0,0,0,${0.8 * k})`); cx.fillStyle = q; cx.fillRect(0, 0, W, H); }
const banners = {};
function bannerImg(text) { // the metallic gold title, rendered once per text (blur is costly per frame)
  const key = text + W; if (banners[key]) return banners[key];
  const fs = Math.round(Math.min(W, 520) * 0.062), c = document.createElement('canvas'), g = c.getContext('2d');
  g.font = `900 ${fs}px Cairo, sans-serif`; const w = Math.ceil(g.measureText(text).width + 80), h = 64;
  c.width = w * DPR; c.height = h * DPR; g.scale(DPR, DPR); g.font = `900 ${fs}px Cairo, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const q = g.createLinearGradient(0, 0, w, 0); q.addColorStop(0, 'rgba(40,20,0,0)'); q.addColorStop(0.15, 'rgba(40,20,0,.75)'); q.addColorStop(0.85, 'rgba(40,20,0,.75)'); q.addColorStop(1, 'rgba(40,20,0,0)');
  g.fillStyle = q; g.fillRect(0, 6, w, 52);
  const gq = g.createLinearGradient(0, h / 2 - 18, 0, h / 2 + 18); gq.addColorStop(0, '#fff6cf'); gq.addColorStop(0.5, '#ffc83d'); gq.addColorStop(1, '#b97a12');
  g.shadowColor = 'rgba(255,190,80,.8)'; g.shadowBlur = 16; g.fillStyle = gq; g.fillText(text, w / 2, h / 2 + 2);
  const keys = Object.keys(banners); if (keys.length > 30) delete banners[keys[0]];
  return (banners[key] = { c, w, h });
}
function banner(text, k, y) {
  if (!text || k <= 0) return; const b = bannerImg(text);
  cx.save(); cx.globalAlpha = Math.min(1, k); cx.drawImage(b.c, W / 2 - b.w / 2, y - b.h / 2, b.w, b.h); cx.restore();
}
const ease = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
const GOLD = ['rgba(255,214,120,1)', 'rgba(255,180,60,1)', 'rgba(255,240,200,1)'];

// ---------------------------------------------------------------- gift sequences
// kind: object name (OBJ) or a light-only effect; big = long cinematic version; to = {x,y} where it lands (or centre)
export function giftFx(kind, big, text, to) {
  ensure(); const cxp = W / 2, cyp = H * 0.42, tx = to ? to.x : cxp, ty = to ? to.y : cyp, dur = big ? 3.8 : 2.2;
  if (kind === 'meteor') return meteor(text, tx, ty);
  if (kind === 'fireworks') return fireworks(text, big);
  if (kind === 'storm') return storm(text);
  if (kind === 'money') return money(text, tx, ty);
  if (kind === 'galaxy') return galaxy(text);
  let boomed = false;
  job(dur, (j) => {
    const t = j.t, inK = ease(t / 0.5), outK = t > dur - 0.5 ? (dur - t) / 0.5 : 1;
    if (big) { vignette(inK * outK); rays(j, cxp, cyp, inK * outK, 'rgba(255,210,130,A)'); }
    if (t > 0.35 && !boomed) { boomed = true; emit(big ? 140 : 50, { x: cxp, y: cyp, v0: 120, v1: big ? 520 : 300, l0: 0.6, l1: big ? 1.8 : 1.1, s0: 2, s1: 6, cols: GOLD, streak: true, drag: 0.96, g: 60 });
      if (big) emit(90, { x: W / 2, y: -20, jx: W / 2, ang: Math.PI / 2, spread: 0.2, v0: 60, v1: 180, l0: 1.5, l1: 3, s0: 1.5, s1: 4, cols: GOLD, g: 40, twinkle: true }); }
    if (big) shock(cxp, cyp, (t - 0.35) / 0.9);
    // the object: drops in, holds with a slow turn, then flies to the receiver
    const fly = t > dur - 0.7 ? ease((t - (dur - 0.7)) / 0.7) : 0;
    const x = cxp + (tx - cxp) * fly, y = cyp - (1 - inK) * H * 0.25 + (ty - cyp) * fly + Math.sin(t * 3) * 4;
    const r = Math.min(W, 520) * (big ? 0.2 : 0.14) * (0.6 + 0.4 * inK) * (1 - fly * 0.75);
    cx.save(); cx.globalAlpha = outK; cx.globalCompositeOperation = 'lighter'; cx.drawImage(sprite('rgba(255,200,120,1)'), x - r * 2.2, y - r * 2.2, r * 4.4, r * 4.4); cx.restore();
    cx.save(); cx.globalAlpha = outK; cx.translate(x, y); cx.rotate(Math.sin(t * 1.6) * 0.08); (OBJ[kind] || OBJ.gem)(cx, r, t); cx.restore();
    if (Math.random() < 0.5) emit(1, { x, y, jx: r, jy: r, v0: 5, v1: 30, l0: 0.4, l1: 0.9, s0: 1.5, s1: 4, cols: ['rgba(255,255,255,1)', 'rgba(255,230,170,1)'], twinkle: true });
    if (big) flare(x, y - r * 0.4, inK * outK * (0.6 + 0.4 * Math.sin(t * 2)));
    banner(text, Math.min(inK, outK) * (t > 0.4 ? 1 : 0), H * 0.72);
  });
}
function meteor(text, tx, ty) {
  const x0 = W * 1.1, y0 = -H * 0.1;
  job(1.9, (j) => { const p = ease(j.t / 1.1), x = x0 + (tx - x0) * p, y = y0 + (ty - y0) * p;
    if (j.t < 1.1) { emit(6, { x, y, v0: 10, v1: 60, l0: 0.3, l1: 0.8, s0: 3, s1: 9, cols: ['rgba(140,200,255,1)', 'rgba(255,255,255,1)'] }); flare(x, y, 0.8, '170,210,255'); }
    if (j.t >= 1.1 && !j.b) { j.b = 1; emit(80, { x: tx, y: ty, v0: 80, v1: 360, l0: 0.5, l1: 1.2, s0: 2, s1: 5, cols: ['rgba(140,200,255,1)', 'rgba(255,255,255,1)'], streak: true }); }
    shock(tx, ty, (j.t - 1.1) / 0.7, '170,210,255'); banner(text, Math.min(1, j.t * 3) * (j.t > 1.6 ? (1.9 - j.t) / 0.3 : 1), H * 0.72); });
}
function fireworks(text, big) {
  const n = big ? 6 : 3;
  job(3.2, (j) => { vignette(Math.min(1, j.t * 2) * Math.min(1, (3.2 - j.t) * 2) * 0.7);
    for (let i = 0; i < n; i++) { const at = 0.2 + i * 0.4; if (j.t > at && !j['f' + i]) { j['f' + i] = 1; const x = W * rnd(0.2, 0.8), y = H * rnd(0.18, 0.45), c = [['rgba(255,214,120,1)', 'rgba(255,255,255,1)'], ['rgba(255,107,214,1)', 'rgba(255,200,240,1)'], ['rgba(120,220,255,1)', 'rgba(255,255,255,1)']][i % 3];
      emit(110, { x, y, v0: 60, v1: 330, l0: 0.9, l1: 1.8, s0: 1.5, s1: 4, cols: c, streak: true, drag: 0.95, g: 90, twinkle: true }); } }
    banner(text, Math.min(1, j.t * 2) * Math.min(1, (3.2 - j.t) * 2), H * 0.72); });
}
// money gun without WebGL: banknotes shoot from the left side, spin and float down
function money(text, tx, ty) {
  const bills = [];
  job(3.4, (j, dt) => {
    const k = Math.min(1, j.t * 3) * Math.min(1, (3.4 - j.t) * 2); vignette(k * 0.6);
    if (j.t < 2.6 && Math.random() < 0.7) for (let i = 0; i < 2; i++) bills.push({ x: W * 0.12, y: H * 0.45, vx: rnd(260, 520), vy: rnd(-380, -120), r: rnd(0, TAU), w: rnd(-8, 8), f: rnd(0, TAU) });
    for (const b of bills) { b.vy += 520 * dt; b.vx *= 1 - 1.4 * dt; b.vy *= 1 - 1.2 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.w * dt; b.f += dt * 9;
      const bw = 46, bh = 22 * Math.abs(Math.cos(b.f)); cx.save(); cx.globalAlpha = k; cx.translate(b.x, b.y); cx.rotate(b.r);
      const q = cx.createLinearGradient(-bw / 2, 0, bw / 2, 0); q.addColorStop(0, '#0f5132'); q.addColorStop(0.5, '#29a366'); q.addColorStop(1, '#0c4a2c');
      cx.fillStyle = q; cx.fillRect(-bw / 2, -bh / 2, bw, bh); cx.strokeStyle = '#e9c46a'; cx.lineWidth = 1.5; cx.strokeRect(-bw / 2 + 2, -bh / 2 + 1, bw - 4, Math.max(0, bh - 2)); cx.restore(); }
    banner(text, k, H * 0.72); });
}
function storm(text) {
  job(2.6, (j) => { vignette(Math.min(1, j.t * 3) * Math.min(1, (2.6 - j.t) * 2)); if (Math.random() < 0.25) bolt(); if (Math.random() < 0.08) { cx.fillStyle = 'rgba(200,230,255,.25)'; cx.fillRect(0, 0, W, H); }
    banner(text, Math.min(1, j.t * 2) * Math.min(1, (2.6 - j.t) * 2), H * 0.72); });
}
function bolt() {
  let x = W * rnd(0.2, 0.8), y = 0; cx.save(); cx.globalCompositeOperation = 'lighter'; cx.lineJoin = 'round'; cx.beginPath(); cx.moveTo(x, y);
  while (y < H * 0.6) { x += rnd(-30, 30); y += rnd(20, 50); cx.lineTo(x, y); }
  cx.strokeStyle = 'rgba(80,170,255,.25)'; cx.lineWidth = 16; cx.stroke(); cx.strokeStyle = 'rgba(120,200,255,.5)'; cx.lineWidth = 7; cx.stroke(); cx.strokeStyle = 'rgba(230,245,255,1)'; cx.lineWidth = 2.2; cx.stroke(); cx.restore(); emit(20, { x, y, v0: 50, v1: 200, l0: 0.3, l1: 0.7, s0: 2, s1: 5, cols: ['rgba(150,210,255,1)'], streak: true });
}
function galaxy(text) {
  job(3.6, (j) => { const k = Math.min(1, j.t * 1.5) * Math.min(1, (3.6 - j.t) * 1.5); vignette(k);
    cx.save(); cx.globalCompositeOperation = 'lighter'; cx.translate(W / 2, H * 0.42); cx.rotate(j.t * 0.8);
    for (let i = 0; i < 260; i++) { const a = i * 0.21, rr = (i / 260) * Math.min(W, H) * 0.45 * k; const s = 6 + (1 - i / 260) * 10; cx.globalAlpha = k * 0.8; cx.drawImage(sprite(i % 3 ? 'rgba(190,140,255,1)' : 'rgba(120,220,255,1)'), Math.cos(a) * rr - s, Math.sin(a) * rr * 0.55 - s, s * 2, s * 2); }
    cx.restore(); flare(W / 2, H * 0.42, k, '220,200,255'); banner(text, k, H * 0.74); });
}
// ---------------------------------------------------------------- arrivals (vehicles) and small celebrations
export function arriveFx(kind, text) {
  ensure(); const y = H * 0.34, alt = /2$/.test(kind); kind = kind.replace(/2$/, '');
  const BEAM = alt ? '200,170,255' : '160,255,220', DUST = alt ? ['rgba(255,150,80,1)', 'rgba(255,200,140,1)', 'rgba(255,110,60,1)'] : GOLD;
  job(3.4, (j) => { const t = j.t, k = Math.min(1, t * 3) * Math.min(1, (3.4 - t) * 2.5);
    if (kind === 'streak' || kind === 'neon') { const col = kind === 'neon' ? 'rgba(80,200,255,1)' : 'rgba(255,60,60,1)'; for (let i = 0; i < 3; i++) emit(2, { x: W + 20, y: y + rnd(-30, 30), ang: Math.PI, spread: 0.02, v0: 900, v1: 1400, l0: 0.5, l1: 0.9, s0: 2, s1: 4, cols: [col, 'rgba(255,255,255,1)'], streak: true, drag: 1 });
      flare(W * (1 - ease(t / 0.8) * 0.5), y, k, kind === 'neon' ? '120,210,255' : '255,200,200'); }
    if (kind === 'beam') { cx.save(); cx.globalCompositeOperation = 'lighter'; const q = cx.createLinearGradient(0, 0, 0, y + 60); q.addColorStop(0, `rgba(${BEAM},${0.5 * k})`); q.addColorStop(1, `rgba(${BEAM},0)`); cx.fillStyle = q; cx.beginPath(); cx.moveTo(W / 2 - 20, 0); cx.lineTo(W / 2 + 20, 0); cx.lineTo(W / 2 + 120, y + 60); cx.lineTo(W / 2 - 120, y + 60); cx.fill(); cx.restore(); if (Math.random() < 0.6) emit(2, { x: W / 2, y: y + 40, jx: 90, ang: -Math.PI / 2, spread: 0.1, v0: 40, v1: 120, l0: 0.6, l1: 1.2, s0: 2, s1: 4, cols: [`rgba(${BEAM},1)`], twinkle: true }); }
    if (kind === 'thrust') { const x = W / 2, yy = H * (1.1 - ease(t / 1.2) * 0.75); emit(8, { x, y: yy + 30, ang: Math.PI / 2, spread: 0.25, v0: 200, v1: 500, l0: 0.3, l1: 0.8, s0: 4, s1: 12, cols: ['rgba(255,160,60,1)', 'rgba(255,240,180,1)', 'rgba(255,90,30,1)'] }); flare(x, yy, k, '255,200,140'); }
    if (kind === 'dust') { if (Math.random() < 0.9) emit(5, { x: rnd(0, W), y: y + 60, jy: 30, ang: -Math.PI / 2, spread: 0.8, v0: 20, v1: 120, l0: 0.8, l1: 1.6, s0: 1.5, s1: 4, cols: DUST, twinkle: true }); rays(j, W / 2, y, k * 0.7, alt ? 'rgba(255,150,90,A)' : 'rgba(255,210,130,A)', 10); }
    if (kind === 'wave') { cx.save(); cx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 3; i++) { cx.strokeStyle = `rgba(120,220,255,${0.4 * k})`; cx.lineWidth = 2; cx.beginPath(); for (let x = 0; x <= W; x += 8) cx.lineTo(x, y + 60 + i * 14 + Math.sin(x / 30 + t * 4 + i) * 8); cx.stroke(); } cx.restore(); if (Math.random() < 0.7) emit(3, { x: rnd(0, W), y: y + 60, ang: -Math.PI / 2, spread: 0.4, v0: 60, v1: 200, l0: 0.4, l1: 0.9, s0: 2, s1: 4, cols: ['rgba(160,230,255,1)', 'rgba(255,255,255,1)'], g: 300 }); }
    banner(text, k * (t > 0.5 ? 1 : 0), y + 120);
  });
}
export function burst(x, y, big) { ensure(); emit(big ? 120 : 50, { x, y, v0: 80, v1: big ? 420 : 260, l0: 0.5, l1: 1.3, s0: 1.5, s1: 5, cols: GOLD, streak: true, drag: 0.95, g: 80, twinkle: true }); }
// a still frame of an arrival effect (shop card)
export function arriveThumb(kind, w = 160, h = 100) {
  if (!kind) return '';
  const key = 'a' + kind + w; if (thumbs[key]) return thumbs[key];
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#07051a'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'lighter';
  const col = { beam2: 'rgba(200,170,255,1)', dust2: 'rgba(255,150,80,1)', streak: 'rgba(255,70,70,1)', neon: 'rgba(80,200,255,1)', beam: 'rgba(160,255,220,1)', thrust: 'rgba(255,160,60,1)', dust: 'rgba(255,214,120,1)', wave: 'rgba(120,220,255,1)' }[kind] || 'rgba(255,214,120,1)';
  if (kind === 'streak' || kind === 'neon') for (let i = 0; i < 26; i++) { const y = h * 0.5 + rnd(-h * 0.2, h * 0.2), x = rnd(0, w * 0.6), l = rnd(w * 0.2, w * 0.5); const q = g.createLinearGradient(x, 0, x + l, 0); q.addColorStop(0, col.replace('1)', '0)')); q.addColorStop(1, col); g.strokeStyle = q; g.lineWidth = rnd(1, 2.5); g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y); g.stroke(); }
  kind = kind.replace(/2$/, '');
  if (kind === 'beam') { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, col); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.beginPath(); g.moveTo(w / 2 - 6, 0); g.lineTo(w / 2 + 6, 0); g.lineTo(w / 2 + 40, h); g.lineTo(w / 2 - 40, h); g.fill(); }
  if (kind === 'thrust') for (let i = 0; i < 60; i++) dot(g, w / 2 + rnd(-8, 8), h * 0.35 + i * 1.2, rnd(3, 9) * (1 - i / 70), i % 3 ? col : 'rgba(255,240,180,1)');
  if (kind === 'dust') for (let i = 0; i < 60; i++) dot(g, rnd(0, w), rnd(h * 0.3, h), rnd(1.5, 4), col);
  if (kind === 'wave') for (let i = 0; i < 3; i++) { g.strokeStyle = col; g.lineWidth = 1.5; g.beginPath(); for (let x = 0; x <= w; x += 4) g.lineTo(x, h * 0.55 + i * 9 + Math.sin(x / 14 + i) * 5); g.stroke(); }
  dot(g, w * 0.78, h * 0.5, h * 0.3, col);
  return (thumbs[key] = c.toDataURL());
}
// a gift's picture (rendered material or a still of its light effect)
export const giftImg = (gf, size = 48) => { if (!gf) return ''; const th = giftThumbs3D(Object.keys(GIFT_CATALOG))[gf.id]; return `<img class="gimg" src="${th || objThumb(gf.fx || 'gem', size * 2)}" alt="" width="${size}" height="${size}">`; };
