# relief of the detailed head, written for the light mesh in the way three.js reads normal maps. head-normal.npz
from work import S
import sys, numpy as np, cv2
import skinmap as K, ras
D = np.load(S + '/parts.npz')
P, T = (D['headn_V'].astype(float), D['headn_T'])
g = np.load(S + '/game.npz')
LV, LT = (g['head_V'], g['head_T'])
h = np.load(S + '/head-tex.npz')
i, b = (h['id'], h['bary'])
Hn = ras.lerp(ras.normals(P, T), T, i, b)
m = i >= 0
def tangent_space(uvpx, LV, LT, LN, li, lb, target, H=2048, wrap=None):
    "target: object-space normals per texel. Same frame as three.js' getTangentFrame: from positions and uv of the face, v upwards"
    p = LV[LT]
    q0, q1 = (p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
    U = uvpx / H * [1, -1]
    s0, s1 = (U[:, 1] - U[:, 0], U[:, 2] - U[:, 0])
    k = li >= 0
    f = li[k]
    N = (LN[LT[f]] * lb[k][:, :, None]).sum(1)
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-09)
    det = s0[:, 0] * s1[:, 1] - s1[:, 0] * s0[:, 1]
    det = np.where(np.abs(det) < 1e-14, 1e-14, det)
    T_ = (q0 * s1[:, 1:2] - q1 * s0[:, 1:2]) / det[:, None]
    B_ = (q1 * s0[:, 0:1] - q0 * s1[:, 0:1]) / det[:, None]
    t = T_[f] - N * (T_[f] * N).sum(1)[:, None]
    bb = B_[f] - N * (B_[f] * N).sum(1)[:, None]
    sc = np.maximum(np.linalg.norm(t, axis=1), np.linalg.norm(bb, axis=1))[:, None] + 1e-12
    t, bb = (t / sc, bb / sc)
    M = np.stack([t, bb, N], 2)
    n = target[k]
    n = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-09)
    x = np.linalg.solve(np.einsum('nij,nik->njk', M, M) + 0.0001 * np.eye(3), np.einsum('nij,ni->nj', M, n)[..., None])[..., 0]
    x[:, 2] = np.maximum(x[:, 2], 0.12)
    x /= np.linalg.norm(x, axis=1, keepdims=True)
    o = np.zeros(li.shape + (3,), np.float32)
    o[..., 2] = 1
    o[k] = x
    return (o, k)
if __name__ == '__main__':
    uv, top = K.tri_uv(LV, LT)
    LN = ras.normals(LV, LT).astype(float)
    li, lb = K.draw_wrapped(uv, np.linalg.norm(LV - K.CEN, axis=1)[LT])
    o, k = tangent_space(uv, LV, LT, LN, li, lb, Hn)
    o[~m] = [0, 0, 1]
    o = cv2.GaussianBlur(o, (0, 0), 0.8)
    o /= np.linalg.norm(o, axis=2, keepdims=True)
    np.savez_compressed(S + '/head-normal.npz', n=(o * 127.5 + 127.5).round().astype(np.uint8), k=k & m)
    print('relief texels', (k & m).sum(), 'mean tilt %.0f deg' % np.degrees(np.arccos(np.clip(o[k & m][:, 2], -1, 1))).mean())
