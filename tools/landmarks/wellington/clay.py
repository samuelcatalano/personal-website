"""A small sculpting kit for organic shapes: volumes blended softly on a distance grid, meshed with the OpenVDB that ships with Blender.

Every shape is a signed distance (negative inside). Two shapes join by the smaller of their distances; `k` is the width of the soft seam between them:
wide between the muscles of one body, near zero where a boot meets a saddle cloth. One width everywhere gives melted wax.
"""
import numpy as np


def both(a, b, k):
    """Where two shapes overlap, with a rounded edge."""
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.maximum(a, b) + h * h * k * .25


def unit(v):
    v = np.asarray(v, float)
    return v / (np.linalg.norm(v) + 1e-12)


def spline(nodes, steps):
    """Catmull-Rom through every node; columns beyond x, y, z (radii...) follow the same curve."""
    n = np.asarray(nodes, float)
    n = np.vstack([2 * n[0] - n[1], n, 2 * n[-1] - n[-2]])
    out = []
    for p0, p1, p2, p3 in zip(n, n[1:], n[2:], n[3:]):
        for t in np.linspace(0, 1, steps, endpoint=False):
            out.append(.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t ** 2 + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    return np.array(out + [n[-2]])


def polygon(x, y, pts):
    """Signed distance to a closed outline in the plane."""
    p = np.asarray(pts, float); d = np.full(np.broadcast(x, y).shape, 1e9); inside = np.zeros(d.shape, bool)
    for a, b in zip(p, np.roll(p, -1, 0)):
        e = b - a; wx, wy = x - a[0], y - a[1]; t = np.clip((wx * e[0] + wy * e[1]) / (e @ e + 1e-12), 0, 1)
        d = np.minimum(d, (wx - e[0] * t) ** 2 + (wy - e[1] * t) ** 2)
        inside ^= ((a[1] > y) != (b[1] > y)) & (x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1] + 1e-12) + a[0])
    return np.where(inside, -1, 1) * np.sqrt(d)


def along(x, y, pts):
    """Distance to an open line in the plane, and how far along it the nearest point lies."""
    p = np.asarray(pts, float); best = np.full(np.broadcast(x, y).shape, 1e9); s = np.zeros_like(best); L = 0
    for a, b in zip(p, p[1:]):
        e = b - a; n = np.hypot(*e); wx, wy = x - a[0], y - a[1]; t = np.clip((wx * e[0] + wy * e[1]) / (n * n), 0, 1)
        d = np.hypot(wx - e[0] * t, wy - e[1] * t); s = np.where(d < best, L + t * n, s); best = np.minimum(best, d); L += n
    return best, s


class Frame:
    """Local axes: a head modelled straight and then turned, for example."""
    def __init__(self, origin=(0, 0, 0), axes=np.eye(3)):
        self.o, self.a = np.asarray(origin, float), np.asarray(axes, float)   # rows of `axes` = local x, y, z in the world

    def pt(self, p):
        return self.o + np.asarray(p, float) @ self.a

    def vec(self, v):
        return np.asarray(v, float) @ self.a


WORLD = Frame()


class Clay:
    def __init__(self, lo, hi, dx, far=.4):
        self.lo, self.dx, self.far = np.asarray(lo, float), dx, far
        self.n = np.ceil((np.asarray(hi) - self.lo) / dx).astype(int) + 1
        self.f = np.full(self.n, far, np.float32)

    def like(self):
        c = object.__new__(Clay); c.lo, c.dx, c.far, c.n = self.lo, self.dx, self.far, self.n
        c.f = np.full(self.n, self.far, np.float32)
        return c

    def box(self, lo, hi):
        a = np.clip(np.floor((np.asarray(lo) - self.lo) / self.dx).astype(int), 0, self.n - 1)
        b = np.clip(np.ceil((np.asarray(hi) - self.lo) / self.dx).astype(int) + 1, a + 1, self.n)
        ax = [(self.lo[i] + self.dx * np.arange(a[i], b[i])).astype(np.float32) for i in range(3)]
        return tuple(slice(p, q) for p, q in zip(a, b)), ax[0][:, None, None], ax[1][None, :, None], ax[2][None, None, :]

    def put(self, sl, d, k=0., cut=False):
        g = self.f[sl]
        if cut: d = -d
        m = np.maximum(g, d) if cut else np.minimum(g, d)
        if k > 0:
            h = np.maximum(k - np.abs(g - d), 0) / k
            m = m + (h * h * k * .25 if cut else -h * h * k * .25)
        self.f[sl] = m

    # ---- shapes ----
    def blob(self, c, r, k=.1, axes=None, frame=WORLD, cut=False):
        """Ellipsoid; `axes` = its own x, y, z directions in the frame."""
        A = np.eye(3) if axes is None else np.array([unit(a) for a in axes])
        A = np.array([frame.vec(a) for a in A]); c = frame.pt(c); r = np.asarray(r, float)
        ext = np.sqrt(((A * r[:, None]) ** 2).sum(0)) + k + 3 * self.dx
        sl, X, Y, Z = self.box(c - ext, c + ext); X, Y, Z = X - c[0], Y - c[1], Z - c[2]
        q = [A[i, 0] * X + A[i, 1] * Y + A[i, 2] * Z for i in range(3)]
        k0 = np.sqrt(sum((q[i] / r[i]) ** 2 for i in range(3))); k1 = np.sqrt(sum((q[i] / r[i] ** 2) ** 2 for i in range(3)))
        k0 = np.maximum(k0, 1e-3); self.put(sl, k0 * (k0 - 1) / np.maximum(k1, 1e-3 / r.min()), k, cut)

    def tube(self, nodes, k=.06, side=(0, 0, 1), steps=6, frame=WORLD, cut=False, cap=1., crease=0., seed=0):
        """Swept ellipse. A node is x, y, z, radius across the bend, radius along `side` [, egg]; egg < 0 thins the side away from the belly of the curve.
        crease = depth of the wrinkles of a sleeve or a boot, as a share of the radius."""
        N = np.array([list(n) + [0] * (6 - len(n)) for n in nodes], float); N[:, :3] = frame.pt(N[:, :3]); side = frame.vec(side)
        Q = spline(N, steps)
        if crease:
            j = np.arange(len(Q)); g = np.random.default_rng(seed); Q[:, 3:5] *= (1 + crease * (np.sin(j * g.uniform(1.6, 2.2) + g.uniform(0, 6)) * .6 + g.uniform(-1, 1, len(Q)) * .6))[:, None]
        Q[:, 3:5] = np.maximum(Q[:, 3:5], self.dx * .6)
        pad = Q[:, 3:5].max() * (1 + np.abs(Q[:, 5]).max()) + k + 3 * self.dx
        sl, *_ = self.box(Q[:, :3].min(0) - pad, Q[:, :3].max(0) + pad)
        D = np.full([s.stop - s.start for s in sl], self.far, np.float32)
        for a, b in zip(Q[:-1], Q[1:]):
            L = np.linalg.norm(b[:3] - a[:3])
            if L < 1e-6: continue
            t = (b[:3] - a[:3]) / L; s = unit(side - t * (side @ t)); u = np.cross(s, t)
            m = max(a[3], a[4], b[3], b[4]) * (1 + max(abs(a[5]), abs(b[5]))) + k + 3 * self.dx
            s2, X, Y, Z = self.box(np.minimum(a[:3], b[:3]) - m, np.maximum(a[:3], b[:3]) + m)
            X, Y, Z = X - np.float32(a[0]), Y - np.float32(a[1]), Z - np.float32(a[2])
            w = t[0] * X + t[1] * Y + t[2] * Z; h = np.clip(w / L, 0, 1); over = w - h * L
            pu = u[0] * X + u[1] * Y + u[2] * Z; pv = s[0] * X + s[1] * Y + s[2] * Z
            ra = a[3] + (b[3] - a[3]) * h; rb = a[4] + (b[4] - a[4]) * h; e = a[5] + (b[5] - a[5]) * h
            rb = rb * (1 + e * np.clip(pu / ra, -1, 1)); rc = np.minimum(ra, rb) * cap
            k0 = np.maximum(np.sqrt((pu / ra) ** 2 + (pv / rb) ** 2 + (over / rc) ** 2), 1e-3)
            k1 = np.sqrt((pu / ra ** 2) ** 2 + (pv / rb ** 2) ** 2 + (over / rc ** 2) ** 2)
            d = k0 * (k0 - 1) / np.maximum(k1, 1e-3 / np.minimum(rc, ra))
            o = tuple(slice(p.start - q.start, p.stop - q.start) for p, q in zip(s2, sl)); np.minimum(D[o], d, out=D[o])
        self.put(sl, D, k, cut)

    def strap(self, base, point, normal, half, thick, lo, hi, k=.0, bead=0.):
        """A flat band laid on the surface of `base` (an array of distances): where a plane cuts it, inside the box lo..hi."""
        sl, X, Y, Z = self.box(lo, hi); n = unit(normal)
        off = np.abs(n[0] * (X - point[0]) + n[1] * (Y - point[1]) + n[2] * (Z - point[2]))
        t = thick + bead * (off > half * .62)   # raised edges
        self.put(sl, both(base[sl] - t, off - half, .022), k)

    def smooth(self, times=1):
        """Softens the whole volume: takes the facets out of swept shapes."""
        for _ in range(times):
            for ax in range(3):
                f = np.moveaxis(self.f, ax, 0); g = f.copy(); g[1:-1] = (f[:-2] + 2 * f[1:-1] + f[2:]) * .25; self.f = np.moveaxis(g, 0, ax)
        self.f = np.ascontiguousarray(self.f)

    def reach(self, b, zz):
        """Outermost point of a body along the side axis, between samples; -9 where there is none."""
        out = np.full(b.shape[:2], -9., np.float32); z = zz[0, 0]; order = range(b.shape[2]) if z[-1] > z[0] else range(b.shape[2] - 1, -1, -1); last = None
        for i in order:
            if last is not None:
                a, c = b[:, :, last], b[:, :, i]; m = (a < 0) & (c >= 0); out = np.where(m, z[last] + self.dx * a / np.where(m, a - c, 1), out)
            last = i
        return out

    def drape(self, base, side, pts, thick, flare=None, lace=0., lace_w=.10, k=.0, fold=None):
        """Cloth over a body, cut to the outline `pts` seen from the side: it lies on `base` down to the widest point and hangs free below it.
        flare(x, y) = how far the hanging part stands away; lace = height of the embroidered border; fold(x, y) = ripples."""
        q = np.asarray(pts, float); m = .12
        sl, X, Y, Z = self.box((q[:, 0].min() - m, q[:, 1].min() - m, 0 if side > 0 else -9), (q[:, 0].max() + m, q[:, 1].max() + m, 9 if side > 0 else 0))
        b = base[sl]; x2, y2 = X[:, :, 0], Y[:, :, 0]; P = polygon(x2, y2, q); zz = Z * side
        surf = self.reach(b, zz); hang = np.maximum.accumulate(np.where(P < .06, surf, -9)[:, ::-1], 1)[:, ::-1]; hang = np.maximum(hang, .02)
        w = max(int(.12 / self.dx), 1); pad = np.pad(hang, ((w, w), (0, 0)), 'edge'); cs = np.cumsum(np.vstack([np.zeros((1, pad.shape[1])), pad]), 0); hang = (cs[2 * w + 1:] - cs[:-2 * w - 1]) / (2 * w + 1)
        for _ in range(3): hang[:, 1:-1] = (hang[:, :-2] + 2 * hang[:, 1:-1] + hang[:, 2:]) * .25
        H = np.maximum(hang, np.where(surf > 0, surf, 0)) + (flare(x2, y2) if flare else 0) + (fold(x2, y2) if fold else 0)
        T = np.full_like(P, thick)
        if lace:   # a raised band with small lozenges, inside a cord
            a = -P; T = T + np.where((a > 0) & (a < lace_w), lace * np.where((a < .02) | (a > lace_w - .02), 1.2, .5 + .5 * np.cos((x2 + y2) * 40) * np.cos((x2 - y2) * 40)), 0)
        H, T, P = (v[:, :, None].astype(np.float32) for v in (H, T, P))
        self.put(sl, both(np.minimum(b - T, both(zz - H - T, H - .045 - zz, .02)), P, .025) * .9, k)

    # ---- surface ----
    def mesh(self):
        import openvdb
        g = openvdb.FloatGrid(self.far); g.copyFromArray(self.f); g.transform = openvdb.createLinearTransform(self.dx)
        p, q = g.convertToQuads()
        return p + self.lo, q

    def at(self, P):
        """Distance at any points, between the grid's samples."""
        g = np.clip((np.asarray(P) - self.lo) / self.dx, 0, self.n - 1.001); i = g.astype(int); w = g - i; out = 0
        for c in np.ndindex(2, 2, 2):
            out = out + np.prod(np.where(c, w, 1 - w), 1) * self.f[i[:, 0] + c[0], i[:, 1] + c[1], i[:, 2] + c[2]]
        return out

    def normal(self, P, h=None):
        h = h or self.dx; e = np.eye(3) * h
        n = np.stack([self.at(P + e[i]) - self.at(P - e[i]) for i in range(3)], 1)
        return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-9)
