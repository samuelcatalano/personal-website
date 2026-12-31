"""The front of the Riverside Museum, from two photographs the owner sent on 2026-12-31. Neither is in the repository: only the pixels marked on them.
Photograph 1 is square to the city front, so its pixels are the drawing; photograph 6 looks at the same front from the right and gives the depth of the recess.
The site shows this front towards the river, at the owner's request: it is the one everybody knows. The real river front is roughly its mirror image (photographs 3, 4 and 5).
  <Blender's python> tools/landmarks/riverside/measure.py       (numpy only, a few seconds)
Prints the lines of js/world/riverside-museum.js: metres with the front 36 m wide, as it already was in the scene."""
import numpy as np

W, GROUND, LEFT, RIGHT = 36., 1043.5, 106., 1917.5   # photograph 1, 2000 x 1333
# where the straight edges would meet; the corners are rounded in the building
OUTER = [(106, GROUND), (106, 672), (326.6, 524.6), (492.2, 653.8), (826, 531.3), (1164.4, 656.3), (1317.3, 473.1), (1446.3, 628.8), (1514.7, 266.9), (1586, 633), (1737.5, 472.8), (1917.5, 673.9), (1917.5, GROUND)]
INNER = [(153, GROUND), (153, 694.4), (321.7, 581.8), (479.9, 706.8), (829.3, 580.5), (1180, 711.9), (1316.7, 543.8), (1473.9, 727.2), (1515.8, 492.9), (1551.3, 683), (1551.9, GROUND), (1592.5, GROUND), (1592.5, 691), (1732.5, 538.1), (1874.4, 689), (1874.4, GROUND)]   # two openings, with a post between them
ROUNDED = dict(spike=350, peak5=482.5, peak3=481.3, peak2=534.4, peak1=531.3, valley_5_spike=611.3, valley_spike_3=605, valley_3_2=651.9, valley_2_1=650.6)   # highest or lowest pixel of the real corners
# photograph 6, 1024 x 683: index of the corner -> pixel
OBLIQUE = {('o', 0): (46.5, 604.7), ('o', 2): (81.2, 395.9), ('o', 3): (117, 437), ('o', 4): (209.4, 353.5), ('o', 5): (340.6, 384), ('o', 6): (418.2, 244), ('o', 10): (734.7, 125.3), ('o', 11): (955.3, 244), ('o', 12): (959.4, 641.8),
           ('i', 2): (80, 420.6), ('i', 3): (114, 462), ('i', 4): (209.4, 379.4), ('i', 5): (345.3, 414.7), ('i', 6): (418.8, 294.7), ('i', 13): (737.6, 184.1), ('i', 14): (897.6, 281), ('i', 15): (900.6, 640)}
GLASS = 141.8   # photograph 6: the left edge of the glass, at the height of the first transom


def metres(p): k = W / (RIGHT - LEFT); return [((x - LEFT) * k, (GROUND - y) * k) for x, y in p]


def turn(yaw, pitch, roll):   # rows: right, up, back
    f = np.array([np.sin(yaw) * np.cos(pitch), np.sin(pitch), -np.cos(yaw) * np.cos(pitch)]); r = np.cross(f, [0, 1, 0]); r /= np.linalg.norm(r); u = np.cross(r, f); c, s = np.cos(roll), np.sin(roll)
    return np.array([r * c + u * s, -r * s + u * c, -f])


def see(c, X): q = (np.atleast_2d(X) - c[4:7]) @ turn(*c[:3]).T; f = np.exp(c[3]); return np.c_[512 + f * q[:, 0] / -q[:, 2], 341.5 + c[7] * 683 - f * q[:, 1] / -q[:, 2]]


def camera(points, pixels):
    fun = lambda c: np.r_[(see(c, points) - pixels).ravel(), c[2] / .02, c[7] / .2]; best = None
    for yaw in (-.3, -.7):
        for pitch in (.05, .2):
            for x, z in ((36, 14), (44, 20), (32, 24)):
                c, lam = np.array([yaw, pitch, 0, np.log(700), x, 2., z, 0]), 1e-2; r = fun(c); f = r @ r
                for _ in range(200):
                    J = np.array([(fun(c + np.eye(8)[j] * 1e-5 * max(1, abs(c[j]))) - r) / (1e-5 * max(1, abs(c[j]))) for j in range(8)]).T; A, g = J.T @ J, J.T @ r
                    for _ in range(12):
                        d = np.linalg.solve(A + lam * np.diag(np.diag(A) + 1e-9), -g); s = fun(c + d)
                        if s @ s < f: break
                        lam *= 5
                    else: break
                    done = f - s @ s < 1e-7 * f; c, r, f, lam = c + d, s, s @ s, lam / 4
                    if done: break
                if best is None or f < best[1]: best = (c, f)
    return best[0]


if __name__ == '__main__':
    o, i = metres(OUTER), metres(INNER); show = lambda p: ' '.join('(%.2f, %.2f)' % (x - W / 2, y) for x, y in p)
    print('outer line:   ', show(o)); print('two openings: ', show(i))
    print('heights of the rounded corners, in widths of the front:', {k: round((GROUND - y) / (RIGHT - LEFT), 3) for k, y in ROUNDED.items()})
    X = np.array([[*(o if a == 'o' else i)[n], 0.] for a, n in OBLIQUE]); uv = np.array(list(OBLIQUE.values()), float); c = camera(X, uv); e = np.linalg.norm(see(c, X) - uv, axis=1)
    depth = np.arange(0, 8, .01); x = np.array([see(c, [i[0][0], 3.2, -d])[0, 0] for d in depth])
    print('photograph 6: median error %.1f px of 1024; the glass stands %.1f m behind the frame' % (np.median(e), depth[np.argmin(abs(x - GLASS))]))
