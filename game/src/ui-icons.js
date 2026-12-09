// Line icons for the buttons (24x24, drawn here). A button gets one with data-ic="name":
// CSS draws it as a ::before mask in the button's text colour, so changing the button text keeps the icon.
const S = (body, extra = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000" ${extra.includes('stroke-width') ? '' : 'stroke-width="2.3" '}stroke-linecap="round" stroke-linejoin="round" ${extra}>${body}</svg>`;

function gear() {
  // 8 teeth around a ring
  let d = '';
  for (let i = 0; i < 16; i++) {
    const a0 = (i / 16) * Math.PI * 2, a1 = ((i + 1) / 16) * Math.PI * 2, r = i % 2 ? 7.2 : 9.6;
    const p = (a, rr) => (12 + Math.cos(a) * rr).toFixed(2) + ' ' + (12 + Math.sin(a) * rr).toFixed(2);
    d += (i ? 'L' : 'M') + p(a0, r) + 'L' + p(a1, r);
  }
  return S(`<path d="${d}Z"/><circle cx="12" cy="12" r="3"/>`);
}

export const ICONS = {
  play: S('<path d="M7 4.5v15l12.5-7.5z" fill="#000"/>'),
  pause: S('<rect x="6" y="4.5" width="4" height="15" rx="1.2" fill="#000" stroke="none"/><rect x="14" y="4.5" width="4" height="15" rx="1.2" fill="#000" stroke="none"/>'),
  close: S('<path d="M6 6l12 12M18 6L6 18"/>', 'stroke-width="3"'),
  back: S('<path d="M14 5l7 7-7 7M21 12H4"/>'),
  user: S('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.5 3.6-7 8-7s8 2.5 8 7"/>'),
  users: S('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.8 2.9-6 6.5-6s6.5 2.2 6.5 6"/><path d="M15.5 4.8a3.4 3.4 0 0 1 0 6.4M18 14.4c2.2.7 3.5 2.6 3.5 5.6"/>'),
  clip: S('<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2.8h6V4M8.5 12.5l2.2 2.2 4.8-4.8M8.5 17.5h7"/>'),
  bag: S('<path d="M4.5 8h15l-1.2 13H5.7z"/><path d="M9 10V6.5a3 3 0 0 1 6 0V10"/>'),
  trophy: S('<path d="M7 3.5h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H3.5c0 3 1.5 4.5 3.8 4.8M17 6h3.5c0 3-1.5 4.5-3.8 4.8M12 13.5V17M8 21h8M9.5 17h5l.5 4h-6z"/>'),
  help: S('<circle cx="12" cy="12" r="9.5"/><path d="M9.2 9.3a2.9 2.9 0 0 1 5.6 1c0 2-2.8 2.4-2.8 4.2"/><circle cx="12" cy="17.6" r=".6" fill="#000"/>'),
  gear: gear(),
  sound: S('<path d="M3.5 9h4l5-4.5v15l-5-4.5h-4z" fill="#000"/><path d="M16 8.5a5 5 0 0 1 0 7M18.8 5.8a9 9 0 0 1 0 12.4"/>'),
  home: S('<path d="M3.5 11L12 3.8l8.5 7.2M6 9.5V20h4.5v-5.5h3V20H18V9.5"/>'),
  cash: S('<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.8"/><path d="M6 9.5v5M18 9.5v5"/>'),
  trash: S('<path d="M4 6.5h16M9.5 6.5V4h5v2.5M6.5 6.5l1 14h9l1-14M10 10.5v6M14 10.5v6"/>'),
  move: S('<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/>'),
  run: S('<circle cx="15" cy="4.2" r="2.2" fill="#000" stroke="none"/><path d="M8.5 9.5l4-2.2 3 2.7 2.5 2.4 2.5-.6M12.5 7.3l-2 5.7 3.8 2.6-1.3 5.4M10.5 13l-2.2 3.6-4.3.4M5 9.8h3"/>'),
  mask: S('<path fill-rule="evenodd" fill="#000" stroke="none" d="M2.5 9.6C2.5 7.6 4 6.3 6.2 6.3h11.6c2.2 0 3.7 1.3 3.7 3.3v1.3c0 3-2 5.1-5 5.1-1.7 0-2.6-1.2-4.5-1.2s-2.8 1.2-4.5 1.2c-3 0-5-2.1-5-5.1zM5.6 10.2c.3 1.4 1.4 2.1 2.6 2.1s2-.8 2.2-2.1zM13.6 10.2c.2 1.3 1 2.1 2.2 2.1s2.3-.7 2.6-2.1z"/>'),
  aim: S('<circle cx="12" cy="12" r="8"/><path d="M12 1.8v5.2M12 17v5.2M1.8 12H7M17 12h5.2"/><circle cx="12" cy="12" r="1.2" fill="#000"/>'),
  reload: S('<path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20.5 3.5v5h-5"/>'),
  flame: S('<path fill="#000" stroke="none" d="M12.5 1.8c.8 4.3 6.5 6.6 6.5 12.6a7 7 0 0 1-14 0c0-3.4 2-5.6 3.4-6.8.1 2.1 1.1 3.5 2.4 3.9-.4-4.1.6-7.5 1.7-9.7z"/>'),
  up: S('<path d="M5 13.5l7-7 7 7M5 20l7-7 7 7"/>', 'stroke-width="2.8"'),
  down: S('<path d="M5 4l7 7 7-7M5 10.5l7 7 7-7"/>', 'stroke-width="2.8"'),
  left: S('<path d="M15.5 4.5L8 12l7.5 7.5"/>', 'stroke-width="3.4"'),
  right: S('<path d="M8.5 4.5L16 12l-7.5 7.5"/>', 'stroke-width="3.4"'),
  hand: S('<path d="M8 12.5V5.5a1.5 1.5 0 0 1 3 0v5.5M11 10.5V3.8a1.5 1.5 0 0 1 3 0v6.7M14 10.5V5a1.5 1.5 0 0 1 3 0v7.5M8 12.5L6.6 11a1.6 1.6 0 0 0-2.4 2.1L8 18.5c1.3 1.8 3 2.7 5.3 2.7 3.3 0 5.7-2.4 5.7-6V9a1.5 1.5 0 0 0-3 0"/>'),
  check: S('<path d="M4.5 12.5l5 5L19.5 7"/>', 'stroke-width="3"'),
  map: S('<path d="M3 6.2l6-2.4 6 2.4 6-2.4v14l-6 2.4-6-2.4-6 2.4z"/><path d="M9 3.8v14M15 6.2v14"/>'),
  car: S('<path d="M3.5 15.5v-3.5l2-5.2c.3-.8 1-1.3 1.9-1.3h9.2c.9 0 1.6.5 1.9 1.3l2 5.2v3.5z"/><path d="M3.5 12h17"/><circle cx="7.5" cy="16.5" r="1.8" fill="#000"/><circle cx="16.5" cy="16.5" r="1.8" fill="#000"/>'),
  plus: S('<path d="M12 5v14M5 12h14"/>', 'stroke-width="3"'),
  minus: S('<path d="M5 12h14"/>', 'stroke-width="3"'),
  scope: S('<circle cx="12" cy="12" r="6.5"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/><circle cx="12" cy="12" r="1.3" fill="#000"/>'),
  jump: S('<circle cx="12" cy="4.3" r="2.2" fill="#000" stroke="none"/><path d="M12 7.5v6.5M12 9.5l-4.5-2.5M12 9.5l4.5-2.5M12 14l-3.5 3 1 3.5M12 14l3.5 3-1 3.5"/><path d="M4 21.5h4M16 21.5h4" stroke-width="1.6"/>'),
  crouch: S('<circle cx="13" cy="5" r="2.2" fill="#000" stroke="none"/><path d="M12.5 8.5l-3 5 4 1.8-1.5 5.2M9.5 13.5l-3.5 2 .5 4.5M12.5 8.5l4 2.5 2.5-1"/>'),
  smile: S('<circle cx="12" cy="12" r="9"/><path d="M8 14.5a5 5 0 0 0 8 0"/><circle cx="9" cy="9.8" r="1.1" fill="#000" stroke="none"/><circle cx="15" cy="9.8" r="1.1" fill="#000" stroke="none"/>'),
  pass: S('<path d="M4 4h16v6.5a2 2 0 0 0 0 3V20H4v-6.5a2 2 0 0 0 0-3z"/><path d="M12 7.5l1.3 2.7 3 .4-2.2 2 .6 3-2.7-1.5-2.7 1.5.6-3-2.2-2 3-.4z" fill="#000" stroke-width="1.2"/>'),
  target: S('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1" fill="#000"/>'),
};

const url = (svg) => 'url("data:image/svg+xml;utf8,' + encodeURIComponent(svg) + '")';
export function installIcons() {
  const css = Object.entries(ICONS).map(([k, v]) => `[data-ic="${k}"]{--ic:${url(v)}}`).join('\n');
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
}
