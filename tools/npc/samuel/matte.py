# portrait 12 in the front camera's frame (2048): colour without backdrop and share of cover, loose hairs included. face/matte.npz
from work import S
import sys, numpy as np, cv2
import front as F
from scipy import ndimage
Z = 2048
blur = lambda a, s: cv2.GaussianBlur(a, (0, 0), s)
I = F.stage(cv2.imread(S + '/face/smile-aligned.png').astype(np.float32) / 255, Z)[..., ::-1].astype(np.float32).clip(0, 1)
y, x = np.mgrid[0:Z, 0:Z] / Z - 0.5
B0 = np.stack([np.ones_like(x), x, y, x * x, y * y, x * y], 2)
# rows above the photo repeat its edge
ok = np.linalg.norm(I - np.median(I[80:500, 20:120].reshape(-1, 3), 0), axis=2) < 0.07
ok = cv2.erode(ok.astype(np.uint8), np.ones((25, 25))) > 0
ok[:60] = False
for _ in range(3):
    c, *_ = np.linalg.lstsq(B0[ok][::7], I[ok][::7], rcond=None)
    BG = (B0 @ c).astype(np.float32)
    ok &= np.linalg.norm(I - BG, axis=2) < 0.05
d = np.linalg.norm(I - BG, axis=2)
core = ndimage.binary_opening(d > 0.3, iterations=3)
lab, n = ndimage.label(core)
core = ndimage.binary_fill_holes(lab == 1 + np.argmax(ndimage.sum(core, lab, range(1, n + 1))))
deep = cv2.erode(core.astype(np.uint8), np.ones((151, 151))) > 0
sure = (cv2.erode(core.astype(np.uint8), np.ones((9, 9))) * ((cv2.erode((d > 0.2).astype(np.uint8), np.ones((3, 3))) > 0) | deep)).astype(np.float32)
FG = np.dstack([blur(I[..., k] * sure, 14) for k in range(3)]) / np.maximum(blur(sure, 14), 0.001)[..., None]
far = blur(sure, 14) < 0.002
u = FG - BG
a = ((I - BG) * u).sum(2) / np.maximum((u * u).sum(2), 0.001)
a = np.clip((a - 0.05) / 0.8, 0, 1)
a[far] = 0
a = np.maximum(a, sure)
col = np.where(a[..., None] > 0.9, I, FG * 0.75 + 0.25 * np.clip((I - (1 - a[..., None]) * BG) / np.maximum(a[..., None], 0.3), 0, 0.5))
np.savez_compressed(S + '/face/matte.npz', a=(a * 255).astype(np.uint8), rgb=(col.clip(0, 1) * 255).astype(np.uint8), core=core)
print('backdrop noise %.3f, soft pixels %d' % (d[ok].std(), ((a > 0.05) & (a < 0.95)).sum()))
cv2.imwrite(S + '/x.jpg', np.hstack([cv2.resize((q * 255).astype(np.uint8), (800, 800), interpolation=cv2.INTER_AREA) for q in (I[..., ::-1], np.repeat(a[..., None], 3, 2), (col * a[..., None] + np.float32([0.12, 0.16, 0.3]) * (1 - a[..., None]))[..., ::-1])]))
