"""The real tower of the Ponte Estaiada, from six photographs the owner sent on 2026-12-31. No photograph is in the repository: only the pixels marked on them.
Six cameras and one leg (the other mirrors it) are solved together. Metres; x across the tower, y up, z along the road; the top is at its published 138 m, nothing else is given.
Check: the base comes out 76.5 m wide and the top 36.2; the published figures are 76 and 35.4 (https://en.wikipedia.org/wiki/Oct%C3%A1vio_Frias_de_Oliveira_Bridge). js/world/estaiada.js holds the result divided by three.
  <Blender's python> tools/landmarks/estaiada/measure.py       (numpy only, about 20 s)
Photographs in the order he sent them: 1 day, 2 and 3 from the air at sunset, 4 from the street, 5 at night, 7 day. The sixth is a stitched panorama: straight lines bend."""
import numpy as np

H = 138.
SIZE = {1: (1200, 900), 2: (1200, 692), 3: (640, 1138), 4: (768, 1024), 5: (2000, 1318), 7: (2000, 1500)}
SIDE = {1: 1, 5: 1, 7: 1, 2: -1, 3: -1, 4: -1}   # the side face (z) in view; the leg nearer to the camera is always +x
NAMES = ['xo0', 'xob', 'xot', 'yb', 'xi0', 'xib', 'yib', 'xit', 'hi', 'wz0', 'wzb', 'wzt', 'yr', 'xic', 'yic']   # outer edge: ground, bend, top; inner edge: ground, waist (b, c), top; half depth; ring
START = [37.3, 6.9, 17.5, 87, 26.7, 1.9, 81, 11.7, 133, 6.3, 3.6, 1.8, 89, 1.7, 90.5]
# Corners. O outer face, I inner; T top, B bend, G ground, C top of the waist panel; R ring; + the side in view, - the other; f = the far leg
P = {
 7: {'OT+': (1166.5, 118), 'OT-': (1187.7, 125.4), 'IT+': (1135.4, 175.8), 'OB+': (1126.5, 557.7), 'OB-': (1170, 561.5), 'R': (1146.2, 532.3), 'OG+': (1360.9, 1298.3), 'OG-': (1433.5, 1272.2), 'fOT+': (995.4, 222.3), 'fIT+': (1023.5, 241.2), 'fIT-': (1045.4, 245.4), 'fOT-': (1017.7, 227.7)},
 1: {'IT+': (484.4, 11.1), 'OB+': (458.3, 262.5), 'OB-': (482.8, 257), 'R': (470.6, 243.3), 'OG+': (559.3, 726.7), 'OG-': (601.7, 713.3), 'fOT+': (386.7, 20), 'fIT+': (404.7, 36.1), 'fIT-': (419.4, 41.7), 'fOT-': (399.2, 25.6)},
 5: {'OT+': (1274.3, 145.7), 'OT-': (1298, 147.3), 'IT+': (1252.7, 190), 'OB+': (1232.3, 519.3), 'OB-': (1276, 519.3), 'R': (1254.7, 506), 'OG+': (1335, 1190), 'OG-': (1420.7, 1181.7), 'fOT+': (1162.3, 192.3), 'fIT+': (1179.3, 216.7), 'fIT-': (1203.3, 218)},
 4: {'OT+': (300.5, 24.5), 'OT-': (287, 43.2), 'IT+': (333.7, 63.7), 'R': (352, 323), 'OB+': (367.5, 322.5), 'OB-': (340, 338.7), 'fIT+': (461.3, 135), 'fOT+': (489.5, 131.3), 'fIT-': (448.8, 148.8), 'IB+': (406.3, 371.8), 'fIB+': (428, 380), 'IC+': (405, 318.8), 'fIC+': (428, 325.8)},
 3: {'OT-': (271.1, 132), 'OT+': (288.4, 130.7), 'IT+': (300.7, 160.9), 'fOT+': (347.5, 164.5), 'fOT-': (332, 166.4), 'fIT-': (323, 182.5), 'fIT+': (339.3, 181.4), 'R': (300.7, 384.3), 'OB+': (316.8, 392.7), 'OB-': (286, 392), 'OG-': (210, 860.5), 'OG+': (271.1, 871.8)},
 2: {'OT-': (540.7, 8.6), 'OT+': (556.6, 5.7), 'IT+': (570.2, 37.5), 'fOT+': (623.4, 52.5), 'fOT-': (609.3, 54.5), 'fIT-': (599.8, 67.7), 'fIT+': (613.9, 66.6), 'R': (568.6, 249.5), 'OB-': (556.6, 256.8), 'OB+': (583.6, 256.8), 'OG-': (473, 674)},
}
# Points anywhere along an edge of the lower half: leg (n, f), face (o, i), side
E = {
 7: {'ni+': [(1156.5, 807), (1174.8, 880.9), (1192.2, 950.4), (1203.9, 1007)], 'fo+': [(1043.5, 659), (1019, 776.5), (995.7, 924), (979, 1031)], 'fi+': [(1097.4, 815.7), (1085.7, 924.3), (1078.3, 1013.5)], 'fi-': [(1110.4, 815.7), (1086.1, 1002.6)]},
 1: {'ni+': [(459.3, 410), (464, 450), (473.3, 500), (480, 546.7)], 'fo+': [(361.7, 440), (350, 500), (338.3, 548.3)], 'fi-': [(420, 433.3), (408.3, 500), (399, 538.3)]},
 5: {'ni+': [(1234.4, 745), (1250, 852.5), (1262.3, 938.5)], 'fo+': [(1154.8, 739.6), (1138.7, 841.7), (1103.7, 1024.5)], 'fi+': [(1176.3, 745), (1164.5, 852.5), (1153.2, 922.4)], 'fi-': [(1217.7, 852.5), (1212.3, 927.7)]},
 4: {'no+': [(327.5, 440), (306.7, 506.7), (278.3, 579.6), (258.8, 631.7), (226.3, 717.1), (202.5, 781.7), (175.4, 848.3), (140, 921.3), (102.5, 998.3)], 'no-': [(260.8, 548.3), (223.3, 631.7), (185.8, 715), (151.7, 798.3), (125.4, 865), (106.7, 902.5), (67.1, 977.5)],
        'ni+': [(376.7, 465), (360.8, 531.7), (340, 590), (325.4, 648.3), (300.4, 740), (283.8, 785.8), (272.5, 831.7)], 'fo+': [(480, 415), (555, 623.3), (613.3, 787.9), (636.3, 840), (667.5, 931.7)], 'fi+': [(448.8, 423.3), (480, 540), (500.8, 615), (515.4, 648.3), (575.8, 804.6), (595.8, 871.3)], 'fi-': [(398.8, 415), (413.3, 477.5), (434.2, 573.3), (448.8, 631.7)]},
 3: {'ni+': [(326.8, 422.3), (323, 467.7), (309.8, 640), (306.4, 708.2)], 'fi+': [(338.9, 467.7), (364.5, 640), (366.8, 674)], 'fo+': [(348, 465.5), (375.9, 640), (380.5, 678.6)]},
 2: {'no+': [(574.1, 340), (566.1, 410.5), (557, 485.5), (548.6, 551.4), (537.7, 621.8), (526.8, 685.5)], 'no-': [(540, 340), (526.4, 419.5), (512.7, 494.5), (496.8, 569.5), (488.9, 608.2)], 'ni+': [(588.9, 340), (582, 399.1), (574.1, 474.1), (568.4, 517.3)], 'fo+': [(621.8, 340), (633.2, 419.5), (645.7, 499.1)]},
}
# What the solved faces are then asked: (photograph, face, pixels)
ASK = {
 'gateway in the foot, top left and right, ground': (7, 'no-', [(1343.5, 1198.3), (1379.1, 1191.7), (1427.8, 1271.3), (1369.6, 1294.8)]),
 'steel door, tip and foot': (5, 'no-', [(1344.5, 1040), (1345.7, 1091.3), (1365, 1089.7)]),
 'end of the groove, its two edges': (5, 'no-', [(1339, 1029.7), (1344, 1029.7)]),
 'ring, left and right': (5, 'no+', [(1246.3, 506), (1262.7, 506)]),
 'waist panel': (4, 'side+', [(405, 318.8), (428, 325.8), (406.3, 371.8), (428, 380)]),
 'upper beam, top edge then soffit': (4, 'side+', [(367.5, 182.5), (446.3, 220), (375, 207.5), (410, 220), (443, 240.5)]),
 'pour joints on the inner edge': (4, 'side-', [(347.1, 569.2), (340.8, 595.4), (332.9, 622.5), (325.4, 647.5), (317.1, 674.2), (309.6, 702.5), (300.8, 731.7), (292.1, 761.7)]),
 'the same joints on the outer edge': (4, 'side-', [(278.3, 579.6), (268.8, 604.6), (257.9, 630.4), (247.5, 658.8), (237.9, 687.9), (226.3, 717.1), (214.6, 748.3), (202.5, 780.4)]),
 'anchors of one column of stays': (4, 'side+', [(313.8, 66.3), (318, 79.5), (322, 93.8), (327.5, 108), (331.3, 131.3), (337.5, 161.3), (344.5, 192.5)]),
}


def edge(m, kind, y):   # x of an edge at height y
    if kind == 'o': k = [(m['xo0'], 0.), (m['xob'], m['yb']), (m['xot'], H)]
    else: k = [(m['xi0'], 0.), (m['xib'], m['yib']), (m['xic'], m['yic']), (m['xit'], m['hi'])]
    i = 1
    while i < len(k) - 1 and y > k[i][1]: i += 1
    (a, p), (b, q) = k[i - 1], k[i]; return a + (b - a) * (y - p) / (q - p)


def half(m, y): return m['wz0'] + (m['wzb'] - m['wz0']) * y / m['yb'] if y <= m['yb'] else m['wzb'] + (m['wzt'] - m['wzb']) * (y - m['yb']) / (H - m['yb'])


def corner(m, k, n):
    s = -1 if n[0] == 'f' else 1; n = n.lstrip('f')
    if n == 'R': return np.array([edge(m, 'o', m['yr']), m['yr'], 0.])
    kind, y = {'OT': ('o', H), 'IT': ('i', m['hi']), 'OB': ('o', m['yb']), 'OG': ('o', 0.), 'IB': ('i', m['yib']), 'IC': ('i', m['yic'])}[n[:2]]
    return np.array([s * edge(m, kind, y), y, (1 if n[2] == '+' else -1) * SIDE[k] * half(m, y)])


def turn(yaw, pitch, roll):   # rows: right, up, back
    f = np.array([-np.cos(pitch) * np.cos(yaw), np.sin(pitch), -np.cos(pitch) * np.sin(yaw)]); r = np.cross(f, [0, 1., 0]); r /= np.linalg.norm(r); u = np.cross(r, f); c, s = np.cos(roll), np.sin(roll)
    return np.array([r * c + u * s, -r * s + u * c, -f])


def see(c, k, X):   # c: yaw, pitch, roll, log focal, position, shift of the centre
    q = (np.atleast_2d(X) - c[4:7]) @ turn(*c[:3]).T; d = np.maximum(-q[:, 2], 1); f, (w, h) = np.exp(c[3]), SIZE[k]; return np.c_[w / 2 + c[7] * w + f * q[:, 0] / d, h / 2 + c[8] * h - f * q[:, 1] / d]


def errors(c, k, m):
    r, g = [], 1500 / max(SIZE[k])
    for n, uv in P[k].items(): r += list((see(c, k, corner(m, k, n))[0] - uv) * g / (2.5 if n.lstrip('f')[:2] == 'OB' else 1.5))
    for n, pts in E[k].items():
        s, z = 1 if n[0] == 'n' else -1, (1 if n[2] == '+' else -1) * SIDE[k]; a, b = see(c, k, [[s * edge(m, n[1], y), y, z * half(m, y)] for y in (8., 70.)]); t = (b - a) / np.linalg.norm(b - a)
        r += [((p[0] - a[0]) * t[1] - (p[1] - a[1]) * t[0]) * g / 2.5 for p in pts]
    r = np.array(r); a = np.abs(r); r = np.where(a < 2, r, np.sign(r) * np.sqrt(np.maximum(4 * a - 4, 0)))   # a bad mark pulls less
    return np.r_[r, [(c[5] - 2) / 1.5] if k == 4 else [], c[2] / .03, c[7] / .05, c[8] / .05, (c[3] - np.log(1.2 * max(SIZE[k]))) / .5]   # 4 was taken from the street


def least(fun, x, rounds):
    lam, r = 1e-2, fun(x); f = r @ r
    for _ in range(rounds):
        J = np.empty((len(r), len(x)))
        for j in range(len(x)): h = 1e-5 * max(1, abs(x[j])); y = x.copy(); y[j] += h; J[:, j] = (fun(y) - r) / h
        A, g = J.T @ J, J.T @ r
        for _ in range(12):
            d = np.linalg.solve(A + lam * np.diag(np.diag(A) + 1e-9), -g); s = fun(x + d)
            if s @ s < f: break
            lam *= 5
        else: break
        done = f - s @ s < 1e-5 * f; x, r, f, lam = x + d, s, s @ s, lam / 4
        if done: break
    return x, f


def solve():
    m, cams = dict(zip(NAMES, START)), []
    for k in P:   # each camera alone, from eight places round the tower, then everything together
        w, h = SIZE[k]; tries = []
        for az in (15, 30, 45, 60):
            for g in (.75, 1.3): a, d, y = SIDE[k] * np.radians(az), 170 * g, 6. if k == 4 else 80.; tries.append(least(lambda c: errors(c, k, m), np.array([a, np.arctan2(60 - y, d), 0, np.log(1.2 * max(w, h) * g), d * np.cos(a), y, d * np.sin(a), 0, 0]), 40))
        cams.append(min(tries, key=lambda t: t[1])[0])
    n = len(START); rest = lambda t: [(t[4] - 26) / 15, (t[0] - 38) / 15, t[6] - 81, t[14] - 90.5]
    x, _ = least(lambda x: np.concatenate([errors(x[n + 9 * i:n + 9 * i + 9], k, dict(zip(NAMES, x[:n]))) for i, k in enumerate(P)] + [rest(x[:n])]), np.concatenate([START] + cams), 80)
    return dict(zip(NAMES, x[:n])), {k: x[n + 9 * i:n + 9 * i + 9] for i, k in enumerate(P)}


def on_face(m, c, k, face, uv):   # where a pixel meets a face of the near leg; + above the bend, - below it
    ys = (m['yb'] + 1, H - 1) if face[-1] == '+' else (1., 60.); side = face.startswith('side')
    a, b = (np.array([0., y, SIDE[k] * half(m, y)] if side else [edge(m, face[1], y), y, 0.]) for y in ys); n = np.cross(b - a, [1., 0, 0] if side else [0, 0, 1.])
    w, h = SIZE[k]; f = np.exp(c[3]); d = np.array([(uv[0] - w / 2 - c[7] * w) / f, -(uv[1] - h / 2 - c[8] * h) / f, -1.]) @ turn(*c[:3]); return c[4:7] + d * ((a - c[4:7]) @ n) / (d @ n)


if __name__ == '__main__':
    m, cams = solve(); off = [np.linalg.norm(see(cams[k], k, corner(m, k, n))[0] - uv) * 1500 / max(SIZE[k]) for k in P for n, uv in P[k].items()]
    print('%d corners, median error %.1f px of 1500; base %.1f m, top %.1f m' % (len(off), np.median(off), 2 * m['xo0'], 2 * m['xot']))
    print('metres       ', {k: round(float(v), 2) for k, v in m.items()}); print('in the scene ', {k: round(float(v) / 3, 2) for k, v in m.items()})
    for what, (k, face, pts) in ASK.items(): print('%-48s' % what, ' '.join('(%.1f %.1f %.1f)' % tuple(on_face(m, cams[k], k, face, p)) for p in pts))
