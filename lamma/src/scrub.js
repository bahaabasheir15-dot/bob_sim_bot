// Game state that comes from another phone is cleaned once on arrival: strings lose < > and " (so they cannot
// become HTML or break out of an attribute), numbers must be finite, lists and objects are cut to a sane size.
export function scrub(v, d = 0) {
  if (d > 8) return null;
  if (typeof v === 'string') return v.slice(0, 400).replace(/[<>]/g, '').replace(/"/g, "'");
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  if (typeof v === 'boolean' || v == null) return v;
  if (Array.isArray(v)) return v.slice(0, 300).map((x) => scrub(x, d + 1));
  if (typeof v === 'object') { const o = {}; for (const k of Object.keys(v).slice(0, 120)) if (k !== '__proto__' && k !== 'constructor') o[k] = scrub(v[k], d + 1); return o; }
  return null;
}
