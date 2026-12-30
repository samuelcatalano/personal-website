import ctypes, numpy as np, os, math, subprocess
from work import S
_lib = os.path.join(S, 'ras.so')
if not os.path.exists(_lib):
    subprocess.run(['cc', '-O3', '-shared', '-fPIC', '-o', _lib, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'ras.c')], check=True)
_l = ctypes.CDLL(_lib)
f = np.ctypeslib.ndpointer
_l.raster.argtypes = [f(np.float32, flags='C'), f(np.float32, flags='C'), f(np.int64, flags='C'), ctypes.c_int64, ctypes.c_int, ctypes.c_int, f(np.float32, flags='C'), f(np.int32, flags='C'), f(np.float32, flags='C')]
_l.raster.restype = None
def raster(xy, z, tri, W, H):
    zb = np.full(W * H, -np.inf, np.float32)
    i = np.full(W * H, -1, np.int32)
    b = np.zeros(2 * W * H, np.float32)
    _l.raster(np.ascontiguousarray(xy, np.float32), np.ascontiguousarray(z, np.float32), np.ascontiguousarray(tri, np.int64), len(tri), W, H, zb, i, b)
    b = b.reshape(H, W, 2)
    return (zb.reshape(H, W), i.reshape(H, W), np.dstack([b, 1 - b.sum(2, keepdims=True)]))
# attribute per vertex -> per pixel
def lerp(attr, tri, i, b):
    o = np.zeros(i.shape + (attr.shape[1],), np.float32)
    m = i >= 0
    t = tri[i[m]]
    o[m] = (attr[t] * b[m][:, :, None]).sum(1)
    return o
class Cam:
    'glTF space (y up, he faces +z). az 90 sees his left side (+x). ortho when dist is None. s: pixels per unit at the centre plane.'
    def __init__(self, az, W, H, s, c=(0, 0, 0), dist=None, el=0, off=(0, 0)):
        a, e = (math.radians(az), math.radians(el))
        self.f = np.array([math.sin(a) * math.cos(e), math.sin(e), math.cos(a) * math.cos(e)])
        self.r = np.array([math.cos(a), 0, -math.sin(a)])
        self.u = np.cross(self.f, self.r)
        self.W, self.H, self.s, self.c, self.dist, self.off = (W, H, s, np.asarray(c, float), dist, off)
    def project(self, P):
        q = P - self.c
        x, y, z = (q @ self.r, q @ self.u, q @ self.f)
        k = self.s if self.dist is None else self.s * self.dist / (self.dist - z)
        return (np.stack([self.W / 2 + x * k + self.off[0], self.H / 2 - y * k + self.off[1]], 1).astype(np.float32), z.astype(np.float32))
    def render(self, P, tri):
        xy, z = self.project(P)
        return raster(xy, z, tri, self.W, self.H)
def normals(P, tri):
    n = np.cross(P[tri[:, 1]] - P[tri[:, 0]], P[tri[:, 2]] - P[tri[:, 0]])
    o = np.zeros_like(P, dtype=np.float64)
    for k in range(3):
        np.add.at(o, tri[:, k], n)
    return (o / np.maximum(np.linalg.norm(o, axis=1, keepdims=True), 1e-20)).astype(np.float32)
def weld(P, tri, eps=1e-06):
    _, first, inv = np.unique(np.round(P / eps).astype(np.int64), axis=0, return_index=True, return_inverse=True)
    return (P[first], inv.reshape(-1)[tri], inv.reshape(-1))
