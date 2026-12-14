# Lamma Club — full source, build and signing guide

This folder is the complete source of the Lamma Club app (web app wrapped with Capacitor 7 for Android).
Keep the same build and signing steps below, or phones that have the app will refuse the update.

## 1. Project layout

| Path | What it is |
|---|---|
| `src/main.js` | App shell: pages, navigation, rooms, majlis screen, store, settings, leaderboards |
| `src/majlis.js` | Majlis voice rooms: seats, roles (owner / admin), mute / kick / remove, taps, gifts, saved support, battle numbers |
| `src/mjbuzz.js`, `src/games/buzz.js` | Buzzer quiz (2-player room and 2/4 players inside the majlis) |
| `src/games/*` | Games (football, ludo, domino, words, quiz, secret word, XO...) |
| `src/room.js` | 1-vs-1 game room (host runs the game, P2P or MQTT relay) |
| `src/social.js` | Friends, private chats (DM), leaderboard publishing, public cards |
| `src/econ.js` | Coins, gems, gifts (quantity, 50% share to the receiver), missions, rewards |
| `src/battle.js` | Monthly battle week (days 1-7), tiers bronze → legend |
| `src/cloud.js` | Google sign-in + cloud save (Firebase project `mfi-beboo`, Firestore `lamma_saves/{uid}`) |
| `src/screen.js` | Watch-together YouTube screen in the majlis |
| `src/LuxuryDesignEngine.js`, `src/gift3d.js` | 3D gifts (three.js). **Read `CLAUDE.md`: this engine is the base for every 3D visual.** |
| `src/i18n.js`, `src/i18n_dict.js` | Languages: Arabic (source text), English, Italian. Every new `t('...')` string needs en + it in `i18n_dict.js` |
| `index.html` | All CSS + the HTML shell |
| `assets/` | Icon, splash, gift images |
| `scripts/patch_android.py` | Patches the generated Android project: name, icons, splash, **signing key**, permissions, Firebase file |
| `android-keys/debug.keystore` | **The signing key of the APK. Never replace it.** |
| `firebase/firestore.rules` | Firestore rules (paste in the Firebase console) |
| `.github/workflows/lamma-android.yml` (repo root) | The CI that builds the APK and the Play bundle on every push to `lamma/` |
| `SPEC_social_systems_from_manus.md` | The social/economy spec written in Manus (mostly needs a server; see section 6) |

There is no server. Online features use public MQTT brokers (`mqtt` package) and PeerJS (WebRTC) for voice.
Every number (coins, gems, taps, battle) lives on the phone and is backed up to Firestore after Google sign-in.

## 2. Build the web app

Needs Node 22.

```bash
npm ci
./build.sh          # bundles src/main.js with esbuild into dist/ (app.js, index.html, fonts, icons)
```

Test in a browser: serve `dist/` (for example `python3 -m http.server -d dist 8765`) and open it.

## 3. Build the Android APK (same signature = installs as an update)

Needs Java 21 and Python 3 with Pillow.

```bash
# without google-services.json the Google sign-in plugin crashes the app on start, so remove it then:
[ -f google-services.json ] || { npm pkg delete "dependencies.@capacitor-firebase/authentication"; rm -rf node_modules/@capacitor-firebase; }
npx cap add android
npx cap sync android
pip install pillow
python3 scripts/patch_android.py android      # name, icons, splash, signing with android-keys/debug.keystore
cd android
mkdir -p ~/.android && cp ../android-keys/debug.keystore ~/.android/debug.keystore
# versionCode MUST be higher than the installed one. The last build sent to the user was versionCode 32 (versionName 1.32).
sed -i -E 's/versionCode [0-9]+/versionCode 100/; s/versionName "[^"]*"/versionName "1.100"/' app/build.gradle
chmod +x gradlew && ./gradlew assembleDebug
# result: android/app/build/outputs/apk/debug/app-debug.apk
```

Signing facts (do not change):
- Keystore `android-keys/debug.keystore`, alias `androiddebugkey`, store password `android`, key password `android`.
- SHA-1 `14:E8:7C:3B:6E:91:45:47:7D:DB:06:D4:62:4F:D9:2D:EA:55:D2:45` (this SHA-1 is registered in Firebase for Google sign-in).
- Package id `com.lamma.games`. App name `Lamma Club`.
- Raise `versionCode` on every build (use 100, 101, 102 ...), otherwise Android refuses the update.

## 4. Google Play bundle (only at the end, when publishing)

```bash
cd android && ./gradlew bundleRelease     # android/app/build/outputs/bundle/release/app-release.aab (unsigned)
jarsigner -sigalg SHA256withRSA -digestalg SHA-256 -keystore lamma-upload.jks app-release.aab lamma
```

The upload key `lamma-upload.jks` (alias `lamma`) is **not** in this folder. The owner keeps it with its password.
Its SHA-1 is `79:E2:6A:31:10:32:65:57:77:05:CA:74:4C:A7:49:08:FA:C7:22:AF`.

## 5. Things to keep / remove

- **Remove before publishing:** the test button that adds gems and coins (`const TESTING = true;` in `src/main.js`, set it to `false`).
- Keep the luxury design rules in `CLAUDE.md` (themes, materials, no cartoon drawings).
- Any new screen text: Arabic in the code with `t('...')`, then add English and Italian in `src/i18n_dict.js`.
- Firebase: enable Google sign-in in project `mfi-beboo`, add Android app `com.lamma.games` with the SHA-1 above, put `google-services.json` in this folder before building.

## 6. Status of the Manus spec

Done in the app (client side): majlis owner + admins (mute, take down, remove for 30 min), taps with batching,
gift quantity (×1 … ×520) with 50% to the receiver, saved majlis support, leaderboards (people, majlis by support / taps),
monthly battle week with tiers, X on every window and sheet, private chats, majlis invites, buzzer game.

Not done yet (planned next): majlis list filters and search, seat requests, room settings (lock, gifts/taps off, slow mode,
welcome and thank-you message), ban + delete message + audit log + report form, gift confirmation with total and balance after,
day/week leaderboards, majlis upgrade levels.

Needs a real server (cannot be trusted on the phone): ledger, idempotent transactions, server-side rate limits,
audit log storage, season snapshots. Firebase (Firestore + Cloud Functions, Blaze plan) on the same project is the easiest path.
