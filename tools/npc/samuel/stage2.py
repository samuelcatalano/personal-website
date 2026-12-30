# Stages the portraits with the measured cameras, head level as in the profiles. python stage2.py OUTDIR SIZE front(11h.png|17.png)
from work import S
import json, sys, os, math, numpy as np
from PIL import Image
from scipy import ndimage
out, size, front = (sys.argv[1], int(sys.argv[2]), sys.argv[3])
os.makedirs(out, exist_ok=True)
D = 12.0
FOV = 2 * math.atan(0.55 / D)
C = json.load(open(S + '/cams_12.json'))
def view(az, el, roll):
    f = np.array([np.sin(az) * np.cos(el), np.sin(el), np.cos(az) * np.cos(el)])
    r = np.array([np.cos(az), 0, -np.sin(az)])
    u = np.cross(f, r)
    c, s = (np.cos(roll), np.sin(roll))
    return np.stack([c * r + s * u, -s * r + c * u, f])
# front frame -> level head: what is in front of the axis rises
t = math.radians((math.degrees(C['2.png']['roll']) - math.degrees(C['16.png']['roll'])) / 2)
T = np.array([[1, 0, 0], [0, math.cos(t), math.sin(t)], [0, -math.sin(t), math.cos(t)]])
C['13.png'] = None
names = [front, '9.png', '2.png', '13.png', '16.png', '8.png']
O = np.array(json.loads(os.environ.get('ORIGIN', '[0,0,0]')))
frames, rows = ([], [])
for k, n in enumerate(names):
    im = np.asarray(Image.open(f'{S}/head/{n}').convert('RGBA')).astype(np.float32)
    a = im[..., 3] / 255
    lab, m = ndimage.label(a > 0.35)
    keep = ndimage.binary_dilation(lab == 1 + np.argmax(ndimage.sum(a > 0.35, lab, range(1, m + 1))), iterations=3)
    a = np.where(keep, a, 0)
    if n == '13.png':
        R, s, cx, cy = (np.array([[-1.0, 0, 0], [0, 1, 0], [0, 0, -1]]), 1073.0, 674.0, 80 + 1073 * 0.5)
    else:
        c = C[n]
        R = view(c['az'], c['el'], c['roll']) @ T.T
        s, cx, cy = (c['s'], c['cx'], c['cy'])
    o = R @ O
    cx, cy = (cx + s * o[0], cy - s * o[1])
    f = size / 1.1 / s
    rgb = im[..., :3] / 255
    idx = ndimage.distance_transform_edt(~(a > 0.97), return_distances=False, return_indices=True)
    rgb = rgb[idx[0], idx[1]]
    pre = np.dstack([rgb * a[..., None], a])
    pre = np.dstack([np.asarray(Image.fromarray(pre[..., q].astype(np.float32), 'F').transform((size, size), Image.AFFINE, (1 / f, 0, cx - size / 2 / f, 0, 1 / f, cy - size / 2 / f), Image.BICUBIC)) for q in range(4)]).clip(0, 1)
    al = pre[..., 3:]
    res = np.dstack([np.where(al > 0.001, pre[..., :3] / np.maximum(al, 0.001), 0).clip(0, 1), al])
    Image.fromarray((res * 255 + 0.5).astype(np.uint8), 'RGBA').save(f'{out}/view{k + 1}.png')
    ys, xs = np.where(al[..., 0] > 0.5)
    u = 1.1 / size
    print(n.ljust(8), 'azimuth %.0f elevation %.0f' % (math.degrees(math.atan2(R[2, 0], R[2, 2])), math.degrees(math.asin(R[2, 1]))), 'outline in units x %.3f %.3f y %.3f %.3f' % ((xs.min() - size / 2) * u, (xs.max() - size / 2) * u, (size / 2 - ys.max()) * u, (size / 2 - ys.min()) * u))
    # glTF axes -> the generator's: z up, he faces -y
    B = np.stack([R[0], R[1], R[2]], 1)
    W = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]])
    M = np.eye(4)
    M[:3, :3] = W @ B
    M[:3, 3] = W @ (R[2] * D)
    frames.append({'file_path': f'view{k + 1}.png', 'camera_angle_x': FOV, 'transform_matrix': M.tolist()})
    rows.append({'name': n, 'R': R.tolist(), 'dist': D, 's': size / 1.1})
json.dump({'camera_angle_x': FOV, 'mesh_scale': 1, 'frames': frames}, open(out + '/transforms.json', 'w'), indent=1)
json.dump(rows, open(out + '/views.json', 'w'))
