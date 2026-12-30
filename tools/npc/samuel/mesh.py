import numpy as np
from scipy import sparse
from scipy.sparse.csgraph import connected_components
def cut(V, T, f, attrs=()):
    'keeps f < 0, splitting triangles on the line f = 0 so the border is smooth. attrs: per-vertex arrays to interpolate.'
    f = np.asarray(f, float).copy()
    f[np.abs(f) < 1e-07] = 1e-07
    s = f[T] > 0
    k = s.sum(1)
    keep = T[k == 0]
    E = {}
    nv = [V]
    na = [[a] for a in attrs]
    n = len(V)
    add = []
    new = []
    e = []
    for c, tri in ((1, T[k == 1]), (2, T[k == 2])):
        ss = f[tri] > 0
        lone = np.argmax(ss if c == 1 else ~ss, 1)
        r = np.stack([tri[np.arange(len(tri)), (lone + i) % 3] for i in range(3)], 1)
        e.append((c, r))
    pairs = np.concatenate([np.concatenate([r[:, [0, 1]], r[:, [0, 2]]]) for _, r in e]) if e else np.zeros((0, 2), int)
    key = np.sort(pairs, 1)
    uq, inv = np.unique(key, axis=0, return_inverse=True)
    inv = inv.reshape(-1)
    t = f[uq[:, 0]] / (f[uq[:, 0]] - f[uq[:, 1]])
    mix = lambda A: A[uq[:, 0]] + (A[uq[:, 1]] - A[uq[:, 0]]) * t.reshape((-1,) + (1,) * (A.ndim - 1))
    V2 = np.concatenate([V, mix(V)])
    A2 = [np.concatenate([a, mix(a)]) for a in attrs]
    o = 0
    out = [keep]
    for c, r in e:
        m = len(r)
        a = n + inv[o:o + m]
        b = n + inv[o + m:o + 2 * m]
        o += 2 * m
        # the lone corner goes
        if c == 1:
            out += [np.stack([a, r[:, 1], r[:, 2]], 1), np.stack([a, r[:, 2], b], 1)]
        else:
            out += [np.stack([r[:, 0], a, b], 1)]
    return compact(V2, np.concatenate(out), A2)
def compact(V, T, attrs=()):
    T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]
    u, inv = np.unique(T, return_inverse=True)
    return (V[u], inv.reshape(-1, 3), [a[u] for a in attrs])
def adj(n, T):
    i = np.concatenate([T[:, 0], T[:, 1], T[:, 2]])
    j = np.concatenate([T[:, 1], T[:, 2], T[:, 0]])
    A = sparse.coo_matrix((np.ones(len(i)), (i, j)), (n, n)).tocsr()
    A = (A + A.T > 0).astype(np.float64)
    return A
def biggest(V, T, attrs=(), keep=1):
    n, lab = connected_components(adj(len(V), T), directed=False)
    c = np.bincount(lab[T[:, 0]], minlength=n)
    ok = np.isin(lab, np.argsort(-c)[:keep])
    return compact(V, T[ok[T[:, 0]]], attrs)
def smooth(V, T, it, w=None, lam=0.5, mu=None):
    A = adj(len(V), T)
    W = sparse.diags(1 / np.maximum(A.sum(1).A1 if hasattr(A.sum(1), 'A1') else np.asarray(A.sum(1)).ravel(), 1)) @ A
    w = np.ones(len(V)) if w is None else w
    V = V.copy()
    for k in range(it):
        V += (lam if mu is None or k % 2 == 0 else mu) * w[:, None] * (W @ V - V)
    return V
def loops(T):
    'border loops as ordered vertex lists'
    e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]])
    k = np.sort(e, 1)
    u, inv, c = np.unique(k, axis=0, return_inverse=True, return_counts=True)
    b = e[c[inv.reshape(-1)] == 1]
    nxt = {}
    for a, z in b:
        nxt.setdefault(int(a), []).append(int(z))
    out = []
    while nxt:
        s = next(iter(nxt))
        L = [s]
        cur = nxt[s].pop()
        if not nxt[s]:
            del nxt[s]
        while cur != s and cur in nxt:
            L.append(cur)
            n = nxt[cur].pop()
            if not nxt[cur]:
                del nxt[cur]
            cur = n
        out.append(np.array(L))
    return sorted(out, key=len, reverse=True)
def normals_calm(V, T, it=5, least=0.6):
    'vertex normals, with those of creases that turn against their surroundings taken from the neighbourhood'
    import ras
    n = ras.normals(V, T).astype(float)
    s = smooth(n, T, it)
    s /= np.maximum(np.linalg.norm(s, axis=1, keepdims=True), 1e-09)
    k = np.clip(((n * s).sum(1) - least) / 0.25, 0, 1)[:, None]
    n = n * k + s * (1 - k)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-09)
def spread(W, T, it, a=0.5):
    'values shared with the neighbours'
    A = adj(len(W), T)
    R = sparse.diags(1 / np.maximum(np.asarray(A.sum(1)).ravel(), 1)) @ A
    [None for _ in range(it) if (W := ((1 - a) * W + a * (R @ W))) is None]
    return W
def calm(V, T, least=25):
    'a garment as it goes into the file: borders of more than `least` points run smooth, triangles that fell over their neighbours are eased flat'
    import ras
    V, rims = (V.copy(), [l for l in loops(T) if len(l) > least])
    for l in rims:
        c = V[l].copy()
        for _ in range(10):
            c = c + 0.5 * (0.5 * (np.roll(c, 1, 0) + np.roll(c, -1, 0)) - c)
        V[l] = c
    ring = np.zeros(len(V))
    ring[np.concatenate(rims)] = 1
    for _ in range(12):
        n = smooth(ras.normals(V, T).astype(float), T, 6)
        f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
        f /= np.maximum(np.linalg.norm(f, axis=1, keepdims=True), 1e-20)
        bad = (f * n[T].mean(1)).sum(1) < 0.15
        if not bad.any():
            break
        w = np.zeros(len(V))
        w[T[bad]] = 1
        V = smooth(V, T, 8, np.clip(spread(w[:, None], T, 2)[:, 0] * 4, 0, 1) * (1 - ring) * 0.9)
    print('folded triangles left', int(bad.sum()))
    near = spread(ring[:, None], T, 3)[:, 0] * (ring < 1)
    return smooth(V, T, 4, np.clip(near * 3, 0, 0.5))
