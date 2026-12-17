// كرة قدم: each side has 6 discs. On your turn drag back from one of your discs and let go to shoot it
// (like a slingshot). The discs hit the ball; first to 3 goals wins. Before kick-off each player picks a team,
// a formation and (the host) the pitch. The host runs the physics; both phones replay the same shot from the
// same start, with only + - * / and sqrt, so the animation is the same on both.
// With 4 players it is 2 against 2: seats 0+2 play the bottom team, 1+3 the top team; team-mates take turns
// shooting (s.ts = the seat that shoots now). Team leaders (seats 0 and 1) pick the team and formation.
import { ring, setRing, esc } from './util.js';
import { t } from '../i18n.js';

const W = 100, H = 160, GW0 = 35, GW1 = 65, GD = 9, R = 4.4, RB = 2.6, POST = 1.3, MAXPASS = 30; // passes in a row: practically no limit
const VMAX = 4.2, FR_P = 0.972, FR_B = 0.979, E_W = 0.75, E_D = 0.9, STEPS = 720;
const TURN = 15000, SETUP = 30000, GOALP = 2600, TARGET = 3, MAXTURNS = 80;
export const TEAMS = [
  ['eg', '🇪🇬', '#d0102b'], ['sa', '🇸🇦', '#0b7a3b'], ['ma', '🇲🇦', '#c1272d'], ['dz', '🇩🇿', '#0d7a3e'], ['tn', '🇹🇳', '#e70013'],
  ['jo', '🇯🇴', '#007a3d'], ['iq', '🇮🇶', '#ce1126'], ['qa', '🇶🇦', '#8a1538'], ['ae', '🇦🇪', '#00732f'], ['kw', '🇰🇼', '#007a3d'],
  ['lb', '🇱🇧', '#d0102b'], ['ps', '🇵🇸', '#149954'], ['sy', '🇸🇾', '#ce1126'], ['sd', '🇸🇩', '#007229'], ['it', '🇮🇹', '#0b5cad'],
  ['es', '🇪🇸', '#c60b1e'], ['fr', '🇫🇷', '#1c3f94'], ['de', '🇩🇪', '#222'], ['gb', '🇬🇧', '#1f3a93'], ['pt', '🇵🇹', '#c8102e'],
  ['nl', '🇳🇱', '#ff6a00'], ['be', '🇧🇪', '#c8102e'], ['hr', '🇭🇷', '#d7141a'], ['br', '🇧🇷', '#f5c400'], ['ar', '🇦🇷', '#6cace4'],
  ['uy', '🇺🇾', '#5aa9e6'], ['co', '🇨🇴', '#fcd116'], ['mx', '🇲🇽', '#006847'], ['us', '🇺🇸', '#3c3b6e'], ['jp', '🇯🇵', '#1a3a8f'],
  ['kr', '🇰🇷', '#cd2e3a'], ['tr', '🇹🇷', '#e30a17'], ['ng', '🇳🇬', '#008751'], ['sn', '🇸🇳', '#00853f'],
];
// formations for the team at the bottom (its goal at y = H); [x, y] for the keeper and 5 players
export const FORMS = {
  a132: [[50, 151], [24, 118], [50, 120], [76, 118], [38, 93], [62, 93]],
  a123: [[50, 151], [35, 121], [65, 121], [22, 95], [50, 93], [78, 95]],
  a141: [[50, 151], [18, 111], [39, 113], [61, 113], [82, 111], [50, 91]],
  a1212: [[50, 151], [35, 125], [65, 125], [50, 109], [35, 93], [65, 93]],
  d132: [[50, 152], [22, 139], [50, 140], [78, 139], [38, 122], [62, 122]],
  d123: [[50, 152], [33, 140], [67, 140], [22, 124], [50, 123], [78, 124]],
  d141: [[50, 152], [16, 138], [38, 140], [62, 140], [84, 138], [50, 118]],
  d1212: [[50, 152], [33, 141], [67, 141], [50, 128], [36, 114], [64, 114]],
};
const FNAME = { a132: '1-3-2', a123: '1-2-3', a141: '1-4-1', a1212: '1-2-1-2', d132: '1-3-2', d123: '1-2-3', d141: '1-4-1', d1212: '1-2-1-2' };
export const FIELDS = [['grass', 'ملعب عادي'], ['night', 'ليلة نيون'], ['sand', 'شاطئ'], ['ice', 'ثلج'], ['street', 'شارع']];

// bodies: 0..5 team 0 (bottom), 6..11 team 1 (top), 12 the ball. b = [x, y, vx, vy]
function kickoff(s) {
  const f0 = FORMS[s.pick[0].form] || FORMS.a132, f1 = FORMS[s.pick[1].form] || FORMS.a132;
  s.p = [...f0.map(([x, y]) => [x, y]), ...f1.map(([x, y]) => [W - x, H - y]), [W / 2, H / 2]];
}
const rad = (i) => (i === 12 ? RB : R), mass = (i) => (i === 12 ? 1 : 3);
// run one shot to the end; returns { end, steps, goal: -1 none, 0 team 0 scored (top goal), 1 team 1 scored }
// also returns: touches (discs that hit the ball, in order), posts (steps where the ball hit a post)
// canCatch: when the ball reaches a team-mate of the shooter (nobody from the other team touched it), he traps it
export function simulate(pos, i, vx, vy, onStep, canCatch) {
  const b = pos.map(([x, y]) => [x, y, 0, 0]); b[i][2] = vx; b[i][3] = vy;
  const n = b.length, touches = [], posts = [], team = ownOf(i); let goal = -1, k = 0, after = 0, caught = -1, opp = false, gx = 0, gy = 0;
  const G = R + RB + 0.05; // ball distance in front of the player who carries it
  for (; k < STEPS; k++) {
    let moving = false;
    for (let a = 0; a < n; a++) {
      const o = b[a]; if (o[2] === 0 && o[3] === 0) continue;
      o[0] += o[2]; o[1] += o[3];
      const f = a === 12 ? FR_B : FR_P; o[2] *= f; o[3] *= f;
      if (o[2] * o[2] + o[3] * o[3] < 0.0009) { o[2] = 0; o[3] = 0; } else moving = true;
      const wx = o[0], wy = o[1]; wall(o, rad(a));
      if (a === caught && (o[0] !== wx || o[1] !== wy)) { o[2] = 0; o[3] = 0; } // the runner stops at the side line
    }
    if (caught >= 0) { // the ball stays at the runner's feet, in front of him, while he runs with it
      const o = b[caught], bl = b[12]; bl[0] = o[0] + gx * G; bl[1] = o[1] + gy * G; bl[2] = 0; bl[3] = 0;
      if (bl[1] < RB + 3 || bl[1] > H - RB - 3 || bl[0] < RB + 0.5 || bl[0] > W - RB - 0.5) { o[2] = 0; o[3] = 0; } // stop before the end line: he has to shoot
    }
    for (let a = 0; a < n; a++) for (let c = a + 1; c < n; c++) {
      // once a team-mate has trapped the ball, it stays glued to his feet: the ball and he don't move any more,
      // anyone who runs into them just bounces off (before, the shooter's own disc could knock it away and kill the pass)
      const fa = caught >= 0 && (a === 12 || a === caught), fc = caught >= 0 && (c === 12 || c === caught);
      if (fa && fc) continue;
      if (fa || fc) { if (hit(b[a], b[c], rad(a), rad(c), fa ? 1e9 : mass(a), fc ? 1e9 : mass(c))) { const ot = fa ? c : a; if (ownOf(ot) !== team) { b[caught][2] = 0; b[caught][3] = 0; } b[12][2] = 0; b[12][3] = 0; } continue; } // runner bumps into an opponent: he stops there (team-mates just bounce off)
      if (!hit(b[a], b[c], rad(a), rad(c), mass(a), mass(c)) || c !== 12 || goal >= 0) continue;
      if (touches[touches.length - 1] !== a) touches.push(a);
      if (ownOf(a) !== team) { opp = true; continue; }
      if (canCatch && !opp && touches.length >= 2 && a !== touches[0]) { // trap: ball and player stop, ball at his feet
        // ...then he runs with it toward the other goal: the harder the pass, the further he runs
        const o = b[a], bl = b[12], v = Math.sqrt(bl[2] * bl[2] + bl[3] * bl[3]);
        let ex = W / 2 - o[0], ey = (team === 0 ? 0 : H) - o[1]; const el = Math.sqrt(ex * ex + ey * ey) || 1; gx = ex / el; gy = ey / el;
        const sp = v * 0.5 > 1.5 ? 1.5 : v * 0.5;
        o[2] = gx * sp; o[3] = gy * sp; bl[0] = o[0] + gx * G; bl[1] = o[1] + gy * G; bl[2] = 0; bl[3] = 0; caught = a;
      }
    }
    for (let a = 0; a < n; a++) {
      let hp = post(b[a], rad(a), GW0, 0); hp = post(b[a], rad(a), GW1, 0) || hp; hp = post(b[a], rad(a), GW0, H) || hp; hp = post(b[a], rad(a), GW1, H) || hp;
      if (hp && a === 12 && (!posts.length || k - posts[posts.length - 1] > 6)) posts.push(k);
    }
    const ball = b[12];
    // a goal only when the whole ball is over the line between the posts; then let it run into the net
    if (goal < 0 && ball[1] < -RB && ball[0] > GW0 && ball[0] < GW1) goal = 0;
    if (goal < 0 && ball[1] > H + RB && ball[0] > GW0 && ball[0] < GW1) goal = 1;
    if (onStep) onStep(b, k);
    if (goal >= 0 && ++after > 40) break;
    if (!moving && k > 2) break;
  }
  return { end: b.map(([x, y]) => [Math.round(x * 100) / 100, Math.round(y * 100) / 100]), steps: k + 1, goal, touches, posts, caught: goal < 0 ? caught : -1 };
}
function wall(o, r) {
  if (o[0] < r) { o[0] = r; o[2] = -o[2] * E_W; } else if (o[0] > W - r) { o[0] = W - r; o[2] = -o[2] * E_W; }
  const inMouth = o[0] > GW0 && o[0] < GW1;
  if (o[1] < r && !inMouth) { o[1] = r; o[3] = -o[3] * E_W; }
  if (o[1] > H - r && !inMouth) { o[1] = H - r; o[3] = -o[3] * E_W; }
  if (o[1] < 0 || o[1] > H) { // inside a goal: side nets and back net
    if (o[0] < GW0 + r) { o[0] = GW0 + r; o[2] = -o[2] * 0.4; } else if (o[0] > GW1 - r) { o[0] = GW1 - r; o[2] = -o[2] * 0.4; }
    if (o[1] < -GD + r) { o[1] = -GD + r; o[3] = -o[3] * 0.15; o[2] *= 0.5; } else if (o[1] > H + GD - r) { o[1] = H + GD - r; o[3] = -o[3] * 0.15; o[2] *= 0.5; }
  }
}
function hit(a, c, ra, rc, ma, mc) {
  const dx = c[0] - a[0], dy = c[1] - a[1], d2 = dx * dx + dy * dy, rr = ra + rc;
  if (d2 >= rr * rr || d2 === 0) return false;
  const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, over = rr - d, im = 1 / ma + 1 / mc;
  a[0] -= nx * over * (1 / ma) / im; a[1] -= ny * over * (1 / ma) / im; c[0] += nx * over * (1 / mc) / im; c[1] += ny * over * (1 / mc) / im;
  const rv = (c[2] - a[2]) * nx + (c[3] - a[3]) * ny; if (rv > 0) return true;
  const j = (-(1 + E_D) * rv) / im;
  a[2] -= (j * nx) / ma; a[3] -= (j * ny) / ma; c[2] += (j * nx) / mc; c[3] += (j * ny) / mc;
  if (a[2] === 0 && a[3] === 0) a[2] = 1e-9; if (c[2] === 0 && c[3] === 0) c[2] = 1e-9; // wake both up
  return true;
}
function post(o, r, px, py) {
  const dx = o[0] - px, dy = o[1] - py, d2 = dx * dx + dy * dy, rr = r + POST;
  if (d2 >= rr * rr || d2 === 0) return false;
  const d = Math.sqrt(d2), nx = dx / d, ny = dy / d; o[0] = px + nx * rr; o[1] = py + ny * rr;
  const v = o[2] * nx + o[3] * ny; if (v < 0) { o[2] -= 1.7 * v * nx; o[3] -= 1.7 * v * ny; return true; }
  return false;
}

// the player holding the ball stands behind it, opposite the direction he will kick
export function behind(ball, ux, uy) { return [ball[0] - ux * (R + RB + 0.05), ball[1] - uy * (R + RB + 0.05)]; }
const goalDir = (ball, team) => { const gx = W / 2 - ball[0], gy = (team === 0 ? 0 : H) - ball[1], l = Math.sqrt(gx * gx + gy * gy) || 1; return [gx / l, gy / l]; };
// computer player: try many shots with the simulator and keep the best one
function think(s, team) {
  const mine = team === 0 ? [0, 1, 2, 3, 4, 5] : [6, 7, 8, 9, 10, 11], gy = team === 0 ? -GD / 2 : H + GD / 2, ball = s.p[12];
  let best = null;
  if (s.hold) { // holding the ball: turn around it and pick the best direction
    const [gx, gyy] = goalDir(ball, team);
    for (const off of [-0.5, -0.3, -0.15, -0.05, 0, 0.05, 0.15, 0.3, 0.5]) for (const pw of [0.6, 0.85, 1]) {
      const c = Math.cos(off), sn = Math.sin(off), ux = gx * c - gyy * sn, uy = gx * sn + gyy * c, pos = s.p.map((q) => q.slice()); pos[s.hold.i] = behind(ball, ux, uy);
      const r = simulate(pos, s.hold.i, ux * VMAX * pw, uy * VMAX * pw, null, s.pass < MAXPASS), eb = r.end[12];
      let sc = (team === 0 ? ball[1] - eb[1] : eb[1] - ball[1]) + (r.goal === team ? 1000 : r.goal === 1 - team ? -1000 : 0) + (r.caught >= 0 ? 30 : 0) + Math.random() * 14;
      if (!best || sc > best.sc) best = { sc, i: s.hold.i, vx: ux * VMAX * pw, vy: uy * VMAX * pw };
    }
    return best;
  }
  for (const i of mine) {
    const p = s.p[i];
    let gx = W / 2 - ball[0], gyv = gy - ball[1], gl = Math.sqrt(gx * gx + gyv * gyv) || 1;
    const ax = ball[0] - (gx / gl) * (R + RB) * 0.8, ay = ball[1] - (gyv / gl) * (R + RB) * 0.8;
    const dx = ax - p[0], dy = ay - p[1], dl = Math.sqrt(dx * dx + dy * dy) || 1;
    for (const off of [-0.14, -0.07, 0, 0.07, 0.14]) for (const pw of [0.5, 0.75, 1]) {
      const c = Math.cos(off), sn = Math.sin(off), ux = (dx / dl) * c - (dy / dl) * sn, uy = (dx / dl) * sn + (dy / dl) * c;
      const r = simulate(s.p, i, ux * VMAX * pw, uy * VMAX * pw, null, s.pass < MAXPASS), eb = r.end[12];
      let sc = team === 0 ? ball[1] - eb[1] : eb[1] - ball[1];
      if (r.goal === team) sc += 1000; else if (r.goal === 1 - team) sc -= 1000;
      if (r.caught >= 0) sc += 25;
      const ownY = team === 0 ? H : 0; if (Math.abs(eb[1] - ownY) < 30 && Math.abs(eb[0] - W / 2) < 22) sc -= 40;
      sc += Math.random() * 14;
      if (!best || sc > best.sc) best = { sc, i, vx: ux * VMAX * pw, vy: uy * VMAX * pw };
    }
  }
  return best;
}
function nextTurn(s, api, team, keep) { if (!keep) { s.pass = 0; s.hold = null; const q = s.sq[team]; s.si[team] = (s.si[team] + 1) % q.length; } s.ts = s.sq[team][s.si[team]]; s.turn = team; s.st = 'aim'; s.dl = api.now() + TURN; if (!keep) s.nt++; }
function start(s, api) {
  for (const w of [0, 1]) { const pk = s.pick[w]; if (!pk.team) pk.team = TEAMS[(w * 7 + 3) % TEAMS.length][0]; if (!pk.form) pk.form = 'a132'; }
  if (s.pick[0].team === s.pick[1].team) s.pick[1].team = TEAMS.find((x) => x[0] !== s.pick[0].team)[0];
  kickoff(s); nextTurn(s, api, 0);
}
const ownOf = (i) => (i < 6 ? 0 : i < 12 ? 1 : -1);

export default {
  id: 'football', name: 'كرة قدم', icon: '⚽', color: '#2fb35a', botName: 'الكابتن',
  desc: 'اسحب لاعبك للخلف واتركه يسدد الكرة، وإذا وصلت الكرة لزميلك تسدد مرة أخرى. اختر فريقك وتشكيلتك والملعب.. أول من يسجل 3 أهداف يفوز.',
  init: (api) => ({ n: api.n || 2, sq: (api.n || 2) > 2 ? [[0, 2], [1, 3]] : [[0], [1]], si: [-1, -1], ts: 0, st: 'setup', dl: api.now() + SETUP, sc: Array(api.n || 2).fill(0), pick: [{ team: '', form: '', ready: false }, { team: '', form: '', ready: false }], field: 'grass', p: [], turn: 0, nt: 0, pass: 0, hold: null, shot: null, ev: null, target: TARGET }),
  tick(s, api) {
    const now = api.now();
    if (s.st === 'setup' && (now >= s.dl + api.grace() || (s.pick[0].ready && s.pick[1].ready))) start(s, api);
    else if (s.st === 'aim' && now >= s.dl + api.grace()) { s.ev = { id: (s.ev ? s.ev.id : 0) + 1, k: 'late', team: s.turn }; nextTurn(s, api, 1 - s.turn); if (s.nt > MAXTURNS) end(s); }
    else if (s.st === 'move' && now >= s.dl) {
      const r = s._res; s.p = r.end;
      if (r.goal >= 0) {
        for (const k of s.sq[r.goal]) s.sc[k]++; s.ev = { id: (s.ev ? s.ev.id : 0) + 1, k: 'goal', team: r.goal, by: s.ts };
        if (s.sc[r.goal] >= TARGET) { s.st = 'over'; s.over = { w: r.goal, team: s.sq[r.goal].slice() }; s.dl = 0; return; }
        s.st = 'goal'; s.dl = now + GOALP; s._kick = 1 - r.goal;
      } else {
        // a pass: a team-mate trapped the ball -> he turns around it toward the other goal and I shoot again
        if (r.caught >= 0) {
          s.pass++; const [ux, uy] = goalDir(s.p[12], s.turn); s.p[r.caught] = behind(s.p[12], ux, uy); s.hold = { i: r.caught }; s.ev = { id: (s.ev ? s.ev.id : 0) + 1, k: 'pass', team: s.turn, n: s.pass, by: s.ts }; nextTurn(s, api, s.turn, true); }
        else nextTurn(s, api, 1 - s.turn);
        if (s.nt > MAXTURNS) end(s);
      }
    } else if (s.st === 'goal' && now >= s.dl) { kickoff(s); nextTurn(s, api, s._kick); }
  },
  act(s, who, a, api) {
    if (s.st === 'setup') {
      if (!(who === 0 || who === 1)) return; // team-mates: the leader of the team chooses
      const pk = s.pick[who];
      if (a.k === 'team' && TEAMS.some((x) => x[0] === a.id) && s.pick[1 - who].team !== a.id) pk.team = a.id;
      if (a.k === 'form' && FORMS[a.id]) pk.form = a.id;
      if (a.k === 'field' && who === 0 && FIELDS.some((x) => x[0] === a.id)) s.field = a.id;
      if (a.k === 'ready') pk.ready = true;
      return;
    }
    if (a.k !== 'shot' || s.st !== 'aim' || s.ts !== who) return;
    const i = a.i | 0; if (ownOf(i) !== s.turn || (s.hold && i !== s.hold.i)) return;
    let vx = +a.vx || 0, vy = +a.vy || 0; const v = Math.sqrt(vx * vx + vy * vy); if (!v) return;
    if (v > VMAX) { vx = (vx / v) * VMAX; vy = (vy / v) * VMAX; }
    if (s.hold) s.p[i] = behind(s.p[12], vx / Math.sqrt(vx * vx + vy * vy), vy / Math.sqrt(vx * vx + vy * vy));
    const cc = s.pass < MAXPASS, from = s.p.map((q) => q.slice()), r = simulate(from, i, vx, vy, null, cc);
    s._res = r; s.shot = { n: s.nt, i, vx, vy, from, steps: r.steps, cc }; s.hold = null; s.st = 'move'; s.dl = api.now() + (r.steps * 1000) / 60 + 250;
  },
  bot(s, api, who = 1) {
    if (s.st === 'setup' && who !== 1) return null;
    if (s.st === 'setup' && !s.pick[1].ready) { const tm = TEAMS.filter((x) => x[0] !== s.pick[0].team); return s.pick[1].team ? (s.pick[1].form ? { k: 'ready' } : { k: 'form', id: api.pick(Object.keys(FORMS)) }) : { k: 'team', id: api.pick(tm)[0] }; }
    if (s.st !== 'aim' || s.ts !== who) return null;
    if (!s._bt || s._bt.n !== s.nt) s._bt = { n: s.nt, at: api.now() + 900 + api.rnd(1200) };
    if (api.now() < s._bt.at) return null;
    const b = think(s, s.turn); if (!b) return null;
    const e = (Math.random() - 0.5) * 0.12, c = Math.cos(e), sn = Math.sin(e), m = 0.9 + Math.random() * 0.2; // the computer is not perfect
    return { k: 'shot', i: b.i, vx: (b.vx * c - b.vy * sn) * m, vy: (b.vx * sn + b.vy * c) * m };
  },
  view,
};
function end(s) { s.st = 'over'; s.over = { w: s.sc[0] === s.sc[1] ? -1 : s.sc[0] > s.sc[1] ? 0 : 1 }; s.dl = 0; }

// ------------------------------------------------ screen
const teamOf = (id) => TEAMS.find((x) => x[0] === id) || TEAMS[0];
const pitchSvg = `<svg viewBox="0 ${-GD} ${W} ${H + 2 * GD}" class="fb-lines" preserveAspectRatio="none">
  <rect x="0.6" y="0.6" width="${W - 1.2}" height="${H - 1.2}" rx="1.5"/><line x1="0" y1="${H / 2}" x2="${W}" y2="${H / 2}"/><circle cx="${W / 2}" cy="${H / 2}" r="13"/><circle cx="${W / 2}" cy="${H / 2}" r="1" class="dot"/>
  <rect x="25" y="0.6" width="50" height="18"/><rect x="25" y="${H - 18.6}" width="50" height="18"/><path d="M38 18.6 A12 9 0 0 0 62 18.6"/><path d="M38 ${H - 18.6} A12 9 0 0 1 62 ${H - 18.6}"/>
  <defs><pattern id="fbnet" width="1.6" height="1.6" patternUnits="userSpaceOnUse"><path d="M0 0L1.6 1.6M1.6 0L0 1.6" stroke="rgba(255,255,255,.55)" stroke-width=".18"/></pattern></defs>
  <g class="gl" data-net0><rect x="${GW0}" y="${-GD}" width="${GW1 - GW0}" height="${GD}" class="net"/><rect x="${GW0}" y="${-GD}" width="${GW1 - GW0}" height="${GD}" fill="url(#fbnet)" stroke="none"/><path d="M${GW0} 0V${-GD}H${GW1}V0" class="frame"/></g>
  <g class="gl" data-net1><rect x="${GW0}" y="${H}" width="${GW1 - GW0}" height="${GD}" class="net"/><rect x="${GW0}" y="${H}" width="${GW1 - GW0}" height="${GD}" fill="url(#fbnet)" stroke="none"/><path d="M${GW0} ${H}V${H + GD}H${GW1}V${H}" class="frame"/></g>
  <line x1="${GW0}" y1="0" x2="${GW1}" y2="0" class="bar"/><line x1="${GW0}" y1="${H}" x2="${GW1}" y2="${H}" class="bar"/>
  ${[[GW0, 0], [GW1, 0], [GW0, H], [GW1, H]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${POST}" class="post"/>`).join('')}</svg>`;
function mini(f, on) {
  return `<span class="fb-mini">${FORMS[f].map(([x, y]) => `<i style="left:${x}%;top:${((y - 80) / 80) * 100}%"></i>`).join('')}</span>`;
}
function view(el, s, ctx) {
  const me = ctx.me % 2, seat = ctx.me, flip = me === 1, nm = (i) => (ctx.name ? ctx.name(i) : ctx.them()), myGo = s.st === 'aim' && s.turn === me && (s.ts == null || s.ts === seat);
  if (!el.firstChild) {
    el.innerHTML = `<div class="g-fb"><div class="fb-top"><div class="g-sub" data-sub></div>${ring(52, '<b data-t></b>')}</div>
      <div class="fb-wrap"><div class="fb-pitch" data-pitch>${pitchSvg}<svg class="fb-aim" viewBox="0 ${-GD} ${W} ${H + 2 * GD}" preserveAspectRatio="none"><defs><linearGradient id="fbag" gradientUnits="userSpaceOnUse" data-ag><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset="1" data-ac2 stop-color="#4ee07a"/></linearGradient></defs>
        <g data-aim style="display:none"><line data-band class="band"/><line data-guide class="guide"/><circle data-pbg class="pbg"/><circle data-pring class="pring"/><polygon data-arrow fill="url(#fbag)" class="arrow"/><text data-pw class="pw"></text></g></svg><div class="fb-flash" data-flash></div><div data-bodies></div><div class="fb-goal" data-goal>${t('هدف!')}</div></div></div>
      <div class="fb-setup" data-setup></div></div>`;
    el._s = { anim: null };
    wireAim(el, ctx);
    // Size the pitch to the real free space: from its top down to the room's bottom bar (phones differ a lot).
    const fit = () => {
      const pt = el.querySelector('[data-pitch]'); if (!pt || !pt.isConnected) { window.removeEventListener('resize', fit); return; }
      const bar = document.querySelector('.rbar'), bottom = bar && bar.getBoundingClientRect().top > 0 ? bar.getBoundingClientRect().top : window.innerHeight;
      const top = pt.getBoundingClientRect().top, wrapW = pt.parentElement.getBoundingClientRect().width || window.innerWidth;
      const w = Math.max(150, Math.min(wrapW - 8, 430, ((bottom - top - 10) * 100) / 178));
      pt.style.width = Math.floor(w) + 'px';
    };
    el._fit = fit; requestAnimationFrame(fit); setTimeout(fit, 300); setTimeout(fit, 1200);
    window.addEventListener('resize', fit);
  }
  if (el._fit && el._fst !== s.st) { el._fst = s.st; requestAnimationFrame(el._fit); }
  el._flip = flip; el._ctx = ctx;
  const pitch = el.querySelector('[data-pitch]'); pitch.className = 'fb-pitch fld-' + s.field + (flip ? ' flip' : '');
  const setup = el.querySelector('[data-setup]');
  if (s.st === 'setup') { setup.classList.add('on'); drawSetup(setup, s, ctx); } else setup.classList.remove('on');
  if (s.st === 'setup') { setRing(el, s, SETUP); el.querySelector('[data-sub]').textContent = t('جهّز فريقك'); return; }
  // bodies
  const bd = el.querySelector('[data-bodies]');
  if (!bd.firstChild) bd.innerHTML = Array.from({ length: 13 }, (_, i) => `<div class="fb-b ${i === 12 ? 'ball' : 'pl'}" data-b="${i}">${i === 12 ? '' : '<span></span>'}</div>`).join('');
  for (let i = 0; i < 12; i++) {
    const d = bd.children[i], tm = teamOf(s.pick[ownOf(i)].team);
    if (d.dataset.tm !== tm[0]) { d.dataset.tm = tm[0]; d.firstChild.textContent = tm[1]; d.style.setProperty('--tc', tm[2]); }
    d.classList.toggle('mine', myGo && ownOf(i) === me && (!s.hold || s.hold.i === i));
    d.classList.toggle('holder', !!(s.hold && s.hold.i === i && s.st === 'aim'));
    d.classList.toggle('gk', i === 0 || i === 6);
  }
  el._state = s;
  const sh = s.shot;
  if (s.st === 'move' && sh && el._s.shotN !== sh.n + ':' + s.nt + ':' + sh.i) { el._s.shotN = sh.n + ':' + s.nt + ':' + sh.i; animate(el, sh); }
  else if (s.st !== 'move' && !el._s.anim) settle(el, s);
  const mine = myGo, other = s.ts != null ? (s.turn === me ? t('زميلك {p}', { p: nm(s.ts) }) : nm(s.ts)) : ctx.them();
  el.querySelector('[data-sub]').innerHTML = s.st === 'over' ? '' : s.st === 'goal' ? t('هدف!') : s.st === 'move' ? '…' : mine ? `<b class="fb-you">${s.hold ? t('الكرة معك! اسحب لتدور حولها ثم سدّد') : t('دورك! اسحب لاعباً للخلف ثم اتركه')}</b>` : t('دور {p}…', { p: esc(other) });
  setRing(el, s, s.st === 'aim' ? TURN : 0);
  if (ctx.newEv(s)) {
    const ev = s.ev;
    if (ev.k === 'goal') { ctx.sound(ev.team === me ? 'win' : 'bad'); const g = el.querySelector('[data-goal]'); g.classList.remove('on'); void g.offsetWidth; g.classList.add('on'); }
    if (ev.k === 'late' && ev.team === me) ctx.toast(t('انتهى الوقت.. ذهب الدور'));
    if (ev.k === 'pass') { ctx.sound('good'); flash(el, (ev.team === me ? t('تمريرة! انطلق زميلك بالكرة.. عدّل الزاوية وسدّد') : t('مرّر {p} الكرة', { p: esc(ev.by != null ? nm(ev.by) : other) })) + (ev.n > 1 ? ' ×' + ev.n : '')); }
  }
}
// after a shot: if a team-mate trapped the ball, he swings around it to face the other goal (an arc, not a jump)
function settle(el, s) {
  if (el._s.orbit) return;
  const key = s.hold ? s.nt + ':' + s.pass + ':' + s.hold.i : '';
  if (!key || el._s.holdK === key || !el._pos) { el._s.holdK = key; place(el, s.p); return; }
  el._s.holdK = key; const i = s.hold.i, from = el._pos.map((q) => q.slice()), to = s.p, ball = to[12];
  const a0 = Math.atan2(from[i][1] - ball[1], from[i][0] - ball[0]), a1 = Math.atan2(to[i][1] - ball[1], to[i][0] - ball[0]);
  let da = a1 - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
  const r0 = Math.hypot(from[i][0] - ball[0], from[i][1] - ball[1]), r1 = Math.hypot(to[i][0] - ball[0], to[i][1] - ball[1]);
  const t0 = performance.now(), D = 520; el._s.orbit = true;
  const step = () => {
    const u = Math.min(1, (performance.now() - t0) / D), e = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
    const cur = to.map((q, j) => (j === i ? [ball[0] + Math.cos(a0 + da * e) * (r0 + (r1 - r0) * e), ball[1] + Math.sin(a0 + da * e) * (r0 + (r1 - r0) * e)] : j === 12 ? ball : (from[j] || q)));
    place(el, cur);
    if (u < 1) requestAnimationFrame(step); else { el._s.orbit = false; place(el, (el._state || s).p); }
  };
  requestAnimationFrame(step);
}
function place(el, pos) {
  const bd = el.querySelector('[data-bodies]'); if (!bd || !pos || !pos.length) return; el._pos = pos;
  const flip = el._flip;
  for (let i = 0; i < 13; i++) {
    let [x, y] = pos[i]; if (flip) { x = W - x; y = H - y; }
    const d = bd.children[i]; d.style.left = x + '%'; d.style.top = ((y + GD) / (H + 2 * GD)) * 100 + '%';
  }
}
function animate(el, sh) {
  const frames = [], res = simulate(sh.from, sh.i, sh.vx, sh.vy, (b) => frames.push(b.map((o) => [o[0], o[1]])), sh.cc), ctx = el._ctx;
  const posts = new Set(res.posts || []); let goalAt = -1;
  if (res.goal >= 0) goalAt = frames.findIndex((f) => (res.goal === 0 ? f[12][1] < -RB : f[12][1] > H + RB));
  let last = -1;
  const t0 = performance.now(); el._s.anim = true;
  const step = () => {
    const k = Math.floor(((performance.now() - t0) / 1000) * 60);
    if (k >= frames.length) { el._s.anim = null; const s = el._state; if (s && s.st !== 'move') settle(el, s); else if (frames.length) place(el, frames[frames.length - 1]); return; }
    for (let j = last + 1; j <= k; j++) {
      if (posts.has(j) && ctx) { ctx.sound('bad'); flash(el, t('العارضة!')); }
      if (j === goalAt) { const n = el.querySelector(`[data-net${res.goal}]`); if (n) { n.classList.remove('rip'); void n.getBoundingClientRect(); n.classList.add('rip'); } }
    }
    last = k; place(el, frames[k]); requestAnimationFrame(step);
  };
  if (frames.length) requestAnimationFrame(step); else el._s.anim = null;
}
// drag back from your disc and let go
function flash(el, txt) { const f = el.querySelector('[data-flash]'); if (!f) return; f.textContent = txt; f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }
function wireAim(el, ctx) {
  const pitch = el.querySelector('[data-pitch]'), q = (k) => el.querySelector(`[data-${k}]`);
  const aim = q('aim'), band = q('band'), guide = q('guide'), pbg = q('pbg'), pring = q('pring'), arrow = q('arrow'), pw = q('pw'), ag = q('ag'), ac2 = q('ac2');
  const set = (e, o) => { for (const k in o) e.setAttribute(k, o[k]); };
  let drag = null;
  const toPitch = (e) => { const r = pitch.getBoundingClientRect(); let x = ((e.clientX - r.left) / r.width) * W, y = ((e.clientY - r.top) / r.height) * (H + 2 * GD) - GD; if (el._flip) { x = W - x; y = H - y; } return [x, y]; };
  const shotOf = (p) => { const b = el._state.hold ? el._state.p[12] : el._state.p[drag.i]; let dx = b[0] - p[0], dy = b[1] - p[1]; const L = Math.sqrt(dx * dx + dy * dy), MAXL = 30, k = Math.min(L, MAXL) / MAXL; if (L < 2) return null; return { vx: (dx / L) * VMAX * k, vy: (dy / L) * VMAX * k, k, dx: dx / L, dy: dy / L }; };
  // a tapered arrow that grows and turns from green to red with the power, a power ring and a faint aim line
  const show = (sh, finger) => {
    if (!sh) { aim.style.display = 'none'; return; }
    aim.style.display = '';
    const hold = el._state.hold, b = hold ? el._state.p[12] : el._state.p[drag.i], f = el._flip ? -1 : 1;
    if (hold) { const q2 = behind(el._state.p[12], sh.dx, sh.dy), d = el.querySelector('[data-bodies]').children[drag.i]; let x = q2[0], y = q2[1]; if (el._flip) { x = W - x; y = H - y; } d.style.left = x + '%'; d.style.top = ((y + GD) / (H + 2 * GD)) * 100 + '%'; }
    const cx = el._flip ? W - b[0] : b[0], cy = el._flip ? H - b[1] : b[1], ux = sh.dx * f, uy = sh.dy * f, nx = -uy, ny = ux;
    const L = 9 + 32 * sh.k, b0 = (hold ? RB : R) + 1, hl = 5.5;
    const P = (d, w) => `${(cx + ux * d + nx * w).toFixed(2)},${(cy + uy * d + ny * w).toFixed(2)}`;
    set(arrow, { points: [P(b0, 0.9), P(b0 + L - hl, 1.5), P(b0 + L - hl, 3.6), P(b0 + L, 0), P(b0 + L - hl, -3.6), P(b0 + L - hl, -1.5), P(b0, -0.9)].join(' ') });
    const col = `hsl(${Math.round(125 - 125 * sh.k)},95%,55%)`;
    set(ag, { x1: cx + ux * b0, y1: cy + uy * b0, x2: cx + ux * (b0 + L), y2: cy + uy * (b0 + L) }); ac2.setAttribute('stop-color', col);
    set(guide, { x1: cx + ux * (b0 + L + 1.5), y1: cy + uy * (b0 + L + 1.5), x2: cx + ux * (b0 + L + 30), y2: cy + uy * (b0 + L + 30) });
    let fx = finger[0], fy = finger[1]; if (el._flip) { fx = W - fx; fy = H - fy; }
    set(band, { x1: cx, y1: cy, x2: fx, y2: fy });
    const rr = (hold ? RB : R) + 2.4, c = 2 * Math.PI * rr;
    set(pbg, { cx, cy, r: rr }); set(pring, { cx, cy, r: rr, 'stroke-dasharray': `${(c * sh.k).toFixed(2)} ${c.toFixed(2)}`, transform: `rotate(-90 ${cx} ${cy})` }); pring.style.stroke = col;
    set(pw, { x: cx, y: cy - rr - 2.2 }); pw.textContent = Math.round(sh.k * 100) + '%'; pw.style.fill = col;
  };
  pitch.addEventListener('pointerdown', (e) => {
    const s = el._state; if (!s || s.st !== 'aim' || s.turn !== ctx.me % 2 || (s.ts != null && s.ts !== ctx.me)) return;
    const p = toPitch(e); let bi = -1, bd = 1e9;
    if (s.hold) { drag = { i: s.hold.i }; pitch.setPointerCapture(e.pointerId); e.preventDefault(); return; }
    for (let i = 0; i < 12; i++) { if (ownOf(i) !== ctx.me % 2) continue; const q = s.p[i], d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2; if (d < bd) { bd = d; bi = i; } }
    if (bi < 0 || bd > (R * 2.2) ** 2) return;
    drag = { i: bi }; pitch.setPointerCapture(e.pointerId); e.preventDefault();
  });
  pitch.addEventListener('pointermove', (e) => { if (drag) { const p = toPitch(e); show(shotOf(p), p); } });
  const up = (e) => { if (!drag) return; const sh = shotOf(toPitch(e)); show(null); if (el._state.hold && !(sh && e.type === 'pointerup')) place(el, el._state.p); if (sh && e.type === 'pointerup') { ctx.act({ k: 'shot', i: drag.i, vx: sh.vx, vy: sh.vy }); ctx.sound('tap'); } drag = null; };
  pitch.addEventListener('pointerup', up); pitch.addEventListener('pointercancel', up);
}
function drawSetup(box, s, ctx) {
  const me = ctx.me % 2, pk = s.pick[me], op = s.pick[1 - me], tab = box._tab || 'team';
  const key = JSON.stringify([s.pick, s.field, tab]); if (box._k === key) return; box._k = key;
  let body = '';
  if (tab === 'team') body = `<div class="fb-flags">${TEAMS.map(([id, f]) => `<button data-ft="${id}" class="${pk.team === id ? 'on' : ''} ${op.team === id ? 'op' : ''}"><span>${f}</span>${op.team === id ? `<em>${t('الخصم')}</em>` : ''}</button>`).join('')}</div>`;
  if (tab === 'form') body = ['a', 'd'].map((g) => `<h4>${g === 'a' ? t('هجومي') : t('دفاعي')}</h4><div class="fb-forms">${Object.keys(FORMS).filter((f) => f[0] === g).map((f) => `<button data-ff="${f}" class="${pk.form === f ? 'on' : ''}">${mini(f)}<b>${FNAME[f]}</b></button>`).join('')}</div>`).join('');
  if (tab === 'field') body = `<div class="fb-fields">${FIELDS.map(([id, n]) => `<button data-fl="${id}" class="${s.field === id ? 'on' : ''}" ${me !== 0 ? 'disabled' : ''}><b>${t(n)}</b><span class="fb-fpv fld-${id}">${pitchSvg}</span></button>`).join('')}</div>${me !== 0 ? `<p class="note">${t('صاحب الغرفة هو من يختار الملعب')}</p>` : ''}`;
  const tabs = [['team', t('فريقك')], ['form', t('التشكيلة')], ['field', t('الملعب')]];
  box.innerHTML = `<div class="fb-tabs">${tabs.map(([k, n]) => `<button data-ftab="${k}" class="${tab === k ? 'on' : ''}">${n}</button>`).join('')}</div><div class="fb-body">${body}</div>
    <button class="btn-gold" data-fready ${pk.ready ? 'disabled' : ''}>${pk.ready ? (op.ready ? '…' : t('بانتظار صديقك…')) : t('جاهز')} ${pk.team ? teamOf(pk.team)[1] : ''}</button>`;
  if (!box._w) {
    box._w = 1;
    box.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.ftab) { box._tab = b.dataset.ftab; box._k = ''; drawSetup(box, ctx.state(), ctx); return; }
      if (b.dataset.ft) ctx.act({ k: 'team', id: b.dataset.ft });
      if (b.dataset.ff) ctx.act({ k: 'form', id: b.dataset.ff });
      if (b.dataset.fl) ctx.act({ k: 'field', id: b.dataset.fl });
      if (b.dataset.fready !== undefined) { const st = ctx.state(); if (!st.pick[ctx.me % 2].team) { box._tab = 'team'; box._k = ''; drawSetup(box, st, ctx); ctx.toast(t('اختر فريقك أولاً')); return; } ctx.act({ k: 'ready' }); }
      ctx.sound('tap');
    });
  }
}
