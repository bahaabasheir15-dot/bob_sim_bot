// Profile picture maker: a cartoon face built from a few picks, drawn on a canvas.
// Stored as small numbers only, so other players' data can never inject anything.
export const AV = {
  bg: ['#ffc83d', '#ff4d5e', '#4da3ff', '#3dd68a', '#a46cff', '#ff8a3d', '#2a2740', '#f6e2bb', '#1d8a8a', '#e85aa8'],
  skin: ['#f6d3b3', '#e8b48a', '#c98d5f', '#9a643f', '#6b4128', '#4a2c1b'],
  hair: ['bald', 'short', 'spiky', 'curly', 'long', 'cap', 'hood', 'bandana'],
  hairC: ['#1a1410', '#4a2e1a', '#8a5a2a', '#d8b060', '#c8c8c8', '#c83a2a', '#3a64c8'],
  face: ['none', 'shades', 'mask', 'mustache', 'beard', 'scar', 'goatee'],
  shirt: ['#24212e', '#b8283a', '#2d79b5', '#2f8a3e', '#ffc83d', '#eeeeee', '#7a4ac8', '#e07a2a'],
  eyes: ['dot', 'happy', 'angry', 'sleepy'],
};
export const AV_LABEL = { bg: 'الخلفية', skin: 'البشرة', hair: 'الشعر', hairC: 'لون الشعر', face: 'الوش', shirt: 'التيشيرت', eyes: 'العيون' };
export const AV_NAMES = {
  hair: ['أصلع', 'قصير', 'واقف', 'كيرلي', 'طويل', 'كاب', 'كابيشون', 'باندانا'],
  face: ['ولا حاجة', 'نضارة', 'قناع', 'شنب', 'دقن', 'جرح', 'سكسوكة'],
  eyes: ['عادي', 'مبسوط', 'غضبان', 'نعسان'],
};
const KEYS = Object.keys(AV);
export function cleanAvatar(a) {
  const o = {};
  for (const k of KEYS) { const v = a && Number.isInteger(a[k]) ? a[k] : 0; o[k] = Math.max(0, Math.min(AV[k].length - 1, v)); }
  return o;
}
export function randomAvatar() { const o = {}; for (const k of KEYS) o[k] = Math.floor(Math.random() * AV[k].length); return o; }

const INK = '#15121f';
export function drawAvatar(g, a0, S) {
  const a = cleanAvatar(a0), k = S / 100;
  g.save(); g.clearRect(0, 0, S, S); g.scale(k, k);
  g.lineJoin = 'round'; g.lineCap = 'round';
  const fillInk = (col, w = 3) => { g.fillStyle = col; g.fill(); g.strokeStyle = INK; g.lineWidth = w; g.stroke(); };
  // background disc
  g.beginPath(); g.arc(50, 50, 49, 0, Math.PI * 2); g.fillStyle = AV.bg[a.bg]; g.fill();
  g.save(); g.beginPath(); g.arc(50, 50, 49, 0, Math.PI * 2); g.clip();
  g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.arc(30, 22, 40, 0, Math.PI * 2); g.fill();
  const skin = AV.skin[a.skin], hc = AV.hairC[a.hairC], hair = AV.hair[a.hair];
  // shoulders + shirt
  g.beginPath(); g.moveTo(10, 104); g.quadraticCurveTo(14, 74, 50, 72); g.quadraticCurveTo(86, 74, 90, 104); g.closePath(); fillInk(AV.shirt[a.shirt]);
  if (hair === 'hood') { g.beginPath(); g.moveTo(26, 80); g.quadraticCurveTo(50, 92, 74, 80); g.lineWidth = 3; g.strokeStyle = INK; g.stroke(); }
  // neck
  g.beginPath(); g.rect(42, 60, 16, 16); fillInk(skin, 2.5);
  // hood back
  if (hair === 'hood') { g.beginPath(); g.ellipse(50, 42, 30, 33, 0, 0, Math.PI * 2); fillInk(AV.shirt[a.shirt]); }
  if (hair === 'long') { g.beginPath(); g.moveTo(24, 40); g.quadraticCurveTo(20, 70, 28, 74); g.lineTo(72, 74); g.quadraticCurveTo(80, 70, 76, 40); g.closePath(); fillInk(hc); }
  // ears + head
  g.beginPath(); g.ellipse(27, 45, 5, 7, 0, 0, Math.PI * 2); fillInk(skin, 2.5);
  g.beginPath(); g.ellipse(73, 45, 5, 7, 0, 0, Math.PI * 2); fillInk(skin, 2.5);
  g.beginPath(); g.ellipse(50, 42, 23, 26, 0, 0, Math.PI * 2); fillInk(skin);
  // hair on top
  g.fillStyle = hc; g.strokeStyle = INK; g.lineWidth = 3;
  if (hair === 'short' || hair === 'long') { g.beginPath(); g.moveTo(27, 40); g.quadraticCurveTo(26, 14, 50, 15); g.quadraticCurveTo(75, 14, 73, 40); g.quadraticCurveTo(64, 26, 50, 27); g.quadraticCurveTo(36, 26, 27, 40); g.fill(); g.stroke(); }
  if (hair === 'spiky') { g.beginPath(); g.moveTo(27, 38); for (let i = 0; i <= 6; i++) { const x = 28 + i * 7.3; g.lineTo(x, i % 2 ? 22 : 8 + (i === 3 ? -2 : 3)); } g.lineTo(73, 38); g.quadraticCurveTo(50, 24, 27, 38); g.fill(); g.stroke(); }
  if (hair === 'curly') { for (const [x, y] of [[30, 30], [38, 21], [50, 17], [62, 21], [70, 30], [34, 38], [66, 38]]) { g.beginPath(); g.arc(x, y, 8, 0, Math.PI * 2); g.fill(); g.stroke(); } }
  if (hair === 'cap') { g.beginPath(); g.moveTo(26, 36); g.quadraticCurveTo(28, 12, 50, 13); g.quadraticCurveTo(72, 12, 74, 36); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.ellipse(50, 36, 30, 5, 0, Math.PI, 0, true); g.fill(); g.stroke(); }
  if (hair === 'bandana') { g.beginPath(); g.moveTo(27, 34); g.quadraticCurveTo(28, 14, 50, 15); g.quadraticCurveTo(72, 14, 73, 34); g.quadraticCurveTo(50, 28, 27, 34); g.fill(); g.stroke(); g.beginPath(); g.moveTo(73, 30); g.lineTo(84, 26); g.lineTo(80, 36); g.closePath(); g.fill(); g.stroke(); g.fillStyle = 'rgba(255,255,255,.7)'; for (const [x, y] of [[40, 22], [52, 20], [62, 24]]) { g.beginPath(); g.arc(x, y, 1.6, 0, Math.PI * 2); g.fill(); } }
  if (hair === 'hood') { g.beginPath(); g.moveTo(25, 46); g.quadraticCurveTo(24, 14, 50, 13); g.quadraticCurveTo(76, 14, 75, 46); g.quadraticCurveTo(70, 22, 50, 22); g.quadraticCurveTo(30, 22, 25, 46); g.fillStyle = AV.shirt[a.shirt]; g.fill(); g.stroke(); }
  const face = AV.face[a.face], eyes = AV.eyes[a.eyes];
  // mask sits under the eyes so they show through the holes
  if (face === 'mask') { g.beginPath(); g.moveTo(27, 34); g.quadraticCurveTo(50, 28, 73, 34); g.lineTo(73, 50); g.quadraticCurveTo(50, 56, 27, 50); g.closePath(); fillInk('#1c1a24', 2.5); g.beginPath(); g.moveTo(73, 40); g.lineTo(82, 36); g.moveTo(73, 44); g.lineTo(82, 48); g.stroke(); }
  // eyes
  g.fillStyle = INK; g.strokeStyle = INK; g.lineWidth = 3;
  if (face !== 'shades') {
    if (face === 'mask') { g.fillStyle = '#fff'; for (const x of [41, 59]) { g.beginPath(); g.ellipse(x, 42, 6, 4.5, 0, 0, Math.PI * 2); g.fill(); } g.fillStyle = INK; }
    if (eyes === 'dot') for (const x of [41, 59]) { g.beginPath(); g.arc(x, 42, 3.2, 0, Math.PI * 2); g.fill(); }
    if (eyes === 'happy') for (const x of [41, 59]) { g.beginPath(); g.arc(x, 44, 4, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
    if (eyes === 'angry') for (const x of [41, 59]) { g.beginPath(); g.arc(x, 43, 3, 0, Math.PI * 2); g.fill(); g.beginPath(); const s = x < 50 ? 1 : -1; g.moveTo(x - 6 * s, 35); g.lineTo(x + 5 * s, 38.5); g.stroke(); }
    if (eyes === 'sleepy') for (const x of [41, 59]) { g.beginPath(); g.moveTo(x - 5, 43); g.lineTo(x + 5, 43); g.stroke(); }
  } else {
    g.fillStyle = '#111'; for (const x of [40, 60]) { g.beginPath(); g.ellipse(x, 42, 9, 6, 0, 0, Math.PI * 2); g.fill(); } g.beginPath(); g.moveTo(49, 41); g.lineTo(51, 41); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.55)'; for (const x of [36, 56]) { g.beginPath(); g.ellipse(x, 40, 2.6, 1.6, -0.5, 0, Math.PI * 2); g.fill(); }
  }
  // nose and mouth
  g.lineWidth = 2.5; g.strokeStyle = 'rgba(21,18,31,.6)'; g.beginPath(); g.moveTo(50, 46); g.quadraticCurveTo(53, 52, 49, 53); g.stroke();
  g.strokeStyle = INK; g.lineWidth = 3; g.beginPath();
  if (eyes === 'angry') { g.moveTo(43, 61); g.quadraticCurveTo(50, 57, 57, 61); } else { g.moveTo(42, 58); g.quadraticCurveTo(50, 64, 58, 58); }
  g.stroke();
  if (face === 'mustache') { g.fillStyle = hc; g.beginPath(); g.moveTo(50, 55); g.quadraticCurveTo(40, 51, 35, 58); g.quadraticCurveTo(43, 57, 50, 57.5); g.quadraticCurveTo(57, 57, 65, 58); g.quadraticCurveTo(60, 51, 50, 55); g.fill(); g.lineWidth = 2; g.stroke(); }
  if (face === 'beard') { g.fillStyle = hc; g.beginPath(); g.moveTo(27, 46); g.quadraticCurveTo(28, 72, 50, 70); g.quadraticCurveTo(72, 72, 73, 46); g.quadraticCurveTo(70, 60, 62, 56); g.quadraticCurveTo(50, 53, 38, 56); g.quadraticCurveTo(30, 60, 27, 46); g.fill(); g.lineWidth = 2.5; g.stroke(); }
  if (face === 'goatee') { g.fillStyle = hc; g.beginPath(); g.moveTo(44, 63); g.quadraticCurveTo(50, 73, 56, 63); g.quadraticCurveTo(50, 66, 44, 63); g.fill(); g.lineWidth = 2; g.stroke(); }
  if (face === 'scar') { g.strokeStyle = '#a3323a'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(60, 30); g.lineTo(66, 50); for (const t of [0.3, 0.6]) { const x = 60 + 6 * t, y = 30 + 20 * t; g.moveTo(x - 3, y + 1); g.lineTo(x + 3, y - 1); } g.stroke(); }
  g.restore();
  g.beginPath(); g.arc(50, 50, 48, 0, Math.PI * 2); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 2; g.stroke();
  g.restore();
}
