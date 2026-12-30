# Stages photos as registered RGBA views for the local multi-view generator. python views.py OUT file:azimuth ... [--top y --bottom y per file through JSON] : same subject height, 10% air, centred on the outline
import sys, json, math, os
import numpy as np
from PIL import Image
from scipy import ndimage
out, size = (sys.argv[1], int(os.environ.get('SIZE', 1024)))
os.makedirs(out, exist_ok=True)
frames = []
opts = json.loads(os.environ.get('OPTS', '{}'))
D, FOV = (3.1192049980163574, 0.3490658503988659)
for k, item in enumerate(sys.argv[2:]):
    path, az = item.rsplit(':', 1)
    az = float(az)
    im = np.asarray(Image.open(path).convert('RGBA')).astype(np.float32)
    a = im[..., 3] / 255
    lab, n = ndimage.label(a > 0.35)
    keep = lab == 1 + np.argmax(ndimage.sum(a > 0.35, lab, range(1, n + 1)))
    keep = ndimage.binary_dilation(keep, iterations=3)
    a = np.where(keep, a, 0)
    ys, xs = np.where(a > 0.4)
    x0, x1, y0, y1 = (xs.min(), xs.max(), ys.min(), ys.max())
    o = opts.get(os.path.basename(path), {})
    y0, y1 = (o.get('top', y0), o.get('bottom', y1))
    cx = o.get('cx', (x0 + x1) / 2)
    span = o.get('span', max(y1 - y0, 0 if 'top' in o else x1 - x0))
    s = size / 1.1 / span
    cy = (y0 + y1) / 2
    rgb = im[..., :3] / 255
    # colour bleeds outwards so the edge of the cut-out carries no white
    solid = a > 0.97
    idx = ndimage.distance_transform_edt(~solid, return_distances=False, return_indices=True)
    rgb = rgb[idx[0], idx[1]]
    pre = np.dstack([rgb * a[..., None], a])
    img = [Image.fromarray(pre[..., c].astype(np.float32), 'F').transform((size, size), Image.AFFINE, (1 / s, 0, cx - size / 2 / s, 0, 1 / s, cy - size / 2 / s), Image.BICUBIC) for c in range(4)]
    pre = np.dstack([np.asarray(i) for i in img]).clip(0, 1)
    al = pre[..., 3:]
    res = np.dstack([np.where(al > 0.001, pre[..., :3] / np.maximum(al, 0.001), 0).clip(0, 1), al])
    name = f'view{k + 1}.png'
    Image.fromarray((res * 255 + 0.5).astype(np.uint8), 'RGBA').save(f'{out}/{name}')
    r = math.radians(az)
    c, q = (round(math.cos(r), 9), round(math.sin(r), 9))
    frames.append({'file_path': name, 'camera_angle_x': FOV, 'transform_matrix': [[c, 0, q, D * q], [q, 0, -c, -D * c], [0, 1, 0, 0], [0, 0, 0, 1]]})
    print(name, os.path.basename(path), 'azimuth', az, 'outline', x0, x1, y0, y1, 'scale %.3f' % s)
json.dump({'camera_angle_x': FOV, 'mesh_scale': float(os.environ.get('MESH', 1)), 'frames': frames}, open(f'{out}/transforms.json', 'w'), indent=1)
