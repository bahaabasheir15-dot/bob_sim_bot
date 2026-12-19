// Lamma Legends cards: the cards page, pack opening, the card sheet (tilt + shine), show-off in the majlis,
// the quick duel against the computer and the market (melt spares, give a spare to a friend).
import { rewardFx } from './rewardfx.js';
import { P } from './econ.js';
import { arenaHub } from './arena.js';
import { LEGENDS, LEG, RARITY, cardImg, ready, legCount, legOwned, legProgress, isNewCard, seenCard, PACKS, freePackReady, openPack, packBlock, adPacksLeft, COIN_SIDE, GEM_SIDE,
  MELT, melt, shownCard, setShown, giveCard, STATS, botHand, DUEL_PRIZE, duelResult } from './legends.js';
import { t, LANG } from './i18n.js';
import { esc } from './games/util.js';
import { ringHtml, ringMount, ringReset } from './storering.js';

let U = null; // helpers from main.js: modal, closeModal, toast, sound, watchAd, render, friends, dmSend, inMajlis, shareCard
export function legendsInit(u) { U = u; }
const $ = (s, r = document) => r.querySelector(s);
const nm = (c) => (LANG === 'ar' ? c.n : c.en);
const sub = (c) => (LANG === 'ar' ? c.en : c.n);
const stars = (n) => '★'.repeat(n);
const rarN = (r) => t(RARITY[r].n);
const ORDER = { u: 0, r: 1, c: 2 };
const byRarity = (a, b) => ORDER[a.r] - ORDER[b.r] || b.st - a.st;
let filt = 'all';

// ------------------------------------------------ one card
export function cardHtml(c, o = {}) {
  const n = legCount(c.id), has = n > 0, soon = !ready(c), lock = !has && !o.open;
  const art = soon ? '' : `<div class="lc-art" style="background-image:url(${cardImg(c.id)})"></div>`;
  return `<div class="lc lc-${c.r}${lock ? ' lk' : ''}${soon ? ' soon' : ''}${o.big ? ' big' : ''}${o.sel ? ' sel' : ''}" ${o.attr || `data-lc="${c.id}"`}><div class="lc-in">${art}
    ${soon ? `<div class="lc-soon"><b>?</b><small>${t('قريباً')}</small></div>` : ''}<i class="lc-holo"></i><i class="lc-shine"></i>
    <span class="lc-stars">${stars(c.st)}</span>${has && n > 1 && !o.noCount ? `<span class="lc-n">×${n}</span>` : ''}${isNewCard(c.id) && !o.noCount ? `<span class="lc-new">${t('جديد')}</span>` : ''}
    <div class="lc-plate"><b>${esc(nm(c))}</b><small>${esc(sub(c))}</small><span class="lc-tag">${rarN(c.r)}</span></div>${lock && !soon ? '<span class="lc-lock">🔒</span>' : ''}</div></div>`;
}
const backHtml = (i) => `<div class="lc lc-back" data-flip="${i}"><div class="lc-in"><i class="lc-holo"></i><span class="lb-emb">${t('ل')}</span></div></div>`;

// ------------------------------------------------ the page
function packLeft() { const d = new Date(), m = 24 * 60 - d.getUTCHours() * 60 - d.getUTCMinutes(); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; }
// one pack tile: its foil, name, cards, odds by rarity (like the cards) and its price button
const pct = (x) => (x * 100 < 1 ? +(x * 100).toFixed(1) : Math.round(x * 100 * 10) / 10);
function packTile(k) {
  const pk = PACKS[k], blk = packBlock(k), o = pk.odds;
  let btn;
  if (k === 'daily') btn = freePackReady() ? `<button class="btn-ad" data-lgpack="daily">▶ ${t('مجاناً (شاهد إعلان)')}</button>` : `<button class="btn-ghost" disabled>⏱ ${t('بعد {t}', { t: packLeft() })}</button>`;
  else if (k === 'adp') btn = adPacksLeft() ? `<button class="btn-ad" data-lgpack="adp">▶ ${t('شاهد إعلان')} <small>(${adPacksLeft()})</small></button>` : `<button class="btn-ghost" disabled>⏱ ${t('بعد {t}', { t: packLeft() })}</button>`;
  else btn = `<button class="btn-gold${blk ? ' dim' : ''}" data-lgpack="${k}">${pk.c ? `<span class="coin"></span>${pk.c.toLocaleString('en')}` : `<span class="gem"></span>${pk.g.toLocaleString('en')}`}</button>`;
  return `<div class="lg-pk lg-pk-${k}"><div class="lg-foil" data-lgpack="${k}"><i></i><b>${t('ل')}</b></div>
    <div class="lg-ptx"><h3>${t(pk.name)}</h3><small>${t('{n} بطاقات', { n: pk.n })}${pk.sure ? ' · ' + t(pk.sure === 'u' ? 'نادرة جداً مضمونة' : 'نادرة مضمونة') : ''}</small>
      <div class="lg-odds"><span class="oc">${t('عادي')} ${pct(o.c)}%</span><span class="or">${t('نادر')} ${pct(o.r)}%</span><span class="ou">${t('نادر جداً')} ${pct(o.u)}%</span></div>${btn}</div></div>`;
}
export const packsHtml = (keys) => `<div class="lg-pks">${keys.map(packTile).join('')}</div>`;
// all the packs on one 3D ring (like the store): the front pack shows its odds and price under the ring
const ALL_PACKS = [...COIN_SIDE, ...GEM_SIDE];
const pkImg = (k, st = 'c') => `ui/pk/${k}_${st}.webp`;
function packInfo(k) {
  const pk = PACKS[k], o = pk.odds, tile = packTile(k), btn = tile.slice(tile.indexOf('<button'), tile.lastIndexOf('</button>') + 9);
  return `<small>${t('{n} بطاقات', { n: pk.n })}${pk.sure ? ' · ' + t(pk.sure === 'u' ? 'نادرة جداً مضمونة' : 'نادرة مضمونة') : ''}</small>
    <div class="lg-odds"><span class="oc">${t('عادي')} ${pct(o.c)}%</span><span class="or">${t('نادر')} ${pct(o.r)}%</span><span class="ou">${t('نادر جداً')} ${pct(o.u)}%</span></div>${btn}`;
}
export function packsRing() {
  const items = ALL_PACKS.map((k) => ({ name: t(PACKS[k].name), cls: 'pk-' + k, face: `<span class="pkimg"><img src="${pkImg(k)}" alt=""></span><b>${t(PACKS[k].name)}</b>` }));
  const html = ringHtml(items, { key: 'packs', cls: 'pkring3d' });
  return `${html}<div class="pkinfo" data-pkinfo></div>`;
}
// bind the packs ring after the page is drawn (cards page and the store shelf)
export function packsMount() {
  const el = document.querySelector('[data-pkinfo]'); if (!el) return;
  const show = (i) => { el.innerHTML = packInfo(ALL_PACKS[i]); };
  const r = ringMount((i) => packFlow(ALL_PACKS[i]), (i) => { show(i); U.sound('tick'); }, { key: 'packs', direct: true, maxW: 170, wFrac: 0.44 });
  if (r) show(r.front());
}
// the store shelf
export const gemPacksStore = () => `<div class="lg lg-store">${packsRing()}<p class="note">${t('الجواهر النادرة تضمن بطاقة نادرة جداً في كل باكج')}</p></div>`;
export function cardsPage() {
  const pr = legProgress(), mine = legOwned().sort(byRarity), list = LEGENDS.filter((c) => filt === 'all' || c.r === filt);
  const free = freePackReady();
  return `<div class="lg">
    <div class="lg-hero"><h2>${t('بطاقات اللمة الأسطورية')}</h2><small>Lamma Legends Cards</small>
      <div class="lg-prog"><span>${t('مجموعتي')} <b>${pr.have}/${pr.all}</b></span><i><i style="width:${Math.round(pr.have / pr.all * 100)}%"></i></i></div></div>
    <h3 class="sec">${t('افتح الباكجات')}</h3>
    ${packsRing()}
    <h3 class="sec">${t('مجموعتي والبطاقات النشطة')}</h3>
    ${mine.length ? `<div class="lg-row">${mine.map((c) => cardHtml(c)).join('')}</div>` : `<p class="note">${t('ليس لديك بطاقات بعد.. افتح الباكج اليومي مجاناً')}</p>`}
    <button class="lg-act" data-lgshow><span>🏅</span><div><b>${t('استعراض في المجلس')}</b><small>${t('اعرض أندر بطاقاتك أمام أصدقائك في الغرفة')}</small></div><em>‹</em></button>
    <button class="lg-arena" data-lgarena><span class="lg-arimg"></span><div><b>${t('ساحة الأساطير')}</b><small>${t('حملة من 10 مراحل وزعماء، ومباريات مصنّفة بالكؤوس')}</small></div><em class="btn-gold">${t('العب')}</em></button>
    <button class="lg-act" data-lgmarket><span>🔁</span><div><b>${t('سوق البطاقات والتبادل')}</b><small>${t('أهدِ نسخة مكررة لصديق أو حوّلها إلى عملات')}</small></div><em>‹</em></button>
    <h3 class="sec">${t('ألبوم البطاقات')}</h3>
    <div class="lg-filt">${[['all', 'الكل'], ['c', 'عادي'], ['r', 'نادر'], ['u', 'نادر جداً']].map(([k, n]) => `<button data-lgf="${k}" class="${filt === k ? 'on' : ''}">${t(n)}</button>`).join('')}</div>
    <div class="lg-grid">${list.map((c) => cardHtml(c)).join('')}</div>
    <p class="note">${t('البطاقات المكررة تتحول إلى عملات من سوق البطاقات')}</p>
  </div>`;
}

// ------------------------------------------------ tilt + moving shine (pointer, and the phone's tilt on the big card)
function tilt(el) {
  if (!el) return; const set = (px, py) => { el.style.setProperty('--rx', ((0.5 - py) * 18).toFixed(1) + 'deg'); el.style.setProperty('--ry', ((px - 0.5) * 18).toFixed(1) + 'deg'); el.style.setProperty('--sx', (px * 100).toFixed(0) + '%'); el.style.setProperty('--sy', (py * 100).toFixed(0) + '%'); };
  el.addEventListener('pointermove', (e) => { const r = el.getBoundingClientRect(); set((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); });
  el.addEventListener('pointerleave', () => set(0.5, 0.5));
  const ori = (e) => { if (!el.isConnected) { removeEventListener('deviceorientation', ori); return; } if (e.gamma == null) return; set(0.5 + Math.max(-0.5, Math.min(0.5, e.gamma / 50)), 0.5 + Math.max(-0.5, Math.min(0.5, (e.beta - 45) / 50))); };
  addEventListener('deviceorientation', ori); set(0.5, 0.5);
}

// ------------------------------------------------ the card sheet
function bars(c) { return `<div class="lg-st">${STATS.map(([a, b, ic], i) => `<div><span>${ic} ${LANG === 'ar' ? a : t(a)}</span><i><i style="width:${c.pw[i]}%"></i></i><b>${c.pw[i]}</b></div>`).join('')}</div>`; }
function openCard(id) {
  const c = LEG[id]; if (!c) return; seenCard(id); const n = legCount(id);
  if (!ready(c)) { U.toast(t('هذه البطاقة قادمة قريباً')); return; }
  const md = U.modal(`<div class="lg-sheet">${cardHtml(c, { big: 1, open: 1, noCount: 1 })}
    <div class="lg-info"><b>${esc(nm(c))}</b><small>${rarN(c.r)} · ${n ? t('لديك {n}', { n }) : t('لا تملكها بعد')}</small>${bars(c)}</div>
    ${n ? `<div class="lg-btns"><button class="btn-gold" data-lgx="mj"><img class="ici" src="ui/ic/showcard.webp" alt=""> ${t('اعرضها في المجلس')}</button>
      <button class="btn-ghost" data-lgx="pin">${shownCard() === id ? '✓ ' + t('بطاقتي المميزة') : t('اجعلها بطاقتي المميزة')}</button>
      ${n > 1 ? `<button class="btn-ghost" data-lgx="gift"><img class="ici" src="ui/ic/gift.webp" alt=""> ${t('أهدِ نسخة لصديق')}</button><button class="btn-ghost" data-lgx="melt"><img class="ici" src="ui/ic/convert.webp" alt=""> ${t('حوّل نسخة إلى {c} عملة', { c: MELT[c.r] })}</button>` : ''}</div>` : ''}</div>`, 'lgmodal');
  tilt($('.lc.big', md));
  md.onclick = ((e) => {
    const b = e.target.closest('[data-lgx]'); if (!b) return; const k = b.dataset.lgx;
    if (k === 'mj') showOff(id);
    if (k === 'pin') { setShown(id); U.sound('coin'); U.toast(t('أصبحت بطاقتك المميزة ✓')); openCard(id); }
    if (k === 'melt') { const got = melt(id); if (got) { U.sound('coin'); rewardFx(got, 0); } openCard(id); }
    if (k === 'gift') giftFlow(id);
  });
}
function showOff(id) {
  if (!U.inMajlis()) { setShown(id); U.toast(t('ادخل مجلساً أولاً.. حفظناها كبطاقتك المميزة')); return; }
  U.shareCard(id); U.closeModal(); U.sound('coin'); U.toast(t('عرضت بطاقتك في المجلس ✓'));
}
function giftFlow(id) {
  const fr = U.friends(); const c = LEG[id];
  const md = U.modal(`<div class="plist"><h3>${t('أهدِ {n} لصديق', { n: esc(nm(c)) })}</h3><div class="pl-rows">${fr.length ? fr.map((f) => `<button class="mrow" data-lgto="${esc(f.uid)}"><span class="frx"><b>${esc(f.name)}</b></span><em class="btn-gold sm">${t('أهدِ')}</em></button>`).join('') : `<p class="note">${t('ليس لديك أصدقاء بعد.. أضف أصدقاء من صفحة أصدقائي')}</p>`}</div></div><button class="btn-ghost" data-lgback>${t('رجوع')}</button>`, 'plmodal');
  md.onclick = ((e) => {
    if (e.target.closest('[data-lgback]')) { openCard(id); return; }
    const b = e.target.closest('[data-lgto]'); if (!b) return;
    if (!giveCard(id)) { U.toast(t('تحتاج نسخة مكررة لتهديها')); return; }
    U.dmSend(b.dataset.lgto, { k: 'cd', id }); U.sound('coin'); U.toast(t('أُرسلت البطاقة ✓')); openCard(id);
  });
}

// ------------------------------------------------ pack opening (legendary): the sealed pack floats; a tap charges it
// (it shakes and glows in the colour of the best card inside), it bursts open, and the cards land face down on a 3D ring.
// Spin the ring like the store; tap the front card to turn it over (its light burst shows its rarity).
const BEST = { c: 0, r: 1, u: 2 };
export const openPackFlow = (kind) => packFlow(kind);
async function packFlow(kind) {
  const blk = packBlock(kind); if (blk) { U.sound('error'); U.toast(t(blk)); return; }
  if (PACKS[kind].ad && !(await U.watchAd())) return;
  const r = openPack(kind); if (r.err) { U.sound('error'); U.toast(t(r.err)); return; }
  const best = r.ids.reduce((a, id) => (BEST[LEG[id].r] > BEST[a] ? LEG[id].r : a), 'c');
  const md = U.modal(`<div class="pko pko-${best}" data-pko>
    <div class="pko-rays"></div><div class="pko-flash"></div>
    <h3 class="pko-h">${t(PACKS[kind].name)}</h3>
    <div class="pko-stage"><img class="pko-burst" src="ui/pk/burst_${best}.webp" alt=""><div class="pko-pack" data-pkgo><img class="pko-img" src="${pkImg(PACKS[kind].img || kind)}" alt=""></div></div>
    <p class="pko-hint">${t('اضغط على الباكج لفتحه')}</p>
    <div class="pko-cards" hidden></div>
    <div class="pko-bar" hidden><button class="btn-ghost" data-pkall>${t('اكشف الكل')}</button><button class="btn-gold" data-lgdone hidden>${t('استلام')}</button></div></div>`, 'pkmodal sticky');
  [pkImg(PACKS[kind].img || kind, 'o'), pkImg(PACKS[kind].img || kind, 'e'), 'ui/hub/cards.webp', ...r.ids.map(cardImg)].forEach((u) => { const im = new Image(); im.src = u; }); // warm the pictures
  const box = md.querySelector('[data-pko]'), pack = md.querySelector('[data-pkgo]'), img = md.querySelector('.pko-img');
  U.sound('whoosh');
  let stage = 0, flipped = 0, ring = null;
  const done = new Set();
  const vib = (ms) => { try { if (navigator.vibrate && !P.noVib) navigator.vibrate(ms); } catch (er) { /* none */ } };
  function burstOpen() {
    if (stage) return; stage = 1;
    box.classList.add('charge'); U.sound('whoosh'); vib(30);
    setTimeout(() => { img.src = pkImg(PACKS[kind].img || kind, 'o'); box.classList.remove('charge'); box.classList.add('burst'); U.sound('boom'); U.sound('sparkle'); vib(best === 'u' ? [60, 40, 90] : 40); }, 900);
    setTimeout(() => { img.src = pkImg(PACKS[kind].img || kind, 'e'); box.classList.add('opened'); }, 1500);
    setTimeout(deal, 1900);
  }
  function deal() {
    const items = r.ids.map((id, i) => ({ name: t('بطاقة {n}', { n: i + 1 }), face: `<span class="pkback"><img src="ui/hub/cards.webp" alt=""></span>` }));
    ringReset('pkopen');
    const holder = md.querySelector('.pko-cards'); holder.hidden = false; holder.innerHTML = ringHtml(items, { key: 'pkopen', cls: 'pkring', noTitle: 1 });
    md.querySelector('.pko-bar').hidden = false; md.querySelector('.pko-hint').textContent = t('اضغط على البطاقة في المنتصف لتقلبها.. ولفّ الدائرة');
    box.classList.add('dealt'); U.sound('whoosh');
    ring = ringMount((i, el) => flip(i, el), () => U.sound('tick'), { key: 'pkopen', direct: true, maxW: 190, wFrac: 0.5 });
  }
  function flip(i, el) {
    if (done.has(i)) return;
    done.add(i);
    const id = r.ids[i], c = LEG[id], face = el.querySelector('.rface');
    el.classList.add('flipping');
    setTimeout(() => {
      face.querySelector('.pkback').outerHTML = `<img class="pkfx" src="ui/pk/burst_${c.r}.webp" alt="">${cardHtml(c, { open: 1, noCount: 1, attr: 'data-x' })}${isNewCard(id) ? `<span class="lc-new">${t('جديد')}</span>` : ''}`;
      el.classList.remove('flipping'); el.classList.add('flipped', 'fr-' + c.r); el.setAttribute('aria-label', nm(c));
      U.sound(c.r === 'u' ? 'fanfare' : c.r === 'r' ? 'chime' : 'tap');
      if (c.r === 'u') { box.classList.remove('ufx'); void box.offsetWidth; box.classList.add('ufx'); vib([50, 40, 120]); } else if (c.r === 'r') vib(25);
      if (++flipped === r.ids.length) { md.querySelector('[data-lgdone]').hidden = false; md.querySelector('[data-pkall]').hidden = true; md.querySelector('.pko-hint').textContent = summary(); }
      else setTimeout(() => { const nx = r.ids.findIndex((x, k) => !done.has(k) && k > i); const k2 = nx >= 0 ? nx : r.ids.findIndex((x, k) => !done.has(k)); if (k2 >= 0 && ring) ring.goTo(k2); }, c.r === 'c' ? 450 : 900);
    }, 200);
  }
  const summary = () => { const n = { c: 0, r: 0, u: 0 }; r.ids.forEach((id) => n[LEG[id].r]++); return [['u', 'نادر جداً'], ['r', 'نادر'], ['c', 'عادي']].filter(([k]) => n[k]).map(([k, x]) => `${t(x)} ×${n[k]}`).join(' · '); };
  md.onclick = (e) => {
    if (e.target.closest('[data-lgdone]')) { U.closeModal(); U.render(); return; }
    if (e.target.closest('[data-pkgo]')) { burstOpen(); return; }
    if (e.target.closest('[data-pkall]')) { // turn the rest over one after another
      const left = r.ids.map((x, k) => k).filter((k) => !done.has(k)); e.target.closest('[data-pkall]').hidden = true;
      left.forEach((k, j) => setTimeout(() => { if (ring) { ring.goTo(k); flip(k, ring.cards[k]); } }, j * 520));
    }
  };
}

// ------------------------------------------------ the duel against the computer
function duelFlow() {
  const mine = legOwned().sort(byRarity); if (mine.length < 3) { U.toast(t('تحتاج 3 بطاقات على الأقل.. افتح الباكج اليومي')); return; }
  const pick = new Set(mine.slice(0, 3).map((c) => c.id));
  const draw = () => {
    const md = U.modal(`<div class="lg-pick"><h3>${t('اختر 3 بطاقات للمواجهة')}</h3><div class="lg-row wrap">${mine.map((c) => cardHtml(c, { sel: pick.has(c.id), attr: `data-lgp="${c.id}"`, noCount: 1 })).join('')}</div>
      <button class="btn-gold" data-lgstart ${pick.size === 3 ? '' : 'disabled'}>${t('ابدأ المواجهة')}</button></div>`, 'lgmodal');
    md.onclick = ((e) => {
      const b = e.target.closest('[data-lgp]'); if (b) { const id = b.dataset.lgp; if (pick.has(id)) pick.delete(id); else if (pick.size < 3) pick.add(id); draw(); return; }
      if (e.target.closest('[data-lgstart]') && pick.size === 3) play([...pick]);
    });
  };
  draw();
}
function play(hand) {
  const lv = legOwned().length > 25 ? 3 : legOwned().length > 10 ? 2 : 1, bot = botHand(lv), st = [0, 1, 2].sort(() => Math.random() - 0.5);
  let round = 0, me = 0, him = 0; const left = [...hand], bleft = [...bot];
  const step = (msg) => {
    const s = STATS[st[Math.min(round, 2)]];
    const md = U.modal(`<div class="lg-duelbox"><div class="lg-score"><span>${t('أنت')} <b>${me}</b></span><i>${t('الجولة {n}/3', { n: Math.min(round + 1, 3) })}</i><span><b>${him}</b> ${t('الحاسوب')}</span></div>
      ${msg || ''}${round < 3 ? `<h3>${t('الصفة')}: ${s[2]} ${LANG === 'ar' ? s[0] : t(s[0])}</h3><p class="note">${t('اختر بطاقة تلعب بها هذه الجولة')}</p><div class="lg-row wrap">${left.map((id) => cardHtml(LEG[id], { attr: `data-lgplay="${id}"`, noCount: 1 })).join('')}</div>` : ''}</div>`, 'lgmodal sticky');
    md.onclick = ((e) => {
      if (e.target.closest('[data-lgend]')) { U.closeModal(); U.render(); return; }
      if (e.target.closest('[data-lgagain]')) { duelFlow(); return; }
      const b = e.target.closest('[data-lgplay]'); if (!b) return;
      const id = b.dataset.lgplay, k = st[round]; left.splice(left.indexOf(id), 1);
      // the computer plays its best card for this stat half of the time, otherwise a random one
      bleft.sort((x, y) => LEG[y].pw[k] - LEG[x].pw[k]); const bi = Math.random() < 0.5 ? 0 : Math.floor(Math.random() * bleft.length), bid = bleft.splice(bi, 1)[0];
      const a = LEG[id].pw[k], z = LEG[bid].pw[k], w = a > z ? 1 : a < z ? -1 : 0; if (w > 0) me++; if (w < 0) him++; round++; U.sound(w > 0 ? 'coin' : w < 0 ? 'error' : 'tap');
      const vs = `<div class="lg-vs">${cardHtml(LEG[id], { open: 1, noCount: 1, attr: '' })}<div class="lg-vsn"><b>${a}</b><i>${w > 0 ? t('فزت بالجولة') : w < 0 ? t('خسرت الجولة') : t('تعادل')}</i><b>${z}</b></div>${cardHtml(LEG[bid], { open: 1, noCount: 1, attr: '' })}</div>`;
      if (round < 3) { step(vs); return; }
      const res = me > him ? 'win' : me < him ? 'lose' : 'draw', c = duelResult(res);
      step(vs + `<div class="lg-res ${res}"><h2>${res === 'win' ? t('فزت بالمواجهة! 🏆') : res === 'lose' ? t('خسرت المواجهة') : t('تعادل')}</h2><p>+${c} ${t('عملة')}</p>
        <div class="row2"><button class="btn-gold" data-lgagain>${t('العب مرة أخرى')}</button><button class="btn-ghost" data-lgend>${t('رجوع')}</button></div></div>`);
    });
  };
  step();
}

// ------------------------------------------------ the market: spares
function market() {
  const spare = legOwned().filter((c) => legCount(c.id) > 1).sort(byRarity);
  const md = U.modal(`<div class="lg-market"><h3>${t('سوق البطاقات والتبادل')}</h3><p class="note">${t('النسخة الأولى من كل بطاقة تبقى معك دائماً.. المكررة يمكنك إهداؤها أو تحويلها إلى عملات')}</p>
    ${spare.length ? `<div class="lg-row wrap">${spare.map((c) => cardHtml(c)).join('')}</div>` : `<p class="note">${t('لا توجد بطاقات مكررة بعد')}</p>`}
    <p class="note">${t('قيمة التحويل: عادي {a} · نادر {b} · نادر جداً {c} عملة', { a: MELT.c, b: MELT.r, c: MELT.u })}</p></div>`, 'lgmodal');
  md.onclick = ((e) => { const b = e.target.closest('[data-lc]'); if (b) openCard(b.dataset.lc); });
}
function chooser() {
  const mine = legOwned().sort(byRarity); if (!mine.length) { U.toast(t('ليس لديك بطاقات بعد.. افتح الباكج اليومي مجاناً')); return; }
  const md = U.modal(`<div class="lg-pick"><h3>${t('اختر البطاقة التي تعرضها')}</h3><div class="lg-row wrap">${mine.map((c) => cardHtml(c, { attr: `data-lgsh="${c.id}"`, noCount: 1 })).join('')}</div></div>`, 'lgmodal');
  md.onclick = ((e) => { const b = e.target.closest('[data-lgsh]'); if (b) showOff(b.dataset.lgsh); });
}

// ------------------------------------------------ clicks on the cards page
export function cardsClick(e) {
  const tg = e.target;
  const f = tg.closest('[data-lgf]'); if (f) { filt = f.dataset.lgf; U.sound('tap'); U.render(); return true; }
  const p = tg.closest('[data-lgpack]'); if (p && !p.disabled) { packFlow(p.dataset.lgpack); return true; }
  if (tg.closest('[data-lggems]')) { U.goShop && U.goShop('cards'); return true; }
  if (tg.closest('[data-lgshow]')) { chooser(); return true; }
  if (tg.closest('[data-lgarena]')) { U.sound('tap'); arenaHub(); return true; }
  if (tg.closest('[data-lgduel]')) { duelFlow(); return true; }
  if (tg.closest('[data-lgmarket]')) { market(); return true; }
  const c = tg.closest('.lg [data-lc]'); if (c) { openCard(c.dataset.lc); return true; }
  return false;
}
// a small card for chat lines and direct messages
export const miniCard = (id) => { const c = LEG[id]; return c ? `<span class="lc-mini lc-${c.r}" data-lcv="${c.id}">${ready(c) ? `<img src="${cardImg(c.id)}" alt="">` : ''}<b>${esc(nm(c))}</b><small>${stars(c.st)}</small></span>` : ''; };
export function viewCard(id) { if (LEG[id] && ready(LEG[id])) { const md = U.modal(`<div class="lg-sheet">${cardHtml(LEG[id], { big: 1, open: 1, noCount: 1 })}<div class="lg-info"><b>${esc(nm(LEG[id]))}</b><small>${rarN(LEG[id].r)}</small>${bars(LEG[id])}</div></div>`, 'lgmodal'); tilt($('.lc.big', md)); } }
export { shownCard };
export function packClick(tg) { const p = tg.closest('[data-lgpack]'); if (!p || p.disabled) return false; packFlow(p.dataset.lgpack); return true; }
