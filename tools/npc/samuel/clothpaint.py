# the cloth sheet, 2048 x 2048: colour from the six standing photos, print, relief of the folds, depth of the creases. cloth-colour.png, cloth-normal.png
from work import S
import sys, json, numpy as np, cv2
import ras, mesh
from cams import staged
from headnormal import tangent_space
from scipy.spatial import cKDTree
from scipy import ndimage
H = 2048
G = np.load(S + '/game.npz')
U = np.load(S + '/game-uv-cloth.npz')
D = np.load(S + '/parts.npz')
rng = np.random.default_rng(5)
Pos = np.zeros((H, H, 3), np.float32)
Nor = np.zeros_like(Pos)
TN = np.zeros_like(Pos)
TN[..., 2] = 1
part = np.zeros((H, H), np.uint8)
# share of the sky each point of the detailed scan sees
def openness(V, T, n=160, size=1100):
    acc = np.zeros(len(V))
    tot = np.zeros(len(V))
    N = ras.normals(V, T).astype(float)
    g = np.pi * (3 - np.sqrt(5))
    c = (V.min(0) + V.max(0)) / 2
    ext = np.linalg.norm(V - c, axis=1).max() * 2.04
    Vf = V.astype(np.float32)
    for k in range(n):
        y = 1 - 2 * (k + 0.5) / n
        cam = ras.Cam(np.degrees(g * k), size, size, size / ext, c, el=np.degrees(np.arcsin(y)))
        zb, _, _ = cam.render(Vf, T)
        xy, z = cam.project(V)
        w = np.clip(N @ cam.f, 0, None) * (1.15 + 0.85 * cam.f[1]) / 2
        u = np.clip(xy.astype(int), 0, size - 1)
        acc += w * (z > zb[u[:, 1], u[:, 0]] - 1.6 * ext / size)
        tot += w
    return acc / np.maximum(tot, 1e-06)
allV = np.concatenate([D['shirt_V'], D['legs_V'], D['armd_l_V'], D['armd_r_V']])
o = np.cumsum([0, len(D['shirt_V']), len(D['legs_V']), len(D['armd_l_V'])])
allT = np.concatenate([D['shirt_T'], D['legs_T'] + o[1], D['armd_l_T'] + o[2], D['armd_r_T'] + o[3]])
op = openness(allV, allT)
print('openness', np.percentile(op, [5, 50, 95]).round(2))
AO = np.ones((H, H), np.float32)
worn = np.zeros((H, H, 3), np.float32)
for q, n in enumerate(('shirt', 'legs')):
    V, T = (G[n + '_V'].astype(float), G[n + '_T'])
    if n == 'shirt':
        # photographs and relief were matched to the shirt before the neck was evened; the seam goes on the shape that goes into the file
        end, V = (mesh.calm(V, T), np.load(S + '/shirt.npz')['before'].astype(float))
    uv = U[n + '_uv'] * [H, -H] + [0, H]
    zb, i, b = ras.raster(uv.reshape(-1, 2).astype(np.float32), np.zeros(3 * len(T), np.float32), np.arange(3 * len(T)).reshape(-1, 3), H, H)
    m = i >= 0
    Pos[m] = ras.lerp(V.astype(np.float32), T, i, b)[m]
    part[m] = q + 1
    if n == 'shirt':
        worn[m] = ras.lerp(end.astype(np.float32), T, i, b)[m]
    HV, HT = (D[n + '_V'].astype(float), D[n + '_T'])
    HN = ras.normals(HV, HT)
    LN = ras.normals(V, T).astype(float)
    ln = ras.lerp(LN.astype(np.float32), T, i, b)[m]
    d, j = cKDTree(HV).query(Pos[m], k=6)
    w = 1 / (d + 0.0002) ** 2 * np.clip(np.einsum('nki,ni->nk', HN[j], ln), 0.02, 1)
    w /= w.sum(1, keepdims=True)
    hn = np.einsum('nk,nki->ni', w, HN[j])
    Nor[m] = hn
    off = 0 if n == 'shirt' else o[1]
    AO[m] = (op[off:][j] * w).sum(1)
    t = np.zeros((H, H, 3))
    t[m] = hn
    ts, k = tangent_space(uv, V, T, LN, i, b, t, H)
    TN[k] = ts[k]
m = part > 0
X = Pos[m].astype(float)
N = Nor[m] / np.maximum(np.linalg.norm(Nor[m], axis=1, keepdims=True), 1e-09)
cams = json.load(open(S + '/body-cams.json'))
lm = part[m]
num, den = (np.zeros((len(X), 3)), np.zeros(len(X)))
bn, bd = (np.zeros((len(X), 3)), np.zeros(len(X)))
samp = lambda a, x, y, q=cv2.INTER_LINEAR: np.concatenate([cv2.remap(a, x[None, s:s + 32000].astype(np.float32), y[None, s:s + 32000].astype(np.float32), q, borderMode=cv2.BORDER_REPLICATE)[0] for s in range(0, len(x), 32000)])
for c in cams:
    im = cv2.imread(f"{S}/photos/{c['photo']}.webp", -1).astype(np.float32) / 255
    al = im[..., 3]
    rgb = im[..., 2::-1].copy()
    cam = staged(c['az'], 1024)
    zb, _, _ = cam.render(allV.astype(np.float32), allT)
    xy, z = cam.project(X)
    k = c['s'] * 1024
    px = (xy[:, 0] - 512) / k + c['cx'] - 0.5
    py = (xy[:, 1] - 512) / k + c['cy'] - 0.5
    zz = samp(np.where(np.isfinite(zb), zb, -9).astype(np.float32), xy[:, 0] - 0.5, xy[:, 1] - 0.5, cv2.INTER_NEAREST)
    f = N @ cam.f
    ins = cv2.GaussianBlur(cv2.erode((al > 0.97).astype(np.float32), np.ones((5, 5))), (0, 0), 2)
    w = np.clip((f - 0.18) / 0.82, 0, 1) ** 2 * samp(ins, px, py) * (z > zz - 0.006)
    col = samp(rgb, px, py, cv2.INTER_CUBIC)
    lum = col @ [0.2126, 0.7152, 0.0722]
    skin = np.clip((col[:, 0] - col[:, 2] - 0.1) / 0.08, 0, 1) * np.clip((lum - 0.16) / 0.1, 0, 1)
    shoe = X[:, 1] < -0.405
    w *= 1 - skin * ~shoe
    w4 = w ** 4
    num += w4[:, None] * col
    den += w4
sees = den > 1e-07
col = num / np.maximum(den, 1e-09)[:, None]
full = lambda a: (lambda o_: (o_.__setitem__(m, a), o_)[1])(np.zeros((H, H) + a.shape[1:], np.float32))
blur = lambda a, s_: cv2.GaussianBlur(a, (0, 0), s_)
C = full(col.astype(np.float32))
W = full(np.clip(den / 0.0002, 0, 1).astype(np.float32))
out = np.zeros((H, H, 3), np.float32)
for q, tone in ((1, np.float32([46, 45, 49]) / 255), (2, np.float32([47, 49, 56]) / 255)):
    mk = ((part == q) & (full((X[:, 1] > -0.425).astype(np.float32)) > 0)).astype(np.float32)
    w = W * mk
    wb = blur(w, 30)
    low = np.dstack([blur(C[..., k] * w, 30) for k in range(3)]) / np.maximum(wb, 0.001)[..., None]
    mean = (C * w[..., None]).sum((0, 1)) / w.sum()
    lowk = np.where(wb[..., None] > 0.02, low, mean)
    det = (C - lowk) * w[..., None]
    # an even cloth with the wear and seams of the photos: large shadows out, fine detail in
    keep = 0.22 if q == 1 else 0.5
    g = tone + (lowk - mean) * keep + det * (0.55 if q == 1 else 1.0)
    out = np.where(mk[..., None] > 0, g, out)
sh = (part == 2) & ~(full((X[:, 1] > -0.425).astype(np.float32)) > 0)
ws = W * sh
fill = np.dstack([blur(C[..., k] * ws, 12) for k in range(3)]) / np.maximum(blur(ws, 12), 0.001)[..., None]
sc = np.where(W[..., None] > 0.5, C, fill)
lift = 1.28
out = np.where(sh[..., None], np.clip(sc * lift, 0, 1), out)
# and at the waist, which the shirt hides
import mesh as _m
_g = np.load(S + '/game.npz')
_l = max(_m.loops(_g['legs_T']), key=len)
_c = _g['legs_V'][_l]
from scipy.spatial import cKDTree as _k
legs_top = _c[_k(_c[:, [0, 2]]).query(X[:, [0, 2]])[1], 1]
# plain denim where his hands covered the pockets in the photos
hs = np.exp(-(((np.abs(X[:, 0] + 0.004) - 0.135) / 0.026) ** 2 + ((X[:, 1] + 0.06) / 0.044) ** 2) ** 2) * np.clip((X[:, 2] + 0.035) / 0.015, 0, 1) * (lm == 2)
rim = legs_top - X[:, 1]
hs = np.maximum(hs, np.clip((0.011 - rim) / 0.005, 0, 1) * (lm == 2))
Hs = full(hs.astype(np.float32))
den_ = np.float32([44, 46, 53]) / 255 * (1 + 0.05 * blur(rng.normal(0, 1, (H, H)).astype(np.float32), 9)[..., None] * 9)
out = out * (1 - Hs[..., None]) + den_ * Hs[..., None]
TN = TN * (1 - 0.9 * Hs[..., None]) + np.float32([0, 0, 1]) * 0.9 * Hs[..., None]
# the collar: a knitted band sewn on, as in the photos, drawn clean (seen edge-on, the photos leave skin and backdrop on it)
_v = mesh.calm(G['shirt_V'].astype(float), G['shirt_T'])
_r = [l for l in mesh.loops(G['shirt_T']) if len(l) > 25 and abs(_v[l][:, 1].mean() - 0.33) < 0.03][0]
_p = _v[_r].copy()
[_p.__setitem__(slice(None), _p + 0.5 * (0.5 * (np.roll(_p, 1, 0) + np.roll(_p, -1, 0)) - _p)) for _ in range(40)]
_p = np.concatenate([_p * (1 - k) + np.roll(_p, -1, 0) * k for k in np.linspace(0, 0.9, 10)])
dc = np.where(lm == 1, cKDTree(_p).query(worn[m].astype(float))[0], 1.0) * 1809
Dc = np.full((H, H), 999.0, np.float32)
Dc[m] = dc
sm = lambda q: (lambda k: k * k * (3 - 2 * k))(np.clip(q, 0, 1))
clean = 1 - sm((Dc - 23) / 9)
BAND = 17.5
gx, gy = (cv2.Sobel(Dc, cv2.CV_32F, 1, 0, ksize=3), cv2.Sobel(Dc, cv2.CV_32F, 0, 1, ksize=3))
gl = np.maximum(np.hypot(gx, gy), 1e-06)
slope = -0.42 * np.exp(-((Dc - BAND) / 1.3) ** 2) + 0.55 * np.clip(1 - Dc / 3.5, 0, 1)
bev = np.dstack([-slope * gx / gl, slope * gy / gl, np.ones_like(Dc)])
bev /= np.linalg.norm(bev, axis=2, keepdims=True)
TN = TN * (1 - clean[..., None]) + (bev + (TN - [0, 0, 1]) * 0.25) * clean[..., None]
band = np.float32([46, 45, 49]) / 255 * (1 - 0.1 * sm((BAND + 0.8 - Dc) / 1.6) - 0.3 * np.exp(-((Dc - BAND - 0.4) / 0.9) ** 2) + 0.1 * np.exp(-((Dc - BAND - 3.4) / 0.7) ** 2))[..., None]
out = out * (1 - clean[..., None]) + band * clean[..., None]
# the print goes on last, from the front photo's own place
L = cv2.imread(S + '/logo.png', 0).astype(np.float32) / 255
x0, y0, K = np.load(S + '/logo-at.npy')
c = cams[0]
cam = staged(0, 1024)
xy, z = cam.project(X)
k = c['s'] * 1024
px = ((xy[:, 0] - 512) / k + c['cx'] - x0) * K - 0.5
py = ((xy[:, 1] - 512) / k + c['cy'] - y0) * K - 0.5
ok = (px > 0) & (px < L.shape[1] - 1) & (py > 0) & (py < L.shape[0] - 1) & (N[:, 2] > 0.1) & (lm == 1)
a = np.zeros(len(X), np.float32)
a[ok] = samp(cv2.GaussianBlur(L, (0, 0), 1.5), px[ok], py[ok])
A = full(a)
noise = blur(rng.normal(0, 1, (H, H)).astype(np.float32), 1.0)
ink = np.float32([206, 205, 201]) / 255 * (1 + 0.03 * noise[..., None])
base = out.copy()
weave = blur(rng.normal(0, 1, (H, H)).astype(np.float32), 0.7) * 0.01
out = out + weave[..., None] * (part > 0)[..., None]
# wipe whatever the photo left of the letters before printing
zone = cv2.dilate((A > 0.02).astype(np.uint8), np.ones((31, 31))).astype(np.float32)
zone = blur(zone, 6)
plain = np.float32([46, 45, 49]) / 255 + weave[..., None]
out = out * (1 - zone[..., None]) + plain * zone[..., None]
out = out * (1 - A[..., None]) + ink * A[..., None]
ao = np.clip((AO - 0.12) / 0.55, 0, 1)
out = out * (0.5 + 0.5 * ao[..., None])
out = np.clip(out, 0.035, 1)
mm = part > 0
idx = ndimage.distance_transform_edt(~mm, return_distances=False, return_indices=True)
out = out[idx[0], idx[1]]
TN = TN[idx[0], idx[1]]
TN = cv2.GaussianBlur(TN, (0, 0), 0.7)
TN /= np.linalg.norm(TN, axis=2, keepdims=True)
# a dark patch in the emptiest corner, for the inside of the shirt
far_ = ndimage.distance_transform_edt(~mm)
far_[:24] = far_[-24:] = 0
far_[:, :24] = far_[:, -24:] = 0
y_, x_ = np.unravel_index(far_.argmax(), far_.shape)
h_ = int(min(far_.max() - 4, 40))
sq = (slice(max(y_ - h_, 0), y_ + h_), slice(max(x_ - h_, 0), x_ + h_))
out[sq] = 7 / 255
TN[sq] = [0, 0, 1]
np.save(S + '/dark-uv.npy', [(x_ + 0.5) / H, 1 - (y_ + 0.5) / H])
print('dark patch', 2 * h_, 'texels at', x_, y_)
cv2.imwrite(S + '/cloth-colour.png', (out[..., ::-1] * 255 + 0.5).astype(np.uint8))
cv2.imwrite(S + '/cloth-normal.png', (TN[..., ::-1] * 127.5 + 127.5).round().astype(np.uint8))
print('cloth seen by photos %.0f%%' % (100 * sees.mean()))
cv2.imwrite(S + '/x.jpg', cv2.resize((out[..., ::-1] * 255).astype(np.uint8), (900, 900), interpolation=cv2.INTER_AREA))
