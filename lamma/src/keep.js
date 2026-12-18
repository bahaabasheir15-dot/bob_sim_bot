// The account kept on the phone. The profile lives in the WebView's localStorage, which an app update keeps
// (same package, same signing key). As a second copy it is also written to the app's own Preferences
// (Android SharedPreferences): if the WebView storage is ever empty while that copy exists, it is put back.
// Both are removed only by "delete account" or by uninstalling the app (or "clear data" in Android settings).
import { Preferences } from '@capacitor/preferences';
import { Capacitor } from '@capacitor/core';

const K = 'lamma_profile_v1';
const native = () => { try { return Capacitor.isNativePlatform(); } catch (e) { return false; } };
export async function restoreIfLost() {
  if (!native()) return false;
  try {
    if (localStorage.getItem(K)) return false;
    const { value } = await Preferences.get({ key: K });
    if (value && value.length > 20) { localStorage.setItem(K, value); return true; }
  } catch (e) { /* plugin missing: nothing to restore */ }
  return false;
}
let tm = 0;
export function mirror(get) {
  if (!native()) return; clearTimeout(tm);
  tm = setTimeout(() => { try { Preferences.set({ key: K, value: get() }).catch(() => {}); } catch (e) { /* plugin missing */ } }, 1200);
}
export async function forget() { if (!native()) return; try { clearTimeout(tm); await Preferences.remove({ key: K }); await Preferences.remove({ key: 'lamma_acct' }); } catch (e) { /* plugin missing */ } }
// the Google address last used on this phone (shown on the start page: "continue as ...")
export async function lastAcct() { if (!native()) { try { return localStorage.getItem('lamma_acct') || ''; } catch (e) { return ''; } } try { return (await Preferences.get({ key: 'lamma_acct' })).value || ''; } catch (e) { return ''; } }
export function setAcct(email) { try { localStorage.setItem('lamma_acct', email || ''); } catch (e) { /* blocked */ } if (native()) try { Preferences.set({ key: 'lamma_acct', value: email || '' }).catch(() => {}); } catch (e) { /* plugin missing */ } }
