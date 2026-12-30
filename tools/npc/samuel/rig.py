# Samuel's skeleton. Rest: T-pose, as the scan of the T-pose photo. Units and axes of the scans (y up, facing +z, his left is +x).
from work import S
import numpy as np
from scipy.spatial.transform import Rotation as Rot
D = np.load(S + '/donor.npz')
BONES = [str(b) for b in D['bones']]
PAR = D['parent']
IX = {n: i for i, n in enumerate(BONES)}
UNIT = 1.809
FLOOR = -0.488
A3 = lambda *v: np.array(v, float)
unit = lambda v: np.asarray(v, float) / np.linalg.norm(v)
# columns x, y, z: y along the bone, x as close to `side` as it can be
def frame(y, side):
    y = unit(y)
    x = unit(side - y * (side @ y))
    return np.stack([x, y, np.cross(x, y)], 1)
ARM = {'l': unit([0.984, -0.01, 0.175]), 'r': unit([-0.984, -0.01, 0.175])}
L1, L2 = (0.157, 0.125)
J = {'Root': A3(0, FLOOR, 0), 'pelvis': A3(-0.003, -0.03, -0.022), 'spine_01': A3(-0.003, 0.022, -0.034), 'spine_02': A3(-0.002, 0.082, -0.045), 'spine_03': A3(-0.001, 0.148, -0.05), 'neck_01': A3(0, 0.312, -0.036), 'head': A3(0, 0.356, -0.02), 'head_end': A3(0, 0.49, -0.012), 'clavicle_l': A3(0.016, 0.3, -0.006), 'clavicle_r': A3(-0.016, 0.3, -0.006), 'upperarm_l': A3(0.115, 0.283, -0.008), 'upperarm_r': A3(-0.115, 0.283, -0.008), 'thigh_l': A3(0.063, -0.035, -0.012), 'calf_l': A3(0.074, -0.235, -0.018), 'foot_l': A3(0.08, -0.43, -0.03), 'ball_l': A3(0.092, -0.47, 0.045), 'toe_l': A3(0.097, -0.47, 0.088), 'thigh_r': A3(-0.069, -0.035, -0.012), 'calf_r': A3(-0.082, -0.235, -0.022), 'foot_r': A3(-0.089, -0.43, -0.03), 'ball_r': A3(-0.1, -0.47, 0.04), 'toe_r': A3(-0.105, -0.47, 0.083)}
for s in 'lr':
    J['lowerarm_' + s] = J['upperarm_' + s] + L1 * ARM[s]
    J['hand_' + s] = J['lowerarm_' + s] + L2 * ARM[s]
CHILD = {'Root': None, 'pelvis': 'spine_01', 'spine_01': 'spine_02', 'spine_02': 'spine_03', 'spine_03': 'neck_01', 'neck_01': 'head', 'head': 'head_end'}
for s in 'lr':
    CHILD |= {'clavicle_' + s: 'upperarm_' + s, 'upperarm_' + s: 'lowerarm_' + s, 'lowerarm_' + s: 'hand_' + s, 'thigh_' + s: 'calf_' + s, 'calf_' + s: 'foot_' + s, 'foot_' + s: 'ball_' + s, 'ball_' + s: 'toe_' + s}
# donor -> him: one rotation, length and girth per bone
HAND = 1.0 / UNIT * 0.97
GIRTH = {'pelvis': 1.15, 'spine_01': 1.15, 'spine_02': 1.12, 'spine_03': 1.05, 'thigh': 1.05, 'calf': 1.05, 'upperarm': 1.15, 'lowerarm': 1.18, 'clavicle': 1.05, 'neck_01': 1.1, 'head': 1.0, 'foot': 1.12, 'ball': 1.12}
dh, dt = (D['head'], D['tail'])
HEAD, TAIL, ROT, MAT = ({}, {}, {}, {})
for i, n in enumerate(BONES):
    base, s = (n[:-2], n[-1]) if n[-2:] in ('_l', '_r') else (n, '')
    sg = 1 if s == 'l' else -1
    a, b = (dh[i], dt[i])
    if n == 'Root':
        HEAD[n], TAIL[n] = (J[n], J[n] + A3(0, 0, 0.02))
        ROT[n] = np.eye(3)
        MAT[n] = (np.eye(3) / UNIT, a, J[n])
        continue
    if base in ('hand',) or base[:-3] in ('thumb', 'index', 'middle', 'ring', 'pinky'):
        h = IX['hand_' + s]
        R = ROT['lowerarm_' + s]
        M = R * HAND
        HEAD[n] = J['hand_' + s] + M @ (a - dh[h])
        TAIL[n] = J['hand_' + s] + M @ (b - dh[h])
        ROT[n] = R
        MAT[n] = (M, dh[h], J['hand_' + s])
        continue
    H, Te = (J[n], J[CHILD[n]])
    c = CHILD[n]
    q = dh[IX[c]] if c in IX else b
    if base in ('upperarm', 'lowerarm'):
        u, f = (dh[IX['lowerarm_' + s]] - dh[IX['upperarm_' + s]], dh[IX['hand_' + s]] - dh[IX['lowerarm_' + s]])
        hinge = np.cross(u, f) * sg
        F0, F1 = (frame(q - a, hinge), frame(Te - H, A3(0, -1, 0)))
    else:
        F0, F1 = (frame(q - a, A3(1, 0, 0)), frame(Te - H, A3(1, 0, 0)))
    R = F1 @ F0.T
    g = GIRTH.get(base, GIRTH.get(n, 1)) / UNIT * 0.97
    M = F1 @ np.diag([g, np.linalg.norm(Te - H) / np.linalg.norm(q - a), g]) @ F0.T
    HEAD[n], TAIL[n], ROT[n], MAT[n] = (H, Te, R, (M, a, H))
def donor(P, W):
    o = np.zeros_like(P, dtype=float)
    for i, n in enumerate(BONES):
        w = W[:, i]
        if w.max() > 0:
            M, a, H = MAT[n]
            o += w[:, None] * ((P - a) @ M.T + H)
    return o / np.maximum(W.sum(1, keepdims=True), 1e-06)
def pose(rot, shift=None):
    "world transforms (R, t) of every bone for local turns given in the character's axes, applied at the bone's head; shift: {bone: offset}"
    out = {}
    for i, n in enumerate(BONES):
        p = BONES[PAR[i]] if PAR[i] >= 0 else None
        Rp, tp = out[p] if p else (np.eye(3), np.zeros(3))
        R = Rp @ rot.get(n, np.eye(3))
        h = Rp @ HEAD[n] + tp + (shift or {}).get(n, np.zeros(3))
        out[n] = (R, h - R @ HEAD[n])
    return out
def skin(P, W, X, inverse=False):
    M = np.zeros((len(P), 3, 3))
    t = np.zeros((len(P), 3))
    for i, n in enumerate(BONES):
        w = W[:, i]
        if w.max() > 0:
            M += w[:, None, None] * X[n][0]
            t += w[:, None] * X[n][1]
    return np.einsum('nij,nj->ni', M, P) + t if not inverse else np.linalg.solve(M, (P - t)[..., None])[..., 0]
turn = lambda axis, deg: Rot.from_rotvec(unit(axis) * np.radians(deg)).as_matrix()
def between(a, b):
    a, b = (unit(a), unit(b))
    v = np.cross(a, b)
    s = np.linalg.norm(v)
    return np.eye(3) if s < 1e-09 else Rot.from_rotvec(v / s * np.arctan2(s, a @ b)).as_matrix()
# arms as in the standing photos
AJ = {'l': (A3(0.1125, 0.27, -0.011), A3(0.163, 0.123, -0.034), A3(0.1805, 0.008, 0.008)), 'r': (A3(-0.1125, 0.27, -0.013), A3(-0.163, 0.123, -0.036), A3(-0.181, 0.008, 0.01))}
def arms_down(twist=(0, 0)):
    rot = {}
    for s in 'lr':
        sg = 1 if s == 'l' else -1
        Sa, Ea, Wa = AJ[s]
        c0 = J['clavicle_' + s]
        Rc = between(J['upperarm_' + s] - c0, Sa - c0)
        Ru = between(ARM[s], Ea - Sa)
        Ru = turn(Ea - Sa, sg * twist[0]) @ Ru
        Rf = between(ARM[s], Wa - Ea)
        Rf = turn(Wa - Ea, sg * twist[1]) @ Rf
        rot['clavicle_' + s] = Rc
        rot['upperarm_' + s] = Rc.T @ Ru
        rot['lowerarm_' + s] = Ru.T @ Rf
    return rot
