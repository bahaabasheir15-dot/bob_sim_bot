// لَمّة — the app shell: home, shop, profile, settings, the room screen and the match result.
import { RM, NET, meIdx, p2pOn, act, pickGame, toLobby, leave, hostRoom, joinRoom, botRoom, QUICK, EMOJI, AUDIO, TUNES,
  audio, talking, mic, speaker, volume, tune, song, musicStop, chat, react, gift, muteThem } from './room.js';
import { GAMES } from './games/index.js';
import { P, save, level, lvlProgress, isVip, vipDays, me, reward, dailyState, claimDaily, DAILY, adsLeft, adWatched, AD_COINS,
  AVATARS, FRAMES, THEMES, GEM_PACKS, COIN_PACKS, VIP_PRICE, buy, owned, coinPack, vipTrial,
  DICE, BUBBLES, ENTRIES, GIFTS, payGift, gotGift, WHEEL, SPIN_GEMS, wheelState, spin, MISSIONS, MISSION_BONUS, missions, track, claimMission, claimBonus, missionsReady, metPlayer,
  DECOS, EFFECTS, BUNDLES, bundleFull, buyBundle, toggleFav, ageOf, zodiac, isBirthday, birthdayGift, BDAY_GIFT } from './econ.js';
import { avatar, fxHtml } from './look.js';
import { SOC, socialStart, publishMe, fetchCard, fetchBoard, askFriend, acceptFriend, declineFriend, removeFriend, invite, block, unblock, toggleMute, isFriend, isOnline, lastSeen } from './social.js';
import { showRewarded, testAds, setTestAds } from './ads.js';
import { esc } from './games/util.js';
import { t, LANG, LANGS, setLang, applyDir, hasLang } from './i18n.js';
import { I, GAME_ART } from './icons.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const on = (el, ev, f) => el && el.addEventListener(ev, f);
const fmt = (n) => (n >= 10000 ? (n / 1000).toFixed(n >= 100000 ? 0 : 1) + 'K' : String(n));

// ------------------------------------------------ sounds
function beep(f, d = 0.12, type = 'sine', v = 0.18, when = 0) {
  if (!P.sound) return;
  try {
    const ac = audio(), t = ac.currentTime + when, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + d + 0.02);
  } catch (e) { /* no audio */ }
}
const SND = {
  tap: () => beep(660, 0.05, 'triangle', 0.1),
  letter: () => { beep(523, 0.09, 'triangle'); beep(784, 0.14, 'triangle', 0.18, 0.08); },
  good: () => { beep(659, 0.1, 'square', 0.08); beep(880, 0.1, 'square', 0.08, 0.09); beep(1319, 0.2, 'square', 0.08, 0.18); },
  bad: () => { beep(330, 0.14, 'sawtooth', 0.08); beep(220, 0.24, 'sawtooth', 0.08, 0.12); },
  join: () => { beep(440, 0.08); beep(660, 0.14, 'sine', 0.18, 0.08); },
  coin: () => { beep(988, 0.06, 'square', 0.07); beep(1319, 0.16, 'square', 0.07, 0.06); },
  msg: () => beep(880, 0.06, 'sine', 0.1),
  win: () => [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.18, 'triangle', 0.16, i * 0.12)),
  lose: () => [392, 330, 262].forEach((f, i) => beep(f, 0.22, 'triangle', 0.14, i * 0.15)),
};
const sound = (k) => SND[k] && SND[k]();

// ------------------------------------------------ toast, modal
let tToast = 0;
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(tToast); tToast = setTimeout(() => el.classList.remove('on'), 2600); }
function modal(html, cls = '') {
  const m = $('#modal'); m.className = 'modal on ' + cls; $('#modal .card').innerHTML = html;
  return $('#modal .card');
}
const closeModal = () => { $('#modal').className = 'modal'; };
on(document, 'click', (e) => { if (e.target.id === 'modal' && !$('#modal').classList.contains('sticky')) closeModal(); });
function ask(text, yes, no = 'لا') {
  return new Promise((res) => {
    const c = modal(`<p class="ask">${esc(text)}</p><div class="row2"><button class="btn-gold" data-y>${esc(yes)}</button><button class="btn-ghost" data-n>${esc(no === 'لا' ? t('لا') : no)}</button></div>`);
    on($('[data-y]', c), 'click', () => { closeModal(); res(true); });
    on($('[data-n]', c), 'click', () => { closeModal(); res(false); });
  });
}
function confetti() {
  const box = $('#confetti'); box.innerHTML = '';
  const cols = ['#ffc83d', '#ff6b8a', '#7dff9b', '#6bd5ff', '#c08bff'];
  for (let i = 0; i < 70; i++) {
    const p = document.createElement('i');
    p.style.cssText = `left:${Math.random() * 100}%;background:${cols[i % 5]};animation-delay:${Math.random() * 0.6}s;animation-duration:${1.8 + Math.random() * 1.4}s;transform:rotate(${Math.random() * 360}deg)`;
    box.appendChild(p);
  }
  setTimeout(() => { box.innerHTML = ''; }, 3600);
}

// ------------------------------------------------ ads (pretend ad in the browser)
function fakeAd() {
  return new Promise((res) => {
    const el = $('#ad'); el.classList.add('on'); let n = 5;
    const b = $('#ad b'), x = $('#ad button');
    b.textContent = n; x.disabled = true; x.textContent = t('استنى…'); $('#ad .adbox').textContent = t('إعلان تجريبي'); $('#ad small').textContent = t('الإعلانات الحقيقية بتظهر في التطبيق بعد ربط حساب إعلانات');
    const iv = setInterval(() => { n--; b.textContent = n; if (n <= 0) { clearInterval(iv); x.disabled = false; x.textContent = t('خد المكافأة ✓'); } }, 1000);
    x.onclick = () => { clearInterval(iv); el.classList.remove('on'); res(n <= 0); };
  });
}
async function watchAd() {
  if (adsLeft() <= 0) { toast(t('خلصت إعلانات النهارده.. تعالى بكرة')); return false; }
  const ok = await showRewarded(fakeAd);
  if (ok) adWatched(); else toast(t('الإعلان ماكملش'));
  return ok;
}

// ------------------------------------------------ avatar markup
const avHtml = avatar;
function applyTheme() {
  const th = THEMES.find((x) => x.id === P.theme) || THEMES[0], r = document.documentElement.style;
  ['--t1', '--t2', '--t3', '--t4'].forEach((k, i) => r.setProperty(k, th.c3[i]));
}

// ------------------------------------------------ top bar and pages
function topbar() {
  $('#top').innerHTML = `<button class="me-chip" data-go="me">${avHtml(me(), 40)}<span><b>${esc(P.name || t('لاعب'))}</b><small>${t('مستوى {n}', { n: level() })} <i class="lv"><i style="width:${Math.round(lvlProgress() * 100)}%"></i></i></small></span></button>
    <button class="money" data-go="shop" data-tab="coins"><span class="coin"></span>${fmt(P.coins)}<em>+</em></button>
    <button class="money gem-m" data-go="shop" data-tab="gems"><span class="gem"></span>${fmt(P.gems)}<em>+</em></button>`;
}
let page = 'home', shopTab = 'deco';
function go(p, tab) { page = p; if (tab) shopTab = tab; render(); $('#page').scrollTop = 0; sound('tap'); }
on(document, 'click', (e) => { const b = e.target.closest('[data-go]'); if (b) go(b.dataset.go, b.dataset.tab); });

function homePage() {
  const d = dailyState();
  return `<div class="daily ${d.claimed ? 'done' : ''}" data-daily>
      <span class="dic">${I.gift}</span><div class="dtx"><b>${d.claimed ? t('أخدت هدية النهارده ✓') : t('هدية اليوم {n} من 7', { n: d.day })}</b><small>${d.claimed ? t('ارجع بكرة تكمّل السلسلة') : t('العب كل يوم والهدية تكبر')}</small></div>
      <div class="dots">${DAILY.map((x, i) => `<i class="${i < d.day - (d.claimed ? 0 : 1) ? 'got' : i === d.day - 1 && !d.claimed ? 'now' : ''}">${x.g ? '💎' : i + 1}</i>`).join('')}</div>
      ${d.claimed ? '' : `<button class="btn-gold sm">${t('خد الهدية')}</button>`}
    </div>
    <div class="banners" data-ban><div class="btrack">${banners()}</div><div class="bdots">${[0, 1, 2].map((i) => `<i class="${i === banIdx ? 'on' : ''}"></i>`).join('')}</div></div>
    <div class="quickrow"><button data-wheel><span class="qic" style="--qc:#ff8a3d">${I.wheel}</span>${t('عجلة الحظ')}${wheelState().free ? '<i class="badge">1</i>' : ''}</button>
      <button data-mis><span class="qic" style="--qc:#4ee07a">${I.task}</span>${t('المهام')}${missionsReady() ? `<i class="badge">${missionsReady()}</i>` : ''}</button>
      <button data-go="shop" data-tab="vip"><span class="qic" style="--qc:#ffc83d">${I.crown}</span>VIP</button>
      <button data-golb><span class="qic" style="--qc:#c08bff">🏆</span>${t('المتصدرين')}</button></div>
    <div class="play2">
      <button class="big-btn host" data-host><span class="bic">${I.door}</span><b>${t('اعمل أوضة')}</b><small>${t('وابعت الكود لصاحبك')}</small></button>
      <form class="big-btn join" data-join><span class="bic">${I.key}</span><b>${t('ادخل أوضة')}</b><input inputmode="numeric" maxlength="4" placeholder="${t('الكود')}" data-code><button class="btn-gold sm">${t('ادخل')}</button></form>
    </div>
    <h3 class="sec">${t('الألعاب')} <small>${t('اتمرّن ضد الكمبيوتر أو العب مع صاحبك')}</small></h3>
    <div class="games">${GAMES.map((g) => { const st = P.stats[g.id] || { w: 0, l: 0, d: 0 };
      return `<div class="gcard" style="--gc:${g.color}"><div class="gic">${art(g.id)}</div><div class="gtx"><b>${t(g.name)}</b><small>${t(g.desc)}</small><em>${t('فوز {w} · خسارة {l}', { w: st.w, l: st.l })}</em></div>
        <div class="gbt"><button class="btn-ghost sm" data-bot="${g.id}">${I.bot}${t('اتمرّن')}</button><button class="btn-gold sm" data-host="${g.id}">${I.duo}${t('مع صاحب')}</button></div></div>`; }).join('')}</div>
    <button class="free-coins" data-ad>${I.play}<span>${t('شوف إعلان وخد {n} عملة', { n: `<b>${AD_COINS}</b>` })} <small>${t('(باقي {n} النهارده)', { n: adsLeft() })}</small></span></button>`;
}
function shopItems(kind, list) {
  return `<div class="items">${list.map((it) => {
    const has = owned(kind, it.id), cur = kind === 'av' ? P.av === it.id : kind === 'frame' ? P.frame === it.id : kind === 'theme' ? P.theme === it.id : P[kind] === it.id;
    const look = kind === 'dice' ? `<span class="dice mini sk-${it.id}">${pipsHtml(5)}</span>` : kind === 'bubble' ? `<span class="bubp bb-${it.id}">${t('أهلا!')}</span>` : kind === 'ent' ? `<span class="entp en-${it.id}">${I.door}</span>` : kind === 'av' ? avHtml({ av: it.id, frame: P.frame }, 54) : kind === 'frame' ? avHtml({ ...me(), deco: '', vip: false, frame: it.id }, 54)
      : `<span class="tile mini" style="--t1:${it.c3[0]};--t2:${it.c3[1]};--t3:${it.c3[2]};--t4:${it.c3[3]}">${LANG === 'ar' ? 'ل' : 'L'}</span>`;
    const price = has ? (cur ? `<em class="cur">${t('لابسه')}</em>` : `<em>${t('استخدم')}</em>`) : it.vip ? '<em class="vipp">VIP</em>' : it.g ? `<em><span class="gem"></span>${it.g}</em>` : it.c ? `<em><span class="coin"></span>${fmt(it.c)}</em>` : `<em>${t('مجاني')}</em>`;
    return `<button class="item ${cur ? 'sel' : ''}" data-item="${kind}|${it.id}">${look}${it.name ? `<small>${t(it.name)}</small>` : ''}${price}</button>`; }).join('')}</div>`;
}
function shopPage() {
  const tabs = [['deco', t('الزينة')], ['frame', t('الإطارات')], ['dice', t('الزهر')], ['bubble', t('فقاعات الشات')], ['ent', t('دخلة الأوضة')], ['theme', t('شكل الحروف')], ['coins', t('عملات')], ['gems', t('جواهر')], ['vip', 'VIP 👑']];
  let body = '';
  if (shopTab === 'deco' || shopTab === 'av') body = decoShop();
  if (shopTab === 'frame') body = shopItems('frame', FRAMES);
  if (shopTab === 'theme') body = shopItems('theme', THEMES);
  if (shopTab === 'dice') body = shopItems('dice', DICE) + `<p class="note">${t('شكل الزهر في اللودو.. صاحبك بيشوفه كمان')}</p>`;
  if (shopTab === 'bubble') body = shopItems('bubble', BUBBLES) + `<p class="note">${t('لون رسايلك في الشات وفوق راسك')}</p>`;
  if (shopTab === 'ent') body = shopItems('ent', ENTRIES) + `<p class="note">${t('أول ما تدخل أوضة صاحبك يشوف دخلتك')}</p>`;
  if (shopTab === 'coins') body = `<button class="free-coins" data-ad>${I.play}<span>${t('إعلان = {n} عملة ببلاش', { n: `<b>${AD_COINS}</b>` })} <small>(${adsLeft()})</small></span></button>
    <div class="packs">${COIN_PACKS.map((p, i) => `<button class="pack" data-cpack="${i}"><span class="coin big"></span><b>${fmt(p.c)}</b><em><span class="gem"></span>${p.g}</em></button>`).join('')}</div>
    <p class="note">${t('العملات بتكسبها من اللعب (الفوز = 60) والهدية اليومية والإعلانات.')}</p>`;
  if (shopTab === 'gems') body = `<div class="packs">${GEM_PACKS.map((p, i) => `<button class="pack gems" data-gpack="${i}">${p.tag ? `<i class="tag">${p.tag}</i>` : ''}<span class="gem big"></span><b>${p.g}</b><em>${p.price}</em></button>`).join('')}</div>
    <p class="note">${t('الدفع بيتفعّل لما التطبيق ينزل على جوجل بلاي.')}</p>`;
  if (shopTab === 'vip') body = `<div class="vip-card"><h2>${I.crown} ${t('لمّة VIP')}</h2>
    <ul>${['من غير إعلانات: المكافأة المضاعفة بدوسة', 'عملات أكتر ×1.5 في كل ماتش', 'الهدية اليومية ×2', 'زينة «ملك لمّة» + خلفية دهب + إطار ماسي', 'علامة VIP جنب اسمك في الأوضة'].map((x) => `<li>${t(x)}</li>`).join('')}</ul>
    ${isVip() ? `<p class="vip-on">${t('انت VIP — باقي {n} يوم', { n: vipDays() })}</p>` : ''}
    <button class="btn-gold" data-vip>${t('اشترك {p}', { p: VIP_PRICE.replace('/ شهر', t('/ شهر')) })}</button>
    ${P.vipTrial ? '' : `<button class="btn-ghost" data-vtrial>${t('جرّب VIP يوم ببلاش')}</button>`}</div>`;
  return `<div class="tabs">${tabs.map(([k, n]) => `<button class="${shopTab === k ? 'on' : ''}" data-stab="${k}">${n}</button>`).join('')}</div>${body}`;
}
function mePage() {
  const tot = GAMES.reduce((a, g) => { const s = P.stats[g.id] || {}; a.w += s.w || 0; a.l += s.l || 0; a.d += s.d || 0; return a; }, { w: 0, l: 0, d: 0 });
  const n = tot.w + tot.l + tot.d;
  return `<div class="prof">${profileCard(me(), true)}
    <div class="lvbig"><b>${t('مستوى {n}', { n: level() })}</b><i class="lv"><i style="width:${Math.round(lvlProgress() * 100)}%"></i></i><small>${P.xp} XP · ${t('كل مستوى جديد = 5 جواهر')}</small></div>
    <div class="stats3"><div><b>${n}</b><small>${t('ماتش')}</small></div><div><b>${tot.w}</b><small>${t('فوز')}</small></div><div><b>${n ? Math.round((tot.w / n) * 100) : 0}%</b><small>${t('نسبة الفوز')}</small></div></div>
    <table class="st">${GAMES.map((g) => { const s = P.stats[g.id] || {}; return `<tr><td><span class="gmini" style="--gc:${g.color}">${art(g.id)}</span>${t(g.name)}</td><td>${s.w || 0} ${t('فوز')}</td><td>${s.l || 0} ${t('خسارة')}</td><td>${s.d || 0} ${t('تعادل')}</td></tr>`; }).join('')}</table>
    <div class="stats3"><div><b>💖 ${fmt(P.charm)}</b><small>${t('الجاذبية')}</small></div><div><b>🎁 ${fmt(P.given)}</b><small>${t('الكرم')}</small></div><div><b>${Object.values(P.gifts).reduce((a, b) => a + b, 0)}</b><small>${t('هدايا وصلتلك')}</small></div></div>
    ${Object.keys(P.gifts).length ? `<div class="gotg">${GIFTS.filter((g) => P.gifts[g.id]).map((g) => `<span>${g.e}<b>×${P.gifts[g.id]}</b></span>`).join('')}</div>` : ''}
    <h3 class="sec">${t('اللي لعبت معاهم')}</h3>
    <div class="recent">${P.recent.length ? P.recent.map((r) => `<div>${avHtml(r, 40)}<span><b>${esc(r.name)}</b><small>${t('مستوى {n}', { n: r.lv || 1 })} · ${ago(r.t)}</small></span></div>`).join('') : `<p class="note">${t('لسه ملعبتش مع حد.. اعمل أوضة وابعت الكود')}</p>`}</div>
    <button class="btn-ghost" data-go="shop" data-tab="deco">${t('غيّر شكلك من المتجر')}</button></div>`;
}
function setPage() {
  return `<div class="sets"><div class="langs"><span>${I.globe}${t('اللغة')}</span><div>${LANGS.map((l) => `<button class="${LANG === l.id ? 'on' : ''}" data-lang="${l.id}">${l.name}</button>`).join('')}</div></div><label class="sw"><span>${t('المؤثرات الصوتية')}</span><input type="checkbox" data-snd ${P.sound ? 'checked' : ''}></label>
    <label class="sl"><span>${t('صوت الأوضة (الكلام والمزيكا)')}</span><input type="range" min="0" max="1" step="0.05" value="${AUDIO.vol}" data-vol></label>
    <div class="about"><b>${t('لَمّة')}</b><small>${t('ألعاب جماعية: كورة الزراير، لودو، دومينو، حروف وكلمات، اسم حيوان نبات، مين الأسرع، كلمة السر، إكس أو.')}</small><small>${t('الألعاب بتتلعب بلغة اللي عامل الأوضة.')}</small>
    <small>${t('اللعب مع صاحبك بيتم عن طريق كود الأوضة. الكلام بالمايك بيروح لصاحبك مباشرة ومش بيتسجل.')}</small><small data-ver>${t('نسخة {v}', { v: '1.5' })}${testAds() ? ' · ' + t('إعلانات تجربة') : ''}</small></div></div>`;
}
function render() {
  if (roomShown()) { renderRoom(); return; }
  $('#room').classList.add('hidden'); $('#app').classList.remove('hidden');
  topbar();
  $('#page').innerHTML = page === 'shop' ? shopPage() : page === 'fr' ? friendsPage() : page === 'me' ? mePage() : page === 'set' ? setPage() : homePage();
  const nb = P.reqIn.length; setTimeout(() => { const b = document.querySelector('#nav [data-go="fr"]'); if (b && nb) b.insertAdjacentHTML('beforeend', `<i class="badge">${nb}</i>`); });
  $('#nav').innerHTML = [['home', I.home, 'الرئيسية'], ['fr', I.users, 'صحابي'], ['shop', I.shop, 'المتجر'], ['me', I.user, 'بروفايلي'], ['set', I.gear, 'الإعدادات']].map(([k, ic, n]) => `<button data-go="${k}" class="${page === k ? 'on' : ''}">${ic}<span>${t(n)}</span></button>`).join('');
}

const art = (id) => (GAME_ART[id] || '').replace('>ح<', LANG === 'ar' ? '>ح<' : '>A<');
const pipsHtml = (d) => { const P5 = { 5: [0, 2, 4, 6, 8] }[d] || []; return '<i class="pp">' + Array.from({ length: 9 }, (_, k) => `<b class="${P5.includes(k) ? 'on' : ''}"></b>`).join('') + '</i>'; };
function ago(ts) { const m = Math.round((Date.now() - ts) / 60000); return m < 60 ? t('من {n} دقيقة', { n: m }) : m < 1440 ? t('من {n} ساعة', { n: Math.round(m / 60) }) : t('من {n} يوم', { n: Math.round(m / 1440) }); }
// home banners (auto slide)
let banIdx = 0;
function banners() {
  return [
    `<div class="ban b1" data-wheel><div><b>${t('لف العجلة ببلاش!')}</b><small>${t('لفة مجانية كل يوم.. لحد 500 عملة')}</small></div><span class="bart">${I.wheel}</span></div>`,
    `<div class="ban b2" data-bot="ludo"><div><b>${t('لودو ودومينو وصلوا!')}</b><small>${t('العبهم مع صاحبك أو ضد الكمبيوتر')}</small></div><span class="bart">${GAME_ART.ludo}</span></div>`,
    `<div class="ban b3" data-go="shop" data-tab="vip"><div><b>${t('بقى VIP')}</b><small>${t('مكافآت مضاعفة وشكل مميز')}</small></div><span class="bart">${I.crown}</span></div>`,
  ].join('');
}
setInterval(() => { const tr = document.querySelector('.btrack'); if (!tr || document.hidden) return; banIdx = (banIdx + 1) % 3; tr.style.transform = `translateX(${(LANG === 'ar' ? 1 : -1) * banIdx * 100}%)`; document.querySelectorAll('.bdots i').forEach((x, i) => x.classList.toggle('on', i === banIdx)); }, 4500);
// lucky wheel
function wheelModal() {
  const w = wheelState(), n = WHEEL.length;
  const cols = ['#ff5a6e', '#ffc83d', '#4dd8ff', '#4ee07a', '#c08bff', '#ff8a3d', '#ff6bd6', '#7a5cff'];
  const sl = WHEEL.map((x, i) => { const a0 = (i / n) * 2 * Math.PI - Math.PI / 2, a1 = ((i + 1) / n) * 2 * Math.PI - Math.PI / 2, am = (a0 + a1) / 2;
    return `<path d="M50 50 L${50 + 48 * Math.cos(a0)} ${50 + 48 * Math.sin(a0)} A48 48 0 0 1 ${50 + 48 * Math.cos(a1)} ${50 + 48 * Math.sin(a1)}Z" fill="${cols[i]}"/><g transform="translate(${50 + 32 * Math.cos(am)} ${50 + 32 * Math.sin(am)}) rotate(${(am * 180) / Math.PI + 90})"><text text-anchor="middle" y="2" class="wtx">${x.c || x.g}</text><text text-anchor="middle" y="10" class="wic">${x.c ? '🪙' : '💎'}</text></g>`; }).join('');
  const c = modal(`<div class="wheelbox"><h2>${I.wheel} ${t('عجلة الحظ')}</h2><div class="wheel"><svg viewBox="0 0 100 100" data-wsvg><circle cx="50" cy="50" r="49.5" fill="#fff"/>${sl}<circle cx="50" cy="50" r="7" fill="#fff" stroke="#2a1f66" stroke-width="2"/></svg><i class="wptr"></i></div>
    <div class="wbtns">${w.free ? `<button class="btn-gold" data-spin="free">${t('لفّة ببلاش')}</button>` : ''}${w.ad ? `<button class="btn-ad" data-spin="ad">${I.play}${t('لفّة بإعلان')}</button>` : ''}<button class="btn-ghost" data-spin="gems"><span class="gem"></span>${SPIN_GEMS} ${t('لفّة')}</button></div>
    <button class="btn-ghost sm" data-mclose>${t('رجوع')}</button></div>`);
  on($('[data-mclose]', c), 'click', () => { closeModal(); render(); });
  let busy = false, rot = 0;
  on($('.wbtns', c), 'click', async (e) => {
    const b = e.target.closest('[data-spin]'); if (!b || busy) return; const how = b.dataset.spin;
    if (how === 'ad' && !(await watchAd())) return;
    const r = spin(how); if (!r) { toast(how === 'gems' ? t('الجواهر مش كفاية') : t('خلصت النهارده')); return; }
    busy = true; sound('tap');
    rot += 360 * 5 + (360 - (r.i + 0.5) * (360 / n)) - (rot % 360);
    const svg = $('[data-wsvg]', c); svg.style.transform = `rotate(${rot}deg)`;
    setTimeout(() => { busy = false; sound('win'); confetti(); toast(r.g ? t('+{c} جواهر', { c: r.g }) : t('+{c} عملة', { c: r.c })); topbar(); wheelModal(); $('[data-wsvg]').style.transition = 'none'; $('[data-wsvg]').style.transform = `rotate(${rot}deg)`; }, 4200);
  });
}
// daily missions
function missionsModal() {
  const m = missions();
  const c = modal(`<div class="misbox"><h2>${I.task} ${t('مهام النهارده')}</h2>${MISSIONS.map((x) => { const v = Math.min(x.n, m.c[x.id] || 0), got = m.got.includes(x.id);
    return `<div class="mis ${got ? 'got' : ''}"><div><b>${t(x.name)}</b><i class="lv"><i style="width:${(v / x.n) * 100}%"></i></i><small>${v}/${x.n}</small></div>${got ? '<em>✓</em>' : `<button class="btn-gold sm" data-claim="${x.id}" ${v < x.n ? 'disabled' : ''}><span class="coin"></span>${x.c}</button>`}</div>`; }).join('')}
    <div class="mis bonus"><div><b>${t('خلّص كل المهام')}</b><small>${m.got.length}/${MISSIONS.length}</small></div>${m.bonus ? '<em>✓</em>' : `<button class="btn-gold sm" data-claim="bonus" ${m.got.length < MISSIONS.length ? 'disabled' : ''}><span class="gem"></span>${MISSION_BONUS}</button>`}</div>
    <p class="note">${t('المهام بتتجدد كل يوم')}</p><button class="btn-ghost sm" data-mclose>${t('رجوع')}</button></div>`);
  on($('[data-mclose]', c), 'click', () => { closeModal(); render(); });
  on(c, 'click', (e) => { const b = e.target.closest('[data-claim]'); if (!b) return; const v = b.dataset.claim === 'bonus' ? claimBonus() : claimMission(b.dataset.claim); if (v) { sound('coin'); toast(b.dataset.claim === 'bonus' ? t('+{c} جواهر', { c: v }) : t('+{c} عملة', { c: v })); topbar(); missionsModal(); } });
}
// gift and entrance effects in the room
function giftFx(side, id) {
  const gf = GIFTS.find((x) => x.id === id); if (!gf) return;
  if (side === 1) gotGift(gf);
  const box = $('#room [data-gfx]'); if (!box) return;
  const el = document.createElement('div'); el.className = 'gfly ' + (side === 0 ? 'to1' : 'to0') + (gf.g ? ' big' : '');
  el.innerHTML = `<span>${gf.e}</span>`; box.appendChild(el); setTimeout(() => el.remove(), 2600);
  const from = side === 0 ? (P.name || t('انت')) : RM.them.name, to = side === 0 ? RM.them.name : (P.name || t('انت'));
  addChatLine(-1, t('{a} بعت {g} لـ{b}', { a: from, g: gf.e, b: to }));
  sound(gf.g ? 'win' : 'coin'); if (gf.g) confetti();
  renderRoom();
}
function entryFx(p) {
  const box = $('#room [data-gfx]'); if (!box || !p) return;
  const el = document.createElement('div'); el.className = 'entry en-' + (p.ent || 'x');
  el.innerHTML = `${avHtml(p, 44)}<b>${esc(p.name)}</b><small>${t('دخل الأوضة')}</small>`; box.appendChild(el); setTimeout(() => el.remove(), 3200);
}

// ------------------------------------------------ profile: card, registration, edit, birthday
const sexIc = (x) => (x === 'f' ? '<i class="sxi f">♀</i>' : x === 'm' ? '<i class="sxi m">♂</i>' : '');
function profileCard(p, mine) {
  const age = mine ? ageOf(P.birth) : p.age, z = mine ? zodiac(P.birth) : null;
  return `<div class="pcard">${fxHtml(p.fx)}<div class="pc-in">
    <div class="pc-av">${avHtml(p, 96)}${mine ? `<button class="pc-cam" data-photo>${I.cam}</button>` : ''}</div>
    <b class="pc-nm">${esc(p.name)} ${sexIc(p.sex)}${p.bday ? ' 🎂' : ''}</b>${p.uid ? `<button class="pc-id" data-cpid="${esc(p.uid)}">ID: ${esc(p.uid)} ${I.copy}</button>` : ''}
    <div class="pc-tags">${age ? `<span>${t('{n} سنة', { n: age })}</span>` : ''}${z ? `<span>${z[1]} ${t(z[0])}</span>` : ''}<span>${t('مستوى {n}', { n: p.lv || 1 })}</span>${p.charm ? `<span>💖 ${fmt(p.charm)}</span>` : ''}${!mine && p.n ? `<span>🏆 ${t('{w} فوز من {n}', { w: p.w || 0, n: p.n })}</span>` : ''}</div>
    ${mine ? `<button class="btn-ghost sm" data-edit>${I.gear}${t('عدّل بياناتك')}</button>` : ''}</div></div>`;
}
function playerCard(p, other) {
  if (other && !RM.bot && p.uid) { otherProfile(p, true); return; }
  const c = modal(`${profileCard(p, !other)}<button class="btn-ghost sm" data-mclose>${t('رجوع')}</button>`, 'pmodal');
  on($('[data-mclose]', c), 'click', closeModal);
}
// another player's profile: from the room or from a search / the friends list / the leaderboard
function otherProfile(p, inRoom) {
  const fr = isFriend(p.uid), sent = P.reqOut.some((x) => x.uid === p.uid), muted = P.muted.includes(p.uid), blk = P.blocked.includes(p.uid), mine = p.uid === P.uid;
  const c = modal(`<div class="opf">${profileCard(p, false)}${mine ? '' : `<button class="opf-menu" data-omenu>⋮</button>
    <div class="opf-sheet" data-osheet>
      ${fr ? `<button data-oact="unfriend">${I.user}${t('شيله من صحابي')}</button>` : sent ? `<button disabled>${I.user}${t('الطلب اتبعت')}</button>` : `<button data-oact="friend">${I.user}${t('ضيفه صاحب')}</button>`}
      <button data-oact="mute">${muted ? I.spk : I.spkOff}${muted ? t('شيل الكتم') : t('كتم (مش هتسمعه ولا تشوف رسايله)')}</button>
      <button data-oact="block" class="danger">⛔ ${blk ? t('شيل البلوك') : t('بلوك')}</button>
      <button data-oact="copy">${I.copy}${t('انسخ الـ ID')}</button></div>`}
    <div class="opf-btns">${mine ? '' : fr ? `<span class="opf-st">${isOnline(p.uid) ? `<i class="on"></i>${t('متصل دلوقتي')}` : t('صاحبك')}</span>` : sent ? `<span class="opf-st">${t('الطلب اتبعت')}</span>` : `<button class="btn-gold" data-oact="friend">${I.user}${t('ضيفه صاحب')}</button>`}
    ${inRoom ? `<button class="btn-gold" data-pgift>${I.gift}${t('ابعت هدية')}</button>` : fr && isOnline(p.uid) ? `<button class="btn-gold" data-oact="invite">${I.door}${t('اعزمه على أوضة')}</button>` : ''}</div>
    <button class="btn-ghost sm" data-mclose>${t('رجوع')}</button></div>`, 'pmodal');
  on($('[data-mclose]', c), 'click', closeModal);
  on($('[data-pgift]', c), 'click', () => { closeModal(); $('#room [data-gsheet]').classList.add('on'); });
  on($('[data-omenu]', c), 'click', () => $('[data-osheet]', c).classList.toggle('on'));
  on(c, 'click', async (e) => {
    const b = e.target.closest('[data-oact]'); if (!b) return; const k = b.dataset.oact;
    if (k === 'friend') { if (askFriend(p)) toast(isFriend(p.uid) ? t('بقيتوا صحاب ✓') : t('طلب الصداقة اتبعت')); }
    if (k === 'unfriend') { if (!(await ask(t('تشيل {n} من صحابك؟', { n: p.name }), t('شيله')))) return; removeFriend(p.uid); }
    if (k === 'mute') { const m = toggleMute(p.uid); if (inRoom && RM.them.uid === p.uid) muteThem(m); toast(m ? t('اتكتم') : t('اتشال الكتم')); }
    if (k === 'block') {
      if (P.blocked.includes(p.uid)) { unblock(p.uid); toast(t('اتشال البلوك')); }
      else { if (!(await ask(t('تعمل بلوك لـ{n}؟ مش هيقدر يدخل أوضتك ولا يبعتلك طلبات.', { n: p.name }), t('بلوك')))) return; block(p); toast(t('اتعمله بلوك')); if (inRoom && RM.them.uid === p.uid) { closeModal(); leave(); render(); return; } }
    }
    if (k === 'copy') { copyId(p.uid); return; }
    if (k === 'invite') { inviteFriend(p); return; }
    otherProfile(p, inRoom); render();
  });
}
function copyId(u) { try { navigator.clipboard.writeText(String(u)); } catch (e) { /* old phone */ } toast(t('الـ ID اتنسخ')); }
async function openUid(uid) {
  const f = P.friends.find((x) => x.uid === uid) || P.reqIn.find((x) => x.uid === uid) || {};
  toast(t('بندوّر…'));
  const c = await fetchCard(uid);
  if (!c) { if (f.uid) otherProfile(f, false); else toast(t('مالقيناش حد بالـ ID ده')); return; }
  const fr = P.friends.find((x) => x.uid === uid); if (fr) { Object.assign(fr, { name: c.name, sex: c.sex, lv: c.lv, deco: c.deco, frame: c.frame, vip: c.vip }); save(); }
  otherProfile(c, false);
}
function inviteFriend(p) {
  closeModal(); audio(); pendingGame = ''; hostRoom(me()); render();
  const go = (n) => { if (RM.code) { invite(p.uid, RM.code); toast(t('العزومة اتبعتت لـ{n}', { n: p.name })); } else if (n < 40) setTimeout(() => go(n + 1), 500); };
  go(0);
}

// ------------------------------------------------ friends page: my ID, search, friends, requests, leaderboard
let frTab = 'list', lbKind = 'xp', board = null, boardAt = 0;
function friendsPage() {
  const nOn = P.friends.filter((f) => isOnline(f.uid)).length;
  const head = `<div class="myid"><span>${t('الـ ID بتاعك')}</span><b>${P.uid}</b><button class="btn-ghost sm" data-cpid="${P.uid}">${I.copy}${t('انسخ')}</button></div>
    <form class="srch" data-srch><input inputmode="numeric" maxlength="10" placeholder="${t('دوّر على حد بالـ ID')}" data-sid><button class="btn-gold sm">${t('دوّر')}</button></form>
    <div class="tabs fr-tabs"><button data-ftb="list" class="${frTab === 'list' ? 'on' : ''}">${t('صحابي')} (${P.friends.length})</button><button data-ftb="req" class="${frTab === 'req' ? 'on' : ''}">${t('الطلبات')}${P.reqIn.length ? ` <i class="badge in">${P.reqIn.length}</i>` : ''}</button><button data-ftb="lb" class="${frTab === 'lb' ? 'on' : ''}">${t('المتصدرين')}</button></div>`;
  let body = '';
  const row = (f, right) => `<div class="frow" data-uid="${esc(f.uid)}">${avHtml(f, 46)}<span class="frx"><b>${esc(f.name)} ${sexIc(f.sex)}</b><small>${isOnline(f.uid) ? `<i class="dot on"></i>${t('متصل')}` : lastSeen(f.uid) ? t('آخر ظهور') + ' ' + ago(lastSeen(f.uid)) : t('مستوى {n}', { n: f.lv || 1 })}</small></span>${right || ''}</div>`;
  if (frTab === 'list') {
    const list = [...P.friends].sort((a, b) => (isOnline(b.uid) ? 1 : 0) - (isOnline(a.uid) ? 1 : 0));
    body = list.length ? `<p class="note">${t('{n} متصلين دلوقتي', { n: nOn })}</p>` + list.map((f) => row(f, isOnline(f.uid) ? `<button class="btn-gold sm" data-finv="${esc(f.uid)}">${I.door}${t('اعزمه')}</button>` : '')).join('')
      : `<p class="note">${t('لسه معندكش صحاب. ابعت الـ ID بتاعك لصاحبك، أو دوّر بالـ ID بتاعه، أو دوس على صورة اللي بتلعب معاه في الأوضة.')}</p>`;
    if (P.reqOut.length) body += `<h3 class="sec">${t('طلبات بعتها')}</h3>` + P.reqOut.map((f) => row(f, `<em class="wait">${t('مستني')}</em>`)).join('');
    if (P.blocked.length) body += `<h3 class="sec">${t('عاملهم بلوك')}</h3>` + P.blocked.map((u) => `<div class="frow"><span class="frx"><b>${esc((P.blockedInfo || {})[u] || u)}</b><small>ID ${esc(u)}</small></span><button class="btn-ghost sm" data-unblk="${esc(u)}">${t('شيل البلوك')}</button></div>`).join('');
  }
  if (frTab === 'req') body = P.reqIn.length ? P.reqIn.map((f) => row(f, `<button class="btn-gold sm" data-racc="${esc(f.uid)}">✓</button><button class="btn-ghost sm" data-rdec="${esc(f.uid)}">✕</button>`)).join('') : `<p class="note">${t('مفيش طلبات صداقة دلوقتي')}</p>`;
  if (frTab === 'lb') {
    const kinds = [['xp', t('المستوى')], ['w', t('الفوز')], ['charm', t('الجاذبية')]];
    body = `<div class="lbk">${kinds.map(([k, n]) => `<button data-lbk="${k}" class="${lbKind === k ? 'on' : ''}">${n}</button>`).join('')}</div>`;
    if (!board) { body += `<p class="note">${t('بنجيب القايمة…')}</p>`; loadBoard(); }
    else {
      const list = [...board].sort((a, b) => (b[lbKind] || 0) - (a[lbKind] || 0)).slice(0, 100), mi = list.findIndex((x) => x.uid === P.uid);
      const val = (x) => (lbKind === 'xp' ? t('مستوى {n}', { n: x.lv }) : lbKind === 'w' ? t('{n} فوز', { n: x.w }) : '💖 ' + fmt(x.charm));
      body += list.map((x, i) => `<div class="frow lbr ${x.uid === P.uid ? 'me' : ''}" data-uid="${esc(x.uid)}"><b class="rk">${i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}</b>${avHtml(x, 42)}<span class="frx"><b>${esc(x.name)} ${sexIc(x.sex)}</b><small>${val(x)}</small></span></div>`).join('')
        + `<p class="note">${t('ترتيبك: {n} من {m}', { n: mi + 1, m: list.length })} · <button class="lnk" data-lbre>${t('حدّث')}</button></p>`;
    }
  }
  return head + `<div class="frl">${body}</div>`;
}
let boardBusy = false;
async function loadBoard() { if (boardBusy) return; boardBusy = true; board = await fetchBoard(); boardAt = Date.now(); boardBusy = false; if (page === 'fr' && !roomShown()) render(); }
// invitations, requests and accepted requests show up wherever you are
SOC.ui = {
  change: () => { if (page === 'fr' && !roomShown() && !$('#modal').classList.contains('on')) render(); },
  presence: () => { if (page === 'fr' && frTab === 'list' && !roomShown() && !$('#modal').classList.contains('on')) render(); },
  request: (w) => { sound('join'); toast(t('{n} عايز يبقى صاحبك', { n: w.name })); if (!roomShown()) render(); },
  accepted: (w) => { sound('coin'); toast(t('{n} قبل طلب الصداقة ✓', { n: w.name })); },
  invite: (iv) => {
    sound('join');
    if (roomShown() && (RM.st === 'lobby' || RM.st === 'game')) { toast(t('{n} عازمك على أوضة {c}', { n: iv.name, c: iv.code })); return; }
    const c = modal(`<div class="invm">${avHtml(iv, 72)}<h2>${t('{n} عازمك تلعبوا!', { n: esc(iv.name) })}</h2><p>${t('أوضة {c}', { c: iv.code })}</p>
      <div class="row2"><button class="btn-gold" data-ij>${t('ادخل')}</button><button class="btn-ghost" data-mclose>${t('بعدين')}</button></div></div>`);
    on($('[data-mclose]', c), 'click', closeModal);
    on($('[data-ij]', c), 'click', () => { closeModal(); audio(); joinRoom(me(), iv.code); render(); });
  },
};

const reg = { photo: null };
function regForm() {
  const maxD = new Date(Date.now() - 5 * 365.25 * 864e5).toISOString().slice(0, 10);
  return `<div class="regf"><div class="rg-ph"><span data-rgav>${avHtml({ photo: reg.photo ?? P.photo, sex: P.sex }, 84)}</span><button class="btn-ghost sm" data-rgph>${I.cam}${t('حط صورتك')}</button>${(reg.photo ?? P.photo) ? `<button class="lnk" data-rgdel>${t('شيل الصورة')}</button>` : ''}</div>
    <input maxlength="16" placeholder="${t('اكتب اسمك')}" data-wn value="${esc(P.name)}">
    <div class="rg-sx"><button data-sx="m" class="${P.sex === 'm' ? 'on' : ''}">${avHtml({ sex: 'm' }, 40)}${t('ذكر')}</button><button data-sx="f" class="${P.sex === 'f' ? 'on' : ''}">${avHtml({ sex: 'f' }, 40)}${t('أنثى')}</button></div>
    <label class="rg-bd"><span>${t('تاريخ الميلاد')}</span><input type="date" min="1930-01-01" max="${maxD}" value="${esc(P.birth)}" data-bd></label></div>`;
}
function regRead(c) { const s = $('.rg-sx .on', c); return { n: $('[data-wn]', c).value, sx: s ? s.dataset.sx : '', bd: $('[data-bd]', c).value }; }
function regFill(c, k) { $('[data-wn]', c).value = k.n; $('[data-bd]', c).value = k.bd; $$('[data-sx]', c).forEach((b) => b.classList.toggle('on', b.dataset.sx === k.sx)); regAv(c); }
function regAv(c) { const k = regRead(c); $('[data-rgav]', c).innerHTML = avHtml({ photo: reg.photo ?? P.photo, sex: k.sx }, 84); }
function regWire(c) {
  on($('.rg-sx', c), 'click', (e) => { const b = e.target.closest('[data-sx]'); if (!b) return; $$('[data-sx]', c).forEach((x) => x.classList.toggle('on', x === b)); regAv(c); sound('tap'); });
  on($('[data-rgph]', c), 'click', () => pickPhoto((d) => { reg.photo = d; regAv(c); }, true));
  on($('[data-rgdel]', c), 'click', (e) => { reg.photo = ''; regAv(c); e.target.remove(); });
}
function regSave(c) {
  const k = regRead(c), n = k.n.trim();
  if (!n) { toast(t('اكتب اسمك الأول')); return false; }
  if (!k.sx) { toast(t('اختار ذكر ولا أنثى')); return false; }
  const a = ageOf(k.bd); if (!k.bd || a < 5 || a > 100) { toast(t('اكتب تاريخ ميلادك صح')); return false; }
  P.name = n.slice(0, 16); P.sex = k.sx; P.birth = k.bd; if (reg.photo !== null) P.photo = reg.photo; reg.photo = null; save(); publishMe(); return true;
}
function editProfile(first) {
  reg.photo = null;
  const c = modal(`<div class="welcome"><h2>${first ? t('كمّل بياناتك') : t('عدّل بياناتك')}</h2>${first ? `<p>${t('النوع وتاريخ الميلاد بيظهروا لصحابك في الأوضة (السن بس، مش التاريخ)')}</p>` : ''}${regForm()}
    <button class="btn-gold" data-rsave>${t('حفظ')}</button>${first ? '' : `<button class="btn-ghost sm" data-mclose>${t('رجوع')}</button>`}</div>`, first ? 'sticky' : '');
  regWire(c);
  on($('[data-mclose]', c), 'click', () => { reg.photo = null; closeModal(); });
  on($('[data-rsave]', c), 'click', () => { if (!regSave(c)) return; closeModal(); toast(t('اتحفظ')); sound('coin'); render(); bdayCheck(); });
}
// pick a picture from the phone, crop it square and shrink it (it is sent to the other player)
function pickPhoto(done, keep) {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
  inp.onchange = () => {
    const f = inp.files && inp.files[0]; if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      const img = new Image();
      img.onload = () => {
        const S = 160, cv = document.createElement('canvas'); cv.width = cv.height = S;
        const m = Math.min(img.width, img.height), cx = cv.getContext('2d');
        cx.drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, S, S);
        let q = 0.82, d = cv.toDataURL('image/jpeg', q); while (d.length > 30000 && q > 0.3) { q -= 0.12; d = cv.toDataURL('image/jpeg', q); }
        if (!keep) { P.photo = d; save(); publishMe(); toast(t('الصورة اتغيرت')); render(); }
        done(d);
      };
      img.onerror = () => toast(t('الصورة دي مش نافعة'));
      img.src = rd.result;
    };
    rd.readAsDataURL(f);
  };
  inp.click();
}
function bdayCheck() {
  const g = birthdayGift(); if (!g) return;
  confetti(); sound('win');
  const c = modal(`<div class="bday"><div class="cake">🎂</div><h2>${t(P.sex === 'f' ? 'كل سنة وانتي طيبة يا {n}!' : 'كل سنة وانت طيب يا {n}!', { n: esc(P.name) })}</h2><p>${t('هدية عيد ميلادك')}</p>
    <div class="row2"><b><span class="coin"></span>${g.c}</b><b><span class="gem"></span>${g.g}</b></div><button class="btn-gold" data-mclose>${t('شكرًا')}</button></div>`);
  on($('[data-mclose]', c), 'click', () => { closeModal(); render(); });
}

// ------------------------------------------------ decorations shop (cards with preview, favourites, bundles)
const DKIND = { deco: DECOS, fx: EFFECTS };
function ocard(kind, it) {
  const key = kind + '|' + it.id, fav = P.fav.includes(key);
  let pv, price, has, off = '';
  if (kind === 'b') {
    has = owned('deco', it.deco) && owned('fx', it.fx);
    pv = `${fxHtml(it.fx)}${avHtml({ ...me(), vip: false, deco: it.deco }, 64)}`;
    price = has ? `<em class="cur">${t('عندك')}</em>` : `<em><span class="gem"></span>${it.g} <s>${bundleFull(it)}</s> <i class="off">-${it.off}%</i></em>`;
  } else {
    has = owned(kind, it.id); const cur = P[kind] === it.id;
    pv = kind === 'fx' ? `${fxHtml(it.id)}${avHtml({ ...me(), vip: false, deco: P.deco }, 56)}` : `<div class="fx fx-plain"></div>${avHtml({ ...me(), vip: false, deco: it.id }, 64)}`;
    price = has ? (cur ? `<em class="cur">${t('لابسه')}</em>` : `<em>${t('استخدم')}</em>`) : it.vip ? '<em class="vipp">VIP</em>' : it.g ? `<em><span class="gem"></span>${it.g}</em>` : `<em><span class="coin"></span>${fmt(it.c)}</em>`;
  }
  return `<div class="oc ${kind === 'b' ? 'bund' : ''}" data-oc="${key}"><div class="oc-pv">${pv}<button class="oc-fav ${fav ? 'on' : ''}" data-fav="${key}">${fav ? '♥' : '♡'}</button>${kind === 'b' ? `<i class="oc-tag">${t('حزمة')}</i>` : kind === 'fx' ? `<i class="oc-tag">${t('خلفية')}</i>` : ''}</div>
    <div class="oc-tx"><b>${t(it.name)}</b>${price}</div></div>`;
}
function decoShop() {
  const all = [...DECOS.filter((x) => x.id).map((x) => ['deco', x]), ...EFFECTS.filter((x) => x.id).map((x) => ['fx', x])];
  const favs = P.fav.map((k) => { const [kind, id] = k.split('|'); if (kind === 'b') { const b = BUNDLES.find((x) => x.id === id); return b && ['b', b]; } const it = (DKIND[kind] || []).find((x) => x.id === id); return it && [kind, it]; }).filter(Boolean);
  const sec = (title, list, sub) => list.length ? `<h3 class="sec">${title}${sub ? `<small>${sub}</small>` : ''}</h3><div class="ocs">${list.map(([k, it]) => ocard(k, it)).join('')}</div>` : '';
  const mine = `<div class="oc-me">${profileCard(me(), true)}<div class="oc-rm">${P.deco ? `<button class="btn-ghost sm" data-unw="deco">${t('شيل الزينة')}</button>` : ''}${P.fx ? `<button class="btn-ghost sm" data-unw="fx">${t('شيل الخلفية')}</button>` : ''}</div></div>`;
  return mine + sec(t('مفضلتي'), favs) + sec(t('الحزم'), BUNDLES.map((b) => ['b', b]), t('زينة + خلفية بسعر أقل')) + sec(t('جديد'), all.filter(([, x]) => x.n))
    + sec(t('الأكثر طلبًا'), all.filter(([, x]) => x.pop)) + sec(t('زينة الصورة'), all.filter(([k]) => k === 'deco'), t('بتظهر حوالين صورتك في كل حتة'))
    + sec(t('خلفيات البروفايل'), all.filter(([k]) => k === 'fx'), t('صاحبك بيشوفها لما يدوس على صورتك'));
}
async function ocOpen(key) {
  const [kind, id] = key.split('|');
  const it = kind === 'b' ? BUNDLES.find((x) => x.id === id) : DKIND[kind].find((x) => x.id === id); if (!it) return;
  const tryP = { ...me(), ...(kind === 'b' ? { deco: it.deco, fx: it.fx } : { [kind]: id }) };
  const has = kind === 'b' ? owned('deco', it.deco) && owned('fx', it.fx) : owned(kind, id);
  const cost = kind === 'b' ? `<span class="gem"></span>${it.g}` : it.vip ? 'VIP' : it.g ? `<span class="gem"></span>${it.g}` : `<span class="coin"></span>${fmt(it.c)}`;
  const c = modal(`<div class="ocv"><h2>${t(it.name)}</h2>${profileCard(tryP, false)}
    ${has ? `<button class="btn-gold" data-ouse>${t('استخدم')}</button>` : `<button class="btn-gold" data-obuy>${t('اشتري')} · ${cost}</button>`}
    <button class="btn-ghost sm" data-mclose>${t('رجوع')}</button></div>`, 'pmodal');
  on($('[data-mclose]', c), 'click', closeModal);
  const use = () => { if (kind === 'b') { P.deco = it.deco; P.fx = it.fx; } else P[kind] = id; save(); closeModal(); render(); toast(t('اتلبست ✓')); };
  on($('[data-ouse]', c), 'click', use);
  on($('[data-obuy]', c), 'click', () => {
    if (kind !== 'b' && it.vip && !isVip()) { closeModal(); shopTab = 'vip'; render(); toast(t('ده للـ VIP')); return; }
    const err = kind === 'b' ? buyBundle(it) : buy(kind, it); if (err) { toast(t(err)); return; }
    sound('coin'); confetti(); use();
  });
}
// hidden owner switch: tap the version 7 times -> Google test ads on this phone
let verTaps = 0, verT = 0;
// page actions
on(document, 'click', async (e) => {
  const tg = e.target;
  const lb = tg.closest('[data-lang]'); if (lb) { setLang(lb.dataset.lang); const r = $('#room'); r.innerHTML = ''; delete r.dataset.built; sound('tap'); render(); return; }
  if (tg.closest('[data-wheel]')) { sound('tap'); wheelModal(); return; }
  if (tg.closest('[data-mis]')) { sound('tap'); missionsModal(); return; }
  if (tg.closest('[data-ver]')) { clearTimeout(verT); verT = setTimeout(() => { verTaps = 0; }, 1500); if (++verTaps >= 7) { verTaps = 0; setTestAds(!testAds()); toast(testAds() ? t('إعلانات التجربة اشتغلت على الموبايل ده') : t('رجعت الإعلانات الحقيقية')); render(); } return; }
  if (tg.closest('[data-daily] .btn-gold')) { const r = claimDaily(); if (r) { sound('coin'); toast(r.g ? t('+{c} عملة و{g} جواهر', { c: r.c, g: r.g }) : t('+{c} عملة', { c: r.c })); render(); } return; }
  const host = tg.closest('[data-host]'); if (host && !roomShown()) { audio(); pendingGame = host.dataset.host || ''; hostRoom(me()); render(); return; }
  const bot = tg.closest('[data-bot]'); if (bot) { audio(); botRoom(me(), bot.dataset.bot); render(); return; }
  if (tg.closest('[data-ad]')) { if (await watchAd()) { P.coins += AD_COINS; save(); sound('coin'); toast(t('+{c} عملة', { c: AD_COINS })); render(); } return; }
  if (tg.closest('[data-golb]')) { frTab = 'lb'; board = null; go('fr'); return; }
  const cpi = tg.closest('[data-cpid]'); if (cpi) { copyId(cpi.dataset.cpid); return; }
  const ftb = tg.closest('[data-ftb]'); if (ftb) { frTab = ftb.dataset.ftb; if (frTab === 'lb' && Date.now() - boardAt > 60000) board = null; sound('tap'); render(); return; }
  const lbk = tg.closest('[data-lbk]'); if (lbk) { lbKind = lbk.dataset.lbk; render(); return; }
  if (tg.closest('[data-lbre]')) { board = null; render(); return; }
  const fi = tg.closest('[data-finv]'); if (fi) { const f = P.friends.find((x) => x.uid === fi.dataset.finv); if (f) inviteFriend(f); return; }
  const ra = tg.closest('[data-racc]'); if (ra) { acceptFriend(ra.dataset.racc); sound('coin'); toast(t('بقيتوا صحاب ✓')); render(); return; }
  const rd = tg.closest('[data-rdec]'); if (rd) { declineFriend(rd.dataset.rdec); render(); return; }
  const ub = tg.closest('[data-unblk]'); if (ub) { unblock(ub.dataset.unblk); render(); return; }
  const fu = tg.closest('.frow[data-uid]'); if (fu && !roomShown()) { sound('tap'); openUid(fu.dataset.uid); return; }
  const fv = tg.closest('[data-fav]'); if (fv) { const on1 = toggleFav(fv.dataset.fav); sound('tap'); toast(on1 ? t('اتضافت للمفضلة') : t('اتشالت من المفضلة')); render(); return; }
  const oc = tg.closest('[data-oc]'); if (oc) { sound('tap'); ocOpen(oc.dataset.oc); return; }
  const unw = tg.closest('[data-unw]'); if (unw) { P[unw.dataset.unw] = ''; save(); render(); return; }
  if (tg.closest('[data-edit]')) { editProfile(false); return; }
  if (tg.closest('[data-photo]')) { pickPhoto(() => {}); return; }
  const tab = tg.closest('[data-stab]'); if (tab) { shopTab = tab.dataset.stab; sound('tap'); render(); return; }
  const it = tg.closest('[data-item]');
  if (it) {
    const [kind, id] = it.dataset.item.split('|'), list = { av: AVATARS, frame: FRAMES, theme: THEMES, dice: DICE, bubble: BUBBLES, ent: ENTRIES }[kind], item = list.find((x) => x.id === id);
    if (!owned(kind, id)) {
      if (item.vip && !isVip()) { shopTab = 'vip'; render(); toast(t('ده للـ VIP')); return; }
      const cost = item.g ? t('{n} جوهرة', { n: item.g }) : item.c ? t('{n} عملة', { n: item.c }) : '';
      if (cost && !(await ask(t('تشتري ده بـ {c}؟', { c: cost }), t('اشتري')))) return;
      const err = buy(kind, item); if (err) { toast(t(err)); return; }
      sound('coin');
    }
    if (kind === 'av') P.av = id; else if (kind === 'frame') P.frame = id; else if (kind === 'theme') { P.theme = id; applyTheme(); } else P[kind] = id;
    save(); render(); return;
  }
  const cp = tg.closest('[data-cpack]'); if (cp) { const p = COIN_PACKS[+cp.dataset.cpack]; if (!(await ask(t('تبدّل {g} جوهرة بـ {c} عملة؟', { g: p.g, c: p.c }), t('بدّل')))) return; const err = coinPack(p); if (err) toast(t(err)); else { sound('coin'); render(); } return; }
  if (tg.closest('[data-gpack]') || tg.closest('[data-vip]')) { toast(t('الدفع هيتفعّل بعد ما التطبيق ينزل على جوجل بلاي')); return; }
  if (tg.closest('[data-vtrial]')) { if (vipTrial()) { sound('win'); confetti(); toast(t('مبروك! انت VIP لمدة يوم')); render(); } return; }
});
on(document, 'submit', (e) => {
  const f = e.target;
  if (f.matches('[data-srch]')) { e.preventDefault(); const u = $('[data-sid]', f).value.replace(/\D/g, ''); if (u.length < 6) { toast(t('الـ ID أرقام بس (8 أرقام)')); return; } if (u === P.uid) { toast(t('ده الـ ID بتاعك 😄')); return; } openUid(u); return; }
  if (f.matches('[data-join]')) { e.preventDefault(); const c = $('[data-code]', f).value.replace(/\D/g, ''); if (c.length !== 4) { toast(t('الكود 4 أرقام')); return; } audio(); joinRoom(me(), c); render(); }
  if (f.matches('[data-name]')) { e.preventDefault(); const n = $('[data-nm]', f).value.trim(); if (!n) return; P.name = n.slice(0, 16); save(); toast(t('اتحفظ')); render(); }
});
on(document, 'change', (e) => {
  if (e.target.matches('[data-snd]')) { P.sound = e.target.checked; save(); }
  if (e.target.matches('[data-vol]')) volume(+e.target.value);
});

// ------------------------------------------------ the room screen
let pendingGame = '', statusTxt = '', unread = 0, chatOpen = false;
const roomShown = () => RM.bot || RM.st !== 'idle' || !!RM.code || !!statusTxt;
const G = () => GAMES.find((g) => g.id === RM.gameId);
const ctx = {
  get me() { return meIdx(); },
  state: () => RM.gs,
  act: (a) => act(a),
  err: (el, m) => { const x = el.querySelector('[data-err]'); if (x) { x.textContent = m || ''; if (m) { sound('bad'); ctx.pop(x); } } },
  pop: (el) => { if (!el) return; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); },
  sound,
  toast,
  them: () => RM.them.name,
  skin: (who) => (who === meIdx() ? P.dice : who === 1 - meIdx() ? RM.them.dice : '') || '',
  bubble: (who, text) => bubble(who === meIdx() ? 0 : 1, text),
  newEv: (s) => { if (!s.ev) return false; const k = s.gid + ':' + s.ev.id; if (ctx._ev === k) return false; ctx._ev = k; return true; },
};
function bubble(side, text) {
  const seat = $(`#room .seat[data-s="${side}"] .bub`); if (!seat) return;
  seat.className = 'bub bb-' + ((side === 0 ? P.bubble : RM.them.bubble) || 'x');
  seat.textContent = text; seat.classList.remove('on'); void seat.offsetWidth; seat.classList.add('on');
}
function roomShell() {
  const r = $('#room');
  r.innerHTML = `<div class="rtop"><button class="ic" data-rback>${I.back}</button><button class="code" data-copy><small>${t('كود الأوضة')}</small><b data-rc></b></button>
      <span class="net" data-net><i></i><i></i><i></i><i></i><small></small></span><button class="ic" data-music>${I.music}</button></div>
    <div class="seats"><div class="seat" data-s="0"></div><div class="vs" data-vs>VS</div><div class="seat" data-s="1"></div></div>
    <div class="stage"><div class="rstat" data-rs></div><div class="gview" data-gv></div><div class="lobby" data-lobby></div></div>
    <div class="rbar"><button class="ic" data-mic>${I.micOff}</button><button class="ic" data-spk>${I.spk}</button><button class="ic chat-b" data-chat>${I.chat}<i data-unread></i></button><button class="ic" data-emo>${I.smile}</button><button class="ic gift-b" data-gifts>${I.gift}</button></div>
    <div class="drawer" data-drawer><div class="dhead"><b>${t('الشات')}</b><button class="ic" data-dclose>${I.close}</button></div><div class="log" data-log></div>
      <div class="quick">${QUICK().map((q) => `<button data-qk>${esc(q)}</button>`).join('')}</div>
      <form class="cin" data-cform><input maxlength="140" placeholder="${t('اكتب رسالة…')}" data-cin><button class="btn-gold sm">${t('ابعت')}</button></form></div>
    <div class="emos" data-emos>${EMOJI.map((e) => `<button data-e>${e}</button>`).join('')}</div>
    <div class="msheet" data-msheet><b>${t('مزيكا للأوضة')}</b><small>${t('كل اللي في الأوضة هيسمعوها')}</small>${TUNES.map((x) => `<button data-tune="${x.id}">${I.music}${esc(t(x.name))}</button>`).join('')}
      <label class="btn-ghost">${I.song}${t('أغنية من موبايلك')}<input type="file" accept="audio/*" hidden data-song></label><button class="btn-ghost danger" data-mstop>${I.stop}${t('وقّف المزيكا')}</button></div>
    <div class="gsheet" data-gsheet><b>${t('ابعت هدية')}</b><small>${t('الهدية بتزوّد جاذبية صاحبك')}</small><div class="glist">${GIFTS.map((g) => `<button data-gift="${g.id}"><span>${g.e}</span><em>${g.g ? `<span class="gem"></span>${g.g}` : `<span class="coin"></span>${g.c}`}</em></button>`).join('')}</div></div>
    <div class="floats" data-floats></div><div class="gfx" data-gfx></div>`;
  r.dataset.built = '1';
}
function seatHtml(p, side, score, micOn) {
  return `${avHtml(p, 58)}<b>${esc(p.name)}${p.bday ? ' 🎂' : ''}</b><small>${t('مستوى {n}', { n: p.lv || 1 })}${micOn ? ' · 🎙' : ''}</small><span class="score">${score}</span><span class="bub"></span>`;
}
let shownGid = '', resultFor = '', tResult = 0;
function renderRoom() {
  $('#app').classList.add('hidden');
  const r = $('#room'); r.classList.remove('hidden'); if (!r.dataset.built) roomShell();
  const mi = meIdx(), s = RM.gs, sc = s && s.sc ? s.sc : [0, 0], has2 = RM.bot || RM.st === 'lobby' || RM.st === 'game';
  $('[data-rc]', r).textContent = RM.bot ? t('تمرين') : RM.code || '…';
  // seats (keep the speech bubbles alive)
  const fill = (side, p, score, micOn) => {
    const el = $(`.seat[data-s="${side}"]`, r), key = JSON.stringify([p, score, micOn]);
    if (el.dataset.k === key) return; const bub = el.querySelector('.bub');
    el.dataset.k = key; el.innerHTML = seatHtml(p, side, score, micOn); if (bub && bub.classList.contains('on')) el.replaceChild(bub, el.querySelector('.bub'));
  };
  fill(0, me(), s ? sc[mi] : '', AUDIO.mic);
  fill(1, has2 ? RM.them : { name: t('مستنيين…'), av: '⏳', frame: '' }, s ? sc[1 - mi] : '', RM.themMic);
  $(`.seat[data-s="1"]`, r).classList.toggle('empty', !has2);
  $('[data-mic]', r).classList.toggle('on', AUDIO.mic); $('[data-mic]', r).innerHTML = AUDIO.mic ? I.mic : I.micOff;
  $('[data-spk]', r).innerHTML = AUDIO.spk ? I.spk : I.spkOff; $('[data-spk]', r).classList.toggle('off', !AUDIO.spk);
  $('[data-music]', r).classList.toggle('on', !!AUDIO.music);
  $$('[data-mic],[data-spk],[data-music]', r).forEach((b) => { b.disabled = RM.bot && b.dataset.mic !== undefined; });
  // status / waiting / lobby / game
  const rs = $('[data-rs]', r), lob = $('[data-lobby]', r), gv = $('[data-gv]', r);
  rs.innerHTML = statusTxt && !has2 ? `<p>${esc(statusTxt)}</p>${RM.st === 'idle' ? `<button class="btn-gold" data-rback>${t('رجوع')}</button>` : '<div class="spin"></div>'}` : '';
  if (RM.st === 'wait') {
    lob.innerHTML = `<div class="waitbox"><small>${t('ابعت الكود ده لصاحبك')}</small><div class="bigcode">${RM.code}</div><button class="btn-gold" data-share>${I.share}${t('ابعت الكود')}</button><p>${t('أول ما يدخل هتختاروا اللعبة سوا')}</p><div class="spin"></div></div>`;
  } else if (RM.st === 'lobby') {
    if (pendingGame && RM.host) { const g = pendingGame; pendingGame = ''; setTimeout(() => pickGame(g), 300); }
    lob.innerHTML = `<h3 class="sec">${t('اختاروا لعبة')}</h3><div class="pick">${GAMES.map((g) => `<button style="--gc:${g.color}" data-pick="${g.id}"><span class="gic">${art(g.id)}</span><b>${t(g.name)}</b></button>`).join('')}</div><p class="note">${t('أي حد فيكم يختار.. واللعبة تبدأ عند الاتنين')}</p>`;
  } else lob.innerHTML = '';
  if (RM.st === 'game' && s && G()) {
    if (shownGid !== s.gid) { shownGid = s.gid; gv.innerHTML = '<div></div>'; gv.firstChild.className = 'g-host'; resultFor = ''; closeModal(); }
    G().view(gv.firstChild, s, ctx);
    $('[data-vs]', r).innerHTML = `<small>${t(G().name)}</small>VS`;
    if (s.st === 'over' && s.over && resultFor !== s.gid) { resultFor = s.gid; clearTimeout(tResult); tResult = setTimeout(() => result(s.gid), 1600); }
  } else { gv.innerHTML = ''; shownGid = ''; $('[data-vs]', r).textContent = 'VS'; }
  net();
}
function net() {
  const el = $('#room [data-net]'); if (!el) return;
  const alive = RM.bot || (NET.last && Date.now() - NET.last < 5000), rtt = NET.rtt;
  const n = RM.bot ? 4 : !alive ? 0 : rtt < 150 ? 4 : rtt < 300 ? 3 : rtt < 600 ? 2 : 1;
  $$('i', el).forEach((b, i) => b.classList.toggle('on', i < n));
  el.className = 'net q' + n;
  $('small', el).textContent = RM.bot ? '' : alive ? Math.round(rtt) + 'ms' + (p2pOn() ? '' : ' · ' + t('ريلاي')) : '';
}
async function result(gid) {
  const s = RM.gs; if (!s || s.gid !== gid || s.st !== 'over' || !s.over) { resultFor = ''; return; }
  const mi = meIdx(), w = s.over.w, res = w === -1 ? 'draw' : w === mi ? 'win' : 'lose', gm = G();
  const rw = reward(gm.id, res); publishMe();
  if (res === 'win') { sound('win'); confetti(); } else sound('lose');
  const head = res === 'win' ? '🏆 ' + t('كسبت!') : res === 'draw' ? '🤝 ' + t('تعادل') : '😓 ' + t('خسرت');
  const c = modal(`<div class="res ${res}"><h2>${head}</h2><div class="rsc"><span>${avHtml(me(), 52)}<b>${s.sc[mi]}</b></span><i>-</i><span>${avHtml(RM.them, 52)}<b>${s.sc[1 - mi]}</b></span></div>
    <div class="earn"><span><span class="coin"></span>+${rw.c}</span><span>+${rw.x} XP</span></div>${rw.up ? `<p class="lvup">🎉 ${t('مستوى جديد {n}! +5 جواهر', { n: level() })}</p>` : ''}
    <button class="btn-ad" data-dbl>${isVip() ? I.crown + t('ضاعف المكافأة (VIP)') : I.play + t('شوف إعلان وضاعف المكافأة')} <b>+${rw.c}</b></button>
    <div class="row2"><button class="btn-gold" data-again>${t('ماتش تاني')}</button><button class="btn-ghost" data-out>${RM.bot ? t('الرئيسية') : t('اختاروا لعبة')}</button></div></div>`, 'sticky');
  on($('[data-dbl]', c), 'click', async (e) => {
    const b = e.currentTarget; b.disabled = true;
    if (isVip() || await watchAd()) { P.coins += rw.c; save(); sound('coin'); b.textContent = '✓ ' + t('اتضاعفت'); } else b.disabled = false;
  });
  on($('[data-again]', c), 'click', () => { closeModal(); pickGame(gm.id); });
  on($('[data-out]', c), 'click', () => { closeModal(); if (RM.bot) { leave(); statusTxt = ''; page = 'home'; render(); } else toLobby(); });
}
async function exitRoom() {
  if (RM.st === 'game' && RM.gs && RM.gs.st !== 'over' && !(await ask(t('تخرج من الماتش؟'), t('اخرج'), t('كمّل')))) return;
  musicStop(); leave(); statusTxt = ''; pendingGame = ''; chatOpen = false; unread = 0;
  const r = $('#room'); r.innerHTML = ''; delete r.dataset.built; page = 'home'; render();
}
function addChatLine(who, x) {
  const log = $('#room [data-log]'); if (!log) return;
  const d = document.createElement('p'); d.className = who === -1 ? 'sys' : (who === 0 ? 'mine bb-' + (P.bubble || 'x') : 'theirs bb-' + (RM.them.bubble || 'x'));
  d.innerHTML = who === -1 ? esc(x) : `<b>${esc(who === 0 ? P.name || t('انت') : RM.them.name)}</b>${esc(x)}`;
  log.appendChild(d); log.scrollTop = log.scrollHeight;
  if (who === 1) { bubble(1, x); sound('msg'); if (!chatOpen) { unread++; const u = $('#room [data-unread]'); if (u) u.textContent = unread; } }
}
function floatEmoji(side, e) {
  const box = $('#room [data-floats]'); if (!box) return;
  const f = document.createElement('i'); f.textContent = e; f.className = 'fl s' + side; f.style.left = (side === 0 ? 12 : 62) + Math.random() * 22 + '%';
  box.appendChild(f); setTimeout(() => f.remove(), 2200);
}
// room clicks
on(document, 'click', async (e) => {
  const tg = e.target, r = $('#room'); if (!r.contains(tg)) return;
  if (tg.closest('[data-rback]')) { exitRoom(); return; }
  if (tg.closest('[data-copy]') && RM.code) { try { await navigator.clipboard.writeText(RM.code); toast(t('الكود اتنسخ')); } catch (er) { toast(t('الكود: {c}', { c: RM.code })); } return; }
  if (tg.closest('[data-share]')) {
    const msg = t('تعالى نلعب في لَمّة! كود الأوضة: {c}', { c: RM.code });
    try { if (navigator.share) await navigator.share({ text: msg }); else { await navigator.clipboard.writeText(msg); toast(t('الرسالة اتنسخت.. ابعتها لصاحبك')); } } catch (er) { /* cancelled */ }
    return;
  }
  const pk = tg.closest('[data-pick]'); if (pk) { sound('tap'); pickGame(pk.dataset.pick); return; }
  if (tg.closest('[data-mic]')) { await mic(!AUDIO.mic); return; }
  if (tg.closest('[data-spk]')) { speaker(!AUDIO.spk); return; }
  if (tg.closest('[data-chat]')) { chatOpen = !chatOpen; $('[data-drawer]', r).classList.toggle('on', chatOpen); unread = 0; $('[data-unread]', r).textContent = ''; $('[data-emos]', r).classList.remove('on'); return; }
  if (tg.closest('[data-dclose]')) { chatOpen = false; $('[data-drawer]', r).classList.remove('on'); return; }
  if (tg.closest("[data-qk]")) { track('chat'); chat(tg.closest("[data-qk]").textContent); bubble(0, tg.closest("[data-qk]").textContent); return; }
  const st = tg.closest('.seat'); if (st && !st.classList.contains('empty') && !tg.closest('.bub')) { playerCard(st.dataset.s === '0' ? me() : RM.them, st.dataset.s === '1'); return; }
  if (tg.closest('[data-gifts]')) { $('[data-gsheet]', r).classList.toggle('on'); $('[data-emos]', r).classList.remove('on'); $('[data-msheet]', r).classList.remove('on'); return; }
  const gb = tg.closest('[data-gift]');
  if (gb) {
    const gf = GIFTS.find((x) => x.id === gb.dataset.gift); if (!gf) return;
    if (!RM.bot && !(RM.st === 'lobby' || RM.st === 'game')) { toast(t('استنى صاحبك يدخل الأوضة')); return; }
    const err = payGift(gf); if (err) { toast(t(err)); return; }
    gift(gf.id); $('[data-gsheet]', r).classList.remove('on'); return;
  }
  if (tg.closest('[data-emo]')) { $('[data-emos]', r).classList.toggle('on'); $('[data-msheet]', r).classList.remove('on'); return; }
  if (tg.closest('[data-e]')) { react(tg.closest('[data-e]').textContent); $('[data-emos]', r).classList.remove('on'); return; }
  if (tg.closest('[data-music]')) { $('[data-msheet]', r).classList.toggle('on'); $('[data-emos]', r).classList.remove('on'); return; }
  const tn = tg.closest('[data-tune]'); if (tn) { tune(tn.dataset.tune); $('[data-msheet]', r).classList.remove('on'); return; }
  if (tg.closest('[data-mstop]')) { musicStop(); $('[data-msheet]', r).classList.remove('on'); return; }
});
on(document, 'submit', (e) => { if (e.target.matches('[data-cform]')) { e.preventDefault(); const i = $('[data-cin]', e.target); if (i.value.trim()) { chat(i.value); bubble(0, i.value.trim()); track('chat'); } i.value = ''; } });
on(document, 'change', (e) => { if (e.target.matches('[data-song]')) { song(e.target.files[0]); $('#room [data-msheet]').classList.remove('on'); } });

RM.ui = {
  status: (x) => { statusTxt = x || ''; render(); },
  render: () => render(),
  toast,
  chat: addChatLine,
  gift: giftFx,
  photo: () => { metPlayer(RM.them); renderRoom(); },
  enter: (p) => { metPlayer(p); entryFx(p); if (p.uid && P.muted.includes(p.uid)) muteThem(true); },
  react: floatEmoji,
  sound,
  net,
};

// timer rings and the "talking" glow
setInterval(() => {
  const now = Date.now();
  for (const rg of document.querySelectorAll('[data-ring]')) {
    const dl = +rg.dataset.dl || 0, dur = +rg.dataset.dur || 0, left = dl && dur ? Math.max(0, dl - now) : 0, f = dur ? Math.min(1, left / dur) : 0;
    const fg = rg.querySelector('.fg'); if (fg) fg.style.strokeDashoffset = String(339.3 * (1 - f));
    rg.classList.toggle('low', !!dur && left > 0 && left < 5000); rg.classList.toggle('idle', !dur);
  }
  if (!$('#room').classList.contains('hidden') && !RM.bot) {
    const tk = talking();
    const a = $('#room .seat[data-s="0"]'), b = $('#room .seat[data-s="1"]');
    if (a) a.classList.toggle('talk', tk.me); if (b) b.classList.toggle('talk', tk.them);
  }
}, 100);

// ------------------------------------------------ first run
function welcome() {
  const c = modal(`<div class="welcome"><div class="logo">${t('لَمّة')}</div><div class="wlang">${LANGS.map((l) => `<button class="${LANG === l.id ? 'on' : ''}" data-wl="${l.id}">${l.name}</button>`).join('')}</div>
    <p>${t('ألعاب حلوة تلعبها مع صحابك')}</p>${regForm()}
    <button class="btn-gold" data-wgo>${t('يلا نبدأ')}</button><small>${t('هدية البداية: 300 عملة و20 جوهرة')}</small></div>`, 'sticky');
  on($('.wlang', c), 'click', (e) => { const b = e.target.closest('[data-wl]'); if (!b) return; const keep = regRead(c); setLang(b.dataset.wl); render(); welcome(); regFill($('#modal .card'), keep); });
  regWire(c);
  on($('[data-wgo]', c), 'click', () => { if (!regSave(c)) return; setLang(LANG); save(); closeModal(); sound('coin'); render(); bdayCheck(); });
}
RM.blocked = (u) => P.blocked.includes(u);
window.__lamma = { RM, P, GAMES, render, SOC };
applyDir();
applyTheme();
render();
socialStart();
if (!P.name) welcome(); else if (!P.sex || !P.birth) editProfile(true); else bdayCheck();
