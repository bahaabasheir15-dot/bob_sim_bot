// Live backgrounds drawn on the GPU (WebGL fragment shaders): nebula, aurora, bokeh city lights, gold dust,
// deep ocean light, embers, crystal caustics, royal silk... One shared renderer; shop previews are still frames
// rendered once and cached as pictures, so a page with many previews costs one GPU context.
const HEAD = `precision highp float;uniform vec2 R;uniform float T;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<6;i++){v+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}
float stars(vec2 u,float d){vec2 g=floor(u*d),f=fract(u*d)-.5;float r=h(g);float s=smoothstep(.06,0.,length(f-vec2(h(g+3.)-.5,h(g+7.)-.5)*.6))*step(.86,r);return s*(.6+.4*sin(T*2.+r*40.));}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
float bokeh(vec2 u,float d,float sz,float sp){vec2 g=floor(u*d),f=fract(u*d)-.5;float r=h(g);vec2 o=vec2(h(g+1.3),h(g+5.1))-.5;float c=length(f-o*.5);float a=smoothstep(sz,sz-.04,c)*(.35+.65*smoothstep(sz-.04,sz,c)*0.+.0);return a*step(sp,r);}
`;
const MAIN = (body) => `${HEAD}void main(){vec2 uv=gl_FragCoord.xy/R;vec2 p=(gl_FragCoord.xy-.5*R)/R.y;vec3 c=vec3(0);${body}gl_FragColor=vec4(aces(c),1.);}`;

export const SHADERS = {
  // default: deep violet space
  '': MAIN(`float f=fbm(p*2.2+vec2(T*.02,0.));c=mix(vec3(.04,.02,.12),vec3(.22,.1,.45),f*f*1.4);c+=vec3(1.)*stars(uv+vec2(T*.002,0.),90.)*.9;c*=1.-.35*length(p);`),
  nebula: MAIN(`vec2 q=p*1.6;float t=T*.03;float a=fbm(q+vec2(t,-t));float b=fbm(q*1.7+a*2.+vec2(-t*1.3,t));
    c=vec3(.02,.01,.06)+vec3(.9,.25,.6)*pow(b,3.)*2.2+vec3(.15,.4,1.)*pow(a,4.)*2.5+vec3(1.,.75,.4)*pow(fbm(q*3.+b*3.),6.)*4.;
    c+=vec3(1.)*(stars(uv,140.)+stars(uv+.37,60.)*1.4);c*=1.-.3*length(p);`),
  aurora: MAIN(`c=mix(vec3(.0,.02,.06),vec3(.02,.08,.18),uv.y);float t=T*.12;
    for(int i=0;i<3;i++){float fi=float(i);float y=.62+.08*fi+.07*sin(p.x*2.2+t+fi*1.7)+.05*fbm(vec2(p.x*3.+t,fi));float d=uv.y-y;
      float band=exp(-d*d*900.)*.9+exp(-max(d,0.)*9.)*smoothstep(-.01,.0,d)*.25*fbm(vec2(p.x*12.+t*3.,uv.y*2.));
      c+=band*mix(vec3(.1,1.,.55),vec3(.5,.2,1.),fi*.45+.3*sin(p.x+t));}
    c+=stars(uv,120.)*.8;c=mix(c,vec3(.01,.03,.04),smoothstep(.28,.18,uv.y+.03*fbm(vec2(p.x*4.,1.))));`),
  bokeh: MAIN(`c=mix(vec3(.02,.01,.05),vec3(.12,.04,.16),uv.y);
    for(int i=0;i<4;i++){float fi=float(i);vec2 u=uv*vec2(R.x/R.y,1.)+vec2(T*.01*(fi+1.),fi*.3);float b=bokeh(u,3.+fi*2.,.28-.03*fi,.55);
      vec3 col=mix(vec3(1.,.55,.2),vec3(1.,.2,.5),h(floor(u*(3.+fi*2.))));col=mix(col,vec3(.3,.6,1.),step(.8,h(floor(u*(3.+fi*2.))+9.)));c+=b*col*(.5-.08*fi);}
    c+=vec3(1.,.7,.4)*pow(1.-uv.y,6.)*.25;`),
  gold: MAIN(`vec2 q=p*1.3;float t=T*.05;float s=fbm(q*1.5+vec2(t,t*.5));float w=sin(q.x*3.+s*5.+t*3.)*.5+.5;
    c=mix(vec3(.08,.04,.0),vec3(.55,.33,.06),s)*(.4+.9*pow(w,3.));c+=vec3(1.,.8,.4)*pow(w,24.)*.9;
    for(int i=0;i<2;i++){vec2 u=uv+vec2(sin(T*.1+float(i)),-T*.02*(float(i)+1.));c+=vec3(1.,.85,.45)*stars(u,70.+float(i)*50.)*1.4;}c*=1.-.4*length(p);`),
  ocean: MAIN(`float t=T*.4;vec2 q=p*3.;float k=0.;for(int i=0;i<3;i++){q+=vec2(sin(q.y*1.3+t),cos(q.x*1.1-t))*.35;k+=abs(sin(q.x+q.y));}
    float caus=pow(.5+.5*sin(k*2.),8.);c=mix(vec3(.0,.05,.12),vec3(.0,.35,.5),uv.y)+vec3(.4,.9,1.)*caus*.35*uv.y;
    float ray=pow(max(0.,sin(p.x*7.+sin(T*.3)*2.+p.y*2.)),18.)*uv.y;c+=vec3(.5,.9,1.)*ray*.25;
    c+=vec3(.8,1.,1.)*bokeh(uv*vec2(R.x/R.y,1.)+vec2(0.,-T*.03),9.,.18,.8)*.35;`),
  ember: MAIN(`c=mix(vec3(.1,.01,.0),vec3(.02,0.,.02),uv.y);float f=fbm(vec2(p.x*3.,p.y*2.-T*.6));c+=vec3(1.,.3,.05)*pow(f,3.)*(1.-uv.y)*2.2;
    for(int i=0;i<3;i++){float fi=float(i);vec2 u=uv*vec2(R.x/R.y,1.)*(4.+fi*3.)+vec2(sin(T*.5+fi)*.5,-T*(1.+fi*.6));vec2 g=floor(u),fr=fract(u)-.5;float r=h(g+fi);
      c+=vec3(1.,.55,.15)*smoothstep(.07,0.,length(fr-(vec2(h(g+2.),h(g+4.))-.5)*.7))*step(.75,r)*(1.2-uv.y);}`),
  crystal: MAIN(`vec2 q=p*2.5;float t=T*.15;vec2 g=floor(q),f=fract(q);float m=9.;vec2 cell;
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(x,y);vec2 r=o+.5+.4*sin(t+6.28*vec2(h(g+o),h(g+o+3.)))-f;float d=dot(r,r);if(d<m){m=d;cell=g+o;}}
    float e=sqrt(m);c=mix(vec3(.04,.09,.22),vec3(.16,.36,.7),smoothstep(.0,.9,e)*.8+.2*fbm(p*1.5+t));c+=vec3(.7,.9,1.)*pow(1.-e,14.)*.25;
    c+=vec3(1.)*pow(max(0.,sin(p.x*4.-p.y*3.+T*.7)),40.)*.5;c*=1.-.35*length(p);`),
  silk: MAIN(`float t=T*.2;float v=sin(p.x*2.+sin(p.y*3.+t)+t)+sin(p.y*2.5+sin(p.x*2.+t*1.3));float s=.5+.5*sin(v*2.);
    c=mix(vec3(.12,.0,.06),vec3(.6,.05,.2),s)+vec3(1.,.6,.7)*pow(s,18.)*.7;c+=vec3(1.,.85,.5)*stars(uv,80.)*.6;c*=1.-.35*length(p);`),
  rain: MAIN(`c=mix(vec3(.02,.03,.06),vec3(.06,.08,.14),uv.y);c+=vec3(1.,.5,.2)*bokeh(uv*vec2(R.x/R.y,1.),4.,.3,.6)*.35+vec3(.2,.5,1.)*bokeh(uv*vec2(R.x/R.y,1.)+.5,6.,.25,.7)*.3;
    vec2 u=uv*vec2(40.,1.);float col=floor(u.x);float y=fract(uv.y*1.5+T*(.6+h(vec2(col))*.6)+h(vec2(col,3.)));
    c+=vec3(.6,.7,.9)*smoothstep(.03,0.,abs(fract(u.x)-.5))*smoothstep(.0,.1,y)*smoothstep(.2,.1,y)*step(.6,h(vec2(col,8.)))*.6;`),
  sunset: MAIN(`float s=uv.y;c=mix(vec3(1.,.45,.15),vec3(.25,.08,.35),smoothstep(.35,.95,s));c=mix(vec3(.08,.03,.1),c,smoothstep(.3,.42,s));
    vec2 sp=p-vec2(0.,-.02);float sun=smoothstep(.13,.12,length(sp));c+=vec3(1.,.8,.5)*sun+vec3(1.,.5,.2)*exp(-length(sp)*5.)*.8;
    float cl=fbm(vec2(p.x*2.+T*.01,p.y*6.));c=mix(c,c*.6+vec3(.5,.2,.25)*.4,smoothstep(.5,.8,cl)*smoothstep(.38,.6,s));
    if(s<.4){float w=fbm(vec2(p.x*20.,s*120.+T*.6));c=mix(vec3(.05,.02,.08),vec3(1.,.55,.25)*(1.-abs(p.x)*2.),pow(w,3.)*1.2*smoothstep(.4,.0,abs(p.x)*1.4+(.4-s)));}`),
  royal: MAIN(`vec2 q=p;float a=atan(q.y,q.x),r=length(q);float rays=pow(.5+.5*sin(a*14.+T*.3),12.)*exp(-r*1.8);
    c=vec3(.05,.03,.0)+vec3(1.,.75,.3)*rays*.6+vec3(1.,.7,.25)*exp(-r*3.)*.6;c+=vec3(1.,.85,.5)*stars(uv+vec2(0.,-T*.01),90.)*1.2;
    float s=fbm(q*3.+T*.05);c+=vec3(.4,.25,.05)*s*s*.5;c*=1.-.25*r;`),
};

let gl = null, cv = null, progs = {}, buf = null;
function ctx() {
  if (gl) return gl;
  cv = document.createElement('canvas');
  gl = cv.getContext('webgl', { preserveDrawingBuffer: true, premultipliedAlpha: false, antialias: false }) || null;
  if (!gl) return null;
  buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  return gl;
}
function prog(k) {
  if (progs[k] !== undefined) return progs[k];
  const g = ctx(); if (!g) return null;
  const sh = (type, src) => { const s = g.createShader(type); g.shaderSource(s, src); g.compileShader(s); return g.getShaderParameter(s, g.COMPILE_STATUS) ? s : null; };
  const vs = sh(g.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}'), fs = sh(g.FRAGMENT_SHADER, SHADERS[k] || SHADERS['']);
  if (!vs || !fs) { progs[k] = null; return null; }
  const p = g.createProgram(); g.attachShader(p, vs); g.attachShader(p, fs); g.linkProgram(p);
  progs[k] = { p, R: g.getUniformLocation(p, 'R'), T: g.getUniformLocation(p, 'T'), a: g.getAttribLocation(p, 'a') };
  return progs[k];
}
function draw(k, w, h, time) {
  const g = ctx(), pr = prog(k); if (!g || !pr) return false;
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  g.viewport(0, 0, w, h); g.useProgram(pr.p); g.bindBuffer(g.ARRAY_BUFFER, buf);
  g.enableVertexAttribArray(pr.a); g.vertexAttribPointer(pr.a, 2, g.FLOAT, false, 0, 0);
  g.uniform2f(pr.R, w, h); g.uniform1f(pr.T, time); g.drawArrays(g.TRIANGLES, 0, 3); return true;
}
// a still picture of a background (cached) — for shop cards and previews
const stills = {};
export function still(k, w = 180, h = 300) {
  const key = k + ':' + w + 'x' + h; if (stills[key]) return stills[key];
  if (!draw(k, w, h, 7.3)) return '';
  try { stills[key] = cv.toDataURL('image/jpeg', 0.86); } catch (e) { return ''; }
  return stills[key];
}
// a live background: copies the shared GL canvas into a 2D canvas each frame (one GL context for the whole app)
const lives = new Set();
let raf = 0;
export function live(el, k) {
  if (!el) return;
  let c = el.querySelector('canvas.livebg');
  if (!c) { c = document.createElement('canvas'); c.className = 'livebg'; el.prepend(c); }
  c._k = k; lives.add(c);
  if (!raf) raf = requestAnimationFrame(loop);
}
let lastTs = 0;
function loop(ts) {
  raf = 0; let any = false;
  if (ts - lastTs < 30) { raf = requestAnimationFrame(loop); return; } lastTs = ts; // ~30 frames a second: slow light needs no more
  for (const c of [...lives]) {
    if (!c.isConnected) { lives.delete(c); continue; }
    const r = c.getBoundingClientRect(); if (!r.width || document.hidden) { any = true; continue; }
    const s = Math.min(1, 1100 / Math.max(r.width, r.height)), dpr = Math.min(2, window.devicePixelRatio || 1); // sharp enough that no square shows
    const w = Math.round(r.width * dpr * s), h = Math.round(r.height * dpr * s); // render smaller, scale up (soft, cheap)
    if (!draw(c._k, w, h, ts / 1000)) { lives.delete(c); continue; }
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    c.getContext('2d').drawImage(cv, 0, 0); any = true;
  }
  if (any) raf = requestAnimationFrame(loop);
}
