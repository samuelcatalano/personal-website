# The skin sheet, 2048 x 2048. Head: one map like a globe seen from its middle, widened at the face; crown apart, seen from above. Neck: a cylinder. Arms: the donor's layout, both arms on one print.
from work import S
import numpy as np, sys
import ras
Z = 2048
CEN = np.array([-0.001, 0.405, -0.004])
P0, P1 = (np.radians(36), np.radians(166))
HEAD = (0, 0, 2048, 1208)
CAP = (8, 1224, 616, 616)
NECK = (640, 1224, 640, 300)
ARM = (640, 1540, 640, 500)
HANDB = (1296, 1224, 744, 816)
_t = np.linspace(-np.pi, np.pi, 4001)
_r = 1 + 2.2 * np.exp(-(_t / 0.78) ** 4)
_u = np.concatenate([[0], np.cumsum((_r[1:] + _r[:-1]) / 2)])
_u /= _u[-1]
_p = np.linspace(P0, P1, 2001)
_q = 1 + 1.4 * np.exp(-((_p - 1.72) / 0.52) ** 4)
_v = np.concatenate([[0], np.cumsum((_q[1:] + _q[:-1]) / 2)])
_v /= _v[-1]
def globe(P):
    d = P - CEN
    r = np.linalg.norm(d, axis=1)
    th = np.arctan2(d[:, 0], d[:, 2])
    ph = np.arccos(np.clip(d[:, 1] / r, -1, 1))
    return (HEAD[0] + np.interp(th, _t, _u) * HEAD[2], HEAD[1] + np.interp(ph, _p, _v) * HEAD[3], r, ph)
def cap(P):
    d = P - CEN
    return (CAP[0] + CAP[2] * (0.5 + d[:, 0] / 0.15), CAP[1] + CAP[3] * (0.5 + (d[:, 2] + 0.004) / 0.15))
def tri_uv(P, T):
    'pixel coordinates per corner, and which faces lie on the crown'
    x, y, r, ph = globe(P)
    top = ph[T].min(1) < P0 + np.radians(4)
    X = x[T]
    w = X.max(1) - X.min(1) > HEAD[2] / 2
    X = np.where(w[:, None] & (X < HEAD[2] / 2), X + HEAD[2], X)
    uv = np.stack([X, y[T]], 2)
    cx, cy = cap(P)
    uv[top] = np.stack([cx[T[top]], cy[T[top]]], 2)
    return (uv, top)
NCOL = -0.018
def neck_uv(P, T):
    a = np.arctan2(P[:, 0], P[:, 2] - NCOL)
    x = NECK[0] + (a / 2 / np.pi + 0.5) * NECK[2]
    y = NECK[1] + np.clip((0.372 - P[:, 1]) / 0.14, 0, 1) * NECK[3]
    X = x[T]
    w = X.max(1) - X.min(1) > NECK[2] / 2
    X = np.where(w[:, None], np.where(X < NECK[0] + NECK[2] / 2, NECK[0] + NECK[2] - 1, X), X)
    return np.stack([X, y[T]], 2)
def draw(uv, z, W=Z, H=Z):
    'rasterise separate triangles (n,3,2) in pixels; larger z wins. Returns face id, barycentrics'
    n = len(uv)
    zb, i, b = ras.raster(uv.reshape(-1, 2).astype(np.float32), z.reshape(-1).astype(np.float32), np.arange(3 * n).reshape(-1, 3), W, H)
    return (i, b)
# the globe's seam: once in place, once one turn to the left
def draw_wrapped(uv, z):
    i, b = draw(uv, z)
    far = np.where(uv[:, :, 0].max(1) > HEAD[2])[0]
    if len(far):
        u2 = uv[far].copy()
        u2[:, :, 0] -= HEAD[2]
        j, c = draw(u2, z[far])
        m = (j >= 0) & (i < 0)
        i[m] = far[j[m]]
        b[m] = c[m]
    return (i, b)
