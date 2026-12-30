# Reads a plain GLB into numpy: [{name, pos, nrm, uv, tri, joints, weights, mat}], images as arrays. Node transforms applied.
import json, struct, io
import numpy as np
T = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
C = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
def load(path, images=True):
    b = open(path, 'rb').read()
    n = struct.unpack('<I', b[12:16])[0]
    j = json.loads(b[20:20 + n])
    o = 20 + n + 8
    B = b[o:]
    def acc(i):
        a = j['accessors'][i]
        v = j['bufferViews'][a['bufferView']]
        t, c = (T[a['componentType']], C[a['type']])
        s = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        st = v.get('byteStride')
        if st and st != c * t().itemsize:
            raw = np.frombuffer(B, np.uint8, st * (a['count'] - 1) + c * t().itemsize, s)
            r = np.lib.stride_tricks.as_strided(raw, (a['count'], c * t().itemsize), (st, 1)).copy().view(t).reshape(a['count'], c)
        else:
            r = np.frombuffer(B, t, a['count'] * c, s).reshape(a['count'], c)
        return r.astype(np.float32) / np.iinfo(t).max if a.get('normalized') else r.copy()
    def mat(nd):
        if 'matrix' in nd:
            return np.array(nd['matrix'], float).reshape(4, 4).T
        m = np.eye(4)
        q = nd.get('rotation', [0, 0, 0, 1])
        x, y, z, w = q
        R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
        m[:3, :3] = R * np.array(nd.get('scale', [1, 1, 1]))
        m[:3, 3] = nd.get('translation', [0, 0, 0])
        return m
    out = []
    def walk(i, M):
        nd = j['nodes'][i]
        M = M @ mat(nd)
        if 'mesh' in nd:
            for p in j['meshes'][nd['mesh']]['primitives']:
                A = p['attributes']
                P = acc(A['POSITION'])
                d = {'name': nd.get('name', ''), 'pos': (P @ M[:3, :3].T + M[:3, 3]).astype(np.float32), 'tri': acc(p['indices']).reshape(-1, 3).astype(np.int64), 'mat': p.get('material')}
                if 'NORMAL' in A:
                    N = acc(A['NORMAL']) @ np.linalg.inv(M[:3, :3])
                    d['nrm'] = (N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-09)).astype(np.float32)
                if 'TEXCOORD_0' in A:
                    d['uv'] = acc(A['TEXCOORD_0'])
                out.append(d)
        for c in nd.get('children', []):
            walk(c, M)
    for r in j['scenes'][j.get('scene', 0)]['nodes']:
        walk(r, np.eye(4))
    im = []
    if images:
        from PIL import Image
        for g in j.get('images', []):
            v = j['bufferViews'][g['bufferView']]
            im.append(np.asarray(Image.open(io.BytesIO(B[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']])).convert('RGB')))
    return (out, im, j)
def sample(img, uv):
    import cv2
    h, w = img.shape[:2]
    u = (uv[:, 0] * w - 0.5).astype(np.float32)
    v = (uv[:, 1] * h - 0.5).astype(np.float32)
    n = len(uv)
    k = 32000
    out = np.empty((n, 3), np.float32)
    for s in range(0, n, k):
        out[s:s + k] = cv2.remap(img, u[None, s:s + k], v[None, s:s + k], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)[0]
    return out
