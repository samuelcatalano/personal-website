# photographs -> head colour on the globe sheet. Each photo is first nudged, pixel by pixel, onto the model seen from the same camera.
from work import S
import sys, json, numpy as np, cv2
import skinmap as K, ras
from overlay import VCam
from look import shade
# back to the photos' own units
D = np.load(S + '/parts.npz')
hb = np.load(S + '/head-body.npz')
P, T, C = (D['headn_V'].astype(float), D['headn_T'], D['headn_C'].astype(np.float32))
s, R, t = (float(hb['s']), hb['R'], hb['t'])
Q = ((P - t) @ R / s).astype(np.float32)
NB = ras.normals(P, T)
NQ = (NB @ R).astype(np.float32)
uv, top = K.tri_uv(P, T)
r = np.linalg.norm(P - K.CEN, axis=1)
i, b = K.draw_wrapped(uv, r[T])
_x, _y, _, _ph = K.globe(P)
_f = _ph[T].min(1)
_g = np.where(top & (_f > K.P0 - np.radians(1)))[0]
_X = _x[T[_g]]
_w = _X.max(1) - _X.min(1) > K.HEAD[2] / 2
_X = np.where(_w[:, None] & (_X < K.HEAD[2] / 2), _X + K.HEAD[2], _X)
_cx, _cy = K.cap(P)
_c = np.where(~top & (_f < K.P0 + np.radians(13)))[0]
for _s, _u in ((_g, np.stack([_X, _y[T[_g]]], 2)), (_c, np.stack([_cx[T[_c]], _cy[T[_c]]], 2))):
    _i, _b = K.draw_wrapped(_u, r[T[_s]])
    _k = (_i >= 0) & (i < 0)
    i[_k] = _s[_i[_k]]
    b[_k] = _b[_k]
m = i >= 0
Pos = ras.lerp(Q, T, i, b)
Nor = ras.lerp(NQ, T, i, b)
Nor /= np.maximum(np.linalg.norm(Nor, axis=2, keepdims=True), 1e-06)
base = ras.lerp(C, T, i, b)
np.savez(S + '/head-tex.npz', id=i, bary=b.astype(np.float32))
vs = json.load(open(S + '/hv-a/views.json'))
X, N = (Pos[m], Nor[m])
n = len(X)
tex, wei = ([], [])
dbg = []
for k, v in enumerate(vs):
    im = cv2.imread(f'{S}/hv-a/view{k + 1}.png', -1).astype(np.float32) / 255
    al = im[..., 3]
    rgb = im[..., 2::-1]
    Z = 2048
    cam = VCam(v, Z)
    zb, ii, bb = cam.render(Q, T)
    c1 = VCam(v, 1024)
    rn, i1 = shade(Q, T, NQ, C, c1, 'flat')
    ph = cv2.resize(rgb * al[..., None] + 0.72 * (1 - al[..., None]), (1024, 1024), interpolation=cv2.INTER_AREA)
    def feat(a):
        g = cv2.cvtColor((a * 255).clip(0, 255).astype(np.uint8), cv2.COLOR_RGB2GRAY).astype(np.float32)
        mu = cv2.GaussianBlur(g, (0, 0), 24)
        sd = np.sqrt(cv2.GaussianBlur((g - mu) ** 2, (0, 0), 24)) + 6
        return np.clip((g - mu) / sd * 42 + 128, 0, 255).astype(np.uint8)
    dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    dis.setFinestScale(1)
    fl = dis.calc(feat(rn), feat(ph), None)
    mm = (i1 >= 0).astype(np.float32)
    sg = 7 if v['name'] != '13.png' else 25
    fl = np.dstack([cv2.GaussianBlur(cv2.medianBlur(np.clip(fl[..., c], -22, 22) * mm, 5), (0, 0), sg) / np.maximum(cv2.GaussianBlur(mm, (0, 0), sg), 0.05) for c in range(2)])
    print(v['name'], 'nudge median %.1f px, 95%% %.1f px of 1024' % (np.median(np.linalg.norm(fl[mm > 0], axis=1)), np.percentile(np.linalg.norm(fl[mm > 0], axis=1), 95)))
    F = cv2.resize(fl, (Z, Z), interpolation=cv2.INTER_LINEAR) * 2
    xy, z = cam.project(X)
    gx, gy = (xy[:, 0] - 0.5, xy[:, 1] - 0.5)
    samp = lambda a, x, y, q=cv2.INTER_LINEAR: np.concatenate([cv2.remap(a, x[None, o:o + 32000].astype(np.float32), y[None, o:o + 32000].astype(np.float32), q, borderMode=cv2.BORDER_REPLICATE)[0] for o in range(0, len(x), 32000)])
    f = samp(F, gx, gy)
    col = samp(rgb, gx + f[:, 0], gy + f[:, 1], cv2.INTER_CUBIC)
    inside = cv2.erode((al > 0.985).astype(np.uint8), np.ones((9, 9))).astype(np.float32)
    a = samp(cv2.GaussianBlur(inside, (0, 0), 3), gx + f[:, 0], gy + f[:, 1])
    zz = samp(np.where(np.isfinite(zb), zb, -9).astype(np.float32), gx, gy, cv2.INTER_NEAREST)
    vis = z > zz - 0.012
    face = N @ cam.f
    w = np.clip((face - 0.12) / 0.88, 0, 1) ** 2 * a * vis
    if v['name'] == '13.png':
        w *= 0.35
    tex.append(col)
    wei.append(w)
tex, wei = (np.stack(tex), np.stack(wei))
# same light in every photo: gains from what two photos see together, the front photo is the reference
gain = np.ones((len(vs), 3))
for k in (1, 5, 2, 4, 3):
    ref = [0, 1, 5] if k in (2, 4) else [0] if k in (1, 5) else [2, 4]
    a = np.zeros(n)
    num = np.zeros((n, 3))
    for q in ref:
        a += wei[q]
        num += wei[q][:, None] * tex[q] * gain[q]
    both = (a > 0.06) & (wei[k] > 0.06)
    gain[k] = np.clip((num[both] / a[both, None]).mean(0) / np.maximum(tex[k][both].mean(0), 0.001), 0.75, 1.35) if both.sum() > 2000 else 1
    print(vs[k]['name'], 'gain', gain[k].round(2), 'shared', both.sum())
H = 2048
full = lambda a: (lambda o: (o.__setitem__(m, a), o)[1])(np.zeros((H, H) + a.shape[1:], np.float32))
blur = lambda a, s_: cv2.GaussianBlur(a, (0, 0), s_)
low, wl, hi, wh = (0, 0, 0, 0)
best = wei / np.maximum(wei.max(0), 1e-06)
for k in range(len(vs)):
    w = full(wei[k].astype(np.float32))
    c = full((tex[k] * gain[k]).astype(np.float32))
    wb = blur(w, 26)
    L = np.dstack([blur(c[..., q] * w, 26) for q in range(3)]) / np.maximum(wb, 0.0001)[..., None]
    soft = blur(w, 14) * (w > 0.01)
    low = low + L * soft[..., None]
    wl = wl + soft
    sharp = blur(full((best[k] ** 10 * wei[k] ** 0.5).astype(np.float32)), 2.0) * (w > 0.02)
    hi = hi + (c - L) * sharp[..., None]
    wh = wh + sharp
seen = np.clip(wl / 0.06, 0, 1) * (wh > 0.0001)
L = low / np.maximum(wl, 0.0001)[..., None]
pic = L + hi / np.maximum(wh, 0.0001)[..., None]
# where no photo looks: the model's own colour, brought to the tone of its surroundings
ms = m.astype(np.float32)
wb = blur(seen * ms, 60)
ratio = np.dstack([blur(L[..., q] * seen, 60) for q in range(3)]) / np.maximum(np.dstack([blur(base[..., q] * seen, 60) for q in range(3)]), 0.001)
ratio = np.where(wb[..., None] > 0.02, ratio, 1)
rest = base * np.clip(ratio, 0.5, 1.8)
k = blur(seen, 5) * (seen > 0)
k = np.minimum(k, seen)
out = pic * k[..., None] + rest * (1 - k[..., None])
out = np.clip(out, 0, 1) * ms[..., None]
print('texels painted by photos: %.0f%%' % (100 * (k[m] > 0.5).mean()))
np.savez_compressed(S + '/head-colour.npz', rgb=(out * 255 + 0.5).astype(np.uint8), mask=m)
cv2.imwrite(S + '/globe2.jpg', cv2.resize((np.where(ms[..., None] > 0, out, 1)[..., ::-1] * 255).astype(np.uint8)[:1208], (1280, 755), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_JPEG_QUALITY, 90])
