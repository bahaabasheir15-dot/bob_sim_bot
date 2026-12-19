// The store hub: a shelf of categories (like a real shop), each with filters, try-before-you-buy previews,
// the purchase history, pretty IDs and pinning a majlis to the top.
import { rollDice3D } from './dice3d.js';
import { P, save, me, isVip, owned, buy, wear, expiresIn, CATS, BGS, TOKENS, CARDS, HANGS, STICKERS, RIDES, FRAMES, DICE, BUBBLES, ENTRIES,
  ID_TIERS, idTier, idPrice, idList, buyId, myId, GIFTS, buyGift, bagCount, purchase, newReq, myPrice, sellInfo, sellItem } from './econ.js';
import { giftTier } from './economy.js';
import { GIFT_CATALOG, GIFT_PHASES, playGift3D } from './gift3d.js';
import { scene, cover, hang } from './art.js';
import { tokImg, pips as dPips } from './games/ludo.js';
import { arriveFx, arriveThumb, giftImg, giftFx as gift2d } from './fx.js';
import { gemPacksStore, packClick } from './legendsui.js';
import { still } from './shaders.js';
import { ringHtml, ringMount, RING } from './storering.js';
import { LEGENDS } from './legends.js';
const ID_SH = { common: 'ocean', rare: 'nebula', epic: 'silk', top: 'gold' };
const plate = (sh, w, h) => { const s = still(sh, w, h); return s ? `background-image:url(${s})` : ''; };
import { idFree, claimId } from './social.js';
import { t } from './i18n.js';
import { esc } from './games/util.js';

let U = null; // helpers from the app shell
export function storeInit(u) { U = u; }
export const SH = { q: '', type: 'all', sort: 'new', cat: '', filt: 'all', bgTier: 'b', idTab: 'sug', idSeed: Date.now() % 9973, idQ: '' };

const SHELF = [
  ['cards', '🃏', 'باكجات البطاقات'], ['gift', '🎁', 'الهدايا'], ['dice', '🎲', 'النرد'], ['lboard', '🎯', 'طاولات لودو'], ['tok', '♟️', 'قطع اللودو'], ['dom', '🁫', 'قطع الدومينو'], ['bubble', '💬', 'فقاعات الدردشة'],
  ['stk', '😺', 'ملصقات'], ['card', '🪪', 'بطاقة البروفايل'], ['pnl', '🔲', 'إطارات الأقسام'], ['hang', '🏮', 'المعلقات'],
  ['bg', '🎨', 'ثيم الغرفة'], ['id', '🆔', 'الـ ID المميز'], ['pin', '📌', 'تثبيت في الأعلى'],
  ['ride', '🏎️', 'مركبة ملكية'], ['ent', '✨', 'مؤثرات الدخول'], ['frame', '🖼️', 'الإطارات'],
  ['deco', '💫', 'زينة وخلفيات'], ['hist', '🧾', 'السجل'],
];
// each shelf: a gold 3D icon (from the line icons / game pictures) over its own soft light (a still of a live background)
const HUB_IC = { lboard: ['a', 'ludo4'], cards: ['c', 'golden_lion'], gift: ['i', 'gift'], dice: ['a', 'ludo'], tok: ['a', 'ludo4'], dom: ['a', 'domino'], bubble: ['i', 'chat'], stk: ['i', 'smile'], card: ['i', 'user'], pnl: ['i', 'crown'], hang: ['i', 'song'], bg: ['i', 'globe'],
  id: ['i', 'key'], pin: ['i', 'crown'], ride: ['i', 'wheel'], ent: ['i', 'door'], frame: ['i', 'cam'], deco: ['i', 'users'], hist: ['i', 'task'] };
const HUB_SH = ['royal', 'nebula', 'aurora', 'silk', 'ocean', 'gold', 'bokeh', 'crystal', 'sunset', 'royal', 'nebula', 'silk', 'aurora', 'gold', 'ocean'];
const HUB_IMG = new Set(['deco', 'hist', 'dice', 'gift', 'cards', 'tok', 'bubble', 'stk', 'hang', 'bg', 'card', 'pnl', 'id', 'pin', 'frame', 'ent', 'ride']);
function hubIcon(k, e) { if (HUB_IMG.has(k)) return `<img class="hubimg" src="ui/hub/${k}.webp" alt="">`; const x = HUB_IC[k]; if (!x) return e; if (x[0] === 'c') return `<img class="hubcard" src="cards/${x[1]}.webp" alt="">`; if (x[0] === 'a' && U.art) return U.art(x[1]) || e; return (U.I && U.I[x[1]]) || e; }
const FILTERS = [['all', 'الكل'], ['gems', 'الماس'], ['ev', 'الأحداث'], ['lux', 'الفاخر'], ['rec', 'الموصى به']];
const priceTag = (it, kind) => {
  if (owned(kind, it.id)) { const e = expiresIn(kind, it.id); return (P[kind] === it.id ? `<em class="cur">${t('مستخدم')}</em>` : `<em>${t('استخدم')}</em>`) + (e ? `<i class="exp">${t('{n} يوم', { n: e })}</i>` : ''); }
  if (it.ev) return `<em class="evp">${t('من الأحداث')}</em>`;
  if (it.vip) return '<em class="vipp">VIP</em>';
  const pr = myPrice(it), old = (v) => (pr.d ? `<s>${U.fmt(v)}</s>` : '');
  return it.g ? `<em${pr.d ? ' class="vipd"' : ''}><span class="gem"></span>${old(it.g)}${pr.g}</em>` : it.c ? `<em${pr.d ? ' class="vipd"' : ''}><span class="coin"></span>${old(it.c)}${U.fmt(pr.c)}</em>` : `<em>${t('مجاني')}</em>`;
};
// how one item looks on a shelf card
export function look(kind, it, big) {
  const id0 = it.id;
  if (kind === 'bg') return `<span class="pv-bg">${scene(id0)}${it.r ? '<i class="crownb">👑</i>' : ''}</span>`;
  if (kind === 'card') return `<span class="pv-card">${cover(id0) || '<span class="cv-plain"></span>'}<span class="pv-av">${U.avHtml({ ...me(), deco: '', vip: false }, big ? 46 : 30)}</span></span>`;
  if (kind === 'pnl') return `<span class="pv-pnl"><span class="fp-sec pnlpv${id0 ? ' pn-' + id0 : ''}"><h4><span>${t('اللعبة')}</span></h4><i></i><i></i></span></span>`;
  if (kind === 'hang') return `<span class="pv-hang">${hang(id0) || `<small>${t('بدون')}</small>`}</span>`;
  if (kind === 'tok') return `<svg class="pv-tok" viewBox="-1.5 -.85 3 1.25">${[0, 1, 2].map((c, i) => `<g transform="translate(${i - 1} 0)">${tokImg(id0, c)}</g>`).join('')}</svg>`;
  if (kind === 'stk') return `<span class="pv-stk">${it.e.slice(0, 4).map((e, i) => `<i style="animation-delay:${i * 0.2}s">${e}</i>`).join('')}</span>`;
  if (kind === 'ride') return `<span class="pv-ride">${it.fx ? `<img src="${arriveThumb(it.fx)}" alt="">` : `<small>${t('بدون')}</small>`}${it.img ? `<img class="rdimg" src="${it.img}" alt="">` : ''}</span>`;
  if (kind === 'ent') return `<span class="pv-ent"><span class="entry mini en-${id0 || 'x'}">${U.avHtml({ ...me(), deco: '', vip: false }, 22)}<b>${esc(P.name || t('لاعب'))}</b></span></span>`;
  if (kind === 'frame') return U.avHtml({ ...me(), deco: '', vip: false, frame: id0 }, big ? 80 : 54);
  if (kind === 'dom') return `<span class="g-dom pv-dom ds-${id0 || 'x'}"><span class="dom dbl"><span>${dPips(6)}</span><span>${dPips(3)}</span></span><span class="dom"><span>${dPips(5)}</span><span>${dPips(2)}</span></span></span>`;
  if (kind === 'dice') return it.pic ? `<img class="dpic" src="ui/dice/${id0}_pic.webp" alt="">` : `<span class="dice mini sk-${id0}" data-v="5">${U.pips(5)}</span>`;
  if (kind === 'lboard') return id0 ? `<img class="lbpic" src="ui/lb/${id0}_s.webp" alt="">` : `<span class="lbpic lbclassic"></span>`;
  if (kind === 'bubble') return `<span class="bubp bb-${id0}">${t('أهلا!')}</span>`;
  return '';
}
function pass(it) {
  const f = SH.filt;
  if (f === 'gems') return !!it.g; if (f === 'ev') return !!it.ev; if (f === 'lux') return !!(it.lux || it.vip || it.r || (it.g || 0) >= 80); if (f === 'rec') return !!(it.pop || it.n);
  return true;
}
function shelf(kind) {
  let list = CATS[kind] || [];
  if (kind === 'bg') list = list.filter((x) => (SH.bgTier === 'r' ? x.r : !x.r));
  list = list.filter(pass);
  const filt = kind === 'bg' ? `<div class="seg2"><button data-bgt="b" class="${SH.bgTier === 'b' ? 'on' : ''}">${t('الثيم الأساسي')}</button><button data-bgt="r" class="${SH.bgTier === 'r' ? 'on' : ''}">👑 ${t('ثيم رويال')}</button></div>` : '';
  const chips = `<div class="chips">${FILTERS.map(([k, n]) => `<button data-sfl="${k}" class="${SH.filt === k ? 'on' : ''}">${t(n)}</button>`).join('')}</div>`;
  const wide = kind === 'bg' ? 'tall' : kind === 'card' || kind === 'ent' || kind === 'hang' || kind === 'pnl' ? 'wide' : kind === 'lboard' ? 'tall' : '';
  return filt + chips + (list.length ? `<div class="shelf ${wide}">${list.map((it) => `<button class="sitem ${P[kind] === it.id && owned(kind, it.id) ? 'sel' : ''} ${it.n ? 'isnew' : ''}" data-sit="${kind}|${it.id}">
      <b class="sit-nm">${t(it.name)}</b><span class="sit-pv">${look(kind, it)}</span>${priceTag(it, kind)}${it.n ? '<i class="newb">NEW</i>' : ''}</button>`).join('')}</div>` : `<p class="note">${t('لا يوجد شيء هنا الآن')}</p>`)
    + (kind === 'bg' ? `<p class="note">${t('الثيم يصبح خلفية غرفتك ومجلسك.. ويراه كل من يدخل')}</p>` : kind === 'stk' ? `<p class="note">${t('تُرسل الملصقات كبيرة ومتحركة في الدردشة')}</p>` : kind === 'ride' ? `<p class="note">${t('عند دخولك أي غرفة أو مجلس تدخل بمركبتك')}</p>` : '');
}
// ------------------------------------------------ the catalog: search by name, filter by type, sort (one list for the whole store)
const TYPES = [['all', 'الكل'], ['gift', 'الهدايا'], ['frame', 'الإطارات'], ['stk', 'الملصقات'], ['vip', 'VIP']];
const SORTS = [['new', 'الجديد'], ['pop', 'الأكثر استخدامًا'], ['up', 'السعر ↑'], ['down', 'السعر ↓']];
const worth = (it) => (it.g || 0) * 50 + (it.c || 0) + (it.vip ? 1e6 : 0);
const TIER = { common: 'عادية', epic: 'ملحمية', mythic: 'أسطورية' };
function catalog() {
  let all = [];
  for (const g of GIFTS) all.push(['gift', { ...g, name: g.n, pop: g.ch >= 60 ? 1 : 0, n: g.spec ? 1 : 0 }]);
  for (const [kind, list] of Object.entries(CATS)) for (const it of list) if (it.id && !it.p) all.push([kind, it]);
  const ty = SH.type, q = SH.q.trim().toLowerCase();
  if (ty === 'vip') all = all.filter(([, it]) => it.vip); else if (ty !== 'all') all = all.filter(([k]) => k === ty);
  if (q) all = all.filter(([, it]) => (it.name || '').toLowerCase().includes(q) || t(it.name || '').toLowerCase().includes(q));
  const by = { new: (a, b) => (b[1].n || 0) - (a[1].n || 0), pop: (a, b) => (b[1].pop || 0) - (a[1].pop || 0), up: (a, b) => worth(a[1]) - worth(b[1]), down: (a, b) => worth(b[1]) - worth(a[1]) }[SH.sort];
  return all.map((x, i) => [x, i]).sort((a, b) => by(a[0], b[0]) || a[1] - b[1]).map(([x]) => x);
}
const giftTag = (g) => (bagCount(g.id) ? `<i class="exp"><img class="ici" src="ui/ic/bag.webp" alt="">×${bagCount(g.id)}</i>` : '') + `<em>${g.g ? `<span class="gem"></span>${g.g}` : `<span class="coin"></span>${U.fmt(g.c)}`}</em>`;
function card(kind, it) {
  if (kind === 'gift') return `<button class="sitem gitem ${it.n ? 'isnew' : ''}" data-sgift="${it.id}"><b class="sit-nm">${t(it.name)}</b><span class="sit-pv">${giftImg(it, 64)}</span>${giftTag(it)}${it.n ? '<i class="newb">NEW</i>' : ''}</button>`;
  const pv = kind === 'deco' ? U.avHtml({ ...me(), vip: false, deco: it.id }, 54) : kind === 'fx' ? `<span class="pv-fx">${U.fxHtml(it.id)}</span>` : kind === 'theme' || kind === 'av' ? `<small>${esc(it.name || it.id)}</small>` : look(kind, it);
  const attr = kind === 'deco' || kind === 'fx' ? `data-oc="${kind}|${it.id}"` : `data-sit="${kind}|${it.id}"`;
  return `<button class="sitem ${P[kind] === it.id && owned(kind, it.id) ? 'sel' : ''} ${it.n ? 'isnew' : ''}" ${attr}><b class="sit-nm">${t(it.name)}</b><span class="sit-pv">${pv}</span>${priceTag(it, kind)}${it.n ? '<i class="newb">NEW</i>' : ''}</button>`;
}
function searchBar() {
  return `<form class="srch" data-sq><input type="search" placeholder="${t('ابحث باسم العنصر…')}" data-sqv value="${esc(SH.q)}" dir="auto"><button class="btn-gold sm">${t('ابحث')}</button></form>
    <div class="chips" data-types>${TYPES.map(([k, n]) => `<button data-sty="${k}" class="${SH.type === k ? 'on' : ''}">${t(n)}</button>`).join('')}</div>`;
}
function catalogBody() {
  const list = catalog();
  return searchBar() + `<div class="sortr"><small>${t('{n} عنصر', { n: list.length })}</small><select data-ssort>${SORTS.map(([k, n]) => `<option value="${k}" ${SH.sort === k ? 'selected' : ''}>${t(n)}</option>`).join('')}</select>${SH.q || SH.type !== 'all' ? `<button class="btn-ghost sm" data-sclr>${t('مسح')}</button>` : ''}</div>`
    + (list.length ? `<div class="shelf">${list.map(([k, it]) => card(k, it)).join('')}</div>` : `<div class="st-empty"><i>🔎</i><b>${t('لا توجد نتائج')}</b><small>${t('جرّب كلمة أخرى أو امسح الفلتر')}</small><button class="btn-ghost sm" data-sclr>${t('مسح')}</button></div>`);
}
function giftShelf() {
  return `<p class="note">${t('اشترِ الهدايا من هنا لتبقى في حقيبتك.. وعند إرسال هدية تُؤخذ من الحقيبة أولاً')}</p><div class="shelf">${GIFTS.map((g) => card('gift', { ...g, name: g.n, n: g.spec ? 1 : 0 })).join('')}</div>`;
}
// the gift preview screen: a big picture, what it does, a live 3D preview with sound, then buy into the bag
async function giftOpen(id) {
  const g = GIFTS.find((x) => x.id === id); if (!g) return;
  const cf = GIFT_CATALOG[id] || {}, secs = ((cf.duration || 4000) / 1000).toFixed(1);
  let n = 1;
  const cost = (k) => (g.g ? `<span class="gem"></span>${g.g * k}` : `<span class="coin"></span>${U.fmt(g.c * k)}`);
  const c = U.modal(`<div class="ocv gpv"><h2>${t(g.n)}</h2><div class="gpv-img">${giftImg(g, 150)}<i class="gtier t-${cf.tier || 'common'}">${t(TIER[cf.tier] || TIER.common)}</i></div>
    <div class="gpv-info"><span>💖 +${g.ch} ${t('جاذبية')}</span><span>⏱ ${secs} ${t('ثانية')}</span>${bagCount(id) ? `<span><img class="ici" src="ui/ic/bag.webp" alt=""> ${t('في حقيبتك')} ×${bagCount(id)}</span>` : ''}</div>
    <div class="gph">${GIFT_PHASES.map(([k, end], i) => `<i data-gph="${k}"><small>${((cf.duration || 4000) * end / 1000).toFixed(1)}s</small><b>${t({ enter: 'دخول', appear: 'ظهور', ability: 'قدرة', peak: 'ذروة', exit: 'خروج' }[k])}</b></i>`).join('')}</div>
    <button class="btn-ghost" data-gplay>▶ ${t('شاهد الهدية بالصوت')}</button>
    <div class="qty">${[1, 5, 10].map((k) => `<button data-gq="${k}" class="${k === 1 ? 'on' : ''}">×${k}</button>`).join('')}</div>
    <button class="btn-gold" data-gbuy>${t('اشترِ للحقيبة')} · <span data-gcost>${cost(1)}</span></button>
    <button class="btn-ghost sm" data-mclose>${t('رجوع')}</button></div>`, 'pmodal');
  const q = (x) => c.querySelector(x);
  q('[data-mclose]').onclick = U.closeModal;
  c.querySelectorAll('[data-gq]').forEach((b) => { b.onclick = () => { n = +b.dataset.gq; c.querySelectorAll('[data-gq]').forEach((y) => y.classList.toggle('on', y === b)); q('[data-gcost]').innerHTML = cost(n); }; });
  q('[data-gplay]').onclick = () => {
    U.closeModal();
    // after the preview the player stays on the store page (the owner asked that the sheet does not open again)
    const back = () => { removeEventListener('gift-show-end', back); };
    if (playGift3D(id, t('معاينة'), { gift: t(g.n), preview: 1 })) addEventListener('gift-show-end', back);
    else { gift2d(g.fx, !!g.g, t(g.n)); setTimeout(back, 2600); } // no 3D on this phone: the 2D effect
  };
  q('[data-gbuy]').onclick = (e) => buyFlow(e.currentTarget, `${t(g.n)} ×${n}`, g.g ? t('{n} جوهرة', { n: g.g * n }) : t('{n} عملة', { n: g.c * n }), () => buyGift(g, n), () => { U.closeModal(); U.render(); });
}
// one purchase flow for the whole store: confirm, then a loading button (a second tap does nothing), a request id, a short success message
export async function buyFlow(btn, name, costTxt, doBuy, done) {
  if (btn.classList.contains('is-loading')) return;
  if (!(await U.ask(t('هل تشتري «{n}» مقابل {c}؟', { n: name, c: costTxt }), t('اشترِ')))) return;
  const req = newReq(); btn.classList.add('is-loading'); btn.disabled = true;
  const err = await purchase(req, doBuy);
  btn.classList.remove('is-loading'); btn.disabled = false;
  if (err) { U.sound('error'); U.toast('⚠️ ' + t(err)); return false; }
  U.sound('coin'); U.confetti(); U.toast('✓ ' + t('تم الشراء: {n}', { n: name })); if (done) done(); return true;
}
// ------------------------------------------------ pretty IDs
function idsBody() {
  const tabs = [['sug', 'مقترح'], ['top', 'الأفضل'], ['epic', 'ملحمي'], ['rare', 'نادر'], ['common', 'شائع']];
  let list = idList(SH.idSeed + 7 * tabs.findIndex(([k]) => k === SH.idTab));
  if (SH.idTab !== 'sug') { const more = []; for (let k = 1; more.length < 12 && k < 40; k++) for (const v of idList(SH.idSeed + k * 13)) if (idTier(v) === SH.idTab && !more.includes(v)) more.push(v); list = more; }
  return `<div class="idme ${P.vid ? 'vid' : ''}" style="${plate(P.vid ? 'gold' : 'crystal', 360, 150)}"><i class="cv-sweep"></i><span class="idav">${U.avHtml(me(), 52)}</span><b>ID: <span class="${P.vid ? 'idgold' : ''}">${esc(myId())}</span></b>${P.vid ? `<small>${t('الـ ID الأصلي')}: ${P.uid}</small>` : ''}</div>
    <form class="srch" data-idq><input inputmode="numeric" maxlength="10" placeholder="${t('ابحث عن الـ ID الذي تريده')}" data-idv value="${esc(SH.idQ)}"><button class="btn-gold sm">${t('ابحث')}</button></form>
    <div class="chips">${tabs.map(([k, n]) => `<button data-idt="${k}" class="${SH.idTab === k ? 'on' : ''}">${t(n)}</button>`).join('')}</div>
    <div class="ids">${list.map((v) => { const tr = idTier(v); return `<button class="idc id-${tr}" style="${plate(ID_SH[tr] || 'ocean', 200, 110)}" data-idb="${v}"><i class="cv-sweep"></i><img class="idbadge" src="ui/ic/idb_${tr}.webp" alt=""><b><i>ID</i><span class="idnum">${v}</span></b><em><span class="gem"></span>${U.fmt(idPrice(v))}</em></button>`; }).join('')}</div>
    <button class="btn-ghost sm" data-idre>↻ ${t('أرقام أخرى')}</button>
    <p class="note">${t('يظهر الـ ID المميز بدلاً من رقمك ويستطيع أصدقاؤك البحث عنك به. الأسعار: شائع {a} · نادر {b} · ملحمي {c} · الأفضل {d} جوهرة', { a: ID_TIERS.common.g, b: ID_TIERS.rare.g, c: ID_TIERS.epic.g, d: ID_TIERS.top.g })}</p>`;
}
async function idBuy(v) {
  v = String(v).replace(/\D/g, ''); if (v.length < 5 || v.length > 10 || v[0] === '0') { U.toast(t('الـ ID من 5 إلى 10 أرقام ولا يبدأ بصفر')); return; }
  if (v === P.vid) { U.toast(t('هذا هو الـ ID الخاص بك')); return; }
  const tr = idTier(v), g = idPrice(v);
  U.toast(t('نتحقق من توفره…'));
  const free = await idFree(v); if (!free) { U.toast(t('هذا الـ ID محجوز.. جرّب غيره')); return; }
  if (!(await U.ask(t('الـ ID {v} ({k}) متاح! هل تشتريه مقابل {g} جوهرة؟', { v, k: t(ID_TIERS[tr].name), g }), t('اشترِ')))) return;
  const err = await purchase(newReq(), () => buyId(v)); if (err) { U.toast('⚠️ ' + t(err)); return; }
  claimId(v); U.sound('win'); U.confetti(); U.toast(t('مبارك! أصبح الـ ID الخاص بك {v}', { v })); U.render();
}
// ------------------------------------------------ the page

// ---------------------------------------------------------------- the 3D ring of sections
// one line per section: add a section here (and its page in storePage) and it joins the ring.
// count() reads the live catalogue; if a list is not ready yet, the demo number in FALLBACK is shown instead.
const FALLBACK = { cards: 6, gift: 80, dice: 8, tok: 8, dom: 6, bubble: 10, stk: 12, card: 10, hang: 10, bg: 12, ride: 8, ent: 8, frame: 12, deco: 10 };
const COUNT = { gift: () => GIFTS.length, cards: () => LEGENDS.length, hist: () => P.hist.length };
function ringCount(k) {
  try { const f = COUNT[k]; const n = f ? f() : CATS[k] ? CATS[k].length : null; if (Number.isFinite(n) && n >= 0) return n; } catch (er) { /* the list is not ready */ }
  return FALLBACK[k] ?? null;
}
const SUBTXT = { id: 'أرقام مميزة', pin: 'لمجلسك', hist: '{n} عملية', cards: '{n} بطاقة' };
function ringItems() {
  return SHELF.map(([k, e, n], i) => {
    const c = ringCount(k), bg = still(HUB_SH[i % HUB_SH.length], 120, 160);
    const sub = SUBTXT[k] ? t(SUBTXT[k], { n: U.fmt(c || 0) }) : c !== null ? t('{n} عنصر', { n: U.fmt(c) }) : '';
    return { k, icon: hubIcon(k, e), name: t(n), sub, bg: bg ? `background-image:linear-gradient(180deg,rgba(32,16,78,.15),rgba(14,6,40,.88)),url(${bg})` : '' };
  });
}
let lastTick = 0;
export function storeMount() {
  if (SH.cat || SH.q || SH.type !== 'all') return;
  ringMount((i) => { SH.cat = SHELF[i][0]; SH.filt = 'all'; U.sound('tap'); U.render(); U.top(); }, () => {
    const now = performance.now(); if (now - lastTick < 70) return; lastTick = now;
    U.sound('tick'); try { if (navigator.vibrate && !P.noVib) navigator.vibrate(6); } catch (er) { /* no vibration */ }
  });
}
export { RING };

export function storePage() {
  if (!SH.cat && (SH.q || SH.type !== 'all')) return catalogBody();
  if (!SH.cat) return searchBar() + ringHtml(ringItems()) + `
    <div class="row2"><button class="btn-ghost" data-stab="coins"><span class="coin"></span>${t('عملات')}</button><button class="btn-ghost" data-stab="gems"><span class="gem"></span>${t('جواهر')}</button><button class="btn-ghost" data-stab="vip">VIP 👑</button></div>`;
  const nm = (SHELF.find(([k]) => k === SH.cat) || [])[2] || '';
  const head = `<div class="shead ringin"><button class="ic" data-scat="" aria-label="${t('رجوع')}">${U.I.back}</button><b>${t(nm)}</b></div>`;
  if (SH.cat === 'id') return head + idsBody();
  if (SH.cat === 'pin') return head + U.pinPage();
  if (SH.cat === 'hist') return head + (P.hist.length ? `<div class="hist">${P.hist.map((h) => `<div><b>${esc(t(h.name))}</b><small>${U.ago(h.t)}</small><em class="${h.sell ? 'sold' : ''}">${h.sell ? '+' : ''}${h.g ? `<span class="gem"></span>${Math.abs(h.g)}` : `<span class="coin"></span>${U.fmt(Math.abs(h.c))}`}${h.sell ? ' · ' + t('بيع') : ''}</em></div>`).join('')}</div>` : `<p class="note">${t('لم تشترِ شيئاً بعد')}</p>`);
  if (SH.cat === 'deco') return head + U.decoShop();
  if (SH.cat === 'gift') return head + giftShelf();
  if (SH.cat === 'cards') return head + gemPacksStore();
  return head + shelf(SH.cat);
}
// a bigger preview before buying
async function itemOpen(kind, id0) {
  const it = (CATS[kind] || []).find((x) => x.id === id0); if (!it) return;
  const has = owned(kind, id0);
  const pv = kind === 'bg' ? `<div class="bigpv bg">${scene(id0, true)}${hang(P.hang)}<div class="bgseats">${[...Array(10)].map(() => '<i></i>').join('')}</div></div>`
    : kind === 'card' ? `<div class="bigpv">${U.profileCard({ ...me(), card: id0 }, false)}</div>`
      : kind === 'hang' ? `<div class="bigpv bg">${scene(P.bg, true)}${hang(id0)}</div>`
        : kind === 'ride' ? `<div class="bigpv ridepv">${it.fx ? `<img class="ridepic" src="${arriveThumb(it.fx, 320, 200)}" alt="">${it.img ? `<img class="rdimg big" src="${it.img}" alt="">` : ''}` : scene(P.bg)}${it.fx ? '' : `<div class="ridein"><span>${U.avHtml(me(), 30)}<b>${esc(P.name)}</b></span></div>`}</div>`
          : kind === 'dice' ? `<div class="bigpv dicepv" data-dpv><div class="dpvimg">${look(kind, it, true)}</div></div><button class="btn-ghost sm dpvbtn" data-dpvgo>▶ ${t('معاينة الحركة')}</button>`
          : kind === 'stk' ? `<div class="bigpv stkpv">${it.e.map((e, i) => `<i style="animation-delay:${i * 0.15}s">${e}</i>`).join('')}</div>`
            : `<div class="bigpv sm">${look(kind, it, true)}</div>`;
  const pr = myPrice(it), si = has ? sellInfo(kind, id0) : null;
  const cost = it.vip ? 'VIP' : it.g ? `<span class="gem"></span>${pr.g}` : it.c ? `<span class="coin"></span>${U.fmt(pr.c)}` : '';
  const sellH = si ? `<div class="sellbox"><p>${t('بيع: {a}% من سعر الشراء ناقص عمولة {f}%', { a: 65, f: 15 })}</p><button class="btn-ghost sm" data-isell><span class="${si.cur === 'g' ? 'gem' : 'coin'}"></span>+${U.fmt(si.q.net)} · ${t('بِع')}</button></div>` : '';
  const c = U.modal(`<div class="ocv"><h2>${t(it.name)}</h2>${pv}
    ${has ? (P[kind] === id0 ? `<button class="btn-ghost" data-iun>${t('أزله')}</button>` : `<button class="btn-gold" data-iuse>${t('استخدم')}</button>`) : it.ev ? `<p class="note">${t('يُحصل عليه من الأحداث وتسجيل الدخول')}</p>` : `<button class="btn-gold" data-ibuy>${t('اشترِ')} · ${cost}</button>`}
    ${pr.d && !has ? `<p class="note vipnote">👑 ${t('خصم VIP {d}%', { d: pr.d })}</p>` : ''}${sellH}
    <button class="btn-ghost sm" data-mclose>${t('رجوع')}</button></div>`, 'pmodal');
  const q = (s) => c.querySelector(s);
  if (q('[data-isell]')) q('[data-isell]').onclick = async () => {
    if (!(await U.confirm(t('تبيع {n} وتسترد {v}؟', { n: t(it.name), v: U.fmt(si.q.net) })))) return;
    const er = sellItem(kind, id0); if (er) { U.toast(t(er)); return; } U.sound('coin'); U.toast(t('تم البيع ✓')); U.closeModal(); U.render();
  };
  if (kind === 'dice') { const host = q('[data-dpv]'), go = () => { host.classList.add('on'); U.sound('tap'); rollDice3D(host, 1 + Math.floor(Math.random() * 6), id0, () => {}); setTimeout(() => host.classList.remove('on'), it.fx ? 5200 : 2900); }; q('[data-dpvgo]').onclick = go; setTimeout(go, 350); }
  if (kind === 'ride' && it.fx) setTimeout(() => arriveFx(it.fx, `${P.name || ''} ${t('وصل')}`, it.img), 250);
  q('[data-mclose]').onclick = U.closeModal;
  const use = () => { wear(kind, id0); U.closeModal(); U.render(); U.toast(t('تم الارتداء ✓')); };
  if (q('[data-iuse]')) q('[data-iuse]').onclick = use;
  if (q('[data-iun]')) q('[data-iun]').onclick = () => { wear(kind, ''); U.closeModal(); U.render(); };
  if (q('[data-ibuy]')) q('[data-ibuy]').onclick = (e) => {
    if (it.vip && !isVip()) { U.closeModal(); U.goShop('vip'); U.toast(t('هذا لأعضاء VIP')); return; }
    buyFlow(e.currentTarget, t(it.name), it.g ? t('{n} جوهرة', { n: pr.g }) : t('{n} عملة', { n: pr.c }), () => buy(kind, it), () => { wear(kind, id0); U.closeModal(); U.render(); });
  };
}
export function storeClick(tg) {
  if (SH.cat === 'cards' && packClick(tg)) return true;
  const sg = tg.closest('[data-sgift]'); if (sg) { U.sound('tap'); giftOpen(sg.dataset.sgift); return true; }
  const sty = tg.closest('[data-sty]'); if (sty) { SH.type = sty.dataset.sty; SH.cat = ''; U.sound('tap'); U.render(); return true; }
  if (tg.closest('[data-sclr]')) { SH.q = ''; SH.type = 'all'; U.render(); return true; }
  const sc = tg.closest('[data-scat]'); if (sc) { SH.cat = sc.dataset.scat; SH.filt = 'all'; U.sound('tap'); U.render(); U.top(); return true; }
  const fl = tg.closest('[data-sfl]'); if (fl) { SH.filt = fl.dataset.sfl; U.render(); return true; }
  const bt = tg.closest('[data-bgt]'); if (bt) { SH.bgTier = bt.dataset.bgt; U.render(); return true; }
  const si = tg.closest('[data-sit]'); if (si) { const [k, id0] = si.dataset.sit.split('|'); U.sound('tap'); itemOpen(k, id0); return true; }
  const it2 = tg.closest('[data-idt]'); if (it2) { SH.idTab = it2.dataset.idt; U.render(); return true; }
  if (tg.closest('[data-idre]')) { SH.idSeed = (SH.idSeed * 7 + 13) % 9973; U.render(); return true; }
  const ib = tg.closest('[data-idb]'); if (ib) { idBuy(ib.dataset.idb); return true; }
  return false;
}
export function storeChange(el) { if (!el.matches('[data-ssort]')) return false; SH.sort = el.value; U.render(); return true; }
export function storeSubmit(f) {
  if (f.matches('[data-sq]')) { SH.q = f.querySelector('[data-sqv]').value.slice(0, 30); SH.cat = ''; U.render(); return true; }
  if (!f.matches('[data-idq]')) return false;
  const v = f.querySelector('[data-idv]').value.replace(/\D/g, ''); SH.idQ = v; if (v) idBuy(v); return true;
}
