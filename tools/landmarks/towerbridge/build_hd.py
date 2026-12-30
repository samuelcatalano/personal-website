"""Tower Bridge, desktop model: silhouette and main steps only, dressed with the walls carved in faces.py.
Run: blender -b --python tools/landmarks/towerbridge/build_hd.py    -> assets/models/source/towerbridge/towerbridge.hd.raw.glb
(phones keep towerbridge.lod0.glb from build_towerbridge.py)

Real metres, road at 0: x across the carriageway, y up, z along the bridge from mid-river. K and ROAD turn them into the site's frame. Two things
are not as in London: the side spans are 23 m instead of 82, because the site's river is narrow, and the piers are shorter, because they stand on
the quays."""
import bpy, json, math, os, struct, sys, time
import numpy as np
from mathutils import Vector, geometry

HERE = os.path.dirname(os.path.abspath(__file__)); sys.dont_write_bytecode = True; sys.path.insert(0, HERE)
import faces as F
from build_towerbridge import england_layers, jack_layers, FB, FR
from relief import atlas_material, hw, save_map

OUT = os.path.abspath(os.path.join(HERE, '..', '..', '..', 'assets', 'models', 'source', 'towerbridge')); TEX = os.path.join(OUT, 'tex'); os.makedirs(TEX, exist_ok=True)
K, ROAD = .40, 5.2
TZ, TX, TS, RT = 36.5, 9.15, 5.35, 2.2     # tower centre; turret axes across and along; turret radius to its corners
WX, WZ = 10.0, 6.2                          # wall planes, from the tower's centre
CO = F.CORNICE + .1
GATE, GX, GZ = 68.0, 12.0, 4.5              # shore gateway: centre, half width, half depth
ROOF = [(42.2, 7.1, 4.2), (57.5, 1.75, 1.05)]
CHAIN = 8.35


class Model:
    def __init__(s): s.v, s.f, s.uv, s.n, s.m = [], [], [], [], []

    def put(s, pts, uv, to, normals=None, mat=0):
        """pts [(x, y, z)]; uv: a swatch name or atlas coordinates; `to`: the way the piece looks, which settles the winding."""
        uv = [(x * F.PX / F.W, y * F.PX / F.H) for x, y in [F.swatch_at(uv)] * len(pts)] if isinstance(uv, str) else list(uv)
        n = np.zeros(3)
        for a, b, c in zip(pts, pts[1:], pts[2:]): n = n + np.cross(np.subtract(b, pts[0]), np.subtract(c, pts[0]))
        pts = list(pts); normals = list(normals) if normals else None
        if n @ np.array(to, float) < 0: pts, uv, n = pts[::-1], uv[::-1], -n; normals = normals[::-1] if normals else None
        l = np.linalg.norm(n)
        if l < 1e-9: return
        i = len(s.v); s.v += [(K * x, -K * z, K * y + ROAD) for x, y, z in pts]; s.f.append(list(range(i, i + len(pts)))); s.uv.append(uv); s.m.append(mat)
        s.n.append([(a, -c, b) for a, b, c in (normals or [n / l] * len(pts))])

    def box(s, x0, x1, y0, y1, z0, z1, ink, skip='', side=None):
        """Swatch box; `side` = {'+x': other ink}."""
        for k, to, p in (('+x', (1, 0, 0), [(x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)]), ('-x', (-1, 0, 0), [(x0, y0, z0), (x0, y1, z0), (x0, y1, z1), (x0, y0, z1)]),
                         ('+y', (0, 1, 0), [(x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1)]), ('-y', (0, -1, 0), [(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)]),
                         ('+z', (0, 0, 1), [(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]), ('-z', (0, 0, -1), [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0)])):
            if k not in skip: s.put(p, (side or {}).get(k, ink), to)

    def rod(s, a, b, w, ink, h=None, ends=False):
        """Square bar between two points, w wide and h deep."""
        a, b = np.array(a, float), np.array(b, float); t = (b - a) / np.linalg.norm(b - a); u = np.cross(t, (0, 1, 0)); u = u / np.linalg.norm(u) if np.linalg.norm(u) > .05 else np.array((1., 0, 0)); v = np.cross(u, t); h = h or w
        c = [u * w / 2 + v * h / 2, -u * w / 2 + v * h / 2, -u * w / 2 - v * h / 2, u * w / 2 - v * h / 2]
        for i in range(4): p, q = c[i], c[(i + 1) % 4]; s.put([a + p, a + q, b + q, b + p], ink, p + q)
        if ends: s.put([a + q for q in c], ink, -t); s.put([b + q for q in c], ink, t)

    def drum(s, x, z, y0, y1, r0, r1, ink=None, sheet=None, smooth=False, n=8, cap=False):
        """n-sided shaft; with a sheet its sides are taken in turn from the unrolled strip."""
        half = math.pi / n
        for i in range(n):
            a, b = 2 * math.pi * i / n - half, 2 * math.pi * (i + 1) / n - half; p = lambda t, r, y: (x + r * math.cos(t), y, z + r * math.sin(t)); m = (math.cos((a + b) / 2), 0, math.sin((a + b) / 2))
            uv = ink if ink else [F.spot(sheet, 1.7 * (i % 2) + e, y) for e, y in ((.03, y0), (1.67, y0), (1.67, y1), (.03, y1))]
            s.put([p(b, r0, y0), p(a, r0, y0), p(a, r1, y1), p(b, r1, y1)], uv, (m[0], .01 + (r0 - r1), m[2]), [(math.cos(t), 0, math.sin(t)) for t in (b, a, a, b)] if smooth else None)
        if cap: s.put([(x + r1 * math.cos(2 * math.pi * i / n - half), y1, z + r1 * math.sin(2 * math.pi * i / n - half)) for i in range(n)], ink or 'dress', (0, 1, 0))


class Side:
    """One wall seen from outside: u to the right, y up, d out from the centre of its building."""
    def __init__(s, m, centre, n, sheet): s.m, s.c, s.n, s.sheet = m, centre, n, sheet; s.u = (n[1], -n[0])     # n = (x, z)

    def at(s, u, y, d): return (s.c[0] + s.n[0] * d + s.u[0] * u, y, s.c[1] + s.n[1] * d + s.u[1] * u)

    def put(s, pts, ink=None, to=(0, 0, 1), at=None):
        """pts [(u, y, d)]; no ink = the wall's own place on its sheet (`at` overrides it)."""
        s.m.put([s.at(*p) for p in pts], ink or [F.spot(s.sheet, *(at[i] if at else p[:2])) for i, p in enumerate(pts)], (s.n[0] * to[2] + s.u[0] * to[0], to[1], s.n[1] * to[2] + s.u[1] * to[0]))

    def rect(s, u0, u1, y0, y1, d, d1=None, ink=None): e = d if d1 is None else d1; s.put([(u0, y0, d), (u1, y0, d), (u1, y1, e), (u0, y1, e)], ink)

    def ledge(s, u0, u1, y, d0, d1, ink, up=True): s.put([(u0, y, d0), (u1, y, d0), (u1, y, d1), (u0, y, d1)], ink, (0, 1 if up else -1, 0))

    def poly(s, outline, d):
        for t in geometry.tessellate_polygon([[Vector((*p, 0)) for p in outline]]): s.put([(*outline[i], d) for i in t])

    def block(s, u0, u1, y0, y1, d0, d1, ink, front=True, bottom=True):
        """Box standing out of the wall: its face from the sheet, the rest a swatch."""
        s.rect(u0, u1, y0, y1, d1, ink=None if front else ink); s.ledge(u0, u1, y1, d1, d0, ink)
        if bottom: s.ledge(u0, u1, y0, d1, d0, 'shade', False)
        for u, q in ((u0, -1), (u1, 1)): s.put([(u, y0, d0), (u, y0, d1), (u, y1, d1), (u, y1, d0)], ink, (q, 0, 0))


def gable(w, hw_, shoulder, apex, d, back):
    """Stone gable, its slate roof running back into the main one; back(y) = distance of that roof from the centre."""
    w.poly([(-hw_, CO), (hw_, CO), (hw_, shoulder), (0, apex), (-hw_, shoulder)], d)
    for q in (-1, 1):
        w.put([(q * hw_, CO, d), (q * hw_, CO, back(CO)), (q * hw_, shoulder, back(shoulder)), (q * hw_, shoulder, d)], 'dress', (q, 0, 0))
        w.put([(q * hw_, shoulder, d - .3), (q * hw_, shoulder, back(shoulder)), (0, apex, back(apex) - .3), (0, apex, d - .3)], 'slate', (q, 1, 0))
        w.put([(q * hw_, shoulder, d - .3), (q * hw_, shoulder, d + .25), (0, apex + .15, d + .25), (0, apex + .15, d - .3)], 'dress', (q, 1, 0))      # coping
        w.block(min(q * hw_ - .36, q * hw_ + .36), max(q * hw_ - .36, q * hw_ + .36), CO, shoulder + 1.1, d - .5, d + .28, 'dress', front=False)
    x, y, z = w.at(0, apex, d - .1); w.m.rod((x, y, z), (x, y + 1.5, z), .26, 'dress'); a, b = w.at(-.42, apex + .95, d - .1), w.at(.42, apex + .95, d - .1); w.m.rod(a, b, .24, 'dress', ends=True)


def tower(m, z0):
    roofx = lambda y: float(np.interp(y, [r[0] for r in ROOF], [r[1] for r in ROOF])); roofz = lambda y: float(np.interp(y, [r[0] for r in ROOF], [r[2] for r in ROOF]))
    arch = F.portal(5.2, 3.2, 7.9, n=14)
    for n in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        river = n[0] != 0; w = Side(m, (0, z0), n, 'river' if river else 'road'); D = WX if river else WZ; e = 4.4 if river else 8.2
        if river: w.rect(-e, e, -.3, 31, D)
        else: w.poly([(-e, -.3), *arch[0:1], *arch[-1:1:-1], *arch[1:2], (e, -.3), (e, 31), (-e, 31)], D)
        w.rect(-e, e, 31, CO - .85, D + .45); w.ledge(-e, e, 31, D + .45, D, 'shade', False)
        for y0, y1, d in ((CO - .85, CO - .45, .75), (CO - .45, CO, 1.05)): w.rect(-e, e, y0, y1, D + d); w.ledge(-e, e, y0, D + d, D + .4, 'shade', False)
        w.ledge(-e, e, CO, D + 1.05, D + .1, 'dress')
        for y in F.STRINGS:                                                  # strings: a slanted lip catches the light and the shade
            d = D + (.45 if y > 31.2 else 0); w.rect(-e, e, y - .32, y, d, d + .26); w.rect(-e, e, y, y + .22, d + .26, d)
        g = 2.55 if river else 3.4
        for q in (-1, 1):                                                    # battlements between gable and turrets
            a, b = sorted((q * g, q * e)); w.rect(a, b, CO, 43.7, D + .6); w.ledge(a, b, 43.7, D + .6, D + .1, 'dress'); w.put([(a, CO, D + .1), (b, CO, D + .1), (b, 43.7, D + .1), (a, 43.7, D + .1)], 'dress', (0, 0, -1))
            lo, hi = (2.6, 5.4) if river else (3.5, 9.2); k = round((hi - lo) / 1.35); p = (hi - lo) / k
            for i in range(k):
                c = lo + (i + .5) * p
                if c + p * .3 < e: u0, u1 = sorted((q * (c - p * .3), q * (c + p * .3))); w.block(u0, u1, 43.7, 44.55, D + .1, D + .62, 'dress', front=False, bottom=False)
        if river: gable(w, 2.55, 46.9, 52.0, D + .7, roofx)
        else: gable(w, 3.4, 47.2, 52.4, D + .7, roofz)
        if river: w.block(-1.75, 1.75, 35.2, 37.05, D + .45, D + 1.75, 'dress'); w.put([(-1.6, 33.7, D + .5), (1.6, 33.7, D + .5), (1.6, 35.2, D + 1.5), (-1.6, 35.2, D + 1.5)])
        else:
            w.block(-2.6, 2.6, 35.1, 36.95, D + .45, D + 1.8, 'dress'); w.put([(-2.4, 33.6, D + .5), (2.4, 33.6, D + .5), (2.4, 35.1, D + 1.5), (-2.4, 35.1, D + 1.5)])
            w.block(-3.0, 3.0, 22.1, 24.05, D, D + 1.45, 'dress'); w.put([(-2.8, 20.0, D + .05), (2.8, 20.0, D + .05), (2.8, 22.1, D + 1.3), (-2.8, 22.1, D + 1.3)])
            for q in (-1, 1): c = q * 6.6; w.block(c - .8, c + .8, -.3, 4.2, D, D + 1.5, 'dress', front=False, bottom=False); w.put([(c - .95, 4.2, D + 1.6), (c + .95, 4.2, D + 1.6), (c, 6.0, D + 1.6)], 'dress'); [w.put([(c + r * .95, 4.2, D + 1.6), (c + r * .95, 4.2, D), (c, 6.0, D), (c, 6.0, D + 1.6)], 'spire', (r, 1, 0)) for r in (-1, 1)]
            if n[1] * z0 < 0: [w.block(q * 6.5 - .42, q * 6.5 + .42, 8.6, 10.9, D, D + .8, 'teal', front=False) for q in (-1, 1)]      # signal lanterns, river side
    ring = [arch[1]] + arch[2:] + [arch[0]]                                  # the passage: ribs along its depth
    for p, q in zip(ring, ring[1:]):
        mid = ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 3); nn = [(-a / 5.2, -max(0, b - 3.2) / 4.7, 0) for a, b in (p, q, q, p)]
        m.put([(p[0], p[1], z0 - WZ), (q[0], q[1], z0 - WZ), (q[0], q[1], z0 + WZ), (p[0], p[1], z0 + WZ)], [F.spot('vault', a, .5) for a in (0, 0, 12.4, 12.4)], (-mid[0], -mid[1], 0), nn)
    for sx in (-1, 1):
        for sz in (-1, 1):
            x, z = sx * TX, z0 + sz * TS; m.drum(x, z, -.3, 31.2, RT, RT, sheet='turret', smooth=True); m.drum(x, z, 31.2, CO - .8, RT + .1, RT + .1, sheet='turret'); m.drum(x, z, CO, 48, RT + .1, RT + .1, sheet='turret')
            for y in F.STRINGS: r = RT + (.1 if y > 31.2 else 0); m.drum(x, z, y - .34, y, r, r + .28, sheet='turret', smooth=y < 31); m.drum(x, z, y, y + .24, r + .28, r, sheet='turret', smooth=y < 31)
            m.drum(x, z, CO - .8, CO - .25, RT + .1, RT + .75, sheet='turret'); m.drum(x, z, CO - .25, CO, RT + .75, RT + .75, 'dress', cap=True)
            m.drum(x, z, 47.4, 48.1, RT + .1, RT + .5, sheet='turret'); m.drum(x, z, 48.1, 48.55, RT + .5, RT + .5, 'dress', cap=True); m.drum(x, z, 48.55, 56.3, RT + .25, .14, sheet='turret')
            m.rod((x, 56, z), (x, 58.0, z), .3, 'dress', ends=True); m.rod((x - .62, 57.2, z), (x + .62, 57.2, z), .3, 'dress', ends=True); m.rod((x, 57.2, z - .62), (x, 57.2, z + .62), .3, 'dress', ends=True); m.drum(x, z, 55.9, 56.3, .34, .34, 'dress', cap=True, n=6)
    (y0, a0, b0), (y1, a1, b1) = ROOF
    for q in (-1, 1):
        for h in (-1, 1):                                                    # each roof plane is two mirrored halves of the slate sheet
            m.put([(0, y0, z0 + q * b0), (h * a0, y0, z0 + q * b0), (h * a1, y1, z0 + q * b1), (0, y1, z0 + q * b1)], [F.spot('slate', a, b) for a, b in ((0, 0), (a0, 0), (a1, 15.3), (0, 15.3))], (0, .3, q))
            m.put([(q * a0, y0, z0), (q * a0, y0, z0 + h * b0), (q * a1, y1, z0 + h * b1), (q * a1, y1, z0)], [F.spot('slate', a, b) for a, b in ((0, 0), (b0, 0), (b1, 15.3), (0, 15.3))], (q, .3, 0))
    m.box(-2.2, 2.2, 57.3, 58.1, z0 - 1.5, z0 + 1.5, 'lead')
    # gilded crown: corner finials, open gables between them, a tall cross
    A, B = 1.75, 1.1
    for sx in (-1, 1):
        for sz in (-1, 1): x, z = sx * A, z0 + sz * B; m.rod((x, 58, z), (x, 60.9, z), .26, 'gold'); m.drum(x, z, 60.8, 61.5, .3, .0, 'gold', n=4); m.rod((x, 58.3, z), (0, 62.6, z0), .2, 'gold')
    for q in (-1, 1): m.rod((-A, 58.35, z0 + q * B), (A, 58.35, z0 + q * B), .24, 'gold'); m.rod((q * A, 58.35, z0 - B), (q * A, 58.35, z0 + B), .24, 'gold'); m.rod((-A, 58.6, z0 + q * B), (0, 61, z0 + q * B), .18, 'gold'); m.rod((A, 58.6, z0 + q * B), (0, 61, z0 + q * B), .18, 'gold'); m.rod((q * A, 58.6, z0 - B), (q * A, 60.6, z0), .18, 'gold'); m.rod((q * A, 58.6, z0 + B), (q * A, 60.6, z0), .18, 'gold')
    m.rod((0, 58, z0), (0, 65.2, z0), .3, 'gold', ends=True); m.rod((-.6, 64.1, z0), (.6, 64.1, z0), .26, 'gold', ends=True); m.rod((0, 64.1, z0 - .6), (0, 64.1, z0 + .6), .26, 'gold', ends=True); m.drum(0, z0, 62.2, 62.9, .5, .3, 'gold', n=6)


def pier(m, z0):
    """Granite drum with rounded ends and sloping cutwaters: straight flanks, then an oval, pointed below."""
    A, R, B, TIP, n = 17.0, 8.0, 10.0, 21.0, 7
    plan = lambda tip, power: [(sx * (A - R + (tip - A + R) * abs(math.cos(t)) ** (2 / power)), B * math.sin(t) ** (2 / power) * sz) for sx, sz, ts in ((1, -1, np.linspace(math.pi / 2, 0, n)), (1, 1, np.linspace(0, math.pi / 2, n)[1:]), (-1, 1, np.linspace(math.pi / 2, 0, n)), (-1, -1, np.linspace(0, math.pi / 2, n)[1:])) for t in ts]
    top, low = plan(A, 2), plan(TIP, 1.35); N = len(top); rng = np.random.default_rng(2)
    shoulder = [-9 + 4.2 * max(0, (abs(x) - (A - R)) / R) ** .8 for x, _ in top]
    nrm = lambda ring, i: (lambda a, b: (lambda t: (t[1], 0, -t[0]))(np.subtract(b, a) / (np.linalg.norm(np.subtract(b, a)) or 1)))(ring[i - 1], ring[(i + 1) % N])
    for i in range(N):
        j = (i + 1) % N; l = math.dist(top[i], top[j])
        if l < 1e-6: continue
        k = max(1, math.ceil(l / 9.6))
        for e in range(k):                                                   # long flanks in two lengths, the sheet is 10 m wide
            mix = lambda ring, t: tuple(np.array(ring[i]) * (1 - t) + np.array(ring[j]) * t); a, b = mix(top, e / k), mix(top, (e + 1) / k); c, d = mix(low, e / k), mix(low, (e + 1) / k); ya, yb = shoulder[i] * (1 - e / k) + shoulder[j] * e / k, shoulder[i] * (1 - (e + 1) / k) + shoulder[j] * (e + 1) / k
            s0 = rng.uniform(.1, max(.11, 10.2 - l / k)); u = (s0, s0 + l / k); out = ((a[0] + b[0]) / 2 / A, 0, (a[1] + b[1]) / 2 / B); smooth = k == 1; na, nb = nrm(top, i), nrm(top, j); na, nb = [tuple(np.array(q) * (1 if np.dot(q, out) > 0 else -1)) for q in (na, nb)]
            wet = -out[2] * np.sign(z0) > .35                                # only the side that stands in the river shows the tide
            def wall(p, q, y0p, y0q, y1p, y1q, p1=None, q1=None, up=0):
                p1, q1 = p1 or p, q1 or q; low_ = lambda y: y if wet else max(y, -9.6) if y > -9.61 else -9.6 + (-9.6 - y) * .9        # dry flanks mirror the clean courses downwards
                m.put([(p[0], y0p, z0 + p[1]), (q[0], y0q, z0 + q[1]), (q1[0], y1q, z0 + q1[1]), (p1[0], y1p, z0 + p1[1])], [F.spot('pier', x, low_(y)) for x, y in ((u[0], y0p), (u[1], y0q), (u[1], y1q), (u[0], y1p))], (out[0], up, out[2]), [na, nb, nb, na] if smooth and not up else None)
            wall(a, b, ya, yb, 0, 0); wall(c, d, -9, -9, ya, yb, a, b, up=.6) if math.dist(a, c) + math.dist(b, d) > .05 else None; wall(c, d, -15, -15, -9, -9)
    ring = [(x, -.02, z0 + z) for x, z in top]; m.put(ring, 'pave', (0, 1, 0))
    for q in (-1, 1):                                                        # bridge master's cabins
        w0 = 12.9; x0, x1 = sorted((q * w0, q * (w0 + 3.0)))
        for n_, c in (((0, 1), 0), ((0, -1), 0)): Side(m, ((x0 + x1) / 2, z0), n_, 'cabin').put([(-1.5, 0, 2.6), (1.5, 0, 2.6), (1.5, 3.6, 2.6), (-1.5, 3.6, 2.6)], at=[(-1.5, 0), (1.5, 0), (1.5, 3.6), (-1.5, 3.6)])
        for q2 in (-1, 1): Side(m, ((x0 + x1) / 2, z0), (q2, 0), 'cabin').put([(-2.6, 0, 1.5), (2.6, 0, 1.5), (2.6, 3.6, 1.5), (-2.6, 3.6, 1.5)], at=[(-2.6, 0), (2.6, 0), (2.6, 3.6), (-2.6, 3.6)])
        m.box(x0 - .25, x1 + .25, 3.5, 3.75, z0 - 2.85, z0 + 2.85, 'lead')


def rail(m, x, z0, z1, out, y=0):
    """Parapet along z at x: its outside is drawn by the span below it, this is the inside and the top."""
    n = max(1, round(abs(z1 - z0) / 6)); st = (z1 - z0) / n
    for i in range(n): a, b = z0 + i * st, z0 + (i + 1) * st; m.put([(x - out * .3, y - .05, a), (x - out * .3, y - .05, b), (x - out * .3, y + 1.45, b), (x - out * .3, y + 1.45, a)], [F.spot('girder', *p) for p in ((0, -.05), (6, -.05), (6, 1.45), (0, 1.45))], (-out, 0, 0))
    m.put([(x - out * .3, y + 1.45, z0), (x, y + 1.45, z0), (x, y + 1.45, z1), (x - out * .3, y + 1.45, z1)], 'navy', (0, 1, 0))


def road(m, half, z0, z1): m.put([(-half, .02, z0), (half, .02, z0), (half, .02, z1), (-half, .02, z1)], 'pave', (0, 1, 0), mat=1)


def spans(m):
    H, S = 7.6, F.SPAN; n = 10
    for sz in (-1, 1):
        us = np.linspace(0, S, n + 1)
        for a, b in zip(us, us[1:]):                                         # lifting leaf: arched truss outside, soffit under it
            for sx in (-1, 1): m.put([(sx * H, 1.45, sz * a), (sx * H, 1.45, sz * b), (sx * H, F.SOFFIT(b) - .25, sz * b), (sx * H, F.SOFFIT(a) - .25, sz * a)], [F.spot('bascule', *p) for p in ((a, 1.45), (b, 1.45), (b, F.SOFFIT(b) - .25), (a, F.SOFFIT(a) - .25))], (sx, 0, 0))
            m.put([(-H, F.SOFFIT(a), sz * a), (H, F.SOFFIT(a), sz * a), (H, F.SOFFIT(b), sz * b), (-H, F.SOFFIT(b), sz * b)], 'brown', (0, -1, 0))
        road(m, 5.2, *sorted((0, sz * S))); road(m, 5.2, *sorted((sz * S, sz * (TZ + WZ)))); road(m, 5.2, *sorted((sz * (TZ + WZ), sz * (GATE + GZ - .6))))
        a, b = TZ + WZ, GATE - GZ
        for sx in (-1, 1):
            x0, x1 = sorted((sx * 5.2, sx * (H - .3))); m.box(x0, x1, -.1, .18, *sorted((0, sz * S)), 'pave', '-y+z-z'); rail(m, sx * H, 0, sz * S, sx)
            x0, x1 = sorted((sx * 5.2, sx * (CHAIN - .05))); m.box(x0, x1, -.1, .18, *sorted((sz * a, sz * b)), 'pave', '-y+z-z'); rail(m, sx * (CHAIN + .3), sz * a, sz * b, sx); k = 4
            for i in range(k): p, q = sz * (a + (b - a) * i / k), sz * (a + (b - a) * (i + 1) / k); x = sx * (CHAIN + .3); m.put([(x, -1.75, p), (x, -1.75, q), (x, 1.45, q), (x, 1.45, p)], [F.spot('girder', *t) for t in ((0, -1.75), (6, -1.75), (6, 1.45), (0, 1.45))], (sx, 0, 0))
            for x, p, q in ((sx * (H + .03), 0, S), (sx * (CHAIN + .34), a, b)): m.put([(x, -.22, sz * p), (x, -.22, sz * q), (x, .02, sz * q), (x, .02, sz * p)], 'strip', (sx, 0, 0))      # and along the deck
            for z in (10.5, 21.0): post(m, sx * (H - .7), sz * z)
            for z in (47.5, 55.0): post(m, sx * (CHAIN - .9), sz * z)
        m.box(-CHAIN, CHAIN, -1.75, -1.7, *sorted((sz * a, sz * b)), 'brown', '+y+x-x+z-z')


def post(m, x, z):
    m.rod((x, .1, z), (x, 4.2, z), .24, 'blue'); m.box(x - .34, x + .34, 4.2, 4.95, z - .34, z + .34, 'lit', '-y+y'); m.drum(x, z, 4.95, 5.45, .5, .0, 'blue', n=4)


def chains(m):
    """Two crescents a side, meeting on a painted roundel just above the parapet."""
    for sz in (-1, 1):
        for sx in (-1, 1):
            x = sx * CHAIN; J = (57.7, 2.9)
            for A, n, bend in (((43.6, 33.0), 9, (2.35, 1.35)), ((GATE - GZ + .2, 11.4), 4, (2.2, 1.25))):    # hung from the tower or the gate, level where they meet; the two chords bend differently
                ts = 1 - (1 - np.linspace(0, 1, n + 1)) ** 1.25; low, up = ([(x, J[1] + (A[1] - J[1]) * (1 - t) ** e, sz * (A[0] + (J[0] - A[0]) * t)) for t in ts] for e in bend)
                for line in (low, up):
                    for p, q in zip(line, line[1:]): m.rod(p, q, .5, 'blue', .72); o = np.array((sx * .27, 0, 0)); t = np.subtract(q, p); v = np.cross(t, (sx, 0, 0)) / np.linalg.norm(t) * .17; m.put([np.add(p, o) - v, np.add(q, o) - v, np.add(q, o) + v, np.add(p, o) + v], 'strip', (sx, 0, 0)); m.put([np.subtract(p, o) - v, np.subtract(q, o) - v, np.subtract(q, o) + v, np.subtract(p, o) + v], 'strip', (-sx, 0, 0))   # lamps along the chord
                for i in range(1, n):
                    m.rod(low[i], up[i], .2, 'sky'); m.rod(*((low[i], up[i + 1]) if i % 2 else (up[i], low[i + 1])), .18, 'sky') if i < n - 1 else None
                    if low[i][1] > 2.6: m.rod((x, 1.3, low[i][2]), low[i], .26, 'sky')
            c = (x, J[1], sz * J[0])
            for r, d, ink in ((1.25, .42, 'navy'), (1.0, .46, 'white'), (.68, .5, 'red')):
                for q in (-1, 1): m.put([(x + q * d, c[1] + r * math.cos(2 * math.pi * i / 12), c[2] + r * math.sin(2 * math.pi * i / 12)) for i in range(12)], ink, (q, 0, 0))
            m.box(x - .4, x + .4, 1.4, 2.2, c[2] - 1.1, c[2] + 1.1, 'navy'); m.box(x - .5, x + .5, -1.75, 1.6, c[2] - 1.0, c[2] + 1.0, 'navy', side={'+x': 'sky', '-x': 'sky'})


def walkways(m):
    a, b = F.WALK; S = F.SPAN
    for wx in (-7.0, 7.0):
        for q in (-1, 1):
            x = wx + q * 1.8
            for sz in (-1, 1):
                m.put([(x, a, 0), (x, a, sz * S), (x, b, sz * S), (x, b, 0)], [F.spot('walkway', *p) for p in ((0, a), (S - .05, a), (S - .05, b), (0, b))], (q, 0, 0))
                for c in (15.2, 29.4):
                    m.put([(x + q * .4, a - .1, sz * (c - 1.1)), (x + q * .4, a - .1, sz * (c + .9)), (x + q * .4, b + .7, sz * (c + .9)), (x + q * .4, b + .7, sz * (c - 1.1))], [F.spot('walkway', *p) for p in ((c - 1.1, a + .02), (c + .85, a + .02), (c + .85, b + .7), (c - 1.1, b + .7))], (q, 0, 0))
                    for z, t in ((c - 1.1, -1), (c + .9, 1)): m.put([(x, a, sz * z), (x + q * .4, a, sz * z), (x + q * .4, b + .7, sz * z), (x, b + .7, sz * z)], 'blue', (0, 0, sz * t))
                    m.put([(x - q * .4, b + .7, sz * (c - 1.1)), (x + q * .4, b + .7, sz * (c - 1.1)), (x + q * .4, b + .7, sz * (c + .9)), (x - q * .4, b + .7, sz * (c + .9))], 'blue', (0, 1, 0)); m.put([(x - q * .4, b, sz * (c - 1.1)), (x - q * .4, b + .7, sz * (c - 1.1)), (x - q * .4, b + .7, sz * (c + .9)), (x - q * .4, b, sz * (c + .9))], 'blue', (-q, 0, 0))
            m.put([(x, b, -S), (x, b, S), (wx, b + .45, S), (wx, b + .45, -S)], 'lead', (q * .3, 1, 0))
            # the arms at mid-span
            w = Side(m, (wx, 0), (q, 0), 'crest'); shape = [(-1.7, a), (1.7, a), (1.7, b + .5), (.9, b + 1.1), (0, b + 2.4), (-.9, b + 1.1), (-1.7, b + .5)]; w.poly(shape, 2.3); back = [(u, max(y, b + .1)) for u, y in shape[2:]]; m.put([w.at(u, y, 1.9) for u, y in back], 'dress', (-q, 0, 0))
            for p, r in zip(shape[2:], shape[3:]): w.put([(*p, 2.3), (*r, 2.3), (*r, 1.9), (*p, 1.9)], 'dress', (p[0] + r[0], 1, 0))
            for t in (-1, 1): w.block(t * 2.05 - .4, t * 2.05 + .4, a, b + 1.8, 1.7, 2.5, 'blue', front=False); w.put([(t * 2.05 - .4, b, 1.7), (t * 2.05 + .4, b, 1.7), (t * 2.05 + .4, b + 1.8, 1.7), (t * 2.05 - .4, b + 1.8, 1.7)], 'blue', (0, 0, -1))
            x0, y0, z = w.at(0, b + 2.3, 2.1); m.rod((x0, y0, z), (x0, y0 + 1.4, z), .28, 'gold', ends=True); m.rod(w.at(-.45, b + 3.1, 2.1), w.at(.45, b + 3.1, 2.1), .26, 'gold', ends=True)
        m.put([(wx - 1.8, a, -S), (wx + 1.8, a, -S), (wx + 1.8, a, S), (wx - 1.8, a, S)], 'brown', (0, -1, 0))
    for z, layers in ((11.0, jack_layers(6.4)), (-11.0, england_layers(6.4, 3.9))):                         # Union Jack and St George's cross
        polys, W_, H_ = layers; x, top = 7.0, b + 13.5; m.rod((x, b, z), (x, top, z), .26, 'white'); m.drum(x, z, top, top + .7, .3, .0, 'gold', n=4)
        for k, (slot, shapes) in enumerate(polys):
            ink = {FB: 'flag blue', FR: 'flag red'}.get(slot, 'flag white')
            for shape in shapes:
                for q in (-1, 1): m.put([(x + q * .12 * k, top - .3 - H_ + v, z - .15 - u) for u, v in shape], ink, (q, 0, 0))


def gateway(m, sz):
    """Shore gateway: battlemented front with a wide arch, corner blocks, a steep hipped roof."""
    c = (0, sz * GATE); arch = [p for p in F.arc(6.2, 2.4, 8.2, 14) if p[0] >= -1e-6]; H = GX
    for n in ((0, 1), (0, -1)):
        w = Side(m, c, n, 'gateway'); D = GZ
        for q in (-1, 1):
            half = lambda pts: [(q * a, b, d) for a, b, d in pts]; at = lambda pts: [(a, b) for a, b, _ in pts]; add = lambda pts, ink=None, to=(0, 0, 1): w.put(half(pts), ink, to, at(pts) if not ink else None)
            add([(0, -12.7, D), (9.9, -12.7, D), (9.9, -.3, D), (0, -.3, D)])
            out = [(6.2, -.3), (9.9, -.3), (9.9, 12.6), (0, 12.6)] + arch[::-1]
            for t in geometry.tessellate_polygon([[Vector((*p, 0)) for p in out]]): add([(*out[i], D) for i in t])
            add([(2.4, 12.6, D + .4), (9.9, 12.6, D + .4), (9.9, 13.9, D + .4), (2.4, 13.9, D + .4)]); add([(2.4, 13.9, D + .4), (9.9, 13.9, D + .4), (9.9, 13.9, D - .1), (2.4, 13.9, D - .1)], 'dress', (0, 1, 0)); add([(2.4, 12.6, D + .4), (9.9, 12.6, D + .4), (9.9, 12.6, D), (2.4, 12.6, D)], 'shade', (0, -1, 0)); add([(2.4, 12.8, D - .1), (9.9, 12.8, D - .1), (9.9, 13.9, D - .1), (2.4, 13.9, D - .1)], 'dress', (0, 0, -1))
            for i in range(5): u = 3.15 + i * 1.42; a, b = sorted((q * (u - .42), q * (u + .42))); w.block(a, b, 13.9, 14.7, D - .1, D + .42, 'dress', front=False, bottom=False)
            add([(9.9, -12.7, D + .35), (H, -12.7, D + .35), (H, 15.4, D + .35), (9.9, 15.4, D + .35)]); w.put(half([(9.9, -12.7, D), (9.9, -12.7, D + .35), (9.9, 15.4, D + .35), (9.9, 15.4, D)]), 'stone', (-q, 0, 0))
            add([(0, 12.6, D + .7), (2.4, 12.6, D + .7), (2.4, 15.2, D + .7), (0, 18.6, D + .7)]); w.put(half([(2.4, 12.6, D + .7), (2.4, 12.6, D - 1), (2.4, 15.2, D - 1), (2.4, 15.2, D + .7)]), 'dress', (q, 0, 0)); w.put(half([(2.4, 15.2, D + .8), (2.4, 15.2, D - 1.6), (0, 18.7, D - 3.4), (0, 18.7, D + .8)]), 'dress', (q, 1, 0))
        p = w.at(0, 18.6, D + .4); m.rod(p, (p[0], p[1] + 1.4, p[2]), .28, 'dress', ends=True)
    ring = [(6.2, -.3), (6.2, 2.4)] + F.arc(6.2, 2.4, 8.2, 14)[1:-1] + [(-6.2, 2.4), (-6.2, -.3)]
    for p, q in zip(ring, ring[1:]): m.put([(p[0], p[1], c[1] - GZ), (q[0], q[1], c[1] - GZ), (q[0], q[1], c[1] + GZ), (p[0], p[1], c[1] + GZ)], 'dress', (-(p[0] + q[0]), -max(0, p[1] + q[1] - 4), 0), [(-a / 6.2, -max(0, b_ - 2.4) / 5.8, 0) for a, b_ in (p, q, q, p)])
    for q in (-1, 1):
        w = Side(m, c, (q, 0), 'flank'); e = GZ + .35; w.rect(-e + .35, e - .35, -12.7, 12.6, H - .3); w.rect(-2.9, 2.9, 12.6, 13.9, H - .1); w.ledge(-2.9, 2.9, 13.9, H - .1, H - .5, 'dress')
        for t in (-1, 1):                                                    # corner blocks
            a, b = sorted((t * 2.5, t * e)); w.put([(a, -12.7, H), (b, -12.7, H), (b, 15.4, H), (a, 15.4, H)], at=[(max(-4.45, min(4.45, u)), y) for u, y in ((a, -12.7), (b, -12.7), (b, 15.4), (a, 15.4))]); w.put([(t * 2.5, -12.7, H), (t * 2.5, -12.7, H - .3), (t * 2.5, 15.4, H - .3), (t * 2.5, 15.4, H)], 'stone', (-t, 0, 0))
            x0, x1 = sorted((q * 9.9, q * H)); z0, z1 = sorted((c[1] + t * 2.5 * w.u[1], c[1] + t * e * w.u[1])); m.put([(x0, 15.4, z0), (x1, 15.4, z0), (x1, 15.4, z1), (x0, 15.4, z1)], 'dress', (0, 1, 0))
            for i in (0, 1):
                for j in (0, 1): x, z = (x0 + .4, x1 - .4)[i], (z0 + .4, z1 - .4)[j]; m.box(x - .42, x + .42, 15.4, 16.3, z - .42, z + .42, 'dress', '-y')
            m.put([(x0 if q > 0 else x1, 12.6, z0), (x0 if q > 0 else x1, 12.6, z1), (x0 if q > 0 else x1, 15.4, z1), (x0 if q > 0 else x1, 15.4, z0)], 'dress', (-q, 0, 0))
            zi = min((z0, z1), key=lambda z: abs(z - c[1])); m.put([(x0, 12.6, zi), (x1, 12.6, zi), (x1, 15.4, zi), (x0, 15.4, zi)], 'dress', (0, 0, np.sign(c[1] - (z0 + z1) / 2)))
    y0, y1, a0, b0, a1 = 13.0, 20.4, 10.6, 4.0, 6.4
    for q in (-1, 1):
        for h in (-1, 1):                                                    # hipped slates, in lengths the sheet can cover
            for (u0, u1, v0, v1) in ((0, 0, 5.3, 3.2), (5.3, 3.2, a0, a1)): m.put([(h * u0, y0, c[1] + q * b0), (h * v0, y0, c[1] + q * b0), (h * v1, y1, c[1]), (h * u1, y1, c[1])], [F.spot('slate', *p) for p in ((0, 0), (v0 - u0, 0), (v0 - u0 - (v0 - v1) + (u0 - u1), 8.4), (0, 8.4))], (0, .6, q))
        m.put([(q * a0, y0, c[1] - b0), (q * a0, y0, c[1] + b0), (q * a1, y1, c[1])], [F.spot('slate', *p) for p in ((0, 0), (7.2, 0), (3.6, 8.4))], (q, .6, 0)); m.rod((q * a1, y1 - .2, c[1]), (q * a1, y1 + 2.4, c[1]), .18, 'lead', ends=True); m.drum(q * a1, c[1], y1 + .9, y1 + 1.3, .32, .32, 'lead', n=5, cap=True)
    m.rod((-a1, y1, c[1]), (a1, y1, c[1]), .36, 'lead'); m.box(-H + .4, H - .4, 12.9, 13.0, c[1] - GZ + .1, c[1] + GZ - .1, 'lead', '-y+x-x+z-z')
    zo = sz * (GATE + GZ - .6); m.put([(-6.2, 0, zo), (6.2, 0, zo), (6.2, 1.45, zo), (-6.2, 1.45, zo)], [F.spot('girder', *p) for p in ((0, -.05), (6, -.05), (6, 1.45), (0, 1.45))], (0, 0, sz)); m.put([(-6.2, 0, zo - sz * .25), (6.2, 0, zo - sz * .25), (6.2, 1.45, zo - sz * .25), (-6.2, 1.45, zo - sz * .25)], [F.spot('girder', *p) for p in ((0, -.05), (6, -.05), (6, 1.45), (0, 1.45))], (0, 0, -sz)); m.box(-6.2, 6.2, 1.4, 1.5, *sorted((zo, zo - sz * .25)), 'navy', '-y')   # the road ends at the gate: a rail across it
    m.put([(-6.2, -.02, c[1] - GZ), (6.2, -.02, c[1] - GZ), (6.2, -.02, c[1] + GZ), (-6.2, -.02, c[1] + GZ)], 'pave', (0, 1, 0))


def build():
    m = Model()
    for z in (-TZ, TZ): tower(m, z); pier(m, z)
    spans(m); chains(m); walkways(m)
    for q in (-1, 1): gateway(m, q)
    return m


def run():
    t0 = time.time(); encode = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055).clip(0, 1)
    colour, orm, night = F.atlas(TEX); half = lambda a: a.reshape(F.H // 2, 2, F.W // 2, 2, 3).mean((1, 3))
    bpy.ops.wm.read_factory_settings(use_empty=True)
    files = [save_map(px, os.path.join(TEX, f'hd_{n}.png'), cs) for px, n, cs in ((encode(colour), 'albedo', 'sRGB'), (half(orm.clip(0, 1)), 'orm', 'Non-Color'), (encode(night), 'emissive', 'sRGB'))]
    m = build(); me = bpy.data.meshes.new('TowerBridge_HD'); me.from_pydata(m.v, [], m.f); me.update()
    lay = me.uv_layers.new(name='UVMap').data; normals = [None] * len(me.loops)
    for pl, uv, nn, mat in zip(me.polygons, m.uv, m.n, m.m):
        for i, t, n in zip(pl.loop_indices, uv, nn): lay[i].uv = t; normals[i] = n
    me.materials.append(atlas_material('TowerBridgeAtlas', *files)); me.materials.append(bpy.data.materials.new('TowerBridgeRoad'))
    for pl, mat in zip(me.polygons, m.m): pl.material_index = mat; pl.use_smooth = True
    me.normals_split_custom_set(normals)
    ob = bpy.data.objects.new('TowerBridge_HD', me); bpy.context.scene.collection.objects.link(ob); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    glb = os.path.join(OUT, 'towerbridge.hd.raw.glb')
    bpy.ops.export_scene.gltf(filepath=glb, export_format='GLB', use_selection=True, export_yup=True, export_apply=True, export_image_format='AUTO', export_cameras=False, export_lights=False)
    with open(glb, 'rb') as f: f.read(12); ln, _ = struct.unpack('<II', f.read(8)); j = json.loads(f.read(ln))
    boxes = [a for a in j['accessors'] if 'min' in a and a['type'] == 'VEC3']
    return dict(tris=sum(len(p.vertices) - 2 for p in me.polygons), min=[round(min(a['min'][i] for a in boxes), 2) for i in range(3)], max=[round(max(a['max'][i] for a in boxes), 2) for i in range(3)], mats=[x['name'] for x in j['materials']], seconds=round(time.time() - t0, 1), glb=glb)


if __name__ == '__main__': print('RESULT', json.dumps(run(), indent=1))
