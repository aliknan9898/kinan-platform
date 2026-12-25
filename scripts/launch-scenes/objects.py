# Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary - see LICENSE.
"""Renders the small shared 3D objects (empty pages, stages, results) with the materials of the launch scenes.

  pip install bpy==5.2.6 pillow      # Python 3.13
  python objects.py WORK_DIR [name ...] [--draft]

Writes public/assets/obj-NAME.webp: transparent, at most 288 px (shown at up to 144) and 15 KB. One camera, one light from
the top left, the same cream, green, gold and kraft for every object. No text, no logo, and no red: red means an error.
"""
import math
import os
import sys

import bpy
from PIL import Image, ImageFilter

import render as kit

CREAM, GREEN, GOLD, KRAFT = '#f3e9d8', '#036747', '#ffbd00', '#dcb88e'
ASSETS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'assets')


class Objects(kit.Set):
    def __init__(self):
        super().__init__('shop')
        self.cream = kit.mat('cream', kit.lin(CREAM), .45, coat=.15)
        self.green = kit.mat('green', kit.lin(GREEN, .72), .34, coat=.35)
        self.leaf = kit.mat('leaf', kit.lin('#0a7a53', .85), .36, coat=.3)
        self.sun = kit.mat('sun', kit.lin(GOLD), .3, coat=.5)
        self.coin = kit.mat('coin', kit.lin('#ffb91f'), .26, .75)
        self.box_paper = kit.mat('paper', kit.lin(KRAFT), .62)
        self.ink = kit.mat('ink', kit.lin('#24332d'), .5)

    def heart(self, at, s, m, turn=0.0, tilt=0.0):
        """A full, soft heart: for every direction, the distance to the classic heart surface."""
        def inside(x, y, z):
            q = x * x + 2.25 * y * y + z * z - 1
            return q ** 3 - x * x * z ** 3 - .1125 * y * y * z ** 3 < 0
        n, k, verts, faces = 160, 96, [], []
        for i in range(k + 1):
            a = math.pi * i / k
            for j in range(n):
                b = 2 * math.pi * j / n
                d = (math.cos(a), math.sin(a) * math.cos(b), math.sin(a) * math.sin(b))   # poles at the sides, out of sight
                lo, hi = 0.0, 2.0
                for _ in range(26):
                    mid = (lo + hi) / 2
                    lo, hi = (mid, hi) if inside(*(c * mid for c in d)) else (lo, mid)
                verts.append([c * lo for c in d])
        for i in range(k):
            for j in range(n):
                faces.append((i * n + j, (i + 1) * n + j, (i + 1) * n + (j + 1) % n, i * n + (j + 1) % n))
        me = bpy.data.meshes.new('heart')
        me.from_pydata(verts, [], faces)
        me.materials.append(m)
        me.validate()
        o = bpy.data.objects.new('heart', me)
        self.group.objects.link(o)
        for p in me.polygons:
            p.use_smooth = True
        o.modifiers.new('s', 'SMOOTH').iterations = 6
        o.location, o.scale = at, (s, s, s)
        o.rotation_euler = (0, math.radians(tilt), math.radians(turn))
        return o

    def coins(self, x, y, n, r=.3):
        for i in range(n):
            dx = .025 * math.sin(i * 2.3)
            self.cyl((x + dx, y, .05 + i * .1), r, .092, self.coin, .018)
            self.ring((x + dx, y, .097 + i * .1), r * .74, .011, self.coin)

    # ---------- the objects ----------
    def parcel_(self):
        r = self.root(-.12, .1, 0, 28)
        w, d, h = 1.7, 1.35, 1.2
        self.box((0, 0, h / 2), (w, d, h), self.box_paper, .035, r)
        self.box((0, 0, h / 2), (.3, d + .014, h + .014), self.green, .006, r)
        self.box((-.5, -d / 2 - .008, .42), (.5, .02, .44), self.cream, .012, r)          # the label
        for i, bw in enumerate((.03, .015, .04, .015, .03, .02)):
            self.box((-.66 + i * .064, -d / 2 - .02, .49), (bw, .01, .17), self.ink, 0, r)
        self.box((-.56, -d / 2 - .02, .3), (.28, .01, .035), self.ink, 0, r)
        q = self.root(.98, -.78, 0, 12)                                                    # a small one in front
        self.box((0, 0, .3), (.74, .62, .6), self.sun, .035, q)
        self.box((0, 0, .3), (.13, .634, .614), self.cream, .005, q)

    def heart_(self):
        self.heart((-.08, .1, .98), .98, self.green, 16, -6)
        self.heart((.98, -.62, .46), .46, self.sun, -10, 12)

    def wallet_(self):
        r = self.root(-.1, .1, 0, 20)
        for x, y, z, m, t in ((-.1, .16, 1.18, self.sun, -7), (.1, .04, 1.08, self.cream, 5)):   # cards
            c = self.poly(self.rounded(1.35, .9, .1), .035, m, r, (x, y, z), .01)
            c.rotation_euler = (math.pi / 2, math.radians(t), 0)
        self.poly(self.rounded(2.0, 1.32, .2), .2, self.green, r, (0, .28, .7), .05)       # back
        self.poly(self.rounded(2.0, 1.16, .2), .24, self.leaf, r, (0, -.14, .62), .05)     # front
        self.poly(self.rounded(1.8, .96, .13), .01, self.leaf, r, (0, -.31, .62), .012)
        self.poly(self.rounded(.72, .42, .2), .1, self.green, r, (.74, -.36, .66), .04)    # clasp
        self.cyl((.62, -.45, .66), .095, .07, self.coin, .02, r, (math.pi / 2, 0, 0), 64)
        self.coins(-1.12, -.72, 3)
        self.coins(-.52, -.98, 1)

    def scene(self):
        w = bpy.data.worlds.new('w')
        bpy.context.scene.world = w
        w.use_nodes = True
        w.node_tree.nodes['Background'].inputs[0].default_value = (1, .98, .95, 1)
        w.node_tree.nodes['Background'].inputs[1].default_value = .55
        self.light('AREA', (-4.5, -5, 7), (0, 0, .5), 620, 2.6, (1, .97, .92))
        self.light('AREA', (5.5, -4, 3), (0, 0, .7), 130, 4, (1, .92, .8))
        self.light('AREA', (1.5, 5, 5), (0, 0, .8), 260, 2.5, (1, 1, 1))


NAMES = ('parcel', 'heart', 'wallet')


def pack(png, name):
    """Crops the object and lays one soft contact shadow under it, the same for all, readable on light and dark pages."""
    im = Image.open(png).convert('RGBA')
    im = im.crop(im.getbbox())
    im.thumbnail((264, 264), Image.LANCZOS)
    w, h = im.size
    pad, drop = 12, 22
    page = Image.new('RGBA', (w + 2 * pad, h + pad + drop))
    flat = im.getchannel('A').resize((int(w * .92), max(14, h // 8)), Image.LANCZOS).point(lambda v: int(v * .26))
    shade = Image.new('L', page.size)
    shade.paste(flat, (pad + int(w * .04), pad + h - flat.height // 2 - 8))
    shade = shade.filter(ImageFilter.GaussianBlur(5))
    page.paste(Image.new('RGBA', page.size, (18, 34, 28, 255)), (0, 0))
    page.putalpha(shade)
    page.alpha_composite(im, (pad, pad))
    page = page.crop((0, pad - 2, page.width, page.height))
    out = os.path.join(ASSETS, f'obj-{name}.webp')
    for q in range(90, 40, -4):
        page.save(out, 'WEBP', quality=q, method=6)
        if os.path.getsize(out) <= 15 * 1024:
            break
    print(name, page.size, os.path.getsize(out), 'q', q)


if __name__ == '__main__':
    os.makedirs(kit.OUT, exist_ok=True)
    for name in kit.args[1:] or NAMES:
        s = Objects()
        kit.setup()
        bpy.context.scene.cycles.samples = 24 if kit.DRAFT else 64
        bpy.context.scene.render.film_transparent = True
        s.use('object')
        getattr(s, name + '_')()
        s.scene()
        kit.camera((0, -11, 5.2), (0, 0, .68), 4.4, (900, 760))
        png = f'{kit.OUT}/{name}.png'
        bpy.context.scene.render.filepath = png
        bpy.ops.render.render(write_still=True)
        pack(png, name)
