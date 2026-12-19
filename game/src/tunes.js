// Small original background tunes made on the fly with WebAudio (no music files, no rights to worry about).
// Each tune is a 16-step pattern per bar played by a few simple instruments. Used in the words room.
export const TUNES = [
  { id: 'chill', name: 'رايق', bpm: 84, swing: 0.12 },
  { id: 'sharqi', name: 'شرقي', bpm: 100, swing: 0 },
  { id: 'hype', name: 'حماسي', bpm: 124, swing: 0 },
];
const MIDI = (n) => 440 * Math.pow(2, (n - 69) / 12);
// chords as midi notes, one per bar
const SONG = {
  chill: {
    chords: [[57, 60, 64, 67], [50, 53, 57, 60], [55, 59, 62, 65], [48, 52, 55, 59]],
    bass: [45, 38, 43, 36],
    kick: [0, 7, 10], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14],
    lead: [[76, null, null, 74, null, 72, null, null, 69, null, null, null, 72, null, null, null], [74, null, 72, null, 69, null, null, null, 65, null, 67, null, 69, null, null, null],
      [71, null, null, 72, null, 74, null, null, 77, null, 76, null, 74, null, null, null], [72, null, null, null, 67, null, null, null, 64, null, 67, null, 72, null, null, null]],
    leadType: 'triangle', leadVol: 0.07, padVol: 0.035,
  },
  sharqi: {
    // hijaz on D: D Eb F# G A Bb C
    chords: [[50, 57, 62], [50, 55, 58], [48, 55, 60], [50, 57, 62]],
    bass: [38, 43, 36, 38],
    doum: [0, 6, 10], tek: [3, 8, 12, 14],
    lead: [[74, null, 75, null, 78, null, 79, 78, 75, null, 74, null, null, null, 74, 75], [78, null, 79, null, 81, null, 79, 78, 75, null, 78, null, 74, null, null, null],
      [72, null, 74, null, 75, null, 74, 72, 70, null, 72, null, 74, null, 75, null], [78, 79, 78, 75, 74, null, null, null, 75, 74, 72, 74, 74, null, null, null]],
    leadType: 'sawtooth', leadVol: 0.045, padVol: 0.02, lowpass: 2200,
  },
  hype: {
    chords: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]],
    bass: [33, 29, 36, 31],
    kick: [0, 4, 8, 12], snare: [4, 12], hat: [2, 6, 10, 14], bassOff: true,
    arp: true, leadType: 'square', leadVol: 0.035, padVol: 0.025,
  },
};

let ac = null, out = null, timer = null, cur = null, step = 0, nextT = 0, noise = null;
export function tunesInit(ctx, dest) {
  ac = ctx; out = ac.createGain(); out.gain.value = 0.9; out.connect(dest);
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
function env(g, t, a, peak, dcy) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dcy); }
function tone(f, t, dur, type, vol, lp) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f;
  let n = o; if (lp) { const fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = lp; o.connect(fl); n = fl; }
  n.connect(g); g.connect(out); env(g, t, 0.01, vol, dur); o.start(t); o.stop(t + dur + 0.05);
}
function hit(t, { freq = 8000, type = 'highpass', vol = 0.1, dur = 0.05 }) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; f.type = type; f.frequency.value = freq;
  s.connect(f); f.connect(g); g.connect(out); env(g, t, 0.002, vol, dur); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
}
function kick(t, f0 = 120, vol = 0.5) {
  const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
  o.connect(g); g.connect(out); env(g, t, 0.003, vol, 0.28); o.start(t); o.stop(t + 0.35);
}
function play(t, s) {
  const S = SONG[cur.id], bar = Math.floor(s / 16) % 4, i = s % 16, beat = 60 / cur.bpm / 4;
  if (S.kick && S.kick.includes(i)) kick(t);
  if (S.snare && S.snare.includes(i)) hit(t, { freq: 1800, type: 'bandpass', vol: 0.16, dur: 0.14 });
  if (S.hat && S.hat.includes(i)) hit(t, { vol: 0.05, dur: 0.04 });
  if (S.doum && S.doum.includes(i)) kick(t, 95, 0.45);
  if (S.tek && S.tek.includes(i)) { hit(t, { freq: 3200, type: 'bandpass', vol: 0.14, dur: 0.06 }); tone(620, t, 0.05, 'sine', 0.05); }
  const ch = S.chords[bar];
  if (i === 0) for (const n of ch) tone(MIDI(n), t, beat * 15, 'sawtooth', S.padVol, 900);
  if (S.bassOff ? i % 4 === 2 : i === 0 || i === 8) tone(MIDI(S.bass[bar]), t, beat * (S.bassOff ? 1.6 : 6), 'triangle', 0.16);
  if (S.arp && i % 2 === 0) tone(MIDI(ch[(i / 2) % ch.length] + 12), t, beat * 1.4, S.leadType, S.leadVol, 2600);
  if (S.lead) { const n = S.lead[bar][i]; if (n) tone(MIDI(n), t, beat * 2.5, S.leadType, S.leadVol, S.lowpass); }
}
function tick() {
  if (!cur) return;
  while (nextT < ac.currentTime + 0.15) {
    const beat = 60 / cur.bpm / 4, sw = step % 2 ? cur.swing * beat : 0;
    play(nextT + sw, step); step++; nextT += beat;
  }
}
export function tuneStart(id) {
  if (!ac) return; tuneStop();
  cur = TUNES.find((x) => x.id === id); if (!cur) return;
  if (ac.state === 'suspended') ac.resume().catch(() => {});
  step = 0; nextT = ac.currentTime + 0.08; timer = setInterval(tick, 30); tick();
}
export function tuneStop() { clearInterval(timer); timer = null; cur = null; }
export const tuneNow = () => (cur ? cur.id : null);
