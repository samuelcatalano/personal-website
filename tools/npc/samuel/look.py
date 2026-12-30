# python look.py scan.npz out.jpg --az .. --mode tex,clay --box x0,x1,y0,y1 (units) --w --h
import sys, os, argparse, numpy as np, cv2
import ras
def shade(V, T, N, C, cam, mode='tex', ss=1):
    z, i, b = cam.render(V, T)
    m = i >= 0
    n = ras.lerp(N, T, i, b)
    n /= np.maximum(np.linalg.norm(n, axis=2, keepdims=True), 1e-06)
    s = np.full(i.shape, 0.3, np.float32)
    for d, k in ((np.array([-0.45, 0.75, 0.6]), 0.9), (np.array([0.8, 0.3, 0.35]), 0.35)):
        d = d / np.linalg.norm(d)
        s += k * np.clip(n @ (d[0] * cam.r + d[1] * cam.u + d[2] * cam.f), 0, None)
    col = np.full(i.shape + (3,), 0.5, np.float32) if mode == 'clay' else ras.lerp(C, T, i, b) ** 2.2
    if mode == 'flat':
        s = np.ones_like(s)
    out = np.full(i.shape + (3,), 0.72, np.float32)
    out[m] = (col * s[..., None])[m]
    return (np.clip(out, 0, 1) ** (1 / 2.2), i)
if __name__ == '__main__':
    A = argparse.ArgumentParser()
    A.add_argument('src')
    A.add_argument('out')
    A.add_argument('--az', default='0,45,90,180,270')
    A.add_argument('--mode', default='tex')
    A.add_argument('--box')
    A.add_argument('--w', type=int, default=400)
    A.add_argument('--h', type=int, default=500)
    a = A.parse_args()
    d = np.load(a.src)
    V, T, N, C = (d['V'], d['T'], d['N'], d['C'])
    lo, hi = (V.min(0), V.max(0))
    x0, x1, y0, y1 = map(float, a.box.split(',')) if a.box else (lo[0], hi[0], lo[1] - 0.02 * (hi[1] - lo[1]), hi[1] + 0.02 * (hi[1] - lo[1]))
    rows = []
    for mode in a.mode.split(','):
        rows.append(np.hstack([cv2.resize(shade(V, T, N, C, ras.Cam(float(z), a.w * 2, a.h * 2, a.h * 2 / (y1 - y0), ((x0 + x1) / 2, (y0 + y1) / 2, (lo[2] + hi[2]) / 2)), mode)[0], (a.w, a.h), interpolation=cv2.INTER_AREA) for z in a.az.split(',')]))
    cv2.imwrite(a.out, (np.vstack(rows)[..., ::-1] * 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 90])
