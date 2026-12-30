# The bent elbow. Bones alone pinch its inside and flatten its tip. Weights: a wide change of hands on the outside, a narrow one in the crease, so upper arm and
# forearm keep their mass and meet in a fold. Shape ("bend"): the skin goes round the joint instead of cutting the corner, with the tip of the bone standing out.
from work import S
import sys, numpy as np
import mesh, ras
from scipy.spatial.transform import Rotation as Rot
unit = lambda v: np.asarray(v, float) / np.linalg.norm(v)
sm = lambda t: (lambda k: k * k * (3 - 2 * k))(np.clip(t, 0, 1))
MM = 1 / 1809.0
def share(V, up, el, ha, outer=46 * MM, inner=11 * MM, shift=4 * MM):
    "how much of the forearm's turn each point takes: 0 upper arm, 1 forearm"
    u, f = (unit(el - up), unit(ha - el))
    b, i = (unit(u + f), unit(f - u))
    d = V - el
    s = d @ b
    r = d - s[:, None] * b
    side = r @ i / np.maximum(np.linalg.norm(r, axis=1), 1e-09)
    k = sm((side + 0.35) / 1.0)
    w = outer + (inner - outer) * k
    return (sm((s - shift * (1 - k)) / (2 * w) + 0.5), side, s)
def weights(V, W, IX, side_, up, el, ha):
    "the donor's weights near the elbow give way to these; upper arm and forearm only"
    w, _, s = share(V, up, el, ha)
    r = np.linalg.norm(V - el, axis=1)
    near = 1 - sm((r - 80 * MM) / (45 * MM))
    a, b = (IX['upperarm_' + side_], IX['lowerarm_' + side_])
    t = W[:, a] + W[:, b]
    W = W.copy()
    W[:, a], W[:, b] = (W[:, a] * (1 - near) + t * (1 - w) * near, W[:, b] * (1 - near) + t * w * near)
    return W
def corrective(V, T, W, X, bones, side_, up, el, ha, tip=7 * MM):
    M = np.einsum('nb,bij->nij', W, np.stack([X[n][0] for n in bones]))
    Q = np.einsum('nij,nj->ni', M, V) + W @ np.stack([X[n][1] for n in bones])
    (Ru, tu), (Rf, tf) = (X['upperarm_' + side_], X['lowerarm_' + side_])
    w, inn, s = share(V, up, el, ha)
    r = np.linalg.norm(V - el, axis=1)
    near = 1 - sm((r - 80 * MM) / (45 * MM))
    rv = Rot.from_matrix(Ru.T @ Rf).as_rotvec()
    th = np.linalg.norm(rv)
    h = rv / th
    # each point goes round the joint by its own share
    ball = el + Rot.from_rotvec(rv[None] * w[:, None]).apply(V - el)
    # the tip of the ulna
    out = unit(Rot.from_rotvec(rv * 0.62).apply(-unit(unit(ha - el) - unit(el - up))))
    e = ball - el
    e -= (e @ h)[:, None] * h * 0.35
    near_tip = np.exp(-((1 - e / np.maximum(np.linalg.norm(e, axis=1, keepdims=True), 1e-09) @ out) / 0.16))
    ball += out * (tip * near_tip)[:, None]
    # flesh meets flesh on the plane between them, and swells a little to the sides
    ib = unit(unit(up - el) + Rot.from_rotvec(rv).apply(unit(ha - el)))
    m = unit(np.cross(h, ib))
    m *= np.sign(m @ Rot.from_rotvec(rv).apply(ha - el))
    e = ball - el
    c, k = (e @ ib, e @ m)
    cross_ = np.where(w < 0.5, np.maximum(k, 0), np.minimum(k, 0)) * sm(c / (10 * MM))
    ball -= m * cross_[:, None]
    ball += h * (np.sign(e @ h) * np.abs(cross_) * 0.1)[:, None]
    lin = (1 - w)[:, None] * V + w[:, None] * (el + (V - el) @ Rot.from_rotvec(rv).as_matrix().T)
    G = Q + (ball - lin) * near[:, None] @ Ru.T
    edge = np.clip(near * 1.0, 0, 1) * sm((inn * -1 + 0.55) / 0.5)
    G = mesh.smooth(G, T, 6, edge * 0.8)
    fold = near * sm(1 - np.abs(s) / (30 * MM)) * sm((inn + 0.9) / 0.6)
    G = mesh.smooth(G, T, 3, fold * 0.5)
    d = np.linalg.solve(M, (G - Q)[..., None])[..., 0]
    n = np.linalg.solve(M, ras.normals(G, T).astype(float)[..., None])[..., 0]
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-09)
    return (d, (n - ras.normals(V, T)) * np.clip(near * 6, 0, 1)[:, None], Q, G)
if __name__ == '__main__':
    import motion as M, preview as pv, cv2
    sh = pv.sheets()
    P = M.PARTS['arm_r']
    rows = []
    A = [M.HEAD[n + '_r'] for n in ('upperarm', 'lowerarm', 'hand')]
    W = weights(P['V'], P['W'], M.IX, 'r', *A)
    G_, r = M.wavepose(0.95)
    X = M.transforms(G_)
    d, n, Q, G2 = corrective(P['V'], P['T'], W, X, M.BONES, 'r', *A)
    print('largest correction %.1f mm' % (np.linalg.norm(d, axis=1).max() * 1809))
    c = X['lowerarm_r'][0] @ A[1] + X['lowerarm_r'][1]
    for az in (-85, -40, 0, 30, 150):
        rows.append(np.vstack([pv.render([('arm', q.astype(np.float32), P['T'], P['uv'], 'skin')], sh, ras.Cam(az, 420, 420, 420 / 0.3, tuple(c))) for q in (Q, G2)]))
    cv2.imwrite(S + '/x.jpg', (np.hstack(rows)[..., ::-1] * 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 92])
