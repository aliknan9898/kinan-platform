#!/usr/bin/env python3
# Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
# Proprietary and confidential. See LICENSE.
"""After `flutter build appbundle --flavor prod`: the MERGED manifest (app + every plugin + Stripe / Firebase SDKs)
must not request any permission that triggers a Google Play policy declaration. Lists every permission it finds.
Usage (from mobile/, after the build): python3 -I tool/check_merged_manifest.py [path/to/AndroidManifest.xml]
"""
import pathlib
import sys
import xml.etree.ElementTree as ET

ROOT = pathlib.Path(__file__).resolve().parent.parent
A = "{http://schemas.android.com/apk/res/android}"
FORBIDDEN = {
    "android.permission.READ_EXTERNAL_STORAGE", "android.permission.WRITE_EXTERNAL_STORAGE", "android.permission.MANAGE_EXTERNAL_STORAGE",
    "android.permission.READ_MEDIA_IMAGES", "android.permission.READ_MEDIA_VIDEO", "android.permission.READ_MEDIA_AUDIO",
    "android.permission.READ_MEDIA_VISUAL_USER_SELECTED", "android.permission.CAMERA", "android.permission.RECORD_AUDIO",
    "android.permission.ACCESS_FINE_LOCATION", "android.permission.ACCESS_COARSE_LOCATION", "android.permission.ACCESS_BACKGROUND_LOCATION",
    "android.permission.READ_CONTACTS", "android.permission.READ_PHONE_STATE", "android.permission.READ_SMS", "android.permission.SEND_SMS",
    "android.permission.READ_CALL_LOG", "android.permission.QUERY_ALL_PACKAGES", "android.permission.SYSTEM_ALERT_WINDOW",
    "android.permission.REQUEST_INSTALL_PACKAGES", "com.google.android.gms.permission.AD_ID",
}

if len(sys.argv) > 1:
    paths = [pathlib.Path(sys.argv[1])]
else:
    paths = sorted(p for p in (ROOT / "build/app/intermediates").glob("**/AndroidManifest.xml")
                   if "merged_manifest" in p.as_posix() and "prodRelease" in p.as_posix())
if not paths:
    print("No merged prodRelease manifest found: build the prod bundle first.")
    sys.exit(2)

manifest = paths[0]
perms = sorted({e.get(f"{A}name") for e in ET.parse(manifest).getroot().iter() if e.tag in ("uses-permission", "uses-permission-sdk-23")})
print(f"{manifest.relative_to(ROOT) if manifest.is_relative_to(ROOT) else manifest}:")
for p in perms:
    print("  ", p)
bad = [p for p in perms if p in FORBIDDEN]
if bad:
    print("FAILED — forbidden permissions in the merged manifest:", ", ".join(bad))
    sys.exit(1)
print("Merged manifest permissions OK.")
