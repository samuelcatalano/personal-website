"""The walls of Tower Bridge, carved in full and photographed square-on into one atlas (see ../relief.py).

Measured on the owner's four photographs of 2026-12-30, in REAL metres with the road at 0. Heights come from the near corner of the left tower on
the first one (13.5 px per metre, road to gilded cross 65.2 m); widths from the far tower of the second one, seen almost square-on, and from the
spacing of the corner columns (18.3 m across the road, 10.7 m along it).
Each sheet below is one wall or one repeating piece; build_hd.py dresses the light model with them."""
import math, os, sys
import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from relief import Relief, bleed, circle, gothic, noise, shot, shrink, srgb

CORNICE = 41.8
STRINGS = [12.5, 14.7, 22.0, 24.1, 31.4, 33.5]
WALK = (32.1, 37.4)                        # high-level walkway: foot and top rail
SPAN, SIDE = 30.3, 23.0                    # half the central span between the towers' faces; a side span as the site's river allows it

INK = ['stone', 'dress', 'shade', 'slate', 'seam', 'lead', 'gold', 'glass', 'void', 'blue', 'sky', 'navy', 'white', 'brown', 'red', 'teal', 'spire', 'joint', 'lit']
ST, DR, SH, SL, SE, LE, GD, GL, VO, BL, SK, NA, WH, BN, RD, TE, SP, JO, LI = range(len(INK))
COLOUR = {'stone': '#9c9389', 'dress': '#bdb6ab', 'shade': '#4a4037', 'slate': '#7d8b80', 'seam': '#66736a', 'lead': '#5a5d5e', 'gold': '#f6da86', 'glass': '#4b5b6a',
          'void': '#1b1918', 'blue': '#2b86b4', 'sky': '#6fb1cd', 'navy': '#244f9c', 'white': '#e6eae8', 'brown': '#6a5743', 'red': '#a8352f', 'teal': '#1f90a4',
          'spire': '#827c76', 'joint': '#6d645a', 'lit': '#e9dcc0', 'pave': '#968e82', 'moss': '#5b6733'}
ROUGH = {'gold': .42, 'glass': .2, 'blue': .5, 'sky': .5, 'navy': .5, 'white': .55, 'teal': .5, 'slate': .6, 'seam': .65, 'lead': .6}
METAL = {'gold': .3, 'glass': .6}
GLARE = 1.8                                   # how soon the stone near a lamp burns out at night
AMBER, WARM = srgb('#ffc46b'), srgb('#ffc08a')   # lit windows; the floodlights on the stone


def arc(hw, spring, top, n=18):
    """Half ellipse from right to left."""
    return [(hw * math.cos(math.pi * i / n), spring + (top - spring) * math.sin(math.pi * i / n)) for i in range(n + 1)]


def portal(hw, spring, top, foot=-.3, n=18): return [(-hw, foot), (hw, foot)] + arc(hw, spring, top, n)


class Face(Relief):
    """A Relief with windows: a wall is cut once all its openings are known."""
    def __init__(s): super().__init__(); s.holes = []

    def rect(s, u0, u1, y0, y1): return [(u0, y0), (u1, y0), (u1, y1), (u0, y1)]

    def wall(s, outline, d, ink=ST, y=(-99, 99)):
        cut = [h for m, h in s.holes if y[0] < m < y[1]]; s.plate(outline, d, ink, cut, .5)

    def window(s, u, y0, y1, w, lights=1, rows=1, d=0, arch=False, dressed=True, ink=DR):
        out = gothic(u, y0, w, y1 - y0) if arch else s.rect(u - w / 2, u + w / 2, y0, y1); s.holes.append(((y0 + y1) / 2, out))
        cw, ch = w / lights, (y1 - y0) / rows; cells = []
        for j in range(rows):
            for i in range(lights):
                a = u - w / 2 + (i + .5) * cw; b = y0 + j * ch + .07; h = ch - .15
                if arch: h = min(h, (y1 - y0) * (1 - .9 * max(0, abs(a - u) / (w / 2) - .15) ** 1.6) - (b - y0) - .1)
                if h > .35: cells.append(gothic(a, b, cw - .16, h, 4))
        s.plate(out, d - .14, ink, cells, .12); s.face([(a, b, d - .42) for a, b in out], GL)
        if not dressed: return
        for q in (-1, 1):                                                   # long and short work up the jambs
            y, k = y0 - .1, 0
            while y < (y0 + (y1 - y0) * .72 if arch else y1 + .1):
                e = .42 if k % 2 else .24; s.box(min(q * w / 2, q * (w / 2 + e)) + u, max(q * w / 2, q * (w / 2 + e)) + u, y, y + .4, d + .07, ink, .2); y += .42; k += 1
        s.box(u - w / 2 - .36, u + w / 2 + .36, y0 - .4, y0 - .12, d + .18, ink, .3)
        if not arch: s.box(u - w / 2 - .36, u + w / 2 + .36, y1 + .08, y1 + .36, d + .16, ink, .3)
        else:
            top = [(a, b) for a, b in gothic(u, y0, w + .7, y1 - y0 + .42) if b > y0 + (y1 - y0) * .5]
            for a, b in zip(top, top[1:]): s.bar(a, b, .26, d + .16, ink)

    def finial(s, u, y, h, d, ink=DR):
        s.bar((u, y), (u, y + h), .2, d, ink); s.bar((u - .34, y + h * .62), (u + .34, y + h * .62), .2, d, ink); s.ball(u, y + h * .3, .24, d, ink)

    def string(s, u0, u1, y, d, ink=ST, r=.2): s.roll(u0, u1, y, r + .05, d + .1, ink); s.box(u0, u1, y - r - .26, y - r, d + .03, JO if ink == ST else ink, .2)

    def panel(s, u0, u1, y0, y1, d, ink=DR):
        """Sunk panel with a quatrefoil's worth of tracery."""
        s.plate(s.rect(u0, u1, y0, y1), d + .1, ink, [s.rect(u0 + .12, u1 - .12, y0 + .12, y1 - .12)], .14)
        n = max(1, round((u1 - u0) / (y1 - y0))); w = (u1 - u0 - .24) / n
        for i in range(n): c = u0 + .12 + (i + .5) * w; s.lattice(c, y0 + .14, w * .92, y1 - y0 - .28, 1, d + .06, ink, .11); s.ball(c, (y0 + y1) / 2, .15, d, ink)

    def balcony(s, u, hw, y0, y1, d, out, brackets, foot, ink=DR):
        s.box(u - hw - .1, u + hw + .1, y0 - .3, y0, d + out + .1, ink, out); s.box(u - hw, u + hw, y0, y1, d + out - .12, SH, out - .2)
        for y in (y0 + .1, y1 - .1): s.box(u - hw, u + hw, y - .11, y + .11, d + out + .05, ink, .2)
        n = max(2, round(hw * 2 / 1.15))
        for i in range(n + 1): s.box(u - hw + 2 * hw * i / n - .1, u - hw + 2 * hw * i / n + .1, y0, y1, d + out + .05, ink, .2)
        for i in range(n): s.lattice(u - hw + 2 * hw * (i + .5) / n, y0 + .2, 2 * hw / n - .2, y1 - y0 - .4, 1, d + out, ink, .13)
        for i in range(brackets):                                           # corbels stepping back to the wall
            c = u - hw + 2 * hw * (i + .5) / brackets
            for j in range(3): h = (y0 - .3 - foot) / 3; s.box(c - .26, c + .26, y0 - .3 - h * (j + 1), y0 - .3 - h * j, d + out * (.85 - .27 * j), ink, out * (.85 - .27 * j))

    def battlements(s, u0, u1, y0, y1, d, ink=DR):
        s.box(u0, u1, y0, y1, d, ink, .4); s.box(u0, u1, y1 - .16, y1, d + .1, ink, .2); n = max(1, round((u1 - u0) / 1.35)); w = (u1 - u0) / n
        for i in range(n): c = u0 + (i + .5) * w; s.box(c - w * .3, c + w * .3, y1, y1 + .8, d, ink, .4); s.box(c - w * .34, c + w * .34, y1 + .68, y1 + .84, d + .08, ink, .2)

    def gable(s, hw, shoulder, apex, d, windows):
        """Stone gable rising from the cornice, pale, with coping, crockets and tracery over its windows."""
        out = [(-hw, CORNICE), (hw, CORNICE), (hw, shoulder), (0, apex), (-hw, shoulder)]; s.holes = []
        for a in windows: s.window(*a, d=d, arch=True)
        s.plate(out, d, DR, [h for _, h in s.holes], .4)
        for q in (-1, 1):
            s.bar((q * (hw + .1), shoulder - .1), (0, apex + .12), .34, d + .22, DR); s.box(q * hw - .34, q * hw + .34, CORNICE, shoulder + 1.0, d + .26, DR, .5); s.box(q * hw - .42, q * hw + .42, shoulder + .85, shoulder + 1.15, d + .34, DR, .5)
            for t in (.25, .5, .75): s.ball(q * hw * (1 - t) + q * .12, shoulder + (apex - shoulder) * t + .16, .2, d + .2, DR)
        s.finial(0, apex, 1.3, d + .1)


def upper(r, hw):
    """The stage above the second string stands forward of the wall below, on corbels."""
    r.box(-hw, hw, CORNICE - .75, CORNICE - .35, .75, DR, .6); r.box(-hw, hw, CORNICE - .35, CORNICE + .1, 1.05, DR, .6); r.roll(-hw, hw, CORNICE - .8, .16, .62, DR)
    for i in range(int(hw / .62) + 1):
        for q in (-1, 1): r.ball(q * i * .62, CORNICE - .55, .17, .75, DR)
    for y in STRINGS[4:]: r.string(-hw, hw, y, .45)


def river():
    """The narrow face, over the river: |u| <= 5.4 between the axes of its two turrets."""
    r = Face(); H = 5.4
    for y0, y1, w in ((3.8, 9.5, 1.5),): r.window(0, y0, y1, w, 2, 3)
    for q in (-1, 1):
        for y0, y1 in ((3.8, 5.45), (6.35, 7.95), (8.75, 10.45)): r.window(q * 2.5, y0, y1, .85)
        r.window(q * 2.5, .55, 1.75, .8)
    for y in (3.35, 6.0): r.box(-3.35, 3.35, y - .15, y + .15, .1, DR, .2)
    r.window(0, 0, 2.75, 1.7, 2, 1, arch=True); r.finial(0, 10.1, 1.6, .15)
    r.window(0, 14.9, 18.7, 1.95, 2, 2); r.finial(0, 19.4, 1.5, .15)
    for q in (-1, 1): r.window(q * 2.5, 15.1, 18.3, .95, 1, 2)
    for u in (-2.5, 0, 2.5): r.window(u, 24.75, 27.85, .95, 1, 2)
    r.wall(r.rect(-H, H, -.3, 31.0), 0, y=(-1, 31))
    for y in STRINGS[:4]: r.string(-H, H, y, 0)
    r.box(-3.6, 3.6, 30.1, 30.9, .5, ST, .5)                                 # machicolation: deep teeth under the upper stage
    for i in range(-4, 5): r.box(i * .8 - .2, i * .8 + .2, 28.75, 30.1, .42, ST, .42); r.box(i * .8 - .2, i * .8 + .2, 28.4, 28.75, .2, ST, .2)
    r.window(0, 37.45, 40.35, 2.35, 3, 2, d=.45)
    for q in (-1, 1): r.window(q * 2.55, 37.2, 40.2, .75, 1, 2, d=.45); r.panel(min(q * 1.95, q * 3.2), max(q * 1.95, q * 3.2), 35.3, 36.6, .45)
    r.wall(r.rect(-H, H, 31.0, CORNICE), .45, y=(31, 42)); r.balcony(0, 1.65, 35.5, 37.0, .45, 1.25, 4, 33.7)
    upper(r, H)
    for q in (-1, 1): r.battlements(min(q * 2.6, q * H), max(q * 2.6, q * H), CORNICE, 43.7, .6)
    r.gable(2.55, 46.9, 52.0, .7, [(0, 44.0, 47.4, 2.0, 3, 1)]); r.panel(-1.6, 1.6, 42.3, 43.3, .7)
    r.lattice(0, 48.0, 1.5, 1.7, 1, .8, DR, .14); r.ring(0, 48.85, .72, .16, .82, DR)
    return r


def road():
    """The wide face, over the carriageway: |u| <= 9.2 between the axes of its two turrets."""
    r = Face(); H = 9.2
    r.window(0, 15.0, 19.5, 3.9, 4, 3)
    for q in (-1, 1):
        r.window(q * 4.05, 15.0, 18.7, 2.05, 2, 2); r.window(q * 5.55, 25.0, 28.3, 1.6, 2, 2); r.finial(q * 5.55, 29.0, 1.4, .15); r.finial(q * 4.05, 19.4, 1.5, .15)
        # canopied niche beside the bay window
        c = q * 6.55; r.plate(r.rect(c - .85, c + .85, 15.4, 19.0), .3, DR, [gothic(c, 15.8, 1.0, 2.9)], .5, SH); r.plate([(c - 1.0, 18.9), (c + 1.0, 18.9), (c, 21.0)], .45, DR, depth=.45); r.finial(c, 20.8, 1.0, .4); r.ball(c, 16.9, .3, -.1, DR); r.box(c - .22, c + .22, 15.8, 16.9, .05, DR, .3)
        for j in range(3): r.box(c - .7 + .16 * j, c + .7 - .16 * j, 14.9 - .4 * j, 15.4 - .4 * j, .55 - .16 * j, DR, .5)
    r.window(0, 24.9, 30.1, 3.9, 4, 3, arch=True)
    out = portal(5.2, 3.2, 7.9); r.holes.append((3, out))
    r.wall(r.rect(-H, H, -.3, 31.0), 0, y=(-1, 31)); r.face([(a, b, -1.4) for a, b in out], VO)
    for hw, top, d, ink in ((5.6, 8.35, .12, DR), (6.0, 8.8, .26, ST), (6.4, 9.25, .4, DR), (6.85, 9.75, .5, ST)):   # archivolts
        a, b = arc(hw, 3.0, top, 24), arc(hw - .42, 3.0, top - .46, 24)
        for i in range(24): r.plate([a[i], a[i + 1], b[i + 1], b[i]], d, ink, depth=.5)
        for q in (-1, 1): r.box(min(q * hw, q * (hw - .42)), max(q * hw, q * (hw - .42)), -.3, 3.0, d, ink, .5)
    for y in STRINGS[:4]: r.string(-H, H, y, 0)
    for i in range(-4, 5): r.panel(i * 1.36 - .64, i * 1.36 + .64, 12.95, 14.3, .1)
    for i in range(-9, 10): r.box(i * .68 - .16, i * .68 + .16, 11.4, 12.1, .3, ST, .3)
    r.balcony(0, 2.9, 22.4, 24.0, 0, 1.4, 5, 20.0)
    for i, u in enumerate((-3.7, -1.25, 1.25, 3.7)): r.window(u, 37.2, 40.4, 1.4, 2, 2, d=.45)
    for u in (-4.95, -2.5, 0, 2.5, 4.95): r.box(u - .22, u + .22, 35.4, 41.0, .62, DR, .3)
    for q in (-1, 1): r.panel(min(q * 2.8, q * 4.75), max(q * 2.8, q * 4.75), 35.2, 36.5, .45)
    r.wall(r.rect(-H, H, 31.0, CORNICE), .45, y=(31, 42)); r.balcony(0, 2.5, 35.4, 36.9, .45, 1.3, 5, 33.6)
    upper(r, H)
    for q in (-1, 1): r.battlements(min(q * 3.5, q * H), max(q * 3.5, q * H), CORNICE, 43.7, .6)
    r.gable(3.4, 47.2, 52.4, .7, [(-1.45, 43.9, 47.7, 1.5, 2, 2), (1.45, 43.9, 47.7, 1.5, 2, 2)])
    r.box(-.22, .22, CORNICE, 48.6, 1.0, DR, .4); r.finial(0, 48.6, 1.2, .95); r.lattice(0, 48.6, 1.9, 1.5, 1, .8, DR, .14)
    return r


def turret():
    """Two of the eight sides of a corner turret, unrolled: 1.7 m each. Round below the second string, eight-sided above it."""
    r = Face(); H = 3.4
    for y in (6.0, 17.6, 26.4): r.window(.85, y, y + 1.9, .34, dressed=False, ink=ST)
    r.wall(r.rect(0, H, -.3, 31.4), 0, y=(-1, 31.4))
    for c in (0, 1.7, 3.4): r.plate([(c - .5, 26.9), (c + .5, 26.9), (c, 30.6)], .02, JO, depth=.01)                                          # the broaches where eight sides grow out of the drum
    r.box(0, H, -.3, 1.1, .18, ST, .3)
    r.wall(r.rect(0, H, 31.4, 48.3), .1, y=(31.4, 48))
    for y in STRINGS: r.string(0, H, y, .02 if y < 31 else .12, ST, .24)
    for y0, y1, d in ((CORNICE - .75, CORNICE - .35, .35), (CORNICE - .35, CORNICE + .1, .6)): r.box(0, H, y0, y1, d, DR, .4)
    r.box(0, H, CORNICE + .1, 48.0, .14, DR, .3)
    for c in (.85, 2.55): r.plate(gothic(c, 42.8, 1.15, 4.3), .26, DR, [gothic(c, 43.0, .85, 3.9)], .16); r.lattice(c, 43.6, .6, 1.1, 1, .2, DR, .1); r.lattice(c, 45.0, .6, 1.1, 1, .2, DR, .1)
    for i in range(9): r.box(i * .425 - .11, i * .425 + .11, 47.4, 48.0, .5, DR, .4)
    r.box(0, H, 48.0, 48.5, .62, DR, .5)
    r.box(0, H, 48.5, 56.6, .1, SP, .3)
    for i in range(1, 14): r.roll(0, H, 48.5 + i * .58, .07, .1, SP, 4)
    return r


def gateway():
    """Half the front of a shore gateway, centre line at u = 0; the bank lies 13 m under the road."""
    r = Face(); H = 12.4
    out = portal(6.2, 2.4, 8.2); under = portal(5.6, -7.4, -3.4, -13)
    r.window(8.9, 9.0, 10.9, .75); r.window(-8.9, 9.0, 10.9, .75); r.holes += [(3, out), (3, under)]
    r.wall(r.rect(-H, H, -13, 12.6), 0); r.face([(a, b, -1.4) for a, b in out], VO); r.face([(a, b, -.9) for a, b in under], SH)
    for hw, top, d, ink in ((6.65, 8.7, .15, DR), (7.1, 9.2, .3, ST), (7.6, 9.7, .42, DR)):
        a, b = arc(hw, 2.2, top, 24), arc(hw - .46, 2.2, top - .5, 24)
        for i in range(24): r.plate([a[i], a[i + 1], b[i + 1], b[i]], d, ink, depth=.4)
        for q in (-1, 1): r.box(min(q * hw, q * (hw - .46)), max(q * hw, q * (hw - .46)), -.3, 2.2, d, ink, .4)
    a, b = arc(6.3, -7.6, -2.6, 20), arc(5.6, -7.6, -3.4, 20)
    for i in range(20): r.plate([a[i], a[i + 1], b[i + 1], b[i]], .2, ST, depth=.3)
    for y, d in ((-.6, .2), (11.0, .1), (12.4, .45)): r.string(-H, H, y, d, DR if y > 0 else ST, .24)
    for q in (-1, 1):
        r.battlements(min(q * 2.5, q * 9.9), max(q * 2.5, q * 9.9), 12.6, 13.9, .4); r.box(min(q * 9.9, q * H), max(q * 9.9, q * H), -13, 15.2, .35, ST, .5)
        r.battlements(min(q * 9.9, q * H), max(q * 9.9, q * H), 14.6, 15.6, .55); r.string(min(q * 9.9, q * H), max(q * 9.9, q * H), 12.4, .4, DR); r.panel(min(q * 10.3, q * 12), max(q * 10.3, q * 12), 12.9, 14.2, .35)
    g = [(-2.4, 12.6), (2.4, 12.6), (2.4, 15.2), (0, 18.6), (-2.4, 15.2)]; r.plate(g, .7, DR, depth=.5)
    for q in (-1, 1): r.bar((q * 2.5, 15.1), (0, 18.75), .32, .9, DR); r.box(q * 2.4 - .3, q * 2.4 + .3, 12.6, 16.1, .95, DR, .5)
    r.ring(0, 15.1, 1.05, .22, .85, DR); r.lattice(0, 14.2, 1.3, 1.8, 1, .82, DR, .16); r.ball(0, 15.1, .34, .8, DR); r.finial(0, 18.6, 1.1, .8)
    return r


def flank():
    """End of a shore gateway: 9 m deep, a slit window, a buttress at each corner."""
    r = Face(); H = 4.5
    for y in (3.4, 8.6): r.window(0, y, y + 2.2, .9, 1, 2)
    r.wall(r.rect(-H, H, -13, 12.6), 0); r.plate(portal(2.6, -8.4, -5.6, -13), .02, SH, depth=.02)
    for q in (-1, 1): r.box(min(q * 2.9, q * H), max(q * 2.9, q * H), -13, 15.2, .35, ST, .5); r.battlements(min(q * 2.9, q * H), max(q * 2.9, q * H), 14.6, 15.6, .55); r.panel(min(q * 3.1, q * 4.3), max(q * 3.1, q * 4.3), 12.9, 14.2, .35)
    r.battlements(-2.9, 2.9, 12.6, 13.9, .4)
    for y, d in ((-.6, .2), (12.4, .45)): r.string(-H, H, y, d, DR if y > 0 else ST, .24)
    return r


def pier():
    """14 m of granite drum: rolls under the coping, bold courses, the tide's mark at its foot."""
    r = Face(); r.wall(r.rect(0, 14, -15, -.2), 0)
    for y in (-.45, -1.05, -1.65): r.roll(0, 14, y, .24, .08, ST)
    r.box(0, 14, -.3, 0, .35, DR, .4)
    for u in (3.5, 10.5): r.box(u - .3, u + .3, -3.3, -2.6, .02, VO, .1)
    return r


def walkway():
    """Half of a high-level walkway, from mid-span (u = 0) to the tower: painted fascia, lattice over glass."""
    r = Face(); a, b = WALK; H = SPAN + .2
    r.box(0, H, a, a + .45, .3, BL, .4); r.box(0, H, a + .45, a + 1.95, 0, SK, .3); r.box(0, H, a + 1.95, a + 2.2, .22, BL, .4); r.box(0, H, b - .45, b, .3, BL, .4); r.face([(0, a + 2.2, -.35), (H, a + 2.2, -.35), (H, b - .45, -.35), (0, b - .45, -.35)], GL)
    n = 20; w = H / n
    for i in range(n): c = (i + .5) * w; r.plate(r.rect(c - w / 2, c + w / 2, a + .45, a + 1.95), .14, SK, [r.rect(c - w / 2 + .14, c + w / 2 - .14, a + .6, a + 1.8)], .16); r.ring(c, a + 1.2, .42, .15, .1, WH, 10); r.ball(c, a + 1.2, .14, .05, WH)
    n = 26; w = H / n
    for i in range(-1, n + 1):
        for q in (1, -1): r.bar((i * w if q > 0 else (i + 2) * w, a + 2.2), ((i + 2) * w if q > 0 else i * w, b - .45), .2, .06 + .03 * q, WH, .1)
    for c in (15.2, 29.6):                                                  # pilasters at the quarter points and against the towers
        r.box(c - 1.05, c + 1.05, a, b + .55, .5, BL, .5); r.box(c - .75, c + .75, a + .5, b - .3, .6, SK, .2); r.box(c - .45, c + .45, a + 1.7, b - 1.2, .66, DR, .2); r.box(c - .22, c + .22, a + 2.2, b - 1.8, .7, RD, .1); r.box(c - 1.2, c + 1.2, b + .4, b + .7, .65, BL, .6)
    return r


def crest():
    """The arms at mid-span between two blue posts."""
    r = Face(); a, b = WALK
    r.plate([(-1.7, a), (1.7, a), (1.7, b + .5), (.9, b + 1.1), (0, b + 2.4), (-.9, b + 1.1), (-1.7, b + .5)], .3, DR, depth=.4)
    for q in (-1, 1): r.box(q * 2.05 - .35, q * 2.05 + .35, a, b + 1.6, .6, BL, .6); r.box(q * 2.05 - .48, q * 2.05 + .48, b + 1.5, b + 1.9, .75, BL, .7)
    r.ring(0, b - 1.6, 1.2, .24, .45, GD); r.box(-.5, .5, b - 2.2, b - 1.0, .5, RD, .2); r.lattice(0, b - 2.3, 1.2, 1.4, 1, .56, GD, .16); r.lattice(0, b - .1, 1.6, 1.1, 1, .42, GD, .16); r.finial(0, b + 2.1, .9, .4, GD); r.box(-1.6, 1.6, a + .5, a + 1.4, .4, SK, .2)
    return r


SOFFIT = lambda u: -1.35 - 5.3 * (max(0., u) / SPAN) ** 1.9                 # lower chord of a bascule, u from mid-span


def bascule():
    """Half of the lifting span: parapet, painted girder, and the arched truss under it with daylight in its webs."""
    r = Face(); H = SPAN + .2; parapet(r, 0, H); r.box(0, H, -1.0, -.05, .1, BL, .3)
    n = 14; w = H / n; r.face([(0, -1, -.6)] + [(H, -1, -.6)] + [(u, SOFFIT(u) - .2, -.6) for u in np.linspace(H, 0, 16)], BN)
    pts = [(u, SOFFIT(u)) for u in np.linspace(0, H, 24)]
    for p, q in zip(pts, pts[1:]): r.bar(p, q, .5, .15, BL)
    for i in range(1, n + 1):
        u = i * w; r.bar((u, -1), (u, SOFFIT(u)), .26, .08, SK)
        if i > 3: r.bar((u, -1), (u - w, SOFFIT(u - w)), .22, .04, SK)
    return r


def parapet(r, u0, u1):
    """Navy rail with white lattice panels, two metres each."""
    r.box(u0, u1, -.05, .18, .16, NA, .3); r.box(u0, u1, 1.22, 1.45, .16, NA, .3); r.box(u0, u1, .18, 1.22, -.08, SH, .1); n = round((u1 - u0) / 2.02); w = (u1 - u0) / n
    for i in range(n + 1): r.box(u0 + i * w - .15, u0 + i * w + .15, -.05, 1.5, .2, NA, .3)
    for i in range(n):
        for k in (.3, .7): r.lattice(u0 + (i + k) * w, .2, w * .34, 1.0, 1, .05, WH, .15)
        r.bar((u0 + i * w, .7), (u0 + (i + 1) * w, .7), .13, .04, WH)


def girder():
    """Six metres of a side span: the same parapet over a deep navy girder."""
    r = Face(); parapet(r, 0, 6); r.box(0, 6, -1.5, -.05, .05, NA, .3); r.box(0, 6, -1.75, -1.45, .22, NA, .3); r.box(0, 6, -.4, -.05, .14, BL, .2)
    for u in (1, 3, 5): r.ball(u, -.75, .16, .05, GD)
    return r


def slate():
    """Seven by sixteen metres of roof: courses of slate and the lead roll of its hip side."""
    r = Face(); r.face([(0, 0, 0), (7.4, 0, 0), (7.4, 16, 0), (0, 16, 0)], SL)
    for i in range(33): r.box(0, 7.4, i * .5 - .035, i * .5 + .035, .03, SE, .1)
    return r


def vault():
    """The passage through a tower, along its depth: teal ribs over a dark lining."""
    r = Face(); r.face([(0, 0, -.35), (12.4, 0, -.35), (12.4, 1, -.35), (0, 1, -.35)], VO)
    for i in range(9): r.box(i * 1.55 - .26, i * 1.55 + .26, 0, 1, 0, TE, .4)
    return r


def cabin():
    """Bridge master's cabin on a pier: 5 m of stone, three windows, a flat roof."""
    r = Face()
    for u in (-1.6, 0, 1.6): r.window(u, 1.0, 2.6, 1.1, 2, 1, dressed=False)
    r.wall(r.rect(-2.6, 2.6, 0, 3.3), 0); r.box(-2.6, 2.6, 3.2, 3.6, .3, DR, .4); r.box(-2.6, 2.6, 0, .4, .12, ST, .2)
    return r


# ---------------------------------------------------------------- the atlas: 2048 x 1024 at 22.5 texels per metre
W, H, PX = 2048, 1024, 22.5
#        maker     u0      y0     width  height  atlas x, y (metres)  on its side
SHEET = {
    'road':     (road,    -9.2,  -.3,   18.4,  53.6,  .3,   26.6, True),
    'river':    (river,   -5.4,  -.3,   10.8,  53.6,  .3,   15.4, True),
    'turret':   (turret,   0,    -.3,   3.4,   57.0,  .3,   11.6, True),
    'gateway':  (gateway,  0,   -12.7,  12.4,  32.6,  58.0, 12.2, False),
    'flank':    (flank,   -4.5, -12.7,  9.0,   28.9,  70.9, 12.2, False),
    'pier':     (pier,     0,   -15.0,  10.4,  15.0,  80.4, 12.2, False),
    'slate':    (slate,    0,     0,    7.4,   16.0,  80.4, 27.8, False),
    'walkway':  (walkway,  0,    31.9,  30.3,  6.3,   .3,   .3,   False),
    'bascule':  (bascule,  0,   -6.95,  30.3,  8.5,   31.2, .3,   False),
    'girder':   (girder,   0,   -1.8,   6.0,   3.35,  62.1, .3,   False),
    'crest':    (crest,   -2.6,  32.0,  5.2,   8.8,   68.7, .3,   False),
    'cabin':    (cabin,   -2.6,   0,    5.2,   3.6,   74.4, .3,   False),
    'vault':    (vault,    0,     0,    12.4,  1.0,   74.4, 4.4,  False),
}
SWATCH = ['stone', 'dress', 'shade', 'slate', 'lead', 'gold', 'void', 'blue', 'sky', 'navy', 'white', 'red', 'teal', 'spire', 'pave', 'lit', 'strip', 'brown', 'flag blue', 'flag red', 'flag white']
COLOUR |= {'strip': '#7fb9d2', 'flag blue': '#1f3a8a', 'flag red': '#cf1f2e', 'flag white': '#f4f4f0'}
swatch_at = lambda name: (74.9 + .76 * SWATCH.index(name), 7.6)


def spot(name, a, b):
    """Atlas coordinates (0..1) of a point of a sheet given in its own metres."""
    _, u0, y0, w, h, x, y, lying = SHEET[name]
    p, q = (x + b - y0, y + u0 + w - a) if lying else (x + a - u0, y + b - y0)
    return (p * PX / W, q * PX / H)


# Night, after the fourth photograph: lamps on the pier, on the frieze, on the balconies and behind the parapets, each lighting the stone above it.
# (u, height, distance from the wall, watts); a turret has them all round, so its strip gets one lamp per height.
LAMPS = {
    'road':  [(-4.2, .8, 3.4, 620), (4.2, .8, 3.4, 620), (-3.4, 13.6, 2.2, 260), (3.4, 13.6, 2.2, 260), (-1.7, 24.2, 2.2, 460), (1.7, 24.2, 2.2, 460), (-2.2, 37.1, 2.4, 170), (2.2, 37.1, 2.4, 170), (-5.6, 43.8, 1.5, 70), (0, 43.8, 1.9, 90), (5.6, 43.8, 1.5, 70)],
    'river': [(-1.9, .8, 3.0, 460), (1.9, .8, 3.0, 460), (0, 12.8, 2.4, 300), (-1.4, 22.2, 2.2, 260), (1.4, 22.2, 2.2, 260), (0, 37.2, 2.6, 200), (-3.4, 43.8, 1.5, 60), (3.4, 43.8, 1.5, 60)],
    'turret': [(1.7, .8, 3.6, 420), (1.7, 13.2, 3.0, 230), (1.7, 23.6, 3.0, 230), (1.7, 42.4, 2.2, 90)],
    'gateway': [(-9, .6, 3.0, 240), (9, .6, 3.0, 240), (0, 9.4, 2.2, 120), (-9, -12.2, 4.0, 380), (0, -12.2, 4.0, 300), (9, -12.2, 4.0, 380)],
    'flank': [(0, -12.2, 4.0, 380), (0, 1.0, 3.0, 220)],
    'pier':  [(1, -14.6, 5.0, 170), (6, -14.6, 5.0, 170)],
}
lamps = lambda name: [((u, y, d), w, .3) for u, y, d, w in LAMPS[name]] if name in LAMPS else None


def paint(name, p, u0, y0, k):
    ink = np.rint(p['ink'][..., 0]).astype(int).clip(0, len(INK) - 1); cover = p['ink'][..., 3] > .5; h, w = ink.shape; rng = np.random.default_rng(5)
    U = u0 + (np.arange(w) + .5) / k; Y = y0 + (np.arange(h) + .5) / k; col = np.stack([srgb(COLOUR[n]) for n in INK])[ink].astype(np.float32)
    bold = name == 'pier'; ch, cw, joint = (.78, 2.0, .3) if bold else (.55, 1.5, .1)                        # granite in courses: blocks differ, joints show on the piers
    row = np.floor((Y + 40) / ch).astype(int); jog = np.where(row % 2, cw / 2, 0)[:, None]; f = (U[None] + jog + 40) / cw; cell = np.floor(f).astype(int)
    table = rng.random((3, row.max() + 2, cell.max() + 2)); t = [table[i][row[:, None], cell] for i in range(3)]
    line = np.minimum((f % 1) * cw, (((Y + 40) / ch) % 1 * ch)[:, None]) < (.055 if bold else .04)
    tone = 1 + (.3 if bold else .24) * (t[0] - .5); hue = (t[1] - .5)[..., None] * np.array([.05, 0, -.08])
    streak = noise((h, w), (max(2, int(h / k / 6)), max(3, int(w / k * 2.2))), rng); streak = .94 + .1 * streak if bold else .8 + .32 * streak    # on the piers they would run askew down the shoulders
    cloud = .9 + .2 * noise((h, w), (max(2, int(h / k / 4)), max(2, int(w / k / 3))), rng)
    stone = np.isin(ink, (ST, DR, SP)); col = np.where(stone[..., None], col * (np.where(ink == ST, tone * (1 - joint * line), 1 + .06 * (t[0] - .5)) * streak * cloud)[..., None] * (1 + hue), col)
    if name == 'slate': col = col * (.88 + .24 * table[2][np.floor(Y / .5).astype(int)[:, None], np.floor((U + 40) / .42).astype(int) % table.shape[2]])[..., None] * (.9 + .2 * noise((h, w), (4, 3), rng))[..., None]
    if bold:                                                                                                 # high water: a dark skirt, weed at its edge
        wave = noise((h, w), (2, 9), rng) * .9; dark = np.clip((-10.9 + wave - Y[:, None]) / .7, 0, 1)[..., None]; weed = np.exp(-((Y[:, None] + 11.2 - wave) / .55) ** 2)[..., None]
        col = col * .8 * (1 - .52 * dark) * (1 - .6 * weed) + srgb(COLOUR['moss']) * .6 * weed
    near, far, up = p['near'][..., 0], p['far'][..., 0], p['normal'][..., 2] * 2 - 1
    col = col * (.4 + .6 * near.clip(0, 1))[..., None] * (1 + np.where(stone, .1, .2) * up)[..., None]
    names = np.array(INK)[ink]; lut = lambda d, base: np.array([d.get(n, base) for n in INK], np.float32)[ink]
    orm = np.stack([.3 + .7 * far, lut(ROUGH, .88), lut(METAL, 0)], -1)
    night = col * .05
    if 'flood' in p:
        light = p['flood'][..., 0]; print('FLOOD', name, np.percentile(light[cover], (10, 50, 90, 98)).round(2)); night = col * (1 - np.exp(-light * GLARE))[..., None] * WARM * .95 + col * .03
    lit = noise((h, w), (max(2, int(h / k / 4)), max(2, int(w / k / 3))), rng)
    night[ink == GL] = (AMBER * (.3 + .5 * lit)[..., None])[ink == GL]                                       # every window is lit, not equally
    if name in ('walkway',): night[ink == GL] = AMBER * .5; night[ink == BL] = col[ink == BL] * .25; foot = (ink == BL) & (Y[:, None] < WALK[0] + .46); night[foot] = srgb('#fff1d8') * .95; night[np.isin(ink, (WH, SK))] = col[np.isin(ink, (WH, SK))] * WARM * .3
    if name in ('bascule', 'girder'): night[ink == WH] = srgb('#fff1d8') * .5; night[ink == NA] = col[ink == NA] * .3
    if name == 'vault': night[ink == TE] = srgb('#6f7dff') * .5
    night[ink == GD] = srgb('#ffd98a') * .55
    return col, orm, night, cover


def atlas(tmp, over=2, only=None):
    out = [np.zeros((H, W, 3), np.float32) for _ in range(3)]; cover = np.zeros((H, W), bool)
    for name, (make, u0, y0, w, h, x, y, lying) in SHEET.items():
        if only and name not in only: continue
        k = PX * over; p = shot(make(), u0 + w / 2, w, h, y0, k, os.path.join(tmp, name), lamps(name)); got = [shrink(a.astype(np.float32), over) for a in paint(name, p, u0, y0, k)]
        if lying: got = [np.rot90(a, 1) for a in got]                                                       # up runs to the right, the left edge goes to the top
        a, b = round(y * PX), round(x * PX); n, m = min(got[0].shape[0], H - a), min(got[0].shape[1], W - b)
        for o, g in zip(out, got): o[a:a + n, b:b + m] = g[:n, :m]
        cover[a:a + n, b:b + m] = got[3][:n, :m, 0] > .99
    for n in SWATCH:
        x, y = swatch_at(n); s = (slice(round((y - 1.1) * PX), round((y + 1.1) * PX)), slice(round((x - .35) * PX), round((x + .35) * PX))); c = srgb(COLOUR[n]); cover[s] = True
        glow = {'lit': srgb('#fff1d8') * .95, 'strip': srgb('#fff4e2') * 1.0, 'gold': srgb('#ffd98a') * .6, 'white': c * .22, 'teal': c * .2}.get(n, c * (.12 if n in ('stone', 'dress', 'spire', 'pave') or n.startswith('flag') else .05))
        out[0][s] = c; out[1][s] = (1, ROUGH.get(n, .88), METAL.get(n, 0)); out[2][s] = glow
    return [bleed(o, cover, 24) for o in out]
