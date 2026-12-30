# body scan (outer skin) -> shirt, trousers with shoes, two bare arms; each its own shell with smooth borders. Units stay those of the scan.
from work import S
import sys, numpy as np
import mesh, ras
d = np.load(S + '/body-out.npz')
V, T, C = (d['V'].astype(float), d['T'], d['C'].astype(float))
H = np.load(S + '/hems.npy', allow_pickle=True).item()
A = -np.pi + (np.arange(60) + 0.5) / 60 * 2 * np.pi
def field(h, P):
    q = P - h['O']
    if 't' in h:
        return q @ h['D'] - np.interp(np.arctan2(q @ h['e2'], q @ h['e1']), A, h['t'], period=2 * np.pi)
    return P[:, 1] - np.interp(np.arctan2(q[:, 2], q[:, 0]), A, h['y'], period=2 * np.pi)
GY = np.array([-0.3, -0.09, -0.07, -0.05, -0.03, -0.01, 0.01, 0.03, 0.05, 0.07, 0.09, 0.11, 0.13, 0.15, 0.17])
GAP = {'l': [0.148, 0.142, 0.142, 0.137, 0.1405, 0.142, 0.147, 0.145, 0.1396, 0.1355, 0.132, 0.1285, 0.118, 0.114, 0.112], 'r': [0.152, 0.1445, 0.1476, 0.146, 0.146, 0.145, 0.15, 0.147, 0.142, 0.1356, 0.1318, 0.1285, 0.118, 0.114, 0.112]}
out = {}
body = (V, T, [C])
for side, sx in (('l', 1), ('r', -1)):
    # both: past the hem and on the arm's side of the gap
    P, F, a = body
    h = H['sleeve_' + side]
    x = P[:, 0] * sx - np.interp(P[:, 1], GY, GAP[side])
    f = field(h, P)
    g = np.minimum(np.clip(f, -0.01, 0.01), np.clip(x, -0.01, 0.01))
    g[P[:, 1] > 0.2] = -0.01
    arm = mesh.cut(P, F, -g, a)
    arm = mesh.biggest(*arm)
    out['arm_' + side] = (arm[0], arm[1], arm[2][0])
    body = mesh.biggest(*mesh.cut(P, F, g, a))
P, F, a = body
f = field(H['collar'], P)
r = np.hypot(P[:, 0] - H['collar']['O'][0], P[:, 2] - H['collar']['O'][2])
body = mesh.biggest(*mesh.cut(P, F, np.where((P[:, 1] > 0.27) & (r < 0.1), f, np.where(P[:, 1] > 0.36, 1.0, -1.0)), a))
P, F, a = body
f = field(H['hem'], P)
s = mesh.biggest(*mesh.cut(P, F, f, a))
out['shirt'] = (s[0], s[1], s[2][0])
s = mesh.biggest(*mesh.cut(P, F, -f, a))
out['legs'] = (s[0], s[1], s[2][0])
# letters raised as lumps: melted into the cloth
P, F, c = out['shirt']
w = np.clip(1.6 - np.sqrt(((P[:, 0] + 0.002) / 0.075) ** 2 + ((P[:, 1] - 0.235) / 0.038) ** 2), 0, 1) * (P[:, 2] > 0.02)
out['shirt'] = (mesh.smooth(P, F, 400, w * 0.9, 0.6), F, c)
np.savez(S + '/parts.npz', **{f'{k}_{n}': v for k, p in out.items() for n, v in zip('VTC', p)})
for k, (P, F, c) in out.items():
    print(k, 'verts', len(P), 'tris', len(F), 'borders', [len(l) for l in mesh.loops(F)][:8], 'box', P.min(0).round(3), P.max(0).round(3))
