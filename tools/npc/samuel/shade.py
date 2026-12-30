# how much of the sky each point sees (front of the body at rest), from depth maps taken all round: soft shade under the jaw and in the sleeves
from work import S
import sys, numpy as np
import ras, math
def sky(P, N, meshes, n=140, W=700, span=0.62, c=(0, 0.22, 0), bias=0.0022):
    V = np.concatenate([v for v, _ in meshes]).astype(np.float32)
    o = np.cumsum([0] + [len(v) for v, _ in meshes])
    T = np.concatenate([t + a for (_, t), a in zip(meshes, o)])
    num, den = (np.zeros(len(P)), np.zeros(len(P)))
    c = np.array(c)
    for k in range(n):
        y = 1 - 2 * (k + 0.5) / n
        a = k * 2.399963
        d = np.array([math.sqrt(1 - y * y) * math.sin(a), y, math.sqrt(1 - y * y) * math.cos(a)])
        if y < -0.35:
            continue
        cam = ras.Cam(math.degrees(math.atan2(d[0], d[2])), W, W, W / span, tuple(c), el=math.degrees(math.asin(y)))
        xy, z = cam.project(V)
        zb, i, _ = ras.raster(xy, z, T, W, W)
        q, zq = cam.project(P)
        x, yy = (np.clip(q[:, 0].astype(int), 0, W - 1), np.clip(q[:, 1].astype(int), 0, W - 1))
        top = np.where(i[yy, x] >= 0, zb[yy, x], -9)
        w = np.clip(N @ d, 0, 1) * (0.45 + 0.55 * max(y, 0))
        num += w * (zq + bias >= top)
        den += w
    return num / np.maximum(den, 1e-09)
