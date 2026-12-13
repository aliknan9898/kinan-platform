#!/usr/bin/env python3
# Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
# Proprietary and confidential. See LICENSE.
"""Check physical-goods payment wiring and shell permissions."""
import pathlib
import plistlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
errors = []

files = list((ROOT / "lib/shell").glob("*.dart"))
info = plistlib.loads((ROOT / 'ios/Runner/Info.plist').read_bytes())
for key in ['NSCameraUsageDescription','NSPhotoLibraryUsageDescription','NSLocationWhenInUseUsageDescription']:
    if not info.get(key):
        errors.append(key + " missing")
if not files or info.get("WKAppBoundDomains") != ["kinan.shop"]:
    errors.append("Missing shell or app-bound domain")
for path in files + [ROOT / "android/app/build.gradle.kts", ROOT / "pubspec.yaml"]:
    if re.search(r"StoreKit|billingclient|in_app_purchase|play_billing", path.read_text(), re.I):
        errors.append(f"Unexpected digital billing in {path.name}")

pubspec = (ROOT / "pubspec.yaml").read_text(encoding="utf-8")
if re.search(r"^\s*(in_app_purchase|purchases_flutter|flutter_inapp_purchase)\s*:", pubspec, re.M):
    errors.append("pubspec.yaml: in-app purchase plugin present (physical goods are paid with Stripe)")
if not re.search(r"^\s*flutter_stripe\s*:", pubspec, re.M):
    errors.append("pubspec.yaml: flutter_stripe missing")

ent = plistlib.loads((ROOT / "ios/Runner/Runner.entitlements").read_bytes())
merchants = ent.get("com.apple.developer.in-app-payments") or []
payment = (ROOT / "lib/features/cart_checkout/domain/payment.dart").read_text(encoding="utf-8")
m = re.search(r"appleMerchantId = '([^']+)'", payment)
if not m or merchants != [m.group(1)]:
    errors.append(f"Apple Pay merchant mismatch: entitlements {merchants} vs payment.dart {m.group(1) if m else None}")

manifest = (ROOT / "android/app/src/main/AndroidManifest.xml").read_text(encoding="utf-8")
if not re.search(r'android:name="com\.google\.android\.gms\.wallet\.api\.enabled"\s+android:value="true"', manifest):
    errors.append("AndroidManifest.xml: Google Pay meta-data com.google.android.gms.wallet.api.enabled missing")
activity = (ROOT / "android/app/src/main/kotlin/shop/kinan/app/MainActivity.kt").read_text(encoding="utf-8")
if "FlutterFragmentActivity()" not in activity:
    errors.append("MainActivity.kt must extend FlutterFragmentActivity (Stripe PaymentSheet)")
for styles in ("values", "values-night", "values-v31", "values-night-v31"):
    s = (ROOT / f"android/app/src/main/res/{styles}/styles.xml").read_text(encoding="utf-8")
    if re.search(r'parent="@android:style/Theme\.', s):
        errors.append(f"res/{styles}/styles.xml: themes must descend from AppCompat / MaterialComponents (Stripe)")

if errors:
    print("Store compliance check FAILED:")
    for e in errors:
        print("  -", e)
    sys.exit(1)
print(f"Store compliance check passed ({len(files)} files scanned; Stripe Apple Pay / Google Pay wiring OK).")
