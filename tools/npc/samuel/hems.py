# Finds the sleeve hems, the shirt hem, the collar and the jeans cuffs on the body scan: where the radius steps in, per direction round the limb. Saves hems.npz and a picture.
from work import S
import sys, numpy as np, cv2
import ras
from look import shade
from scipy.ndimage import gaussian_filter1d, median_filter
d = np.load(S + '/body-hi.npz')
V, T, N, C = (d['V'].astype(float), d['T'], d['N'], d['C'])
lum = C @ [0.2126, 0.7152, 0.0722]
red = C[:, 0] - C[:, 2]
def step(axisO, axisD, ref, pick, t0, t1, nphi=60, nt=160, sign=-1):
    D = axisD / np.linalg.norm(axisD)
    e1 = ref - D * (ref @ D)
    e1 /= np.linalg.norm(e1)
    e2 = np.cross(D, e1)
    q = V[pick] - axisO
    t = q @ D
    a, b = (q @ e1, q @ e2)
    r = np.hypot(a, b)
    ph = np.arctan2(b, a)
    R = np.full((nphi, nt), np.nan)
    pi = ((ph + np.pi) / (2 * np.pi) * nphi).astype(int) % nphi
    ti = ((t - t0) / (t1 - t0) * nt).astype(int)
    ok = (ti >= 0) & (ti < nt)
    np.maximum.at((R := np.full((nphi, nt), -1.0)), (pi[ok], ti[ok]), r[ok])
    R[R < 0] = np.nan
    out = np.full(nphi, np.nan)
    for k in range(nphi):
        row = R[k]
        g = ~np.isnan(row)
        if g.sum() < nt * 0.4:
            continue
        row = np.interp(np.arange(nt), np.where(g)[0], row[g])
        s = gaussian_filter1d(row, 1.6)
        df = np.gradient(s) * sign * -1
        out[k] = np.argmin(df[6:-6]) + 6
    g = ~np.isnan(out)
    x = np.where(g)[0]
    out = np.interp(np.arange(nphi), x, out[g], period=nphi)
    w = np.concatenate([out] * 3)
    w = gaussian_filter1d(median_filter(w, 9), 1.5)[nphi:2 * nphi]
    return dict(O=axisO, D=D, e1=e1, e2=e2, t=t0 + (w + 0.5) / nt * (t1 - t0))
H = {}
for side, sx in (('l', 1), ('r', -1)):
    O = np.array([sx * 0.118, 0.262, -0.012])
    E = np.array([sx * 0.178, 0.11, -0.018])
    pick = (V[:, 0] * sx > 0.1 + np.clip((0.2 - V[:, 1]) * 0.25, 0, 0.05)) & (V[:, 1] > -0.12)
    H['sleeve_' + side] = step(O, E - O, np.array([1.0, 0, 0]), pick, 0.085, 0.175)
torso = np.abs(V[:, 0]) < 0.142 - np.clip((V[:, 1] + 0.05) * 0.02, 0, 0.02)
H['hem'] = step(np.array([-0.002, 0.02, 0.0]), np.array([0, -1.0, 0]), np.array([1.0, 0, 0]), torso & (np.abs(V[:, 0]) < 0.138), 0.02, 0.085)
# collar: from the neck downwards, first dark ring under the skin
O = np.array([-0.002, 0.4, -0.012])
q = V - O
ph = np.arctan2(q[:, 2], q[:, 0])
near = (np.hypot(q[:, 0], q[:, 2]) < 0.085) & (V[:, 1] > 0.28) & (V[:, 1] < 0.37)
n = 60
c = np.full(n, np.nan)
pi = ((ph + np.pi) / (2 * np.pi) * n).astype(int) % n
skin = (red > 0.12) & (lum > 0.2)
for k in range(n):
    m = near & (pi == k)
    if m.sum() < 30:
        continue
    y = V[m, 1]
    b = np.linspace(0.28, 0.37, 46)
    idx = np.digitize(y, b)
    f = np.array([skin[m][idx == i].mean() if (idx == i).any() else np.nan for i in range(1, 46)])
    up = np.where(f > 0.5)[0]
    c[k] = b[up[0]] if len(up) else np.nan
g = ~np.isnan(c)
c = np.interp(np.arange(n), np.where(g)[0], c[g], period=n)
w = np.concatenate([c] * 3)
c = gaussian_filter1d(median_filter(w, 7), 1.5)[n:2 * n]
H['collar'] = dict(O=O, y=c)
np.save(S + '/hems.npy', H, allow_pickle=True)
for k, h in H.items():
    print(k, 'at', (h['t'] if 't' in h else h['y']).round(4)[::6])
ims = []
for az in (0, 90, 180, 270):
    cam = ras.Cam(az, 760, 1000, 1000 / 0.62, (0, 0.17, 0))
    im, i = shade(V.astype(np.float32), T, N, C, cam, 'clay')
    im = (im * 255).astype(np.uint8)[..., ::-1].copy()
    zb = cam.render(V, T)[0]
    for k, h in H.items():
        a = np.linspace(-np.pi, np.pi, 241)
        if 't' in h:
            rr = np.interp(a, -np.pi + (np.arange(60) + 0.5) / 60 * 2 * np.pi, h['t'], period=2 * np.pi)
            base = h['O'] + h['D'] * rr[:, None]
            dirs = np.cos(a)[:, None] * h['e1'] + np.sin(a)[:, None] * h['e2']
            rad = 0.06 if 'sleeve' in k else 0.15
        else:
            rr = np.interp(a, -np.pi + (np.arange(60) + 0.5) / 60 * 2 * np.pi, h['y'], period=2 * np.pi)
            base = np.stack([np.full_like(rr, h['O'][0]), rr, np.full_like(rr, h['O'][2])], 1)
            dirs = np.stack([np.cos(a), 0 * a, np.sin(a)], 1)
            rad = 0.075
        # nearest surface point along each direction
        from scipy.spatial import cKDTree
        if 'tree' not in globals():
            tree = cKDTree(V)
        s = np.linspace(0.01, rad, 60)
        P = base[:, None] + dirs[:, None] * s[None, :, None]
        dist, _ = tree.query(P)
        j = 59 - np.argmin(dist[:, ::-1] > 0.0025, 1) if False else np.array([np.max(np.where(x < 0.0022)[0], initial=0) for x in dist])
        Q = P[np.arange(len(a)), j]
        xy, z = cam.project(Q)
        for (x, y), zz in zip(xy, z):
            if 0 <= int(y) < 1000 and 0 <= int(x) < 760 and (zz > zb[int(y), int(x)] - 0.006):
                cv2.circle(im, (int(x), int(y)), 2, (40, 60, 255), -1)
    ims.append(im)
cv2.imwrite(S + '/hems.jpg', cv2.resize(np.hstack(ims), None, fx=0.62, fy=0.62, interpolation=cv2.INTER_AREA), [cv2.IMWRITE_JPEG_QUALITY, 88])
