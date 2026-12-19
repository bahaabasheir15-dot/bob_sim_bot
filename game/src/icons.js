// Pictogram icons drawn on canvas: used on the minimap and as floating signs in the world.
const cache = {};
const COL = {
  plot: '#ffc83d', home: '#3dff8a', kiosk: '#ffc83d', hardware: '#ff8a3d', exit: '#3dff8a', atm: '#39c6ff', jewel: '#ff5fa2', bank: '#b98cff', fence: '#3dff8a', safe: '#4da3ff',
  market: '#ff7a1a', hq: '#ff3d3d', buyer: '#c77dff', hide: '#9aa3ad',
  way: '#ffe14a', post: '#4da3ff', office: '#6ad1ff', farmH: '#7be05a', farmC: '#e8f0f0', farmS: '#5ad8ff', stash: '#e8c14a', garage: '#d0d4dc', mate: '#7fe0ff',
};
export const iconColor = (t) => COL[t] || '#fff';

function draw(g, t, s) {
  const c = s / 2, k = s / 64;
  // round badge
  // glossy badge: dark disc, coloured ring, thin white rim and a soft highlight on top
  const bg = g.createRadialGradient(c, c * 0.7, c * 0.1, c, c, c);
  bg.addColorStop(0, '#2c2752'); bg.addColorStop(1, '#100e22');
  g.fillStyle = bg; g.beginPath(); g.arc(c, c, c - 1.5 * k, 0, Math.PI * 2); g.fill();
  g.lineWidth = 4.5 * k; g.strokeStyle = COL[t]; g.beginPath(); g.arc(c, c, c - 4 * k, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 1.5 * k; g.strokeStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(c, c, c - 1.2 * k, 0, Math.PI * 2); g.stroke();
  const hl = g.createLinearGradient(0, 0, 0, c); hl.addColorStop(0, 'rgba(255,255,255,.22)'); hl.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = hl; g.beginPath(); g.ellipse(c, c * 0.62, c * 0.62, c * 0.42, 0, Math.PI, 0); g.fill();
  g.fillStyle = COL[t]; g.strokeStyle = COL[t]; g.lineWidth = 3.5 * k; g.lineJoin = 'round'; g.lineCap = 'round';
  const P = (pts, fill = true) => { g.beginPath(); g.moveTo(pts[0][0] * k, pts[0][1] * k); for (const p of pts.slice(1)) g.lineTo(p[0] * k, p[1] * k); g.closePath(); fill ? g.fill() : g.stroke(); };
  const R = (x, y, w, h) => g.fillRect(x * k, y * k, w * k, h * k);
  if (t === 'mate') { // a teammate: head and shoulders with a star
    g.beginPath(); g.arc(32 * k, 24 * k, 8 * k, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(32 * k, 46 * k, 15 * k, 10 * k, 0, Math.PI, 0); g.fill();
    g.fillStyle = '#ffc83d'; P([[46, 12], [48, 17], [53, 17], [49, 20], [51, 25], [46, 22], [41, 25], [43, 20], [39, 17], [44, 17]]);
  } else if (t === 'hardware') { // a brick wall and a hammer
    g.fillStyle = COL[t]; for (let r = 0; r < 3; r++) for (let i = 0; i < 3; i++) R(13 + i * 12 + (r % 2 ? 6 : 0) - (r % 2 && i === 2 ? 6 : 0), 34 + r * 6, 10, 4.5);
    R(30, 14, 5, 18); R(22, 12, 20, 7);
  } else if (t === 'plot' || t === 'home') { // a house
    P([[14, 30], [32, 15], [50, 30]]); R(19, 30, 26, 18);
    g.fillStyle = '#1b1830'; R(29, 37, 7, 11);
  } else if (t === 'exit') { // an arrow out through a door
    g.lineWidth = 4 * k; g.strokeRect(14 * k, 16 * k, 18 * k, 32 * k);
    R(26, 29, 18, 6); P([[42, 22], [54, 32], [42, 42]]);
  } else if (t === 'kiosk') { // stall with striped awning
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
  } else if (t === 'office') { // briefcase
    R(14, 24, 36, 24); g.fillStyle = '#1b1830'; R(14, 33, 36, 3); g.fillStyle = COL[t];
    g.lineWidth = 4 * k; g.strokeRect(25 * k, 16 * k, 14 * k, 9 * k);
  } else if (t === 'post') { // barrier
    R(12, 28, 40, 9); g.fillStyle = '#1b1830'; for (let i = 0; i < 3; i++) R(18 + i * 12, 28, 5, 9); g.fillStyle = COL[t]; R(16, 37, 4, 14); R(44, 37, 4, 14);
  } else if (t === 'way') { // map pin
    g.beginPath(); g.arc(32 * k, 26 * k, 12 * k, Math.PI, 0); g.lineTo(32 * k, 52 * k); g.closePath(); g.fill();
    g.fillStyle = '#1b1830'; g.beginPath(); g.arc(32 * k, 26 * k, 5 * k, 0, Math.PI * 2); g.fill();
  } else if (t === 'farmH') { // serrated leaf
    for (let i = -3; i <= 3; i++) { g.save(); g.translate(32 * k, 46 * k); g.rotate(i * 0.42); g.beginPath(); g.ellipse(0, -14 * k, 3.2 * k, (15 - Math.abs(i) * 2.6) * k, 0, 0, Math.PI * 2); g.fill(); g.restore(); }
    R(31, 44, 2.5, 9);
  } else if (t === 'farmC') { // a bag of white powder
    P([[18, 26], [46, 26], [50, 48], [14, 48]]); P([[22, 26], [42, 26], [38, 16], [26, 16]]);
    g.fillStyle = '#1b1830'; R(24, 24, 16, 3);
  } else if (t === 'farmS') { // lab flask
    P([[27, 14], [37, 14], [37, 26], [48, 48], [16, 48], [27, 26]], false); P([[22, 38], [42, 38], [47, 47], [17, 47]]);
  } else if (t === 'stash') { // safe box with dial
    g.fillRect(14 * k, 16 * k, 36 * k, 32 * k); g.fillStyle = '#1b1830'; g.beginPath(); g.arc(32 * k, 32 * k, 8 * k, 0, Math.PI * 2); g.fill();
    g.fillStyle = COL[t]; g.beginPath(); g.arc(32 * k, 32 * k, 3 * k, 0, Math.PI * 2); g.fill();
  } else if (t === 'garage') { // P
    g.font = `900 ${30 * k}px Tahoma`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('P', 32 * k, 34 * k);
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
