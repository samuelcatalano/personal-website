# The face from one photograph. Portrait 12 is thrown onto the head from its own camera wherever that camera sees it; the older mix of photos only fills what it cannot see. head-colour.npz, neckfront.npz
from work import S
import sys, numpy as np, cv2
import front as F, ras, skinmap as K, jaw
from scipy import ndimage
D = np.load(S + '/parts.npz')
V, T = (D['headn_V'].astype(float), D['headn_T'])
H = 2048
blur = lambda a, s: cv2.GaussianBlur(a, (0, 0), s)
sm = lambda t: (lambda k: k * k * (3 - 2 * k))(np.clip(t, 0, 1))
h = np.load(S + '/head-tex.npz')
i, b = (h['id'], h['bary'])
m = i >= 0
N = ras.normals(V, T)
Z = 2048
cam = F.cam(Z)
Q = F.toQ(V).astype(np.float32)
zb, _, _ = cam.render(Q, T)
X = ras.lerp(Q, T, i, b)[m]
NX = ras.lerp(F.dirQ(N).astype(np.float32), T, i, b)[m]
NX /= np.maximum(np.linalg.norm(NX, axis=1, keepdims=True), 1e-06)
ph = F.stage(cv2.imread(S + '/face/smile-aligned.png').astype(np.float32) / 255, Z)[..., ::-1].astype(np.float32).clip(0, 1)
samp = lambda a, x, y, q=cv2.INTER_LINEAR: np.concatenate([cv2.remap(a, x[None, o:o + 32000].astype(np.float32), y[None, o:o + 32000].astype(np.float32), q, borderMode=cv2.BORDER_REPLICATE)[0] for o in range(0, len(x), 32000)])
MT = np.load(S + '/face/matte.npz')
person = MT['core']
inside = blur((cv2.erode(person.astype(np.uint8), np.ones((5, 5))) * 1.0).astype(np.float32), 2.0) * (MT['a'] > 215)
ph = np.where((MT['a'] > 250)[..., None], ph, MT['rgb'].astype(np.float32) / 255)
xy, z = cam.project(X)
gx, gy = (xy[:, 0] - 0.5, xy[:, 1] - 0.5)
mk = np.load(S + '/face/marks.npz')['smile'] @ F.affine(Z)[:, :2].T + F.affine(Z)[:, 2]
light = lambda a: a @ np.float32([0.2126, 0.7152, 0.0722])
area = lambda pts, s: blur(cv2.fillPoly(np.zeros((Z, Z), np.float32), [np.round(pts).astype(np.int32)], 1.0), s)
# Hair, for the whole of its outline on the head. Between the locks behind his ears the photograph shows the wall, a pale grey that read as plastic; there, and where the head reaches past the hair of the photograph, the hair from a little further in is laid
OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109]
aside = 1 - area(mk[OVAL], 5)
warm = np.clip((ph[..., 0] - ph[..., 2] - 0.13) / 0.05, 0, 1)
# only near the outline, and only true grey: the gloss of his hair is grey-brown and stays
rim_ = np.clip((130 - cv2.distanceTransform((MT['a'] > 128).astype(np.uint8), cv2.DIST_L2, 5)) / 20, 0, 1)
wall = np.clip((light(ph) - 0.22) / 0.08, 0, 1) * np.clip((0.25 - (ph.max(2) - ph.min(2)) / np.maximum(ph.max(2), 0.01)) / 0.08, 0, 1) * (1 - warm) * rim_
wall = np.maximum(wall, (MT['a'] < 200).astype(np.float32))
hole = (cv2.dilate((wall > 0.3).astype(np.uint8), np.ones((7, 7))) > 0) & (aside > 0.5)
good = blur((~hole & (light(ph) < 0.3) & (warm < 0.4)).astype(np.float32), 1.5)
gx_, gy_ = np.meshgrid(np.arange(Z, dtype=np.float32), np.arange(Z, dtype=np.float32))
mid_ = mk[[33, 263]].mean(0)
away = np.dstack([gx_ - mid_[0], (gy_ - mid_[1]) * 0.35])
away = (away / np.maximum(np.linalg.norm(away, axis=2, keepdims=True), 1)).astype(np.float32)
hair, left = (ph.copy(), hole.copy())
for step in (26, 44, 66, 92, 124, 160):
    ax_, ay_ = (gx_ - away[..., 0] * step, gy_ - away[..., 1] * step)
    k_ = left & (cv2.remap(good, ax_, ay_, cv2.INTER_LINEAR) > 0.8)
    hair[k_] = cv2.remap(ph, ax_, ay_, cv2.INTER_LINEAR)[k_] * 0.9
    left &= ~k_
hair[left] = np.median(ph[(good > 0.9) & (aside > 0.9) & (MT['a'] > 250)], 0)
seam_ = blur(hole.astype(np.float32), 1.2)[..., None]
ph = ph * (1 - seam_) + blur(hair, 0.6) * seam_
locks = aside * (1 - blur(((warm > 0.4) & ~hole).astype(np.float32), 4))
# He asked for lighter circles under his eyes: below both lids the broad tone goes part of the way to that of the cheek; lashes, creases and the grain of the skin stay
LESS = 0.42
for lid_, low_, side_ in (([33, 7, 163, 144, 145, 153, 154, 155, 133], [121, 120, 119, 118, 117], 1), ([263, 249, 390, 373, 374, 380, 381, 382, 362], [350, 349, 348, 347, 346], -1)):
    corner = mk[lid_[-1]]
    bag = area(np.concatenate([mk[lid_] + [0, 9], [corner + [side_ * 34, -4], corner + [side_ * 36, 44]], mk[low_] + [0, 4]]), 9)
    skin_ = np.clip((light(ph) - 0.24) / 0.08, 0, 1)
    tone_ = np.dstack([blur(ph[..., q] * bag * skin_, 11) for q in range(3)]) / np.maximum(blur(bag * skin_, 11), 0.001)[..., None]
    cheek = area(np.concatenate([mk[low_] + [0, 16], mk[low_[::-1]] + [0, 58]]), 4) * skin_
    goal = (ph * cheek[..., None]).sum((0, 1)) / cheek.sum()
    goal = light(goal) + (goal - light(goal)) * 0.94
    ph = ph * (1 + LESS * bag[..., None] * (np.clip(goal / np.maximum(tone_, 0.05), 0.95, 1.6) - 1)).astype(np.float32)
ph = ph.astype(np.float32).clip(0, 1)
# where on the portrait each point looks for its colour: straight ahead, but for the two places Samuel marked, this eye and the edge of the beard (jaw.meet)
def opened(x, y, wide=0.035, up=3.6, down=1.5):
    "his left eye shows less of its iris than the other: a little larger, the lids a little further apart; iris and lights keep their shape"
    ax = mk[263] - mk[362]
    ax = ax / np.linalg.norm(ax)
    u, v = ((x - mk[473, 0]) * ax[0] + (y - mk[473, 1]) * ax[1], -(x - mk[473, 0]) * ax[1] + (y - mk[473, 1]) * ax[0])
    across = np.cos(np.pi / 2 * np.clip(u / np.where(u < 0, 84, 76), -1, 1)) ** 1.5
    lift = np.where(v < -28, 1 - sm((-28 - v) / 46), 1 - sm((v + 28) / 32))
    drop = np.where(v > 19, 1 - sm((v - 19) / 40), sm(v / 19))
    near = wide * np.exp(-(np.hypot(u, v * 1.3) / 92) ** 4)
    du, dv = (-u * near, -v * near + across * (up * lift - down * drop))
    return (x + du * ax[0] - dv * ax[1], y + du * ax[1] + dv * ax[0])
gx, gy = jaw.meet(*opened(gx, gy))
col = samp(ph, gx, gy, cv2.INTER_CUBIC).clip(0, 1)
full = lambda a: (lambda o: (o.__setitem__(m, a), o)[1])(np.zeros((H, H) + a.shape[1:], np.float32))
# where the head turns away, one dot of the sheet spans many of the photograph: hair takes their mean there, or it breaks into dashes
sheet = [full(q.astype(np.float32)) for q in (gx, gy)]
span = np.max([np.abs(np.roll(q, 1, k) - q) * np.roll(m, 1, k) for q in sheet for k in (0, 1)], 0)
span = blur(np.minimum(span, 30).astype(np.float32), 1.5)[m] * samp(locks.astype(np.float32), gx, gy)
level = np.interp(span, [5, 8, 12, 18, 28], [0, 1, 2, 3, 4])
for k_, s_ in enumerate((1.6, 3.2, 6.0, 10.0), 1):
    col = col + (samp(blur(ph, s_), gx, gy) - col) * np.clip(level - k_ + 1, 0, 1)[:, None].astype(np.float32)
far = samp(np.where(np.isfinite(zb), zb, -9).astype(np.float32), xy[:, 0] - 0.5, xy[:, 1] - 0.5, cv2.INTER_NEAREST)
face = NX @ np.array(F.VS[0]['R'])[2]
w = sm((face - 0.015) / 0.13) * samp(inside, gx, gy) * (z > far - 0.01)
# steep little folds round that eye take the portrait too: the other photos show it as it was
lid = np.exp(-(((xy[:, 0] - mk[473, 0]) / 92) ** 2 + ((xy[:, 1] - mk[473, 1]) / 52) ** 2) ** 3) * (z > far - 0.03)
# and so does the turn of the jaw, down to where it hides
ja, jr = jaw.polar(xy)
rim = sm((jr / jaw.line(ja) - 0.88) / 0.06) * jaw.ends(ja) * (z > np.maximum(far - 0.03, jaw.BACK))
w = np.maximum(w, np.maximum(lid, rim))
# hair beside the face, up to its outline: the other photos lay blocks and other rooms' light on it
w = np.maximum(w, samp(locks.astype(np.float32), gx, gy) * sm((face + 0.14) / 0.08) * (z > far - 0.03) * (np.hypot(xy[:, 0] - mk[OVAL].mean(0)[0], (xy[:, 1] - mk[OVAL].mean(0)[1]) * 0.8) > 200))
# right at the turn the portrait's beard thins out and skin shows between the hairs; here it is the shaded underside of the beard
col = col * (1 - 0.8 * sm((jr / jaw.line(ja) - 0.94) / 0.05) * jaw.ends(ja))[:, None].astype(np.float32)
old = np.load(S + '/head-colour-mix.npz')['rgb'].astype(np.float32) / 255
Wt = full(w.astype(np.float32))
Wt = np.minimum(blur(Wt, 5), 1) * (Wt > 0.02)
new = full(col.astype(np.float32))
# in the older mix, backdrop caught between the locks gives way to hair
Zd = np.load(S + '/face/normals.npz')['Z']
zt = np.zeros((H, H, 3), np.float32)
zt[m] = ras.lerp(Zd.astype(np.float32), T, i, b)[m]
dark = zt[..., 1] + zt[..., 2]
lo = old @ np.float32([0.2126, 0.7152, 0.0722])
grey = np.clip((lo - 0.2) / 0.1, 0, 1) * np.clip((0.085 - (old.max(2) - old.min(2))) / 0.04, 0, 1)
pale = np.clip((lo - 0.42) / 0.08, 0, 1)
bad = np.clip(np.maximum(grey, pale) * (dark > 0.6), 0, 1)
bad = np.clip(blur(cv2.dilate(bad, np.ones((5, 5))), 1.5) * 1.3, 0, 1)
good = (1 - bad) * (dark > 0.6) * m
fill = np.dstack([blur(old[..., c] * good, 16) for c in range(3)]) / np.maximum(blur(good.astype(np.float32), 16), 0.001)[..., None]
rng = np.random.default_rng(3)
st = blur(rng.normal(0, 1, (H, H)).astype(np.float32), 1.2) * 4
st = cv2.blur(st, (1, 25)) * 2.2
old = old * (1 - bad[..., None]) + fill * np.clip(1 + 0.32 * st, 0.4, 1.8)[..., None] * bad[..., None]
# other lights shone on those locks: no gloss from another room
lo = old @ np.float32([0.2126, 0.7152, 0.0722])
cap_ = np.where(lo > 0.15, 0.15 + (lo - 0.15) * 0.3, lo)
old = np.where((dark > 0.5)[..., None], old * (cap_ / np.maximum(lo, 0.001))[..., None], old)
# the top of the ears lies under his hair
PB = full(ras.lerp(V.astype(np.float32), T, i, b)[m])
az_ = np.abs(np.degrees(np.arctan2(PB[..., 0] - K.CEN[0], PB[..., 2] - K.CEN[2])))
ear = np.clip(zt[..., 0], 0, 1) * sm((az_ - 48) / 10) * sm((125 - az_) / 12) * sm((PB[..., 1] - 0.385) / 0.012)
old = old * (1 - 0.62 * blur(ear.astype(np.float32), 3))[..., None]
# bring the older mix to the tone of this photo where they meet, softly
band = ((Wt > 0.3) & (Wt <= 1) & m).astype(np.float32)
g = np.dstack([blur(new[..., c] * band, 90) / np.maximum(blur(old[..., c] * band, 90), 0.001) for c in range(3)])
near = np.clip(blur(band, 90) / 0.06, 0, 1)[..., None]
g = np.clip(1 + (g - 1) * near, 0.7, 1.4)
out = old * g * (1 - Wt[..., None]) + new * Wt[..., None]
# those spots are the sides of the gaps between locks: they lie in the dark
out = out * (1 - 0.78 * blur(full(sm((level - 0.6) / 1.6).astype(np.float32)), 2)[..., None])
# the closing shows this face some thirty pixels wide: eyes and lips keep their contrast down to that size, but not the circles under the eyes
keen = np.zeros(len(X), np.float32)
for q_, wx, wy in ((mk[[33, 133]], 0.95, 0.62), (mk[[362, 263]], 0.95, 0.62), (mk[[61, 291]], 0.62, 0.34)):
    c_ = q_.mean(0)
    l_ = np.linalg.norm(q_[0] - q_[1])
    keen = np.maximum(keen, 1 - sm((np.hypot((xy[:, 0] - c_[0]) / (l_ * wx), (xy[:, 1] - c_[1]) / (l_ * np.where((xy[:, 1] > c_[1]) & (wx > 0.9), 0.36, wy))) - 0.55) / 0.45))
ty, tx = np.where(m)
eyes_ = []
for q_ in mk[[468, 473]]:
    n_ = np.argsort(np.hypot(xy[:, 0] - q_[0], xy[:, 1] - q_[1]) + 50 * (w < 0.3))[:60]
    u_, v_ = (tx[n_].mean(), ty[n_].mean())
    near_ = np.where((np.hypot(xy[:, 0] - q_[0], xy[:, 1] - q_[1]) < 60) & (w > 0.3))[0]
    A_ = np.stack([xy[near_, 0], xy[near_, 1], np.ones(len(near_))], 1)
    (ax, ay), *_ = [np.linalg.lstsq(A_, np.stack([tx[near_], ty[near_]], 1), rcond=None)[0].T[:, :2]]
    eyes_.append([u_ / H, v_ / H, np.hypot(*ax) / H, np.hypot(*ay) / H])
# place, and sheet widths per pixel of the portrait
np.save(S + '/face/eyes.npy', np.array(eyes_))
print('eyes on the sheet', np.round(eyes_, 4).tolist())
kn = full(keen.astype(np.float32) * (w > 0.3))[..., None]
wide = np.dstack([blur(out[..., c].astype(np.float32), 19) for c in range(3)])
out = np.clip(out + (out - wide) * 0.55 * kn + 0.035 * kn, 0, 1)
np.savez_compressed(S + '/head-colour.npz', rgb=(out.clip(0, 1) * 255 + 0.5).astype(np.uint8), mask=m, front=(Wt * 255).astype(np.uint8))
print('painted from the smiling portrait: %.0f%% of the head sheet' % (100 * (Wt[m] > 0.5).mean()))
uv_, _ = K.tri_uv(V, T)
vx, vy = (np.zeros(len(V)), np.zeros(len(V)))
vx[T.ravel()], vy[T.ravel()] = (uv_[..., 0].ravel() % 2048, uv_[..., 1].ravel())
D2 = dict(D)
D2['headn_C'] = samp(out.astype(np.float32), vx - 0.5, vy - 0.5)
np.savez(S + '/parts.npz', **D2)
# look: the front camera, then turned
def view(P, cam_, size=700):
    zb_, i_, b_ = cam_.render(P.astype(np.float32), T)
    uv, top = K.tri_uv(V, T)
    k = i_ >= 0
    f = i_[k]
    q = (uv[f] * b_[k][:, :, None]).sum(1)
    q[:, 0] %= 2048
    o = np.full(i_.shape + (3,), 0.72, np.float32)
    o[k] = samp(out.astype(np.float32), q[:, 0] - 0.5, q[:, 1] - 0.5)
    return cv2.resize(o, (size, size), interpolation=cv2.INTER_AREA)
c2 = F.cam(1400)
r = [cv2.resize(F.stage(cv2.imread(S + '/face/smile-aligned.png').astype(np.float32) / 255, 1400)[..., ::-1], (700, 700), interpolation=cv2.INTER_AREA), view(Q, c2)] + [view(V, ras.Cam(a, 1400, 1400, 1400 / 0.26, (0, 0.41, 0), el=12)) for a in (-25, 35)]
cv2.imwrite(S + '/x.jpg', (np.hstack(r)[..., ::-1] * 255).clip(0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 92])
