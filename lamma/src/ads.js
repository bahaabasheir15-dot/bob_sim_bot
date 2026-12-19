// Rewarded ads. On the phone: Google AdMob with the app's real ad unit. The owner's own phone is switched to
// Google's test ads (hidden switch in settings) so the account is never flagged for self-clicks.
// In a browser: a short pretend ad so everything can be tried.
import { Capacitor } from '@capacitor/core';
import { AdMob } from '@capacitor-community/admob';

export const AD_UNIT = 'ca-app-pub-3490411768228502/5544454108';
const TKEY = 'lamma_test_ads';
export const testAds = () => { try { return localStorage.getItem(TKEY) === '1'; } catch (e) { return false; } };
export function setTestAds(on) { try { localStorage.setItem(TKEY, on ? '1' : '0'); } catch (e) { /* ignore */ } }
let ready = null;
const native = () => { try { return Capacitor.isNativePlatform(); } catch (e) { return false; } };
async function init() { if (!ready) ready = AdMob.initialize({}).catch(() => {}); return ready; }

export async function showRewarded(fake) {
  if (native()) {
    try {
      await init();
      await AdMob.prepareRewardVideoAd({ adId: AD_UNIT, isTesting: testAds() });
      const r = await AdMob.showRewardVideoAd();
      return !!r;
    } catch (e) { return false; }
  }
  return fake ? fake() : true;
}
