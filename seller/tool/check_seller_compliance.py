#!/usr/bin/env python3
# Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
# Proprietary and confidential. See LICENSE.
"""Release checks for the Kinan Seller app (run in CI from seller/):

1. App Store 3.1.3 / Play payments policy: the app's code and texts never offer stored value, wallets, points,
   subscriptions, gift cards or in-app purchases (same word list as mobile/tool/check_store_compliance.py).
2. Android permissions: the app manifest asks for INTERNET only and strips what the shared package's plugins add.
3. No server secrets anywhere under lib/, config/ or the native projects.
"""
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
errors = []

FORBIDDEN = [
    r"\bwallets?\b", r"store[ _-]?credits?", r"\btop[ -]?ups?\b", r"gift[ _-]?cards?", r"\bcoins?\b", r"\bpoints\b",
    r"\bmemberships?\b", r"\bsubscriptions?\b", r"in[ -]?app[ -]?purchases?", r"\bloyalty\b", r"virtual currenc", r"\bvouchers?\b",
    "محفظ", "نقاط", "اشتراك", "بطاقة هدي", "قسيمة",
]
pattern = re.compile("|".join(FORBIDDEN), re.IGNORECASE)
files = [p for p in (ROOT / "lib").rglob("*.dart") if "/l10n/seller_localizations" not in p.as_posix()]
files += list((ROOT / "lib" / "l10n").glob("*.arb"))
for f in files:
    for n, line in enumerate(f.read_text(encoding="utf-8").splitlines(), 1):
        if pattern.search(line):
            errors.append(f"{f.relative_to(ROOT)}:{n}: store-policy word: {line.strip()}")

manifest = (ROOT / "android/app/src/main/AndroidManifest.xml").read_text(encoding="utf-8")
asked = set(re.findall(r'<uses-permission android:name="([^"]+)"\s*/>', manifest))
if asked != {"android.permission.INTERNET"}:
    errors.append(f"AndroidManifest.xml asks for {sorted(asked)}; only INTERNET is approved (owner approval for more)")
for p in ["CAMERA", "READ_MEDIA_IMAGES", "POST_NOTIFICATIONS", "com.google.android.gms.permission.AD_ID"]:
    if not re.search(rf'android:name="[^"]*{re.escape(p)}" tools:node="remove"', manifest):
        errors.append(f"AndroidManifest.xml must strip {p} (tools:node=\"remove\")")
if 'android:allowBackup="false"' not in manifest:
    errors.append("AndroidManifest.xml must keep allowBackup=false (session tokens never leave the phone)")

SECRET = re.compile(r"sk_(live|test)_[A-Za-z0-9]|rk_live_|whsec_|postgres(ql)?://")
for base in ["lib", "config", "android/app/src", "ios/Runner"]:
    for f in (ROOT / base).rglob("*"):
        if f.is_file() and f.suffix in {".dart", ".json", ".xml", ".kt", ".plist", ".swift", ".arb"}:
            if SECRET.search(f.read_text(encoding="utf-8", errors="ignore")):
                errors.append(f"{f.relative_to(ROOT)}: looks like a server secret")

if errors:
    print("\n".join(errors))
    sys.exit(1)
print(f"Seller compliance check passed ({len(files)} files scanned; INTERNET-only manifest; no secrets).")
