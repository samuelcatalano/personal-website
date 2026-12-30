"""Elizabeth Tower, measured on the owner's photographs of 2026-12-30.

Two models of the same tower:
  carve()  one face carved in full (ribs, tracery, beads, bosses), photographed square-on into a sheet: colour, AO, metalness, night light.
  light()  the tower the site draws: silhouette and main steps only. Its four sides wear the same sheet, so each metre of wall gets the
           texels of four.
Everything here is in REAL metres: u along the face, y up, d out from the tower's axis. H and M turn them into scene metres.
Heights and widths were read on the square-on photograph (14.7 px per metre in the plane of the clock, the dial being 6.9 m wide), and
corrected for the parts that stand further back; the ground, hidden there by a tree, is 54.9 m below the centre of the dial."""
import bpy, math, os
import numpy as np
from mathutils import Vector, geometry

TIP = 95.2
M = 34 / TIP          # the finial stays at y = 34, as before
H = M * 1.04          # a touch wider than life: the site looks down on the tower, the photograph looks up
PITCH = 1.168         # seven bays between the corner piers
FIELD, SHAFT, FOOT, STAGE, FRAME, BELFRY = 4.11, 6.2, 6.45, 6.55, 6.85, 5.55   # half widths
DIAL_Y, DIAL_R = 54.9, 3.42
STRINGS = [9.3, 11.35, 17.3, 20.3, 27.75, 29.6, 36.7, 38.45]
SLITS = [(3.5, 6.0, 8.5), (11.9, 14.2, 16.7), (20.8, 23.5, 26.3), (29.9, 32.5, 35.2), (38.8, 41.9, 45.0)]
BANDS = [(9.6, 11.3, 1), (17.6, 20.25, 3), (28.05, 29.55, 2), (37.0, 38.4, 2)]
ROOF = [(64.9, 5.85), (65.8, 4.85), (71.7, 3.21)]
SPIRE = [(77.8, 2.52), (80.0, 2.05), (82.7, 1.36), (85.35, .81), (88.0, .39), (89.4, .26)]
SIDES = [((0, 0, 1), (1, 0, 0)), ((0, 0, -1), (-1, 0, 0)), ((1, 0, 0), (0, 0, -1)), ((-1, 0, 0), (0, 0, 1))]

# ---- the sheet: three columns of wall (y0, y1, centre) over a strip of loose pieces, all at the same scale
PX, SPAN = 1024, 40.4
LOW = 5.1
COLUMNS = [(0, 29.6, 7.3), (29.6, 64.9, 21.9), (64.9, 100.2, 34.8)]
PATCH = {'rail': 7.2, 'crown': 18.2, 'dormer': 23.0, 'gablet': 24.6, 'crocket': 26.0}
INK = ['stone', 'shade', 'gold', 'bronze', 'iron', 'seam', 'glass', 'slit', 'void', 'green', 'red', 'white', 'gilt']
ST, SH, GD, BR, IR, SE, GL, SL, VO, GN, RD, WH, GT = range(13)
COLOUR = {'stone': '#c2a27a', 'shade': '#5b452d', 'gold': '#f6da86', 'bronze': '#86703e', 'iron': '#90918c', 'seam': '#6d6e6a',
          'glass': '#6d8092', 'slit': '#2d323b', 'gilt': '#d3b56c', 'void': '#1d1a19', 'green': '#2f5a41', 'red': '#a8352f', 'white': '#efe9dc',
          'core': '#4a3a26', 'lead': '#77766f', 'ashlar': '#a88b67'}
ROUGH = {'gold': .42, 'gilt': .5, 'bronze': .55, 'iron': .55, 'seam': .6, 'glass': .2, 'slit': .3}
METAL = {'gold': .3, 'gilt': .3, 'bronze': .2, 'glass': .6, 'slit': .4}
SWATCH = ['gold', 'bronze', 'stone', 'ashlar', 'iron', 'lead', 'void', 'core', 'seam', 'shade']
swatch_x = lambda name: 28.6 + 1.1 * SWATCH.index(name)

hw = lambda profile, y: float(np.interp(y, [p[0] for p in profile], [p[1] for p in profile]))


def srgb(h):
    c = np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)


def gothic(uc, y0, w, h, n=6):
    """Pointed arch, bottom left first."""
    rise = .866 * w; sp = max(h - rise, h * .3); k = (h - sp) / rise
    right = [(uc - w / 2 + w * math.cos(t), y0 + sp + k * w * math.sin(t)) for t in np.linspace(0, math.pi / 3, n)]
    return [(uc - w / 2, y0), (uc + w / 2, y0)] + right + [(2 * uc - u, y) for u, y in right[-2::-1]]


def circle(uc, yc, r, n=24):
    return [(uc + r * math.cos(2 * math.pi * i / n), yc + r * math.sin(2 * math.pi * i / n)) for i in range(n)]


# ================================================================ the carved face
class Relief:
    def __init__(s): s.v, s.f, s.m = [], [], []

    def face(s, pts, ink):
        n = len(s.v); s.v += [(u, -d, y) for u, y, d in pts]; s.f.append(list(range(n, n + len(pts)))); s.m.append(ink)

    def box(s, u0, u1, y0, y1, d, ink, back=.6):
        b = d - back
        s.face([(u0, y0, d), (u1, y0, d), (u1, y1, d), (u0, y1, d)], ink)
        s.face([(u0, y1, d), (u1, y1, d), (u1, y1, b), (u0, y1, b)], ink); s.face([(u0, y0, b), (u1, y0, b), (u1, y0, d), (u0, y0, d)], ink)
        s.face([(u0, y0, b), (u0, y0, d), (u0, y1, d), (u0, y1, b)], ink); s.face([(u1, y0, d), (u1, y0, b), (u1, y1, b), (u1, y1, d)], ink)

    def plate(s, outer, d, ink, holes=(), depth=.3, pane=None):
        """Flat outline at depth d with its edges, and its holes: reveals of `depth` and a pane at the back."""
        loops = [outer, *holes]; flat = [p for lp in loops for p in lp]
        for t in geometry.tessellate_polygon([[Vector((u, y, 0)) for u, y in lp] for lp in loops]):
            a, b, c = (flat[i] for i in t)
            if (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]) < 0: b, c = c, b
            s.face([(*a, d), (*b, d), (*c, d)], ink)
        for k, lp in enumerate(loops):
            for i in range(len(lp)):
                a, b = lp[i], lp[(i + 1) % len(lp)]
                if k: a, b = b, a
                s.face([(*a, d - depth), (*b, d - depth), (*b, d), (*a, d)], ink)
        if pane is not None:
            for k, lp in enumerate(holes): s.face([(*p, d - depth) for p in lp], pane[k] if isinstance(pane, list) else pane)

    def bar(s, a, b, w, d, ink, back=.3):
        du, dy = b[0] - a[0], b[1] - a[1]; l = math.hypot(du, dy) or 1; nu, ny = -dy / l * w / 2, du / l * w / 2
        s.plate([(a[0] - nu, a[1] - ny), (b[0] - nu, b[1] - ny), (b[0] + nu, b[1] + ny), (a[0] + nu, a[1] + ny)], d, ink, depth=back)

    def ring(s, uc, yc, r, w, d, ink, n=24): s.plate(circle(uc, yc, r, n), d, ink, [circle(uc, yc, r - w, n)], depth=.1)

    def ball(s, uc, yc, r, d, ink):
        for a, (h0, r0) in enumerate([(0, 1), (.5, .87), (.87, .5)]):
            h1, r1 = [(.5, .87), (.87, .5), (1, 0)][a]
            for i in range(10):
                p = lambda k, rr, hh: (uc + r * rr * math.cos(k * math.pi / 5), yc + r * rr * math.sin(k * math.pi / 5), d + r * hh)
                s.face([p(i, r0, h0), p(i + 1, r0, h0), p(i + 1, r1, h1), p(i, r1, h1)] if r1 else [p(i, r0, h0), p(i + 1, r0, h0), (uc, yc, d + r)], ink)

    def roll(s, u0, u1, y, r, d, ink, n=6):
        """Half-round moulding across the face: light on its back, shade under it."""
        p = [(y - r * math.cos(math.pi * i / n), d + r * math.sin(math.pi * i / n)) for i in range(n + 1)]
        for (ya, da), (yb, db) in zip(p, p[1:]): s.face([(u0, ya, da), (u1, ya, da), (u1, yb, db), (u0, yb, db)], ink)

    def lattice(s, uc, y0, w, h, n, d, ink=ST, t=.1):
        for i in range(n):
            a, b = y0 + h * i / n, y0 + h * (i + 1) / n
            for q in (1, -1): s.bar((uc - q * w / 2, a), (uc + q * w / 2, b), t, d, ink)

    def slope(s, profile, ink):
        for (y0, a), (y1, b) in zip(profile, profile[1:]): s.face([(-a, y0, a), (a, y0, a), (b, y1, b), (-b, y1, b)], ink)

    def seams(s, profile, pitch, w):
        k = int(profile[0][1] / pitch)
        for i in range(-k, k + 1):
            u = i * pitch
            for (y0, a), (y1, b) in zip(profile, profile[1:]):
                if abs(u) >= a - .05: break
                top = y1 if abs(u) <= b else y0 + (y1 - y0) * (a - abs(u)) / (a - b); dt = hw(profile, top)
                s.face([(u - w / 2, y0, a + .04), (u + w / 2, y0, a + .04), (u + w / 2, top, dt + .04), (u - w / 2, top, dt + .04)], SE)


def carve():
    r = Relief(); bays = [k * PITCH for k in range(-3, 4)]; rng = np.random.default_rng(7)
    # shaft: a field of seven bays between two corner piers
    slits = [gothic(k * PITCH, a, .22, b - a, 4) for lo, mid, hi in SLITS for a, b in ((lo, mid - .12), (mid + .12, hi)) for k in (-2, -1, 1, 2)]
    r.plate([(-FIELD, 0), (FIELD, 0), (FIELD, 47.3), (-FIELD, 47.3)], 5.95, ST, slits, .3, SL)
    for q in (-1, 1):
        for lo, hi, edge in ((0, 17.3, FOOT), (17.3, 47.3, SHAFT)):
            r.box(min(q * FIELD, q * edge), max(q * FIELD, q * edge), lo, hi, edge, ST)
            for u in (FIELD + .13, FIELD + .78, FIELD + 1.42, edge - .12): r.box(q * u - .1, q * u + .1, lo, hi, edge + .16, ST)
            for u in (FIELD + .45, FIELD + 1.1, (FIELD + 1.42 + edge) / 2 - .02):                # little cusped heads up the pier
                for y in np.arange(lo + 1.9, hi - .5, 2.45): r.plate([(q * u - .24, y), (q * u + .24, y), (q * u + .24, y + .3), (q * u, y + .08), (q * u - .24, y + .3)], edge + .1, ST, depth=.12)
        r.box(q * FIELD - .07, q * FIELD + .07, 0, 47.3, 6.0, SH)
    for k in range(-3, 3): r.box((k + .5) * PITCH - .14, (k + .5) * PITCH + .14, 0, 47.3, 6.2, ST)
    for i, (lo, mid, hi) in enumerate(SLITS):
        for k, u in enumerate(bays):
            if k in (0, 3, 6):                                                              # blind bays: three narrow panels
                for du in (-.2, .2): r.box(u + du - .055, u + du + .055, lo - .5, hi + .2, 6.05, ST)
                r.lattice(u, mid - .35, .8, .7, 1, 6.08)
            else:
                for du in (-.31, .31): r.box(u + du - .055, u + du + .055, lo - .5, hi + .2, 6.06, ST)
                r.box(u - .36, u + .36, lo - .42, lo - .22, 6.12, ST)
            if i in (2, 3): r.lattice(u, hi + .25, .72, .95, 1, 6.08); r.plate(gothic(u, hi + .15, .86, 1.15), 6.1, ST, [gothic(u, hi + .2, .66, .95)], .1)
    for y0, y1, n in BANDS:
        for u in bays: r.lattice(u, y0 + .08, .82, y1 - y0 - .16, n, 6.08); r.ball(u, (y0 + y1) / 2, .13, 6.0, ST)
        for q in (-1, 1):
            e = FOOT if y1 < 17.3 else SHAFT
            for u in (FIELD + .45, FIELD + 1.1, FIELD + 1.72): r.plate(gothic(q * u, y0 + .1, .5, y1 - y0 - .2), e + .1, ST, [gothic(q * u, y0 + .1, .3, y1 - y0 - .4)], .12)
    for y in STRINGS:
        e = FOOT if y < 17.3 else SHAFT
        r.roll(-7.3, 7.3, y, .17, e + .06, ST); r.box(-7.3, 7.3, y - .32, y - .12, e + .02, ST)
    for u in bays:                                                                         # seven deep scalloped heads under the clock stage
        for a in range(5):
            t = math.pi * (a / 4); r.face([(p[0], p[1], 6.24) for p in circle(u + .33 * math.cos(t), 46.3 + .4 * math.sin(t), .14, 10)], SH)
        r.face([(u + .38 * math.cos(math.pi * i / 10), 46.2 + .42 * math.sin(math.pi * i / 10), 6.22) for i in range(11)], SH); r.lattice(u, 45.3, .66, .7, 1, 6.08)
    for y0, y1, d in ((47.3, 47.7, 6.35), (47.7, 48.15, 6.5), (48.15, 48.6, 6.75)): r.box(-7.3, 7.3, y0, y1, d, ST)
    for i in range(-11, 12): r.box(i * PITCH / 2 - .13, i * PITCH / 2 + .13, 47.35, 48.1, 6.68, ST)
    # small windows, every other bay blind
    holes = [gothic(u, 48.9, .72, 1.15) for u in bays]
    r.plate([(-7.3, 48.6), (7.3, 48.6), (7.3, 50.35), (-7.3, 50.35)], STAGE, ST, holes, .35, [GL if k % 2 == 0 else ST for k in range(7)])
    for k in range(-4, 4): r.box((k + .5) * PITCH - .11, (k + .5) * PITCH + .11, 48.6, 50.35, STAGE + .16, ST)
    for u in bays[::2]: r.box(u - .05, u + .05, 48.9, 50.0, STAGE - .2, ST)
    for q in (-1, 1):
        for u in (4.95, 5.6, 6.2): r.plate(gothic(q * u, 48.8, .5, 1.35), STAGE + .08, ST, [gothic(q * u, 48.8, .32, 1.1)], .12)
    r.box(-7.3, 7.3, 50.35, 50.95, FRAME, ST); r.box(-4.6, 4.6, 50.42, 50.9, FRAME + .05, BR)
    u = -4.45
    while u < 4.4:                                                                          # DOMINE SALVAM FAC REGINAM NOSTRAM VICTORIAM PRIMAM
        w = rng.uniform(.09, .2); r.box(u, u + w, 50.48, 50.84, FRAME + .1, GD); u += w + rng.uniform(.07, .16)
    # clock stage: stone piers, a gilded frame in the middle
    r.box(-7.3, 7.3, 50.95, 59.1, STAGE, ST)
    for q in (-1, 1):
        for u in (4.78, 5.38, 5.98, 6.46): r.box(q * u - .09, q * u + .09, 50.95, 59.1, STAGE + .16, ST)
        for u in (5.08, 5.68, 6.22):
            for y in (53.3, 56.5): r.ring(q * u, y + .27, .27, .1, STAGE + .1, ST, 12); r.ring(q * u, y - .27, .27, .1, STAGE + .1, ST, 12); r.ball(q * u, y, .1, STAGE, SH)
            r.plate(gothic(q * u, 57.7, .46, 1.1), STAGE + .1, ST, [gothic(q * u, 57.7, .3, .9)], .12)
    r.box(-4.62, 4.62, 50.95, 59.1, FRAME, BR)
    for q in (-1, 1):
        r.box(q * 4.35 - .25, q * 4.35 + .25, 50.95, 59.1, FRAME + .03, BR)
        for i in range(24):                                                                 # two files of gilded beads
            y = 51.15 + i * .34
            for du in (-.12, .12): r.plate([(q * 4.35 + du, y - .16), (q * 4.35 + du + .12, y), (q * 4.35 + du, y + .16), (q * 4.35 + du - .12, y)], FRAME + .12, GD, depth=.08)
        if q > 0: r.box(-3.8, 3.8, DIAL_Y - 3.8, DIAL_Y + 3.8, FRAME + .03, GT)
        r.box(q * 3.8 - .1, q * 3.8 + .1, DIAL_Y - 3.9, DIAL_Y + 3.9, FRAME + .1, GD); r.box(-3.9, 3.9, DIAL_Y + q * 3.8 - .1, DIAL_Y + q * 3.8 + .1, FRAME + .1, GD)
        for p in (-1, 1):                                                                   # spandrels: shield, foils and stems
            c = (q * 2.98, DIAL_Y + p * 2.98); r.ring(*c, .6, .13, FRAME + .1, GD); r.plate(circle(*c, .47), FRAME + .05, SH, depth=.02); r.ball(*c, .32, FRAME, GD)
            for a, b in ((3.42, 2.05), (2.05, 3.42)): r.ring(q * a, DIAL_Y + p * b, .24, .09, FRAME + .06, GD, 14); r.bar((q * a, DIAL_Y + p * b), c, .1, FRAME + .05, GD, .05)
            r.bar(c, (q * 3.66, DIAL_Y + p * 3.66), .1, FRAME + .05, GD, .05)
    r.ring(0, DIAL_Y, 3.72, .3, FRAME + .12, GD, 72)
    # six shields under the parapet
    r.box(-7.3, 7.3, 59.1, 59.75, FRAME + .02, ST); r.box(-4.6, 4.6, 59.16, 59.68, FRAME + .05, BR)
    for i in range(6):
        u = (i - 2.5) * 1.2; r.box(u - .3, u + .3, 59.14, 59.72, FRAME + .14, WH); r.box(u - .08, u + .08, 59.14, 59.72, FRAME + .16, RD); r.box(u - .3, u + .3, 59.36, 59.52, FRAME + .16, RD)
        for du in (.45, .6, .75):
            if i < 5: r.ball(u + du, 59.42, .1, FRAME + .05, GD)
    # belfry: seven tall openings
    r.plate([(-7.3, 59.75), (7.3, 59.75), (7.3, 63.8), (-7.3, 63.8)], BELFRY, ST, [gothic(k * 1.15, 59.9, .74, 3.35) for k in range(-3, 4)], .9, VO)
    for k in range(-4, 4): r.box((k + .5) * 1.15 - .1, (k + .5) * 1.15 + .1, 59.75, 63.8, BELFRY + .16, ST)
    for k in range(-3, 4):
        for q in (-1, 1): r.plate([(k * 1.15 + q * .37, 62.2), (k * 1.15 + q * .37, 62.75), (k * 1.15 + q * .22, 62.5)], BELFRY - .1, ST, depth=.1)
    for q in (-1, 1):
        for u in (4.35, 4.98): r.plate(gothic(q * u, 60.2, .5, 3.1), BELFRY + .1, ST, [gothic(q * u, 60.2, .32, 2.85)], .14)
    # painted cornice, iron gutter, gilded cresting
    r.box(-7.3, 7.3, 63.8, 64.4, 5.68, BR)
    for i in range(-9, 10): r.ball(i * .6, 64.1, .2, 5.68, [GD, GN, GD, GN, GD, RD][i % 6])
    for y in (63.86, 64.34): r.box(-7.3, 7.3, y - .05, y + .05, 5.78, GD)
    r.box(-7.3, 7.3, 64.4, 64.9, 5.8, IR)
    for i in range(-18, 19): r.box(i * .32 - .05, i * .32 + .05, 64.4, 64.85, 5.86, SE)
    r.slope(ROOF, IR); r.seams(ROOF, .47, .09)
    def dots(profile, y, pitch, w, h):
        a = hw(profile, y); n = int((a - .1) / pitch)
        for i in range(-n, n + 1): d = a + .1; r.plate([(i * pitch - w / 2, y), (i * pitch + w / 2, y), (i * pitch, y + h)], d, GD, depth=.08)
    dots(ROOF, 64.98, .54, .36, .4); dots(ROOF, 65.46, .54, .36, .44)
    # lantern: gilded columns, tracery heads, painted cornice, cresting; then the spire
    for u, w in ((0.415, .26), (1.245, .26), (2.13, .2), (2.53, .2), (2.94, .2)):
        for q in (-1, 1): r.box(q * u - w / 2, q * u + w / 2, 71.7, 76.1, 3.04, GD); r.box(q * u - .05, q * u + .05, 71.7, 76.1, 3.12, GD)
    r.box(-3.04, 3.04, 71.7, 76.1, 2.6, SH); r.face([(-2.0, 71.7, 2.62), (2.0, 71.7, 2.62), (2.0, 74.9, 2.62), (-2.0, 74.9, 2.62)], VO)
    for k in range(-2, 3):
        r.plate([(k * .83 - .3, 74.6), (k * .83 + .3, 74.6), (k * .83 + .3, 75.0), (k * .83 - .3, 75.0)], 2.9, GD, [gothic(k * .83, 74.6, .4, .32)], .1)
        for y in (75.25, 75.75): r.ring(k * .83, y, .24, .09, 2.95, GD, 12)
    r.box(-3.2, 3.2, 76.1, 76.8, 3.15, BR)
    for i in range(-5, 6): r.ball(i * .56, 76.45, .2, 3.15, [GD, GN, GD, GN, GD, RD][i % 6])
    for y in (76.16, 76.74): r.box(-3.2, 3.2, y - .05, y + .05, 3.25, GD)
    crest = [(76.8, 3.25), (77.8, 2.52)]; r.slope(crest, IR); dots(crest, 76.86, .54, .36, .4); dots(crest, 77.34, .54, .36, .42)
    r.slope(SPIRE, IR); r.seams(SPIRE, .42, .08)
    return r


def pieces():
    """Loose pieces of the strip, each on its own spot (PATCH), feet at y = .5."""
    r = Relief(); Y = .5
    c = PATCH['rail']                                                                      # parapet: gilded lattice in front of the belfry, stone balusters beside it
    r.box(c - 6.9, c + 6.9, Y, Y + 1.3, 0, SH)
    for y in (Y + .08, Y + 1.2): r.box(c - 6.9, c + 6.9, y - .12, y + .12, .2, ST); r.box(c - 4.6, c + 4.6, y - .1, y + .1, .24, GD)
    for i in range(-22, 23):
        u = c + i * .3
        if abs(i * .3) > 4.6: r.box(u - .09, u + .09, Y, Y + 1.2, .14, ST)
        elif i % 4: r.box(u - .06, u + .06, Y, Y + 1.2, .1, GD)
    for i in range(-3, 4): r.plate([(c + i * 1.2 - .42, Y + .64), (c + i * 1.2, Y + .16), (c + i * 1.2 + .42, Y + .64), (c + i * 1.2, Y + 1.12)], .2, GD, [[(c + i * 1.2 - .24, Y + .64), (c + i * 1.2, Y + .37), (c + i * 1.2 + .24, Y + .64), (c + i * 1.2, Y + .91)]], .12)
    c = PATCH['crown']
    r.box(c - 3.4, c + 3.4, Y, Y + 1.3, 0, SH)
    for y in (Y + .1, Y + .72): r.box(c - 3.4, c + 3.4, y - .09, y + .09, .2, GD)
    for i in range(-6, 7): u = c + i * .5; r.box(u - .06, u + .06, Y, Y + 1.25, .16, GD); r.bar((u - .2, Y + .95), (u + .2, Y + .95), .12, .16, GD); r.ball(u, Y + 1.12, .11, .1, GD)
    c = PATCH['dormer']
    house = [(c - .33, Y), (c + .33, Y), (c + .33, Y + 1.05), (c, Y + 1.75), (c - .33, Y + 1.05)]
    r.plate(house, 0, GD, [gothic(c, Y + .06, .46, 1.3)], .25, VO)
    c = PATCH['gablet']; r.plate([(c - .32, Y), (c + .32, Y), (c, Y + .95)], 0, GD, [[(c - .19, Y + .07), (c + .19, Y + .07), (c, Y + .66)]], .2, VO)
    c = PATCH['crocket']; r.box(c - .3, c + .3, .3, 4.9, 0, SE)
    for i in range(10): r.ball(c, .55 + i * .45, .2, 0, GD)
    return r


# ================================================================ photographing it
def shot(relief, centre, width, height, y0, over, path):
    """Orthographic passes, aliased and `over` times too large: ink (material), normal, near and far occlusion."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    me = bpy.data.meshes.new('face'); me.from_pydata(relief.v, [], relief.f); me.update()
    me.attributes.new('ink', 'FLOAT', 'FACE').data.foreach_set('value', np.array(relief.m, np.float32))
    ob = bpy.data.objects.new('face', me); sc = bpy.context.scene; sc.collection.objects.link(ob)
    mat = bpy.data.materials.new('pass'); mat.use_nodes = True; me.materials.append(mat); nt = mat.node_tree
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.use_denoising = False; sc.cycles.pixel_filter_type = 'BOX'; sc.cycles.filter_width = .01
    sc.render.film_transparent = True; sc.view_settings.view_transform = 'Raw'
    sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_depth = '32'; sc.render.image_settings.color_mode = 'RGBA'
    sc.render.resolution_x, sc.render.resolution_y = round(width * PX / SPAN * over), round(height * PX / SPAN * over)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
    cam.data.type = 'ORTHO'; cam.data.ortho_scale = max(width, height); cam.data.clip_end = 100
    cam.location = (centre, -50, y0 + height / 2); cam.rotation_euler = (math.pi / 2, 0, 0)
    out = {}
    for name, samples in (('ink', 1), ('normal', 1), ('near', 8), ('far', 8)):
        nt.nodes.clear(); o = nt.nodes.new('ShaderNodeOutputMaterial'); e = nt.nodes.new('ShaderNodeEmission'); nt.links.new(e.outputs[0], o.inputs[0])
        if name == 'ink': a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'ink'; nt.links.new(a.outputs['Fac'], e.inputs['Color'])
        elif name == 'normal': a = nt.nodes.new('ShaderNodeNewGeometry'); v = nt.nodes.new('ShaderNodeVectorMath'); v.operation = 'MULTIPLY_ADD'; v.inputs[1].default_value = v.inputs[2].default_value = (.5, .5, .5); nt.links.new(a.outputs['Normal'], v.inputs[0]); nt.links.new(v.outputs[0], e.inputs['Color'])
        else: a = nt.nodes.new('ShaderNodeAmbientOcclusion'); a.samples = 4; a.inputs['Distance'].default_value = {'near': .35, 'far': 2.2}[name]; nt.links.new(a.outputs['AO'], e.inputs['Color'])
        sc.cycles.samples = samples; sc.render.filepath = f'{path}_{name}.exr'; bpy.ops.render.render(write_still=True)
        im = bpy.data.images.load(f'{path}_{name}.exr'); im.colorspace_settings.name = 'Non-Color'
        px = np.empty(im.size[0] * im.size[1] * 4, np.float32); im.pixels.foreach_get(px); out[name] = px.reshape(im.size[1], im.size[0], 4)
    return out


def noise(shape, cells, rng):
    """Smooth value noise, cells = (rows, columns)."""
    g = rng.random((cells[0] + 2, cells[1] + 2)); y = np.linspace(0, cells[0], shape[0]); x = np.linspace(0, cells[1], shape[1])
    iy, ix = y.astype(int), x.astype(int); f = lambda t: t * t * (3 - 2 * t); fy, fx = f(y - iy)[:, None], f(x - ix)[None]
    a, b, c, d = g[iy][:, ix], g[iy][:, ix + 1], g[iy + 1][:, ix], g[iy + 1][:, ix + 1]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy


def paint(p, u0, y0, over, wall=True):
    """Passes -> linear colour, (ao, rough, metal), night light, coverage; still oversized."""
    ink = np.rint(p['ink'][..., 0]).astype(int).clip(0, len(INK) - 1); cover = p['ink'][..., 3] > .5; h, w = ink.shape; k = PX / SPAN * over
    rng = np.random.default_rng(3)
    U = u0 + (np.arange(w) + .5) / k; Yv = y0 + (np.arange(h) + .5) / k
    col = np.stack([srgb(COLOUR[n]) for n in INK])[ink].astype(np.float32)
    if wall:                                                                               # ashlar: blocks differ in tone and hue, some are new; rain runs down
        row = np.floor(Yv / .46).astype(int); jog = np.where(row % 2, .7, 0)[:, None]; cell = np.floor((U[None] + jog + 40) / 1.4).astype(int)
        table = rng.random((3, row.max() + 2, 70)); t = [table[i][row[:, None], cell] for i in range(3)]
        tone = 1 + .13 * (t[0] - .5); hue = (t[1] - .5)[..., None] * np.array([.02, 0, -.12]); fresh = (t[2] > .972)[..., None]
        streak = .9 + .16 * noise((h, w), (max(2, int(h / k / 5)), int(w / k * 3)), rng); cloud = .93 + .14 * noise((h, w), (max(2, int(h / k / 3)), max(2, int(w / k / 2.5))), rng)
        stone = col * (tone * streak * cloud)[..., None] * (1 + hue); stone = np.where(fresh, stone * np.array([1.36, 1.4, 1.5]), stone)
        col = np.where((ink == ST)[..., None], stone, col)
    near, far, up = p['near'][..., 0], p['far'][..., 0], p['normal'][..., 2] * 2 - 1
    soft = np.isin(ink, (ST, IR)); near = near.clip(0, 1) ** np.where(soft, 1.0, .75)
    col = col * (.42 + .58 * near)[..., None] * (1 + np.where(ink == ST, .1, .22) * up)[..., None]                    # hollows darker, the backs of mouldings lighter
    name = np.array(INK)[ink]
    lut = lambda d, base: np.array([d.get(n, base) for n in INK], np.float32)[ink]
    orm = np.stack([.35 + .65 * far, lut(ROUGH, .86), lut(METAL, 0)], -1)
    flood = np.interp(Yv, [0, 34], [.15, .10])[:, None, None] if wall else .1
    amber, night = srgb('#ffc46b'), np.zeros_like(col)
    night[...] = np.where((ink == ST)[..., None], (col + srgb(COLOUR['stone']) * .6) / 2, col) * flood   # half the relief: the day colour carries the rest
    for i, s in ((GL, .5), (VO, .3)): night[ink == i] = amber * s
    night[ink == SL] = srgb('#ffd9a0') * .45                                                # paler than the windows: two texels wide, saturated amber breaks up in ETC1S
    night[np.isin(ink, (GD, GT))] = col[np.isin(ink, (GD, GT))] * .16
    return col, orm, night, cover


def shrink(a, over): h, w = a.shape[0] // over, a.shape[1] // over; return a[:h * over, :w * over].reshape(h, over, w, over, -1).mean((1, 3))


def bleed(a, cover, steps=48):
    """Spread colour into the empty parts, so that no mip mixes background into an edge."""
    a = a.copy(); have = cover.copy()
    for _ in range(steps):
        if have.all(): break
        tot = np.zeros_like(a); n = np.zeros(have.shape, np.float32)
        for ax, sh in ((0, 1), (0, -1), (1, 1), (1, -1)):
            m = np.roll(have, sh, ax); tot += np.roll(a, sh, ax) * m[..., None]; n += m
        new = ~have & (n > 0); a[new] = tot[new] / n[new][:, None]; have |= new
    return a


def sheet(tmp, over=3):
    """The tower's half of the atlas: colour (linear), orm, night; PX x PX, row 0 at the bottom."""
    k = PX / SPAN; low = round(LOW * k); out = [np.zeros((PX, PX, 3), np.float32) for _ in range(3)]; cover = np.zeros((PX, PX), bool)
    face = shot(carve(), 0, 14.6, 96, 0, over, os.path.join(tmp, 'face')); got = [shrink(a.astype(np.float32), over) for a in paint(face, -7.3, 0, over)]
    for y0, y1, c in COLUMNS:
        half = 7.3 if c < 30 else 5.6; a, b = round(y0 * k), min(round((y0 + 35.3) * k), got[0].shape[0]); x = round((c - half) * k); l = round((7.3 - half) * k)
        b = min(b, a + PX - low); w = min(round(half * 2 * k), PX - x)
        for o, g in zip(out, got): o[low:low + b - a, x:x + w] = g[a:b, l:l + w]
        cover[low:low + b - a, x:x + w] = got[3][a:b, l:l + w, 0] > .99
    strip = shot(pieces(), SPAN / 2, SPAN, LOW, 0, over, os.path.join(tmp, 'strip')); got = [shrink(a.astype(np.float32), over) for a in paint(strip, 0, 0, over, wall=False)]
    h = min(low, got[0].shape[0]); w = min(PX, got[0].shape[1])
    for o, g in zip(out, got): o[:h, :w] = g[:h, :w]
    cover[:h, :w] = got[3][:h, :w, 0] > .99
    for n in SWATCH:
        x = round(swatch_x(n) * k); s = (slice(4, low - 4), slice(x - 12, x + 12)); c = srgb(COLOUR[n]); cover[s] = True
        out[0][s] = c; out[1][s] = (1, ROUGH.get(n, .86), METAL.get(n, 0)); out[2][s] = {'core': srgb('#ffc46b') * .5, 'void': srgb('#ffc46b') * .3, 'gold': c * .16}.get(n, c * .1)
    return [bleed(o, cover) for o in out]


# ================================================================ the tower the site draws
class Light:
    """Triangles and quads with their place on the sheet. ink: 'wall' (its own place on the face), a swatch, or (piece, origin u, origin y)."""
    def __init__(s, x, z): s.x, s.z, s.v, s.f, s.uv = x, z, [], [], []

    def on(s, side, u, y, d): N, U = SIDES[side]; return (s.x + (N[0] * d + U[0] * u) * H, y * M, s.z + (N[2] * d + U[2] * u) * H)

    def spot(s, ink, pts):
        if ink == 'wall':
            top = max(p[1] for p in pts); y0, _, c = next(q for q in COLUMNS if top <= q[1] + 1e-6); at = [(c + u, LOW + y - y0) for u, y, _ in pts]
        elif isinstance(ink, str): at = [(swatch_x(ink), LOW / 2)] * len(pts)
        else: name, uc, yc = ink; at = [(PATCH[name] + u - uc, .5 + y - yc) for u, y, _ in pts]
        return [(a / SPAN / 2, b / SPAN) for a, b in at]                                     # the tower owns the left half of the atlas

    def put(s, side, pts, ink, at=None, to=(0, 0, 1)):
        """pts = [(u, y, d)] in order round the edge; `to` = the way the piece looks, which settles the winding."""
        at = at or s.spot(ink, pts); a, b, c = (np.array(pts[i], float) for i in (0, 1, 2)); n = np.cross(b - a, c - b)
        if len(pts) > 3 and np.linalg.norm(n) < 1e-9: n = np.cross(c - b, np.array(pts[3]) - c)
        if n @ np.array(to) < 0: pts, at = pts[::-1], at[::-1]
        i = len(s.v); w = [s.on(side, *p) for p in pts]; s.v += [(x, -z, y) for x, y, z in w]; s.f.append(list(range(i, i + len(pts)))); s.uv.append(at)

    def front(s, side, u0, u1, y0, y1, d, ink='wall', d1=None): e = d if d1 is None else d1; s.put(side, [(u0, y0, d), (u1, y0, d), (u1, y1, e), (u0, y1, e)], ink)

    def ledge(s, side, a, b, y, ink, up=True):
        """Mitred strip between half widths a (outer) and b (inner) at height y."""
        s.put(side, [(-a, y, a), (a, y, a), (b, y, b), (-b, y, b)], ink, to=(0, 1 if up else -1, 0))

    def post(s, side, u, d, w, y0, y1, ink, tip=0, tipink=None):
        """Square post at (u, d), w wide, with a pyramid of height `tip`."""
        h = w / 2; c = [(u - h, d + h), (u + h, d + h), (u + h, d - h), (u - h, d - h)]
        for i in range(4):
            a, b = c[i], c[(i + 1) % 4]; to = ((a[0] + b[0]) / 2 - u, 0, (a[1] + b[1]) / 2 - d); s.put(side, [(a[0], y0, a[1]), (b[0], y0, b[1]), (b[0], y1, b[1]), (a[0], y1, a[1])], ink, to=to)
            if tip: s.put(side, [(a[0], y1, a[1]), (b[0], y1, b[1]), (u, y1 + tip, d)], tipink or ink, to=to)

    def hip(s, side, profile, w, reach):
        """Gilded crockets up the right-hand hip of a side: a narrow roof over the edge."""
        c = PATCH['crocket']; run = 0
        for (y0, a), (y1, b) in zip(profile, profile[1:]):
            l = math.hypot(y1 - y0, (a - b) * 1.4); at = [((c + e) / SPAN / 2, (.4 + (run + t) % 4.3) / SPAN) for e, t in ((-.12, 0), (.12, 0), (.12, min(l, 4.2)), (-.12, min(l, 4.2)))]
            s.put(side, [(a - w, y0, a + .02), (a + reach, y0, a + reach), (b + reach, y1, b + reach), (b - w, y1, b + .02)], None, at)
            s.put(side, [(a + .02, y0, a - w), (a + reach, y0, a + reach), (b + reach, y1, b + reach), (b + .02, y1, b - w)], None, at, to=(1, 0, 0))
            run += l


def light(x, z):
    s = Light(x, z)
    for side in range(4):
        F = lambda *a, **k: s.front(side, *a, **k); L = lambda *a, **k: s.ledge(side, *a, **k)
        F(-6.6, 6.6, 0, 1.3, 6.6); L(6.6, 5.95, 1.3, 'ashlar')
        for y0, y1, e in ((1.3, 17.3, FOOT), (17.3, 29.6, SHAFT), (29.6, 47.3, SHAFT)):
            F(-FIELD, FIELD, y0, y1, 5.95); F(-e, -FIELD, y0, y1, e); F(FIELD, e, y0, y1, e)
            for q in (-1, 1): s.put(side, [(q * FIELD, y0, e), (q * FIELD, y0, 5.95), (q * FIELD, y1, 5.95), (q * FIELD, y1, e)], 'wall', to=(-q, 0, 0))
        for y in STRINGS:
            e = (FOOT if y <= 17.3 else SHAFT) + .1; lo, hi = (y - .25, y + .15) if y != 29.6 else (y - .4, y)
            F(-e, e, lo, hi, e); L(e, 5.95, hi, 'ashlar'); L(e, 5.95, lo, 'shade', up=False)
        F(-6.2, 6.2, 47.3, 48.15, 6.25, d1=6.7); F(-6.75, 6.75, 48.15, 48.6, 6.75); L(6.75, STAGE, 48.6, 'stone')
        F(-STAGE, STAGE, 48.6, 50.35, STAGE); F(-FRAME, FRAME, 50.35, 50.95, FRAME); L(FRAME, STAGE, 50.95, 'stone'); L(FRAME, STAGE, 50.35, 'shade', up=False)
        # clock: stone piers, the gilded frame standing proud of them, a deep gold ring; the site hangs the dial inside it
        F(-STAGE, -4.62, 50.95, 59.1, STAGE); F(4.62, STAGE, 50.95, 59.1, STAGE)
        for q in (-1, 1): s.put(side, [(q * 4.62, 50.95, STAGE), (q * 4.62, 50.95, FRAME + .1), (q * 4.62, 59.1, FRAME + .1), (q * 4.62, 59.1, STAGE)], 'bronze', to=(q, 0, 0))
        n = 28; hole = circle(0, DIAL_Y, 3.62, n); outer = [(-4.62, 50.95), (4.62, 50.95), (4.62, 59.1), (-4.62, 59.1)]; flat = outer + hole
        for t in geometry.tessellate_polygon([[Vector((*p, 0)) for p in outer], [Vector((*p, 0)) for p in hole]]):
            s.put(side, [(*flat[i], FRAME + .1) for i in t], 'wall')
        for i in range(n):
            a, b = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n; p = lambda r, t, d: (r * math.cos(t), DIAL_Y + r * math.sin(t), d)
            out = (math.cos((a + b) / 2), math.sin((a + b) / 2), 0)
            s.put(side, [p(3.72, a, FRAME + .1), p(3.72, b, FRAME + .1), p(3.66, b, FRAME + .28), p(3.66, a, FRAME + .28)], 'gold', to=out)
            s.put(side, [p(3.66, a, FRAME + .28), p(3.66, b, FRAME + .28), p(DIAL_R, b, FRAME + .24), p(DIAL_R, a, FRAME + .24)], 'gold')
            s.put(side, [p(DIAL_R, a, FRAME + .24), p(DIAL_R, b, FRAME + .24), p(DIAL_R, b, STAGE), p(DIAL_R, a, STAGE)], 'bronze', to=tuple(-c for c in out))
        e = FRAME + .12; F(-e, e, 59.1, 59.75, e); L(e, BELFRY, 59.75, 'lead'); L(e, STAGE, 59.1, 'shade', up=False)
        for d, q in ((e - .1, 1), (e - .3, -1)): s.put(side, [(-d, 59.75, d), (d, 59.75, d), (d, 61.05, d), (-d, 61.05, d)], ('rail', 0, 59.75), to=(0, 0, q))
        L(e - .1, e - .3, 61.05, 'stone')
        for i in range(-3, 4): s.post(side, i * 1.2, e - .2, .3, 61.05, 61.1, 'gold', .55)
        for q in (-1, 1): s.post(side, q * 4.35, e - .15, .42, 59.7, 61.7, 'gold', .8)
        s.post(side, 6.62, 6.62, .62, 59.7, 62.7, 'stone', 1.3, 'gold')
        # belfry
        w = .74; holes = [gothic(k * 1.15, 59.9, w, 3.35, 3) for k in range(-3, 4)]; outer = [(-BELFRY, 59.75), (BELFRY, 59.75), (BELFRY, 63.8), (-BELFRY, 63.8)]; flat = outer + [p for h in holes for p in h]
        for t in geometry.tessellate_polygon([[Vector((*p, 0)) for p in lp] for lp in (outer, *holes)]):
            s.put(side, [(*flat[i], BELFRY) for i in t], 'wall')
        for h in holes:
            uc = sum(p[0] for p in h) / len(h); yc = sum(p[1] for p in h) / len(h)
            for i in range(1, len(h)): a, b = h[i], h[(i + 1) % len(h)]; s.put(side, [(*b, BELFRY - .8), (*a, BELFRY - .8), (*a, BELFRY), (*b, BELFRY)], 'ashlar', to=(uc - (a[0] + b[0]) / 2, yc - (a[1] + b[1]) / 2, 0))
            s.put(side, [(*p, BELFRY - .8) for p in h], 'wall')
        F(-5.7, 5.7, 63.8, 64.4, 5.7); L(5.7, 5.4, 63.8, 'shade', up=False); F(-5.85, 5.85, 64.4, 64.9, 5.85); L(5.85, 5.7, 64.4, 'shade', up=False)
        # lower roof: four dormers, then three
        for (y0, a), (y1, b) in zip(ROOF, ROOF[1:]): s.put(side, [(-a, y0, a), (a, y0, a), (b, y1, b), (-b, y1, b)], 'wall')
        for y, row in ((66.0, (-3.2, -1.1, 1.1, 3.2)), (68.4, (-1.95, 0, 1.95))):
            for u in row:
                d = hw(ROOF, y) + .12; r = .33; back = hw(ROOF, y + 1.05); ridge = hw(ROOF, y + 1.75)
                s.put(side, [(u - r, y, d), (u + r, y, d), (u + r, y + 1.05, d), (u, y + 1.75, d), (u - r, y + 1.05, d)], ('dormer', u, y))
                for q in (-1, 1):
                    s.put(side, [(u + q * r, y, d), (u + q * r, y, d - .12), (u + q * r, y + 1.05, back), (u + q * r, y + 1.05, d)], 'bronze', to=(q, 0, 0))
                    s.put(side, [(u + q * r, y + 1.05, d), (u + q * r, y + 1.05, back), (u, y + 1.75, ridge), (u, y + 1.75, d)], 'iron', to=(q, .5, 0))
        s.hip(side, ROOF, .2, .08)
        s.post(side, 5.55, 5.55, .13, 64.9, 69.4, 'seam', .5, 'gold')                       # weather vane
        for y, w, t in ((68.2, .85, .5), (69.25, .4, .18)):
            for q in (1, -1):
                s.put(side, [(5.55 - w / 2, y, 5.55), (5.55 + w / 2, y, 5.55), (5.55 + w / 2, y + t, 5.55), (5.55 - w / 2, y + t, 5.55)], 'gold', to=(0, 0, q))
                s.put(side, [(5.55, y, 5.55 - w / 2), (5.55, y, 5.55 + w / 2), (5.55, y + t, 5.55 + w / 2), (5.55, y + t, 5.55 - w / 2)], 'gold', to=(q, 0, 0))
        # lantern
        L(3.35, 1.4, 71.7, 'lead')
        for d, q in ((3.4, 1), (3.25, -1)): s.put(side, [(-d, 71.7, d), (d, 71.7, d), (d, 72.95, d), (-d, 72.95, d)], ('crown', 0, 71.7), to=(0, 0, q))
        for u, w in ((.415, .3), (1.245, .3)):
            for q in (-1, 1): s.post(side, q * u, 2.9, w, 71.7, 75, 'gold')
        F(-3.04, -2.05, 71.7, 75, 3.04); F(2.05, 3.04, 71.7, 75, 3.04)
        for q in (-1, 1): s.put(side, [(q * 2.05, 71.7, 3.04), (q * 2.05, 71.7, 2.05), (q * 2.05, 75, 2.05), (q * 2.05, 75, 3.04)], 'bronze', to=(-q, 0, 0))
        F(-1.4, 1.4, 71.7, 75, 1.4, 'core'); F(-3.08, 3.08, 75, 76.1, 3.08)
        F(-3.25, 3.25, 76.1, 76.8, 3.25); L(3.25, 3.0, 76.1, 'shade', up=False)
        crest = [(76.8, 3.25), (77.8, 2.52)]
        for (y0, a), (y1, b) in zip(crest, crest[1:]): s.put(side, [(-a, y0, a), (a, y0, a), (b, y1, b), (-b, y1, b)], 'wall')
        for (y0, a), (y1, b) in zip(SPIRE, SPIRE[1:]): s.put(side, [(-a, y0, a), (a, y0, a), (b, y1, b), (-b, y1, b)], 'wall')
        for y, row, k in ((79.6, (-1.2, 0, 1.2), 1), (82.3, (-.58, .58), 1), (85.0, (0,), 1), (87.6, (0,), .7)):
            for u in row:
                d = hw(SPIRE, y) + .08; r = .28 * k; t = .95 * k; peak = hw(SPIRE, y + t)
                s.put(side, [(u - r, y, d), (u + r, y, d), (u, y + t, d)], None, [((PATCH['gablet'] + a) / SPAN / 2, (.5 + b) / SPAN) for a, b in ((-.32, 0), (.32, 0), (0, .95))])
                for q in (-1, 1): s.put(side, [(u + q * r, y, d), (u + q * r, y, d - .1), (u, y + t, peak - .05), (u, y + t, d)], 'iron', to=(q, .3, 0))
        s.hip(side, SPIRE, .13, .06)
        s.post(side, 3.2, 3.2, .3, 71.7, 77.4, 'gold'); s.post(side, 3.2, 3.2, .12, 77.4, 80.9, 'seam', .5, 'gold')
        for q in (1, -1): s.put(side, [(2.95, 80.1, 3.2), (3.45, 80.1, 3.2), (3.45, 80.3, 3.2), (2.95, 80.3, 3.2)], 'gold', to=(0, 0, q))
        # crown of the spire, one quarter per side
        for (y0, a), (y1, b) in zip([(89.4, .32), (90.3, .32), (90.75, .62), (91.15, .55), (91.3, .15)], [(90.3, .32), (90.75, .62), (91.15, .55), (91.3, .15), (94.1, .13)]): s.put(side, [(-a, y0, a), (a, y0, a), (b, y1, b), (-b, y1, b)], 'gold')
        for y, w, t in ((92.2, .95, .3), (92.95, .6, .24), (94.85, .3, .13)):                # branches, both ways round
            for q in (1, -1): s.put(side, [(0, y, .001), (w, y + t * 1.6, .001), (w, y + t * 2.6, .001), (0, y + t, .001)], 'gold', to=(0, 0, q))
        for (y0, a), (y1, b) in zip([(93.95, .08), (94.3, .38)], [(94.3, .38), (94.68, .09)]): s.put(side, [(-a, y0, a), (a, y0, a), (b, y1, b), (-b, y1, b)], 'gold')
        s.put(side, [(-.1, 94.6, .1), (.1, 94.6, .1), (.08, TIP, .08), (-.08, TIP, .08)], 'gold')
    return s


def tower_object(x, z):
    s = light(x, z); me = bpy.data.meshes.new('ElizabethTower'); me.from_pydata(s.v, [], s.f); me.update()
    lay = me.uv_layers.new(name='UVMap').data
    for pl, uv in zip(me.polygons, s.uv):
        for i, t in zip(pl.loop_indices, uv): lay[i].uv = t
    ob = bpy.data.objects.new('ElizabethTower', me); bpy.context.scene.collection.objects.link(ob); me.calc_loop_triangles()
    print('TOWER', len(me.loop_triangles), 'triangles')
    return ob
