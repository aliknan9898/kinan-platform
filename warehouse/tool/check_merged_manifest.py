#!/usr/bin/env python3
"""Check the warehouse release after Gradle has merged all library declarations."""
from pathlib import Path
import xml.etree.ElementTree as ET

root = Path(__file__).resolve().parents[1]
files = sorted((root / "build/app/intermediates/merged_manifests/prodRelease").glob("**/AndroidManifest.xml"))
if not files:
    raise SystemExit("Build the warehouse prodRelease first")
name = "{http://schemas.android.com/apk/res/android}name"
# ACCESS_NETWORK_STATE comes from the barcode library (ML Kit); it shows nothing to the person and reads no data.
allowed = {"android.permission.INTERNET", "android.permission.CAMERA", "android.permission.ACCESS_NETWORK_STATE",
           "shop.kinan.warehouse.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION"}
for path in files:
    permissions = {e.attrib[name] for e in ET.parse(path).getroot() if e.tag.startswith("uses-permission")}
    print(path.relative_to(root))
    print(*sorted(permissions), sep="\n")
    if "android.permission.INTERNET" not in permissions or permissions - allowed:
        raise SystemExit(f"Review warehouse permissions: {sorted(permissions - allowed)}")
print("Warehouse merged manifest permissions OK.")
