# where every point of the donor's left hand lies on a photographed Rocketbox hand (MIT). handmap.npz: per donor vertex-corner independent: surface point -> photo uv
from work import S
import sys, numpy as np
import mesh, ras, nricp, rig
from rbhands import person
from scipy import sparse
from scipy.sparse.csgraph import dijkstra
from scipy.interpolate import RBFInterpolator
def graph(V, T):
    e = np.unique(np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1), axis=0)
    w = np.linalg.norm(V[e[:, 0]] - V[e[:, 1]], axis=1) + 1e-09
    return sparse.coo_matrix((np.r_[w, w], (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (len(V),) * 2).tocsr()
def lines(V, T, wrist, axis):
    'five finger centre lines, thumb first then index to little; found as the tips furthest from the wrist'
    G = graph(V, T)
    d = dijkstra(G, indices=np.where(wrist)[0], min_only=True)
    tips = []
    block = np.zeros(len(V), bool)
    for _ in range(5):
        q = np.where(block | ~np.isfinite(d), -1, d)
        t = int(np.argmax(q))
        tips.append(t)
        g = dijkstra(G, indices=t)
        block |= g < 0.052
    out = []
    F = [dijkstra(G, indices=t) for t in tips]
    own = np.argmin(np.stack(F), 0)
    for k, t in enumerate(tips):
        g = F[k]
        pts = [V[t]]
        for a in np.arange(0.006, 0.066, 0.006):
            m = (np.abs(g - a) < 0.0035) & (own == k)
            pts.append(V[m].mean(0) if m.sum() > 3 else pts[-1])
        out.append(np.array(pts))
    c = np.stack([o[0] for o in out])
    base = V[wrist].mean(0)
    L = np.array([d[t] for t in tips])
    dirs = np.stack([(o[0] - o[6]) / np.linalg.norm(o[0] - o[6]) for o in out])
    mean = dirs.sum(0) / np.linalg.norm(dirs.sum(0))
    th = int(np.argmin(dirs @ mean))
    rest = [i for i in range(5) if i != th]
    rest.sort(key=lambda i: np.linalg.norm(out[i][6] - out[th][3]))
    return ([out[i] for i in [th] + rest], base)
# donor's left hand as modelled
B = rig.D['body']
TT = rig.D['tri']
hb = [i for i, n in enumerate(rig.BONES) if n.endswith('_l') and n.split('_')[0] in ('hand', 'thumb', 'index', 'middle', 'ring', 'pinky', 'lowerarm')]
W = rig.D['W']
m = W[:, hb].sum(1) > 0.9
f = m[TT].all(1)
Vd, Td, (Wd, src) = mesh.compact(rig.D['V'].astype(float), TT[f], [W, np.arange(len(B))])
e, h = (rig.D['head'][rig.IX['lowerarm_l']], rig.D['head'][rig.IX['hand_l']])
u = (h - e) / np.linalg.norm(h - e)
keep = (Vd - h) @ u > -0.045
Vd, Td, (src,) = mesh.biggest(*mesh.compact(Vd, Td[keep[Td].all(1)], [src]))
td = (Vd - h) @ u
pos, uv, j, w, idx = person('Male_Adult_01')
q = pos[:, 0] > 0.57
V0 = pos.astype(float)
Vw, Tw, inv = ras.weld(V0, idx[q[idx].all(1)], 1e-05)
Vr, Tr, _ = mesh.biggest(*mesh.compact(Vw, Tw))
import json
rb = json.load(open(S + '/rbfingers.json'))
names = ('thumb', 'index', 'middle', 'ring', 'pinky')
def tip(V, j):
    a = (j[2] - j[1]) / np.linalg.norm(j[2] - j[1])
    q = V - j[2]
    t = q @ a
    r = np.linalg.norm(q - t[:, None] * a, axis=1)
    m = (r < 0.0135) & (t > 0) & (t < 0.045)
    return j[2] + a * t[m].max()
def joints(V, J):
    return [np.vstack([j[:3], tip(V, np.array(j[:3]))]) for j in J]
Jr = joints(Vr, [np.array(rb[str(k)]) for k in range(5)])
Jd = joints(Vd, [np.stack([rig.D['head'][rig.IX[f'{n}_0{q}_l']] for q in (1, 2, 3)]) for n in names])
wr, wd = (np.array([0.5876451, 1.0455714, 0.0808865]), h)
n1 = lambda v: v / np.linalg.norm(v)
def marks(J, w0):
    ac = n1(J[4][0] - J[1][0])
    al = n1(np.mean([j[0] for j in J[1:]], 0) - w0)
    up = n1(np.cross(al, ac))
    up = up if n1(np.cross(J[2][1] - J[2][0], J[2][2] - J[2][1])) @ ac * 0 == 0 else up
    P = []
    for k, j in enumerate(J):
        d = n1(j[3] - j[0])
        hinge = n1(ac - d * (ac @ d)) if k else n1(np.cross(n1(J[1][0] - J[0][0]), d))
        u = n1(np.cross(d, hinge)) * (1 if k else 1)
        for q, (p, r) in enumerate(zip(j, (0.01, 0.008, 0.007, 0.004))):
            P += [p, p + r * u, p - r * u, p + r * hinge, p - r * hinge]
        P.append((j[0] + j[1]) / 2)
    c = (w0 + J[2][0]) / 2
    P += [w0, w0 + 0.018 * up, w0 - 0.018 * up, w0 + 0.026 * ac, w0 - 0.026 * ac, c + 0.012 * up, c - 0.012 * up, w0 - al * 0.03]
    return np.array(P)
print('finger lengths donor', [round(float(np.linalg.norm(np.diff(j, axis=0), axis=1).sum()), 3) for j in Jd], 'photo hand', [round(float(np.linalg.norm(np.diff(j, axis=0), axis=1).sum()), 3) for j in Jr])
A, Bp = (marks(Jr, wr), marks(Jd, wd))
Y = RBFInterpolator(A, Bp, kernel='thin_plate_spline', smoothing=1e-07)(Vr)
pts, nn, _, _ = nricp.surface(Vd, Td, 80000)
X = nricp.fit(Y, Tr, pts, nn, stiff=(300, 100, 40, 15, 6, 3), reach=(0.02, 0.015, 0.012, 0.009, 0.007, 0.005), dot=0.2)
from scipy.spatial import cKDTree
print('photo hand on the donor: median %.2f mm' % (np.median(cKDTree(pts).query(X)[0]) * 1000))
np.savez(S + '/handmap.npz', V=X, T=Tr, src=src, dV=Vd, dT=Td)
# keep the photo uv per original corner
key = {tuple(np.round(p, 5)): i for i, p in enumerate(Vr)}
tri = idx[q[idx].all(1)]
vi = np.array([[key.get(tuple(np.round(Vw[k], 5)), -1) for k in t] for t in inv[tri]]) if False else None
from scipy.spatial import cKDTree as K_
dd, near = K_(Vr).query(V0[tri].reshape(-1, 3))
ok = (dd.reshape(-1, 3) < 0.0001).all(1)
np.savez(S + '/handphoto.npz', V=X[near.reshape(-1, 3)[ok]], uv=uv[tri[ok]])
print('photo faces', ok.sum())
