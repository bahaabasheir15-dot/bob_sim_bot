// Shared state, constants and helpers.
import * as THREE from 'three';

export const $ = (id) => document.getElementById(id);
function mulberry(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const R = mulberry(20261204);
export const rr = (a, b) => a + (b - a) * R();
export const ri = (a, b) => Math.floor(rr(a, b + 1));
export const pick = (a) => a[Math.floor(R() * a.length)];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const fmt = (n) => '$' + Math.round(n).toLocaleString('en-US');
export const TAU = Math.PI * 2;
export function angLerp(a, b, t) { return a + angDiff(a, b) * t; }
export function angDiff(a, b) { return ((((b - a + Math.PI) % TAU) + TAU) % TAU) - Math.PI; }
export function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export const damp = (k, dt) => 1 - Math.exp(-k * dt);

// ---------------------------------------------------------------- world dimensions
export const NB = 8, BLOCK = 28, ROAD = 12, P = BLOCK + ROAD, WORLD = NB * P + ROAD, HALF = WORLD / 2, SW = 2.6;
export const roadC = (i) => -HALF + ROAD / 2 + i * P;
// the forest north of the city (the second area, with the drug farms)
export const FD = 170, FZ0 = -HALF - FD;
export function groundY(x, z) {
  const lx = x + HALF - ROAD, lz = z + HALF - ROAD;
  if (lx < 0 || lz < 0 || lx >= NB * P || lz >= NB * P) return 0;
  return lx % P < BLOCK && lz % P < BLOCK ? 0.22 : 0;
}
export function onRoad(x, z) { return groundY(x, z) === 0; }

// ---------------------------------------------------------------- save
const SAVE_KEY = 'nileheist_v1', PROF_KEY = 'nileheist_profiles';
// player profiles: every player on this device has a name and an own save
export function getProfiles() {
  try { const p = JSON.parse(localStorage.getItem(PROF_KEY) || 'null'); if (p && p.list && p.list.length && p.list.some((x) => x.id === p.cur)) return p; } catch (e) { /* ignore */ }
  const p = { list: [{ id: 'p1', name: 'اللاعب 1', t: Date.now() }], cur: 'p1' };
  try { const old = localStorage.getItem(SAVE_KEY); if (old && !localStorage.getItem('nileheist_p_p1')) localStorage.setItem('nileheist_p_p1', old); localStorage.setItem(PROF_KEY, JSON.stringify(p)); } catch (e) { /* ignore */ }
  return p;
}
export function setProfiles(p) { try { localStorage.setItem(PROF_KEY, JSON.stringify(p)); } catch (e) { /* ignore */ } }
export const profKey = (id) => 'nileheist_p_' + id;
export function peekSave(id) { try { return JSON.parse(localStorage.getItem(profKey(id)) || 'null'); } catch (e) { return null; } }
const CUR = getProfiles().cur;
export const defSave = () => ({
  cash: 0, up: { speed: 0, stamina: 0, bag: 0, tools: 0, contacts: 0 },
  stats: { earned: 0, heists: 0, busted: 0, best: 0, cars: 0 },
  tut: 0, sound: true, hq: true, autoQ: false,
  guns: { pistol: false, shotgun: false, smg: false, rifle: false, sniper: false }, ammo: { pistol: 0, shotgun: 0, smg: 0, rifle: 0, sniper: 0 }, armor: 0, vestLv: 0, helm: 0, helmLv: 0, nades: { frag: 0, smoke: 0 }, nadeK: 'frag', heals: { band: 2, kit: 0 },
  base: 0, crew: 0, goods: 0, income: 0, guards: 0, myCar: null,
  stash: { cash: 0, guns: { pistol: false, shotgun: false, smg: false, rifle: false, sniper: false }, ammo: { pistol: 0, shotgun: 0, smg: 0, rifle: 0, sniper: 0 }, prod: { hash: 0, coke: 0, shabu: 0 } },
  biz: { hash: { own: false, field: 'empty', t0: 0, raw: 0, proc: 0, t1: 0, done: 0, men: 0, fund: 0, free: 0, pfree: 0 }, coke: { own: false, field: 'empty', t0: 0, raw: 0, proc: 0, t1: 0, done: 0, men: 0, fund: 0, free: 0, pfree: 0 }, shabu: { own: false, field: 'empty', t0: 0, raw: 0, proc: 0, t1: 0, done: 0, men: 0, fund: 0, free: 0, pfree: 0 } },
  prod: { hash: 0, coke: 0, shabu: 0 },
  dist: { hash: 0, coke: 0, shabu: 0, t: 0, cash: 0 },
  // settings: camera sensitivity, invert up/down, camera distance, auto follow, shake, button size and moved buttons
  // levels, missions, outfits, gems
  pg: { lv: 1, xp: 0, gems: 25, cnt: {}, main: 0, mainNote: -1, day: null, outfits: ['soldier'], outfit: 'soldier', skins: ['std'], skin: 'std', boost: 0, packs: [] },
  sens: 1, invY: false, camFar: 1, camAuto: true, shake: true, btnScale: 1, layout: {},
});
export function loadSave() {
  let save = defSave();
  try {
    const s = JSON.parse(localStorage.getItem(profKey(CUR)) || 'null');
    if (s) {
      const d = defSave();
      save = Object.assign(d, s, {
        up: Object.assign(d.up, s.up || {}), stats: Object.assign(d.stats, s.stats || {}),
        guns: Object.assign(d.guns, s.guns || {}), ammo: Object.assign(d.ammo, s.ammo || {}),
        stash: Object.assign(d.stash, s.stash || {}, { guns: Object.assign(d.stash.guns, (s.stash || {}).guns || {}), ammo: Object.assign(d.stash.ammo, (s.stash || {}).ammo || {}) }), heals: Object.assign(d.heals, s.heals || {}), nades: Object.assign(d.nades, s.nades || {}), pg: Object.assign(d.pg, s.pg || {}), dist: Object.assign(d.dist, s.dist || {}), prod: Object.assign(d.prod, s.prod || {}),
        biz: { hash: Object.assign(d.biz.hash, (s.biz || {}).hash || {}), coke: Object.assign(d.biz.coke, (s.biz || {}).coke || {}), shabu: Object.assign(d.biz.shabu, (s.biz || {}).shabu || {}) },
      });
    }
      if (save.armor > 0 && !save.vestLv) save.vestLv = 1;
  } catch (e) { /* storage unavailable */ }
  return save;
}
export function persist() { G.save.savedAt = Date.now(); try { localStorage.setItem(profKey(CUR), JSON.stringify(G.save)); } catch (e) { /* ignore */ } if (G.onPersist) G.onPersist(); }
export const curProfile = () => CUR;

// ---------------------------------------------------------------- the shared game object
export const G = {
  state: 'loading', time: 0, save: loadSave(),
  scene: null, camera: null, renderer: null,
  colliders: [], blocks: [], buildings: [], targets: [],
  safehouse: null, fence: null, market: null,
  civs: [], cops: [], cars: [], hides: [], hq: null, farms: {}, hqGate: null, hqHouse: null, garage: null, stash: null, guardsL: [], gang: [], buyers: [], dealerF: null,
  policeETA: 0, hostile: false, standoff: false, // seconds until police reinforcements reach the scene
  player: null, wanted: 0, seenT: 0, lastKnown: new THREE.Vector2(),
  tod: 18.2, // time of day in hours
  night: 0, // 0 day .. 1 night
  input: { jx: 0, jy: 0, action: false, actionEdge: false, sprint: false, fire: false, keys: {} },
  hooks: {}, // cross-module callbacks: toast, setWanted, busted, ...
};

export const UPG = [
  { id: 'speed', name: 'كوتشي جري', desc: 'سرعة أعلى في المشي والجري', costs: [400, 1200, 3000, 7000] },
  { id: 'stamina', name: 'لياقة', desc: 'نفَس أطول في الجري', costs: [300, 900, 2500, 6000] },
  { id: 'bag', name: 'شنطة أكبر', desc: 'تشيل غنيمة أكتر', costs: [300, 1000, 3000, 8000] },
  { id: 'tools', name: 'عدّة فتح', desc: 'سرقة أسرع، وفتح عربيات أسرع. مستوى 1 يفتح المجوهرات، و2 يفتح البنوك', costs: [500, 1500, 4000, 9000] },
  { id: 'contacts', name: 'معارف', desc: 'البوليس بينساك أسرع لما تهرب', costs: [400, 1200, 3500, 8000] },
];
export const BAG = [600, 1500, 4000, 10000, 25000];
export const TT = {
  kiosk: { name: 'الكشك', sign: 'كشك', color: 0xffc83d, css: '#ffc83d', loot: [120, 200], time: 2.5, stars: 1, cd: 90, tools: 0, hold: true },
  hardware: { name: 'محل أدوات البناء', sign: 'أدوات بناء', color: 0xff8a3d, css: '#ff8a3d', loot: [100, 220], time: 4, stars: 1, cd: 150, tools: 0, hold: true },
  atm: { name: 'الصراف', sign: 'ATM', color: 0x39c6ff, css: '#39c6ff', loot: [250, 420], time: 4, stars: 1, cd: 120, tools: 0 },
  jewel: { name: 'محل المجوهرات', sign: 'مجوهرات', color: 0xff5fa2, css: '#ff5fa2', loot: [800, 1300], time: 6, stars: 2, cd: 180, tools: 1 },
  bank: { name: 'البنك', sign: 'بنك', color: 0xb98cff, css: '#b98cff', loot: [2600, 4200], time: 10, stars: 3, cd: 300, tools: 2 },
};
// things you carry out of the shops besides cash: sold to the dealer, or kept to build your house later
export const ITEMS = {
  cig: { name: 'كرتونة سجاير', ic: '🚬', v: 40, w: 1 },
  cards: { name: 'كروت شحن', ic: '📱', v: 30, w: 0.5 },
  snacks: { name: 'مشروبات وشيبسي', ic: '🥤', v: 15, w: 1 },
  chain: { name: 'سلسلة دهب', ic: '📿', v: 180, w: 0.5 },
  watch: { name: 'ساعة غالية', ic: '⌚', v: 260, w: 0.5 },
  diamond: { name: 'ألماظة', ic: '💎', v: 450, w: 0.2 },
  goldbar: { name: 'سبيكة دهب', ic: '🥇', v: 700, w: 2 },
  usd: { name: 'رزمة دولارات', ic: '💵', v: 350, w: 0.5 },
  wood: { name: 'خشب', ic: '🪵', v: 35, w: 2, build: true },
  cement: { name: 'شكارة أسمنت', ic: '🪨', v: 45, w: 3, build: true },
  bricks: { name: 'طوب', ic: '🧱', v: 30, w: 2.5, build: true },
  steel: { name: 'حديد تسليح', ic: '🔩', v: 60, w: 2, build: true },
  glass: { name: 'لوح إزاز', ic: '🪟', v: 50, w: 2, build: true },
  tools: { name: 'عدّة', ic: '🧰', v: 120, w: 2, build: true },
};
// what each shop can give: [item, min, max]
export const DROPS = {
  kiosk: [['cig', 1, 3], ['cards', 1, 3], ['snacks', 1, 4]],
  atm: [],
  jewel: [['chain', 1, 3], ['watch', 1, 2], ['diamond', 0, 2]],
  bank: [['goldbar', 1, 2], ['usd', 1, 3]],
  hardware: [['wood', 2, 4], ['cement', 1, 3], ['bricks', 2, 4], ['steel', 1, 3], ['glass', 0, 2], ['tools', 0, 1]],
};
// how many kilos of things the bag holds, per bag upgrade
export const ITEM_W = [40, 60, 90, 130, 180];
export const WEAPONS = {
  pistol: { name: 'مسدس', price: 1500, pack: 24, packPrice: 120, dmg: 34, rate: 0.32, range: 30, acc: 0.85, auto: false, pellets: 1, mag: 12, reload: 1.3, kick: 0.025 },
  shotgun: { name: 'خرطوش', price: 4000, pack: 10, packPrice: 200, dmg: 30, rate: 0.95, range: 15, acc: 0.95, auto: false, pellets: 5, mag: 6, reload: 2.2, kick: 0.06 },
  smg: { name: 'رشاش', price: 6500, pack: 60, packPrice: 300, dmg: 17, rate: 0.085, range: 26, acc: 0.7, auto: true, pellets: 1, mag: 30, reload: 1.8, kick: 0.012 },
  rifle: { name: 'رشاش هجومي', price: 12000, pack: 60, packPrice: 450, dmg: 25, rate: 0.115, range: 42, acc: 0.8, auto: true, pellets: 1, mag: 30, reload: 2.2, kick: 0.016 },
  sniper: { name: 'قناصة', price: 18000, pack: 10, packPrice: 400, dmg: 95, rate: 1.35, range: 85, acc: 0.93, auto: false, pellets: 1, mag: 5, reload: 2.8, kick: 0.09, scope: true },
};
// healing: bandage (a little, quick) and first aid kit (a lot, slow); you can walk slowly while healing
export const HEALS = {
  band: { name: 'شاش', hp: 20, time: 2.2, price: 150, ic: '🩹' },
  kit: { name: 'علبة إسعاف', hp: 75, time: 4.5, price: 600, ic: '✚' },
};
export const ARMOR_PRICE = 800;
// body armour (vest) and helmet, levels 1..3: the vest takes a share of each hit, the helmet makes every hit smaller;
// both wear out (100 = new) and are bought again at the black market
export const VESTS = [null, { name: 'صديري مستوى 1', abs: 0.4, price: 800, col: '#5d6b4a' }, { name: 'صديري مستوى 2', abs: 0.55, price: 2500, col: '#2f3a4a' }, { name: 'صديري مستوى 3', abs: 0.7, price: 6000, col: '#1b1d22' }];
export const HELMS = [null, { name: 'خوذة مستوى 1', red: 0.1, price: 600, col: '#6b7350' }, { name: 'خوذة مستوى 2', red: 0.18, price: 2000, col: '#364052' }, { name: 'خوذة مستوى 3', red: 0.26, price: 5000, col: '#16181d' }];
// grenades: frag (blows up after a moment) and smoke (a cloud the police cannot shoot through)
export const NADES = { frag: { name: 'قنبلة', price: 400, ic: '💣' }, smoke: { name: 'دخان', price: 250, ic: '💨' } };
// gang headquarters: level 1..3 (price, crew slots, income per game hour)
export const BASE = [
  { price: 6000, slots: 2, income: 0, name: 'مقر صغير' },
  { price: 15000, slots: 4, income: 60, name: 'مقر متوسط + ورشة' },
  { price: 32000, slots: 6, income: 160, name: 'مقر كبير + بزنس' },
];
export const RECRUIT_PRICE = 1500;
export const GUARD_PRICE = 2500;
export const MANAGER_PRICE = 3000; // a gang member who runs a farm
export const DIST_CUT = 0.15, DIST_SEC = 4; // the distributor keeps 15% and sells one unit every 4 s
export const MY_CARS = [
  { body: 'sedan', name: 'ملاكي', price: 8000, color: '#1f4f9c' },
  { body: 'suv', name: 'جيب', price: 16000, color: '#202226' },
  { body: 'sport', name: 'سبور', price: 30000, color: '#c21f2a' },
];
// drug businesses: grow/cook a batch, harvest, process, then sell (wholesale to the dealer or retail to customers)
export const DRUGS = {
  hash: { name: 'حشيش', farm: 'مزرعة الحشيش', price: 8000, batch: 500, yield: 20, grow: 120, proc: 60, retail: [40, 60], a: 'ازرع', b: 'احصد', c: 'جهّز' },
  coke: { name: 'كوكايين', farm: 'مزرعة الكوكايين', price: 25000, batch: 2000, yield: 15, grow: 180, proc: 90, retail: [150, 220], a: 'ازرع', b: 'احصد', c: 'جهّز' },
  shabu: { name: 'شابو', farm: 'معمل الشابو', price: 18000, batch: 1500, yield: 20, grow: 150, proc: 80, retail: [90, 130], a: 'حضّر', b: 'لِم', c: 'عبّي' },
};
export const GOODS = { price: 60, pack: 10, max: 30, sell: [110, 170] }; // 'البضاعة' bought from the dealer and sold to customers

// ---------------------------------------------------------------- collision / sight helpers
export function collideList(p, r, list) {
  let hit = false, nx = 0, nz = 0;
  for (const b of list) {
    if (b.off) continue;
    if (p.x < b.x0 - r || p.x > b.x1 + r || p.z < b.z0 - r || p.z > b.z1 + r) continue;
    const cx = clamp(p.x, b.x0, b.x1), cz = clamp(p.z, b.z0, b.z1);
    const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
    if (d2 > 1e-8) {
      const d = Math.sqrt(d2);
      if (d < r) { p.x = cx + (dx / d) * r; p.z = cz + (dz / d) * r; hit = true; nx += dx / d; nz += dz / d; }
    } else {
      const l = p.x - b.x0, rt = b.x1 - p.x, t = p.z - b.z0, bt = b.z1 - p.z, m = Math.min(l, rt, t, bt);
      if (m === l) { p.x = b.x0 - r; nx -= 1; } else if (m === rt) { p.x = b.x1 + r; nx += 1; } else if (m === t) { p.z = b.z0 - r; nz -= 1; } else { p.z = b.z1 + r; nz += 1; }
      hit = true;
    }
  }
  return hit ? [nx, nz] : null;
}
export function collide(p, r) {
  const n = collideList(p, r, G.colliders);
  // in another area (the gang lands) its own edges hold you in
  const A = G.areaBox;
  if (A) {
    if (p.x < A.x0 || p.x > A.x1 || p.z < A.z0 || p.z > A.z1) { const ox = p.x, oz = p.z; p.x = clamp(p.x, A.x0, A.x1); p.z = clamp(p.z, A.z0, A.z1); return [(n ? n[0] : 0) + Math.sign(p.x - ox), (n ? n[1] : 0) + Math.sign(p.z - oz)]; }
    return n;
  }
  const lim = HALF - 0.8;
  if (p.x < -lim || p.x > lim || p.z < FZ0 + 0.8 || p.z > lim) {
    const ox = p.x, oz = p.z; p.x = clamp(p.x, -lim, lim); p.z = clamp(p.z, FZ0 + 0.8, lim);
    return [(n ? n[0] : 0) + Math.sign(p.x - ox), (n ? n[1] : 0) + Math.sign(p.z - oz)];
  }
  return n;
}
export function segEntry(ax, az, bx, bz, b, minH = 2) {
  if (b.h < minH || b.off) return -1;
  let t0 = 0, t1 = 1;
  const dx = bx - ax, dz = bz - az;
  // x slab
  if (Math.abs(dx) < 1e-9) { if (ax < b.x0 || ax > b.x1) return -1; }
  else { let ta = (b.x0 - ax) / dx, tb = (b.x1 - ax) / dx; if (ta > tb) { const s = ta; ta = tb; tb = s; } if (ta > t0) t0 = ta; if (tb < t1) t1 = tb; if (t0 > t1) return -1; }
  if (Math.abs(dz) < 1e-9) { if (az < b.z0 || az > b.z1) return -1; }
  else { let ta = (b.z0 - az) / dz, tb = (b.z1 - az) / dz; if (ta > tb) { const s = ta; ta = tb; tb = s; } if (ta > t0) t0 = ta; if (tb < t1) t1 = tb; if (t0 > t1) return -1; }
  return t0;
}
export function los(ax, az, bx, bz) { for (const b of G.colliders) if (segEntry(ax, az, bx, bz, b) >= 0) return false; return true; }

// ---------------------------------------------------------------- nav grid (flow fields)
export const CS = 2, GN = Math.ceil(WORLD / CS);
export const NAV = { blocked: null, road: null, chase: null, chaseSrc: -1, chaseT: 0 };
export const cellOf = (x, z) => [clamp(Math.floor((x + HALF) / CS), 0, GN - 1), clamp(Math.floor((z + HALF) / CS), 0, GN - 1)];
export const cellC = (g) => -HALF + g * CS + CS / 2;
const NB8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const queue = new Int32Array(GN * GN);
export function buildNav() {
  const blocked = new Uint8Array(GN * GN);
  for (let gz = 0; gz < GN; gz++) for (let gx = 0; gx < GN; gx++) {
    const x = cellC(gx), z = cellC(gz);
    for (const b of G.colliders) if (!b.gate && x > b.x0 - 0.7 && x < b.x1 + 0.7 && z > b.z0 - 0.7 && z < b.z1 + 0.7) { blocked[gz * GN + gx] = 1; break; }
  }
  NAV.blocked = blocked;
  NAV.road = new Uint16Array(GN * GN); NAV.chase = new Uint16Array(GN * GN);
  const src = [];
  for (let i = 0; i <= NB; i++) for (let j = 0; j <= NB; j++) { const [gx, gz] = cellOf(roadC(i), roadC(j)); src.push(gz * GN + gx); }
  bfs(src, NAV.road);
}
export function bfs(sources, out) {
  const blocked = NAV.blocked;
  out.fill(65535);
  let h = 0, t = 0;
  for (const s of sources) { out[s] = 0; queue[t++] = s; }
  while (h < t) {
    const c = queue[h++], cx = c % GN, cz = (c / GN) | 0, v = out[c] + 1;
    for (let k = 0; k < 4; k++) {
      const nx = cx + NB8[k][0], nz = cz + NB8[k][1];
      if (nx < 0 || nz < 0 || nx >= GN || nz >= GN) continue;
      const n = nz * GN + nx;
      if (blocked[n] || out[n] <= v) continue;
      out[n] = v; queue[t++] = n;
    }
  }
}
export function fieldDir(x, z, field, look = 1) {
  const blocked = NAV.blocked;
  let [gx, gz] = cellOf(x, z);
  const start = field[gz * GN + gx];
  let best = start, bx = -1, bz = -1;
  for (let step = 0; step < look; step++) {
    let found = false;
    for (let k = 0; k < 8; k++) {
      const nx = gx + NB8[k][0], nz = gz + NB8[k][1];
      if (nx < 0 || nz < 0 || nx >= GN || nz >= GN) continue;
      const n = nz * GN + nx;
      if (blocked[n]) continue;
      if (k >= 4 && (blocked[gz * GN + nx] || blocked[nz * GN + gx])) continue;
      if (field[n] < best) { best = field[n]; bx = nx; bz = nz; found = true; }
    }
    if (!found) break;
    gx = bx; gz = bz;
  }
  if (bx < 0) return null;
  const dx = cellC(bx) - x, dz = cellC(bz) - z, d = Math.hypot(dx, dz) || 1;
  return [dx / d, dz / d, start];
}
