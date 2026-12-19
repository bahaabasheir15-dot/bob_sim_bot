"""Patch the generated Capacitor Android project: landscape, fullscreen, app icon."""
import os, re, shutil, sys
from PIL import Image

root = sys.argv[1] if len(sys.argv) > 1 else 'android'
app = os.path.join(root, 'app', 'src', 'main')

man = os.path.join(app, 'AndroidManifest.xml')
s = open(man, encoding='utf-8').read()
# voice chat in two-player mode needs the microphone (the WebView asks the user at first use)
for perm in ('android.permission.RECORD_AUDIO', 'android.permission.MODIFY_AUDIO_SETTINGS'):
    if perm not in s:
        s = s.replace('</manifest>', '    <uses-permission android:name="%s" />\n</manifest>' % perm, 1)
if 'screenOrientation' not in s:
    s = s.replace('<activity', '<activity\n            android:screenOrientation="sensorLandscape"', 1)
open(man, 'w', encoding='utf-8').write(s)

sty = os.path.join(app, 'res', 'values', 'styles.xml')
s = open(sty, encoding='utf-8').read()
s = re.sub(r'(<style name="AppTheme.NoActionBar"[^>]*>)',
           r'\1\n        <item name="android:windowFullscreen">true</item>\n        <item name="android:windowLayoutInDisplayCutoutMode">shortEdges</item>', s, count=1)
open(sty, 'w', encoding='utf-8').write(s)

icon = Image.open(os.path.join(os.path.dirname(__file__), '..', 'assets', 'icon.png')).convert('RGBA')
sizes = {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}
for d, px in sizes.items():
    folder = os.path.join(app, 'res', 'mipmap-' + d)
    os.makedirs(folder, exist_ok=True)
    im = icon.resize((px, px), Image.LANCZOS)
    for name in ('ic_launcher.png', 'ic_launcher_round.png', 'ic_launcher_foreground.png'):
        im.save(os.path.join(folder, name))
shutil.rmtree(os.path.join(app, 'res', 'mipmap-anydpi-v26'), ignore_errors=True)
print('patched')

# ---- one fixed signing key for every build, so a new APK installs over the old one (no uninstall)
gp = os.path.join(root, 'app', 'build.gradle')
g = open(gp, encoding='utf-8').read()
key = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'android-keys', 'debug.keystore')).replace('\\', '/')
if 'dashGrabKey' not in g:
    g = re.sub(r'(\n    buildTypes \{)', '\n    signingConfigs {\n        dashGrabKey {\n            storeFile file("' + key + '")\n            storePassword "android"\n            keyAlias "androiddebugkey"\n            keyPassword "android"\n        }\n    }\\1\n        debug {\n            signingConfig signingConfigs.dashGrabKey\n        }', g, count=1)
    open(gp, 'w', encoding='utf-8').write(g)
    print('signing config added')
