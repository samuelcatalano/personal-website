# Where each portrait was taken from: fits one camera per photo to the face shape measured earlier, with the head level as in the two profiles. Writes cams.json (pixel units of the cut-outs).
from work import S
import json, sys, os, numpy as np, cv2
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as R
V3 = S + '/face-model/'
K = 1638 / 1601
D = 3.1192049980163574
# one unit = 1392 pixels of the neutral front portrait
X = np.load(V3 + 'fit.npz')['X'] / K
U = 1392.0
P3 = np.stack([(X[:, 0] - 839) / U, -(X[:, 1] - 731) / U, -X[:, 2] / U], 1)
lmp = np.load(S + '/lm-photos.npz')
ann = json.load(open(V3 + 'profile_annotations.json'))
SIM = {'2.png': (1.1881, 0.23, (53.7, 61.3)), '16.png': (1.2471, 0.24, (75.5, 80.1))}
def tocut(p, n):
    s, a, t = SIM[n]
    a = np.radians(a)
    M = s * np.array([[np.cos(a), -np.sin(a)], [np.sin(a), np.cos(a)]])
    return np.linalg.solve(M, (np.asarray(p, float) / K - t).T).T
IDX = {'eye': None, 'nasion': 168, 'nose_tip': 1, 'subnasale': 2, 'upper_lip': 0, 'lower_lip': 17}
# rows: right, up, towards the camera
def view(az, el, roll):
    a, e = (az, el)
    f = np.array([np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)])
    r = np.array([np.cos(a), 0, -np.sin(a)])
    u = np.cross(f, r)
    c, s = (np.cos(roll), np.sin(roll))
    return np.stack([c * r + s * u, -s * r + c * u, f])
def project(p, c):
    q = p @ view(*c[:3]).T
    k = c[3] * D / (D - q[:, 2])
    return np.stack([c[4] + q[:, 0] * k, c[5] - q[:, 1] * k], 1)
def solve(p3, p2, az0, w, free_el=True, fix_az=False):
    def f(v):
        c = [az0 if fix_az else v[0], v[1] if free_el else 0, v[2], v[3] * 1000, v[4] * 1000, v[5] * 1000]
        return ((project(p3, c) - p2) * w[:, None]).ravel() / 4
    r = least_squares(f, [az0, 0, 0, 1.1, p2[:, 0].mean() / 1000, p2[:, 1].mean() / 1000], loss='soft_l1')
    v = r.x
    c = [az0 if fix_az else v[0], v[1] if free_el else 0, v[2], v[3] * 1000, v[4] * 1000, v[5] * 1000]
    return (c, np.sqrt((np.linalg.norm(project(p3, c) - p2, axis=1) ** 2 * w).sum() / w.sum()))
w = np.load(V3 + 'fit.npz')['w'].astype(float)
def run(z0):
    p3 = P3 + [0, 0, z0]
    out = {}
    out['11h.png'] = solve(p3, lmp['11'][:468, :2], 0.0, w)
    for n, a in (('9', 0.5), ('8', -0.5)):
        out[n + '.png'] = solve(p3, lmp[n][:468, :2], a, w)
    for n, side, az, eye in (('2.png', 'profile_right', np.pi / 2, 263), ('16.png', 'profile_left', -np.pi / 2, 33)):
        pts = ann[side]['points']
        k = list(pts)
        p2 = tocut([pts[i] for i in k], n)
        q = np.stack([p3[IDX[i] if IDX[i] is not None else eye] for i in k])
        out[n] = solve(q, p2, az, np.array([0.5, 0.6, 1, 1, 1, 1.0]), False, True)
    return out
# depth of the face from the axis: the back of the hair in both profiles must be as far behind the axis as the nose tip is in front of it (the box centre)
z0 = 0.3
for _ in range(6):
    o = run(z0)
    g = []
    for n, x_back in (('2.png', 1157), ('16.png', 121)):
        c = o[n][0]
        s = 1 if n == '2.png' else -1
        nose = P3[1, 2] + z0
        back = s * (x_back - c[4]) / c[3]
        g.append((back - nose) / 2)
    z0 += np.mean(g)
o = run(z0)
print('face depth offset', round(z0, 4))
for n, (c, e) in o.items():
    print(n.ljust(8), 'azimuth %.1f elevation %.1f roll %.1f' % tuple(np.degrees(c[:3])), 'px/unit %.0f centre %.0f %.0f' % tuple(c[3:]), 'error %.1f px' % e)
json.dump({n: dict(az=c[0], el=c[1], roll=c[2], s=c[3], cx=c[4], cy=c[5]) for n, (c, e) in o.items()} | {'z0': z0}, open(S + '/cams.json', 'w'), indent=1)
