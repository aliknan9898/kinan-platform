#!/usr/bin/env python3
# Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
# Proprietary and confidential. See LICENSE.
"""Release checks for the KINAN Admin app (run in CI from admin/):

1. Money stays on the website: the app calls no route that moves money (payouts, refunds, transfers, wallet
   adjustments, supplier payment). Admin batch 1 reads the overview and edits staff access only.
2. Android permissions: the app manifest asks for INTERNET only.
3. No server secrets anywhere under lib/, config/ or the native projects.

The App Store 3.1.3 word list of the Shop app does not apply here: KINAN Admin sells nothing and names the
"Wallets" permission section as the server does. It is a staff tool, distributed only with the owner's approval.
"""
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
errors = []
lock = (ROOT / 'pubspec.lock').read_text(encoding='utf-8')
for dep in ('firebase_core', 'firebase_messaging', 'image_picker', 'google_sign_in', 'flutter_stripe', 'sign_in_with_apple'):
    if re.search(rf'^  {dep}:', lock, re.M):
        errors.append(f"Unexpected dependency: {dep}")

MONEY_ROUTE = re.compile(r"payouts?/|refund|transfer|wallets?/|withdraw|procurement/pay|/pay\b", re.IGNORECASE)
files = [p for p in (ROOT / "lib").rglob("*.dart") if "/l10n/" not in p.as_posix()]
for f in files:
    for n, line in enumerate(f.read_text(encoding="utf-8").splitlines(), 1):
        paths = [q for q in re.findall(r"'([^']*)'", line) if '/' in q]
        if any(MONEY_ROUTE.search(q) for q in paths) and not line.strip().startswith('//'):
            errors.append(f"{f.relative_to(ROOT.parent)}:{n}: money-moving route needs owner approval: {line.strip()}")

manifest = (ROOT / "android/app/src/main/AndroidManifest.xml").read_text(encoding="utf-8")
asked = set(re.findall(r'<uses-permission android:name="([^"]+)"\s*/>', manifest))
if asked != {"android.permission.INTERNET"}:
    errors.append(f"AndroidManifest.xml asks for {sorted(asked)}; only INTERNET is approved (owner approval for more)")
if 'android:allowBackup="false"' not in manifest:
    errors.append("AndroidManifest.xml must keep allowBackup=false (session tokens never leave the phone)")

SECRET = re.compile(r"sk_(live|test)_[A-Za-z0-9]|rk_live_|whsec_|postgres(ql)?://")
for base in ["lib", "config", "android/app/src", "ios/Runner"]:
    for f in (ROOT / base).rglob("*"):
        if f.is_file() and f.suffix in {".dart", ".json", ".xml", ".kt", ".plist", ".swift", ".arb"}:
            if SECRET.search(f.read_text(encoding="utf-8", errors="ignore")):
                errors.append(f"{f.relative_to(ROOT.parent)}: looks like a server secret")

if errors:
    print("\n".join(errors))
    sys.exit(1)
print(f"Admin compliance check passed ({len(files)} files scanned; INTERNET-only manifest; no secrets).")

features = ROOT / 'lib/features'
for source in features.rglob('*.dart'):
    for line in source.read_text().splitlines():
        if line.startswith(("import '", "export '")):
            target = (source.parent / line.split("'")[1]).resolve()
            if target.is_relative_to(features):
                parts = target.relative_to(features).parts
                if parts[0] != source.relative_to(features).parts[0] and parts[1] in ('data', 'presentation'):
                    raise SystemExit(f'Cross-feature import in {source.name}: {line}')
print('Admin feature boundaries OK.')

# Check the admin target, including the resource reference, without requiring Xcode.
import plistlib

ios = ROOT / 'ios'
privacy = plistlib.loads((ios / 'Runner/PrivacyInfo.xcprivacy').read_bytes())
project = (ios / 'Runner.xcodeproj/project.pbxproj').read_text()
resources = project.split('97C146EC1CF9000F007C117D /* Resources */ = {', 1)[1].split('};', 1)[0]
if 'PrivacyInfo.xcprivacy in Resources' not in resources or privacy['NSPrivacyTracking']:
    raise SystemExit('Review admin privacy manifest and Runner resources')
if not any('CA92.1' in api['NSPrivacyAccessedAPITypeReasons'] and
           api['NSPrivacyAccessedAPIType'] == 'NSPrivacyAccessedAPICategoryUserDefaults'
           for api in privacy['NSPrivacyAccessedAPITypes']):
    raise SystemExit('Missing admin UserDefaults reason')
print('Admin privacy manifest and Runner resource reference OK.')

# The launch screen shows the logo at every density: Flutter's placeholder is a 1x1 image.
import struct


def png_size(path):
    return struct.unpack('>II', path.read_bytes()[16:24])


for scale, name in ((1, 'LaunchImage.png'), (2, 'LaunchImage@2x.png'), (3, 'LaunchImage@3x.png')):
    if png_size(ios / 'Runner/Assets.xcassets/LaunchImage.imageset' / name) != (168 * scale, 168 * scale):
        raise SystemExit(f'{name} is not the Kinan Admin launch logo')
print('Admin launch screen OK.')
