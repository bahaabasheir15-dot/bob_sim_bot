// Emotes (dances and gestures). Each one is a clip from the animation library played over the whole body,
// with an optional overlay that turns bones on top of it (axes in the character's own frame:
// x = to its left, y = up, z = forward). Some are free, others cost gems in the store, and a few
// come only from the monthly pass. Teammates see them too (the emote id goes in the position update).
import * as THREE from 'three';

const s = Math.sin;
const W = (t, f) => s(t * f);
export const EMOTES = [
  { id: 'wave', name: 'سلام', free: true, clip: 'Idle_Loop',
    ov: (t) => [['upperarm_r', 0, 0, 1, -2.5], ['lowerarm_r', 0, 0, 1, 0.45 * W(t, 9)]] },
  { id: 'party', name: 'رقصة الحفلة', free: true, clip: 'Dance_Loop' },
  { id: 'clap', name: 'تسقيف', free: true, clip: 'Idle_Loop',
    ov: (t) => { const k = 0.32 + 0.22 * Math.max(0, W(t, 11)); return [['upperarm_r', 1, 0, 0, -1.25], ['upperarm_l', 1, 0, 0, -1.25], ['upperarm_r', 0, 1, 0, k], ['upperarm_l', 0, 1, 0, -k], ['lowerarm_r', 0, 1, 0, 0.5], ['lowerarm_l', 0, 1, 0, -0.5]]; } },
  { id: 'laugh', name: 'ضحك', free: true, clip: 'Idle_Talking_Loop',
    ov: (t) => [['spine_02', 1, 0, 0, 0.22 + 0.08 * W(t, 14)], ['Head', 1, 0, 0, -0.15 + 0.1 * W(t, 14)]] },
  { id: 'yes', name: 'تمام', free: true, clip: 'Yes' },
  { id: 'no', name: 'لا لا', free: true, clip: 'Idle_No_Loop' },
  { id: 'cool', name: 'واقف بثقة', free: true, clip: 'Idle_FoldArms_Loop' },
  { id: 'phone', name: 'مكالمة', free: true, clip: 'Idle_TalkingPhone_Loop' },
  { id: 'salute', name: 'تحية عسكرية', free: true, clip: 'Idle_Loop',
    ov: () => [['upperarm_r', 0, 0, 1, -1.35], ['upperarm_r', 1, 0, 0, -0.55], ['lowerarm_r', 0, 0, 1, -2.2], ['hand_r', 1, 0, 0, 0.3], ['Head', 1, 0, 0, -0.05]] },
  // marching on the spot: knees up in turn, arms swinging against them
  { id: 'march', name: 'مارش', free: true, clip: 'Idle_Loop',
    ov: (t) => { const a = W(t, 6.5), l = Math.max(0, a), r = Math.max(0, -a);
      return [['thigh_l', 1, 0, 0, -1.1 * l], ['calf_l', 1, 0, 0, 1.6 * l], ['thigh_r', 1, 0, 0, -1.1 * r], ['calf_r', 1, 0, 0, 1.6 * r],
        ['upperarm_l', 1, 0, 0, -0.6 * a], ['upperarm_r', 1, 0, 0, 0.6 * a], ['lowerarm_l', 1, 0, 0, -0.5], ['lowerarm_r', 1, 0, 0, -0.5]]; } },
  // hip hop: the party dance faster, with the head nodding and the hips swinging to the beat
  { id: 'hiphop', name: 'هيب هوب', gems: 70, clip: 'Dance_Loop', speed: 1.35,
    ov: (t) => [['Head', 1, 0, 0, 0.22 * Math.max(0, W(t, 8.5))], ['pelvis', 0, 0, 1, 0.18 * W(t, 4.25)], ['spine_03', 0, 0, 1, -0.14 * W(t, 4.25)], ['upperarm_r', 0, 0, 1, -0.5 - 0.3 * Math.max(0, W(t, 8.5))]] },
  { id: 'flex', name: 'عضلات', gems: 60, clip: 'Idle_Loop',
    ov: (t) => { const p = 0.12 * W(t, 4); return [['upperarm_r', 0, 0, 1, -1.45 - p], ['upperarm_l', 0, 0, 1, 1.45 + p], ['lowerarm_r', 0, 0, 1, -1.6], ['lowerarm_l', 0, 0, 1, 1.6], ['spine_02', 1, 0, 0, -0.08]]; } },
  { id: 'robot', name: 'روبوت', gems: 90, clip: 'Idle_Loop',
    ov: (t) => { const q = Math.round(W(t, 2.2) * 2) / 2, r = Math.round(W(t + 0.7, 2.2) * 2) / 2; return [['upperarm_r', 1, 0, 0, -1.4], ['upperarm_l', 1, 0, 0, -1.4], ['lowerarm_r', 0, 1, 0, 0.6 + 0.4 * q], ['lowerarm_l', 0, 1, 0, -0.6 + 0.4 * r], ['spine_01', 0, 1, 0, 0.35 * q], ['Head', 0, 1, 0, -0.5 * r]]; } },
  { id: 'shuffle', name: 'شافل', gems: 120, clip: 'Dance_Loop', speed: 1.6,
    ov: (t) => [['pelvis', 0, 1, 0, 0.35 * W(t, 6)], ['spine_02', 0, 1, 0, -0.3 * W(t, 6)]] },
  { id: 'kungfu', name: 'كونغ فو', gems: 150, clip: 'Punch_Jab' },
  { id: 'victory', name: 'فرحة الفوز', gems: 180, clip: 'Idle_Loop', hop: true,
    ov: (t) => { const k = 0.15 * W(t, 8); return [['upperarm_r', 0, 0, 1, -2.6 - k], ['upperarm_l', 0, 0, 1, 2.6 + k], ['Head', 1, 0, 0, -0.25]]; } },
  { id: 'fake', name: 'اتعمل ميت', gems: 100, clip: 'Death01', once: true },
  // a football at your feet: you can walk and run with it (it does not end when you move)
  { id: 'ball', name: 'كورة', gems: 80, clip: 'Dribble_Loop', move: true, ball: true },
  // only from the monthly pass
  { id: 'spin', name: 'لفّة النجوم', pass: true, clip: 'Dance_Loop', spin: 5 },
  { id: 'magic', name: 'سحر الشارع', pass: true, clip: 'Spell_Simple_Idle_Loop',
    ov: (t) => [['spine_02', 0, 1, 0, 0.25 * W(t, 3)]] },
  { id: 'king', name: 'رقصة الملك', pass: true, clip: 'Dance_Loop', speed: 1.25, spin: 1.5,
    ov: (t) => { const k = 0.2 * W(t, 7.5); return [['upperarm_r', 0, 0, 1, -2.4 - k], ['upperarm_l', 0, 0, 1, 2.4 + k]]; } },
];
export const emoteById = (id) => EMOTES.find((e) => e.id === id) || null;

// turn a bone around an axis of the character's frame, on top of the pose the mixer gave it
const _p = new THREE.Quaternion(), _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _a = new THREE.Vector3();
export function turn(c, name, ax, ay, az, ang, rootQ) {
  const b = c.bones[name]; if (!b || !b.parent) return;
  b.parent.updateWorldMatrix(true, false); b.parent.getWorldQuaternion(_p);
  _a.set(ax, ay, az).applyQuaternion(rootQ).normalize(); _q.setFromAxisAngle(_a, ang);
  _r.copy(_p).invert().multiply(_q).multiply(_p);
  b.quaternion.premultiply(_r);
}
// called by the character animator after the mixer has posed the body
// the football: black patches on white, drawn once
let ballGeo = null, ballMat = null;
function makeBall() {
  if (!ballGeo) {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const x = cv.getContext('2d');
    x.fillStyle = '#f4f4f0'; x.fillRect(0, 0, 256, 128); x.fillStyle = '#1b1b1b';
    for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) {
      const cx = (c + (r % 2) * 0.5) * 256 / 6, cy = 16 + r * 32, k = r === 0 || r === 3 ? 0.55 : 1;
      x.beginPath(); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; x.lineTo(cx + Math.cos(a) * 11 * k * (r === 0 || r === 3 ? 2 : 1), cy + Math.sin(a) * 11); } x.fill();
    }
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
    ballGeo = new THREE.SphereGeometry(0.11, 18, 12); ballMat = new THREE.MeshStandardMaterial({ map: tx, roughness: 0.55 });
  }
  const m = new THREE.Mesh(ballGeo, ballMat); m.castShadow = true; return m;
}
// where the ball is: kicked ahead by one foot, then the other (4 touches per loop of the clip), rolling
function placeBall(h, dt) {
  if (!h.ball) { h.ball = makeBall(); h.g.add(h.ball); }
  const b = h.ball; b.visible = true;
  const e = h.sp && h.sp.Dribble_Loop, d = e ? e.a.getClip().duration : 1.73, ft = e ? (e.a.time / d) * 105 : 0;
  const u = (((ft - 12) / 26.25) % 1 + 1) % 1, n = Math.floor(((ft - 12 + 105) % 105) / 26.25);
  const z = 0.42 + 0.3 * Math.sin(Math.PI * u), x = (n % 2 ? -0.06 : 0.06) * (1 - u) + (n % 2 ? 0.06 : -0.06) * u;
  const oz = b.position.z; b.position.set(x, 0.11 + 0.05 * Math.max(0, Math.sin(Math.PI * u * 2)) * (1 - u), z);
  b.rotation.x += ((b.position.z - oz) + (h.spd || 0) * dt) / 0.11;
}
export function emoteOverlay(h, dt) {
  const E = h.em && emoteById(h.em.id); if (!E) return;
  h.em.t += dt; const t = h.em.t;
  if (E.ball) placeBall(h, dt); else if (h.ball) h.ball.visible = false;
  if (E.spin) h.body.rotation.y = t * E.spin; else h.body.rotation.y = 0;
  if (E.hop) h.body.position.y = Math.abs(s(t * 4.2)) * 0.32; else if (h.body.position.y) h.body.position.y = 0;
  if (!E.ov || !h.char) return;
  const rootQ = h.g.getWorldQuaternion(new THREE.Quaternion());
  for (const [b, x, y, z, a] of E.ov(t)) turn(h.char, b, x, y, z, a, rootQ);
}
export function clearEmote(h) {
  if (!h.em) return;
  h.em = null; h.body.rotation.y = 0; h.body.position.y = 0;
  if (h.ball) h.ball.visible = false;
}
