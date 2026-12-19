// Asset loader: one place that loads files (3D models, sounds, JSON, images) for the whole app.
// - every file is loaded once and kept (the same promise is shared by everyone who asks for it)
// - a time limit, one retry, and a failed load is forgotten so it can be tried again later
// - a failure never throws: the promise gives null, and the caller shows its fallback
// - 'asset-error' is sent on window with { url } so the UI can tell the user if it wants to
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'; // compressed models (EXT_meshopt_compression)

const CACHE = new Map(); // url+kind -> promise
const READY = new Map(); // url+kind -> loaded value
const key = (url, kind) => kind + '|' + url;

function timed(p, ms) { return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]); }

async function fetchKind(url, kind, ctx) {
  if (kind === 'gltf') return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);
  if (kind === 'image') return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('image')); im.src = url; });
  const r = await fetch(url); if (!r.ok) throw new Error('http ' + r.status);
  if (kind === 'json') return r.json();
  const buf = await r.arrayBuffer();
  if (kind === 'audio') return new Promise((res, rej) => ctx.decodeAudioData(buf, res, rej));
  return buf;
}

// kind: 'gltf' | 'audio' (needs opts.ctx, an AudioContext) | 'json' | 'image' | 'buffer'
export function loadAsset(url, kind = 'buffer', opts = {}) {
  const k = key(url, kind);
  if (CACHE.has(k)) return CACHE.get(k);
  const tries = opts.retries ?? 1, ms = opts.timeout ?? (kind === 'gltf' ? 15000 : 8000);
  const p = (async () => {
    for (let i = 0; i <= tries; i++) {
      try { const v = await timed(fetchKind(url, kind, opts.ctx), ms); READY.set(k, v); return v; } catch (e) { if (i === tries) { console.warn('asset', url, e && e.message); } }
    }
    CACHE.delete(k); window.dispatchEvent(new CustomEvent('asset-error', { detail: { url, kind } })); return null;
  })();
  CACHE.set(k, p); return p;
}
// the loaded value if it is already here (no waiting), else undefined
export const assetReady = (url, kind = 'buffer') => READY.get(key(url, kind));
// start loading in the background without waiting (e.g. when a gift sheet opens)
export function preload(list) { for (const [url, kind, opts] of list) loadAsset(url, kind, opts); }
// free a loaded asset (e.g. a big model no longer needed)
export function forgetAsset(url, kind = 'buffer') { CACHE.delete(key(url, kind)); READY.delete(key(url, kind)); }
