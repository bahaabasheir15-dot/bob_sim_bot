// The gang lands: an island in the Nile with 10 plots. You buy one, build your house on it with stolen
// building materials, and use it: a safe for your money, an armory for your guns, the stash, a workshop
// and a greenhouse.
import * as THREE from 'three';
import { G, R, rr, pick } from './core.js';
import { Geo, mat, canvasTex, marker } from './world.js';

const col = (h) => new THREE.Color(h);
const plain = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 });
const glassM = new THREE.MeshStandardMaterial({ color: 0x9fd8ff, roughness: 0.05, metalness: 0.4, transparent: true, opacity: 0.35, depthWrite: false });
const lampM = new THREE.MeshBasicMaterial({ color: 0xfff1c8 });
const waterM = new THREE.MeshStandardMaterial({ color: 0x3fb8e8, roughness: 0.1, metalness: 0.2 });
export const LAND = { x0: -140, x1: 130, z0: 730, z1: 834, az: 782 };
export const AREA_BOX = { x0: -128, x1: 124, z0: 745, z1: 819 };
export const LAND_SPAWN = { x: -98, z: 782 };
export const PLOT_PRICE = 6000;
export const HOUSE = [
  { name: 'أرض فاضية' },
  { name: 'بيت صغير', cash: 2000, need: { wood: 12, bricks: 15, cement: 8 }, w: 10, d: 8, h: 3, gives: 'خزنة للفلوس + مخزن سلاح + المخزن' },
  { name: 'بيت دورين', cash: 6000, need: { bricks: 30, cement: 20, steel: 12, glass: 6, wood: 10 }, w: 14, d: 10, h: 3.2, gives: 'ورشة تصنيع سلاح + صوبة زراعة + سور عالي' },
  { name: 'فيلا محصّنة', cash: 15000, need: { bricks: 50, cement: 35, steel: 25, glass: 12, tools: 6 }, w: 18, d: 12, h: 3.4, gives: 'سور 3 متر وأبراج + حمام سباحة + أمان أعلى' },
];
const PW = 34, PD = 30; // plot size: along the avenue, and deep
export const plots = [];

// ---------------------------------------------------------------- the island
export function buildLands(scene) {
  const g = new Geo(), { x0, x1, z0, z1, az } = LAND;
  g.box(x0 - 6, -1.2, z0 - 6, x1 + 6, -0.05, z1 + 6, col('#d6bd86')); // sand shore
  g.box(x0, -0.05, z0, x1, 0, z1, col('#5f8f48'));
  // the avenue, sidewalks, a centre line
  g.box(x0 + 4, 0, az - 6, x1 - 4, 0.02, az + 6, col('#3c3a42'));
  for (let x = x0 + 8; x < x1 - 8; x += 7) g.box(x, 0.02, az - 0.12, x + 3.5, 0.03, az + 0.12, col('#f2e6cc'));
  for (const s of [-1, 1]) g.box(x0 + 4, 0, az + s * 6, x1 - 4, 0.14, az + s * 7.4, col('#b8ada0'));
  // the jetty at the west end, a boat
  g.box(x0 - 22, -0.4, az - 3, x0 + 6, 0.12, az + 3, col('#8a6a48'));
  for (let x = x0 - 21; x < x0 + 6; x += 1.1) g.box(x, 0.12, az - 3, x + 0.9, 0.16, az + 3, col('#a07a52'));
  for (const x of [x0 - 20, x0 - 10, x0]) for (const s of [-1, 1]) g.box(x - 0.2, -1.2, az + s * 3 - 0.2, x + 0.2, 0.9, az + s * 3 + 0.2, col('#5a4030'));
  g.box(x0 - 30, -0.6, az + 4, x0 - 16, 0.5, az + 8, col('#f2f2ea')); g.box(x0 - 28, 0.5, az + 4.6, x0 - 20, 1.3, az + 7.4, col('#2a5aa0'));
  // the entrance arch
  for (const s of [-1, 1]) g.box(x0 + 9 - 0.6, 0, az + s * 7.6 - 0.6, x0 + 9 + 0.6, 6.5, az + s * 7.6 + 0.6, col('#2a2d33'));
  g.box(x0 + 8.6, 5.8, az - 8.3, x0 + 9.4, 6.9, az + 8.3, col('#2a2d33'));
  // palms and bushes on the edges, lamps along the avenue
  const trunk = col('#7a5a3a'), leaf = col('#3f7a32');
  for (let k = 0; k < 36; k++) {
    const x = rr(x0 + 2, x1 - 2), z = R() < 0.5 ? rr(z0 + 1, z0 + 9) : rr(z1 - 9, z1 - 1);
    if (Math.abs(z - az) < 12) continue;
    if (R() < 0.6) { g.box(x - 0.18, 0, z - 0.18, x + 0.18, 4.2, z + 0.18, trunk); for (let a = 0; a < 5; a++) { const an = a * 1.26; g.box(x + Math.cos(an) * 0.2 - 0.9, 4.1, z + Math.sin(an) * 0.2 - 0.25, x + Math.cos(an) * 0.2 + 0.9, 4.3, z + Math.sin(an) * 0.2 + 0.25, leaf); } }
    else g.box(x - 0.7, 0, z - 0.7, x + 0.7, 1.0, z + 0.7, col('#4f8a3a'));
  }
  const m = g.mesh(plain); m.receiveShadow = true; m.castShadow = true; scene.add(m);
  for (let x = x0 + 16; x < x1 - 6; x += 21) for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.18, 4.6, 0.18), mat('#2a2d33')); p.position.set(x, 2.3, az + s * 6.7); scene.add(p);
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.18, 0.4), lampM); l.position.set(x, 4.6, az + s * 6.3); scene.add(l);
  }
  const sign = boardMesh(6.4, 1.6, (c, w, h) => { c.fillStyle = '#14112a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#ffc83d'; c.lineWidth = 8; c.strokeRect(6, 6, w - 12, h - 12); txt(c, 'أراضي العصابات', w / 2, h / 2 + 4, 66, '#ffc83d'); });
  sign.position.set(x0 + 9, 6.35, az); sign.rotation.y = Math.PI / 2; scene.add(sign);
  // the way back out
  G.landExits = [{ x: x0 + 18, z: az, name: 'المرسى' }];
  for (const e of G.landExits) Object.assign(e, marker(scene, e.x, e.z, 0x3dff8a, 2.2));
  // the plots: five each side of the avenue
  for (let i = 0; i < 10; i++) {
    const c = i % 5, fz = i < 5 ? 1 : -1, cx = -84 + c * 42, frontZ = az - fz * 7.6;
    const pl = { i, cx, fz, frontZ, cz: frontZ - fz * PD / 2, grp: null, cols: [], st: [], roof: [], box: null };
    pl.toW = (u, v) => [cx + u, frontZ - fz * v];
    const mk = marker(scene, ...pl.toW(-6, -1.6), 0xffc83d, 0.8); pl.beam = mk.beam; pl.ring = mk.ring;
    plots.push(pl);
  }
  G.plots = plots;
}

// ---------------------------------------------------------------- one plot and its house
function txt(c, t, x, y, size, color) { c.fillStyle = color; c.font = `900 ${size}px Cairo, Tahoma`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'rtl'; let s = size; while (c.measureText(t).width > c.canvas.width - 30 && s > 16) { s -= 3; c.font = `900 ${s}px Cairo, Tahoma`; } c.fillText(t, x, y); }
function boardMesh(w, h, draw) {
  const tex = canvasTex(512, Math.round((512 * h) / w), (c, W, H) => draw(c, W, H));
  // two faces back to back, so the text reads right from both sides
  const g = new THREE.Group(), mt = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  const a = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mt), b = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mt);
  b.rotation.y = Math.PI; a.position.z = 0.01; b.position.z = -0.01; g.add(a, b);
  return g;
}
function clearPlot(pl) {
  if (pl.grp) { G.scene.remove(pl.grp); pl.grp.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
  for (const c of pl.cols) { const k = G.colliders.indexOf(c); if (k >= 0) G.colliders.splice(k, 1); }
  pl.cols = []; pl.st = []; pl.roof = []; pl.box = null; pl.grp = null;
}
// owner: 'me', 'free' (for sale) or 'taken' (someone else's; shown as for sale until the lands go online)
export function buildPlot(pl, owner, lv) {
  clearPlot(pl);
  const grp = new THREE.Group(), g = new Geo(), I = new Geo(), R2 = new Geo();
  pl.grp = grp; pl.owner = owner; pl.lv = lv;
  const W2 = PW / 2;
  // a box in plot space (u across, v deep, y up); solid ones also block movement
  const B = (geo, u0, v0, u1, v1, y0, y1, c, solid) => {
    const [ax, az] = pl.toW(u0, v0), [bx, bz] = pl.toW(u1, v1);
    const X0 = Math.min(ax, bx), X1 = Math.max(ax, bx), Z0 = Math.min(az, bz), Z1 = Math.max(az, bz);
    geo.box(X0, y0, Z0, X1, y1, Z1, c);
    if (solid) { const cl = { x0: X0, z0: Z0, x1: X1, z1: Z1, h: y1 }; G.colliders.push(cl); pl.cols.push(cl); }
  };
  const st = (k, u, v, label) => { const [x, z] = pl.toW(u, v); pl.st.push({ k, x, z, label, pl }); };
  const mine = owner === 'me';
  // ground of the plot
  B(g, -W2, 0, W2, PD, 0, mine && lv > 0 ? 0.05 : 0.03, col(mine && lv > 0 ? '#6fa055' : '#8a7558'));
  if (mine && lv > 0) B(g, -1.6, 0, 1.6, PD - 2 - HOUSE[lv].d, 0.05, 0.07, col('#c8bca8')); // path to the door
  // fence / walls with a gate in front
  const wallH = !mine ? 0.8 : [0.9, 1.1, 2.3, 3.0][lv], wallC = col(!mine || lv === 0 ? '#8a6a48' : lv === 1 ? '#b8523a' : '#d8cfc0'), T = !mine || lv === 0 ? 0.12 : 0.3;
  if (!mine || lv === 0) {
    for (const [u, v] of [[-W2, 0], [W2, 0], [-W2, PD], [W2, PD], [-3, 0], [3, 0], [0, PD], [-W2, PD / 2], [W2, PD / 2]]) B(g, u - 0.12, v - 0.12, u + 0.12, v + 0.12, 0, 1.1, col('#5a4030'), true);
    for (const [a, b] of [[[-W2, 0], [-3, 0]], [[3, 0], [W2, 0]], [[-W2, PD], [W2, PD]], [[-W2, 0], [-W2, PD]], [[W2, 0], [W2, PD]]]) B(g, Math.min(a[0], b[0]) - 0.03, Math.min(a[1], b[1]) - 0.03, Math.max(a[0], b[0]) + 0.03, Math.max(a[1], b[1]) + 0.03, 0.75, 0.82, col('#d8c8a0'));
  } else {
    B(g, -W2, PD - T, W2, PD, 0, wallH, wallC, true);
    B(g, -W2, 0, -W2 + T, PD, 0, wallH, wallC, true); B(g, W2 - T, 0, W2, PD, 0, wallH, wallC, true);
    B(g, -W2, 0, -3, T, 0, wallH, wallC, true); B(g, 3, 0, W2, T, 0, wallH, wallC, true);
    if (lv >= 2) for (const s of [-1, 1]) B(g, s * 3 - 0.35, -0.35, s * 3 + 0.35, 0.35, 0, wallH + 0.8, col('#3a3a40'), true);
    if (lv >= 3) for (const [u, v] of [[-W2, 0], [W2, 0], [-W2, PD], [W2, PD]]) { B(g, u - 1, v - 1, u + 1, v + 1, 0, 4.6, col('#c8bfb0'), true); B(g, u - 1.2, v - 1.2, u + 1.2, v + 1.2, 4.6, 4.8, col('#3a3a40')); }
  }
  // sign board at the gate
  const bd = boardMesh(2.6, 1.3, (c, w, h) => {
    c.fillStyle = mine ? '#0f3a22' : '#2a1d0a'; c.fillRect(0, 0, w, h); c.strokeStyle = mine ? '#3dff8a' : '#ffc83d'; c.lineWidth = 10; c.strokeRect(5, 5, w - 10, h - 10);
    txt(c, 'قطعة ' + (pl.i + 1), w / 2, h * 0.3, 52, '#fff');
    txt(c, mine ? (lv ? HOUSE[lv].name : 'أرضك') : '$' + PLOT_PRICE.toLocaleString('en') + ' للبيع', w / 2, h * 0.68, 50, mine ? '#3dff8a' : '#ffc83d');
  });
  { const [x, z] = pl.toW(-6, -1.4); bd.position.set(x, 1.9, z); bd.rotation.y = pl.fz > 0 ? 0 : Math.PI; grp.add(bd); B(g, -6.06, -1.46, -5.94, -1.34, 0, 1.25, col('#3a2a1a')); }
  st('board', -6, -2.6, mine ? (lv < 3 ? 'ابني' : 'بيتك') : 'اشتري');
  pl.beam.visible = !mine; pl.ring.visible = true;
  // the house
  if (mine && lv > 0) {
    const H = HOUSE[lv], hw = H.w / 2, v0 = PD - 2 - H.d, v1 = PD - 2, h = H.h, t = 0.25;
    const wc = col(lv === 1 ? '#c86a48' : lv === 2 ? '#e8dcc8' : '#f2efe8'), trim = col(lv === 3 ? '#2a2d33' : '#8a5a3a');
    pl.box = (() => { const [ax, az] = pl.toW(-hw, v0), [bx, bz] = pl.toW(hw, v1); return { x0: Math.min(ax, bx) + 0.2, x1: Math.max(ax, bx) - 0.2, z0: Math.min(az, bz) + 0.2, z1: Math.max(az, bz) - 0.2 }; })();
    // floor, walls (door gap in front), corner trims
    B(I, -hw, v0, hw, v1, 0.05, 0.12, col(lv === 3 ? '#e8e2d8' : '#b89a78'));
    for (let u = -hw; u < hw - 0.01; u += 1) for (let v = v0; v < v1 - 0.01; v += 1) if ((Math.round(u + hw) + Math.round(v - v0)) % 2) B(I, u, v, Math.min(hw, u + 1), Math.min(v1, v + 1), 0.12, 0.125, col(lv === 3 ? '#d8d0c4' : '#a88a68'));
    B(g, -hw, v1 - t, hw, v1, 0, h, wc, true);
    B(g, -hw, v0, -hw + t, v1, 0, h, wc, true); B(g, hw - t, v0, hw, v1, 0, h, wc, true);
    B(g, -hw, v0, -0.9, v0 + t, 0, h, wc, true); B(g, 0.9, v0, hw, v0 + t, 0, h, wc, true); B(g, -0.9, v0, 0.9, v0 + t, 2.3, h, wc);
    for (const u of [-hw, hw]) B(g, u - 0.12, v0 - 0.12, u + 0.12, v0 + 0.12, 0, h + 0.1, trim);
    B(g, -1.1, v0 - 0.08, -0.9, v0 + 0.3, 0, 2.4, trim); B(g, 0.9, v0 - 0.08, 1.1, v0 + 0.3, 0, 2.4, trim); B(g, -1.1, v0 - 0.08, 1.1, v0 + 0.3, 2.3, 2.5, trim);
    // windows
    for (const u of [-hw + 1.8, hw - 1.8]) { const [x, z] = pl.toW(u, v0 - 0.02); const w = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.2, 0.06), glassM); w.position.set(x, 1.6, z); grp.add(w); B(g, u - 0.9, v0 - 0.1, u + 0.9, v0 + 0.02, 0.92, 1.0, trim); }
    // roof: hidden while you are inside; on the bigger houses an upper floor
    B(R2, -hw - 0.3, v0 - 0.3, hw + 0.3, v1 + 0.3, h, h + 0.25, col(lv === 1 ? '#7a3a2a' : '#8a8580'));
    if (lv >= 2) {
      const uw = lv === 3 ? hw - 1 : hw - 2, uv0 = v0 + (lv === 3 ? 0 : 2);
      B(R2, -uw, uv0, uw, v1, h + 0.25, 2 * h, wc);
      for (const u of [-uw + 1.6, 0, uw - 1.6]) B(R2, u - 0.7, uv0 - 0.05, u + 0.7, uv0, h + 1.0, h + 2.2, col('#3a5a7a'));
      B(R2, -uw - 0.2, uv0 - 0.2, uw + 0.2, v1 + 0.2, 2 * h, 2 * h + 0.2, col('#8a8580'));
      if (lv === 3) { B(R2, -hw, v0 - 2.2, hw, v0, h + 0.1, h + 0.25, col('#d8d0c4')); for (const u of [-hw + 0.2, hw - 0.2]) B(R2, u - 0.05, v0 - 2.2, u + 0.05, v0, h + 0.25, h + 1.2, col('#2a2d33')); B(R2, -hw, v0 - 2.25, hw, v0 - 2.15, h + 1.1, h + 1.2, col('#2a2d33')); }
    }
    // furniture and the stations
    const metal = col('#3a3d44'), wood = col('#7a5232');
    B(I, -hw + 0.4, v1 - 1.2, -hw + 1.4, v1 - 0.4, 0.12, 1.3, metal, true); B(I, -hw + 0.5, v1 - 1.25, -hw + 1.3, v1 - 1.2, 0.5, 1.1, col('#5a5e66')); B(I, -hw + 0.85, v1 - 1.3, -hw + 1.05, v1 - 1.25, 0.75, 0.95, col('#ffc83d'));
    st('safe', -hw + 0.9, v1 - 2.0, 'الخزنة');
    B(I, -1.4, v1 - 0.55, 1.4, v1 - t, 0.12, 2.2, wood, true);
    for (let k = 0; k < 4; k++) B(I, -1.2 + k * 0.7, v1 - 0.62, -0.8 + k * 0.7, v1 - 0.55, 0.9, 1.9, col('#2a2a30'));
    st('arm', 0, v1 - 1.5, 'السلاح');
    B(I, hw - 1.2, v1 - 3.2, hw - t, v1 - 0.4, 0.12, 2.0, wood, true);
    for (let k = 0; k < 3; k++) for (let j = 0; j < 4; j++) B(I, hw - 1.1, v1 - 3.1 + j * 0.68, hw - 0.4, v1 - 2.6 + j * 0.68, 0.5 + k * 0.5, 0.85 + k * 0.5, col(pick(['#c8a070', '#8a8a8a', '#b8523a', '#2f6fd0'])));
    st('stash', hw - 2.0, v1 - 1.8, 'المخزن');
    // living corner: rug, sofa, table, a lamp
    B(I, -hw + 1, v0 + 1, -hw + 4, v0 + 3.4, 0.125, 0.14, col('#8a2a3a'));
    B(I, -hw + 0.4, v0 + 1, -hw + 1.2, v0 + 3.4, 0.12, 0.75, col('#3a4a6a'), true);
    B(I, -hw + 2.0, v0 + 1.7, -hw + 3.2, v0 + 2.7, 0.12, 0.55, wood, true);
    { const [x, z] = pl.toW(0, (v0 + v1) / 2); const lp = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 1.2), lampM); lp.position.set(x, h - 0.05, z); grp.add(lp); }
    if (lv >= 2) {
      // workshop bench with a vice and tools
      B(I, hw - 3.2, v0 + 0.4, hw - 0.4, v0 + 1.3, 0.12, 1.0, col('#5a4a3a'), true);
      B(I, hw - 2.8, v0 + 0.5, hw - 2.4, v0 + 0.9, 1.0, 1.25, metal); B(I, hw - 1.6, v0 + 0.45, hw - 0.6, v0 + 0.8, 1.0, 1.08, col('#b8423a'));
      st('work', hw - 1.8, v0 + 2.1, 'الورشة');
      // greenhouse in the yard
      const gu0 = 7.5, gu1 = 15.5, gv0 = 3.5, gv1 = 10.5;
      B(g, gu0, gv0, gu1, gv1, 0.05, 0.2, col('#6a4a32'));
      for (let u = gu0 + 0.8; u < gu1 - 0.5; u += 1.6) for (let v = gv0 + 0.8; v < gv1 - 0.5; v += 1.4) B(g, u - 0.3, v - 0.3, u + 0.3, v + 0.3, 0.2, 0.25, col('#4a3020'));
      const [gx, gz] = pl.toW((gu0 + gu1) / 2, (gv0 + gv1) / 2);
      const gh = new THREE.Mesh(new THREE.BoxGeometry(gu1 - gu0, 2.6, gv1 - gv0), glassM); gh.position.set(gx, 1.35, gz); grp.add(gh);
      const fr = new THREE.Mesh(new THREE.BoxGeometry(gu1 - gu0 + 0.1, 0.1, gv1 - gv0 + 0.1), mat('#e8e8e8')); fr.position.set(gx, 2.7, gz); grp.add(fr);
      pl.plants = [];
      for (let u = gu0 + 0.8; u < gu1 - 0.5; u += 1.6) for (let v = gv0 + 0.8; v < gv1 - 0.5; v += 1.4) { const [px, pz] = pl.toW(u, v); const pm = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1, 6), mat('#4f9a3a')); pm.position.set(px, 0.7, pz); grp.add(pm); pl.plants.push(pm); }
      st('farm', (gu0 + gu1) / 2, gv0 - 1.2, 'الصوبة');
    }
    if (lv >= 3) {
      // a pool and loungers in the front yard
      B(g, -15, 3, -6, 10, 0.05, 0.25, col('#e8e2d8'));
      const [px, pz] = pl.toW(-10.5, 6.5); const pool = new THREE.Mesh(new THREE.BoxGeometry(8, 0.1, 6), waterM); pool.position.set(px, 0.27, pz); grp.add(pool);
      for (const u of [-14, -12]) B(g, u - 0.4, 11, u + 0.4, 13, 0.05, 0.45, col('#f2f2f2'));
    }
  }
  const mesh = g.mesh(plain); mesh.castShadow = true; mesh.receiveShadow = true; grp.add(mesh);
  if (I.P.length) { const mi = I.mesh(plain); mi.receiveShadow = true; grp.add(mi); }
  if (R2.P.length) { const mr = R2.mesh(plain); mr.castShadow = true; grp.add(mr); pl.roof.push(mr); }
  G.scene.add(grp);
}
// rebuild all ten plots from the save
export function syncLands(home) {
  for (const pl of plots) buildPlot(pl, home.plot === pl.i ? 'me' : 'free', home.plot === pl.i ? home.lv : 0);
}
export function landStations() { const out = []; for (const pl of plots) for (const s of pl.st) out.push(s); return out; }
// roof off while you are inside your house; the greenhouse plants grow with the crop
export function updateLands(home) {
  const p = G.player;
  const pl = plots[home.plot];
  let inside = false;
  if (pl && pl.box) { const b = pl.box; inside = !p.car && p.pos.x > b.x0 && p.pos.x < b.x1 && p.pos.z > b.z0 && p.pos.z < b.z1; for (const r of pl.roof) r.visible = !inside; }
  G.indoors = inside;
  if (pl && pl.plants) {
    const f = home.farm, k = f && f.t0 ? Math.min(1, (Date.now() - f.t0) / (f.grow * 1000)) : 0;
    for (const m of pl.plants) { m.visible = !!(f && f.t0); m.scale.setScalar(0.25 + 0.95 * k); m.material.color.setHex(k >= 1 ? 0x7fc24a : 0x4f9a3a); }
  }
}
