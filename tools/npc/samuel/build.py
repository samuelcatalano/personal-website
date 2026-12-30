# Samuel, assembled: skeleton at rest as he stands in the photos, skin weights, the raised-arm shape of the shirt, face shapes, clips. Writes build.npz for write_glb.py
from work import S
import sys, numpy as np
import rig, mesh, ras, nricp, elbow
from scipy.spatial import cKDTree
from scipy import sparse
from scipy.spatial.transform import Rotation as Rot
G = dict(np.load(S + '/game.npz'))
U = dict(np.load(S + '/sheets.npz'))
D = np.load(S + '/parts.npz')
AR = np.load(S + '/arms.npz')
SH = np.load(S + '/shirt.npz')
NK = np.load(S + '/neck.npz')
FM = np.load(S + '/face-morphs.npz')
XA = rig.pose(rig.arms_down())
# ---- skeleton at rest
HEAD = {n: XA[n][0] @ rig.HEAD[n] + XA[n][1] for n in rig.BONES}
TAIL = {n: XA[n][0] @ rig.TAIL[n] + XA[n][1] for n in rig.BONES}
BONES, PAR = ([], [])
for i, n in enumerate(rig.BONES):
    BONES.append(n)
    PAR.append(rig.BONES[rig.PAR[i]] if rig.PAR[i] >= 0 else None)
    if n.startswith(('upperarm_', 'lowerarm_')):
        BONES.append(n.replace('arm_', 'arm_twist_'))
        PAR.append(n)
        k = 0.45 if n.startswith('lower') else 0
        HEAD[BONES[-1]] = HEAD[n] + (TAIL[n] - HEAD[n]) * k
        TAIL[BONES[-1]] = TAIL[n]
NB = len(BONES)
IX = {n: i for i, n in enumerate(BONES)}
LOC = {}
for n in BONES:
    y = TAIL[n] - HEAD[n]
    side = np.array([1.0, 0, 0]) if abs(rig.unit(y)[0]) < 0.8 else np.array([0, 0, 1.0])
    LOC[n] = np.eye(3) if n == 'Root' else rig.frame(y, side)
def wide(W):
    o = np.zeros((len(W), NB))
    [o.__setitem__((slice(None), IX[n]), W[:, i]) for i, n in enumerate(rig.BONES)]
    return o
def four(W, k=4):
    e = ~(W.sum(1) > 0.02)
    W = W.copy()
    W[e] = 0
    W[e, IX['spine_03']] = 1
    i = np.argsort(-W, 1)[:, :k]
    o = np.zeros_like(W)
    np.put_along_axis(o, i, np.take_along_axis(W, i, 1), 1)
    o[o < 0.008] = 0
    return o / o.sum(1, keepdims=True)
spread = mesh.spread
def along(P, a, b):
    d = b - a
    return (P - a) @ d / (d @ d)
sm = lambda t: (lambda k: k * k * (3 - 2 * k))(np.clip(t, 0, 1))
parts = {}
# small openings left by the remeshing: a fan over each
def close(V, T, uv, extra, most=40):
    cu = np.zeros((len(V), 2))
    cu[T.ravel()] = uv.reshape(-1, 2)
    nT, nu, nV, nE = ([T], [uv], [V], [[e] for e in extra])
    n = len(V)
    ed = {(int(a), int(b)) for t in T for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0]))}
    k = 0
    for l in mesh.loops(T):
        if len(l) > most or len(l) < 3:
            continue
        nx = np.roll(l, -1)
        fw = (int(l[0]), int(l[1])) in ed
        f = np.stack([nx, l, np.full(len(l), n)], 1) if fw else np.stack([l, nx, np.full(len(l), n)], 1)
        nT.append(f)
        nu.append(np.tile(cu[l[0]], (len(l), 3, 1)))
        nV.append(V[l].mean(0)[None])
        [q.append(e[l].mean(0)[None]) for q, e in zip(nE, extra)]
        n += 1
        k += 1
    print('openings closed', k)
    return (np.concatenate(nV), np.concatenate(nT), np.concatenate(nu), [np.concatenate(q) for q in nE])
# ---- shirt: smooth borders, turned-in hems, the sleeve follows the arm without its twist
V, T, W, Y, uv = (SH['V'].copy(), SH['T'], SH['W'], SH['out'].copy(), U['shirt_uv'])
V, T, uv, (W, Y) = close(V, T, uv, [W, Y], 30)
SH = dict(SH, V=V, T=T)
loops = [l for l in mesh.loops(T) if len(l) > 25]
V, Y = (mesh.calm(V, T), mesh.calm(Y, T))
# extra rings behind a border: V grows, uv repeats the border's own
def turn_in(V, T, uv, l, dirs, steps, dark=None):
    nv, nt, nu = ([V], [T], [uv])
    cu = np.zeros((len(V), 2))
    cu[T.ravel()] = uv.reshape(-1, 2)
    prev = l
    base = len(V)
    o = V[T].mean(1)
    fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    src = [np.arange(len(V))]
    i2 = np.roll(np.arange(len(l)), -1)
    edges = {(int(a), int(b)) for t in T for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0]))}
    fwd = (int(l[0]), int(l[1])) in edges
    for s in range(1, steps + 1):
        P = V[l] + dirs(s)
        idx = np.arange(base, base + len(l))
        base += len(l)
        a, b, c, d = (prev, prev[i2], idx, idx[i2])
        q = [np.stack([b, a, c], 1), np.stack([b, c, d], 1)] if fwd else [np.stack([a, b, c], 1), np.stack([b, d, c], 1)]
        nt += q
        e = cu[l]
        g = np.where(np.linalg.norm(e[i2] - e, axis=1, keepdims=True) > 0.02, e, e[i2])
        f = [np.stack([g, e, e], 1), np.stack([g, e, g], 1)] if fwd else [np.stack([e, g, e], 1), np.stack([g, g, e], 1)]
        f = [np.broadcast_to(dark, q_.shape) for q_ in f] if dark is not None else f
        nu += f
        nv.append(P)
        src.append(l)
        prev = idx
    return (np.concatenate(nv), np.concatenate(nt), np.concatenate(nu), np.concatenate(src))
W = wide(W)
[W.__setitem__((slice(None), IX['upperarm_twist_' + s]), W[:, IX['upperarm_' + s]]) or W.__setitem__((slice(None), IX['upperarm_' + s]), 0) for s in 'lr']
ex = {'Y': Y}
for l in loops:
    n0 = ras.normals(V, T).astype(float)[l]
    c = V[l].mean(0)
    inw = V[l] - c
    kind = 'hem' if c[1] < 0 else 'collar' if abs(c[0]) < 0.1 else 'sleeve'
    up = np.array([0, 1.0, 0]) if kind == 'hem' else np.array([0, -1.0, 0]) if kind == 'collar' else -rig.unit(rig.AJ['l' if c[0] > 0 else 'r'][1] - rig.AJ['l' if c[0] > 0 else 'r'][0])
    depth = {'hem': 0.01, 'collar': 0.007, 'sleeve': 0.009}[kind]
    dv = lambda s, n0=n0, up=up, depth=depth: -n0 * 0.0016 * (1 if s else 0) + up * depth * (s - 1) / 1.0 + -n0 * 0.0006 * (s - 1)
    n1_ = ras.normals(ex['Y'], T).astype(float)[l]
    upY = up if kind != 'sleeve' else -rig.ARM['l' if c[0] > 0 else 'r']
    Yr = [ex['Y'][l] + (-n1_ * 0.0016 + upY * depth * (s - 1) - n1_ * 0.0006 * (s - 1)) for s in (1, 2, 3)]
    V, T, uv, src = turn_in(V, T, uv, l, dv, 3, np.load(S + '/dark-uv.npy'))
    W = W[src]
    ex['Y'] = np.concatenate([ex['Y']] + Yr)
Y = ex['Y']
hold = np.zeros(len(V))
hold[np.concatenate([l for l in mesh.loops(SH['T']) if len(l) > 25])] = 1
hold[len(SH['V']):] = 1
LB = nricp.lap(len(Y), T)
LB = sparse.diags(1 / np.asarray(LB.diagonal()).ravel()) @ LB
from scipy.sparse.linalg import splu
keep_ = np.where(hold > 0, 10000.0, 1.0)
Y = splu((sparse.diags(keep_) + 9.0 * (LB.T @ LB)).tocsc()).solve(keep_[:, None] * Y)
W = four(W)
OUT = {n: (R.T, -R.T @ t) for n, (R, t) in XA.items()}
OUT |= {n: OUT[PAR[i]] for i, n in enumerate(BONES) if '_twist_' in n}
def lbs(P, W, X):
    M = np.einsum('nb,bij->nij', W, np.stack([X[n][0] for n in BONES]))
    return (np.einsum('nij,nj->ni', M, P) + W @ np.stack([X[n][1] for n in BONES]), M)
# its light, too, is that of the pose in which it is seen: normals of the raised sleeve, taken back through the bones
L, M = lbs(V, W, OUT)
full = np.linalg.solve(M, (Y - L)[..., None])[..., 0]
W = W / W.sum(1, keepdims=True)
right = sm((0.045 - V[:, 0]) / 0.085)
raise_ = full * right[:, None]
print('raised-arm shape: largest correction %.1f cm' % (np.linalg.norm(raise_, axis=1).max() * 180.9))
seen = L + np.einsum('nij,nj->ni', M, raise_)
ns = np.linalg.solve(M, mesh.normals_calm(seen, T)[..., None])[..., 0]
ns /= np.maximum(np.linalg.norm(ns, axis=1, keepdims=True), 1e-09)
n0_ = mesh.normals_calm(V, T)
share = np.clip(np.linalg.norm(raise_, axis=1) / 0.004, 0, 1)[:, None]
parts['shirt'] = dict(V=V, T=T, uv=uv, W=W, morph={'raise': raise_}, turn={'raise': (ns - n0_) * share})
# ---- trousers and shoes, running on under the shirt
V, T, uv, _ = close(G['legs_V'].copy(), G['legs_T'], U['legs_uv'], [])
l = max(mesh.loops(T), key=len)
c = V[l].copy()
for _ in range(10):
    c = c + 0.5 * (0.5 * (np.roll(c, 1, 0) + np.roll(c, -1, 0)) - c)
# where the photographed hands rested, the scan had fingers in the denim
V[l] = c
n0 = ras.normals(V, T).astype(float)[l]
n0[:, 1] = 0
n0 /= np.linalg.norm(n0, axis=1, keepdims=True)
hand_ = np.exp(-(((np.abs(V[:, 0] + 0.004) - 0.137) / 0.02) ** 2 + ((V[:, 1] + 0.062) / 0.038) ** 2) ** 2) * (V[:, 2] > -0.03)
V = mesh.smooth(V, T, 40, hand_ * 0.8)
V, T, uv, src = turn_in(V, T, uv, l, lambda s: np.array([0, 0.013, 0]) * s - n0 * min(0.004 + 0.002 * s, 0.012), 5)
ext = np.arange(len(V)) >= len(G['legs_V'])
SQ, SN = (parts['shirt']['V'][:len(SH['V'])], ras.normals(SH['V'], SH['T']).astype(float))
st = cKDTree(SQ)
# always inside the shirt, also at the small of the back
for _ in range(8):
    dd, j = st.query(V, k=6)
    dep = np.einsum('nki,nki->nk', V[:, None] - SQ[j], SN[j]).max(1)
    push = ext & (dep > -0.007)
    V[push] -= (dep[push] + 0.007)[:, None] * (SN[j[push]].mean(1) * [1, 0, 1])
Dv = D['donorA_V'].astype(float)
Dt = D['donorA_T']
used = np.unique(rig.D['tri'][rig.D['body'][rig.D['tri']].all(1)])
Wd = rig.D['W'][used].astype(float)
pts, nn, f, b = nricp.surface(Dv, Dt, 200000)
k = (pts[:, 1] < 0.12) & (np.abs(pts[:, 0]) < 0.135)
pts, f, b = (pts[k], f[k], b[k])
Wp = (Wd[Dt[f]] * b[:, :, None]).sum(1)
Wp[:, [i for i, n in enumerate(rig.BONES) if n.endswith('_l') or (n.endswith('_r') and n.split('_')[0] in ('hand', 'thumb', 'index', 'middle', 'ring', 'pinky', 'lowerarm', 'upperarm'))]] *= 1
arm = [i for i, n in enumerate(rig.BONES) if n.split('_')[0] in ('hand', 'thumb', 'index', 'middle', 'ring', 'pinky', 'lowerarm', 'upperarm', 'clavicle')]
Wp[:, arm] = 0
ok = Wp.sum(1) > 0.5
pts, Wp = (pts[ok], Wp[ok] / Wp[ok].sum(1, keepdims=True))
sd = V[:, 0] > -0.004
W = np.zeros((len(V), len(rig.BONES)))
for side, q in ((True, pts[:, 0] > -0.004), (False, pts[:, 0] <= -0.004)):
    m = sd == side
    dd, j = cKDTree(pts[q]).query(V[m], k=8)
    w = 1 / (dd + 0.001) ** 2
    W[m] = (Wp[q][j] * w[:, :, None]).sum(1) / w.sum(1, keepdims=True)
W = four(wide(spread(W, T, 14)))
parts['legs'] = dict(V=V, T=T, uv=uv, W=W, morph={})
# ---- arms: the turn of the hand is shared out along the forearm, that of the upper arm fades towards the shoulder
for s in 'lr':
    V, T = (AR[s + '_V'].copy(), AR[s + '_T'])
    W = spread(wide(AR[s + '_W'].astype(float)), T, 2)
    a_, b_ = (HEAD['upperarm_' + s], HEAD['lowerarm_' + s])
    q_ = along(V, a_, b_)
    ax_ = a_ + np.clip(q_, -0.3, 1)[:, None] * (b_ - a_)
    V = ax_ + (V - ax_) * (0.62 + 0.38 * sm((q_ - 0.5) / 0.2))[:, None]
    t = sm(along(V, HEAD['upperarm_' + s], HEAD['lowerarm_' + s]))
    u = W[:, IX['upperarm_' + s]].copy()
    W[:, IX['upperarm_' + s]] = u * t
    W[:, IX['upperarm_twist_' + s]] = u * (1 - t)
    t = sm((along(V, HEAD['lowerarm_' + s], HEAD['hand_' + s]) - 0.15) / 0.8)
    u = W[:, IX['lowerarm_' + s]].copy()
    W[:, IX['lowerarm_' + s]] = u * (1 - t)
    W[:, IX['lowerarm_twist_' + s]] = u * t
    W[:, [IX[n] for n in BONES if n.split('_')[0] in ('spine', 'pelvis', 'neck', 'head')]] = 0
    W = elbow.weights(V, four(W), IX, s, *[HEAD[n + s] for n in ('upperarm_', 'lowerarm_', 'hand_')])
    parts['arm_' + s] = dict(V=V, T=T, uv=U[f'arm_{s}_uv'], W=four(W), morph={})
# ---- neck and head turn together where they meet
def headshare(P):
    return sm((P[:, 1] - 0.322) / 0.04)
V, T, NUV = (G['neck_V'].astype(float), G['neck_T'], U['neck_uv'])
dd, j = cKDTree(Dv).query(V, k=4)
w = 1 / (dd + 0.001) ** 2
W = (Wd[j] * w[:, :, None]).sum(1) / w.sum(1, keepdims=True)
W[:, [i for i, n in enumerate(rig.BONES) if n.split('_')[0] in ('upperarm', 'lowerarm')]] = 0
W = wide(W)
W[W.sum(1) < 0.001, IX['spine_03']] = 1
W /= W.sum(1, keepdims=True)
up = sm((V[:, 1] - 0.3) / 0.03)[:, None]
hs = headshare(V)
two = np.zeros_like(W)
two[:, IX['head']] = hs
two[:, IX['neck_01']] = 1 - hs
W[:, IX['head']] = 0
W /= np.maximum(W.sum(1, keepdims=True), 1e-06)
W = spread(W * (1 - up) + two * up, T, 4)
parts['neck'] = dict(V=V, T=T, uv=NUV, W=four(W), morph={})
V, T = (G['head_V'].astype(float), G['head_T'])
r = np.hypot(V[:, 0], V[:, 2] + 0.022)
hs = np.where((r < 0.052) & (V[:, 1] < 0.365), headshare(V), 1.0)
hs = spread(hs[:, None], T, 6)[:, 0]
W = np.zeros((len(V), NB))
W[:, IX['head']] = hs
W[:, IX['neck_01']] = 1 - hs
parts['head'] = dict(V=V, T=T, uv=U['head_uv'], W=four(W), morph={k: FM[k] for k in ('blink', 'smile', 'brows', 'open')})
# what the light sees of the head: one soft mass of hair, one face (face/normals.npz); at its lower border the skin turns as the neck does
fn = np.load(S + '/face/normals.npz')
dd, j = cKDTree(fn['V']).query(V, k=4)
w = 1 / (dd + 0.0002)
HN_ = (fn['N'][j] * w[..., None]).sum(1)
HN_ /= np.linalg.norm(HN_, axis=1, keepdims=True)
nk_ = parts['neck']
NN_ = ras.normals(nk_['V'], nk_['T']).astype(float)
dd, j = cKDTree(nk_['V']).query(V)
bl = (1 - sm(dd / 0.0045)) * fn['Z'][cKDTree(fn['V']).query(V)[1]][:, 0]
HN_ = HN_ * (1 - bl[:, None]) + NN_[j] * bl[:, None]
HN_ /= np.linalg.norm(HN_, axis=1, keepdims=True)
parts['head']['N'] = HN_
HA = np.load(S + '/face/halo.npz')
W = np.zeros((len(HA['V']), NB))
W[:, IX['head']] = 1
LK = np.load(S + '/face/lock.npz')
W_ = np.zeros((len(LK['V']), NB))
W_[:, IX['head']] = 1
parts['lock'] = dict(V=LK['V'], T=LK['T'], uv=LK['uv'], W=W_, morph={}, N=LK['N'])
parts['hair'] = dict(V=HA['V'], T=HA['T'], uv=HA['uv'], W=W, morph={}, N=HA['N'])
save = lambda: np.save(S + '/build.npy', dict(parts=parts, bones=BONES, parent=PAR, head=HEAD, tail=TAIL, loc=LOC), allow_pickle=True)
save()
# the elbow at its sharpest in the greeting (motion.py needs the skeleton saved above)
import motion
A = parts['arm_r']
A['morph']['bend'], turn_, _, _ = elbow.corrective(A['V'], A['T'], A['W'], motion.transforms(motion.wavepose(0.95)[0]), BONES, 'r', *[HEAD[n + '_r'] for n in ('upperarm', 'lowerarm', 'hand')])
A['turn'] = {'bend': turn_}
save()
print({k: (len(p['V']), len(p['T'])) for k, p in parts.items()}, 'triangles', sum((len(p['T']) for p in parts.values())))
