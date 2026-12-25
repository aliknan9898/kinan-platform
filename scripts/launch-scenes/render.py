# Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary - see LICENSE.
"""Renders the 3D sets behind the Kinan launch and sign-in screens (Blender as a Python module, Cycles).

  pip install bpy==5.2.6 pillow      # Python 3.13
  python render.py OUT_DIR [app ...] [--draft]

Per app it writes: set (stage without objects), left / right (its objects, transparent) and signin (wide, complete).
No text is rendered: the apps place the original logo file and live text on top. The one exception is the KINAN van,
which carries the original logo file on its side.
"""
import math
import os
import sys

import bpy
from mathutils import Vector

args = [a for a in sys.argv[1:] if not a.startswith('--')]
OUT = os.path.abspath(args[0])
DRAFT = '--draft' in sys.argv
# base, deep, bright
APPS = {
    'shop': ('#016744', '#01301f', '#12a06f'),
    'seller': ('#48278C', '#1c0e3d', '#8a5cf0'),
    'admin': ('#25453a', '#0b1613', '#5a9a83'),
    'warehouse': ('#1D4ED8', '#0a1f63', '#5b8cff'),
    'ship': ('#173a75', '#060f22', '#4a86e0'),
    'reels': ('#0284C7', '#041c2e', '#25a7ec'),
}


def lin(h, k=1.0):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [min(1, (x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4) * k) for x in c] + [1]


def mat(name, color, rough=.35, metal=0.0, emit=0.0, coat=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = color
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = coat
    if emit:
        b.inputs['Emission Color'].default_value = color
        b.inputs['Emission Strength'].default_value = emit
    return m


class Set:
    """One app's scene. `group` is the collection new objects go to."""

    def __init__(self, app):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        self.app = app
        base, deep, bright = APPS[app]
        self.base = mat('base', lin(base), .32, coat=.3)
        self.bright = mat('bright', lin(bright), .35, coat=.3)
        self.deep = mat('deep', lin(deep), .4)
        self.wall = mat('wall', lin(base, .5), .55)
        self.floor = mat('floor', lin(base, .3), .12, coat=.4)
        self.white = mat('white', [.86, .86, .84, 1], .38, coat=.2)
        self.gold = mat('gold', lin('#ffbe1a'), .3, .72)
        self.yellow = mat('yellow', lin('#ffbd00'), .35, coat=.4)
        self.glow = mat('glow', lin('#ffc83d'), emit=5)
        self.kraft = mat('kraft', lin('#cf9a5b'), .6)
        self.dark = mat('dark', [.02, .025, .035, 1], .3, coat=.4)
        self.screen = mat('screen', lin(bright), .3, emit=1.1)
        self.groups = {}
        self.use('stage')

    def use(self, name):
        if name not in self.groups:
            c = bpy.data.collections.new(name)
            bpy.context.scene.collection.children.link(c)
            self.groups[name] = c
        self.group = self.groups[name]

    def add(self, m, bevel=0.0, parent=None, smooth=True, seg=4):
        o = bpy.context.object
        for c in list(o.users_collection):
            c.objects.unlink(o)
        self.group.objects.link(o)
        if m:
            o.data.materials.append(m)
        if bevel:
            bpy.context.view_layer.objects.active = o
            bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
            b = o.modifiers.new('b', 'BEVEL')
            b.width = bevel
            b.segments = seg
        if smooth and o.type == 'MESH':
            for p in o.data.polygons:
                p.use_smooth = True
            if bevel:
                o.modifiers.new('n', 'WEIGHTED_NORMAL').keep_sharp = True
        if parent:
            o.parent = parent
        return o

    def root(self, x, y, z=0.0, turn=0.0, scale=1.0, tilt=0.0):
        o = bpy.data.objects.new('root', None)
        self.group.objects.link(o)
        o.location = (x, y, z)
        o.rotation_euler = (0, math.radians(tilt), math.radians(turn))
        o.scale = (scale,) * 3
        return o

    def box(self, at, size, m, bevel=.03, parent=None, rot=(0, 0, 0)):
        bpy.ops.mesh.primitive_cube_add(size=1, location=at, rotation=rot)
        bpy.context.object.scale = size
        return self.add(m, bevel, parent)

    def cyl(self, at, r, h, m, bevel=0.0, parent=None, rot=(0, 0, 0), v=96):
        bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, location=at, rotation=rot, vertices=v)
        o = self.add(m, 0, parent, smooth=False)
        if bevel:
            b = o.modifiers.new('b', 'BEVEL')
            b.width, b.segments, b.limit_method = bevel, 4, 'ANGLE'
        for p in o.data.polygons:
            p.use_smooth = len(p.vertices) == 4
        return o

    def ball(self, at, r, m, parent=None):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=at, segments=48, ring_count=24)
        return self.add(m, 0, parent)

    def ring(self, at, r, w, m, parent=None, rot=(0, 0, 0)):
        bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=w, location=at, rotation=rot, major_segments=160, minor_segments=16)
        return self.add(m, 0, parent)

    def tube(self, pts, w, m, parent=None, smooth=False, closed=False, flat=None):
        c = bpy.data.curves.new('tube', 'CURVE')
        c.dimensions = '3D'
        if flat:
            c.extrude, c.bevel_depth = flat, w
        else:
            c.bevel_depth = w
        c.bevel_resolution = 6
        c.resolution_u = 24
        if smooth:
            s = c.splines.new('BEZIER')
            s.bezier_points.add(len(pts) - 1)
            for p, q in zip(s.bezier_points, pts):
                p.co = q
                p.handle_left_type = p.handle_right_type = 'AUTO'
        else:
            s = c.splines.new('POLY')
            s.points.add(len(pts) - 1)
            for p, q in zip(s.points, pts):
                p.co = (*q, 1)
        s.use_cyclic_u = closed
        o = bpy.data.objects.new('tube', c)
        self.group.objects.link(o)
        c.materials.append(m)
        if parent:
            o.parent = parent
        return o

    def poly(self, pts, depth, m, parent=None, at=(0, 0, 0), bevel=.02):
        """A flat shape in the x-z plane, `depth` thick towards the viewer."""
        c = bpy.data.curves.new('poly', 'CURVE')
        c.dimensions = '2D'
        c.fill_mode = 'BOTH'
        c.extrude = depth / 2
        c.bevel_depth = bevel
        c.bevel_resolution = 4
        s = c.splines.new('POLY')
        s.points.add(len(pts) - 1)
        for p, (x, z) in zip(s.points, pts):
            p.co = (x, z, 0, 1)
        s.use_cyclic_u = True
        o = bpy.data.objects.new('poly', c)
        self.group.objects.link(o)
        c.materials.append(m)
        o.location = at
        o.rotation_euler = (math.pi / 2, 0, 0)
        if parent:
            o.parent = parent
        return o

    def rounded(self, w, h, r, n=10):
        pts = []
        for cx, cz, a in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
            pts += [(cx + r * math.cos(math.radians(a + 90 * i / n)), cz + r * math.sin(math.radians(a + 90 * i / n))) for i in range(n + 1)]
        return pts

    # ---------- objects ----------
    def gift(self, x, y, s, body, band, turn=20, z=0.0):
        r = self.root(x, y, z, turn, s)
        self.box((0, 0, .38), (1, 1, .76), body, .03, r)
        self.box((0, 0, .83), (1.1, 1.1, .2), body, .035, r)
        for size, h in (((.17, 1.02, .77), .385), ((1.02, .17, .77), .385), ((.17, 1.12, .21), .832), ((1.12, .17, .21), .832)):
            self.box((0, 0, h), size, band, .008, r)
        for side in (-1, 1):
            pts = [(0, 0, .95), (side * .22, -.02, 1.24), (side * .46, 0, 1.22), (side * .42, .02, 1.02)]
            self.tube(pts, .018, band, r, smooth=True, closed=True, flat=.085).rotation_euler = (0, 0, math.radians(side * -14))
            self.tube([(0, -.03, .96), (side * .16, -.2, .97), (side * .3, -.36, .95)], .014, band, r, smooth=True, flat=.05)
        self.ball((0, 0, 1.0), .105, band, r)

    def bag(self, x, y, s, body, handle, turn=-15, z=0.0, tilt=0.0):
        r = self.root(x, y, z, turn, s, tilt)
        o = self.box((0, 0, .7), (1.1, .5, 1.4), body, 0, r)
        for v in o.data.vertices:  # narrower at the top
            if v.co.z > 0:
                v.co.x *= .9
                v.co.y *= .62
        b = o.modifiers.new('b', 'BEVEL')
        b.width, b.segments = .02, 3
        for side in (-1, 1):
            yy = side * .15
            self.tube([(-.24, yy, 1.28), (-.23, yy, 1.62), (0, yy, 1.86), (.23, yy, 1.62), (.24, yy, 1.28)], .026, handle, r, smooth=True)

    def cart(self, x, y, s, turn=-25):
        r, g = self.root(x, y, 0, turn, s), self.yellow
        lo, hi = [(-.42, -.3), (.36, -.3), (.36, .3), (-.42, .3)], [(-.62, -.38), (.55, -.38), (.55, .38), (-.62, .38)]
        for k in range(5):
            t = k / 4
            self.tube([(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, .62 + .62 * t) for a, b in zip(lo, hi)], .028 if k in (0, 4) else .016, g, r, closed=True)
        for i in range(4):
            a, b, c, d = lo[i], lo[(i + 1) % 4], hi[i], hi[(i + 1) % 4]
            for k in range(6):
                t = k / 6
                self.tube([(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, .62), (c[0] + (d[0] - c[0]) * t, c[1] + (d[1] - c[1]) * t, 1.24)], .016, g, r)
        for side in (-.3, .3):
            self.tube([(.55, side, 1.24), (.72, side, 1.42), (.94, side, 1.46)], .03, g, r, smooth=True)
            self.tube([(.40, side, .62), (.46, side, .34), (.3, side, .22), (-.42, side, .22)], .026, g, r, smooth=True)
            for wx in (-.38, .3):
                self.cyl((wx, side, .1), .1, .06, self.dark, .015, r, (math.pi / 2, 0, 0), 48)
        self.tube([(.94, -.3, 1.46), (.94, .3, 1.46)], .038, g, r)

    def parcel(self, x, y, s, turn=15, z=0.0, tape=None, size=(1, .8, .7), body=None):
        r = self.root(x, y, z, turn, s)
        w, d, h = size
        self.box((0, 0, h / 2), size, body or self.kraft, .025, r)
        t = tape or self.yellow
        self.box((0, 0, h / 2), (.16, d + .012, h + .012), t, .004, r)
        self.box((-w * .27, -d / 2 - .004, h * .3), (w * .28, .014, h * .3), self.white, .004, r)

    def shop_front(self, x, y, s, turn=14):
        r = self.root(x, y, 0, turn, s)
        self.box((0, .1, .75), (1.7, .9, 1.5), self.white, .03, r)
        self.box((0, .1, 1.56), (1.8, 1, .14), self.base, .03, r)
        self.box((-.45, -.36, .52), (.46, .06, .98), self.base, .02, r)
        self.ball((-.29, -.42, .52), .035, self.gold, r)
        self.box((.36, -.36, .62), (.82, .05, .66), self.screen, .02, r)
        self.box((.36, -.42, .27), (.92, .12, .07), self.gold, .02, r)
        for i in range(7):
            m = self.yellow if i % 2 else self.bright
            px = -.84 + .28 * i
            self.box((px, -.52, 1.24), (.279, .52, .05), m, .008, r, (math.radians(27), 0, 0))
            self.cyl((px, -.755, 1.115), .139, .05, m, .01, r, (math.pi / 2, 0, 0), 40)

    def chart(self, x, y, s, turn=-14):
        r = self.root(x, y, 0, turn, s)
        self.box((0, 0, .06), (1.7, .6, .12), self.white, .04, r)
        for i, h in enumerate((.4, .68, .98, 1.4)):
            self.box((-.58 + i * .39, 0, .12 + h / 2), (.27, .3, h), (self.bright, self.white, self.bright, self.yellow)[i], .03, r)
        self.tube([(-.72, -.24, .78), (-.3, -.24, 1.06), (.1, -.24, 1.32), (.62, -.24, 1.86)], .034, self.gold, r, smooth=True)
        self.poly([(-.14, -.1), (.14, -.1), (0, .16)], .06, self.gold, r, (.68, -.24, 1.94)).rotation_euler = (math.pi / 2, math.radians(42), 0)

    def panel(self, x, y, s, kind, turn=12, z=0.0):
        r = self.root(x, y, z, turn, s)
        self.poly(self.rounded(1.3, 1.6, .16), .1, self.white, r, (0, 0, .95))
        self.poly(self.rounded(1.16, 1.46, .11), .03, self.dark, r, (0, -.07, .95), .005)
        if not z:
            self.tube([(0, .05, .4), (0, .1, .06)], .05, self.gold, r)
            self.cyl((0, .1, .035), .4, .07, self.gold, .02, r)
        f = -.12
        if kind == 'bars':
            for i, h in enumerate((.32, .52, .4, .72)):
                self.box((-.39 + i * .26, f, .42 + h / 2), (.16, .05, h), self.yellow if i == 3 else self.screen, .02, r)
            self.tube([(-.42, f, 1.42), (.42, f, 1.42)], .03, self.white, r)
            self.tube([(-.42, f, 1.28), (.1, f, 1.28)], .02, self.screen, r)
        else:
            for i, (zz, px, m) in enumerate(((1.42, .2, self.yellow), (1.14, -.16, self.screen), (.86, .3, self.white))):
                self.tube([(-.42, f, zz), (.42, f, zz)], .022, self.deep, r)
                self.tube([(-.42, f, zz), (px, f, zz)], .026, m, r)
                self.ball((px, f - .02, zz), .075, m, r)
            for px, m in ((-.27, mat('red', lin('#e23b30'), .35, emit=.5)), (0, self.yellow), (.27, mat('green', lin('#2fae6e'), .35, emit=.5))):
                self.cyl((px, f, .52), .1, .06, m, .02, r, (math.pi / 2, 0, 0), 48)

    def rack(self, x, y, s, turn=12):
        r = self.root(x, y, 0, turn, s)
        for px in (-.75, .75):
            for py in (-.3, .3):
                self.box((px, py, 1.1), (.09, .09, 2.2), self.yellow, .015, r)
        for i, zz in enumerate((.12, .84, 1.56)):
            self.box((0, 0, zz), (1.6, .72, .08), self.white, .015, r)
            for j, (px, w, h) in enumerate(((-.42, .56, .46), (.24, .5, .36)) if i % 2 else ((-.3, .74, .4), (.42, .44, .5))):
                self.box((px, -.02, zz + .04 + h / 2), (w, .5, h), self.kraft if (i + j) % 3 else self.bright, .02, r)
                self.box((px, -.02, zz + .04 + h / 2), (.09, .51, h + .01), self.yellow if (i + j) % 3 else self.white, .003, r)

    def sign(self, app):
        """The original logo file of the app with the name beside it, as the paint on the side of the van."""
        from PIL import Image, ImageDraw, ImageFont
        root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
        im = Image.new('RGBA', (1500, 560))
        logo = Image.open(f'{root}/public/assets/launch-{app}-logo.webp').convert('RGBA').resize((540, 540), Image.LANCZOS)
        im.alpha_composite(logo, (0, 10))
        font = ImageFont.truetype(f'{root}/mobile/assets/fonts/bricolage-700.ttf', 232)
        ImageDraw.Draw(im).text((570, 300), 'KINAN', font=font, fill=APPS[app][0], anchor='lm')
        im = im.crop(im.getbbox())
        os.makedirs(OUT, exist_ok=True)
        path = os.path.abspath(f'{OUT}/van-sign-{app}.png')
        im.save(path)
        m = bpy.data.materials.new('sign')
        m.use_nodes = True
        t, b = m.node_tree, m.node_tree.nodes['Principled BSDF']
        n = t.nodes.new('ShaderNodeTexImage')
        n.image = bpy.data.images.load(path)
        t.links.new(n.outputs['Color'], b.inputs['Base Color'])
        t.links.new(n.outputs['Alpha'], b.inputs['Alpha'])
        b.inputs['Roughness'].default_value = .4
        return m, im.width / im.height

    def van(self, x, y, s, turn=32, app=None):
        """The KINAN delivery van: a white body, the colour of the app below, and its logo on the side."""
        r = self.root(x, y, 0, turn, s)
        body = [(-1.42, .3), (1.32, .3), (1.36, .4), (1.36, 1.46), (1.3, 1.56), (1.2, 1.6), (-.42, 1.6), (-.56, 1.55), (-1.02, 1.0), (-1.4, .86), (-1.46, .76), (-1.47, .4)]
        self.poly(body, .96, self.white, r, (0, 0, 0), .035)
        self.poly([(-1.44, .28), (1.35, .28), (1.38, .36), (1.38, .5), (-1.48, .5), (-1.48, .36)], .99, self.base, r, (0, 0, 0), .035)
        self.poly([(-.56, 1.44), (-.18, 1.44), (-.18, 1.02), (-.9, 1.02)], .99, self.dark, r, (0, 0, 0), .025)   # side windows
        w = self.box((-.83, 0, 1.27), (.04, .84, .62), self.dark, .012, r)                                        # windscreen
        w.rotation_euler = (0, math.radians(40), 0)
        for side in (-.34, .34):
            self.ball((-1.46, side, .72), .085, self.glow, r)
        self.box((-1.5, 0, .4), (.06, .8, .12), self.dark, .02, r)
        self.box((-.16, -.525, .78), (.012, .012, .52), self.dark, 0, r)
        self.box((-.28, -.535, .84), (.13, .03, .035), self.dark, .01, r)
        for px in (-.92, .84):
            for side in (-.42, .42):
                self.cyl((px, side, .27), .27, .2, self.dark, .04, r, (math.pi / 2, 0, 0), 64)
                self.cyl((px, side * 1.22, .27), .14, .06, self.yellow, .02, r, (math.pi / 2, 0, 0), 48)
        m, k = self.sign(app or self.app)
        bpy.ops.mesh.primitive_plane_add(size=1, location=(.59, -.522, 1.05), rotation=(math.pi / 2, 0, 0))
        o = bpy.context.object
        o.scale = (1.4, 1.4 / k, 1)
        self.add(m, 0, r, smooth=False)

    def pin(self, x, y, s, z=0.0):
        r = self.root(x, y, z, 0, s)
        bpy.ops.mesh.primitive_cone_add(radius1=0, radius2=.338, depth=.72, location=(0, 0, .36), vertices=96)
        self.add(self.yellow, 0, r)
        self.ball((0, 0, .88), .4, self.yellow, r)
        self.cyl((0, -.36, .9), .17, .1, self.white, .02, r, (math.pi / 2, 0, 0), 64)

    def clip(self, x, y, s, m, turn=12, z=0.0, tilt=0.0):
        """A vertical video card with a play sign."""
        r = self.root(x, y, z, turn, s, tilt)
        self.poly(self.rounded(1.06, 1.76, .18), .1, self.white, r, (0, 0, .95))
        self.poly(self.rounded(.94, 1.64, .13), .03, m, r, (0, -.07, .95), .005)
        self.cyl((0, -.13, 1.05), .27, .05, self.white, .015, r, (math.pi / 2, 0, 0), 64)
        self.poly([(-.085, -.13), (-.085, .13), (.14, 0)], .03, self.base, r, (0, -.175, 1.05), .01)
        self.tube([(-.34, -.13, .38), (.12, -.13, .38)], .028, self.white, r)
        self.tube([(-.34, -.13, .26), (-.06, -.13, .26)], .02, self.white, r)
        self.ball((.32, -.12, .33), .065, self.yellow, r)

    # ---------- stage ----------
    def stage(self):
        self.box((0, 4.6, 4), (60, .2, 30), self.wall, 0)
        self.box((0, 0, -.1), (60, 40, .2), self.floor, 0)
        # arch behind the logo, with a line of light
        for r, y, m, w in ((3.05, 4.1, self.wall, .34), (2.5, 3.7, self.base, .2)):
            pts = [(-r, y, 0)] + [(r * math.cos(math.radians(a)), y, 2.7 + r * math.sin(math.radians(a))) for a in range(180, -1, -5)] + [(r, y, 0)]
            self.tube(pts, w, m)
        r, y = 2.2, 3.5
        self.tube([(-r, y, 0)] + [(r * math.cos(math.radians(a)), y, 2.7 + r * math.sin(math.radians(a))) for a in range(180, -1, -4)] + [(r, y, 0)], .035, self.glow)
        for x in (-4.6, -5.6, -6.8, -8.2, 4.6, 5.6, 6.8, 8.2):
            self.cyl((x, 4.2, 6), .34, 12, self.base)
        # podium
        self.cyl((0, 0, .11), 1.86, .22, self.deep, .05, v=160)
        self.ring((0, 0, .2), 1.86, .035, self.gold)
        self.cyl((0, 0, .32), 1.5, .26, self.base, .05, v=160)
        self.ring((0, 0, .44), 1.47, .022, self.gold)
        self.ring((0, 0, .025), 1.96, .022, self.glow)
        self.ring((0, 0, .008), 2.75, .012, self.glow)

    def light(self, kind, at, target, power, size, color):
        d = bpy.data.lights.new('l', kind)
        d.energy, d.color = power, color
        d.shape, d.size = 'DISK', size
        o = bpy.data.objects.new('l', d)
        bpy.context.scene.collection.objects.link(o)
        o.location = at
        o.rotation_euler = (Vector(target) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()

    def lights(self):
        w = bpy.data.worlds.new('w')
        bpy.context.scene.world = w
        w.use_nodes = True
        w.node_tree.nodes['Background'].inputs[0].default_value = lin(APPS[self.app][2])
        w.node_tree.nodes['Background'].inputs[1].default_value = .16
        tint = lin(APPS[self.app][2])[:3]
        self.light('AREA', (-5, -8, 7), (0, 0, .6), 900, 3, (1, .96, .9))
        self.light('AREA', (6, -5, 5), (0, 0, 1), 380, 5, (1, .9, .72))
        self.light('AREA', (0, 2.2, 2.2), (0, 4.6, 2.6), 300, 1.6, [min(1, .3 + c) for c in tint])
        self.light('AREA', (0, 1.5, 8), (0, 0, 0), 420, 3, (1, .93, .78))

    def props(self, wide=False):
        """Left and right objects of this app; `wide` spreads them a little for the sign-in picture."""
        a, d = self.app, .25 if wide else 0
        L, R = 'left', 'right'
        if a == 'shop':
            self.use(L); self.bag(-2.02 - d, .7, 1.5, self.bright, self.gold, 16); self.gift(-1.72 - d, -1.35, 1.0, self.white, self.gold, 24)
            self.use(R); self.bag(1.9 + d, 1.5, 1.45, self.white, self.gold, -14); self.cart(1.85 + d, -.3, 1.05, -28); self.gift(1.5 + d, -1.8, .66, self.base, self.gold, -20)
        elif a == 'seller':
            self.use(L); self.shop_front(-1.95 - d, .35, 1.0, 20); self.parcel(-1.42 - d, -1.6, .62, 24)
            self.use(R); self.chart(1.9 + d, -.15, .95, -18); self.gift(1.62 + d, -1.75, .5, self.white, self.gold, -20)
        elif a == 'admin':
            self.use(L); self.panel(-1.95 - d, .1, 1.12, 'bars', 24); self.panel(-1.35 - d, -1.6, .5, 'dials', 18)
            self.use(R); self.panel(1.95 + d, .1, 1.12, 'dials', -24); self.panel(1.4 + d, -1.6, .5, 'bars', -18)
        elif a == 'warehouse':
            self.use(L); self.rack(-2.0 - d, .7, 1.05, 18); self.parcel(-1.6 - d, -1.45, .72, 24)
            self.use(R); self.parcel(2.0 + d, .1, 1.15, -18, size=(1, .8, .8)); self.parcel(1.95 + d, .1, .8, -4, .92, self.white, body=self.bright); self.parcel(1.5 + d, -1.6, .6, -26)
        elif a == 'ship':
            self.use(L); self.van(-1.75 - d, -.35, .74, 32); self.parcel(-2.2 - d, 1.6, 1.1, 14); self.parcel(-1.25 - d, -1.95, .45, 24)
            self.use(R); self.parcel(2.05 + d, .3, 1.1, -18); self.pin(2.0 + d, .3, .72, .8); self.parcel(1.5 + d, -1.6, .58, -24, body=self.white)
            for i in range(9):
                t = i / 8
                self.ball((1.15 + d + 1.2 * t - .9 * t * t, -2.2 + 1.2 * t, .05), .05, self.glow)
        else:
            self.use(L); self.clip(-1.95 - d, .4, 1.15, self.bright, 22, .1); self.clip(-1.5 - d, -1.5, .62, self.base, 26, .05)
            self.use(R); self.clip(1.95 + d, .4, 1.15, self.screen, -22, .1); self.bag(1.58 + d, -1.5, .62, self.white, self.gold, -20)


def camera(at, look, width, res):
    s = bpy.context.scene
    c = bpy.data.cameras.new('c')
    o = bpy.data.objects.new('c', c)
    s.collection.objects.link(o)
    o.location = at
    o.rotation_euler = (Vector(look) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    c.sensor_fit = 'HORIZONTAL'
    c.sensor_width = 36
    c.lens = 36 * (Vector(look) - Vector(at)).length / width
    s.camera = o
    s.render.resolution_x, s.render.resolution_y = res


def setup():
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.cycles.samples = 24 if DRAFT else 36
    s.cycles.use_denoising = True
    s.cycles.denoiser = 'OPENIMAGEDENOISE'
    s.cycles.max_bounces = 6
    s.render.resolution_percentage = 40 if DRAFT else 100
    s.view_settings.view_transform = 'Khronos PBR Neutral'
    s.render.image_settings.file_format = 'PNG'
    s.render.image_settings.color_mode = 'RGBA'


def shoot(path, show, catch=False):
    s = bpy.context.scene
    s.render.film_transparent = catch
    for name, c in GROUPS.items():
        for o in c.objects:
            if name == 'stage':
                # with `catch` only the floor and the podium stay, as shadow catchers
                o.is_shadow_catcher = catch
                o.hide_render = catch and (o.type != 'MESH' or o.location.y > 3)
            else:
                o.hide_render = name not in show
    s.render.filepath = path
    bpy.ops.render.render(write_still=True)


def main():
    global GROUPS
    os.makedirs(OUT, exist_ok=True)
    for app in args[1:] or APPS:
        scene = Set(app)
        setup()
        scene.stage()
        scene.lights()
        scene.props()
        GROUPS = scene.groups
        camera((0, -17, 4.6), (0, 0, 1.45), 6.1, (780, 1560))
        shoot(f'{OUT}/{app}-set.png', ())
        shoot(f'{OUT}/{app}-left.png', ('left',), True)
        shoot(f'{OUT}/{app}-right.png', ('right',), True)
        scene = Set(app)
        setup()
        scene.stage()
        scene.lights()
        scene.props(wide=True)
        GROUPS = scene.groups
        camera((0, -17, 3.7), (0, 0, 1.72), 9.4, (1200, 666))
        shoot(f'{OUT}/{app}-signin.png', ('left', 'right'))


if __name__ == '__main__':
    main()
