// New-version page. The app reads lamma/update.json from the repository (raw GitHub, public):
//   latest: the newest build number (the CI run number = Android versionCode)
//   min:    builds below this cannot play any more (forced update, no "later" button)
//   url:    where the new APK (or later the Play Store page) is downloaded
//   size:   about how many MB, notes: { ar: [...], en: [...], it: [...] } the "what's new" list
// To tell players about a new version: raise "latest" in update.json and push. Nothing else.
// After an update the first start shows "updated, welcome back" with the same notes.
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { t, LANG } from './i18n.js';

const SRC = 'https://raw.githubusercontent.com/bahaabasheir15-dot/bob_sim_bot/ccr-44fb23d4-hm5y6z/lamma/update.json';
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function myBuild() {
  const fake = +localStorage.getItem('lamma_fake_build') || 0; // for tests in a browser
  if (fake) return fake;
  if (!Capacitor.isNativePlatform()) return 0;
  try { return +(await App.getInfo()).build || 0; } catch (e) { return 0; }
}
async function getInfo() {
  const ac = new AbortController(); const tm = setTimeout(() => ac.abort(), 8000);
  try { const r = await fetch(SRC + '?t=' + Date.now(), { cache: 'no-store', signal: ac.signal }); return r.ok ? await r.json() : null; } catch (e) { return null; } finally { clearTimeout(tm); }
}
const notesOf = (u) => { const n = (u && u.notes) || {}; return n[LANG] || n.ar || []; };
const verOf = (b) => '1.' + b;

function page(u, forced, done) {
  const el = document.createElement('div'); el.className = 'upd' + (forced ? ' forced' : '');
  const list = notesOf(u);
  el.innerHTML = `<div class="updin"><img class="updlogo" src="ui/br/logo.webp" alt="Lamma"><img class="updbox" src="ui/br/upd_box.webp" alt="">
    <h2>${t('تحديث جديد متاح!')}</h2><p>${t('نسخة جديدة من لمّة فيها ألعاب ومزايا جديدة.. حدّث الآن لتستمتع بكل الجديد.')}</p>
    <small class="updver">${t('الإصدار الجديد: {v}', { v: verOf(u.latest) })}${u.size ? ' · ' + t('الحجم تقريباً: {n} ميجا', { n: u.size }) : ''}</small>
    ${list.length ? `<div class="updnew"><b>${t('ما الجديد')}</b><ul>${list.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
    ${forced ? `<div class="updmust">${t('هذا التحديث ضروري لمتابعة اللعب')}</div>` : ''}
    <div class="updbar"><i></i></div><div class="updst"></div>
    <button class="btn-gold" data-updgo>${t('حدّث الآن')}</button>${forced ? '' : `<button class="btn-ghost" data-updno>${t('لاحقاً')}</button>`}</div>`;
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add('on'));
  const close = () => { el.classList.remove('on'); setTimeout(() => el.remove(), 350); };
  el.querySelector('[data-updgo]').onclick = () => {
    el.classList.add('dl'); el.querySelector('.updst').innerHTML = `${t('جاري تنزيل التحديث…')}<small>${t('بعد انتهاء التنزيل افتح الملف من الإشعارات وثبّته')}</small>`;
    const url = u.url || '';
    if (url) { if (Capacitor.isNativePlatform()) location.href = url; else window.open(url, '_blank'); }
  };
  const no = el.querySelector('[data-updno]');
  if (no) no.onclick = () => { done && done(); close(); };
  return el;
}

function welcomeBack(u, b) {
  const el = document.createElement('div'); el.className = 'upd ok';
  const list = notesOf(u);
  el.innerHTML = `<div class="updin"><img class="updlogo" src="ui/br/logo.webp" alt="Lamma"><img class="updbox" src="ui/br/upd_box.webp" alt="">
    <h2>${t('تم التحديث ✓')}</h2><p>${t('أهلاً بك من جديد')} · ${t('الإصدار {v}', { v: verOf(b) })}</p>
    ${list.length ? `<div class="updnew"><b>${t('ما الجديد')}</b><ul>${list.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
    <button class="btn-gold" data-updok>${t('هيا نلعب')}</button></div>`;
  document.body.appendChild(el); requestAnimationFrame(() => el.classList.add('on'));
  el.querySelector('[data-updok]').onclick = () => { el.classList.remove('on'); setTimeout(() => el.remove(), 350); };
}

// P: the profile (keeps the last build seen and the version the player said "later" to)
export async function updateCheck(P, save) {
  const b = await myBuild(); if (!b) return;
  const u = await getInfo();
  const was = +P.lastBuild || 0;
  if (was !== b) { P.lastBuild = b; save(); }
  if (u && +u.min && b < +u.min) { page(u, true); return; }
  if (u && +u.latest > b) {
    if (+P.updLater === +u.latest && Date.now() - (+P.updLaterT || 0) < 24 * 3600e3) return; // "later": ask again after a day
    page(u, false, () => { P.updLater = +u.latest; P.updLaterT = Date.now(); save(); });
    return;
  }
  if (was && b > was) welcomeBack(u || {}, b);
}

// the "check for updates" button in the settings: 'new' (the update page is shown), 'same', 'offline' or 'web'
export async function updateManual() {
  const b = await myBuild(); const u = await getInfo();
  if (!u) return { st: 'offline', b };
  if (!b) return { st: 'web', b, latest: +u.latest };
  if (+u.latest > b) { page(u, +u.min && b < +u.min); return { st: 'new', b, latest: +u.latest }; }
  return { st: 'same', b, latest: +u.latest };
}
export async function myVersion() { const b = await myBuild(); return b ? verOf(b) : ''; }
