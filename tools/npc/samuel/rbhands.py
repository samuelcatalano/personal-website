from work import S
import os
import json, glob, numpy as np, cv2
from PIL import Image
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'assets', 'models', 'source', 'rocketbox', '')
names = json.load(open(R + 'extract/skeleton.json'))['bones']
def person(n):
    b = R + 'extract/person_' + n
    uv = np.fromfile(b + '.uv', '<f4').reshape(-1, 2)
    j = np.fromfile(b + '.joints', 'u1').reshape(-1, 4)
    w = np.fromfile(b + '.weights', 'u1').reshape(-1, 4) / 255
    idx = np.fromfile(b + '.index', '<u4').reshape(-1, 3).astype(int)
    pos = np.fromfile(b + '.pos', '<f4').reshape(-1, 3)
    return (pos, uv, j, w, idx)
if __name__ == '__main__':
    print([n for n in names if 'hand' in n or 'grip' in n or 'curl' in n or ('finger' in n)][:12])
    rows = []
    for f in sorted(glob.glob(R + 'extract/person_*Male*.json')):
        n = f.split('person_')[1][:-5]
        if 'Child' in n or 'Female' in n:
            continue
        pos, uv, j, w, idx = person(n)
        hx = pos[:, 0] < -0.575 if True else None
        t = idx[hx[idx].all(1)]
        if len(t) < 20:
            rows.append(None)
            continue
        im = np.asarray(Image.open(glob.glob(R + f'Avatars/*/{n}/Textures/*body_color.tga')[0]).convert('RGB'))
        H = im.shape[0]
        best = None
        for flip in (0, 1):
            m = np.zeros((H, H), np.uint8)
            for tr in uv[t]:
                cv2.fillConvexPoly(m, (tr % 1 * [H, -H] + [0, H] if flip else tr % 1 * [H, H]).astype(np.int32), 255)
            c = im[m > 0]
            q = (c[:, 0].astype(int) - c[:, 2]).mean()
            best = max(best or (-99,), (q, m.sum(), flip, m), key=lambda x: x[0])
        m = best[3]
        ys, xs = np.where(m > 0)
        c = im[ys.min():ys.max() + 1, xs.min():xs.max() + 1].copy()
        k = m[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        c[k == 0] = c[k == 0] // 3
        s = 230 / max(c.shape[:2])
        c = cv2.resize(c, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
        o = np.full((250, 250, 3), 255, np.uint8)
        o[:c.shape[0], :c.shape[1]] = c
        cv2.putText(o, n.replace('Male_', '') + f' {ys.max() - ys.min()}px of {H} f{best[2]}', (2, 246), 0, 0.38, (200, 0, 0), 1)
        rows.append(o)
    rows = [r for r in rows if r is not None]
    while len(rows) % 6:
        rows.append(np.full((250, 250, 3), 255, np.uint8))
    cv2.imwrite(S + '/x.jpg', np.vstack([np.hstack(rows[i:i + 6]) for i in range(0, len(rows), 6)])[..., ::-1])
