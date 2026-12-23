#!/usr/bin/env python3
"""Check the ship release after Gradle has merged all library declarations."""
from pathlib import Path
import xml.etree.ElementTree as ET

root = Path(__file__).resolve().parents[1]
files = sorted((root / "build/app/intermediates/merged_manifests/prodRelease").glob("**/AndroidManifest.xml"))
if not files:
    raise SystemExit("Build the ship prodRelease first")
name = "{http://schemas.android.com/apk/res/android}name"
allowed = {"android.permission.INTERNET", "shop.kinan.ship.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION"}
for path in files:
    permissions = {e.attrib[name] for e in ET.parse(path).getroot() if e.tag.startswith("uses-permission")}
    print(path.relative_to(root))
    print(*sorted(permissions), sep="\n")
    if "android.permission.INTERNET" not in permissions or permissions - allowed:
        raise SystemExit(f"Review ship permissions: {sorted(permissions - allowed)}")
print("Ship merged manifest permissions OK.")
