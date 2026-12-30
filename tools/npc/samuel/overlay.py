# photo with the model's outline, over the model from the same camera. python overlay.py scan.npz viewsdir out.jpg [views]
from work import S
import sys, json, numpy as np, cv2
import ras
from look import shade
class VCam(ras.Cam):
    def __init__(self, v, size):
        R = np.array(v['R'])
        self.r, self.u, self.f = R
        self.W = self.H = size
        self.s = size / 1.1
        self.c = np.zeros(3)
        self.dist = v['dist']
        self.off = (0, 0)
if __name__ == '__main__':
    d = np.load(sys.argv[1])
    V, T, N, C = (d['V'], d['T'], d['N'], d['C'])
    vs = json.load(open(sys.argv[2] + '/views.json'))
    pick = [int(k) for k in sys.argv[4].split(',')] if len(sys.argv) > 4 else range(len(vs))
    cols = []
    for k in pick:
        ph = cv2.imread(f'{sys.argv[2]}/view{k + 1}.png', -1)
        sz = ph.shape[0]
        a = ph[..., 3:] / 255
        o = (ph[..., :3] * a + 184 * (1 - a)).astype(np.uint8)
        cam = VCam(vs[k], sz)
        r, i = shade(V, T, N, C, cam, 'flat')
        m = (i >= 0).astype(np.uint8)
        e = cv2.dilate(cv2.Canny(m * 255, 50, 150), np.ones((sz // 500 + 1,) * 2))
        o[e > 0] = (0, 60, 255)
        sil = a[..., 0] > 0.5
        print(vs[k]['name'], 'outline overlap %.3f' % ((sil & (m > 0)).sum() / (sil | (m > 0)).sum()))
        cols.append(np.vstack([cv2.resize(x, (400, 400), interpolation=cv2.INTER_AREA) for x in (o, (r[..., ::-1] * 255).astype(np.uint8))]))
    cv2.imwrite(sys.argv[3], np.hstack(cols), [cv2.IMWRITE_JPEG_QUALITY, 88])
