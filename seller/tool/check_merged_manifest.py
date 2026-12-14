#!/usr/bin/env python3
"""Check the seller release after Gradle has merged all library declarations."""
from pathlib import Path
import xml.etree.ElementTree as ET

root = Path(__file__).resolve().parents[1]
files = sorted((root / "build/app/intermediates/merged_manifests/prodRelease").glob("**/AndroidManifest.xml"))
if not files:
    raise SystemExit("Build the seller prodRelease first")
name = "{http://schemas.android.com/apk/res/android}name"
allowed = {"android.permission." + p for p in (
    "INTERNET", "ACCESS_NETWORK_STATE", "WAKE_LOCK", "NFC", "VIBRATE", "USE_BIOMETRIC", "USE_FINGERPRINT"
)} | {"com.google.android.c2dm.permission.RECEIVE", "shop.kinan.seller.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION"}
for path in files:
    permissions = {e.attrib[name] for e in ET.parse(path).getroot() if e.tag.startswith("uses-permission")}
    print(path.relative_to(root))
    print(*sorted(permissions), sep="\n")
    if "android.permission.INTERNET" not in permissions or permissions - allowed:
        raise SystemExit(f"Review seller permissions: {sorted(permissions - allowed)}")
print("Seller merged manifest permissions OK.")
