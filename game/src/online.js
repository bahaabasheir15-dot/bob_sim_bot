// Online accounts (Firebase): email + password, a unique player name, a profile picture everyone sees,
// and the game save kept in the cloud.
import { initializeApp } from 'firebase/app';
import { initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, onAuthStateChanged, connectAuthEmulator, sendPasswordResetEmail } from 'firebase/auth';
import { initializeFirestore, connectFirestoreEmulator, doc, getDoc, setDoc, runTransaction, collection, query, orderBy, limit, getDocs } from 'firebase/firestore';
import { FIREBASE } from './firebase-config.js';
import { cleanAvatar } from './avatar.js';

const CFG = (typeof window !== 'undefined' && window.NILE_FB) || FIREBASE;
export const online = { on: !!(CFG && CFG.apiKey), ready: false, user: null, player: null };
let auth, db;

export function initOnline(onUser) {
  if (!online.on) { online.ready = true; return; }
  const app = initializeApp(CFG);
  auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
  db = initializeFirestore(app, { experimentalAutoDetectLongPolling: true });
  if (CFG.emulator) { connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); connectFirestoreEmulator(db, '127.0.0.1', 8080); }
  onAuthStateChanged(auth, async (u) => {
    online.user = u; online.player = null;
    if (u) { try { online.player = await getPlayer(u.uid); } catch (e) { /* offline */ } }
    online.ready = true; onUser(u);
  });
}

// names: trimmed, single spaces; the key folds case and the Arabic letter forms that look alike
export const cleanName = (n) => String(n || '').trim().replace(/\s+/g, ' ');
export const nameKey = (n) => cleanName(n).toLowerCase().replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ /g, '_');
export function nameError(n) {
  const c = cleanName(n);
  if (c.length < 3) return 'الاسم لازم يبقى 3 حروف على الأقل';
  if (c.length > 16) return 'الاسم لازم يبقى 16 حرف بالكتير';
  if (!/^[\p{L}\p{N}_ ]+$/u.test(c)) return 'الاسم حروف وأرقام بس (من غير رموز)';
  return '';
}
export function errText(e) {
  const c = (e && e.code) || '', m = (e && e.message) || '';
  if (m === 'TAKEN') return 'الاسم ده محجوز للاعب تاني، اختار اسم تاني';
  if (c.includes('email-already-in-use')) return 'الإيميل ده عليه حساب بالفعل. ادخل بيه من "دخول"';
  if (c.includes('invalid-email')) return 'الإيميل مكتوب غلط';
  if (c.includes('weak-password')) return 'الباسورد لازم 6 حروف أو أرقام على الأقل';
  if (c.includes('invalid-credential') || c.includes('wrong-password') || c.includes('user-not-found') || c.includes('invalid-login')) return 'الإيميل أو الباسورد غلط';
  if (c.includes('too-many-requests')) return 'محاولات كتير، استنى شوية وجرب تاني';
  if (c.includes('network') || c.includes('unavailable')) return 'مفيش نت، اتأكد من الاتصال وجرب تاني';
  if (c.includes('permission-denied')) return 'السيرفر رفض الطلب';
  return m && /[؀-ۿ]/.test(m) ? m : 'حصلت مشكلة، جرب تاني';
}

// the level rides inside the picture map, so the server rules stay the same
const withLv = (a, lv) => Object.assign(cleanAvatar(a), { lv: Math.max(1, Math.min(99, Math.floor(Number(lv) || 1))) });
export async function getPlayer(uid) {
  const s = await getDoc(doc(db, 'players', uid));
  return s.exists() ? s.data() : null;
}
export async function nameFree(name) {
  const s = await getDoc(doc(db, 'names', nameKey(name)));
  return !s.exists() || s.data().uid === (online.user && online.user.uid);
}
// take a name (or change to a new one) in one transaction, so two players can never end up with the same name
export async function claimName(name, avatar, stats) {
  const uid = online.user.uid, key = nameKey(name), clean = cleanName(name);
  await runTransaction(db, async (tx) => {
    const nref = doc(db, 'names', key), pref = doc(db, 'players', uid);
    const n = await tx.get(nref), p = await tx.get(pref);
    if (n.exists() && n.data().uid !== uid) throw new Error('TAKEN');
    const old = p.exists() ? p.data() : {};
    if (old.nameLower && old.nameLower !== key) tx.delete(doc(db, 'names', old.nameLower));
    if (!n.exists()) tx.set(nref, { uid });
    tx.set(pref, {
      name: clean, nameLower: key, avatar: withLv(avatar || old.avatar, (stats && stats.lv) || (old.avatar && old.avatar.lv) || 1),
      earned: (stats && stats.earned) || old.earned || 0, heists: (stats && stats.heists) || old.heists || 0,
      best: (stats && stats.best) || old.best || 0, base: (stats && stats.base) || old.base || 0, t: Date.now(),
    });
  });
  online.player = await getPlayer(uid);
}
export async function register(email, pass, name, avatar, stats) {
  const err = nameError(name); if (err) throw new Error(err);
  if (!(await nameFree(name))) throw new Error('TAKEN');
  await createUserWithEmailAndPassword(auth, email.trim(), pass);
  online.user = auth.currentUser;
  await claimName(name, avatar, stats);
}
export async function login(email, pass) {
  await signInWithEmailAndPassword(auth, email.trim(), pass);
  online.user = auth.currentUser; online.player = await getPlayer(online.user.uid);
}
export const logout = () => signOut(auth);
export const resetPass = (email) => sendPasswordResetEmail(auth, email.trim());

export async function setAvatar(avatar) {
  if (!online.player) return;
  const p = Object.assign({}, online.player, { avatar: withLv(avatar, online.player.avatar && online.player.avatar.lv), t: Date.now() });
  await setDoc(doc(db, 'players', online.user.uid), p); online.player = p;
}
export async function pushStats(stats) {
  if (!online.user || !online.player) return;
  const { lv, ...rest } = stats;
  const p = Object.assign({}, online.player, rest, { avatar: withLv(online.player.avatar, lv), t: Date.now() });
  await setDoc(doc(db, 'players', online.user.uid), p); online.player = p;
}
export async function cloudLoad() {
  const s = await getDoc(doc(db, 'saves', online.user.uid));
  if (!s.exists()) return null;
  try { return { save: JSON.parse(s.data().data), t: s.data().t || 0 }; } catch (e) { return null; }
}
export async function cloudSave(save) {
  if (!online.user) return;
  await setDoc(doc(db, 'saves', online.user.uid), { data: JSON.stringify(save), t: save.savedAt || Date.now() });
}
export async function topPlayers(n = 50) {
  const q = query(collection(db, 'players'), orderBy('earned', 'desc'), limit(n));
  return (await getDocs(q)).docs.map((d) => Object.assign({ uid: d.id }, d.data()));
}
