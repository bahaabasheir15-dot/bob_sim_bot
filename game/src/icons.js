// Pictogram icons drawn on canvas: used on the minimap and as floating signs in the world.
const cache = {};
const COL = {
  kiosk: '#ffc83d', atm: '#39c6ff', jewel: '#ff5fa2', bank: '#b98cff', fence: '#3dff8a', safe: '#4da3ff',
  market: '#ff7a1a', hq: '#ff3d3d', buyer: '#c77dff', hide: '#9aa3ad',
};
export const iconColor = (t) => COL[t] || '#fff';

function draw(g, t, s) {
  const c = s / 2, k = s / 64;
  // round badge
  g.fillStyle = 'rgba(15,14,30,.92)'; g.beginPath(); g.arc(c, c, c - 1, 0, Math.PI * 2); g.fill();
  g.lineWidth = 4 * k; g.strokeStyle = COL[t]; g.stroke();
  g.fillStyle = COL[t]; g.strokeStyle = COL[t]; g.lineWidth = 3.5 * k; g.lineJoin = 'round'; g.lineCap = 'round';
  const P = (pts, fill = true) => { g.beginPath(); g.moveTo(pts[0][0] * k, pts[0][1] * k); for (const p of pts.slice(1)) g.lineTo(p[0] * k, p[1] * k); g.closePath(); fill ? g.fill() : g.stroke(); };
  const R = (x, y, w, h) => g.fillRect(x * k, y * k, w * k, h * k);
  if (t === 'kiosk') { // stall with striped awning
    P([[14, 28], [50, 28], [46, 18], [18, 18]]);
    g.fillStyle = '#1b1830'; for (let i = 0; i < 4; i++) R(20 + i * 8, 19, 3.5, 8);
    g.fillStyle = COL[t]; R(18, 30, 4, 18); R(42, 30, 4, 18); R(16, 40, 32, 5);
  } else if (t === 'atm') { // card with $
    g.fillRect(14 * k, 20 * k, 36 * k, 24 * k);
    g.fillStyle = '#1b1830'; R(14, 25, 36, 5);
    g.font = `900 ${16 * k}px Tahoma`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$', 40 * k, 37 * k);
  } else if (t === 'jewel') { // diamond
    P([[20, 22], [44, 22], [52, 30], [32, 50], [12, 30]]);
    g.strokeStyle = '#1b1830'; g.lineWidth = 2 * k; g.beginPath(); g.moveTo(12 * k, 30 * k); g.lineTo(52 * k, 30 * k); g.moveTo(26 * k, 22 * k); g.lineTo(32 * k, 50 * k); g.lineTo(38 * k, 22 * k); g.stroke();
  } else if (t === 'bank') { // columns and pediment
    P([[12, 24], [32, 12], [52, 24]]); R(14, 46, 36, 5); for (let i = 0; i < 4; i++) R(17 + i * 8.5, 27, 4.5, 17);
  } else if (t === 'fence') { // money bag
    g.beginPath(); g.arc(32 * k, 38 * k, 13 * k, 0, Math.PI * 2); g.fill(); P([[26, 26], [38, 26], [42, 16], [22, 16]]);
    g.fillStyle = '#1b1830'; g.font = `900 ${15 * k}px Tahoma`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$', 32 * k, 39 * k);
  } else if (t === 'safe') { // house
    P([[14, 32], [32, 16], [50, 32]]); R(19, 31, 26, 18); g.fillStyle = '#1b1830'; R(29, 38, 7, 11);
  } else if (t === 'market') { // crosshair
    g.beginPath(); g.arc(32 * k, 32 * k, 13 * k, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(32 * k, 12 * k); g.lineTo(32 * k, 24 * k); g.moveTo(32 * k, 40 * k); g.lineTo(32 * k, 52 * k); g.moveTo(12 * k, 32 * k); g.lineTo(24 * k, 32 * k); g.moveTo(40 * k, 32 * k); g.lineTo(52 * k, 32 * k); g.stroke();
    g.beginPath(); g.arc(32 * k, 32 * k, 3 * k, 0, Math.PI * 2); g.fill();
  } else if (t === 'hq') { // flag
    R(20, 14, 4, 38); P([[24, 14], [48, 20], [24, 30]]);
  } else if (t === 'buyer') { // a box of goods with $
    R(16, 24, 32, 22); g.fillStyle = '#1b1830'; R(16, 30, 32, 3);
    g.font = `900 ${14 * k}px Tahoma`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$', 32 * k, 40 * k);
  } else if (t === 'hide') { // closed eye
    g.beginPath(); g.moveTo(14 * k, 30 * k); g.quadraticCurveTo(32 * k, 46 * k, 50 * k, 30 * k); g.stroke();
    for (const x of [20, 28, 36, 44]) { g.beginPath(); g.moveTo(x * k, 37 * k); g.lineTo((x - 2) * k, 43 * k); g.stroke(); }
  }
}
export function icon(t, s = 64) {
  const key = t + s;
  if (!cache[key]) { const c = document.createElement('canvas'); c.width = c.height = s; draw(c.getContext('2d'), t, s); cache[key] = c; }
  return cache[key];
}
