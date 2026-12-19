// Gun skins: one finish for all your guns (bought with gems in the store), and nicer metal for the plain guns.
import * as THREE from 'three';
import { canvasTex } from './world.js';

const pat = {
  camo: () => canvasTex(128, 128, (g) => { g.fillStyle = '#4b5a32'; g.fillRect(0, 0, 128, 128); const cs = ['#2c3520', '#76704a', '#1d2216']; for (let i = 0; i < 46; i++) { g.fillStyle = cs[i % 3]; g.beginPath(); g.ellipse(Math.random() * 128, Math.random() * 128, 6 + Math.random() * 16, 4 + Math.random() * 9, Math.random() * 3, 0, 7); g.fill(); } }),
  carbon: () => canvasTex(64, 64, (g) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#1a1b1e' : '#2b2d33'; g.fillRect(x * 8, y * 8, 8, 8); g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(x * 8, y * 8, 8, 2); } }),
  dragon: () => canvasTex(128, 128, (g) => { const gr = g.createLinearGradient(0, 0, 128, 128); gr.addColorStop(0, '#5a0008'); gr.addColorStop(0.5, '#c4121e'); gr.addColorStop(1, '#3a0005'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#ffb02e'; g.lineWidth = 2; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(i * 16, 64 + Math.sin(i) * 20, 14, 0, Math.PI); g.stroke(); } }),
  neon: () => canvasTex(128, 128, (g) => { g.fillStyle = '#0b1230'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#2ee6ff'; g.lineWidth = 3; for (let i = -128; i < 256; i += 22) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 128, 128); g.stroke(); } g.strokeStyle = '#ff3df0'; g.lineWidth = 1.5; for (let i = -128; i < 256; i += 22) { g.beginPath(); g.moveTo(i + 11, 0); g.lineTo(i + 139, 128); g.stroke(); } }),
  ice: () => canvasTex(128, 128, (g) => { g.fillStyle = '#bfe8ff'; g.fillRect(0, 0, 128, 128); g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 1.2; for (let i = 0; i < 26; i++) { g.beginPath(); let x = Math.random() * 128, y = Math.random() * 128; g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (Math.random() - 0.5) * 30; y += (Math.random() - 0.5) * 30; g.lineTo(x, y); } g.stroke(); } }),
};
const texCache = {};
const texOf = (k) => (k && pat[k] ? (texCache[k] = texCache[k] || pat[k]()) : null);

// color: finish colour; met/rough: metal look; emi: glow; tex: pattern; keepDark: the darkest parts (grip) stay black
export const SKINS = [
  { id: 'std', name: 'عادي', desc: 'حديد غامق بلمعة خفيفة', free: true, sw: '#2a2c31' },
  { id: 'camo', name: 'مموّه', desc: 'لون الجيش المرقّط', gems: 60, color: '#ffffff', met: 0.15, rough: 0.75, tex: 'camo', sw: '#4b5a32' },
  { id: 'carbon', name: 'كاربون', desc: 'ألياف كاربون سودا', gems: 80, color: '#ffffff', met: 0.4, rough: 0.35, tex: 'carbon', sw: '#202226' },
  { id: 'chrome', name: 'كروم', desc: 'فضي لامع زي المراية', gems: 90, color: '#e8edf2', met: 1, rough: 0.12, sw: '#cfd6de' },
  { id: 'ice', name: 'تلج', desc: 'أزرق فاتح متشقق', gems: 100, color: '#ffffff', met: 0.3, rough: 0.2, tex: 'ice', emi: '#1a4a66', sw: '#9fd8f7' },
  { id: 'gold', name: 'دهب', desc: 'دهب عيار ٢٤ بيلمع', gems: 120, color: '#ffc94a', met: 1, rough: 0.22, sw: '#e6b23a' },
  { id: 'dragon', name: 'التنين الأحمر', desc: 'أحمر بنقش دهبي', gems: 150, color: '#ffffff', met: 0.5, rough: 0.3, tex: 'dragon', emi: '#3a0000', sw: '#c4121e' },
  { id: 'neon', name: 'نيون', desc: 'خطوط بتنوّر في الضلمة', gems: 150, color: '#ffffff', met: 0.3, rough: 0.35, tex: 'neon', emi: '#ffffff', emiK: 0.55, sw: '#2ee6ff' },
];
export const skinById = (id) => SKINS.find((s) => s.id === id) || SKINS[0];

const lum = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
// put a finish on a gun (a group made by makeGun)
export function applySkin(gun, id) {
  const S = skinById(id);
  if (gun.userData.skin === S.id) return;
  gun.userData.skin = S.id;
  gun.traverse((o) => {
    if (!o.isMesh || o.userData.noSkin) return;
    const base = o.userData.base || (o.userData.base = o.material);
    if (Array.isArray(base)) return;
    const bc = base.color || new THREE.Color(0.2, 0.2, 0.2), l = lum(bc);
    if (S.id === 'std') {
      // the plain gun, a bit more real: dark parts metal, light parts (wood, plastic) stay rough
      const m = new THREE.MeshStandardMaterial({ color: bc.clone(), map: base.map || null, metalness: l < 0.25 ? 0.75 : 0.15, roughness: l < 0.25 ? 0.38 : 0.7, envMapIntensity: 1.2 });
      o.material = m; return;
    }
    const dark = l < 0.035; // the darkest parts (grip, trigger) keep their black
    const m = new THREE.MeshStandardMaterial({
      color: dark ? new THREE.Color('#141518') : new THREE.Color(S.color).multiplyScalar(S.tex ? 1 : 0.75 + Math.min(0.5, l)),
      map: dark ? null : texOf(S.tex), metalness: dark ? 0.5 : S.met, roughness: dark ? 0.5 : S.rough, envMapIntensity: 1.4,
    });
    if (S.emi && !dark) { m.emissive = new THREE.Color(S.emi); m.emissiveMap = texOf(S.tex); m.emissiveIntensity = S.emiK || 0.35; }
    o.material = m;
  });
}
// a small round swatch for the store
export function skinIcon(S) {
  const e = document.createElement('div'); e.className = 'gi';
  e.style.background = S.tex ? `url(${texOf(S.tex).image.toDataURL()}) center/cover` : S.sw; e.style.border = '2px solid rgba(255,255,255,.5)';
  return e;
}
