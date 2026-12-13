// Rewarded ads. On the phone: Google AdMob (Google's TEST ads until the owner's AdMob account is set up).
// In a browser: a short pretend ad so everything can be tried.
import { Capacitor } from '@capacitor/core';
import { AdMob } from '@capacitor-community/admob';

const TEST_REWARDED = 'ca-app-pub-3940256099942544/5224354917';
export const AD_UNIT = (typeof window !== 'undefined' && window.LAMMA_AD_UNIT) || TEST_REWARDED;
let ready = null;
const native = () => { try { return Capacitor.isNativePlatform(); } catch (e) { return false; } };
async function init() { if (!ready) ready = AdMob.initialize({ initializeForTesting: AD_UNIT === TEST_REWARDED }).catch(() => {}); return ready; }

export async function showRewarded(fake) {
  if (native()) {
    try {
      await init();
      await AdMob.prepareRewardVideoAd({ adId: AD_UNIT, isTesting: AD_UNIT === TEST_REWARDED });
      const r = await AdMob.showRewardVideoAd();
      return !!r;
    } catch (e) { return false; }
  }
  return fake ? fake() : true;
}
