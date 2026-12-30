# Throat and collar from the profile photos: the neck is one surface from under the beard to inside the shirt, the collar lies on it, and the skin of the head runs into it.
# Radii in millimetres around the axis O, by direction (0 = front, 180 = back) and height; front rows read off photos 5 and 7, the rest off the head scan's own skin.
from work import S
import sys, numpy as np
import mesh, ras
from scipy.interpolate import RectBivariateSpline, PchipInterpolator
from scipy.ndimage import gaussian_filter1d, gaussian_filter
O = np.array([-0.001, 0, -0.018])
MM = 1 / 1809.0
ANG = [0, 30, 60, 90, 130, 180]
YS = [0.27, 0.296, 0.306, 0.3165, 0.327, 0.336, 0.345, 0.354, 0.363, 0.375]
TAB = np.array([[84, 88, 96, 104, 104, 98], [84, 85, 90, 97, 97, 90], [84, 84, 86, 92, 92, 84], [86, 84, 82, 87, 86, 78], [93, 88, 79, 83, 80, 73], [102, 94, 79, 79, 75, 70], [108, 98, 81, 77, 72, 69], [108, 98, 82, 75, 66, 69], [104, 96, 82, 74, 64, 70], [100, 94, 82, 74, 64, 70]], float) * MM
polar = lambda P: (np.arctan2(P[:, 0] - O[0], P[:, 2] - O[2]), np.hypot(P[:, 0] - O[0], P[:, 2] - O[2]))
sm = lambda t: (lambda k: k * k * (3 - 2 * k))(np.clip(t, 0, 1))
_a = np.radians(np.arange(0, 181, 5))
_t = np.stack([PchipInterpolator(np.radians(ANG), row)(_a) for row in TAB])
table = RectBivariateSpline(YS, _a, _t, kx=3, ky=3, s=0)
base = lambda ph, y: table.ev(np.clip(y, YS[0], YS[-1]), np.abs(ph))
if __name__ == '__main__':
    SH = dict(np.load(S + '/shirt-before-collar.npz'))
    V, Y, T = (SH['V'].astype(float), SH['out'].astype(float), SH['T'])
    ring = [l for l in mesh.loops(T) if len(l) > 25 and abs(V[l][:, 1].mean() - 0.33) < 0.03][0]
    NA = 72
    at = -np.pi + (np.arange(NA) + 0.5) / NA * 2 * np.pi
    ph, r = polar(V[ring])
    wrap = lambda f, s: gaussian_filter1d(np.interp(at, np.sort(ph), f[np.argsort(ph)], period=2 * np.pi), s, mode='wrap')
    cy, cr = (wrap(V[ring][:, 1], 1.5), wrap(r, 1.5))
    # what the head scan knows of the skin at the sides and back: the neck passes just beneath it
    H = np.load(S + '/head-l-before.npz')
    hd, C = (H['V'].astype(float), np.load(S + '/head-body.npz'))
    from scipy.spatial import cKDTree
    col = C['C'][cKDTree(C['V']).query(hd)[1]].astype(float)
    hp, hr = polar(hd)
    s = (col[:, 0] - col[:, 2] > 0.1) & (col @ [0.2126, 0.7152, 0.0722] > 0.28) & (hr < 0.058) & (hd[:, 1] < 0.366) & (np.abs(hp) > np.radians(48))
    NY = 26
    ytop = 0.374
    low = cy - 0.016
    G = np.linspace(0, 1, NY)[:, None]
    gy = low[None] * (1 - G) + ytop * G
    ga = np.repeat(at[None], NY, 0)
    R = base(ga, gy)
    num, den = (np.zeros_like(R), np.zeros_like(R))
    for a, y, q in zip(hp[s], hd[s][:, 1], hr[s] - base(hp[s], hd[s][:, 1])):
        w = np.exp(-(np.angle(np.exp(1j * (ga - a))) / 0.16) ** 2 - ((gy - y) / 0.006) ** 2)
        num += w * q
        den += w
    R += num / np.maximum(den, 1e-09) * np.clip(den / 6, 0, 1) - 0.7 * MM
    R = gaussian_filter(R, (1.0, 1.2), mode=('nearest', 'wrap'))
    # the collar rests on the neck in both shapes of the shirt, arm down and arm up, and the cloth below goes with it, less and less
    at_neck = lambda a, y: (lambda q: (R[q[0], q[1]] * (1 - q[3]) + R[q[0], q[2]] * q[3]) * (1 - q[5]) + (R[q[4], q[1]] * (1 - q[3]) + R[q[4], q[2]] * q[3]) * q[5])(cell(a, y))
    def cell(a, y):
        u = ((a + np.pi) / 2 / np.pi * NA - 0.5) % NA
        c0 = np.floor(u).astype(int) % NA
        c1 = (c0 + 1) % NA
        fu = u - np.floor(u)
        lo = low[c0] * (1 - fu) + low[c1] * fu
        g = np.clip((y - lo) / (ytop - lo), 0, 1) * (NY - 1)
        g0 = np.minimum(g.astype(int), NY - 2)
        return (g0, c0, c1, fu, g0 + 1, g - g0)
    moved = []
    for Q in (V, Y):
        a, q = polar(Q)
        o_ = np.argsort(a[ring])
        ry = gaussian_filter1d(np.interp(at, a[ring][o_], Q[ring][o_, 1], period=2 * np.pi), 1.2, mode='wrap')
        rr = gaussian_filter1d(np.interp(at, a[ring][o_], q[ring][o_], period=2 * np.pi), 1.2, mode='wrap')
        give = gaussian_filter1d(np.clip(rr - at_neck(at, ry) - 3.2 * MM, -0.007, 0.014), 1.2, mode='wrap')
        down = np.interp(a, at, ry, period=2 * np.pi) - Q[:, 1]
        k = (1 - sm(np.maximum(down, 0) / 0.05)) * (q < 0.105) * (Q[:, 1] > 0.21)
        d = mesh.smooth(np.repeat((np.interp(a, at, give, period=2 * np.pi) * k)[:, None], 3, 1), T, 10)[:, 0]
        Q -= np.stack([np.sin(a), np.zeros(len(Q)), np.cos(a)], 1) * d[:, None]
        moved.append((d.min() / MM, d.max() / MM))
    print('collar moved (mm, out and in), arm down / up:', np.round(moved, 1).tolist())
    SH.update(V=V, out=Y)
    np.savez(S + '/shirt.npz', **SH)
    both = np.concatenate([V, Y[Y[:, 0] < 0.03]])
    pv, rv = polar(both)
    st = cKDTree(np.stack([np.sin(pv), np.cos(pv), both[:, 1] * 12], 1))
    m = gy < cy[None] - 0.004
    dd, j = st.query(np.stack([np.sin(ga[m]), np.cos(ga[m]), gy[m] * 12], 1), k=6)
    lim = np.full(R.shape, 9.0)
    lim[m] = np.where(rv[j] < 0.12, rv[j], 9).min(1) - 4.5 * MM
    for _ in range(12):
        R = np.where(m, gaussian_filter(np.minimum(R, lim), (0.8, 1.1), mode=('nearest', 'wrap')), R)
    X = np.stack([O[0] + R * np.sin(ga), gy, O[2] + R * np.cos(ga)], 2).reshape(-1, 3)
    idx = np.arange(NY * NA).reshape(NY, NA)
    a, b, c, e = (idx[:-1], np.roll(idx[:-1], -1, 1), idx[1:], np.roll(idx[1:], -1, 1))
    F = np.concatenate([np.stack([a, b, c], 2).reshape(-1, 3), np.stack([b, e, c], 2).reshape(-1, 3)])
    n = ras.normals(X, F)
    print('neck', len(X), len(F), 'faces out' if (n * (X - [O[0], 0, O[2]]) * [1, 0, 1]).sum(1).mean() > 0 else 'FACES IN')
    np.savez(S + '/neck.npz', V=X, T=F, ga=at, gy=gy, R=R)
    # the head's own skin ends on the neck instead of over it
    D = dict(H)
    P, HT = (hd.copy(), H['T'])
    xp, xr = polar(X)
    tree = cKDTree(np.stack([np.sin(xp), np.cos(xp), X[:, 1] * 12], 1))
    def loft(p):
        a, _ = polar(p)
        dd, j = tree.query(np.stack([np.sin(a), np.cos(a), p[:, 1] * 12], 1), k=4)
        w = 1 / (dd + 0.0001) ** 2
        return (xr[j] * w).sum(1) / w.sum(1)
    rn = loft(P)
    skin = (col[:, 0] - col[:, 2] > 0.09) & (col @ [0.2126, 0.7152, 0.0722] > 0.24)
    gone = (P[:, 1] < 0.362) & np.where(skin, hr < rn + 15 * MM, hr < rn - 0.5 * MM)
    keep = ~gone[HT].all(1)
    keys = [k for k in H.files if k not in ('V', 'T') and len(H[k]) == len(hd)]
    P, HT, at_ = mesh.biggest(*mesh.compact(P, HT[keep], [H[k] for k in keys] + [skin.astype(float), hr]))
    hr, skin = (at_.pop(), at_.pop() > 0.5)
    N0 = ras.normals(P, HT)
    beard = ~skin & (P[:, 1] < 0.366) & (P[:, 2] > 0.0) & (N0[:, 1] < 0.1)
    P = mesh.smooth(P, HT, 8, beard * 0.7)
    bd = np.unique(np.concatenate([l for l in mesh.loops(HT) if P[l][:, 1].mean() < 0.39]))
    dist = cKDTree(P[bd]).query(P)[0]
    hp, hr = polar(P)
    rn = loft(P)
    q = (P[:, 1] < 0.374) & skin & (np.abs(hr - rn) < 7 * MM)
    nr = hr + (rn - 0.5 * MM * (dist < 0.003) - hr) * (1 - sm(dist / 0.011)) * q
    P[:, 0], P[:, 2] = (O[0] + nr * np.sin(hp), O[2] + nr * np.cos(hp))
    # the beard thins out down the jaw instead of hanging like a flap
    hp, hr = polar(P)
    rn = loft(P)
    side = ~skin & (P[:, 1] < 0.385) & (P[:, 2] > -0.004) & (np.abs(hp) > np.radians(34)) & (np.abs(hp) < np.radians(112)) & (hr > rn)
    k_ = (1 - sm(dist / 0.016)) * side * sm((np.abs(hp) - np.radians(34)) / np.radians(14))
    nr2 = hr + (rn + 0.6 * MM - hr) * k_
    P[:, 0], P[:, 2] = (O[0] + nr2 * np.sin(hp), O[2] + nr2 * np.cos(hp))
    P = mesh.smooth(P, HT, 3, np.clip(k_ * 2, 0, 0.8))
    print('side of the beard laid on the neck: %d points, up to %.1f mm' % ((k_ > 0.05).sum(), np.abs(nr2 - hr).max() / MM))
    D.update({k: v for k, v in zip(keys, at_)})
    D['V'], D['T'] = (P, HT)
    np.savez(S + '/head-l.npz', **D)
    print('head faces given to the neck', int((~keep).sum()), 'largest move %.1f mm' % (np.abs(nr - hr).max() / MM), 'carried', keys)
