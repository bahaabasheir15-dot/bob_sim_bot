// لَمّة — the app shell: home, shop, profile, settings, the room screen and the match result.
import { RM, NET, meIdx, sideOf, seatOf as rSeat, setSize, roomSize, setBotMaker, p2pOn, act, pickGame, toLobby, leave, hostRoom, joinRoom, botRoom, QUICK, EMOJI, AUDIO, TUNES,
  audio, talking, mic, speaker, volume, tune, song, musicStop, ytMusic, chat, react, gift, muteThem, setStake } from './room.js';
import { rewardFx } from './rewardfx.js';
import { updateCheck, updateManual, myVersion } from './update.js';
import { ytId, ytShow, ytHide, ytCloseMine } from './yt.js';
import { GAMES } from './games/index.js';
import { ECON, P, save, level, lvlProgress, isVip, vipDays, me, reward, dailyState, claimDaily, DAILY, adsLeft, adWatched, AD_COINS,
  AVATARS, FRAMES, THEMES, GEM_PACKS, COIN_PACKS, VIP_PRICE, buy, owned, coinPack, vipTrial, VIP_TIERS, vipTier, buyVip,
  DICE, BUBBLES, ENTRIES, GIFTS, GIFT_QTY, payGift, gotGift, bagCount, ACHS, achState, achReady, achClaim, report, WHEEL, SPIN_GEMS, wheelState, spin, MISSIONS, MISSION_BONUS, missions, track, claimMission, claimBonus, missionsReady, ACT_CHESTS, actPoints, openChest, metPlayer,
  DECOS, EFFECTS, BUNDLES, bundleFull, buyBundle, toggleFav, ageOf, zodiac, isBirthday, birthdayGift, BDAY_GIFT,
  onSave, level as lvOf, CATS, myStickers, addMsg, unreadMsgs, readMsgs, takeMsgGift, ciState, ciPreview, ciClaim, ciMakeup, ciChest, ciFrame, ciReady, dayK, settleShayeb, NEWBIE_TASKS, newbieOn, newbieReady, newbieClaim, CI_CHESTS, CI_MAKEUP, myId, RIDES, totals, oneRing } from './econ.js';
import { scene, cover, hang } from './art.js';
import { giftFx as vfx, arriveFx, burst, giftImg } from './fx.js';
import { playGift3D, stopGiftSounds } from './gift3d.js';
import { AudioManager } from './audio.js';
import { skel, empty, errorBox } from './states.js';
import { App as CapApp } from '@capacitor/app';
import { entryBanner, giftCard, clearRoomFx } from './roomfx.js';
import { storeInit, storePage, storeClick, storeSubmit, storeChange, buyFlow, SH, storeMount } from './store.js';
import { SEAT_IC, mjWipe, MJ, mjInit, mjFilter, topDay, seatReply as mjSeatReply, BAN_DUR, BAN_WHY, auditList, banList, unban as mjUnban, delMsg as mjDelMsg, shareCard as mjShareCard, scrStart, scrState, scrStop, scrTitle, canScreen, loadList, listPage, roomView, seatsHtml, peopleHtml, listHtml as mjListHtml, top3Html, npHtml, musicSong as mjSong, musicYt as mjYt, musicStop as mjMusicStop, chatHtml, enter as mjEnter, leaveRoom as mjLeave, say as mjSay, sticker as mjStk, sit as mjSit, stand as mjStand, follow as mjFollow, giveGift as mjGive, micOn as mjMicOn, micOff as mjMicOff, speakerToggle as mjSpk, shareGame as mjShareGame, kick as mjKick, isOwner as mjOwner, modAct, setAdmin, roleOf, canModOn, tapRoom, seatOf, seatStates, members as mjMembers, roomLevel, roomSet, setRoom, modAll, topList, giftToNow, giftToList, giftToHtml, joinRoom as mjJoinRoom, quitRoom, clearChat as mjClearChat, voiceReset as mjVoiceReset, callMembers as mjCallMembers, canMod as mjCanMod, dropMember, memberList, memberCount, isMember, saveMyRoom, pinRoom, PIN_SLOTS, PIN_H, PIN_BASE, PIN_STEP, FLAGS, MCATS } from './majlis.js';
import { scrSync, scrOff } from './screen.js';
import { cloud, cloudInit, signInGoogle, fetchSave, backupNow, backupSoon, signOutCloud, deleteCloud, errText as cloudErr } from './cloud.js';
import { avatar, fxHtml } from './look.js';
import { MM, findMatch, cancelMatch, playersOnline, searching } from './mm.js';
import { isBot, botByUid, botCard, randomBot, SHOW_BOT_TAG } from './bots.js';
import { wipeSocial, SOC, socialStart, publishMe, resolveId, findPlayer, warmPhotos, fetchCard, fetchBoard, askFriend, acceptFriend, declineFriend, removeFriend, invite, block, unblock, toggleMute, isFriend, isOnline, lastSeen, photoOf, nameOf, dmSend, dmThreads, dmUnread, dmRead } from './social.js';
import { showRewarded, testAds, setTestAds } from './ads.js';
import { esc, BOT } from './games/util.js';
import { t, LANG, LANGS, setLang, applyDir, hasLang } from './i18n.js';
import { battleState, TIERS, tierOf, nextTier, tierBadge, leftText, CUPS, PLAYER_DIV } from './battle.js';
import { BZ, bzInit, bzStart, bzHtml, bzPaint, bzClick, bzKey } from './mjbuzz.js';
import { I, GAME_ART } from './icons.js';
import { startIcons3D } from './icon3d.js';
import { rankOf, emblem, starsHtml, RANK_TIERS } from './rank.js';
import { relayWake } from './vrelay.js';
import { legendsInit, cardsPage, cardsClick, miniCard, viewCard, packsMount, openPackFlow } from './legendsui.js';
import { wheelInit, wheelModal } from './wheel.js';
import { arenaInit } from './arena.js';
import { wallInit, wallMount, wallClose, setBio } from './wall.js';
import { restoreIfLost, mirror, forget, lastAcct, setAcct } from './keep.js';
import { lobbyInfo, logOpponents, nearBot } from './fair.js';
import { ECO, giftTier, tiersFor, suggestStake, tierOfStake, safeMax, shayebSplit, shayebPool } from './economy.js';
import { badText, BAD_MSG } from './textguard.js';
import { LEAGUES, LG_PTS, LG_SIZE, LG_MOVE, weekEnds, table as lgTable, lgState, takeLeaguePrize, prizeOf } from './league.js';
import { freePackReady as legFree, legOwned, legCount } from './legends.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const on = (el, ev, f) => el && el.addEventListener(ev, f);
// big numbers stay short: 12.5K, 1.4M, 2.1B
const fmt = (n) => { n = Math.floor(+n || 0); const s = (v, u) => (v >= 100 ? Math.round(v) : (Math.round(v * 10) / 10)) + u; return n >= 1e9 ? s(n / 1e9, 'B') : n >= 1e6 ? s(n / 1e6, 'M') : n >= 10000 ? s(n / 1000, 'K') : String(n); };

// ------------------------------------------------ sounds (all through the AudioManager)
const sound = (k) => AudioManager.playSfx(k);

// ------------------------------------------------ toast, modal
let tToast = 0;
// rate limits on this phone (the server will check again): at most n actions of one kind in ms
const RL = {};
function limited(k, n, ms) { const now = Date.now(), a = (RL[k] = (RL[k] || []).filter((x) => now - x < ms)); if (a.length >= n) { toast(t('مهلاً.. انتظر ثانية')); return true; } a.push(now); return false; }
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(tToast); tToast = setTimeout(() => el.classList.remove('on'), 2600); }
// every window has an X in its corner (it counts as "no" for a question)
let onModalX = null;
function modal(html, cls = '') {
  const m = $('#modal'); m.className = 'modal on ' + cls; onModalX = null;
  const o = $('#modal .card'); const n = o.cloneNode(false); n.onclick = null; o.replaceWith(n); // a fresh card: the click handlers of the last sheet must not fire here too
  $('#modal .card').innerHTML = `<button class="mx" data-mx aria-label="${t('أغلق')}"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>` + html;
  return $('#modal .card');
}
const closeModal = () => { $('#modal').className = 'modal'; setTimeout(() => badgeSync(), 30); };
on(document, 'click', (e) => { if (!e.target.closest('#modal [data-mx]')) return; const f = onModalX; onModalX = null; closeModal(); if (f) f(); });
// bottom sheets: an X in the header closes the sheet
const SHEETS = '[data-mjgs],[data-mjstks],[data-mjgm],[data-mjms],[data-gsheet],[data-msheet],[data-emos]';
const shHead = (title) => `<div class="shd"><b>${title}</b><button class="shx" data-shx aria-label="${t('أغلق')}"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>`;
on(document, 'click', (e) => { const x = e.target.closest('[data-shx]'); if (!x) return; const sh = x.closest(SHEETS); if (sh) sh.classList.remove('on'); });
// how many of a gift to send at once
let GQ = 1;
const qtyHtml = () => `<div class="gqty">${GIFT_QTY.map((q) => `<button data-gq="${q}" class="${GQ === q ? 'on' : ''}">×${q}</button>`).join('')}</div>`;
on(document, 'click', (e) => { const b = e.target.closest('[data-gq]'); if (!b) return; GQ = +b.dataset.gq || 1; $$('.gqty [data-gq]').forEach((x) => x.classList.toggle('on', +x.dataset.gq === GQ)); sound('tap'); });
on(document, 'click', (e) => { if (e.target.id === 'modal' && !$('#modal').classList.contains('sticky')) closeModal(); });
function ask(text, yes, no = 'لا') {
  return new Promise((res) => {
    const c = modal(`<p class="ask">${esc(text)}</p><div class="row2"><button class="btn-gold" data-y>${esc(yes)}</button><button class="btn-ghost" data-n>${esc(no === 'لا' ? t('لا') : no)}</button></div>`);
    on($('[data-y]', c), 'click', () => { closeModal(); res(true); });
    on($('[data-n]', c), 'click', () => { closeModal(); res(false); });
    onModalX = () => res(false);
  });
}
function confetti() { // a burst of golden light (no paper confetti)
  const w = innerWidth, h = innerHeight; burst(w / 2, h * 0.4, true);
  setTimeout(() => burst(w * 0.25, h * 0.3, false), 220); setTimeout(() => burst(w * 0.75, h * 0.33, false), 420);
}

// ------------------------------------------------ ads (pretend ad in the browser)
function fakeAd() {
  return new Promise((res) => {
    const el = $('#ad'); el.classList.add('on'); let n = 5;
    const b = $('#ad b'), x = $('#ad button');
    b.textContent = n; x.disabled = true; x.textContent = t('انتظر…'); $('#ad .adbox').textContent = t('إعلان تجريبي'); $('#ad small').textContent = t('تظهر الإعلانات الحقيقية في التطبيق بعد ربط حساب إعلانات');
    const iv = setInterval(() => { n--; b.textContent = n; if (n <= 0) { clearInterval(iv); x.disabled = false; x.textContent = t('استلم المكافأة ✓'); } }, 1000);
    x.onclick = () => { clearInterval(iv); el.classList.remove('on'); res(n <= 0); };
  });
}
async function watchAd() {
  if (adsLeft() <= 0) { toast(t('انتهت إعلانات اليوم.. عُد غداً')); return false; }
  const ok = await showRewarded(fakeAd);
  if (ok) adWatched(); else toast(t('لم يكتمل الإعلان'));
  return ok;
}

// ------------------------------------------------ avatar markup
// a player without a photo in the record (friends list, messages, boards...) gets the photo from their public card:
// shown at once from the phone's cache, or filled into every avatar of that player as soon as it arrives
const avHtml = (p, size) => {
  const u = p && p.uid ? String(p.uid) : '';
  if (u && !p.photo && u !== P.uid && !isBot(u)) { const ph = photoOf(u, fillPhoto); if (ph) p = { ...p, photo: ph }; }
  const h = avatar(p, size); return u ? h.replace('<span class="av ', `<span data-avu="${esc(u)}" class="av `) : h;
};
function fillPhoto(u) {
  const ph = photoOf(u); if (!ph) return;
  document.querySelectorAll(`[data-avu="${CSS.escape(String(u))}"]`).forEach((el) => {
    const img = el.querySelector(':scope > img'); if (img) { img.src = ph; return; }
    const im = document.createElement('img'); im.src = ph; im.alt = ''; const old = el.querySelector(':scope > svg, :scope > span:not(.vipb)'); if (old) old.replaceWith(im); else el.prepend(im);
  });
}
function applyTheme() {
  const th = THEMES.find((x) => x.id === P.theme) || THEMES[0], r = document.documentElement.style;
  ['--t1', '--t2', '--t3', '--t4'].forEach((k, i) => r.setProperty(k, th.c3[i]));
}

// ------------------------------------------------ top bar and pages
function topbar() {
  $('#top').innerHTML = `<button class="me-chip" data-myprof>${avHtml(me(), 40)}<span><b>${esc(P.name || t('لاعب'))}</b><small>${t('مستوى {n}', { n: level() })} <i class="lv"><i style="width:${Math.round(lvlProgress() * 100)}%"></i></i></small></span></button>
    <button class="money" data-go="shop" data-tab="coins"><span class="coin"></span>${fmt(P.coins)}<em>+</em></button>
    <button class="money gem-m" data-go="shop" data-tab="gems"><span class="gem"></span>${fmt(P.gems)}<em>+</em></button><button class="ic topfr" data-go="set" aria-label="${t('الإعدادات')}">${I.gear}</button>`;
}
let page = 'home', shopTab = 'hub';
// navigation: five main tabs; friends and settings open on top of a tab and have a back button.
// Each page keeps its scroll place, so coming back puts you where you were.
const TABS = [['ev', I.gift, 'الأحداث'], ['mj', I.chat, 'المجلس'], ['home', I.home, 'الألعاب'], ['fr', I.users, 'الأصدقاء'], ['shop', I.shop, 'المتجر'], ['me', I.user, 'حسابي']];
const TITLES = { cards: 'بطاقات اللمة', lb: 'المتصدرين', ev: 'الأحداث', mj: 'المجلس', home: 'الألعاب', shop: 'المتجر', me: 'حسابي', fr: 'أصدقائي', set: 'الإعدادات' };
const SUB = { set: 1, lb: 1, cards: 1 }; let backTo = 'home'; const SCROLL = {}; let lastPage = '';
const frBadge = () => (P.notif.fr ? P.reqIn.length : 0) + (P.notif.msg ? unreadMsgs() + dmUnread() : 0);
function setShop(tab) { if (['coins', 'gems', 'vip'].includes(tab)) shopTab = tab; else { shopTab = 'hub'; SH.cat = tab === 'av' ? 'deco' : tab && (CATS[tab] || tab === 'deco' || tab === 'cards') ? tab : ''; SH.filt = 'all'; } }
function go(p, tab) { if (p === page && !tab) { $('#page').scrollTo({ top: 0, behavior: 'smooth' }); return; } SCROLL[page] = $('#page').scrollTop; if (SUB[p] && !SUB[page]) backTo = page; page = p; if (p === 'shop') setShop(tab || ''); render(); $('#page').scrollTop = tab ? 0 : SCROLL[p] || 0; sound('tap'); }
on(document, 'click', (e) => { const b = e.target.closest('[data-go]'); if (b) go(b.dataset.go, b.dataset.tab); else if (e.target.closest('[data-myprof]')) { sound('tap'); fullProfile({}); } else { const cp = e.target.closest('[data-fpcp]'); if (cp) copyId(cp.dataset.fpcp); } });
// connection state: a bar on top when the phone has no internet, with a retry button
function netBar() {
  let b = document.getElementById('netbar'); if (!b) { b = document.createElement('div'); b.id = 'netbar'; b.setAttribute('role', 'status'); document.body.appendChild(b); }
  const off = navigator.onLine === false; b.classList.toggle('on', off);
  b.innerHTML = off ? `<span>📡 ${t('لا يوجد اتصال بالإنترنت.. اللعب ضد الحاسوب متاح')}</span><button data-netre>${t('حاول مرة أخرى')}</button>` : '';
}
addEventListener('offline', netBar); addEventListener('online', () => { netBar(); toast(t('عاد الاتصال ✓')); if (page === 'mj') { MJ.list = null; render(); } });
on(document, 'click', (e) => { if (e.target.closest('[data-netre]')) { netBar(); if (navigator.onLine !== false) { MJ.list = null; board = null; render(); } else { sound('error'); toast(t('ما زال لا يوجد اتصال')); } } });
addEventListener('asset-error', () => toast(t('تعذّر تحميل ملف.. سنعرض شكلاً بديلاً')));
netBar();

function homePage() {
  const d = ciState();
  return fsHtml() + `<div class="daily ${d.claimed ? 'done' : ''}" data-daily>
      <span class="dic">${I.gift}</span><div class="dtx"><b>${d.claimed ? t('سجّلت اليوم ✓') : t('تسجيل الدخول: اليوم {n}', { n: d.slot + 1 })}</b><small>${t('الأسبوع ({w}/4) · {n} يوم هذا الشهر', { w: d.week + 1, n: d.n })}</small></div>
      <div class="dots">${[0, 1, 2, 3, 4, 5, 6].map((i) => `<i class="${i < d.slot + (d.claimed ? 1 : 0) ? 'got' : i === d.slot && !d.claimed ? 'now' : ''}">${i === 6 ? '💎' : i + 1}</i>`).join('')}</div>
      <button class="btn-gold sm">${d.claimed ? t('افتح') : t('استلام')}</button>
    </div>
    <div class="banners" data-ban><div class="btrack">${banners()}</div><div class="bdots">${[0, 1, 2, 3].map((i) => `<i class="${i === banIdx ? 'on' : ''}"></i>`).join('')}</div></div>
    <div class="quickrow"><button data-wheel data-bk="wheel"><span class="qic" style="--qc:#ff8a3d">${I.wheel}</span>${t('عجلة الحظ')}${bdg('wheel')}</button>
      <button data-mis data-bk="mis"><span class="qic" style="--qc:#4ee07a">${I.task}</span>${t('المهام')}${bdg('mis')}</button>
      <button data-go="shop" data-tab="vip"><span class="qic" style="--qc:#ffc83d">${I.crown}</span>VIP</button>
      <button data-golb="game"><span class="qic" style="--qc:#c08bff">🏆</span>${t('المتصدرين')}</button>
      <button data-go="cards" data-bk="cards"><span class="qic" style="--qc:#4dd8ff">🃏</span>${t('البطاقات')}${bdg('cards')}</button></div>
    <div class="play2">
      <button class="big-btn host" data-host><span class="bic">${I.door}</span><b>${t('أنشئ غرفة')}</b><small>${t('وأرسل الرمز لصديقك')}</small></button>
      <form class="big-btn join" data-join><span class="bic">${I.key}</span><b>${t('ادخل غرفة')}</b><input inputmode="numeric" maxlength="4" placeholder="${t('الرمز')}" data-code><button class="btn-gold sm">${t('ادخل')}</button></form>
    </div>
    <h3 class="sec">${t('الألعاب')} <small class="onl"><i></i>${t('{n} لاعب متصل', { n: fmt(playersOnline()) })}</small></h3>
    <div class="games">${GAMES.map((g) => { const st = P.stats[g.id] || { w: 0, l: 0, d: 0 };
      return `<div class="gcard" style="--gc:${g.color}"><div class="gic" data-ginfo="${g.id}">${art(g.id)}</div><div class="gtx" data-ginfo="${g.id}"><b>${t(g.name)}</b><small>${t(g.desc)}</small><em>${t('فوز {w} · خسارة {l}', { w: st.w, l: st.l })}</em></div>
        <div class="gbt"><button class="btn-gold sm" data-mm="${g.id}">${I.duo}${t('عبر الإنترنت')}</button><button class="btn-ghost sm" data-bot="${g.id}">${I.bot}${t('تدرّب')}</button><button class="btn-ghost sm" data-host="${g.id}">${I.door}${t('مع صديق')}</button></div></div>`; }).join('')}</div>
    <button class="free-coins" data-ad>${I.play}<span>${t('شاهد إعلاناً واحصل على {n} عملة', { n: `<b>${AD_COINS}</b>` })} <small>${t('(متبقٍ {n} اليوم)', { n: adsLeft() })}</small></span></button>`;
}
function shopItems(kind, list) {
  return `<div class="items">${list.map((it) => {
    const has = owned(kind, it.id), cur = kind === 'av' ? P.av === it.id : kind === 'frame' ? P.frame === it.id : kind === 'theme' ? P.theme === it.id : P[kind] === it.id;
    const look = kind === 'dice' ? `<span class="dice mini sk-${it.id}" data-v="5">${pipsHtml(5)}</span>` : kind === 'bubble' ? `<span class="bubp bb-${it.id}">${t('أهلا!')}</span>` : kind === 'ent' ? `<span class="entp en-${it.id}">${I.door}</span>` : kind === 'av' ? avHtml({ av: it.id, frame: P.frame }, 54) : kind === 'frame' ? avHtml({ ...me(), deco: '', vip: false, frame: it.id }, 54)
      : `<img class="thimg" src="ui/th/${it.id}.webp" alt="">`;
    const price = has ? (cur ? `<em class="cur">${t('مُستخدَم')}</em>` : `<em>${t('استخدم')}</em>`) : it.vip ? '<em class="vipp">VIP</em>' : it.g ? `<em><span class="gem"></span>${it.g}</em>` : it.c ? `<em><span class="coin"></span>${fmt(it.c)}</em>` : `<em>${t('مجاني')}</em>`;
    return `<button class="item ${cur ? 'sel' : ''}" data-item="${kind}|${it.id}">${look}${it.name ? `<small>${t(it.name)}</small>` : ''}${price}</button>`; }).join('')}</div>`;
}
function shopPage() {
  if (!['coins', 'gems', 'vip'].includes(shopTab)) return storePage();
  const tabs = [['deco', t('الزينة')], ['frame', t('الإطارات')], ['dice', t('النرد')], ['bubble', t('فقاعات الدردشة')], ['ent', t('دخلة الغرفة')], ['theme', t('شكل الحروف')], ['coins', t('عملات')], ['gems', t('جواهر')], ['vip', 'VIP 👑']];
  let body = '';
  if (shopTab === 'deco' || shopTab === 'av') body = decoShop();
  if (shopTab === 'frame') body = shopItems('frame', FRAMES);
  if (shopTab === 'theme') body = shopItems('theme', THEMES);
  if (shopTab === 'dice') body = shopItems('dice', DICE) + `<p class="note">${t('شكل النرد في اللودو.. يراه صديقك أيضاً')}</p>`;
  if (shopTab === 'bubble') body = shopItems('bubble', BUBBLES) + `<p class="note">${t('لون رسائلك في الدردشة وفوق رأسك')}</p>`;
  if (shopTab === 'ent') body = shopItems('ent', ENTRIES) + `<p class="note">${t('عند دخولك غرفة يرى صديقك دخلتك')}</p>`;
  if (shopTab === 'coins') body = `<button class="free-coins" data-ad>${I.play}<span>${t('إعلان = {n} عملة مجاناً', { n: `<b>${AD_COINS}</b>` })} <small>(${adsLeft()})</small></span></button>
    <div class="packs">${COIN_PACKS.map((p, i) => `<button class="pack" data-cpack="${i}"><img class="pkimg" src="ui/ic/pk_c${i + 1}.webp" alt=""><b>${fmt(p.c)}</b><em><span class="gem"></span>${p.g}</em></button>`).join('')}</div>
    <p class="note">${t('تكسب العملات من اللعب (الفوز = 60) والهدية اليومية والإعلانات.')}</p>`;
  if (shopTab === 'gems' && !PAY) body = `<p class="note">${t('تكسب الجواهر من العجلة والمهام والهدية اليومية وتقويم الحضور.. ونصف ثمن الهدايا التي تصلك.')}</p>`;
  else if (shopTab === 'gems') body = `<div class="packs">${GEM_PACKS.map((p, i) => `<button class="pack gems" data-gpack="${i}">${p.tag ? `<i class="tag">${p.tag}</i>` : ''}<img class="pkimg" src="ui/ic/pk_g${i + 1}.webp" alt=""><b>${p.g}</b><em>${p.price}</em></button>`).join('')}</div>
    <p class="note">${t('يُفعّل الدفع عند نزول التطبيق على جوجل بلاي.')}</p>`;
  if (shopTab === 'vip') { const vt = vipTier();
    body = `<div class="vipt"><img class="viphero" src="ui/badge_star.png" alt="">${isVip() ? `<p class="vip-on">${t('أنت VIP {n} — متبقٍ {d} يوم', { n: t((VIP_TIERS.find((v) => v.id === vt) || VIP_TIERS[0]).n), d: vipDays() })}</p>` : ''}
    ${VIP_TIERS.map((v) => `<div class="vtc${vt === v.id ? ' cur' : ''}" style="--vc:${v.col}"><div class="vth"><img class="vtbi" src="ui/ic/vip_${v.id}.webp" alt=""><div><b>VIP ${t(v.n)}</b><small>${t('30 يوماً')}</small></div><em><span class="gem"></span>${fmt(v.g)}</em></div>
      <ul>${v.perks.map((x) => `<li>${t(x)}</li>`).join('')}</ul><button class="btn-gold" data-vbuy="${v.id}" ${vt > v.id ? 'disabled' : ''}>${vt === v.id ? t('جدّد') : vt > v.id ? t('لديك أعلى منه') : t('اشترك')}</button></div>`).join('')}
    ${P.vipTrial ? '' : `<button class="btn-ghost" data-vtrial>${t('جرّب VIP يوماً مجاناً')}</button>`}</div>`; }
  return `<div class="shead"><button class="ic" data-scat="">${I.back}</button><b>${tabs.find(([k]) => k === shopTab)[1]}</b></div>${body}`;
}
let meTab = 'wall', glTab = 'in';
function mePage() {
  const tot = GAMES.reduce((a, g) => { const s = P.stats[g.id] || {}; a.w += s.w || 0; a.l += s.l || 0; a.d += s.d || 0; return a; }, { w: 0, l: 0, d: 0 });
  const n = tot.w + tot.l + tot.d, ar = achReady();
  const tabs = [['wall', 'صفحتي'], ['st', 'إحصائيات'], ['gl', 'الهدايا'], ['ach', 'الإنجازات'], ['mh', 'مبارياتي']];
  let body = '';
  if (meTab === 'wall') body = '<div data-wallhost></div>';
  else if (meTab === 'st') {
    const mx = Math.max(1, ...GAMES.map((g) => { const s = P.stats[g.id] || {}; return (s.w || 0) + (s.l || 0) + (s.d || 0); }));
    body = `<div class="stats3"><div><b>${n}</b><small>${t('مباراة')}</small></div><div><b>${tot.w}</b><small>${t('فوز')}</small></div><div><b>${n ? Math.round((tot.w / n) * 100) : 0}%</b><small>${t('نسبة الفوز')}</small></div></div>
    <div class="wlbars">${GAMES.map((g) => { const s = P.stats[g.id] || {}, w = s.w || 0, l = s.l || 0, d = s.d || 0, k = w + l + d; return `<div class="wlb"><span class="gmini" style="--gc:${g.color}">${art(g.id)}</span><small>${t(g.name)}</small><i class="bt"><i class="w" style="width:${(w / mx) * 100}%"></i><i class="d" style="width:${(d / mx) * 100}%"></i><i class="l" style="width:${(l / mx) * 100}%"></i></i><em>${k}</em></div>`; }).join('')}</div>
    <p class="wllg"><i class="w"></i>${t('فوز')} <i class="d"></i>${t('تعادل')} <i class="l"></i>${t('خسارة')}</p>
    <div class="stats3"><div><b><img class="emi" src="ui/ic/ach_gr10.webp" alt=""> ${fmt(P.charm)}</b><small>${t('الجاذبية')}</small></div><div><b><img class="emi" src="ui/ic/ev_gift.webp" alt=""> ${fmt(P.given)}</b><small>${t('الكرم')}</small></div><div><b>${Object.values(P.gifts).reduce((a, b) => a + b, 0)}</b><small>${t('هدايا وصلتك')}</small></div></div>`;
  } else if (meTab === 'gl') {
    const list = P.glog.filter((x) => x.d === glTab);
    body = `<div class="seg2"><button data-gl="in" class="${glTab === 'in' ? 'on' : ''}">${t('وصلتني')} (${P.glog.filter((x) => x.d === 'in').length})</button><button data-gl="out" class="${glTab === 'out' ? 'on' : ''}">${t('أرسلتها')} (${P.glog.filter((x) => x.d === 'out').length})</button></div>
    ${list.length ? `<div class="glog">${list.map((x) => { const g = GIFTS.find((y) => y.id === x.id); return g ? `<div>${giftImg(g, 40)}<span><b>${t(g.n)}${x.q ? ' ×' + x.q : ''}</b><small>${glTab === 'in' ? t('من {n}', { n: esc(x.who || '?') }) : t('إلى {n}', { n: esc(x.who || '?') })} · ${ago(x.t)}</small></span><em>💖 ${g.ch * (x.q || 1)}${x.v ? `<i class="glv">${glTab === 'in' ? '+' : '−'}${x.v.g ? `<span class="gem"></span>${fmt(x.v.g)}` : `<span class="coin"></span>${fmt(x.v.c || 0)}`}</i>` : ''}</em></div>` : ''; }).join('')}</div>`
      : empty({ icon: '<img class="emi" src="ui/ic/ev_gift.webp" alt="">', title: glTab === 'in' ? t('لم تصلك هدايا بعد') : t('لم ترسل هدايا بعد'), sub: t('تُرسل الهدايا من الغرفة أو المجلس') })}
    ${Object.keys(P.bag).length ? `<h3 class="sec"><img class="ici" src="ui/ic/bag.webp" alt=""> ${t('حقيبة الهدايا')}</h3><div class="gotg">${GIFTS.filter((g) => P.bag[g.id]).map((g) => `<span>${giftImg(g, 34)}<b>×${P.bag[g.id]}</b></span>`).join('')}</div>` : ''}`;
  } else if (meTab === 'ach') {
    body = `<div class="achs">${ACHS.map((a) => { const st = achState(a); return `<div class="ach ${st.got ? 'got' : st.done ? 'ready' : ''}"><i><img class="emi" src="ui/ic/ach_${a.id}.webp" alt=""></i><b>${t(a.name)}</b><small>${t(a.d)}</small>
      ${st.got ? `<em class="cur">✓</em>` : st.done ? `<button class="btn-gold sm" data-ach="${a.id}">${t('استلم')} <span class="gem"></span>${a.g}</button>` : `<i class="lv"><i style="width:${Math.round((st.v / a.n) * 100)}%"></i></i><em>${st.v}/${a.n}</em>`}</div>`; }).join('')}</div>`;
  } else {
    body = P.mh.length ? `<div class="mh">${P.mh.slice(0, 20).map(mhRow).join('')}</div>` : empty({ icon: '🎮', title: t('لم تلعب مباريات بعد'), sub: t('العب أي لعبة وستجد نتيجتها هنا') });
  }
  return `<div class="prof"><div class="fp fp-inpage${vipTier() ? ' vt' + vipTier() : ''}"><button class="fp-side l" data-edit aria-label="${t('عدّل بياناتك')}"><img src="ui/ic/h_edit.webp" alt=""></button><button class="fp-side r" data-go="shop" data-tab="deco"><img src="ui/ic/shop.webp" alt=""></button>${profHero(myProf(), true)}<button class="btn-ghost sm fp-more" data-myprof>${t('ملفي الشخصي الكامل')}</button></div>
    <div class="lvbig"><b>${t('مستوى {n}', { n: level() })}</b><i class="lv"><i style="width:${Math.round(lvlProgress() * 100)}%"></i></i><small>${P.xp} XP · ${t('كل مستوى جديد = 5 جواهر')}</small></div>
    <div class="melinks"><button class="btn-ghost" data-go="fr" data-bk="fr">${I.users}${t('أصدقائي')}${bdg('fr')}</button><button class="btn-ghost" data-go="set">${I.gear}${t('الإعدادات')}</button></div>
    <div class="tabs metabs">${tabs.map(([k, nm]) => `<button data-metab="${k}" class="${meTab === k ? 'on' : ''}">${t(nm)}${k === 'ach' && ar ? ` <i class="badge in">${ar}</i>` : ''}</button>`).join('')}</div>
    ${body}
    <h3 class="sec">${t('من لعبت معهم')}</h3>
    <div class="recent">${P.recent.length ? P.recent.slice(0, 8).map((r) => `<div>${avHtml(r, 40)}<span><b>${esc(r.name)}</b><small>${t('مستوى {n}', { n: r.lv || 1 })} · ${ago(r.t)}</small></span></div>`).join('') : `<p class="note">${t('لم تلعب مع أحد بعد.. أنشئ غرفة وأرسل الرمز')}</p>`}</div>
    <button class="btn-ghost" data-go="shop" data-tab="deco">${t('غيّر مظهرك من المتجر')}</button></div>`;
}
// TESTING: a button in the settings that adds gems and coins, for trying everything. Set to false before publishing.
const TESTING = false;
// PAY: real-money gems and VIP (Google Play Billing). Off in the first Play version: the packs are hidden.
const PAY = false;
// owner panel: only for the owner's Google account (cloud.owner, checked in cloud.js)
const ownerOk = () => cloud.owner && cloud.user;
on(document, 'click', (e) => {
  const og = e.target.closest('[data-own]');
  if (og && ownerOk()) {
    const [k, n] = og.dataset.own.split(':'); let v = +n;
    if (!v) { const i = $('[data-ownn]'); v = Math.floor(+((i && i.value) || 0)); if (!(v > 0 && v <= 10000000)) { toast(t('اكتب رقماً صحيحاً')); return; } }
    if (k === 'g') P.gems += v; else P.coins += v;
    save(); sound('coin'); rewardFx(k === 'g' ? 0 : v, k === 'g' ? v : 0); render(); return;
  }
  if (!TESTING) return;
  if (e.target.closest('[data-tgem]')) { P.gems += 1000; save(); sound('coin'); toast('+1000 💎'); render(); }
  if (e.target.closest('[data-tcoin]')) { P.coins += 10000; save(); sound('coin'); toast('+10000 🪙'); render(); }
});
function setPage() {
  return `<div class="sets"><div class="langs"><span>${I.globe}${t('اللغة')}</span><div>${LANGS.map((l) => `<button class="${LANG === l.id ? 'on' : ''}" data-lang="${l.id}">${l.name}</button>`).join('')}</div></div><div class="sgroup"><h4>${t('الصوت')}</h4>
    <button class="btn-ghost sm vtbtn" data-fsvt>🎙️ ${t('جرّب صوتك')}</button>
    <label class="sl"><span>${t('الصوت العام')}</span><input type="range" min="0" max="1" step="0.05" value="${AudioManager.masterVolume}" data-mvol></label>
    <label class="sw"><span>${t('المؤثرات الصوتية')}</span><input type="checkbox" data-snd ${P.sound ? 'checked' : ''}></label>
    <label class="sl ${P.sound ? '' : 'is-dis'}"><span>${t('صوت المؤثرات والهدايا')}</span><input type="range" min="0" max="1" step="0.05" value="${AudioManager.sfxVolume}" data-svol></label>
    <label class="sl"><span>${t('صوت الغرفة (الكلام والموسيقى)')}</span><input type="range" min="0" max="1" step="0.05" value="${AUDIO.vol}" data-vol></label>
    <label class="sw"><span><img class="ici" src="ui/ic/vib.webp" alt="">${t('الاهتزاز عند الضغط على القلوب')}</span><input type="checkbox" data-pref="vib" ${P.noVib ? '' : 'checked'}></label>
    <label class="sw"><span>${t('اسألني قبل إرسال هدية غالية')}</span><input type="checkbox" data-pref="gask" ${P.giftNoAsk ? '' : 'checked'}></label></div>
    <div class="sgroup supd"><h4>${t('التحديثات')}</h4><p class="note" data-myver>${t('الإصدار الحالي')}: …</p><button class="btn-gold" data-updchk>${t('تحقق من وجود تحديث')}</button></div>
    ${acctHtml()}
    ${ownerOk() ? `<div class="sgroup owner"><h4><img class="ici" src="ui/ic/crown_s.webp" alt=""> ${t('لوحة المالك')}</h4><p class="note">${t('تظهر لحسابك فقط')}</p>
      <div class="row2"><button class="btn-gold sm" data-own="g:100">+100 💎</button><button class="btn-gold sm" data-own="g:1000">+1000 💎</button><button class="btn-gold sm" data-own="g:10000">+10000 💎</button></div>
      <div class="row2"><button class="btn-gold sm" data-own="c:1000">+1000 🪙</button><button class="btn-gold sm" data-own="c:10000">+10000 🪙</button><button class="btn-gold sm" data-own="c:100000">+100000 🪙</button></div>
      <div class="row2"><input type="number" inputmode="numeric" min="1" data-ownn placeholder="${t('عدد آخر')}"><button class="btn-gold sm" data-own="g:0">💎</button><button class="btn-gold sm" data-own="c:0">🪙</button></div></div>` : ''}
    ${TESTING ? `<div class="sgroup"><h4>🧪 تجربة (ستُزال قبل النشر)</h4><div class="row2"><button class="btn-gold" data-tgem>+1000 💎</button><button class="btn-gold" data-tcoin>+10000 🪙</button></div></div>` : ''}
    <div class="sgroup"><h4>${t('الخصوصية')}</h4>
    <label class="sw"><span>${t('يرى الآخرون عدد مبارياتي وانتصاراتي')}</span><input type="checkbox" data-priv="stats" ${P.priv.stats ? 'checked' : ''}></label>
    <label class="sw"><span>${t('يرى الآخرون جاذبيتي')}</span><input type="checkbox" data-priv="gifts" ${P.priv.gifts ? 'checked' : ''}></label>
    <label class="sw"><span>${t('يرى أصدقائي أنني متصل')}</span><input type="checkbox" data-priv="online" ${P.priv.online ? 'checked' : ''}></label>
    <button class="btn-ghost sm" data-go="fr" data-blk><img class="ici" src="ui/ic/mod_banned.webp" alt=""> ${t('المحظورون')} (${P.blocked.length})</button></div>
    <div class="sgroup"><h4>${t('التنبيهات')}</h4>
    <label class="sw"><span>${t('الرسائل')}</span><input type="checkbox" data-ntf="msg" ${P.notif.msg ? 'checked' : ''}></label>
    <label class="sw"><span>${t('طلبات الصداقة والدعوات')}</span><input type="checkbox" data-ntf="fr" ${P.notif.fr ? 'checked' : ''}></label>
    <label class="sw"><span>${t('الأحداث والمكافآت')}</span><input type="checkbox" data-ntf="ev" ${P.notif.ev ? 'checked' : ''}></label></div>
    <div class="about"><img class="abrand" src="icon.png" alt="Lamma Club"><b>Lamma Club</b><small>${t('ألعاب جماعية: كرة قدم، لودو، دومينو، حروف وكلمات، اسم حيوان نبات، من الأسرع، كلمة السر، إكس أو.')}</small><small>${t('تُلعب الألعاب بلغة منشئ الغرفة.')}</small>
    <small>${t('يتم اللعب مع صديقك عبر رمز الغرفة. يصل الكلام بالميكروفون لصديقك مباشرة ولا يُسجَّل.')}</small><small>${t('نموذج السيارة الرياضية ثلاثي الأبعاد')}: Harri3D · CC BY 4.0</small><small>${t('نماذج الهدايا ثلاثية الأبعاد من Sketchfab')} (CC BY 4.0): Ilse Schulz · ADITYA 3D · Sketchfab</small><small>${t('قاموس الحكم العربي')}: Ayaspell (MPL 1.1) · ${t('القاموس الإنجليزي')}: an-array-of-english-words (MIT)</small><small data-ver>${t('نسخة {v}', { v: '1.9' })}${testAds() ? ' · ' + t('إعلانات تجربة') : ''}</small></div></div>`;
}
let pgDirty = 0;
on(document, 'focusout', (e) => { if (pgDirty && e.target.closest && e.target.closest('#page')) setTimeout(() => { const a = document.activeElement; if (pgDirty && !(a && a.closest && a.closest('#page') && a.matches('input, textarea'))) render(); }, 80); });
// a tap outside the field (not on its own form) is the person leaving it: let the page draw again
document.addEventListener('pointerdown', (e) => { const a = document.activeElement; if (a && a.closest && a.closest('#page') && a.matches('input, textarea') && e.target !== a && !(e.target.closest && e.target.closest('form'))) a.blur(); }, true);
// chat fields keep the keyboard: if a chat field loses focus without a tap by the person (a message arrived,
// the screen was drawn again, a sound or a show started), the focus and the text go straight back
const CHATS = '[data-mjtx],[data-dmx],[data-cin]';
let userAt = 0; const userAct = () => { userAt = Date.now(); };
document.addEventListener('pointerdown', () => { userAct(); relayWake(); }, true); document.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === 'Escape') userAct(); }, true); document.addEventListener('submit', userAct, true);
document.addEventListener('focusout', (e) => {
  const el = e.target; if (!el.matches || !el.matches(CHATS) || Date.now() - userAt < 600) return;
  const sel = ['data-mjtx', 'data-dmx', 'data-cin'].find((k) => el.hasAttribute(k)), v = el.value, at = el.selectionStart;
  setTimeout(() => { if (Date.now() - userAt < 600) return; const a = document.activeElement; if (a && a !== document.body && a.matches && a.matches('input, textarea')) return;
    const n = el.isConnected ? el : document.querySelector(`[${sel}]`); if (!n || n.offsetParent === null) return; if (!n.value && v) n.value = v; try { n.focus({ preventScroll: true }); n.setSelectionRange(at, at); } catch (er) { /* field gone */ } }, 0);
}, true);
function render() {
  if (roomShown()) { renderRoom(); return; }
  $('#room').classList.add('hidden'); $('#app').classList.remove('hidden');
  topbar();
  if (MJ.open) { renderMj(); miniSync(); return; }
  $('#mj').classList.add('hidden');
  // never rebuild the page while someone types in it: the keyboard would close and the text would be lost.
  // a chat gets its new messages in place; everything else is drawn again when the keyboard is closed.
  const ae = document.activeElement;
  if (ae && ae.closest && ae.closest('#page') && ae.matches('input:not([type=checkbox]):not([type=range]):not([type=file]), textarea')) {
    pgDirty = 1; if (page === 'fr' && frTab === 'dm') { const g = $('[data-dmlog]'), h = dmLogHtml((P.dms && P.dms[dmWith]) || []); if (g && g._h !== h) { g._h = h; g.innerHTML = h; g.scrollTop = g.scrollHeight; dmRead(dmWith); } }
    return;
  }
  pgDirty = 0;
  const pg = $('#page'), keep = pg.scrollTop, head = page === 'home' ? '' : `<div class="pghead">${SUB[page] ? `<button class="ic" data-go="${backTo}" aria-label="${t('رجوع')}">${I.back}</button>` : ''}<h2>${t(page === 'lb' ? (lbMode === 'game' ? 'متصدرو الألعاب' : 'متصدرو المجالس') : TITLES[page] || '')}</h2></div>`;
  pg.innerHTML = head + (page === 'shop' ? shopPage() : page === 'fr' ? friendsPage() : page === 'me' ? mePage() : page === 'set' ? setPage() : page === 'ev' ? eventsPage() : page === 'mj' ? listPage() : page === 'lb' ? lbPage() : page === 'cards' ? cardsPage() : homePage());
  if (page === 'shop') storeMount();
  if (page === 'cards' || page === 'shop') packsMount();
  if (page === 'me' && meTab === 'wall') { const h = $('[data-wallhost]'); if (h) wallMount(h, P.uid); } else wallClose();
  if (page === 'set') myVersion().then((v) => { const el = $('[data-myver]'); if (el) el.textContent = `${t('الإصدار الحالي')}: ${v || t('نسخة المتصفح')}`; });
  if (lastPage === page) pg.scrollTop = keep; else { pg.classList.remove('pg-in'); void pg.offsetWidth; pg.classList.add('pg-in'); lastPage = page; } // short entrance only when the page changes
  const cur = SUB[page] ? backTo : page;
  miniSync();
  $('#nav').innerHTML = TABS.map(([k, ic, n]) => `<button data-go="${k}" class="${cur === k ? 'on' : ''} ${k === 'home' ? 'mid' : ''}" aria-current="${cur === k ? 'page' : 'false'}">${ic}<span>${t(n)}</span>${NAVB[k] ? bdg(NAVB[k]) : ''}</button>`).join('');
  $$('#nav [data-go]').forEach((b) => { if (NAVB[b.dataset.go]) b.dataset.bk = NAVB[b.dataset.go]; });
}

// games with the owner's own picture show it in place of the drawn icon
const GAME_PIC = { shayeb: 'shayeb/icon.webp' };
const art = (id) => GAME_PIC[id] ? `<span class="ga3d gapic"><img src="${GAME_PIC[id]}" alt=""></span>` : (GAME_ART[id] || '').replace('>ح<', LANG === 'ar' ? '>ح<' : '>A<').replace('data-ga="words"', LANG === 'ar' ? 'data-ga="words"' : 'data-ga="words_en"');
const pipsHtml = (d) => { const P5 = { 5: [0, 2, 4, 6, 8] }[d] || []; return '<i class="pp">' + Array.from({ length: 9 }, (_, k) => `<b class="${P5.includes(k) ? 'on' : ''}"></b>`).join('') + '</i>'; };
function ago(ts) { const m = Math.round((Date.now() - ts) / 60000); return m < 60 ? t('منذ {n} دقيقة', { n: m }) : m < 1440 ? t('منذ {n} ساعة', { n: Math.round(m / 60) }) : t('منذ {n} يوم', { n: Math.round(m / 1440) }); }
// home banners (auto slide)
let banIdx = 0;
function banners() {
  return [
    `<div class="ban b1" data-wheel><div><b>${t('أدر العجلة مجاناً!')}</b><small>${t('لفة مجانية كل يوم.. عملات وجواهر وهدايا')}</small></div><span class="bart">${I.wheel}</span></div>`,
    `<div class="ban b2" data-bot="ludo"><div><b>${t('وصل لودو ودومينو!')}</b><small>${t('العبهما مع صديقك أو ضد الحاسوب')}</small></div><span class="bart">${GAME_ART.ludo}</span></div>`,
    `<div class="ban b4" data-go="cards"><div><b>${t('بطاقات اللمة الأسطورية')}</b><small>${t('اجمع 50 بطاقة.. باكج مجاني كل يوم')}</small></div><span class="bart"><img src="cards/guard_knight.webp" alt=""></span></div>`,
    `<div class="ban b3" data-go="shop" data-tab="vip"><div><b>${t('كن VIP')}</b><small>${t('مكافآت مضاعفة وشكل مميز')}</small></div><span class="bart">${I.crown}</span></div>`,
  ].join('');
}
setInterval(() => { const tr = document.querySelector('.btrack'); if (!tr || document.hidden) return; banIdx = (banIdx + 1) % 4; tr.style.transform = `translateX(${(LANG === 'ar' ? 1 : -1) * banIdx * 100}%)`; document.querySelectorAll('.bdots i').forEach((x, i) => x.classList.toggle('on', i === banIdx)); }, 4500);
// lucky wheel: src/wheel.js
// daily missions
function missionsModal() {
  const m = missions();
  const ap = actPoints();
  const chests = `<div class="actb"><div class="actt"><b>${t('نقاط النشاط')}</b><em>${ap}/100</em></div><div class="actbar"><i style="width:${ap}%"></i>${ACT_CHESTS.map((x, i) => { const got = (m.ch || []).includes(i), ok = ap >= x.p;
    return `<button class="chest${got ? ' got' : ok ? ' ok' : ''}" style="inset-inline-start:${x.p}%" data-chest="${i}"><img class="chimg" src="ui/ic/${x.g ? (x.p >= 80 ? 'pk_g3' : 'pk_g2') : x.p >= 60 ? 'pk_c3' : 'pk_c2'}.webp" alt="">${got ? '<i class="chok">✓</i>' : ''}<small>${x.p}</small></button>`; }).join('')}</div><small class="note">${t('كل مهمة تستلمها = {n} نقطة نشاط', { n: 20 })}</small></div>`;
  const c = modal(`<div class="misbox"><h2>${I.task} ${t('مهام اليوم')}</h2>${chests}${MISSIONS.map((x) => { const v = Math.min(x.n, m.c[x.id] || 0), got = m.got.includes(x.id);
    return `<div class="mis ${got ? 'got' : ''}"><div><b>${t(x.name)}</b><i class="lv"><i style="width:${(v / x.n) * 100}%"></i></i><small>${v}/${x.n}</small></div>${got ? '<em>✓</em>' : `<button class="btn-gold sm misbtn${v >= x.n ? ' ready' : ''}" data-claim="${x.id}" ${v < x.n ? 'disabled' : ''}><img src="ui/ic/pk_c1.webp" alt=""><b>${x.c}</b></button>`}</div>`; }).join('')}
    <div class="mis bonus"><div><b>${t('أكمل كل المهام')}</b><small>${m.got.length}/${MISSIONS.length}</small></div>${m.bonus ? '<em>✓</em>' : `<button class="btn-gold sm misbtn${m.got.length >= MISSIONS.length ? ' ready' : ''}" data-claim="bonus" ${m.got.length < MISSIONS.length ? 'disabled' : ''}><img src="ui/ic/pk_g1.webp" alt=""><b>${MISSION_BONUS}</b></button>`}</div>
    <p class="note">${t('تتجدد المهام كل يوم')}</p><button class="btn-ghost sm" data-mclose>${t('رجوع')}</button></div>`);
  on($('[data-mclose]', c), 'click', () => { closeModal(); render(); });
  on(c, 'click', (e) => { const ch = e.target.closest('[data-chest]'); if (ch) { const x = openChest(+ch.dataset.chest); if (x) { sound('win'); rewardFx(x.c, x.g, t('صندوق المهام')); topbar(); missionsModal(); } else { const y = ACT_CHESTS[+ch.dataset.chest]; toast(t('الصندوق: {r}.. يفتح عند {p} نقطة', { r: y.g ? t('{n} جوهرة', { n: y.g }) : t('{n} عملة', { n: y.c }), p: y.p })); } return; }
    const b = e.target.closest('[data-claim]'); if (!b) return; const v = b.dataset.claim === 'bonus' ? claimBonus() : claimMission(b.dataset.claim); if (v) { sound('coin'); if (b.dataset.claim === 'bonus') rewardFx(0, v, t('مكافأة المهام')); else rewardFx(v, 0, t('مكافأة المهمة')); topbar(); missionsModal(); } });
}
// a gift sent ×N: the side card and a big gold number count up one by one (faster for big numbers)
function countGift(fromP, toP, gf, q) {
  const img = giftImg(gf, 62); q = Math.max(1, q | 0);
  if (q === 1) { giftCard(fromP, toP, gf, img); return; }
  const steps = Math.min(q, 30), per = Math.min(4200, q * 280) / steps; let done = 0, i = 0;
  const big = document.createElement('div'); big.className = 'gcount'; big.innerHTML = `${img}<b><small>×</small><span>1</span></b>`; document.body.appendChild(big);
  const num = big.querySelector('span');
  const step = () => {
    i++; const to = Math.round((q * i) / steps), add = to - done; done = to; giftCard(fromP, toP, gf, img, add);
    num.textContent = done; big.classList.remove('bump'); void big.offsetWidth; big.classList.add('bump'); if (i % 2) sound('tap');
    if (i < steps) setTimeout(step, per); else setTimeout(() => { big.classList.add('out'); setTimeout(() => big.remove(), 450); }, 1100);
  };
  step();
}
// gift and entrance effects in the room
function giftFx(side, id, q = 1, toSide) {
  const gf = GIFTS.find((x) => x.id === id); if (!gf) return;
  if (toSide == null) toSide = side === 0 ? 1 : 0;
  const fromP = side === 0 ? me() : seatPr(rSeat(side)), toP = toSide === 0 ? me() : seatPr(rSeat(toSide));
  if (side !== 0 && toSide === 0) { const sh = gotGift(gf, fromP.name, q); toast(t('أرسل لك {n} {g}', { n: fromP.name, g: t(gf.n) + (q > 1 ? ' ×' + q : '') }) + ' · ' + (sh.g ? t('+{n} جوهرة', { n: sh.g }) : t('+{n} عملة', { n: sh.c }))); }
  if (!$('#room [data-gfx]')) return;
  const from = side === 0 ? (P.name || t('أنت')) : fromP.name, to = toSide === 0 ? (P.name || t('أنت')) : toP.name;
  countGift(fromP, toP, gf, q);
  const seat = $(`#room .seat[data-s="${toSide}"]`), sr = seat && seat.getBoundingClientRect();
  if (!playGift3D(gf.id, from, { gift: t(gf.n), to, toXY: sr && sr.width ? { x: sr.left + sr.width / 2, y: sr.top + sr.height / 2 } : null })) vfx(gf.fx, !!gf.g, `${t(gf.n)} ← ${from}`, sr && sr.width ? { x: sr.left + sr.width / 2, y: sr.top + sr.height / 2 } : null);
  addChatLine(-1, t('أرسل {a} {g} إلى {b}', { a: from, g: t(gf.n), b: to }));
  sound(gf.g ? 'win' : 'coin');
  renderRoom();
}
function entryFx(p) {
  const box = $('#room [data-gfx]'); if (!box || !p) return;
  rideFx(box, p);
}

// ------------------------------------------------ profile: card, registration, edit, birthday
// gift buttons for the room and majlis sheets: a gift waiting in the bag shows ×n instead of the price
const gPrice = (g) => bagCount(g.id) ? `<em class="inbag"><img class="ici" src="ui/ic/bag.webp" alt="">×${bagCount(g.id)}</em>` : `<em>${g.g ? `<span class="gem"></span>${g.g}` : `<span class="coin"></span>${g.c}`}</em>`;
const wallet = () => `<em class="wal"><span class="gem"></span>${fmt(P.gems)}</em><em class="wal"><span class="coin"></span>${fmt(P.coins)}</em>`;
// gift tabs: classic (coins), luxury (gems), legendary (100+ gems), my bag (bought in the store); the list keeps every gift and CSS shows one tab
let gTab = 'c';
const gTier = (g) => ({ light: 'c', prime: 'l', show: 'u' })[giftTier(g).id]; // economy.js gift tiers: light / prime / show
const giftTabs = () => `<div class="gtabs">${[['c', 'خفيفة'], ['l', 'مميزة'], ['u', 'استعراض'], ['b', 'حقيبتي']].map(([k, n]) => `<button data-gtab="${k}" class="${gTab === k ? 'on' : ''}">${t(n)}</button>`).join('')}</div>`;
const giftBtns = (attr) => GIFTS.map((g) => `<button class="gt-${gTier(g)}${P.bag[g.id] ? ' gt-b' : ''}" data-${attr}="${g.id}">${giftImg(g, 44)}<small>${t(g.n)}</small>${gPrice(g)}</button>`).join('');
const sexIc = (x) => (x === 'f' ? '<i class="sxi f">♀</i>' : x === 'm' ? '<i class="sxi m">♂</i>' : '');
function profileCard(p, mine) {
  const age = mine ? ageOf(P.birth) : p.age, z = mine ? zodiac(P.birth) : null;
  return `<div class="pcard hascv">${fxHtml(p.fx)}<div class="pc-cv">${cover(p.card || 'classic')}</div><div class="pc-in">
    <div class="pc-av">${avHtml(p, 96)}${mine ? `<button class="pc-cam" data-photo>${I.cam}</button>` : ''}</div>
    <b class="pc-nm">${esc(p.name)} ${sexIc(p.sex)}${p.bday ? ' 🎂' : ''}</b>${p.uid ? `<button class="pc-id ${p.vid ? 'gold' : ''}" data-cpid="${esc(p.vid || p.uid)}">ID: ${esc(p.vid || p.uid)} ${I.copy}</button>` : ''}
    <div class="pc-tags">${age ? `<span>${t('{n} سنة', { n: age })}</span>` : ''}${z ? `<span>${z[1]} ${t(z[0])}</span>` : ''}<span>${t('مستوى {n}', { n: p.lv || 1 })}</span>${SHOW_BOT_TAG && !mine && isBot(p.uid) ? `<span>🤖 ${t('لاعب حاسوب')}</span>` : ''}${p.charm && !(!mine && p.pg) ? `<span>💖 ${fmt(p.charm)}</span>` : ''}${!mine && p.n && !p.ps ? `<span>🏆 ${t('{w} فوز من {n}', { w: p.w || 0, n: p.n })}</span>` : ''}</div>
    ${mine ? `<button class="btn-ghost sm" data-edit>${I.gear}${t('عدّل بياناتك')}</button>` : ''}</div></div>`;
}
function playerCard(p, other) {
  if (other && (!RM.bot || RM.mm) && p.uid) { otherProfile(p, true); return; }
  const c = modal(`${profileCard(p, !other)}<button class="btn-ghost sm" data-mclose>${t('رجوع')}</button>`, 'pmodal');
  on($('[data-mclose]', c), 'click', closeModal);
}
// another player's profile: from the room or from a search / the friends list / the leaderboard
// someone's profile page (bio and posts) in a sheet
function wallModal(p) {
  const c = modal(`<div class="wallm"><div class="wallh">${avHtml(p, 54)}<b>${esc(p.name || '')}</b></div><div data-wallhost></div><button class="btn-ghost sm" data-mclose>${t('رجوع')}</button></div>`, 'pmodal wallmodal');
  on($('[data-mclose]', c), 'click', () => { wallClose(); closeModal(); });
  wallMount($('[data-wallhost]', c), p.uid, p);
}
// ---- full profile page (cover, centred photo, badges row, title plaque, bio, sections) ----
const lvK = (l) => (l <= 5 ? 1 : l <= 10 ? 2 : l <= 20 ? 3 : l <= 35 ? 4 : 5);
const lvShield = (l) => `<i class="lvsh" style="background-image:url(ui/ic/lv_${lvK(l)}.webp)">${l}</i>`;
const vipIc = (vt, s = 26) => (vt ? `<img class="vipic" style="--s:${s}px" src="ui/ic/vip_${vt}.webp" alt="VIP">` : '');
const PTITLES = [[(p) => (p.charm || 0) >= 50000, 'نجم الجماهير'], [(p) => (p.gv || 0) >= 50000, 'ثري الأصول'], [(p) => rankOf(p.rp || 0).idx >= 6, 'أسطورة لمّة'],
  [(p) => (p.charm || 0) >= 5000, 'محبوب الجماهير'], [(p) => (p.gv || 0) >= 5000, 'كريم المجالس'], [(p) => (p.w || 0) >= 50, 'بطل لمّة']];
const titleOf = (p) => (PTITLES.find(([f]) => f(p)) || [0, ''])[1];
function myProf() {
  const tt = totals();
  return { ...me(), uid: P.uid, vid: P.vid || '', xp: P.xp, rp: P.rp || 0, rpx: Math.max(+P.rpx || 0, +P.rp || 0), w: tt.w, n: tt.n, charm: P.charm, gv: P.given || 0, vt: vipTier(), card: P.card, pnl: P.pnl || '',
    tg: Object.entries(P.gifts || {}).sort((a, b) => b[1] - a[1]).slice(0, 4), ac: P.ach || [], bio: (P.wall && P.wall.bio) || '', flag: P.flag || '', ps: 0 };
}
function profBadges(p) {
  const r = rankOf(p.rp || 0);
  return `${p.bday ? `<span class="fp-chip">🎂</span>` : ''}${sexIc(p.sex)}${p.flag ? `<span class="fp-flag">${p.flag}</span>` : ''}<i class="fp-sep"></i>${lvShield(p.lv || 1)}${vipIc(p.vt)}${p.rp ? emblem(r, 26) : ''}${p.vid ? `<img class="vipic" style="--s:26px" src="ui/ic/idb_top.webp" alt="ID">` : ''}`;
}
function profHero(p, mine) {
  const tl = titleOf(p);
  return `<div class="fp-hero"><div class="fp-cv">${cover(p.card || 'classic')}<i class="fp-fade"></i></div>
    <div class="fp-av">${avHtml(p, 104)}</div>
    <b class="fp-nm${p.vt ? ' vt' + p.vt : ''}">${esc(p.name || '')}</b>
    ${p.uid ? `<button class="fp-id${p.vid ? ' gold' : ''}" data-fpcp="${esc(p.vid || p.uid)}">${I.copy}ID:${esc(p.vid || p.uid)}</button>` : ''}
    <div class="fp-bd">${profBadges(p)}</div>
    ${tl ? `<div class="fp-ttl"><span>${t(tl)}</span></div>` : ''}
    ${p.bio ? `<p class="fp-bio">${esc(p.bio)}</p>` : mine ? `<p class="fp-bio dim" data-fpgo="wall">${t('اكتب نبذة قصيرة عنك…')}</p>` : ''}</div>`;
}
let FPN = ''; // the section frame of the profile being drawn
const fpSec = (h, body, vt) => `<section class="fp-sec${vt ? ' vipc vt' + vt : ''}${FPN ? ' pn-' + FPN : ''}"><h4><span>${t(h)}</span></h4>${body}</section>`;
const fpRow = (k, v, go) => `<div class="fp-row"${go ? ` data-fpgo="${go}"` : ''}><b>${t(k)}</b><span>${v}</span>${go ? '<i class="fp-ch">››</i>' : ''}</div>`;
function profBody(p, mine) {
  FPN = String(p.pnl || '').replace(/[^a-z]/g, '');
  const lv = p.lv || 1, a = 120 * (lv - 1) ** 2, b = 120 * lv ** 2, xp0 = +p.xp || 0, xp = xp0 >= a && xp0 < b ? xp0 : 0, pct = xp ? (xp - a) / (b - a) : 0.5;
  const hid = !mine && p.ps, r = rankOf(p.rp || 0), rx = rankOf(Math.max(p.rpx || 0, p.rp || 0));
  const vtN = p.vt ? `${vipIc(p.vt, 30)} <em class="fp-v">VIP ${t((VIP_TIERS.find((v) => v.id === p.vt) || VIP_TIERS[0]).n)}</em>` : `<em class="fp-v dim">${t('لا يوجد')}</em>`;
  const ac = (p.ac || []).filter((id) => ACHS.some((x) => x.id === id));
  const achH = `<span class="fp-icons">${[0, 1, 2].map((i) => (ac[i] ? `<img src="ui/ic/ach_${ac[i]}.webp" alt="">` : '<i class="fp-empty">+</i>')).join('')}</span>${ac.length ? `<em class="fp-cnt">${ac.length}/${ACHS.length}</em>` : ''}`;
  const tg = (p.tg || []).map(([id, n]) => [GIFTS.find((g) => g.id === id), n]).filter(([g]) => g);
  const gH = `<span class="fp-icons">${[0, 1, 2, 3].map((i) => (tg[i] ? `<span class="fp-g">${giftImg(tg[i][0], 34)}<em>${fmt(tg[i][1])}</em></span>` : `<i class="fp-empty"><img src="ui/ic/gift.webp" alt=""></i>`)).join('')}</span>`;
  return `<div class="fp-body">
    <section class="fp-sec fp-lvs${p.vt ? ' vipc vt' + p.vt : ''}${FPN ? ' pn-' + FPN : ''}"><b>${t('المستوى')}</b><i class="fp-bar"><i style="width:${Math.round(pct * 100)}%"></i>${xp ? `<em>${fmt(xp - a)}/${fmt(b - a)}</em>` : ''}</i>${lvShield(lv)}</section>
    ${fpSec('اللعبة', fpRow('المجموع', hid ? '—' : `<em class="fp-num">${fmt(p.n || 0)}</em>`) + fpRow('احتمال الفوز', hid ? '—' : `<em class="fp-num">${p.n ? ((100 * (p.w || 0)) / p.n).toFixed(1) : '0'}%</em>`)
      + fpRow('بطولة الدوري', `<span class="fp-rk"><span>${emblem(r, 38)}<small>${t('الحالي')}</small></span><span>${emblem(rx, 38)}<small>${t('الأعلى')}</small></span></span>`), p.vt)}
    ${fpSec('الإنجازات', fpRow('مستوى VIP', vtN, mine ? 'vip' : '') + fpRow('الشارات', achH, mine ? 'ach' : '') + fpRow('الهدايا', hid && p.pg ? '—' : gH, mine ? 'gifts' : '')
      + (p.charm && !p.pg ? fpRow('الجاذبية', `<em class="fp-num">💖 ${fmt(p.charm)}</em>`) : ''), p.vt)}
    ${fpSec('اجتماعي', fpRow(mine ? 'صفحتي' : 'صفحته', `<em class="fp-v">${t('المنشورات والنبذة')}</em>`, 'wall') + (mine ? fpRow('أصدقائي', `<em class="fp-num">${P.friends.length}</em>`, 'fr') + fpRow('مجلسي', `<em class="fp-v">${t('ادخل المجالس')}</em>`, 'mj') : ''), p.vt)}
  </div>`;
}
// the page itself, full screen. mine: edit + outfit buttons; others: menu, add friend, gift, message
function fullProfile(p, o = {}) {
  const mine = !p.uid || p.uid === P.uid; if (mine) p = myProf();
  const fr = !mine && isFriend(p.uid), sent = !mine && P.reqOut.some((x) => x.uid === p.uid), muted = P.muted.includes(p.uid), blk = P.blocked.includes(p.uid);
  const side = mine ? `<button class="fp-side l" data-edit2 aria-label="${t('عدّل بياناتك')}"><img src="ui/ic/h_edit.webp" alt=""></button><button class="fp-side r" data-fpgo="deco" aria-label="${t('غيّر مظهرك من المتجر')}"><img src="ui/ic/shop.webp" alt=""></button>`
    : `<button class="fp-side r dots" data-omenu>•••</button><div class="opf-sheet" data-osheet>
      ${fr ? `<button data-oact="unfriend">${I.user}${t('أزله من أصدقائي')}</button>` : ''}
      <button data-oact="mute">${muted ? I.spk : I.spkOff}${muted ? t('ألغِ الكتم') : t('كتم (لن تسمعه ولن ترى رسائله)')}</button>
      <button data-oact="block" class="danger"><img class="ici" src="ui/ic/mod_banned.webp" alt=""> ${blk ? t('ألغِ الحظر') : t('حظر')}</button>
      <button data-oact="report" class="danger"><img class="ici" src="ui/ic/mod_rep.webp" alt=""> ${t('إبلاغ')}</button>
      <button data-oact="copy">${I.copy}${t('انسخ الـ ID')}</button></div>`;
  const act = (k, ic, tx, cl = '') => `<button class="fp-act ${cl}" data-oact="${k}"><img src="ui/ic/${ic}.webp" alt=""><span>${tx}</span></button>`;
  const bar = mine ? '' : `<div class="fp-bot">${o.inRoom || o.gift ? act('gift', 'gift', t('أرسل هدية'), 'gold') : ''}${fr ? act('msg', 'ms_msg', t('راسله')) : sent ? act('', 'wait', t('تم إرسال الطلب'), 'dim') : act('friend', 'ms_addf', t('أضفه صديقاً'), 'gold')}
    ${fr && isOnline(p.uid) && !o.inRoom ? act('invite', 'door', t('ادعه إلى غرفة')) : act('wall', 'mt_msg', t('صفحته'))}${fr ? `<button class="fp-act unf" data-oact="unfriend"><b>✕</b><span>${t('إلغاء الصداقة')}</span></button>` : ''}</div>`;
  const c = modal(`<div class="fp${p.vt ? ' vt' + p.vt : ''}"><button class="fp-x" data-fpx aria-label="${t('أغلق')}">✕</button>${side}${profHero(p, mine)}${profBody(p, mine)}${bar}</div>`, 'fprof');
  c.onclick = async (e) => {
    if (e.target.closest('[data-fpx]')) { closeModal(); return; }
    if (e.target.closest('[data-edit2]')) { closeModal(); editProfile(false); return; }
    if (e.target.closest('[data-omenu]')) { $('[data-osheet]', c).classList.toggle('on'); return; }
    const g = e.target.closest('[data-fpgo]');
    if (g) { const k = g.dataset.fpgo; closeModal();
      if (k === 'wall') { if (mine) { meTab = 'wall'; go('me'); } else wallModal(p); return; }
      if (k === 'deco') { go('shop', 'deco'); return; } if (k === 'vip') { go('shop', 'vip'); return; }
      if (k === 'ach' || k === 'gifts') { meTab = k === 'ach' ? 'ach' : 'gl'; go('me'); return; }
      if (k === 'fr') { go('fr'); return; } if (k === 'mj') { go('mj'); return; } return; }
    const b = e.target.closest('[data-oact]'); if (!b || !b.dataset.oact) return; const k = b.dataset.oact;
    if (k === 'gift') { closeModal(); if (o.gift) o.gift(); else { const s = $('#room [data-gsheet]'); if (s) s.classList.add('on'); } return; }
    if (k === 'wall') { wallModal(p); return; }
    if (k === 'msg') { closeModal(); dmWith = p.uid; frTab = 'dm'; if (MJ.open) mjMin(); go('fr'); return; }
    if (k === 'friend') { if (askFriend(p)) toast(isFriend(p.uid) ? t('أصبحتما صديقين ✓') : t('تم إرسال طلب الصداقة')); }
    if (k === 'unfriend') { if (!(await ask(t('هل تزيل {n} من أصدقائك؟', { n: p.name }), t('أزله')))) return; removeFriend(p.uid); toast(t('تم إلغاء الصداقة')); closeModal(); render(); return; }
    if (k === 'mute') { const m = toggleMute(p.uid); if (o.inRoom && RM.them.uid === p.uid) muteThem(m); toast(m ? t('تم الكتم') : t('أُلغي الكتم')); }
    if (k === 'block') {
      if (P.blocked.includes(p.uid)) { unblock(p.uid); toast(t('أُلغي الحظر')); }
      else { if (!(await ask(t('هل تحظر {n}؟ لن يستطيع دخول غرفتك ولا إرسال طلبات إليك.', { n: p.name }), t('حظر')))) return; block(p); toast(t('تم الحظر')); if (o.inRoom && RM.them.uid === p.uid) { closeModal(); leave(); render(); return; } }
    }
    if (k === 'copy') { copyId(p.uid); return; }
    if (k === 'report') { reportModal(p); return; }
    if (k === 'invite') { inviteFriend(p); return; }
    fullProfile(p, o); render();
  };
  return c;
}
function otherProfile(p, inRoom) { fullProfile(p, { inRoom }); }
const WHY = ['كلام بذيء أو شتائم', 'مضايقة أو تحرّش', 'اسم أو صورة غير لائقة', 'غش في اللعب', 'رسائل مزعجة أو احتيال', 'سبب آخر'];
function reportModal(p) {
  const c = modal(`<div class="rep"><h2><img class="ici" src="ui/ic/mod_rep.webp" alt=""> ${t('إبلاغ عن {n}', { n: esc(p.name) })}</h2><p class="note">${t('اختر السبب.. تتم مراجعة البلاغ ولا يصل إلى هذا الشخص')}</p>
    <div class="repw">${WHY.map((w, i) => `<button data-why="${i}">${t(w)}</button>`).join('')}</div>
    <label class="sw"><span>${t('احظره أيضاً')}</span><input type="checkbox" data-rblk checked></label>
    <button class="btn-gold" data-rsend disabled>${t('أرسل البلاغ')}</button><button class="btn-ghost sm" data-mclose>${t('رجوع')}</button></div>`, 'pmodal');
  let why = -1;
  on($('[data-mclose]', c), 'click', closeModal);
  on(c, 'click', (e) => { const w = e.target.closest('[data-why]'); if (!w) return; why = +w.dataset.why; $$('[data-why]', c).forEach((b) => b.classList.toggle('on', b === w)); $('[data-rsend]', c).disabled = false; });
  on($('[data-rsend]', c), 'click', () => {
    if (why < 0) return; report(p.uid, p.name, WHY[why]);
    if ($('[data-rblk]', c).checked && !P.blocked.includes(p.uid)) block(p);
    closeModal(); sound('good'); toast(t('شكراً.. تم تسجيل البلاغ ✓'));
    if (RM.them && RM.them.uid === p.uid && $('[data-rblk]', c).checked) { leave(); render(); }
  });
}
function copyId(u) { try { navigator.clipboard.writeText(String(u)); } catch (e) { /* old phone */ } toast(t('تم نسخ الـ ID')); }
async function openUid(uid, typed) {
  const f = P.friends.find((x) => x.uid === uid) || P.reqIn.find((x) => x.uid === uid) || {};
  if (f.uid) { otherProfile({ ...f, photo: f.photo || photoOf(f.uid) }, false); } else toast(t('جارٍ البحث…')); // a friend opens at once, the card refreshes it
  const c = await (typed ? findPlayer(uid) : fetchCard(uid));
  if (f.uid && !c) return;
  if (f.uid && c && !$('#modal').classList.contains('fprof')) return; // closed meanwhile
  uid = c ? String(c.uid) : uid;
  if (!c) { if (f.uid) otherProfile(f, false); else toast(t('لم نجد أحداً بهذا الـ ID')); return; }
  const fr = P.friends.find((x) => x.uid === uid); if (fr) { Object.assign(fr, { name: c.name, sex: c.sex, lv: c.lv, deco: c.deco, frame: c.frame, vip: c.vip }); save(); }
  otherProfile(c, false);
}
// majlis: invite friends; the invite lands in your private chat with each of them, one tap takes them in
// the room menu: a grid of tiles in a sheet from the bottom (eye comfort, gift effects, voice, themes, owner tools...)
const SV = (d) => `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
// the owner's pictures for the room menu tiles
const MT_IMG = ['eye', 'gfx', 'ns', 'voice', 'bg', 'clr', 'set', 'lock', 'chatl', 'call', 'info', 'cards', 'shop', 'daily', 'msg', 'inv', 'share'];
const MI = {
  eye: SV('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  ns: SV('<path d="M3 12h2l2-5 3 10 3-14 3 12 2-3h3"/>'),
  help: SV('<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17h.01"/>'),
  lock: SV('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'),
  bell: SV('<path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10 21h4"/>'),
  trash: SV('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
  gift: SV('<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v9h14v-9M12 8v13M12 8S10 3 7.5 4 8 8 12 8zm0 0s2-5 4.5-4S16 8 12 8"/>'),
  theme: SV('<path d="M12 3a9 9 0 1 0 0 18c1.2 0 1.6-1 1.1-1.9-.6-1 .1-2.1 1.2-2.1H17a4 4 0 0 0 4-4c0-5.5-4-10-9-10z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7.5" r="1"/>'),
  gear: SV('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  users: SV('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 7M18 14.6c2 .7 3.2 2.5 3.5 5.4"/>'),
  shop: SV('<path d="M5 8h14l-1 13H6L5 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>'),
  daily: SV('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M9 15l2 2 4-4"/>'),
  chat: SV('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1.1-4.4A8 8 0 1 1 21 12z"/>'),
  addf: SV('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5M19 8v6M16 11h6"/>'),
  share: SV('<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4"/>'),
};
function mjMenu() {
  const own = mjOwner(), mod = mjCanMod(), lock = roomSet().lock;
  const tile = (k, ic, n, on2) => `<button class="mm-t${on2 ? ' on' : ''}" data-mmt="${k}"><span>${MT_IMG.includes(k) ? `<img class="mi-img" src="ui/ic/mt_${k}.webp" alt="">` : ic}</span><b>${t(n)}</b>${on2 != null ? `<i class="mm-sw">${on2 ? t('تشغيل') : t('إيقاف')}</i>` : ''}</button>`;
  const grp = (n, tiles) => `<div class="mm-g"><h4>${t(n)}</h4><div class="mm-grid">${tiles.join('')}</div></div>`;
  const html = `<div class="mm"><div class="ps-handle"></div>
    ${grp('الأدوات', [tile('eye', MI.eye, 'راحة العين', !!P.eye), tile('gfx', MI.gift, 'تأثيرات الهدايا', !P.gfxOff), tile('ns', MI.ns, 'تقليل الضوضاء', P.mjNs !== 0), tile('voice', MI.help, 'مشكلة في الصوت'), tile('bg', MI.theme, 'الثيمات'), tile('clr', MI.trash, 'مسح الرسائل')])}
    ${mod || own ? grp('إدارة المجلس', [own ? tile('set', MI.gear, 'إعدادات المجلس') : '', tile('lock', MI.lock, 'قفل المقاعد', !!lock), tile('chatl', MI.chat, 'الدردشة للمشرفين', !!roomSet().chat), tile('call', MI.bell, 'استدعاء الأعضاء'), tile('info', MI.users, 'الأعضاء')].filter(Boolean)) : ''}
    ${grp('المزيد', [tile('cards', MI.gift, 'بطاقاتي'), tile('shop', MI.shop, 'متجر المجلس'), tile('daily', MI.daily, 'المكافآت اليومية'), tile('msg', MI.chat, 'الرسائل'), tile('inv', MI.addf, 'ادعُ أصدقاءك'), tile('share', MI.share, 'شارك المجلس')])}
  </div>`;
  const c = modal(html, 'plmodal psheet mmsheet');
  c.onclick = async (e) => {
    const b = e.target.closest('[data-mmt]'); if (!b) return; const k = b.dataset.mmt; sound('tap');
    if (k === 'eye') { P.eye = !P.eye; save(); $('#mj').classList.toggle('eyec', !!P.eye); mjMenu(); return; }
    if (k === 'gfx') { P.gfxOff = !P.gfxOff; save(); toast(P.gfxOff ? t('تأثيرات الهدايا متوقفة.. ستظهر بطاقة الهدية فقط') : t('تأثيرات الهدايا تعمل')); mjMenu(); return; }
    if (k === 'ns') { P.mjNs = P.mjNs === 0 ? 1 : 0; save(); if (MJ.mic) await mjVoiceReset(); mjMenu(); return; }
    if (k === 'voice') { voiceHelp(); return; }
    if (k === 'clr') { mjClearChat(); closeModal(); mjDirty = 1; renderMj(); toast(t('تم مسح الرسائل عندك')); return; }
    if (k === 'lock') { setRoom({ lock: !lock }); toast(!lock ? t('المقاعد مقفلة.. يجلس المالك والمشرفون فقط') : t('المقاعد مفتوحة للجميع')); mjMenu(); return; }
    if (k === 'chatl') { const on2 = !roomSet().chat; setRoom({ chat: on2 }); toast(on2 ? t('الدردشة الآن للمالك والمشرفين فقط') : t('الدردشة مفتوحة للجميع')); mjMenu(); return; }
    if (k === 'cards') { mjCards(); return; }
    if (k === 'call') { const er = mjCallMembers(); toast(er ? t(er) : t('تم استدعاء الأعضاء 📣')); if (!er) closeModal(); return; }
    closeModal();
    if (k === 'set') { mjCreate(); return; }
    if (k === 'info') { mjInfo('mem'); return; }
    if (k === 'inv') { mjInvite(); return; }
    if (k === 'share') { const msg = t('تعال إلى مجلسي في لَمّة! ID: {c}', { c: myIdFor() }); try { if (navigator.share) await navigator.share({ text: msg }); else { await navigator.clipboard.writeText(msg); toast(t('تم نسخ الرسالة')); } } catch (er) { /* cancelled */ } return; }
    mjMin();
    if (k === 'bg') go('shop', 'bg'); else if (k === 'shop') go('shop'); else if (k === 'daily') go('ev'); else if (k === 'msg') { frTab = 'dm'; go('fr'); }
  };
}
function voiceHelp() {
  const c = modal(`<div class="mm"><div class="ps-handle"></div><h3>${t('مشكلة في الصوت')}</h3>
    <ol class="vh">${['تأكد أنك سمحت للتطبيق باستخدام الميكروفون من إعدادات الهاتف', 'اجلس على مقعد ثم افتح الميكروفون', 'ارفع صوت الوسائط وتأكد أن السماعة غير مكتومة', 'إذا كنت على شبكة عمل أو جامعة جرّب بيانات الهاتف', 'اضغط «أعد الاتصال» بالأسفل'].map((x) => `<li>${t(x)}</li>`).join('')}</ol>
    <button class="btn-gold" data-vre>${t('أعد الاتصال بالصوت')}</button></div>`, 'plmodal psheet mmsheet');
  c.onclick = async (e) => { if (!e.target.closest('[data-vre]')) return; const er = await mjVoiceReset(); toast(er ? t(er) : t('تمت إعادة الاتصال ✓')); closeModal(); };
}
function mjInvite() {
  const fr = [...P.friends].sort((a, b) => (isOnline(b.uid) ? 1 : 0) - (isOnline(a.uid) ? 1 : 0)), inRoom = new Set(mjMembers().map((m) => m.uid));
  const rows = fr.map((f) => `<div class="frow">${avHtml(f, 42)}<span class="frx"><b>${esc(f.name)}</b><small>${isOnline(f.uid) ? `<i class="dot on"></i>${t('متصل')}` : t('مستوى {n}', { n: f.lv || 1 })}</small></span>${inRoom.has(f.uid) ? `<em class="cur">${t('موجود')}</em>` : `<button class="btn-gold sm" data-mji="${esc(f.uid)}">${t('ادعُ')}</button>`}</div>`).join('');
  const c = modal(`<div class="plist"><h3>${t('ادعُ أصدقاءك إلى المجلس')}</h3><div class="pl-rows">${rows || `<p class="note">${t('ليس لديك أصدقاء بعد.. أضف أصدقاء من صفحة أصدقائي')}</p>`}</div></div>${fr.length > 1 ? `<button class="btn-gold" data-mjiall>${t('ادعُ الجميع')}</button>` : ''}<button class="btn-ghost" data-mclose>${t('أغلق')}</button>`, 'plmodal');
  const name = (MJ.info && MJ.info.name) || '';
  const send1 = (b) => { if (!b || b.disabled) return; dmSend(b.dataset.mji, { k: 'mj', rid: MJ.rid, rn: name }); b.disabled = true; b.textContent = t('أُرسلت ✓'); b.className = 'btn-ghost sm'; };
  on(c, 'click', (e) => { const b = e.target.closest('[data-mji]'); if (b) { send1(b); sound('tap'); } if (e.target.closest('[data-mjiall]')) { c.querySelectorAll('[data-mji]').forEach(send1); toast(t('أُرسلت الدعوات')); } if (e.target.closest('[data-mclose]')) closeModal(); });
}
// game room: invite friends to this match (they get an invite they can accept with one tap)
function roomInvite() {
  if (!RM.code) return;
  const inRoom = new Set(RM.seats.map((x) => x && x.uid).filter(Boolean));
  const fr = [...P.friends].sort((a, b) => (isOnline(b.uid) ? 1 : 0) - (isOnline(a.uid) ? 1 : 0));
  const rows = fr.map((f) => `<div class="frow">${avHtml(f, 42)}<span class="frx"><b>${esc(f.name)}</b><small>${isOnline(f.uid) ? `<i class="dot on"></i>${t('متصل')}` : t('مستوى {n}', { n: f.lv || 1 })}</small></span>${inRoom.has(f.uid) ? `<em class="cur">${t('موجود')}</em>` : `<button class="btn-gold sm" data-rfi="${esc(f.uid)}">${t('ادعُ')}</button>`}</div>`).join('');
  const c = modal(`<div class="plist"><h3>${t('ادعُ أصدقاءك إلى الجولة')}</h3><div class="pl-rows">${rows || `<p class="note">${t('ليس لديك أصدقاء بعد.. أضف أصدقاء من صفحة أصدقائي')}</p>`}</div></div>${fr.length > 1 ? `<button class="btn-gold" data-rfiall>${t('ادعُ الجميع')}</button>` : ''}<button class="btn-ghost" data-rshare>${t('أرسل الرمز {c} خارج اللعبة', { c: RM.code })}</button><button class="btn-ghost sm" data-mclose>${t('إغلاق')}</button>`, 'small');
  const send1 = (b) => { if (!b || b.disabled) return; invite(b.dataset.rfi, RM.code); b.disabled = true; b.textContent = t('أُرسلت ✓'); b.className = 'btn-ghost sm'; };
  on(c, 'click', async (e) => {
    const b = e.target.closest('[data-rfi]'); if (b) { send1(b); sound('tap'); return; }
    if (e.target.closest('[data-rfiall]')) { c.querySelectorAll('[data-rfi]').forEach(send1); toast(t('أُرسلت الدعوات')); return; }
    if (e.target.closest('[data-rshare]')) { const msg = t('تعال نلعب في لَمّة! رمز الغرفة: {c}', { c: RM.code }); try { if (navigator.share) await navigator.share({ text: msg }); else { await navigator.clipboard.writeText(msg); toast(t('تم نسخ الرسالة.. أرسلها لصديقك')); } } catch (er) { /* cancelled */ } return; }
    if (e.target.closest('[data-mclose]')) closeModal();
  });
}
// majlis: everyone in the room with level, seat and mic; tap one for the person's menu
function mjPeople() {
  const c = modal(mjListHtml(), 'plmodal');
  c.querySelectorAll('[data-plu]').forEach((b) => on(b, 'click', () => { const u = b.dataset.plu; closeModal(); if (u === P.uid) { go('me'); return; } const m = mjMembers().find((x) => x.uid === u); if (m) mjMember(m); else openUid(u); }));
}
// one person in the majlis: profile, gift, and for the owner / admins: seat, mic, put out, make admin
function mjMember(m) {
  const mod = canModOn(m.uid), role = roleOf(m.uid), owner = mjOwner(), fr = isFriend(m.uid), sent = P.reqOut.some((x) => x.uid === m.uid);
  const tag = role === 'owner' ? `<em class="rtag own"><img class="ici" src="ui/ic/crown_s.webp" alt=""> ${t('صاحب المجلس')}</em>` : role === 'admin' ? `<em class="rtag adm">🛡 ${t('مشرف')}</em>` : '';
  const big = (k, ic, tx, cl = '') => `<button class="ms-b ${cl}" data-a="${k}"><i>${ic}</i><span>${tx}</span></button>`;
  const me1 = m.uid === P.uid;
  const main = me1 ? big('more', '<img class="ici" src="ui/ic/user.webp" alt="">', t('ملفي الشخصي'), 'gold') : [big('gift', '<img class="ici" src="ui/ic/gift.webp" alt="">', t('أرسل هدية'), 'gold'), big('wall', '<img class="ici" src="ui/ic/mt_msg.webp" alt="">', t('صفحته')),
    fr ? big('msg', '<img class="ici" src="ui/ic/ms_msg.webp" alt="">', t('راسله')) : sent ? big('', '<img class="ici" src="ui/ic/wait.webp" alt="">', t('تم إرسال الطلب'), 'dim') : big('friend', '<img class="ici" src="ui/ic/ms_addf.webp" alt="">', t('أضفه صديقاً'), 'gold')].join('');
  const mods = [mod && m.seat ? big('down', '<img class="ici" src="ui/ic/ms_down.webp" alt="">', t('أنزله من الميكروفون')) : '',
    mod ? (m.mu ? big('unmute', '<img class="ici" src="ui/ic/ms_unmute.webp" alt="">', t('افتح له الميكروفون')) : big('mute', '<img class="ici" src="ui/ic/micOff.webp" alt="">', t('أغلق ميكروفونه'))) : '',
    mod ? big('out', '<img class="ici" src="ui/ic/ms_out.webp" alt="">', t('اطرده'), 'danger') : '',
    owner ? (role === 'admin' ? big('unadm', '<img class="ici" src="ui/ic/ms_unadm.webp" alt="">', t('ألغِ الإشراف')) : big('adm', '<img class="ici" src="ui/ic/ms_adm.webp" alt="">', t('اجعله مشرفاً'))) : ''].join('');
  const p = withPhotoM(m);
  const roleTx = role === 'owner' ? t('صاحب المجلس') : role === 'admin' ? t('مشرف') : t('عضو');
  const head = (x) => `<div class="ms-head${x.vt ? ' vt' + x.vt : ''}"><i class="ms-line"></i>${me1 ? '' : `<button class="ms-at" data-a="at" aria-label="${t('اذكره')}">@</button>`}<button class="ms-dots" data-a="more" aria-label="${t('الملف الشخصي')}">•••</button>
    <div class="mss-av" data-a="more">${avHtml(x, 92)}</div>
    <div class="ms-ics">${vipIc(x.vt, 30)}${role === 'owner' ? '<img class="vipic" style="--s:30px" src="ui/ic/crown_s.webp" alt="">' : role === 'admin' ? '<img class="vipic" style="--s:30px" src="ui/ic/h_adm.webp" alt="">' : ''}${x.rp ? emblem(rankOf(x.rp), 28) : ''}</div>
    <b class="ms-nm fp-nm${x.vt ? ' vt' + x.vt : ''}">${esc(x.name || '')}</b><button class="fp-id${x.vid ? ' gold' : ''}" data-fpcp="${esc(x.vid || x.uid)}">${I.copy}ID:${esc(x.vid || x.uid)}</button>
    <div class="fp-bd">${sexIc(x.sex)}${x.flag ? `<span class="fp-flag">${x.flag}</span>` : ''}${lvShield(x.lv || 1)}<span class="ms-role r-${role || 'm'}"><img src="ui/ic/user.webp" alt="">${roleTx}</span></div></div>`;
  const c = modal(`<div class="mjsm2 mjsm3">${head(me1 ? myProf() : p)}
    <div class="ms-row ms-big">${main}</div>${mods ? `<div class="ms-mod"><small>${t('إدارة المجلس')}</small><div class="ms-row">${mods}</div></div>` : ''}${m.uid !== P.uid ? `<button class="ms-rep" data-a="report"><img class="ici" src="ui/ic/mod_rep.webp" alt=""> ${t('إبلاغ عن هذا الشخص')}</button>` : ''}</div>`, 'psheet');
  let full = p;
  if (!me1) fetchCard(m.uid).then((x) => { if (x && $('#modal').classList.contains('psheet') && $('#modal .card') === c) { full = { ...p, ...x, photo: x.photo || p.photo }; const pc = $('.ms-head', c); if (pc) pc.outerHTML = head(full); } }).catch(() => {});
  c.onclick = async (ev) => {
    const a = ev.target.closest('[data-a]'); if (!a || !a.dataset.a) return; const k = a.dataset.a;
    if (k === 'friend') { if (askFriend(m)) { sound('tap'); toast(isFriend(m.uid) ? t('أصبحتما صديقين ✓') : t('تم إرسال طلب الصداقة')); } mjMember(m); return; }
    if (k === 'more') { closeModal(); fullProfile(me1 ? {} : full, { gift: () => { MJ.giftTo = m.uid; mjLast = ''; render(); $('#mj [data-mjgs]').classList.add('on'); } }); return; }
    if (k === 'wall') { closeModal(); wallModal(full); return; }
    closeModal();
    if (k === 'msg') { dmWith = m.uid; frTab = 'dm'; if (MJ.open) mjMin(); go('fr'); return; }
    if (k === 'at') { const i = $('#mj [data-mjtx]'); if (i) { i.value = '@' + m.name + ' '; i.focus(); } return; }
    if (k === 'gift') { MJ.giftTo = m.uid; mjLast = ''; render(); $('#mj [data-mjgs]').classList.add('on'); }
    if (k === 'report') { reportModal(withPhotoM(m)); return; }
    if (k === 'out') { banModal(m); return; }
    if (['down', 'mute', 'unmute', 'out'].includes(k)) { if (modAct(k, m.uid)) { sound('tap'); toast(t('تم ✓')); } else toast(t('لا يمكنك ذلك')); mjLast = ''; render(); }
    if (k === 'adm' || k === 'unadm') { if (setAdmin(m.uid, k === 'adm')) { sound('coin'); toast(k === 'adm' ? t('أصبح مشرفاً 🛡') : t('أُلغي الإشراف')); } else toast(t('الحد الأقصى 10 مشرفين')); mjLast = ''; render(); }
  };
}
// ban: how long and why (the room card keeps the list, so it holds after the app is reinstalled)
function banModal(m) {
  let dur = 30, why = '';
  const c = modal(`<div class="rep"><h2><img class="ici" src="ui/ic/mod_ban.webp" alt=""> ${t('طرد {n}', { n: esc(m.name) })}</h2><p class="note">${t('المدة')}</p>
    <div class="repw bdur">${BAN_DUR.map(([v, n], i) => `<button data-bd="${v}" class="${i ? '' : 'on'}">${t(n)}</button>`).join('')}</div>
    <p class="note">${t('السبب')}</p><div class="repw">${BAN_WHY.map((w) => `<button data-bw="${esc(w)}">${t(w)}</button>`).join('')}</div>
    <button class="btn-gold" data-bgo>${t('اطرده')}</button><button class="btn-ghost sm" data-mclose>${t('رجوع')}</button></div>`, 'pmodal');
  c.onclick = (e) => {
    if (e.target.closest('[data-mclose]')) { closeModal(); return; }
    const d = e.target.closest('[data-bd]'); if (d) { dur = +d.dataset.bd; $$('[data-bd]', c).forEach((x) => x.classList.toggle('on', x === d)); return; }
    const w = e.target.closest('[data-bw]'); if (w) { why = w.dataset.bw; $$('[data-bw]', c).forEach((x) => x.classList.toggle('on', x === w)); return; }
    if (e.target.closest('[data-bgo]')) { closeModal(); if (modAct('out', m.uid, dur, why)) { sound('tap'); toast(t('تم ✓')); } else toast(t('لا يمكنك ذلك')); mjLast = ''; render(); }
  };
}
const ACT_N = { out: 'طرد', down: 'إنزال من المقعد', mute: 'إغلاق الميكروفون', unmute: 'فتح الميكروفون', del: 'حذف رسالة', unban: 'رفع الحظر' };
const withPhotoM = (m) => (m.photo ? m : { ...m, photo: photoOf(m.uid) });
function inviteFriend(p) {
  closeModal(); audio(); pendingGame = ''; setStake(null); hostRoom(me()); render();
  const go = (n) => { if (RM.code) { invite(p.uid, RM.code); toast(t('أُرسلت الدعوة إلى {n}', { n: p.name })); } else if (n < 40) setTimeout(() => go(n + 1), 500); };
  go(0);
}

const dmLogHtml = (l) => { const bub = (m) => `<div class="dmb ${m.me ? 'me' : ''}">${m.k === 'cd' ? `<div class="dminv">🃏 <b>${m.me ? t('أهديته بطاقة') : t('أهداك بطاقة!')}</b>${miniCard(m.id2)}</div>` : m.k === 'mj' ? `<div class="dminv">🎙️ <b>${m.me ? t('دعوته إلى مجلس {n}', { n: esc(m.rn || '') }) : t('يدعوك إلى مجلس {n}', { n: esc(m.rn || '') })}</b>${m.me ? '' : `<button class="btn-gold sm" data-dmj="${esc(m.rid)}">${t('ادخل المجلس')}</button>`}</div>` : esc(m.x)}<small>${ago(m.t)}</small></div>`; return l.length ? l.map(bub).join('') : `<p class="note">${t('قل مرحباً 👋')}</p>`; };
// ------------------------------------------------ friends page: my ID, search, friends, requests, leaderboard
let frTab = 'list', lbKind = 'xp', board = null, boardAt = 0, dmWith = '';
const friendOf = (u) => P.friends.find((f) => f.uid === u) || { uid: u, name: '…' };
function friendsPage() {
  const nOn = P.friends.filter((f) => isOnline(f.uid)).length;
  const head = `<div class="myid"><span>${t('الـ ID الخاص بك')}</span><b class="${P.vid ? 'idgold' : ''}">${myId()}</b><button class="btn-ghost sm" data-cpid="${myId()}">${I.copy}${t('انسخ')}</button></div>
    <form class="srch" data-srch><input inputmode="numeric" maxlength="10" placeholder="${t('ابحث عن شخص بالـ ID')}" data-sid><button class="btn-gold sm">${t('ابحث')}</button></form>
    <div class="tabs fr-tabs"><button data-ftb="list" class="${frTab === 'list' ? 'on' : ''}">${t('أصدقائي')} (${P.friends.length})</button><button data-ftb="msg" class="${['msg', 'req', 'sys', 'act', 'dm'].includes(frTab) ? 'on' : ''}">${t('الرسائل')}${P.reqIn.length + unreadMsgs() + dmUnread() ? ` <i class="badge in">${P.reqIn.length + unreadMsgs() + dmUnread()}</i>` : ''}</button><button data-ftb="rec" class="${frTab === 'rec' ? 'on' : ''}">${t('مؤخراً')}</button><button data-ftb="lb" class="${frTab === 'lb' ? 'on' : ''}">${t('المتصدرين')}</button></div>`;
  let body = '';
  const row = (f, right) => `<div class="frow" data-uid="${esc(f.uid)}">${avHtml(f, 46)}<span class="frx"><b>${esc(f.name)} ${sexIc(f.sex)}</b><small>${isOnline(f.uid) ? `<i class="dot on"></i>${t('متصل')}` : lastSeen(f.uid) ? t('آخر ظهور') + ' ' + ago(lastSeen(f.uid)) : t('مستوى {n}', { n: f.lv || 1 })}</small></span>${right || ''}</div>`;
  if (frTab === 'list') {
    const list = [...P.friends].sort((a, b) => (isOnline(b.uid) ? 1 : 0) - (isOnline(a.uid) ? 1 : 0));
    body = list.length ? `<p class="note">${t('{n} متصلون الآن', { n: nOn })}</p>` + list.map((f) => row(f, `<button class="btn-ghost sm dmo" data-dmo="${esc(f.uid)}" aria-label="${t('رسالة')}">💬${dmUnread(f.uid) ? `<i class="badge in">${dmUnread(f.uid)}</i>` : ''}</button>` + (isOnline(f.uid) ? `<button class="btn-gold sm" data-finv="${esc(f.uid)}">${I.door}${t('ادعه')}</button>` : '') + `<button class="btn-ghost sm unf" data-unf="${esc(f.uid)}" aria-label="${t('إلغاء الصداقة')}">✕</button>`)).join('')
      : empty({ icon: '<img class="emi" src="ui/ic/ev_wave.webp" alt="">', title: t('ليس لديك أصدقاء بعد'), sub: t('أرسل الـ ID الخاص بك لصديقك، أو ابحث بالـ ID الخاص به، أو اضغط على صورة من تلعب معه في الغرفة.') });
    if (P.reqOut.length) body += `<h3 class="sec">${t('طلبات أرسلتها')}</h3>` + P.reqOut.map((f) => row(f, `<em class="wait">${t('بانتظار')}</em>`)).join('');
    if (P.blocked.length) body += `<h3 class="sec">${t('المحظورون')}</h3>` + P.blocked.map((u) => `<div class="frow"><span class="frx"><b>${esc((P.blockedInfo || {})[u] || u)}</b><small>ID ${esc(u)}</small></span><button class="btn-ghost sm" data-unblk="${esc(u)}">${t('ألغِ الحظر')}</button></div>`).join('');
  }
  if (frTab === 'msg') {
    const last = (k) => P.inbox.find((m) => m.k === k);
    const r1 = (k, ic, n, sub, cnt, cls) => `<button class="mrow" data-ftb="${k}"><span class="mic ${cls}">${ic}</span><span class="frx"><b>${n}</b><small>${esc(sub || '')}</small></span>${cnt ? `<i class="badge in">${cnt}</i>` : ''}</button>`;
    body = r1('sys', '🔔', t('النظام'), last('sys') ? t(last('sys').title) : '', unreadMsgs('sys'), 'y') + r1('act', '🎁', t('النشاط'), last('act') ? last('act').title : '', unreadMsgs('act'), 'o')
      + r1('req', '👥', t('طلب الصداقة'), P.reqIn[0] ? t('{n} يريد أن يكون صديقك', { n: P.reqIn[0].name }) : '', P.reqIn.length, 'b');
    const th = dmThreads();
    body += `<h3 class="sec">${t('المحادثات')}</h3>` + (th.length ? th.map(({ uid, last }) => { const f = friendOf(uid), n = dmUnread(uid);
      return `<button class="mrow dmrow" data-dmo="${esc(uid)}">${avHtml(f, 46)}<span class="frx"><b>${esc(f.name)}${isOnline(uid) ? ' <i class="dot on"></i>' : ''}</b><small>${last.me ? t('أنت:') : ''}${esc(last.k === 'mj' ? '🎙️ ' + t('دعوة إلى مجلس {n}', { n: last.rn || '' }) : last.x)}</small></span><span class="dmt"><small>${ago(last.t)}</small>${n ? `<i class="badge in">${n}</i>` : ''}</span></button>`; }).join('')
      : `<p class="note">${t('لا توجد محادثات بعد.. اضغط 💬 بجانب أي صديق في قائمة أصدقائك')}</p>`);
  }
  if (frTab === 'dm') {
    const f = friendOf(dmWith), l = (P.dms && P.dms[dmWith]) || [];
    setTimeout(() => { dmRead(dmWith); const g = $('[data-dmlog]'); if (g) g.scrollTop = g.scrollHeight; }, 30);
    body = `<div class="dmwrap"><div class="dmhead"><button class="lnk back" data-ftb="msg" aria-label="${t('رجوع')}">‹</button><span data-uid="${esc(dmWith)}" class="dmwho">${avHtml(f, 38)}<span class="frx"><b>${esc(f.name)}</b><small>${isOnline(dmWith) ? `<i class="dot on"></i>${t('متصل')}` : lastSeen(dmWith) ? t('آخر ظهور') + ' ' + ago(lastSeen(dmWith)) : ''}</small></span></span></div>
      <div class="dmlog" data-dmlog>${dmLogHtml(l)}</div>
      <form class="dmf" data-dmf><input maxlength="300" placeholder="${t('اكتب رسالة…')}" data-dmx autocomplete="off"><button class="btn-gold sm">${t('أرسل')}</button></form></div>`;
    return body;
  }
  if (frTab === 'sys' || frTab === 'act') {
    const list = P.inbox.filter((m) => m.k === frTab); setTimeout(() => { if (unreadMsgs(frTab)) { readMsgs(frTab); } }, 50);
    body = `<button class="lnk back" data-ftb="msg">‹ ${t('الرسائل')}</button>` + (list.length ? list.map((m) => `<div class="msg ${m.read ? '' : 'new'}"><b>${esc(t(m.title))}</b><p>${esc(t(m.text))}</p><small>${ago(m.t)}</small>${m.gift ? (m.got ? `<em class="cur">${t('تم الاستلام ✓')}</em>` : `<button class="btn-gold sm" data-mgift="${m.id}">${t('استلام')} ${m.gift.c ? `<span class="coin"></span>${m.gift.c}` : ''}${m.gift.g ? ` <span class="gem"></span>${m.gift.g}` : ''}</button>`) : ''}</div>`).join('') : empty({ icon: '📭', title: t('لا توجد رسائل') }));
  }
  if (frTab === 'rec') body = P.recent.length ? P.recent.map((r) => `<div class="frow">${avHtml(r, 44)}<span class="frx"><b>${esc(r.name)} ${sexIc(r.sex)}</b><small>${t('مستوى {n}', { n: r.lv || 1 })} · ${ago(r.t)}</small></span></div>`).join('') : `<p class="note">${t('لم تلعب مع أحد بعد.. أنشئ غرفة وأرسل الرمز')}</p>`;
  if (frTab === 'req') body = `<button class="lnk back" data-ftb="msg">‹ ${t('الرسائل')}</button>` + ( P.reqIn.length ? P.reqIn.map((f) => row(f, `<button class="btn-gold sm" data-racc="${esc(f.uid)}">✓</button><button class="btn-ghost sm" data-rdec="${esc(f.uid)}">✕</button>`)).join('') : `<p class="note">${t('لا توجد طلبات صداقة الآن')}</p>`);
  if (frTab === 'lb') {
    const kinds = [['xp', t('المستوى')], ['w', t('الفوز')], ['charm', t('الجاذبية')]];
    body = `<div class="lbk">${kinds.map(([k, n]) => `<button data-lbk="${k}" class="${lbKind === k ? 'on' : ''}">${n}</button>`).join('')}</div>`;
    if (!board) { body += skel('row', 6); loadBoard(); }
    else if (!board.length) body += errorBox(t('لم تصل القائمة.. تأكد من الاتصال'), 'data-lbre');
    else {
      const list = [...board].sort((a, b) => (b[lbKind] || 0) - (a[lbKind] || 0)).slice(0, 100), mi = list.findIndex((x) => x.uid === P.uid);
      const val = (x) => (lbKind === 'xp' ? t('مستوى {n}', { n: x.lv }) : lbKind === 'w' ? t('{n} فوز', { n: x.w }) : '💖 ' + fmt(x.charm));
      body += list.map((x, i) => `<div class="frow lbr ${x.uid === P.uid ? 'me' : ''}" data-uid="${esc(x.uid)}"><b class="rk">${i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}</b>${avHtml(x, 42)}<span class="frx"><b>${esc(x.name)} ${sexIc(x.sex)}</b><small>${val(x)}</small></span></div>`).join('')
        + `<p class="note">${t('ترتيبك: {n} من {m}', { n: mi + 1, m: list.length })} · <button class="lnk" data-lbre>${t('تحديث')}</button></p>`;
    }
  }
  return head + `<div class="frl">${body}</div>`;
}
let boardBusy = false;
// ------------------------------------------------ leaderboards. Two separate boards:
// games (opened from the games page): ranked play with tiers, divisions, stars, titles and cups;
// majlis (opened from the majlis page): rooms, the monthly battle, and the people of the majlis (charm, supporters)
let lbMode = 'game', lbTab = 'mj', lbGK = 'rp', lbPK = 'charm', lbMK = 'g', lbBK = 'mj', lbPer = 'all';
const PER_KEY = { charm: { day: 'dc', week: 'wc', all: 'charm' }, sup: { day: 'ds', week: 'ws', all: 'sup' }, g: { day: 'dg', week: 'wg', all: 'g' } };
const perRow = () => `<div class="lbk lbper">${[['day', 'اليوم', 'lb_day'], ['week', 'الأسبوع', 'lb_week'], ['all', 'الكل', 'lb_all']].map(([k, n, ic]) => `<button data-lbper="${k}" class="${lbPer === k ? 'on' : ''}"><img class="ici" src="ui/ic/${ic}.webp" alt="">${t(n)}</button>`).join('')}</div>`;
// my own line, always shown under the board (even outside the first 100)
const meRow = (rk, val) => `<div class="frow lbr me lbme"><b class="rk">${rk ? rk : '—'}</b>${avHtml({ ...me(), uid: P.uid, photo: P.photo }, 42)}<span class="frx"><b>${esc(P.name)} · ${t('أنت')}</b><small>${val}</small></span></div>`;
const lvTag = (g) => { const l = roomLevel(g).lv; return `<i class="mjlvt" style="background-image:url(ui/ic/lv_${l <= 2 ? 1 : l <= 4 ? 2 : l <= 6 ? 3 : l <= 8 ? 4 : 5}.webp)">${l}</i>`; };
function myRoomRow(list, key) {
  if (!P.mjName) return `<div class="frow lbr me lbme"><span class="frx"><b>${t('ليس لديك مجلس بعد')}</b><small>${t('أنشئ مجلسك من صفحة المجالس')}</small></span></div>`;
  const i = list.findIndex((x) => x.rid === P.uid), x = list[i] || { g: MJ.g || 0 }, lv = roomLevel(Math.max((P.mjSt && P.mjSt.g) || 0, x.g || 0));
  return `<div class="frow lbr me lbme" data-mjgo="${esc(P.uid)}"><b class="rk">${i >= 0 ? i + 1 : '—'}</b><span class="lbmj"><span class="mjav">${esc(P.mjName.slice(0, 1))}</span></span><span class="frx"><b>${esc(P.mjName)} · ${t('مجلسك')} ${lvTag(lv.at)}</b><small>${fmt(x[key] || 0)}</small><i class="mjlvbar"><i style="width:${Math.round(lv.p * 100)}%"></i></i><small>${lv.to ? t('{a} من {b} دعم للمستوى {n}', { a: fmt(lv.at), b: fmt(lv.to), n: lv.lv + 1 }) : t('أعلى مستوى 🏆')}</small></span></div>`;
}
const chipRow = (kinds, cur, attr) => `<div class="lbk">${kinds.map(([k, n]) => `<button ${attr}="${k}" class="${cur === k ? 'on' : ''}">${t(n)}</button>`).join('')}</div>`;
function podium(list, val, kind) { // the first three on a podium, the rest in rows
  const one = (x, i) => kind === 'mj' ? `<button class="pod p${i + 1}" data-mjgo="${esc(x.rid)}"><i class="cup">${CUPS[i]}</i><span class="pod-mj">${art3(x)}</span><b>${esc(x.flag || '')} ${esc(x.name)}</b><small>${val(x)}</small></button>`
    : `<button class="pod p${i + 1}" data-uid="${esc(x.uid)}"><i class="cup">${CUPS[i]}</i><span class="pod-av">${avHtml(x, i ? 50 : 62)}</span><b>${esc(x.name)}</b><small>${val(x)}</small></button>`;
  const top = list.slice(0, 3), order = [top[1], top[0], top[2]].map((x) => (x ? one(x, list.indexOf(x)) : '<span></span>')).join('');
  const rows = list.slice(3, 100).map((x, i) => kind === 'mj' ? `<button class="frow lbr" data-mjgo="${esc(x.rid)}"><b class="rk">${i + 4}</b><span class="lbmj">${art3(x)}</span><span class="frx"><b>${esc(x.flag || '')} ${esc(x.name)}</b><small>${val(x)}</small></span></button>`
    : `<div class="frow lbr ${x.uid === P.uid ? 'me' : ''}" data-uid="${esc(x.uid)}"><b class="rk">${i + 4}</b>${avHtml(x, 42)}<span class="frx"><b>${esc(x.name)} ${sexIc(x.sex)}</b><small>${val(x)}</small></span></div>`).join('');
  return `<div class="podium">${order}</div><div class="lbrows">${rows}</div>`;
}
const art3 = (x) => `<span class="mjav">${esc((x.owner && x.owner.name || x.name || '?').slice(0, 1))}</span>`;
const rkLine = (rp, sz = 20) => { const r = rankOf(rp); return `<span class="rkline">${emblem(r, sz)}<span>${t(r.tier.n)}${r.div ? ' ' + r.div : ''}</span>${starsHtml(r)}</span>`; };
function myRankCard() {
  const r = rankOf(P.rp || 0), tt = totals();
  return `<div class="rkcard t-${r.tier.id}" style="--rc:${r.tier.c};--rc2:${r.tier.c2}"><div class="rkc-emb">${emblem(r, 92)}</div>
    <div class="rkc-tx"><small>${t('رتبتك')}</small><b>${t(r.tier.n)}${r.div ? ' ' + r.div : ''}</b>${starsHtml(r)}
    <i class="rkbar"><i style="width:${Math.round(r.pct * 100)}%"></i></i><small>${r.next > 0 ? t('{n} نقطة للرتبة التالية', { n: r.next }) : t('أعلى رتبة')}</small>
    <div class="rkc-meta"><span><img class="ici" src="ui/ic/rankup.webp" alt=""> ${t(r.tier.title)}</span><span>🏆 ${fmt(tt.w)}</span><span>⭐ ${fmt(r.rp)}</span></div></div></div>
    <div class="rktiers">${RANK_TIERS.map((tr) => `<span class="rkt ${tr === r.tier ? 'on' : ''}">${emblem({ tier: tr, div: '' }, 34)}<small>${t(tr.n)}</small></span>`).join('')}</div>
    <p class="note rkhow">${t('الفوز +25 نقطة، والخسارة تُنقص قليلاً. التدريب ضد الحاسوب يعطي نقاطاً ولا يُنقص. من يصل إلى الذهبي لا ينزل تحته.')}</p>`;
}
function lbPage() {
  const people = () => { if (!board) { loadBoard(); return null; } return board; };
  const rooms = () => { if (!MJ.list) { U.loadMj(); return null; } return MJ.list; };
  if (lbMode === 'game') {
    let h = myRankCard() + chipRow([['rp', 'الرتبة'], ['w', 'الكؤوس'], ['xp', 'المستوى']], lbGK, 'data-lbg');
    const b = people(); if (!b) return h + skel('row', 6);
    const list = [...b].sort((a, c) => (c[lbGK] || 0) - (a[lbGK] || 0)).slice(0, 100), mi = list.findIndex((x) => x.uid === P.uid);
    const val = (x) => (lbGK === 'rp' ? rkLine(x.rp || 0) : lbGK === 'w' ? '🏆 ' + fmt(x.w || 0) : t('مستوى {n}', { n: x.lv }));
    return h + podium(list, val, 'ppl') + `<p class="note">${mi >= 0 ? t('ترتيبك: {n} من {m}', { n: mi + 1, m: list.length }) : t('لست ضمن أول 100 بعد')} · <button class="lnk" data-lbre2>${t('تحديث')}</button></p>`;
  }
  const bs = battleState();
  let h = `<div class="lbtabs">${[['mj', 'المجالس'], ['bt', 'التحدي ⚔️'], ['ppl', 'الأشخاص']].map(([k, n]) => `<button data-lbt="${k}" class="${lbTab === k ? 'on' : ''}">${k === 'bt' ? '<img class="ici" src="ui/ic/lb_battle.webp" alt="">' + t('التحدي') : t(n)}</button>`).join('')}</div>`;
  if (lbTab === 'ppl') {
    h += chipRow([['charm', 'الجاذبية'], ['sup', 'الداعمون']], lbPK, 'data-lbp') + perRow();
    const b = people(); if (!b) return h + skel('row', 6);
    const k = PER_KEY[lbPK][lbPer], all = [...b].filter((x) => (x[k] || 0) > 0 || x.uid === P.uid).sort((a, c) => (c[k] || 0) - (a[k] || 0)), list = all.filter((x) => (x[k] || 0) > 0).slice(0, 100), mi = all.findIndex((x) => x.uid === P.uid);
    const val = (x) => (lbPK === 'charm' ? '💖 ' : '🎁 ') + fmt(x[k] || 0);
    h += meRow(mi >= 0 && (all[mi][k] || 0) > 0 ? mi + 1 : 0, val(all[mi] || {})) + (list.length ? podium(list, val, 'ppl') : `<p class="mi-none">${t('لا أحد بعد في هذه الفترة')}</p>`) + `<p class="note"><button class="lnk" data-lbre2>${t('تحديث')}</button></p>`;
  }
  if (lbTab === 'mj') {
    h += chipRow([['g', 'الدعم'], ['tap', 'القلوب']], lbMK, 'data-lbm') + (lbMK === 'g' ? perRow() : '');
    const l = rooms(); if (!l) return h + skel('row', 6);
    const k = lbMK === 'g' ? PER_KEY.g[lbPer] : 'tap', all = [...l].sort((a, c) => (c[k] || 0) - (a[k] || 0)), list = all.filter((x) => (x[k] || 0) > 0).slice(0, 100);
    h += myRoomRow(all, k) + (list.length ? podium(list, (x) => (lbMK === 'g' ? '🏆 ' : '❤ ') + fmt(x[k] || 0) + ' ' + lvTag(x.g || 0), 'mj') : `<p class="mi-none">${t('لا أحد بعد في هذه الفترة')}</p>`) + `<p class="note"><button class="lnk" data-lbre2>${t('تحديث')}</button></p>`;
  }
  if (lbTab === 'bt') {
    const mine = P.mjSt && P.mjSt.bk === bs.key ? P.mjSt.bp || 0 : 0, sup = P.bsk === bs.key ? P.bsv || 0 : 0, nx = nextTier(sup, PLAYER_DIV);
    h += `<div class="btban ${bs.on ? 'on' : ''}"><b>⚔️ ${t('تحدي المجالس')}</b><small>${bs.on ? t('جارٍ الآن · متبقٍ {x}', { x: leftText(bs.ends - Date.now()) }) : t('التحدي القادم بعد {x}', { x: leftText(bs.next - Date.now()) })}</small><p>${t('أول 7 أيام من كل شهر.. تبدأ كل المجالس من الصفر، ويحدد الدعم رتبة المجلس. أول 3 يحصلون على كأس.')}</p>
      ${bs.on ? `<div class="btme"><span>${t('رتبتك كداعم')}: ${tierBadge(sup, PLAYER_DIV) || `<span class="tierb none">${t('بدون رتبة')}</span>`} <b>${fmt(sup)}</b></span>${nx ? `<small>${t('متبقٍ لك {n} للوصول إلى {t}', { n: fmt(Math.ceil(nx.min / PLAYER_DIV - sup)), t: t(nx.n) })}</small>` : ''}${P.mjName ? `<span>${t('مجلسك')}: ${tierBadge(mine) || `<span class="tierb none">${t('بدون رتبة')}</span>`} <b>${fmt(mine)}</b></span>` : ''}</div>` : ''}</div>
      <div class="tiers">${TIERS.map((x) => `<span class="tierb t-${x.id}" style="--tg:${x.g}">${t(x.n)}<small>${fmt(x.min)}</small></span>`).join('')}</div>`;
    h += chipRow([['mj', 'المجالس'], ['sup', 'الداعمون'], ['last', 'التحدي السابق']], lbBK, 'data-lbb');
    if (lbBK === 'sup') {
      const b = people(); if (!b) return h + skel('row', 6);
      const list = b.filter((x) => x.bs > 0).sort((a, c) => c.bs - a.bs).slice(0, 100);
      h += list.length ? podium(list, (x) => `${tierBadge(x.bs, PLAYER_DIV, true)} 🎁 ${fmt(x.bs)}`, 'ppl') : empty({ icon: '⚔️', title: bs.on ? t('لم يدعم أحد في هذا التحدي بعد') : t('التحدي غير جارٍ الآن') });
    } else {
      const l = rooms(); if (!l) return h + skel('row', 6);
      const k = lbBK === 'last' ? 'pp' : 'bp', list = l.filter((x) => x[k] > 0).sort((a, c) => c[k] - a[k]).slice(0, 100);
      h += list.length ? podium(list, (x) => `${tierBadge(x[k], 1, true)} ⚔️ ${fmt(x[k])}`, 'mj') : empty({ icon: '⚔️', title: lbBK === 'last' ? t('لا توجد نتيجة للتحدي السابق') : bs.on ? t('لم يدعم أحد في هذا التحدي بعد') : t('التحدي غير جارٍ الآن') });
    }
  }
  return h;
}
async function loadBoard() { if (boardBusy) return; boardBusy = true; board = await fetchBoard(); boardAt = Date.now(); boardBusy = false; if ((page === 'fr' || page === 'lb') && !roomShown()) render(); }
// invitations, requests and accepted requests show up wherever you are
SOC.ui = {
  change: () => { if (page === 'fr' && !roomShown() && !$('#modal').classList.contains('on')) render(); },
  presence: () => { if (page === 'fr' && frTab === 'list' && !roomShown() && !$('#modal').classList.contains('on')) render(); },
  request: (w) => { if (!P.notif.fr) { if (!roomShown()) render(); return; } sound('join'); toast(t('{n} يريد أن يكون صديقك', { n: w.name })); if (!roomShown()) render(); },
  accepted: (w) => { if (!P.notif.fr) return; sound('coin'); toast(t('قبل {n} طلب الصداقة ✓', { n: w.name })); },
  dm: (who, m) => {
    if (page === 'fr' && frTab === 'dm' && dmWith === who.uid && !roomShown()) { dmRead(who.uid); render(); return; }
    if (P.notif.msg) { sound('msg'); toast(m.k === 'cd' ? t('{n} أهداك بطاقة!', { n: who.name }) : m.k === 'mj' ? t('{n} يدعوك إلى مجلس {r}', { n: who.name, r: m.rn || '' }) : `${who.name}: ${m.x.slice(0, 60)}`); }
    if (!roomShown() && !$('#modal').classList.contains('on')) render();
  },
  invite: (iv) => {
    sound('join');
    if (roomShown() && (RM.st === 'lobby' || RM.st === 'game')) { toast(t('{n} يدعوك إلى الغرفة {c}', { n: iv.name, c: iv.code })); return; }
    const c = modal(`<div class="invm">${avHtml(iv, 72)}<h2>${t('{n} يدعوك للعب!', { n: esc(iv.name) })}</h2><p>${t('الغرفة {c}', { c: iv.code })}</p>
      <div class="row2"><button class="btn-gold" data-ij>${t('ادخل')}</button><button class="btn-ghost" data-mclose>${t('لاحقاً')}</button></div></div>`);
    on($('[data-mclose]', c), 'click', closeModal);
    on($('[data-ij]', c), 'click', () => { closeModal(); audio(); joinRoom(me(), iv.code); render(); });
  },
};

const reg = { photo: null };
function regForm(lbl = '') {
  const maxD = new Date(Date.now() - 5 * 365.25 * 864e5).toISOString().slice(0, 10);
  return `<div class="regf"><div class="rg-ph"><span data-rgav>${avHtml({ photo: reg.photo ?? P.photo, sex: P.sex }, 84)}</span><button class="btn-ghost sm" data-rgph>${I.cam}${t('أضف صورتك')}</button>${(reg.photo ?? P.photo) ? `<button class="lnk" data-rgdel>${t('أزل الصورة')}</button>` : ''}</div>
    ${lbl}<input maxlength="16" placeholder="${t('اكتب اسمك')}" data-wn value="${esc(P.name)}">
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
  if (!k.sx) { toast(t('اختر ذكر أو أنثى')); return false; }
  const a = ageOf(k.bd); if (!k.bd || a < 5 || a > 100) { toast(t('اكتب تاريخ ميلادك بشكل صحيح')); return false; }
  P.name = n.slice(0, 16); P.sex = k.sx; P.birth = k.bd; if (reg.photo !== null) P.photo = reg.photo; reg.photo = null; save(); publishMe(); return true;
}
const COUNTRIES = [['🇪🇬', 'مصر'], ['🇸🇦', 'السعودية'], ['🇦🇪', 'الإمارات'], ['🇰🇼', 'الكويت'], ['🇶🇦', 'قطر'], ['🇧🇭', 'البحرين'], ['🇴🇲', 'عُمان'], ['🇯🇴', 'الأردن'], ['🇵🇸', 'فلسطين'], ['🇱🇧', 'لبنان'], ['🇸🇾', 'سوريا'], ['🇮🇶', 'العراق'], ['🇾🇪', 'اليمن'],
  ['🇸🇩', 'السودان'], ['🇱🇾', 'ليبيا'], ['🇹🇳', 'تونس'], ['🇩🇿', 'الجزائر'], ['🇲🇦', 'المغرب'], ['🇲🇷', 'موريتانيا'], ['🇸🇴', 'الصومال'], ['🇹🇷', 'تركيا'], ['🇮🇹', 'إيطاليا'], ['🇩🇪', 'ألمانيا'], ['🇫🇷', 'فرنسا'], ['🇬🇧', 'بريطانيا'], ['🇪🇸', 'إسبانيا'], ['🇳🇱', 'هولندا'], ['🇸🇪', 'السويد'], ['🇺🇸', 'الولايات المتحدة'], ['🇨🇦', 'كندا'], ['🇦🇺', 'أستراليا'], ['🇵🇰', 'باكستان'], ['🇮🇳', 'الهند'], ['🌍', 'أخرى']];
const NAME_DAY = 3;
const nameLeft = () => { const d = dayK(); if (!P.nmc || P.nmc.d !== d) P.nmc = { d, n: 0 }; return NAME_DAY - P.nmc.n; };
function editProfile(first) {
  reg.photo = null;
  const extra = first ? '' : `<p class="rg-lbl">${t('اسم المستخدم')} <em>(${t('{n}/{m} مرات في اليوم', { n: NAME_DAY - nameLeft(), m: NAME_DAY })})</em></p>`;
  const more = first ? '' : `<label class="rg-f"><span>${t('البلد')}</span><select data-rgfl><option value="">${t('اختر بلدك')}</option>${COUNTRIES.map(([f, n]) => `<option value="${f}" ${P.flag === f ? 'selected' : ''}>${f} ${t(n)}</option>`).join('')}</select></label>
    <label class="rg-f"><span>${t('التعريف')}</span><textarea maxlength="160" rows="3" data-rgbio placeholder="${t('اكتب نبذة قصيرة عنك…')}">${esc((P.wall && P.wall.bio) || '')}</textarea></label>`;
  const c = modal(`<div class="welcome${first ? '' : ' rg-edit'}"><h2>${first ? t('أكمل بياناتك') : t('تعديل الملف الشخصي')}</h2>${first ? `<p>${t('يظهر الجنس والعمر لأصدقائك في الغرفة (العمر فقط، وليس التاريخ)')}</p>` : ''}${regForm(extra)}${more}
    <button class="btn-gold" data-rsave>${t('حفظ')}</button>${first ? '' : `<button class="btn-ghost sm" data-mclose>${t('رجوع')}</button>`}</div>`, first ? 'sticky' : '');
  regWire(c);
  on($('[data-mclose]', c), 'click', () => { reg.photo = null; closeModal(); });
  on($('[data-rsave]', c), 'click', () => {
    if (!first) {
      const nn = $('[data-wn]', c).value.trim(); if (nn && nn !== P.name) { if (nameLeft() <= 0) { toast(t('غيّرت اسمك 3 مرات اليوم.. جرّب غداً')); return; } const bd = badText(nn); if (bd) { toast(t(BAD_MSG[bd])); return; } }
      const bio = $('[data-rgbio]', c).value; if (bio.trim() !== ((P.wall && P.wall.bio) || '')) { const er = setBio(bio); if (er) { toast(t(er)); return; } }
      P.flag = $('[data-rgfl]', c).value || '';
      if (nn && nn !== P.name) P.nmc.n++;
    }
    if (!regSave(c)) return; closeModal(); toast(t('تم الحفظ')); sound('coin'); render(); bdayCheck(); });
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
        if (!keep) { P.photo = d; save(); publishMe(); toast(t('تم تغيير الصورة')); render(); }
        done(d);
      };
      img.onerror = () => toast(t('هذه الصورة غير صالحة'));
      img.src = rd.result;
    };
    rd.readAsDataURL(f);
  };
  inp.click();
}
function bdayCheck() {
  const g = birthdayGift(); if (!g) return;
  confetti(); sound('win');
  const c = modal(`<div class="bday"><div class="cake">🎂</div><h2>${t(P.sex === 'f' ? 'كل عام وأنتِ بخير يا {n}!' : 'كل عام وأنت بخير يا {n}!', { n: esc(P.name) })}</h2><p>${t('هدية عيد ميلادك')}</p>
    <div class="row2"><b><span class="coin"></span>${g.c}</b><b><span class="gem"></span>${g.g}</b></div><button class="btn-gold" data-mclose>${t('شكراً')}</button></div>`);
  on($('[data-mclose]', c), 'click', () => { closeModal(); render(); });
}

// ------------------------------------------------ decorations shop (cards with preview, favourites, bundles)
const DKIND = { deco: DECOS, fx: EFFECTS };
function ocard(kind, it) {
  const key = kind + '|' + it.id, fav = P.fav.includes(key);
  let pv, price, has, off = '';
  if (kind === 'b') {
    has = owned('deco', it.deco) && owned('fx', it.fx);
    pv = `${fxHtml(it.fx)}${avHtml({ ...me(), vip: false, frame: "", deco: it.deco }, 64)}`;
    price = has ? `<em class="cur">${t('عندك')}</em>` : `<em><span class="gem"></span>${it.g} <s>${bundleFull(it)}</s> <i class="off">-${it.off}%</i></em>`;
  } else {
    has = owned(kind, it.id); const cur = P[kind] === it.id;
    pv = kind === 'fx' ? `${fxHtml(it.id)}${avHtml({ ...me(), vip: false, frame: "", deco: P.deco }, 56)}` : `<div class="fx fx-plain"></div>${avHtml({ ...me(), vip: false, frame: "", deco: it.id }, 64)}`;
    price = has ? (cur ? `<em class="cur">${t('مُستخدَم')}</em>` : `<em>${t('استخدم')}</em>`) : it.vip ? '<em class="vipp">VIP</em>' : it.g ? `<em><span class="gem"></span>${it.g}</em>` : `<em><span class="coin"></span>${fmt(it.c)}</em>`;
  }
  return `<div class="oc ${kind === 'b' ? 'bund' : ''}" data-oc="${key}"><div class="oc-pv">${pv}<button class="oc-fav ${fav ? 'on' : ''}" data-fav="${key}">${fav ? '♥' : '♡'}</button>${kind === 'b' ? `<i class="oc-tag">${t('حزمة')}</i>` : kind === 'fx' ? `<i class="oc-tag">${t('خلفية')}</i>` : ''}</div>
    <div class="oc-tx"><b>${t(it.name)}</b>${price}</div></div>`;
}
function decoShop() {
  const all = [...DECOS.filter((x) => x.id).map((x) => ['deco', x]), ...EFFECTS.filter((x) => x.id).map((x) => ['fx', x])];
  const favs = P.fav.map((k) => { const [kind, id] = k.split('|'); if (kind === 'b') { const b = BUNDLES.find((x) => x.id === id); return b && ['b', b]; } const it = (DKIND[kind] || []).find((x) => x.id === id); return it && [kind, it]; }).filter(Boolean);
  const sec = (title, list, sub) => list.length ? `<h3 class="sec">${title}${sub ? `<small>${sub}</small>` : ''}</h3><div class="ocs">${list.map(([k, it]) => ocard(k, it)).join('')}</div>` : '';
  const mine = `<div class="oc-me">${profileCard(me(), true)}<div class="oc-rm">${P.deco ? `<button class="btn-ghost sm" data-unw="deco">${t('أزل الزينة')}</button>` : ''}${P.fx ? `<button class="btn-ghost sm" data-unw="fx">${t('أزل الخلفية')}</button>` : ''}</div></div>`;
  return mine + sec(t('مفضلتي'), favs) + sec(t('الحزم'), BUNDLES.map((b) => ['b', b]), t('زينة + خلفية بسعر أقل')) + sec(t('جديد'), all.filter(([, x]) => x.n))
    + sec(t('الأكثر طلبًا'), all.filter(([, x]) => x.pop)) + sec(t('زينة الصورة'), all.filter(([k]) => k === 'deco'), t('تظهر حول صورتك في كل مكان'))
    + sec(t('خلفيات البروفايل'), all.filter(([k]) => k === 'fx'), t('يراها صديقك عندما يضغط على صورتك'));
}
async function ocOpen(key) {
  const [kind, id] = key.split('|');
  const it = kind === 'b' ? BUNDLES.find((x) => x.id === id) : DKIND[kind].find((x) => x.id === id); if (!it) return;
  const tryP = { ...me(), ...(kind === 'b' ? { deco: it.deco, fx: it.fx } : { [kind]: id }) };
  const has = kind === 'b' ? owned('deco', it.deco) && owned('fx', it.fx) : owned(kind, id);
  const cost = kind === 'b' ? `<span class="gem"></span>${it.g}` : it.vip ? 'VIP' : it.g ? `<span class="gem"></span>${it.g}` : `<span class="coin"></span>${fmt(it.c)}`;
  const c = modal(`<div class="ocv"><h2>${t(it.name)}</h2>${profileCard(tryP, false)}
    ${has ? `<button class="btn-gold" data-ouse>${t('استخدم')}</button>` : `<button class="btn-gold" data-obuy>${t('اشترِ')} · ${cost}</button>`}
    <button class="btn-ghost sm" data-mclose>${t('رجوع')}</button></div>`, 'pmodal');
  on($('[data-mclose]', c), 'click', closeModal);
  const use = () => { if (kind === 'b') { oneRing('deco', it.deco); P.deco = it.deco; P.fx = it.fx; } else { oneRing(kind, id); P[kind] = id; } save(); closeModal(); render(); toast(t('تم الارتداء ✓')); };
  on($('[data-ouse]', c), 'click', use);
  on($('[data-obuy]', c), 'click', (e) => {
    if (kind !== 'b' && it.vip && !isVip()) { closeModal(); shopTab = 'vip'; render(); toast(t('هذا لأعضاء VIP')); return; }
    buyFlow(e.currentTarget, t(it.name), it.g ? t('{n} جوهرة', { n: it.g }) : t('{n} عملة', { n: it.c }), () => (kind === 'b' ? buyBundle(it) : buy(kind, it)), use);
  });
}
// ------------------------------------------------ the game screen before a match: two lines on how to play, your record, one start button
const RES = { win: ['ف', 'w'], lose: ['خ', 'l'], draw: ['ت', 'd'] };
const mhRow = (m) => { const g = GAMES.find((x) => x.id === m.g); return `<div class="mhr r-${RES[m.r][1]}"><i>${t(RES[m.r][0])}</i><span><b>${g ? t(g.name) : ''}</b><small>${t('ضد {n}', { n: esc(m.them || '?') })}${m.bot ? ' 🤖' : ''} · ${ago(m.t)}</small></span>${m.sc ? `<em>${m.sc[0]} - ${m.sc[1]}</em>` : ''}</div>`; };
let gsMode = 'mm', gsN = 2;
const isNewbie = () => totals().n < ECO.NEWBIE_GAMES;
// entry tiers (economy.js): a stake is open only when it is at most 20% of your coins; new players play the beginners' tier
const stakeOk = (v) => !v || tiersFor(P.coins, isNewbie()).some((tr) => tr.stakes.some((x) => x.v === v && x.ok));
function stakeHtml(n = gsN) {
  if (!stakeOk(P.stake || 0)) P.stake = 0;
  const nb = isNewbie(), sg = suggestStake(P.coins, nb), tiers = tiersFor(P.coins, nb), cur = P.stake || 0;
  return `<div class="stk"><b>${t('على كم عملة تلعب المباراة؟')}</b>
    <button data-stk="0" class="stk-free ${cur === 0 ? 'on' : ''}">${t('مجاناً')}</button>
    ${tiers.map((tr) => `<div class="stk-t${tr.open ? '' : ' shut'}"><i>${t(tr.n)}</i><div class="stk-r">${tr.stakes.map((x) => `<button data-stk="${x.v}" class="${cur === x.v ? 'on' : ''}${sg.v === x.v ? ' sug' : ''}"${x.ok ? '' : ' disabled'}><span class="coin"></span>${fmt(x.v)}${sg.v === x.v ? `<em>${t('الأنسب')}</em>` : ''}</button>`).join('')}</div></div>`).join('')}
    <p class="stk-info" data-stkinfo>${stakeInfo(cur, n)}</p>
    <small>${nb ? t('حماية البداية: أول {n} مباريات في شريحة المبتدئين فقط', { n: ECO.NEWBIE_GAMES }) + ' · ' : ''}${t('الحد الآمن: {v} عملة (20% من رصيدك)', { v: fmt(safeMax(P.coins)) })}</small></div>`;
}
const stakeInfo = (v, n) => (v ? t('الشريحة: {t} · الـ Pool المتوقع: {p} عملة', { t: t(tierOfStake(v).n), p: fmt(v * (n || 2)) }) : t('مباراة ودية بلا رهان'));
Object.defineProperty(RM, 'cap', { get: () => safeMax(P.coins) }); // nobody is pulled into a stake above 20% of their coins
// ask the stake before any match, whatever button started it
const roomSizeSeg = () => `<div class="seg2 gsh-n rsz"><button data-rsz="2" class="${RM.n !== 4 ? 'on' : ''}">${t('لاعبان')}</button><button data-rsz="4" class="${RM.n === 4 ? 'on' : ''}">${t('4 لاعبين')}</button></div>`;
const sizeSeg = () => `<div class="seg2 gsh-n"><button data-gsn="2" class="${gsN === 2 ? 'on' : ''}">${t('لاعبان')}</button><button data-gsn="4" class="${gsN === 4 ? 'on' : ''}">${t('4 لاعبين')}</button></div>`;
function stakeThen(go, withN) {
  const c = modal(`<div class="stkbox">${withN ? sizeSeg() : ''}${stakeHtml()}<button class="btn-gold" data-stgo>${t('ابدأ')}</button><button class="btn-ghost sm" data-mclose>${t('رجوع')}</button></div>`, 'small');
  on(c, 'click', (e) => {
    if (e.target.closest('[data-mclose]')) { closeModal(); return; }
    const sk = e.target.closest('[data-stk]'); if (sk && !sk.disabled) { P.stake = +sk.dataset.stk; save(); $$('[data-stk]', c).forEach((b) => b.classList.toggle('on', b === sk)); const si = $('[data-stkinfo]', c); if (si) si.textContent = stakeInfo(P.stake, gsN); sound('tap'); return; }
    const gn = e.target.closest('[data-gsn]'); if (gn) { gsN = +gn.dataset.gsn; $$('[data-gsn]', c).forEach((b) => b.classList.toggle('on', b === gn)); sound('tap'); return; }
    if (e.target.closest('[data-stgo]')) { closeModal(); setStake(Math.min(P.stake || 0, P.coins)); if (withN) { setSize(gsN); MM.n = gsN; } go(); }
  });
}
function gameSheet(gid) {
  const g = GAMES.find((x) => x.id === gid); if (!g) return; if (g.only4) gsN = 4;
  const st = P.stats[gid] || { w: 0, l: 0, d: 0 }, mh = P.mh.filter((m) => m.g === gid).slice(0, 5);
  const modes = [['mm', I.duo, 'عبر الإنترنت'], ['bot', I.bot, 'تدرّب'], ['host', I.door, 'مع صديق']];
  const c = modal(`<div class="gsh" style="--gc:${g.color}"><div class="gsh-top"><span class="gic">${art(g.id)}</span><h2>${t(g.name)}</h2></div>
    <p class="gsh-how">${t(g.desc)}</p>
    <div class="stats3"><div><b>${st.w || 0}</b><small>${t('فوز')}</small></div><div><b>${st.l || 0}</b><small>${t('خسارة')}</small></div><div><b>${st.d || 0}</b><small>${t('تعادل')}</small></div></div>
    ${mh.length ? `<div class="mh">${mh.map(mhRow).join('')}</div>` : `<p class="note">${t('لم تلعبها بعد.. ستُسجل أول مباراة هنا')}</p>`}
    ${g.only4 ? `<p class="note">${t('هذه اللعبة لـ 4 لاعبين دائماً.. المقاعد الفارغة يلعبها الحاسوب')}</p>` : sizeSeg()}
    ${stakeHtml()}<div class="seg2 gsh-m">${modes.map(([k, ic, n]) => `<button data-gsm="${k}" class="${gsMode === k ? 'on' : ''}">${ic}${t(n)}</button>`).join('')}</div>
    <button class="btn-gold" data-gsgo>${t('ابدأ')}</button><button class="btn-ghost sm" data-mclose>${t('رجوع')}</button></div>`, 'pmodal');
  on($('[data-mclose]', c), 'click', closeModal);
  on(c, 'click', (e) => { const sk = e.target.closest('[data-stk]'); if (sk && !sk.disabled) { P.stake = +sk.dataset.stk; save(); $$('[data-stk]', c).forEach((b) => b.classList.toggle('on', b === sk)); const si = $('[data-stkinfo]', c); if (si) si.textContent = stakeInfo(P.stake, gsN); sound('tap'); return; } const gn = e.target.closest('[data-gsn]'); if (gn) { gsN = +gn.dataset.gsn; $$('[data-gsn]', c).forEach((b) => b.classList.toggle('on', b === gn)); sound('tap'); return; } const m = e.target.closest('[data-gsm]'); if (!m) return; gsMode = m.dataset.gsm; $$('[data-gsm]', c).forEach((b) => b.classList.toggle('on', b === m)); });
  on($('[data-gsgo]', c), 'click', (e) => {
    const b = e.currentTarget; if (b.disabled) return; b.disabled = true; // one tap = one match
    if (roomShown() || searching()) { closeModal(); toast(t('أنت في مباراة الآن.. أنهِها أولاً')); return; }
    closeModal(); audio(); setStake(Math.min(P.stake || 0, P.coins));
    setSize(gsN); MM.n = gsN;
    if (gsMode === 'mm') { findMatch(me(), gid, mmUi); mmUi('tick'); } else if (gsMode === 'bot') { BOT.easy = easyOdds(); botRoom(me(), gid); render(); } else { pendingGame = gid; hostRoom(me()); render(); }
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
  if (tg.closest('[data-league]')) { sound('tap'); leagueModal(); return; }
  if (tg.closest('[data-ver]')) { clearTimeout(verT); verT = setTimeout(() => { verTaps = 0; }, 1500); if (++verTaps >= 7) { verTaps = 0; setTestAds(!testAds()); toast(testAds() ? t('تم تفعيل إعلانات التجربة على هذا الهاتف') : t('عادت الإعلانات الحقيقية')); render(); } return; }
  if (tg.closest('[data-daily]') || tg.closest('[data-ci]')) { sound('tap'); checkinModal(); return; }
  const gi = tg.closest('[data-ginfo]'); if (gi) { sound('tap'); gameSheet(gi.dataset.ginfo); return; }
  if ((tg.closest('[data-host]') || tg.closest('[data-mm]') || tg.closest('[data-bot]')) && (roomShown() || searching())) { toast(t('أنت في مباراة الآن.. أنهِها أولاً')); return; }
  const host = tg.closest('[data-host]'); if (host && !roomShown()) { audio(); const hg = host.dataset.host || ''; const go = () => { pendingGame = hg; hostRoom(me()); render(); }; if (hg) stakeThen(go, true); else { setStake(null); setSize(gsN); go(); } return; }
  const mmb = tg.closest('[data-mm]'); if (mmb && GAMES.some((g) => g.id === mmb.dataset.mm)) { audio(); const gid = mmb.dataset.mm; stakeThen(() => { findMatch(me(), gid, mmUi); mmUi('tick'); }, true); return; }
  const bot = tg.closest('[data-bot]'); if (bot) { audio(); const gid = bot.dataset.bot; stakeThen(() => { botRoom(me(), gid); render(); }, true); return; }
  if (tg.closest('[data-ad]')) { if (await watchAd()) { P.coins += AD_COINS; save(); sound('coin'); rewardFx(AD_COINS, 0); render(); } return; }
  const glb2 = tg.closest('[data-golb]'); if (glb2) { if (glb2.dataset.golb === 'mj') { lbMode = 'mj'; lbTab = 'mj'; } else lbMode = 'game'; if (Date.now() - boardAt > 60000) board = null; go('lb'); return; }
  const lpr = tg.closest('[data-lbper]'); if (lpr) { lbPer = lpr.dataset.lbper; sound('tap'); render(); return; }
  const lbt = tg.closest('[data-lbt]'); if (lbt) { lbTab = lbt.dataset.lbt; sound('tap'); render(); return; }
  const lbg = tg.closest('[data-lbg]'); if (lbg) { lbGK = lbg.dataset.lbg; sound('tap'); render(); return; }
  const lbp = tg.closest('[data-lbp]'); if (lbp) { lbPK = lbp.dataset.lbp; sound('tap'); render(); return; }
  const lbm = tg.closest('[data-lbm]'); if (lbm) { lbMK = lbm.dataset.lbm; sound('tap'); render(); return; }
  const lbb = tg.closest('[data-lbb]'); if (lbb) { lbBK = lbb.dataset.lbb; sound('tap'); render(); return; }
  if (tg.closest('[data-lbre2]')) { board = null; MJ.list = null; render(); return; }
  const cpi = tg.closest('[data-cpid]'); if (cpi) { copyId(cpi.dataset.cpid); return; }
  const ftb = tg.closest('[data-ftb]'); if (ftb && ftb.dataset.ftb === 'lb') { lbMode = 'game'; go('lb'); return; } if (ftb) { frTab = ftb.dataset.ftb; if (frTab === 'lb' && Date.now() - boardAt > 60000) board = null; sound('tap'); render(); return; }
  const lbk = tg.closest('[data-lbk]'); if (lbk) { lbKind = lbk.dataset.lbk; render(); return; }
  if (tg.closest('[data-lbre]')) { board = null; render(); return; }
  const dmo = tg.closest('[data-dmo]'); if (dmo) { dmWith = dmo.dataset.dmo; frTab = 'dm'; if (page !== 'fr') go('fr'); else render(); return; }
  const dmj = tg.closest('[data-dmj]'); if (dmj) { if (/^\d{6,12}$/.test(dmj.dataset.dmj)) { sound('tap'); mjOpen(dmj.dataset.dmj); } return; }
  const uf = tg.closest('[data-unf]'); if (uf) { const f = P.friends.find((x) => x.uid === uf.dataset.unf); if (f && await ask(t('هل تزيل {n} من أصدقائك؟', { n: f.name }), t('أزله'))) { removeFriend(f.uid); toast(t('تم إلغاء الصداقة')); render(); } return; }
  const fi = tg.closest('[data-finv]'); if (fi) { const f = P.friends.find((x) => x.uid === fi.dataset.finv); if (f) inviteFriend(f); return; }
  const ra = tg.closest('[data-racc]'); if (ra) { acceptFriend(ra.dataset.racc); sound('coin'); toast(t('أصبحتما صديقين ✓')); render(); return; }
  const rd = tg.closest('[data-rdec]'); if (rd) { declineFriend(rd.dataset.rdec); render(); return; }
  const ub = tg.closest('[data-unblk]'); if (ub) { unblock(ub.dataset.unblk); render(); return; }
  const fu = tg.closest('.frow[data-uid]'); if (fu && !roomShown()) { sound('tap'); openUid(fu.dataset.uid); return; }
  const mt = tg.closest('[data-metab]'); if (mt) { meTab = mt.dataset.metab; sound('tap'); render(); return; }
  const glb = tg.closest('[data-gl]'); if (glb) { glTab = glb.dataset.gl; render(); return; }
  const ac = tg.closest('[data-ach]'); if (ac) { const g = achClaim(ac.dataset.ach); if (g) { sound('win'); rewardFx(0, g, t('إنجاز')); render(); } return; }
  if (tg.closest('[data-blk]')) frTab = 'list';
  const fv = tg.closest('[data-fav]'); if (fv) { const on1 = toggleFav(fv.dataset.fav); sound('tap'); toast(on1 ? t('أُضيفت إلى المفضلة') : t('أُزيلت من المفضلة')); render(); return; }
  const oc = tg.closest('[data-oc]'); if (oc) { sound('tap'); ocOpen(oc.dataset.oc); return; }
  const unw = tg.closest('[data-unw]'); if (unw) { P[unw.dataset.unw] = ''; save(); render(); return; }
  if (tg.closest('[data-edit]')) { editProfile(false); return; }
  if (tg.closest('[data-fsmj]')) { sound('tap'); welcomeMajlis(); return; }
  if (tg.closest('[data-fsxo]')) { sound('tap'); quickWin(); return; }
  if (tg.closest('[data-fsgo]')) { fsClaim(); return; }
  if (tg.closest('[data-fsvt]')) { sound('tap'); voiceTest(); return; }
  const nbb = tg.closest('[data-nbt]'); if (nbb) { const r = newbieClaim(nbb.dataset.nbt); if (r) { sound('coin'); rewardFx(r.c, r.g, t('مهام البداية')); render(); } return; }
  if (tg.closest('[data-photo]')) { pickPhoto(() => {}); return; }
  const tab = tg.closest('[data-stab]'); if (tab) { setShop(tab.dataset.stab); sound('tap'); render(); return; }
  if (page === 'shop' && !roomShown() && storeClick(tg)) return;
  if (evClick(tg)) return;
  const it = tg.closest('[data-item]');
  if (it) {
    const [kind, id] = it.dataset.item.split('|'), list = { av: AVATARS, frame: FRAMES, theme: THEMES, dice: DICE, bubble: BUBBLES, ent: ENTRIES }[kind], item = list.find((x) => x.id === id);
    if (!owned(kind, id)) {
      if (item.vip && !isVip()) { shopTab = 'vip'; render(); toast(t('هذا لأعضاء VIP')); return; }
      const cost = item.g ? t('{n} جوهرة', { n: item.g }) : item.c ? t('{n} عملة', { n: item.c }) : '';
      if (cost) { if (!(await buyFlow(it, t(item.name || id), cost, () => buy(kind, item)))) return; }
      else { const err = buy(kind, item); if (err) { toast(t(err)); return; } }
    }
    oneRing(kind, id); if (kind === 'av') P.av = id; else if (kind === 'frame') P.frame = id; else if (kind === 'theme') { P.theme = id; applyTheme(); } else P[kind] = id;
    save(); render(); return;
  }
  const cp = tg.closest('[data-cpack]'); if (cp) { const p = COIN_PACKS[+cp.dataset.cpack]; if (!(await ask(t('هل تستبدل {g} جوهرة بـ {c} عملة؟', { g: p.g, c: p.c }), t('استبدل')))) return; const err = coinPack(p); if (err) toast(t(err)); else { sound('coin'); rewardFx(p.c, 0); render(); } return; }
  if (tg.closest('[data-gpack]') || tg.closest('[data-vip]')) { toast(t('سيُفعّل الدفع بعد نزول التطبيق على جوجل بلاي')); return; }
  const vb = tg.closest('[data-vbuy]'); if (vb) { const v = VIP_TIERS.find((x) => x.id === +vb.dataset.vbuy); if (!(await ask(t('هل تشترك في VIP {n} لمدة 30 يوماً مقابل {g} جوهرة؟', { n: t(v.n), g: fmt(v.g) }), t('اشترك')))) return; const er = buyVip(v.id); if (er) { sound('error'); toast(t(er)); return; } sound('win'); confetti(); toast(t('مبارك! أنت الآن VIP {n}', { n: t(v.n) })); topbar(); render(); return; }
  if (tg.closest('[data-vtrial]')) { if (vipTrial()) { sound('win'); confetti(); toast(t('مبارك! أنت VIP لمدة يوم')); render(); } return; }
});
on(document, 'submit', (e) => {
  const f = e.target;
  if (storeSubmit(f)) { e.preventDefault(); return; }
  if (f.matches('[data-srch]')) { e.preventDefault(); const u = $('[data-sid]', f).value.replace(/\D/g, ''); if (u.length < 6) { toast(t('الـ ID أرقام فقط (8 أرقام)')); return; } if (u === P.uid || u === P.vid) { toast(t('هذا هو الـ ID الخاص بك 😄')); return; } openUid(u, true); return; }
  if (f.matches('[data-join]')) { e.preventDefault(); const c = $('[data-code]', f).value.replace(/\D/g, ''); if (c.length !== 4) { toast(t('الرمز 4 أرقام')); return; } audio(); joinRoom(me(), c); render(); }
  if (f.matches('[data-name]')) { e.preventDefault(); const n = $('[data-nm]', f).value.trim(); if (!n) return; P.name = n.slice(0, 16); save(); toast(t('تم الحفظ')); render(); }
});
on(document, 'input', (e) => { if (e.target.matches && e.target.matches('[data-mjsq]')) mjFilter(e.target.value); });
on(document, 'change', (e) => {
  if (storeChange(e.target)) return;
  if (e.target.matches('[data-priv]')) { P.priv[e.target.dataset.priv] = e.target.checked ? 1 : 0; save(); publishMe(); return; }
  if (e.target.matches('[data-ntf]')) { P.notif[e.target.dataset.ntf] = e.target.checked ? 1 : 0; save(); render(); return; }
  if (e.target.matches('[data-pref]')) { const k = e.target.dataset.pref; if (k === 'vib') P.noVib = e.target.checked ? 0 : 1; if (k === 'gask') P.giftNoAsk = e.target.checked ? 0 : 1; save(); return; }
  if (e.target.matches('[data-snd]')) { AudioManager.setMuted(!e.target.checked); render(); }
  if (e.target.matches('[data-vol]')) volume(+e.target.value);
  if (e.target.matches('[data-mvol]')) AudioManager.setMasterVolume(+e.target.value);
  if (e.target.matches('[data-svol]')) { AudioManager.setSfxVolume(+e.target.value); sound('coin'); }
});

// ------------------------------------------------ the room screen
let pendingGame = '', statusTxt = '', unread = 0, chatOpen = false;
const roomShown = () => RM.bot || RM.st !== 'idle' || !!RM.code || !!statusTxt;
const G = () => GAMES.find((g) => g.id === RM.gameId);
const seatPr = (i) => RM.seats[i] || RM.them;
const ctx = {
  get me() { return meIdx(); },
  state: () => RM.gs,
  act: (a) => act(a),
  err: (el, m) => { const x = el.querySelector('[data-err]'); if (x) { x.textContent = m || ''; if (m) { sound('bad'); ctx.pop(x); } } },
  pop: (el) => { if (!el) return; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); },
  sound,
  toast,
  them: () => RM.them.name,
  name: (i) => (i === meIdx() ? t('أنت') : seatPr(i).name),
  domSkin: () => P.dom || '',
  skin: (who) => (who === meIdx() ? P.dice : (RM.seats[who] || {}).dice) || '',
  tok: (who) => (who === meIdx() ? P.tok : (RM.seats[who] || {}).tok) || '',
  av: (i, size) => avatar(i === meIdx() ? P : seatPr(i) || {}, size),
  bubble: (who, text) => { const lb = document.querySelector(`.lpl[data-who="${who}"] .lbub`); if (lb) { lb.textContent = text; lb.classList.remove('on'); void lb.offsetWidth; lb.classList.add('on'); return; } bubble(sideOf(who), text); },
  newEv: (s) => { if (!s.ev) return false; const k = s.gid + ':' + s.ev.id; if (ctx._ev === k) return false; ctx._ev = k; return true; },
};
function bubble(side, text) {
  const seat = $(`#room .seat[data-s="${side}"] .bub`); if (!seat) return;
  seat.className = 'bub bb-' + ((side === 0 ? P.bubble : seatPr(rSeat(side)).bubble) || 'x');
  seat.textContent = text; seat.classList.remove('on'); void seat.offsetWidth; seat.classList.add('on');
}
function roomShell() {
  const r = $('#room');
  r.innerHTML = `<div class="rbg" data-rbg></div><div class="rhang" data-rhang></div><div class="rtop"><button class="ic" data-rback>${I.back}</button><button class="code" data-copy><small>${t('رمز الغرفة')}</small><b data-rc></b></button>
      <span class="net" data-net><i></i><i></i><i></i><i></i><small></small></span><button class="ic" data-music>${I.music}</button></div>
    <div class="seats" data-seats><div class="seat" data-s="0"></div><div class="vs" data-vs>VS</div><div class="seat" data-s="1"></div><div class="seat" data-s="2"></div><div class="seat" data-s="3"></div></div>
    <div class="stage"><div class="rstat" data-rs></div><div class="gview" data-gv></div><div class="lobby" data-lobby></div></div>
    <div class="rbar"><button class="ic" data-mic>${I.micOff}</button><button class="ic" data-spk>${I.spk}</button><button class="ic chat-b" data-chat>${I.chat}<i data-unread></i></button><button class="ic" data-emo>${I.smile}</button><button class="ic gift-b" data-gifts>${I.gift}</button></div>
    <div class="drawer" data-drawer><div class="dhead"><b>${t('الدردشة')}</b><button class="ic" data-dclose>${I.close}</button></div><div class="log" data-log></div>
      <div class="quick">${QUICK().map((q) => `<button data-qk>${esc(q)}</button>`).join('')}</div>
      <form class="cin" data-cform><input maxlength="140" placeholder="${t('اكتب رسالة…')}" data-cin><button class="btn-gold sm">${t('أرسل')}</button></form></div>
    <div class="emos" data-emos>${shHead('😀')}${EMOJI.map((e) => `<button data-e>${e}</button>`).join('')}<i class="sep"></i>${myStickers().map((e) => `<button data-e class="stk">${e}</button>`).join('')}</div>
    <div class="msheet" data-msheet>${shHead('🎵 ' + t('موسيقى للغرفة'))}<small>${t('سيسمعها كل من في الغرفة')}</small>${TUNES.map((x) => `<button data-tune="${x.id}">${I.music}${esc(t(x.name))}</button>`).join('')}
      <form class="ytf" data-ytf><input dir="ltr" placeholder="${t('ضع رابط يوتيوب')}" data-ytu><button class="btn-gold sm">${t('شغّل')}</button></form>
      <label class="btn-ghost">${I.song}${t('أغنية من هاتفك')}<input type="file" accept="audio/*" hidden data-song></label><button class="btn-ghost danger" data-mstop>${I.stop}${t('أوقف الموسيقى')}</button></div>
    <div class="gsheet" data-gsheet>${shHead('🎁 ' + t('أرسل هدية'))}<div class="gwal"><span data-gwal>${wallet()}</span></div>${qtyHtml()}<small>${t('الهدية تزيد جاذبية صديقك، ويذهب إليه نصف ثمنها')}</small>${giftTabs()}<div class="glist" data-tab="${gTab}" data-empty="${t('الحقيبة فارغة.. اشترِ هدايا من المتجر')}" data-glist>${giftBtns('gift')}</div></div>
    <div class="floats" data-floats></div><div class="gfx" data-gfx></div>`;
  r.dataset.built = '1';
}
function seatHtml(p, side, score, micOn) {
  return `<span class="sav">${avHtml(p, 40)}${score !== '' && score != null ? `<span class="score">${score}</span>` : ''}${micOn ? '<i class="smic">🎙</i>' : ''}</span><b>${esc(p.name)}${p.bday ? ' 🎂' : ''}</b><span class="bub"></span>`;
}
let shownGid = '', resultFor = '', tResult = 0;
function renderRoom() {
  miniSync();
  $('#app').classList.add('hidden'); $('#mj').classList.add('hidden');
  const r = $('#room'); r.classList.remove('hidden'); if (!r.dataset.built) roomShell();
  const mi = meIdx(), s = RM.gs, sc = s && s.sc ? s.sc : [0, 0], has2 = RM.bot || RM.st === 'lobby' || RM.st === 'game';
  $('[data-rc]', r).textContent = RM.mm ? t('عبر الإنترنت') : RM.bot ? t('تمرين') : RM.code || '…';
  const rbg = $('[data-rbg]', r); if (rbg.dataset.k !== P.bg + '|' + P.hang) { rbg.dataset.k = P.bg + '|' + P.hang; rbg.innerHTML = P.bg ? scene(P.bg, true) : ''; $('[data-rhang]', r).innerHTML = hang(P.hang); }
  // seats (keep the speech bubbles alive)
  const fill = (side, p, score, micOn) => {
    const el = $(`.seat[data-s="${side}"]`, r), key = JSON.stringify([p, score, micOn]);
    if (el.dataset.k === key) return; const bub = el.querySelector('.bub');
    el.dataset.k = key; el.innerHTML = seatHtml(p, side, score, micOn); if (bub && bub.classList.contains('on')) el.replaceChild(bub, el.querySelector('.bub'));
  };
  const nS = s && s.sc ? Math.max(2, s.sc.length) : RM.n === 4 ? 4 : 2, wait = { name: t('بالانتظار…'), av: '⏳', frame: '' };
  $('[data-seats]', r).classList.toggle('n4', nS > 2);
  fill(0, me(), s ? sc[mi] : '', AUDIO.mic);
  for (let side = 0; side < 4; side++) $(`.seat[data-s="${side}"]`, r).dataset.tm = nS > 2 ? (side === 0 ? mi : rSeat(side)) % 2 : '';
  for (let side = 1; side < 4; side++) {
    const el = $(`.seat[data-s="${side}"]`, r); el.classList.toggle('hidden', side >= nS);
    if (side >= nS) continue;
    const seat = rSeat(side), p = RM.bot || has2 ? RM.seats[seat] : null;
    fill(side, p || wait, s && sc[seat] != null ? sc[seat] : '', !!RM.micOn[seat]);
    el.classList.toggle('empty', !p);
  }
  $('[data-mic]', r).classList.toggle('on', AUDIO.mic); $('[data-mic]', r).innerHTML = AUDIO.mic ? I.mic : I.micOff;
  $('[data-spk]', r).innerHTML = AUDIO.spk ? I.spk : I.spkOff; $('[data-spk]', r).classList.toggle('off', !AUDIO.spk);
  $('[data-music]', r).classList.toggle('on', !!AUDIO.music);
  if (AUDIO.music && AUDIO.music.k === 'yt') ytShow(AUDIO.music.id, (Date.now() - AUDIO.music.at) / 1000, () => musicStop(), !AUDIO.music.by); else ytHide();
  $$('[data-mic],[data-spk],[data-music]', r).forEach((b) => { b.disabled = RM.bot && b.dataset.mic !== undefined; });
  // status / waiting / lobby / game
  const rs = $('[data-rs]', r), lob = $('[data-lobby]', r), gv = $('[data-gv]', r);
  rs.innerHTML = statusTxt && !has2 ? `<p>${esc(statusTxt)}</p>${RM.st === 'idle' ? `<button class="btn-gold" data-rback>${t('رجوع')}</button>` : '<div class="spin"></div>'}` : '';
  if (RM.st === 'wait') {
    const pg = pendingGame && GAMES.find((g) => g.id === pendingGame);
    lob.innerHTML = `<div class="waitbox"><small>${RM.n === 4 ? t('أرسل هذا الرمز لأصحابك (حتى 3)') : t('أرسل هذا الرمز لصديقك')}</small><div class="bigcode">${RM.code}</div>${roomSizeSeg()}<button class="btn-gold" data-rinv>${I.share}${t('دعوة صديق')}</button><p>${RM.n === 4 ? t('4 لاعبين: المقاعد الفارغة يلعبها الحاسوب') : t('عند دخوله ستختاران اللعبة معاً')}</p>${RM.n === 4 && pg ? `<button class="btn-ghost" data-pick="${pg.id}" data-now>${t('ابدأ الآن مع الحاسوب')}</button>` : ''}<div class="spin"></div></div>`;
  } else if (RM.st === 'lobby') {
    const nh = RM.seats.filter((p) => p && !p.bot).length;
    if (pendingGame && RM.host && (RM.n !== 4 || nh >= 4)) { const g = pendingGame; pendingGame = ''; setTimeout(() => pickGame(g), 300); }
    const pg = pendingGame && RM.host && GAMES.find((g) => g.id === pendingGame);
    lob.innerHTML = (RM.host && !RM.bot ? roomSizeSeg() : '') + (RM.n === 4 ? `<div class="lob4"><b>${t('اللاعبون {a} من 4', { a: nh })}</b><small>${t('المقاعد الفارغة يلعبها الحاسوب')}</small>${pg ? `<button class="btn-gold" data-pick="${pg.id}" data-now>${t('ابدأ {g} الآن', { g: t(pg.name) })}</button>` : ''}${RM.host ? `<button class="btn-gold sm" data-rinv>${I.share}${t('دعوة صديق')}</button>` : ''}</div>` : '') + `<h3 class="sec">${RM.n === 4 ? t('اختاروا لعبة') : t('اختارا لعبة')}</h3><div class="pick">${GAMES.map((g) => `<button style="--gc:${g.color}" data-pick="${g.id}"><span class="gic">${art(g.id)}</span><b>${t(g.name)}</b></button>`).join('')}</div><p class="note">${RM.n === 4 ? t('يمكن لأي لاعب الاختيار.. وتبدأ اللعبة لدى الجميع') : t('يمكن لأي منكما الاختيار.. وتبدأ اللعبة لدى الاثنين')}</p>`;
  } else lob.innerHTML = '';
  if (RM.st === 'game' && s && G()) {
    if (shownGid !== s.gid) { shownGid = s.gid; gv.innerHTML = '<div></div>'; gv.firstChild.className = 'g-host'; resultFor = ''; closeModal(); howStrip(G()); }
    G().view(gv.firstChild, s, ctx);
    $('[data-vs]', r).innerHTML = `<small>${t(G().name)}</small>VS`;
    if (s.st === 'over' && s.over && resultFor !== s.gid) { resultFor = s.gid; clearTimeout(tResult); tResult = setTimeout(() => result(s.gid), 1600); }
  } else { gv.innerHTML = ''; shownGid = ''; $('[data-vs]', r).textContent = 'VS'; }
  net();
}
function howStrip(g) { // the first time a game starts: a short "how to play" strip that does not block the board
  P.howSeen = P.howSeen || []; if (P.howSeen.includes(g.id)) return; P.howSeen.push(g.id); save();
  const x = document.createElement('div'); x.className = 'howto'; x.innerHTML = `<b>${t('طريقة اللعب')}</b><span>${t(g.desc)}</span>`;
  $('#room').appendChild(x); setTimeout(() => x.classList.add('out'), 4800); setTimeout(() => { if (x.parentNode) x.parentNode.removeChild(x); }, 5400);
}
function net() {
  const el = $('#room [data-net]'); if (!el) return;
  const alive = RM.bot || (NET.last && Date.now() - NET.last < 5000), rtt = NET.rtt;
  const n = RM.bot ? 4 : !alive ? 0 : rtt < 150 ? 4 : rtt < 300 ? 3 : rtt < 600 ? 2 : 1;
  $$('i', el).forEach((b, i) => b.classList.toggle('on', i < n));
  el.className = 'net q' + n;
  $('small', el).textContent = RM.bot ? '' : alive ? Math.round(rtt) + 'ms' + (p2pOn() ? '' : ' · ' + t('ريلاي')) : '';
}
// the first hello in a majlis: a small, warm reward (once)
function firstHi() { if (P.hi1) { fsStep('hi'); return; } P.hi1 = 1; P.coins += 50; save(); sound('coin'); toast(t('🎉 أول تحية لك في المجلس! +50 عملة')); fsStep('hi'); }
async function result(gid) {
  setTimeout(() => { fsStep('game'); BOT.easy = easyOdds(); }, 2500);
  const s = RM.gs; if (!s || s.gid !== gid || s.st !== 'over' || !s.over) { resultFor = ''; return; }
  const mi = meIdx(), w = s.over.w, team = Array.isArray(s.over.team) ? s.over.team : null, n = s.sc.length, gm = G();
  const shy = gm.id === 'shayeb' && Array.isArray(s.over.order), place = shy ? s.over.order.indexOf(mi) : -1;
  const res = shy ? (place === 0 ? 'win' : place === n - 1 ? 'lose' : 'draw') : w === -1 ? 'draw' : (team ? team.includes(mi) : w === mi) ? 'win' : 'lose';
  const others = [...Array(n).keys()].filter((i) => i !== mi), best = others.reduce((b, i) => (b < 0 || s.sc[i] > s.sc[b] ? i : b), -1);
  const rw = reward(gm.id, res, { sc: [s.sc[mi], s.sc[best]], them: seatPr(best).name, bot: RM.bot, prac: RM.bot && !RM.mm, priv: !RM.bot && !RM.mm });
  // the stake: 1 vs 1 and team games win or lose the stake; alone against 3 the winner takes it from each of the 3
  // الشايب: one pool of n entries, split 37.5 / 31.25 / 31.25 / 0 (paid once per match: settleShayeb keeps a key)
  if (!RM.bot) logOpponents(RM.seats.filter((p, i) => i !== mi && p && !p.bot).map((p) => p.uid), +s.stake || 0); // anti-collusion record
  const STK_OK = ECO.TIERS.flatMap((x) => x.stakes), stk0 = +s.stake || 0, stk = STK_OK.includes(stk0) ? stk0 : 0; // only a real entry of the tiers can move coins (a modified host cannot send a giant stake)
  const gk = String(s.gid || '').slice(0, 16), paid = (P.paidG = P.paidG || []).includes(gk); if (!paid && gk) { P.paidG.push(gk); P.paidG = P.paidG.slice(-200); }
  const sh = shy && stk ? settleShayeb(s.gid, place, stk, n, tierOfStake(stk).gem) : null;
  const sd = shy ? (sh ? sh.net : 0) : !stk ? 0 : res === 'win' ? stk * (team || n === 2 ? 1 : n - 1) : res === 'lose' ? -Math.min(stk, P.coins) : 0; if (sd && !shy && !paid) { P.coins += sd; save(); } publishMe();
  if (res === 'win') { sound('win'); confetti(); setTimeout(() => rewardFx(rw.c + Math.max(0, sd), 0, t('فزت!')), 300); } else sound('lose');
  const tw = n === 4 && !shy, head = shy ? (place === n - 1 ? '👴😂 ' + t('بقي الشايب معك!') : ['🥇 ', '🥈 ', '🥉 '][place] + t('المركز {n}', { n: place + 1 })) : res === 'win' ? '🏆 ' + t(tw ? 'فاز فريقك!' : 'فزت!') : res === 'draw' ? '🤝 ' + t('تعادل') : '😓 ' + t(tw ? 'خسر فريقك' : 'خسرت');
  const c = modal(`<div class="res ${res}"><h2>${head}</h2>${n > 2 ? `<div class="rsc4">${(shy ? s.over.order.slice() : [...Array(n).keys()].sort((a, b) => s.sc[b] - s.sc[a])).map((i, k) => `<span class="${i === mi ? 'me' : ''}${(team ? team.includes(i) : i === w) ? ' won' : ''}"><i>${k + 1}</i>${avHtml(i === mi ? me() : seatPr(i), 36)}<em>${esc(i === mi ? t('أنت') : seatPr(i).name)}</em><b>${shy ? (k === n - 1 ? '👴' : stk ? fmt(shayebSplit(shayebPool(stk, n), n)[k]) : ['🥇', '🥈', '🥉'][k]) : s.sc[i]}</b></span>`).join('')}</div>${shy && stk ? `<p class="shpool">${t('الـ Pool: {p} عملة · الأول 37.5% والثاني والثالث 31.25%', { p: fmt(shayebPool(stk, n)) })}${sh && sh.gems ? ` · 💎+${sh.gems}` : ''}</p>` : ''}` : `<div class="rsc"><span>${avHtml(me(), 52)}<b>${s.sc[mi]}</b></span><i>-</i><span>${avHtml(seatPr(others[0]), 52)}<b>${s.sc[others[0]]}</b></span></div>`}
    <div class="earn"><span><span class="coin"></span>+${rw.c}</span><span>+${rw.x} XP</span></div>${stk ? `<div class="stkres ${sd > 0 ? 'up' : sd < 0 ? 'dn' : ''}">${t('الرهان')}: <span class="coin"></span>${sd > 0 ? '+' : sd < 0 ? '−' : ''}${fmt(Math.abs(sd) || stk)}${sd ? '' : ' ' + t('(أُعيد إليك)')}</div>` : ''}${rw.rk ? `<div class="rkres">${emblem(rw.rk.after, 40)}<span><b>${t(rw.rk.after.tier.n)}${rw.rk.after.div ? ' ' + rw.rk.after.div : ''}</b>${starsHtml(rw.rk.after)}</span><em class="${rw.rk.d >= 0 ? 'up' : 'down'}">${rw.rk.d >= 0 ? '+' : ''}${rw.rk.d} ⭐</em></div>${rw.rk.up ? `<p class="lvup">🎖 ${t('ترقية! أصبحت {r}', { r: t(rw.rk.after.tier.n) + (rw.rk.after.div ? ' ' + rw.rk.after.div : '') })}</p>` : ''}` : ''}${rw.up ? `<p class="lvup">🎉 ${t('مستوى جديد {n}! +5 جواهر', { n: level() })}</p>` : ''}
    <button class="btn-ad" data-dbl>${isVip() ? I.crown + t('ضاعف المكافأة (VIP)') : I.play + t('شاهد إعلاناً وضاعف المكافأة')} <b>+${rw.c}</b></button>
    <div class="row2"><button class="btn-gold" data-again>${t('مباراة أخرى')}</button><button class="btn-ghost" data-out>${RM.bot ? t('الرئيسية') : n > 2 ? t('اختاروا لعبة') : t('اختارا لعبة')}</button></div></div>`, 'sticky');
  on($('[data-dbl]', c), 'click', async (e) => {
    const b = e.currentTarget; b.disabled = true;
    if (isVip() || await watchAd()) { P.coins += rw.c; save(); sound('coin'); b.textContent = '✓ ' + t('تمت المضاعفة'); } else b.disabled = false;
  });
  on($('[data-again]', c), 'click', () => { closeModal(); pickGame(gm.id); });
  on($('[data-out]', c), 'click', () => { closeModal(); if (RM.bot) { leave(); statusTxt = ''; page = 'home'; render(); } else toLobby(); });
}
async function exitRoom() {
  const sk0 = RM.st === 'game' && RM.gs && RM.gs.st !== 'over' ? +RM.gs.stake || 0 : 0, lose = ECO.TIERS.some((x) => x.stakes.includes(sk0)) ? sk0 : 0;
  if (RM.st === 'game' && RM.gs && RM.gs.st !== 'over' && !(await ask(lose ? t('لو خرجت تخسر الرهان ({n} عملة).. تخرج؟', { n: fmt(lose) }) : t('هل تخرج من المباراة؟'), t('اخرج'), t('تابع')))) return;
  if (lose) { P.coins = Math.max(0, P.coins - lose); save(); }
  musicStop(); ytHide(); clearRoomFx(); stopGiftSounds(); leave(); statusTxt = ''; pendingGame = ''; chatOpen = false; unread = 0;
  const r = $('#room'); r.innerHTML = ''; delete r.dataset.built; if (!MJ.rid) page = 'home'; render(); // a game started from inside the majlis goes back to it; a small majlis stays small
}
function addChatLine(who, x) {
  const log = $('#room [data-log]'); if (!log) return;
  const op = who > 0 ? seatPr(rSeat(who)) : null;
  const d = document.createElement('p'); d.className = who === -1 ? 'sys' : (who === 0 ? 'mine bb-' + (P.bubble || 'x') : 'theirs bb-' + (op.bubble || 'x'));
  d.innerHTML = who === -1 ? esc(x) : `<b>${esc(who === 0 ? P.name || t('أنت') : op.name)}</b>${esc(x)}`;
  log.appendChild(d); log.scrollTop = log.scrollHeight;
  if (who > 0) { bubble(who, x); sound('msg'); if (!chatOpen) { unread++; const u = $('#room [data-unread]'); if (u) u.textContent = unread; } }
}
function floatEmoji(side, e) {
  const box = $('#room [data-floats]'); if (!box) return;
  const f = document.createElement('i'); f.textContent = e; f.className = 'fl s' + side; f.style.left = (side === 0 ? 12 : side === 1 ? 62 : side === 2 ? 40 : 75) + Math.random() * (side > 1 ? 12 : 22) + '%';
  box.appendChild(f); setTimeout(() => f.remove(), 2200);
}
// room clicks
on(document, 'click', async (e) => {
  const tg = e.target, r = $('#room'); if (!r.contains(tg)) return;
  if (tg.closest('[data-rback]')) { exitRoom(); return; }
  if (tg.closest('[data-copy]') && RM.code) { try { await navigator.clipboard.writeText(RM.code); toast(t('تم نسخ الرمز')); } catch (er) { toast(t('الرمز: {c}', { c: RM.code })); } return; }
  if (tg.closest('[data-rinv]')) { sound('tap'); roomInvite(); return; }
  if (tg.closest('[data-share]')) {
    const msg = t('تعال نلعب في لَمّة! رمز الغرفة: {c}', { c: RM.code });
    try { if (navigator.share) await navigator.share({ text: msg }); else { await navigator.clipboard.writeText(msg); toast(t('تم نسخ الرسالة.. أرسلها لصديقك')); } } catch (er) { /* cancelled */ }
    return;
  }
  const rz = tg.closest('[data-rsz]'); if (rz) { sound('tap'); if (!roomSize(+rz.dataset.rsz)) toast(t('في الغرفة أكثر من لاعبين')); else gsN = +rz.dataset.rsz; return; }
  const pk = tg.closest('[data-pick]'); if (pk) { sound('tap'); const gid = pk.dataset.pick; if (RM.host || RM.bot) stakeThen(() => pickGame(gid)); else pickGame(gid); return; }
  if (tg.closest('[data-mic]')) { await mic(!AUDIO.mic); return; }
  if (tg.closest('[data-spk]')) { speaker(!AUDIO.spk); return; }
  if (tg.closest('[data-chat]')) { chatOpen = !chatOpen; $('[data-drawer]', r).classList.toggle('on', chatOpen); unread = 0; $('[data-unread]', r).textContent = ''; $('[data-emos]', r).classList.remove('on'); return; }
  if (tg.closest('[data-dclose]')) { chatOpen = false; $('[data-drawer]', r).classList.remove('on'); return; }
  if (tg.closest("[data-qk]") && limited('chat', 5, 8000)) return;
  if (tg.closest("[data-qk]")) { track('chat'); chat(tg.closest("[data-qk]").textContent); bubble(0, tg.closest("[data-qk]").textContent); return; }
  const st = tg.closest('.seat'); if (st && !st.classList.contains('empty') && !tg.closest('.bub')) { const sd = +st.dataset.s; playerCard(sd === 0 ? me() : seatPr(rSeat(sd)), sd !== 0); return; }
  if (tg.closest('[data-gifts]')) { $('[data-gsheet]', r).classList.toggle('on'); $('[data-emos]', r).classList.remove('on'); $('[data-msheet]', r).classList.remove('on'); return; }
  const gb = tg.closest('[data-gift]');
  if (gb) {
    const gf = GIFTS.find((x) => x.id === gb.dataset.gift); if (!gf || limited('gift', 6, 10000)) return;
    if (!RM.bot && !(RM.st === 'lobby' || RM.st === 'game')) { toast(t('انتظر دخول صديقك إلى الغرفة')); return; }
    const err = payGift(gf, RM.them.name, GQ); if (err) { toast(t(err)); return; }
    gift(gf.id, GQ); $('[data-gsheet]', r).classList.remove('on'); $('[data-glist]', r).innerHTML = giftBtns('gift'); const gw = $('[data-gwal]', r); if (gw) gw.innerHTML = wallet(); return;
  }
  if (tg.closest('[data-emo]')) { $('[data-emos]', r).classList.toggle('on'); $('[data-msheet]', r).classList.remove('on'); return; }
  if (tg.closest('[data-e]')) { react(tg.closest('[data-e]').textContent); $('[data-emos]', r).classList.remove('on'); return; }
  if (tg.closest('[data-music]')) { $('[data-msheet]', r).classList.toggle('on'); $('[data-emos]', r).classList.remove('on'); return; }
  const tn = tg.closest('[data-tune]'); if (tn) { tune(tn.dataset.tune); $('[data-msheet]', r).classList.remove('on'); return; }
  if (tg.closest('[data-mstop]')) { $('[data-msheet]', r).classList.remove('on'); if (AUDIO.music && AUDIO.music.by) { if (AUDIO.music.k === 'yt') { ytCloseMine(); toast(t('أُغلق عندك فقط.. من شغّله هو من يوقفه للجميع')); } else toast(t('من شغّل الموسيقى هو من يوقفها')); return; } musicStop(); return; }
});
on(document, 'submit', (e) => { if (e.target.matches('[data-dmf]')) { e.preventDefault(); const i = $('[data-dmx]', e.target), x = i.value.trim(); if (!x || !dmWith) return; { const bd = badText(x); if (bd) { toast(t(BAD_MSG[bd])); return; } } if (limited('dm', 6, 8000)) return; dmSend(dmWith, { x }); i.value = ''; render(); setTimeout(() => { const n = $('[data-dmx]'); if (n) n.focus(); }, 30); return; } if (e.target.matches('[data-mjscf]')) { e.preventDefault(); const err = scrStart(ytId($('[data-mjscu]', e.target).value)); if (err) { toast(t(err)); return; } $('#mj [data-mjms]').classList.remove('on'); render(); return; } if (e.target.matches('[data-mjytf]')) { e.preventDefault(); const err = mjYt(ytId($('[data-mjytu]', e.target).value)); if (err) { toast(t(err)); return; } $('#mj [data-mjms]').classList.remove('on'); return; }
  if (e.target.matches('[data-ytf]')) { e.preventDefault(); const id = ytId($('[data-ytu]', e.target).value); if (!id) { toast(t('هذا الرابط ليس رابط يوتيوب')); return; } ytMusic(id); $('[data-ytu]', e.target).value = ''; $('#room [data-msheet]').classList.remove('on'); return; }
  if (e.target.matches('[data-cform]')) { e.preventDefault(); const i = $('[data-cin]', e.target); { const bd = badText(i.value); if (bd) { toast(t(BAD_MSG[bd])); return; } } if (i.value.trim() && !limited('chat', 5, 8000)) { chat(i.value); bubble(0, i.value.trim()); track('chat'); } i.value = ''; } });
on(document, 'change', (e) => { if (e.target.matches('[data-mjsong]')) { const err = mjSong(e.target.files[0]); e.target.value = ''; if (err) toast(t(err)); else $('#mj [data-mjms]').classList.remove('on'); return; }
  if (e.target.matches('[data-song]')) { song(e.target.files[0]); $('#room [data-msheet]').classList.remove('on'); } });

// computer players in the empty seats of online matches look like the other players
setBotMaker((i, rm) => { if (!rm.mm) return null; const have = new Set(rm.seats.map((p) => p && p.uid)); const b = nearBot(have) || randomBot(have); return b ? { ...botCard(b), flag: b.flag, av: '' } : null; });
RM.ui = {
  forfeit: (n) => { P.coins += n; save(); sound('coin'); rewardFx(n, 0, t('انسحب منافسك.. كسبت الرهان')); },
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
    const a = $('#room .seat[data-s="0"]'); if (a) a.classList.toggle('talk', tk.me);
    for (let sd = 1; sd < 4; sd++) { const b = $(`#room .seat[data-s="${sd}"]`); if (b) b.classList.toggle('talk', tk.seats ? !!tk.seats[sd] : sd === 1 && tk.them); }
  }
}, 100);

// ------------------------------------------------ events page
let evBan = 0;
// the weekly league table: promotion zone (top 5), relegation zone (bottom 5), prizes for the top 10
function leagueModal() {
  const st = lgState(), L = LEAGUES[st.t], rows = lgTable(), me2 = rows.find((x) => x.me);
  const left = Math.max(0, weekEnds() - Date.now()), d = Math.floor(left / 864e5), h = Math.floor((left % 864e5) / 36e5);
  const pz = (r) => { const p = prizeOf(r); return p ? (p.g ? `<span class="gem"></span>${p.g}` : `<span class="coin"></span>${p.c}`) : ''; };
  const row = (x) => `<div class="lgr${x.me ? ' me' : ''}${x.rank <= LG_MOVE && st.t < LEAGUES.length - 1 ? ' up' : ''}${x.rank > LG_SIZE - LG_MOVE && st.t > 0 ? ' dn' : ''}"><i class="lgn">${x.rank}</i>${avHtml({ ...x, photo: x.me ? P.photo : photoOf(x.uid), deco: '', frame: '', vip: false }, 32)}<b>${esc(x.me ? (P.name || t('أنت')) : x.name)}</b><em>${pz(x.rank)}</em><span>${fmt(x.p)}</span></div>`;
  const c = modal(`<div class="lgbox" style="--lc:${L.c}"><div class="lghead"><span class="lgshield">${I.crown}</span><div><b>${t('الدوري {n}', { n: t(L.n) })}</b><small>${t('ينتهي بعد {d} يوم و{h} ساعة', { d, h })}</small></div></div>
    <div class="lgtiers">${LEAGUES.map((x, i) => `<i class="${i === st.t ? 'on' : i < st.t ? 'past' : ''}" style="--lc:${x.c}" title="${t(x.n)}"></i>`).join('')}</div>
    <p class="note">${t('فوز +{w} · تعادل +{d} · خسارة +{l} نقاط. أول {m} يصعدون وآخر {m} يهبطون كل أسبوع.', { w: LG_PTS.win, d: LG_PTS.draw, l: LG_PTS.lose, m: LG_MOVE })}</p>
    <div class="lgme">${t('ترتيبك')} <b>#${me2.rank}</b> · ${fmt(me2.p)} ${t('نقطة')}</div>
    <div class="lgrows">${rows.map(row).join('')}</div><button class="btn-gold" data-lgplay>${t('العب الآن')}</button></div>`, 'plmodal');
  c.onclick = (e) => { if (e.target.closest('[data-lgplay]')) { closeModal(); go('home'); } };
  setTimeout(() => { const m = c.querySelector('.lgr.me'); if (m) m.scrollIntoView({ block: 'center' }); }, 60);
}
function leagueResult() {
  const r = lgState().res; if (!r || r.got) return;
  const L0 = LEAGUES[r.from], L1 = LEAGUES[lgState().t];
  const c = modal(`<div class="lvup"><div class="lvrays"></div><div class="lvbadge" style="background:radial-gradient(circle at 35% 30%,#fff,${L1.c} 50%,#3a2a5a)"><small>#</small><b>${r.rank}</b></div>
    <h2>${r.up ? t('صعدت إلى الدوري {n}!', { n: t(L1.n) }) : r.down ? t('هبطت إلى الدوري {n}', { n: t(L1.n) }) : t('بقيت في الدوري {n}', { n: t(L0.n) })}</h2><p>${t('انتهى أسبوع الدوري وترتيبك {n}', { n: r.rank })}</p>
    ${r.prize ? `<div class="lvrw"><span>${r.prize.g ? `<span class="gem"></span>+${r.prize.g}` : `<span class="coin"></span>+${r.prize.c}`}</span></div>` : ''}<button class="btn-gold" data-lgok>${r.prize ? t('استلم') : t('حسناً')}</button></div>`, 'lvmodal');
  c.onclick = (e) => { if (!e.target.closest('[data-lgok]')) return; takeLeaguePrize(); closeModal(); topbar(); sound('coin'); };
}
// notification badges: each one counts things that wait on the page its button opens, and all of them are counted again
// every second, so a badge goes away as soon as the thing is taken
const BADGE = {
  wheel: () => (wheelState().free ? 1 : 0), mis: () => missionsReady(), cards: () => (legFree() ? 1 : 0), ci: () => ciReady(), fr: () => frBadge(), ach: () => achReady(),
  ev: () => (P.notif.ev ? ciReady() + missionsReady() + newbieReady() + (wheelState().free ? 1 : 0) : 0), home: () => (wheelState().free ? 1 : 0) + missionsReady() + (legFree() ? 1 : 0),
};
const NAVB = { ev: 'ev', fr: 'fr', me: 'ach' };
function bdg(k) { const n = BADGE[k] ? BADGE[k]() : 0; return n ? `<i class="badge" data-bdg>${n > 99 ? '99+' : n}</i>` : ''; }
function badgeSync() {
  for (const el of document.querySelectorAll('[data-bk]')) {
    const n = BADGE[el.dataset.bk] ? BADGE[el.dataset.bk]() : 0, txt = n > 99 ? '99+' : String(n);
    let b = el.querySelector(':scope > i.badge');
    if (!n) { if (b) b.remove(); continue; }
    if (!b) { b = document.createElement('i'); b.className = 'badge'; b.dataset.bdg = ''; el.appendChild(b); }
    if (b.textContent !== txt) b.textContent = txt;
  }
}
setInterval(() => { if (!document.hidden) badgeSync(); }, 1000);
document.addEventListener("click", () => { setTimeout(badgeSync, 60); setTimeout(badgeSync, 400); }, true);
function eventsPage() {
  const d = ciState(), ms = missions(), misN = MISSIONS.filter((x) => (ms.c[x.id] || 0) >= x.n).length;
  const bans = [
    `<div class="eban e1" data-go="mj"><div><b>${t('وصل المجلس!')}</b><small>${t('أنشئ مجلسك بـ 15 مقعداً وتحدث مع أصدقائك')}</small></div><span class="ebart"><img class="emi" src="ui/ic/ev_mic.webp" alt=""></span></div>`,
    `<div class="eban e2" data-go="shop" data-tab="bg"><div><b>${t('ثيمات جديدة')}</b><small>${t('غيّر خلفية غرفتك ومجلسك')}</small></div><span class="ebart"><img class="emi" src="ui/ic/ev_theme.webp" alt=""></span></div>`,
    `<div class="eban e3" data-go="shop" data-tab="id"><div><b>${t('ID مميز')}</b><small>${t('رقم سهل يتذكرونك به')}</small></div><span class="ebart"><img class="emi" src="ui/ic/ev_id.webp" alt=""></span></div>`,
  ];
  const card = (cls, attrs, title, sub, art, bk) => `<button class="evc ${cls}" ${attrs}${bk ? ` data-bk="${bk}"` : ''}><div><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</div><span class="evart">${art}</span>${bk ? bdg(bk) : ''}</button>`;
  const nb = newbieOn() ? `<section class="nbt"><h3 class="sec">🌱 ${t('مهام البداية')}<small>${t('هدية الترحيب: {c} عملة + إطار مجرّة 3 أيام', { c: fmt(ECO.WELCOME.coins) })}</small></h3>${NEWBIE_TASKS.map((x) => { const got = (P.nbt || []).includes(x.id), v = Math.min(x.n, x.v());
    return `<div class="nbr${got ? ' got' : ''}"><b>${t(x.name)}</b><em><span class="coin"></span>${x.c}${x.g ? ` <span class="gem"></span>${x.g}` : ''}</em>${got ? '<i>✓</i>' : v >= x.n ? `<button class="btn-gold sm" data-nbt="${x.id}">${t('استلم')}</button>` : `<small>${v}/${x.n}</small>`}</div>`; }).join('')}</section>` : '';
  return nb + `<div class="banners ev" data-ban><div class="btrack">${bans.join('')}</div><div class="bdots">${bans.map((_, i) => `<i class="${i === evBan ? 'on' : ''}"></i>`).join('')}</div></div>
    ${card('c-ci', 'data-ci', t('تسجيل الدخول الشهري'), t('اليوم {n} · الأسبوع {w}/4', { n: d.slot + 1, w: d.week + 1 }), '<img class="emi" src="ui/ic/ev_cal.webp" alt="">', 'ci')}
    ${card('c-free', 'data-ad', t('مكافآت مجانية'), t('شاهد إعلاناً واحصل على {n} عملة (متبقٍ {m})', { n: AD_COINS, m: adsLeft() }), '<img class="emi" src="ui/ic/ev_ad.webp" alt="">')}
    ${card('c-vip', 'data-go="shop" data-tab="vip"', t('الاشتراك في VIP'), isVip() ? t('أنت VIP — متبقٍ {n} يوم', { n: vipDays() }) : t('مكافآت مضاعفة وشكل مميز'), '<img class="emi" src="ui/ic/crown.webp" alt="">')}
    ${card('c-lg', 'data-league', t('الدوري الأسبوعي'), (() => { const st = lgState(), me2 = lgTable().find((x) => x.me); return t('الدوري {n}', { n: t(LEAGUES[st.t].n) }) + ' · #' + me2.rank; })(), '<img class="emi" src="ui/ic/ev_league.webp" alt="">')}
    ${card('c-mis', 'data-mis', t('المهام اليومية'), `${misN}/${MISSIONS.length}`, '<img class="emi" src="ui/ic/ev_task.webp" alt="">', 'mis')}
    ${card('c-chest', 'data-ci', t('صندوق كنز الوصول'), `<span class="evbar"><i style="width:${Math.min(100, (d.n / 7) * 100)}%"></i></span>${t('{n}/7 أيام', { n: Math.min(7, d.n) })}`, '<img class="emi" src="ui/ic/ev_chest.webp" alt="">')}
    ${card('c-wheel', 'data-wheel', t('عجلة الحظ'), t('لفة مجانية كل يوم'), '<img class="emi" src="ui/ic/wheel.webp" alt="">', 'wheel')}`;
}
setInterval(() => { const tr = document.querySelector('.banners.ev .btrack'); if (!tr || document.hidden) return; evBan = (evBan + 1) % 3; tr.style.transform = `translateX(${(LANG === 'ar' ? 1 : -1) * evBan * 100}%)`; document.querySelectorAll('.banners.ev .bdots i').forEach((x, i) => x.classList.toggle('on', i === evBan)); }, 4200);
function evClick(tg) {
  const mg = tg.closest('[data-mgift]'); if (mg) { const g = takeMsgGift(mg.dataset.mgift); if (g) { sound('coin'); rewardFx(g.c, g.g, t('هدية')); render(); } return true; }
  return false;
}
// check-in calendar
// chests sit evenly on the bar; the fill moves piecewise between them by days done
const ciPos = (i) => 12 + i * (76 / (CI_CHESTS.length - 1));
function ciBarPct(n) {
  let prev = 0, pp = 0; for (let i = 0; i < CI_CHESTS.length; i++) { const at = CI_CHESTS[i].at, x = ciPos(i); if (n <= at) return pp + ((n - prev) / (at - prev)) * (x - pp); prev = at; pp = x; }
  return 100;
}
function checkinModal() {
  const d = ciState(), left = d.left, dd = Math.floor(left / 86400), hh = Math.floor((left % 86400) / 3600), mm = Math.floor((left % 3600) / 60);
  const base = d.week * 7, done = d.n;
  const ciImg = (r, i) => 'ui/' + (i === 6 ? 'wh/gift' : r.g && !r.c ? (r.g <= 3 ? 'wh/gems3' : 'wh/gempile') : r.c <= 200 ? 'wh/coins3' : 'wh/coinpile') + '.webp';
  const cell = (i) => { const n = base + i, r = ciPreview(n), got = n < done, now = n === done && !d.claimed, mk = n === done && d.claimed && d.canMake > 0;
    return `<button class="cid ${got ? 'got' : ''} ${now ? 'now' : ''} ${mk ? 'mk' : ''} ${i === 6 ? 'd7' : ''}" data-ciday="${now ? 'go' : mk ? 'mk' : got ? 'got' : 'wait'}"><b>${t('اليوم {n}', { n: i + 1 })}</b><img class="cii" src="${ciImg(r, i)}" alt=""><em>${r.c ? U.fmt(r.c) + ' 🪙' : ''}${r.g ? ` ${r.g} 💎` : ''}</em>${now ? `<small class="cit">${t('اضغط للاستلام')}</small>` : mk ? `<small class="cit">${I.play}${t('إعلان')}</small>` : ''}${got ? '<i class="ok">✓</i>' : ''}</button>`; };
  const c = modal(`<div class="cibox"><h2>${t('تسجيل الدخول الشهري')}</h2><small class="cileft">⏱ ${t('الأيام المتبقية')}: ${dd}d ${hh}h ${mm}m</small>
    <div class="cifr ${d.fr || d.n < 1 ? '' : 'ok'}" data-cifr2>${avHtml({ ...me(), frame: 'month', deco: '', vip: false }, 46)}<span><b>${t('إطار الشهر')}</b><small>${t('إطار محدود (30 يوماً)')}</small></span>${d.fr ? `<em class="cur">${t('تم الاستلام ✓')}</em>` : `<button class="btn-gold sm" data-cifr ${d.n < 1 ? 'disabled' : ''}>${t('استلام')}</button>`}</div>
    <h3>${t('الأسبوع ({w}/4)', { w: d.week + 1 })}</h3><small class="note">${t('مرات إعادة تسجيل الدخول المتبقية: {n}/{m}', { n: CI_MAKEUP - d.mk, m: CI_MAKEUP })}</small>
    <div class="cigrid">${[0, 1, 2, 3, 4, 5, 6].map(cell).join('')}</div>
    <h3>${t('مكافآت تسجيل الدخول التراكمي')}</h3>
    <div class="cich"><i class="cibar"><i style="width:${ciBarPct(done)}%"></i></i>${CI_CHESTS.map((ch, i) => { const ok = done >= ch.at, got = (P.ci.ch || []).includes(i);
      return `<button class="chest ${ok ? 'ok' : ''} ${got ? 'got' : ''}" data-cich="${i}" style="--at:${ciPos(i)}%"><span><img src="ui/${['wh/pouch', 'wh/chest', 'wh/jackpot', 'gift_crown'][i]}.webp" alt="">${got ? '<i class="ok">✓</i>' : ''}</span><small>${ok && !got ? t('اضغط للاستلام') : t('{n} يوم', { n: ch.at })}</small></button>`; }).join('')}</div>
    <p class="note">${d.claimed ? (d.canMake ? t('اضغط على اليوم التالي وشاهد إعلاناً لتعويض يوم فاتك') : t('سجّلت اليوم ✓ عُد غداً')) : t('اضغط على جائزة اليوم المضيئة لاستلامها')}</p>
    <button class="btn-ghost sm" data-mclose>${t('رجوع')}</button></div>`, 'pmodal');
  on($('[data-mclose]', c), 'click', () => { closeModal(); render(); });
  const claimDay = async (b) => {
    const k = b.dataset.ciday;
    if (k === 'go') { const r = ciClaim(); if (r) { b.classList.add('pop'); sound('coin'); setTimeout(() => { rewardFx(r.c, r.g, t('مكافأة الحضور')); publishMe(); checkinModal(); }, 380); } }
    else if (k === 'mk') { if (!(await watchAd())) return; const r = ciMakeup(); if (r) { sound('coin'); rewardFx(r.c, r.g); checkinModal(); } }
    else toast(k === 'got' ? t('تم الاستلام ✓') : t('عُد غداً لاستلام هذه الجائزة'));
  };
  on($('[data-cifr2]', c), 'click', (e) => { if (!e.target.closest('[data-cifr]') && e.currentTarget.classList.contains('ok')) $('[data-cifr]', c).click(); });
  on($('[data-cifr]', c), 'click', () => { if (ciFrame()) { sound('win'); confetti(); toast(t('أصبح إطار الشهر لك لمدة 30 يوماً')); oneRing('frame', 'month'); P.frame = 'month'; save(); checkinModal(); } });
  on(c, 'click', (e) => { const dy = e.target.closest('[data-ciday]'); if (dy) { claimDay(dy); return; } const b = e.target.closest('[data-cich]'); if (!b) return; const r = ciChest(+b.dataset.cich); if (r) { sound('win'); rewardFx(r.c, r.g, t('صندوق الحضور')); checkinModal(); } else toast(b.classList.contains('got') ? t('تم الاستلام ✓') : t('أكمل أياماً أكثر')); });
}
// pin a majlis to the top (store page)
function pinPage() {
  if (!MJ.pins || !MJ.pinsAt || Date.now() - MJ.pinsAt > 30000) { MJ.pinsAt = Date.now(); loadList(2000).then(() => { if (page === 'shop' && SH.cat === 'pin') render(); }); }
  return `<div class="pinh"><b><img class="ici" src="ui/ic/pinb.webp" alt=""> ${t('تثبيت في الأعلى')}</b><small>${t('يظهر مجلسك أولاً في القائمة لمدة {h} ساعة', { h: PIN_H })}</small></div>`
    + [...Array(PIN_SLOTS)].map((_, k) => { const i = k + 1, p = MJ.pins[i], taken = p && p.until > Date.now(), price = taken ? p.bid + PIN_STEP : PIN_BASE;
      return `<div class="pinc"><i class="pinno">${t('رقم {n}', { n: i })}</i><b>${t('ثبّت مجلسك في الأعلى لمدة {h} ساعة', { h: PIN_H })}</b>
        <div class="pinr"><span><small>${t('سعر المزايدة الحالي')}</small><b><span class="gem"></span>${U.fmt(price)}</b></span><span><small>${t('الحالة')}</small><b class="${taken ? 'tk' : 'fr'}">${taken ? `${esc(p.name)} · ${Math.ceil((p.until - Date.now()) / 60000)}m` : t('فارغ')}</b></span></div>
        <button class="btn-gold" data-pin="${i}">🛒 ${taken ? t('زايد واحصل عليه') : t('اشترِ الآن')}</button></div>`; }).join('')
    + `<p class="note">${t('إذا زايد عليك أحد يأخذ المكان.. ويجب أن يكون لديك مجلس')}</p>`;
}
on(document, 'click', async (e) => {
  const b = e.target.closest('[data-pin]'); if (!b) return;
  const i = +b.dataset.pin, p = MJ.pins[i], taken = p && p.until > Date.now(), price = taken ? p.bid + PIN_STEP : PIN_BASE;
  if (!P.mjName) { toast(t('أنشئ مجلسك أولاً')); go('mj'); return; }
  if (!(await ask(t('هل تثبّت مجلسك في المكان {i} مقابل {g} جوهرة؟', { i, g: price }), t('ثبّت')))) return;
  const r = await pinRoom(i); if (r.err) { toast(t(r.err)); return; } sound('win'); confetti(); toast(t('تم تثبيت مجلسك في الأعلى ✓')); render();
});

// ------------------------------------------------ the majlis screen
let mjLast = '', mjDirty = 0;
// the shared screen: synced YouTube over the slot in the room
function mjScreen() {
  if (!MJ.scr) { scrOff(); return; }
  scrSync(() => MJ.scr, P.uid, {
    state: (pos, pz, quiet) => scrState(pos, pz, quiet), title: (x) => scrTitle(x), canStop: () => !!MJ.scr && (MJ.scr.by === P.uid || mjCanMod()),
    stop: () => { scrStop(); scrOff(); },
    block: (why) => { toast(why === 'adult' ? t('هذا المحتوى ممنوع هنا') : why === 'embed' ? t('هذا الفيديو غير متاح هنا (قد يكون +18 أو منع صاحبه عرضه)') : t('هذا الفيديو لا يعمل')); if (MJ.scr && (MJ.scr.by === P.uid || mjCanMod())) scrStop(why === 'adult' ? 'adult' : 'embed'); else MJ.scr = null; scrOff(); render(); },
  });
}
// update only the children that changed (a full rebuild restarts every frame animation)
function patchKids(box, html) {
  if (!box) return;
  const tmp = document.createElement('div'); tmp.innerHTML = html; const nk = [...tmp.children];
  if (box.children.length !== nk.length) { box.innerHTML = html; for (const c of box.children) c._i = c.innerHTML; return; }
  nk.forEach((n, i) => {
    const o = box.children[i], ih = n.innerHTML;
    if (o._i === ih) { for (const a of n.attributes) if (o.getAttribute(a.name) !== a.value) o.setAttribute(a.name, a.value); return; }
    n._i = ih; o.replaceWith(n);
  });
}
function renderMj() {
  $('#app').classList.add('hidden'); $('#room').classList.add('hidden');
  const el = $('#mj'); el.classList.remove('hidden');
  el.classList.toggle('withscr', !!MJ.scr); el.classList.toggle('eyec', !!P.eye);
  const key = JSON.stringify([MJ.scr && MJ.scr.vid, MJ.scr && MJ.scr.by, MJ.info, Object.keys(MJ.top), MJ.mic, MJ.spkOff, LANG, mjMembers().filter((m) => m.seat).map((m) => m.uid + m.name)]);
  const typing = document.activeElement && document.activeElement.matches && document.activeElement.matches('#mj input:not([type=range]):not([type=checkbox]):not([type=file]), #mj textarea');
  // never rebuild the room while someone is typing (the keyboard would close) or while a sheet is open (the gifts would
  // jump back to the top): only mark it, it is drawn again when the keyboard or the sheet closes
  const sheet = !!el.querySelector('.on[data-mjgs],.on[data-mjstks],.on[data-mjgm],.on[data-mjms]') && mjLast !== '';
  if ((typing || sheet) && el.firstChild && mjLast !== key) mjDirty = 1;
  if (!typing && !sheet && (mjLast !== key || mjDirty || !el.firstChild)) { mjDirty = 0; mjLast = key; const keepIn = $('[data-mjtx]', el); const v = keepIn ? keepIn.value : ''; const op = [...el.querySelectorAll('.on[data-mjgs],.on[data-mjstks],.on[data-mjgm],.on[data-mjms]')].map((x) => [...x.attributes].find((a) => a.name.startsWith('data-')).name);
    el.innerHTML = roomView(); markGift(); const ni = $('[data-mjtx]', el); if (ni) ni.value = v; for (const a of op) { const x = el.querySelector(`[${a}]`); if (x) x.classList.add('on'); } }
  else { patchKids($('.mseats', el), seatsHtml()); const c = $('.mjcount', el); if (c) c.textContent = '👤 ' + (mjMembers().length + 1); const pp = $('.mjppl', el); if (pp) { const h = peopleHtml(); if (pp._h !== h) { pp._h = h; pp.innerHTML = h; } } const tp = $('[data-mjtop3]', el); if (tp) { const h = top3Html(); if (tp._h !== h) { tp._h = h; tp.innerHTML = h; } } }
  const np = $('[data-mjnp]', el); if (np) { const h = npHtml(); if (np._h !== h) { np._h = h; np.innerHTML = h; np.classList.toggle('on', !!h); } }
  gChip(); mjScreen(); bzSlot(); mjCounts();
  ytHide(); // the majlis has one YouTube player only: the shared screen
  const log = $('[data-mjlog]', el); if (log) { const h = chatHtml(); if (log._h !== h) { log._h = h; log.innerHTML = h; log.scrollTop = log.scrollHeight; } }
  const wl = $('[data-mjwal]', el); if (wl) { const h = wallet(); if (wl._h !== h) { wl._h = h; wl.innerHTML = h; } }
  lvLoop();
}
// hearts: mine pop where the finger tapped; other people's taps float up from the lower side of the screen (like TikTok)
function heartFx(n, mine, x, y) {
  const box = $('#mj'); if (!box) return; const W = innerWidth, H = innerHeight;
  const cnt = mine ? 1 : Math.min(n, 6);
  for (let i = 0; i < cnt; i++) {
    const h = document.createElement('i'); h.className = 'tapfx' + (mine ? ' me' : '');
    h.textContent = ['❤', '💖', '💗', '💛', '💜'][Math.floor(Math.random() * 5)];
    const px = mine ? x : W * (document.dir === 'rtl' ? 0.1 : 0.82) + Math.random() * W * 0.08, py = mine ? y : H * 0.68;
    h.style.left = px - 14 + 'px'; h.style.top = py - 16 + 'px'; h.style.setProperty('--dx', Math.random() * 60 - 30 + 'px'); h.style.setProperty('--rot', Math.random() * 40 - 20 + 'deg'); h.style.animationDelay = i * 90 + 'ms';
    document.body.appendChild(h); setTimeout(() => h.remove(), 1700 + i * 90);
  }
  if (mine) { const rg = document.createElement('i'); rg.className = 'tapring'; rg.style.left = x + 'px'; rg.style.top = y + 'px'; document.body.appendChild(rg); setTimeout(() => rg.remove(), 600); }
}
function mjCounts() {
  const el = $('#mj'); if (!el) return; const tn = $('[data-mjtapn]', el); if (tn) tn.textContent = fmt(MJ.tap || 0);
  const gg = $('.mjg', el); if (gg) gg.textContent = '🏆 ' + fmt(MJ.g);
  const bt = $('[data-mjbt]', el); if (bt) { const bs = battleState(), h = bs.on ? `⚔️ ${tierBadge(MJ.bp || 0, 1, true) || `<span class="tierb sm none">${t('بدون رتبة')}</span>`}<b>${fmt(MJ.bp || 0)}</b>` : ''; if (bt._h !== h) { bt._h = h; bt.innerHTML = h; bt.classList.toggle('on', !!h); } }
}
// the majlis buzzer game panel
function bzSlot(force) {
  const bs = $('#mj [data-bzslot]'); if (!bs) return;
  const h = bzHtml(); if (force || bs._h !== h) { bs._h = h; bs.innerHTML = h; }
  $('#mj').classList.toggle('withbz', BZ.on && !BZ.hide); bzPaint(bs);
}
// ---- live voice ring on each seat (2D): a light loop while the majlis is on screen, only style changes
let lvT = 0; const lvS = {};
function lvLoop() {
  clearInterval(lvT); lvT = 0; if (!MJ.open) return;
  lvT = setInterval(() => {
    if (!MJ.open || roomShown()) { clearInterval(lvT); lvT = 0; return; }
    for (const st of seatStates()) {
      const b = document.querySelector(`#mj .mseat[data-ms="${st.n}"]`); if (!b) continue;
      const v = st.uid ? Math.max(st.lvl || 0, st.talk ? 0.35 : 0) : 0, o = lvS[st.n] || 0, k = v > o ? 0.6 : 0.15, n = o + (v - o) * k; lvS[st.n] = n;
      b.style.setProperty('--lv', n.toFixed(3)); b.classList.toggle('talk', n > 0.08);
    }
  }, 90);
}
// ---- the majlis made small: a floating mini window (like a video player), voice and mic keep going
let miniT = 0;
function mjMin() { MJ.open = false; clearInterval(lvT); lvT = 0; clearRoomFx(); mjLast = ''; $('#mj').classList.add('hidden'); render(); miniSync(); sound('tap'); }
function miniHtml() {
  const info = MJ.info || {}, st = seatStates(), talking = st.filter((x) => x.uid && x.talk).length, n = mjMembers().length + 1;
  const seated = !!MJ.seat;
  return `<button class="mm-open" data-mmopen><span class="mm-av">${avHtml(info.owner || { name: info.name || '' }, 42)}<i class="mm-live ${talking ? 'on' : ''}"><b></b><b></b><b></b></i></span>
    <span class="mm-tx"><b>${esc(info.name || t('المجلس'))}</b><small>👤 ${n}${talking ? ' · ' + t('{n} يتحدث', { n: talking }) : ''}</small></span></button>
    ${seated ? `<button class="mm-mic ${MJ.mic ? 'on' : ''}" data-mmmic aria-label="${t('الميكروفون')}">${MJ.mic ? I.mic : I.micOff}</button>` : ''}
    <button class="mm-x" data-mmx aria-label="${t('اخرج من المجلس')}">${I.close}</button>`;
}
function miniSync() {
  let el = $('#mjmini');
  const show = MJ.rid && !MJ.open && !roomShown();
  if (!show) { if (el) el.classList.add('hidden'); clearInterval(miniT); miniT = 0; return; }
  if (!el) { el = document.createElement('div'); el.id = 'mjmini'; document.body.appendChild(el); miniDrag(el); }
  el.classList.remove('hidden'); const h = miniHtml(); if (el._h !== h) { el._h = h; el.innerHTML = h; }
  if (!miniT) miniT = setInterval(miniSync, 800);
}
function miniDrag(el) { // drag it anywhere, then it snaps to the nearest side
  let sx = 0, sy = 0, ox = 0, oy = 0, moved = false, on1 = false;
  el.addEventListener('pointerdown', (e) => { if (e.target.closest('[data-mmx],[data-mmmic]')) return; on1 = true; moved = false; const r = el.getBoundingClientRect(); sx = e.clientX; sy = e.clientY; ox = r.left; oy = r.top; });
  addEventListener('pointermove', (e) => { if (!on1) return; const dx = e.clientX - sx, dy = e.clientY - sy; if (!moved && Math.hypot(dx, dy) < 8) return; moved = true; el.classList.add('drag');
    el.style.left = Math.max(4, Math.min(innerWidth - el.offsetWidth - 4, ox + dx)) + 'px'; el.style.top = Math.max(60, Math.min(innerHeight - el.offsetHeight - 70, oy + dy)) + 'px'; el.style.right = 'auto'; el.style.bottom = 'auto'; });
  addEventListener('pointerup', () => { if (!on1) return; on1 = false; el.classList.remove('drag'); if (!moved) return; el._drag = Date.now();
    const r = el.getBoundingClientRect(); el.style.left = (r.left + r.width / 2 < innerWidth / 2 ? 8 : innerWidth - r.width - 8) + 'px'; });
}
on(document, 'click', (e) => {
  const tg = e.target; if (!tg.closest('#mjmini')) return; const el = $('#mjmini'); if (el._drag && Date.now() - el._drag < 300) return;
  if (tg.closest('[data-mmx]')) { mjExit(true); toast(t('غادرت المجلس')); return; }
  if (tg.closest('[data-mmmic]')) { mjMicToggle().then(miniSync); return; }
  if (tg.closest('[data-mmopen]')) { sound('tap'); mjOpen(MJ.rid); }
});
function mjOpen(rid) { audio(); const err = mjEnter(rid); if (err) { toast(t(err)); sound('error'); return; } mjLast = ''; render(); miniSync(); setTimeout(() => fsStep('mj'), 1200);
  if (!P.tapHint) { P.tapHint = 1; save(); setTimeout(() => { if (MJ.open) toast(t('اضغط على أي مكان فارغ في الشاشة لترسل قلوباً ❤')); }, 1800); } }
function mjExit(stay) { clearInterval(lvT); lvT = 0; mjLeave(); clearRoomFx(); ytHide(); scrOff(); mjLast = ''; $('#mj').classList.add('hidden'); if (!stay) page = 'mj'; render(); miniSync(); }
function mjCreate() {
  const c = modal(`<div class="mjnew"><h2>${t('مجلسك')}</h2><label>${t('اسم المجلس')}<input maxlength="24" data-mjn value="${esc(P.mjName || t('مجلس {n}', { n: P.name || '' }))}"></label>
    <label>${t('الترحيب / القوانين')}<input maxlength="80" data-mja value="${esc(P.mjAnn || '')}" placeholder="${t('أهلاً بكم.. احترامك سر جمالك')}"></label>
    <div class="mjflags">${FLAGS.map((f) => `<button data-mjfl="${f}" class="${(P.mjFlag || '🇪🇬') === f ? 'on' : ''}">${f}</button>`).join('')}</div>
    <div class="chips">${MCATS.map(([k, n]) => `<button data-mjk="${k}" class="${(P.mjCat || 'chat') === k ? 'on' : ''}">${t(n)}</button>`).join('')}</div>
    <div class="mjthm"><span class="pv-bg">${scene(P.bg)}</span><span><b>${t('ثيم المجلس')}</b><small>${t('يُغيَّر من المتجر ← ثيم الغرفة')}</small><button class="btn-ghost sm" data-mjthm>${t('غيّر الثيم')}</button></span></div>
    <button class="btn-gold" data-mjsave>${P.mjName ? t('احفظ') : t('افتح المجلس')}</button><button class="btn-ghost sm" data-mclose>${t('رجوع')}</button></div>`, 'pmodal');
  let flag = P.mjFlag || '🇪🇬', cat = P.mjCat || 'chat';
  on(c, 'click', (e) => {
    const f = e.target.closest('[data-mjfl]'); if (f) { flag = f.dataset.mjfl; $$('[data-mjfl]', c).forEach((x) => x.classList.toggle('on', x === f)); }
    const k = e.target.closest('[data-mjk]'); if (k) { cat = k.dataset.mjk; $$('[data-mjk]', c).forEach((x) => x.classList.toggle('on', x === k)); }
  });
  on($('[data-mclose]', c), 'click', closeModal);
  on($('[data-mjthm]', c), 'click', () => { closeModal(); if (MJ.open) mjMin(); go('shop', 'bg'); });
  on($('[data-mjsave]', c), 'click', () => { const n = $('[data-mjn]', c).value.trim(); if (!n) { toast(t('اكتب اسم المجلس')); return; } saveMyRoom(n, $('[data-mja]', c).value, flag, cat); closeModal(); sound('coin'); MJ.list = null; mjOpen(P.uid); });
}
const gameName = (gid) => { const g = GAMES.find((x) => x.id === gid); return g ? t(g.name) : t('لعبة'); };
const gamesPick = () => GAMES.map((g) => `<button style="--gc:${g.color}" data-mjplay="${g.id}"><span class="gic">${art(g.id)}</span><b>${t(g.name)}</b></button>`).join('');
function mjSticker(e) { if (!MJ.open) return; const box = $('#mj [data-mjfx]'); if (!box) return; const x = document.createElement('div'); x.className = 'bigfly'; x.textContent = e; box.appendChild(x); setTimeout(() => x.remove(), 2200); }
function mjEntry(p) { if (!MJ.open || roomShown()) return; const box = $('#mj [data-mjfx]'); if (box) rideFx(box, p); sound('join'); }
let mjShow = { k: '', t: 0 };
function mjGift(gf, to, from, q = 1) { if (!MJ.open || roomShown()) return; // small majlis: no show over other pages
  if (!$('#mj [data-mjfx]')) return; sound(gf.g ? 'win' : 'coin');
  const fromP = typeof from === 'string' ? { name: from } : { ...from, photo: photoOf(from.uid) }; from = fromP.name;
  const toP = to === P.uid ? me() : { ...(MJ.mem[to] || { name: '' }), photo: photoOf(to) };
  countGift(fromP, toP, gf, q);
  const sk = (fromP.uid || from) + '|' + gf.id + '|' + q, now = Date.now(); if (mjShow.k === sk && now - mjShow.t < 1500) return; mjShow = { k: sk, t: now };
  const seat = [...$$('#mj .mseat')].find((x) => { const n = +x.dataset.ms; const m = n === MJ.seat ? { uid: P.uid } : seatOf(n); return m && m.uid === to; });
  const r = seat && seat.getBoundingClientRect();
  const toName = to === P.uid ? (P.name || t('أنت')) : ((MJ.mem[to] || {}).name || '');
  if (P.gfxOff) return;
  if (!playGift3D(gf.id, from || '', { gift: t(gf.n), to: toName, toXY: r && r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null })) vfx(gf.fx, !!gf.g, t(gf.n), r && r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null);
}
// vehicle + entrance banner (rooms and majlis)
function rideFx(box, p) {
  const rd = RIDES.find((x) => x.id === p.ride && x.id);
  if (rd) arriveFx(rd.fx, `${p.name || ''} ${t('وصل')}`, rd.img);
  entryBanner(p.uid && !p.photo ? { ...p, photo: photoOf(p.uid) } : p); // glass banner with the photo (roomfx.js)
}
on(document, 'click', async (e) => {
  const tg = e.target;
  if (tg.closest('#mj') && bzClick(tg)) return;
  const bst = tg.closest('[data-bzst]'); if (bst) { $('#mj [data-mjgm]').classList.remove('on'); if (bzStart(+bst.dataset.bzst)) sound('tap'); return; }
  const g1 = tg.closest('[data-mjgo]'); if (g1 && !roomShown()) { sound('tap'); mjOpen(g1.dataset.mjgo); return; }
  if (tg.closest('[data-mjnew]') || tg.closest('[data-mjedit]')) { mjCreate(); return; }
  const mt = tg.closest('[data-mjt]'); if (mt) { MJ.tab = mt.dataset.mjt; render(); return; }
  const mc = tg.closest('[data-mjc]'); if (mc) { MJ.cat = mc.dataset.mjc; render(); return; }
  const mfl = tg.closest('[data-mjflag]'); if (mfl) { MJ.flag = mfl.dataset.mjflag; render(); return; }
  if (tg.closest('[data-mjre]')) { MJ.list = null; render(); return; }
  if (tg.closest('[data-mjnewbies]')) { MJ.tab = 'disc'; MJ.cat = 'new'; render(); return; }
  if (tg.closest('[data-mjfind]')) {
    const c = modal(`<form class="srch" data-mjfs><input inputmode="numeric" maxlength="10" placeholder="${t('ID صاحب المجلس')}" data-mjfi><button class="btn-gold sm">${t('ادخل')}</button></form><button class="btn-ghost sm" data-mclose>${t('رجوع')}</button>`);
    on($('[data-mclose]', c), 'click', closeModal);
    on($('[data-mjfs]', c), 'submit', async (ev) => { ev.preventDefault(); const v = $('[data-mjfi]', c).value.replace(/\D/g, ''); if (v.length < 5) return; closeModal(); toast(t('جارٍ البحث…')); const u = await resolveId(v); mjOpen(u); });
    return;
  }
  const r = $('#mj'); if (!r || !r.contains(tg)) return;
  if (tg.closest('[data-mjmin]')) { mjMin(); return; }
  if (tg.closest('[data-mjx]')) { if (await ask(t('هل تغادر المجلس نهائياً؟ (لتبقى مستمعاً اضغط ⌄ لتصغيره)'), t('اخرج'), t('ابقَ'))) mjExit(); return; }
  if (tg.closest('[data-mjshare]')) { const msg = t('تعال إلى مجلسي في لَمّة! ID: {c}', { c: myIdFor() }); try { if (navigator.share) await navigator.share({ text: msg }); else { await navigator.clipboard.writeText(msg); toast(t('تم نسخ الرسالة')); } } catch (er) { /* cancelled */ } return; }
  if (tg.closest('[data-mjfol]')) { toast(mjFollow() ? t('أصبحت متابعاً للمجلس ❤') : t('ألغيت المتابعة')); mjLast = ''; render(); return; }
  const sheets = { '[data-mjgift]': '[data-mjgs]', '[data-mjstk]': '[data-mjstks]', '[data-mjgame]': '[data-mjgm]', '[data-mjmus]': '[data-mjms]' };
  for (const [btn, sh] of Object.entries(sheets)) if (tg.closest(btn)) { const x = $(sh, r), was = x.classList.contains('on'); $$('[data-mjgs],[data-mjstks],[data-mjgm],[data-mjms]', r).forEach((y) => y.classList.remove('on')); x.classList.toggle('on', !was); return; }
  if (tg.closest('[data-mjscstop]')) { scrStop(); scrOff(); $('[data-mjms]', r).classList.remove('on'); render(); return; }
  if (tg.closest('[data-mjmstop]')) { $('[data-mjms]', r).classList.remove('on'); if (mjMusicStop() === false) toast(t('يوقف الموسيقى من شغّلها أو صاحب المجلس والمشرفون')); return; }
  const ms = tg.closest('[data-ms]');
  if (ms) {
    const n = +ms.dataset.ms, m = n === MJ.seat ? null : seatOf(n);
    if (n === MJ.seat) { const c = modal(`<div class="mjsm"><button class="btn-gold" data-a="mic">${MJ.mic ? t('أغلق الميكروفون') : t('افتح الميكروفون')}</button><button class="btn-ghost" data-a="up">${t('انزل من المقعد')}</button><button class="btn-ghost sm" data-mclose>${t('رجوع')}</button></div>`);
      on(c, 'click', async (ev) => { const a = ev.target.closest('[data-a]'); if (ev.target.closest('[data-mclose]')) closeModal(); if (!a) return; closeModal(); if (a.dataset.a === 'up') mjStand(); else await mjMicToggle(); mjLast = ''; render(); }); return; }
    if (m) { mjMember(m); return; }
    if (n !== 1 && mjCanMod()) { const lk = roomSet().ls.includes(n);
      const c = modal(`<div class="mjsm"><b>${t('مقعد {n}', { n })}</b><button class="btn-gold" data-a="sit">${t('اجلس هنا')}</button><button class="btn-ghost" data-a="lock">${lk ? `<span class="lkic">${SEAT_IC.unlock}</span>` + t('افتح المقعد') : `<span class="lkic">${SEAT_IC.lock}</span>` + t('اقفل المقعد')}</button><button class="btn-ghost sm" data-mclose>${t('رجوع')}</button></div>`);
      on(c, 'click', (ev) => { if (ev.target.closest('[data-mclose]')) { closeModal(); return; } const a = ev.target.closest('[data-a]'); if (!a) return; closeModal();
        if (a.dataset.a === 'lock') { const ls = roomSet().ls.filter((x) => x !== n); if (!lk) ls.push(n); setRoom({ ls }); toast(lk ? t('فُتح المقعد') : t('أُقفل المقعد')); }
        else { const er = mjSit(n); if (er) { toast(t(er)); return; } sound('tap'); }
        mjLast = ''; render(); }); return; }
    if (!isMember() && !mjCanMod() && n !== 1) { const c = modal(`<div class="mjsm"><b>${t('انضم إلى المجلس أولاً')}</b><p class="muted">${t('المايكات لأعضاء المجلس فقط.. انضم ثم اصعد إلى المقعد')}</p><button class="btn-gold" data-a="join">${t('انضم واجلس')}</button><button class="btn-ghost sm" data-mclose>${t('رجوع')}</button></div>`);
      on(c, 'click', (ev) => { if (ev.target.closest('[data-mclose]')) { closeModal(); return; } if (!ev.target.closest('[data-a]')) return; closeModal();
        if (mjJoinRoom()) { sound('coin'); toast(t('أصبحت عضواً في المجلس 🎉')); } const er = mjSit(n); if (er) toast(t(er)); mjLast = ''; render(); }); return; }
    const err = mjSit(n); if (err) { toast(t(err)); return; } sound('tap'); mjLast = ''; render(); return;
  }
  if (tg.closest('[data-mjmic]')) { await mjMicToggle(); mjLast = ''; render(); return; }
  if (tg.closest('[data-mjspk]')) { mjSpk(); mjLast = ''; render(); return; }
  const st = tg.closest('[data-mjs]'); if (st) { mjStk(st.dataset.mjs); firstHi(); $('[data-mjstks]', r).classList.remove('on'); render(); return; }
  // gift sheet: pick a gift (tap it again to send), pick who (▾) and how many (▾), send
  const gg = tg.closest('[data-mjg]'); if (gg) { if (MJ.gsel === gg.dataset.mjg) mjSendGift(); else { MJ.gsel = gg.dataset.mjg; markGift(); sound('tap'); } return; }
  if (tg.closest('[data-gsend]')) { mjSendGift(); return; }
  if (tg.closest('[data-gtopick]')) { gPop('to'); return; }
  if (tg.closest('[data-gqpick]')) { gPop('q'); return; }
  const dl = tg.closest('[data-mdel]'); if (dl) { if (mjDelMsg(dl.dataset.mdel)) { sound('tap'); toast(t('حُذفت الرسالة')); } mjLast = ''; render(); return; }
  const sq = tg.closest('[data-sreq]'); if (sq) { const [u, ok] = sq.dataset.sreq.split('|'); mjSeatReply(u, ok === '1'); sound('tap'); mjLast = ''; render(); return; }
  const gto = tg.closest('[data-gto]'); if (gto) { MJ.giftTo = gto.dataset.gto; gPop(''); gChip(); sound('tap'); return; }
  const gqv = tg.closest('[data-gqv]'); if (gqv) { GQ = +gqv.dataset.gqv || 1; gPop(''); const n = $('#mj [data-gqn]'); if (n) n.textContent = GQ; sound('tap'); return; }
  if (tg.closest('[data-mjinfo]')) { miQ = ''; mjInfo('info'); return; }
  if (tg.closest('[data-mjmb]')) { if (mjJoinRoom()) { sound('coin'); toast(t('أصبحت عضواً في المجلس 🎉')); } mjLast = ''; render(); return; }
  const pl = tg.closest('[data-mjplay]'); if (pl) { $('[data-mjgm]', r).classList.remove('on'); pendingGame = pl.dataset.mjplay; setStake(Math.min(P.stake || 0, P.coins)); hostRoom(me()); render(); const w = (n) => { if (RM.code) mjShareGame(RM.code, pl.dataset.mjplay); else if (n < 40) setTimeout(() => w(n + 1), 500); }; w(0); return; }
  const bg = tg.closest('[data-mjbotg]'); if (bg) { const [u, gid] = bg.dataset.mjbotg.split('|'); const b = botByUid(u); if (b && GAMES.some((g) => g.id === gid)) askPlay(b.name, gid, () => stakeThen(() => { audio(); botRoom(me(), gid, { ...botCard(b), flag: b.flag }); render(); })); return; }
  const jn = tg.closest('[data-mjjoin]'); if (jn) { if (RM.code === jn.dataset.mjjoin) { render(); return; } const who = (jn.closest('.mgame') || {}).querySelector ? (jn.closest('.mgame').querySelector('b') || {}).textContent || '' : ''; askPlay(who, '', () => { joinRoom(me(), jn.dataset.mjjoin); render(); }); return; }
  const un = tg.closest('[data-mju]'); if (un) { const u = un.dataset.mju, m = mjMembers().find((x) => x.uid === u); if (u === P.uid) { mjMin(); go('me'); } else if (m) mjMember(m); else openUid(u); return; }
  if (tg.closest('[data-mjlist]')) { mjPeople(); return; }
  if (tg.closest('[data-mjinv]')) { mjInvite(); return; }
  if (tg.closest('[data-mjmenu]')) { mjMenu(); return; }
  const gs = tg.closest('[data-go2shop]'); if (gs) { mjMin(); go('shop', gs.dataset.go2shop); return; }
  // like TikTok: a tap on any empty part of the room is a tap (تكبيس) with a heart where the finger is
  if (tg.closest('button,a,input,textarea,select,label,form,iframe,[data-mju],[data-bzslot],.mjscr-slot,.mjnp,.mjbar,.mjrow,.mjtop3,.mjbt,.mjbot,.mjgifts,.mjstk,.mjgames,.mjms')) return;
  const open = $$('[data-mjgs].on,[data-mjstks].on,[data-mjgm].on,[data-mjms].on', r); if (open.length) { open.forEach((x) => x.classList.remove('on')); return; }
  const now = Date.now(); RL.tap = (RL.tap || []).filter((x) => now - x < 1000); if (RL.tap.length >= 8) return; RL.tap.push(now);
  if (!tapRoom()) { if (!RL.tapOff || now - RL.tapOff > 4000) { RL.tapOff = now; toast(t('القلوب مغلقة في هذا المجلس')); } return; }
  heartFx(1, true, e.clientX, e.clientY); mjCounts(); try { if (navigator.vibrate && !P.noVib) navigator.vibrate(12); } catch (er) { /* no vibration */ }
});
// the majlis gift sheet
function markGift() { const id = MJ.gsel || GIFTS[0].id; $$('#mj [data-mjg]').forEach((b) => b.classList.toggle('sel', b.dataset.mjg === id)); }
function gChip() { const c = $('#mj [data-gtopick]'); if (!c) return; const h = giftToHtml() + '<i class="dd">▾</i>'; if (c._h !== h) { c._h = h; c.innerHTML = h; } }
const QLBL = { 66: '🍀', 99: '✨', 520: '❤' };
function gPop(k) {
  const p = $('#mj [data-gpop]'); if (!p) return;
  if (!k || p.dataset.k === k) { p.classList.toggle('on', false); p.dataset.k = ''; return; }
  p.dataset.k = k; p.className = 'gpop on ' + k;
  p.innerHTML = k === 'q' ? `<b>${t('كم ستُرسل؟')}</b><div class="gq-list">${GIFT_QTY.map((q) => `<button data-gqv="${q}" class="${GQ === q ? 'on' : ''}">×${q}${QLBL[q] ? ` <i>${QLBL[q]}</i>` : ''}</button>`).join('')}</div>`
    : `<b>${t('لمن ستُرسل؟')}</b><div class="gto-list">${giftToList()}</div>`;
}
// a costly gift (1000 coins / 100 gems or more, not from the bag) asks first; the player can turn the question off
const GIFT_ASK_C = 1000, GIFT_ASK_G = 100;
async function mjSendGift(ok) {
  if (limited('gift', 6, 10000)) return;
  const gid = MJ.gsel || GIFTS[0].id, who = giftToNow();
  if (!who) { toast(t('لا يوجد أحد في المجلس لترسل إليه')); return; }
  const tos = who === 'all' ? mjMembers().filter((m) => m.seat && m.uid !== P.uid).map((m) => m.uid) : [who];
  const gf = GIFTS.find((x) => x.id === gid), n = Math.max(0, GQ * tos.length - (P.bag[gid] || 0));
  if (!ok && gf && !P.giftNoAsk && ((gf.c || 0) * n >= GIFT_ASK_C || (gf.g || 0) * n >= GIFT_ASK_G)) { giftAsk(gf, tos, n); return; }
  let sent = 0;
  for (const u of tos) { const err = mjGive(gid, u, GQ); if (err) { toast(t(err)); break; } sent++; }
  if (!sent) return;
  const r = $('#mj'); const gl = $('[data-mjglist]', r); if (gl) { const y = gl.scrollTop, x = gl.scrollLeft; gl.innerHTML = giftBtns('mjg'); gl.scrollTop = y; gl.scrollLeft = x; markGift(); } const wl = $('[data-mjwal]', r); if (wl) wl.innerHTML = wallet(); topbar();
}
function giftAsk(gf, tos, n) {
  const cost = gf.g ? `${fmt(gf.g * n)} 💎` : `${fmt(gf.c * n)} 🪙`, to = tos.length > 1 ? t('{n} أشخاص', { n: tos.length }) : (MJ.mem[tos[0]] || {}).name || '?';
  const c = modal(`<div class="gask">${giftImg(gf, 96)}<h3>${t('أرسل {g} ×{q} إلى {b}؟', { g: t(gf.n), q: GQ, b: esc(to) })}</h3><p class="gcost">${t('السعر')}: <b>${cost}</b></p>
    <label class="sw"><span>${t('لا تسألني مرة أخرى')}</span><input type="checkbox" data-gnoask></label>
    <div class="row2"><button class="btn-gold" data-gy>${t('أرسل')}</button><button class="btn-ghost" data-mclose>${t('إلغاء')}</button></div></div>`, 'pmodal');
  c.onclick = (e) => { if (e.target.closest('[data-mclose]')) { closeModal(); return; } if (!e.target.closest('[data-gy]')) return;
    if ($('[data-gnoask]', c).checked) { P.giftNoAsk = 1; save(); } closeModal(); mjSendGift(true); };
}
// the majlis card: level, numbers, top supporters, admins, everyone in the room, and the settings / controls
// one admin in the majlis card: name and picture even when they are not in the room (bot data or their public card)
function admRow(u, ms) {
  const m = ms.find((x) => x.uid === u), b = botByUid(u), fr = P.friends.find((x) => x.uid === u);
  const again = () => { const el = document.querySelector(`.mi-adm [data-miu="${u}"]`); if (el) el.outerHTML = admRow(u, ms); };
  const ph = photoOf(u, again), name = (m && m.name) || (b && b.name) || (fr && fr.name) || nameOf(u);
  const who = { ...(b ? botCard(b) : fr || {}), ...(m || {}), uid: u, name, photo: (m && m.photo) || ph };
  return `<button data-miu="${esc(u)}">${avHtml(who, 34)}<b>${esc(name || 'ID ' + u)}</b><small>${m ? t('موجود') : t('غير موجود الآن')}</small></button>`;
}
// my cards inside the majlis: show any card to the room without leaving
function mjCards() {
  const own = legOwned();
  const c = modal(`<div class="mjcards"><h3>🃏 ${t('بطاقاتي')}</h3>${own.length ? `<p class="note">${t('اضغط على بطاقة لتعرضها على الحاضرين')}</p><div class="mjcg">${own.map((x) => `<button class="mjcb" data-mjcs="${x.id}">${miniCard(x.id)}${legCount(x.id) > 1 ? `<i class="badge">×${legCount(x.id)}</i>` : ''}</button>`).join('')}</div>` : `<p class="note">${t('ليس لديك بطاقات بعد.. افتح باكجاً من صفحة البطاقات')}</p>`}<button class="btn-ghost sm" data-mclose>${t('رجوع')}</button></div>`, 'plmodal psheet');
  on(c, 'click', (e) => { if (e.target.closest('[data-mclose]')) { closeModal(); return; } const b = e.target.closest('[data-mjcs]'); if (!b) return; e.stopPropagation(); mjShareCard(b.dataset.mjcs); closeModal(); sound('coin'); toast(t('عرضت البطاقة على المجلس 🃏')); renderMj(); }, true);
}
// a game is never started for you: an invitation waits until you press "play"
function askPlay(who, gid, go2) {
  if (roomShown() || searching()) { toast(t('أنت في مباراة الآن.. أنهِها أولاً')); return; }
  const g = GAMES.find((x) => x.id === gid);
  const c = modal(`<div class="mjsm"><b><img class="ici" src="ui/ic/game.webp" alt=""> ${t('دعوة للعب')}</b><p>${esc(who || '')} ${g ? t('يريد أن يلعب {g}', { g: t(g.name) }) : t('يريد أن يلعب معك')}</p><button class="btn-gold" data-a="ok">${t('العب الآن')}</button><button class="btn-ghost sm" data-mclose>${t('لاحقاً')}</button></div>`);
  on(c, 'click', (e) => { if (e.target.closest('[data-mclose]')) { closeModal(); return; } if (e.target.closest('[data-a="ok"]')) { closeModal(); go2(); } });
}
let miTab = 'info', miQ = '', miTop = 'day';
function mjInfo(tab) {
  if (tab) miTab = tab;
  const i = MJ.info || {}, lv = roomLevel(), set = roomSet(), own = mjOwner(), mod = own || roleOf(P.uid) === 'admin', ms = mjMembers();
  const tops = topList(10), adm = i.adm || [], ow = i.owner || { uid: MJ.rid, name: '?' }, mem = isMember(), nM = memberCount();
  const sw = (k, on, lbl, sub) => `<label class="msw"><span><b>${t(lbl)}</b><small>${t(sub)}</small></span><input type="checkbox" data-mset="${k}" ${on ? 'checked' : ''} ${mod ? '' : 'disabled'}><i></i></label>`;
  const cat = (MCATS.find((c) => c[0] === i.cat) || ['', 'دردشة'])[1];
  const tabs = [['info', 'المعلومات'], ['mem', 'الأعضاء'], ['top', 'الداعمون'], ...(mod ? [['log', 'السجل']] : [])]; if (miTab === 'log' && !mod) miTab = 'info';
  const head = `<div class="mi-tabs">${tabs.map(([k, n]) => `<button data-mitab="${k}" class="${miTab === k ? 'on' : ''}">${t(n)}</button>`).join('')}</div>`;
  let body = '';
  if (miTab === 'info') body = `
    <div class="mi-head">${avHtml({ ...ow, photo: photoOf(ow.uid) }, 58)}<div><b>${esc(i.flag || '')} ${esc(i.name || '')}</b><small>ID ${esc(ow.vid || MJ.rid)} · ${t(cat)}</small><small>👑 ${esc(ow.name || '')}</small></div></div>
    ${i.ann ? `<p class="mi-ann"><img class="ici" src="ui/ic/h_ann.webp" alt=""> ${esc(i.ann)}</p>` : ''}
    <div class="mi-lv"><div class="mi-badge"><small>${t('مستوى المجلس')}</small><b>${lv.lv}</b></div><div class="mi-lvr"><div class="mi-bar"><i style="width:${Math.round(lv.p * 100)}%"></i></div><small>${lv.to ? t('{a} من {b} دعم للمستوى {n}', { a: fmt(lv.at), b: fmt(lv.to), n: lv.lv + 1 }) : t('أعلى مستوى 🏆')}</small></div></div>
    <div class="mi-stats"><span><b>${fmt(nM)}</b><small>${t('الأعضاء')}</small></span><span><b>${ms.length + 1}</b><small>${t('حاضرون')}</small></span><span><b>${fmt(MJ.g || 0)}</b><small>${t('الدعم')}</small></span><span><b>${fmt(MJ.tap || 0)}</b><small>${t('القلوب')}</small></span></div>
    ${own ? '' : mem ? `<button class="btn-ghost sm" data-miquit>${t('اترك عضوية المجلس')}</button>` : `<button class="btn-gold" data-mijoin>＋ ${t('انضم إلى المجلس')}</button>`}
    <h4>⚙️ ${t('إعدادات المجلس')}${own ? '' : ` <small>(${t('صاحب المجلس فقط يمكنه تغييرها')})</small>`}</h4>
    <div class="mi-set">${sw('lock', set.lock, 'قفل المقاعد', 'يجلس صاحب المجلس والمشرفون فقط')}${sw('chat', set.chat, 'الدردشة للمشرفين فقط', 'الباقون يستمعون فقط')}${sw('tap', set.tap, 'القلوب', 'يرسل الحاضرون قلوباً بالضغط على الشاشة')}${sw('gift', set.gift, 'الهدايا', 'إرسال الهدايا في المجلس')}${sw('req', set.req, 'الجلوس بطلب', 'يوافق صاحب المجلس أو مشرف قبل الجلوس')}
      <div class="mi-slow"><b><img class="ici" src="ui/ic/mod_slow.webp" alt=""> ${t('الوضع البطيء')}</b><span>${[0, 5, 10, 30].map((s) => `<button class="chip ${set.slow === s ? 'on' : ''}" data-mslow="${s}" ${mod ? '' : 'disabled'}>${s ? t('{n} ث', { n: s }) : t('إيقاف')}</button>`).join('')}</span></div>
      ${own ? `<form class="mi-wel" data-mwel><input maxlength="100" placeholder="${t('رسالة ترحيب لمن يدخل')}" value="${esc(set.wel)}" data-mweli><button class="btn-gold sm">${t('حفظ')}</button></form><form class="mi-wel" data-mthx><input maxlength="100" placeholder="${t('رسالة شكر تلقائية عند كل هدية ({name} = اسم المرسل)')}" value="${esc(set.thx)}" data-mthxi><button class="btn-gold sm">${t('حفظ')}</button></form>` : set.wel ? `<p class="mi-ann"><img class="ici" src="ui/ic/mod_wel.webp" alt=""> ${esc(set.wel)}</p>` : ''}</div>
    ${mod ? `<h4><img class="ici" src="ui/ic/h_ctl.webp" alt=""> ${t('تحكم')}</h4><div class="mi-ctl"><button class="btn-ghost" data-mall="mute"><img class="ici" src="ui/ic/mod_muteall.webp" alt=""> ${t('أغلق ميكروفون الجميع')}</button><button class="btn-ghost" data-mall="unmute"><img class="ici" src="ui/ic/ms_unmute.webp" alt=""> ${t('افتح ميكروفون الجميع')}</button><button class="btn-ghost" data-mall="down"><img class="ici" src="ui/ic/mod_downall.webp" alt=""> ${t('أنزل الجميع من المقاعد')}</button>${own ? `<button class="btn-ghost" data-medit><img class="ici" src="ui/ic/h_edit.webp" alt=""> ${t('تعديل الاسم والخلفية')}</button>` : ''}</div>` : ''}`;
  if (miTab === 'mem') {
    const q = miQ.trim(), list = memberList().filter((m) => !q || String(m.vid || m.uid).includes(q) || String(m.name || '').includes(q));
    const row = (m) => { const r = roleOf(m.uid), days = m.j ? Math.max(1, Math.ceil((Date.now() - m.j) / 864e5)) : 0;
      return `<div class="mi-mrow"><button class="mi-mu" data-miu="${esc(m.uid)}">${avHtml(m, 44)}<span><b>${esc(m.name)} <i class="mi-lvb">${m.lv || 1}</i></b><small>${r === 'owner' ? '👑 ' + t('صاحب المجلس') : r === 'admin' ? '🛡 ' + t('مشرف') : days ? t('مدة الانضمام: {n} من الأيام', { n: days }) : t('عضو')}</small></span></button>${mod && canModOn(m.uid) && m.j ? `<button class="ic mi-out" data-midrop="${esc(m.uid)}" aria-label="${t('أزله من الأعضاء')}">✕</button>` : ''}</div>`; };
    body = `<div class="mi-mhead"><b>${t('الأعضاء')}: ${fmt(nM)}/1000</b>${!own && !mem ? `<button class="btn-gold sm" data-mijoin>＋ ${t('انضم')}</button>` : ''}</div>
      <form class="mi-search" data-misf><input dir="auto" placeholder="${t('ابحث عن معرف أو اسم')}" value="${esc(miQ)}" data-misq><button class="ic">🔍</button></form>
      <div class="mi-mlist">${list.map(row).join('') || `<p class="mi-none">${t('لا أحد')}</p>`}</div>`;
  }
  if (miTab === 'top') { const tps = miTop === 'day' ? topDay(10) : tops; body = `<div class="mi-sub"><button data-mitop="day" class="${miTop === 'day' ? 'on' : ''}">${t('اليوم')}</button><button data-mitop="all" class="${miTop !== 'day' ? 'on' : ''}">${t('كل الأوقات')}</button></div><h4><img class="ici" src="ui/ic/h_top.webp" alt=""> ${t(miTop === 'day' ? 'داعمو اليوم' : 'أكبر الداعمين')}</h4>${tps.length ? `<div class="mi-top">${tps.map((x, k) => `<button data-miu="${esc(x.uid)}" class="${k < 3 ? 'm' + (k + 1) : ''}"><em>${k + 1}</em>${avHtml({ uid: x.uid, name: x.name, sex: x.sex, photo: photoOf(x.uid) }, 34)}<b>${esc(x.name)}</b><i>${fmt(x.v)}</i></button>`).join('')}</div>` : `<p class="mi-none">${t('لم يدعم أحد المجلس بعد.. أرسل أول هدية 🎁')}</p>`}
    <h4><img class="ici" src="ui/ic/h_adm.webp" alt=""> ${t('المشرفين')}</h4>${adm.length ? `<div class="mi-adm">${adm.map((u) => admRow(u, ms)).join('')}</div>` : `<p class="mi-none">${t('لا يوجد مشرفون.. يمكن لصاحب المجلس الاختيار من قائمة الأعضاء')}</p>`}
    <h4><img class="ici" src="ui/ic/h_mem.webp" alt=""> ${t('الأعضاء الحاضرون')} <small>(${ms.length + 1})</small></h4><div class="mi-mem">${mjListHtml()}</div>`; }
  if (miTab === 'log') { const al = auditList(), bl = banList();
    body = `<h4><img class="ici" src="ui/ic/mod_banned.webp" alt=""> ${t('المحظورون')} <small>(${bl.length})</small></h4>${bl.length ? `<div class="mi-ban">${bl.map((x) => `<div class="mi-brow"><span><b>${esc(x.name || x.uid)}</b><small>${x.until - Date.now() > 400 * 864e5 ? t('دائم') : t('حتى {d}', { d: new Date(x.until).toLocaleString() })}</small></span>${own ? `<button class="btn-ghost sm" data-unban="${esc(x.uid)}">${t('ارفع الحظر')}</button>` : ''}</div>`).join('')}</div>` : `<p class="mi-none">${t('لا يوجد محظورون')}</p>`}
    <h4><img class="ici" src="ui/ic/mod_log.webp" alt=""> ${t('سجل الإشراف')}</h4>${al.length ? `<div class="mi-log">${al.map((e) => `<p><b>${esc(e.who)}</b> · ${t(ACT_N[e.act] || e.act)} ${e.b ? `<em>${esc(e.b)}</em>` : ''}${e.why ? ` <small>(${esc(t(e.why))})</small>` : ''}<i>${ago(e.t)}</i></p>`).join('')}</div>` : `<p class="mi-none">${t('لا توجد إجراءات بعد')}</p>`}`; }
  if (miTab === 'info' && !own) body += `<button class="ms-rep" data-mirep><img class="ici" src="ui/ic/mod_rep.webp" alt=""> ${t('إبلاغ عن هذا المجلس')}</button>`;
  const c = modal(`<div class="mjinfo">${head}${body}</div>`, 'plmodal mjim psheet');
  c.onclick = async (ev) => {
    const tb = ev.target.closest('[data-mitab]'); if (tb) { sound('tap'); mjInfo(tb.dataset.mitab); return; }
    const tq = ev.target.closest('[data-mitop]'); if (tq) { miTop = tq.dataset.mitop; sound('tap'); mjInfo(); return; }
    const ub = ev.target.closest('[data-unban]'); if (ub) { if (mjUnban(ub.dataset.unban)) { sound('tap'); toast(t('رُفع الحظر ✓')); } mjInfo('log'); return; }
    if (ev.target.closest('[data-mirep]')) { reportModal({ uid: MJ.rid, name: (MJ.info && MJ.info.name) || '?' }); return; }
    if (ev.target.closest('[data-mijoin]')) { if (mjJoinRoom()) { sound('coin'); toast(t('أصبحت عضواً في المجلس 🎉')); } mjLast = ''; render(); mjInfo(); return; }
    if (ev.target.closest('[data-miquit]')) { if (!(await ask(t('هل تترك عضوية هذا المجلس؟'), t('اترك')))) return; quitRoom(); toast(t('تركت العضوية')); mjLast = ''; render(); mjInfo(); return; }
    const dr = ev.target.closest('[data-midrop]'); if (dr) { if (dropMember(dr.dataset.midrop)) { sound('tap'); toast(t('تم ✓')); } mjInfo(); return; }
    const u = ev.target.closest('[data-miu],[data-plu]'); if (u) { const id = u.dataset.miu || u.dataset.plu; closeModal(); if (id === P.uid) { mjMin(); go('me'); return; } const m = mjMembers().find((x) => x.uid === id); if (m) mjMember(m); else openUid(id); return; }
    const a = ev.target.closest('[data-mall]'); if (a) { const k = a.dataset.mall; if (k === 'down' && !(await ask(t('هل تُنزل كل من على المقاعد؟'), t('أنزلهم')))) return; const n = modAll(k); toast(n ? t('تم ✓') + ` (${n})` : t('لا أحد')); closeModal(); mjLast = ''; render(); return; }
    if (ev.target.closest('[data-medit]')) { closeModal(); mjCreate(); }
  };
  on(c, 'change', (ev) => { const x = ev.target.closest('[data-mset]'); if (!x || !mod) return; setRoom({ [x.dataset.mset]: x.checked }); sound('tap'); toast(t('تم الحفظ ✓')); mjLast = ''; render(); });
  const wf = $('[data-mwel]', c); if (wf) on(wf, 'submit', (ev) => { ev.preventDefault(); setRoom({ wel: $('[data-mweli]', c).value.trim() }); toast(t('تم الحفظ ✓')); });
  const tf = $('[data-mthx]', c); if (tf) on(tf, 'submit', (ev) => { ev.preventDefault(); setRoom({ thx: $('[data-mthxi]', c).value.trim() }); toast(t('تم الحفظ ✓')); });
  on(c, 'click', (ev) => { const b = ev.target.closest('[data-mslow]'); if (!b || !mod) return; setRoom({ slow: +b.dataset.mslow }); $$('[data-mslow]', c).forEach((x) => x.classList.toggle('on', x === b)); sound('tap'); toast(t('تم الحفظ ✓')); });
  const sf = $('[data-misf]', c); if (sf) { on(sf, 'submit', (ev) => { ev.preventDefault(); miQ = $('[data-misq]', c).value; mjInfo(); }); }
}

// a sheet was closed while the room waited to be drawn again
on(document, 'click', () => { if (!mjDirty || !MJ.open) return; setTimeout(() => { if (mjDirty && MJ.open && !$('#mj .on[data-mjgs],#mj .on[data-mjstks],#mj .on[data-mjgm],#mj .on[data-mjms]') && !(document.activeElement && document.activeElement.matches && document.activeElement.matches('#mj [data-mjtx]'))) renderMj(); }, 80); });
on(document, 'focusout', (e) => { if (mjDirty && e.target.matches && e.target.matches('[data-mjtx]')) setTimeout(() => { if (MJ.open) renderMj(); }, 60); });
on(document, 'submit', (e) => { if (e.target.matches('[data-mjform]')) { e.preventDefault(); const i = $('[data-mjtx]', e.target); { const bd = badText(i.value); if (bd) { toast(t(BAD_MSG[bd])); return; } } if (i.value.trim() && limited('chat', 5, 8000)) return; const er = mjSay(i.value); if (er) { toast(t(er)); return; } firstHi(); i.value = ''; render(); } });
async function mjMicToggle() { if (MJ.mic) { mjMicOff(); return; } const err = await mjMicOn(); if (err) toast(t(err)); }
const myIdFor = () => (MJ.info && MJ.info.owner && MJ.info.owner.vid) || MJ.rid;
setInterval(() => { if (MJ.open && !roomShown()) renderMj(); }, 2000);

// ------------------------------------------------ the phone's back button: one step back each press; on home, twice to close the app
let backAt = 0;
async function backStep() {
  const fs = $('#mjscr.full'); if (fs) { fs.classList.remove('full'); render(); return; }
  if ($('#modal').classList.contains('on')) { const x = $('#modal [data-mclose], #modal [data-n], #modal [data-mmx]'); if (x) x.click(); else closeModal(); return; }
  const sheet = document.querySelector('#room .on[data-gsheet], #room .on[data-emos], #room .on[data-msheet], #mj .on[data-mjgs], #mj .on[data-mjstks], #mj .on[data-mjgm], #mj .on[data-mjms]');
  if (sheet) { sheet.classList.remove('on'); return; }
  const dr = $('#room .drawer.on'); if (dr) { const c = $('[data-dclose]', dr); if (c) c.click(); else dr.classList.remove('on'); return; }
  if (searching()) { cancelMatch(); closeModal(); return; }
  if (roomShown()) { exitRoom(); return; }
  if (MJ.open) { mjMin(); return; }
  if (SUB[page]) { go(backTo); return; }
  if (page === 'shop' && (SH.cat || SH.q || SH.type !== 'all' || shopTab !== 'hub')) { SH.cat = ''; SH.q = ''; SH.type = 'all'; shopTab = 'hub'; render(); return; }
  if (page !== 'home') { go('home'); return; }
  if (Date.now() - backAt < 2000) { Promise.resolve().then(() => CapApp.exitApp()).catch(() => { /* web */ }); return; }
  backAt = Date.now(); toast(t('اضغط رجوع مرة أخرى للخروج'));
}
if (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) CapApp.addListener('backButton', () => { backStep(); }).catch(() => {});
window.__back = backStep; // for tests in the browser

// helpers for the store and the majlis modules
const U = { wallet, fmt, toast, ask, confirm: (x) => ask(x, t("بِع")), sound, confetti, render, modal, closeModal, avHtml, pips: pipsHtml, I, ago, profileCard, decoShop, pinPage, giftBtns, giftTabs, gTab: () => gTab, fxHtml, ocOpen, gq: () => GQ, isShop: () => page === 'shop' && !roomShown() && !MJ.open, goShop: (tab) => { go('shop', tab); }, top: () => { $('#page').scrollTop = 0; },
  mjRender: () => { if (MJ.open && !roomShown()) renderMj(); }, mjSticker, mjEntry, mjGift, loadMj: () => { if (MJ.loading) return; MJ.loading = 1; const re = () => { if ((page === 'mj' || page === 'lb') && !MJ.open && !roomShown()) render(); }; loadList(2600, re).then(() => { MJ.loading = 0; re(); }); }, gameName, gamesPick, art, qtyHtml, shHead, mjKicked: () => mjExit(), tierBadge, mjTap: (n) => { heartFx(n, false); mjCounts(); }, battle: () => battleState() };
storeInit(U); mjInit(U);
on(document, 'click', (e) => { const b = e.target.closest('[data-gtab]'); if (!b) return; gTab = b.dataset.gtab; const box = b.parentElement; box.querySelectorAll('[data-gtab]').forEach((x) => x.classList.toggle('on', x === b)); const gl = box.nextElementSibling; if (gl) gl.dataset.tab = gTab; sound('tap'); e.stopPropagation(); }, true);
wheelInit({ modal, closeModal, sound, toast, watchAd, topbar, render, fmt, I, openPackFlow: (k) => openPackFlow(k) });
wallInit({ avHtml, toast, sound, ago, confirm: (x) => ask(x, t('احذف')), openProfile: (uid) => { const f = P.friends.find((x) => x.uid === uid); if (f) otherProfile(f); } });
arenaInit({ modal, closeModal, toast, sound, render, avHtml: (s) => avHtml(me(), s), openPackFlow: (k) => openPackFlow(k) });
legendsInit({ goShop: (tab) => go('shop', tab), modal, closeModal, toast, sound, watchAd, render, friends: () => P.friends.filter((f) => f && f.uid), dmSend, inMajlis: () => !!(MJ.open && MJ.rid), shareCard: (id) => { mjShareCard(id); if (MJ.open && !roomShown()) renderMj(); } });
on(document, 'click', async (e) => {
  const b = e.target.closest('[data-updchk]'); if (!b || b.disabled) return;
  b.disabled = true; const old = b.textContent; b.textContent = t('جاري التحقق…'); sound('tap');
  const r = await updateManual(); b.disabled = false; b.textContent = old;
  if (r.st === 'same') { sound('win'); toast(t('لديك آخر إصدار ✓') + ' (1.' + r.b + ')'); }
  else if (r.st === 'offline') { sound('error'); toast(t('تعذر الاتصال.. تأكد من الإنترنت وحاول مرة أخرى')); }
  else if (r.st === 'web') toast(t('آخر إصدار: {v}', { v: '1.' + r.latest }));
});
on(document, 'click', (e) => { const v = e.target.closest('[data-lcv]'); if (v) { viewCard(v.dataset.lcv); return; } if (page === 'cards' && !MJ.open && !roomShown() && !e.target.closest('#modal')) cardsClick(e); }); bzInit({ sound, toast, bzRender: (f) => { if (MJ.open && !roomShown()) bzSlot(f); } }, LANG);

// splash screen
function splash() {
  const tips = ['نصيحة: إذا انقطع الاتصال، عُد إلى الغرفة بنفس الرمز وأكمل', 'نصيحة: سجّل الدخول كل يوم لتحصل على صندوق الكنز', 'نصيحة: أنشئ مجلسك وادعُ أصدقاءك بالـ ID', 'نصيحة: الهدايا تزيد جاذبية صديقك',
    'نصيحة: العب على عملات واربح ضعف رهانك', 'نصيحة: أكمل المهام اليومية لتفتح الصناديق', 'نصيحة: غيّر شكل قطع الدومينو والنرد من المتجر', 'نصيحة: أدر عجلة الحظ مجاناً كل يوم'];
  const pick = tips.slice().sort(() => Math.random() - 0.5).slice(0, 3);
  const el = document.createElement('div'); el.className = 'splash brand hasvid';
  // the owner's splash video: a golden ring forms in the middle, the name appears inside it
  el.innerHTML = `<video poster="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==" class="spvid" src="ui/splash.mp4" autoplay muted playsinline preload="auto"></video><img class="splogo2" src="ui/br/logo.webp" alt="Lamma"><div class="sptag">${t('العب.. تحدّث.. احتفل مع أصحابك')}</div><div class="spring"><i></i></div><div class="spload">${t('جاري التحميل…')}</div><small class="sptip">${t(pick[0])}</small>`;
  document.body.appendChild(el);
  const sv = el.querySelector('.spvid'); sv.muted = true; sv.play().catch(() => {}); sv.onerror = () => el.classList.remove('hasvid');
  const tip = el.querySelector('.sptip');
  pick.slice(1).forEach((x, k) => setTimeout(() => { tip.classList.add('fade'); setTimeout(() => { tip.textContent = t(x); tip.classList.remove('fade'); }, 300); }, 3400 * (k + 1)));
  setTimeout(() => el.classList.add('out'), SPLASH_MS - 500); setTimeout(() => el.remove(), SPLASH_MS);
  const t0 = Date.now(); el.addEventListener('click', () => { if (Date.now() - t0 < 1500) return; el.classList.add('out'); setTimeout(() => el.remove(), 450); }); // a tap skips the intro
}
const SPLASH_MS = 10300; // the owner's 10 s splash video (ring forms, the lion walks out and roars)

// ------------------------------------------------ first run
// the first page: sign in (an account saved on Google), create a new account (saved on Google), or play as a guest
// (saved on this phone only; an app update keeps it; it can be linked to Google later from the settings)
// a calm looping video behind the sign-in pages (the owner's purple silk and gold lights)
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
function gateBg(on) {
  let v = document.querySelector('video.gatebg');
  document.body.classList.toggle('gating', !!on);
  if (!on) { if (v) v.remove(); return; }
  if (v) return;
  v = document.createElement('video'); v.className = 'gatebg'; v.src = 'ui/login_bg.mp4'; v.poster = BLANK;
  v.muted = true; v.loop = true; v.autoplay = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('muted', '');
  document.body.appendChild(v); v.play().catch(() => {});
}
const langRow = () => `<div class="wlang">${LANGS.map((l) => `<button class="${LANG === l.id ? 'on' : ''}" data-wl="${l.id}">${l.name}</button>`).join('')}</div>`;
function gate() {
  gateBg(true);
  const c = modal(`<div class="welcome gate"><img class="wicon" src="icon.png" alt=""><div class="logo">Lamma Club</div>${langRow()}
    <p>${t('ألعاب ممتعة تلعبها مع أصدقائك')}</p>
    <button class="gbtn" data-gin>${GICON}${t('تسجيل الدخول')}<small data-lacct>${t('لديك حساب محفوظ على جوجل')}</small></button>
    <button class="btn-gold" data-gnew>${t('إنشاء حساب جديد')}<small>${t('يُحفظ على جوجل فلا يضيع أبداً')}</small></button>
    <button class="btn-ghost" data-gguest>${t('الدخول كضيف')}<small>${t('يُحفظ على هذا الهاتف ولا يُحذف عند التحديث')}</small></button>
    <small>${t('هدية البداية: {c} عملة و{g} جوهرة', { c: ECO.WELCOME.coins, g: ECO.WELCOME.gems })}</small></div>`, 'sticky');
  on($('.wlang', c), 'click', (e) => { const b = e.target.closest('[data-wl]'); if (!b) return; setLang(b.dataset.wl); render(); gate(); });
  lastAcct().then((a) => { const el = $('[data-lacct]', c); if (a && el) el.textContent = t('تابع بحساب {e}', { e: a }); });
  on($('[data-gin]', c), 'click', async () => { sound('tap'); closeModal(); await cloudLogin(true); if (P.name) gateBg(false); if (!P.name) { if (cloud.user) welcome('new'); else gate(); } });
  on($('[data-gnew]', c), 'click', () => { sound('tap'); welcome('new'); });
  on($('[data-gguest]', c), 'click', () => { sound('tap'); welcome('guest'); });
}
function welcome(mode = 'guest') {
  const guest = mode === 'guest';
  const c = modal(`<div class="welcome"><button class="wback" data-wback>‹ ${t('رجوع')}</button><img class="wicon sm" src="icon.png" alt="">${langRow()}
    <h2>${guest ? t('الدخول كضيف') : t('إنشاء حساب جديد')}</h2>${regForm()}
    <p class="note">${guest ? t('حسابك محفوظ على هذا الهاتف ولن يُحذف عند تحديث اللعبة. إذا حذفت اللعبة أو غيّرت الهاتف يضيع.. اربطه بجوجل في أي وقت من الإعدادات.') : t('بعد الضغط على «هيا نبدأ» اختر حساب جوجل ليُحفظ ملفك وعملاتك عليه.')}</p>
    <button class="btn-gold" data-wgo>${guest ? t('هيا نبدأ') : GICON + t('هيا نبدأ')}</button></div>`, 'sticky');
  on($('.wlang', c), 'click', (e) => { const b = e.target.closest('[data-wl]'); if (!b) return; const keep = regRead(c); setLang(b.dataset.wl); render(); welcome(mode); regFill($('#modal .card'), keep); });
  on($('[data-wback]', c), 'click', () => { sound('tap'); gate(); });
  regWire(c);
  on($('[data-wgo]', c), 'click', async () => {
    if (!regSave(c)) return; P.guest = guest ? 1 : 0; setLang(LANG); save(); mirror(() => JSON.stringify(P)); closeModal(); gateBg(false); sound('coin'); render();
    if (!guest) await cloudLogin(false);
    bdayCheck(); if (!P.fs) setTimeout(starterCard, 700);
  });
}

// ---- the first 5 minutes: a quick win and a place to belong before anything else
// the starter card right after sign-up: the welcome gifts, the player's ID, and two big ways in
const FS_REWARD = { c: 300, g: 10 };
const fsOn = () => !!P.fs && !P.fs.got && Date.now() - (P.welc || 0) < 3 * 864e5;
function fsStep(k) {
  if (!fsOn() || P.fs[k]) return; P.fs[k] = 1; save();
  const n = ['mj', 'game', 'hi'].filter((x) => P.fs[x]).length;
  toast(n === 3 ? t('🎉 أكملت خطوات البداية.. استلم صندوقك من الرئيسية') : t('✓ خطوة {n} من 3', { n })); sound(n === 3 ? 'win' : 'coin');
}
function starterCard() {
  P.fs = { at: Date.now() };
  // a taste of luxury: the golden wings entrance for 24 hours (light, a looping picture), worn at once if no entrance is on
  const tk = 'ent|vwings'; if (!owned('ent', 'vwings')) { P.owned.ent.push('vwings'); P.exp[tk] = Date.now() + 864e5; if (!P.ent) P.ent = 'vwings'; }
  save();
  const c = modal(`<div class="starter"><h2>${t('أهلاً {n} 👋', { n: esc(P.name || '') })}</h2><p class="stid">ID <b>${esc(myId())}</b></p>
    <div class="stgifts"><span><span class="coin"></span>${fmt(ECO.WELCOME.coins)}<small>${t('تكفي عدة جولات')}</small></span><span><span class="gem"></span>${ECO.WELCOME.gems}<small>${t('جواهر')}</small></span>
    <span>🖼️<small>${t('إطار المجرّة 3 أيام')}</small></span><span>🪽<small>${t('دخلة الأجنحة الذهبية 24 ساعة')}</small></span></div>
    <p class="note">${t('ابدأ بخطوة واحدة.. والباقي سهل')}</p>
    <button class="btn-gold" data-stxo>🎮 ${t('جولة سريعة: إكس أو')}</button><button class="btn-ghost" data-stmj>🎙️ ${t('ادخل مجلس الترحيب')}</button><button class="lnk" data-mclose>${t('لاحقاً')}</button></div>`, 'pmodal');
  on($('[data-stxo]', c), 'click', () => { closeModal(); quickWin(); });
  on($('[data-stmj]', c), 'click', () => { closeModal(); welcomeMajlis(); });
}
// how often a bot plays a random move: almost always in the very first match, often in the next two
const easyOdds = () => { const n = totals().n; return n === 0 ? 0.92 : n < 3 ? 0.7 : 0; };
// a short first match against a soft bot (no stake)
function quickWin(gid = 'xo') {
  if (roomShown() || searching()) { toast(t('أنت في مباراة الآن.. أنهِها أولاً')); return; }
  audio(); setStake(0); setSize(2); MM.n = 2; BOT.easy = easyOdds(); botRoom(me(), gid); render();
}
// the busiest majlis right now (people talking), so the first room is never empty
async function welcomeMajlis() {
  toast(t('نبحث لك عن مجلس فيه ناس..'));
  try { await loadList(1800); } catch (e) { /* offline */ }
  const l = (MJ.list || []).filter((r) => r.rid && r.rid !== P.uid).sort((a, b) => (b.n || 0) - (a.n || 0));
  if (!l.length) { page = 'mj'; render(); return; }
  mjOpen(l[0].rid);
}
// "try your voice": 3 seconds recorded on this phone and played back at once (nothing is sent)
async function voiceTest() {
  let st; try { st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); } catch (e) { toast(t('اسمح للعبة باستخدام الميكروفون من إعدادات الهاتف')); return; }
  if (typeof MediaRecorder === 'undefined') { st.getTracks().forEach((x) => x.stop()); toast(t('هاتفك لا يدعم التجربة.. الميكروفون يعمل')); return; }
  const c = modal(`<div class="vtest"><h2>🎙️ ${t('جرّب صوتك')}</h2><div class="vtbar"><i data-vtl></i></div><p data-vtx>${t('تكلّم الآن.. 3 ثوانٍ')}</p></div>`, 'pmodal');
  const ac = new (window.AudioContext || window.webkitAudioContext)(), an = ac.createAnalyser(); ac.createMediaStreamSource(st).connect(an); const buf = new Uint8Array(an.fftSize);
  let live = true; const lv = $('[data-vtl]', c), loop = () => { if (!live) return; an.getByteTimeDomainData(buf); let m = 0; for (const v of buf) m = Math.max(m, Math.abs(v - 128)); if (lv) lv.style.width = Math.min(100, m * 1.6) + '%'; requestAnimationFrame(loop); }; loop();
  const rec = new MediaRecorder(st), parts = []; rec.ondataavailable = (e) => parts.push(e.data);
  rec.onstop = () => { live = false; st.getTracks().forEach((x) => x.stop()); ac.close().catch(() => {}); const a = new Audio(URL.createObjectURL(new Blob(parts))); const tx = $('[data-vtx]', c); if (tx) tx.textContent = t('هذا صوتك كما يسمعه الآخرون 👂'); a.play().catch(() => {}); a.onended = () => { if (tx) tx.textContent = t('ممتاز! إذا كان الصوت واضحاً فأنت جاهز للمجلس ✓'); }; P.vtDone = 1; save(); };
  rec.start(); setTimeout(() => { try { rec.stop(); } catch (e) { /* stopped */ } }, 3000);
}
// the starter quest on the home page: majlis + one round + a hello -> a starter chest and tomorrow's reward
function fsHtml() {
  if (!fsOn()) return '';
  const st = [['mj', '🎙️', 'ادخل مجلساً', 'data-fsmj'], ['game', '🎮', 'العب جولة', 'data-fsxo'], ['hi', '👋', 'اكتب تحية أو أرسل ملصقاً في المجلس', 'data-fsmj']];
  const done = st.filter(([k]) => P.fs[k]).length;
  return `<section class="fsq"><h3>🌟 ${t('خطوات البداية')}<small>${done}/3</small></h3>${st.map(([k, ic, n, a]) => `<button class="fsr${P.fs[k] ? ' ok' : ''}" ${P.fs[k] ? '' : a}><i>${P.fs[k] ? '✓' : ic}</i><b>${t(n)}</b></button>`).join('')}
    ${done === 3 ? `<button class="btn-gold" data-fsgo>${t('افتح صندوق البداية')} · <span class="coin"></span>${FS_REWARD.c} <span class="gem"></span>${FS_REWARD.g}</button>` : `<div class="fsrw">🎁 ${t('الجائزة')}: <span class="coin"></span>${FS_REWARD.c} <span class="gem"></span>${FS_REWARD.g}</div>`}
    ${P.vtDone ? '' : `<button class="lnk fsvt" data-fsvt>🎙️ ${t('جرّب صوتك قبل المجلس')}</button>`}</section>`;
}
function fsClaim() {
  if (!fsOn() || !['mj', 'game', 'hi'].every((k) => P.fs[k])) return;
  P.fs.got = 1; P.coins += FS_REWARD.c; P.gems += FS_REWARD.g; save(); sound('win'); confetti();
  rewardFx(FS_REWARD.c, FS_REWARD.g, t('صندوق البداية')); setTimeout(() => toast(t('تعال بكرة: هدية اليوم الثاني من تسجيل الدخول في انتظارك 🎁')), 2600); render();
}
// ---- account: Gmail sign-in + the profile saved in the cloud
const GICON = '<svg class="gico" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';
function acctHtml() {
  const u = cloud.user, tm = cloud.last ? new Date(cloud.last).toLocaleTimeString(LANG === 'ar' ? 'ar-EG' : LANG, { hour: '2-digit', minute: '2-digit' }) : '';
  return `<div class="sgroup acct"><h4>${t('حسابك')}</h4>${u ? `<div class="acrow">${GICON}<span><b dir="ltr">${esc(u.email || u.name)}</b><small>${cloud.busy ? t('جارٍ الحفظ…') : tm ? t('آخر حفظ {t}', { t: tm }) : t('حسابك محفوظ على جوجل')}</small></span><i class="acok">✓</i></div>
    <div class="row2"><button class="btn-ghost sm" data-cbk>${t('احفظ الآن')}</button><button class="btn-ghost sm" data-cout>${t('اخرج من الحساب')}</button></div>`
    : `<p class="note">${t('اربط حسابك بجوجل حتى لا يضيع ملفك وعملاتك وأغراضك إذا غيّرت الهاتف أو حذفت اللعبة.')}</p><button class="gbtn" data-glogin>${GICON}${t('الدخول بحساب جوجل')}</button>`}<button class="acdel" data-adel>${t('حذف الحساب وكل البيانات نهائياً')}</button></div>`;
}
// delete the account: the cloud save, everything on the brokers (card, rank, ID, messages, majlis) and this phone's data
async function deleteAccount() {
  if (!(await ask(t('سيُحذف حسابك نهائياً: ملفك وعملاتك وجواهرك وأغراضك وأصدقاؤك ورسائلك ومجلسك، من هذا الهاتف ومن جوجل. لا يمكن التراجع. هل أنت متأكد؟'), t('نعم، احذف'), t('لا')))) return;
  if (!(await ask(t('تأكيد أخير: هل تحذف كل شيء الآن؟'), t('احذف نهائياً'), t('تراجع')))) return;
  toast(t('جارٍ حذف حسابك…')); ECON.gone = true;
  try { if (roomShown()) leave(); } catch (e) { /* not in a room */ }
  try { mjWipe(); } catch (e) { /* offline */ }
  try { wipeSocial(); } catch (e) { /* offline */ }
  const ok = await deleteCloud(); await forget();
  await new Promise((r) => setTimeout(r, 1500)); // let the brokers take the deletions
  try { for (const k of Object.keys(localStorage)) if (/^lamma/i.test(k)) localStorage.removeItem(k); sessionStorage.clear(); } catch (e) { /* storage blocked */ }
  try { localStorage.setItem('lamma_deleted', String(Date.now())); localStorage.setItem('lamma_lang', LANG); } catch (e) { /* storage blocked */ }
  if (!ok) alert(t('حُذف الحساب من هذا الهاتف، لكن تعذّر حذف النسخة المحفوظة على جوجل الآن. راسلنا لنحذفها.'));
  location.reload();
}
async function cloudLogin(fromWelcome) {
  if (cloud.busy) return; cloud.busy = true; toast(t('جارٍ الدخول…'));
  try {
    const sv = cloud.user && !fromWelcome ? await fetchSave() : await signInGoogle(); cloud.busy = false; // already signed in: no second Google window
    let o = null; try { o = sv && sv.data ? JSON.parse(sv.data) : null; } catch (e) { o = null; }
    if (o && o.uid) {
      const newer = o.uid !== P.uid || !P.name || (+sv.t || 0) > (P.svT || 0) + 60000;
      if (newer) {
        const yes = await ask(t('وجدنا حساباً محفوظاً: {n} (مستوى {l}). هل تستعيده على هذا الهاتف؟', { n: o.name || '?', l: lvOf(+o.xp || 0) }), t('استعده'), t('لا'));
        if (yes) { localStorage.setItem('lamma_profile_v1', sv.data); toast(t('تمت استعادة حسابك')); setTimeout(() => location.reload(), 600); return; }
        if (fromWelcome || !(await ask(t('إذن سنحفظ الحساب الموجود على هذا الهاتف مكانه، وسيُحذف المحفوظ. هل أنت متأكد؟'), t('نعم، احفظ هذا'), t('لا')))) { await signOutCloud(); render(); return; }
      }
    }
    if (fromWelcome && !o) { toast(t('لا يوجد حساب محفوظ على هذا البريد.. أكمل التسجيل وسيُحفظ عليه')); render(); return; }
    await backupNow(); toast(t('تم حفظ حسابك على جوجل ✓')); render();
  } catch (e) { cloud.busy = false; const m = cloudErr(e); if (m !== 'أُلغي') toast(t(m)); }
}
on(document, 'click', async (e) => {
  const tg = e.target.closest('[data-glogin],[data-cbk],[data-cout],[data-adel]'); if (!tg) return;
  if (tg.hasAttribute('data-adel')) { deleteAccount(); return; }
  if (tg.hasAttribute('data-glogin')) { const w = tg.dataset.glogin === 'w'; if (w) closeModal(); await cloudLogin(w); if (w && !P.name) gate(); return; }
  if (tg.hasAttribute('data-cbk')) { const ok = await backupNow(); toast(ok ? t('تم الحفظ ✓') : t(cloud.err || 'حدثت مشكلة، حاول مرة أخرى')); render(); return; }
  if (tg.hasAttribute('data-cout') && await ask(t('هل تخرج من حسابك؟ سيبقى اللعب على الهاتف لكن لن يُحفظ على جوجل.'), t('اخرج'), t('لا'))) { await signOutCloud(); toast(t('خرجت من الحساب')); render(); }
});
// the Google account stays signed in on this phone (Firebase keeps it). If this phone has no profile but the account
// is signed in (the app data was emptied), the account's save comes back by itself, without the start page.
let autoBack = false;
cloudInit(() => JSON.stringify(P), () => {
  if (cloud.user) setAcct(cloud.user.email || '');
  if (cloud.user && !P.name && !autoBack) {
    autoBack = true;
    fetchSave().then((sv) => { let o = null; try { o = sv && sv.data ? JSON.parse(sv.data) : null; } catch (e) { o = null; } if (o && o.uid && o.name) { localStorage.setItem('lamma_profile_v1', sv.data); closeModal(); toast(t('تمت استعادة حسابك')); setTimeout(() => location.reload(), 500); } }).catch(() => {});
  }
  if (page === 'set') render();
});
// before leaving to install an update, save the account on Google once more
document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('[data-updgo]') && cloud.user) backupNow(); }, true);
// level-up popup: shown once per new level, when no sheet is open (waits otherwise)
let lvBusy = 0;
function lvCheck() {
  const l = level(); if (!P.lvSeen) { P.lvSeen = l; return; } if (l <= P.lvSeen || lvBusy) return; lvBusy = 1;
  const show = () => { if ($('#modal').classList.contains('on') || roomShown()) { setTimeout(show, 3000); return; }
    P.lvSeen = l; lvBusy = 0; const c = modal(`<div class="lvup"><div class="lvrays"></div><div class="lvbadge"><small>LEVEL</small><b>${l}</b></div><h2>${t('ترقية المستوى!')}</h2><p>${t('وصلت إلى المستوى {n}', { n: l })}</p>
      <div class="lvrw"><span><span class="gem"></span>+5</span></div><button class="btn-gold" data-mclose>${t('رائع')}</button></div>`, 'lvmodal');
    sound('win'); confetti(); on($('[data-mclose]', c), 'click', () => { closeModal(); save(); }); };
  setTimeout(show, 1200);
}
onSave(() => { backupSoon(); lvCheck(); mirror(() => JSON.stringify(P)); });
setTimeout(() => { if (!$('#modal').classList.contains('on') && !roomShown()) leagueResult(); }, 6000);
document.addEventListener('visibilitychange', () => { if (document.hidden && cloud.user) backupNow(); });
RM.blocked = (u) => P.blocked.includes(u);
// in the background (another app, screen off) the majlis keeps going: voice, the shared screen and the chat.
// Android needs a foreground service for that (a small notification); it runs only while you are in a majlis or a room.
let bgWant = false;
setInterval(() => { const w = !!MJ.rid || roomShown(); if (w === bgWant) return; bgWant = w; try { if (window.LammaAudio && window.LammaAudio.bg) window.LammaAudio.bg(w); } catch (e) { /* browser */ } }, 2000);
window.__lamma = { act, leave, RM, P, GAMES, render, SOC, MJ, MM, BZ, mjOpen, mjSet: setRoom };
applyDir();
applyTheme();
splash();
startIcons3D();
// developer mode (?dev in the link, or localStorage lamma_dev=1): a small FPS and memory meter in the corner
if (/[?&]dev\b/.test(location.search) || localStorage.getItem('lamma_dev') === '1') {
  const m = document.createElement('div'); m.id = 'fpsm'; document.body.appendChild(m);
  let n = 0, t0 = performance.now(), low = 99;
  const f = (now) => { n++; if (now - t0 >= 1000) { const fps = Math.round((n * 1000) / (now - t0)); low = Math.min(low, fps); const mem = performance.memory ? ' · ' + Math.round(performance.memory.usedJSHeapSize / 1048576) + 'MB' : ''; m.textContent = fps + ' fps (min ' + low + ')' + mem + ' · ' + document.querySelectorAll('canvas').length + ' cv'; n = 0; t0 = now; } requestAnimationFrame(f); };
  requestAnimationFrame(f); m.onclick = () => { low = 99; };
}
render();
socialStart(); setTimeout(() => warmPhotos(fillPhoto), 2500);
restoreIfLost().then((back) => { if (back) { location.reload(); return; } if (!P.name) gate(); else { mirror(() => JSON.stringify(P)); if (!P.sex || !P.birth) editProfile(true); else bdayCheck(); } });
setTimeout(() => updateCheck(P, save), SPLASH_MS + 300);
// the gift card (roomfx.js) now names the sender and receiver; no title banner over the 3D show

// ------------------------------------------------ online search screen
// "balanced lobby" chip: stake tier, expected pool and (when the opponent is known) how close the skill scores are
function balHtml(scores) {
  const stk = Math.min(P.stake || 0, P.coins), n = MM.n === 4 || (G4() && G4().only4) ? 4 : 2, L = lobbyInfo(stk, n, scores);
  return `<div class="bal ${scores && !L.ok ? 'wide' : ''}"><b>⚖️ ${t('لوبي متوازن')}</b><span>${L.tier ? t('الشريحة: {t}', { t: t(L.tier) }) + ' · ' + t('الـ Pool المتوقع: {p} عملة', { p: fmt(L.pool) }) : t('مباراة ودية بلا رهان')}</span><small>${scores ? t('مستواك {a} · منافسك {b}', { a: L.my, b: scores[1] == null ? '?' : scores[1] }) : t('نطاق البحث ±{n} نقطة مهارة', { n: MM.br || 10 })}</small></div>`;
}
const G4 = () => GAMES.find((g) => g.id === MM.gid);
function mmUi(k) {
  if (k === 'start') { closeModal(); render(); return; }
  const G = GAMES.find((g) => g.id === MM.gid); if (!G) return;
  const secs = Math.floor((Date.now() - MM.t0) / 1000), f = MM.found;
  if (k === 'tick' && $('#modal.on .mmx') && !f) { const e = $('[data-mmt]'); if (e) e.textContent = secs + 's'; const bl = $('#modal .mmx .bal small'); if (bl) bl.textContent = t('نطاق البحث ±{n} نقطة مهارة', { n: MM.br || 10 }); return; }
  const c = modal(`<div class="mmx"><div class="mm-game">${art(G.id)}<b>${t(G.name)}</b></div>
    <div class="mm-vs"><div class="mm-p">${avHtml({ ...me(), sex: P.sex, photo: P.photo }, 76)}<small>${esc(me().name)}</small></div><em>VS</em>
      <div class="mm-p ${f ? 'got' : 'look'}">${f ? avHtml({ ...f, av: '' }, 76) : '<span class="mm-q">?</span>'}<small>${f ? `${esc(f.flag || '')} ${esc(f.name)}` : t('جارٍ البحث…')}</small></div></div>
    <p class="mm-st">${f ? t('وجدنا لاعباً! المباراة تبدأ') : t('نبحث عن لاعب متصل…')} <b data-mmt>${f ? '' : secs + 's'}</b></p>${balHtml(f ? [MM.sk, MM.osk] : null)}
    ${f ? '' : `<button class="btn-ghost sm" data-mmx>${t('إلغاء')}</button>`}</div>`, 'sticky mmodal');
  const x = $('[data-mmx]', c); if (x) on(x, 'click', () => { cancelMatch(); closeModal(); });
}
