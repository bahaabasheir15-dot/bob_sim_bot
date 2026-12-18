// The lucky wheel: a royal 3D wheel (tilted, on its stand) with 12 prize slices drawn from ui/wh pictures.
// Spin with a button, a tap on the gold centre or a swipe across the wheel. The prize is chosen by econ.spin()
// first; the wheel then turns 5-6 times and eases out exactly on that slice, ticking at every spoke.
import { P, WHEEL, wheelOdds, SPIN_GEMS, wheelState, spin, isVip } from './econ.js';
import { rewardFx } from './rewardfx.js';
import { t } from './i18n.js';
import { esc } from './games/util.js';

let U = null; // modal, closeModal, sound, toast, watchAd, topbar, render, fmt, I, openPackFlow
export function wheelInit(u) { U = u; }

const N = WHEEL.length, SL = 360 / N; // the slice under the pointer: centre at SL/2 + i*SL (clockwise from the top)
const BIG = new Set(['chest', 'gempile', 'pack', 'orb', 'frame']);
let rot = 0; // the disc angle, kept between openings

function label(x) {
  if (x.k === 'c') return U.fmt(x.v);
  if (x.k === 'g') return `${x.v}<i class="gem"></i>`;
  if (x.k === 'luck') return t('حظ أوفر');
  if (x.k === 'jack') return t('الكبرى');
  if (x.k === 'gift') return t('هدية');
  if (x.k === 'pack') return t('باكج');
  if (x.k === 'again') return t('لفة أخرى');
  return t('{n} أيام', { n: x.days });
}
const prizeName = (x) => ({ c: t('{n} عملة', { n: U.fmt(x.v || 0) }), luck: t('حظ أوفر'), g: t('{n} جوهرة', { n: x.v }), jack: t('الجائزة الكبرى'), gift: t('هدية'), pack: t('باكج بطاقات'),
  again: t('لفة مجانية أخرى'), ent: t('مؤثر دخول لمدة {n} أيام', { n: x.days }), frame: t('إطار لمدة {n} أيام', { n: x.days }) }[x.k]);

function btns() {
  const w = wheelState();
  return `${w.free ? `<button class="btn-gold" data-spin="free">${t('لفة مجانية')}</button>` : ''}${w.ad ? `<button class="btn-ad" data-spin="ad">${U.I.play}${t('لفة بإعلان')}</button>` : ''}<button class="btn-ghost" data-spin="gems"><span class="gem"></span>${SPIN_GEMS} ${t('لفة')}</button>`;
}
function oddsHtml() {
  const o = wheelOdds();
  return `<div class="wh-odds">${WHEEL.map((x, i) => `<div><img src="ui/wh/${x.img}.webp" alt=""><span>${prizeName(x)}</span><b>${Math.round(o[i] * 1000) / 10}%</b></div>`).join('')}
    ${isVip() ? `<p class="note">${t('VIP: العملات والجواهر ×2')}</p>` : ''}</div>`;
}

export function wheelModal() {
  const prizes = WHEEL.map((x, i) => `<div class="wh-p" style="transform:rotate(${SL / 2 + i * SL}deg)"><span><img src="ui/wh/${x.img}.webp" alt=""><b>${label(x)}</b></span></div>`).join('');
  const c = U.modal(`<div class="whl">
    <h3 class="whl-h">${t('عجلة الحظ')}</h3>
    <div class="wh-stage"><div class="wh-tilt">
      <img class="wh-stand" src="ui/wh/stand.webp" alt="">
      <div class="wh-wheel" data-wwheel>
        <div class="wh-disc" data-wdisc style="transform:rotate(${rot}deg)"><img class="wh-discimg" src="ui/wh/disc.webp" alt="">${prizes}</div>
        <div class="wh-bulbs">${Array.from({ length: 24 }, (_, i) => `<i style="transform:rotate(${i * 15}deg)"></i>`).join('')}</div>
        <button class="wh-hub" data-whub aria-label="${t('لف العجلة')}"><img src="ui/wh/hub.webp" alt=""></button>
        <img class="wh-ptr" data-wptr src="ui/wh/pointer.webp" alt="">
      </div></div></div>
    <img class="wh-burst" data-wburst src="ui/wh/b1.webp" alt="">
    <div class="wh-res" data-wres><small>${t('اسحب العجلة أو اضغط على المنتصف')}</small></div>
    <div class="wbtns" data-wbtns>${btns()}</div>
    <div class="wh-foot"><button class="btn-ghost sm" data-wodds>${t('الاحتمالات')}</button><button class="btn-ghost sm" data-mclose>${t('رجوع')}</button></div>
    <div data-woddsbox hidden>${oddsHtml()}</div></div>`, 'whmodal sticky');
  const $ = (s) => c.querySelector(s);
  const disc = $('[data-wdisc]'), ptr = $('[data-wptr]'), res = $('[data-wres]'), burst = $('[data-wburst]');
  let busy = false;

  async function go(how) {
    if (busy) return;
    if (how === 'ad' && !(await U.watchAd())) return;
    const r = spin(how);
    if (!r) { U.sound('error'); U.toast(how === 'gems' ? t('الجواهر غير كافية') : t('انتهت اليوم')); return; }
    busy = true; c.classList.add('spinning'); $('[data-wbtns]').innerHTML = btns(); U.topbar();
    res.innerHTML = `<small>${t('حظاً سعيداً..')}</small>`; U.sound('whoosh');
    // aim: the slice centre with a little random offset, after 5-6 full turns
    const jitter = (Math.random() - 0.5) * SL * 0.6, want = -(SL / 2 + r.i * SL + jitter);
    let to = want + 360 * Math.ceil((rot - want) / 360); to += 360 * (5 + Math.floor(Math.random() * 2));
    const from = rot, dur = 5200 + Math.random() * 700, t0 = performance.now();
    let lastSpoke = Math.floor(from / SL);
    const ease = (x) => 1 - Math.pow(1 - x, 4); // fast start, long soft stop
    function frame(now) {
      if (!c.isConnected) { rot = to; return; }
      const x = Math.min(1, (now - t0) / dur), a = from + (to - from) * ease(x);
      disc.style.transform = `rotate(${a.toFixed(2)}deg)`;
      const sp = Math.floor(a / SL);
      if (sp !== lastSpoke) { lastSpoke = sp; U.sound('tick'); ptr.classList.remove('flick'); void ptr.offsetWidth; ptr.classList.add('flick'); }
      if (x < 1) requestAnimationFrame(frame); else { rot = to % 360; disc.style.transform = `rotate(${rot}deg)`; land(r); }
    }
    requestAnimationFrame(frame);
  }
  function land(r) {
    const x = WHEEL[r.i], big = r.jack ? 3 : BIG.has(x.img) ? 2 : 1;
    burst.src = `ui/wh/b${big}.webp`; c.classList.remove('spinning', 'won'); void c.offsetWidth; c.classList.add('won', 'won' + big);
    const pdisc = disc.querySelectorAll('.wh-p')[r.i]; if (pdisc) pdisc.classList.add('hit');
    try { if (navigator.vibrate && !P.noVib) navigator.vibrate(big === 3 ? [80, 50, 140] : big === 2 ? 60 : 30); } catch (er) { /* none */ }
    let txt = prizeName(x);
    if (r.item) txt = `${t(r.item.kind === 'ent' ? 'مؤثر دخول' : 'إطار')}: ${esc(t(r.item.name))} · ${t('{n} أيام', { n: r.item.days })}`;
    else if (r.gift) txt = `${t('هدية')}: ${esc(t(r.gift.name))} (${t('في حقيبتك')})`;
    else if (r.c && r.g) txt = `${U.fmt(r.c)} ${t('عملة')} + ${r.g} ${t('جوهرة')}`;
    else if (r.c) txt = t('{n} عملة', { n: U.fmt(r.c) });
    else if (r.g) txt = t('{n} جوهرة', { n: r.g });
    res.innerHTML = `<img src="ui/wh/${x.img}.webp" alt=""><div><small>${x.k === 'luck' ? t('حظ أوفر المرة القادمة') : t('ربحت')}</small><b>${txt}</b></div>`;
    U.sound(big === 3 ? 'fanfare' : big === 2 ? 'chime' : 'win');
    if (r.c || r.g) rewardFx(r.c, r.g, t('عجلة الحظ'));
    U.topbar();
    setTimeout(() => {
      busy = false; c.classList.remove('spinning'); if (pdisc) pdisc.classList.remove('hit');
      const b = c.querySelector('[data-wbtns]'); if (b) b.innerHTML = btns();
      if (r.pack && c.isConnected) { U.closeModal(); U.openPackFlow('wheel'); }
    }, r.pack ? 1500 : 900);
  }

  c.onclick = (e) => {
    const b = e.target.closest('[data-spin]'); if (b) { go(b.dataset.spin); return; }
    if (e.target.closest('[data-whub]')) { const w = wheelState(); if (w.free) go('free'); else { U.sound('tap'); U.toast(t('استخدم زر الإعلان أو الجواهر للفة جديدة')); } return; }
    if (e.target.closest('[data-wodds]')) { const o = c.querySelector('[data-woddsbox]'); o.hidden = !o.hidden; return; }
    if (e.target.closest('[data-mclose]')) { U.closeModal(); U.render(); }
  };
  // a swipe across the wheel spins it (the free spin when there is one)
  const wh = $('[data-wwheel]'); let sw = null;
  wh.addEventListener('pointerdown', (e) => { sw = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  wh.addEventListener('pointerup', (e) => {
    if (!sw) return; const d = Math.hypot(e.clientX - sw.x, e.clientY - sw.y), dt = performance.now() - sw.t; sw = null;
    if (d > 60 && dt < 600) { const w = wheelState(); if (w.free) go('free'); else { U.sound('tap'); U.toast(t('استخدم زر الإعلان أو الجواهر للفة جديدة')); } }
  });
}
