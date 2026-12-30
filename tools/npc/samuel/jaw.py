# The lower outline of the face, ear to ear, as the closing shows it. Samuel drew it over a picture of the closing; here it stands in the portrait camera's frame (2048 px, .207 mm each).
# The scan's jaw hung below his beard on one side and bulged under the ear on the other. Both nets of the head are moved, in that camera's plane, until their outline lies on the line.
# game.npz (head_V), parts.npz (headn_V), face/normals.npz (V). Runs after assemble and before the photographs are thrown on.
from work import S
import numpy as np, cv2
import front as F
from scipy.ndimage import gaussian_filter1d
# the first four points were his too, but the corner under his right ear bulged there; he asked for it flatter
LINE = np.array([[631, 1243], [636, 1281], [643, 1317], [658, 1359], [680, 1394], [714, 1445], [756, 1493], [796, 1529], [835, 1556], [873, 1569], [911, 1578], [949, 1589], [987, 1595], [1025, 1599], [1063, 1600], [1100, 1598], [1138, 1591], [1175, 1577], [1211, 1560], [1248, 1537], [1284, 1511], [1320, 1481], [1355, 1448], [1392, 1411], [1426, 1371], [1463, 1318], [1495, 1263]], float)
MID = np.array([1045.0, 1200.0])  # the line is seen from here: one distance per direction, 0 to his left, 90 down, 180 to his right
Z = 2048
cam = F.cam(Z)
sm = lambda t: (lambda k: k * k * (3 - 2 * k))(np.clip(t, 0, 1))
DEG = np.arange(-20, 200.01, 0.25)
_v = LINE - MID
_r = np.interp(DEG, np.degrees(np.arctan2(_v[:, 1], _v[:, 0]))[::-1], np.hypot(_v[:, 0], _v[:, 1])[::-1])
_r = gaussian_filter1d(_r, 3 / 0.25)  # a hand trembles
def polar(xy):
    "direction in degrees and distance, both from MID"
    v = np.asarray(xy, float) - MID
    a = np.degrees(np.arctan2(v[..., 1], v[..., 0]))
    return (np.where(a < -90, a + 360, a), np.hypot(v[..., 0], v[..., 1]))
line = lambda a: np.interp(a, DEG, _r)
# how far, in px, the beard of the portrait ends short of the line (+) or runs over it (-): it is drawn out, or in, to meet it, on the head and on the neck alike
BEARD = np.array([[8, 0], [20, 12], [28, 26], [36, 24], [46, 15], [54, 9], [61, 0], [68, -16], [76, -22], [84, -32], [92, -47], [100, -49], [108, -36], [116, -26], [124, -15], [132, -12], [144, -10], [150, -4], [156, 0], [170, 0]], float)
def meet(x, y):
    "place on the stage -> place on the portrait"
    a, r = polar(np.stack([x, y], -1))
    p = line(a)
    k = 1 - np.interp(a, BEARD[:, 0], BEARD[:, 1]) / np.maximum(r, 1) * np.where(r < p, sm((r / p - 0.6) / 0.4), 1 - sm((r - p) / 170))
    return (MID[0] + (x - MID[0]) * k, MID[1] + (y - MID[1]) * k)
# at the closing he lifts his chin a little to whoever looks down at him, so the neck, well behind the jaw, shows some 20 px lower beside the head than in the photograph. Measured on the site, eleven moments of the greeting: at most 7 px off this mean
NOD = np.array([[0.0012, 0.0167], [0.0616, 0.0752], [-92.6, -114.5]])
def seen(xy):
    "place of a point of the neck on the stage, at rest -> where the closing shows it, beside the head"
    xy = np.asarray(xy, float)
    a, r = polar(xy)
    q = np.concatenate([np.minimum(xy, [2048, 1720]), np.ones((len(xy), 1))], 1) @ NOD
    return xy + q * (1 - sm((r - line(a) - 120) / 240))[:, None]
# the line ends at his ears. The hair of the back of the head, far behind, is no part of it and stays as it is
ends = lambda a: sm((a - 12) / 8) * sm((181 - a) / 8)
MM = 1 / (F.s_ * 1809)
BACK = cam.project(F.toQ(np.array([[0.0, 0.36, 0.0]])))[1][0] + 18 * MM
def outline(P, T):
    "how far the face reaches in each direction, on the stage"
    z, i, _ = cam.render(F.toQ(P).astype(np.float32), T)
    i = np.where(z > BACK, i, -1)
    rr = np.arange(0, 900, 0.5)
    x, y = (MID[0] + np.cos(np.radians(DEG))[:, None] * rr, MID[1] + np.sin(np.radians(DEG))[:, None] * rr)
    m = cv2.remap((i >= 0).astype(np.float32), x.astype(np.float32), y.astype(np.float32), cv2.INTER_LINEAR, borderValue=0) > 0.5
    return np.array([rr[np.where(q)[0].max()] if q.any() else np.nan for q in m])
def shift(P, g):
    q = F.toQ(P)
    xy, z = cam.project(q)
    a, r = polar(xy)
    far = r / np.interp(a, DEG, g)
    # all of it at the outline, nothing at the lips; the neck below comes along
    d = (line(a) - np.interp(a, DEG, g)) * ends(a) * sm((far - 0.6) / 0.4) * sm((1.7 - far) / 0.4) * sm((z - BACK) / (8 * MM) + 1)
    v = (xy - MID) / np.maximum(r, 1)[:, None] * d[:, None]
    m = cam.s * cam.dist / (cam.dist - z)
    R = np.array(F.VS[0]['R'])
    return F.toP(q + v[:, :1] / m[:, None] * R[0] - v[:, 1:] / m[:, None] * R[1])
if __name__ == '__main__':
    G, D, N = (dict(np.load(S + '/' + f)) for f in ('game.npz', 'parts.npz', 'face/normals.npz'))
    V, T, dense = (G['head_V'].astype(float), G['head_T'], D['headn_V'].astype(float))
    part = (DEG >= 20) & (DEG <= 171)
    first = outline(V, T)
    for _ in range(6):
        g = gaussian_filter1d(outline(V, T), 1 / 0.25)
        V, dense = (shift(V, g), shift(dense, g))
    off = lambda g: (np.abs(g - line(DEG))[part] / MM / cam.s).max()
    left = off(outline(V, T))
    print('outline off his line by up to %.1f mm before, %.1f mm now; largest move %.1f mm' % (off(first), left, np.linalg.norm(V - G['head_V'], axis=1).max() * 1809))
    assert left < 1, 'the jaw misses the line'
    G['head_V'], D['headn_V'], N['V'] = (V, dense, dense)
    np.savez(S + '/game.npz', **G)
    np.savez(S + '/parts.npz', **D)
    np.savez(S + '/face/normals.npz', **N)
