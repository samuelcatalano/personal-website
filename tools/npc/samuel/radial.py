# The head as one clean surface: distance from its middle in every direction, the outermost thing the scan has there. Loose strands fall to a morphological opening, each zone gets its own softness,
# and the mesh is a regular net, three times denser on the face. face/smiling.npz -> head-l-before.npz (light), parts.npz headn_* (dense), face/normals.npz (soft normals for the light)
from work import S
import sys, numpy as np, cv2
import front as F, ras, skinmap as K, mesh
from scipy import ndimage
d = np.load(S + '/face/smiling.npz')
V, T, C = (d['V'].astype(float), d['T'], d['C'])
CEN = K.CEN
STEP = 0.25
W, H = (1440, 688)
UNIT = 1809.0
sm = lambda t: (lambda k: k * k * (3 - 2 * k))(np.clip(t, 0, 1))
q = V - CEN
r = np.linalg.norm(q, axis=1)
th = np.degrees(np.arctan2(q[:, 0], q[:, 2])) + 180
ph = np.degrees(np.arccos(np.clip(q[:, 1] / r, -1, 1)))
X = (th / STEP)[T]
w = X.max(1) - X.min(1) > W / 2
X = np.where(w[:, None] & (X < W / 2), X + W, X)
uv = np.stack([X, (ph / STEP)[T]], 2)
def draw(uv):
    zb, i, b = ras.raster(uv.reshape(-1, 2).astype(np.float32), r[T].reshape(-1).astype(np.float32), np.arange(3 * len(T)).reshape(-1, 3), W, H)
    far = np.where(uv[:, :, 0].max(1) > W)[0]
    u2 = uv[far].copy()
    u2[:, :, 0] -= W
    z2, j, c = ras.raster(u2.reshape(-1, 2).astype(np.float32), r[T[far]].reshape(-1).astype(np.float32), np.arange(3 * len(far)).reshape(-1, 3), W, H)
    m = (j >= 0) & (np.where(i >= 0, zb, -1) < z2)
    i[m] = far[j[m]]
    b[m] = c[m]
    return (i, b)
i, b = draw(uv)
ok = i >= 0
get = lambda a: ras.lerp((a if a.ndim > 1 else a[:, None]).astype(np.float32), T, i, b)
R = np.where(ok, get(r)[..., 0], 0)
R[:14] = np.where(ok[:14], R[:14], 0)
idx = ndimage.distance_transform_edt(~ok, return_distances=False, return_indices=True)
R = R[idx[0], idx[1]]
zone = {k: get(d[k])[..., 0][idx[0], idx[1]] for k in ('skin', 'beard', 'hair', 'fine')}
pad = 120
wrap = lambda a: np.concatenate([a[:, -pad:], a, a[:, :pad]], 1)
cut = lambda a: a[:, pad:-pad]
el = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * n + 1,) * 2)
def soft(a, s):
    return cut(cv2.GaussianBlur(wrap(a.astype(np.float32)), (0, 0), s))
def op(a, o, c=0):
    a = wrap(a.astype(np.float32))
    a = cv2.morphologyEx(a, cv2.MORPH_CLOSE, el(c)) if c else a
    return cut(cv2.morphologyEx(a, cv2.MORPH_OPEN, el(o)))
# the same directions on the eased scan (skin and beard), and holes that are not the neck are filled
qs = d['VS'].astype(float) - CEN
rs = np.linalg.norm(qs, axis=1)
ts = np.degrees(np.arctan2(qs[:, 0], qs[:, 2])) + 180
ps = np.degrees(np.arccos(np.clip(qs[:, 1] / rs, -1, 1)))
XS = (ts / STEP)[T]
w = XS.max(1) - XS.min(1) > W / 2
XS = np.where(w[:, None] & (XS < W / 2), XS + W, XS)
r = rs
i, b = draw(np.stack([XS, (ps / STEP)[T]], 2))
o2 = i >= 0
ix = ndimage.distance_transform_edt(~o2, return_distances=False, return_indices=True)
RS = np.where(o2, ras.lerp(rs[:, None].astype(np.float32), T, i, b)[..., 0], 0)[ix[0], ix[1]]
lab, nl = ndimage.label(~ok)
ok = ~np.isin(lab, np.unique(lab[-30:][lab[-30:] > 0])) if nl else ok
# brown highlights in the hair are not skin
_l, _n = ndimage.label(np.concatenate([zone['skin'], zone['skin'][:, :pad]], 1) > 0.45)
_c = np.bincount(_l.ravel(), minlength=_n + 1)
_big = np.isin(_l, np.where(_c > 1200)[0][1:] if _c[0] >= 0 else [])[:, :W]
stray = (zone['skin'] > 0.2) & ~cv2.dilate(_big.astype(np.uint8), np.ones((5, 5))).astype(bool)
zone['hair'] = np.where(stray, np.where(zone['beard'] > 0.3, zone['hair'], 1 - zone['beard']), zone['hair'])
zone['skin'] = np.where(stray, 0, zone['skin'])
# softened with its own kind only: the fringe does not sink into the forehead
own = lambda a, m, s: soft(a * m, s) / np.maximum(soft(m, s), 0.0001)
zs = {k: np.clip(soft(cut(cv2.medianBlur(wrap(v.astype(np.float32)), 5)), 3.2), 0, 1) for k, v in zone.items()}
tot = np.maximum(zs['skin'] + zs['beard'] + zs['hair'], 0.001)
skin, beard, hair = (sm((zs[k] / tot - 0.12) / 0.76) for k in ('skin', 'beard', 'hair'))
tot = np.maximum(skin + beard + hair, 0.001)
skin, beard, hair = (skin / tot, beard / tot, hair / tot)
fine = zs['fine']
em = lambda m: np.clip(m, 0.001, 1) ** 2
Rh = own(op(R, 11, 5), em(hair), 6.5)
Rb = own(op(RS, 5, 3), em(beard), 2.6)
Rk = own(RS, em(skin), 1.0)
G = Rh * hair + Rb * beard + Rk * skin
G[:40] = soft(G, 14)[:40]
G[:12] = G[12:20].mean()
# what the light sees: hair as one mass, face as another
fc = np.clip(skin + beard, 0, 1)
Gn = own(G, em(hair), 14) * hair + (own(G, em(fc), 6.5) * (1 - 0.55 * fine) + own(G, em(fc), 2.4) * 0.55 * fine) * fc
# the lids of his left eye fold over themselves as the portrait's camera sees them, and tore the iris painted there: under the paint the ball and the lids run smooth. The light keeps what it had
def under(mark, wide=(7.5, 4.6)):
    c = F.cam(2048)
    at_ = (np.load(S + '/face/marks.npz')['smile'][mark] @ F.affine(2048)[:, :2].T + F.affine(2048)[:, 2]).astype(int)
    _, i_, b_ = c.render(F.toQ(V).astype(np.float32), T)
    p = ras.lerp(V.astype(np.float32), T, i_, b_)[at_[1], at_[0]] - CEN
    x_, y_ = (np.degrees(np.arctan2(p[0], p[2])) + 180, np.degrees(np.arccos(p[1] / np.linalg.norm(p))))
    Y_, X_ = np.mgrid[0:H, 0:W] * STEP
    return 1 - sm((np.hypot((X_ - x_) / wide[0], (Y_ - y_) / wide[1]) - 1) / 0.7)
eye_ = under(473)
G = G * (1 - eye_) + soft(G, 9) * eye_
# at his left temple the scan's cheek ends before the portrait's does, and a groove ran from there down to the beard: a grey strip in the light of the site. A straight bridge from the cheek to the sideburn, row by row, for the paint and for the light
def bridge(a, c0=790, c1=986, r0=300, r1=452):
    o, t = (a.astype(float).copy(), np.radians(np.arange(c1 - c0) * STEP))
    chord = lambda r, i, j, k: np.sin(t[j] - t[i]) / (np.sin(t[j] - t[k]) / r[i] + np.sin(t[k] - t[i]) / r[j])
    for y in range(r0, r1):
        r, post = (a[y, c0:c1].astype(float), [0])
        for k in range(1, len(r)):
            while len(post) > 1 and chord(r, post[-2], k, post[-1]) >= r[post[-1]]:
                post.pop()
            post.append(k)
        for i, j in zip(post, post[1:]):
            o[y, c0 + i:c0 + j] = chord(r, i, j, np.arange(i, j))
    Y_, X_ = np.mgrid[0:H, 0:W]
    # clear of the corner of the eye
    w_ = sm((Y_ - r0) / 26) * sm((r1 - Y_) / 26) * sm((X_ - np.interp(Y_, [335, 372], [828, 802])) / 26) * sm((c1 + 6 - X_) / 20)
    return a * (1 - w_) + soft(o, 6) * w_
G, Gn = (bridge(G), bridge(Gn))
# between his brows the light fell from the fringe to the root of the nose as off a ledge: a dark line at the closing. There it runs down in one slope. Only for the light: the surface under the paint, and with it the eyes, stay
brow_ = under(8, (7.5, 5.5))
Gn = Gn * (1 - brow_) + cut(cv2.GaussianBlur(wrap(Gn.astype(np.float32)), (0, 0), 5, sigmaY=24)) * brow_
# round his ears the scan is all folds between locks, and their edges caught the light like plastic: there the light sees one smooth mass of hair
box = lambda c0, c1, r0, r1, e: sm((X_ - c0) / e + 0.5) * sm((c1 - X_) / e + 0.5) * sm((Y_ - r0) / e + 0.5) * sm((r1 - Y_) / e + 0.5)
Y_, X_ = np.mgrid[0:H, 0:W]
# and the corner of the jaw under his right ear belongs to it
ears_ = np.max([box(300, 488, 296, 470, 34), box(962, 1130, 296, 470, 34), box(430, 556, 424, 540, 34)], 0)
Gn = Gn * (1 - ears_) + soft(op(Gn, 1, 34), 13) * ears_
def net(NU, NV):
    t = np.linspace(-np.pi, np.pi, 4001)
    a = 1 + 2.3 * np.exp(-(t / 0.8) ** 4)
    u = np.concatenate([[0], np.cumsum((a[1:] + a[:-1]) / 2)])
    A = np.interp(np.arange(NU) / NU, u / u[-1], t)
    p = np.linspace(np.radians(2.5), np.radians(168), 3001)
    g = 1 + 1.7 * np.exp(-((p - 1.76) / 0.5) ** 4)
    v = np.concatenate([[0], np.cumsum((g[1:] + g[:-1]) / 2)])
    B = np.interp(np.linspace(0, 1, NV), v / v[-1], p)
    a_, b_ = np.meshgrid(A, B)
    x = (np.degrees(a_) + 180) / STEP - 0.5
    y = np.degrees(b_) / STEP - 0.5
    s = lambda m, f=cv2.INTER_LINEAR: cv2.remap(wrap(m.astype(np.float32)), (x + pad).astype(np.float32), y.astype(np.float32), f, borderMode=cv2.BORDER_REPLICATE)
    dr = np.stack([np.sin(b_) * np.sin(a_), np.cos(b_), np.sin(b_) * np.cos(a_)], 2)
    P, PN = (CEN + dr * s(G)[..., None], CEN + dr * s(Gn)[..., None])
    good = s(ok, cv2.INTER_NEAREST) > 0.5
    col = np.dstack([s(q) for q in np.moveaxis(get(C)[idx[0], idx[1]], 2, 0)])
    zn = np.stack([s(q) for q in (skin, beard, hair)], 2)
    n = np.arange(NU * NV).reshape(NV, NU)
    a0, a1, c0, c1 = (n[:-1], np.roll(n[:-1], -1, 1), n[1:], np.roll(n[1:], -1, 1))
    Tq = np.concatenate([np.stack([a0, c0, a1], 2).reshape(-1, 3), np.stack([a1, c0, c1], 2).reshape(-1, 3)])
    P, PN, col, zn, good = (P.reshape(-1, 3), PN.reshape(-1, 3), col.reshape(-1, 3), zn.reshape(-1, 3), good.ravel())
    P = np.concatenate([P, P[:NU].mean(0)[None]])
    PN = np.concatenate([PN, PN[:NU].mean(0)[None]])
    col = np.concatenate([col, col[:NU].mean(0)[None]])
    zn = np.concatenate([zn, zn[:NU].mean(0)[None]])
    good = np.append(good, True)
    top = np.stack([np.arange(NU), np.roll(np.arange(NU), -1), np.full(NU, NU * NV)], 1)
    Tq = np.concatenate([Tq, top])
    f = np.cross(P[Tq[:, 1]] - P[Tq[:, 0]], P[Tq[:, 2]] - P[Tq[:, 0]])
    flip = (f * (P[Tq].mean(1) - CEN)).sum(1).mean() < 0
    Tq = Tq[:, ::-1] if flip else Tq
    Nn = ras.normals(PN, Tq).astype(float)
    # the root of his nose takes the light of its bridge: it turned from looking down to looking up within a few millimetres, and a band of shade lay across it
    m_ = (1 - sm((np.abs(x + 0.5 - 720) - 22) / 32)) * sm((y + 0.5 - 289) / 13) * sm((354 - y) / 14)
    m_ = np.append(m_.ravel(), 0)
    Nn[:, 1] += (np.append(np.interp(y, [292, 306, 345], [0.05, 0.3, 0.45]).ravel(), 0) - Nn[:, 1]) * m_
    Nn /= np.maximum(np.linalg.norm(Nn, axis=1, keepdims=True), 1e-09)
    # the corner of the jaw under his right ear, and the hair behind it, stood square to the blue light at his back: there they face the visitor, in the shade of the head
    m_ = np.append((sm((x - 256) / 40 + 0.5) * sm((590 - x) / 40 + 0.5) * sm((y - 418) / 40 + 0.5) * sm((580 - y) / 40 + 0.5)).ravel(), 0)[:, None]
    Nn = Nn * (1 - m_) + np.stack([np.maximum(Nn[:, 0], -0.5), np.minimum(Nn[:, 1], -0.2), np.maximum(Nn[:, 2], 0.55)], 1) * m_
    Nn /= np.maximum(np.linalg.norm(Nn, axis=1, keepdims=True), 1e-09)
    Tq = Tq[good[Tq].all(1)]
    return mesh.biggest(*mesh.compact(P, Tq, [Nn.astype(float), col, zn]))
def outline(P, Tq, Nn):
    "hair that makes the outline in the portrait's camera is moved, in that camera's plane, onto the outline of the portrait"
    M = np.load(S + '/face/matte.npz')
    a = M['a'] / 255.0
    Z = 2048
    cam = F.cam(Z)
    q = F.toQ(P)
    xy, z = cam.project(q)
    c0, _ = cam.project(F.toQ(CEN[None]))
    c0 = c0[0].astype(float)
    _, i_, _ = cam.render(q.astype(np.float32), Tq)
    body = i_ >= 0
    an = np.radians(np.arange(-126, 127, 1.5))
    rr = np.arange(0, 1000, 1.0)
    px = c0[0] + np.sin(an)[:, None] * rr
    py = c0[1] - np.cos(an)[:, None] * rr
    at = lambda m: cv2.remap(m.astype(np.float32), px.astype(np.float32), py.astype(np.float32), cv2.INTER_LINEAR, borderValue=0) > 0.5
    last = lambda m: np.array([np.where(row)[0].max() if row.any() else np.nan for row in m])
    g_, p_ = (last(at(body)), last(at(cv2.GaussianBlur(a.astype(np.float32), (0, 0), 7) > 0.62)))
    s = ndimage.gaussian_filter1d(np.clip(p_ / g_, 0.93, 1.07), 1.6)
    v = xy - c0
    psi = np.arctan2(v[:, 0], -v[:, 1])
    f = Nn @ F.F_
    k = sm((0.8 - np.abs(f)) / 0.55) * sm((np.radians(126) - np.abs(psi)) / np.radians(10))
    mv = v * ((np.interp(psi, an, s) - 1) * k)[:, None]
    m_ = cam.s * cam.dist / (cam.dist - z)
    Rf = np.array(F.VS[0]['R'])
    print('outline moved by up to %.1f mm, before %.1f px off on average' % (np.linalg.norm(mv / m_[:, None], axis=1).max() * F.s_ * UNIT, np.nanmean(np.abs(p_ - g_))))
    return F.toP(q + mv[:, :1] / m_[:, None] * Rf[0] - mv[:, 1:] / m_[:, None] * Rf[1])
Vl, Tl, (Nl, Cl, Zl) = net(172, 124)
Vd, Td, (Nd, Cd, Zd) = net(520, 380)
Vl, Vd = (outline(Vl, Tl, Nl), outline(Vd, Td, Nd))
print('light net', len(Vl), len(Tl), 'dense', len(Vd), len(Td))
np.savez(S + '/head-l-before.npz', V=Vl, T=Tl, Q=np.concatenate([Tl, np.full((len(Tl), 1), -1)], 1))
np.savez(S + '/face/normals.npz', V=Vd, N=Nd.astype(np.float32), Z=Zd)
D = dict(np.load(S + '/parts-neutral.npz'))
D['headn_V'], D['headn_T'], D['headn_C'] = (Vd, Td, Cd.astype(np.float32))
np.savez(S + '/parts.npz', **D)
rows = []
Z2 = 1000
for az, NN in ((None, None), (None, Nl), (60, Nl), (-90, Nl), (180, Nl)):
    c_ = F.cam(Z2) if az is None else ras.Cam(az, Z2, Z2, Z2 / 0.24, (0, 0.41, 0))
    p_ = (F.toQ(Vl) if az is None else Vl).astype(np.float32)
    _, i2, b2 = c_.render(p_, Tl)
    nn = ras.lerp((ras.normals(Vl, Tl) if NN is None else NN).astype(np.float32), Tl, i2, b2)
    nn /= np.maximum(np.linalg.norm(nn, axis=2, keepdims=True), 1e-06)
    l_ = np.float32([-0.45, 0.55, 0.7]) if az is None else (-0.45 * c_.r + 0.55 * c_.u + 0.7 * c_.f).astype(np.float32)
    rows.append(cv2.resize(np.where(i2 >= 0, 50 + 190 * np.clip(nn @ l_, 0, 1), 30).astype(np.uint8), (640, 640), interpolation=cv2.INTER_AREA))
cv2.imwrite(S + '/x.jpg', np.hstack(rows), [cv2.IMWRITE_JPEG_QUALITY, 90])
