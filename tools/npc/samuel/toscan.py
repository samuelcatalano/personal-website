# raw reconstruction -> scan.npz standing up (y up, facing +z) with a colour per vertex
import sys, os, numpy as np, cv2
import glb, ras
src, dst = sys.argv[1:3]
parts, imgs, j = glb.load(src)
p = parts[0]
P = p['pos'][:, [0, 2, 1]] * [1, -1, 1]
col = glb.sample(imgs[0], p['uv']).astype(np.float32) / 255
V, T, inv = ras.weld(P.astype(np.float64), p['tri'], 1e-07)
C = np.zeros((len(V), 3))
n = np.bincount(inv, minlength=len(V))
[np.add.at(C[:, k], inv, col[:, k]) for k in range(3)]
C /= n[:, None]
T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]
N = ras.normals(V, T)
np.savez(dst, V=V.astype(np.float32), T=T, C=C.astype(np.float32), N=N)
print(dst, 'verts', len(V), 'tris', len(T), 'bounds', V.min(0).round(3), V.max(0).round(3))
