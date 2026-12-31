"""The bronze of the Duke of Wellington, Glasgow: horse, rider and tack as volumes of clay (clay.py).

Every number is a measurement: the owner's seven photographs were solved together (README, "Measuring"), which gives each point a real position.
Axes: x towards the horse's nose, y up, z to the horse's right. Unit: 5.4 = length of the plinth's bronze garland. Hooves stand on y = GROUND.
"""
import numpy as np
from clay import Clay, Frame, along, polygon, unit

GROUND = .40
MID = -.03          # the horse's middle plane
TURN = np.radians(28)   # the head looks to the horse's left
CONE = np.array([-.250, 6.610, MID])   # middle of the cone's foot, resting at the height of the brows (mean of the photographs)
_t, _l = np.radians(4.0), np.radians(-2.5)   # tilted back and a little to one side, as someone left it
CONE_AXES = np.array([[np.cos(_t), -np.sin(_t), 0], [np.sin(_t), np.cos(_t), 0], [0, 0, 1]]) @ np.array([[1, 0, 0], [0, np.cos(_l), -np.sin(_l)], [0, np.sin(_l), np.cos(_l)]])
def cone_radius(y): return .268 - (.268 - .062) * (y - .08) / (1.545 - .08)


HEAD = Frame((2.62, 5.58, -.26), [(np.cos(TURN), 0, -np.sin(TURN)), (0, 1, 0), (np.sin(TURN), 0, np.cos(TURN))])   # origin: between the eyes


def horse(c):
    # trunk: spine of ellipses, narrower at the back than at the belly
    c.tube([(-1.95, 3.62, MID, .52, .46, -.1), (-1.62, 3.56, MID, .84, .62, -.1), (-1.20, 3.50, MID, .94, .67, -.12), (-.70, 3.53, MID, .92, .69, -.12), (-.20, 3.50, MID, .89, .70, -.12),
            (.30, 3.48, MID, .90, .69, -.12), (.80, 3.52, MID, .97, .65, -.15), (1.25, 3.56, MID, 1.0, .60, -.2), (1.62, 3.48, MID, .90, .54, -.1), (1.90, 3.42, MID, .64, .42)], k=.0, steps=5, cap=.7)
    # neck: nearly upright in front, a full arch behind
    c.tube([(1.28, 3.75, MID, .80, .50, -.10), (1.53, 4.20, MID + .01, .66, .42, -.30), (1.67, 4.60, MID + .05, .54, .35, -.45), (1.755, 5.00, MID + .09, .465, .305, -.5),
            (1.855, 5.35, MID + .09, .395, .262, -.45), (2.02, 5.60, MID + .03, .30, .222, -.35), (2.20, 5.76, MID - .07, .215, .19, -.2)], k=.22, steps=8)
    # hindquarters
    c.blob((-1.62, 3.78, MID + .30), (.62, .62, .38), .22); c.blob((-1.62, 3.78, MID - .30), (.62, .62, .38), .22)
    c.blob((-1.89, 3.42, MID + .27), (.26, .64, .27), .16, axes=[(1, .1, 0), (-.1, 1, 0), (0, 0, 1)]); c.blob((-1.92, 3.40, MID - .27), (.26, .66, .27), .16)
    c.blob((-1.48, 3.02, .40), (.50, .66, .27), .2, axes=[(1, .25, 0), (-.25, 1, 0), (0, 0, 1)]); c.blob((-1.68, 3.02, -.45), (.48, .66, .27), .2, axes=[(1, .15, 0), (-.15, 1, 0), (0, 0, 1)])
    c.blob((-1.12, 2.78, .42), (.24, .26, .20), .2); c.blob((-1.32, 2.76, -.47), (.24, .26, .20), .2)      # stifles
    # shoulders, upper arms, breast
    for s in (1, -1):
        c.blob((1.38, 3.62, MID + s * .40), (.36, .74, .25), .2, axes=[(.9, -.42, 0), (.42, .9, 0), (0, 0, 1)])
        c.blob((1.32, 3.02, MID + s * .42), (.44, .34, .22), .18, axes=[(1, -.25, 0), (.25, 1, 0), (0, 0, 1)])
        c.blob((1.79, 3.38, MID + s * .30), (.27, .36, .24), .16)
        c.blob((1.93, 3.05, MID + s * .185), (.20, .33, .185), .06)
    legs(c)
    head(c)


def legs(c):
    # x, y, z, half depth, half width; read off photographs 9, 10 and 12, widths off 7 and 13
    c.tube([(-1.40, 2.95, .42, .40, .24), (-1.46, 2.62, .39, .32, .215), (-1.53, 2.34, .35, .265, .185), (-1.60, 2.06, .31, .235, .155), (-1.655, 1.84, .28, .195, .14), (-1.655, 1.70, .27, .165, .132), (-1.63, 1.52, .26, .125, .11),
            (-1.60, 1.33, .255, .105, .086), (-1.555, 1.05, .25, .093, .082), (-1.50, .88, .25, .115, .108), (-1.44, .75, .25, .112, .10), (-1.375, .64, .25, .125, .118)], k=.14, steps=5)
    c.tube([(-1.60, 2.95, -.46, .40, .24), (-1.70, 2.62, -.45, .32, .215), (-1.86, 2.36, -.43, .26, .185), (-2.00, 2.12, -.41, .225, .155), (-2.125, 1.88, -.39, .205, .14), (-2.17, 1.74, -.385, .175, .132), (-2.205, 1.58, -.38, .135, .11),
            (-2.235, 1.36, -.37, .108, .086), (-2.25, 1.08, -.36, .10, .082), (-2.25, .90, -.355, .12, .108), (-2.21, .76, -.355, .112, .10), (-2.155, .64, -.355, .122, .118)], k=.14, steps=5)
    c.tube([(1.38, 3.00, .38, .34, .22), (1.43, 2.72, .37, .275, .20), (1.43, 2.45, .36, .225, .178), (1.42, 2.16, .345, .19, .152), (1.42, 1.86, .33, .152, .142), (1.425, 1.66, .33, .142, .148), (1.415, 1.52, .325, .125, .13),
            (1.405, 1.34, .32, .097, .09), (1.395, 1.08, .315, .092, .084), (1.40, .90, .31, .115, .112), (1.45, .76, .305, .108, .10), (1.515, .64, .30, .122, .125)], k=.12, steps=5)
    c.tube([(1.48, 3.00, -.43, .34, .22), (1.53, 2.72, -.42, .275, .20), (1.555, 2.45, -.41, .225, .178), (1.58, 2.16, -.40, .19, .152), (1.61, 1.86, -.395, .152, .142), (1.645, 1.66, -.39, .142, .148), (1.65, 1.52, -.385, .125, .13),
            (1.65, 1.34, -.38, .097, .09), (1.665, 1.08, -.37, .092, .084), (1.70, .90, -.36, .115, .112), (1.765, .76, -.36, .108, .10), (1.835, .64, -.36, .122, .125)], k=.12, steps=5)
    # points of the hocks, tendons behind the cannons, ergots
    for x, y, z in ((-1.79, 1.86, .28), (-2.28, 1.89, -.39)): c.blob((x, y, z), (.075, .15, .07), .10, axes=[(1, .25, 0), (-.25, 1, 0), (0, 0, 1)])
    for x, y, z in ((-1.60, .80, .25), (-2.345, .80, -.355), (1.29, .80, .31), (1.59, .80, -.36)): c.blob((x, y, z), (.055, .07, .055), .06)
    # hooves: a flare that slopes forward, cut flat by the ground
    for x, z, w in ((-1.375, .25, .175), (-2.155, -.355, .175), (1.515, .30, .19), (1.835, -.36, .19)):
        c.tube([(x + .01, .645, z, .145, w * .80), (x + .075, .52, z, .178, w * .92), (x + .135, .30, z, .215, w)], k=.012, steps=3, cap=.35)


def head(c):
    f = HEAD
    c.blob((-.16, .10, 0), (.30, .25, .235), .16, frame=f)                                                               # skull
    c.tube([(-.14, -.16, 0, .37, .215, .1), (.02, -.27, 0, .335, .205, .1), (.17, -.385, 0, .27, .185, .05), (.36, -.50, 0, .225, .158), (.52, -.575, 0, .185, .155), (.60, -.60, 0, .15, .15)], k=.10, frame=f, steps=5, cap=.7)
    for s in (1, -1):
        c.blob((-.22, -.27, s * .15), (.25, .29, .095), .09, frame=f, axes=[(1, -.35, 0), (.35, 1, 0), (0, 0, 1)])         # jaw
        c.blob((-.01, .050, s * .225), (.150, .085, .080), .07, frame=f, axes=[(1, -.45, 0), (.45, 1, 0), (0, 0, 1)])      # brow
        c.blob((.015, -.015, s * .285), (.088, .066, .05), .02, frame=f, axes=[(1, -.45, .12 * s), (.45, 1, 0), (-.12 * s, 0, 1)], cut=True)   # socket, eye and lids
        c.blob((.012, -.012, s * .254), (.066, .062, .066), .004, frame=f)
        for up, y1 in ((1, .052), (-1, -.062)): c.tube([(-.090, .030, s * .262, .016, .018), (.0, .0 + y1 * 1.12, s * .296, .020, .024), (.092, -.052, s * .258, .016, .018)], k=.012, frame=f, steps=6)
        c.tube([(.08, -.12, s * .235, .035, .03), (.22, -.27, s * .205, .032, .028), (.36, -.40, s * .17, .022, .02)], k=.07, frame=f, steps=4)   # ridge of the cheek
        c.blob((.605, -.485, s * .118), (.125, .115, .088), .05, frame=f, axes=[(1, -.6, 0), (.6, 1, 0), (0, 0, 1)])       # nostril and its hole
        c.blob((.675, -.500, s * .160), (.075, .082, .058), .018, frame=f, axes=[(1, -.5, .35 * s), (.5, 1, 0), (-.35 * s, 0, 1)], cut=True)
        # ears: upright leaves, hollow in front
        c.tube([(-.20, .20, s * .135, .070, .075), (-.19, .33, s * .160, .066, .092), (-.13, .45, s * .190, .050, .072), (-.05, .57, s * .212, .012, .014)], k=.05, frame=f, steps=6)
        c.tube([(-.115, .27, s * .150, .035, .050), (-.105, .36, s * .168, .036, .056), (-.070, .46, s * .195, .022, .034)], k=.015, frame=f, steps=5, cut=True)
    c.blob((.47, -.695, 0), (.125, .072, .105), .06, frame=f)                                                               # lower lip and chin
    c.tube([(.74, -.648, 0, .009, .13), (.58, -.655, 0, .009, .165), (.42, -.630, 0, .009, .18)], k=.012, frame=f, steps=3, cut=True)   # the line of the mouth


# the arch of the neck, from the poll to the withers; the mane parts there and falls on the horse's right
CREST = [(2.20, 5.98), (1.95, 5.87), (1.72, 5.70), (1.53, 5.48), (1.39, 5.26), (1.28, 4.98), (1.19, 4.74), (1.16, 4.52), (1.28, 4.24), (1.50, 3.96), (1.66, 3.84)]


def side_of(c, base, x, y):
    """How far to the right the body reaches at x, y."""
    sl, X, Y, Z = c.box((x, y, 0), (x, y, 1.6)); d = base[sl][0, 0]; return float(Z[0, 0][np.nonzero(d < 0)[0].max()]) if (d < 0).any() else .1


def mane(c):
    base = c.f.copy(); front = [(2.16, 5.80), (1.985, 5.72), (1.89, 5.42), (1.83, 5.08), (1.775, 4.70), (1.79, 4.30), (1.72, 3.86)]
    sl, X, Y, Z = c.box((.95, 3.6, -.1), (2.4, 6.15, 1.0)); x, y = X[:, :, 0], Y[:, :, 0]; P = polygon(x, y, CREST + front[::-1]); d, s = along(x, y, CREST); e, _ = along(x, y, front)
    v = d / (d + e + 1e-3) + .022 * np.sin(s * 5.1) * np.clip(s, 0, 1) + .010 * np.sin(s * 13 + 1.7)                      # 0 at the crest, 1 at the front edge: locks follow it
    lock = np.sqrt(np.abs(np.sin(np.pi * (v * 4.6 + .12)))); fine = np.abs(np.sin(np.pi * (v * 15 + .35 * np.sin(s * 3.3))))
    T = (.040 + .070 * lock + .020 * fine) * np.clip(s / .30, .5, 1) * np.clip((s - 3.05) / -.55, .25, 1); T = np.where(v > .93, T * np.clip((1.02 - v) / .09, .3, 1), T)
    c.put(sl, np.maximum(np.maximum(base[sl] - T[:, :, None].astype(np.float32), P[:, :, None].astype(np.float32)), MID + .02 - Z) * .85, .012)
    # two heavy locks in front, their tips free; a thin roll along the crest; the forelock over the left of the brow
    for q in ([(2.02, 5.80, .05, .045), (1.92, 5.52, .075, .05), (1.87, 5.12, .075, .052), (1.80, 4.66, .070, .05), (1.80, 4.24, .055, .042), (1.74, 3.88, .014, .014)],
              [(1.88, 5.74, .05, .04), (1.77, 5.42, .07, .045), (1.71, 5.02, .075, .05), (1.655, 4.58, .070, .05), (1.665, 4.18, .055, .042), (1.64, 3.80, .014, .014)]):
        c.tube([(x, y, side_of(c, base, x, y) + .02, a, b) for x, y, a, b in q], k=.02, steps=6)
    c.tube([(q[0] - .015, q[1] + .01, MID + z, .045, .07) for q, z in zip(CREST[:7], (-.05, .0, .05, .08, .09, .08, .06))], k=.03, steps=4)
    for i, (l0, l1, l2, w) in enumerate(((-.04, -.10, -.13, .055), (-.08, -.16, -.20, .050), (.01, -.04, -.07, .045), (-.12, -.215, -.255, .045))):
        c.tube([(-.30, .37, l0, .04, w * .8), (-.10, .355, (l0 + l1) / 2, .042, w), (.03, .25, l1, .036, w), (.075 - .03 * i, .10 - .05 * i, l2, .018, w * .5)], k=.015, frame=HEAD, steps=5)


def tail(c):
    path = np.array([(-1.86, 4.29, -.10, .11, .12), (-2.05, 4.32, -.10, .13, .15), (-2.28, 4.31, -.10, .165, .21), (-2.52, 4.22, -.11, .215, .265), (-2.72, 4.05, -.12, .235, .29), (-2.82, 3.80, -.14, .235, .30),
                     (-2.88, 3.50, -.16, .205, .29), (-2.90, 3.20, -.18, .165, .25), (-2.89, 2.95, -.20, .11, .17), (-2.87, 2.76, -.22, .03, .05)])
    path[:, 4] *= .86; path[:, 2] += .03
    c.tube([(*p[:3], p[3] * .82, p[4] * .82) for p in path], k=.05, steps=6)
    rng = np.random.default_rng(5); n = 15
    for i in range(n):                                              # locks round the core, each with its own tip
        a = 2 * np.pi * i / n + rng.uniform(-.12, .12); last = rng.integers(7, 10) if np.cos(a) < .3 else rng.integers(6, 9); pts = []
        for j, p in enumerate(path[:last + 1]):
            t = unit(path[min(j + 1, 9)][:3] - path[max(j - 1, 0)][:3]); u = np.cross((0, 0, 1), t); e = 1 - .85 * max(0, j - last + 2) / 2
            tw = a + .22 * np.sin(j * .9 + i); r = .17 * (p[3] + p[4]) * (.55 if j < 1 else 1) * e
            pts.append((*(p[:3] + u * p[3] * .80 * np.cos(tw) + np.array((0, 0, 1)) * p[4] * .80 * np.sin(tw)), max(r, .012), max(r * .95, .012)))
        c.tube(pts, k=.008, steps=5)


def tack(c):
    """Bridle, breast strap, crupper, the pistol holsters in front of the saddle and the laced cloth under it."""
    body = c.f.copy()
    # crupper along the spine with its stud, breast strap with the heart, girth
    c.strap(body, (0, 0, MID), (0, 0, 1), .032, .022, (-1.98, 4.1, -.4), (-.55, 4.7, .3)); c.blob((-1.05, 4.50, MID), (.075, .065, .06), .02)
    c.strap(body, (1.20, 4.02, 0), (.607, .795, 0), .050, .030, (1.0, 3.0, -.85), (2.5, 4.2, .85))
    c.blob((2.165, 3.30, MID), (.05, .115, .115), .012); c.blob((2.165, 3.20, MID), (.045, .12, .06), .02)
    f = HEAD; h = lambda a, b: (np.minimum(f.pt(a), f.pt(b)) - .32, np.maximum(f.pt(a), f.pt(b)) + .32)
    def band(p, n, half, t, a, b, **k): c.strap(body, f.pt(p), f.vec(n), half, t, *h(a, b), **k)
    band((.32, -.13, 0), (.894, -.447, 0), .030, .030, (.12, -.45, -.1), (.34, -.12, .1))                                  # noseband
    band((.0, .27, 0), (.50, -.866, 0), .028, .028, (-.12, .20, -.05), (-.02, .28, .05))                                   # browband
    band((-.30, .02, 0), (.98, .17, 0), .026, .028, (-.36, -.45, -.1), (-.28, .1, .1))                                     # throat strap
    for s in (1, -1):   # cheek pieces with their chain, curb bit
        c.tube([(-.20, .16, s * .225, .034, .022), (-.02, -.10, s * .250, .034, .024), (.16, -.34, s * .222, .034, .024), (.34, -.57, s * .180, .034, .022)], k=.01, frame=f, steps=6)
        for t in np.linspace(.04, .96, 14): c.blob(np.array((-.20, .16, s * .243)) * (1 - t) + np.array((.34, -.57, s * .200)) * t + (0, 0, s * .040 * np.sin(t * np.pi)), (.046, .016, .020), .006, frame=f, axes=[(.72, .60, 0), (-.60, .72, 0), (0, 0, 1)])
        c.blob((.36, -.60, s * .185), (.05, .05, .03), .01, frame=f)
        c.tube([(.36, -.56, s * .20, .016, .016), (.37, -.72, s * .20, .016, .016), (.33, -.86, s * .20, .015, .015), (.37, -.92, s * .20, .015, .015)], k=.006, frame=f, steps=4)
    # holsters under their caps
    for s in (1, -1): c.blob((.76, 4.50, s * .36), (.37, .37, .31), .05)
    c.blob((.50, 4.56, MID), (.34, .26, .36), .1)
    roll = c.f.copy()
    for s in (1, -1):
        c.strap(roll, (.80, 4.5, s * .4), (.86, .50, 0), .040, .026, (.30, 4.05, min(s * .12, s * .8)), (1.15, 4.95, max(s * .12, s * .8)))
        for i, (x0, y0, x1, y1) in enumerate(((.55, 4.80, .98, 4.36), (.46, 4.66, .86, 4.22), (.68, 4.86, 1.08, 4.50))):
            c.tube([(x0, y0, MID + s * .44, .030, .026), ((x0 + x1) / 2, (y0 + y1) / 2 + .05, MID + s * .635, .034, .024), (x1, y1, MID + s * .60, .018, .018)], k=.07, steps=5)
    body = c.f.copy()
    step = lambda v, a, b: np.clip((v - a) / (b - a), 0, 1)
    rear = lambda x, y: .44 * step(y, 3.95, 2.75) ** 1.3 * step(x, .25, -.55)
    ripple = lambda x, y: (.026 * np.sin(x * 8 + y * 2.4) + .012 * np.sin(x * 17 - y * 4 + 1)) * step(y, 4.0, 3.0) * step(x, .3, -.2)
    for s in (1, -1):
        c.drape(body, s, [(-.62, 4.60), (-.72, 4.30), (-.78, 4.02), (-.86, 3.64), (-.98, 3.30), (-1.07, 3.02), (-1.03, 2.79), (-.86, 2.68), (-.62, 2.75), (-.38, 2.92), (-.10, 3.08), (.25, 3.15), (.62, 3.12),
                          (.95, 3.13), (1.17, 3.22), (1.28, 3.42), (1.20, 3.62), (1.05, 4.00), (1.00, 4.50), (.5, 4.70)], .036, flare=rear, lace=.016, lace_w=.15, fold=ripple)
        # the holster's own flap in front, its corner turned out
        c.drape(body, s, [(.55, 4.46), (1.02, 4.46), (1.14, 4.22), (1.34, 3.86), (1.36, 3.70), (1.16, 3.64), (1.02, 3.52), (.90, 3.46), (.62, 3.52), (.50, 4.0)], .060, flare=lambda x, y: .16 * step(y, 4.15, 3.5) * step(x, .5, .9),
                lace=.018, lace_w=.10, fold=lambda x, y: .030 * np.sin(x * 13 + y * 2) * step(y, 4.3, 3.6))


def boot(c, s, knee, ankle, heel, toe):
    k, a, h, t = (np.array(v, float) for v in (knee, ankle, heel, toe)); w = h - t; out = (w[2], 0, -w[0])
    c.tube([(*(k + (.03, .15, 0)), .19, .17), (*k, .205, .185), (*(k * .75 + a * .25 + (-.03, 0, 0)), .200, .180), (*(k * .45 + a * .55 + (-.04, 0, 0)), .180, .160), (*(k * .18 + a * .82 + (-.01, 0, 0)), .135, .122)], k=.02, steps=5)
    c.tube([(*(k * .2 + a * .8), .132, .12), (*a, .118, .108), (*(a * .45 + h * .55 + (.05, .05, 0)), .125, .105)], k=.03, steps=7, crease=.07, seed=2)
    c.tube([(*(h + (.07, .10, 0)), .105, .092), (*(h * .74 + t * .26 + (0, .135, 0)), .135, .096), (*(h * .47 + t * .53 + (0, .095, 0)), .100, .104), (*(h * .20 + t * .80 + (0, .058, 0)), .066, .094), (*(h * .03 + t * .97 + (0, .035, 0)), .040, .058)], k=.035, steps=5, side=out)
    c.blob(h + (.04, .01, 0), (.085, .055, .085), .015)                                                                 # heel
    edge = [(np.cos(q) * .215, .035 + .075 * max(0, np.cos(q)) ** 3, np.sin(q) * .195) for q in np.linspace(0, 2 * np.pi, 13)]
    c.tube([(*(k + e), .018, .024) for e in edge], k=.012, side=(0, 1, 0), steps=3)                                     # edge of the boot top, a point in front
    c.tube([(*(k + (.235, .08, s * .02)), .026, .026), (*(k + (.235, .0, s * .02)), .022, .022), (*(k + (.232, -.05, s * .03)), .044, .044), (*(k + (.222, -.17, s * .03)), .036, .036)], k=.008, steps=3)   # tassel
    c.tube([(*(h * .60 + t * .40 + (0, -.035, -.13 * s)), .022, .07), (*(h * .60 + t * .40 + (0, -.035, .13 * s)), .022, .07)], k=.0, side=(1, 0, 0), steps=3)   # stirrup


def rider(c):
    horse_ = c.f.copy(); man = c.like(); z = MID
    # body: hips in the saddle, drawn-in waist, full chest
    man.tube([(.03, 4.40, z, .33, .42), (-.06, 4.68, z, .325, .385), (-.17, 4.98, z, .295, .345), (-.235, 5.26, z, .33, .395), (-.265, 5.52, z, .355, .455), (-.285, 5.78, z, .305, .47), (-.290, 5.98, z, .250, .42), (-.285, 6.10, z, .215, .290), (-.27, 6.19, z, .15, .17)], k=.0, steps=6, cap=.6)
    for s in (1, -1):
        man.blob((-.32, 5.78 + s * .02, z + s * .43 + .015), (.210, .260, .155), .1)                                            # shoulders, the right one a little higher
        man.blob((-.06, 5.55, z + s * .20), (.16, .20, .20), .14)                                                          # breast
    man.tube([(-.30, 5.78, .46, .165, .155), (-.20, 5.59, .74, .158, .150), (-.07, 5.34, .99, .140, .130), (-.02, 5.17, .92, .130, .120), (.05, 4.98, .76, .112, .105), (.10, 4.87, .66, .090, .085)], k=.05, steps=9)   # right arm, hand on the hip
    man.tube([(-.31, 5.74, -.44, .165, .150), (-.26, 5.48, -.575, .155, .150), (-.14, 5.18, -.69, .138, .130), (.08, 5.07, -.60, .128, .118), (.32, 5.02, -.46, .108, .10), (.48, 5.00, -.35, .088, .08)], k=.05, steps=9)   # left arm, reins
    for a, b, r in (((.02, 5.02, .80), (.075, 4.93, .71), .128), ((.24, 5.045, -.52), (.37, 5.015, -.435), .122)): man.tube([(*a, r, r), (*b, r * .93, r * .93)], k=.012, steps=3)   # cuffs
    for a, b, c0, r in (((-.07, 5.34, .99), (-.17, 5.52, .74), (-.02, 5.17, .92), .15), ((-.14, 5.18, -.69), (-.25, 5.46, -.585), (.08, 5.07, -.60), .148)):   # folds gathered in the bend of the arm
        a, b, c0 = (np.array(v) for v in (a, b, c0)); inner = unit((b + c0) / 2 - a)
        for i, t in enumerate((-.55, -.30, -.08, .15, .40)):
            q = a + (c0 - a) * max(t, 0) + (b - a) * max(-t, 0); n = unit((c0 - a) if t > 0 else (a - b)); w = np.cross(n, inner)
            man.tube([(*(q + w * r * .93 * np.cos(e) + inner * r * .93 * np.sin(e) + n * .05 * np.cos(e) * (-1) ** i), .020, .020) for e in np.linspace(-.3, np.pi + .3, 7)], k=.035, steps=3)
    # hands
    man.blob((.145, 4.80, .62), (.085, .11, .07), .03)
    for i in range(4): man.tube([(.19 + .012 * i, 4.86 - .03 * i, .615 - .02 * i, .03, .03), (.225 - .02 * i, 4.77 - .025 * i, .59, .029, .029), (.17 - .03 * i, 4.69 - .01 * i, .60, .024, .024)], k=.012, steps=3)
    man.blob((.60, 4.985, -.28), (.105, .085, .095), .03)
    for i in range(4): man.tube([(.62 + .02 * i, 5.055 - .012 * i, -.32 + .045 * i, .031, .031), (.70 + .01 * i, 5.01 - .012 * i, -.29 + .045 * i, .031, .031), (.655 + .01 * i, 4.945 - .01 * i, -.27 + .04 * i, .027, .027)], k=.012, steps=3)
    # legs: long thighs forward and out, hessian boots
    man.tube([(.02, 4.42, .27, .27, .25), (.30, 4.27, .53, .245, .225), (.52, 4.06, .79, .205, .19), (.63, 3.90, .94, .175, .165)], k=.10, steps=12)
    man.tube([(.02, 4.42, -.33, .27, .25), (.32, 4.29, -.55, .245, .225), (.56, 4.08, -.77, .205, .19), (.67, 3.93, -.89, .175, .165)], k=.10, steps=12)
    boot(man, 1, (.56, 3.80, .99), (.55, 2.76, 1.03), (.48, 2.54, 1.02), (1.10, 2.575, 1.13)); boot(man, -1, (.62, 3.84, -.92), (.56, 2.74, -1.02), (.49, 2.50, -1.00), (1.10, 2.54, -1.21))
    collar(man, z); face(man, z)   # the collar is opened and hollowed first, then the neck fills it
    cloth(man, z)
    c.put((slice(None),) * 3, man.f, .018); hat(c); sash(c)


def face(man, z):
    """The Duke's head, life proportions against his shoulders: .72 from chin to crown, .57 deep, .46 wide. The cone hides it from the brows up."""
    q = np.radians(-8); F = Frame((-.235, 6.630, z), [(np.cos(q), 0, -np.sin(q)), (0, 1, 0), (np.sin(q), 0, np.cos(q))])
    man.tube([(-.05, -.78, 0, .20, .20), (-.035, -.50, 0, .185, .18), (-.02, -.26, 0, .195, .185), (-.02, -.05, 0, .20, .19)], k=.04, frame=F, steps=5)                                   # neck
    man.blob((-.035, .10, 0), (.285, .275, .225), .05, frame=F)                                                                                                                            # skull
    man.tube([(.020, .06, 0, .240, .205), (.040, -.08, 0, .228, .200), (.058, -.19, 0, .212, .180), (.085, -.275, 0, .172, .145), (.105, -.315, 0, .115, .105)], k=.05, frame=F, steps=5, cap=.5)   # face
    man.blob((.215, -.292, 0), (.060, .055, .080), .06, frame=F)                                                                                                                           # chin
    man.tube([(.240, .055, 0, .026, .030), (.302, -.020, 0, .034, .030), (.332, -.085, 0, .038, .034), (.295, -.128, 0, .034, .048)], k=.030, frame=F, steps=5)                            # the aquiline nose
    man.blob((.250, -.186, 0), (.030, .017, .055), .020, frame=F); man.blob((.244, -.224, 0), (.028, .018, .048), .020, frame=F)                                                              # lips
    for s in (1, -1):
        man.blob((.215, .005, s * .088), (.050, .034, .050), .035, frame=F, cut=True); man.blob((.186, .002, s * .086), (.036, .028, .036), .010, frame=F)                               # eyes in their sockets
        man.tube([(.262, .062, s * .030, .026, .026), (.250, .072, s * .095, .028, .026), (.195, .055, s * .160, .024, .024)], k=.03, frame=F, steps=4)                                  # brow
        man.blob((.165, -.055, s * .140), (.072, .058, .050), .06, frame=F); man.blob((-.045, -.205, s * .140), (.105, .085, .048), .07, frame=F)                                        # cheekbone, corner of the jaw
        man.tube([(.275, -.130, s * .048, .010, .012), (.235, -.215, s * .092, .010, .012), (.205, -.275, s * .090, .008, .010)], k=.03, frame=F, steps=4, cut=True)                     # fold beside the mouth
        man.blob((-.030, -.030, s * .214), (.050, .085, .024), .012, frame=F, axes=[(1, .15, 0), (-.15, 1, 0), (0, 0, 1)]); man.blob((-.022, -.025, s * .238), (.026, .052, .018), .010, frame=F, cut=True)   # ears
        man.tube([(.090, .10, s * .200, .055, .032), (.075, .0, s * .202, .046, .028), (.065, -.09, s * .196, .032, .022)], k=.018, frame=F, steps=4)                                    # whiskers
    g = np.random.default_rng(12)
    for i in range(46):   # short curls round the back and the sides
        a = np.radians(105 + 150 * (i / 45)); y = g.uniform(-.17, .12); r = (1 - (max(y - .05, 0) / .30) ** 2 - (max(-y, 0) / .42) ** 2) ** .5
        man.blob((-.030 + .262 * r * np.cos(a), y, .205 * r * np.sin(a)), (.052, .040, .038), .024, frame=F, axes=[(-np.sin(a), g.uniform(-.7, .7), np.cos(a)), (g.uniform(-.7, .7), 1, 0), (np.cos(a), 0, np.sin(a))])
    # above the brows the head ends inside the cone
    sl, X, Y, Z = man.box((-.75, 6.60, -.55), (.25, 7.2, .5)); P = [np.broadcast_to(v, man.f[sl].shape) - o for v, o in zip((X, Y, Z), CONE)]; u, v, w = (sum(P[j] * CONE_AXES[j, i] for j in range(3)) for i in range(3))
    man.f[sl] = np.maximum(man.f[sl], np.where(v > -.02, np.hypot(u, w) - (cone_radius(np.maximum(v, .02)) - .035), -1).astype(np.float32))


def collar(man, z):
    """High collar standing open over a wound neckcloth, lower in front so that the chin is free."""
    man.tube([(-.285, 5.96, z, .245, .285), (-.280, 6.07, z, .232, .262), (-.275, 6.18, z, .236, .262), (-.270, 6.32, z, .250, .278)], k=.03, steps=5, cap=.10)
    sl, X, Y, Z = man.box((-.7, 6.08, -.5), (.3, 6.5, .5)); man.f[sl] = np.maximum(man.f[sl], ((Y - 6.325 + .34 * (X + .5)) * .947 + 0 * Z).astype(np.float32))
    man.blob((.03, 6.22, z), (.26, .24, .105), .03, cut=True); man.blob((-.265, 6.33, z), (.205, .15, .215), .02, cut=True)                                                               # open in front, hollow inside
    man.tube([(-.285, 5.90, z, .20, .205), (-.27, 6.08, z, .198, .195), (-.255, 6.24, z, .190, .185)], k=.012, steps=5, cap=.2)                                                             # neckcloth
    for y, r, t in ((6.10, .205, .02), (6.17, .200, -.02)): man.tube([(-.265 + r * np.cos(e), y + t * np.sin(e) - .02 * np.cos(e), z + r * np.sin(e), .026, .020) for e in np.linspace(-1.35, 1.35, 7)], k=.030, side=(0, 1, 0), steps=4)


def front_of(c, base, y, z):
    """How far forward the body reaches at y, z."""
    sl, X, Y, Z = c.box((-.9, y, z), (.6, y, z)); d = base[sl][:, 0, 0]; return float(X[:, 0, 0][np.nonzero(d < 0)[0].max()]) if (d < 0).any() else 0.


def cloth(man, z):
    """Coat: skirts, lapels, belt, epaulettes, the braided cord on the right breast and the stars and medals."""
    body = man.f.copy()
    man.strap(body, (-.16, 5.00, 0), (-.18, 1, 0), .060, .026, (-.7, 4.7, -.5), (.4, 5.3, .45), bead=.008)                          # belt
    man.strap(body, (-.10, 5.42, z), (0, .78, -.62), .072, .026, (-.8, 4.9, -.62), (.3, 6.0, .5), bead=.010)                        # sword belt, right shoulder to left hip
    man.strap(body, (-.22, 5.86, 0), (.35, 1, 0), .020, .022, (-.6, 5.5, -.5), (.2, 6.1, .45))
    # skirts spread behind over the cloth and to both sides
    for s in (1, -1):
        man.tube([(-.42, 4.95, z + s * .20, .07, .20), (-.56, 4.70, z + s * .26, .075, .28), (-.66, 4.46, z + s * .34, .075, .33), (-.70, 4.25, z + s * .46, .06, .32)], k=.05, side=(.2, 0, 1), steps=5)
        man.tube([(-.14, 4.93, z + s * .36, .23, .06), (-.16, 4.64, z + s * .50, .27, .07), (-.24, 4.36, z + s * .62, .29, .065), (-.32, 4.12, z + s * .72, .24, .05)], k=.04, steps=5)
        for i in range(4): man.tube([(-.05 - .13 * i, 4.86, z + s * (.415 - .03 * i), .03, .02), (-.10 - .15 * i, 4.50, z + s * (.62 - .05 * i), .034, .022), (-.16 - .16 * i, 4.16, z + s * (.76 - .06 * i), .03, .018)], k=.02, steps=4)   # folds
    # shoulder cords: on the right a twisted strap that stands level and ends in a point past the shoulder; on the left it lies on the round of the arm
    for t in np.linspace(0, 1, 9): man.blob((-.25 - .10 * t, 6.165 - .095 * t, z + .29 + .30 * t), (.064, .034, .034), .014, axes=[(1, .3, .3), (-.3, 1, 0), (-.3, 0, 1)])
    man.tube([(-.27, 6.09, z + .28, .080, .06), (-.31, 6.05, z + .44, .085, .055), (-.345, 6.035, z + .56, .060, .035)], k=.05, steps=4); man.blob((-.36, 6.065, z + .605), (.070, .024, .045), .014)
    for t in np.linspace(0, 1, 7): man.blob((-.29 - .06 * t, 6.105 - .10 * t - .05 * t * t, z - .25 - .21 * t), (.060, .032, .034), .020, axes=[(1, .3, -.3), (-.3, 1, 0), (.3, 0, 1)])
    # turned-back lapel edges and a row of buttons
    on = lambda y, zz, out=.0: (front_of(man, body, y, zz) + out, y, zz)
    for s in (1, -1): man.tube([(*on(y, z + s * w), .020, .036) for y, w in ((5.82, .13), (5.66, .19), (5.48, .20), (5.30, .14))], k=.014, steps=5)
    for i in range(6): man.blob(on(5.72 - .115 * i, z, .006), (.022, .022, .022), .006)
    man.blob(on(6.05, z, .015), (.028, .058, .045), .010); man.blob(on(5.95, z, .012), (.024, .035, .032), .008)                                                                        # order at the throat
    # braided cord: from the right shoulder, a loop to the breast
    loop = np.array([(-.14, 5.95, .42), (*on(5.62, .37, .03),), (*on(5.38, .31, .05),), (*on(5.27, .20, .05),), (*on(5.36, .09, .03),), (*on(5.55, .03, .01),), (*on(5.74, .02, .0),)])
    from clay import spline
    for i, p in enumerate(spline(np.c_[loop, loop], 6)[:, :3]): man.blob(p + (.018, 0, 0), (.034, .040, .034), .010, axes=[(1, 0, 0), (0, 1, .7 * (-1) ** i), (0, -.7 * (-1) ** i, 1)])
    # stars and medals on the left breast and the collar chain
    for i, (y, zz, r) in enumerate(((5.62, -.24, .062), (5.50, -.33, .058), (5.47, -.18, .055), (5.68, -.36, .045), (5.37, -.27, .045), (5.72, -.15, .040), (5.78, .16, .038), (5.70, .24, .038), (5.80, -.25, .036))):
        man.blob(on(y, zz, .004), (.030, r, r), .006)
        for a in range(4): man.blob(on(y, zz, .008), (.026, r * 1.35, r * .28), .004, axes=[(1, 0, 0), (0, np.cos(a * np.pi / 4), np.sin(a * np.pi / 4)), (0, -np.sin(a * np.pi / 4), np.cos(a * np.pi / 4))])


def hat(c):
    """What he holds low on his right side: a laced cloth that slopes away from the hand to a rolled lip, a knot of folds under it, one pointed corner and a few cords."""
    c.tube([(.12, 4.70, .64, .05, .06), (.08, 4.52, .72, .085, .10), (.02, 4.36, .80, .16, .12)], k=.04, steps=4)                                                        # gloves in the hand
    c.tube([(-.02, 4.34, .66, .24, .07), (-.04, 4.16, .90, .30, .07), (-.05, 3.97, 1.12, .335, .07), (-.05, 3.84, 1.24, .33, .06)], k=.03, side=(0, .72, .7), steps=6)      # the slope
    c.tube([(-.43, 3.74, 1.10, .045, .045), (-.33, 3.80, 1.27, .055, .055), (-.12, 3.80, 1.37, .058, .058), (.10, 3.83, 1.35, .055, .055), (.28, 3.80, 1.22, .045, .045)], k=.03, steps=6)   # the lip
    c.blob((-.06, 3.42, 1.03), (.34, .46, .07), .05)                                                                                                                         # dark lining behind
    for q, r, ax in (((-.13, 3.66, 1.30), (.15, .075, .07), (1, -.5, 0)), ((-.02, 3.60, 1.31), (.13, .07, .07), (1, .7, 0)), ((-.22, 3.58, 1.25), (.12, .065, .065), (1, .4, 0)), ((-.10, 3.50, 1.28), (.11, .065, .06), (1, -.2, 0))):
        c.blob(q, r, .03, axes=[ax, (-ax[1], ax[0], 0), (0, 0, 1)])                                                                                                          # the knot
    c.tube([(.17, 3.76, 1.22, .13, .045), (.23, 3.50, 1.23, .125, .045), (.275, 3.25, 1.22, .080, .040), (.31, 3.02, 1.21, .035, .030), (.33, 2.92, 1.21, .012, .012)], k=.025, steps=6)      # the pointed corner
    c.tube([(-.34, 3.72, 1.16, .075, .04), (-.37, 3.45, 1.16, .070, .04), (-.385, 3.18, 1.15, .045, .035), (-.39, 3.02, 1.14, .012, .012)], k=.025, steps=6)
    for i, (x, z, low) in enumerate(((-.27, 1.27, 2.74), (-.19, 1.33, 2.66), (-.11, 1.34, 2.61), (-.02, 1.33, 2.84))):                                                       # cords
        w = .022 * (-1) ** i; c.tube([(x + .04, 3.56, z - .02, .026, .026), (x + w, 3.28, z + .02, .028, .028), (x - w, 2.98, z + .01, .027, .027), (x + w * .4, low + .10, z, .032, .032), (x, low, z, .012, .012)], k=.008, steps=5)


def sash(c):
    """Tied on the left hip: a rosette and two tasselled ends over the cloth."""
    c.blob((-.29, 4.95, -.50), (.125, .135, .06), .02)
    for i in range(7): c.blob((-.29 + .095 * np.cos(i * .9), 4.95 + .105 * np.sin(i * .9), -.55), (.05, .045, .03), .010)
    for pts, w in (([(-.27, 4.90, -.54), (-.26, 4.62, -.66), (-.26, 4.34, -.80), (-.25, 4.12, -.90)], .115), ([(-.33, 4.88, -.53), (-.47, 4.62, -.62), (-.62, 4.38, -.72), (-.71, 4.22, -.79)], .105)):
        c.tube([(*p, .030, w * (.85 + .35 * i / 3)) for i, p in enumerate(pts)], k=.02, side=(1, -.35, 0), steps=8)
        a, b = np.array(pts[-1]), unit(np.subtract(pts[-1], pts[-2])); c.blob(a, (w * .95, .055, .06), .015, axes=[np.cross(b, (0, 0, 1)), b, (0, 0, 1)])
        for j in range(6):
            e = a + np.cross(b, (0, 0, 1)) * (j - 2.5) * w * .34; c.tube([(*(e + b * .02), .026, .034), (*(e + b * .22 + np.cross(b, (0, 0, 1)) * (j - 2.5) * .012), .030, .036), (*(e + b * .40 + np.cross(b, (0, 0, 1)) * (j - 2.5) * .022), .022, .026)], k=.006, steps=3)


def build(dx=.02, parts=None):
    c = Clay((-3.35, GROUND - .1, -1.65), (3.65, 7.2, 1.65), dx)
    horse(c); c.smooth(1)
    for p in parts if parts is not None else (mane, tail, tack, rider): p(c)
    c.smooth(1)
    y = c.lo[1] + dx * np.arange(c.n[1]); c.f = np.maximum(c.f, (GROUND - .03 - y)[None, :, None].astype(np.float32))   # flat soles, sunk a little into the mound
    return c
