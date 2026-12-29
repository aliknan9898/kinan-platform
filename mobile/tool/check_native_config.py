#!/usr/bin/env python3
# Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
# Proprietary and confidential. See LICENSE.
"""Static checks of the app's native store configuration (no Android SDK / Xcode needed).

Run from mobile/:  python3 -I tool/check_native_config.py      (CI: .github/workflows/mobile-ci.yml)
Fails (exit 1) when a store rule from mobile/CLAUDE.md is broken: permissions, SDK levels, R8, signing, app links,
usage descriptions, entitlements, privacy manifest, localisation of permission texts, well-known templates.
"""
import json
import pathlib
import plistlib
import re
import sys
import xml.etree.ElementTree as ET

ROOT = pathlib.Path(__file__).resolve().parent.parent
A = '{http://schemas.android.com/apk/res/android}'
T = '{http://schemas.android.com/tools}'
LINK_PATHS = ['/p/', '/s/', '/orders/', '/x/', '/deals', '/shop']  # backend src/services/appLinks.js LINK_PATHS (AASA form /p/* …)
errors = []


def check(ok, msg):
    if not ok:
        errors.append(msg)


def android():
    m = ET.parse(ROOT / 'android/app/src/main/AndroidManifest.xml').getroot()
    perms = m.findall('uses-permission')
    kept = sorted(p.get(A + 'name') for p in perms if p.get(T + 'node') != 'remove')
    removed = {p.get(A + 'name') for p in perms if p.get(T + 'node') == 'remove'}
    check(kept == ['android.permission.INTERNET'], f'Android: only INTERNET may be declared, found {kept}')
    for p in ['READ_EXTERNAL_STORAGE', 'WRITE_EXTERNAL_STORAGE', 'READ_MEDIA_IMAGES', 'READ_MEDIA_VIDEO',
              'READ_MEDIA_VISUAL_USER_SELECTED', 'CAMERA']:
        check('android.permission.' + p in removed, f'Android: {p} must be removed with tools:node="remove"')
    app = m.find('application')
    check(app.get(A + 'allowBackup') == 'false', 'Android: allowBackup must be false')
    act = app.find('activity')
    filters = [f for f in act.findall('intent-filter') if f.get(A + 'autoVerify') == 'true']
    check(len(filters) == 1, 'Android: exactly one autoVerify App Links intent filter')
    if filters:
        data = filters[0].findall('data')
        check({d.get(A + 'scheme') for d in data if d.get(A + 'scheme')} == {'https'}, 'Android: App Links must be https only')
        check({d.get(A + 'host') for d in data if d.get(A + 'host')} == {'kinan.shop'}, 'Android: App Links host must be kinan.shop')
        paths = sorted([d.get(A + 'pathPrefix') or d.get(A + 'path') for d in data if d.get(A + 'pathPrefix') or d.get(A + 'path')])
        check(paths == sorted(LINK_PATHS), f'Android: App Links paths {paths} != {LINK_PATHS}')
    meta = {e.get(A + 'name'): e.get(A + 'value') for e in act.findall('meta-data')}
    check(meta.get('flutter_deeplinking_enabled') == 'false', 'Android: flutter_deeplinking_enabled must be false (validated router)')

    g = (ROOT / 'android/app/build.gradle.kts').read_text()
    t = re.search(r'^\s*targetSdk\s*=\s*(\d+)', g, re.M)
    check(t and int(t.group(1)) >= 36, 'Android: targetSdk must be >= 36 (Google Play since 31 Aug 2026)')
    check(re.search(r'compileSdk\s*=\s*maxOf\(flutter\.compileSdkVersion,\s*(\d+)\)', g) is not None, 'Android: compileSdk not pinned')
    check('isMinifyEnabled = true' in g and 'isShrinkResources = true' in g, 'Android: R8 minify + resource shrinking must be on')
    check('rootProject.file("key.properties")' in g, 'Android: release signing must read android/key.properties')
    gi = (ROOT / 'android/.gitignore').read_text()
    check('key.properties' in gi and '*.jks' in gi, 'Android: key.properties and *.jks must be gitignored')
    for x in (ROOT / 'android').rglob('*'):
        check(x.suffix not in ('.jks', '.keystore') and x.name != 'key.properties', f'Android: signing secret in the tree: {x}')
    for f in (ROOT / 'android/app/src').rglob('*.xml'):
        ET.parse(f)


# The languages of every Kinan app (appLanguages in packages/kinan_core)
LANGS = ['en', 'ar', 'fr', 'de', 'it', 'es']


def ios():
    info = plistlib.load(open(ROOT / 'ios/Runner/Info.plist', 'rb'))
    for k in ['NSCameraUsageDescription', 'NSPhotoLibraryUsageDescription', 'NSMicrophoneUsageDescription']:
        check(len(info.get(k, '')) >= 40 and 'return' in info.get(k, ''), f'iOS: {k} must explain the RMA use')
    check(info.get('FlutterDeepLinkingEnabled') is False, 'iOS: FlutterDeepLinkingEnabled must be false')
    check('remote-notification' in info.get('UIBackgroundModes', []), 'iOS: remote-notification background mode')
    check(set(info.get('CFBundleLocalizations', [])) >= set(LANGS), f'iOS: CFBundleLocalizations must list {LANGS}')
    keys = {}
    for lang in LANGS:
        txt = (ROOT / f'ios/Runner/{lang}.lproj/InfoPlist.strings').read_text(encoding='utf-8')
        keys[lang] = set(re.findall(r'^"(\w+)"\s*=\s*"(?:[^"\\]|\\.)+";\s*$', txt, re.M))
    check(all(keys[x] == keys['en'] for x in LANGS) and 'NSCameraUsageDescription' in keys['ar'], 'iOS: InfoPlist.strings keys differ between languages')

    ent = plistlib.load(open(ROOT / 'ios/Runner/Runner.entitlements', 'rb'))
    check(ent.get('aps-environment') in ('development', 'production'), 'iOS: aps-environment entitlement (APNs)')
    check(ent.get('com.apple.developer.associated-domains') == ['applinks:kinan.shop'], 'iOS: associated domain applinks:kinan.shop')
    check(ent.get('com.apple.developer.applesignin') == ['Default'], 'iOS: Sign in with Apple entitlement')
    pbx = (ROOT / 'ios/Runner.xcodeproj/project.pbxproj').read_text()
    check(pbx.count('CODE_SIGN_ENTITLEMENTS = Runner/Runner.entitlements;') == 3, 'iOS: entitlements on all Runner configs')
    check('InfoPlist.strings in Resources' in pbx and re.search(r'knownRegions = \([^)]*\bar,', pbx), 'iOS: Arabic InfoPlist.strings not in project')

    pm = plistlib.load(open(ROOT / 'ios/Runner/PrivacyInfo.xcprivacy', 'rb'))
    check(pm.get('NSPrivacyTracking') is False and pm.get('NSPrivacyTrackingDomains') == [], 'iOS: privacy manifest must say no tracking')
    reasons = {'UserDefaults': 'CA92.1', 'FileTimestamp': 'C617.1', 'SystemBootTime': '35F9.1', 'DiskSpace': 'E174.1'}
    got = {a['NSPrivacyAccessedAPIType'].replace('NSPrivacyAccessedAPICategory', ''): a['NSPrivacyAccessedAPITypeReasons'] for a in pm['NSPrivacyAccessedAPITypes']}
    check(got == {k: [v] for k, v in reasons.items()}, f'iOS: required-reason APIs {got} != {reasons}')
    types = {d['NSPrivacyCollectedDataType'].replace('NSPrivacyCollectedDataType', '') for d in pm['NSPrivacyCollectedDataTypes']}
    check(types >= {'Name', 'EmailAddress', 'PhoneNumber', 'PhysicalAddress', 'PurchaseHistory', 'PaymentInfo', 'OtherUserContent', 'SearchHistory', 'DeviceID', 'CrashData'}, f'iOS: collected types missing: {types}')
    check(all(d['NSPrivacyCollectedDataTypeTracking'] is False for d in pm['NSPrivacyCollectedDataTypes']), 'iOS: a data type is marked as tracking')
    # Plugins come in through Swift Package Manager (no CocoaPods): the Xcode project carries the minimum iOS version.
    pbx = (ROOT / 'ios/Runner.xcodeproj/project.pbxproj').read_text()
    targets = [float(v) for v in re.findall(r'IPHONEOS_DEPLOYMENT_TARGET = (\d+\.\d+);', pbx)]
    check(targets and min(targets) >= 15.0, f'iOS: deployment target must be >= 15.0 (Firebase), got {targets}')
    check(not (ROOT / 'ios/Podfile').exists(), 'iOS: no Podfile — every plugin is a Swift Package; a Podfile re-adds CocoaPods hooks')


def well_known():
    d = ROOT / 'deploy/well-known'
    aasa = json.loads((d / 'apple-app-site-association').read_text())
    comps = [c['/'] for c in aasa['applinks']['details'][0]['components']]
    check([c.rstrip('*') for c in comps] == LINK_PATHS, f'AASA paths {comps} != {LINK_PATHS}')
    links = json.loads((d / 'assetlinks.json').read_text())
    check(links[0]['target']['package_name'] == 'shop.kinan.app', 'assetlinks: package must be shop.kinan.app')


def no_secrets():
    pat = re.compile(r'sk_(live|test)_|rk_live_|STRIPE_SECRET|SFC_API_TOKEN|WORLDFIRST|DATABASE_URL|BEGIN (RSA )?PRIVATE KEY|"private_key"')
    for f in list((ROOT / 'config').glob('*.json')) + list((ROOT / 'ios/Runner').glob('*.plist')) + [ROOT / 'android/app/build.gradle.kts']:
        check(not pat.search(f.read_text(encoding='utf-8')), f'secret-like value in {f.relative_to(ROOT)}')
    for f in ROOT.rglob('google-services.json'):
        errors.append(f'{f.relative_to(ROOT)}: Firebase config goes in config/<flavor>.json defines, not committed files')


for step in (android, ios, well_known, no_secrets):
    try:
        step()
    except Exception as e:  # a missing / unparsable file is a failure too
        errors.append(f'{step.__name__}: {type(e).__name__}: {e}')

if errors:
    print('Native config check FAILED:')
    print('\n'.join(f'  - {e}' for e in errors))
    sys.exit(1)
print('Native config check passed (Android manifest + Gradle, iOS plists + entitlements + privacy manifest, well-known).')
