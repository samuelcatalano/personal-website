# keeps what can be seen from outside: the reconstruction is a hollow skin with an inner wall. python outer.py in.npz out.npz [dirs] [size]
from work import S
import sys, numpy as np
import ras, mesh
def outer(V, T, C, n=220, size=1500, grow=2):
    seen = np.zeros(len(T), int)
    g = np.pi * (3 - np.sqrt(5))
    c = (V.min(0) + V.max(0)) / 2
    ext = np.linalg.norm(V - c, axis=1).max() * 2.04
    N = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    for k in range(n):
        y = 1 - 2 * (k + 0.5) / n
        cam = ras.Cam(np.degrees(g * k), size, size, size / ext, c, el=np.degrees(np.arcsin(y)))
        _, i, _ = cam.render(V.astype(np.float32), T)
        t = np.unique(i[i >= 0])
        t = t[N[t] @ cam.f > 0]
        seen[t] += 1
    ok = seen > 0
    for _ in range(grow):
        v = np.zeros(len(V), bool)
        v[T[ok]] = True
        ok = ok | v[T].all(1)
    P, F, a = mesh.compact(V, T[ok], [C])
    return mesh.biggest(P, F, a)
if __name__ == '__main__':
    d = np.load(sys.argv[1])
    P, F, (c,) = outer(d['V'].astype(float), d['T'], d['C'].astype(float))
    np.savez(sys.argv[2], V=P.astype(np.float32), T=F, C=c.astype(np.float32), N=ras.normals(P, F))
    print('kept', len(F), 'of', len(d['T']), 'triangles; borders', [len(l) for l in mesh.loops(F)][:12])
