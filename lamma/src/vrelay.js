// Voice through the relay: the same MQTT brokers that carry the chat also carry the voice of whoever is on the mic.
// The direct phone-to-phone line (WebRTC) often fails on mobile data (5G / CGNAT) without a paid TURN server; this
// path always works. The speaker encodes ~100 ms packets (Opus through WebCodecs, or 8 kHz mu-law if the phone has
// no encoder) and publishes them; every listener decodes and plays them with a small buffer.
// The direct line is still preferred: majlis.js skips a relay packet while the direct line of that speaker is live.
import { pub, sub } from './social.js';

const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
// G.711 mu-law
function ulawEnc(x) { let s = Math.max(-1, Math.min(1, x)) * 32635, sign = s < 0 ? 0x80 : 0; if (sign) s = -s; s += 132; let e = 7; for (let m = 0x4000; (s & m) === 0 && e > 0; m >>= 1) e--; const man = (s >> (e + 3)) & 0x0f; return ~(sign | (e << 4) | man) & 0xff; }
const ULAW = new Float32Array(256); for (let i = 0; i < 256; i++) { const u = ~i & 0xff, sign = u & 0x80, e = (u >> 4) & 7, man = u & 0x0f; let s = ((man << 3) + 132) << e; s -= 132; ULAW[i] = (sign ? -s : s) / 32768; }

// ------------------------------------------------ speaking
let tx = null;
export async function relayTalk(stream, topic, from) {
  relayQuiet();
  if (!stream || !stream.getAudioTracks().length) return;
  const AC = window.AudioContext || window.webkitAudioContext; const ac = new AC(); const sr = ac.sampleRate;
  const me = { ac, q: 0, pend: [], enc: null, codec: 'u', ts: 0 }; tx = me;
  try {
    if (typeof AudioEncoder !== 'undefined') {
      const cfg = { codec: 'opus', sampleRate: sr, numberOfChannels: 1, bitrate: 24000 };
      const ok = await AudioEncoder.isConfigSupported(cfg).catch(() => ({ supported: false }));
      if (ok.supported && tx === me) {
        me.enc = new AudioEncoder({ output: (ch) => { const b = new Uint8Array(ch.byteLength); ch.copyTo(b); me.pend.push(b64(b)); if (me.pend.length >= 5) flush(); }, error: () => { me.enc = null; me.codec = 'u'; } });
        me.enc.configure(cfg); me.codec = 'o';
      }
    }
  } catch (e) { me.enc = null; me.codec = 'u'; }
  if (tx !== me) { try { ac.close(); } catch (e) { /* gone */ } return; }
  const flush = () => { if (!me.pend.length) return; pub(topic, { q: ++me.q, c: me.codec, r: me.codec === 'o' ? sr : 8000, f: me.pend.splice(0), u: from, t: Date.now() }, false); };
  const src = ac.createMediaStreamSource(stream), sp = ac.createScriptProcessor(4096, 1, 1), sink = ac.createGain(); sink.gain.value = 0;
  let acc = 0, ul = [];
  sp.onaudioprocess = (ev) => {
    if (tx !== me) return; const x = ev.inputBuffer.getChannelData(0);
    if (me.codec === 'o' && me.enc && me.enc.state === 'configured') {
      try { const d = new AudioData({ format: 'f32-planar', sampleRate: sr, numberOfFrames: x.length, numberOfChannels: 1, timestamp: me.ts, data: new Float32Array(x) }); me.ts += Math.round((x.length / sr) * 1e6); me.enc.encode(d); d.close(); } catch (e) { me.enc = null; me.codec = 'u'; }
      return;
    }
    // mu-law at 8 kHz: average the samples that fall into each 1/8000 s
    const step = sr / 8000; for (let i = 0; i < x.length; i++) { acc += 1; if (acc >= step) { acc -= step; ul.push(ulawEnc(x[i])); } }
    if (ul.length >= 800) { me.pend.push(b64(Uint8Array.from(ul))); ul = []; flush(); }
  };
  src.connect(sp); sp.connect(sink); sink.connect(ac.destination); me.src = src; me.sp = sp;
  if (ac.resume) ac.resume().catch(() => {});
}
export function relayQuiet() {
  const m = tx; tx = null; if (!m) return;
  try { if (m.sp) m.sp.onaudioprocess = null; if (m.src) m.src.disconnect(); if (m.sp) m.sp.disconnect(); } catch (e) { /* gone */ }
  try { if (m.enc && m.enc.state !== 'closed') m.enc.close(); } catch (e) { /* gone */ }
  try { m.ac.close(); } catch (e) { /* gone */ }
}

// ------------------------------------------------ listening
let pac = null, off = null, mutedAll = false;
const spk = new Map(); // uid -> { dec, rate, at, gain, an, buf, last, heard }
const ctx = () => { if (!pac) { const AC = window.AudioContext || window.webkitAudioContext; pac = new AC(); } if (pac.state === 'suspended') pac.resume().catch(() => {}); return pac; };
function playPcm(s, f32, rate) {
  const c = ctx(); if (!s.gain) { s.gain = c.createGain(); s.an = c.createAnalyser(); s.an.fftSize = 256; s.buf = new Uint8Array(256); s.gain.connect(s.an); s.an.connect(c.destination); }
  s.gain.gain.value = mutedAll ? 0 : 1;
  const b = c.createBuffer(1, f32.length, rate); b.copyToChannel(f32, 0);
  const n = c.createBufferSource(); n.buffer = b; n.connect(s.gain);
  const now = c.currentTime; if (!s.at || s.at < now + 0.04 || s.at > now + 0.8) s.at = now + 0.15; // small buffer; never fall far behind
  n.start(s.at); s.at += b.duration; s.heard = Date.now();
}
// skip(uid): true while the direct line of that speaker plays (then the relay copy is dropped)
export function relayHear(topic, myUid, skip) {
  relayDeaf();
  off = sub(topic, (d, tp) => {
    if (!d || !Array.isArray(d.f)) return; const uid = String(tp.split('/').pop()); if (uid === myUid || (d.u && String(d.u) !== uid)) return;
    if (Date.now() - (+d.t || 0) > 4000) return; // late packets only add delay
    let s = spk.get(uid); if (!s) { s = { last: 0 }; spk.set(uid, s); }
    if (+d.q <= s.last && +d.q > s.last - 1000) return; s.last = +d.q; // the same packet comes from every broker
    if (skip && skip(uid)) return;
    try {
      if (d.c === 'u') { for (const p of d.f) { const u = unb64(p), f = new Float32Array(u.length); for (let i = 0; i < u.length; i++) f[i] = ULAW[u[i]]; playPcm(s, f, 8000); } return; }
      if (d.c !== 'o' || typeof AudioDecoder === 'undefined') return;
      const rate = +d.r || 48000;
      if (!s.dec || s.rate !== rate || s.dec.state === 'closed') {
        s.rate = rate; s.dec = new AudioDecoder({ output: (ad) => { const f = new Float32Array(ad.numberOfFrames); try { ad.copyTo(f, { planeIndex: 0, format: 'f32-planar' }); } catch (e) { ad.close(); return; } const r = ad.sampleRate; ad.close(); playPcm(s, f, r); }, error: () => { s.dec = null; } });
        s.dec.configure({ codec: 'opus', sampleRate: rate, numberOfChannels: 1 }); s.ts = 0;
      }
      for (const p of d.f) { const u = unb64(p); s.dec.decode(new EncodedAudioChunk({ type: 'key', timestamp: s.ts, data: u })); s.ts += 20000; }
    } catch (e) { s.dec = null; }
  });
}
export function relayDeaf() { if (off) off(); off = null; for (const s of spk.values()) { try { if (s.dec && s.dec.state !== 'closed') s.dec.close(); if (s.gain) s.gain.disconnect(); } catch (e) { /* gone */ } } spk.clear(); }
export function relayMute(on) { mutedAll = !!on; for (const s of spk.values()) if (s.gain) s.gain.gain.value = mutedAll ? 0 : 1; }
// 0..1 loudness of a speaker heard through the relay (for the ring on his seat)
export function relayLevel(uid) {
  const s = spk.get(uid); if (!s || !s.an || Date.now() - (s.heard || 0) > 600) return 0;
  s.an.getByteTimeDomainData(s.buf); let v = 0; for (let i = 0; i < s.buf.length; i++) { const k = (s.buf[i] - 128) / 128; v += k * k; } return Math.min(1, Math.sqrt(v / s.buf.length) * 7);
}
export const relayTalking = (uid) => { const s = spk.get(uid); return !!s && Date.now() - (s.heard || 0) < 800; };
// the phone's playback was blocked until a tap: call this from any tap
export function relayWake() { if (pac && pac.state === 'suspended') pac.resume().catch(() => {}); }
