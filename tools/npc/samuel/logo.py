# the print of the shirt, sharp: letters from the close portrait, the long T from the full-body photo. logo.png lives in the pixels of the full-body photo, eight times larger
from work import S
import cv2, numpy as np
K = 8
X0, Y0, X1, Y1 = (396, 356, 664, 496)
b = cv2.imread(S + '/photos/4.webp', -1)[..., :3].astype(np.float32)
hi = cv2.imread(S + '/photos/11.jpg').astype(np.float32)
lum = lambda a: a @ np.float32([0.114, 0.587, 0.299])
body = cv2.resize(lum(b)[Y0:Y1, X0:X1], None, fx=K, fy=K, interpolation=cv2.INTER_CUBIC)
g = lum(hi)
s = 955 / 235 / K
M0 = np.float32([[s, 0, 410 - (413 - X0) * K * s], [0, s, 1674 - (381 - Y0) * K * s]])
h, w = body.shape
T0 = np.clip((body - 70) / 110, 0, 1)
I = np.clip((g - 70) / 110, 0, 1)
warp = np.vstack([M0]).astype(np.float32)
valid = np.zeros((h, w), np.uint8)
valid[:int((464 - Y0) * K)] = 255
cc, warp = cv2.findTransformECC(cv2.GaussianBlur(T0, (0, 0), 5)[:int((460 - Y0) * K)].copy(), cv2.GaussianBlur(I, (0, 0), 3), warp, cv2.MOTION_AFFINE, (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 300, 1e-07), None, 5)
print('letters matched %.3f' % cc)
sharp = cv2.warpAffine(I, warp, (w, h), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP, borderValue=-1)
has = cv2.warpAffine(np.ones_like(I), warp, (w, h), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderValue=0)
has = cv2.GaussianBlur(cv2.erode((has > 0.99).astype(np.float32), np.ones((9, 9))), (0, 0), 3)
soft = cv2.GaussianBlur(T0, (0, 0), 3)
soft = np.clip((soft - 0.5) * 6 + 0.5, 0, 1)
cut = int(np.where(has[:, w // 3:2 * w // 3].mean(1) > 0.9)[0].max())
band = slice(cut - 150, cut - 4)
wt = np.float32([[1, 0, 0], [0, 1, 0]])
_, wt = cv2.findTransformECC(cv2.GaussianBlur(sharp[band].copy(), (0, 0), 3), cv2.GaussianBlur(soft[band].copy(), (0, 0), 3), wt, cv2.MOTION_AFFINE, (3, 200, 1e-07), None, 5)
A = np.vstack([wt, [0, 0, 1]])
oy = np.float32([[1, 0, 0], [0, 1, cut - 150], [0, 0, 1]])
wt = (oy @ A @ np.linalg.inv(oy))[:2].astype(np.float32)
soft = cv2.warpAffine(soft, wt, (w, h), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP)
m = sharp * has + soft * (1 - has)
m = np.clip((cv2.GaussianBlur(m, (0, 0), 1.2) - 0.5) * 5 + 0.5, 0, 1)
cv2.imwrite(S + '/logo.png', (m * 255).astype(np.uint8))
np.save(S + '/logo-at.npy', np.array([X0, Y0, K]))
cv2.imwrite(S + '/x.jpg', cv2.resize((m * 255).astype(np.uint8), None, fx=0.45, fy=0.45, interpolation=cv2.INTER_AREA))
