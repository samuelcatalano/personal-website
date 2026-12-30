# clips for the new skeleton: the approved wave, carried over as turns away from the standing pose. pose(t) -> world turn per bone (from rest) and pelvis shift
from work import S
import sys, numpy as np
from oldclip import world, name
from scipy.spatial.transform import Rotation as Rot
B = np.load(S + '/build.npy', allow_pickle=True).item()
BONES, PAR, HEAD, TAIL, LOC, PARTS = (B['bones'], B['parent'], B['head'], B['tail'], B['loc'], B['parts'])
IX = {n: i for i, n in enumerate(BONES)}
unit = lambda v: v / np.linalg.norm(v)
sm = lambda t: (lambda k: k * k * (3 - 2 * k))(np.clip(t, 0, 1))
REST = world('Wave', 0.0)
FING = ('index', 'middle', 'ring', 'pinky')
UNIT = 1.809
def between(a, b):
    a, b = (unit(a), unit(b))
    v = np.cross(a, b)
    s = np.linalg.norm(v)
    return Rot.identity() if s < 1e-09 else Rot.from_rotvec(v / s * np.arctan2(s, a @ b))
def basis(y, h):
    y = unit(y)
    x = unit(h - y * (h @ y))
    return np.stack([x, y, np.cross(x, y)], 1)
PALM = {}
for s in 'lr':
    # along, across, palm normal
    ac = unit(HEAD['pinky_01_' + s] - HEAD['index_01_' + s])
    al = unit(np.mean([HEAD[f'{f}_01_{s}'] for f in FING], 0) - HEAD['hand_' + s])
    PALM[s] = (al, ac, unit(np.cross(al, ac)))
def dirs(w, s):
    p = lambda n: w[name[n + '_' + s]][1]
    return (unit(p('lowerarm') - p('upperarm')), unit(p('hand') - p('lowerarm')))
def turns(t, clip='Wave'):
    'world rotation of every bone relative to rest'
    w = world(clip, t)
    G = {}
    dl = lambda n: w[name[n]][0] * REST[name[n]][0].inv()
    for i, n in enumerate(BONES):
        if n in name and (not n.split('_')[0] in ('thigh', 'calf', 'foot', 'ball', 'Root', 'pelvis')):
            G[n] = dl(n)
        elif n.split('_')[0] in ('thigh', 'calf', 'foot', 'ball', 'Root', 'pelvis'):
            G[n] = Rot.identity()
    # the elbow is a hinge: upper arm and forearm share its axis, the rest of the turn belongs to the hand
    for s in 'lr':
        u0, f0 = (unit(HEAD['lowerarm_' + s] - HEAD['upperarm_' + s]), unit(HEAD['hand_' + s] - HEAD['lowerarm_' + s]))
        u1, f1 = (G['upperarm_' + s].apply(u0), G['lowerarm_' + s].apply(f0))
        h0, h1 = (unit(np.cross(u0, f0)), unit(np.cross(u1, f1)))
        k = sm((np.degrees(np.arccos(np.clip(u1 @ f1, -1, 1))) - 8) / 22)
        soft = Rot.from_matrix(basis(u1, G['upperarm_' + s].apply(h0)) @ basis(u0, h0).T)
        hard = Rot.from_matrix(basis(u1, h1) @ basis(u0, h0).T)
        d = soft.inv() * hard
        G['upperarm_' + s] = soft * Rot.from_rotvec(d.as_rotvec() * k)
        hh = G['upperarm_' + s].apply(h0)
        G['lowerarm_' + s] = Rot.from_matrix(basis(f1, hh) @ basis(f0, h0).T)
    return G
def curl(G, s, amount, spread=0.0, thumb=0.5):
    # sign found by eye below
    al, ac, no = PALM[s]
    sg = 1 if s == 'l' else -1
    flex = -1 if s == 'l' else 1
    H = G['hand_' + s]
    for q, f in enumerate(FING):
        a = np.radians(np.array([0.8, 1.15, 0.75]) * amount * (1 + 0.16 * q))
        tot = 0.0
        side = Rot.from_rotvec(no * np.radians(spread * (q - 1.4)) * FLEX[s][1])
        for k in range(3):
            tot += a[k]
            G[f'{f}_0{k + 1}_{s}'] = H * side * Rot.from_rotvec(ac * tot * FLEX[s][0])
    ax = unit(np.cross(HEAD['thumb_02_' + s] - HEAD['thumb_01_' + s], no))
    tot = 0
    for k in range(3):
        tot += np.radians(amount * thumb * (0.35, 0.55, 0.5)[k])
        G[f'thumb_0{k + 1}_{s}'] = H * Rot.from_rotvec(ax * tot * FLEX[s][2])
FLEX = {}
# which way the fingers close: towards the side the donor's relaxed fingers already bend to
for s in 'lr':
    al, ac, no = PALM[s]
    tipv = unit(TAIL['middle_03_' + s] - HEAD['middle_03_' + s])
    root = unit(HEAD['middle_02_' + s] - HEAD['middle_01_' + s])
    bend = np.cross(root, tipv) @ ac
    ff = np.sign(bend)
    ip = unit(HEAD['pinky_01_' + s] - HEAD['index_01_' + s])
    spreadsign = np.sign(np.cross(no, al) @ ac)
    th = np.sign(np.cross(unit(np.cross(HEAD['thumb_02_' + s] - HEAD['thumb_01_' + s], no)), HEAD['thumb_02_' + s] - HEAD['thumb_01_' + s]) @ (HEAD['pinky_01_' + s] - HEAD['thumb_01_' + s]))
    FLEX[s] = (ff, spreadsign, th)
def twist_of(R_local, axis):
    q = R_local.as_quat()
    p = axis * (q[:3] @ axis)
    t = np.append(p, q[3])
    return Rot.from_quat(t / max(np.linalg.norm(t), 1e-09)) if np.linalg.norm(t) > 1e-09 else Rot.identity()
def helpers(G):
    for s in 'lr':
        u0 = unit(HEAD['lowerarm_' + s] - HEAD['upperarm_' + s])
        par = G['clavicle_' + s]
        loc = par.inv() * G['upperarm_' + s]
        tw = twist_of(loc, u0)
        G['upperarm_twist_' + s] = G['upperarm_' + s] * tw.inv()
        f0 = unit(HEAD['hand_' + s] - HEAD['lowerarm_' + s])
        loc = G['lowerarm_' + s].inv() * G['hand_' + s]
        tw = twist_of(loc, f0)
        G['lowerarm_twist_' + s] = G['lowerarm_' + s] * Rot.from_rotvec(tw.as_rotvec() * 0.62)
    return G
UP0 = {s: unit(HEAD['lowerarm_' + s] - HEAD['upperarm_' + s]) for s in 'lr'}
import rig
OUTDIR = {s: rig.ARM[s] for s in 'lr'}
def raised(G, s):
    d = G['spine_03'].inv().apply(G['upperarm_' + s].apply(UP0[s]))
    a = np.arccos(np.clip(d @ UP0[s], -1, 1))
    full = np.arccos(np.clip(UP0[s] @ OUTDIR[s], -1, 1))
    return float(np.clip(a / full, 0, 1.0))
def transforms(G, shift=np.zeros(3)):
    X = {}
    for i, n in enumerate(BONES):
        R = G.get(n, Rot.identity()).as_matrix()
        p = PAR[i]
        h = HEAD[n] + shift * (n == 'Root') if p is None else X[p][0] @ HEAD[n] + X[p][1]
        X[n] = (R, h - R @ HEAD[n])
    return X
def deform(part, X, morph={}):
    P = PARTS[part]
    V = P['V'] + sum((w * P['morph'][k] for k, w in morph.items() if k in P['morph'] and w), np.zeros(3))
    M = np.einsum('nb,bij->nij', P['W'], np.stack([X[n][0] for n in BONES]))
    return np.einsum('nij,nj->ni', M, V) + P['W'] @ np.stack([X[n][1] for n in BONES])
def wavepose(t):
    G = turns(t)
    r = raised(G, 'r')
    curl(G, 'l', 13, thumb=-0.6)
    curl(G, 'r', 13 * (1 - sm(r * 1.6)) + 5 * sm(r * 1.6), spread=5 * sm(r * 1.6), thumb=-0.6 * (1 - sm(r * 1.6)) + 0.3 * sm(r * 1.6))
    helpers(G)
    return (G, r)
def picture(G, morph, cam, sheets, names=None):
    import preview as pv
    X = transforms(G)
    L = []
    for n, P in PARTS.items():
        if names and n not in names:
            continue
        L.append((n, deform(n, X, morph).astype(np.float32), P['T'], P['uv'], 'cloth' if n in ('shirt', 'legs') else 'skin'))
    return pv.render(L, sheets, cam)
if __name__ == '__main__':
    import preview as pv, ras, cv2
    sh = pv.sheets()
    print('finger signs', FLEX)
    rows = []
    for az in (0, 55):
        ims = []
        for t in (0, 0.27, 0.4, 0.6, 0.93, 1.2, 3.47):
            G, r = wavepose(t)
            cam = ras.Cam(az, 560, 900, 900 / 0.78, (-0.03, 0.19, 0))
            ims.append(cv2.resize(picture(G, {'raise': sm(r)}, cam, sh), (280, 450), interpolation=cv2.INTER_AREA))
            print('t %.2f raised %.2f' % (t, r), end=' ')
        rows.append(np.hstack(ims))
    cv2.imwrite(S + '/x.jpg', (np.vstack(rows)[..., ::-1] * 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 90])
