# head scan -> its place on the body scan: similarity from hair and face, then the neck is checked against the collar. head-fit.npz -> head-body.npz (units of the body)
from work import S
import sys, numpy as np
import ras
from scipy.spatial import cKDTree
h = np.load(S + '/head-fit.npz')
V, T, N = (h['V'].astype(float), h['T'], h['N'].astype(float))
b = np.load(S + '/body-out.npz')
A, AN = (b['V'].astype(float), b['N'].astype(float))
m = A[:, 1] > 0.352
A, AN = (A[m], AN[m])
tree = cKDTree(A)
rng = np.random.default_rng(2)
src = np.where(V[:, 1] > -0.2)[0]
k = (A[:, 1].max() - 0.345) / (V[:, 1].max() + 0.28)
s, R, t = (k, np.eye(3), np.array([A[:, 0].mean(), A[:, 1].max() - k * V[:, 1].max(), (A[:, 2].min() + A[:, 2].max()) / 2 - k * (V[src, 2].min() + V[src, 2].max()) / 2]))
for it in range(80):
    i = rng.choice(src, 12000)
    P = s * V[i] @ R.T + t
    d, j = tree.query(P)
    c = (N[i] @ R.T * AN[j]).sum(1)
    ok = (d < max(0.008, 0.03 * 0.95 ** it)) & (c > 0.3)
    X, Y = (V[i][ok], A[j[ok]])
    mx, my = (X.mean(0), Y.mean(0))
    U, D, Vt = np.linalg.svd((Y - my).T @ (X - mx))
    Z = np.diag([1, 1, np.sign(np.linalg.det(U @ Vt))])
    R = U @ Z @ Vt
    s = np.trace(np.diag(D) @ Z) / ((X - mx) ** 2).sum()
    t = my - s * R @ mx
print('scale %.4f (one head unit = %.1f cm)' % (s, s * 180.9), 'pitch %.1f yaw %.1f roll %.1f' % (np.degrees(np.arctan2(R[2, 1], R[2, 2])), np.degrees(np.arcsin(-R[2, 0])), np.degrees(np.arctan2(R[1, 0], R[0, 0]))), 'median distance %.4f' % np.median(d))
P = s * V @ R.T + t
np.savez(S + '/head-body.npz', V=P.astype(np.float32), T=T, C=h['C'], N=(N @ R.T).astype(np.float32), s=s, R=R, t=t)
print('box', P.min(0).round(3), P.max(0).round(3))
d = dict(np.load(S + '/parts.npz'))
d.update(head_V=P, head_T=T)
np.savez(S + '/parts.npz', **d)
