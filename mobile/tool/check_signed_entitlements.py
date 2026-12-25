"""Checks what a signed iPhone app was really signed with, before it is sent to TestFlight.

Usage: python3 -I tool/check_signed_entitlements.py <signed entitlements plist> <Apple Team ID>
"""
import pathlib
import plistlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
BUNDLE_ID = 'shop.kinan.app'


def problems(signed, wanted, team):
    out = []
    expected = {
        **wanted,
        'aps-environment': 'production',  # Apple's distribution profile replaces "development"
        'application-identifier': f'{team}.{BUNDLE_ID}',
        'com.apple.developer.team-identifier': team,
    }
    for key, value in expected.items():
        if signed.get(key) != value:
            out.append(f'{key}: expected {value!r}, signed with {signed.get(key)!r}')
    if signed.get('get-task-allow'):
        out.append('get-task-allow is on: this is a development build')
    return out


if __name__ == '__main__':
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    with open(sys.argv[1], 'rb') as f:
        signed = plistlib.load(f)
    with open(ROOT / 'ios/Runner/Runner.entitlements', 'rb') as f:
        wanted = plistlib.load(f)
    found = problems(signed, wanted, sys.argv[2])
    for p in found:
        print(f'FAIL {p}')
    if found:
        sys.exit(1)
    print('Signed entitlements check passed.')
