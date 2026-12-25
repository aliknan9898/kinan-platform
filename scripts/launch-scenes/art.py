# Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary - see LICENSE.
"""python scripts/launch-scenes/art.py [vans] [scenes] [sites]      (from the repository root; needs pillow, numpy, scipy)

vans    The Kinan delivery van: painted in the colour of each platform, with that platform's original logo on its side.
        Writes public/assets/obj-van*.webp (at most 288 px and 15 KB) and the copies the apps carry.
scenes  The opening scene (portrait) and the sign-in scene (wide) of every platform.
        Writes public/assets/launch-APP-{set,signin}.webp and the copies the apps carry.
sites   The background of every platform on the main website, and its card on the main page.
        Writes public/assets/site-APP{,-s,-card}.webp and prints the wall colours used by public/assets/about-3d.css.

Sources: design/scenes/*.webp (AI-generated for Kinan, without any logo or text). The logo is always the original file."""
import os
import shutil
import sys

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd

SRC, WEB = 'design/scenes', 'public/assets'
# colour of the logo, its paint in daylight (very dark colours need some light to show the shape), app folder
APPS = {
    'shop': ('#016744', '#016744', 'mobile'),
    'seller': ('#48278c', '#48278c', 'seller'),
    'ship': ('#10264d', '#142f60', 'ship'),
    'warehouse': ('#1d4ed8', '#1d4ed8', 'warehouse'),
    'admin': ('#172923', '#203a31', 'admin'),
    'reels': ('#0284c7', '#0284c7', 'reels'),
}


def rgb(h):
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255


def pixels(im):
    return np.asarray(im).astype(float) / 255


def picture(a):
    return Image.fromarray((np.clip(a, 0, 1) * 255).round().astype('uint8'))


def perspective(corners, side):
    """Coefficients that lay a square picture of `side` pixels on the four corners (from the top left, clockwise)."""
    rows, right = [], []
    for (x, y), (u, v) in zip(corners, ((0, 0), (side, 0), (side, side), (0, side))):
        rows += [[x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]]
        right += [u, v]
    return np.linalg.solve(np.array(rows, float), np.array(right, float))


def mark(app):
    """The original logo without its coloured tile: the paint of the van is that colour."""
    a = pixels(Image.open(f'{WEB}/launch-{app}-logo.webp').convert('RGBA').resize((640, 640), Image.LANCZOS))
    tile = np.median(a[..., :3][a[..., 3] > .9].reshape(-1, 3), 0)
    k = np.clip(np.max(np.clip((a[..., :3] - tile) / (1 - tile + 1e-6), 0, 1), 2) / .8, 0, 1)[..., None]
    colour = np.where(k > .02, np.clip((a[..., :3] - tile * (1 - k)) / np.maximum(k, .02), 0, 1), 1)
    return picture(np.dstack([colour, k * a[..., 3:]]))


def vans():
    im = pixels(Image.open(f'{SRC}/van.webp').convert('RGB'))
    h, w, _ = im.shape
    top, low = im.max(2), im.min(2)
    light, sat = im @ [.2126, .7152, .0722], top - low
    rows, columns = np.arange(h)[:, None], np.arange(w)[None, :]
    under = (rows > 845) | ((rows > 735) & (columns < 1000))  # only tyres and shadow here
    # the white studio around the van, and the soft shadow on its floor
    areas, _ = nd.label((low > np.where(under, .17, .5)) & (sat < .1))
    rim = set(areas[0]) | set(areas[-1]) | set(areas[:, 0]) | set(areas[:, -1])
    ground = nd.binary_dilation(np.isin(areas, list(rim - {0})), iterations=1)
    body = np.clip((nd.gaussian_filter((~ground).astype(float), .8) - .5) * 2, 0, 1)
    shadow = np.clip(.97 - light, 0, 1) * ground * (rows > 560)
    alpha = np.clip(body + shadow * (1 - body), 0, 1)
    paint = (np.clip((im[..., 1] - np.maximum(im[..., 0], im[..., 2]) - .01) / .05, 0, 1) * np.clip((sat / (top + 1e-6) - .18) / .15, 0, 1))[..., None]
    middle = np.median(light[230:420, 120:600])
    k = (light / middle)[..., None]
    shine = np.clip((k - 1.15) / 2.6, 0, 1)
    for app, (_, colour, folder) in APPS.items():
        coat = np.clip(np.clip(rgb(colour) * np.minimum(k, 2.2), 0, 1) * (1 - shine) + shine + np.clip(k - 1, 0, 1) * .035, 0, 1)
        out = im * (1 - paint) + coat * paint
        logo = mark(app)
        logo = pixels(logo.transform((w, h), Image.PERSPECTIVE, perspective(((178, 163), (531, 140), (531, 512), (178, 495)), logo.width), Image.BICUBIC))
        shade = np.clip(nd.gaussian_filter(light, 1.2) / middle, .75, 1.12)[..., None] ** .55
        out = out * (1 - logo[..., 3:]) + np.clip(logo[..., :3] * shade, 0, 1) * logo[..., 3:]
        out = out * (body / np.maximum(alpha, 1e-6))[..., None]  # the shadow itself is black
        van = picture(np.dstack([out, alpha]))
        van = van.crop(van.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox())
        van = van.resize((288, round(288 * van.height / van.width)), Image.LANCZOS)
        van = Image.merge('RGBA', (*van.convert('RGB').filter(ImageFilter.UnsharpMask(.8, 60, 0)).split(), van.getchannel('A')))
        path = f'{WEB}/obj-van.webp' if app == 'shop' else f'{WEB}/obj-van-{app}.webp'
        for q in range(90, 40, -4):
            van.save(path, quality=q, method=6)
            if os.path.getsize(path) <= 15 * 1024:
                break
        for copy in (['packages/kinan_core/assets/objects/van.webp'] if app == 'shop' else [f'{folder}/assets/objects/van.webp']):
            if app == 'shop' or os.path.exists(copy):
                shutil.copy(path, copy)
        print(app, van.size, q, os.path.getsize(path))


def scenes():
    for app, (colour, _, folder) in APPS.items():
        im = Image.open(f'{SRC}/{app}-portrait.webp').convert('RGB')
        w, h = im.size
        if h < 2 * w:  # the floor goes on until the picture has the 1:2 shape of the screen
            more = 2 * w - h
            floor = im.crop((0, h - more, w, h)).transpose(Image.FLIP_TOP_BOTTOM).filter(ImageFilter.GaussianBlur(9))
            whole = Image.new('RGB', (w, 2 * w))
            whole.paste(im, (0, 0))
            whole.paste(floor, (0, h))
            im = whole
        a = pixels(im.resize((960, 1920), Image.LANCZOS))
        t = np.linspace(0, 1, 1920)[:, None, None]
        # calm behind the clock of the phone and behind the name
        dark = .30 * np.clip(1 - t / .09, 0, 1) + .86 * np.clip((t - .74) / .14, 0, 1) ** 1.2
        a = a * (1 - dark) + rgb(colour) * .28 * dark
        picture(a).save(f'{WEB}/launch-{app}-set.webp', quality=74, method=6)
        shutil.copy(f'{WEB}/launch-{app}-set.webp', f'{folder}/assets/images/launch-set.webp')
        wide = Image.open(f'{SRC}/{app}-wide.webp').convert('RGB').crop((0, 40, 1536, 940)).resize((1200, 703), Image.LANCZOS)
        wide.save(f'{WEB}/launch-{app}-signin.webp', quality=78, method=6)
        shutil.copy(f'{WEB}/launch-{app}-signin.webp', f'{folder}/assets/images/launch-signin.webp')
        print(app, *(os.path.getsize(f'{WEB}/launch-{app}-{p}.webp') for p in ('set', 'signin')))


SITES = ('shop', 'seller', 'ship', 'reels')


def sites():
    """The two groups of objects side by side, on their own empty wall: the page continues that wall behind its text."""
    for app in SITES:
        im = pixels(Image.open(f'{SRC}/{app}-wide.webp').convert('RGB'))[60:860]
        if app == 'reels':
            im = im ** 1.75  # a deeper blue: white text stays easy to read
        wall = nd.gaussian_filter1d(im[:, 730:790].mean(1), 9, axis=0)[:, None]  # one colour per row, from the empty middle
        # the picture is darker at its sides than in the middle: the wall around it takes the colour of its corner
        wall = np.clip(wall * (im[:50, :50].mean((0, 1)) / wall[:50].mean((0, 1))), 0, 1)
        join, pad, soft = 90, 110, 60
        left, right = im[:, :600], im[:, 925:]
        k = np.linspace(0, 1, join)[None, :, None]
        group = np.concatenate([left[:, :-join], left[:, -join:] * (1 - k) + right[:, :join] * k, right[:, join:]], 1)
        w = group.shape[1]
        edge = np.clip(np.minimum(np.arange(w), np.arange(w)[::-1]) / soft, 0, 1)[None, :, None]
        whole = np.repeat(wall, w + 2 * pad, 1)
        whole[:, pad:pad + w] = group * edge + wall * (1 - edge)
        big = picture(whole)
        big.save(f'{WEB}/site-{app}.webp', quality=80, method=6)
        big.resize((big.width * 6 // 10, big.height * 6 // 10), Image.LANCZOS).save(f'{WEB}/site-{app}-s.webp', quality=76, method=6)
        # the card: the first object under a higher wall, where the name is written
        top = np.repeat(np.repeat(wall[:1], {'reels': 380, 'seller': 270}.get(app, 210), 0), 600, 1)
        blend = np.linspace(0, 1, 120)[:, None, None]
        card = np.concatenate([top, wall[:120] * (1 - blend) + left[:120] * blend, left[120:]], 0)
        picture(card).resize((420, round(420 * len(card) / 600)), Image.LANCZOS).save(f'{WEB}/site-{app}-card.webp', quality=76, method=6)
        stops = ['#%02x%02x%02x' % tuple((wall[min(799, round(799 * p / 100)), 0] * 255).round().astype(int)) for p in (0, 25, 45, 55, 60, 65, 75, 100)]
        print(app, big.size, stops, *(os.path.getsize(f'{WEB}/site-{app}{p}.webp') for p in ('', '-s', '-card')))


if __name__ == '__main__':
    wanted = sys.argv[1:] or ['vans', 'scenes', 'sites']
    if 'vans' in wanted:
        vans()
    if 'scenes' in wanted:
        scenes()
    if 'sites' in wanted:
        sites()
