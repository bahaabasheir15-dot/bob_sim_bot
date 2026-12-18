// AudioManager: every sound effect of the app goes through here (buttons, games, gifts).
//   AudioManager.playSfx('coin')               a short sound made on the phone (no file)
//   AudioManager.playSfx('gifts/x.mp3', {at})   a sound file, loaded once (lazy) and kept
//   AudioManager.play('boom+roar@0.3+gifts/x.mp3@1.2')   a timeline of sounds (gift shows)
//   AudioManager.setMasterVolume(v) / setSfxVolume(v) / setMuted(b) / stopAll()
// One AudioContext for the whole app (the room's, so music, voice and effects share the master volume).
// It starts on the first touch (phones block sound before that). The same sound asked twice within
// 90 ms plays once (double taps). Muted = no effects; room voice and music keep their own volume.
import { P, save } from './econ.js';
import { audio, AUDIO } from './room.js';
import { loadAsset, assetReady } from './assets.js';

let sfxBus = null; const live = new Set(), timers = new Set(), lastAt = new Map();
const ctx = () => { const ac = audio(); if (!sfxBus) { sfxBus = ac.createGain(); sfxBus.connect(AUDIO.master || ac.destination); sfxBus.gain.value = sfxVol(); } return ac; };
const sfxVol = () => (P.sfxVol ?? 0.8);
if (P.masterVol != null) AUDIO.masterVol = P.masterVol;

function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + d); }
function track(node, end) { live.add(node); node.onended = () => live.delete(node); node.start(node._t || 0); if (end) node.stop(end); }
function tone(f, t, d, type = 'sine', v = 0.2, f2) { const ac = ctx(), o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); env(g, t, 0.01, v, d); o.connect(g); g.connect(sfxBus); o._t = t; track(o, t + d + 0.05); }
let NOISE = null;
function noise(d) { const ac = ctx(); if (!NOISE) { NOISE = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const x = NOISE.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; } const s = ac.createBufferSource(); s.buffer = NOISE; s.loop = d > 2; return s; }
function swept(t, d, f0, f1, f2, v, type = 'bandpass', q = 1.2) { const ac = ctx(), s = noise(d), fl = ac.createBiquadFilter(), g = ac.createGain(); fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(f1, t + d * 0.35); fl.frequency.exponentialRampToValueAtTime(f2, t + d); env(g, t, d * 0.15, v, d); s.connect(fl); fl.connect(g); g.connect(sfxBus); s._t = t; track(s, t + d); }
const beep = (f, d = 0.12, type = 'sine', v = 0.18, when = 0) => tone(f, ctx().currentTime + when, d, type, v);

// sounds made on the phone
const KIT = {
  // app
  tap: () => beep(660, 0.05, 'triangle', 0.1),
  tick: () => beep(1250, 0.018, 'sine', 0.035),
  letter: () => { beep(523, 0.09, 'triangle'); beep(784, 0.14, 'triangle', 0.18, 0.08); },
  good: () => { beep(659, 0.1, 'square', 0.08); beep(880, 0.1, 'square', 0.08, 0.09); beep(1319, 0.2, 'square', 0.08, 0.18); },
  bad: () => { beep(330, 0.14, 'sawtooth', 0.08); beep(220, 0.24, 'sawtooth', 0.08, 0.12); },
  join: () => { beep(440, 0.08); beep(660, 0.14, 'sine', 0.18, 0.08); },
  coin: () => { beep(988, 0.06, 'square', 0.07); beep(1319, 0.16, 'square', 0.07, 0.06); },
  msg: () => beep(880, 0.06, 'sine', 0.1),
  win: () => [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.18, 'triangle', 0.16, i * 0.12)),
  lose: () => [392, 330, 262].forEach((f, i) => beep(f, 0.22, 'triangle', 0.14, i * 0.15)),
  error: () => { beep(240, 0.12, 'square', 0.06); beep(180, 0.2, 'square', 0.06, 0.1); },
  // gift shows (t = start time)
  roar: (t) => { swept(t, 1.6, 300, 1100, 220, 0.9, 'lowpass', 3); tone(68, t, 1.5, 'sawtooth', 0.22, 46); tone(103, t + 0.05, 1.3, 'sawtooth', 0.12, 70); },
  fire: (t) => swept(t, 1.3, 700, 2400, 500, 0.55, 'bandpass', 0.8),
  whoosh: (t) => swept(t, 0.9, 400, 3000, 900, 0.45, 'bandpass', 1.5),
  boom: (t) => { swept(t, 1.2, 900, 160, 60, 0.9, 'lowpass', 1); tone(55, t, 0.9, 'sine', 0.5, 32); },
  chime: (t) => [1568, 2093, 2637, 3136, 2349, 3520].forEach((f, i) => { tone(f, t + i * 0.09, 1.6, 'sine', 0.09); tone(f * 2.01, t + i * 0.09, 0.7, 'sine', 0.025); }),
  sparkle: (t) => { for (let i = 0; i < 14; i++) tone(2500 + Math.random() * 3000, t + Math.random() * 1.6, 0.35, 'sine', 0.04); },
  fanfare: (t) => [[523, 0], [659, 0.16], [784, 0.32], [1047, 0.5]].forEach(([f, d]) => { tone(f, t + d, d === 0.5 ? 1.1 : 0.22, 'sawtooth', 0.07); tone(f / 2, t + d, d === 0.5 ? 1.1 : 0.22, 'triangle', 0.08); }),
};
const isFile = (k) => /\.(ogg|mp3|wav|m4a)$/i.test(k);

function playFile(url, at = 0, vol = 1) {
  const ac = ctx(), go = (buf) => { if (!buf || P.sound === false) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf; g.gain.value = vol; s.connect(g); g.connect(sfxBus); s._t = Math.max(ac.currentTime, at); track(s); };
  const ready = assetReady(url, 'audio'); if (ready) { go(ready); return; }
  loadAsset(url, 'audio', { ctx: ac }).then(go); // lazy: first play waits for the file
}

export const AudioManager = {
  // one effect, now or after `at` seconds; the same one twice within 90 ms plays once
  playSfx(name, { at = 0, vol = 1 } = {}) {
    if (P.sound === false || !name) return;
    try {
      const now = performance.now(), k = name + '@' + at; if (now - (lastAt.get(k) || 0) < 90) return; lastAt.set(k, now);
      const t = ctx().currentTime + 0.02 + at;
      if (isFile(name)) playFile(name, t, vol); else if (KIT[name]) { if (at > 0 && KIT[name].length === 0) { const id = setTimeout(() => { timers.delete(id); KIT[name](); }, at * 1000); timers.add(id); } else KIT[name](t); }
    } catch (e) { /* no audio on this phone */ }
  },
  // a timeline: 'boom+roar@0.3+gifts/dragon-fire.mp3@1.9'
  play(spec) { for (const part of String(spec || '').split('+')) { const [k, at] = part.trim().split('@'); this.playSfx(k, { at: parseFloat(at) || 0 }); } },
  // load sound files ahead (e.g. when the gift list opens) so they start on time
  preload(spec) { try { const ac = ctx(); for (const part of String(spec || '').split('+')) { const k = part.trim().split('@')[0]; if (isFile(k)) loadAsset(k, 'audio', { ctx: ac }); } } catch (e) { /* */ } },
  stopAll() { for (const id of timers) clearTimeout(id); timers.clear(); for (const n of live) try { n.stop(); } catch (e) { /* already stopped */ } live.clear(); },
  setMasterVolume(v) { P.masterVol = v; save(); AUDIO.masterVol = v; if (AUDIO.master) AUDIO.master.gain.value = v; },
  setSfxVolume(v) { P.sfxVol = v; save(); if (sfxBus) sfxBus.gain.value = v; },
  setMuted(b) { P.sound = !b; save(); if (b) this.stopAll(); },
  get muted() { return P.sound === false; },
  get masterVolume() { return P.masterVol ?? 1; },
  get sfxVolume() { return sfxVol(); },
  unlock() { try { ctx(); } catch (e) { /* */ } },
};
// phones only allow sound after a touch: open the context on the first one
const first = () => { AudioManager.unlock(); removeEventListener('pointerdown', first, true); };
addEventListener('pointerdown', first, true);
export default AudioManager;
