// Account with Gmail + the profile saved in the cloud (Firebase, the same project as DASH GRAB).
// The save of a player sits in lamma_saves/{firebase uid}; the Firestore rules let only its owner read or write it.
// On the phone Google sign-in is native (Google does not allow it inside a web view); in a browser it is a popup.
import { initializeApp } from 'firebase/app';
import { initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, browserPopupRedirectResolver, GoogleAuthProvider, signInWithCredential, signInWithPopup, signOut, onAuthStateChanged } from 'firebase/auth';
import { initializeFirestore, doc, getDoc, setDoc, deleteDoc } from 'firebase/firestore';
import { Capacitor } from '@capacitor/core';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';

const CFG = {
  apiKey: 'AIzaSyAapNjJmY-GKAbd8Gc0g5D-I5yxNL7Uono',
  authDomain: 'mfi-beboo.firebaseapp.com',
  projectId: 'mfi-beboo',
  storageBucket: 'mfi-beboo.firebasestorage.app',
  messagingSenderId: '949019113017',
  appId: '1:949019113017:web:1e774ddbfabfae3f50ffe8',
};
const COL = 'lamma_saves', MAX = 650000;
export const cloud = { user: null, ready: false, last: 0, busy: false, err: '', owner: false };
// The game owner: only this Google account gets the owner panel (add gems / coins). Only a hash of the address is
// kept here, never the address itself. It must be a Google sign-in that Google has verified.
const OWNER_HASH = 'cadf7d58595aeba16389cfd0dfa009f26e880e1ac94c67581cb37751b1c7c64a';
async function checkOwner(u) {
  try {
    if (!u.email || !u.emailVerified) return false;
    if (!(u.providerData || []).some((p) => p && p.providerId === 'google.com')) return false;
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(u.email.trim().toLowerCase()));
    const hex = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
    return hex === OWNER_HASH;
  } catch (e) { return false; }
}
let auth, db, timer = 0, getData = null, onChange = () => {};

function init() {
  if (auth) return;
  const app = initializeApp(CFG, 'lamma');
  auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence], popupRedirectResolver: browserPopupRedirectResolver });
  db = initializeFirestore(app, { experimentalAutoDetectLongPolling: true });
  onAuthStateChanged(auth, (u) => {
    cloud.user = u ? { uid: u.uid, email: u.email || '', name: u.displayName || '' } : null; cloud.ready = true; cloud.owner = false; onChange();
    if (u) checkOwner(u).then((ok) => { if (ok && cloud.user && cloud.user.uid === u.uid) { cloud.owner = true; onChange(); } });
  });
}
// data() returns the profile JSON string to back up; change() is called when the account state changes
export function cloudInit(data, change) { getData = data; onChange = change || onChange; try { init(); } catch (e) { cloud.err = String(e && e.message); } }

export function errText(e) {
  const c = String((e && (e.code || e.message)) || '');
  if (/cancel|closed-by-user|popup-closed|12501|canceled/i.test(c)) return 'أُلغي';
  if (/network|unavailable|offline/i.test(c)) return 'لا يوجد اتصال، تأكد من الإنترنت وحاول مرة أخرى';
  if (/not.?implemented|not available|unimplemented/i.test(c)) return 'تسجيل الدخول غير مفعّل في هذه النسخة بعد';
  if (/permission/i.test(c)) return 'رفض الخادم الطلب';
  if (/developer|10:|DEVELOPER_ERROR|No credentials/i.test(c)) return 'تسجيل الدخول بجوجل غير مضبوط في Firebase بعد';
  return 'حدثت مشكلة، حاول مرة أخرى' + (c ? ' (' + c.slice(0, 60) + ')' : '');
}

// sign in with Google; returns the cloud save found for this account (or null)
export async function signInGoogle() {
  init();
  if (Capacitor.isNativePlatform()) {
    const r = await FirebaseAuthentication.signInWithGoogle({ skipNativeAuth: true });
    const tok = r && r.credential && r.credential.idToken; if (!tok) throw new Error('no token');
    await signInWithCredential(auth, GoogleAuthProvider.credential(tok));
  } else {
    await signInWithPopup(auth, new GoogleAuthProvider());
  }
  return fetchSave();
}
export async function fetchSave() {
  if (!auth || !auth.currentUser) return null;
  const s = await getDoc(doc(db, COL, auth.currentUser.uid));
  return s.exists() ? s.data() : null;
}
export async function backupNow() {
  if (!auth || !auth.currentUser || !getData) return false;
  const data = getData(); if (data.length > MAX) { cloud.err = 'الملف كبير جداً على الحفظ'; return false; }
  cloud.busy = true;
  try { await setDoc(doc(db, COL, auth.currentUser.uid), { data, t: Date.now() }); cloud.last = Date.now(); cloud.err = ''; return true; } catch (e) { cloud.err = errText(e); return false; } finally { cloud.busy = false; }
}
// a few seconds after each change of the profile
export function backupSoon() { if (!cloud.user) return; clearTimeout(timer); timer = setTimeout(backupNow, 6000); }
// delete the saved profile from the cloud, then the Google sign-in for this app; returns false if the save could not be removed
export async function deleteCloud() {
  clearTimeout(timer); getData = null;
  if (!auth || !auth.currentUser) return true;
  let ok = true;
  try { await deleteDoc(doc(db, COL, auth.currentUser.uid)); } catch (e) { try { await setDoc(doc(db, COL, auth.currentUser.uid), { data: '', t: Date.now(), deleted: true }); } catch (e2) { ok = false; } }
  try { await auth.currentUser.delete(); } catch (e) { /* needs a fresh sign-in: signing out is enough, the save is gone */ }
  try { if (Capacitor.isNativePlatform()) await FirebaseAuthentication.signOut(); } catch (e) { /* plugin missing */ }
  try { if (auth) await signOut(auth); } catch (e) { /* signed out */ }
  return ok;
}
export async function signOutCloud() {
  clearTimeout(timer); if (cloud.user) await backupNow();
  try { if (Capacitor.isNativePlatform()) await FirebaseAuthentication.signOut(); } catch (e) { /* plugin missing */ }
  if (auth) await signOut(auth);
}
