# The detailed head made fit to be a face: the neutral scan takes the smile of portrait 12, and the noise of the reconstruction goes, zone by zone (skin a little, beard more, hair down to its locks).
# parts-neutral.npz -> parts.npz (headn_*), face/clean.npz (V, T, N for shading, zones)
from work import S
import sys, numpy as np, cv2
import front as F, ras, mesh
from look import shade
from lm import lm
from scipy.interpolate import RBFInterpolator
from scipy import sparse
D = dict(np.load(S + '/parts-neutral.npz'))
V, T, C = (D['headn_V'].astype(float), D['headn_T'], D['headn_C'].astype(np.float32))
Z = 1400
cam = F.cam(Z)
sm = lambda t: (lambda k: k * k * (3 - 2 * k))(np.clip(t, 0, 1))
UNIT = 1809.0
Q = F.toQ(V)
NQ = F.dirQ(ras.normals(V, T).astype(float))
im, i = shade(Q.astype(np.float32), T, NQ.astype(np.float32), C, cam, 'flat')
geo = lm((im * 255).astype(np.uint8))[:468, :2]
mk = np.load(S + '/face/marks.npz')
A = F.affine(Z)
smile = mk['smile'][:468] @ A[:, :2].T + A[:, 2]
neutral = mk['neutral'][:468] @ A[:, :2].T + A[:, 2]
print('scan marks against the neutral photo: median %.1f px of 1400; smile moves the mouth corners by' % np.median(np.linalg.norm(geo - neutral, axis=1)), (smile[[61, 291]] - geo[[61, 291]]).round(1).tolist())
brow = min(smile[[70, 300], 1])
use = smile[:, 1] > brow - 4
d = smile - geo
c = smile[[33, 263, 152]].mean(0)
a = np.linspace(0, 2 * np.pi, 48, endpoint=False)
ring = c + np.stack([np.cos(a) * 262, np.sin(a) * 275], 1)
top = np.stack([np.linspace(c[0] - 220, c[0] + 220, 16), np.full(16, brow - 60)], 1)
src = np.concatenate([geo[use], ring, top])
dst = np.concatenate([d[use], np.zeros((len(ring) + len(top), 2))])
_, u = np.unique(src.round(1), axis=0, return_index=True)
f = RBFInterpolator(src[u], dst[u], kernel='thin_plate_spline', smoothing=60.0)
xy, z = cam.project(Q)
near = (np.abs(xy[:, 0] - c[0]) < 262) & (np.abs(xy[:, 1] - c[1]) < 275) & (z > np.percentile(z, 40))
inside = 1 - sm((np.hypot((xy[:, 0] - c[0]) / 262, (xy[:, 1] - c[1]) / 275) - 0.82) / 0.18)
mv = np.zeros((len(V), 2))
mv[near] = f(xy[near]) * inside[near][:, None]
mv = mv * sm((z - np.percentile(z, 40)) / 0.06)[:, None]
k = cam.s * cam.dist / (cam.dist - z)
Rf = np.array(F.VS[0]['R'])
Q1 = Q + mv[:, :1] / k[:, None] * Rf[0] - mv[:, 1:] / k[:, None] * Rf[1]
V1 = F.toP(Q1)
print('largest move %.1f mm' % (np.linalg.norm(V1 - V, axis=1).max() * UNIT))
# zones from the colour of the scan
Adj = mesh.adj(len(V), T)
W = sparse.diags(1 / np.maximum(np.asarray(Adj.sum(1)).ravel(), 1)) @ Adj
def soft(x, n):
    for _ in range(n):
        x = 0.5 * x + 0.5 * (W @ x)
    return x
lum = C @ np.float32([0.2126, 0.7152, 0.0722])
skin = sm((C[:, 0] - C[:, 2] - 0.1) / 0.08) * sm((lum - 0.24) / 0.12)
eye = np.zeros(len(V))
for e in ((33, 133), (362, 263)):
    q = smile[list(e)].mean(0)
    w = np.linalg.norm(smile[e[0]] - smile[e[1]])
    eye = np.maximum(eye, (1 - sm((np.hypot((xy[:, 0] + mv[:, 0] - q[0]) / (w * 0.78), (xy[:, 1] + mv[:, 1] - q[1]) / (w * 0.46)) - 0.8) / 0.4)) * (z > np.percentile(z, 60)))
lips = 1 - sm((np.hypot((xy[:, 0] + mv[:, 0] - smile[13, 0]) / 62, (xy[:, 1] + mv[:, 1] - smile[13, 1]) / 17) - 0.8) / 0.4)
lips *= z > np.percentile(z, 60)
fine = np.clip(soft(np.maximum(np.maximum(eye, lips), 0), 6), 0, 1)
skin = np.clip(soft(np.maximum(skin, np.maximum(eye, lips)), 8), 0, 1)
y = V1[:, 1]
face_low = sm((0.408 - y) / 0.012) * sm((V1[:, 2] - 0.0) / 0.012) * sm((0.062 - np.abs(V1[:, 0])) / 0.01)
beard = soft((1 - skin) * face_low, 8)
hair = np.clip(1 - skin - beard, 0, 1)
def taubin(P, n, lam=0.5, mu=-0.525):
    for _ in range(n):
        P = P + lam * (W @ P - P)
        P = P + mu * (W @ P - P)
    return P
L1 = taubin(V1, 6)
L2 = taubin(V1, 26, 0.5, -0.53)
L3 = soft(taubin(V1, 60), 24)
tot = np.maximum(skin + beard + hair, 1e-06)[:, None]
SM = (L1 * (skin * fine)[:, None] + L2 * (skin * (1 - fine))[:, None] + L3 * beard[:, None] + V1 * hair[:, None]) / tot
np.savez(S + '/face/smiling.npz', V=V1, VS=SM, T=T, C=C, skin=skin, beard=beard, hair=hair, fine=fine)
print('zones: skin %.0f%% beard %.0f%% hair %.0f%%' % tuple((100 * q.mean() for q in (skin, beard, hair))))
