#!/usr/bin/env python3
# Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
# Proprietary and confidential. See LICENSE.
"""Pairs web_<name>.png (seller.html) and app_<name>.png (seller app) side by side into cmp_seller_<name>.jpg.

    python3 -I seller/tool/qa/pair_shots.py <shots dir> <output dir>
"""
import pathlib
import sys

from PIL import Image, ImageDraw

src, dst = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
dst.mkdir(parents=True, exist_ok=True)
GAP, HEAD = 24, 34
for web in sorted(src.glob('web_*.png')):
    name = web.stem[4:]
    app = src / f'app_{name}.png'
    if not app.exists():
        print('no app shot for', name)
        continue
    a, b = Image.open(web).convert('RGB'), Image.open(app).convert('RGB')
    h = max(a.height, b.height)
    out = Image.new('RGB', (a.width + GAP + b.width, h + HEAD), 'white')
    d = ImageDraw.Draw(out)
    d.text((8, 10), 'Website (seller.html)', fill='black')
    d.text((a.width + GAP + 8, 10), 'Seller app (Flutter)', fill='black')
    out.paste(a, (0, HEAD))
    out.paste(b, (a.width + GAP, HEAD))
    target = dst / f'cmp_seller_{name}.jpg'
    out.save(target, quality=72, optimize=True)
    print(target.name, out.size, f'{target.stat().st_size // 1024} KB')
