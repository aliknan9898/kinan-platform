# Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary - see LICENSE.
"""Renders the small shared 3D objects (empty pages, stages, results) with the materials of the launch scenes.

  pip install bpy==5.2.6 pillow      # Python 3.13
  python objects.py WORK_DIR [name ...] [--app=seller] [--draft]

Writes public/assets/obj-NAME.webp (shop) or obj-NAME-APP.webp, where the green parts take the colour of that app's logo: transparent, at most 288 px (shown at up to 144) and 15 KB. One camera, one light from
the top left, the same cream, green, gold and kraft for every object. No text and no red: red means an error. Only the van carries the KINAN logo.
"""
import math
import os
import sys

import bpy
from PIL import Image, ImageChops, ImageFilter

import render as kit

CREAM, GOLD, KRAFT = '#f3e9d8', '#ffbd00', '#dcb88e'
APP = next((a[6:] for a in sys.argv if a.startswith('--app=')), 'shop')
# the colour of each logo, how deep it is painted, and its lighter partner
PAINT = {
    'shop': ('#016744', .72, '#0a7a53', .85),
    'seller': ('#48278c', .95, '#6a44b8', 1),
    'ship': ('#10264d', 1.5, '#1f4a94', 1),
    'warehouse': ('#1d4ed8', .85, '#3d6cf0', 1),
    'admin': ('#172923', 1.6, '#3c5a4f', 1),
    'reels': ('#0284c7', .85, '#25a7ec', 1),
}[APP]
ASSETS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'assets')


class Objects(kit.Set):
    def __init__(self):
        super().__init__(APP)
        self.livery = APP
        self.cream = kit.mat('cream', kit.lin(CREAM), .45, coat=.15)
        self.green = kit.mat('green', kit.lin(PAINT[0], PAINT[1]), .34, coat=.35)
        self.leaf = kit.mat('leaf', kit.lin(PAINT[2], PAINT[3]), .36, coat=.3)
        self.sun = kit.mat('sun', kit.lin(GOLD), .3, coat=.5)
        self.coin = kit.mat('coin', kit.lin('#ffb91f'), .26, .75)
        self.box_paper = kit.mat('paper', kit.lin(KRAFT), .62)
        self.ink = kit.mat('ink', kit.lin('#24332d'), .5)
        self.glass = kit.mat('glass', kit.lin('#cfe9de'), .06, coat=.6)
        self.glass.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = .38
        self.screen = kit.mat('window', kit.lin('#bfe0d2'), .12, coat=.5)
        # the objects of the launch scenes, in the colours of this set
        self.bright, self.base, self.white, self.yellow, self.gold, self.kraft = self.leaf, self.green, self.cream, self.sun, self.coin, self.box_paper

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

    # ---------- parts ----------
    def line(self, pts, w, m, parent=None):
        """A thick line with round ends and corners."""
        self.tube(pts, w, m, parent)
        for p in pts:
            self.ball(p, w, m, parent)

    def disc(self, at, r, h, m, parent=None):
        """A coin or button that faces the viewer."""
        return self.cyl(at, r, h, m, min(.03, h / 3), parent, (math.pi / 2, 0, 0))

    def badge(self, x, y, z, s, kind='check', m=None, sign=None, turn=0):
        r = self.root(x, y, z, turn, s)
        self.disc((0, 0, 0), .42, .16, m or self.green, r)
        f, c = -.1, sign or self.cream
        if kind == 'check':
            self.line([(-.18, f, .0), (-.05, f, -.14), (.2, f, .15)], .052, c, r)
        elif kind == 'plus':
            self.line([(-.2, f, 0), (.2, f, 0)], .055, c, r)
            self.line([(0, f, -.2), (0, f, .2)], .055, c, r)

    def lathe(self, at, profile, m, parent=None, n=96):
        """Turns a list of (radius, height) around the upright axis, with a smooth curve through the points."""
        p, k = [profile[0], *profile, profile[-1]], 8
        curve = [tuple(.5 * (2 * b[i] + (c[i] - a[i]) * t + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t * t + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * t ** 3) for i in (0, 1))
                 for a, b, c, d in zip(p, p[1:], p[2:], p[3:]) for t in (j / k for j in range(k))]
        profile = [(max(0, q), z) for q, z in curve] + [profile[-1]]
        verts = [(q * math.cos(2 * math.pi * j / n), q * math.sin(2 * math.pi * j / n), z) for q, z in profile for j in range(n)]
        faces = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(profile) - 1) for j in range(n)]
        me = bpy.data.meshes.new('lathe')
        me.from_pydata(verts, [], faces)
        me.materials.append(m)
        o = bpy.data.objects.new('lathe', me)
        self.group.objects.link(o)
        for p in me.polygons:
            p.use_smooth = True
        o.location = at
        if parent:
            o.parent = parent
        return o

    def bank_card(self, x, y, z, s, m, turn=0, tilt=0):
        r = self.root(x, y, z, turn, s, tilt)
        self.poly(self.rounded(1.9, 1.2, .15), .05, m, r, (0, 0, 0), .015)
        self.box((0, -.045, .33), (1.93, .012, .2), self.ink, .003, r)
        self.box((-.58, -.05, -.02), (.32, .03, .24), self.coin, .02, r)
        self.line([(-.7, -.05, -.36), (.05, -.05, -.36)], .028, self.cream, r)
        self.disc((.52, -.05, -.32), .13, .03, self.sun, r)
        self.disc((.7, -.056, -.32), .13, .03, self.cream, r)

    def magnifier(self, x, y, z, s, turn=0, tilt=0):
        r = self.root(x, y, z, turn, s, tilt)
        self.ring((0, 0, 0), .62, .085, self.sun, r, (math.pi / 2, 0, 0))
        self.disc((0, 0, 0), .6, .04, self.glass, r)
        self.line([(0, 0, -.68), (0, 0, -.82)], .06, self.coin, r)
        self.cyl((0, 0, -1.2), .11, .74, self.green, .04, r)

    def barcode(self, x, y, z, s, parent):
        for i, w in enumerate((.03, .015, .04, .015, .03, .02, .04)):
            self.box((x + i * .064 * s, y, z), (w * s, .01, .17 * s), self.ink, 0, parent)

    def carton(self, x, y, z, s, turn=20):
        self.parcel(x, y, s, turn, z, self.green, (1, .85, .74))

    def star(self, x, y, z, s, m, turn=0, tilt=0):
        r = self.root(x, y, z, turn, s, tilt)
        pts = [((.72 if i % 2 == 0 else .36) * math.sin(math.pi * i / 5), (.72 if i % 2 == 0 else .36) * math.cos(math.pi * i / 5)) for i in range(10)]
        self.poly(pts, .2, m, r, (0, 0, 0), .11)
        return r

    def clipboard(self, x, y, s, turn):
        r = self.root(x, y, 0, turn, s)
        self.poly(self.rounded(1.4, 1.8, .16), .08, self.green, r, (0, 0, .95), .03)
        self.poly(self.rounded(1.16, 1.5, .06), .02, self.cream, r, (0, -.085, .9), .008)
        self.poly(self.rounded(.62, .24, .09), .1, self.coin, r, (0, -.12, 1.74), .02)
        for i, z in enumerate((1.32, .95, .58)):
            self.disc((-.36, -.115, z), .1, .03, self.leaf if i < 2 else self.sun, r)
            self.line([(-.14, -.11, z), (.4 if i != 1 else .24, -.11, z)], .03, self.ink, r)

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

    # stages of an order
    def pay_(self):
        self.bank_card(-.05, .1, 1.0, 1.12, self.green, 14, -9)
        self.coins(-.82, -.72, 3)
        self.coins(-.2, -.95, 1)

    def pack_(self):
        r = self.root(0, 0, 0, 26)
        w, d, h, t = 1.6, 1.25, 1.0, .05
        for at, size in (((0, -d / 2, h / 2), (w, t, h)), ((0, d / 2, h / 2), (w, t, h)), ((-w / 2, 0, h / 2), (t, d, h)), ((w / 2, 0, h / 2), (t, d, h))):
            self.box(at, size, self.box_paper, .015, r)
        self.box((0, 0, .04), (w, d, .06), self.box_paper, 0, r)
        a = math.radians(38)
        for side in (-1, 1):
            self.box((side * (w / 2 + .23 * math.cos(a)), 0, h + .23 * math.sin(a) - .28), (.5, d, .04), self.box_paper, .012, r, (0, side * a, 0))
            self.box((0, side * (d / 2 + .2 * math.cos(a)), h + .2 * math.sin(a) - .25), (w, .42, .04), self.box_paper, .012, r, (-side * a, 0, 0))
        self.box((0, -d / 2 - .03, .5), (.26, .012, .98), self.green, .004, r)
        g = self.root(-.12, .1, .5, 8, .82)
        self.box((-.32, .1, .5), (.62, .7, 1.0), self.sun, .05, g)
        self.box((-.32, .1, .5), (.13, .714, 1.014), self.cream, .004, g)
        self.cyl((.42, .0, .45), .27, .95, self.green, .05, g)
        self.cyl((.42, .0, .98), .18, .14, self.coin, .03, g)

    def van_(self):
        self.van(0, 0, 1.12, 24, self.livery)

    def door_(self):
        r = self.root(-.1, .2, 0, 16)
        self.box((0, -.2, .07), (1.95, 1.1, .14), self.cream, .03, r)
        self.box((0, .1, 1.17), (1.44, .22, 2.12), self.cream, .05, r)
        self.box((0, -.02, 1.12), (1.1, .1, 1.9), self.green, .03, r)
        for z, h in ((1.55, .7), (.66, .62)):
            for x in (-.24, .24):
                self.box((x, -.08, z), (.34, .04, h), self.leaf, .02, r)
        self.ball((.43, -.13, 1.08), .06, self.coin, r)
        self.carton(.5, -.75, .1, .74, 24)
        self.badge(-.78, -.55, .62, .92, 'check', self.sun, self.green)

    # empty pages
    def points_(self):
        self.star(0, .1, 1.12, 1.18, self.sun, 12, -8)
        self.coins(-.86, -.55, 4)
        self.coins(.86, -.62, 2)
        self.star(1.12, -.25, .98, .36, self.green, -8, 14)

    def search_(self):
        self.carton(.42, .55, 0, 1.12, 24)
        self.magnifier(-.32, -.5, 1.3, 1.0, 8, 24)

    def bell_(self):
        r = self.root(-.05, 0, .12, 10, 1.05, -8)
        self.lathe((0, 0, 0), [(0, .3), (.72, .3), (.8, .32), (.84, .38), (.8, .45), (.66, .56), (.58, .74), (.55, 1.0), (.5, 1.22), (.4, 1.42), (.24, 1.55), (0, 1.6)], self.sun, r)
        self.ring((0, 0, .53), .7, .035, self.green, r)
        self.ball((0, 0, .24), .19, self.green, r)
        self.ring((0, 0, 1.68), .12, .042, self.coin, r, (math.pi / 2, 0, 0))
        self.ball((.68, -.55, 1.42), .23, self.green, r)

    def offline_(self):
        r = self.root(0, .1, .1, 8, 1.05)
        for x, z, q in ((-.72, .5, .46), (-.2, .86, .6), (.44, .74, .5), (.84, .46, .4), (.1, .46, .5), (-.4, .42, .42), (.5, .42, .42)):
            self.ball((x, 0, z), q, self.cream, r)
        f = -.7
        for q in (.2, .4, .6):
            self.line([(q * math.cos(math.radians(a)), f, .3 + q * math.sin(math.radians(a))) for a in range(45, 136, 6)], .05, self.green, r)
        self.ball((0, f, .3), .075, self.green, r)
        self.line([(-.45, f - .12, .2), (.5, f - .12, 1.02)], .055, self.sun, r)

    # results
    def paid_(self):
        r = self.root(-.12, .1, .08, 14, 1.05, -4)
        edge = [(.62 - .124 * i, .1 if i % 2 else 0) for i in range(11)]
        self.poly([(-.62, 1.85), (.62, 1.85)] + edge, .07, self.cream, r, (0, 0, 0), .012)
        for z, w, m in ((1.55, .5, self.green), (1.26, .84, self.ink), (1.02, .84, self.ink), (.78, .6, self.ink)):
            self.line([(-.42, -.055, z), (-.42 + w, -.055, z)], .03, m, r)
        self.line([(-.42, -.055, .46), (-.1, -.055, .46)], .045, self.sun, r)
        self.badge(.72, -.5, .58, 1.25)

    def booked_(self):
        r = self.root(-.1, .1, 0, 16, 1.05)
        self.poly(self.rounded(1.7, 1.55, .16), .2, self.cream, r, (0, 0, .82), .04)
        self.poly(self.rounded(1.7, .42, .14), .23, self.green, r, (0, 0, 1.44), .045)
        for x in (-.45, .45):
            self.ring((x, 0, 1.7), .13, .04, self.coin, r, (0, math.pi / 2, 0))
        for i in range(4):
            for j in range(3):
                self.box((-.54 + i * .36, -.15, .98 - j * .3), (.22, .03, .18), self.sun if (i, j) == (1, 1) else self.leaf if (i, j) == (0, 0) else self.box_paper, .015, r)
        self.badge(.82, -.5, .5, 1.12)

    def waiting_(self):
        r = self.root(0, 0, 0, 12, 1.05)
        for z in (.09, 1.87):
            self.cyl((0, 0, z), .72, .17, self.green, .05, r)
        for a in (30, 150, 270):
            self.cyl((.58 * math.cos(math.radians(a)), .58 * math.sin(math.radians(a)), .98), .045, 1.66, self.coin, 0, r)
        self.lathe((0, 0, 0), [(.42, .19), (.48, .34), (.44, .58), (.26, .82), (.07, .96), (.07, 1.0), (.26, 1.14), (.44, 1.38), (.48, 1.62), (.42, 1.77)], self.glass, r)
        self.lathe((0, 0, 0), [(0, .19), (.4, .19), (.44, .32), (.3, .46), (0, .66)], self.sun, r)
        self.lathe((0, 0, 0), [(0, .97), (.05, 1.0), (.23, 1.15), (.38, 1.34), (0, 1.36)], self.sun, r)
        self.cyl((0, 0, .8), .018, .4, self.sun, 0, r)

    def payfail_(self):
        self.bank_card(-.12, .15, 1.02, 1.08, self.cream, 14, -9)
        r = self.root(.74, -.55, 0, 4, 1.0)
        tri = [(x + .13 * math.cos(math.radians(a)), z + .13 * math.sin(math.radians(a)))
               for x, z, start in ((.42, .16, -90), (0, .82, 30), (-.42, .16, 150)) for a in range(start, start + 121, 12)]
        self.poly(tri, .12, self.sun, r, (0, 0, 0), .05)
        self.line([(0, -.17, .62), (0, -.17, .38)], .05, self.ink, r)
        self.ball((0, -.17, .2), .06, self.ink, r)

    # Seller
    def addproduct_(self):
        self.bag(-.22, .1, 1.08, self.green, self.coin, 18)
        self.badge(.68, -.5, .56, 1.25, 'plus', self.sun, self.green)

    def identity_(self):
        r = self.root(-.12, .1, .12, 14, 1.08, -5)
        self.poly(self.rounded(2.0, 1.32, .16), .08, self.cream, r, (0, 0, .82), .025)
        self.poly(self.rounded(2.0, .26, .1), .09, self.green, r, (0, 0, 1.36), .025)
        self.poly(self.rounded(.66, .78, .08), .02, self.leaf, r, (-.55, -.07, .72), .008)
        self.disc((-.55, -.1, .86), .15, .05, self.sun, r)
        self.poly([(.26 * math.cos(math.radians(a)), .24 * math.sin(math.radians(a))) for a in range(0, 181, 10)], .04, self.sun, r, (-.55, -.1, .42), .01)
        for z, w in ((1.0, .7), (.78, .5)):
            self.line([(.04, -.07, z), (.04 + w, -.07, z)], .032, self.ink, r)
        q = self.root(.86, -.5, 0, 2, 1.0)
        side = [(.42, .82), (.42, .5), (.34, .28), (.18, .12), (0, .02)]
        self.poly([(0, .94)] + side + [(-x, z) for x, z in side[-2::-1]], .1, self.sun, q, (0, 0, .05), .05)
        self.line([(-.17, -.13, .56), (-.04, -.13, .42), (.2, -.13, .7)], .05, self.green, q)

    def payout_(self):
        r = self.root(-.08, .2, 0, 18, 1.02)
        self.box((0, 0, .08), (2.0, 1.1, .16), self.cream, .03, r)
        self.box((0, 0, .22), (1.8, .95, .12), self.cream, .03, r)
        self.box((0, .12, .78), (1.4, .6, 1.0), self.green, .02, r)
        for x in (-.66, -.22, .22, .66):
            self.cyl((x, -.3, .78), .105, 1.0, self.cream, .01, r)
            self.box((x, -.3, .32), (.28, .28, .08), self.cream, .015, r)
            self.box((x, -.3, 1.24), (.28, .28, .08), self.cream, .015, r)
        self.box((0, 0, 1.36), (1.86, 1.0, .16), self.cream, .03, r)
        self.poly([(-.95, 0), (.95, 0), (0, .5)], .8, self.green, r, (0, 0, 1.47), .04)
        self.disc((0, -.46, 1.66), .13, .06, self.coin, r)
        self.coins(-.92, -.85, 3)
        self.coins(.98, -.72, 5)

    def neworder_(self):
        self.clipboard(-.22, .2, 1.06, 14)
        self.carton(.78, -.5, 0, .82, 22)

    def store_(self):
        self.shop_front(-.05, .1, 1.18, 16)
        self.badge(.95, -.78, .5, 1.05, 'check', self.sun, self.green)

    # Ship and warehouse
    def scale_(self):
        r = self.root(0, 0, 0, 16, 1.05)
        self.poly([(-.95, 0), (.95, 0), (.78, .52), (-.78, .52)], 1.0, self.cream, r, (0, 0, .06), .06)
        self.cyl((0, 0, .66), .16, .16, self.coin, 0, r)
        self.box((0, 0, .77), (1.85, 1.25, .1), self.green, .04, r)
        self.disc((0, -.6, .32), .26, .05, self.ink, r)
        self.disc((0, -.63, .32), .215, .04, self.cream, r)
        self.line([(0, -.67, .32), (.1, -.67, .44)], .02, self.green, r)
        self.carton(0, .02, .87, 1.02, 26)

    def label_(self):
        r = self.root(0, .1, 0, 18, 1.08)
        self.box((0, 0, .5), (1.6, 1.15, 1.0), self.green, .14, r)
        self.box((0, .05, 1.0), (1.3, .75, .12), self.leaf, .05, r)
        self.box((0, -.56, .62), (1.24, .08, .12), self.ink, .02, r)
        self.box((.52, -.585, .85), (.2, .04, .08), self.sun, .015, r)
        self.box((0, -.86, .38), (1.06, .035, .82), self.cream, .01, r, (math.radians(-38), 0, 0))
        a = math.radians(-38)
        q = self.root(0, 0, 0)
        q.parent, q.location, q.rotation_euler = r, (0, -.86, .38), (a, 0, 0)
        for i, w in enumerate((.05, .025, .07, .025, .05, .03, .06, .025, .05)):
            self.box((-.38 + i * .095, -.022, .16), (w, .01, .3), self.ink, 0, q)
        self.line([(-.38, -.02, -.12), (.2, -.02, -.12)], .025, self.ink, q)
        self.line([(-.38, -.02, -.26), (0, -.02, -.26)], .025, self.leaf, q)

    def shelf_(self):
        self.rack(0, 0, .95, 18)

    def inspect_(self):
        self.carton(-.12, .15, 0, 1.5, 24)
        self.magnifier(.52, -.88, 1.0, .72, -4, -26)

    # for every site
    def partners_(self):
        def piece(tab):
            """A jigsaw piece one unit wide: a knob (tab=1) or a matching notch (tab=-1) on its right side."""
            k = [(.5 + tab * (.13 + .2 * math.cos(math.radians(a))), .2 * math.sin(math.radians(a))) for a in range(-130, 131, 13)]
            top = [(.2 * math.cos(math.radians(a)), .63 + .2 * math.sin(math.radians(a))) for a in range(-40, 221, 13)]
            return [(-.5, -.5), (.5, -.5)] + k + [(.5, .5)] + top + [(-.5, .5)]
        r = self.root(-.02, 0, .62, 14, 1.12, -6)
        self.poly(piece(1), .26, self.green, r, (-.56, 0, .02), .035)
        self.poly([(-x, z) for x, z in piece(-1)], .26, self.sun, r, (.5, -.02, .05), .035)

    def download_(self):
        r = self.root(-.05, .1, 0, 16, 1.08)
        self.poly(self.rounded(1.12, 2.0, .2), .14, self.green, r, (0, 0, 1.03), .035)
        self.poly(self.rounded(.98, 1.84, .14), .02, self.cream, r, (0, -.11, 1.03), .006)
        self.box((0, -.13, 1.84), (.28, .02, .06), self.ink, .02, r)
        self.line([(0, -.26, 1.5), (0, -.26, .92)], .085, self.sun, r)
        self.line([(-.26, -.26, 1.12), (0, -.26, .84), (.26, -.26, 1.12)], .085, self.sun, r)
        self.line([(-.32, -.22, .68), (-.32, -.22, .5), (.32, -.22, .5), (.32, -.22, .68)], .06, self.green, r)

    def catalogue_(self):
        r = self.root(-.1, .15, 0, -20, 1.1)
        self.box((0, 0, .17), (1.9, 1.35, .3), self.cream, .02, r)
        self.box((0, -.03, .02), (2.0, 1.46, .05), self.sun, .015, r)
        self.box((0, -.03, .34), (2.0, 1.46, .05), self.sun, .015, r)
        self.box((-.99, -.03, .18), (.05, 1.46, .36), self.sun, .015, r)
        q = self.root(.02, .1, .4, 14, .92, -4)
        self.box((.04, 0, .85), (1.22, .3, 1.6), self.cream, .015, q)
        self.box((0, -.18, .87), (1.36, .06, 1.74), self.green, .025, q)
        self.box((0, .18, .87), (1.36, .06, 1.74), self.green, .025, q)
        self.box((-.66, 0, .87), (.07, .42, 1.74), self.green, .025, q)
        self.poly(self.rounded(.84, .62, .08), .02, self.cream, q, (.04, -.22, 1.14), .008)
        self.star(.04, -.26, 1.14, .3, self.sun).parent = q
        self.line([(-.22, -.225, .56), (.3, -.225, .56)], .035, self.sun, q)

    def support_(self):
        r = self.root(-.15, .1, .1, 16, 1.1)
        self.line([(.72 * math.cos(math.radians(a)), 0, .86 + .8 * math.sin(math.radians(a))) for a in range(0, 181, 6)], .085, self.green, r)
        for side in (-1, 1):
            self.cyl((side * .7, 0, .72), .34, .22, self.green, .06, r, (0, math.pi / 2, 0))
            self.cyl((side * .55, 0, .72), .29, .14, self.cream, .05, r, (0, math.pi / 2, 0))
            self.cyl((side * .83, 0, .72), .16, .05, self.coin, .015, r, (0, math.pi / 2, 0))
        self.tube([(-.72, -.1, .5), (-.66, -.4, .2), (-.3, -.62, .1)], .04, self.coin, r, smooth=True)
        self.ball((-.24, -.64, .1), .11, self.sun, r)
        q = self.root(.86, -.5, .98, -4, .8)
        self.poly(self.rounded(1.1, .78, .26), .14, self.sun, q, (0, 0, .1), .05)
        self.poly([(-.3, -.2), (.02, -.2), (-.3, -.52)], .14, self.sun, q, (0, 0, 0), .04)
        for x in (-.26, 0, .26):
            self.ball((x, -.13, .1), .075, self.green, q)

    # departments of the shop that had no picture
    def kitchen_(self):
        r = self.root(-.1, 0, 0, 14, 1.0)
        self.lathe((0, 0, 0), [(0, .06), (.66, .06), (.8, .16), (.84, .5), (.84, .92), (.88, .96), (.8, .96), (.78, .5), (0, .3)], self.green, r)
        self.lathe((0, 0, .95), [(.9, 0), (.88, .07), (.62, .2), (.3, .28), (0, .3)], self.leaf, r)
        self.cyl((0, 0, 1.31), .07, .14, self.coin, .02, r)
        self.ball((0, 0, 1.44), .13, self.sun, r)
        for side in (-1, 1):
            self.tube([(side * .82, 0, .82), (side * 1.1, 0, .82), (side * 1.1, 0, .6), (side * .82, 0, .6)], .06, self.coin, r, smooth=True)
        q = self.root(.98, -.62, 0, 0, 1.0, 14)
        self.cyl((0, 0, .5), .055, 1.0, self.box_paper, .02, q)
        self.ball((0, 0, 1.12), .2, self.box_paper, q).scale = (1, .45, 1.3)

    def garden_(self):
        r = self.root(-.05, 0, 0, 0, 1.0)
        self.lathe((0, 0, 0), [(0, .02), (.46, .02), (.5, .06), (.64, .7), (.64, .72), (.72, .74), (.72, .94), (.62, .94), (.58, .8), (0, .78)], self.sun, r)
        self.ball((0, 0, .72), .56, self.ink, r).scale = (1, 1, .32)
        for a, tilt, h, m in ((0, 0, 1.42, self.leaf), (62, 26, 1.3, self.green), (-62, 26, 1.3, self.green), (40, 50, 1.08, self.leaf), (-40, 50, 1.08, self.leaf)):
            q = self.root(0, 0, 0, 0)
            q.parent, q.location, q.rotation_euler = r, (0, 0, .78), (0, math.radians(tilt if a >= 0 else -tilt), math.radians(a * .35))
            leaf = [(.24 * math.sin(math.pi * t) ** .8, h * t) for t in (i / 14 for i in range(15))]
            self.poly(leaf + [(-x, z) for x, z in leaf[-2:0:-1]], .05, m, q, (0, 0, 0), .02)

    def sports_(self):
        r = self.root(0, 0, .52, 24, 1.05, -8)
        self.cyl((0, 0, 0), .1, 1.5, self.coin, .02, r, (0, math.pi / 2, 0))
        for side in (-1, 1):
            self.cyl((side * .56, 0, 0), .52, .24, self.green, .07, r, (0, math.pi / 2, 0))
            self.cyl((side * .8, 0, 0), .38, .2, self.leaf, .06, r, (0, math.pi / 2, 0))
            self.cyl((side * .96, 0, 0), .15, .16, self.sun, .03, r, (0, math.pi / 2, 0))
        self.ball((.55, -1.0, .34), .34, self.sun, None)
        self.ring((.55, -1.0, .34), .335, .018, self.cream, None, (math.radians(65), math.radians(20), 0))

    def phone_(self):
        r = self.root(-.12, .1, .06, 18, 1.08, -7)
        self.poly(self.rounded(1.06, 2.0, .2), .14, self.green, r, (0, 0, 1.03), .04)
        self.poly(self.rounded(.92, 1.84, .14), .02, self.cream, r, (0, -.11, 1.03), .006)
        self.box((0, -.13, 1.84), (.26, .02, .06), self.ink, .02, r)
        for i in range(3):
            for j in range(3):
                self.poly(self.rounded(.2, .2, .05), .03, (self.sun, self.leaf, self.green, self.box_paper)[(i + j * 2) % 4], r, (-.27 + i * .27, -.14, 1.5 - j * .28), .01)
        self.poly(self.rounded(.7, .2, .09), .03, self.leaf, r, (0, -.14, .32), .01)
        q = self.root(.78, -.5, 0, -8, 1.0)
        self.poly(self.rounded(.66, .62, .2), .34, self.cream, q, (0, 0, .33), .12)
        self.line([(-.3, -.3, .42), (.3, -.3, .42)], .012, self.ink, q)
        self.ball((0, -.31, .26), .045, self.sun, q)

    def car_(self):
        r = self.root(0, 0, 0, 28, 1.05)
        body = [(-1.1, .3), (1.1, .3), (1.14, .62), (1.02, .8), (.62, .88), (.3, 1.3), (-.52, 1.32), (-.86, .9), (-1.08, .8)]
        self.poly(body, .96, self.green, r, (0, 0, 0), .09)
        self.poly([(.5, .9), (.24, 1.2), (-.08, 1.2), (-.08, .9)], 1.17, self.cream, r, (0, 0, 0), .02)
        self.poly([(-.18, .9), (-.18, 1.2), (-.46, 1.2), (-.7, .9)], 1.17, self.cream, r, (0, 0, 0), .02)
        for x in (-.62, .66):
            for y in (-.54, .54):
                self.cyl((x, y, .3), .29, .2, self.ink, .05, r, (math.pi / 2, 0, 0))
                self.cyl((x, y * 1.2, .3), .15, .06, self.coin, .02, r, (math.pi / 2, 0, 0))
        for y in (-.3, .3):
            self.ball((1.12, y, .62), .1, self.sun, r)
        self.line([(-.16, -.58, .72), (.02, -.58, .72)], .025, self.coin, r)

    def toys_(self):
        r = self.root(-.25, .1, 0, 12, 1.0)
        for i, (w, m) in enumerate(((.72, self.green), (.6, self.sun), (.48, self.leaf), (.36, self.cream))):
            self.ring((0, 0, .2 + i * .33), w - .16, .17, m, r)
        self.cyl((0, 0, .75), .1, 1.3, self.box_paper, .02, r)
        self.ball((0, 0, 1.52), .22, self.coin, r)
        self.box((.95, -.45, .27), (.54, .54, .54), self.sun, .08, None, (0, 0, math.radians(24)))
        self.star(.9, -.75, .27, .24, self.green, 24)

    def tools_(self):
        r = self.root(0, .1, 0, 18, 1.02)
        self.box((0, 0, .38), (1.8, .84, .76), self.green, .08, r)
        self.box((0, 0, .84), (1.86, .9, .2), self.leaf, .06, r)
        self.tube([(-.42, 0, .92), (-.42, 0, 1.26), (.42, 0, 1.26), (.42, 0, .92)], .065, self.coin, r)
        for x in (-.52, .52):
            self.box((x, -.46, .74), (.2, .08, .26), self.sun, .03, r)
        q = self.root(.72, -.86, 0, 6, .95, 24)
        self.cyl((0, 0, .5), .075, 1.0, self.box_paper, .03, q)
        self.box((0, 0, 1.06), (.56, .22, .24), self.sun, .05, q)

    def office_(self):
        r = self.root(-.3, .1, 0, 0, 1.0)
        self.lathe((0, 0, 0), [(0, .02), (.44, .02), (.46, .06), (.46, .88), (.46, .92), (.4, .92), (.4, .2), (0, .2)], self.green, r)
        for x, tilt, h, m in ((-.2, -12, 1.5, self.sun), (.04, 2, 1.66, self.leaf), (.22, 14, 1.46, self.cream)):
            q = self.root(0, 0, 0)
            q.parent, q.location, q.rotation_euler = r, (x, -.05, .1), (0, math.radians(tilt), 0)
            self.cyl((0, 0, h / 2), .075, h, m, .01, q)
            self.lathe((0, 0, h), [(.075, 0), (.03, .15), (0, .2)], self.box_paper, q)
        n = self.root(.68, -.45, 0, 16, 1.0)
        self.box((0, 0, .1), (.96, 1.16, .16), self.cream, .02, n)
        self.box((0, 0, .2), (1.0, 1.2, .05), self.sun, .02, n)
        self.box((.3, 0, .232), (.1, 1.21, .02), self.green, .004, n)

    def health_(self):
        r = self.root(-.2, 0, 0, 14, 1.05)
        self.cyl((0, 0, .72), .56, 1.4, self.green, .1, r)
        self.cyl((0, 0, 1.6), .48, .36, self.sun, .06, r)
        self.cyl((0, 0, .72), .572, .8, self.cream, .01, r)
        self.box((0, -.57, .72), (.42, .07, .13), self.leaf, .02, r)
        self.box((0, -.565, .72), (.13, .065, .42), self.leaf, .02, r)
        for x, y, a in ((.72, -.62, 25), (1.02, -.3, -40)):
            q = self.root(x, y, .15, a)
            self.tube([(-.2, 0, 0), (0, 0, 0)], .14, self.sun, q)
            self.tube([(0, 0, 0), (.2, 0, 0)], .14, self.cream, q)
            self.ball((-.2, 0, 0), .14, self.sun, q)
            self.ball((.2, 0, 0), .14, self.cream, q)

    def travel_(self):
        r = self.root(0, 0, 0, 22, 1.05)
        self.poly(self.rounded(1.2, 1.5, .2), .56, self.green, r, (0, 0, .92), .07)
        for x in (-.36, -.12, .12, .36):
            self.line([(x, -.36, .42), (x, -.36, 1.42)], .03, self.leaf, r)
        for x in (-.26, .26):
            self.cyl((x, .1, 1.86), .035, .5, self.cream, 0, r)
        self.line([(-.26, .1, 2.1), (.26, .1, 2.1)], .065, self.sun, r)
        for x in (-.44, .44):
            for y in (-.2, .2):
                self.cyl((x, y, .1), .1, .1, self.ink, .02, r, (0, math.pi / 2, 0))
        self.line([(.42, -.38, 1.36), (.42, -.44, 1.16)], .02, self.coin, r)
        self.poly(self.rounded(.24, .34, .05), .04, self.sun, r, (.42, -.45, .98), .015)

    def party_(self):
        self.gift(-.35, .1, 1.0, self.green, self.sun, 20)
        for x, y, z, q, m in ((.62, -.1, 1.5, .4, self.sun), (1.0, .3, 1.12, .34, self.leaf)):
            self.ball((x, y, z), q, m).scale = (1, 1, 1.18)
            self.cyl((x, y, z - q * 1.22), .06, .08, m)
            self.tube([(x, y, z - q * 1.25), (x - .06, y, z - q * 1.25 - .25), (.55, -.2, .05)], .012, self.ink, smooth=True)

    def gaming_(self):
        r = self.root(0, 0, .15, 12, 1.1, -14)
        self.poly(self.rounded(1.7, .84, .38), .3, self.green, r, (0, 0, .82), .11)
        for side in (-1, 1):
            q = self.root(0, 0, 0)
            q.parent, q.location, q.rotation_euler = r, (side * .72, 0, .5), (0, math.radians(-side * 20), 0)
            self.poly(self.rounded(.52, .96, .25), .25, self.green, q, (0, 0, 0), .11)
        f = -.27
        self.box((-.52, f, .96), (.36, .09, .12), self.cream, .025, r)
        self.box((-.52, f, .96), (.12, .09, .36), self.cream, .025, r)
        for x, z, m in ((.52, 1.12, self.sun), (.52, .82, self.sun), (.37, .97, self.cream), (.67, .97, self.cream)):
            self.disc((x, f, z), .08, .1, m, r)
        for x in (-.24, .24):
            self.disc((x, f, .66), .16, .1, self.ink, r)
            self.disc((x, f - .07, .66), .11, .06, self.leaf, r)

    def motorcycle_(self):
        r = self.root(0, 0, 0, -28, 1.12)
        self.ball((0, 0, .92), .88, self.green, r).scale = (.94, 1.08, 1)
        self.box((0, -.3, .3), (1.3, 1.1, .42), self.green, .2, r)
        self.ball((0, -.2, .98), .8, self.ink, r).scale = (.98, 1.06, .52)
        g = self.ring((0, 0, .92), .87, .045, self.sun, r, (0, math.pi / 2, 0))
        g.scale = (1, 1.08, 2.6)
        self.ball((0, -.24, .98), .805, self.ink, r).scale = (.98, 1.06, .52)
        for x in (-.76, .76):
            self.cyl((x, -.3, 1.0), .13, .1, self.sun, .03, r, (0, math.pi / 2, 0))

    def autoparts_(self):
        r = self.root(0, 0, .95, 24, 1.05)
        self.cyl((0, 0, 0), .92, .52, self.ink, .14, r, (math.pi / 2, 0, 0))
        for i in range(24):
            a = 2 * math.pi * i / 24
            self.box((.9 * math.cos(a), 0, .9 * math.sin(a)), (.1, .5, .1), self.ink, .02, r, (0, -a, 0))
        self.disc((0, -.24, 0), .6, .1, self.cream, r)
        for i in range(5):
            a = math.radians(90 + 72 * i)
            self.line([(0, -.32, 0), (.5 * math.cos(a), -.32, .5 * math.sin(a))], .075, self.sun, r)
        self.ring((0, -.3, 0), .56, .05, self.sun, r, (math.pi / 2, 0, 0))
        self.disc((0, -.36, 0), .17, .12, self.green, r)

    def bikes_(self):
        r = self.root(0, 0, 0, 14, 1.1)
        a, b, seat, bar = (-.78, 0, .5), (.8, 0, .5), (-.32, 0, 1.24), (.52, 0, 1.26)
        for c in (a, b):
            self.ring(c, .46, .065, self.ink, r, (math.pi / 2, 0, 0))
            self.ring(c, .39, .028, self.cream, r, (math.pi / 2, 0, 0))
            for i in range(3):
                t = math.pi * i / 3
                self.tube([(c[0] - .4 * math.cos(t), 0, c[2] - .4 * math.sin(t)), (c[0] + .4 * math.cos(t), 0, c[2] + .4 * math.sin(t))], .016, self.cream, r)
        k = (-.12, 0, .48)
        for pts in ([a, seat, k, a], [seat, bar, k], [bar, b]):
            self.line(pts, .06, self.green, r)
        self.line([seat, (-.38, 0, 1.42)], .04, self.cream, r)
        self.ball((-.38, 0, 1.46), .2, self.sun, r).scale = (1.25, .7, .32)
        self.line([bar, (.46, 0, 1.52)], .04, self.cream, r)
        self.line([(.42, -.32, 1.54), (.46, 0, 1.54), (.42, .32, 1.54)], .05, self.sun, r)
        self.disc((k[0], -.08, k[2]), .16, .05, self.coin, r)

    def fishing_(self):
        r = self.root(0, 0, .85, 16, 1.05)
        body = [(.95 * math.cos(t), .46 * math.sin(t)) for t in (math.pi * i / 24 for i in range(-21, 22))]
        self.poly(body + [(-1.34, .44), (-1.2, 0), (-1.34, -.44)], .2, self.green, r, (.1, 0, 0), .14)
        self.poly([(-.3, .4), (.3, .4), (-.1, .74), (-.42, .66)], .08, self.sun, r, (.1, 0, 0), .04)
        self.poly([(0, .06), (-.12, .16), (-.4, .2), (-.3, 0), (-.4, -.2), (-.12, -.1)], .06, self.leaf, r, (.16, -.27, -.04), .03)
        self.disc((.7, -.25, .12), .11, .08, self.cream, r)
        self.disc((.72, -.3, .12), .055, .05, self.ink, r)
        q = self.root(.95, -.75, .3, 0, 1.0, 10)
        self.ball((0, 0, 0), .26, self.cream, q)
        self.lathe((0, 0, 0), [(.265, 0), (.23, .13), (.13, .23), (0, .27)], self.sun, q)
        self.cyl((0, 0, .36), .03, .26, self.ink, 0, q)

    def music_(self):
        r = self.root(-.05, 0, .08, 12, 1.0, 24)
        self.disc((0, 0, .52), .58, .3, self.green, r)
        self.disc((0, 0, 1.12), .44, .3, self.green, r)
        self.box((0, 0, .84), (.62, .29, .5), self.green, .02, r)
        self.disc((0, -.17, 1.0), .19, .05, self.ink, r)
        self.ring((0, -.17, 1.0), .21, .025, self.sun, r, (math.pi / 2, 0, 0))
        self.box((0, -.18, 1.78), (.16, .1, 1.3), self.box_paper, .02, r)
        self.box((0, -.18, 2.5), (.26, .1, .34), self.ink, .03, r)
        for z in (2.4, 2.52, 2.62):
            for x in (-.17, .17):
                self.ball((x, -.18, z), .035, self.coin, r)
        self.box((0, -.18, .44), (.44, .07, .09), self.sun, .02, r)
        for x in (-.045, 0, .045):
            self.tube([(x, -.25, .44), (x, -.25, 2.4)], .008, self.cream, r)

    def security_(self):
        r = self.root(0, 0, 0, 16, 1.12)
        self.tube([(-.42, 0, .95), (-.42, 0, 1.4)] + [(.42 * math.cos(math.radians(a)), 0, 1.4 + .42 * math.sin(math.radians(a))) for a in range(170, 0, -10)] + [(.42, 0, 1.4), (.42, 0, .95)], .11, self.cream, r)
        self.poly(self.rounded(1.4, 1.15, .24), .5, self.green, r, (0, 0, .62), .09)
        self.disc((0, -.36, .74), .17, .06, self.sun, r)
        self.box((0, -.355, .5), (.13, .05, .4), self.sun, .02, r)

    def appliances_(self):
        r = self.root(0, 0, 0, 16, 1.0)
        self.lathe((0, 0, 0), [(0, .02), (.56, .02), (.6, .08), (.46, .6), (.42, .66), (0, .66)], self.green, r)
        self.disc((0, -.55, .3), .14, .1, self.sun, r)
        self.lathe((0, 0, .68), [(.36, 0), (.52, 1.1), (.52, 1.14)], self.glass, r)
        self.lathe((0, 0, .7), [(0, 0), (.33, 0), (.43, .62), (0, .62)], self.sun, r)
        self.cyl((0, 0, 1.88), .54, .14, self.leaf, .04, r)
        self.cyl((0, 0, 2.0), .2, .14, self.cream, .04, r)
        self.line([(.5, 0, 1.6), (.84, 0, 1.52), (.78, 0, .96), (.42, 0, .9)], .065, self.green, r)

    def hardware_(self):
        r = self.root(-.1, 0, 0, 10, 1.1)
        self.ball((0, 0, 1.3), .62, self.sun, r)
        self.lathe((0, 0, 0), [(.36, .84), (.29, .66), (.27, .54)], self.sun, r)
        for i in range(3):
            self.ring((0, 0, .5 - i * .12), .24, .065, self.cream, r)
        self.cyl((0, 0, .34), .24, .4, self.cream, .02, r)
        self.cyl((0, 0, .1), .15, .12, self.ink, .03, r)
        q = self.root(.85, -.5, 0, -6, 1.0)
        self.poly(self.rounded(.7, .7, .12), .1, self.cream, q, (0, 0, .36), .03)
        self.box((0, -.1, .36), (.28, .1, .42), self.green, .03, q, (math.radians(8), 0, 0))

    def scene(self):
        w = bpy.data.worlds.new('w')
        bpy.context.scene.world = w
        w.use_nodes = True
        w.node_tree.nodes['Background'].inputs[0].default_value = (1, .98, .95, 1)
        w.node_tree.nodes['Background'].inputs[1].default_value = .55
        self.light('AREA', (-4.5, -5, 7), (0, 0, .5), 620, 2.6, (1, .97, .92))
        self.light('AREA', (5.5, -4, 3), (0, 0, .7), 130, 4, (1, .92, .8))
        self.light('AREA', (1.5, 5, 5), (0, 0, .8), 260, 2.5, (1, 1, 1))


NAMES = (
    'parcel', 'heart', 'wallet', 'points', 'search', 'bell', 'offline',          # empty pages
    'pay', 'pack', 'van', 'door',                                              # stages of an order
    'paid', 'booked', 'waiting', 'payfail',                                      # results
    'addproduct', 'identity', 'payout', 'neworder', 'store',                     # Seller
    'scale', 'label', 'shelf', 'inspect',                                        # Ship and warehouse (and van)
    'kitchen', 'garden', 'sports', 'phone', 'car', 'toys', 'tools', 'office',
    'health', 'travel', 'party', 'gaming', 'motorcycle', 'autoparts',
    'bikes', 'fishing', 'music', 'security', 'appliances', 'hardware',           # departments of the shop
    'partners', 'download', 'catalogue', 'support',                              # every site
)


def pack(png, name, side=264):
    """Crops the object and lays one soft contact shadow under it, the same for all, readable on light and dark pages."""
    im = Image.open(png).convert('RGBA')
    # glass is rendered as see-through grain: smooth the transparency inside it, leave every edge as it is
    alpha = im.getchannel('A')
    low, high = alpha.filter(ImageFilter.MinFilter(3)), alpha.filter(ImageFilter.MaxFilter(3))
    inside = ImageChops.multiply(low.point(lambda v: 255 if v > 8 else 0), high.point(lambda v: 255 if v < 215 else 0))
    im.putalpha(Image.composite(alpha.filter(ImageFilter.GaussianBlur(5)), alpha, inside))
    im = im.crop(im.getbbox())
    im.thumbnail((side, side), Image.LANCZOS)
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
    out = os.path.join(ASSETS, f'obj-{name}.webp' if APP == 'shop' else f'obj-{name}-{APP}.webp')
    for q in range(90, 40, -4):
        page.save(out, 'WEBP', quality=q, method=6)
        if os.path.getsize(out) <= 15 * 1024:
            break
    if os.path.getsize(out) > 15 * 1024:
        return pack(png, name, side - 24)  # thin parts everywhere: a slightly smaller picture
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
        kit.camera((0, -11, 5.2), (0, 0, .85), 4.4, (640, 612))
        png = f'{kit.OUT}/{name}-{APP}.png'
        bpy.context.scene.render.filepath = png
        bpy.ops.render.render(write_still=True)
        if not kit.DRAFT:
            pack(png, name)
