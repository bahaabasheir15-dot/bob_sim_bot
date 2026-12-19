// Video gifts: the owner's own videos cut out of their background. The file is an mp4 with two halves side by side:
// the colour on the left and the see-through mask (white = solid) on the right. A small WebGL layer joins them,
// (the clip's own edges fade softly), so the gift plays over the room with real transparency and its own sound. One at a time, in a queue.
const VS = 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
const FS = 'precision mediump float;varying vec2 v;uniform sampler2D t;uniform float o;void main(){vec3 c=texture2D(t,vec2(v.x*.5,v.y)).rgb;float e=smoothstep(0.,.02,v.x)*smoothstep(0.,.02,1.-v.x)*smoothstep(0.,.02,v.y)*smoothstep(0.,.02,1.-v.y);float a=texture2D(t,vec2(v.x*.5+.5,v.y)).r*o*e;gl_FragColor=vec4(c*a,a);}';

const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=='; // no grey play icon
const q = []; let busy = false;
const esc = (x) => String(x || '').replace(/[<>&"]/g, '');

function glLayer(canvas) {
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false }); if (!gl) return null;
  const sh = (k, s) => { const o = gl.createShader(k); gl.shaderSource(o, s); gl.compileShader(o); return o; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const uo = gl.getUniformLocation(pr, 'o');
  return { draw(video, op) { gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video); gl.uniform1f(uo, op); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); },
    free() { const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } };
}

function next() {
  const j = q.shift(); if (!j) { busy = false; return; } busy = true;
  const box = document.createElement('div'); box.className = 'vgshow';
  box.innerHTML = `<canvas></canvas><div class="vg-cap"><b>${esc(j.ex.gift)}</b><small>${esc(j.from)}${j.ex.to ? ' ← ' + esc(j.ex.to) : ''}</small></div>`;
  document.body.appendChild(box);
  const cv = box.querySelector('canvas'), video = document.createElement('video');
  video.poster = BLANK; video.src = j.src; video.playsInline = true; video.setAttribute('playsinline', ''); video.preload = 'auto'; video.crossOrigin = 'anonymous';
  let L = null, raf = 0, done = false;
  const end = () => {
    if (done) return; done = true; cancelAnimationFrame(raf); box.classList.add('out');
    setTimeout(() => { try { video.pause(); video.removeAttribute('src'); video.load(); } catch (e) {} if (L) L.free(); box.remove(); window.dispatchEvent(new CustomEvent('gift-show-end')); next(); }, 350);
  };
  const frame = () => {
    if (done) return;
    if (video.readyState >= 2) {
      const d = video.duration || 5, t = video.currentTime, op = Math.min(1, t / 0.15) * Math.min(1, (d - t) / 0.35);
      L.draw(video, Math.max(0, op));
    }
    raf = requestAnimationFrame(frame);
  };
  video.addEventListener('loadedmetadata', () => {
    // the gift fills the screen: a tall clip by height, a wide clip a little wider than the screen (zoom), sides fall off
    const w = video.videoWidth / 2, h = video.videoHeight, ar = w / h, z = j.ex.zoom || 1;
    let cw, ch;
    if (ar >= 1) { cw = Math.min(innerWidth * z, innerHeight * 0.8 * ar); ch = cw / ar; } else { ch = Math.min(innerHeight * 0.92, innerWidth / ar); cw = ch * ar; }
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    cv.width = Math.round(Math.min(w, cw * dpr)); cv.height = Math.round(Math.min(h, ch * dpr));
    cv.style.width = cw + 'px'; cv.style.height = ch + 'px';
  });
  video.addEventListener('ended', end); video.addEventListener('error', end);
  setTimeout(end, 20000); // never hang the queue
  L = glLayer(cv); if (!L) { end(); return; }
  window.dispatchEvent(new CustomEvent('gift-show-start', { detail: { config: { id: j.id }, senderName: j.from, ...j.ex } }));
  const go = () => video.play().catch(() => { video.muted = true; video.play().catch(end); }); // sound when the phone allows it
  if (j.ex.mute) video.muted = true;
  go(); raf = requestAnimationFrame(frame);
}

// play a video gift. src: the packed mp4 (colour | mask).
export function playVideoGift(id, src, from, extra) { q.push({ id, src, from, ex: extra || {} }); if (!busy) next(); return true; }

// play a packed video (colour | mask) into a canvas you place yourself (the splash lion). Returns { video, stop }.
export function alphaVideo(cv, src, onEnd) {
  const L = glLayer(cv); if (!L) return null;
  const video = document.createElement('video'); video.poster = BLANK; video.src = src; video.playsInline = true; video.setAttribute('playsinline', ''); video.preload = 'auto';
  let raf = 0, done = false;
  const stop = () => { if (done) return; done = true; cancelAnimationFrame(raf); try { video.pause(); video.removeAttribute('src'); video.load(); } catch (e) { /* gone */ } L.free(); };
  const frame = () => { if (done) return; if (video.readyState >= 2) { const d = video.duration || 10, t = video.currentTime; L.draw(video, Math.max(0, Math.min(1, t / 0.2) * Math.min(1, (d - t) / 0.5))); } raf = requestAnimationFrame(frame); };
  video.addEventListener('ended', () => { stop(); if (onEnd) onEnd(); });
  video.play().catch(() => { video.muted = true; video.play().catch(() => {}); }); // with its sound when the phone allows it
  raf = requestAnimationFrame(frame);
  return { video, stop };
}
