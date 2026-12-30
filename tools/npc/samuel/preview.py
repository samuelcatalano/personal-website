# the light character with its sheets, lit softly: python preview.py out.jpg az,az box w h names [clay]
from work import S
import sys, numpy as np, cv2
import ras
def load(names, G=None):
    g = np.load(S + '/game.npz') if G is None else G
    u = np.load(S + '/sheets.npz', allow_pickle=True)
    return [(n, g[n + '_V'].astype(np.float32), g[n + '_T'], u[n + '_uv'], 'cloth' if n in ('shirt', 'legs') else 'skin') for n in names]
def render(parts, sheets, cam, clay=False, exposure=1.0, relief=1.0, sun=(-0.45, 0.75, 0.6), env=0.42):
    W, H = (cam.W, cam.H)
    zb = np.full((H, W), -np.inf, np.float32)
    out = np.full((H, W, 3), 0.55, np.float32)
    L = [(np.array(sun), 1.5), (np.array([0.8, 0.25, 0.45]), 0.35)]
    for n, V, T, uv, sh in parts:
        LN = ras.normals(V, T)
        z, i, b = cam.render(V, T)
        m = (i >= 0) & (z > zb)
        f = i[m]
        bb = b[m]
        if not len(f):
            continue
        N = (LN[T[f]] * bb[:, :, None]).sum(1)
        N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-09)
        t = (uv[f] * bb[:, :, None]).sum(1)
        alb, nm = sheets[sh]
        hh = alb.shape[0]
        px = t[:, 0] % 1 * hh - 0.5
        py = (1 - t[:, 1]) * hh - 0.5
        def samp(a):
            return np.concatenate([cv2.remap(a, px[None, o:o + 32000].astype(np.float32), py[None, o:o + 32000].astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)[0] for o in range(0, len(px), 32000)])
        col = np.full((len(f), 3), 0.4, np.float32) if clay else (samp(alb).astype(np.float32) / 255) ** 2.2
        if relief:
            ns = samp(nm).astype(np.float32) / 127.5 - 1
            p = V[T]
            q0, q1 = (p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
            s0, s1 = (uv[:, 1] - uv[:, 0], uv[:, 2] - uv[:, 0])
            det = s0[:, 0] * s1[:, 1] - s1[:, 0] * s0[:, 1]
            det = np.where(np.abs(det) < 1e-14, 1e-14, det)
            A = (q0 * s1[:, 1:2] - q1 * s0[:, 1:2]) / det[:, None]
            B = (q1 * s0[:, 0:1] - q0 * s1[:, 0:1]) / det[:, None]
            a = A[f] - N * (A[f] * N).sum(1)[:, None]
            c = B[f] - N * (B[f] * N).sum(1)[:, None]
            sc = np.maximum(np.linalg.norm(a, axis=1), np.linalg.norm(c, axis=1))[:, None] + 1e-12
            Nn = a / sc * ns[:, :1] * relief + c / sc * ns[:, 1:2] * relief + N * ns[:, 2:]
            N = Nn / np.maximum(np.linalg.norm(Nn, axis=1, keepdims=True), 1e-09)
        s = env * (0.65 + 0.35 * N[:, 1])
        for d, k in L:
            d = d / np.linalg.norm(d)
            s = s + k * np.clip(N @ (d[0] * cam.r + d[1] * cam.u + d[2] * cam.f), 0, None) / np.pi * 1.6
        out[m] = col * s[:, None] * exposure
        zb[m] = z[m]
    return np.clip(out, 0, 1) ** (1 / 2.2)
def sheets():
    r = {}
    for k in ('skin', 'cloth'):
        try:
            r[k] = (cv2.imread(f'{S}/{k}-colour.png')[..., ::-1].copy(), cv2.imread(f'{S}/{k}-normal.png')[..., ::-1].copy())
        except Exception:
            pass
    return r
if __name__ == '__main__':
    out, az, box, w, h, names = (sys.argv[1], [float(a) for a in sys.argv[2].split(',')], [float(b) for b in sys.argv[3].split(',')], int(sys.argv[4]), int(sys.argv[5]), sys.argv[6].split(','))
    p = load(names)
    sh = sheets()
    ims = []
    for a in az:
        cam = ras.Cam(a, w * 2, h * 2, h * 2 / (box[3] - box[2]), ((box[0] + box[1]) / 2, (box[2] + box[3]) / 2, 0))
        ims.append(cv2.resize(render(p, sh, cam, 'clay' in sys.argv), (w, h), interpolation=cv2.INTER_AREA))
    cv2.imwrite(out, (np.hstack(ims)[..., ::-1] * 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 91])
