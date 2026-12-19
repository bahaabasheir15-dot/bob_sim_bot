// Drawn icons (SVG): line icons for the controls, and a small picture for each game.
const sv = (body, vb = 24) => `<svg class="svi0" viewBox="0 0 ${vb} ${vb}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
export const RAW_I = {
  home: sv('<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v9.5h13V10"/><path d="M10 19.5v-5h4v5"/>'),
  shop: sv('<path d="M4 8h16l-1.3 11.2a1.5 1.5 0 0 1-1.5 1.3H6.8a1.5 1.5 0 0 1-1.5-1.3z"/><path d="M8.5 10V7a3.5 3.5 0 0 1 7 0v3"/>'),
  user: sv('<circle cx="12" cy="8.5" r="4"/><path d="M4.5 20.5c1.2-4 4-5.5 7.5-5.5s6.3 1.5 7.5 5.5"/>'),
  gear: sv('<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/><circle cx="12" cy="12" r="6.6"/>'),
  back: sv('<path d="M15 5l-7 7 7 7"/>'),
  mic: sv('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/>'),
  micOff: sv('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7M3.5 3.5l17 17"/>'),
  spk: sv('<path d="M4 9.5h3.5L12 5v14l-4.5-4.5H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>'),
  spkOff: sv('<path d="M4 9.5h3.5L12 5v14l-4.5-4.5H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>'),
  chat: sv('<path d="M4 5.5h16v10H10l-4.5 4v-4H4z"/><path d="M8 10.5h.01M12 10.5h.01M16 10.5h.01" stroke-width="2.6"/>'),
  smile: sv('<circle cx="12" cy="12" r="8.5"/><path d="M8.5 14.2a4.5 4.5 0 0 0 7 0"/><path d="M9 9.8h.01M15 9.8h.01" stroke-width="2.6"/>'),
  music: sv('<path d="M9 18V5.5l11-2.5v12.5"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="15.5" r="2.5"/>'),
  share: sv('<circle cx="18" cy="5.5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><path d="M8.2 10.8l7.6-4M8.2 13.2l7.6 4"/>'),
  copy: sv('<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5"/>'),
  bot: sv('<rect x="5" y="8" width="14" height="11" rx="3"/><path d="M12 4.5V8M9 13h.01M15 13h.01" stroke-width="2.4"/><path d="M2.5 12.5v3M21.5 12.5v3"/>'),
  duo: sv('<circle cx="8.5" cy="8.5" r="3.2"/><circle cx="16.5" cy="9.5" r="2.6"/><path d="M2.5 19.5c.8-3.3 3.2-4.8 6-4.8s5.2 1.5 6 4.8M15 14.8c2.8-.4 5.4.8 6.4 4.2"/>'),
  play: sv('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10.5 9.2v5.6l4.6-2.8z" fill="currentColor"/>'),
  addf: sv('<circle cx="9.5" cy="8" r="3.6"/><path d="M3 20c.6-3.6 3.2-5.6 6.5-5.6s5.9 2 6.5 5.6M19 8v6M16 11h6"/>'),
  door: sv('<path d="M5 20.5h14M7 20.5V4.5h10v16"/><path d="M14 12.5h.01" stroke-width="2.8"/>'),
  key: sv('<circle cx="8" cy="12" r="4"/><path d="M12 12h9M18 12v3M21 12v2.5"/>'),
  wheel: sv('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2"/><path d="M12 3v7M12 14v7M3 12h7M14 12h7M5.6 5.6l5 5M13.4 13.4l5 5M18.4 5.6l-5 5M10.6 13.4l-5 5"/>'),
  task: sv('<rect x="4.5" y="3.5" width="15" height="17" rx="2"/><path d="M8.5 9l1.5 1.5 3-3M8.5 15l1.5 1.5 3-3M15 9.5h1.5M15 15.5h1.5"/>'),
  users: sv('<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 19.5c.5-3.6 3.1-5.8 6.5-5.8s6 2.2 6.5 5.8"/><circle cx="16.5" cy="9" r="2.8"/><path d="M16.8 13.8c2.7.2 4.4 2.2 4.8 5.2"/>'),
  cam: sv('<path d="M4 8.5h3l1.6-2.5h6.8L17 8.5h3v11H4z"/><circle cx="12" cy="13.5" r="3.6"/>'),
  gift: sv('<rect x="3.5" y="9" width="17" height="11.5" rx="1.5"/><path d="M2.5 9h19v-3.5h-19zM12 5.5v15"/><path d="M12 5.5S10.5 2.5 8 3.2C6 3.8 7 5.5 7 5.5M12 5.5s1.5-3 4-2.3c2 .6 1 2.3 1 2.3"/>'),
  crown: sv('<path d="M3.5 8l4 4 4.5-6.5 4.5 6.5 4-4-1.8 10.5H5.3z"/><path d="M5.5 21h13"/>'),
  globe: sv('<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.6 2.6 3.6 5.6 3.6 8.5S14.6 17.9 12 20.5C9.4 17.9 8.4 15 8.4 12S9.4 6.1 12 3.5z"/>'),
  stop: sv('<rect x="6" y="6" width="12" height="12" rx="2"/>'),
  song: sv('<path d="M14 3.5v11.2"/><circle cx="10.5" cy="16.5" r="3.5"/><path d="M14 3.5c1.5 2.5 4.5 3 5.5 5"/>'),
  close: sv('<path d="M6 6l12 12M18 6L6 18"/>'),
};
// game pictures (drawn white on the game's colour tile)
const gs = (body) => `<svg viewBox="0 0 48 48" aria-hidden="true">${body}</svg>`;
export const RAW_GA = {
  football: gs('<rect x="7" y="4" width="34" height="40" rx="4" fill="#2fb35a"/><rect x="7" y="4" width="34" height="40" rx="4" fill="none" stroke="#fff" stroke-width="1.6"/><line x1="7" y1="24" x2="41" y2="24" stroke="#fff" stroke-width="1.4"/><circle cx="24" cy="24" r="5.5" fill="none" stroke="#fff" stroke-width="1.4"/><rect x="18" y="4" width="12" height="5" fill="none" stroke="#fff" stroke-width="1.4"/><rect x="18" y="39" width="12" height="5" fill="none" stroke="#fff" stroke-width="1.4"/><circle cx="16" cy="33" r="4" fill="#ff5a6e" stroke="#fff" stroke-width="1.3"/><circle cx="32" cy="15" r="4" fill="#4dd8ff" stroke="#fff" stroke-width="1.3"/><circle cx="25" cy="27.5" r="2.6" fill="#fff" stroke="#222" stroke-width="1"/>'),
  ludo: gs('<rect x="5" y="5" width="38" height="38" rx="6" fill="#fff"/><rect x="5" y="5" width="15" height="15" rx="4" fill="#ff5a6e"/><rect x="28" y="5" width="15" height="15" rx="4" fill="#4ee07a"/><rect x="28" y="28" width="15" height="15" rx="4" fill="#ffc83d"/><rect x="5" y="28" width="15" height="15" rx="4" fill="#4dd8ff"/><rect x="17" y="17" width="14" height="14" rx="3" fill="#2a1f66"/><circle cx="21" cy="21" r="1.8" fill="#fff"/><circle cx="27" cy="27" r="1.8" fill="#fff"/><circle cx="24" cy="24" r="1.8" fill="#fff"/>'),
  ludo4: gs('<rect x="5" y="5" width="38" height="38" rx="6" fill="#fff"/><path d="M24 24L5 5h38z" fill="#4ee07a"/><path d="M24 24L43 5v38z" fill="#ffc83d"/><path d="M24 24L43 43H5z" fill="#4dd8ff"/><path d="M24 24L5 43V5z" fill="#ff5a6e"/><circle cx="24" cy="24" r="7" fill="#fff"/><text x="24" y="28" text-anchor="middle" font-size="11" font-weight="900" fill="#2a1f66" font-family="sans-serif">4</text>'),
  domino: gs('<g transform="rotate(-14 24 24)"><rect x="14" y="4" width="20" height="40" rx="4" fill="#fff" stroke="#2a1f66" stroke-width="2"/><path d="M16 24h16" stroke="#2a1f66" stroke-width="2"/><circle cx="19" cy="10" r="2" fill="#2a1f66"/><circle cx="24" cy="14" r="2" fill="#2a1f66"/><circle cx="29" cy="18" r="2" fill="#2a1f66"/><circle cx="19" cy="30" r="2" fill="#2a1f66"/><circle cx="29" cy="30" r="2" fill="#2a1f66"/><circle cx="19" cy="38" r="2" fill="#2a1f66"/><circle cx="29" cy="38" r="2" fill="#2a1f66"/></g>'),
  words: gs('<rect x="7" y="9" width="20" height="20" rx="5" fill="#fff" opacity=".95"/><text x="17" y="25" text-anchor="middle" font-size="15" font-weight="900" fill="#b97a00" font-family="Cairo,sans-serif">ح</text><rect x="21" y="21" width="20" height="20" rx="5" fill="#fff6d6" stroke="#b97a00" stroke-width="2"/><path d="M26 31h10M26 35h6" stroke="#b97a00" stroke-width="2.4" stroke-linecap="round"/><path d="M36 8l2 4 4 1-3 3 1 4-4-2-4 2 1-4-3-3 4-1z" fill="#fff"/>'),
  anp: gs('<rect x="10" y="6" width="28" height="36" rx="5" fill="#fff"/><path d="M15 15h13M15 22h18M15 29h10M15 36h15" stroke="#2c8f4a" stroke-width="2.6" stroke-linecap="round"/><path d="M33 26l8-8 3 3-8 8-4 1z" fill="#1f6b37"/>'),
  quiz: gs('<path d="M27 4L12 27h10l-3 17 17-24H26z" fill="#fff"/><circle cx="38" cy="10" r="6" fill="#fff" opacity=".9"/><text x="38" y="13.5" text-anchor="middle" font-size="10" font-weight="900" fill="#1185b0" font-family="sans-serif">?</text>'),
  buzz: gs('<rect x="8" y="30" width="32" height="10" rx="4" fill="#fff" opacity=".9"/><path d="M12 30a12 12 0 0 1 24 0z" fill="#ff5a6e" stroke="#fff" stroke-width="2"/><ellipse cx="19" cy="22" rx="3" ry="2" fill="#fff" opacity=".6"/><path d="M8 12l4 4M40 12l-4 4M24 4v5" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>'),
  secret: gs('<rect x="5" y="13" width="9" height="9" rx="2" fill="#2f9e5a"/><rect x="15" y="13" width="9" height="9" rx="2" fill="#c99a1c"/><rect x="25" y="13" width="9" height="9" rx="2" fill="#fff" opacity=".5"/><rect x="35" y="13" width="9" height="9" rx="2" fill="#2f9e5a"/><rect x="5" y="25" width="9" height="9" rx="2" fill="#fff"/><rect x="15" y="25" width="9" height="9" rx="2" fill="#fff"/><rect x="25" y="25" width="9" height="9" rx="2" fill="#fff"/><rect x="35" y="25" width="9" height="9" rx="2" fill="#fff"/><circle cx="24" cy="42" r="3" fill="#fff"/><path d="M24 39v-3" stroke="#fff" stroke-width="2.4"/>'),
  xo: gs('<path d="M17 6v36M31 6v36M6 17h36M6 31h36" stroke="#fff" stroke-width="2.6" stroke-linecap="round" opacity=".55"/><path d="M8 8l7 7M15 8l-7 7" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/><circle cx="24" cy="24" r="4.2" stroke="#fff" stroke-width="3.2" fill="none"/><path d="M33 33l7 7M40 33l-7 7" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/>'),
  shayeb: gs('<rect x="6" y="12" width="17" height="25" rx="3" fill="#fff" opacity=".5" transform="rotate(-16 14 25)"/><rect x="25" y="12" width="17" height="25" rx="3" fill="#fff" opacity=".5" transform="rotate(16 34 25)"/><rect x="15" y="8" width="18" height="28" rx="3" fill="#fff"/><path d="M24 13c-3 3.4-6 5.4-6 8a3 3 0 0 0 5 2.2L22 27h4l-1-3.8a3 3 0 0 0 5-2.2c0-2.6-3-4.6-6-8z" fill="#2a1840"/><path d="M14 40c3-2.4 6.4-3.4 10-3.4S31 37.6 34 40" stroke="#fff" stroke-width="2.6" stroke-linecap="round" fill="none"/>'),
};

// what the screens use: each icon is a box that shows the 3D render (icon3d.js) and keeps the flat SVG as fallback
const box = (cls, attr) => (svg, k) => `<span class="${cls}" ${attr}="${k}">${svg}</span>`;
const wrap = (src, f) => Object.fromEntries(Object.entries(src).map(([k, v]) => [k, f(v, k)]));
export const I = wrap(RAW_I, box('svi i3d', 'data-ic'));
export const GAME_ART = wrap(RAW_GA, box('ga3d', 'data-ga'));
