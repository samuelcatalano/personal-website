# The shirt is modelled with the arms down (standing photos). This finds its shape with the arms out, from the T-pose scan. Saves shirt.npz: rest = arms-out shape in the rig's T-pose, plus the standing shape brought back to that pose.
from work import S
import sys, numpy as np
import rig, mesh, ras, nricp
from scipy.spatial import cKDTree
from scipy import sparse
d = dict(np.load(S + '/parts.npz'))
s = np.load(S + '/shirtA-q.npz')
V, T, Q = (s['V'], s['T'], s['Q'])
B = rig.D['body']
TT = rig.D['tri']
m = B[TT].all(1)
Vd, Td, (Wd,) = mesh.compact(rig.D['V'], TT[m], [rig.D['W']])
X = rig.pose(rig.arms_down())
PT = rig.donor(Vd, Wd)
PA = rig.skin(PT, Wd, X)
keep = np.array([not any((k in b for k in ('hand', 'thumb', 'index', 'middle', 'ring', 'pinky', 'calf', 'foot', 'ball', 'head'))) for b in rig.BONES])
Wk = Wd * keep
# Sleeve or torso: split at the sleeve seam (shoulder top to armpit). How much the arm moves a point depends on its distance from that seam along the cloth, never through the air.
from scipy.sparse.csgraph import dijkstra
E = np.unique(np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1), axis=0)
ln = np.linalg.norm(V[E[:, 0]] - V[E[:, 1]], axis=1)
G = sparse.coo_matrix((np.concatenate([ln, ln]), (np.concatenate([E[:, 0], E[:, 1]]), np.concatenate([E[:, 1], E[:, 0]]))), (len(V), len(V))).tocsr()
A = mesh.adj(len(V), T)
R = sparse.diags(1 / np.asarray(A.sum(1)).ravel()) @ A
sl = np.zeros(len(V))
arm = {}
for s_, sg in (('l', 1), ('r', -1)):
    seam = np.interp(V[:, 1], [0.08, 0.11, 0.13, 0.15, 0.17, 0.24, 0.31], [0.14, 0.1285, 0.118, 0.1135, 0.112, 0.102, 0.088])
    side = (V[:, 0] * sg > seam) & (V[:, 1] > 0.085)
    from scipy.sparse.csgraph import connected_components
    H0 = np.linalg.norm(V - (rig.AJ[s_][1] * 0.8 + rig.AJ[s_][0] * 0.2), axis=1)
    sub = np.where(side)[0]
    n, lab = connected_components(G[sub][:, sub], directed=False)
    big = lab[np.argmin(H0[sub])]
    side = np.zeros(len(V), bool)
    side[sub[lab == big]] = True
    cross = side[E[:, 0]] != side[E[:, 1]]
    src = np.unique(E[cross])
    g = dijkstra(G, indices=src, min_only=True)
    sd = np.where(side, g, -g)
    x = np.clip((sd + 0.03) / 0.075, 0, 1)
    arm[s_] = x * x * (3 - 2 * x)
    sl = np.maximum(sl, side)
sm = Wk.sum(1) > 0.5
armb = [rig.IX[k + s_] for k in ('upperarm_', 'lowerarm_') for s_ in 'lr']
pts, nn, f, b = nricp.surface(PA, Td, 160000)
ok = sm[Td[f]].all(1)
pts, f, b = (pts[ok], f[ok], b[ok])
Wp = (Wk[Td[f]] * b[:, :, None]).sum(1)
aw = Wp[:, armb].sum(1) / Wp.sum(1)
Wp[:, armb] = 0
ok = aw < 0.75
pts, Wp = (pts[ok], Wp[ok] / Wp[ok].sum(1, keepdims=True))
dist, j = cKDTree(pts).query(V, k=8)
w = 1 / (dist + 0.002) ** 2
W = (Wp[j] * w[:, :, None]).sum(1) / w.sum(1, keepdims=True)
for _ in range(40):
    W = 0.5 * W + 0.5 * (R @ W)
W *= (1 - np.maximum(arm['l'], arm['r']))[:, None]
for s_ in 'lr':
    W[:, rig.IX['upperarm_' + s_]] += arm[s_]
def four(W):
    i = np.argsort(-W, 1)[:, :4]
    o = np.zeros_like(W)
    np.put_along_axis(o, i, np.take_along_axis(W, i, 1), 1)
    o[o < 0.01] = 0
    return o / o.sum(1, keepdims=True)
# bound with the arms down; the bones alone carry it to the T-pose
W = four(W)
OUT = {n: (Rm.T, -Rm.T @ tm) for n, (Rm, tm) in X.items()}
Vt = rig.skin(V, W, OUT)
P, N, _, _ = nricp.surface(d['shirtT_V'], d['shirtT_T'], 260000)
TV = d['shirtT_V']
hv = [TV[l] for l in mesh.loops(d['shirtT_T']) if len(l) > 150 and abs(TV[l][:, 0].mean()) < 0.1]
pin = {}
# the open end of a sleeve in the T-pose scan: per direction round the arm, the outermost cloth
def rim(sg):
    q = TV[TV[:, 0] * sg > 0.18]
    c = np.array([sg * 0.205, 0.258, 0.008])
    ph = np.arctan2(q[:, 1] - c[1], q[:, 2] - c[2])
    r = np.hypot(q[:, 1] - c[1], q[:, 2] - c[2])
    out = []
    n = 48
    for k in range(n):
        m = np.abs(np.angle(np.exp(1j * (ph - (-np.pi + (k + 0.5) / n * 2 * np.pi))))) < 0.1
        if m.sum() < 8:
            continue
        x = q[m, 0] * sg
        e = np.percentile(x, 99)
        s = m.nonzero()[0][x > e - 0.01]
        w = s[np.argsort(-r[s])[:12]]
        out.append(q[w].mean(0))
    o = np.array(out)
    for _ in range(3):
        o = 0.25 * np.roll(o, 1, 0) + 0.5 * o + 0.25 * np.roll(o, -1, 0)
    return o
hv += [rim(1), rim(-1)]
peri = lambda L: np.linalg.norm(np.diff(np.vstack([L, L[:1]]), axis=0), axis=1).sum()
for l in [l for l in mesh.loops(T) if len(l) > 25]:
    c = Vt[l].mean(0)
    H = hv[int(np.argmin([np.linalg.norm(h.mean(0) - c) for h in hv]))]
    hc = H.mean(0)
    U = np.linalg.svd(H - hc, full_matrices=False)[2][:2]
    # walk both loops by length, starting where they are highest (sleeves) or most forward (collar, hem)
    def walk(L):
        L = np.vstack([L, L[:1]])
        s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(L, axis=0), axis=1))])
        return (s / s[-1], L)
    key = 1 if abs(hc[0]) > 0.1 else 2
    x = Vt[l]
    A_, B_ = (np.roll(x, -int(np.argmax(x[:, key])), 0), np.roll(H, -int(np.argmax(H[:, key])), 0))
    la = np.roll(l, -int(np.argmax(x[:, key])))
    sa, LA = walk(A_)
    best = None
    for rev in (False, True):
        C_ = np.vstack([B_[:1], B_[1:][::-1]]) if rev else B_
        sb, LB = walk(C_)
        tg = np.stack([np.interp(sa[:-1], sb, LB[:, i]) for i in range(3)], 1)
        e = np.linalg.norm(tg - A_, axis=1).mean()
        best = (e, tg) if best is None or e < best[0] else best
    # collar and hem: same direction seen from the middle
    if key == 2:
        y = H - hc
        q = Vt[la] - c
        at = np.mod(np.arctan2(y[:, 0], y[:, 2]), 2 * np.pi)
        ax = np.mod(np.arctan2(q[:, 0], q[:, 2]), 2 * np.pi)
        o = np.argsort(at)
        tg = np.stack([np.interp(ax, at[o], H[o, i], period=2 * np.pi) for i in range(3)], 1)
        best = (np.linalg.norm(tg - Vt[la], axis=1).mean(), tg)
    print('border', len(l), 'at', c.round(2), 'length %.3f -> %.3f' % (peri(V[l]), peri(H)), 'moves %.4f' % best[0])
    pin |= {int(i): p for i, p in zip(la, best[1])}
Y = nricp.fit(Vt, T, P, N, pin=pin, stiff=(400, 150, 60, 25, 10, 5), reach=(0.07, 0.05, 0.035, 0.025, 0.018, 0.012), dot=0.3)
# even the net out along the cloth, borders fixed
tree = cKDTree(P)
free = np.ones(len(V))
free[list(pin)] = 0
for _ in range(25):
    Y1 = Y + 0.5 * free[:, None] * (R @ Y - Y)
    dd, j = tree.query(Y1)
    Y = Y1 - ((Y1 - P[j]) * N[j]).sum(1)[:, None] * N[j] * (dd < 0.02)[:, None] * free[:, None]
dd = tree.query(Y)[0]
print('arms-out shape: distance median %.5f 95%% %.4f' % (np.median(dd), np.percentile(dd, 95)))
np.savez(S + '/shirt.npz', V=V, T=T, Q=Q, W=W, out=Y, bones=Vt, sleeve=sl)
d.update(sT_V=Vt, sT_T=T, sY_V=Y, sY_T=T)
np.savez(S + '/parts.npz', **d)
