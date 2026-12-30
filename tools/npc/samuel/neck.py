# head on the body: its own collar goes, and the neck runs on under the shirt along the donor's neck and chest. parts.npz: headn_*
from work import S
import sys, numpy as np
import mesh, ras, nricp
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter1d, median_filter
h = np.load(S + '/head-body.npz')
V, T, C = (h['V'].astype(float), h['T'], h['C'].astype(float))
H = np.load(S + '/hems.npy', allow_pickle=True).item()['collar']
n = 72
O = np.array([-0.001, 0, -0.018])
red = C[:, 0] - C[:, 2]
lum = C @ [0.2126, 0.7152, 0.0722]
q = V - O
ph = np.arctan2(q[:, 0], q[:, 2])
r = np.hypot(q[:, 0], q[:, 2])
skin = (red > 0.1) & (lum > 0.28)
low = V[:, 1] < 0.362
pi = ((ph + np.pi) / 2 / np.pi * n).astype(int) % n
edge = np.full(n, np.nan)
for k in range(n):
    m = low & (np.abs(np.angle(np.exp(1j * (ph - (-np.pi + (k + 0.5) / n * 2 * np.pi))))) < 0.07)
    y = np.linspace(0.3, 0.362, 32)
    f = np.array([skin[m & (np.abs(V[:, 1] - a) < 0.0015)].mean() if (m & (np.abs(V[:, 1] - a) < 0.0015)).sum() > 4 else np.nan for a in y])
    g = np.where(f > 0.6)[0]
    edge[k] = y[g[0]] if len(g) else np.nan
g = ~np.isnan(edge)
edge = np.interp(np.arange(n), np.where(g)[0], edge[g], period=n)
w = np.concatenate([edge] * 3)
edge = gaussian_filter1d(median_filter(w, 9), 2)[n:2 * n]
at = -np.pi + (np.arange(n) + 0.5) / n * 2 * np.pi
col = np.interp(np.pi / 2 - at, -np.pi + (np.arange(60) + 0.5) / 60 * 2 * np.pi, H['y'], period=2 * np.pi)
print('skin starts', edge.round(3)[::9], 'shirt collar', col.round(3)[::9])
line = np.maximum(edge + 0.0025, col - 0.004)
f = np.interp(ph, at, line, period=2 * np.pi) - V[:, 1]
f = np.where(low & (r < 0.085), f, np.where(V[:, 1] < 0.335, 1, -1.0))
P, F, (c,) = mesh.biggest(*mesh.cut(V, T, f, [C]))
L = [l for l in mesh.loops(F) if len(l) > 60]
print('neck borders', [(len(l), P[l].mean(0).round(3).tolist()) for l in L][:4])
# The neck proper: the donor's neck, throat and collarbones, drawn onto the skin of the scan where it shows and kept just under the shirt elsewhere
D = dict(np.load(S + '/parts.npz'))
Dv, Dt = (D['donorA_V'].astype(float), D['donorA_T'])
m = (Dv[:, 1] > 0.235) & (Dv[:, 1] < 0.385) & (np.abs(Dv[:, 0]) < 0.105)
Nv, Nt, (ix,) = mesh.compact(Dv, Dt[m[Dt].all(1)], [np.arange(len(Dv))])
Nv, Nt, (ix,) = mesh.biggest(Nv, Nt, [ix])
nn = ras.normals(V, T)
s = skin & low & (r < 0.075) & (V[:, 1] > np.interp(ph, at, edge, period=2 * np.pi) + 0.0015) & (V[:, 1] < np.interp(ph, at, edge, period=2 * np.pi) + 0.05)
print('neck skin points', s.sum())
W1 = (Nv[:, 1] > 0.295).astype(float)
X = nricp.fit(Nv, Nt, V[s], nn[s], w=W1, stiff=(900, 400, 200, 120, 80), reach=(0.03, 0.022, 0.016, 0.011, 0.008), dot=0.35, anchor=0.05)
# under the shirt: never through it
SV = D['shirt_V']
sh = cKDTree(SV)
sn = ras.normals(SV, D['shirt_T']).astype(float)
lp = [l for l in mesh.loops(D['shirt_T']) if abs(SV[l][:, 1].mean() - 0.33) < 0.03 and len(l) > 150][0]
rimd = cKDTree(SV[lp]).query(SV)[0]
for k in range(12):
    dd, j = sh.query(X)
    dep = ((X - SV[j]) * sn[j]).sum(1)
    push = (dep > -0.0035) & (dd < 0.04) & (rimd[j] > 0.003)
    X[push] -= (dep[push] + 0.0035)[:, None] * sn[j[push]]
    if k < 9:
        X = mesh.smooth(X, Nt, 1, np.where(push, 0.6, 0.25))
X = mesh.smooth(X, Nt, 30, np.ones(len(X)) * 0.9, 0.5, -0.52)
top = np.interp(np.arctan2(X[:, 0] - O[0], X[:, 2] - O[2]), at, line, period=2 * np.pi) + 0.02
X2, N2, (i2,) = mesh.biggest(*mesh.cut(X, Nt, X[:, 1] - top, [np.arange(len(X)).astype(float)]))
X2 -= ras.normals(X2, N2) * 0.0004
np.savez(S + '/neck.npz', V=X2, T=N2, src=ix[i2.round().astype(int)])
D.update(headn_V=P, headn_T=F, headn_C=c, neck_V=X2, neck_T=N2)
np.savez(S + '/parts.npz', **D)
print('head', len(P), len(F), 'neck', len(X2), len(N2))
