#!/usr/bin/env python3
# Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
# Proprietary and confidential. See LICENSE.
"""Release checks for the KINAN Reels app (run in CI from reels/):

1. App Store 3.1.3 / Play payments policy: the app's code and texts never offer stored value, wallets, points,
   subscriptions, gift cards or in-app purchases (same word list as mobile/tool/check_store_compliance.py).
2. Android permissions: the app manifest asks for INTERNET only.
3. No server secrets anywhere under lib/, config/ or the native projects.
"""
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
errors = []
lock = (ROOT / 'pubspec.lock').read_text(encoding='utf-8')
for dep in ('kinan_shop', 'kinan_seller', 'firebase_core', 'firebase_messaging', 'image_picker', 'google_sign_in', 'flutter_stripe'):
    if re.search(rf'^  {dep}:', lock, re.M):
        errors.append(f"Unexpected buyer dependency: {dep}")

FORBIDDEN = [
    r"\bwallets?\b", r"store[ _-]?credits?", r"\btop[ -]?ups?\b", r"gift[ _-]?cards?", r"\bcoins?\b", r"\bpoints\b",
    r"\bmemberships?\b", r"\bsubscriptions?\b", r"in[ -]?app[ -]?purchases?", r"\bloyalty\b", r"virtual currenc", r"\bvouchers?\b",
    "محفظ", "نقاط", "اشتراك", "بطاقة هدي", "قسيمة",
]
pattern = re.compile("|".join(FORBIDDEN), re.IGNORECASE)
files = [p for p in (ROOT / "lib").rglob("*.dart") if "/l10n/reels_localizations" not in p.as_posix()]
files += list((ROOT / "lib" / "l10n").glob("*.arb"))
for package in ('kinan_core', 'kinan_device', 'kinan_apple', 'kinan_account'):
    lib = ROOT.parent / "packages" / package / "lib"
    files.extend(p for p in lib.rglob("*.dart") if "/l10n/app_localizations" not in p.as_posix())
    files.extend(lib.rglob("*.arb"))
for f in files:
    for n, line in enumerate(f.read_text(encoding="utf-8").splitlines(), 1):
        if pattern.search(line):
            errors.append(f"{f.relative_to(ROOT.parent)}:{n}: store-policy word: {line.strip()}")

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
print(f"Reels compliance check passed ({len(files)} files scanned; INTERNET-only manifest; no secrets).")

features = ROOT / 'lib/features'
for source in features.rglob('*.dart'):
    for line in source.read_text().splitlines():
        if line.startswith(("import '", "export '")):
            target = (source.parent / line.split("'")[1]).resolve()
            if target.is_relative_to(features):
                parts = target.relative_to(features).parts
                if parts[0] != source.relative_to(features).parts[0] and parts[1] in ('data', 'presentation'):
                    raise SystemExit(f'Cross-feature import in {source.name}: {line}')
print('Reels feature boundaries OK.')

# Check the reels target, including the resource reference, without requiring Xcode.
import plistlib

ios = ROOT / 'ios'
privacy = plistlib.loads((ios / 'Runner/PrivacyInfo.xcprivacy').read_bytes())
project = (ios / 'Runner.xcodeproj/project.pbxproj').read_text()
resources = project.split('97C146EC1CF9000F007C117D /* Resources */ = {', 1)[1].split('};', 1)[0]
if 'PrivacyInfo.xcprivacy in Resources' not in resources or privacy['NSPrivacyTracking']:
    raise SystemExit('Review reels privacy manifest and Runner resources')
if not any('CA92.1' in api['NSPrivacyAccessedAPITypeReasons'] and
           api['NSPrivacyAccessedAPIType'] == 'NSPrivacyAccessedAPICategoryUserDefaults'
           for api in privacy['NSPrivacyAccessedAPITypes']):
    raise SystemExit('Missing reels UserDefaults reason')
collected = {d['NSPrivacyCollectedDataType'].removeprefix('NSPrivacyCollectedDataType') for d in privacy['NSPrivacyCollectedDataTypes']}
if collected != {'EmailAddress', 'Name', 'OtherUserContent', 'PhoneNumber', 'ProductInteraction', 'PurchaseHistory', 'UserID'}:
    raise SystemExit(f'Reels privacy manifest: what the app collects changed or is not declared: {sorted(collected)}')
print('Reels privacy manifest and Runner resource reference OK.')

# Sign in with Apple (App Store 4.8: the app offers Google too) is the only capability, in every Runner build.
entitlements = plistlib.loads((ios / 'Runner/Runner.entitlements').read_bytes())
if entitlements != {'com.apple.developer.applesignin': ['Default']}:
    raise SystemExit(f'Unexpected reels capabilities: {sorted(entitlements)}')
if project.count('CODE_SIGN_ENTITLEMENTS = Runner/Runner.entitlements;') != project.count('INFOPLIST_FILE = Runner/Info.plist;'):
    raise SystemExit('Runner.entitlements must be set in every reels Runner configuration')
print('Reels capabilities OK.')

# The launch screen shows the logo at every density: Flutter's placeholder is a 1x1 image.
import struct


def png_size(path):
    return struct.unpack('>II', path.read_bytes()[16:24])


for scale, name in ((1, 'LaunchImage.png'), (2, 'LaunchImage@2x.png'), (3, 'LaunchImage@3x.png')):
    if png_size(ios / 'Runner/Assets.xcassets/LaunchImage.imageset' / name) != (168 * scale, 168 * scale):
        raise SystemExit(f'{name} is not the Kinan Reels launch logo')
print('Reels launch screen OK.')
