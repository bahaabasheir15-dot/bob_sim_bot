// The profile page ("صفحتي"): a short bio and posts (text and/or a picture) that friends can like and comment on.
// Stored like the rest of the social data: the page is a retained message on the public brokers (w/<uid>), every
// picture its own message (wi/<uid>/<post>), every like (wl/<owner>/<post>/<who>) and comment (wc/<owner>/<post>/<id>)
// its own retained message, so nobody has to rewrite someone else's data. The page owner can delete any comment.
// Text passes the word guard (textguard.js) before it is posted.
import { P, save, me } from './econ.js';
import { sub, pub, topic, SOC, publishMe } from './social.js';
import { badText, BAD_MSG } from './textguard.js';
import { t } from './i18n.js';
import { esc } from './games/util.js';

let U = null; // { avHtml, toast, sound, ago, modal, closeModal, ask, openProfile }
export function wallInit(u) { U = u; SOC.wallUp = () => setTimeout(() => wallPublish(!sentAll), 1500); }
let sentAll = false; // the pictures are sent again once per session (a public broker may have dropped them)
const MAX_POSTS = 20, MAX_IMG = 70000;
const mine = () => { if (!P.wall || typeof P.wall !== 'object') P.wall = { bio: '', posts: [] }; if (!Array.isArray(P.wall.posts)) P.wall.posts = []; return P.wall; };
const okImg = (d) => typeof d === 'string' && d.length <= MAX_IMG * 1.4 && /^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/.test(d);
const okId = (x) => /^[a-z0-9]{4,16}$/.test(String(x || ''));
const okUid = (u) => /^\d{6,10}$/.test(String(u || ''));

// ---- what is published about my page
export function wallPublish(all) {
  const w = mine(); if (all) sentAll = true;
  pub(topic('w/' + P.uid), { bio: w.bio || '', posts: w.posts.slice(0, MAX_POSTS).map((x) => ({ id: x.id, x: x.x || '', t: x.t, img: x.img ? 1 : 0 })), name: me().name, t: Date.now() });
  for (const x of w.posts) if (x.img && (all || !x.pubImg)) { pub(topic('wi/' + P.uid + '/' + x.id), { d: x.img }); x.pubImg = 1; }
  save();
}
export function setBio(txt) {
  const v = String(txt || '').trim().slice(0, 160); const bad = badText(v); if (bad) return BAD_MSG[bad];
  mine().bio = v; save(); wallPublish(); publishMe(); return '';
}
export function addPost(txt, img) {
  const x = String(txt || '').trim().slice(0, 500); if (!x && !img) return 'اكتب شيئاً أو أضف صورة';
  const bad = badText(x); if (bad) return BAD_MSG[bad];
  const w = mine(); const post = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), x, t: Date.now() };
  if (img) { if (!okImg(img)) return 'هذه الصورة كبيرة جداً'; post.img = img; }
  w.posts.unshift(post);
  for (const old of w.posts.splice(MAX_POSTS)) { if (old.img) pub(topic('wi/' + P.uid + '/' + old.id), null); }
  save(); wallPublish(); return '';
}
export function delPost(id) {
  const w = mine(), i = w.posts.findIndex((x) => x.id === id); if (i < 0) return;
  const [x] = w.posts.splice(i, 1); if (x.img) pub(topic('wi/' + P.uid + '/' + id), null);
  const st = VIEW && VIEW.uid === P.uid ? VIEW : null;
  if (st) { for (const u of st.likes[id] || []) pub(topic(`wl/${P.uid}/${id}/${u}`), null); for (const c of (st.cm[id] || new Map()).keys()) pub(topic(`wc/${P.uid}/${id}/${c}`), null); }
  save(); wallPublish();
}

// ---- reading a page (mine or someone else's): one page is watched at a time
let VIEW = null, offs = [], redraw = 0;
function unwatch() { for (const f of offs) try { f(); } catch (e) { /* gone */ } offs = []; VIEW = null; }
function soon() { clearTimeout(redraw); redraw = setTimeout(draw, 120); }
function watch(uid) {
  if (VIEW && VIEW.uid === uid) return; unwatch();
  VIEW = { uid, got: false, bio: '', posts: [], likes: {}, cm: {}, img: {}, watched: new Set() };
  if (uid === P.uid) { const w = mine(); VIEW.got = true; VIEW.bio = w.bio; VIEW.posts = w.posts.map((x) => ({ id: x.id, x: x.x, t: x.t, img: x.img ? 1 : 0 })); for (const x of w.posts) if (x.img) VIEW.img[x.id] = x.img; for (const x of VIEW.posts) watchPost(x); }
  else offs.push(sub(topic('w/' + uid), (d) => {
    if (!VIEW || VIEW.uid !== uid) return; VIEW.got = true;
    if (!d) { VIEW.bio = ''; VIEW.posts = []; soon(); return; }
    VIEW.bio = String(d.bio || '').slice(0, 160);
    VIEW.posts = (Array.isArray(d.posts) ? d.posts : []).filter((x) => x && okId(x.id)).slice(0, MAX_POSTS).map((x) => ({ id: x.id, x: String(x.x || '').slice(0, 500), t: +x.t || 0, img: x.img ? 1 : 0 }));
    for (const x of VIEW.posts) watchPost(x); soon();
  }));
  setTimeout(() => { if (VIEW && VIEW.uid === uid && !VIEW.got) { VIEW.got = true; soon(); } }, 3500);
}
function watchPost(x) {
  const uid = VIEW.uid; if (VIEW.watched.has(x.id)) return; VIEW.watched.add(x.id);
  VIEW.likes[x.id] = new Set(); VIEW.cm[x.id] = new Map();
  offs.push(sub(topic(`wl/${uid}/${x.id}/+`), (d, tp) => { if (!VIEW || VIEW.uid !== uid) return; const u = tp.split('/').pop(); if (!okUid(u)) return; const s = VIEW.likes[x.id]; if (d && d.l) s.add(u); else s.delete(u); soon(); }));
  offs.push(sub(topic(`wc/${uid}/${x.id}/+`), (d, tp) => {
    if (!VIEW || VIEW.uid !== uid) return; const cid = tp.split('/').pop(), m = VIEW.cm[x.id];
    if (!d || !okUid(d.u) || !cid.startsWith(d.u + '_') || P.blocked.includes(d.u)) { m.delete(cid); soon(); return; }
    m.set(cid, { u: d.u, n: String(d.n || '').slice(0, 24), x: String(d.x || '').slice(0, 300), t: +d.t || 0 }); soon();
  }));
  if (x.img && !VIEW.img[x.id]) offs.push(sub(topic(`wi/${uid}/${x.id}`), (d) => { if (!VIEW || VIEW.uid !== uid) return; if (d && okImg(d.d)) { VIEW.img[x.id] = d.d; soon(); } }));
}
function like(pid) {
  const s = VIEW.likes[pid]; if (!s) return; const on = !s.has(P.uid);
  if (on) s.add(P.uid); else s.delete(P.uid);
  pub(topic(`wl/${VIEW.uid}/${pid}/${P.uid}`), on ? { l: 1, t: Date.now() } : null); U.sound(on ? 'pop' : 'tap'); soon();
}
function comment(pid, txt) {
  const x = String(txt || '').trim().slice(0, 300); if (!x) return '';
  const bad = badText(x); if (bad) return BAD_MSG[bad];
  const cid = P.uid + '_' + Date.now().toString(36), c = { u: P.uid, n: me().name, x, t: Date.now() };
  VIEW.cm[pid].set(cid, c); pub(topic(`wc/${VIEW.uid}/${pid}/${cid}`), c); soon(); return '';
}
function delComment(pid, cid) { const m = VIEW.cm[pid]; if (!m) return; m.delete(cid); pub(topic(`wc/${VIEW.uid}/${pid}/${cid}`), null); soon(); }

// ---- drawing
let open = {}; // post id -> comments shown
function postHtml(x) {
  const own = VIEW.uid === P.uid, likes = VIEW.likes[x.id] || new Set(), cm = [...(VIEW.cm[x.id] || new Map()).entries()].sort((a, b) => a[1].t - b[1].t);
  const who = own ? me() : VIEW.who || { name: VIEW.name || '' };
  return `<article class="wpost" data-wp="${x.id}"><header>${U.avHtml(who, 36)}<span><b>${esc(who.name || '')}</b><small>${U.ago(x.t)}</small></span>${own ? `<button class="wdel" data-wdel="${x.id}" aria-label="${t('احذف المنشور')}">⋯</button>` : ''}</header>
    ${x.x ? `<p class="wtx" dir="auto">${esc(x.x)}</p>` : ''}${x.img ? (VIEW.img[x.id] ? `<img class="wimg" src="${VIEW.img[x.id]}" alt="">` : '<div class="wimg ld"></div>') : ''}
    ${likes.size || cm.length ? `<div class="wcnt"><span>${likes.size ? `<i class="whrt">❤</i> ${likes.size}` : ''}</span><span>${cm.length ? t('{n} تعليق', { n: cm.length }) : ''}</span></div>` : ''}
    <footer><button class="wlk${likes.has(P.uid) ? ' on' : ''}" data-wlike="${x.id}">${likes.has(P.uid) ? '❤' : '♡'} ${t('أعجبني')}</button><button class="wcm" data-wcm="${x.id}">💬 ${t('تعليق')}</button></footer>
    ${open[x.id] ? `<div class="wcms">${cm.map(([cid, c]) => `<div class="wc"><div class="wc-b"><b data-wu="${esc(c.u)}">${esc(c.n)}</b><span dir="auto">${esc(c.x)}</span></div><small>${U.ago(c.t)}</small>${own || c.u === P.uid ? `<button data-wcdel="${x.id}:${esc(cid)}" aria-label="${t('احذف')}">✕</button>` : ''}</div>`).join('') || `<p class="note">${t('لا توجد تعليقات بعد')}</p>`}
      <form class="wcf" data-wcf="${x.id}"><input maxlength="300" placeholder="${t('اكتب تعليقاً…')}" data-wci><button class="btn-gold sm">${t('أرسل')}</button></form></div>` : ''}</article>`;
}
function pageHtml() {
  if (!VIEW) return ''; const own = VIEW.uid === P.uid;
  // a WhatsApp-style status card, then a Facebook-style composer that opens when tapped
  const meAv = U.avHtml(own ? P : VIEW.who || {}, 42);
  const status = own && BIOED
    ? `<div class="wst ed">${meAv}<div class="wst-b"><small>${t('الحالة')}</small><textarea maxlength="160" rows="2" placeholder="${t('اكتب نبذة قصيرة عنك…')}" data-wbio>${esc(VIEW.bio)}</textarea>
        <div class="wst-r"><button class="wpill" data-wbiox>${t('إلغاء')}</button><button class="wpill gold" data-wbios>${t('احفظ')}</button></div></div></div>`
    : (VIEW.bio || own) ? `<div class="wst"${own ? ' data-wbioe' : ''}>${meAv}<div class="wst-b"><small>${t('الحالة')}</small><p dir="auto"${VIEW.bio ? '' : ' class="dim"'}>${esc(VIEW.bio) || t('اكتب نبذة قصيرة عنك…')}</p></div>${own ? '<i class="wst-e">✎</i>' : ''}</div>` : '';
  const comp = !own ? '' : COMPOSE || NEWIMG
    ? `<form class="wnew" data-wnew><div class="wnew-h">${U.avHtml(P, 36)}<b>${esc(P.name || '')}</b></div><textarea maxlength="500" rows="3" placeholder="${t('بماذا تفكر؟')}" data-wtx></textarea>${NEWIMG ? `<div class="wprev"><img src="${NEWIMG}" alt=""><button type="button" data-wimgx>✕</button></div>` : ''}
        <div class="wrow"><button type="button" class="wpill" data-wimg>🖼 ${t('صورة')}</button><span></span><button type="button" class="wpill" data-wnewx>${t('إلغاء')}</button><button class="wpill gold">${t('انشر')}</button></div><small class="note">${t('الكلام المسيء أو غير اللائق أو السياسي لا يُنشر')}</small></form>`
    : `<div class="wcomp">${U.avHtml(P, 36)}<button class="wcomp-in" data-wnewo>${t('بماذا تفكر؟')}</button><button class="wcomp-ph" data-wimg aria-label="${t('صورة')}">🖼</button></div>`;
  const head = status + comp;
  const list = !VIEW.got ? '<div class="spin"></div>' : VIEW.posts.length ? VIEW.posts.map(postHtml).join('') : `<p class="note wempty">${own ? t('لم تنشر شيئاً بعد.. اكتب أول منشور') : t('لم ينشر شيئاً بعد')}</p>`;
  return head + `<div class="wlist">${list}</div>`;
}
let HOST = null, NEWIMG = '', BIOED = false, COMPOSE = false;
function draw() {
  if (!HOST || !HOST.isConnected) { HOST = null; return; }
  const ae = document.activeElement; if (ae && HOST.contains(ae) && ae.matches('input,textarea')) { redraw = setTimeout(draw, 800); return; } // not while typing
  const box = HOST.closest('.card') || document.getElementById('page'), y = box ? box.scrollTop : 0;
  HOST.innerHTML = pageHtml(); if (box) box.scrollTop = y;
}
// put the page of uid into host (an element); who = { name, av, photo, frame ... } for someone else's page
export function wallMount(host, uid, who) {
  watch(uid); if (who) { VIEW.who = who; VIEW.name = who.name; }
  HOST = host; host.classList.add('wall'); host.innerHTML = pageHtml();
  if (host._wired) return; host._wired = 1;
  host.addEventListener('click', async (e) => {
    const g = (s) => e.target.closest(s);
    let b;
    if ((b = g('[data-wlike]'))) { like(b.dataset.wlike); return; }
    if ((b = g('[data-wcm]'))) { open[b.dataset.wcm] = !open[b.dataset.wcm]; draw(); return; }
    if ((b = g('[data-wcdel]'))) { const [pid, cid] = b.dataset.wcdel.split(':'); delComment(pid, cid); return; }
    if ((b = g('[data-wdel]'))) { if (await U.confirm(t('احذف هذا المنشور؟'))) { delPost(b.dataset.wdel); VIEW = null; watch(P.uid); draw(); } return; }
    if (g('[data-wbios]')) { const err = setBio(host.querySelector('[data-wbio]').value); U.toast(err ? t(err) : t('تم الحفظ ✓')); if (!err) { VIEW.bio = mine().bio; BIOED = false; host.innerHTML = pageHtml(); } return; }
    if (g('[data-wbiox]')) { BIOED = false; host.innerHTML = pageHtml(); return; }
    if (g('[data-wbioe]')) { BIOED = true; host.innerHTML = pageHtml(); const ta = host.querySelector('[data-wbio]'); if (ta) ta.focus(); return; }
    if (g('[data-wnewo]')) { COMPOSE = true; host.innerHTML = pageHtml(); const ta = host.querySelector('[data-wtx]'); if (ta) ta.focus(); return; }
    if (g('[data-wnewx]')) { COMPOSE = false; NEWIMG = ''; host.innerHTML = pageHtml(); return; }
    if (g('[data-wimg]')) { pickImg((d) => { NEWIMG = d; const tx = host.querySelector('[data-wtx]'), v = tx ? tx.value : ''; host.innerHTML = pageHtml(); const n = host.querySelector('[data-wtx]'); if (n) n.value = v; }); return; }
    if (g('[data-wimgx]')) { NEWIMG = ''; const v = host.querySelector('[data-wtx]').value; host.innerHTML = pageHtml(); host.querySelector('[data-wtx]').value = v; return; }
    if ((b = g('[data-wu]')) && U.openProfile) { U.openProfile(b.dataset.wu); }
  });
  host.addEventListener('submit', (e) => {
    const f = e.target; e.preventDefault();
    if (f.matches('[data-wnew]')) { const err = addPost(f.querySelector('[data-wtx]').value, NEWIMG); if (err) { U.toast(t(err)); return; } NEWIMG = ''; COMPOSE = false; U.sound('chime'); U.toast(t('تم النشر ✓')); VIEW = null; watch(P.uid); host.innerHTML = pageHtml(); return; }
    if (f.matches('[data-wcf]')) { const i = f.querySelector('[data-wci]'), err = comment(f.dataset.wcf, i.value); if (err) { U.toast(t(err)); return; } i.value = ''; i.blur(); draw(); }
  });
}
export function wallClose() { unwatch(); HOST = null; }
// a picture from the phone, made smaller (max 720 px, under ~70 KB)
function pickImg(done) {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
  inp.onchange = () => {
    const f = inp.files && inp.files[0]; if (!f) return; const rd = new FileReader();
    rd.onload = () => { const img = new Image(); img.onload = () => {
      let S = 720; let d = '';
      for (let k = 0; k < 4; k++) {
        const sc = Math.min(1, S / Math.max(img.width, img.height)), cv = document.createElement('canvas'); cv.width = Math.round(img.width * sc); cv.height = Math.round(img.height * sc);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        let q = 0.78; d = cv.toDataURL('image/jpeg', q); while (d.length > MAX_IMG * 1.33 && q > 0.35) { q -= 0.1; d = cv.toDataURL('image/jpeg', q); }
        if (d.length <= MAX_IMG * 1.33) break; S = Math.round(S * 0.75);
      }
      if (d.length > MAX_IMG * 1.33) { U.toast(t('هذه الصورة كبيرة جداً')); return; } done(d);
    }; img.onerror = () => U.toast(t('هذه الصورة غير صالحة')); img.src = rd.result; };
    rd.readAsDataURL(f);
  };
  inp.click();
}
