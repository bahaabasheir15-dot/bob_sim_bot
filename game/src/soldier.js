// The Soldier: a Mixamo-rigged character (assets/msoldier/msoldier.glb, Sketchfab "Military soldier character", CC-BY-4.0) worn as an outfit.
// It plays its own Idle / Walk / Run clips (cross-faded by speed) when the person just walks around, and for
// everything else (jumping, crawling, guns, dances...) it copies the pose of the game's own invisible mannequin,
// bone by bone (the rig.json next to the model, made by scripts/bake_soldier.py). The two blend smoothly into each other.
import * as THREE from 'three';
import { reach, setWorldQ } from './gunhold.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

// the models: Mixamo Soldier (with its own Idle/Walk/Run) and a Ready Player Me avatar (no clips: always follows)
const MODELS = { soldier: 'msoldier/msoldier.json', rpm: 'rpm/rpm.json' }; // soldier: Sketchfab "Military soldier character" (CC-BY-4.0, credited in the settings)
const LIB = {};
export function loadSoldier(kind = 'soldier') {
  const L = LIB[kind] || (LIB[kind] = { kind, tpl: null, rig: null, loading: null });
  if (!L.loading) {
    // one file: the .glb as base64 next to the baked rig (made by build.sh)
    L.loading = fetch(MODELS[kind]).then((r) => r.json())
      .then(async (j) => { const b = atob(j.glb), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return [await new GLTFLoader().parseAsync(u.buffer, ''), j.rig]; })
      .then(([g, r]) => { r.Mq = {}; for (const [b, q] of Object.entries(r.M)) r.Mq[b] = new THREE.Quaternion(...q); L.tpl = g; L.rig = r; })
      .catch((e) => { console.warn(kind + ' not loaded', e); });
  }
  return L.loading;
}

// put the model on a person (h from makeHuman); it shows up as soon as the file has loaded
export function wearSoldier(h, kind = 'soldier') {
  h.wantSol = kind;
  const L = LIB[kind];
  if (L && L.tpl) build(h, L); else loadSoldier(kind).then(() => { const M = LIB[kind]; if (h.wantSol === kind && !h.sol && M.tpl) build(h, M); });
}

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _p = new THREE.Quaternion();
function build(h, L) {
  const c = h.char; if (!c) return;
  const TPL = L.tpl, RIG = L.rig;
  const root = SkeletonUtils.clone(TPL.scene), bones = {};
  root.traverse((o) => {
    if (o.isBone) bones[o.name.replace(/^mixamorig:?/, '')] = o;
    if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; }
  });
  const box = new THREE.Group(); box.quaternion.set(...RIG.A); box.add(root); h.body.add(box);
  // same hip height as the mannequin, so the feet stand on the ground
  box.updateWorldMatrix(true, true);
  const solHip = h.body.worldToLocal(bones.Hips.getWorldPosition(_v)).y;
  const tp = c.T.scene; let pb = null; tp.traverse((o) => { if (o.isBone && o.name === 'pelvis') pb = o; });
  tp.updateMatrixWorld(true);
  const pelvisBind = pb.getWorldPosition(new THREE.Vector3()).applyMatrix4(c.root.matrix);
  const s = pelvisBind.y / solHip; box.scale.setScalar(s);
  box.updateWorldMatrix(true, true);
  const hipsBind = h.body.worldToLocal(bones.Hips.getWorldPosition(new THREE.Vector3()));
  // the mannequin stays (it is the one that is animated) but is not drawn: skin, eyes and hair
  c.root.traverse((o) => { if (o.isSkinnedMesh || (o.isMesh && o.parent && o.parent.isBone)) o.visible = false; });
  // the cap or mask: none over the soldier's helmet; on a bare head they go on the model's own head
  let headGrip = null;
  if (h.head && L.kind === 'soldier') h.head.visible = false;
  else if (h.head && bones.Head) {
    headGrip = new THREE.Group(); headGrip.quaternion.copy(RIG.Mq.Head).invert();
    headGrip.scale.setScalar(c.bones.Head.getWorldScale(_v).x / bones.Head.getWorldScale(_w).x);
    bones.Head.add(headGrip); headGrip.add(h.head);
  }
  // whatever the right hand holds goes to the soldier's hand, turned so it sits as it did in the mannequin's hand
  const grip = new THREE.Group(); grip.quaternion.copy(RIG.Mq.hand_r).invert();
  grip.scale.setScalar(c.bones.hand_r.getWorldScale(_v).x / bones.RightHand.getWorldScale(_w).x);
  bones.RightHand.add(grip); grip.add(h.handR);
  // the order to copy bones in: parents first
  const order = Object.keys(RIG.map).filter((b) => c.bones[b] && bones[RIG.map[b]] && RIG.Mq[b]);
  const depth = (o) => { let d = 0; while (o.parent) { d++; o = o.parent; } return d; };
  order.sort((a, b) => depth(bones[RIG.map[a]]) - depth(bones[RIG.map[b]]));
  const mixer = new THREE.AnimationMixer(root), act = {};
  for (const clip of TPL.animations) act[clip.name] = mixer.clipAction(clip);
  h.sol = { RIG, root, box, bones, mixer, act, cur: null, w: 1, s, order, pelvisBind, hipsBind, grip, headGrip };
}

// called every frame after the mannequin has been posed
export function updateSoldier(h, speed, dt) {
  const S = h.sol; if (!S) return;
  // walking about with nothing else going on: the soldier's own clips; anything else: follow the mannequin
  S.w = Math.min(1, Math.max(0, S.w + (h.natOk && S.act.Walk ? -dt : dt) / 0.3)); // a model without its own clips always follows
  if (S.w < 1) {
    const k = speed / S.s;
    const name = speed < 0.3 ? 'Idle' : speed < 3.2 ? 'Walk' : 'Run';
    if (name !== S.cur) {
      const a = S.act[name]; a.reset(); a.enabled = true; a.setEffectiveWeight(1); a.play();
      if (S.curA) S.curA.crossFadeTo(a, 0.3, false); else a.fadeIn(0.3);
      S.curA = a; S.cur = name;
    }
    // the feet keep pace with the ground (Walk is made for ~1.7 m/s, Run for ~3.7 m/s)
    S.curA.timeScale = name === 'Walk' ? Math.min(1.5, Math.max(0.6, k / 1.67)) : name === 'Run' ? Math.min(1.8, Math.max(0.8, k / 3.7)) : 1;
    S.mixer.update(dt);
  } else if (S.cur) { S.curA.stop(); S.cur = null; S.curA = null; }
  if (S.w > 0) follow(h, S, S.w);
  if (h.ltOn && S.w >= 1) leftOnGun(h, S);
}
// the model's arms are not the mannequin's length: reach its own left hand to the same place on the gun
const _t = new THREE.Vector3(), _sh = new THREE.Vector3(), _pl = new THREE.Vector3(), _gq = new THREE.Quaternion(), _hq = new THREE.Quaternion();
function leftOnGun(h, S) {
  const B = S.bones, gun = h.handR.children.find((x) => x.visible && x.userData.kind);
  if (!gun || !B.LeftArm || !B.LeftForeArm || !B.LeftHand) return;
  gun.getWorldPosition(_t); gun.getWorldQuaternion(_gq);
  _t.add(_sh.copy(h.ltG).applyQuaternion(_gq));
  B.LeftHand.getWorldQuaternion(_hq);
  B.LeftArm.getWorldPosition(_sh);
  h.g.getWorldQuaternion(_gq); _pl.set(0.3, -0.7, 0).applyQuaternion(_gq).add(_sh); // elbow down and out to the left
  reach(B.LeftArm, B.LeftForeArm, B.LeftHand, _t, _pl);
  setWorldQ(B.LeftHand, _hq);
}

function follow(h, S, w) {
  const c = h.char, RIG = S.RIG;
  // hips: the mannequin's hip motion, from its own rest place to the soldier's
  c.bones.pelvis.getWorldPosition(_v); h.body.worldToLocal(_v).sub(S.pelvisBind).add(S.hipsBind);
  h.body.localToWorld(_v); S.bones.Hips.parent.worldToLocal(_v);
  if (w >= 1) S.bones.Hips.position.copy(_v); else S.bones.Hips.position.lerp(_v, w);
  S.bones.Hips.updateWorldMatrix(true, false);
  for (const b of S.order) {
    const sb = S.bones[RIG.map[b]];
    c.bones[b].getWorldQuaternion(_q).multiply(RIG.Mq[b]); // the world turn this bone should have
    sb.parent.getWorldQuaternion(_p);
    _q.premultiply(_p.invert());
    if (w >= 1) sb.quaternion.copy(_q); else sb.quaternion.slerp(_q, w);
    sb.updateWorldMatrix(false, false);
  }
}

// take the soldier off again (the mannequin shows itself)
export function removeSoldier(h) {
  h.wantSol = false; const S = h.sol; if (!S) return;
  h.char.bones.hand_r.add(h.handR); h.body.remove(S.box); h.sol = null;
  h.char.root.traverse((o) => { if (o.isSkinnedMesh || (o.isMesh && o.parent && o.parent.isBone)) o.visible = true; });
  if (h.head) { h.head.visible = true; if (S.headGrip) h.char.bones.Head.add(h.head); }
}
