// Online search ("العب أونلاين"): everyone searching for the same game announces it on one MQTT topic.
// Two real people who see each other are paired: the lower ID opens a room and sends the code to the other,
// and the game starts by itself. If no real person shows up in time, a bot player takes the seat.
import { sub, pub } from './social.js';
import { RM, hostRoom, joinRoom, botRoom, pickGame, leave, setSize, getStake } from './room.js';
import { seekInfo, canPair, repeatBlocked, nearBot, bracket, skillScore } from './fair.js';
import { P } from './econ.js';
import { randomBot, botCard, onlineNow } from './bots.js';

const ROOT = 'lamma/s1/mm/';
export const MM = { on: false, gid: '', t0: 0, found: null, real: false, log: [], n: 2 }; // n: 2 or 4 players (set before findMatch)
const lg = (x) => { MM.log.push(Math.round((Date.now() - MM.t0) / 100) / 10 + ' ' + x); if (MM.log.length > 40) MM.log.shift(); };
let off = null, tk = 0, watch = 0;
const clear = () => { if (off) off(); off = null; clearInterval(tk); tk = 0; };
export function cancelMatch() { clear(); clearInterval(watch); watch = 0; if (MM.on && !MM.found) leave(); Object.assign(MM, { on: false, gid: '', found: null, real: false }); }
export const searching = () => MM.on && !MM.found;
export const playersOnline = () => onlineNow().length;

// ui(kind): 'tick' while searching, 'found' when an opponent is set, 'start' when the game view should show
export function findMatch(me, gid, ui, wait) {
  cancelMatch();
  Object.assign(MM, { on: true, gid, t0: Date.now(), found: null, real: false, osk: null, br: bracket(0), sk: skillScore() });
  let until = Date.now() + (wait || 5000 + Math.random() * 5000), held = false; const topic = ROOT + gid + (MM.n === 4 ? '_4' : '');
  let paired = false;
  const secs = () => Math.floor((Date.now() - MM.t0) / 1000);
  const seek = () => { MM.br = bracket(secs()); pub(topic, { k: 'seek', uid: P.uid, name: me.name, t: Date.now(), ...seekInfo(getStake()) }, false); };
  off = sub(topic, (d) => {
    if (d && d.uid !== P.uid) lg('in ' + d.k + ' ' + d.uid + ' age ' + (Date.now() - (+d.t || 0)) + (paired ? ' paired' : ''));
    if (!d || !MM.on || paired || String(d.uid) === P.uid || Date.now() - (+d.t || 0) > 8000) return;
    if (d.k === 'seek') { const ok = canPair(d, getStake(), secs()); if (ok !== true) { lg('skip ' + d.uid + ' ' + ok); return; } if (P.uid < String(d.uid)) { paired = true; MM.osk = d.sk; host(String(d.uid), d.name); } }
    if (d.k === 'hold' && d.to === P.uid && !held) { held = true; until = Math.max(until, Date.now() + 15000); MM.found = { name: String(d.name || '').slice(0, 16) }; MM.real = true; ui('found'); }
    if (d.k === 'go' && d.to === P.uid && /^\d{4}$/.test(String(d.code)) && !repeatBlocked(String(d.uid), getStake())) { paired = true; guest(String(d.code), d.name); }
  });
  seek();
  tk = setInterval(() => { if (paired) return; if (!held) seek(); if (Date.now() > until) toBot(); else if (!held) ui('tick'); }, 1000);

  function host(other, name) {
    lg('host'); clear(); MM.found = { name: String(name || '').slice(0, 16) }; MM.real = true; ui('found');
    pub(topic, { k: 'hold', uid: P.uid, to: other, name: me.name, t: Date.now() }, false); // "wait for my code"
    setSize(MM.n); hostRoom(me);
    let sent = 0; const th = Date.now();
    const w = setInterval(() => {
      if (!MM.on) { clearInterval(w); return; }
      if (RM.code && sent < 5) { sent++; pub(topic, { k: 'go', uid: P.uid, to: other, code: RM.code, name: me.name, t: Date.now() }, false); }
      if (RM.st === 'lobby') { clearInterval(w); pickGame(gid); MM.on = false; ui('start'); }
      else if (Date.now() - th > 15000) { clearInterval(w); toBot(true); }
    }, 700);
    watch = w;
  }
  function guest(code, name) {
    lg('guest ' + code); clear(); MM.found = { name: String(name || '').slice(0, 16) }; MM.real = true; ui('found');
    joinRoom(me, code);
    const t1 = Date.now();
    const w = setInterval(() => {
      if (!MM.on) { clearInterval(w); return; }
      if (RM.st === 'game') { clearInterval(w); MM.on = false; ui('start'); }
      else if (Date.now() - t1 > 15000) { clearInterval(w); toBot(true); }
    }, 500);
    watch = w;
  }
  function toBot(again) {
    lg('toBot ' + (again ? 'again st=' + RM.st : 'timeout'));
    clear(); clearInterval(watch); if (again) leave();
    const b = nearBot() || randomBot(new Set(), undefined); MM.osk = Math.min(100, 25 + Math.min(30, (b.lv || 1) - 1)); MM.found = { ...botCard(b), flag: b.flag }; MM.real = false; ui('found');
    setTimeout(() => { if (!MM.on) return; setSize(MM.n); botRoom(me, gid, { ...botCard(b), flag: b.flag }); MM.on = false; ui('start'); }, 1400);
  }
}
