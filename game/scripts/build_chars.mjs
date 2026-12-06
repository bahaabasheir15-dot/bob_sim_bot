// Pack Quaternius "Universal Base Characters" + "Universal Animation Library" (both CC0) for the game.
// usage (needs @gltf-transform/core, /extensions, /functions and meshoptimizer installed next to this script):
//   node build_chars.mjs "<Universal Base Characters[Standard] dir>" "<UAL1_Standard.glb>" "<out dir>" ["<UAL2_Standard.glb>"]
// writes chars.json: { body_m, body_f, hair, anims } each a base64 .glb, textures down to 512 px, bodies simplified.
import fs from 'fs';
import path from 'path';
import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, simplify, weld, resample } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import { execFileSync } from 'child_process';

const [BASE, UAL, OUT, UAL2] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
await MeshoptSimplifier.ready;

// textures: base colour only, 512 px (python + PIL does the resizing)
function shrinkTextures(doc, size) {
  for (const t of doc.getRoot().listTextures()) {
    const tmp = path.join(OUT, '_t.png'), out = path.join(OUT, '_o.jpg');
    fs.writeFileSync(tmp, Buffer.from(t.getImage()));
    const fmt = execFileSync('python3', ['-I', '-c', `
import sys
from PIL import Image
im = Image.open(sys.argv[1]); a = im.mode in ('RGBA', 'LA') and im.getextrema()[-1][0] < 250
im = im.convert('RGBA' if a else 'RGB').resize((${size}, ${size}), Image.LANCZOS)
if a: im.save(sys.argv[2][:-4] + '.png', optimize=True); print('png')
else: im.save(sys.argv[2], quality=85, optimize=True); print('jpg')
`, tmp, out]).toString().trim();
    const f = fmt === 'png' ? out.slice(0, -4) + '.png' : out;
    t.setImage(fs.readFileSync(f)).setMimeType(fmt === 'png' ? 'image/png' : 'image/jpeg');
  }
  for (const m of doc.getRoot().listMaterials()) { m.setNormalTexture(null); m.setMetallicRoughnessTexture(null); m.setOcclusionTexture(null); }
}

async function body(file, name) {
  const doc = await io.read(path.join(BASE, 'Base Characters', 'Godot - UE', file));
  shrinkTextures(doc, 512);
  await doc.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: 0.32, error: 0.004 }), prune(), dedup());
  const glb = await io.writeBinary(doc);
  console.log(name, (glb.length / 1024).toFixed(0), 'KB');
  return Buffer.from(glb).toString('base64');
}

// all hair pieces in one file, as separate meshes named after the style
async function hair() {
  const dir = path.join(BASE, 'Hairstyles', 'Origin at 0', 'glTF (Godot)');
  const out = new Document(); out.createBuffer();
  const names = ['Hair_Buzzed', 'Hair_SimpleParted', 'Hair_Long', 'Hair_Buns', 'Hair_Beard', 'Hair_BuzzedFemale'];
  const docs = [];
  for (const n of names) docs.push([n, await io.read(path.join(dir, n + '.gltf'))]);
  // merge one at a time
  const { mergeDocuments } = await import('@gltf-transform/functions');
  for (const [n, d] of docs) {
    for (const m of d.getRoot().listMeshes()) m.setName(n);
    for (const nd of d.getRoot().listNodes()) nd.setName(n);
    mergeDocuments(out, d);
  }
  // one scene
  const scenes = out.getRoot().listScenes(), s0 = scenes[0];
  for (const s of scenes.slice(1)) { for (const c of s.listChildren()) s0.addChild(c); s.dispose(); }
  for (const b of out.getRoot().listBuffers().slice(1)) { for (const a of out.getRoot().listAccessors()) if (a.getBuffer() === b) a.setBuffer(out.getRoot().listBuffers()[0]); b.dispose(); }
  shrinkTextures(out, 512);
  await out.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: 0.5, error: 0.003 }), prune(), dedup());
  const glb = await io.writeBinary(out);
  console.log('hair', (glb.length / 1024).toFixed(0), 'KB');
  return Buffer.from(glb).toString('base64');
}

// animations: the clips the game uses, as compact int16 keyframes (no fingers, no scale, rotations + pelvis position)
// format: { name: { d: duration, t: [[bone, 'q'|'p', base64 int16 values, base64 uint16 frame numbers (30 fps)]] } }
const CLIPS = ['Idle_Loop', 'Walk_Loop', 'Jog_Fwd_Loop', 'Sprint_Loop', 'Pistol_Idle_Loop', 'Pistol_Aim_Neutral', 'Pistol_Shoot', 'Pistol_Reload',
  'Punch_Cross', 'Punch_Jab', 'Hit_Chest', 'Death01', 'Driving_Loop', 'Interact', 'PickUp_Table', 'Idle_Talking_Loop', 'Spell_Simple_Idle_Loop', 'Crouch_Idle_Loop', 'Sitting_Idle_Loop', 'Roll',
  'Dance_Loop', 'Jump_Start', 'Jump_Loop', 'Jump_Land', 'Crouch_Fwd_Loop', 'Hit_Head', 'Pistol_Aim_Up', 'Pistol_Aim_Down', 'Sitting_Talking_Loop', 'Sword_Idle', 'Spell_Simple_Shoot',
  // from Universal Animation Library 2 (same rig, CC0): pass its .glb as a 4th argument
  'Slide_Start', 'Slide_Loop', 'Slide_Exit', 'NinjaJump_Start', 'NinjaJump_Idle_Loop', 'NinjaJump_Land', 'Hit_Knockback', 'Idle_FoldArms_Loop',
  'Idle_TalkingPhone_Loop', 'Yes', 'Idle_No_Loop', 'Melee_Hook', 'Walk_Carry_Loop'];
async function anims() {
  const out = {};
  for (const file of [UAL, UAL2].filter(Boolean)) {
  const doc = await io.read(file);
  const b64 = (ta) => Buffer.from(ta.buffer, ta.byteOffset, ta.byteLength).toString('base64');
  for (const a of doc.getRoot().listAnimations()) {
    if (!CLIPS.includes(a.getName())) continue;
    const tracks = []; let dur = 0;
    for (const ch of a.listChannels()) {
      const n = ch.getTargetNode().getName(), p = ch.getTargetPath();
      if (/^(index|middle|pinky|ring|thumb)_/.test(n) || /leaf/.test(n) || n === 'root') continue;
      if (!(p === 'rotation' || (p === 'translation' && n === 'pelvis'))) continue;
      const s = ch.getSampler(), tin = s.getInput().getArray(), v = s.getOutput().getArray();
      dur = Math.max(dur, tin[tin.length - 1]);
      // drop keys that a straight line between neighbours already gives
      const w = p === 'rotation' ? 4 : 3, keep = [0];
      for (let i = 1; i < tin.length - 1; i++) {
        const k0 = keep[keep.length - 1], f = (tin[i] - tin[k0]) / (tin[i + 1] - tin[k0]);
        let err = 0; for (let c = 0; c < w; c++) err = Math.max(err, Math.abs(v[k0 * w + c] + (v[(i + 1) * w + c] - v[k0 * w + c]) * f - v[i * w + c]));
        if (err > (w === 4 ? 0.0025 : 0.002)) keep.push(i);
      }
      keep.push(tin.length - 1);
      const fr = new Uint16Array(keep.map((i) => Math.round(tin[i] * 30)));
      const q = new Int16Array(keep.length * w);
      keep.forEach((i, j) => { for (let c = 0; c < w; c++) q[j * w + c] = Math.round(w === 4 ? v[i * w + c] * 32767 : v[i * w + c] * 1000); });
      tracks.push([n, w === 4 ? 'q' : 'p', b64(q), b64(fr)]);
    }
    out[a.getName()] = { d: dur, t: tracks };
  }
  }
  console.log('anims', Object.keys(out).length, (JSON.stringify(out).length / 1024).toFixed(0), 'KB');
  return out;
}

fs.mkdirSync(OUT, { recursive: true });
const pack = { body_m: await body('Superhero_Male_FullBody.gltf', 'male'), body_f: await body('Superhero_Female_FullBody.gltf', 'female'), hair: await hair(), anims: await anims() };
for (const f of ['_t.png', '_o.jpg', '_o.png']) fs.rmSync(path.join(OUT, f), { force: true });
fs.writeFileSync(path.join(OUT, 'chars.json'), JSON.stringify(pack));
console.log('chars.json', (fs.statSync(path.join(OUT, 'chars.json')).size / 1024).toFixed(0), 'KB');
