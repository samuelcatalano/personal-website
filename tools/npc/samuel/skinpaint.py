# the skin sheet put together: head from the photos, neck from the photos, arms and hands in his own tone with the photographed hand. skin-colour.png, skin-normal.png, sheets.npz
from work import S
import sys, json, glob, numpy as np, cv2
from PIL import Image
from scipy import ndimage
from scipy.spatial import cKDTree
import skinmap as K, ras, mesh, rig, nricp
from overlay import VCam
from rbhands import R as RB
G = np.load(S + '/game.npz')
A = np.load(S + '/arms.npz')
H = 2048
rng = np.random.default_rng(4)
blur = lambda a, s: cv2.GaussianBlur(a, (0, 0), s)
head = np.load(S + '/head-colour.npz')
col = head['rgb'].astype(np.float32) / 255
mask = head['mask'].copy()
nrm = np.full((H, H, 3), 128.0, np.float32)
nrm[..., 2] = 255
uvs = {}
uv, _ = K.tri_uv(G['head_V'], G['head_T'])
uvs['head'] = uv
# the underside of the beard: no photo looks up at it, so it takes the beard's own dark tone, broken up like hair
_D = np.load(S + '/parts.npz')
_h = np.load(S + '/head-tex.npz')
_P, _T = (_D['headn_V'].astype(np.float32), _D['headn_T'])
_X, _N = (ras.lerp(_P, _T, _h['id'], _h['bary']), ras.lerp(ras.normals(_P, _T).astype(np.float32), _T, _h['id'], _h['bary']))
_k = lambda q: (lambda k: k * k * (3 - 2 * k))(np.clip(q, 0, 1))
und = blur((_k((0.366 - _X[..., 1]) / 0.008) * _k((0.1 - _N[..., 1]) / 0.3) * (_X[..., 2] > -0.012) * (_h['id'] >= 0)).astype(np.float32), 2.5)
hair_ = sum((blur(rng.normal(0, 1, (H, H)).astype(np.float32), q) * q * w for q, w in ((0.8, 0.9), (2.2, 0.9), (6, 0.5))))
dark = np.float32([43, 31, 25]) / 255 * np.clip(1 + 0.3 * hair_, 0.45, 1.9)[..., None]
lit = np.clip((col @ np.float32([0.2126, 0.7152, 0.0722]) - 0.13) / 0.08, 0, 1)
und = und * (0.35 + 0.65 * blur(lit.astype(np.float32), 1.0))
und = und * (1 - np.clip(head['front'].astype(np.float32) / 255 * 1.4, 0, 1))
col = col * (1 - und[..., None]) + dark * und[..., None]
# his skin: middle tone of the neck and the forearm in the photos
hb = np.load(S + '/head-body.npz')
s, R, t = (float(hb['s']), hb['R'], hb['t'])
NV, NT = (G['neck_V'].astype(float), G['neck_T'])
nuv = K.neck_uv(NV, NT)
uvs['neck'] = nuv
i, b = K.draw(nuv, np.zeros((len(NT), 3)))
m = i >= 0
X = ras.lerp(NV.astype(np.float32), NT, i, b)[m]
N = ras.lerp(ras.normals(NV, NT), NT, i, b)[m]
Q = (X - t) @ R / s
NQ = N @ R
NQ /= np.linalg.norm(NQ, axis=1, keepdims=True)
vs = json.load(open(S + '/hv-a/views.json'))
num, den = (np.zeros((len(X), 3)), np.zeros(len(X)))
samp = lambda a, x, y, q=cv2.INTER_LINEAR: np.concatenate([cv2.remap(a, np.float32(x)[None, o:o + 32000], np.float32(y)[None, o:o + 32000], q, borderMode=cv2.BORDER_REPLICATE)[0] for o in range(0, len(x), 32000)])
for k, v in enumerate(vs):
    if v['name'] == '13.png':
        continue
    im = cv2.imread(f'{S}/hv-a/view{k + 1}.png', -1).astype(np.float32) / 255
    cam = VCam(v, 2048)
    xy, z = cam.project(Q)
    rgb = cv2.blur(im[..., 2::-1].copy(), (3, 3))
    c = samp(rgb, xy[:, 0] - 0.5, xy[:, 1] - 0.5)
    a = samp(blur(cv2.erode((im[..., 3] > 0.97).astype(np.float32), np.ones((15, 15))), 4), xy[:, 0] - 0.5, xy[:, 1] - 0.5)
    lum = c @ np.float32([0.2126, 0.7152, 0.0722])
    ok = np.clip((lum - 0.36) / 0.08, 0, 1) * (c[:, 0] - c[:, 2] > 0.1)
    w = np.clip(NQ @ cam.f - 0.25, 0, 1) ** 3 * a * ok
    num += w[:, None] * c
    den += w
den *= np.clip((N[:, 2] + 0.25) / 0.3, 0, 1)
num *= np.clip((N[:, 2] + 0.25) / 0.3, 0, 1)[:, None]
good = den > 0.02
tone_neck = np.median(num[good] / den[good, None], 0)
print('neck tone', (tone_neck * 255).round())
fm = cv2.imread(S + '/photos/4.webp', -1)[..., 2::-1].astype(np.float32) / 255
patch = np.concatenate([fm[600:740, 222:290].reshape(-1, 3), fm[600:740, 735:800].reshape(-1, 3)])
tone = 0.35 * np.median(patch, 0) + 0.65 * tone_neck
print('forearm tone', (tone * 255).round())
full = lambda a, mm: (lambda o: (o.__setitem__(mm, a), o)[1])(np.zeros((H, H) + a.shape[1:], np.float32))
cn = full(np.where(good[:, None], num / np.maximum(den, 1e-06)[:, None], 0).astype(np.float32), m)
wn = full(np.clip(den / 0.15, 0, 1).astype(np.float32), m)
low = np.dstack([blur(cn[..., q] * wn, 22) for q in range(3)]) / np.maximum(blur(wn, 22), 0.001)[..., None]
low = np.where(blur(wn, 22)[..., None] > 0.02, low, tone_neck)
base = tone_neck + (low - tone_neck) * 0.8
neck = base * (1 - wn[..., None]) + (base + (cn - low) * 0.9) * wn[..., None]
import front as _F
_sh = np.load(S + '/shirt.npz')
_mt = np.load(S + '/face/matte.npz')
_c = _F.cam(2048)
_d = [_c.render(_F.toQ(np.asarray(v, float)).astype(np.float32), f)[0] for v, f in ((G['head_V'], G['head_T']), (_sh['V'], _sh['T']))]
_zb = np.maximum(*[np.where(np.isfinite(q), q, -9) for q in _d])
_xy, _z = _c.project(_F.toQ(X.astype(float)))
_n = N / np.linalg.norm(N, axis=1, keepdims=True)
_k = lambda q: (lambda k: k * k * (3 - 2 * k))(np.clip(q, 0, 1))
# the neck as the portrait shows it, made whole on the stage first: his skin runs on where hair, backdrop or cloth stand beside the jaw, and what the jaw hides keeps the dark of the beard, so a nod bares no pale strip
import jaw as _J
_gx, _gy = np.meshgrid(np.arange(2048) + 0.5, np.arange(2048) + 0.5)
_ga, _gr = _J.polar(np.stack([_gx, _gy], 2))
_at = [q.astype(np.float32) - 0.5 for q in _J.meet(_gx, _gy)]
_p, _s = (cv2.remap(q, *_at, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE) for q in (_mt['rgb'].astype(np.float32) / 255, (cv2.erode(_mt['a'], np.ones((7, 7))) > 245).astype(np.float32)))
_s = _s > 0.5
_over = (_gr - _J.line(_ga)).astype(np.float32)
_l = _p @ np.float32([0.2126, 0.7152, 0.0722])
_skin = (_s & (_over > 14) & (_ga > 20) & (_ga < 172) & (_p[..., 0] - _p[..., 2] > 0.12) & (blur(_l, 2) > 0.36)).astype(np.float32)
_own = np.maximum(_skin, (_s & (_over < 78) & (_ga > 34)) * _k((150 - _ga) / 14).astype(np.float32)) * (1 - _k((_ga - 136) / 14) * (1 - _k((_over - 14) / 20)))
_own = blur(cv2.erode(_own, np.ones((3, 3))), 3)
_tone = np.dstack([blur(_p[..., q] * _skin, 30) for q in range(3)]) / np.maximum(blur(_skin, 30), 0.0001)[..., None]
_wide = np.dstack([blur(_p[..., q] * _skin, 110) for q in range(3)]) / np.maximum(blur(_skin, 110), 0.0001)[..., None]
_near = np.clip(blur(_skin, 30) / 0.05, 0, 1)[..., None]
_tone = (_tone * _near + _wide * (1 - _near)) * (1 + 0.1 * blur(np.tile(rng.normal(0, 1, (300, 640)), (7, 4))[:H, :H].astype(np.float32), 1.6))[..., None]
# the light of the site falls on this neck but not under the jaw: the shade between them is painted
_shade = 1 - 0.42 * np.exp(-(np.maximum(_over, 0) / 24) ** 1.4)
_plate = np.where((_over < 0)[..., None], _p * _shade.min(), (_p * _own[..., None] + _tone * (1 - _own[..., None])) * _shade[..., None]).astype(np.float32)
_a, _r = _J.polar(_J.seen(_xy))
_r = np.maximum(_r, _J.line(_a) - 45)
_x, _y = (_J.MID[0] + np.cos(np.radians(_a)) * _r - 0.5, _J.MID[1] + np.sin(np.radians(_a)) * _r - 0.5)
c12 = samp(_plate, _x, _y)
raw_ = samp(_p, _x, _y)
cloth_ = np.clip((0.3 - raw_ @ np.float32([0.2126, 0.7152, 0.0722])) / 0.08, 0, 1) * np.clip((0.1 - (raw_[:, 0] - raw_[:, 2])) / 0.05, 0, 1) * (X[:, 1] < 0.332) * (_r > _J.line(_a) + 80)
w12 = _k((_n @ _F.F_ - 0.12) / 0.3) * (1 - np.clip(cloth_ * 2, 0, 1)) * _k((_a - 16) / 8) * _k((172 - _a) / 4)
W12 = np.minimum(blur(full(w12.astype(np.float32), m), 3.5), 1) * (full(w12.astype(np.float32), m) > 0.02)
C12 = full(c12.astype(np.float32), m)
print('neck painted by the smiling portrait %.0f%%' % (100 * (w12 > 0.5).mean()))
import shade
see = shade.sky(X.astype(float), N / np.linalg.norm(N, axis=1, keepdims=True), [(G['head_V'], G['head_T']), (_sh['V'], _sh['T']), (NV, NT)])
print('sky seen by the neck', np.percentile(see, [5, 50, 95]).round(2))
_nk = np.load(S + '/neck.npz')
_cy = np.interp(np.arctan2(X[:, 0] + 0.001, X[:, 2] + 0.018), _nk['ga'], _nk['gy'][0] + 0.016, period=2 * np.pi)
_in = _k((_cy - X[:, 1] - 0.002) / 0.01)
_sh_ = np.clip(1 - see / 0.72, 0, 1) * (0.3 + 0.7 * _in)
neck[m] *= (1 - 0.62 * _sh_)[:, None] * np.float32([1, 0.97, 0.94]) ** _sh_[:, None]
neck = neck * (1 - W12[..., None]) + C12 * W12[..., None]
col[m] = neck[m]
mask |= m
nrm[m] = [128, 128, 255]
# arms: one print for both
def place(uv, box, ref):
    lo, hi = ref
    k = min(box[2] / (hi[0] - lo[0]), box[3] / (hi[1] - lo[1]))
    return np.stack([box[0] + (uv[..., 0] - lo[0]) * k, box[1] + (hi[1] - uv[..., 1]) * k], -1)
L = A['l_uv'].copy()
hand = L[..., 1].max(1) < 0.4
ref = {True: (L[hand].reshape(-1, 2).min(0), L[hand].reshape(-1, 2).max(0)), False: (L[~hand].reshape(-1, 2).min(0), L[~hand].reshape(-1, 2).max(0))}
def arm_uv(uv, h):
    o = np.zeros_like(uv)
    o[h] = place(uv[h], K.HANDB, ref[True])
    o[~h] = place(uv[~h], K.ARM, ref[False])
    return o
uvs['arm_l'] = arm_uv(L, hand)
Ru = A['r_uv'].copy()
hr = Ru[..., 1].max(1) < 0.4
for h_, f in ((True, hr), (False, ~hr)):
    Ru[f, :, 0] = ref[h_][0][0] + Ru[f][..., 0].max() - Ru[f][..., 0]
uvs['arm_r'] = arm_uv(Ru, hr)
TL = A['l_T']
src = A['l_src']
V0 = rig.D['V'].astype(float)[src]
i, b = K.draw(uvs['arm_l'], np.zeros((len(TL), 3)))
m = i >= 0
X = ras.lerp(V0.astype(np.float32), TL, i, b)[m].astype(float)
LN = ras.normals(V0, TL)
N = ras.lerp(LN, TL, i, b)[m]
N /= np.linalg.norm(N, axis=1, keepdims=True)
hp = np.load(S + '/handphoto.npz')
pV, pU = (hp['V'], hp['uv'])
r2 = np.random.default_rng(1)
F = np.arange(len(pV))
n_ = 400000
cr = np.cross(pV[:, 1] - pV[:, 0], pV[:, 2] - pV[:, 0])
ar = np.linalg.norm(cr, axis=1)
f = r2.choice(F, n_, p=ar / ar.sum())
u = np.sqrt(r2.random(n_))
w = r2.random(n_)
bc = np.stack([1 - u, u * (1 - w), u * w], 1)
P = (pV[f] * bc[..., None]).sum(1)
PU = (pU[f] * bc[..., None]).sum(1)
PN = cr[f] / ar[f][:, None]
d, j = cKDTree(P).query(X, k=10, distance_upper_bound=0.012)
ok = np.isfinite(d)
j = np.where(ok, j, 0)
dt = np.einsum('nki,ni->nk', PN[j], N)
score = np.where(ok & (dt > 0.25), d + 0.004 * (1 - dt), 9)
bst = np.argmin(score, 1)
hit = score[np.arange(len(X)), bst] < 9
U = PU[j[np.arange(len(X)), bst]]
tex = np.asarray(Image.open(glob.glob(RB + 'Avatars/*/Male_Adult_01/Textures/*body_color.tga')[0]).convert('RGB')).astype(np.float32) / 255
Zt = tex.shape[0]
ph = samp(tex, U[:, 0] % 1 * Zt - 0.5, (1 - U[:, 1] % 1) * Zt - 0.5, cv2.INTER_CUBIC)
skinny = (ph[:, 0] - ph[:, 2] > 0.08) & (ph.mean(1) > 0.3)
hit &= skinny
e, h = (rig.D['head'][rig.IX['lowerarm_l']], rig.D['head'][rig.IX['hand_l']])
ax = (h - e) / np.linalg.norm(h - e)
along = (X - h) @ ax
fade = np.clip((along + 0.03) / 0.03, 0, 1)
wh = full((hit * fade).astype(np.float32), m)
wh = np.minimum(wh, blur(wh, 6) * 1.0) if False else blur(wh, 2.0) * (wh > 0)
C = full((ph * hit[:, None]).astype(np.float32), m)
hv = full(hit.astype(np.float32), m)
mean = ph[hit].mean(0)
lowp = np.dstack([blur(C[..., q] * hv, 40) for q in range(3)]) / np.maximum(blur(hv, 40), 0.001)[..., None]
# photographed hand in his tone: keep its lines, nails and pink, move its middle to his skin
handc = np.clip(tone * (C / mean) ** 1.05, 0, 1)
n1, n2, n3 = (blur(rng.normal(0, 1, (H, H)).astype(np.float32), q) * q * 3.5 for q in (1.2, 5, 26))
mott = (0.012 * n1 + 0.01 * n2 + 0.016 * n3)[..., None]
armc = tone * (1 + mott * [1.0, 1.15, 1.25])
inner = full(np.clip(N @ np.array([0, 0, 1.0]) * 0, 0, 1).astype(np.float32), m)
out = armc * (1 - wh[..., None]) + handc * (1 + 0.4 * mott) * wh[..., None]
col[m] = out[m]
mask |= m
g = blur(handc.mean(2) * hv, 0.8)
gx, gy = (np.gradient(g)[1], np.gradient(g)[0])
rel = np.dstack([-gx * 9, gy * 9, np.ones_like(gx)])
rel /= np.linalg.norm(rel, axis=2, keepdims=True)
inside = cv2.erode(hv, np.ones((9, 9))) * (wh > 0.9)
nrm[m] = np.where(inside[m][:, None] > 0, rel[m] * 127.5 + 127.5, [128, 128, 255])
print('hand texels from the photograph %.0f%%' % (100 * (wh[m] > 0.5).mean()))
idx = ndimage.distance_transform_edt(~mask, return_distances=False, return_indices=True)
col = col[idx[0], idx[1]]
nrm = nrm[idx[0], idx[1]]
cv2.imwrite(S + '/skin-colour.png', (np.clip(col, 0, 1)[..., ::-1] * 255 + 0.5).astype(np.uint8))
cv2.imwrite(S + '/skin-normal.png', nrm[..., ::-1].round().astype(np.uint8))
C2 = np.load(S + '/game-uv-cloth.npz')
np.savez(S + '/sheets.npz', shirt_uv=C2['shirt_uv'], legs_uv=C2['legs_uv'], **{k + '_uv': (v / H * [1, -1] + [0, 1]).astype(np.float32) for k, v in uvs.items()})
cv2.imwrite(S + '/x.jpg', cv2.resize((np.clip(col, 0, 1)[..., ::-1] * 255).astype(np.uint8), (900, 900), interpolation=cv2.INTER_AREA))
