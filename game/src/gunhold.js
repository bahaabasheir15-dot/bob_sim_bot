// Holding long guns (SMG, rifle, shotgun, sniper) with both hands, like shooter games:
// the gun is placed against the right shoulder pointing where the person aims (or low across the chest when not aiming),
// then both arms reach it with a two-bone IK: right hand on the grip, left hand under the barrel.
import * as THREE from 'three';

export const LONG = { smg: 0.17, rifle: 0.25, shotgun: 0.27, sniper: 0.28 }; // how far the left hand sits in front of the right
const Y = new THREE.Vector3(0, 1, 0);
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const F = V(), Rt = V(), f = V(), u = V(), lowF = V(), xs = V(), ys = V(), sh = V(), ch = V(), grip = V(), low = V(), wrist = V(), lt = V(), pole = V(), off = V();
const q = Q(), gq = Q(), hq = Q(), hs = Q(), m = new THREE.Matrix4();
const a1 = V(), b1 = V(), c1 = V(), d1 = V(), S = V(), E = V(), W = V(), D = V(), N = V(), EL = V(), WR = V();
const q1 = Q(), q2 = Q(), q3 = Q(), lq = Q();

// turn a bone (in world space) so that its child moves onto the line towards target
function aimBone(bone, child, target) {
  bone.getWorldPosition(a1); child.getWorldPosition(b1);
  c1.subVectors(b1, a1).normalize(); d1.subVectors(target, a1).normalize();
  q1.setFromUnitVectors(c1, d1);
  bone.getWorldQuaternion(q2); q2.premultiply(q1);
  bone.parent.getWorldQuaternion(q3);
  bone.quaternion.copy(q3.invert().multiply(q2));
  bone.updateWorldMatrix(false, true);
}
// two-bone IK: shoulder (upper), elbow (lower), wrist (hand) to target, elbow bent towards pole
function reach(upper, lower, hand, target, pl) {
  upper.getWorldPosition(S); lower.getWorldPosition(E); hand.getWorldPosition(W);
  const a = S.distanceTo(E), b = E.distanceTo(W);
  D.subVectors(target, S); let c = D.length(); D.normalize();
  c = Math.min(c, (a + b) * 0.999); c = Math.max(c, Math.abs(a - b) + 1e-3);
  const cosA = THREE.MathUtils.clamp((a * a + c * c - b * b) / (2 * a * c), -1, 1), sinA = Math.sqrt(1 - cosA * cosA);
  N.subVectors(pl, S); N.addScaledVector(D, -N.dot(D)).normalize();
  EL.copy(S).addScaledVector(D, a * cosA).addScaledVector(N, a * sinA);
  aimBone(upper, lower, EL);
  WR.copy(S).addScaledVector(D, c);
  aimBone(lower, hand, WR);
}
// set a bone's world rotation (blended)
function setWorldQ(bone, wq, k = 1) {
  bone.parent.getWorldQuaternion(q2); q2.invert().multiply(wq);
  if (k >= 1) bone.quaternion.copy(q2); else bone.quaternion.slerp(q2, k);
  bone.updateWorldMatrix(false, true);
}

// turn a bone about a world axis
function spin(bone, axis, ang) {
  if (!bone) return;
  bone.getWorldQuaternion(q2); q2.premultiply(q1.setFromAxisAngle(axis, ang));
  setWorldQ(bone, q2);
}
// h: a person with a character body; kind: gun kind; aimW 0..1 (low ready .. shouldered); dir: world aim direction (or null = straight ahead)
export function holdLongGun(h, kind, aimW, dir = null) {
  const c = h.char, B = c.bones; if (!B.upperarm_r || !B.hand_r || !B.upperarm_l) return;
  h.g.updateWorldMatrix(true, true);
  h.g.getWorldQuaternion(q);
  F.set(0, 0, 1).applyQuaternion(q); F.y = 0; F.normalize(); Rt.set(-F.z, 0, F.x); // forward and right of the person
  // shooter's stance: the chest turns right so the left shoulder comes forward, the head keeps looking ahead
  const tw = -0.62 * (0.45 + 0.55 * aimW);
  spin(B.spine_02, Y, tw * 0.45); spin(B.spine_03, Y, tw * 0.55);
  if (B.neck_01) spin(B.neck_01, Y, -tw * 0.8);
  // where the gun points: aimed, or low and a little to the left across the chest
  if (dir) { f.copy(dir).normalize(); const k = f.dot(F); if (k < 0.5) f.lerp(F, Math.min(1, (0.5 - k) * 1.5)).normalize(); } else f.copy(F);
  lowF.copy(F).multiplyScalar(0.82).addScaledVector(Y, -0.5).addScaledVector(Rt, -0.3).normalize();
  f.lerp(lowF, 1 - aimW).normalize();
  // the grip: in front of the right shoulder when aiming, at the right of the belly when not
  B.upperarm_r.getWorldPosition(sh); (B.spine_03 || B.spine_02).getWorldPosition(ch);
  const sc = B.hand_r.getWorldScale(off).x;
  grip.copy(sh).addScaledVector(f, 0.24).addScaledVector(Y, -0.07).addScaledVector(Rt, -0.06);
  low.copy(ch).addScaledVector(F, 0.24).addScaledVector(Rt, 0.1).addScaledVector(Y, -0.22);
  grip.lerp(low, 1 - aimW);
  // the gun's frame: barrel along -y, top along +z (how guns sit in the hand socket)
  u.copy(Y).addScaledVector(f, -Y.dot(f)).normalize();
  ys.copy(f).negate(); xs.crossVectors(ys, u);
  m.makeBasis(xs, ys, u); gq.setFromRotationMatrix(m);
  // socket = hand * socketLocal, so hand = gun * inverse(socketLocal)
  hs.copy(h.handR.quaternion);
  hq.copy(gq).multiply(q3.copy(hs).invert());
  wrist.copy(grip).sub(off.copy(h.handR.position).multiplyScalar(sc).applyQuaternion(hq));
  // right arm: elbow down and out
  pole.copy(sh).addScaledVector(Rt, 0.4).addScaledVector(Y, -0.6).addScaledVector(F, -0.1);
  reach(B.upperarm_r, B.lowerarm_r, B.hand_r, wrist, pole);
  setWorldQ(B.hand_r, hq);
  // left hand under the barrel: palm up, fingers forward and wrapping round the right side, thumb on the left
  // (hand bones: +y = fingers, +x = palm side, +z = thumb side)
  xs.crossVectors(f, u); // right of the barrel
  ys.copy(f).multiplyScalar(0.7).addScaledVector(xs, 0.7).normalize();
  const px = off.copy(u).addScaledVector(ys, -u.dot(ys)).normalize();
  xs.crossVectors(px, ys); m.makeBasis(px, ys, xs); lq.setFromRotationMatrix(m);
  lt.copy(grip).addScaledVector(f, LONG[kind] || 0.28).addScaledVector(u, 0.035).addScaledVector(ys, -0.085 * sc).addScaledVector(px, -0.035 * sc);
  B.upperarm_l.getWorldPosition(sh);
  pole.copy(sh).addScaledVector(Rt, -0.3).addScaledVector(Y, -0.7);
  reach(B.upperarm_l, B.lowerarm_l, B.hand_l, lt, pole);
  setWorldQ(B.hand_l, lq);
  if (h.dbg) h.dbg = { lt: lt.clone(), grip: grip.clone(), f: f.clone() };
}
