#!/usr/bin/env python3
# Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE.
"""Launcher icons drawn from the original logos (needs Pillow; run from the repository root):

* Kinan Shop on iOS: every size of AppIcon.appiconset from the logo of the Android app.
* Seller, Ship, Reels, Warehouse and Admin on Android 8+: an adaptive icon, so round and squircle launchers keep the whole
  bag instead of shrinking the square picture onto a white plate. The logo is the one of the app's 1024 px iOS icon.
"""
import json
import pathlib

from PIL import Image, ImageChops

ROOT = pathlib.Path(__file__).resolve().parent.parent
SETS = 'ios/Runner/Assets.xcassets/AppIcon.appiconset'
RES = 'android/app/src/main/res'
CANVAS = 432  # 108dp at xxxhdpi
LOGO = 232  # 58dp: inside the 72dp a round launcher shows


def clean(im, plate):
    """The picture on a plate of exactly one colour (the originals carry faint compression noise around the logo)."""
    diff = ImageChops.difference(im, Image.new('RGB', im.size, plate)).convert('L').point(lambda v: 255 if v > 8 else 0)
    out = Image.new('RGB', im.size, plate)
    out.paste(im, mask=diff)
    return out, diff.getbbox()


def shop_ios():
    mark, _ = clean(Image.open(ROOT / 'mobile' / RES / 'drawable-nodpi/kinan_mark.png').convert('RGB'), (255, 255, 255))
    folder = ROOT / 'mobile' / SETS
    for x in json.loads((folder / 'Contents.json').read_text())['images']:
        side = round(float(x['size'].split('x')[0]) * int(x['scale'][0]))
        mark.resize((side, side), Image.LANCZOS).save(folder / x['filename'], optimize=True)


def adaptive(app):
    im = Image.open(ROOT / app / SETS / 'Icon-App-1024x1024@1x.png').convert('RGB')
    plate = im.getpixel((3, 3))
    if min(plate) >= 250:
        plate = (255, 255, 255)
    im, box = clean(im, plate)
    logo = im.crop(box)
    logo.thumbnail((LOGO, LOGO), Image.LANCZOS)
    front = Image.new('RGB', (CANVAS, CANVAS), plate)
    front.paste(logo, ((CANVAS - logo.width) // 2, (CANVAS - logo.height) // 2))
    res = ROOT / app / RES
    front.save(res / 'mipmap-xxxhdpi/ic_launcher_foreground.png', optimize=True)
    (res / 'mipmap-anydpi-v26').mkdir(exist_ok=True)
    (res / 'mipmap-anydpi-v26/ic_launcher.xml').write_text(
        '<?xml version="1.0" encoding="utf-8"?>\n<!-- Written by scripts/build-app-icons.py -->\n'
        '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n'
        '    <background android:drawable="@color/launcher_plate" />\n'
        '    <foreground android:drawable="@mipmap/ic_launcher_foreground" />\n</adaptive-icon>\n')
    (res / 'values/launcher_plate.xml').write_text(
        '<?xml version="1.0" encoding="utf-8"?>\n<!-- Written by scripts/build-app-icons.py -->\n'
        f'<resources>\n    <color name="launcher_plate">#{"%02X%02X%02X" % plate}</color>\n</resources>\n')


if __name__ == '__main__':
    shop_ios()
    for name in ('seller', 'ship', 'reels', 'warehouse', 'admin'):
        adaptive(name)
