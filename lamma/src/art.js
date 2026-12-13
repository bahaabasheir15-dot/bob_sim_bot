// Drawn art (SVG): room themes, profile card covers, wall hangings and Ludo piece emblems.
// Everything is drawn here in code, so the app ships no pictures and every scene is our own.

let uid = 0;
const id = (k) => k + (++uid);
// a seeded random so a scene looks the same every time
const rng = (seed) => { let x = seed; return () => (x = (x * 9301 + 49297) % 233280) / 233280; };
const stars = (n, seed, h = 360, cls = 'tw') => { const r = rng(seed); let o = ''; for (let i = 0; i < n; i++) o += `<circle class="${cls}" style="animation-delay:${(r() * 3).toFixed(2)}s" cx="${(r() * 360).toFixed(1)}" cy="${(r() * h).toFixed(1)}" r="${(0.5 + r() * 1.3).toFixed(2)}" fill="#fff"/>`; return o; };
const ridge = (y, amp, seed, fill, step = 40) => { const r = rng(seed); let d = `M0 640 L0 ${y}`; for (let x = 0; x <= 360; x += step) d += ` L${x} ${(y - r() * amp).toFixed(1)}`; return `<path d="${d} L360 640Z" fill="${fill}"/>`; };
const grad = (gid, stops, x2 = 0, y2 = 1) => `<linearGradient id="${gid}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`;

const SCENES = {
  '': () => { const g = id('g'); return `<defs>${grad(g, [[0, '#2a1d6e'], [1, '#120b30']])}</defs><rect width="360" height="640" fill="url(#${g})"/>${stars(40, 3, 640)}`; },
  sunset: () => { const s = id('s'), w = id('w'); return `<defs>${grad(s, [[0, '#3b1c5a'], [0.45, '#e2603b'], [0.62, '#ffb35c']])}${grad(w, [[0, '#ff9a4d'], [1, '#2b1240']])}</defs>
    <rect width="360" height="640" fill="url(#${s})"/><circle cx="180" cy="370" r="48" fill="#ffe0a0" opacity=".95"/>
    ${ridge(390, 60, 7, '#5b2a3f', 30)}${ridge(420, 40, 11, '#3a1830', 45)}<rect y="420" width="360" height="220" fill="url(#${w})"/>
    ${[0, 1, 2, 3, 4, 5].map((i) => `<rect class="shim" style="animation-delay:${i * 0.3}s" x="${150 - i * 6}" y="${432 + i * 16}" width="${60 + i * 12}" height="3" rx="1.5" fill="#ffe0a0" opacity=".55"/>`).join('')}
    <path d="M40 640 C 60 560 70 520 52 470 M52 470 c-20 -10 -30 -4 -36 6 M52 470 c14 -16 30 -14 38 -6" stroke="#1d0b1c" stroke-width="5" fill="none"/>
    <g fill="#1d0b1c"><circle cx="212" cy="500" r="7"/><rect x="205" y="507" width="14" height="40" rx="6"/><circle cx="232" cy="502" r="6.5"/><path d="M225 509h14l4 38h-22z"/></g>`; },
  peaks: () => { const s = id('s'); return `<defs>${grad(s, [[0, '#0b1026'], [1, '#2a3a6e']])}</defs><rect width="360" height="640" fill="url(#${s})"/>${stars(70, 5, 300)}
    <circle cx="280" cy="90" r="22" fill="#f4f1ff"/><circle cx="290" cy="84" r="20" fill="#0f1530"/>
    <path d="M-20 420 L90 210 L150 300 L210 170 L300 330 L380 250 L380 640 L-20 640Z" fill="#3c4f86"/>
    <path d="M90 210 L112 252 L98 246 L84 262 L70 248Z M210 170 L240 226 L222 216 L206 236 L190 214Z" fill="#eef4ff"/>
    ${ridge(470, 70, 13, '#1f2a4f', 36)}<rect y="520" width="360" height="120" fill="#0d1328"/>
    <g transform="translate(120 520)"><rect x="-38" y="-10" width="76" height="22" rx="8" fill="#b3122e"/><rect x="-26" y="-24" width="50" height="16" rx="6" fill="#d22a45"/><rect x="-20" y="-21" width="16" height="11" rx="3" fill="#7fd0ff" opacity=".7"/><rect x="2" y="-21" width="16" height="11" rx="3" fill="#7fd0ff" opacity=".7"/>
      <circle cx="-22" cy="12" r="7" fill="#111"/><circle cx="22" cy="12" r="7" fill="#111"/><circle class="glow" cx="36" cy="-2" r="3" fill="#ffe9a0"/><path d="M38 -2 L120 -20 L120 18Z" fill="#ffe9a0" opacity=".12"/></g>`; },
  camp: () => { const s = id('s'), f = id('f'); return `<defs>${grad(s, [[0, '#0a1440'], [0.6, '#2a4a8e'], [1, '#d38a4a']])}<radialGradient id="${f}"><stop offset="0" stop-color="#ffd36b" stop-opacity=".7"/><stop offset="1" stop-color="#ff7a2a" stop-opacity="0"/></radialGradient></defs>
    <rect width="360" height="640" fill="url(#${s})"/>${stars(60, 9, 300)}<circle cx="300" cy="80" r="26" fill="#fff6dc"/>
    <g fill="#e9eefb" opacity=".85"><ellipse cx="90" cy="250" rx="80" ry="26"/><ellipse cx="150" cy="236" rx="60" ry="30"/><ellipse cx="270" cy="270" rx="90" ry="24"/></g>
    ${ridge(420, 60, 17, '#3a3550', 45)}<rect y="440" width="360" height="200" fill="#2c2233"/>
    <g fill="#c88a3a"><path d="M40 470 L70 420 L100 470Z"/><path d="M270 465 L300 412 L330 465Z"/><path d="M200 480 L222 445 L244 480Z"/></g>
    <circle cx="180" cy="560" r="90" fill="url(#${f})"/><g class="flick"><path d="M180 470 C 150 520 160 545 180 560 C 200 545 212 520 180 470Z" fill="#ff8a2a"/><path d="M180 505 C 168 535 172 548 180 556 C 190 548 194 532 180 505Z" fill="#ffe07a"/></g>
    <path d="M140 572 L220 556 M140 556 L220 572" stroke="#5a3214" stroke-width="9" stroke-linecap="round"/>`; },
  falls: () => { const s = id('s'), w = id('w'); return `<defs>${grad(s, [[0, '#a6e3ff'], [1, '#e9f8ff']])}${grad(w, [[0, '#e9fbff'], [1, '#9fdcf3']], 0, 1)}</defs>
    <rect width="360" height="640" fill="url(#${s})"/><path d="M0 0 H130 C 120 120 118 250 135 640 H0Z" fill="#2f6b3a"/><path d="M360 0 H232 C 244 120 246 260 226 640 H360Z" fill="#285e33"/>
    <path d="M0 80 C 40 60 90 90 130 70 L130 0 H0Z" fill="#3f8a45"/><path d="M232 60 C 270 40 320 70 360 50 V0 H232Z" fill="#3a7d41"/>
    <rect x="128" y="40" width="106" height="430" fill="url(#${w})"/>
    ${[0, 1, 2, 3, 4, 5, 6].map((i) => `<rect class="fall" style="animation-delay:${i * 0.25}s" x="${134 + i * 14}" y="40" width="4" height="120" rx="2" fill="#fff" opacity=".6"/>`).join('')}
    <ellipse cx="181" cy="480" rx="110" ry="30" fill="#fff" opacity=".8"/><rect y="490" width="360" height="150" fill="#5bb8d6"/>
    ${[0, 1, 2].map((i) => `<ellipse class="mist" style="animation-delay:${i}s" cx="${150 + i * 30}" cy="470" rx="70" ry="22" fill="#fff" opacity=".5"/>`).join('')}
    <g fill="#1f4f2a"><circle cx="40" cy="520" r="40"/><circle cx="330" cy="530" r="44"/></g>`; },
  galaxy: () => { const s = id('s'); return `<defs><radialGradient id="${s}" cx=".5" cy=".45"><stop offset="0" stop-color="#5a3fd0"/><stop offset=".6" stop-color="#1b0f4a"/><stop offset="1" stop-color="#070418"/></radialGradient></defs>
    <rect width="360" height="640" fill="url(#${s})"/>${stars(120, 21, 640)}
    <g class="spinslow" style="transform-origin:180px 300px"><path d="M180 300 C 260 220 320 320 240 380 C 160 440 80 360 140 280 C 190 210 300 240 300 320" stroke="#c08bff" stroke-width="18" fill="none" opacity=".45" stroke-linecap="round"/>
    <path d="M180 300 C 120 360 60 280 120 230 C 180 180 260 250 220 320" stroke="#7fe0ff" stroke-width="10" fill="none" opacity=".6" stroke-linecap="round"/></g>
    <circle cx="180" cy="300" r="14" fill="#fff"/><circle cx="180" cy="300" r="40" fill="#fff" opacity=".12"/>
    <ellipse cx="180" cy="590" rx="140" ry="22" fill="#7fe0ff" opacity=".18"/>`; },
  sakura: () => { const s = id('s'); const r = rng(31); let petals = ''; for (let i = 0; i < 26; i++) petals += `<circle class="petal" style="animation-delay:${(r() * 6).toFixed(1)}s" cx="${(r() * 360).toFixed(0)}" cy="${(r() * 300).toFixed(0)}" r="${(3 + r() * 3).toFixed(1)}" fill="#ffc2d6"/>`;
    return `<defs>${grad(s, [[0, '#120c2e'], [1, '#3a2456']])}</defs><rect width="360" height="640" fill="url(#${s})"/>
    <g fill="#24183f">${[0, 1, 2, 3, 4].map((i) => `<rect x="${200 + i * 34}" y="${120 + (i % 2) * 60}" width="28" height="${400 - (i % 2) * 60}"/>`).join('')}</g>
    <g fill="#ffd27a" opacity=".6">${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<rect x="${206 + (i % 4) * 34}" y="${160 + Math.floor(i / 4) * 60}" width="5" height="7"/>`).join('')}</g>
    <path d="M0 640 L120 380 L180 380 L360 640Z" fill="#2a2238"/><path d="M100 640 L150 380 L160 380 L190 640Z" fill="#3a2f4a"/>
    <path d="M30 640 C 40 500 60 380 30 240" stroke="#3a2030" stroke-width="12" fill="none"/>
    <g fill="#ff9fc0"><circle cx="40" cy="220" r="70"/><circle cx="110" cy="180" r="60"/><circle cx="0" cy="140" r="60"/><circle cx="160" cy="120" r="44"/></g>
    <g fill="#ffd3e3"><circle cx="70" cy="200" r="30"/><circle cx="130" cy="160" r="22"/></g>
    ${[0, 1, 2, 3, 4, 5].map((i) => `<circle class="tw" style="animation-delay:${i * 0.4}s" cx="${40 + i * 26}" cy="${300 + (i % 2) * 10}" r="2.2" fill="#ffe08a"/>`).join('')}${petals}`; },
  mooncat: () => { const s = id('s'); return `<defs>${grad(s, [[0, '#06103a'], [1, '#1d3c7a']])}</defs><rect width="360" height="640" fill="url(#${s})"/>${stars(90, 41, 420)}
    <circle cx="180" cy="220" r="96" fill="#eef3ff"/><circle cx="150" cy="200" r="12" fill="#d6defa"/><circle cx="210" cy="250" r="18" fill="#d6defa"/><circle cx="200" cy="180" r="7" fill="#d6defa"/>
    <circle cx="180" cy="220" r="140" fill="#eef3ff" opacity=".06"/>
    ${ridge(520, 30, 43, '#0a1430', 30)}
    <g fill="#050a1c"><ellipse cx="180" cy="520" rx="34" ry="44"/><circle cx="180" cy="462" r="26"/><path d="M160 448 L162 420 L176 442Z M200 448 L198 420 L184 442Z"/><path d="M210 548 C 250 548 250 500 232 490" stroke="#050a1c" stroke-width="9" fill="none" stroke-linecap="round"/></g>
    <circle class="tw" cx="171" cy="462" r="3" fill="#7fe0ff"/><circle class="tw" cx="189" cy="462" r="3" fill="#7fe0ff"/>`; },
  lagoon: () => { const s = id('s'); const r = rng(51); let st = ''; for (let i = 0; i < 18; i++) st += `<ellipse cx="${(r() * 360).toFixed(0)}" cy="${(380 + r() * 250).toFixed(0)}" rx="${(14 + r() * 26).toFixed(0)}" ry="${(8 + r() * 12).toFixed(0)}" fill="${['#8a7a6a', '#a39282', '#6f6458'][i % 3]}" opacity=".9"/>`;
    return `<defs>${grad(s, [[0, '#3fd4d0'], [1, '#0d6f8a']])}</defs><rect width="360" height="640" fill="url(#${s})"/>${st}
    ${[0, 1, 2, 3, 4].map((i) => `<ellipse class="ripple" style="animation-delay:${i * 0.8}s" cx="220" cy="300" rx="30" ry="10" fill="none" stroke="#fff" stroke-width="2" opacity=".5"/>`).join('')}
    <g transform="translate(220 300) rotate(-20)"><path d="M-46 0 C -30 12 30 12 46 0 C 30 -6 -30 -6 -46 0Z" fill="#ffc83d"/><rect x="-10" y="-5" width="20" height="5" rx="2" fill="#c0392b"/></g>
    <rect width="360" height="640" fill="#fff" opacity=".06" class="shim"/>`; },
  neon: () => { const s = id('s'); const r = rng(61); let b = '', w = ''; for (let i = 0; i < 9; i++) { const x = i * 42 - 8, h = 180 + r() * 260; b += `<rect x="${x}" y="${560 - h}" width="38" height="${h}" fill="#140b2e"/>`; for (let k = 0; k < 6; k++) w += `<rect class="tw" style="animation-delay:${(r() * 3).toFixed(1)}s" x="${x + 6 + (k % 3) * 10}" y="${580 - h + Math.floor(k / 3) * 30}" width="5" height="12" fill="${['#ff3df0', '#3dfff0', '#ffd23d'][k % 3]}" opacity=".8"/>`; }
    return `<defs>${grad(s, [[0, '#09031c'], [1, '#3a0f5a']])}</defs><rect width="360" height="640" fill="url(#${s})"/>${b}${w}
    <rect x="40" y="200" width="120" height="34" rx="8" fill="none" stroke="#ff3df0" stroke-width="3" class="glow"/><rect x="210" y="260" width="110" height="28" rx="8" fill="none" stroke="#3dfff0" stroke-width="3" class="glow"/>
    <rect y="560" width="360" height="80" fill="#0a0518"/><path d="M0 600 H360" stroke="#ff3df0" stroke-width="2" opacity=".5"/>
    <g transform="translate(180 600)"><path d="M-60 0 C -50 -20 -30 -24 0 -24 C 30 -24 46 -16 60 0Z" fill="#ffc83d"/><circle cx="-36" cy="2" r="9" fill="#111"/><circle cx="36" cy="2" r="9" fill="#111"/></g>`; },
  palace: () => { const s = id('s'); return `<defs>${grad(s, [[0, '#1a0f4a'], [0.6, '#6a3fa0'], [1, '#e7b071']])}</defs><rect width="360" height="640" fill="url(#${s})"/>${stars(50, 71, 220)}
    <g fill="#f3e0b5"><rect x="70" y="250" width="220" height="250"/><rect x="40" y="200" width="44" height="300"/><rect x="276" y="200" width="44" height="300"/>
      <path d="M100 250 C 100 160 260 160 260 250Z"/><circle cx="180" cy="160" r="10"/><path d="M40 200 L62 150 L84 200Z M276 200 L298 150 L320 200Z"/></g>
    <g fill="#ffd36b">${[0, 1, 2, 3, 4].map((i) => `<path d="M${96 + i * 36} 420 v-60 c0 -20 24 -20 24 0 v60z" class="tw" style="animation-delay:${i * 0.3}s"/>`).join('')}</g>
    <rect y="500" width="360" height="140" fill="#5a3a7a"/><ellipse cx="180" cy="560" rx="90" ry="22" fill="#7fd0ff" opacity=".7"/><rect x="172" y="500" width="16" height="60" fill="#f3e0b5"/>
    ${[0, 1, 2].map((i) => `<path class="spray" style="animation-delay:${i * 0.4}s" d="M180 500 C ${150 + i * 30} 460 ${150 + i * 30} 470 ${140 + i * 40} 540" stroke="#bfeaff" stroke-width="3" fill="none"/>`).join('')}`; },
  desert: () => { const s = id('s'); return `<defs>${grad(s, [[0, '#3a1a3a'], [0.5, '#c0503a'], [0.75, '#ffb35c']])}</defs><rect width="360" height="640" fill="url(#${s})"/><circle cx="250" cy="330" r="50" fill="#ffe2a0"/>
    <path d="M0 420 C 80 380 160 430 220 400 C 280 370 330 400 360 390 V640 H0Z" fill="#8a3a2a"/><path d="M0 470 C 90 440 200 480 360 450 V640 H0Z" fill="#5a2418"/>
    <g fill="#1a0a0a" transform="translate(120 440)"><path d="M0 0 C 10 -30 40 -40 70 -36 L80 -60 L92 -58 L88 -30 C 96 -20 96 0 90 10 L86 50 L78 50 L78 14 L20 14 L18 50 L10 50 L8 12 C -4 10 -6 4 0 0Z"/><path d="M80 -60 C 70 -70 60 -66 56 -58" stroke="#1a0a0a" stroke-width="6" fill="none"/></g>`; },
  royal: () => { const s = id('s'); return `<defs><radialGradient id="${s}" cx=".5" cy=".35"><stop offset="0" stop-color="#5a3a10"/><stop offset=".7" stop-color="#1a1005"/><stop offset="1" stop-color="#000"/></radialGradient></defs>
    <rect width="360" height="640" fill="url(#${s})"/>${stars(60, 81, 640, 'tw gold')}
    <g stroke="#ffd36b" stroke-width="2" fill="none" opacity=".6"><circle cx="180" cy="240" r="110"/><circle cx="180" cy="240" r="90"/>${[...Array(12)].map((_, i) => `<path d="M180 240 L${180 + 110 * Math.cos(i * Math.PI / 6)} ${240 + 110 * Math.sin(i * Math.PI / 6)}"/>`).join('')}</g>
    <path d="M120 270 L140 200 L165 240 L180 180 L195 240 L220 200 L240 270Z" fill="#ffd36b"/><rect x="120" y="270" width="120" height="18" rx="4" fill="#e8a419"/>
    <circle cx="180" cy="230" r="7" fill="#ff5a6e"/><circle cx="145" cy="235" r="5" fill="#4fb8ff"/><circle cx="215" cy="235" r="5" fill="#4ee07a"/>`; },
};
// a full scene (room background)
export function scene(k) { const f = SCENES[k] || SCENES['']; return `<svg class="scene" viewBox="0 0 360 640" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${f()}</svg>`; }

// profile card covers: a wide banner
const COVERS = {
  match: () => `<rect width="360" height="120" fill="#2e7d32"/>${[0, 1, 2, 3, 4, 5].map((i) => `<rect x="${i * 60}" width="30" height="120" fill="#fff" opacity=".06"/>`).join('')}<circle cx="180" cy="60" r="34" stroke="#fff" stroke-width="3" fill="none" opacity=".7"/><path d="M180 0 V120" stroke="#fff" stroke-width="3" opacity=".7"/><text x="300" y="80" font-size="44" class="bounce">⚽</text><path d="M0 18 H70 V102 H0" stroke="#fff" stroke-width="3" fill="none" opacity=".7"/>`,
  blue: () => { const g = id('g'); return `<defs>${grad(g, [[0, '#0a1a4a'], [1, '#1f5fbf']], 1, 0)}</defs><rect width="360" height="120" fill="url(#${g})"/>${[0, 1, 2, 3].map((i) => `<path class="shim" style="animation-delay:${i * 0.5}s" d="M${-40 + i * 100} 120 L${40 + i * 100} 0 L${70 + i * 100} 0 L${-10 + i * 100} 120Z" fill="#7fd0ff" opacity=".18"/>`).join('')}${stars(20, 4, 120)}`; },
  luck: () => { const g = id('g'); return `<defs>${grad(g, [[0, '#2a1a6a'], [1, '#6a3fd0']], 1, 0)}</defs><rect width="360" height="120" fill="url(#${g})"/>${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<text class="petal" style="animation-delay:${i * 0.6}s" x="${20 + i * 44}" y="${30 + (i % 3) * 30}" font-size="18">${['🍀', '⭐', '🎉', '✨'][i % 4]}</text>`).join('')}`; },
  lemon: () => `<rect width="360" height="120" fill="#c6f26a"/>${[0, 1, 2, 3, 4, 5].map((i) => `<g transform="translate(${30 + i * 60} ${40 + (i % 2) * 40})"><circle r="20" fill="#7ac943"/><circle r="15" fill="#e9ff9a"/><path d="M0 -15 V15 M-15 0 H15 M-10 -10 L10 10 M10 -10 L-10 10" stroke="#7ac943" stroke-width="2"/></g>`).join('')}`,
  waves: () => { const g = id('g'); return `<defs>${grad(g, [[0, '#0d4a7a'], [1, '#3fc4e0']])}</defs><rect width="360" height="120" fill="url(#${g})"/>${[0, 1, 2].map((i) => `<path class="wave" style="animation-delay:${i * 0.7}s" d="M-40 ${60 + i * 18} C 20 ${40 + i * 18} 60 ${80 + i * 18} 120 ${60 + i * 18} S 220 ${40 + i * 18} 280 ${60 + i * 18} S 380 ${80 + i * 18} 420 ${60 + i * 18}" stroke="#fff" stroke-width="3" fill="none" opacity=".45"/>`).join('')}`; },
  dragon: () => { const g = id('g'); return `<defs>${grad(g, [[0, '#0a2a5a'], [1, '#5ab4ff']], 1, 0)}</defs><rect width="360" height="120" fill="url(#${g})"/>${stars(16, 8, 120)}
    <path class="wave" d="M20 90 C 60 40 100 110 150 60 C 190 20 230 100 280 50 C 300 30 320 30 340 40" stroke="#dff4ff" stroke-width="10" fill="none" stroke-linecap="round"/><path d="M330 36 L352 30 L344 46Z M330 36 l-4 -14 l10 8z" fill="#dff4ff"/><circle cx="338" cy="38" r="2" fill="#0a2a5a"/>
    ${[0, 1, 2, 3, 4, 5].map((i) => `<path d="M${60 + i * 46} ${70 - (i % 2) * 20} l6 -12 l6 12z" fill="#9fdcff"/>`).join('')}`; },
  dragonx: () => COVERS.dragon() + `<rect width="360" height="120" fill="none" stroke="#ffd36b" stroke-width="6"/>${stars(30, 12, 120, 'tw gold')}`,
  vip: () => { const g = id('g'); return `<defs>${grad(g, [[0, '#1a1205'], [0.5, '#4a3510'], [1, '#1a1205']], 1, 0)}</defs><rect width="360" height="120" fill="url(#${g})"/><text x="180" y="78" font-size="46" text-anchor="middle" fill="#ffd36b" font-weight="900" class="glow">VIP</text>${stars(24, 15, 120, 'tw gold')}`; },
};
export function cover(k) { const f = COVERS[k]; return f ? `<svg class="cover" viewBox="0 0 360 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${f()}</svg>` : ''; }

// wall hangings: a strip at the top of a room
const HANG = {
  lanterns: () => `<path d="M0 6 Q 180 40 360 6" stroke="#c9a36a" stroke-width="2" fill="none"/>${[40, 110, 180, 250, 320].map((x, i) => { const y = 6 + 34 * (1 - ((x - 180) / 180) ** 2) * 0.95; return `<g class="swing" style="transform-origin:${x}px ${y}px;animation-delay:${i * 0.3}s"><path d="M${x} ${y} v8" stroke="#c9a36a" stroke-width="2"/><path d="M${x - 9} ${y + 12} h18 l-3 22 h-12z" fill="${['#ff5a6e', '#ffc83d', '#4ee07a', '#4fb8ff', '#c08bff'][i]}"/><rect x="${x - 10}" y="${y + 8}" width="20" height="5" rx="2" fill="#e8a419"/><rect x="${x - 7}" y="${y + 33}" width="14" height="4" rx="2" fill="#e8a419"/><circle class="tw" cx="${x}" cy="${y + 22}" r="4" fill="#fff6c0"/></g>`; }).join('')}`,
  lights: () => `<path d="M0 8 Q 90 34 180 8 T 360 8" stroke="#2a2a2a" stroke-width="2" fill="none"/>${[...Array(14)].map((_, i) => { const x = 12 + i * 26, y = 8 + 22 * Math.abs(Math.sin(((x % 180) / 180) * Math.PI)); return `<ellipse class="blink" style="animation-delay:${(i % 4) * 0.35}s" cx="${x}" cy="${y + 8}" rx="5" ry="7" fill="${['#ff5a6e', '#ffd23d', '#3dfff0', '#4ee07a'][i % 4]}"/>`; }).join('')}`,
  moon: () => `<path d="M60 0 v26 M300 0 v40 M180 0 v18 M120 0 v34 M240 0 v30" stroke="#d6c08a" stroke-width="1.5"/><g class="swing" style="transform-origin:180px 0"><path d="M195 30 a18 18 0 1 1 -10 -28 a14 14 0 1 0 10 28z" fill="#ffd36b"/></g>${[[60, 30], [300, 44], [120, 38], [240, 34]].map(([x, y], i) => `<text class="tw" style="animation-delay:${i * 0.4}s" x="${x}" y="${y + 12}" font-size="16" text-anchor="middle" fill="#ffd36b">★</text>`).join('')}`,
  balloons: () => [...Array(9)].map((_, i) => { const x = 20 + i * 40, y = 12 + (i % 3) * 8; return `<g class="bob" style="animation-delay:${i * 0.3}s"><path d="M${x} ${y + 26} q 4 10 -2 22" stroke="#fff" stroke-width="1" fill="none" opacity=".6"/><ellipse cx="${x}" cy="${y + 10}" rx="12" ry="15" fill="${['#ff5a6e', '#ffd23d', '#4fb8ff', '#c08bff', '#4ee07a'][i % 5]}"/><ellipse cx="${x - 4}" cy="${y + 4}" rx="3" ry="5" fill="#fff" opacity=".5"/></g>`; }).join(''),
  flowers: () => `<path d="M0 4 Q 180 30 360 4" stroke="#4a8a3a" stroke-width="4" fill="none"/>${[...Array(12)].map((_, i) => { const x = 15 + i * 30, y = 4 + 26 * (1 - ((x - 180) / 180) ** 2) * 0.9; return `<g class="swing" style="transform-origin:${x}px ${y}px;animation-delay:${i * 0.2}s"><path d="M${x} ${y} v${10 + (i % 3) * 8}" stroke="#4a8a3a" stroke-width="2"/><text x="${x}" y="${y + 22 + (i % 3) * 8}" font-size="15" text-anchor="middle">${['🌸', '🌺', '🌼', '🌷'][i % 4]}</text></g>`; }).join('')}`,
  flags: () => `<path d="M0 6 Q 180 34 360 6" stroke="#ddd" stroke-width="1.5" fill="none"/>${[...Array(13)].map((_, i) => { const x = 14 + i * 27, y = 6 + 28 * (1 - ((x - 180) / 180) ** 2) * 0.92; return `<path class="swing" style="transform-origin:${x}px ${y}px;animation-delay:${i * 0.15}s" d="M${x - 10} ${y} h20 l-10 18z" fill="${['#ff5a6e', '#ffd23d', '#4fb8ff', '#4ee07a', '#c08bff'][i % 5]}"/>`; }).join('')}`,
  crystal: () => [...Array(11)].map((_, i) => { const x = 18 + i * 32, l = 14 + ((i * 7) % 5) * 7; return `<g class="swing" style="transform-origin:${x}px 0;animation-delay:${i * 0.25}s"><path d="M${x} 0 v${l}" stroke="#cfe8ff" stroke-width="1"/><path d="M${x} ${l} l7 8 l-7 14 l-7 -14z" fill="#bfeaff" opacity=".9"/><path class="tw" d="M${x} ${l} l3 8 l-3 14z" fill="#fff"/></g>`; }).join(''),
};
export function hang(k) { const f = HANG[k]; return f ? `<svg class="hang" viewBox="0 0 360 64" preserveAspectRatio="xMidYMin meet" aria-hidden="true">${f()}</svg>` : ''; }

// Ludo piece emblem (drawn inside a token of radius ~.4)
export const TOK_MARK = {
  star: '<path d="M0 -.24 L.07 -.08 L.24 -.07 L.11 .04 L.15 .22 L0 .12 L-.15 .22 L-.11 .04 L-.24 -.07 L-.07 -.08Z" fill="#fff"/>',
  heart: '<path d="M0 .2 C -.3 0 -.24 -.24 -.1 -.2 C -.04 -.18 0 -.12 0 -.1 C 0 -.12 .04 -.18 .1 -.2 C .24 -.24 .3 0 0 .2Z" fill="#fff"/>',
  crown: '<path d="M-.2 .12 L-.22 -.14 L-.1 -.02 L0 -.2 L.1 -.02 L.22 -.14 L.2 .12Z" fill="#ffd36b" stroke="#7a4a00" stroke-width=".03"/>',
  gem: '<path d="M-.18 -.06 L-.08 -.18 L.08 -.18 L.18 -.06 L0 .2Z" fill="#bfeaff" stroke="#fff" stroke-width=".03"/>',
  flame: '<path d="M0 -.24 C -.18 -.02 -.16 .2 0 .2 C .16 .2 .18 -.02 0 -.24Z" fill="#ffd23d"/><path d="M0 -.04 C -.08 .06 -.06 .16 0 .16 C .06 .16 .08 .06 0 -.04Z" fill="#ff5a1e"/>',
  ball: '<circle r=".2" fill="#fff"/><path d="M0 -.08 L.08 -.02 L.05 .07 L-.05 .07 L-.08 -.02Z" fill="#222"/>',
  moon: '<path d="M.08 -.2 a.2 .2 0 1 0 .12 .3 a.16 .16 0 1 1 -.12 -.3z" fill="#ffd36b"/>',
};
