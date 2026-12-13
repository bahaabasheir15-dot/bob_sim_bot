// لَمّة — the app shell: home, shop, profile, settings, the room screen and the match result.
import { RM, NET, meIdx, p2pOn, act, pickGame, toLobby, leave, hostRoom, joinRoom, botRoom, QUICK, EMOJI, AUDIO, TUNES,
  audio, talking, mic, speaker, volume, tune, song, musicStop, chat, react } from './room.js';
import { GAMES } from './games/index.js';
import { P, save, level, lvlProgress, isVip, vipDays, me, reward, dailyState, claimDaily, DAILY, adsLeft, adWatched, AD_COINS,
  AVATARS, FRAMES, THEMES, GEM_PACKS, COIN_PACKS, VIP_PRICE, buy, owned, coinPack, vipTrial } from './econ.js';
import { showRewarded, testAds, setTestAds } from './ads.js';
import { esc } from './games/util.js';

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
    const c = modal(`<p class="ask">${esc(text)}</p><div class="row2"><button class="btn-gold" data-y>${esc(yes)}</button><button class="btn-ghost" data-n>${esc(no)}</button></div>`);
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
    b.textContent = n; x.disabled = true; x.textContent = 'استنى…';
    const t = setInterval(() => { n--; b.textContent = n; if (n <= 0) { clearInterval(t); x.disabled = false; x.textContent = 'خد المكافأة ✓'; } }, 1000);
    x.onclick = () => { clearInterval(t); el.classList.remove('on'); res(n <= 0); };
  });
}
async function watchAd() {
  if (adsLeft() <= 0) { toast('خلصت إعلانات النهارده.. تعالى بكرة'); return false; }
  const ok = await showRewarded(fakeAd);
  if (ok) adWatched(); else toast('الإعلان ماكملش');
  return ok;
}

// ------------------------------------------------ avatar markup
const avHtml = (p, size = 48) => `<span class="av fr-${esc(p.frame || 'none')}" style="--as:${size}px"><span>${esc(p.av || '🙂')}</span>${p.vip ? '<em class="vipb">VIP</em>' : ''}</span>`;
function applyTheme() {
  const t = THEMES.find((x) => x.id === P.theme) || THEMES[0], r = document.documentElement.style;
  ['--t1', '--t2', '--t3', '--t4'].forEach((k, i) => r.setProperty(k, t.c3[i]));
}

// ------------------------------------------------ top bar and pages
function topbar() {
  $('#top').innerHTML = `<button class="me-chip" data-go="me">${avHtml(me(), 40)}<span><b>${esc(P.name || 'لاعب')}</b><small>مستوى ${level()} <i class="lv"><i style="width:${Math.round(lvlProgress() * 100)}%"></i></i></small></span></button>
    <button class="money" data-go="shop" data-tab="coins"><span class="coin"></span>${fmt(P.coins)}<em>+</em></button>
    <button class="money gem-m" data-go="shop" data-tab="gems"><span class="gem"></span>${fmt(P.gems)}<em>+</em></button>`;
}
let page = 'home', shopTab = 'av';
function go(p, tab) { page = p; if (tab) shopTab = tab; render(); $('#page').scrollTop = 0; sound('tap'); }
on(document, 'click', (e) => { const b = e.target.closest('[data-go]'); if (b) go(b.dataset.go, b.dataset.tab); });

function homePage() {
  const d = dailyState();
  return `<div class="daily ${d.claimed ? 'done' : ''}" data-daily>
      <div><b>${d.claimed ? 'أخدت هدية النهارده ✓' : 'هدية اليوم ' + d.day + ' من 7'}</b><small>${d.claimed ? 'ارجع بكرة تكمّل السلسلة' : 'العب كل يوم والهدية تكبر'}</small></div>
      <div class="dots">${DAILY.map((x, i) => `<i class="${i < d.day - (d.claimed ? 0 : 1) ? 'got' : i === d.day - 1 && !d.claimed ? 'now' : ''}">${x.g ? '💎' : i + 1}</i>`).join('')}</div>
      ${d.claimed ? '' : '<button class="btn-gold sm">خد الهدية</button>'}
    </div>
    <div class="play2">
      <button class="big-btn host" data-host><span>🏠</span><b>اعمل أوضة</b><small>وابعت الكود لصاحبك</small></button>
      <form class="big-btn join" data-join><span>🔑</span><b>ادخل أوضة</b><input inputmode="numeric" maxlength="4" placeholder="الكود" data-code><button class="btn-gold sm">ادخل</button></form>
    </div>
    <h3 class="sec">الألعاب <small>اتمرّن ضد الكمبيوتر أو العب مع صاحبك</small></h3>
    <div class="games">${GAMES.map((g) => { const st = P.stats[g.id] || { w: 0, l: 0, d: 0 };
      return `<div class="gcard" style="--gc:${g.color}"><div class="gic">${g.icon}</div><div class="gtx"><b>${g.name}</b><small>${g.desc}</small><em>فوز ${st.w} · خسارة ${st.l}</em></div>
        <div class="gbt"><button class="btn-ghost sm" data-bot="${g.id}">🤖 اتمرّن</button><button class="btn-gold sm" data-host="${g.id}">👥 مع صاحب</button></div></div>`; }).join('')}</div>
    <button class="free-coins" data-ad>🎬 شوف إعلان وخد <b>${AD_COINS}</b> عملة <small>(باقي ${adsLeft()} النهارده)</small></button>`;
}
function shopItems(kind, list) {
  return `<div class="items">${list.map((it) => {
    const has = owned(kind, it.id), cur = kind === 'av' ? P.av === it.id : kind === 'frame' ? P.frame === it.id : P.theme === it.id;
    const look = kind === 'av' ? avHtml({ av: it.id, frame: P.frame }, 54) : kind === 'frame' ? avHtml({ av: P.av, frame: it.id }, 54)
      : `<span class="tile mini" style="--t1:${it.c3[0]};--t2:${it.c3[1]};--t3:${it.c3[2]};--t4:${it.c3[3]}">ل</span>`;
    const price = has ? (cur ? '<em class="cur">لابسه</em>' : '<em>استخدم</em>') : it.vip ? '<em class="vipp">VIP</em>' : it.g ? `<em><span class="gem"></span>${it.g}</em>` : it.c ? `<em><span class="coin"></span>${fmt(it.c)}</em>` : '<em>مجاني</em>';
    return `<button class="item ${cur ? 'sel' : ''}" data-item="${kind}|${it.id}">${look}${it.name ? `<small>${it.name}</small>` : ''}${price}</button>`; }).join('')}</div>`;
}
function shopPage() {
  const tabs = [['av', 'الوشوش'], ['frame', 'الإطارات'], ['theme', 'شكل الحروف'], ['coins', 'عملات'], ['gems', 'جواهر'], ['vip', 'VIP 👑']];
  let body = '';
  if (shopTab === 'av') body = shopItems('av', AVATARS);
  if (shopTab === 'frame') body = shopItems('frame', FRAMES);
  if (shopTab === 'theme') body = shopItems('theme', THEMES);
  if (shopTab === 'coins') body = `<button class="free-coins" data-ad>🎬 إعلان = <b>${AD_COINS}</b> عملة ببلاش <small>(باقي ${adsLeft()})</small></button>
    <div class="packs">${COIN_PACKS.map((p, i) => `<button class="pack" data-cpack="${i}"><span class="coin big"></span><b>${fmt(p.c)}</b><em><span class="gem"></span>${p.g}</em></button>`).join('')}</div>
    <p class="note">العملات بتكسبها من اللعب (الفوز = 60) والهدية اليومية والإعلانات.</p>`;
  if (shopTab === 'gems') body = `<div class="packs">${GEM_PACKS.map((p, i) => `<button class="pack gems" data-gpack="${i}">${p.tag ? `<i class="tag">${p.tag}</i>` : ''}<span class="gem big"></span><b>${p.g}</b><em>${p.price}</em></button>`).join('')}</div>
    <p class="note">الدفع بيتفعّل لما التطبيق ينزل على جوجل بلاي.</p>`;
  if (shopTab === 'vip') body = `<div class="vip-card"><h2>👑 لمّة VIP</h2>
    <ul><li>من غير إعلانات: المكافأة المضاعفة بدوسة</li><li>عملات أكتر ×1.5 في كل ماتش</li><li>الهدية اليومية ×2</li><li>إطار ماسي + وش 💎 + شكل حروف أسود ودهب</li><li>علامة VIP جنب اسمك في الأوضة</li></ul>
    ${isVip() ? `<p class="vip-on">انت VIP — باقي ${vipDays()} يوم</p>` : ''}
    <button class="btn-gold" data-vip>اشترك ${VIP_PRICE}</button>
    ${P.vipTrial ? '' : '<button class="btn-ghost" data-vtrial>جرّب VIP يوم ببلاش</button>'}</div>`;
  return `<div class="tabs">${tabs.map(([k, n]) => `<button class="${shopTab === k ? 'on' : ''}" data-stab="${k}">${n}</button>`).join('')}</div>${body}`;
}
function mePage() {
  const tot = GAMES.reduce((a, g) => { const s = P.stats[g.id] || {}; a.w += s.w || 0; a.l += s.l || 0; a.d += s.d || 0; return a; }, { w: 0, l: 0, d: 0 });
  const n = tot.w + tot.l + tot.d;
  return `<div class="prof">${avHtml(me(), 96)}<form data-name><input maxlength="16" value="${esc(P.name)}" placeholder="اسمك" data-nm><button class="btn-gold sm">حفظ</button></form>
    <div class="lvbig"><b>مستوى ${level()}</b><i class="lv"><i style="width:${Math.round(lvlProgress() * 100)}%"></i></i><small>${P.xp} XP · كل مستوى جديد = 5 جواهر</small></div>
    <div class="stats3"><div><b>${n}</b><small>ماتش</small></div><div><b>${tot.w}</b><small>فوز</small></div><div><b>${n ? Math.round((tot.w / n) * 100) : 0}%</b><small>نسبة الفوز</small></div></div>
    <table class="st">${GAMES.map((g) => { const s = P.stats[g.id] || {}; return `<tr><td>${g.icon} ${g.name}</td><td>${s.w || 0} فوز</td><td>${s.l || 0} خسارة</td><td>${s.d || 0} تعادل</td></tr>`; }).join('')}</table>
    <button class="btn-ghost" data-go="shop" data-tab="av">غيّر شكلك من المتجر</button></div>`;
}
function setPage() {
  return `<div class="sets"><label class="sw"><span>المؤثرات الصوتية</span><input type="checkbox" data-snd ${P.sound ? 'checked' : ''}></label>
    <label class="sl"><span>صوت الأوضة (الكلام والمزيكا)</span><input type="range" min="0" max="1" step="0.05" value="${AUDIO.vol}" data-vol></label>
    <div class="about"><b>لَمّة</b><small>ألعاب جماعية بالعربي: حروف وكلمات، اسم حيوان نبات، مين الأسرع، كلمة السر، إكس أو.</small>
    <small>اللعب مع صاحبك بيتم عن طريق كود الأوضة. الكلام بالمايك بيروح لصاحبك مباشرة ومش بيتسجل.</small><small data-ver>نسخة 1.1${testAds() ? ' · إعلانات تجربة' : ''}</small></div></div>`;
}
function render() {
  if (roomShown()) { renderRoom(); return; }
  $('#room').classList.add('hidden'); $('#app').classList.remove('hidden');
  topbar();
  $('#page').innerHTML = page === 'shop' ? shopPage() : page === 'me' ? mePage() : page === 'set' ? setPage() : homePage();
  $$('#nav button').forEach((b) => b.classList.toggle('on', b.dataset.go === page));
}

// hidden owner switch: tap the version 7 times -> Google test ads on this phone
let verTaps = 0, verT = 0;
// page actions
on(document, 'click', async (e) => {
  const t = e.target;
  if (t.closest('[data-ver]')) { clearTimeout(verT); verT = setTimeout(() => { verTaps = 0; }, 1500); if (++verTaps >= 7) { verTaps = 0; setTestAds(!testAds()); toast(testAds() ? 'إعلانات التجربة اشتغلت على الموبايل ده' : 'رجعت الإعلانات الحقيقية'); render(); } return; }
  if (t.closest('[data-daily] .btn-gold')) { const r = claimDaily(); if (r) { sound('coin'); toast('+' + r.c + ' عملة' + (r.g ? ' و' + r.g + ' جواهر' : '')); render(); } return; }
  const host = t.closest('[data-host]'); if (host && !roomShown()) { audio(); pendingGame = host.dataset.host || ''; hostRoom(me()); render(); return; }
  const bot = t.closest('[data-bot]'); if (bot) { audio(); botRoom(me(), bot.dataset.bot); render(); return; }
  if (t.closest('[data-ad]')) { if (await watchAd()) { P.coins += AD_COINS; save(); sound('coin'); toast('+' + AD_COINS + ' عملة'); render(); } return; }
  const tab = t.closest('[data-stab]'); if (tab) { shopTab = tab.dataset.stab; sound('tap'); render(); return; }
  const it = t.closest('[data-item]');
  if (it) {
    const [kind, id] = it.dataset.item.split('|'), list = kind === 'av' ? AVATARS : kind === 'frame' ? FRAMES : THEMES, item = list.find((x) => x.id === id);
    if (!owned(kind, id)) {
      if (item.vip && !isVip()) { shopTab = 'vip'; render(); toast('ده للـ VIP'); return; }
      const cost = item.g ? item.g + ' جوهرة' : item.c ? item.c + ' عملة' : '';
      if (cost && !(await ask('تشتري ده بـ ' + cost + '؟', 'اشتري'))) return;
      const err = buy(kind, item); if (err) { toast(err); return; }
      sound('coin');
    }
    if (kind === 'av') P.av = id; else if (kind === 'frame') P.frame = id; else { P.theme = id; applyTheme(); }
    save(); render(); return;
  }
  const cp = t.closest('[data-cpack]'); if (cp) { const p = COIN_PACKS[+cp.dataset.cpack]; if (!(await ask('تبدّل ' + p.g + ' جوهرة بـ ' + p.c + ' عملة؟', 'بدّل'))) return; const err = coinPack(p); if (err) toast(err); else { sound('coin'); render(); } return; }
  if (t.closest('[data-gpack]') || t.closest('[data-vip]')) { toast('الدفع هيتفعّل بعد ما التطبيق ينزل على جوجل بلاي'); return; }
  if (t.closest('[data-vtrial]')) { if (vipTrial()) { sound('win'); confetti(); toast('مبروك! انت VIP لمدة يوم'); render(); } return; }
});
on(document, 'submit', (e) => {
  const f = e.target;
  if (f.matches('[data-join]')) { e.preventDefault(); const c = $('[data-code]', f).value.replace(/\D/g, ''); if (c.length !== 4) { toast('الكود 4 أرقام'); return; } audio(); joinRoom(me(), c); render(); }
  if (f.matches('[data-name]')) { e.preventDefault(); const n = $('[data-nm]', f).value.trim(); if (!n) return; P.name = n.slice(0, 16); save(); toast('اتحفظ'); render(); }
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
  bubble: (who, text) => bubble(who === meIdx() ? 0 : 1, text),
  newEv: (s) => { if (!s.ev) return false; const k = s.gid + ':' + s.ev.id; if (ctx._ev === k) return false; ctx._ev = k; return true; },
};
function bubble(side, text) {
  const seat = $(`#room .seat[data-s="${side}"] .bub`); if (!seat) return;
  seat.textContent = text; seat.classList.remove('on'); void seat.offsetWidth; seat.classList.add('on');
}
function roomShell() {
  const r = $('#room');
  r.innerHTML = `<div class="rtop"><button class="ic" data-rback>‹</button><button class="code" data-copy><small>كود الأوضة</small><b data-rc></b></button>
      <span class="net" data-net><i></i><i></i><i></i><i></i><small></small></span><button class="ic" data-music>🎵</button></div>
    <div class="seats"><div class="seat" data-s="0"></div><div class="vs" data-vs>VS</div><div class="seat" data-s="1"></div></div>
    <div class="stage"><div class="rstat" data-rs></div><div class="gview" data-gv></div><div class="lobby" data-lobby></div></div>
    <div class="rbar"><button class="ic" data-mic>🎙</button><button class="ic" data-spk>🔊</button><button class="ic chat-b" data-chat>💬<i data-unread></i></button><button class="ic" data-emo>😀</button></div>
    <div class="drawer" data-drawer><div class="dhead"><b>الشات</b><button class="ic" data-dclose>✕</button></div><div class="log" data-log></div>
      <div class="quick">${QUICK.map((q) => `<button data-qk>${esc(q)}</button>`).join('')}</div>
      <form class="cin" data-cform><input maxlength="140" placeholder="اكتب رسالة…" data-cin><button class="btn-gold sm">ابعت</button></form></div>
    <div class="emos" data-emos>${EMOJI.map((e) => `<button data-e>${e}</button>`).join('')}</div>
    <div class="msheet" data-msheet><b>مزيكا للأوضة</b><small>كل اللي في الأوضة هيسمعوها</small>${TUNES.map((t) => `<button data-tune="${t.id}">${esc(t.name)}</button>`).join('')}
      <label class="btn-ghost">🎧 أغنية من موبايلك<input type="file" accept="audio/*" hidden data-song></label><button class="btn-ghost danger" data-mstop>وقّف المزيكا</button></div>
    <div class="floats" data-floats></div>`;
  r.dataset.built = '1';
}
function seatHtml(p, side, score, micOn) {
  return `${avHtml(p, 58)}<b>${esc(p.name)}</b><small>مستوى ${p.lv || 1}${micOn ? ' · 🎙' : ''}</small><span class="score">${score}</span><span class="bub"></span>`;
}
let shownGid = '', resultFor = '', tResult = 0;
function renderRoom() {
  $('#app').classList.add('hidden');
  const r = $('#room'); r.classList.remove('hidden'); if (!r.dataset.built) roomShell();
  const mi = meIdx(), s = RM.gs, sc = s && s.sc ? s.sc : [0, 0], has2 = RM.bot || RM.st === 'lobby' || RM.st === 'game';
  $('[data-rc]', r).textContent = RM.bot ? 'تمرين' : RM.code || '…';
  // seats (keep the speech bubbles alive)
  const fill = (side, p, score, micOn) => {
    const el = $(`.seat[data-s="${side}"]`, r), key = JSON.stringify([p, score, micOn]);
    if (el.dataset.k === key) return; const bub = el.querySelector('.bub');
    el.dataset.k = key; el.innerHTML = seatHtml(p, side, score, micOn); if (bub && bub.classList.contains('on')) el.replaceChild(bub, el.querySelector('.bub'));
  };
  fill(0, me(), s ? sc[mi] : '', AUDIO.mic);
  fill(1, has2 ? RM.them : { name: 'مستنيين…', av: '⏳', frame: '' }, s ? sc[1 - mi] : '', RM.themMic);
  $(`.seat[data-s="1"]`, r).classList.toggle('empty', !has2);
  $('[data-mic]', r).classList.toggle('on', AUDIO.mic); $('[data-mic]', r).textContent = AUDIO.mic ? '🎙' : '🔇';
  $('[data-spk]', r).textContent = AUDIO.spk ? '🔊' : '🔈'; $('[data-spk]', r).classList.toggle('off', !AUDIO.spk);
  $('[data-music]', r).classList.toggle('on', !!AUDIO.music);
  $$('[data-mic],[data-spk],[data-music]', r).forEach((b) => { b.disabled = RM.bot && b.dataset.mic !== undefined; });
  // status / waiting / lobby / game
  const rs = $('[data-rs]', r), lob = $('[data-lobby]', r), gv = $('[data-gv]', r);
  rs.innerHTML = statusTxt && !has2 ? `<p>${esc(statusTxt)}</p>${RM.st === 'idle' ? '<button class="btn-gold" data-rback>رجوع</button>' : '<div class="spin"></div>'}` : '';
  if (RM.st === 'wait') {
    lob.innerHTML = `<div class="waitbox"><small>ابعت الكود ده لصاحبك</small><div class="bigcode">${RM.code}</div><button class="btn-gold" data-share>ابعت الكود 📤</button><p>أول ما يدخل هتختاروا اللعبة سوا</p><div class="spin"></div></div>`;
  } else if (RM.st === 'lobby') {
    if (pendingGame && RM.host) { const g = pendingGame; pendingGame = ''; setTimeout(() => pickGame(g), 300); }
    lob.innerHTML = `<h3 class="sec">اختاروا لعبة</h3><div class="pick">${GAMES.map((g) => `<button style="--gc:${g.color}" data-pick="${g.id}"><span>${g.icon}</span><b>${g.name}</b></button>`).join('')}</div><p class="note">أي حد فيكم يختار.. واللعبة تبدأ عند الاتنين</p>`;
  } else lob.innerHTML = '';
  if (RM.st === 'game' && s && G()) {
    if (shownGid !== s.gid) { shownGid = s.gid; gv.innerHTML = '<div></div>'; gv.firstChild.className = 'g-host'; resultFor = ''; closeModal(); }
    G().view(gv.firstChild, s, ctx);
    $('[data-vs]', r).innerHTML = `<small>${G().icon} ${G().name}</small>VS`;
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
  $('small', el).textContent = RM.bot ? '' : alive ? Math.round(rtt) + 'ms' + (p2pOn() ? '' : ' · ريلاي') : '';
}
async function result(gid) {
  const s = RM.gs; if (!s || s.gid !== gid || s.st !== 'over' || !s.over) { resultFor = ''; return; }
  const mi = meIdx(), w = s.over.w, res = w === -1 ? 'draw' : w === mi ? 'win' : 'lose', gm = G();
  const rw = reward(gm.id, res);
  if (res === 'win') { sound('win'); confetti(); } else sound('lose');
  const head = res === 'win' ? '🏆 كسبت!' : res === 'draw' ? '🤝 تعادل' : '😓 خسرت';
  const c = modal(`<div class="res ${res}"><h2>${head}</h2><div class="rsc"><span>${avHtml(me(), 52)}<b>${s.sc[mi]}</b></span><i>-</i><span>${avHtml(RM.them, 52)}<b>${s.sc[1 - mi]}</b></span></div>
    <div class="earn"><span><span class="coin"></span>+${rw.c}</span><span>+${rw.x} XP</span></div>${rw.up ? `<p class="lvup">🎉 مستوى جديد ${level()}! +5 جواهر</p>` : ''}
    <button class="btn-ad" data-dbl>${isVip() ? '👑 ضاعف المكافأة (VIP)' : '🎬 شوف إعلان وضاعف المكافأة'} <b>+${rw.c}</b></button>
    <div class="row2"><button class="btn-gold" data-again>ماتش تاني</button><button class="btn-ghost" data-out>${RM.bot ? 'الرئيسية' : 'اختاروا لعبة'}</button></div></div>`, 'sticky');
  on($('[data-dbl]', c), 'click', async (e) => {
    const b = e.currentTarget; b.disabled = true;
    if (isVip() || await watchAd()) { P.coins += rw.c; save(); sound('coin'); b.textContent = '✓ اتضاعفت'; } else b.disabled = false;
  });
  on($('[data-again]', c), 'click', () => { closeModal(); pickGame(gm.id); });
  on($('[data-out]', c), 'click', () => { closeModal(); if (RM.bot) { leave(); statusTxt = ''; page = 'home'; render(); } else toLobby(); });
}
async function exitRoom() {
  if (RM.st === 'game' && RM.gs && RM.gs.st !== 'over' && !(await ask('تخرج من الماتش؟', 'اخرج', 'كمّل'))) return;
  musicStop(); leave(); statusTxt = ''; pendingGame = ''; chatOpen = false; unread = 0;
  const r = $('#room'); r.innerHTML = ''; delete r.dataset.built; page = 'home'; render();
}
function addChatLine(who, x) {
  const log = $('#room [data-log]'); if (!log) return;
  const d = document.createElement('p'); d.className = who === -1 ? 'sys' : who === 0 ? 'mine' : 'theirs';
  d.innerHTML = who === -1 ? esc(x) : `<b>${esc(who === 0 ? P.name || 'انت' : RM.them.name)}</b>${esc(x)}`;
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
  const t = e.target, r = $('#room'); if (!r.contains(t)) return;
  if (t.closest('[data-rback]')) { exitRoom(); return; }
  if (t.closest('[data-copy]') && RM.code) { try { await navigator.clipboard.writeText(RM.code); toast('الكود اتنسخ'); } catch (er) { toast('الكود: ' + RM.code); } return; }
  if (t.closest('[data-share]')) {
    const msg = 'تعالى نلعب في لَمّة! كود الأوضة: ' + RM.code;
    try { if (navigator.share) await navigator.share({ text: msg }); else { await navigator.clipboard.writeText(msg); toast('الرسالة اتنسخت.. ابعتها لصاحبك'); } } catch (er) { /* cancelled */ }
    return;
  }
  const pk = t.closest('[data-pick]'); if (pk) { sound('tap'); pickGame(pk.dataset.pick); return; }
  if (t.closest('[data-mic]')) { await mic(!AUDIO.mic); return; }
  if (t.closest('[data-spk]')) { speaker(!AUDIO.spk); return; }
  if (t.closest('[data-chat]')) { chatOpen = !chatOpen; $('[data-drawer]', r).classList.toggle('on', chatOpen); unread = 0; $('[data-unread]', r).textContent = ''; $('[data-emos]', r).classList.remove('on'); return; }
  if (t.closest('[data-dclose]')) { chatOpen = false; $('[data-drawer]', r).classList.remove('on'); return; }
  if (t.closest("[data-qk]")) { chat(t.closest("[data-qk]").textContent); bubble(0, t.closest("[data-qk]").textContent); return; }
  if (t.closest('[data-emo]')) { $('[data-emos]', r).classList.toggle('on'); $('[data-msheet]', r).classList.remove('on'); return; }
  if (t.closest('[data-e]')) { react(t.closest('[data-e]').textContent); $('[data-emos]', r).classList.remove('on'); return; }
  if (t.closest('[data-music]')) { $('[data-msheet]', r).classList.toggle('on'); $('[data-emos]', r).classList.remove('on'); return; }
  const tn = t.closest('[data-tune]'); if (tn) { tune(tn.dataset.tune); $('[data-msheet]', r).classList.remove('on'); return; }
  if (t.closest('[data-mstop]')) { musicStop(); $('[data-msheet]', r).classList.remove('on'); return; }
});
on(document, 'submit', (e) => { if (e.target.matches('[data-cform]')) { e.preventDefault(); const i = $('[data-cin]', e.target); if (i.value.trim()) { chat(i.value); bubble(0, i.value.trim()); } i.value = ''; } });
on(document, 'change', (e) => { if (e.target.matches('[data-song]')) { song(e.target.files[0]); $('#room [data-msheet]').classList.remove('on'); } });

RM.ui = {
  status: (t) => { statusTxt = t || ''; render(); },
  render: () => render(),
  toast,
  chat: addChatLine,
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
  const c = modal(`<div class="welcome"><div class="logo">لَمّة</div><p>ألعاب حلوة تلعبها مع صحابك</p><input maxlength="16" placeholder="اكتب اسمك" data-wn>
    <div class="wav">${AVATARS.filter((a) => a.p === 0).map((a) => `<button data-wa="${a.id}" class="${P.av === a.id ? 'sel' : ''}">${a.id}</button>`).join('')}</div>
    <button class="btn-gold" data-wgo>يلا نبدأ</button><small>هدية البداية: 300 عملة و20 جوهرة</small></div>`, 'sticky');
  on($('.wav', c), 'click', (e) => { const b = e.target.closest('[data-wa]'); if (!b) return; P.av = b.dataset.wa; $$('[data-wa]', c).forEach((x) => x.classList.toggle('sel', x === b)); });
  on($('[data-wgo]', c), 'click', () => { const n = $('[data-wn]', c).value.trim(); if (!n) { toast('اكتب اسمك الأول'); return; } P.name = n.slice(0, 16); save(); closeModal(); sound('coin'); render(); });
}
window.__lamma = { RM, P, GAMES, render };
applyTheme();
render();
if (!P.name) welcome();
