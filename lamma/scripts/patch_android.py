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
for perm in ('android.permission.RECORD_AUDIO', 'android.permission.MODIFY_AUDIO_SETTINGS'):
    if perm not in s:
        s = s.replace('</manifest>', '    <uses-permission android:name="%s" />\n</manifest>' % perm, 1)
if 'screenOrientation' not in s:
    s = s.replace('<activity', '<activity\n            android:screenOrientation="portrait"', 1)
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
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        try { getBridge().getWebView().addJavascriptInterface(new LammaAudio(), "LammaAudio"); } catch (Exception e) { /* no bridge */ }
    }
}
''')
    print('voice bridge added')
