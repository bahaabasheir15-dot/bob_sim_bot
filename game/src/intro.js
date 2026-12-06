// The opening cinematic: a night flight over the city, the bank's alarm, a police car with its lights on,
// then the title. Played with the game's own camera in the real city, with a short synthesized score.
import * as THREE from 'three';
import { G, HALF, lerp, clamp } from './core.js';
import { makeCarModel } from './vehicles.js';
import { Snd } from './audio.js';

const $ = (id) => document.getElementById(id);
const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
const span = (t, a, b) => ease(clamp((t - a) / (b - a), 0, 1));
const END = 16.2;
const CAPS = [
  [0.7, 3.7, 'القاهرة', 'الساعة 2 بعد نص الليل'],
  [4.6, 7.8, 'كل محل في المدينة دي', 'فيه كنز مستنيك'],
  [8.6, 11.5, 'بس البوليس', 'مستنيك على كل ناصية'],
];
let T = 0, on = false, bank = null, car = null, lr = null, lb = null, oldTod = 0, capI = -1, titled = false, music = null, kickT = 0;
const look = new THREE.Vector3(), camP = new THREE.Vector3();

export function startIntro() {
  T = 0; on = true; capI = -1; titled = false; kickT = 8.4;
  oldTod = G.tod; G.tod = 1.6;
  bank = G.targets.filter((t) => t.type === 'bank').sort((a, b) => Math.hypot(a.ox, a.oz) - Math.hypot(b.ox, b.oz))[0];
  if (bank) bank.alarmed = true;
  // the police car parked on the street in front of the bank, lights flashing
  car = makeCarModel('police', '#f3f3f3'); G.scene.add(car);
  if (bank) { const d = 7.5, tx = bank.nz, tz = -bank.nx; car.position.set(bank.ox + bank.nx * d + tx * 3, 0.22, bank.oz + bank.nz * d + tz * 3); car.rotation.y = Math.atan2(tx, tz); }
  lr = new THREE.PointLight(0xff2030, 0, 22, 1.6); lb = new THREE.PointLight(0x2050ff, 0, 22, 1.6);
  lr.position.set(0.5, 2.2, 0); lb.position.set(-0.5, 2.2, 0); car.add(lr, lb);
  const el = $('intro'); el.classList.remove('hidden', 'end');
  $('inCap').className = ''; $('inTitle').className = ''; $('inFade').className = 'in';
  score();
}
export function stopIntro() {
  if (!on) return; on = false;
  G.tod = oldTod;
  if (bank) bank.alarmed = false;
  if (car) { G.scene.remove(car); car = null; }
  Snd.bellOff(); Snd.sirenAt(false);
  if (music) { const m = music; music = null; try { m.g.gain.setTargetAtTime(0, Snd.now(), 0.3); setTimeout(() => m.nodes.forEach((n) => { try { n.stop(); } catch (e) { /* ignore */ } }), 1500); } catch (e) { /* ignore */ } }
  $('intro').classList.add('hidden');
}
// returns false when the film is over
export function updateIntro(dt, camera) {
  if (!on) return false;
  T += dt; G.introT = T;
  const b = bank || { ox: 0, oz: 0, nx: 0, nz: 1, x: 0, z: 0 };
  const tx = b.nz, tz = -b.nx;
  if (T < 4.4) { // 1: the skyline from over the river
    const k = span(T, 0, 4.4);
    camP.set(lerp(HALF + 170, HALF + 25, k), lerp(70, 24, k), lerp(140, 26, k));
    look.set(lerp(0, -20, k), lerp(14, 6, k), 0);
  } else if (T < 8.4) { // 2: low down the street towards the bank, its alarm going
    const k = span(T, 4.4, 8.4);
    const d = lerp(8, 6.5, k), u = lerp(-42, -9, k); // along the middle of the street, closing in on the door
    camP.set(b.ox + b.nx * d + tx * u, lerp(1.7, 3.0, k), b.oz + b.nz * d + tz * u);
    look.set(b.ox, 3.4, b.oz);
    if (T - dt < 4.4) Snd.bellOn(b.ox, b.oz);
  } else if (T < 12) { // 3: round the police car
    const k = span(T, 8.4, 12), c = car.position, a = car.rotation.y + lerp(-0.9, 1.1, k);
    camP.set(c.x + Math.sin(a) * 7.5, lerp(1.2, 2.6, k), c.z + Math.cos(a) * 7.5);
    look.set(c.x, 1.0, c.z);
    if (T - dt < 8.4) Snd.bellOff();
  } else { // 4: up into the night sky, the title
    const k = span(T, 12, 15.6), c = car.position;
    camP.set(lerp(c.x + 6, 40, k), lerp(3, 150, k), lerp(c.z + 6, 190, k));
    look.set(lerp(c.x, 0, k), 0, lerp(c.z, 0, k));
  }
  camera.position.copy(camP); camera.lookAt(look);
  Snd.listener.x = camP.x; Snd.listener.z = camP.z;
  // police lights and siren
  const fl = Math.floor(T * 7) % 2;
  if (lr) { lr.intensity = T > 7.6 ? (fl ? 40 : 0) : 0; lb.intensity = T > 7.6 ? (fl ? 0 : 40) : 0; }
  Snd.sirenAt(T > 7.8 && T < 13.5, car ? car.position.x : 0, car ? car.position.z : 0);
  // captions
  const ci = CAPS.findIndex(([a, z]) => T >= a && T < z);
  if (ci !== capI) {
    capI = ci; const cap = $('inCap');
    if (ci >= 0) { cap.innerHTML = '<b>' + CAPS[ci][2] + '</b><span>' + CAPS[ci][3] + '</span>'; cap.className = ''; void cap.offsetWidth; cap.className = 'show'; } else cap.className = 'out';
  }
  // the beat: kicks under the police shot
  if (T >= kickT && T < 12) { kickT += 0.46; hit(48, 0.5, 0.35); }
  if (!titled && T >= 12.6) { titled = true; $('inTitle').className = 'show'; braam(0.5, 3.2); hit(40, 0.9, 0.8); }
  if (T >= END - 0.7) $('inFade').className = 'out';
  return T < END;
}

// ---------------------------------------------------------------- the score
function hit(f, vol, dur) {
  if (!Snd.ac) return;
  const ac = Snd.ac, t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
  o.frequency.setValueAtTime(f * 2.2, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.08);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(Snd.master); o.start(t); o.stop(t + dur + 0.05);
}
// a deep brass-like "braam"
function braam(vol, dur, when = 0) {
  if (!Snd.ac) return;
  const ac = Snd.ac, t = ac.currentTime + when, f = ac.createBiquadFilter(), g = ac.createGain();
  f.type = 'lowpass'; f.Q.value = 4; f.frequency.setValueAtTime(180, t); f.frequency.linearRampToValueAtTime(1400, t + 0.35); f.frequency.exponentialRampToValueAtTime(160, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.12); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  f.connect(g); g.connect(Snd.master); if (Snd.rev) g.connect(Snd.rev);
  for (const fr of [55, 55.6, 82.4, 110, 110.8]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; o.connect(f); o.start(t); o.stop(t + dur + 0.1); }
}
function score() {
  if (!Snd.ac) return;
  const ac = Snd.ac, t = ac.currentTime;
  // a low drone that swells through the film
  const g = ac.createGain(), f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260;
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.16, t + 3); g.gain.linearRampToValueAtTime(0.22, t + 12); g.gain.linearRampToValueAtTime(0.0001, t + END);
  f.connect(g); g.connect(Snd.master);
  const nodes = [];
  for (const fr of [36.7, 37, 55]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; o.connect(f); o.start(t); o.stop(t + END + 0.5); nodes.push(o); }
  // a ticking clock high above
  for (let k = 0; k < 16; k++) { const o = ac.createOscillator(), og = ac.createGain(); o.type = 'square'; o.frequency.value = k % 2 ? 1900 : 2400; og.gain.setValueAtTime(0.0001, t + 0.5 + k * 0.5); og.gain.linearRampToValueAtTime(0.025, t + 0.5 + k * 0.5 + 0.005); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.5 + k * 0.5 + 0.05); o.connect(og); og.connect(Snd.master); o.start(t + 0.5 + k * 0.5); o.stop(t + 0.6 + k * 0.5); nodes.push(o); }
  // a riser into the title
  const n = ac.createBufferSource(); n.buffer = Snd.noise; const nf = ac.createBiquadFilter(), ng = ac.createGain();
  nf.type = 'bandpass'; nf.Q.value = 3; nf.frequency.setValueAtTime(300, t + 10.8); nf.frequency.exponentialRampToValueAtTime(5000, t + 12.6);
  ng.gain.setValueAtTime(0.0001, t + 10.8); ng.gain.linearRampToValueAtTime(0.25, t + 12.55); ng.gain.linearRampToValueAtTime(0.0001, t + 12.7);
  n.connect(nf); nf.connect(ng); ng.connect(Snd.master); n.start(t + 10.8); n.stop(t + 12.8); nodes.push(n);
  music = { g, nodes };
  braam(0.32, 3.6, 0.05); braam(0.32, 3.4, 4.4); braam(0.38, 3.4, 8.4);
}
