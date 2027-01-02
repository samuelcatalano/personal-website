# Five towers of the London skyline, modelled in real metres (Z up, front towards -Y): BT Tower, 30 St Mary Axe, the Leadenhall Building, the Shard,
# 20 Fenchurch Street. Measures and photographs: README.md. Facade detail is drawn into one atlas per tower, so it fades with mipmaps instead of shimmering.
#   blender -b --python tools/landmarks/london-towers/build.py -- OUT_DIR [--only shard] [--preview]
import bpy, math, os, sys
import numpy as np

ARGS = sys.argv[sys.argv.index('--') + 1:]; OUT = os.path.abspath(ARGS[0]); ONLY = ARGS[ARGS.index('--only') + 1].split(',') if '--only' in ARGS else None; PREVIEW = '--preview' in ARGS
W, H, SS, STRIP = 1024, 2048, 2, 0.03  # atlas size, supersampling, height of the plain-colour swatches at its foot
rng = np.random.default_rng(83)


class Skin:  # sRGB colour, roughness, metalness and night light, painted with numpy
    def __init__(self, swatches):
        h, w = H * SS, W * SS
        self.c, self.r, self.m, self.e = np.zeros((h, w, 3), np.float32), np.full((h, w), .5, np.float32), np.zeros((h, w), np.float32), np.zeros((h, w, 3), np.float32)
        self.names = list(swatches); n = len(self.names); rows = int(h * STRIP)
        for i, k in enumerate(self.names):
            col, rough, metal, glow = swatches[k]; a, b = int(i * w / n), int((i + 1) * w / n)
            self.c[:rows, a:b], self.r[:rows, a:b], self.m[:rows, a:b], self.e[:rows, a:b] = col, rough, metal, glow

    def uv(self, name): return ((self.names.index(name) + .5) / len(self.names), STRIP * .45)

    def panel(self, u0, u1, v0=STRIP + .004, v1=1.0):  # a rectangle of the atlas: its pixels and their 0..1 coordinates
        h, w = self.r.shape; a, b, c, d = int(u0 * w), int(u1 * w), int(v0 * h), int(v1 * h)
        x, y = np.meshgrid((np.arange(a, b) + .5 - u0 * w) / ((u1 - u0) * w), (np.arange(c, d) + .5 - v0 * h) / ((v1 - v0) * h)); return (slice(c, d), slice(a, b)), x.astype(np.float32), y.astype(np.float32)

    def save(self, name):
        def down(a): return a.reshape(H, SS, W, SS, -1).mean((1, 3))
        orm = np.stack([np.ones_like(self.r), self.r, self.m], -1); out = {}
        for key, data, space in (('color', self.c, 'sRGB'), ('orm', orm, 'Non-Color'), ('light', self.e, 'sRGB')):
            px = np.ones((H, W, 4), np.float32); px[..., :3] = np.clip(down(data), 0, 1)
            im = bpy.data.images.new(f'{name}_{key}', W, H); im.colorspace_settings.name = space; im.pixels.foreach_set(px.ravel()); im.pack(); out[key] = im
        return out


def line(x, width, soft=.0): return (np.abs((x + .5) % 1 - .5) < width / 2).astype(np.float32)  # 1 on a line at every whole x
def mix(a, b, k): k = np.asarray(k)[..., None]; return a * (1 - k) + np.asarray(b, np.float32) * k
def hashed(*ints): n = np.sin(sum(np.asarray(i, np.float64) * f for i, f in zip(ints, (12.9898, 78.233, 37.719)))) * 43758.5453; return (n - np.floor(n)).astype(np.float32)
def offices(floors, bays, busy, run=(3, 12)):  # rooms lit at night: stretches of a floor, a few floors bright, most of them dim, some nearly empty
    t = np.zeros((floors, bays), np.float32)
    for f in range(floors):
        level = .25 + .75 * rng.beta(1.1, 1.5); share = busy * (.35 + .9 * rng.random()); x = -int(rng.integers(0, run[1]))
        while x < bays:
            n = int(rng.integers(*run))
            a, b = max(0, x), min(bays, x + n)
            if b > a and rng.random() < share: t[f, a:b] = level * (.7 + .3 * rng.random()) * (.8 + .2 * rng.random(b - a))
            x += n
    return t


class Mesh:
    def __init__(self): self.v, self.f, self.t, self.smooth = [], [], [], []
    def face(self, pts, uvs, smooth=False):
        i = len(self.v); self.v += [tuple(map(float, p)) for p in pts]; self.f.append(tuple(range(i, i + len(pts)))); self.t += [tuple(map(float, q)) for q in uvs]; self.smooth.append(smooth)
    def grid(self, at, uv, nu, nv, smooth=True, flip=False):  # at(u, v) -> xyz, uv(u, v) -> atlas
        base = len(self.v); self.v += [tuple(map(float, at(i / nu, j / nv))) for j in range(nv + 1) for i in range(nu + 1)]
        for j in range(nv):
            for i in range(nu):
                q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]; q = q[::-1] if flip else q
                self.f.append(tuple(base + b * (nu + 1) + a for a, b in q)); self.t += [uv(a / nu, b / nv) for a, b in q]; self.smooth.append(smooth)
    def lathe(self, profile, uv, seg=64, smooth=False):  # profile: [(r, z), ...] from foot to top
        n = len(profile) - 1
        def at(u, v): k = min(int(round(v * n)), n); r, z = profile[k]; a = u * 2 * math.pi; return (math.cos(a) * r, math.sin(a) * r, z)
        self.grid(at, uv, seg, n, smooth)
    def band(self, r0, z0, r1, z1, uv, seg=64): self.lathe([(r0, z0), (r1, z1)], uv, seg)
    def box(self, c, s, uv, rot=None):
        R = rot if rot is not None else np.eye(3); c = np.asarray(c, float)
        P = {(i, j, k): c + R @ np.array([i * s[0] / 2, j * s[1] / 2, k * s[2] / 2]) for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)}
        for q in (((-1, -1, -1), (1, -1, -1), (1, -1, 1), (-1, -1, 1)), ((1, 1, -1), (-1, 1, -1), (-1, 1, 1), (1, 1, 1)), ((1, -1, -1), (1, 1, -1), (1, 1, 1), (1, -1, 1)), ((-1, 1, -1), (-1, -1, -1), (-1, -1, 1), (-1, 1, 1)), ((-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1)), ((-1, 1, -1), (1, 1, -1), (1, -1, -1), (-1, -1, -1))): self.face([P[k] for k in q], [uv] * 4)
    def bar(self, a, b, w, uv):  # a square strut from a to b
        a, b = np.asarray(a, float), np.asarray(b, float); d = b - a; L = np.linalg.norm(d); d /= L; s = np.cross(d, [0, 0, 1] if abs(d[2]) < .9 else [1, 0, 0]); s /= np.linalg.norm(s); self.box((a + b) / 2, (w, w, L), uv, np.stack([s, np.cross(d, s), d], 1))
    def dish(self, c, out, r, uv, deep=.45):  # a drum aerial facing `out`
        o = np.asarray(out, float); o /= np.linalg.norm(o); s = np.cross(o, [0, 0, 1]); s /= np.linalg.norm(s); t = np.cross(s, o); c = np.asarray(c, float); R = [c + s * math.cos(a) * r + t * math.sin(a) * r for a in np.linspace(0, 2 * math.pi, 15)[:-1]]
        for i in range(14): self.face([R[i], R[(i + 1) % 14], R[(i + 1) % 14] + o * deep * r, R[i] + o * deep * r][::-1], [uv] * 4)
        self.face([p + o * deep * r for p in R][::-1], [uv] * 14); self.face(R, [uv] * 14)

    def build(self, name, images):
        me = bpy.data.meshes.new(name); me.from_pydata(self.v, [], self.f); me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.asarray(self.t, np.float32).ravel()); me.polygons.foreach_set('use_smooth', self.smooth)
        m = bpy.data.materials.new(name); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; b = n['Principled BSDF']
        def tex(im): t = n.new('ShaderNodeTexImage'); t.image = im; return t
        l.new(tex(images['color']).outputs['Color'], b.inputs['Base Color']); s = n.new('ShaderNodeSeparateColor'); l.new(tex(images['orm']).outputs['Color'], s.inputs['Color']); l.new(s.outputs['Green'], b.inputs['Roughness']); l.new(s.outputs['Blue'], b.inputs['Metallic'])
        l.new(tex(images['light']).outputs['Color'], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 1
        me.materials.append(m); me.validate(); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); return o


WARM, COOL = np.array([1, .85, .62], np.float32), np.array([.86, .97, .90], np.float32)
V0 = STRIP + .004
def vmap(z, top): return V0 + (1 - V0) * z / top


def gherkin():
    TOP = 179.8; prof = np.array([(0, 24.7), (20, 26.1), (40, 27.2), (60, 27.9), (75, 28.07), (92.3, 27.8), (98.9, 27.4), (108.4, 26.5), (117.9, 25.5), (127.4, 23.9), (136.9, 22.1), (146.3, 19.7), (153, 17.6), (160.6, 14.2), (165.3, 12.2), (170, 9.7), (174.8, 6.5), (179, 3.1), (179.8, .05)])  # half widths read off a telephoto picture, scaled by the published 56.15 m
    zs = np.concatenate([np.linspace(0, 150, 46), np.linspace(152, 176, 17), [177, 177.8, 178.5, 179, 179.4, 179.65, 179.8]])
    def radius(z):  # monotone cubic through the measured radii
        X, Y = prof[:, 0], prof[:, 1]; h, d = np.diff(X), np.diff(Y) / np.diff(X); g = np.concatenate([[d[0]], [0 if d[i] * d[i + 1] <= 0 else 2 * d[i] * d[i + 1] / (d[i] + d[i + 1]) for i in range(len(d) - 1)], [d[-1]]])
        i = min(max(int(np.searchsorted(X, z, 'right')) - 1, 0), len(h) - 1); t = (z - X[i]) / h[i]; return max(.05, Y[i] * (1 + 2 * t) * (1 - t) ** 2 + h[i] * g[i] * t * (1 - t) ** 2 + Y[i + 1] * t * t * (3 - 2 * t) + h[i] * g[i + 1] * t * t * (t - 1))
    s = Skin({'steel': ((.30, .34, .35), .7, .1, 0), 'dark': ((.05, .06, .07), .4, 0, 0), 'red': ((.5, .05, .03), .5, 0, (1, .08, .04))}); p, x, y = s.panel(0, 1)
    z, a, F = y * TOP, x * 18, 4.15; d1, d2 = a + z / (4 * F), a - z / (4 * F); fl = np.floor(z / F); thin = 9.8 / 1.0
    spiral = (np.floor(d1) % 3 == 0) & (z < 152); dome = z > 152
    pane = hashed(np.floor(d1 * 4), np.floor(d2 * 4), fl)
    c = mix(np.broadcast_to(np.array([.20, .29, .31], np.float32), (*z.shape, 3)), (.34, .44, .45), pane * .55); c = mix(c, (.075, .10, .12), spiral * .88); c = mix(c, (.15, .21, .24), dome * .6)
    slab = line(z / F, .34) * ~dome; c = mix(c, (.27, .33, .34), slab * (.6 - .3 * spiral))
    fine = np.maximum(line(d1 * 4, .07), line(d2 * 4, .07)); c = mix(c, (.48, .54, .55), fine * .42)
    tube = np.maximum(line(d1, .052), line(d2, .052)) * (z > 8); c = mix(c, (.60, .65, .65), tube * .85)
    lobby = z < 9; c = mix(c, (.07, .08, .09), lobby * .8); c = mix(c, (.80, .82, .80), lobby * np.maximum(line(d1, .10), line(d2, .10)))
    s.c[p], s.r[p], s.m[p] = c, np.where(tube > 0, .42, .13 + .07 * pane), .0
    t = offices(44, 72, .95, (5, 22)); on = t[np.minimum(fl, 43).astype(int), (x * 72).astype(int) % 72] * (1 - slab) * (1 - .9 * spiral) * (1 - .85 * tube) * (1 - .5 * fine) * ((z > 8) & (z < 150))
    on = on * (.55 + .45 * np.clip(1.25 - ((z / F) % 1), 0, 1)); glow = on[..., None] * (COOL * .9); glow += ((z > 153) & (z < 166))[..., None] * (1 - tube)[..., None] * np.array([.10, .12, .13], np.float32); s.e[p] = glow
    m = Mesh(); m.lathe([(radius(q), q) for q in zs], lambda u, v: (u, vmap(zs[min(int(round(v * (len(zs) - 1))), len(zs) - 1)], TOP)), 72, True)
    for q in (151.6, 154.0): r = radius(q) + .35; m.lathe([(r - .5, q), (r, q + .1), (r, q + .5), (r - .6, q + .6)], lambda u, v: s.uv('steel'), 72)
    for i in range(6): a_ = i / 6 * 2 * math.pi; r = radius(146.8) + .5; m.box((math.cos(a_) * r, math.sin(a_) * r, 146.8), (.9, .9, .9), s.uv('red'))
    return m, s


def leadenhall():
    TOP, LV, X = 224.5, 28.06, 24.0; s = Skin({'frame': ((.10, .11, .12), .5, .5, 0), 'white': ((.70, .73, .72), .45, .2, 0), 'roof': ((.30, .32, .33), .7, 0, 0), 'yellow': ((.80, .62, .10), .5, 0, (.10, .07, .01)), 'blue': ((.20, .31, .38), .3, 0, (.05, .09, .12)), 'red': ((.5, .05, .03), .5, 0, (1, .08, .04))})
    def glass(p, x, y, width, base, lift, frame, busy, seed):
        mx, z = x * width, y * TOP; f = TOP / 56; fl, bay = np.floor(z / f), np.floor(mx / 1.5); n = hashed(bay, fl, seed); pane = hashed(np.floor(mx / 6), fl, seed + 3)
        c = mix(np.broadcast_to(np.array(base, np.float32), (*z.shape, 3)), lift, .45 * pane + .35 * n); c = mix(c, np.array(lift) * 1.25, line(z / f, .22) * .8); c = mix(c, np.array(lift) * .7, line(mx / 1.5, .07) * .5)
        level = line(z / LV, 1.7 / LV); c = mix(c, (.07, .08, .09), level); c = mix(c, (.66, .69, .68), line(z / LV + .034, .55 / LV) * .8)
        on = offices(57, int(width / 1.5) + 2, busy, (4, 18))[np.minimum(fl, 56).astype(int), bay.astype(int)] * (1 - line(z / f, .30)) * (1 - level); return c, np.where(level > 0, .5, .12 + .06 * n), on, mx, z
    # south front: pale glass, and behind it the white diagonals of the mega-frame, three bays and seven storeys to a module
    p, x, y = s.panel(0, .56); c, r, on, mx, z = glass(p, x, y, 48, (.36, .46, .48), (.53, .62, .63), True, .80, 1)
    q = (z / LV) % 1; d = np.abs(((mx / 16 + .5) % 1) * 2 - 1); brace = (np.abs(d - q) * 16 / 2 < .62).astype(np.float32); edge = ((mx < 1.0) | (mx > 47)).astype(np.float32); c = mix(c, (.72, .77, .77), np.maximum(brace * .58, edge * .9)); s.c[p], s.r[p] = c, np.where(brace > 0, .4, r); s.e[p] = (on * (1 - .7 * brace))[..., None] * WARM * .85
    # flanks: dark glass
    p, x, y = s.panel(.57, .87); c, r, on, mx, z = glass(p, x, y, 43, (.055, .075, .09), (.13, .17, .19), True, .6, 5); s.c[p], s.r[p] = c, r; s.e[p] = on[..., None] * WARM * .55
    # north core: lifts and stairs in glass, yellow steel
    p, x, y = s.panel(.88, 1); mx, z = x * 44, y * TOP; f = TOP / 56; c = mix(np.broadcast_to(np.array([.14, .17, .19], np.float32), (*z.shape, 3)), (.30, .34, .35), line(z / f, .3)); c = mix(c, (.72, .55, .10), line(mx / 11, .09)); c = mix(c, (.16, .30, .46), ((mx / 11) % 1 > .62) * .7); s.c[p], s.r[p] = c, .35
    s.e[p] = (((mx / 11) % 1 > .62) * hashed(np.floor(z / f), np.floor(mx / 11), 2) * .35)[..., None] * COOL
    m = Mesh(); yb, y0, y1 = 14.0, -29.0, 6.0; S = lambda u0, u1: (lambda u, v: (u0 + (u1 - u0) * u, vmap(v * TOP, TOP)))  # front leans back 35 m: the 750 mm a floor of its section
    m.grid(lambda u, v: (-X + 2 * X * u, y0 + (y1 - y0) * v, TOP * v), S(0, .56), 1, 8, False)
    for sx in (-1, 1): m.grid(lambda u, v: (sx * X, (y0 + (y1 - y0) * v) * (1 - u) + yb * u, TOP * v), lambda u, v: (.57 + .30 * (u * (yb - (y0 + (y1 - y0) * v)) / 43), vmap(v * TOP, TOP)), 1, 8, False, sx < 0)
    m.face([(-X, y1, TOP), (X, y1, TOP), (X, yb, TOP), (-X, yb, TOP)], [s.uv('roof')] * 4)
    core = 218.0; c0, c1 = 15.0, 27.5
    m.grid(lambda u, v: (22 - 44 * u, c1, core * v), lambda u, v: (.88 + .12 * u, vmap(v * core, TOP)), 1, 1, False); m.grid(lambda u, v: (-22 + 44 * u, c0, core * v), lambda u, v: s.uv('frame'), 1, 1, False)
    for sx in (-1, 1): m.grid(lambda u, v: (sx * 21.6, c0 + (c1 - c0) * u, core * v), lambda u, v: (.88 + .03 * u, vmap(v * core, TOP)), 1, 1, False, sx < 0)
    m.face([(-22, c0, core), (22, c0, core), (22, c1, core), (-22, c1, core)], [s.uv('roof')] * 4)
    for sx in (-1, 1):  # the ladder of K-braces that shows beside the glass
        for yy in (c0 + .4, c1 - .4): m.bar((sx * 22.6, yy, 0), (sx * 22.6, yy, core + 3), 1.25, s.uv('frame'))
        for i in range(16): z0, z1 = i * core / 16, (i + 1) * core / 16; mid = (c0 + c1) / 2; m.bar((sx * 22.6, c0, z1), (sx * 22.6, c1, z1), 1.0, s.uv('frame')); m.bar((sx * 22.6, c0, z0), (sx * 22.6, mid, z1), .8, s.uv('frame')); m.bar((sx * 22.6, c1, z0), (sx * 22.6, mid, z1), .8, s.uv('frame'))
        m.box((sx * 22.0, 21.2, core * .46), (.9, 8.5, core * .92), s.uv('blue'))
    for px in (-9, 11): m.box((px, 9.5, TOP + 1.2), (7, 3, 2.4), s.uv('roof')); m.bar((px, 9.5, TOP + 3), (px - 9, 4, TOP + 5), .7, s.uv('white'))  # window-cleaning cradles
    for i in range(2, 9, 2): [m.box((sx * (X + .2), y0 + (y1 - y0) * i / 8, i * LV), (.9, .9, .9), s.uv('red')) for sx in (-1, 1)]
    return m, s


def shard():
    TOP = 309.6; s = Skin({'dark': ((.10, .16, .19), .3, 0, 0), 'steel': ((.62, .66, .68), .4, .5, (.10, .12, .14)), 'red': ((.5, .05, .03), .5, 0, (1, .08, .04))})
    for k in range(4):  # four different skins for eight panes of extra-white glass
        p, x, y = s.panel(k * .25 + .002, k * .25 + .248); w = 30.0; z, mx = y * TOP, (x - .5) * w; f = 3.9; fl, bay = np.floor(z / f), np.floor(mx / 1.5); n, big = hashed(bay, fl, k), hashed(np.floor(mx / 7.5), fl, k + 7)
        base = mix(np.broadcast_to(np.array([.17, .30, .33], np.float32), (*z.shape, 3)), (.27, .40, .48), np.clip(z / 170, 0, 1)); c = mix(base, (.46, .58, .62), (big > .86) * (.10 + .22 * n) + .08 * n)
        c = mix(c, (.42, .53, .57), line(z / f, .16) * .6); c = mix(c, (.10, .17, .20), line(mx / 1.5, .07) * .55); c = mix(c, (.12, .19, .22), line(z / 39, .05) * .7)
        spire = np.clip((z - 244) / 14, 0, 1); c = mix(c, (.50, .58, .62), spire * .45); c = mix(c, (.16, .21, .24), spire * np.maximum(line(z / 3.9, .20), line(mx / 1.5, .16)) * .75)
        s.c[p], s.r[p] = c, .10 + .06 * n; on = offices(80, 22, .74, (1, 7))[np.minimum(fl, 79).astype(int), np.clip(bay + 11, 0, 21).astype(int)] * (1 - line(z / f, .32)) * (z < 244) * (z > 8)
        s.e[p] = on[..., None] * (WARM * .7 + COOL * .15) * .75 + (spire * (.35 + .5 * line(z / 11.7, .30)))[..., None] * np.array([.50, .58, .66], np.float32)
    m = Mesh(); base = np.array([(-33, 6), (-25, -21), (-3, -29), (21, -26), (33, -4), (26, 21), (3, 29), (-24, 25)], float); tip = [(276, 291), (296, 309.6), (284, 268), (290, 304), (272, 283), (287, 300), (306, 290), (268, 280)]
    for i in range(8):  # each pane is its own plane, wider than its side of the plan, so the edges slide past each other and split at the top
        a, b = base[i], base[(i + 1) % 8]; n = np.array([(b - a)[1], -(b - a)[0]]); n /= np.linalg.norm(n); t = (b - a) / np.linalg.norm(b - a); L = np.linalg.norm(b - a); h0, h1 = tip[i]
        def at(u, v, a=a, b=b, n=n, t=t, L=L, h0=h0, h1=h1):
            h = (h0 + (h1 - h0) * u) * v; k = h / 384.0; c = (a + b) / 2 * (1 - k); half = L / 2 * (1 - k) + ((-.05 if i % 2 else .6) - 2.4 * max(0, (h - 246) / 64)); q = c + n * (.5 if i % 2 else .95) + t * (2 * u - 1) * half; return (q[0], q[1], h)
        m.grid(at, lambda u, v, i=i, h0=h0, h1=h1, L=L: ((i % 4) * .25 + .125 + (u - .5) * .246 * min(1, L / 30) * (1 - .9 * v), vmap((h0 + (h1 - h0) * u) * v, TOP)), 2, 30, False, True)
    for i in range(8):  # the dark slot behind the joints, up to the last floor
        a, b = base[i] * .965, base[(i + 1) % 8] * .965; k = 1 - 246 / 384; m.face([(*a, 0), (*(a * k), 246), (*(b * k), 246), (*b, 0)], [s.uv('dark')] * 4)
    m.face([(*(q * .965 * (1 - 246 / 384)), 246) for q in base], [s.uv('dark')] * 8)
    for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)): m.bar((sx * 5.2, sy * 5.2, 246), (sx * 2.2, sy * 2.2, 290), .8, s.uv('steel'))
    for h in range(250, 292, 6): k = 5.2 - 3.0 * (h - 246) / 44; [m.bar((x0 * k, y0 * k, h), (x1 * k, y1 * k, h), .55, s.uv('steel')) for x0, y0, x1, y1 in ((-1, -1, 1, -1), (1, -1, 1, 1), (1, 1, -1, 1), (-1, 1, -1, -1))]
    m.box((0, 0, 294), (1.2, 1.2, 1.2), s.uv('red')); return m, s


def fenchurch():
    EAVES, PEAK = 149.5, 160.1; s = Skin({'white': ((.86, .88, .88), .4, .1, 0), 'dark': ((.07, .08, .09), .5, 0, 0), 'grey': ((.45, .48, .49), .5, .2, 0), 'red': ((.5, .05, .03), .5, 0, (1, .08, .04))}); TOPV = 190.0  # v runs up the face and on over the roof
    flare = lambda t: max(0, t) ** 1.75; A = lambda t: 26.5 + 5.5 * flare(t); BS = lambda t: 12.5 + 10.0 * flare(t); BN = lambda t: 12.5 + 7.0 * flare(t)
    p, x, y = s.panel(0, .62); z = y * TOPV; f = 4.15; fl, bay = np.floor(z / f), np.floor(x * 43); n = hashed(bay, fl, 4)
    c = mix(np.broadcast_to(np.array([.10, .20, .29], np.float32), (*z.shape, 3)), (.24, .37, .46), n * .6); c = mix(c, (.40, .47, .50), line(z / f, .26) * .8); roof = z > EAVES; c = mix(c, (.20, .24, .26), roof * .8)
    fin = line(x * 43, .27); edge = (x < .022) | (x > .978); fin = np.maximum(fin, edge); c = mix(c, (.86, .88, .88), fin); c = mix(c, (.55, .58, .60), fin * line(x * 43 + .11, .10) * .6); s.c[p], s.r[p] = c, np.where(fin > 0, .42, .14)
    on = offices(46, 45, .72, (3, 14))[np.minimum(fl, 45).astype(int), np.clip(bay, 0, 44).astype(int)] * (1 - fin) * (1 - line(z / f, .34)) * (z < 138); s.e[p] = on[..., None] * WARM * .85 + ((z > 139) & (z < 150))[..., None] * (1 - fin)[..., None] * np.array([.24, .20, .13], np.float32)
    p, x, y = s.panel(.63, 1); z, mx = y * 162, (x - .5) * 41; bow = z + .0045 * mx ** 2; f = 4.15; fl, bay = np.floor(bow / f), np.floor((mx + 21) / 1.5); n = hashed(bay, fl, 9)
    c = mix(np.broadcast_to(np.array([.065, .08, .09], np.float32), (*z.shape, 3)), (.13, .16, .175), n * .5); c = mix(c, (.27, .30, .31), line(bow / 1.04, .22) * .75); c = mix(c, (.03, .035, .04), line(bow / f, .12) * .6)
    garden = z > 139.5; c = mix(c, (.26, .37, .42), garden); c = mix(c, (.80, .83, .84), garden * np.maximum(line(mx / 3.4, .07), line(z / 5.2, .06))); beam = (z > 136.6) & (z < 139.5); c = mix(c, (.84, .86, .86), beam); s.c[p], s.r[p] = c, np.where(garden, .12, .34)
    on = offices(40, 30, .70, (4, 16))[np.minimum(fl, 39).astype(int), np.clip(bay, 0, 29).astype(int)] * (1 - line(bow / 1.04, .30)) * (z < 136) * (z > 6); leaf = hashed(np.floor(mx / 1.1), np.floor(z / 1.1), 3); lamp = np.clip(1.15 - (z - 139.5) / 15, .12, 1) * (.45 + .55 * leaf); s.e[p] = on[..., None] * WARM * .9 + (garden * lamp * (1 - np.maximum(line(mx / 3.4, .07), line(z / 5.2, .06))))[..., None] * np.array([.52, .42, .26], np.float32)
    m = Mesh(); bow_in = lambda u: .9 * (2 * u - 1) ** 2  # the long faces are a little concave in plan too
    def shell(u, v):  # once round: up the south face, over the roof, down the north
        if v <= 1: t = v; return ((2 * u - 1) * A(t), -BS(t) - bow_in(u), EAVES * t)
        if v >= 2: t = 3 - v; return ((2 * u - 1) * A(t), BN(t) + bow_in(u), EAVES * t)
        q = (v - 1) * math.pi; mid, half = (BN(1) - BS(1)) / 2, (BN(1) + BS(1)) / 2 + bow_in(u); e = math.cos(q); return ((2 * u - 1) * A(1), mid - half * e, EAVES + (PEAK - EAVES) * (1 - abs(e) ** 2.6))
    def up(v): z = EAVES * v if v <= 1 else EAVES + (TOPV - EAVES) * (1 - abs(v - 1.5) * 2) if v < 2 else EAVES * (3 - v); return vmap(min(z, TOPV), TOPV)
    m.grid(lambda u, v: shell(u, 3 * v), lambda u, v: (.62 * u, up(3 * v)), 8, 84, True)
    for sx in (-1, 1):  # the ends sit back inside the white edge, dark below, the garden under its arch above
        inset = 1.5; rows = 40
        def rim(v): e = [shell(0 if sx < 0 else 1, k) for k in (v, 3 - v)]; return e
        def end(u, v): a, b = rim(1.5 * v); return (a[0] - sx * inset, a[1] * (1 - u) + b[1] * u, a[2])
        m.grid(end, lambda u, v: (.63 + .37 * (.5 + end(u, v)[1] / 41 - (BN(1) - BS(1)) / 82), vmap(end(u, v)[2], 162)), 6, rows, False, sx < 0)
        m.grid(lambda u, v: (shell(0 if sx < 0 else 1, 3 * v)[0] - sx * inset * u, *shell(0 if sx < 0 else 1, 3 * v)[1:]), lambda u, v: s.uv('white'), 1, 84, False, sx > 0)
    for px in (-17, 12): m.box((px, -2, PEAK + 1.0), (5, 2.4, 2.2), s.uv('white')); m.bar((px, -2, PEAK + 2.4), (px - 7, -4, PEAK + 4.6), .7, s.uv('white'))
    for sx in (-1, 1): m.box((sx * (A(.72) + .3), 0, EAVES * .72), (.9, .9, .9), s.uv('red'))
    return m, s


def bt():
    TOP, D = 189.0, 7.9; s = Skin({'white': ((.74, .77, .77), .5, .1, 0), 'grey': ((.46, .49, .50), .6, .1, 0), 'dark': ((.07, .075, .08), .7, 0, 0), 'concrete': ((.50, .51, .49), .85, 0, 0), 'dish': ((.84, .85, .83), .5, 0, 0), 'steel': ((.40, .43, .45), .5, .4, 0), 'red': ((.5, .05, .03), .5, 0, (1, .10, .05))})
    # shaft: sixteen floors of apparatus and offices, pale spandrels, panes from sea green to near white
    p, x, y = s.panel(0, 1, V0, .60); z = y * 104; f = 4.33; fl, bay = np.floor(z / f), np.floor(x * 40); n, g = hashed(bay, fl, 1), hashed(np.floor(bay / 2), fl, 2)
    c = mix(np.broadcast_to(np.array([.13, .33, .35], np.float32), (*z.shape, 3)), (.42, .64, .62), np.clip(n * 1.25 - .3, 0, 1)); c = mix(c, (.06, .14, .16), (g > .78) * .75); span = ((z / f) % 1 < .34); c = mix(c, (.62, .66, .66), span); c = mix(c, (.46, .50, .51), line(z / f + .66, .05)); c = mix(c, (.80, .83, .83), line(x * 40, .13) * .9); s.c[p], s.r[p] = c, np.where(span, .5, .16)
    whole = (rng.random(26) < .42) * (.5 + .5 * rng.random(26)); s.e[p] = (whole[np.minimum(fl, 25).astype(int)] * (.55 + .45 * n) * ~span * (1 - line(x * 40, .2)))[..., None] * (WARM * .5 + COOL * .5) * .9
    # head, bottom up: bands of cladding and glass as photographed, the LED screen, the plant drum
    def ring(v0, v1, glazed, tone, lit=0, n_=64):
        p, x, y = s.panel(0, 1, v0, v1); n = hashed(np.floor(x * n_), np.floor(y * 2), v0 * 99); c = mix(np.broadcast_to(np.array(tone, np.float32), (*x.shape, 3)), np.array(tone) * 1.35, n * (.6 if glazed else .15)); c = mix(c, (.80, .82, .82) if glazed else np.array(tone) * .72, line(x * n_, .16 if glazed else .06) * .8); s.c[p], s.r[p] = c, .16 if glazed else .5
        if lit: s.e[p] = (lit * (.35 + .65 * n) * (1 - line(x * n_, .2)))[..., None] * WARM
    ring(.62, .66, False, (.60, .63, .63)); ring(.665, .70, True, (.10, .17, .24), .75); ring(.705, .74, True, (.13, .24, .27), .45); ring(.745, .78, False, (.50, .53, .54))
    p, x, y = s.panel(0, 1, .80, .92)  # the screen that wraps the 36th and 37th floors, magenta to violet, with the company's two letters three times round
    gx, gy = np.floor(x * 420) / 420, np.floor(y * 26) / 26; wave = .5 + .5 * np.sin(gx * 2 * math.pi * 3 + gy * 2.0); scr = mix(np.broadcast_to(np.array([.34, .05, .62], np.float32), (*x.shape, 3)), (.86, .12, .66), wave)
    u = (gx * 3) % 1; L = lambda a, b, c_, d: ((u > a) & (u < b) & (gy > c_) & (gy < d)); B = (L(.36, .395, .18, .84) | (L(.36, .47, .18, .30) | L(.36, .47, .45, .57) | L(.36, .47, .72, .84)) | L(.455, .49, .25, .50) | L(.455, .49, .55, .78)); T = L(.52, .66, .72, .84) | L(.573, .608, .18, .84); scr = mix(scr, (1, 1, 1), (B | T).astype(np.float32))
    dots = (((x * 420) % 1 > .12) & ((y * 26) % 1 > .12)).astype(np.float32); s.e[p] = scr * (.35 + .65 * dots)[..., None]; s.c[p], s.r[p] = mix(scr * .30, (.10, .09, .13), .45), .45
    m = Mesh(); R = lambda v0, v1: (lambda u, v: (u, v0 + (v1 - v0) * v)); sw = lambda k: (lambda u, v: s.uv(k))
    m.lathe([(D, 104 * i / 12) for i in range(13)], lambda u, v: (u, V0 + (.60 - V0) * v), 64, True); m.lathe([(D, 104), (D + .35, 104.2), (D + .35, 105.6), (3.6, 105.7)], sw('white'), 64); m.band(3.6, 105, 3.3, 142, sw('concrete'), 24)
    for i, z in enumerate((109.3, 112.6, 116.8, 120.2, 124.6, 128.2, 132.6, 136.4)):  # open galleries for the aerials
        r = 7.7 if i % 2 == 0 else 6.7; m.lathe([(3.4, z - .25), (r - 1.1, z - .2), (r - .1, z + .15)], sw('dark'), 48); m.lathe([(r - .1, z + .15), (r, z + .2), (r, z + 1.25), (r - .22, z + 1.3)], sw('white' if i % 2 == 0 else 'grey'), 48); m.lathe([(r - .22, z + 1.3), (r - .3, z + .3), (3.4, z + .3)], sw('grey'), 48)
        for k in range(7):
            a = k / 7 * 2 * math.pi + i * .55; o = (math.cos(a), math.sin(a), 0)
            if rng.random() < .62: q = 1.0 + .5 * rng.random(); m.dish((o[0] * (r - 1.9), o[1] * (r - 1.9), z + 1.7 + q * .5), o, q, s.uv('dish' if rng.random() < .7 else 'dark'), .8)
            else: m.box((o[0] * (r - 1.6), o[1] * (r - 1.6), z + 1.5), (.7, .7, 2.4), s.uv('steel'))
        for k in range(10): a = k / 10 * 2 * math.pi; m.bar((math.cos(a) * 4.9, math.sin(a) * 4.9, z + .3), (math.cos(a) * 4.9, math.sin(a) * 4.9, z + 3.9), .28, s.uv('steel'))
    m.lathe([(3.5, 139.2), (5.2, 140.2), (7.6, 142.2), (9.1, 144.4)], sw('dark'), 64, True)
    for r0, z0, r1, z1, uv in ((9.1, 144.4, 9.35, 146.2, R(.62, .66)), (9.0, 146.2, 9.0, 148.9, R(.705, .74)), (9.55, 148.9, 9.7, 150.9, R(.62, .66)), (9.35, 150.9, 9.35, 153.6, R(.705, .74)), (9.9, 153.6, 9.9, 155.3, R(.62, .66)), (9.6, 155.3, 9.6, 158.4, R(.665, .70)), (9.75, 158.4, 9.75, 159.7, R(.745, .78)), (9.45, 159.7, 9.45, 167.0, R(.80, .92))): m.band(r0, z0, r1, z1, uv)
    for r0, r1, z in ((9.35, 9.0, 146.2), (9.0, 9.55, 148.9), (9.7, 9.35, 150.9), (9.35, 9.9, 153.6), (9.9, 9.6, 155.3), (9.6, 9.75, 158.4), (9.75, 9.45, 159.7)): m.band(r0, z, r1, z + .02, sw('grey'))
    m.lathe([(9.45, 167), (9.5, 167.05), (9.5, 167.5), (6.2, 167.6)], sw('white'), 64); m.band(6.2, 167.6, 6.2, 169.6, R(.745, .78)); m.band(6.45, 169.6, 6.45, 172.6, R(.62, .66)); m.lathe([(6.2, 169.6), (6.45, 169.62)], sw('grey')); m.lathe([(6.45, 172.6), (5.0, 173.6), (.1, 173.9)], sw('grey'), 48)
    for k in range(9): a = k / 9 * 2 * math.pi; m.dish((math.cos(a) * 7.0, math.sin(a) * 7.0, 168.9), (math.cos(a), math.sin(a), 0), .95, s.uv('dish'), .6)
    q = lambda h: 1.45 - .55 * (h - 173.8) / 9.2; C = ((-1, -1), (1, -1), (1, 1), (-1, 1))
    for cx, cy in C: m.bar((cx * q(173.8), cy * q(173.8), 173.8), (cx * q(183), cy * q(183), 183), .26, s.uv('steel'))
    for h in np.arange(174.4, 183, 1.7):
        for i in range(4): (ax, ay), (bx, by) = C[i], C[(i + 1) % 4]; m.bar((ax * q(h), ay * q(h), h), (bx * q(h), by * q(h), h), .18, s.uv('steel')); m.bar((ax * q(h), ay * q(h), h), (bx * q(h + 1.7), by * q(h + 1.7), min(183, h + 1.7)), .16, s.uv('steel'))
    m.bar((0, 0, 183), (0, 0, TOP), .3, s.uv('steel')); m.box((0, 0, TOP), (.7, .7, .7), s.uv('red'))
    for k in range(4): a = k * math.pi / 2 + .4; m.box((math.cos(a) * 7.9, math.sin(a) * 7.9, 126), (.7, .7, .7), s.uv('red'))
    return m, s


TOWERS = {'bt': bt, 'gherkin': gherkin, 'leadenhall': leadenhall, 'shard': shard, 'fenchurch': fenchurch}
bpy.ops.wm.read_factory_settings(use_empty=True); os.makedirs(OUT, exist_ok=True); built = {}
for name, make in TOWERS.items():
    if ONLY and name not in ONLY: continue
    m, s = make(); o = m.build(name, s.save(name)); built[name] = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name + '.raw.glb'), export_format='GLB', use_selection=True, export_yup=True, export_image_format='AUTO')
    d = o.dimensions; print(f'BUILT {name}: {sum(len(p.vertices) - 2 for p in o.data.polygons)} triangles, {d.x:.1f} x {d.y:.1f} x {d.z:.1f} m')

if PREVIEW:
    from mathutils import Vector
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 20; sc.cycles.use_denoising = True; sc.render.resolution_x, sc.render.resolution_y = 520, 1000; sc.view_settings.view_transform = 'AgX'
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; n, l = w.node_tree.nodes, w.node_tree.links; bg = n['Background']; tc, sep, ramp = n.new('ShaderNodeTexCoord'), n.new('ShaderNodeSeparateXYZ'), n.new('ShaderNodeValToRGB'); l.new(tc.outputs['Generated'], sep.inputs[0]); l.new(sep.outputs['Z'], ramp.inputs[0]); l.new(ramp.outputs[0], bg.inputs[0])
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); bpy.context.collection.objects.link(sun); sun.rotation_euler = (math.radians(52), 0, math.radians(-38)); cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); bpy.context.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 200; cam.data.clip_end = 9000
    for o in built.values(): o.hide_render = True
    for name, o in built.items():
        o.hide_render = False; h = o.dimensions.z; a = math.radians({'leadenhall': -32, 'fenchurch': -50, 'shard': -12}.get(name, 0)); D = h * 6.1; cam.location = (math.sin(a) * D, -math.cos(a) * D, h * .62); cam.rotation_euler = (Vector((0, 0, h * .5)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
        for mode in ('day', 'night'):
            day = mode == 'day'; e = ramp.color_ramp.elements; e[0].position, e[1].position = .48, .85; e[0].color, e[1].color = ((.62, .72, .80, 1), (.16, .34, .66, 1)) if day else ((.020, .026, .05, 1), (.008, .012, .03, 1)); bg.inputs[1].default_value = 1; sun.data.energy = 3.2 if day else 0
            o.data.materials[0].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 0 if day else 1.4; sc.render.filepath = os.path.join(OUT, f'{name}-{mode}.png'); bpy.ops.render.render(write_still=True)
        o.hide_render = True
