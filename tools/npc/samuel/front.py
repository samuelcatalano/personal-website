# the front portrait's camera, for geometry in body units. stage(img) -> the photo in that camera's square frame; cam(size); toQ(P)
from work import S
import json, math, numpy as np, cv2, sys
from overlay import VCam
import ras
VS = json.load(open(S + '/hv-a/views.json'))
C = json.load(open(S + '/cams_12.json'))
hb = np.load(S + '/head-body.npz')
s_, R_, t_ = (float(hb['s']), hb['R'], hb['t'])
O = np.array([-0.008, 0.015, 0.03])
toQ = lambda P: (P - t_) @ R_ / s_
toP = lambda Q: s_ * Q @ R_.T + t_
dirQ = lambda N: N @ R_
cam = lambda size: VCam(VS[0], size)
c0 = C['11h.png']
Rf = np.array(VS[0]['R'])
_o = Rf @ O
CX, CY = (c0['cx'] + c0['s'] * _o[0], c0['cy'] - c0['s'] * _o[1])
def affine(size):
    f = size / 1.1 / c0['s']
    return np.float32([[f, 0, size / 2 - CX * f], [0, f, size / 2 - CY * f]])
def stage(im, size, border=cv2.BORDER_REPLICATE):
    return cv2.warpAffine(im, affine(size), (size, size), flags=cv2.INTER_CUBIC, borderMode=border)
# the camera's axes in body space
F_ = R_ @ Rf[2]
RIGHT, UPW = (R_ @ Rf[0], R_ @ Rf[1])
