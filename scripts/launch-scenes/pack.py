# Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary - see LICENSE.
"""python pack.py RENDER_DIR public/assets shop seller ...

Adds the soft glow of the light lines, checks the frame and writes the WebP files the apps use."""
import sys
from PIL import Image, ImageChops, ImageFilter
SRC, OUT, *apps = sys.argv[1:]
def bloom(im):
    im = im.convert('RGB'); k = im.width / 900
    r, g, b = im.split()
    warm = ImageChops.multiply(r.point(lambda v: 255 if v > 235 else 0), g.point(lambda v: 255 if v > 185 else 0))
    lines = Image.composite(im, Image.new('RGB', im.size), warm)
    for rad, gain in ((10, .75), (42, .9)):
        im = ImageChops.screen(im, lines.filter(ImageFilter.GaussianBlur(rad * k)).point(lambda v, gain=gain: int(v * gain)))
    return im
def shade(im, top, bottom):  # calmer behind the status bar and behind the name
    h = im.height; m = Image.new('L', (1, h))
    for y in range(h):
        t = y / h
        m.putpixel((0, y), int(255 * (top * max(0, 1 - t / .22) + bottom * max(0, (t - .62) / .38))))
    return Image.composite(Image.new('RGB', im.size, tuple(v // 5 for v in im.resize((1, 1)).getpixel((0, 0)))), im, m.resize(im.size))
for a in apps:
    shade(bloom(Image.open(f'{SRC}/{a}-set.png')), .55, .75).save(f'{OUT}/launch-{a}-set.webp', quality=80, method=6)
    bloom(Image.open(f'{SRC}/{a}-signin.png')).save(f'{OUT}/launch-{a}-signin.webp', quality=80, method=6)
    for side in ('left', 'right'):
        im = Image.open(f'{SRC}/{a}-{side}.png').convert('RGBA')
        im.putalpha(im.getchannel('A').point(lambda v: max(0, round((v - 24) * 255 / 231))))
        w, h = im.size
        x0, x1, y0, y1 = (0, round(w * .5), round(h * .36), round(h * .72)) if side == 'left' else (w - round(w * .5), w, round(h * .36), round(h * .72))
        whole = im.getchannel('A').point(lambda v: 255 if v > 32 else 0).getbbox()  # single faint pixels do not count
        assert whole[0] >= x0 and whole[2] <= x1 and whole[1] >= y0 and whole[3] <= y1, (a, side, whole, 'outside the frame the apps place it in')
        im.crop((x0, y0, x1, y1)).save(f'{OUT}/launch-{a}-{side}.webp', quality=82, method=6)
