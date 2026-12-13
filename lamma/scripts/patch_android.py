"""Patch the generated Capacitor Android project: portrait, fullscreen, microphone, AdMob app id, icon, signing."""
import os, re, shutil, sys
from PIL import Image

root = sys.argv[1] if len(sys.argv) > 1 else 'android'
app = os.path.join(root, 'app', 'src', 'main')
here = os.path.dirname(os.path.abspath(__file__))
# AdMob app id: Google's public TEST id until the owner creates an AdMob account (then put the real one here)
ADMOB_APP_ID = os.environ.get('ADMOB_APP_ID', 'ca-app-pub-3940256099942544~3347511713')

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

icon = Image.open(os.path.join(here, '..', 'assets', 'icon.png')).convert('RGBA')
for d, px in {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}.items():
    folder = os.path.join(app, 'res', 'mipmap-' + d)
    os.makedirs(folder, exist_ok=True)
    im = icon.resize((px, px), Image.LANCZOS)
    for name in ('ic_launcher.png', 'ic_launcher_round.png', 'ic_launcher_foreground.png'):
        im.save(os.path.join(folder, name))
shutil.rmtree(os.path.join(app, 'res', 'mipmap-anydpi-v26'), ignore_errors=True)

gp = os.path.join(root, 'app', 'build.gradle')
g = open(gp, encoding='utf-8').read()
key = os.path.abspath(os.path.join(here, '..', 'android-keys', 'debug.keystore')).replace('\\', '/')
if 'lammaKey' not in g:
    g = re.sub(r'(\n    buildTypes \{)', '\n    signingConfigs {\n        lammaKey {\n            storeFile file("' + key + '")\n            storePassword "android"\n            keyAlias "androiddebugkey"\n            keyPassword "android"\n        }\n    }\\1\n        debug {\n            signingConfig signingConfigs.lammaKey\n        }', g, count=1)
    open(gp, 'w', encoding='utf-8').write(g)
print('patched')
