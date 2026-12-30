# As calib.py, but the depth of the face comes from the two profiles: heights are known from the front photo, so each profile tells how far forward every mark stands.
exec(open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)), 'calib.py')).read().split('w = np.load')[0])
w = np.load(V3 + 'fit.npz')['w'].astype(float)
keys = list(IDX)
L = tocut([ann['profile_right']['points'][k] for k in keys], '2.png')
Rr = tocut([ann['profile_left']['points'][k] for k in keys], '16.png')
base = np.stack([P3[IDX[k]] if IDX[k] is not None else (P3[263] + P3[33] * [-1, 1, 1]) / 2 for k in keys])
weight = np.array([0.7, 0.7, 1, 1, 0.8, 0.8])
# the front photo saw nearer points larger: undo it
def persp(p):
    return p * np.stack([(D - p[:, 2]) / D, (D - p[:, 2]) / D, np.ones(len(p))], 1)
def cost(v, full=False):
    z = v[:6]
    q = base.copy()
    q[:, 2] = z
    q = persp(q)
    res = []
    for side, obs, c in ((1, L, v[6:10]), (-1, Rr, v[10:14])):
        p = q * [side, 1, 1]
        k = [side * np.pi / 2, 0, c[0], c[1] * 1000, c[2] * 1000, c[3] * 1000]
        pp = np.where(np.arange(6)[:, None] == 0, project(p, k), project(p * [0, 1, 1], k))
        res.append((pp - obs) * weight[:, None])
    r = np.concatenate(res).ravel() / 5
    prior = np.array([(v[1 + 6] - 1.17) * 3, (v[11] - 1.13) * 3, (z[2] - 0.41) * 20])
    return np.concatenate([r, prior])
v0 = np.concatenate([base[:, 2] + 0.3, [0, 1.17, 0.66, 0.62], [0, 1.13, 0.6, 0.6]])
r = least_squares(cost, v0, loss='soft_l1')
v = r.x
print('depth of eye, nasion, nose tip, subnasale, upper lip, lower lip:', v[:6].round(3))
print('left profile roll %.1f px/unit %.0f centre %.0f %.0f' % (np.degrees(v[6]), v[7] * 1000, v[8] * 1000, v[9] * 1000), '| right profile roll %.1f px/unit %.0f centre %.0f %.0f' % (np.degrees(v[10]), v[11] * 1000, v[12] * 1000, v[13] * 1000), '| rms %.1f px' % (np.sqrt((cost(v)[:24] ** 2).mean()) * 5))
A = np.stack([base[:, 2], base[:, 1], np.ones(6)], 1)
k = np.linalg.lstsq(A * weight[:, None], v[:6] * weight, rcond=None)[0]
print('depth = %.2f * earlier depth + %.2f * height + %.3f' % tuple(k), 'left over', (A @ k - v[:6]).round(3))
F = P3.copy()
F[:, 2] = P3 @ [0, k[1], k[0]] + k[2]
F = persp(F)
np.save(S + '/face3d.npy', F)
out = {'11h.png': dict(az=0, el=0, roll=0, s=U, cx=839, cy=731)}
for n, a in (('9', 0.5), ('8', -0.5)):
    c, e = solve(F, lmp[n][:468, :2], a, w)
    out[n + '.png'] = dict(az=c[0], el=c[1], roll=c[2], s=c[3], cx=c[4], cy=c[5])
    print(n, 'azimuth %.1f elevation %.1f roll %.1f' % tuple(np.degrees(c[:3])), 'px/unit %.0f centre %.0f %.0f' % tuple(c[3:]), 'error %.1f px' % e)
c, e = solve(F, lmp['17'][:468, :2], 0, w * (F[:, 1] > -0.09))
out['17.png'] = dict(az=c[0], el=c[1], roll=c[2], s=c[3], cx=c[4], cy=c[5])
print('17 smile: azimuth %.1f elevation %.1f roll %.1f' % tuple(np.degrees(c[:3])), 'px/unit %.0f' % c[3], 'error %.1f' % e)
out['2.png'] = dict(az=np.pi / 2, el=0, roll=v[6], s=v[7] * 1000, cx=v[8] * 1000, cy=v[9] * 1000)
out['16.png'] = dict(az=-np.pi / 2, el=0, roll=v[10], s=v[11] * 1000, cx=v[12] * 1000, cy=v[13] * 1000)
json.dump(out, open(S + '/cams.json', 'w'), indent=1)
