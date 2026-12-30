# The two sides of the neck alike. Behind the beard the scan was up to 13 mm wider on his right, and at the closing his head leans off the middle of the neck: there the neck showed beside the beard, up to the ear, while on his left the shoulder runs straight into the beard.
# His right side becomes his left one mirrored, drawn in as far as the head leans, and collar and shoulder follow. neck.npz, shirt.npz. Runs after neckloft.
from work import S
import numpy as np, mesh
from neckloft import O, MM, polar, sm
from scipy.ndimage import gaussian_filter1d
# mm, by height: how far in, beyond the mirrored side
LEAN = ([0.318, 0.332, 0.342, 0.352, 0.374], [3, 9, 23, 33, 33])
# above the collar the outline is that of the neck's front corner
CORNER = ([0.335, 0.350], [0, 8])
ROOM = 3.0  # mm between neck and collar beyond those of the other side: at the closing the neck leans this way
LIFT = 8.0  # mm the shoulder rises beside the neck
N, SH = (dict(np.load(S + f)) for f in ('/neck.npz', '/shirt.npz'))
R, gy, at = (N['R'], N['gy'], N['ga'])
NA = len(at)
part = lambda t, a, b: sm((-t - a) / (b - a)) * sm((t + 180) / 40)
turn = np.degrees(at)
other = np.stack([np.interp(gy[:, c], gy[:, NA - 1 - c], R[:, NA - 1 - c]) for c in range(NA)], 1)
new = R + (other - R) * part(turn, 5, 40) - (np.interp(gy, *LEAN) - 3) * MM * part(turn, 40, 85) - 3 * MM * part(turn, 15, 50) - np.interp(gy, *CORNER) * MM * part(turn, 22, 52)
print('his right side drawn in by up to %.1f mm' % ((R - new).max() / MM))
V, T, Y = (SH['V'].astype(float), SH['T'], SH['out'].astype(float))
ring = [l for l in mesh.loops(T) if len(l) > 25 and abs(V[l][:, 1].mean() - 0.33) < 0.03][0]
for Q in (V, Y):
    a, q = polar(Q)
    o_ = np.argsort(a[ring])
    top = gaussian_filter1d(np.interp(at, a[ring][o_], Q[ring][o_, 1], period=2 * np.pi), 1.2, mode='wrap')
    rim = gaussian_filter1d(np.interp(at, a[ring][o_], q[ring][o_], period=2 * np.pi), 1.2, mode='wrap')
    here = lambda K: np.array([np.interp(top[c], gy[:, c], K[:, c]) for c in range(NA)])
    d = gaussian_filter1d(here(R) - here(new) - ROOM * MM * part(turn, 15, 50), 1.2, mode='wrap')
    down = np.interp(a, at, top, period=2 * np.pi) - Q[:, 1]
    away = q - np.interp(a, at, rim, period=2 * np.pi)
    k = (1 - sm(np.maximum(down, 0) / 0.05)) * (1 - sm(away / 0.05)) * (Q[:, 1] > 0.21)
    d = mesh.smooth(np.repeat((np.interp(a, at, d, period=2 * np.pi) * k)[:, None], 3, 1), T, 10)[:, 0]
    up = LIFT * MM * part(np.degrees(a), 50, 90) * (1 - sm(away / 0.045)) * (1 - sm(np.maximum(down, 0) / 0.04))
    Q -= np.stack([np.sin(a) * d, -mesh.smooth(np.repeat(up[:, None], 3, 1), T, 4)[:, 0], np.cos(a) * d], 1)
    print('collar follows by up to %.1f mm' % (d.max() / MM))
# and the neck alone a little further in, so that the edge of the collar stands before it as on the other side
new = new - 5 * MM * part(turn, 42, 64) * sm((gy - 0.308) / 0.014)
N['R'] = new
N['V'] = np.stack([O[0] + new * np.sin(at), gy, O[2] + new * np.cos(at)], 2).reshape(-1, 3)
SH.update(V=V, out=Y, before=SH['V'])
np.savez(S + '/neck.npz', **N)
np.savez(S + '/shirt.npz', **SH)
