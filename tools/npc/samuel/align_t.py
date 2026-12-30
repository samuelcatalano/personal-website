# puts the T-pose scan on the photos' standing scan: one similarity from torso and legs (arms and head left out), robust ICP
from work import S
import sys, numpy as np
import ras, mesh
from outer import outer
from scipy.spatial import cKDTree
d = np.load(S + '/tpose-hi.npz')
V, T, C = outer(d['V'].astype(float), d['T'], d['C'].astype(float))[:3]
C = C[0]
a = np.load(S + '/body-out.npz')
A = a['V'].astype(float)
AN = a['N'].astype(float)
sel = (np.abs(A[:, 0]) < 0.115) & (A[:, 1] < 0.27)
tree = cKDTree(A[sel])
An = AN[sel]
Ap = A[sel]
k = (A[:, 1].max() - A[:, 1].min()) / (V[:, 1].max() - V[:, 1].min())
s, R, t = (k, np.eye(3), np.array([0, A[:, 1].min() - k * V[:, 1].min(), 0]))
rng = np.random.default_rng(1)
N = ras.normals(V, T)
for it in range(60):
    P = s * V @ R.T + t
    m = (np.abs(P[:, 0]) < 0.11) & (P[:, 1] < 0.255)
    idx = rng.choice(np.where(m)[0], 30000)
    dist, j = tree.query(P[idx])
    nn = (N[idx] @ R.T * An[j]).sum(1)
    lim = max(0.006, 0.03 * 0.93 ** it)
    ok = (dist < lim) & (nn > 0.6)
    X, Y = (V[idx][ok], Ap[j[ok]])
    mx, my = (X.mean(0), Y.mean(0))
    U, D, Vt = np.linalg.svd((Y - my).T @ (X - mx))
    Z = np.diag([1, 1, np.sign(np.linalg.det(U @ Vt))])
    R = U @ Z @ Vt
    s = np.trace(np.diag(D) @ Z) / ((X - mx) ** 2).sum()
    t = my - s * R @ mx
P = s * V @ R.T + t
np.savez(S + '/tpose-out.npz', V=P.astype(np.float32), T=T, C=C.astype(np.float32), N=ras.normals(P, T))
print('scale %.4f, turn %.1f deg, middle distance %.4f, pairs %d' % (s, np.degrees(np.arccos((np.trace(R) - 1) / 2)), np.median(dist[ok]), ok.sum()), 'tris', len(T), 'box', P.min(0).round(3), P.max(0).round(3))
