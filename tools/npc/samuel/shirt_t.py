# T-pose scan -> the shirt alone: skin left out by colour, trousers by the step under the hem. Adds shirtT_* to parts.npz
from work import S
import sys, numpy as np
import mesh, ras
from scipy import sparse
from scipy.ndimage import gaussian_filter1d, median_filter
d = np.load(S + '/tpose-out.npz')
V, T, C = (d['V'].astype(float), d['T'], d['C'].astype(float))
red = C[:, 0] - C[:, 2]
lum = C @ [0.2126, 0.7152, 0.0722]
f = np.clip((red - 0.075) / 0.05, 0, 1) * np.clip((lum - 0.1) / 0.08, 0, 1)
f[V[:, 1] < 0.0] = 0
f[np.abs(V[:, 0]) > 0.24] = 1
f[(np.abs(V[:, 0]) < 0.12) & (V[:, 1] < 0.285)] = 0
f[(np.abs(V[:, 0]) > 0.1) & (np.abs(V[:, 0]) < 0.185)] = 0
f[V[:, 1] > 0.37] = 1
A = mesh.adj(len(V), T)
W = sparse.diags(1 / np.maximum(np.asarray(A.sum(1)).ravel(), 1)) @ A
for _ in range(14):
    f = 0.5 * f + 0.5 * (W @ f)
H = np.load(S + '/hems.npy', allow_pickle=True).item()
h = H['collar']
AA = -np.pi + (np.arange(60) + 0.5) / 60 * 2 * np.pi
# the hair touches the collar at the back: same collar line as the standing scan
P, F, a = mesh.cut(V, T, f - 0.5, [C])
q = P - h['O']
near = np.hypot(q[:, 0], q[:, 2]) < 0.085
g = P[:, 1] - np.interp(np.arctan2(q[:, 2], q[:, 0]), AA, h['y'], period=2 * np.pi) - 0.004
P, F, a = mesh.cut(P, F, np.where(near & (P[:, 1] > 0.29), g, np.where(P[:, 1] > 0.365, 1.0, -1.0)), a)
sx = np.sign(P[:, 0])
x = np.abs(P[:, 0])
rim = 0.2145 + 0.1 * np.clip(P[:, 1] - 0.24, 0, 1) * 0
P, F, a = mesh.biggest(*mesh.cut(P, F, np.where(P[:, 1] > 0.15, x - rim, -1.0), a))
# hem: radius steps in below it
O, D = (np.array([-0.002, 0.02, 0]), np.array([0, -1.0, 0]))
q = P - O
t = q @ D
r = np.hypot(q[:, 0], q[:, 2])
ph = np.arctan2(q[:, 0], q[:, 2])
n, nt = (72, 150)
R = np.full((n, nt), -1.0)
ti = ((t - 0.015) / 0.075 * nt).astype(int)
pi = ((ph + np.pi) / 2 / np.pi * n).astype(int) % n
ok = (ti >= 0) & (ti < nt) & (np.abs(P[:, 0]) < 0.17)
np.maximum.at(R, (pi[ok], ti[ok]), r[ok])
h = np.zeros(n)
for k in range(n):
    g = R[k] > 0
    row = gaussian_filter1d(np.interp(np.arange(nt), np.where(g)[0], R[k][g]), 1.6)
    y0 = np.interp(abs(-np.pi + (k + 0.5) / n * 2 * np.pi), [0, 0.9, 1.6, np.pi], [-0.03, -0.026, -0.013, -0.007])
    c0 = int((O[1] - y0 - 0.015) / 0.075 * nt)
    lo, hi = (max(c0 - 26, 2), min(c0 + 26, nt - 3))
    h[k] = lo + np.argmin(np.gradient(row)[lo:hi])
w = np.concatenate([h] * 3)
h = gaussian_filter1d(median_filter(w, 11), 1.5)[n:2 * n]
h = 0.015 + (h + 0.5) / nt * 0.075
print('hem', (O[1] - h).round(4)[::8])
f = t - np.interp(ph, -np.pi + (np.arange(n) + 0.5) / n * 2 * np.pi, h, period=2 * np.pi)
P, F, a = mesh.biggest(*mesh.cut(P, F, f, a))
w = np.clip(1.6 - np.sqrt((P[:, 0] / 0.08) ** 2 + ((P[:, 1] - 0.235) / 0.042) ** 2), 0, 1) * (P[:, 2] > 0.02)
P = mesh.smooth(P, F, 400, w * 0.9, 0.6)
o = dict(np.load(S + '/parts.npz'))
o.update(shirtT_V=P, shirtT_T=F, shirtT_C=a[0])
np.savez(S + '/parts.npz', **o)
print('shirt T', len(P), len(F), 'borders', [(len(l), P[l].mean(0).round(2).tolist()) for l in mesh.loops(F)][:9], 'box', P.min(0).round(3), P.max(0).round(3))
