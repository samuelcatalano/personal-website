"""Real positions from ordinary photographs: the cameras of the owner's seven pictures and every marked point of the statue, solved together.

python3 measure.py [solution.json]      (needs numpy; Blender's own Python has it; about 12 s)
Mark the same point in two or more pictures (P, pixels of the crop used for marking). The bronze garland of the plinth, a rectangle, gives the
axes and the scale: its length is 5.4. The photographs are the owner's and stay out of the repository; only the marked pixels are here.
Then `on_plane` turns a traced outline into real lengths, and `meet` finds a point that was not in the list. For another monument: new P, PP, AZ and a new rectangle.
"""
import json
import sys
import numpy as np

PP = {7: (453, 467), 8: (574, 765), 9: (716, 720), 10: (594, 315), 11: (479, 714), 12: (281, 727), 13: (493, 740)}     # middle of each whole picture, in the crop's pixels
FREE = {7: (100, 900), 8: (60, 60), 9: (300, 300), 10: (120, 200), 11: (120, 200), 12: (400, 900), 13: (60, 60)}       # how far it may move: cropped, or perspective corrected afterwards
AZ = {7: 27, 8: 58, 9: 93, 10: 104, 11: -125, 12: -60, 13: -24}                                                         # first guess, degrees from the horse's nose towards its right
UP = {9: [((181, 245), (152, 1210)), ((58, 245), (28, 1210)), ((440, 245), (431, 1210)), ((549, 740), (552, 1190))], 7: [((569, 60), (573, 1260))], 12: [((164, 140), (173, 1000)), ((1025, 170), (1030, 1000))]}   # upright edges of buildings
# F front, B back, R right, L left of the horse; fet = fetlock, nos = nostril, k = knee, sh = shoulder, elb = elbow. A third number = how unsure, in pixels (5)
P = {7:(453,467), 8:(574,765), 9:(716,720), 10:(594,315), 11:(479,714), 12:(281,727), 13:(493,740)}
AZ = {7:27, 8:58, 9:93, 10:104, 11:-125, 12:-60, 13:-24}   # camera azimuth from the horse's nose towards its right, first guess
P = {
 7: dict(FR=(306,1340), FL=(832,1346), RR=(20,1380), midR=(150,1362), midF=(565,1340),
   fetRF=(422,1190), fetLF=(552,1190), fetRH=(254,1235), fetLH=(304,1240), kneeRF=(420,1058), kneeLF=(558,1060), hockRH=(248,1090), hockLH=(318,1105),
   heart=(522,762), toeR=(264,903,12), toeL=(650,912), earR=(566, 182), earL=(616, 199), eyeR=(568, 286), nosR=(688, 355), elbR=(208, 455), handR=(290, 548), kR=(252, 704), shR=(300, 378, 12)),
 8: dict(hockRH=(213,1390), hockLH=(268,1385), heart=(893,965),    tailTip=(172,1252), toeR=(530,1093), earR=(922, 361), earL=(930, 408), eyeR=(941, 456), nosR=(1092, 552), kneeRF=(705, 1343, 12), kneeLF=(845, 1335, 12), elbR=(354, 618), handR=(437, 695, 8), heelR=(447, 1120, 8), kR=(470, 875), shR=(405, 580, 12)),
 9: dict(FR=(1105,1420), midR=(605,1412), fetRH=(325,1285), fetLH=(185,1285), fetRF=(835,1260), fetLF=(868,1258), hockRH=(300,1108), hockLH=(212,1100),
   heart=(940,872), tailRoot=(272,664), tailTip=(90,925), tailApex=(172,641,14), handL=(688,573,10),
   toeR=(790,945), heelR=(676,960), toeL=(748,1010), heelL=(650,1014), shR=(535,405,12), eyeR=(1020, 476, 8), nosR=(1084, 580, 8), earR=(1008, 404, 9), kneeRF=(836, 1122, 12), elbR=(590, 466, 8), handR=(612, 588), kR=(700, 714)),
 10: dict(FR=(1125,1367), RR=(152,1350,10), RL=(60,1387), midR=(625,1353), fetRH=(328,1235), fetLH=(172,1230), fetRF=(825,1225), hockRH=(298,1050), hockLH=(190,1055),
   tailRoot=(252,610), tailTip=(78,876), tailApex=(150,587,14), knob=(382,600),    handL=(668,533,8), toeR=(812,908), heelR=(702,920), toeL=(686,978), heelL=(592,985), shR=(555,345,12), eyeR=(1012, 447, 8), nosR=(1052, 556, 8), earR=(1005, 362, 8), kneeRF=(828, 1086, 12), elbR=(608, 408), handR=(617, 528), kR=(718, 664)),
 11: dict(RL=(840,1338,8), FL=(37,1398), RR=(1108,1366), midL=(405,1378), midB=(970,1346), fetLH=(855,1195), fetRH=(788,1225), fetRF=(392,1225), fetLF=(283,1235,10),    hockLH=(830,1020), hockRH=(800,1045), eyeL=(168,518), earL=(183,443), tailRoot=(785,576), tailTip=(950,808), tailApex=(895,526,14), knob=(672,582), handL=(425,566),
   kL=(355,718), toeL=(277,938), heelL=(378,935,8), toeR=(500,985,8), shL=(520,385,12), elbL=(468,490,12), kneeRF=(388, 1103, 12), kneeLF=(290, 1108, 12), nosL=(80, 604)),
 12: dict(FL=(270,1436,8), FR=(14,1455), midF=(140,1441), midL=(690,1430), fetLF=(328,1283), fetRH=(765,1290), fetLH=(930,1288), hockRH=(785,1115), hockLH=(918,1105),
   heart=(211,848), eyeL=(200,432), tailRoot=(852,662), tailTip=(992,937), tailApex=(935,645,14), knob=(712,640),
   handL=(470,553), kL=(538,745), toeL=(487,977), heelL=(562,990), shL=(632,395,12), elbL=(645,515,12), kneeLF=(330, 1142, 12), nosL=(120, 508), nosR=(82, 505, 8), eyeR=(117, 432, 8), earR=(126, 338), earL=(190, 331)),
 13: dict(fetRF=(218,1405), fetLF=(305,1402), fetRH=(508,1435), fetLH=(668,1437), kneeRF=(216,1262), kneeLF=(313,1270), hockRH=(515,1265), hockLH=(665,1265),
   heart=(199,932), handL=(395,628), kL=(495,812), toeL=(512,1068,8), shL=(518,480,12), elbL=(545,610,10), shR=(372,480,12), toeR=(125,1088,10), nosR=(167, 521), nosL=(222, 521), eyeR=(141, 446), eyeL=(254, 447), earR=(152, 336), earL=(238, 339)),
}
A = 2.7          # half the length of the garland
CORNERS = {'FR': (1, 1), 'FL': (1, -1), 'RR': (-1, 1), 'RL': (-1, -1), 'midR': (0, 1), 'midL': (0, -1), 'midF': (1, 0), 'midB': (-1, 0)}
SHOTS, NAMES = sorted(P), sorted({n for d in P.values() for n in d} - set(CORNERS))
OBS = [(i, n, *(v if len(v) == 3 else (*v, 5))) for i, k in enumerate(SHOTS) for n, v in P[k].items()]


def turn(w):
    t = np.linalg.norm(w) + 1e-12; k = w / t; K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]]); return np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * K @ K


def look(p, t):
    f = (t - p) / np.linalg.norm(t - p); r = np.cross(f, [0, 1, 0]); r /= np.linalg.norm(r); return np.array([r, np.cross(r, f), -f])


R0, start = [], []
for k in SHOTS:   # 13 units away, eyes at a person's height, looking at the horse's belly
    a = np.radians(AZ[k]); p = np.array([13 * np.cos(a), -2.2, 13 * np.sin(a)]); R0.append(look(p, np.array([0, 2.6, 0.]))); start += [0, 0, 0, *p, np.log(2600.), *PP[k]]
C = len(start); start += [1.4, -2.4] + [q for n in NAMES for q in (0., 3., .5 if n.endswith('R') else -.5 if n.endswith('L') else 0.)]   # half width of the garland, height of the eyes, points
AT = {n: C + 2 + 3 * i for i, n in enumerate(NAMES)}


def place(x, n): return np.array([A * CORNERS[n][0], 0, x[C] * CORNERS[n][1]]) if n in CORNERS else x[AT[n]:AT[n] + 3]


def see(c, i, X):
    q = turn(c[:3]) @ R0[i] @ (X - c[3:6]); return np.array([c[7] + np.exp(c[6]) * q[0] / -q[2], c[8] - np.exp(c[6]) * q[1] / -q[2]])


def errors(x):
    r = []
    for i, n, u, v, s in OBS:
        e = (see(x[9 * i:9 * i + 9], i, place(x, n)) - (u, v)) / s; m = np.linalg.norm(e); r += list(e * (1 if m < 2 else np.sqrt(4 * m - 4) / m))   # a bad mark pulls less
    for i, k in enumerate(SHOTS):
        c = x[9 * i:9 * i + 9]; r += [(c[7] - PP[k][0]) / FREE[k][0], (c[8] - PP[k][1]) / FREE[k][1], (c[6] - np.log(2400)) / .6, (c[4] - x[C + 1]) / .35]
        u, f = turn(c[:3]) @ R0[i] @ np.array([0, 1., 0]), np.exp(c[6])
        for p, q in UP.get(k, ()):
            d = np.array([f * u[0] + (p[0] - c[7]) * u[2], -f * u[1] + (p[1] - c[8]) * u[2]]); d /= np.linalg.norm(d); r.append(((q[0] - p[0]) * d[1] - (q[1] - p[1]) * d[0]) / 6)
    return np.array(r + [(x[C + 1] + 2.4) / .8])


def solve(x, rounds=80):
    lam, r = 1e-2, errors(x); f = r @ r
    for _ in range(rounds):
        J = np.empty((len(r), len(x)))
        for j in range(len(x)): h = 1e-5 * max(1, abs(x[j])); y = x.copy(); y[j] += h; J[:, j] = (errors(y) - r) / h
        H, g = J.T @ J, J.T @ r
        for _ in range(10):
            d = np.linalg.solve(H + lam * np.diag(np.diag(H) + 1e-9), -g); s = errors(x + d)
            if s @ s < f: break
            lam *= 5
        else: break
        done = f - s @ s < 1e-4 * f; x, r, f, lam = x + d, s, s @ s, lam / 4
        if done: break
    return x


def camera(x, k): i = SHOTS.index(k); c = x[9 * i:9 * i + 9]; return turn(c[:3]) @ R0[i], c[3:6], np.exp(c[6]), c[7:9]


def rays(x, k, uv):
    R, p, f, pp = camera(x, k); uv = np.atleast_2d(uv).astype(float); return p, np.c_[(uv[:, 0] - pp[0]) / f, -(uv[:, 1] - pp[1]) / f, -np.ones(len(uv))] @ R


def on_plane(x, k, uv, value, axis=2): p, d = rays(x, k, uv); return p + d * ((value - p[axis]) / d[:, axis])[:, None]   # where pixels meet the plane axis = value


def meet(x, **marks):   # meet(x, w12=(800, 945), w11=(553, 865)): one point from two or more pictures
    M, b = np.zeros((3, 3)), np.zeros(3)
    for k, uv in marks.items(): p, d = rays(x, int(k[1:]), uv); d = d[0] / np.linalg.norm(d[0]); q = np.eye(3) - np.outer(d, d); M += q; b += q @ p
    return np.linalg.solve(M, b)


if __name__ == '__main__':
    x = solve(np.array(start, float)); off = [np.linalg.norm(see(x[9 * i:9 * i + 9], i, place(x, n)) - (u, v)) for i, n, u, v, s in OBS]
    print('%d marks, median error %.1f px of about 1500; half width of the garland %.2f' % (len(OBS), np.median(off), x[C]))
    for n in NAMES: print('%-9s %6.2f %6.2f %6.2f' % (n, *place(x, n)))
    if len(sys.argv) > 1: json.dump(dict(points={n: list(place(x, n)) for n in NAMES}, cameras={k: [np.asarray(v).tolist() for v in camera(x, k)] for k in SHOTS}), open(sys.argv[1], 'w'))
