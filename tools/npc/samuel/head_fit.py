# Bends the reconstructed head, smoothly, until its face marks and outlines stand where the photos have them. heada-hi.npz -> head-fit.npz
from work import S
import sys, json, math, numpy as np, cv2
import ras
from look import shade
from lm import lm
from overlay import VCam
from scipy.spatial import cKDTree
from scipy import sparse
from scipy.sparse.linalg import splu
# face marks measured on the photos
d = np.load(S + '/heada-out.npz')
V, T, C = (d['V'].astype(float), d['T'], d['C'])
N = d['N']
vs = json.load(open(S + '/hv-a/views.json'))
cam = json.load(open(S + '/cams_12.json'))
t = (cam['2.png']['roll'] - cam['16.png']['roll']) / 2
TT = np.array([[1, 0, 0], [0, math.cos(t), math.sin(t)], [0, -math.sin(t), math.cos(t)]])
O = np.array([-0.008, 0.015, 0.03])
G = np.load(S + '/face3d_12.npy') @ TT.T - O
rng = np.random.default_rng(3)
n = 5200
nose = G[1]
pr = 1 + 4 * (np.linalg.norm(V - (G[168] + G[13]) / 2, axis=1) < 0.27)
NI = rng.choice(len(V), n, replace=False, p=pr / pr.sum())
nodes = V[NI]
dk, k = cKDTree(nodes).query(nodes, k=9)
W = sparse.coo_matrix((np.exp(-(dk[:, 1:] / 0.03) ** 2).ravel() + 0.0001, (np.repeat(np.arange(n), 8), k[:, 1:].ravel())), (n, n)).tocsr()
W = W.maximum(W.T)
L = sparse.diags(np.asarray(W.sum(1)).ravel()) - W
L2 = L.T @ L
L2 = L2 / L2.diagonal().mean()
dv, kv = cKDTree(nodes).query(V, k=6)
wv = np.exp(-(dv / (dv[:, 3:4] + 1e-06)) ** 2)
wv /= wv.sum(1, keepdims=True)
D = np.zeros((n, 3))
photo = {}
for i, v in enumerate(vs):
    im = cv2.imread(f'{S}/hv-a/view{i + 1}.png', -1)
    a = im[..., 3]
    photo[i] = cv2.resize(a, (1024, 1024), interpolation=cv2.INTER_AREA) > 128
# eyes, brows, nose, lips and inner cheeks: the rest lies under hair and beard
X = V.copy()
import os
fw = np.load(S + '/face-model/fit.npz')['w']
use = fw >= 0.65
LP = {}
for a in (0, 1, 5):
    im = cv2.imread(f'{S}/hv-a/view{a + 1}.png', -1)
    al = im[..., 3:] / 255
    LP[a] = lm(cv2.resize((im[..., :3] * al + 200 * (1 - al)).astype(np.uint8)[..., ::-1], (1100, 1100), interpolation=cv2.INTER_AREA))[:468, :2]
for it in range(9):
    P0, P1, w, dirs = ([], [], [], [])
    Nx = ras.normals(X, T)
    off = []
    # face marks, only across the picture: how deep they lie is for the other views to say
    for a in (0, 1, 5):
        c = VCam(vs[a], 1100)
        im, i = shade(X.astype(np.float32), T, Nx, C, c, 'flat')
        q = lm((im * 255).astype(np.uint8))
        if q is None:
            continue
        zb, ii, bb = c.render(X.astype(np.float32), T)
        pos = ras.lerp(X.astype(np.float32), T, ii, bb)
        u = np.clip(q[:468, :2].astype(int), 0, 1099)
        g = (ii[u[:, 1], u[:, 0]] >= 0) & use
        src = pos[u[:, 1], u[:, 0]]
        e = LP[a] - q[:468, :2]
        side = np.array([np.sign(src[k] @ c.r) for k in range(468)])
        near = (np.abs(e).max(1) < 90) & g
        disp = (e[:, 0:1] * c.r - e[:, 1:2] * c.u) / c.s
        P0.append(src[near])
        P1.append((src + disp)[near])
        w.append(np.full(near.sum(), 1.0 if a == 0 else 0.6))
        off.append(np.median(np.linalg.norm(disp[near], axis=1)))
    print(it, 'face marks off by', ' '.join(('%.4f' % o for o in off)), end=' | outlines ')
    NM = sum((len(x) for x in P0))
    # outlines
    for a in (0, 1, 2, 4, 5):
        cc = VCam(vs[a], 1024)
        xy, z = cc.project(X)
        zb, ii, bb = cc.render(X.astype(np.float32), T)
        m = (ii >= 0).astype(np.uint8)
        cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        cs = max(cs, key=len)[::6, 0, :]
        tgt = photo[a].astype(np.uint8)
        tc, _ = cv2.findContours(tgt, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        tc = max(tc, key=len)[:, 0, :].astype(float)
        tr = cKDTree(tc)
        sd = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 6)
        gy, gx = np.gradient(sd)
        dd, j = tr.query(cs)
        mv = tc[j] - cs
        col = np.sqrt(gx[cs[:, 1], cs[:, 0]] ** 2 + gy[cs[:, 1], cs[:, 0]] ** 2) + 1e-06
        nn = -np.stack([gx[cs[:, 1], cs[:, 0]], gy[cs[:, 1], cs[:, 0]]], 1) / col[:, None]
        amt = (mv * nn).sum(1)
        pos = ras.lerp(X.astype(np.float32), T, ii, bb)
        inn = np.clip((cs - nn * 2.5).round().astype(int), 0, 1023)
        p = pos[inn[:, 1], inn[:, 0]]
        h = ii[inn[:, 1], inn[:, 0]] >= 0
        ok = h & (dd < 70) & (p[:, 1] > -0.27)
        disp = (nn[:, 0:1] * amt[:, None] * cc.r - nn[:, 1:2] * amt[:, None] * cc.u) / cc.s
        P0.append(p[ok])
        P1.append(p[ok] + disp[ok])
        w.append(np.full(ok.sum(), 0.35))
        print('%.0f px' % np.median(np.abs(amt[ok])), end=' ')
    # marks and outlines weigh the same
    print()
    nm = NM
    P0, P1, w = (np.concatenate(P0), np.concatenate(P1), np.concatenate(w))
    w[:nm] *= 3 * (len(P0) - nm) / nm / 3
    # first the whole head: size and proportions
    if it < 3:
        H = np.concatenate([P0, np.ones((len(P0), 1))], 1)
        r = np.ones(len(P0))
        for _ in range(8):
            ww = w * r
            Aff = np.zeros((4, 3))
            for k_ in range(3):
                x_, y_ = (P0[:, k_], P1[:, k_])
                mx, my = ((ww * x_).sum() / ww.sum(), (ww * y_).sum() / ww.sum())
                sc = (ww * (x_ - mx) * (y_ - my)).sum() / (ww * (x_ - mx) ** 2).sum()
                Aff[k_, k_] = sc
                Aff[3, k_] = my - sc * mx
            res = np.linalg.norm(H @ Aff - P1, axis=1)
            r = 1 / (1 + (res / 0.02) ** 2)
        print('   size', Aff.diagonal().round(3), 'shift', Aff[3].round(3))
        X = np.concatenate([X, np.ones((len(X), 1))], 1) @ Aff
        nodes = X[NI].copy()
        D[:] = 0
        V = X.copy()
        continue
    cur = nodes + D
    dq, kq = cKDTree(cur).query(P0, k=6)
    wq = np.exp(-(dq / (dq[:, 3:4] + 1e-06)) ** 2)
    wq /= wq.sum(1, keepdims=True)
    B = sparse.coo_matrix((wq.ravel(), (np.repeat(np.arange(len(P0)), 6), kq.ravel())), (len(P0), n)).tocsr()
    lam = {3: 4000, 4: 1200, 5: 400, 6: 150, 7: 60, 8: 25}[it]
    res = np.linalg.norm(P1 - P0, axis=1)
    w = w / (1 + (res / 0.03) ** 2)
    neck = np.clip((-0.24 - nodes[:, 1]) / 0.06, 0, 1) * 30 + 0.0001
    step = splu((B.T @ sparse.diags(w) @ B + lam * L2 + sparse.diags(neck)).tocsc()).solve(B.T @ (w[:, None] * (P1 - P0)) - neck[:, None] * D)
    D += step
    X = V + (D[kv] * wv[:, :, None]).sum(1)
Nx = ras.normals(X, T)
np.savez(S + '/head-fit.npz', V=X.astype(np.float32), T=T, C=C, N=Nx, marks=G)
print('moved by up to %.3f, median %.4f' % (np.linalg.norm(X - V, axis=1).max(), np.median(np.linalg.norm(X - V, axis=1))))
