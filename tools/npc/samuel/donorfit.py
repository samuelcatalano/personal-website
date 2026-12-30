from work import S
import sys, numpy as np
import rig, mesh
B = rig.D['body']
T = rig.D['tri']
m = B[T].all(1)
V, T, (W,) = mesh.compact(rig.D['V'], T[m], [rig.D['W']])
P = rig.donor(V, W)
X = rig.pose(rig.arms_down())
Q = rig.skin(P, W, X)
o = dict(np.load(S + '/parts.npz'))
o.update(donor_V=P, donor_T=T, donorA_V=Q, donorA_T=T)
np.savez(S + '/parts.npz', **o)
print('donor in place', P.min(0).round(3), P.max(0).round(3))
