#!/usr/bin/env python3
# Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
# Proprietary and confidential. See LICENSE.
"""Physical-goods store compliance (App Store 3.1.3(e), Google Play payments policy) — static checks, run in CI.

1. The app's code and texts (lib/**/*.dart, lib/l10n/*.arb) never mention stored value, wallets, store credit, points,
   top-ups, gift cards, coins, memberships / subscriptions or in-app purchases, and never call the website's wallet or
   points endpoints. The only exception: the backend's account-deletion field names `wallet_balance` /
   `forfeit_wallet` on the wire (lib/features/account_compliance/), shown to customers as a "refund balance".
2. No in-app purchase plugin in pubspec.yaml.
3. Stripe wiring: Apple Pay merchant entitlement == the merchant ID the app passes to Stripe; Google Pay flag in the
   Android manifest; MainActivity is a FlutterFragmentActivity (PaymentSheet requirement).
Usage (from mobile/): python3 -I tool/check_store_compliance.py
"""
import pathlib
import plistlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
errors = []

FORBIDDEN = [
    r"\bwallets?\b", r"store[ _-]?credits?", r"\btop[ -]?ups?\b", r"gift[ _-]?cards?", r"\bcoins?\b", r"\bpoints\b",
    r"\bmemberships?\b", r"\bsubscriptions?\b", r"in[ -]?app[ -]?purchases?", r"\bloyalty\b", r"virtual currenc", r"\bvouchers?\b",
    r"apply-wallet|pay-wallet|remove-wallet|points/redeem",
    "محفظ", "نقاط", "اشتراك", "بطاقة هدي", "قسيمة",
]
pattern = re.compile("|".join(FORBIDDEN), re.IGNORECASE)
WIRE_NAMES = re.compile(r"[`'\"](wallet_balance|forfeit_wallet)[`'\"]|\bforfeit_wallet\b|\bwallet_balance\b")

files = [p for p in (ROOT / "lib").rglob("*.dart") if "/l10n/app_localizations" not in p.as_posix()]
files += list((ROOT / "lib" / "l10n").glob("*.arb"))
for package in ('kinan_core', 'kinan_device', 'kinan_apple', 'kinan_account'):
    lib = ROOT.parent / "packages" / package / "lib"
    files.extend(p for p in lib.rglob("*.dart") if "/l10n/app_localizations" not in p.as_posix())
    files.extend(lib.rglob("*.arb"))
for path in files:
    rel = path.relative_to(ROOT if path.is_relative_to(ROOT) else ROOT.parent).as_posix()
    for n, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        text = WIRE_NAMES.sub("", line) if rel.startswith("lib/features/account_compliance/") else line
        m = pattern.search(text)
        if m:
            errors.append(f"{rel}:{n}: '{m.group(0)}' — physical goods only: no stored value / digital goods wording or calls")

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
# Light first: the app opens light whatever the phone's dark-mode setting; dark is chosen in Preferences only.
night = sorted(p.name for p in (ROOT / "android/app/src/main/res").iterdir() if "night" in p.name)
if night:
    errors.append(f"res: no night resources (the app always opens light): {night}")
if (ROOT / "ios/Runner/Assets.xcassets/LaunchBackground.imageset/darkbackground.png").exists() or "luminosity" in (ROOT / "ios/Runner/Assets.xcassets/LaunchBackground.imageset/Contents.json").read_text(encoding="utf-8"):
    errors.append("iOS launch background must not have a dark appearance (the app always opens light)")
for styles in ("values",):
    s = (ROOT / f"android/app/src/main/res/{styles}/styles.xml").read_text(encoding="utf-8")
    if re.search(r'parent="@android:style/Theme\.', s):
        errors.append(f"res/{styles}/styles.xml: themes must descend from AppCompat / MaterialComponents (Stripe)")

if errors:
    print("Store compliance check FAILED:")
    for e in errors:
        print("  -", e)
    sys.exit(1)
print(f"Store compliance check passed ({len(files)} files scanned; Stripe Apple Pay / Google Pay wiring OK).")
