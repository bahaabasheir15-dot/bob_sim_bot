// ساحة الأساطير — the card battle mode. Two heroes, three lanes each, energy that grows every turn.
// Play cards from your hand into your lanes (tap a card then a lane, or drag it); at the end of your turn every ready
// card attacks the card in front of it, or the enemy hero when the lane is empty. Some cards have a power:
// burn (on play: damage in front), heal (on play: heal your hero), shield (the first hit is blocked),
// swift (attacks the turn it is played), aura (its neighbours hit harder). Rarer cards are stronger.
// Modes: the campaign (10 stages with a boss each, 1-3 stars) and ranked (trophies and tiers). The deck is built here too.
import { P } from './econ.js';
import { LEG, cardImg, legOwned, legCount, ready, STAGES, TIERS, tierOf, arena, myDeck, saveDeck, botDeck, rankedOdds, stageWin, rankedEnd, arenaLose, DECK_N } from './legends.js';
import { rewardFx } from './rewardfx.js';
import { t, LANG } from './i18n.js';
import { esc } from './games/util.js';

let U = null; // modal, closeModal, toast, sound, render, avHtml, openPackFlow
export function arenaInit(u) { U = u; }
const nm = (c) => (LANG === 'ar' ? c.n : c.en);
// test hooks: lamma_ar_auto lets the computer play your side too, lamma_ar_fast speeds the animations up
const dbg = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const wait = (ms) => new Promise((r) => setTimeout(r, dbg('lamma_ar_fast') ? 5 : ms));
const vib = (ms) => { try { if (navigator.vibrate && !P.noVib) navigator.vibrate(ms); } catch (e) { /* none */ } };

// ------------------------------------------------ a card in battle
const KW = [
  ['burn', /dragon|fire|flame|sun_|thunder|phoenix|jinn|hydra|sorcerer|volcan/],
  ['heal', /herbal|druid|spirit|fairy|oasis|shrine|sorceress|sanctuary|healer|flower|lake|moon_rabbit|weaver/],
  ['shield', /fort|citadel|gate|golem|guard|wall|turtle|bastion|giant|vault|knight|paladin|squire|gargoyle|warden|temple/],
  ['swift', /falcon|leopard|wolf|eagle|shark|stallion|fox|griffin|hunter|samurai|archer|scout|roc_|pegasus|duelist|ranger|rider/],
  ['aura', /king|queen|master|bearer|drummer|titan|lion|champion|lord|caller/],
];
const POW = { burn: '🔥', heal: '💚', shield: '🛡️', swift: '⚡', aura: '👑' };
const POW_N = { burn: 'حرق', heal: 'شفاء', shield: 'درع', swift: 'سريع', aura: 'قائد' };
const POW_D = { burn: 'عند نزولها تحرق البطاقة المقابلة (أو البطل)', heal: 'عند نزولها تعالج بطلك', shield: 'تصد أول ضربة تصيبها', swift: 'تهاجم في نفس الدور', aura: 'البطاقات المجاورة لها تضرب أقوى' };
export function stats(id) {
  const c = LEG[id]; let pw = '';
  for (const [k, re] of KW) if (re.test(id)) { pw = k; break; }
  const lvl = c.r === 'u' ? 2 : 1;
  return { id, cost: c.st, atk: Math.max(1, Math.round(c.pw[0] / 11)), hp: Math.max(1, Math.round(c.pw[1] / 9)), pw, pp: Math.max(1, Math.round(c.pw[2] / 30)) * lvl, r: c.r };
}
function unit(id) { const s = stats(id); return { ...s, max: s.hp, ready: s.pw === 'swift', sh: s.pw === 'shield' ? 1 : 0, uid: Math.random().toString(36).slice(2, 8) }; }
const atkOf = (G, side, l) => { const u = G.b[side][l]; if (!u) return 0; let a = u.atk; for (const k of [l - 1, l + 1]) { const n = G.b[side][k]; if (n && n.pw === 'aura') a += n.pp; } return a; };

function miniCard(s, o = {}) {
  const c = LEG[s.id];
  return `<div class="ac ac-${c.r}${o.cls ? ' ' + o.cls : ''}" ${o.attr || ''}><i class="ac-art" style="background-image:url(${cardImg(s.id)})"></i>
    ${o.noCost ? '' : `<b class="ac-cost">${s.cost}</b>`}${s.pw ? `<span class="ac-pw" title="${t(POW_N[s.pw])}">${POW[s.pw]}</span>` : ''}${s.sh ? '<span class="ac-sh"></span>' : ''}
    <span class="ac-nm">${esc(nm(c))}</span><b class="ac-atk">${o.atk ?? s.atk}</b><b class="ac-hp${s.max && s.hp < s.max ? ' hurt' : ''}">${s.hp}</b></div>`;
}

// ------------------------------------------------ the hub: campaign map, ranked, deck
let hubTab = 'camp';
export function arenaHub(tab) {
  if (tab) hubTab = tab;
  const a = arena(), tr = tierOf(a.tro || 0);
  const tabs = [['camp', 'الحملة'], ['rank', 'المصنّف'], ['deck', 'مجموعتي']];
  let body = '';
  if (hubTab === 'camp') {
    body = `<div class="ar-map">${STAGES.map((s, i) => { const open = i <= a.st, st = a.stars[i] || 0;
      return `<button class="ar-node${open ? '' : ' lock'}${i === a.st ? ' cur' : ''}" data-arstage="${i}" ${open ? '' : 'disabled'} style="--x:${[50, 26, 70, 34, 66, 28, 72, 36, 64, 50][i]}%">
        <span class="ar-nimg" style="background-image:url(${cardImg(s.boss)})"></span><b>${i + 1}. ${t(s.n)}</b>
        <small>${open ? '★'.repeat(st) + '☆'.repeat(3 - st) : '🔒'}</small></button>`; }).join('')}</div>`;
  } else if (hubTab === 'rank') {
    const pct = tr.next ? Math.round(((a.tro - tr.from) / (tr.next - tr.from)) * 100) : 100;
    body = `<div class="ar-rank"><div class="ar-tier" style="--tc:${tr.col}"><span class="ar-cup">🏆</span><b>${t(tr.n)}</b><em>${a.tro || 0}</em></div>
      <div class="ar-tbar"><i style="width:${pct}%"></i></div><small>${tr.next ? t('{n} كأس للرتبة التالية', { n: tr.next - (a.tro || 0) }) : t('أعلى رتبة')}</small>
      <div class="ar-tiers">${TIERS.map(([n, name, col], k) => `<span class="${k <= tr.i ? 'on' : ''}" style="--tc:${col}">${t(name)}<small>${n}</small></span>`).join('')}</div>
      <p class="note">${t('الفوز +25 كأس (وأكثر مع سلسلة الانتصارات) والخسارة -15.. كل 3 انتصارات متتالية = 10 جواهر')}</p>
      <div class="ar-wl"><span>${t('فوز')} <b>${a.w || 0}</b></span><span>${t('خسارة')} <b>${a.l || 0}</b></span><span>${t('سلسلة')} <b>${a.streak || 0}</b></span></div>
      <button class="btn-gold ar-play" data-arrank>${t('ابحث عن خصم')}</button></div>`;
  } else body = deckHtml();
  const md = U.modal(`<div class="ar-hub"><div class="ar-top"><h2>${t('ساحة الأساطير')}</h2><small>${t('معركة البطاقات')}</small></div>
    <div class="ar-tabs">${tabs.map(([k, n]) => `<button class="${hubTab === k ? 'on' : ''}" data-artab="${k}">${t(n)}</button>`).join('')}</div>
    <div class="ar-body">${body}</div>
    <details class="ar-how"><summary>${t('كيف ألعب؟')}</summary><ul>
      <li>${t('لكل بطاقة تكلفة طاقة (الرقم الأعلى) وهجوم ⚔ وحياة ❤.. طاقتك تزيد كل دور حتى 8')}</li>
      <li>${t('اسحب البطاقة من يدك إلى إحدى خاناتك الثلاث (أو اضغطها ثم اضغط الخانة)')}</li>
      <li>${t('عند نهاية دورك تهاجم كل بطاقة البطاقة التي أمامها، وإن كانت الخانة فارغة تضرب البطل')}</li>
      <li>${t('البطاقة الجديدة تهاجم من الدور التالي.. إلا السريعة ⚡')}</li>
      ${Object.keys(POW).map((k) => `<li>${POW[k]} <b>${t(POW_N[k])}</b>: ${t(POW_D[k])}</li>`).join('')}
      <li>${t('من يصل بطله إلى صفر يخسر')}</li></ul></details></div>`, 'armodal sticky');
  if (hubTab === 'camp') setTimeout(() => { const cur = md.querySelector('.ar-node.cur'); if (cur) cur.scrollIntoView({ block: 'center' }); }, 60);
  md.onclick = (e) => {
    const tb = e.target.closest('[data-artab]'); if (tb) { U.sound('tap'); arenaHub(tb.dataset.artab); return; }
    const sg = e.target.closest('[data-arstage]'); if (sg && !sg.disabled) { U.sound('tap'); stageIntro(+sg.dataset.arstage); return; }
    if (e.target.closest('[data-arrank]')) { U.sound('tap'); startRanked(); return; }
    deckClick(e, md);
  };
}

// ------------------------------------------------ deck builder
let deckSel = null;
function deckHtml() {
  if (!deckSel) deckSel = myDeck().ids.filter((id) => legCount(id) > 0);
  const own = legOwned().filter(ready).sort((x, y) => y.st - x.st);
  const used = {}; deckSel.forEach((id) => { used[id] = (used[id] || 0) + 1; });
  return `<div class="ar-deck"><div class="ar-dhead"><b>${t('بطاقاتك القتالية')} ${deckSel.length}/${DECK_N}</b><div><button class="btn-ghost sm" data-ardauto>${t('تلقائي')}</button><button class="btn-gold sm" data-ardsave>${t('حفظ')}</button></div></div>
    <div class="ar-drow">${deckSel.length ? deckSel.map((id, i) => miniCard(stats(id), { attr: `data-ardrm="${i}"` })).join('') : `<p class="note">${t('اضغط على بطاقة من الأسفل لإضافتها')}</p>`}</div>
    ${deckSel.length < DECK_N ? `<p class="note">${t('الخانات الناقصة تُكمل ببطاقات عادية مستعارة')}</p>` : ''}
    <h4>${t('مجموعتك')}</h4><div class="ar-dgrid">${own.length ? own.map((c) => { const left = legCount(c.id) - (used[c.id] || 0);
      return miniCard(stats(c.id), { attr: `data-ardadd="${c.id}"`, cls: left > 0 ? '' : 'used' }) + ''; }).join('') : `<p class="note">${t('ليس لديك بطاقات بعد.. افتح الباكج اليومي مجاناً')}</p>`}</div></div>`;
}
// redraw only the deck part, keeping the scroll where it is
function deckRedraw() { const b = document.querySelector('.ar-hub .ar-body'); if (!b) { arenaHub('deck'); return; } const card = b.closest('.card'), y = card ? card.scrollTop : 0; b.innerHTML = deckHtml(); if (card) card.scrollTop = y; }
function deckClick(e) {
  const add = e.target.closest('[data-ardadd]'); const rm = e.target.closest('[data-ardrm]');
  if (add) { const id = add.dataset.ardadd, n = deckSel.filter((x) => x === id).length; if (deckSel.length >= DECK_N) { U.toast(t('المجموعة ممتلئة ({n})', { n: DECK_N })); return; } if (n >= legCount(id)) { U.toast(t('لا تملك نسخة أخرى')); return; } deckSel.push(id); U.sound('tap'); deckRedraw(); return; }
  if (rm) { deckSel.splice(+rm.dataset.ardrm, 1); U.sound('tap'); deckRedraw(); return; }
  if (e.target.closest('[data-ardauto]')) { saveDeck([]); deckSel = myDeck().ids.filter((id) => legCount(id) > 0); U.sound('tap'); deckRedraw(); return; }
  if (e.target.closest('[data-ardsave]')) { saveDeck(deckSel); U.sound('win'); U.toast(t('تم حفظ المجموعة ✓')); }
}

// ------------------------------------------------ before a stage
function stageIntro(i) {
  const s = STAGES[i], b = LEG[s.boss];
  const md = U.modal(`<div class="ar-intro"><small>${t('المرحلة {n}', { n: i + 1 })}</small><h2>${t(s.n)}</h2>
    <div class="ar-boss">${miniCard(stats(s.boss), { cls: 'big' })}</div><p>${t('الزعيم')}: <b>${esc(nm(b))}</b> · ❤ ${s.hp}</p>
    <div class="row2"><button class="btn-gold" data-argo>${t('ابدأ المعركة')}</button><button class="btn-ghost" data-arback>${t('رجوع')}</button></div></div>`, 'armodal sticky');
  md.onclick = (e) => { if (e.target.closest('[data-argo]')) battle({ mode: 'camp', stage: i }); else if (e.target.closest('[data-arback]')) arenaHub('camp'); };
}
function startRanked() {
  const a = arena(), names = ['سيف الصحراء', 'نجمة الليل', 'فارس الشرق', 'ملكة النيل', 'صقر الجبل', 'ذئب الرمال', 'أمير البحر', 'حارس النجوم'];
  battle({ mode: 'rank', foe: names[Math.floor(Math.random() * names.length)], odds: rankedOdds(a.tro || 0) });
}

// ------------------------------------------------ the battle
let G = null;
const EMAX = 8; // the costliest card costs 5, so 8 energy lets a late turn play two cards
function battle(cfg) {
  const md0 = myDeck(); const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const st = cfg.mode === 'camp' ? STAGES[cfg.stage] : null;
  const foeDeck = st ? botDeck(st.odds, st.boss) : botDeck(cfg.odds);
  const boss = st ? foeDeck.shift() : null;
  G = { cfg, turn: 0, side: 0, over: 0, sel: -1, busy: 0,
    hp: [30, st ? st.hp : 30], max: [30, st ? st.hp : 30], e: [0, 0], me: [0, 0],
    deck: [shuffle([...md0.ids]), shuffle(foeDeck)], tired: [0, 0], skill: st ? st.skill : Math.min(1, 0.55 + (arena().tro || 0) / 2500), hand: [[], []], b: [[null, null, null], [null, null, null]],
    foeName: st ? nm(LEG[st.boss]) : cfg.foe, foeImg: st ? cardImg(st.boss) : '', borrowed: md0.borrowed };
  if (boss) G.hand[1].push(boss);
  for (let k = 0; k < 4; k++) { draw(0); if (k < (boss ? 3 : 4)) draw(1); }
  U.modal(`<div class="ab" data-ab></div>`, 'armodal abmodal sticky');
  startTurn(0, true);
}
function draw(side) { const d = G.deck[side]; if (d.length) { if (G.hand[side].length < 7) G.hand[side].push(d.shift()); } else G.tired[side]++; }
function root() { return document.querySelector('[data-ab]'); }
function heroHtml(side) {
  const pct = Math.max(0, (G.hp[side] / G.max[side]) * 100);
  const pic = side === 0 ? (U.avHtml ? U.avHtml(40) : '') : `<span class="ab-foeimg" style="background-image:url(${G.foeImg || 'ui/hub/cards.webp'})"></span>`;
  const crystals = Array.from({ length: EMAX }, (_, k) => `<i class="${k < G.e[side] ? 'on' : k < G.me[side] ? 'used' : ''}"></i>`).join('');
  return `<div class="ab-hero ab-h${side}${G.side === side && !G.over ? ' act' : ''}" data-hero="${side}">${pic}<div class="ab-hinfo"><b>${esc(side === 0 ? P.name || t('أنت') : t(G.foeName))}</b>
    <div class="ab-hp"><i style="width:${pct}%"></i><span>❤ ${Math.max(0, G.hp[side])}</span></div><div class="ab-en">${crystals}<em>${G.e[side]}/${G.me[side]}</em></div></div>
    <div class="ab-dk"><span>🂠 ${G.deck[side].length}</span>${side === 1 ? `<span>✋ ${G.hand[1].length}</span>` : ''}</div></div>`;
}
function lanesHtml(side) {
  return `<div class="ab-lanes ab-l${side}">${[0, 1, 2].map((l) => { const u = G.b[side][l];
    const can = side === 0 && G.side === 0 && G.sel >= 0 && !u && !G.busy;
    return `<div class="ab-slot${can ? ' can' : ''}" data-slot="${side}:${l}">${u ? miniCard(u, { noCost: 1, atk: atkOf(G, side, l), cls: (u.ready ? 'rdy' : 'zz') + ' u-' + u.uid, attr: `data-u="${u.uid}"` }) : ''}</div>`; }).join('')}</div>`;
}
function draw_() {
  const r = root(); if (!r) return;
  const myTurn = G.side === 0 && !G.over && !G.busy;
  r.innerHTML = `${heroHtml(1)}${lanesHtml(1)}
    <div class="ab-mid"><span class="ab-turn">${G.over ? '' : G.side === 0 ? t('دورك') : t('دور الخصم')}</span><small>${t('الدور {n}', { n: Math.ceil(G.turn / 2) || 1 })}</small>
      <button class="btn-gold ab-end" data-abend ${myTurn ? '' : 'disabled'}>${t('إنهاء الدور')}</button><button class="ab-quit" data-abquit aria-label="${t('انسحاب')}">🏳</button></div>
    ${lanesHtml(0)}${heroHtml(0)}
    <div class="ab-hand">${G.hand[0].map((id, i) => { const s = stats(id), ok = myTurn && s.cost <= G.e[0] && G.b[0].some((x) => !x);
      return miniCard(s, { cls: (ok ? 'ok' : 'no') + (G.sel === i ? ' sel' : ''), attr: `data-hand="${i}" style="--i:${i - (G.hand[0].length - 1) / 2}"` }); }).join('')}</div>
    <div class="ab-fx" data-abfx></div><div class="ab-tip" data-abtip></div>`;
}
function rectOf(sel) { const el = root() && root().querySelector(sel); return el ? el.getBoundingClientRect() : null; }
function floatTxt(sel, txt, cls) {
  const r = rectOf(sel), fx = root() && root().querySelector('[data-abfx]'); if (!r || !fx) return;
  const d = document.createElement('b'); d.className = 'ab-num ' + (cls || ''); d.textContent = txt; d.style.left = r.left + r.width / 2 + 'px'; d.style.top = r.top + r.height / 2 + 'px';
  fx.appendChild(d); setTimeout(() => d.remove(), 1100);
}
function shake(sel, cls = 'hit') { const el = root() && root().querySelector(sel); if (el) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); } }
function banner(txt, cls = '') { const r = root(); if (!r) return; const b = document.createElement('div'); b.className = 'ab-ban ' + cls; b.textContent = txt; r.appendChild(b); setTimeout(() => b.remove(), 1300); }

async function startTurn(side, first) {
  G.side = side; G.turn++;
  G.me[side] = Math.min(EMAX, G.me[side] + 1); G.e[side] = G.me[side];
  const t0 = G.tired[side];
  if (G.turn > 2) draw(side); // both sides start with 4 cards and draw from their second turn
  G.sel = -1; draw_();
  if (G.tired[side] > t0) { const d = G.tired[side]; G.hp[side] -= d; draw_(); shake(`[data-hero="${side}"]`); floatTxt(`[data-hero="${side}"]`, '-' + d, 'burn'); tip(side === 0 ? t('انتهت بطاقاتك.. بطلك يتعب كل دور') : t('انتهت بطاقات الخصم.. بطله يتعب كل دور')); await wait(500); if (checkEnd()) return; }
  if (side === 0) { banner(t('دورك'), 'me'); U.sound('chime'); if (dbg('lamma_ar_auto')) { await wait(300); await botTurn(0); } }
  else { banner(t('دور الخصم'), 'foe'); await wait(900); await botTurn(); }
}
// play the card at hand index hi into lane l
async function play(side, hi, l) {
  const id = G.hand[side][hi], s = stats(id); if (s.cost > G.e[side] || G.b[side][l]) return false;
  G.hand[side].splice(hi, 1); G.e[side] -= s.cost; const u = unit(id); G.b[side][l] = u; G.sel = -1;
  draw_(); shake(`.u-${u.uid}`, 'drop'); U.sound('whoosh'); vib(15);
  await wait(380);
  const o = 1 - side;
  if (u.pw === 'burn') {
    const tg = G.b[o][l], dmg = u.pp * 2; U.sound('boom');
    if (tg) { await damageUnit(o, l, dmg, 'burn'); } else { G.hp[o] -= dmg; draw_(); shake(`[data-hero="${o}"]`); floatTxt(`[data-hero="${o}"]`, '-' + dmg, 'burn'); }
    await wait(450); if (checkEnd()) return true;
  } else if (u.pw === 'heal') {
    const h = u.pp * 2; G.hp[side] = Math.min(G.max[side], G.hp[side] + h); draw_(); floatTxt(`[data-hero="${side}"]`, '+' + h, 'heal'); U.sound('chime'); await wait(420);
  } else if (u.pw === 'swift') { floatTxt(`.u-${u.uid}`, '⚡', 'pw'); }
  else if (u.pw === 'shield') { floatTxt(`.u-${u.uid}`, '🛡️', 'pw'); }
  return true;
}
async function damageUnit(side, l, dmg, cls) {
  const u = G.b[side][l]; if (!u) return;
  if (u.sh) { u.sh = 0; draw_(); floatTxt(`.u-${u.uid}`, t('صدّ!'), 'pw'); shake(`.u-${u.uid}`); U.sound('tap'); return; }
  u.hp -= dmg; draw_(); shake(`.u-${u.uid}`); floatTxt(`.u-${u.uid}`, '-' + dmg, cls || '');
  if (u.hp <= 0) { await wait(260); const el = root() && root().querySelector(`.u-${u.uid}`); if (el) el.classList.add('die'); U.sound('error'); await wait(360); G.b[side][l] = null; draw_(); }
}
async function combat(side) {
  const o = 1 - side;
  for (let l = 0; l < 3; l++) {
    const u = G.b[side][l]; if (!u || !u.ready || G.over) continue;
    const a = atkOf(G, side, l), tg = G.b[o][l];
    shake(`.u-${u.uid}`, side === 0 ? 'lunge0' : 'lunge1'); await wait(220);
    if (tg) {
      U.sound('boom'); vib(20);
      await damageUnit(o, l, a);
    } else {
      G.hp[o] -= a; draw_(); shake(`[data-hero="${o}"]`); floatTxt(`[data-hero="${o}"]`, '-' + a); U.sound('boom'); vib(30);
      if (o === 0) { const r = root(); if (r) { r.classList.remove('ouch'); void r.offsetWidth; r.classList.add('ouch'); } }
    }
    await wait(380);
    if (checkEnd()) return;
  }
  for (const u of G.b[side]) if (u) u.ready = true;
}
function checkEnd() {
  if (G.over) return true;
  if (G.hp[0] <= 0 || G.hp[1] <= 0 || G.turn >= 40) { G.over = 1; setTimeout(() => finish(G.hp[1] <= 0 && G.hp[0] > 0 ? 1 : G.hp[0] <= 0 ? 0 : G.hp[0] > G.hp[1] ? 1 : 0), 600); return true; }
  return false;
}
async function endTurn(side) {
  G.busy = 1; draw_();
  await combat(side);
  G.busy = 0; if (G.over || checkEnd()) return;
  startTurn(1 - side);
}
// the computer: plays what it can afford, strongest first, into the lane where it does the most good
async function botTurn(me = 1) {
  if (G.over) return;
  const o = 1 - me;
  for (let guard = 0; guard < 8; guard++) {
    const free = [0, 1, 2].filter((l) => !G.b[me][l]); if (!free.length) break;
    const opts = G.hand[me].map((id, i) => ({ i, s: stats(id) })).filter((x) => x.s.cost <= G.e[me]).sort((x, y) => y.s.cost - x.s.cost || y.s.atk - x.s.atk);
    if (!opts.length) break;
    const smart = me === 0 || Math.random() < G.skill;
    const c = smart ? opts[0] : opts[Math.floor(Math.random() * opts.length)];
    // a new card waits a turn, so the card in front hits it first: block where it survives that hit, finish what it can kill,
    // burn whatever stands in front, throw a blocker in front of a big hitter when the hero is low, else go for the hero
    const score = (l) => {
      const en = G.b[o][l]; if (!en) return c.s.pw === 'burn' ? 2 : 3;
      const hit = atkOf(G, o, l), hp = c.s.hp + (c.s.pw === 'shield' ? hit : 0), burn = c.s.pw === 'burn' ? c.s.pp * 2 : 0;
      if (burn >= en.hp && !en.sh) return 7;
      if (hp > hit) return c.s.atk >= en.hp - burn ? 6 : 4;
      return G.hp[me] <= 10 + hit ? 5 : 1;
    };
    const l = smart ? free.sort((x, y) => score(y) - score(x))[0] : free[Math.floor(Math.random() * free.length)];
    await play(me, c.i, l); if (G.over) return; await wait(420);
  }
  await wait(300);
  await endTurn(me);
}

async function finish(win) {
  const cfg = G.cfg; let rw, head, extra = '';
  if (cfg.mode === 'camp') {
    if (win) { const stars = G.hp[0] >= 20 ? 3 : G.hp[0] >= 10 ? 2 : 1; rw = stageWin(cfg.stage, stars); extra = `<div class="ar-stars">${[0, 1, 2].map((k) => `<i class="${k < stars ? 'on' : ''}" style="--d:${k * 0.25}s">★</i>`).join('')}</div>`; }
    else arenaLose();
  } else rw = rankedEnd(!!win);
  U.sound(win ? 'fanfare' : 'error'); vib(win ? [60, 40, 120] : 80);
  head = win ? t('النصر!') : t('هزيمة');
  const r = root(); if (!r) return;
  const ov = document.createElement('div'); ov.className = 'ab-over ' + (win ? 'win' : 'lose');
  ov.innerHTML = `<div class="ab-ovin"><h2>${head}</h2>${extra}
    ${rw ? `<div class="ar-rw">${rw.c ? `<span><i class="coin"></i>+${rw.c}</span>` : ''}${rw.g ? `<span><i class="gem"></i>+${rw.g}</span>` : ''}${rw.dt !== undefined ? `<span>🏆 ${rw.dt > 0 ? '+' : ''}${rw.dt}</span>` : ''}${rw.pack ? `<span>🎁 ${t('باكج بطاقات')}</span>` : ''}</div>` : `<p>${t('حاول مرة أخرى.. غيّر مجموعتك أو ابدأ بالبطاقات الرخيصة')}</p>`}
    ${G.borrowed ? `<p class="note">${t('لعبت ب{n} بطاقات مستعارة.. افتح باكجات لتقوى مجموعتك', { n: G.borrowed })}</p>` : ''}
    <div class="row2">${cfg.mode === 'camp' && win && cfg.stage < 9 ? `<button class="btn-gold" data-arnext>${t('المرحلة التالية')}</button>` : `<button class="btn-gold" data-aragain>${t('العب مرة أخرى')}</button>`}<button class="btn-ghost" data-arhub>${t('الساحة')}</button></div></div>`;
  r.appendChild(ov);
  if (rw && (rw.c || rw.g)) setTimeout(() => rewardFx(rw.c, rw.g, t('ساحة الأساطير')), 900);
  ov.onclick = (e) => {
    if (e.target.closest('[data-arnext]')) stageIntro(cfg.stage + 1);
    else if (e.target.closest('[data-aragain]')) { if (cfg.mode === 'camp') battle({ mode: 'camp', stage: cfg.stage }); else startRanked(); }
    else if (e.target.closest('[data-arhub]')) { if (rw && rw.pack) { U.closeModal(); U.openPackFlow('wheel'); } else arenaHub(cfg.mode === 'camp' ? 'camp' : 'rank'); }
  };
}

// ------------------------------------------------ input: tap or drag a hand card onto a lane
let drag = null;
document.addEventListener('pointerdown', (e) => {
  const r = root(); if (!r || !G || G.over || G.busy || G.side !== 0) return;
  const h = e.target.closest('[data-hand]'); if (!h || !r.contains(h)) return;
  const i = +h.dataset.hand, s = stats(G.hand[0][i]);
  if (s.cost > G.e[0]) { U.sound('error'); tip(t('الطاقة لا تكفي ({n} مطلوبة)', { n: s.cost })); return; }
  drag = { i, x: e.clientX, y: e.clientY, el: null, moved: 0 };
});
document.addEventListener('pointermove', (e) => {
  if (!drag) return; const d = Math.hypot(e.clientX - drag.x, e.clientY - drag.y);
  if (!drag.el && d > 12) {
    const src = root().querySelector(`[data-hand="${drag.i}"]`); if (!src) return;
    drag.el = src.cloneNode(true); drag.el.classList.add('ab-ghost'); drag.el.removeAttribute('data-hand'); document.body.appendChild(drag.el);
    G.sel = drag.i; draw_(); root().querySelector(`[data-hand="${drag.i}"]`)?.classList.add('lift');
  }
  if (drag.el) { drag.el.style.left = e.clientX + 'px'; drag.el.style.top = e.clientY + 'px'; }
});
document.addEventListener('pointerup', async (e) => {
  if (!drag) return; const dr = drag; drag = null;
  if (dr.el) {
    dr.el.remove();
    const under = document.elementFromPoint(e.clientX, e.clientY), slot = under && under.closest && under.closest('[data-slot^="0:"]');
    if (slot && !G.b[0][+slot.dataset.slot.split(':')[1]]) { await play(0, dr.i, +slot.dataset.slot.split(':')[1]); draw_(); checkEnd(); }
    else { G.sel = -1; draw_(); }
    return;
  }
  // a tap: select / unselect
  G.sel = G.sel === dr.i ? -1 : dr.i; U.sound('tap'); draw_(); if (G.sel >= 0) tip(t('اختر خانة من خاناتك'));
});
document.addEventListener('click', async (e) => {
  const r = root(); if (!r || !G || !r.contains(e.target)) return;
  if (e.target.closest('[data-abquit]')) { if (G.over || G.busy) return; if (Date.now() - (G.qq || 0) < 3000) { G.hp[0] = 0; checkEnd(); } else { G.qq = Date.now(); tip(t('الانسحاب يعني الخسارة.. اضغط مرة أخرى للانسحاب')); } return; }
  if (G.over || G.busy || G.side !== 0) return;
  if (e.target.closest('[data-abend]')) { U.sound('tap'); G.sel = -1; endTurn(0); return; }
  const sl = e.target.closest('[data-slot^="0:"]');
  if (sl && G.sel >= 0) { const l = +sl.dataset.slot.split(':')[1]; if (!G.b[0][l]) { await play(0, G.sel, l); draw_(); checkEnd(); } return; }
  const u = e.target.closest('[data-u]'); if (u) { const all = [...G.b[0], ...G.b[1]].find((x) => x && x.uid === u.dataset.u); if (all && all.pw) tip(`${POW[all.pw]} ${t(POW_N[all.pw])}: ${t(POW_D[all.pw])}`); }
});
function tip(txt) { const el = root() && root().querySelector('[data-abtip]'); if (!el) return; el.textContent = txt; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); }
