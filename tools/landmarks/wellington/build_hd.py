"""Duke of Wellington for desktop: the sculpted bronze (statue.py), its granite plinth and the traffic cone, as three meshes with colours per vertex.

blender -b --factory-startup -P tools/landmarks/wellington/build_hd.py            (about 40 s)
node tools/pipeline/optimise.mjs assets/models/source/wellington/wellington.hd.raw.glb assets/processed/landmarks/wellington.hd.glb
No image textures: at the site's distance a pixel covers 3 cm of bronze, so shading comes from normals and occlusion read off the clay itself.
"""
import os
import sys
import bpy
import numpy as np
ROOT = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, ROOT)
import statue
from clay import Clay, unit, spline

OUT = os.path.join(ROOT, '../../../assets/models/source/wellington/wellington.hd.raw.glb')
K = .90                      # garland of 5.4 -> 4.86: the horse keeps the length it had on the site
TOP = 2.6                    # the hooves; also the height of the plinth it replaces
DX = float(os.environ.get('DX', .0125)); BRONZE = int(os.environ.get('TRIS', 42000))
RX, RZ, RY = 2.62 * K, 1.42 * K, TOP - statue.GROUND * K   # garland: half length, half width, height


def noise(p, f, seed=0):
    """Smooth noise in space, 0..1."""
    g = np.random.default_rng(seed); out = np.zeros(len(p)); amp = 0
    for o in range(3):
        for _ in range(4):
            d = unit(g.normal(size=3)); out += np.sin(p @ d * f * 2 ** o + g.uniform(0, 6.28)) / 2 ** o; amp += 1 / 2 ** o
    return np.clip(.5 + out / amp * 1.4, 0, 1)


class Mesh:
    """Vertices, normals, colours and triangles gathered from many parts."""
    def __init__(self): self.p, self.n, self.c, self.t, self.k = [], [], [], [], 0

    def add(self, p, n, c, t):
        p = np.asarray(p, float); c = np.broadcast_to(np.asarray(c, float), p.shape)
        self.p.append(p); self.n.append(np.asarray(n, float)); self.c.append(c); self.t.append(np.asarray(t) + self.k); self.k += len(p)

    def object(self, name, colour, rough, metal):
        p, n, c, t = np.vstack(self.p), np.vstack(self.n), np.vstack(self.c), np.vstack(self.t)
        flip = np.einsum('ij,ij->i', np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]]), n[t].sum(1)) < 0; t[flip] = t[flip][:, ::-1]
        me = bpy.data.meshes.new(name); me.from_pydata(blender(p).tolist(), [], t.tolist()); me.polygons.foreach_set('use_smooth', [True] * len(t)); me.update()
        me.normals_split_custom_set_from_vertices(blender(n).tolist())
        a = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[np.clip(c, 0, 1), np.ones(len(c))].astype(np.float32).ravel()); me.color_attributes.active_color = a; me.color_attributes.render_color_index = 0
        m = bpy.data.materials.new(name); m.use_nodes = True; m.use_backface_culling = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*colour, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
        v = m.node_tree.nodes.new('ShaderNodeVertexColor'); v.layer_name = 'Color'; mix = m.node_tree.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'; mix.inputs[0].default_value = 1; mix.inputs[7].default_value = (*colour, 1)
        m.node_tree.links.new(v.outputs[0], mix.inputs[6]); m.node_tree.links.new(mix.outputs[2], b.inputs['Base Color']); me.materials.append(m)
        o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); print('%-18s %6d triangles %6d vertices' % (name, len(t), len(p))); return o


def blender(v): return np.asarray(v)[..., [0, 2, 1]] * [1, -1, 1]
def world(p): return np.asarray(p, float) * K + [0, TOP - statue.GROUND * K, 0]


def simplify(p, q, count):
    me = bpy.data.meshes.new('d'); me.from_pydata(p.tolist(), [], q.tolist()); o = bpy.data.objects.new('d', me); bpy.context.scene.collection.objects.link(o)
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = count / (2 * len(q) if q.shape[1] == 4 else len(q)); m.use_collapse_triangulate = True
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); r = e.to_mesh(); r.calc_loop_triangles()
    v = np.empty(len(r.vertices) * 3); r.vertices.foreach_get('co', v); t = np.empty(len(r.loop_triangles) * 3, int); r.loop_triangles.foreach_get('vertices', t); e.to_mesh_clear(); bpy.data.objects.remove(o)
    return v.reshape(-1, 3), t.reshape(-1, 3)


def occlusion(c, p, n, rays=40, reach=2.2):
    """Share of the sky each point sees, walked through the clay; the plinth below counts as a dim floor."""
    g = np.random.default_rng(1); i = np.arange(rays) + .5; ph = i * 2.399963; z = 1 - 2 * i / rays; r = np.sqrt(1 - z * z); d0 = np.c_[r * np.cos(ph), z, r * np.sin(ph)]
    see, all_ = np.zeros(len(p)), np.zeros(len(p)); f, lo, top = c.f, c.lo, c.n - 1
    for d in d0:
        w = n @ d; k = np.nonzero(w > .06)[0]; h = np.full(len(k), 3 * c.dx); q = p[k] + n[k] * c.dx * 1.6; open_ = np.ones(len(k)); live = np.arange(len(k))
        for _ in range(26):
            x = q[live] + d * h[live, None]; j = np.clip(np.rint((x - lo) / c.dx).astype(int), 0, top); s = f[j[:, 0], j[:, 1], j[:, 2]]
            floor = x[:, 1] < statue.GROUND; hit = (s < .2 * c.dx) & ~floor; open_[live[hit]] = 0; open_[live[floor]] = .30
            h[live] += np.maximum(s * .9, 2 * c.dx); live = live[~hit & ~floor & (h[live] < reach)]
            if not len(live): break
        see[k] += w[k] * open_; all_[k] += w[k]
    return see / np.maximum(all_, 1e-6)


def cable(m, pts, a, b, tint, sides=6, steps=6, side=(0, 1, 0)):
    """A strap or a cord as a mesh of its own: thinner than the grid of the clay can hold."""
    q = spline(np.c_[pts, pts], steps)[:, :3]; t = np.gradient(q, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); s = np.array([unit(np.asarray(side) - x * (x @ side)) for x in t]); u = np.cross(t, s)
    an = np.arange(sides) * 2 * np.pi / sides; p = (q[:, None] + s[:, None] * (a * np.cos(an))[None, :, None] + u[:, None] * (b * np.sin(an))[None, :, None]); n = s[:, None] * (np.cos(an) / a)[None, :, None] + u[:, None] * (np.sin(an) / b)[None, :, None]; n /= np.linalg.norm(n, axis=2, keepdims=True)
    i, j = np.meshgrid(np.arange(len(q) - 1), np.arange(sides), indexing='ij'); k = lambda i, j: (i * sides + j % sides).ravel()
    m.add(world(p.reshape(-1, 3)), n.reshape(-1, 3), tint, np.vstack([np.c_[k(i, j), k(i + 1, j), k(i + 1, j + 1)], np.c_[k(i, j), k(i + 1, j + 1), k(i, j + 1)]]))


# ---- bronze ----
def patina(p, n, ao):
    """Tint and shade: black wax with the green that rain leaves on ledges, below them and on the tail."""
    up = np.clip(n[:, 1], 0, 1); streak = noise(p * [1, .16, 1], 9, 3) ** 2 * noise(p, 2.1, 4)
    green = np.clip(streak * (.25 + .6 * up) + .55 * np.clip((noise(p, 3, 5) - .62) * 4, 0, 1) * up, 0, 1)
    tail = np.clip((-1.9 * K - p[:, 0]) / .5, 0, 1) * np.clip((p[:, 1] - TOP - 3.1 * K) / .5, 0, 1); green = np.clip(green + tail * up * .8 * noise(p * [4, 1, 9], 5, 6), 0, .8)[:, None]
    wax = np.array([.94, .97, 1.0]) * (.86 + .28 * noise(p, 1.7, 7))[:, None]; tint = wax * (1 - green) + np.array([.62, 1.0, .86]) * 1.05 * green
    return tint * (sheen(n) * ao ** 1.2)[:, None]


def hammered(p, n):
    """Cast bronze is never quite smooth: slow ripples that break the reflections up."""
    e = .02; f = lambda q: noise(q, 7.5, 51) + .5 * noise(q, 17, 52); g = np.stack([f(p + np.eye(3)[i] * e) - f(p - np.eye(3)[i] * e) for i in range(3)], 1) / (2 * e)
    q = n - .022 * (g - n * np.einsum('ij,ij->i', g, n)[:, None]); return q / np.linalg.norm(q, axis=1, keepdims=True)


def sheen(n):
    """Black wax on bronze: what faces the sky mirrors it, what faces the street mirrors the dark street. The site's sky map is too even to tell them apart."""
    u = np.clip((n[:, 1] + .12) / 1.02, 0, 1); return .13 + .87 * (u * u * (3 - 2 * u)) ** 1.15


def bronze():
    m = Mesh(); c = statue.build(DX); p, q = c.mesh(); p, t = simplify(p, q[:, ::-1], BRONZE)
    p = p - c.normal(p, DX * 1.2) * np.clip(c.at(p), -DX, DX)[:, None]; n = c.normal(p, DX * 1.6); ao = occlusion(c, p, n); n = hammered(p, n); print('occlusion %.2f .. %.2f' % (ao.min(), ao.max()))
    w = world(p); m.add(w, n, patina(w, n, ao), t)
    strap = np.array([.30, .31, .32])
    # reins: from the rings of the bit under the throat, along both sides of the neck to the left hand
    for pts in ([(2.98, 4.88, -.43), (2.90, 4.70, -.22), (2.64, 4.57, .02), (2.36, 4.52, .22), (2.12, 4.55, .40), (1.80, 4.62, .53), (1.45, 4.69, .55), (1.12, 4.76, .42), (.88, 4.93, .12), (.70, 5.00, -.18)],
                [(2.80, 4.88, -.70), (2.72, 4.68, -.68), (2.48, 4.50, -.58), (2.14, 4.40, -.42), (1.80, 4.36, -.385), (1.48, 4.42, -.43), (1.16, 4.62, -.44), (.92, 4.86, -.36), (.72, 4.99, -.26)]): cable(m, pts, .040, .014, strap)
    garland(m); panels(m)
    return m


def garland(m):
    """The bronze laurel roll round the top of the plinth, tied with crossed ribbons at the middle of each side."""
    R, L, sides = .115, .19, 10; an = np.arange(sides) * 2 * np.pi / sides
    corner = [np.array(v, float) for v in ((-RX, RY, RZ), (RX, RY, RZ), (RX, RY, -RZ), (-RX, RY, -RZ))]
    for a, b in zip(corner, corner[1:] + corner[:1]):
        e = (b - a) / np.linalg.norm(b - a); o = np.cross((0, 1, 0), e) * -1; o = o if o @ (a + b) > 0 else -o; count = int(np.linalg.norm(b - a) / L); s = np.concatenate([(i + np.array([0, .55, .93])) / count for i in range(count)] + [[1.]])
        q = a + (b - a) * s[:, None]; P = np.zeros((len(s), sides, 3))
        for j, g in enumerate(an):
            u = (s * count + .5 * (j % 2)) % 1; r = R * (.84 + .30 * np.sin(np.pi * np.clip(u, 0, 1) ** .7)); side = np.cos(g) * o + np.sin(g) * np.array([0, 1, 0])
            miter = np.cos(g) * r; along = np.where(s < .5, np.maximum(miter, 0) * 0 - miter * np.clip(1 - s * count, 0, 1), miter * np.clip(1 - (1 - s) * count, 0, 1)); P[:, j] = q + side * r[:, None] + e * along[:, None]
        N = np.zeros_like(P); dj = np.roll(P, -1, 1) - np.roll(P, 1, 1); di = np.gradient(P, axis=0); N = np.cross(di, dj); N /= np.linalg.norm(N, axis=2, keepdims=True) + 1e-9
        N *= np.sign(np.einsum('ijk,ijk->ij', N, P - q[:, None]))[:, :, None]
        i, j = np.meshgrid(np.arange(len(s) - 1), np.arange(sides), indexing='ij'); k = lambda i, j: (i * sides + j % sides).ravel()
        dark = np.stack([(.36 + .64 * np.clip(((s * count + .5 * (j % 2)) % 1) * 2, 0, 1)) for j in range(sides)], 1) * (.62 + .38 * np.clip(.5 + np.sin(an) * .7, 0, 1))[None]
        pp = P.reshape(-1, 3); g = np.clip(noise(pp * [1, 1, 1], 4, 11) * 1.5 - .45, 0, .75)[:, None]; tint = (np.array([.46, .50, .50]) * (1 - g) + np.array([.34, .62, .53]) * g) * dark.reshape(-1, 1)
        m.add(pp, N.reshape(-1, 3), tint, np.vstack([np.c_[k(i, j), k(i + 1, j), k(i + 1, j + 1)], np.c_[k(i, j), k(i + 1, j + 1), k(i, j + 1)]]))
        c = (a + b) / 2
        for w in (1, -1):
            h = np.linspace(-.35, np.pi + .35, 9); pts = [c + e * w * .16 * (x / np.pi * 2 - 1) + (o * np.sin(x) + np.array([0, 1, 0]) * -np.cos(x)) * (R * 1.12) for x in h]; cable(m, (np.array(pts) - [0, TOP - statue.GROUND * K, 0]) / K, .040, .014, (.40, .46, .45), sides=4, steps=1, side=tuple(e))


def stamps():
    """Little horsemen and soldiers for the reliefs: the statue itself, and a marching man, seen from the side as heights."""
    c = statue.build(.06, (statue.mane, statue.tail, statue.rider)); z = c.lo[2] + c.dx * np.arange(c.n[2]); h = np.where(c.f < 0, z, -9).max(2); rider = np.where(h > -9, .45 + .55 * (h - h[h > -9].min()) / np.ptp(h[h > -9]), 0)
    a = Clay((-.6, -.05, -.4), (.8, 2.0, .4), .045)
    a.tube([(0, 1.0, 0, .17, .2), (.02, 1.3, 0, .18, .23), (0, 1.55, 0, .12, .16)], k=.05); a.blob((.03, 1.74, 0), (.11, .13, .1), .03); a.tube([(.02, 1.84, 0, .11, .11), (.02, 1.98, 0, .12, .12)], k=.02)
    a.tube([(0, 1.0, .08, .12, .1), (.16, .55, .08, .09, .08), (.18, .05, .08, .07, .07), (.32, .02, .08, .05, .06)], k=.04); a.tube([(0, 1.0, -.08, .12, .1), (-.14, .55, -.08, .09, .08), (-.32, .10, -.08, .07, .07)], k=.04)
    a.tube([(.02, 1.45, .2, .07, .07), (.2, 1.2, .24, .06, .06), (.42, 1.32, .2, .055, .055)], k=.03); a.tube([(-.1, 1.05, .26, .03, .03), (.75, 1.62, .22, .02, .02)], k=.01)
    z = a.lo[2] + a.dx * np.arange(a.n[2]); h = np.where(a.f < 0, z, -9).max(2); man = np.where(h > -9, .5 + .5 * (h - h[h > -9].min()) / np.ptp(h[h > -9]), 0)
    return rider, man


def panels(m):
    """Bronze reliefs let into the four faces: cavalry and infantry, taller figures in front."""
    rider, man = stamps(); g = np.random.default_rng(8)
    def paste(H, S, x, height, depth, flip, lean):
        k = H.shape[1] * height / S.shape[1]; w = int(S.shape[0] * k); u, v = np.meshgrid(np.arange(w), np.arange(int(H.shape[1] * height)), indexing='ij')
        i = ((w - 1 - u if flip else u) / k + (v * lean / k)).astype(int); j = (v / k).astype(int); ok = (i >= 0) & (i < S.shape[0]) & (j < S.shape[1]); val = np.where(ok, S[np.clip(i, 0, S.shape[0] - 1), np.clip(j, 0, S.shape[1] - 1)], 0) * depth
        X = u + int(x * H.shape[0]) - w // 2; Y = v + 2; ok = (X >= 0) & (X < H.shape[0]) & (Y < H.shape[1]); np.maximum.at(H, (X[ok], Y[ok]), val[ok])
    for face, half, count in ((0, 1.98, 3400), (1, .92, 1500), (2, 1.98, 3400), (3, .92, 1500)):
        y0, y1 = .98, 1.94; ny = 58; nx = int(ny * 2 * half / (y1 - y0)); H = np.zeros((nx, ny))
        for r, (n, tall, deep) in enumerate(((int(9 * half), .74, .50), (int(5 * half), .80, .72), (int(2.6 * half), .88, 1.0))):
            for i in range(n):
                x = (i + .5 + g.uniform(-.25, .25)) / n; horse = (g.random() < (.25, .45, .75)[r]); paste(H, rider if horse else man, x, tall * g.uniform(.88, 1.0) * (.86 if horse else 1), deep, g.random() < (.3 if x < .5 else .7), g.uniform(-.08, .08))
        for _ in range(int(7 * half)):   # lances, colours and muskets over the heads
            x = g.uniform(0, nx); d = g.uniform(-.5, .5); j = np.arange(int(ny * .55), ny - 3); i = np.clip((x + d * (j - ny * .5)).astype(int), 0, nx - 2); H[i, j] = np.maximum(H[i, j], .38); H[i + 1, j] = np.maximum(H[i + 1, j], .38)
        H[:, :3] = np.maximum(H[:, :3], .5); B = H.copy()
        for _ in range(1): B[1:-1, 1:-1] = (B[1:-1, 1:-1] * 4 + B[:-2, 1:-1] + B[2:, 1:-1] + B[1:-1, :-2] + B[1:-1, 2:]) / 8
        u = np.linspace(-half, half, nx); v = np.linspace(y0, y1, ny); U, V = np.meshgrid(u, v, indexing='ij'); D = B * .085
        gx, gy = np.gradient(D, u, v); wide = B.copy()
        for _ in range(12): wide[1:-1, 1:-1] = (wide[:-2, 1:-1] + wide[2:, 1:-1] + wide[1:-1, :-2] + wide[1:-1, 2:]) / 4
        shade = np.clip(.62 + (B - wide) * 1.5, .16, 1) * (.72 + .28 * np.linspace(0, 1, ny))[None]
        i, j = np.meshgrid(np.arange(nx - 1), np.arange(ny - 1), indexing='ij'); k = (i * ny + j).ravel(); P = np.c_[U.ravel(), V.ravel(), D.ravel()]; p, t = simplify(P, np.c_[k, k + ny, k + ny + 1, k + 1], count)
        iu = np.clip(np.rint((p[:, 0] + half) / (2 * half) * (nx - 1)).astype(int), 0, nx - 1); iv = np.clip(np.rint((p[:, 1] - y0) / (y1 - y0) * (ny - 1)).astype(int), 0, ny - 1)
        n = np.c_[-gx[iu, iv], -gy[iu, iv], np.ones(len(p))]; n /= np.linalg.norm(n, axis=1, keepdims=True); s = shade[iu, iv]
        turn = lambda q: {0: np.c_[q[:, 0], q[:, 1], q[:, 2]], 2: np.c_[-q[:, 0], q[:, 1], -q[:, 2]], 1: np.c_[q[:, 2], q[:, 1], -q[:, 0]], 3: np.c_[-q[:, 2], q[:, 1], q[:, 0]]}[face]
        off = {0: (0, 0, 1.140), 2: (0, 0, -1.140), 1: (2.230, 0, 0), 3: (-2.230, 0, 0)}[face]; grn = np.clip(noise(turn(p) * 1., 5, 20 + face) * 1.4 - .55, 0, .5)[:, None]
        m.add(turn(p) + off, turn(n), (np.array([.40, .43, .44]) * (1 - grn) + np.array([.30, .52, .45]) * grn) * s[:, None], t)
        ring = [(-half, y0), (half, y0), (half, y1), (-half, y1)]   # moulded frame
        for (a0, b0), (a1, b1) in zip(ring, ring[1:] + ring[:1]):
            e = unit((a1 - a0, b1 - b0)); w = np.array([-e[1], e[0]]); prof = [(-.055, .0), (-.045, .075), (.0, .088), (.035, .055), (.045, .0)]; q, n2 = [], []
            for end, (cx, cy) in ((-1, (a0, b0)), (1, (a1, b1))):
                for o, h in prof: c0 = np.array([cx, cy]) + w * o + e * -end * o; q.append((*c0, h)); n2.append(unit((*(w * (o * 9)), .5 + h * 4)))
            np_ = len(prof); tt = [(i, i + 1, i + np_ + 1) for i in range(np_ - 1)] + [(i, i + np_ + 1, i + np_) for i in range(np_ - 1)]; m.add(turn(np.array(q)) + off, turn(np.array(n2)), (.34, .40, .39), tt)


# ---- granite ----
def plinth():
    m = Mesh()
    # half length, half width, height, shade: from the pavement up. The foot keeps the plinth's old 5.8 x 3
    rows = [(2.90, 1.50, 0, .74), (2.90, 1.50, .25, .96), (2.87, 1.47, .28, 1.0), (2.70, 1.38, .28, .70), (2.70, 1.38, .50, .92), (2.67, 1.35, .53, 1.0), (2.56, 1.30, .53, .72), (2.56, 1.30, .62, .9), (2.53, 1.33 - .06, .67, .96), (2.42, 1.23, .71, .80), (2.33, 1.17, .78, .80), (2.28, 1.13, .85, .92),
            (2.22, 1.13, .87, .82), (2.22, 1.13, 2.02, .94), (2.27, 1.18, 2.05, .80), (2.30, 1.21, 2.10, .74), (2.40, 1.31, 2.14, .62), (2.40, 1.31, RY + .05, .62), (2.38, 1.29, RY + .10, .92), (2.24, 1.15, RY + .145, .84), (2.16, 1.07, RY + .20, .92), (2.14, 1.05, RY + .235, 1.0), (2.12, 1.02, RY + .24, .86)]
    for (x0, z0, y0, s0), (x1, z1, y1, s1) in zip(rows, rows[1:]):
        for sx, sz, long in ((0, 1, True), (0, -1, True), (1, 0, False), (-1, 0, False)):
            count = 12 if long else 6; e = np.linspace(-1, 1, count + 1); q, n = [], []
            run = (z1 - z0) if long else (x1 - x0); nn = unit((sx * (y1 - y0), -run, sz * (y1 - y0))) if abs(run) + abs(y1 - y0) > 1e-9 else (0, 1, 0)
            for x, z, y in ((x0, z0, y0), (x1, z1, y1)): q += [(v * x, y, sz * z) if long else (sx * x, y, v * z) for v in e]
            q = np.array(q); s = np.r_[np.full(count + 1, s0), np.full(count + 1, s1)]; k = np.arange(count); w = count + 1
            m.add(q, np.tile(nn, (len(q), 1)), granite(q, np.tile(nn, (len(q), 1)), s), np.vstack([np.c_[k, k + 1, k + w + 1], np.c_[k, k + w + 1, k + w]]))
    # the low mound of weathered bronze and lead under the hooves
    X, Z, y0 = 2.12, 1.02, RY + .24; u, v = np.meshgrid(np.linspace(-1, 1, 41), np.linspace(-1, 1, 21), indexing='ij'); x, z = u * X, v * Z; edge = np.minimum((1 - np.abs(u)) * X, (1 - np.abs(v)) * Z)
    y = y0 + (TOP - y0) * np.clip(edge / .22, 0, 1) ** .6; gx, gz = np.gradient(y, np.linspace(-X, X, 41), np.linspace(-Z, Z, 21)); n = np.stack([-gx, np.ones_like(y), -gz], 2); n /= np.linalg.norm(n, axis=2, keepdims=True); p = np.stack([x, y, z], 2).reshape(-1, 3)
    feet = np.array([(-1.28, .25), (-2.06, -.355), (1.61, .30), (1.93, -.36)]) * K; d = np.min([np.hypot(p[:, 0] - a, (p[:, 2] - b) * 1.2) for a, b in feet], 0); under = np.exp(-(p[:, 0] / 1.7) ** 4 - (p[:, 2] / .62) ** 4)
    shade = (1 - .50 * np.exp(-(d / .20) ** 2)) * (1 - .34 * under); a = noise(p, 3.2, 31)[:, None]; tint = np.array([.74, .75, .68]) * a + np.array([.52, .60, .53]) * (1 - a)
    i, j = np.meshgrid(np.arange(40), np.arange(20), indexing='ij'); k = (i * 21 + j).ravel(); m.add(p, n.reshape(-1, 3), tint * shade[:, None], np.vstack([np.c_[k, k + 21, k + 22], np.c_[k, k + 22, k + 1]]))
    return m


def granite(p, n, shade):
    """Pale granite, darker where rain sits and runs, a little green on ledges."""
    a = noise(p * [1, .35, 1], 2.6, 40)[:, None]; up = np.clip(n[:, 1], 0, 1)[:, None]; run = np.clip(noise(p * [1, .12, 1], 7, 41) * 1.3 - .35, 0, 1)[:, None] * np.clip((p[:, 1] - 1.5) / .5, 0, 1)[:, None]
    c = np.array([1.0, .965, .895]) * (.86 + .14 * a); c = c * (1 - .26 * run) * (1 - .20 * up); c = c * (1 - .25 * up * a) + np.array([.55, .66, .50]) * .25 * up * a
    return c * np.asarray(shade)[:, None]


# ---- the cone ----
def cone():
    """The city's own joke: an orange road cone with one white band, its black foot worn as a hat brim, tilted as someone left it."""
    m = Mesh(); base, A, R = statue.CONE, statue.CONE_AXES, statue.cone_radius; S = 20; an = np.arange(S) * 2 * np.pi / S; H = 1.545
    orange, white, black = np.array([.86, .115, .030]), np.array([.88, .89, .90]), np.array([.030, .031, .034])
    put = lambda p, n, c, t: m.add(world(np.asarray(p) @ A.T + base), np.asarray(n) @ A.T, c, t)
    rows = [(.085, orange), (.34, orange), (.54, orange), (.54, white), (.85, white), (1.14, white), (1.14, orange), (1.36, orange), (H - .035, orange)]
    for (y0, c0), (y1, c1) in zip(rows, rows[1:]):
        if y0 == y1: continue
        c = c0 if (c0 == c1).all() else c1; q = np.vstack([np.c_[R(y) * np.cos(an), np.full(S, y), R(y) * np.sin(an)] for y in (y0, y1)]); n = np.vstack([np.c_[np.cos(an), np.full(S, .135), np.sin(an)]] * 2); n /= np.linalg.norm(n, axis=1, keepdims=True)
        k = np.arange(S); l = (k + 1) % S; dirt = .84 + .16 * np.clip((q[:, 1] - .05) / .4, 0, 1); put(q, n, np.array(c)[None] * dirt[:, None], np.vstack([np.c_[k, k + S, l + S], np.c_[k, l + S, l]]))
    q = np.vstack([np.c_[r * np.cos(an), np.full(S, y), r * np.sin(an)] for r, y in ((R(H - .035), H - .035), (.070, H - .03), (.070, H), (.045, H + .005))]); n = np.vstack([np.c_[np.cos(an) * a, np.full(S, b), np.sin(an) * a] for a, b in ((.7, -.7), (1, 0), (.7, .7), (0, 1))]); k = np.arange(S); l = (k + 1) % S
    put(q, n, orange, np.vstack([np.vstack([np.c_[k + i * S, k + i * S + S, l + i * S + S], np.c_[k + i * S, l + i * S + S, l + i * S]]) for i in range(3)] + [np.c_[np.full(S - 2, 3 * S), 3 * S + np.arange(1, S - 1), 3 * S + np.arange(2, S)]]))
    # the foot: a square with its corners cut, thick rubber edge, a collar round the cone
    f, g = .505, .275; octagon = np.array([(f, g), (g, f), (-g, f), (-f, g), (-f, -g), (-g, -f), (g, -f), (f, -g)])
    levels = [(.98, -.035), (1.0, -.02), (1.0, .035), (.965, .058), (.64, .070), (.575, .11), (.53, .115)]
    for (s0, y0), (s1, y1) in zip(levels, levels[1:]):
        for i in range(8):
            a, b = octagon[i], octagon[(i + 1) % 8]; o = unit(a + b); p = [(a[0] * s0, y0, a[1] * s0), (b[0] * s0, y0, b[1] * s0), (b[0] * s1, y1, b[1] * s1), (a[0] * s1, y1, a[1] * s1)]; n = unit((o[0] * (y1 - y0), .54 * (s0 - s1) + 1e-4, o[1] * (y1 - y0)))
            put(p, [n] * 4, black * (1.25 if n[1] > .7 else 1), [(0, 1, 2), (0, 2, 3)])
    p = np.r_[[(0, -.035, 0)], np.c_[octagon[:, 0] * .98, np.full(8, -.035), octagon[:, 1] * .98]]; put(p, [(0, -1, 0)] * 9, black * .6, [(0, i + 1, (i + 1) % 8 + 1) for i in range(8)])
    return m


if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    b = bronze().object('WellingtonBronze', (.345, .362, .392), .37, 1.0); g = plinth().object('WellingtonStone', (.72, .675, .59), .86, 0.0); c = cone().object('WellingtonCone', (1, 1, 1), .46, 0.0)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_yup=True, export_normals=True, export_tangents=False, export_materials='EXPORT', export_vertex_color='ACTIVE', export_animations=False, export_apply=False)
    print('RAW %.0f KB' % (os.path.getsize(OUT) / 1024))
