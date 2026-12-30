# the six standing photos as cameras on the body scan; the angle of the two three-quarter ones is found by matching outlines
from work import S
import sys, json, numpy as np, cv2
import ras
from cams import staged
b = np.load(S + '/body-out.npz')
V, T = (b['V'], b['T'])
out = []
def photo(n):
    im = cv2.imread(f'{S}/photos/{n}.webp', -1)
    a = im[..., 3] > 100
    k, lab, st, _ = cv2.connectedComponentsWithStats(a.astype(np.uint8))
    a = lab == 1 + np.argmax(st[1:, 4])
    ys, xs = np.where(a)
    return (im, a, (xs.min(), xs.max(), ys.min(), ys.max()))
def score(n, az, dx=0, dy=0, ds=1.0, size=512):
    im, a, (x0, x1, y0, y1) = photo(n) if isinstance(n, str) else n
    s = size / 1.1 / (y1 - y0) * ds
    cx, cy = ((x0 + x1) / 2 + dx, (y0 + y1) / 2 + dy)
    M = np.float32([[s, 0, size / 2 - cx * s], [0, s, size / 2 - cy * s]])
    p = cv2.warpAffine(a.astype(np.uint8) * 255, M, (size, size), flags=cv2.INTER_AREA) > 127
    cam = staged(az, size)
    z, i, _ = cam.render(V, T)
    m = i >= 0
    return ((m & p).sum() / (m | p).sum(), M)
for n, az0, free in (('4', 0, False), ('6', 40, True), ('7', 90, False), ('13', 180, False), ('5', 270, False), ('3', 320, True)):
    ph = photo(n)
    best = (0, az0, 0, 0, 1.0)
    cand = [az0] if not free else list(range(az0 - 24, az0 + 25, 4))
    for az in cand:
        for dx in (-14, 0, 14):
            q = score(ph, az, dx)[0]
            best = max(best, (q, az, dx, 0, 1.0))
    for step in (6, 3, 1.5):
        for _ in range(3):
            q0 = best
            for d in ((step * 0.5, 0, 0, 0), (-step * 0.5, 0, 0, 0), (0, step, 0, 0), (0, -step, 0, 0), (0, 0, step, 0), (0, 0, -step, 0), (0, 0, 0, step * 0.002), (0, 0, 0, -step * 0.002)):
                if d[0] and (not free):
                    continue
                c = (best[1] + d[0], best[2] + d[1], best[3] + d[2], best[4] + d[3])
                q = score(ph, *c)[0]
                if q > best[0]:
                    best = (q, *c)
            if best == q0:
                break
    x0, x1, y0, y1 = ph[2]
    s = 1 / 1.1 / (y1 - y0) * best[4]
    out.append(dict(photo=n, az=best[1], s=float(s), cx=float((x0 + x1) / 2 + best[2]), cy=float((y0 + y1) / 2 + best[3])))
    print(n, 'azimuth %.1f overlap %.3f' % (best[1], best[0]))
json.dump(out, open(S + '/body-cams.json', 'w'), indent=1)
