// Video gifts: the owner's own videos cut out of their background. The file is an mp4 with two halves side by side:
// the colour on the left and the see-through mask (white = solid) on the right. A small WebGL layer joins them,
// so the gift plays over the room with real transparency and its own sound. One at a time, in a queue.
const VS = 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
const FS = 'precision mediump float;varying vec2 v;uniform sampler2D t;uniform float o;void main(){vec3 c=texture2D(t,vec2(v.x*.5,v.y)).rgb;float a=texture2D(t,vec2(v.x*.5+.5,v.y)).r*o;gl_FragColor=vec4(c*a,a);}';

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
  video.src = j.src; video.playsInline = true; video.setAttribute('playsinline', ''); video.preload = 'auto'; video.crossOrigin = 'anonymous';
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
    const w = video.videoWidth / 2, h = video.videoHeight, k = Math.min(innerWidth / w, innerHeight / h) * (devicePixelRatio > 1.5 ? 1.5 : devicePixelRatio || 1);
    cv.width = Math.round(w * Math.min(1, k)); cv.height = Math.round(h * Math.min(1, k)); cv.style.aspectRatio = `${w} / ${h}`;
  });
  video.addEventListener('ended', end); video.addEventListener('error', end);
  setTimeout(end, 15000); // never hang the queue
  L = glLayer(cv); if (!L) { end(); return; }
  window.dispatchEvent(new CustomEvent('gift-show-start', { detail: { config: { id: j.id }, senderName: j.from, ...j.ex } }));
  const go = () => video.play().catch(() => { video.muted = true; video.play().catch(end); }); // sound when the phone allows it
  if (j.ex.mute) video.muted = true;
  go(); raf = requestAnimationFrame(frame);
}

// play a video gift. src: the packed mp4 (colour | mask).
export function playVideoGift(id, src, from, extra) { q.push({ id, src, from, ex: extra || {} }); if (!busy) next(); return true; }
