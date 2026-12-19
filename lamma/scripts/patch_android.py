"""Patch the generated Capacitor Android project: portrait, fullscreen, microphone, AdMob app id, icon, signing."""
import os, re, shutil, sys
from PIL import Image

root = sys.argv[1] if len(sys.argv) > 1 else 'android'
app = os.path.join(root, 'app', 'src', 'main')
here = os.path.dirname(os.path.abspath(__file__))
# AdMob app id: Google's public TEST id until the owner creates an AdMob account (then put the real one here)
ADMOB_APP_ID = os.environ.get('ADMOB_APP_ID', 'ca-app-pub-3490411768228502~5673426552')

man = os.path.join(app, 'AndroidManifest.xml')
s = open(man, encoding='utf-8').read()
for perm in ('android.permission.RECORD_AUDIO', 'android.permission.MODIFY_AUDIO_SETTINGS', 'android.permission.FOREGROUND_SERVICE', 'android.permission.FOREGROUND_SERVICE_MICROPHONE', 'android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK', 'android.permission.POST_NOTIFICATIONS', 'android.permission.WAKE_LOCK', 'android.permission.VIBRATE'):
    if perm not in s:
        s = s.replace('</manifest>', '    <uses-permission android:name="%s" />\n</manifest>' % perm, 1)
if 'screenOrientation' not in s:
    s = s.replace('<activity', '<activity\n            android:screenOrientation="portrait"', 1)
# keeps the voice, the shared screen and the chat alive while the app is in the background (a notification shows it)
if 'LammaBgService' not in s:
    s = s.replace('</application>', '        <service android:name=".LammaBgService" android:exported="false" android:foregroundServiceType="microphone|mediaPlayback"/>\n    </application>', 1)
if 'gms.ads.APPLICATION_ID' not in s:
    s = s.replace('</application>', '        <meta-data android:name="com.google.android.gms.ads.APPLICATION_ID" android:value="%s"/>\n    </application>' % ADMOB_APP_ID, 1)
open(man, 'w', encoding='utf-8').write(s)

sty = os.path.join(app, 'res', 'values', 'styles.xml')
s = open(sty, encoding='utf-8').read()
s = re.sub(r'(<style name="AppTheme.NoActionBar"[^>]*>)',
           r'\1\n        <item name="android:windowLayoutInDisplayCutoutMode">shortEdges</item>', s, count=1)
open(sty, 'w', encoding='utf-8').write(s)

# launcher icon: the ready-made Lamma Club sizes (dark background included), same file for round; no adaptive layers
icon = Image.open(os.path.join(here, '..', 'assets', 'icon.png')).convert('RGBA')
for d, px in {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}.items():
    ready = os.path.join(here, '..', 'assets', 'android-icons', 'icon-%d.png' % px)
    im = Image.open(ready).convert('RGBA') if os.path.exists(ready) else icon.resize((px, px), Image.LANCZOS)
    for folder in (os.path.join(app, 'res', 'mipmap-' + d), os.path.join(app, 'res', 'mipmap-' + d + '-v4')):
        if not os.path.isdir(folder) and folder.endswith('-v4'): continue
        os.makedirs(folder, exist_ok=True)
        for name in ('ic_launcher.png', 'ic_launcher_round.png', 'ic_launcher_foreground.png'):
            im.save(os.path.join(folder, name))
shutil.rmtree(os.path.join(app, 'res', 'mipmap-anydpi-v26'), ignore_errors=True)

# native splash: the Lamma Club picture, centre-cropped to each splash file's own size (never stretched)
sp = Image.open(os.path.join(here, '..', 'assets', 'splash.jpg')).convert('RGB')
def cover(img, w, h):
    k = max(w / img.width, h / img.height); r = img.resize((max(w, round(img.width * k)), max(h, round(img.height * k))), Image.LANCZOS)
    x, y = (r.width - w) // 2, (r.height - h) // 2; return r.crop((x, y, x + w, y + h))
for dp, _, files in os.walk(os.path.join(app, 'res')):
    if 'splash.png' in files:
        f = os.path.join(dp, 'splash.png'); w, h = Image.open(f).size
        if w > h:  # landscape: show the whole picture on its own dark colour, never cut the logo
            k = h / sp.height; r = sp.resize((round(sp.width * k), h), Image.LANCZOS)
            bg = Image.new('RGB', (w, h), sp.getpixel((4, sp.height - 4))); bg.paste(r, ((w - r.width) // 2, 0)); bg.save(f, optimize=True)
        else:
            cover(sp, w, h).save(f, optimize=True)

# Android 12+ draws its own first screen: the launcher icon on a white disc/box. Make it the logo alone on
# the logo's own dark colour (no white box around it).
DARK = '#141124'
logo = Image.open(os.path.join(here, '..', 'assets', 'icon.png')).convert('RGB').resize((432, 432), Image.LANCZOS)
dn = os.path.join(app, 'res', 'drawable-nodpi'); os.makedirs(dn, exist_ok=True); logo.save(os.path.join(dn, 'splash_logo.png'))
open(os.path.join(app, 'res', 'drawable', 'splash_icon.xml'), 'w', encoding='utf-8').write(
    '<?xml version="1.0" encoding="utf-8"?>\n<inset xmlns:android="http://schemas.android.com/apk/res/android" android:drawable="@drawable/splash_logo" android:inset="18%"/>\n')
s = open(sty, encoding='utf-8').read()
m = re.search(r'<style name="AppTheme\.NoActionBarLaunch" parent="([^"]+)">(.*?)</style>', s, re.S)
if m:
    parent, body = m.group(1), m.group(2)
    if 'SplashScreen' in parent:  # androidx core-splashscreen theme: its own attributes (all Android versions)
        extra = ('\n        <item name="windowSplashScreenBackground">%s</item>\n        <item name="windowSplashScreenAnimatedIcon">@drawable/splash_icon</item>'
                 '\n        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>\n    ' % DARK)
        if 'windowSplashScreenBackground' not in body:
            s = s.replace(m.group(0), '<style name="AppTheme.NoActionBarLaunch" parent="%s">%s%s</style>' % (parent, body.rstrip(), extra), 1)
            open(sty, 'w', encoding='utf-8').write(s)
            body = body.rstrip() + extra
    v31 = os.path.join(app, 'res', 'values-v31'); os.makedirs(v31, exist_ok=True)
    open(os.path.join(v31, 'styles.xml'), 'w', encoding='utf-8').write(
        '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <style name="AppTheme.NoActionBarLaunch" parent="%s">%s\n'
        '        <item name="android:windowSplashScreenBackground">%s</item>\n'
        '        <item name="android:windowSplashScreenIconBackgroundColor">%s</item>\n'
        '        <item name="android:windowSplashScreenAnimatedIcon">@drawable/splash_icon</item>\n    </style>\n</resources>\n'
        % (parent, re.sub(r'\s*<item name="android:windowSplashScreen[^"]*">[^<]*</item>', '', body).rstrip(), DARK, DARK))
    print('splash theme:', parent)

# app name shown under the icon
strs = os.path.join(app, 'res', 'values', 'strings.xml')
if os.path.exists(strs):
    x = open(strs, encoding='utf-8').read()
    x = re.sub(r'(<string name="app_name">)[^<]*(</string>)', r'\1Lamma Club\2', x)
    x = re.sub(r'(<string name="title_activity_main">)[^<]*(</string>)', r'\1Lamma Club\2', x)
    open(strs, 'w', encoding='utf-8').write(x)

gp = os.path.join(root, 'app', 'build.gradle')
g = open(gp, encoding='utf-8').read()
key = os.path.abspath(os.path.join(here, '..', 'android-keys', 'debug.keystore')).replace('\\', '/')
if 'lammaKey' not in g:
    g = re.sub(r'(\n    buildTypes \{)', '\n    signingConfigs {\n        lammaKey {\n            storeFile file("' + key + '")\n            storePassword "android"\n            keyAlias "androiddebugkey"\n            keyPassword "android"\n        }\n    }\\1\n        debug {\n            signingConfig signingConfigs.lammaKey\n        }', g, count=1)
    open(gp, 'w', encoding='utf-8').write(g)
print('patched')

# Gmail sign-in: the Firebase file of the project goes into the app, and the plugin pulls in Google sign-in
gs = os.path.join(here, '..', 'google-services.json')
if os.path.exists(gs):
    shutil.copy(gs, os.path.join(root, 'app', 'google-services.json'))
    vg = os.path.join(root, 'variables.gradle'); v = open(vg).read()
    if 'rgcfaIncludeGoogle' not in v:
        v = v.replace('ext {', 'ext {\n    rgcfaIncludeGoogle = true', 1); open(vg, 'w').write(v)

# voice: when the microphone is on, Android sends the other voices to the earpiece (very quiet, sounds "broken").
# A small bridge lets the page put the sound on the loud speaker: window.LammaAudio.speaker(true)
ma = os.path.join(app, 'java', 'com', 'lamma', 'games', 'MainActivity.java')
if os.path.exists(ma):
    open(ma, 'w', encoding='utf-8').write('''package com.lamma.games;

import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.media.AudioManager;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    public class LammaAudio {
        @JavascriptInterface
        public void speaker(final boolean on) {
            runOnUiThread(() -> {
                try {
                    AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
                    am.setMode(on ? AudioManager.MODE_IN_COMMUNICATION : AudioManager.MODE_NORMAL);
                    am.setSpeakerphoneOn(on);
                    setVolumeControlStream(on ? AudioManager.STREAM_VOICE_CALL : AudioManager.STREAM_MUSIC);
                } catch (Exception e) { /* no audio service */ }
            });
        }

        // bg(true): the majlis or a game is open with voice or the screen -> keep running in the background
        @JavascriptInterface
        public void bg(final boolean on) {
            runOnUiThread(() -> {
                bgOn = on;
                try {
                    Intent it = new Intent(MainActivity.this, LammaBgService.class);
                    if (on) { if (Build.VERSION.SDK_INT >= 26) startForegroundService(it); else startService(it); }
                    else stopService(it);
                } catch (Exception e) { /* not allowed now */ }
            });
        }
    }
    private boolean bgOn = false;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        try { getBridge().getWebView().addJavascriptInterface(new LammaAudio(), "LammaAudio"); } catch (Exception e) { /* no bridge */ }
        try { getBridge().getWebView().getSettings().setMediaPlaybackRequiresUserGesture(false); } catch (Exception e) { /* no bridge */ }
    }

    @Override
    public void onPause() {
        super.onPause();
        // in the background the page keeps running (voice, screen, chat) while the majlis is open
        if (bgOn) try { getBridge().getWebView().onResume(); getBridge().getWebView().resumeTimers(); } catch (Exception e) { /* no bridge */ }
    }

    @Override
    public void onDestroy() {
        try { stopService(new Intent(this, LammaBgService.class)); } catch (Exception e) { /* gone */ }
        super.onDestroy();
    }
}
''')
    print('voice bridge added')
    open(os.path.join(os.path.dirname(ma), 'LammaBgService.java'), 'w', encoding='utf-8').write('''package com.lamma.games;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;

// A foreground service: while it runs Android keeps the app (voice, shared screen, chat) alive in the background.
public class LammaBgService extends Service {
    private PowerManager.WakeLock lock;

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        try {
            String ch = "lamma_live";
            if (Build.VERSION.SDK_INT >= 26) {
                NotificationChannel c = new NotificationChannel(ch, "Lamma Club", NotificationManager.IMPORTANCE_LOW);
                ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).createNotificationChannel(c);
            }
            Intent open = new Intent(this, MainActivity.class); open.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
            PendingIntent pi = PendingIntent.getActivity(this, 0, open, Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
            Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, ch) : new Notification.Builder(this);
            Notification n = b.setContentTitle("Lamma Club").setContentText("\u0627\u0644\u0645\u062c\u0644\u0633 \u064a\u0639\u0645\u0644").setSmallIcon(getApplicationInfo().icon).setContentIntent(pi).setOngoing(true).build();
            if (Build.VERSION.SDK_INT >= 29) {
                int type = ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK;
                if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED && Build.VERSION.SDK_INT >= 30) type |= ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE;
                try { startForeground(7, n, type); } catch (Exception e) { startForeground(7, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK); }
            } else startForeground(7, n);
            if (lock == null) { lock = ((PowerManager) getSystemService(POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "lamma:live"); lock.acquire(4 * 60 * 60 * 1000L); }
        } catch (Exception e) { stopSelf(); }
        return START_NOT_STICKY;
    }

    @Override
    public void onDestroy() { try { if (lock != null && lock.isHeld()) lock.release(); } catch (Exception e) { /* gone */ } super.onDestroy(); }

    @Override
    public IBinder onBind(Intent intent) { return null; }
}
''')
    print('background service added')
