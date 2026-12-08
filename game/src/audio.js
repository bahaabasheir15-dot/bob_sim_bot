// Procedural sound engine (no audio files): positional one-shots, engines, siren, ambience.
import { G, clamp } from './core.js';

export const Snd = {
  ac: null, master: null, sfx: null, amb: null, rev: null, noise: null, brown: null,
  siren: null, engine: null, traffic: null, screech: null, bell: null, ambNodes: null,
  listener: { x: 0, z: 0, yaw: 0 },

  init() {
    if (this.ac) { if (this.ac.state === 'suspended') this.ac.resume(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      const ac = (this.ac = new AC());
      this.master = ac.createGain(); this.master.gain.value = G.save.sound ? 0.8 : 0;
      const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5;
      this.master.connect(comp); comp.connect(ac.destination);
      this.sfx = ac.createGain(); this.sfx.connect(this.master);
      this.amb = ac.createGain(); this.amb.gain.value = 0.5; this.amb.connect(this.master);
      // white + brown noise buffers
      const len = ac.sampleRate * 2;
      this.noise = ac.createBuffer(1, len, ac.sampleRate);
      const d = this.noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.brown = ac.createBuffer(1, len, ac.sampleRate);
      const b = this.brown.getChannelData(0); let l = 0;
      for (let i = 0; i < len; i++) { l = (l + 0.02 * (Math.random() * 2 - 1)) / 1.02; b[i] = l * 3.5; }
      // street reverb (generated impulse)
      this.rev = ac.createConvolver();
      const ir = ac.createBuffer(2, ac.sampleRate * 1.6, ac.sampleRate);
      for (let c = 0; c < 2; c++) { const x = ir.getChannelData(c); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / x.length, 3.2); }
      this.rev.buffer = ir; const rg = ac.createGain(); rg.gain.value = 0.35; this.rev.connect(rg); rg.connect(this.master);
      this.makeSiren(); this.makeEngine(); this.makeTraffic(); this.makeScreech(); this.makeAmbience();
    } catch (e) { this.ac = null; }
  },
  setOn(on) { if (this.master) this.master.gain.value = on ? 0.8 : 0; },
  now() { return this.ac.currentTime; },

  // spatial gain/pan for a world position
  spatial(x, z, ref = 14) {
    const L = this.listener, dx = x - L.x, dz = z - L.z, d = Math.hypot(dx, dz);
    const g = 1 / Math.pow(1 + d / ref, 1.6);
    const rx = Math.cos(L.yaw), rz = -Math.sin(L.yaw); // camera right vector
    const pan = d > 0.5 ? clamp((dx * rx + dz * rz) / d, -1, 1) * 0.8 : 0;
    return [g, pan, d];
  },
  out(x, z, ref, wet = 0) {
    const ac = this.ac, g = ac.createGain(), p = ac.createStereoPanner ? ac.createStereoPanner() : null;
    let gain = 1;
    if (x !== undefined) { const s = this.spatial(x, z, ref); gain = s[0]; if (p) p.pan.value = s[1]; }
    if (p) { g.connect(p); p.connect(this.sfx); if (wet) { const w = ac.createGain(); w.gain.value = wet; p.connect(w); w.connect(this.rev); } }
    else { g.connect(this.sfx); }
    return [g, gain];
  },
  noiseSrc(buf) { const s = this.ac.createBufferSource(); s.buffer = buf || this.noise; s.loop = true; s.loopStart = Math.random(); return s; },
  env(g, t, a, peak, dcy) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dcy); },

  tone(f, d, type = 'sine', v = 0.2, f2 = null, delay = 0, pos) {
    if (!this.ac) return;
    const t = this.now() + delay;
    const [o, k] = pos ? this.out(pos[0], pos[1], 16) : this.out();
    const osc = this.ac.createOscillator(); osc.type = type; osc.frequency.setValueAtTime(f, t);
    if (f2) osc.frequency.exponentialRampToValueAtTime(f2, t + d);
    this.env(o, t, 0.01, v * k, d); osc.connect(o); osc.start(t); osc.stop(t + d + 0.1);
  },
  burst(x, z, { dur = 0.2, vol = 0.5, type = 'lowpass', freq = 1000, q = 0.7, f2, ref = 14, wet = 0, attack = 0.002, delay = 0, buf } = {}) {
    if (!this.ac) return;
    const t = this.now() + delay;
    const [o, k] = this.out(x, z, ref, wet);
    if (k < 0.004) return;
    const s = this.noiseSrc(buf), f = this.ac.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (f2) f.frequency.exponentialRampToValueAtTime(f2, t + dur);
    this.env(o, t, attack, vol * k, dur);
    s.connect(f); f.connect(o); s.start(t, Math.random()); s.stop(t + dur + attack + 0.05);
  },
  thump(x, z, f = 70, dur = 0.25, vol = 0.6, ref = 18) {
    if (!this.ac) return;
    const t = this.now(); const [o, k] = this.out(x, z, ref);
    const osc = this.ac.createOscillator(); osc.frequency.setValueAtTime(f * 1.8, t); osc.frequency.exponentialRampToValueAtTime(f * 0.6, t + dur);
    this.env(o, t, 0.003, vol * k, dur); osc.connect(o); osc.start(t); osc.stop(t + dur + 0.05);
  },

  // ------------------------------------------------ one-shots
  step(x, z, run, surface) {
    const f = surface ? 1700 + Math.random() * 500 : 1100 + Math.random() * 300;
    this.burst(x, z, { dur: run ? 0.07 : 0.05, vol: run ? 0.22 : 0.13, type: 'bandpass', freq: f, q: 1.4, ref: 6 });
    this.thump(x, z, 90, 0.05, run ? 0.12 : 0.06, 6);
  },
  gun(kind, x, z) {
    const big = kind === 'shotgun' || kind === 'sniper', small = kind === 'smg' || kind === 'rifle';
    this.burst(x, z, { dur: big ? 0.35 : small ? 0.09 : 0.16, vol: big ? 1.0 : 0.75, type: 'lowpass', freq: big ? 2600 : 4200, f2: 400, ref: 26, wet: big ? 0.9 : 0.6 });
    this.burst(x, z, { dur: 0.03, vol: 0.6, type: 'highpass', freq: 3000, ref: 26 });
    this.thump(x, z, big ? 55 : 80, big ? 0.3 : 0.14, big ? 1 : 0.6, 26);
    if (!small && Math.random() < 0.7) this.tone(3800 + Math.random() * 900, 0.08, 'triangle', 0.025, null, 0.35, [x, z]); // shell casing
  },
  ricochet(x, z) { this.tone(2400 + Math.random() * 1500, 0.18, 'sine', 0.05, 900, 0, [x, z]); },
  hit(x, z) { this.thump(x, z, 120, 0.08, 0.35, 10); this.burst(x, z, { dur: 0.05, vol: 0.25, freq: 900, ref: 10 }); },
  glass(x, z) {
    this.burst(x, z, { dur: 0.6, vol: 0.5, type: 'highpass', freq: 3500, ref: 14, wet: 0.4 });
    for (let i = 0; i < 9; i++) this.tone(2500 + Math.random() * 4500, 0.08 + Math.random() * 0.2, 'sine', 0.05, null, Math.random() * 0.45, [x, z]);
  },
  crash(x, z, k = 1) {
    k = clamp(k, 0.2, 1.5);
    this.burst(x, z, { dur: 0.5 * k, vol: 0.8 * k, type: 'lowpass', freq: 1500, f2: 200, ref: 20, wet: 0.4 });
    this.thump(x, z, 45, 0.35, 0.9 * k, 20);
    for (let i = 0; i < 4; i++) this.tone(600 + Math.random() * 1600, 0.25, 'square', 0.03 * k, 200, Math.random() * 0.15, [x, z]);
  },
  doorOpen(x, z) { this.thump(x, z, 140, 0.06, 0.3, 8); this.burst(x, z, { dur: 0.08, vol: 0.15, type: 'bandpass', freq: 2200, ref: 8 }); },
  doorShut(x, z) { this.thump(x, z, 90, 0.12, 0.6, 10); this.burst(x, z, { dur: 0.06, vol: 0.2, freq: 800, ref: 10 }); },
  lockpick(x, z) { this.tone(3000 + Math.random() * 1500, 0.03, 'square', 0.03, null, 0, [x, z]); },
  register() { this.tone(2093, 0.5, 'triangle', 0.12); this.tone(2637, 0.6, 'triangle', 0.1, null, 0.08); this.burst(undefined, undefined, { dur: 0.08, vol: 0.2, type: 'bandpass', freq: 1600 }); },
  coin() { this.tone(1568, 0.08, 'square', 0.06); this.tone(2093, 0.3, 'square', 0.06, null, 0.07); },
  cash() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.13, null, i * 0.075)); },
  click() { this.tone(900, 0.03, 'triangle', 0.1); },
  alert() { this.tone(988, 0.12, 'sine', 0.14); this.tone(740, 0.2, 'sine', 0.12, null, 0.13); },
  bust() { this.tone(330, 0.9, 'sawtooth', 0.12, 80); this.burst(undefined, undefined, { dur: 0.4, vol: 0.3, freq: 600 }); },
  hurt() { this.thump(this.listener.x, this.listener.z, 100, 0.12, 0.5, 5); this.tone(300, 0.15, 'sawtooth', 0.05, 150); },
  honk(x, z) { this.tone(415, 0.35, 'square', 0.08, null, 0, [x, z]); this.tone(349, 0.35, 'square', 0.07, null, 0, [x, z]); },
  bark(x, z) { for (const d of [0, 0.22]) { this.burst(x, z, { dur: 0.09, vol: 0.45, type: 'bandpass', freq: 520, q: 2.5, f2: 380, delay: d, ref: 16 }); this.tone(330, 0.08, 'sawtooth', 0.04, 220, d, [x, z]); } },
  empty() { this.tone(2200, 0.03, 'square', 0.06); },
  reload() { this.tone(1200, 0.04, 'square', 0.05); this.tone(700, 0.05, 'square', 0.05, null, 0.12); },

  // ------------------------------------------------ alarm bell (looping, positional)
  bellOn(x, z) {
    if (!this.ac || this.bell) return;
    const ac = this.ac, o = ac.createOscillator(), m = ac.createOscillator(), mg = ac.createGain(), g = ac.createGain();
    const p = ac.createStereoPanner ? ac.createStereoPanner() : null;
    o.type = 'square'; o.frequency.value = 2300; m.type = 'square'; m.frequency.value = 22; mg.gain.value = 0.5;
    const base = ac.createGain(); base.gain.value = 0.5; m.connect(mg); mg.connect(base.gain);
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2400; f.Q.value = 3;
    o.connect(base); base.connect(f); f.connect(g); if (p) { g.connect(p); p.connect(this.sfx); } else g.connect(this.sfx);
    o.start(); m.start(); this.bell = { o, m, g, p, x, z };
  },
  bellOff() { if (this.bell) { const b = this.bell; b.g.gain.setTargetAtTime(0, this.now(), 0.05); setTimeout(() => { try { b.o.stop(); b.m.stop(); } catch (e) { /* ignore */ } }, 300); this.bell = null; } },

  // ------------------------------------------------ continuous sources
  makeSiren() {
    const ac = this.ac;
    const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 900;
    const o2 = ac.createOscillator(); o2.type = 'sine'; o2.frequency.value = 900;
    const lfo = ac.createOscillator(); lfo.type = 'triangle'; lfo.frequency.value = 0.32;
    const lg = ac.createGain(); lg.gain.value = 420; lfo.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency);
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 0.6;
    const mix = ac.createGain(); mix.gain.value = 0.25; const mix2 = ac.createGain(); mix2.gain.value = 0.7;
    o.connect(mix); o2.connect(mix2); mix.connect(f); mix2.connect(f);
    const g = ac.createGain(); g.gain.value = 0;
    const p = ac.createStereoPanner ? ac.createStereoPanner() : null;
    f.connect(g); if (p) { g.connect(p); p.connect(this.sfx); } else g.connect(this.sfx);
    const w = ac.createGain(); w.gain.value = 0.5; g.connect(w); w.connect(this.rev);
    o.start(); o2.start(); lfo.start();
    this.siren = { g, p, lfo };
  },
  sirenAt(on, x, z) {
    if (!this.siren) return;
    const t = this.now();
    if (!on) { this.siren.g.gain.setTargetAtTime(0, t, 0.3); return; }
    const [k, pan, d] = this.spatial(x, z, 40);
    this.siren.g.gain.setTargetAtTime(0.16 * k, t, 0.2);
    if (this.siren.p) this.siren.p.pan.setTargetAtTime(pan, t, 0.1);
    this.siren.lfo.frequency.setTargetAtTime(d < 25 ? 3.2 : 0.32, t, 0.3); // yelp when close, wail when far
  },
  makeEngine() {
    const ac = this.ac;
    const o1 = ac.createOscillator(); o1.type = 'sawtooth';
    const o2 = ac.createOscillator(); o2.type = 'square';
    const n = this.noiseSrc(this.brown);
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 400; f.Q.value = 2;
    const g1 = ac.createGain(); g1.gain.value = 0.35; const g2 = ac.createGain(); g2.gain.value = 0.15; const gn = ac.createGain(); gn.gain.value = 0.5;
    o1.connect(g1); o2.connect(g2); n.connect(gn); g1.connect(f); g2.connect(f); gn.connect(f);
    const g = ac.createGain(); g.gain.value = 0; f.connect(g); g.connect(this.sfx);
    o1.start(); o2.start(); n.start();
    this.engine = { o1, o2, f, g };
  },
  engineSet(on, rpm = 0, load = 0) {
    if (!this.engine) return;
    const e = this.engine, t = this.now();
    e.g.gain.setTargetAtTime(on ? 0.09 + load * 0.08 : 0, t, 0.1);
    const f0 = 32 + rpm * 95;
    e.o1.frequency.setTargetAtTime(f0, t, 0.05); e.o2.frequency.setTargetAtTime(f0 * 0.5, t, 0.05);
    e.f.frequency.setTargetAtTime(250 + rpm * 1100 + load * 500, t, 0.05);
  },
  makeTraffic() {
    const ac = this.ac, n = this.noiseSrc(this.brown), f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260;
    const g = ac.createGain(); g.gain.value = 0; n.connect(f); f.connect(g); g.connect(this.sfx); n.start();
    this.traffic = g;
  },
  trafficSet(v) { if (this.traffic) this.traffic.gain.setTargetAtTime(v, this.now(), 0.2); },
  makeScreech() {
    const ac = this.ac, n = this.noiseSrc(), f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = 7;
    const g = ac.createGain(); g.gain.value = 0; n.connect(f); f.connect(g); g.connect(this.sfx); n.start();
    this.screech = g;
  },
  screechSet(v) { if (this.screech) this.screech.gain.setTargetAtTime(v, this.now(), 0.06); },
  makeAmbience() {
    const ac = this.ac;
    // distant city rumble
    const n = this.noiseSrc(this.brown), f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 380;
    const g = ac.createGain(); g.gain.value = 0.18; n.connect(f); f.connect(g); g.connect(this.amb); n.start();
    // wind
    const w = this.noiseSrc(), wf = ac.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 500; wf.Q.value = 0.4;
    const wg = ac.createGain(); wg.gain.value = 0.03; w.connect(wf); wf.connect(wg); wg.connect(this.amb); w.start();
    this.ambNodes = { g, wg, nextEvent: 2 };
  },
  // called every frame with dt: random distant horns, birds by day, crickets by night
  ambience(dt, night) {
    if (!this.ambNodes) return;
    const a = this.ambNodes;
    a.nextEvent -= dt;
    if (a.nextEvent > 0) return;
    a.nextEvent = 1.5 + Math.random() * 4;
    const L = this.listener, ang = Math.random() * Math.PI * 2, r = 40 + Math.random() * 60;
    const x = L.x + Math.cos(ang) * r, z = L.z + Math.sin(ang) * r;
    const roll = Math.random();
    if (roll < 0.35) this.honk(x, z);
    else if (night > 0.5) { for (let i = 0; i < 6; i++) this.tone(4200, 0.03, 'sine', 0.02, null, i * 0.07); }
    else if (roll < 0.75) { for (let i = 0; i < 3; i++) this.tone(2600 + Math.random() * 1500, 0.09, 'sine', 0.025, 3800, i * 0.13); }
    else this.burst(x, z, { dur: 1.2, vol: 0.4, type: 'lowpass', freq: 600, ref: 30, attack: 0.5 });
  },
};
