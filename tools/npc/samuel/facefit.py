# The donor's facial movements carried over to his face. Same 468 face marks on both, a smooth warp between them. face-morphs.npz: blink, smile, brows, open, pucker for the light head
from work import S
import sys, numpy as np
import ras, rig, mesh
from lm import lm
from look import shade
from scipy.interpolate import RBFInterpolator
from scipy.spatial import cKDTree
# head: one matrix
D = np.load(S + '/parts.npz')
B = rig.D['body']
TT = rig.D['tri']
m = B[TT].all(1)
used = np.unique(TT[m])
inv = np.full(len(B), -1)
inv[used] = np.arange(len(used))
T = inv[TT[m]]
Wd = rig.D['W'][used]
X = rig.pose(rig.arms_down())
P = rig.skin(rig.donor(rig.D['V'][used], Wd), Wd, X)
U = rig.D['units'][:, used]
names = [str(n) for n in rig.D['unit_names']]
Mh = rig.MAT['head'][0]
def marks(V, T, C, box, az=0, el=0):
    N = ras.normals(V, T)
    cam = ras.Cam(az, 1000, 1000, 1000 / box[2], (box[0], box[1], 0), el=el)
    im, i = shade(V.astype(np.float32), T, N, C, cam, 'tex')
    q = lm((im * 255).astype(np.uint8))
    zb, ii, bb = cam.render(V.astype(np.float32), T)
    pos = ras.lerp(V.astype(np.float32), T, ii, bb)
    u = np.clip(q[:, :2].astype(int), 0, 999)
    return (pos[u[:, 1], u[:, 0]], ii[u[:, 1], u[:, 0]] >= 0, q)
f = np.unique(T[(P[T][:, :, 1] > 0.33).all(1)])
skin = np.tile(np.float32([0.8, 0.62, 0.52]), (len(P), 1))
top = P[P[:, 1] > 0.33]
a, oka, qa = marks(P, T, skin, (0, (top[:, 1].max() + 0.345) / 2, 0.19))
HV, HT, HC = (D['headn_V'].astype(float), D['headn_T'], D['headn_C'].astype(np.float32))
b, okb, qb = marks(HV, HT, HC, (0, 0.405, 0.2))
w = np.load(S + '/face-model/fit.npz')['w']
use = oka[:468] & okb[:468] & (w >= 0.3)
off = b[:468][use] - a[:468][use]
print('marks used', use.sum(), 'shift', np.median(off, 0).round(3))
A_, B_ = (a[:468][use], b[:468][use])
_, u1 = np.unique(np.round(A_, 5), axis=0, return_index=True)
warp = RBFInterpolator(A_[u1], B_[u1], kernel='thin_plate_spline', smoothing=2e-06)
face = np.where((P[:, 1] > 0.345) & (P[:, 2] > a[:468, 2].min() - 0.03) & (np.linalg.norm(P - np.median(a[:468], 0), axis=1) < 0.075))[0]
W0 = warp(P[face])
print('donor face on his: distance median %.4f' % np.median(cKDTree(HV).query(W0)[0]))
mix = {'blink': {'eye-left-closure': 1, 'eye-right-closure': 1}, 'smile': {'mouth-corner-puller': 1.55, 'mouth-elevation': 0.3, 'mouth-retraction': 0.25, 'eye-left-slit': 0.25, 'eye-right-slit': 0.25}, 'brows': {'eyebrows-left-up': 0.8, 'eyebrows-right-up': 0.8, 'eyebrows-left-inner-up': 0.3, 'eyebrows-right-inner-up': 0.3}, 'open': {'mouth-open': 0.55, 'mouth-part-later': 0.6}}
G = np.load(S + '/game.npz')
V = G['head_V'].astype(float)
dist, j = cKDTree(W0).query(V, k=8)
wt = 1 / (dist + 0.0015) ** 2
wt /= wt.sum(1, keepdims=True)
near = np.clip(1.4 - dist[:, 0] / 0.012, 0, 1) * (V[:, 2] > 0.0)
out = {}
print([n for n in names if n not in sum([list(v) for v in mix.values()], [])][:20])
for k, parts in mix.items():
    d = sum((c * U[names.index(n)] for n, c in parts.items()))[face] @ Mh.T
    mv = warp(P[face] + d) - W0
    x = (mv[j] * wt[:, :, None]).sum(1) * near[:, None]
    x[np.linalg.norm(x, axis=1) < 3e-05] = 0
    out[k] = x
    print(k, 'moves', (np.linalg.norm(x, axis=1) > 0).sum(), 'points, up to %.1f mm' % (np.linalg.norm(x, axis=1).max() * 1809))
# closing the eyes: the upper lid slides down over the eye along the surface that is already there
cam = ras.Cam(0, 2400, 2400, 2400 / 0.16, (0, 0.405, 0))
zb, ii, bb = cam.render(HV.astype(np.float32), HT)
depth = ras.lerp(HV.astype(np.float32), HT, ii, bb)[..., 2]
import cv2
depth = np.where(ii >= 0, depth, 0).astype(np.float32)
smoothd = cv2.GaussianBlur(depth, (0, 0), 5)
at = lambda x, y: cv2.remap(smoothd, (x * cam.s + 1200 - 0.5).astype(np.float32)[None], (1200 - (y - 0.405) * cam.s - 0.5).astype(np.float32)[None], cv2.INTER_LINEAR)[0]
move = np.zeros_like(V)
UP = {'r': [33, 246, 161, 160, 159, 158, 157, 173, 133], 'l': [263, 466, 388, 387, 386, 385, 384, 398, 362]}
LO = {'r': [33, 7, 163, 144, 145, 153, 154, 155, 133], 'l': [263, 249, 390, 373, 374, 380, 381, 382, 362]}
for s_ in 'rl':
    u_, l_ = (b[UP[s_]], b[LO[s_]])
    ou, ol = (np.argsort(u_[:, 0]), np.argsort(l_[:, 0]))
    x = V[:, 0]
    x0, x1 = (min(u_[:, 0].min(), l_[:, 0].min()), max(u_[:, 0].max(), l_[:, 0].max()))
    yu, yl = (np.interp(x, u_[ou, 0], u_[ou, 1]) + 0.0006, np.interp(x, l_[ol, 0], l_[ol, 1]) - 0.0002)
    h = np.maximum(yu - yl, 0)
    edge = np.clip((x - x0 + 0.0025) / 0.004, 0, 1) * np.clip((x1 + 0.0025 - x) / 0.004, 0, 1)
    H_ = 0.0085
    y = V[:, 1]
    r_ = (V[:, 2] > np.median(u_[:, 2]) - 0.02) & (edge > 0)
    inside = r_ & (y > yl) & (y <= yu)
    above = r_ & (y > yu) & (y < yu + H_)
    ny = y.copy()
    ny[inside] = (yl + (y - yl) * 0.05)[inside]
    k = (y - yu) / H_
    ny[above] = (yl + 0.05 * h + k * (H_ + 0.95 * h))[above]
    ny = y + (ny - y) * edge
    ch = inside | above
    dz = at(x, ny) - at(x, y)
    move[ch, 1] += (ny - y)[ch]
    move[ch, 2] += np.clip(dz, -0.004, 0.004)[ch] + 0.0004 * (np.abs(ny - y) / np.maximum(h.max(), 1e-06))[ch]
    print('eye', s_, 'opening %.1f mm' % (h.max() * 1809), 'points', ch.sum())
out['blink'] = move
np.savez(S + '/face-morphs.npz', **out)
