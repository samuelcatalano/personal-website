# gathers the light parts: group per vertex, chart label per face. game.npz
from work import S
import sys, numpy as np
import mesh, ras
from scipy import sparse
D = np.load(S + '/parts.npz')
hd = np.load(S + '/head-l.npz')
sh = np.load(S + '/shirt.npz')
lg = np.load(S + '/legs-q.npz')
ar = np.load(S + '/arms.npz')
nk = np.load(S + '/neck.npz')
V, T = (hd['V'].astype(float), hd['T'])
r = np.hypot(V[:, 0] + 0.001, V[:, 2] + 0.018)
bad = (V[:, 1] < 0.345) & (r > 0.056) & (V[:, 2] < 0.02) | (V[:, 1] < 0.338) & (V[:, 2] < -0.02) | (V[:, 1] < 0.3435) & (r > 0.047) & (V[:, 2] < 0.012)
V, T, _ = mesh.biggest(*mesh.compact(V, T[~bad[T].any(1)]))
# faces with no size upset normals and unwrapping
def tidy(V, T):
    a = np.linalg.norm(np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]), axis=1)
    return mesh.compact(V, T[a > 1e-10])[:2]
V, T = tidy(V, T)
parts = {'head': (V, T), 'neck': (nk['V'].astype(float), nk['T']), 'arm_l': (ar['l_V'], ar['l_T']), 'arm_r': (ar['r_V'], ar['r_T']), 'shirt': (sh['V'], sh['T']), 'legs': (lg['V'], lg['T'])}
# smooths chart labels over neighbouring faces
def major(T, lab, k, n):
    e = np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1)
    f = np.tile(np.arange(len(T)), 3)
    o = np.lexsort((e[:, 1], e[:, 0]))
    e, f = (e[o], f[o])
    s = (e[1:] == e[:-1]).all(1)
    a, b = (f[:-1][s], f[1:][s])
    A = sparse.coo_matrix((np.ones(2 * len(a)), (np.concatenate([a, b]), np.concatenate([b, a]))), (len(T),) * 2).tocsr()
    for _ in range(n):
        H = np.eye(k)[lab] * 1.01 + A @ np.eye(k)[lab]
        lab = H.argmax(1)
    return lab
out = {}
for n, (P, F) in parts.items():
    c = P[F].mean(1)
    nn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    nn /= np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-20)
    if n == 'shirt':
        sl = sh['sleeve'][F].mean(1) > 0.5
        lab = np.where(sl, np.where(c[:, 0] > 0, 2, 4), 0) + (nn[:, 2] + np.where(sl, 0, 0.0) + np.where(sl, 0, c[:, 2] * 4) < 0)
        lab = major(F, lab, 6, 40)
    elif n == 'legs':
        # shoes from the cuffs down: sole apart; trousers front and back of each leg
        shoe = c[:, 1] < np.interp(c[:, 2], [-0.09, -0.05, 0.0, 0.04, 0.1], [-0.437, -0.432, -0.424, -0.43, -0.44])
        sole = shoe & (nn[:, 1] < -0.6) & (c[:, 1] < -0.47)
        L = c[:, 0] > -0.004
        back = nn[:, 2] + (c[:, 2] + 0.018) * 6 < 0
        lab = np.where(sole, np.where(L, 8, 9), np.where(shoe, np.where(L, 4, 6) + (nn[:, 0] * np.where(L, 1, -1) < 0), np.where(L, 0, 2) + back))
        lab = major(F, lab, 10, 40)
    else:
        lab = np.zeros(len(F), int)
    out |= {n + '_V': P, n + '_T': F, n + '_lab': lab}
    print(n, len(P), len(F), 'charts', np.bincount(lab))
np.savez(S + '/game.npz', **out)
