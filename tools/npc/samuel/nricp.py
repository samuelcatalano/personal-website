# non-rigid fit of a light mesh to a detailed surface: smooth displacement, stiffness easing off
import numpy as np, ras
from scipy import sparse
from scipy.sparse.linalg import splu
from scipy.spatial import cKDTree
def lap(n, T):
    i = np.concatenate([T[:, 0], T[:, 1], T[:, 2]])
    j = np.concatenate([T[:, 1], T[:, 2], T[:, 0]])
    A = sparse.coo_matrix((np.ones(len(i)), (i, j)), (n, n)).tocsr()
    A = (A + A.T > 0).astype(float)
    return sparse.diags(np.asarray(A.sum(1)).ravel()) - A
def surface(V, T, n, seed=0):
    r = np.random.default_rng(seed)
    c = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    a = np.linalg.norm(c, axis=1)
    f = r.choice(len(T), n, p=a / a.sum())
    u = np.sqrt(r.random(n))
    v = r.random(n)
    b = np.stack([1 - u, u * (1 - v), u * v], 1)
    return ((V[T[f]] * b[:, :, None]).sum(1), c[f] / a[f][:, None], f, b)
def fit(V, T, P, N, stiff=(200, 60, 20, 8, 3, 1.5), reach=(0.05, 0.035, 0.025, 0.018, 0.012, 0.009), inner=4, w=None, pin=None, dot=0.45, two=False, anchor=0.0):
    'V, T: mesh to move. P, N: target points and normals. w: trust per vertex 0..1. pin: {index: position}. Returns the moved vertices.'
    n = len(V)
    L = lap(n, T)
    L2 = L.T @ L
    L2 = L2 / np.asarray(L2.diagonal()).mean()
    tree = cKDTree(P)
    X = V.copy()
    w = np.ones(n) if w is None else w
    pi = np.array(list((pin or {}).keys()), int)
    pv = np.array(list((pin or {}).values())).reshape(-1, 3)
    for s, r in zip(stiff, reach):
        for _ in range(inner):
            Nx = ras.normals(X, T).astype(float)
            k = 12
            d, j = tree.query(X, k=k, distance_upper_bound=r)
            ok = np.isfinite(d)
            j = np.where(ok, j, 0)
            c = np.einsum('nki,ni->nk', N[j], Nx)
            c = np.abs(c) if two else c
            score = np.where(ok & (c > dot), d + 0.3 * r * (1 - c), np.inf)
            b = np.argmin(score, 1)
            g = np.isfinite(score[np.arange(n), b])
            q = P[j[np.arange(n), b]]
            nq = N[j[np.arange(n), b]]
            # slide along the surface: pull mostly along its normal
            off = ((q - X) * nq).sum(1)[:, None] * nq
            tgt = X + 0.75 * off + 0.25 * (q - X)
            wt = w * g / (1 + (np.linalg.norm(q - X, axis=1) / (0.5 * r)) ** 2)
            D = wt + anchor * (w < 1e-06)
            rhs = wt[:, None] * (tgt - V)
            if len(pi):
                D = D.copy()
                D[pi] = 50
                rhs[pi] = 50 * (pv - V[pi])
            X = V + splu((sparse.diags(D + 1e-06) + s * L2).tocsc()).solve(rhs)
    return X
