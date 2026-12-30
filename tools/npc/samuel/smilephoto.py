# The smiling portrait (12) brought into the calibrated camera of the neutral one (11): alignment on hair and eyes, a matte that keeps the loose hairs. face/smile.png (2048, RGBA), face/marks.npz
from work import S
import sys, json, numpy as np, cv2
from lm import lm
a = cv2.imread(S + '/photos/11.jpg').astype(np.float32) / 255
b = cv2.imread(S + '/photos/12.jpg').astype(np.float32) / 255
la, lb = (lm((a[..., ::-1] * 255).astype(np.uint8)), lm((b[..., ::-1] * 255).astype(np.uint8)))
print('photo', a.shape, 'landmarks', la is not None, lb is not None)
# corners of the eyes, bridge, forehead
still = [33, 133, 362, 263, 168, 6, 197, 195, 5, 10, 109, 338, 151, 9, 8]
M, _ = cv2.estimateAffinePartial2D(lb[still, :2].astype(np.float32), la[still, :2].astype(np.float32), method=cv2.LMEDS)
print('from the marks: scale %.4f shift %s' % (np.hypot(M[0, 0], M[0, 1]), (M @ [800, 700, 1] - [800, 700]).round(1)))
g = lambda im: cv2.GaussianBlur(cv2.cvtColor(im, cv2.COLOR_BGR2GRAY), (0, 0), 2)
mask = np.zeros(a.shape[:2], np.uint8)
y1 = int(la[[33, 263], 1].mean() + 25)
mask[60:y1, 180:1430] = 255
W = cv2.invertAffineTransform(M).astype(np.float32)
cc, W = cv2.findTransformECC(g(a), g(b), W, cv2.MOTION_AFFINE, (cv2.TERM_CRITERIA_COUNT | cv2.TERM_CRITERIA_EPS, 300, 1e-07), mask, 5)
print('hair and eyes agree %.4f' % cc)
bw = cv2.warpAffine(b, W, (a.shape[1], a.shape[0]), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE).clip(0, 1)
lw = lm((bw[..., ::-1] * 255).astype(np.uint8))[:, :2]
print('still points off by %.1f px, mouth corners move' % np.linalg.norm(lw[still] - la[still, :2], axis=1).mean(), (lw[[61, 291]] - la[[61, 291], :2]).round(1).tolist())
np.savez(S + '/face/marks.npz', neutral=la[:, :2], smile=lw)
cv2.imwrite(S + '/face/smile-aligned.png', (bw * 255 + 0.5).astype(np.uint8))
cv2.imwrite(S + '/x.jpg', np.hstack([cv2.resize(q, None, fx=0.42, fy=0.42, interpolation=cv2.INTER_AREA) for q in (a * 255, bw * 255, np.abs(a - bw) * 600)]).clip(0, 255).astype(np.uint8)[:760], [cv2.IMWRITE_JPEG_QUALITY, 88])
