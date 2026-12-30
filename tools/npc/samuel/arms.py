# bare arms: the donor's arm and hand, drawn onto the forearm of the scan. arms.npz: standing shape, weights, uv
from work import S
import sys, numpy as np
import rig, mesh, ras, nricp
from scipy.spatial import cKDTree
from scipy import sparse
D = dict(np.load(S + '/parts.npz'))
B = rig.D['body']
TT = rig.D['tri']
TU = rig.D['tuv']
m = B[TT].all(1)
used = np.unique(TT[m])
Vd, Wd = (rig.D['V'][used], rig.D['W'][used])
inv = np.full(len(B), -1)
inv[used] = np.arange(len(used))
Td = inv[TT[m]]
Ud = TU[m]
X = rig.pose(rig.arms_down())
PT = rig.donor(Vd, Wd)
PA = rig.skin(PT, Wd, X)
out = {}
for s, sg in (('l', 1), ('r', -1)):
    ids = [i for i, b in enumerate(rig.BONES) if b.endswith('_' + s) and b.split('_')[0] in ('upperarm', 'lowerarm', 'hand', 'thumb', 'index', 'middle', 'ring', 'pinky')]
    aw = Wd[:, ids].sum(1)
    f = (aw[Td] > 0.55).all(1)
    V, T, (W, ix) = mesh.compact(PA, Td[f], [Wd, np.arange(len(PA))])
    uv = Ud[f]
    keep = mesh.biggest(V, T, [np.arange(len(V))])
    assert len(keep[0]) == len(V), 'arm in pieces'
    a, e, w = rig.AJ[s]
    u = (w - e) / np.linalg.norm(w - e)
    t = (V - e) @ u
    hand = W[:, [i for i in ids if rig.BONES[i].split('_')[0] not in ('upperarm', 'lowerarm')]].sum(1)
    P, F = (D[f'arm_{s}_V'].astype(float), D[f'arm_{s}_T'])
    pts, nn, _, _ = nricp.surface(P, F, 60000)
    wrist = (pts - e) @ u < np.linalg.norm(w - e) * 1.02
    pts, nn = (pts[wrist], nn[wrist])
    trust = np.clip((t + 0.01) / 0.02, 0, 1) * np.clip((np.linalg.norm(w - e) * 0.98 - t) / 0.02, 0, 1) * (hand < 0.5)
    Y = nricp.fit(V, T, pts, nn, w=trust, stiff=(3000, 1000, 400, 150, 60, 25), reach=(0.035, 0.03, 0.022, 0.016, 0.012, 0.008), anchor=0.02)
    dd = cKDTree(pts).query(Y[trust > 0.8])[0]
    print('arm', s, len(V), 'verts', len(T), 'tris; forearm to scan: median %.5f' % np.median(dd), 'moved %.4f' % np.linalg.norm(Y - V, axis=1).max())
    # inside the sleeve: slim enough never to show through
    SV = D['shirt_V']
    sn = ras.normals(SV, D['shirt_T']).astype(float)
    sh = cKDTree(SV)
    for k in range(10):
        dd, j = sh.query(Y)
        dep = ((Y - SV[j]) * sn[j]).sum(1)
        push = (dep > -0.003) & (dd < 0.03) & (t < 0.004)
        Y[push] -= (dep[push] + 0.003)[:, None] * sn[j[push]]
        Y = mesh.smooth(Y, T, 1, np.where(push, 0.5, 0) * (t < 0.0)) if k < 8 else Y
    out |= {s + '_V': Y, s + '_T': T, s + '_W': W, s + '_uv': uv, s + '_src': used[ix]}
    D[f'armd_{s}_V'], D[f'armd_{s}_T'] = (Y, T)
np.savez(S + '/arms.npz', **out)
np.savez(S + '/parts.npz', **D)
