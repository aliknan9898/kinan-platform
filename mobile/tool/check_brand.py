"""Validate the exact approved launcher assets and display names without image libraries."""
from pathlib import Path
import hashlib
import json
import plistlib
import struct
import xml.etree.ElementTree as ET

root = Path(__file__).resolve().parents[1]
android = root / 'android/app/src/main/res'
ios = root / 'ios/Runner/Assets.xcassets/AppIcon.appiconset'
approved = json.loads((root / 'tool/launcher-sha256.json').read_text())
assets = {}
for density, size in zip(['mdpi','hdpi','xhdpi','xxhdpi','xxxhdpi'], [48,72,96,144,192]):
    assets[android / f'mipmap-{density}/ic_launcher.png'] = size
for icon in json.loads((ios / 'Contents.json').read_text())['images']:
    assets[ios / icon['filename']] = int(float(icon['size'].split('x')[0])*int(icon['scale'][:-1]))
assets[android / 'mipmap-xxxhdpi/kinan_mark.png'] = 512
for path, size in assets.items():
    data = path.read_bytes()
    if struct.unpack('>II', data[16:24]) != (size,size) or hashlib.sha256(data).hexdigest() != approved.get(path.name + ':' + str(size)):
        raise SystemExit(f'Unexpected launcher artwork or size: {path.name}')
for api in (26,33):
    xml = ET.parse(android / f'mipmap-anydpi-v{api}/ic_launcher.xml')
    if xml.find('foreground/inset') is None or (api == 33 and xml.find('monochrome') is None):
        raise SystemExit('Missing adaptive icon layers')
if plistlib.loads((root/'ios/Runner/Info.plist').read_bytes())['CFBundleDisplayName'] != 'KINAN Shop' or '"app_name", "KINAN Shop"' not in (root/'android/app/build.gradle.kts').read_text():
    raise SystemExit('Unexpected launcher name')
print(f'KINAN Shop launcher checks passed for {len(assets)} images')
