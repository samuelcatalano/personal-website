# loose hairs: a narrow band round the outline of the hair, facing the way he looks, with the portrait's own hairs on it as a cut-out. face/halo.npz, hair-colour.png (RGBA)
from work import S
import sys, numpy as np, cv2
import front as F, ras, skinmap as K
from scipy.ndimage import gaussian_filter1d
G = np.load(S + '/game.npz')
V, T = (G['head_V'].astype(float), G['head_T'])
Z = 2048
cam = F.cam(Z)
Q = F.toQ(V)
zb, i, _ = cam.render(Q.astype(np.float32), T)
body = i >= 0
c0 = cam.project(F.toQ(K.CEN[None]))[0][0].astype(float)
M = np.load(S + '/face/matte.npz')
A = M['a'].astype(np.float32) / 255
RGB = M['rgb'].astype(np.float32) / 255
# loose hairs that kept the grey of the wall take the brown of the hair around them
_l, _t = (RGB @ np.float32([0.2126, 0.7152, 0.0722]), RGB.max(2))
_g = np.clip((_l - 0.14) / 0.06, 0, 1) * np.clip((0.4 - (_t - RGB.min(2)) / np.maximum(_t, 0.01)) / 0.1, 0, 1)
_w = ((_g < 0.1) & (_l < 0.26) & (A > 0.9)).astype(np.float32)
_b = np.dstack([cv2.GaussianBlur(RGB[..., q] * _w, (0, 0), 26) for q in range(3)]) / np.maximum(cv2.GaussianBlur(_w, (0, 0), 26), 0.001)[..., None]
_m = cv2.GaussianBlur(_l * _g, (0, 0), 9) / np.maximum(cv2.GaussianBlur(_g, (0, 0), 9), 0.001)
RGB = RGB * (1 - _g[..., None]) + np.where(_b > 0, _b, np.float32([0.16, 0.11, 0.08])) * (np.clip(_l / np.maximum(_m, 0.01), 0.45, 1.9) ** 1.6 * _g)[..., None]
NA = 150
an = np.radians(np.linspace(-131, 131, NA))
rr = np.arange(0, 1000, 1.0)
px, py = (c0[0] + np.sin(an)[:, None] * rr, c0[1] - np.cos(an)[:, None] * rr)
at = cv2.remap(body.astype(np.float32), px.astype(np.float32), py.astype(np.float32), cv2.INTER_LINEAR, borderValue=0) > 0.5
ro = gaussian_filter1d(np.array([np.where(q)[0].max() for q in at], float), 1.5)
rows = [-46, -14, 10, 34, 62, 96]
UP, UV_, Tt = ([], [], [])
Rf = np.array(F.VS[0]['R'])
# of the surface just inside the outline
def depth(r):
    x, y = (c0[0] + np.sin(an) * r, c0[1] - np.cos(an) * r)
    return np.array([np.nanmedian(np.where(np.isfinite(zb[int(b) - 3:int(b) + 4, int(a) - 3:int(a) + 4]), zb[int(b) - 3:int(b) + 4, int(a) - 3:int(a) + 4], np.nan)) for a, b in zip(x, y)])
z0 = gaussian_filter1d(depth(ro - 9), 3)
z1 = gaussian_filter1d(depth(ro - 46), 3)
for k, d in enumerate(rows):
    r = ro + d
    x, y = (c0[0] + np.sin(an) * r, c0[1] - np.cos(an) * r)
    z = z1 - 0.006 if k == 0 else z0 - 0.004 - 0.22 * max(d, 0) / cam.s
    m = cam.s * cam.dist / (cam.dist - z)
    q = ((x - Z / 2) / m)[:, None] * Rf[0] - ((y - Z / 2) / m)[:, None] * Rf[1] + z[:, None] * Rf[2]
    UP.append(F.toP(q))
    UV_.append(np.stack([x, y], 1))
P, X = (np.concatenate(UP), np.concatenate(UV_))
n = np.arange(NA * len(rows)).reshape(len(rows), NA)
a, b, c, e = (n[:-1, :-1], n[:-1, 1:], n[1:, :-1], n[1:, 1:])
Tt = np.concatenate([np.stack([a, b, c], 2).reshape(-1, 3), np.stack([b, e, c], 2).reshape(-1, 3)])
f = np.cross(P[Tt[:, 1]] - P[Tt[:, 0]], P[Tt[:, 2]] - P[Tt[:, 0]])
Tt = Tt[:, ::-1] if (f @ F.F_).mean() < 0 else Tt
out = P - K.CEN
out -= (out @ F.F_)[:, None] * F.F_
out /= np.linalg.norm(out, axis=1, keepdims=True)
N = 0.62 * F.F_ + 0.5 * out + 0.2 * np.array([0, 1, 0])
N /= np.linalg.norm(N, axis=1, keepdims=True)
x0, x1, y0, y1 = (X[:, 0].min() - 8, X[:, 0].max() + 8, X[:, 1].min() - 8, X[:, 1].max() + 8)
W, H = (1024, 1024)
sx, sy = (W / (x1 - x0), H / (y1 - y0))
aff = np.float32([[sx, 0, -x0 * sx], [0, sy, -y0 * sy]])
pre = cv2.warpAffine(np.dstack([RGB * A[..., None], A]), aff, (W, H), flags=cv2.INTER_AREA)
al = pre[..., 3]
col = pre[..., :3] / np.maximum(al, 0.001)[..., None]
g = lambda q, s: cv2.GaussianBlur(q, (0, 0), s)
fill = g(pre[..., :3], 12) / np.maximum(g(al, 12), 0.001)[..., None]
col = np.where(al[..., None] > 0.2, col, fill)
col = np.minimum(col, 0.52)
yy, xx = np.mgrid[0:H, 0:W]
dist = np.hypot(xx / sx + x0 - c0[0], yy / sy + y0 - c0[1])
ang = np.arctan2(xx / sx + x0 - c0[0], -(yy / sy + y0 - c0[1]))
edge = np.clip((np.interp(ang, an, ro) + 92 - dist) / 16, 0, 1) * np.clip((np.radians(130) - np.abs(ang)) / np.radians(9), 0, 1)
al = al * edge
# inside the outline the wall between the locks is left out, and the head's own hair shows
al = al * (1 - 0.95 * cv2.warpAffine(cv2.dilate(_g, np.ones((3, 3))), aff, (W, H), flags=cv2.INTER_AREA) * np.clip((np.interp(ang, an, ro) + 2 - dist) / 6, 0, 1))
uv = np.stack([(X[:, 0] - x0) * sx / W, 1 - (X[:, 1] - y0) * sy / H], 1)
cv2.imwrite(S + '/hair-colour.png', (np.dstack([col[..., ::-1], al]).clip(0, 1) * 255 + 0.5).astype(np.uint8))
np.savez(S + '/face/halo.npz', V=P, T=Tt, N=N, uv=uv[Tt])
print('band', len(P), len(Tt), 'cover outside the outline %.2f' % al[(dist > np.interp(ang, an, ro) + 4) & (dist < np.interp(ang, an, ro) + 30)].mean())
# The lock under his right ear. Flattening the corner of the jaw left a gap where the photograph has hair: a small solid sheet in the outline of that hair, just behind the jaw, wearing the paint of the lock it hangs from. face/lock.npz
x_, y_ = (np.arange(536, 676, 3.0), np.arange(1284, 1396, 3.0))
gx, gy = np.meshgrid(x_, y_)
ph = F.stage(cv2.imread(S + '/face/smile-aligned.png').astype(np.float32) / 255, Z)[..., ::-1]
dark = (A > 0.6) & (ph @ np.float32([0.2126, 0.7152, 0.0722]) < 0.3) & (ph[..., 0] - ph[..., 2] < 0.2)
f = 0.5 - cv2.remap(cv2.GaussianBlur(dark.astype(np.float32), (0, 0), 3.6), gx.astype(np.float32), gy.astype(np.float32), cv2.INTER_LINEAR)
# behind the jaw it runs on unseen; the neck of the photograph is no part of it
f = np.where(gx > 640, -0.5, f)
f = cv2.GaussianBlur(np.maximum(f, (gy - (1366 + np.maximum(gx - 652, 0) * 1.5)) / 14), (0, 0), 1.5)
edge_ = np.array([np.where(body[1200:1400, int(q)])[0].max() + 1200 if body[1200:1400, int(q)].any() else np.nan for q in x_])
at_z = np.array([np.median(zb[int(b) - 12:int(b) - 5, int(a)][np.isfinite(zb[int(b) - 12:int(b) - 5, int(a)])]) if np.isfinite(b) and int(a) < 632 else np.nan for a, b in zip(x_, edge_)])
ok = np.isfinite(at_z)
at_z = gaussian_filter1d(np.interp(x_, x_[ok], at_z[ok]), 3)
z = np.repeat(at_z[None], len(y_), 0) - 0.005
m = cam.s * cam.dist / (cam.dist - z)
q = ((gx - Z / 2) / m)[..., None] * Rf[0] - ((gy - Z / 2) / m)[..., None] * Rf[1] + z[..., None] * Rf[2]
n = np.arange(gx.size).reshape(gx.shape)
a, b, c, e = (n[:-1, :-1].ravel(), n[:-1, 1:].ravel(), n[1:, :-1].ravel(), n[1:, 1:].ravel())
Tl = np.concatenate([np.stack([a, c, b], 1), np.stack([b, c, e], 1)])
import mesh
Pl, Tl, (Xl,) = mesh.cut(F.toP(q.reshape(-1, 3)), Tl, f.ravel(), [np.stack([gx, gy], 2).reshape(-1, 2)])
Pl, Tl, (Xl,) = mesh.biggest(Pl, Tl, [Xl])
uvh, _ = K.tri_uv(V, T)
_, ih, bh = cam.render(Q.astype(np.float32), T)
sx_, sy_ = ((532 + (Xl[:, 0] - 536) * 0.55).astype(int), (1200 + (Xl[:, 1] - 1284) * 0.85).astype(int))
fh = ih[sy_, sx_]
assert (fh >= 0).all(), 'the lock looks for its paint beside the head'
ul = (uvh[fh] * bh[sy_, sx_][:, :, None]).sum(1)
np.savez(S + '/face/lock.npz', V=Pl, T=Tl, N=np.tile(np.array([-0.55, -0.5, 0.67]) / 0.999, (len(Pl), 1)), uv=ul[Tl] / 2048 * [1, -1] + [0, 1])
print('lock', len(Pl), len(Tl), 'largest step on the sheet %.0f px' % np.abs(ul[Tl] - ul[np.roll(Tl, 1, 1)]).max())
