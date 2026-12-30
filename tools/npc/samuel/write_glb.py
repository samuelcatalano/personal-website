# build.npy + clips + sheets -> samuel.glb (glTF 2.0: two skinned meshes, one skeleton, shapes, Idle and Wave, WebP sheets)
from work import S
import sys, json, struct, io, os, numpy as np, cv2
from PIL import Image
import motion as M, ras, mesh
from scipy.spatial.transform import Rotation as Rot
out = sys.argv[1]
U, FLOOR = (1.809, -0.488)
B, PAR, IX = (M.BONES, M.PAR, M.IX)
mt = lambda p: (np.asarray(p, float) - [0, FLOOR, 0]) * U
bin_, views, accs = (bytearray(), [], [])
def view(data, target=None, stride=None):
    while len(bin_) % 4:
        bin_.append(0)
    v = {'buffer': 0, 'byteOffset': len(bin_), 'byteLength': len(data)}
    if target:
        v['target'] = target
    if stride:
        v['byteStride'] = stride
    bin_.extend(data)
    views.append(v)
    return len(views) - 1
CT = {'f': 5126, 'H': 5123, 'I': 5125, 'B': 5121, 'b': 5120, 'h': 5122}
def acc(a, kind, t, target=None, norm=False, minmax=False):
    a = np.asarray(a)
    w = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[t]
    a = a.reshape(-1, w).astype({'f': '<f4', 'H': '<u2', 'I': '<u4', 'B': 'u1', 'b': 'i1', 'h': '<i2'}[kind])
    size = w * a.dtype.itemsize
    pad = -size % 4 if target == 34962 else 0
    data = a.tobytes() if not pad else np.concatenate([a.view('u1').reshape(len(a), size), np.zeros((len(a), pad), 'u1')], 1).tobytes()
    d = {'bufferView': view(data, target, size + pad if pad else None), 'componentType': CT[kind], 'count': len(a), 'type': t}
    if norm:
        d['normalized'] = True
    if minmax:
        d['min'], d['max'] = (a.min(0).tolist(), a.max(0).tolist())
    accs.append(d)
    return len(accs) - 1
# a shape moves only part of the points: only those are written
def few(a, minmax=False):
    a = np.asarray(a, '<f4')
    a = np.where(np.linalg.norm(a, axis=1, keepdims=True) > (2e-05 if minmax else 0.004), a, 0)
    i = np.flatnonzero(np.abs(a).max(1))
    i = i if len(i) else np.array([0])
    d = {'componentType': 5126, 'count': len(a), 'type': 'VEC3', 'sparse': {'count': len(i), 'indices': {'bufferView': view(i.astype('<u2' if len(a) < 65536 else '<u4').tobytes()), 'componentType': 5123 if len(a) < 65536 else 5125}, 'values': {'bufferView': view(a[i].tobytes())}}}
    if minmax:
        d['min'], d['max'] = (a.min(0).tolist(), a.max(0).tolist())
    accs.append(d)
    return len(accs) - 1
def bundle(names, shapes):
    P, N, UV, J, W, T, MO, MN, base = ([], [], [], [], [], [], {k: [] for k in shapes}, {k: [] for k in shapes}, 0)
    for n in names:
        p = M.PARTS[n]
        V, F, uv = (p['V'], p['T'], p['uv'])
        nrm = p['N'] if 'N' in p else mesh.normals_calm(V, F) if n in ('shirt', 'legs', 'neck') else ras.normals(V, F)
        key = np.concatenate([F.reshape(-1, 1).astype(np.int64), np.round(uv.reshape(-1, 2) * 8192).astype(np.int64)], 1)
        u, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
        vi = u[:, 0]
        i4 = np.argsort(-p['W'][vi], 1)[:, :4]
        w4 = np.take_along_axis(p['W'][vi], i4, 1)
        w4 /= w4.sum(1, keepdims=True)
        q = np.floor(w4 * 255 + 0.5).astype(int)
        q[:, 0] += 255 - q.sum(1)
        i4[q == 0] = 0
        P.append(mt(V[vi]))
        N.append(nrm[vi])
        UV.append(uv.reshape(-1, 2)[first] * [1, -1] + [0, 1])
        J.append(i4)
        W.append(q)
        T.append(inv.reshape(-1, 3) + base)
        base += len(u)
        for k in shapes:
            d = p['morph'].get(k)
            dn = np.zeros((len(vi), 3)) if d is None else p['turn'][k][vi] if k in p.get('turn', {}) else (ras.normals(V + d, F) - ras.normals(V, F))[vi] * (np.linalg.norm(d, axis=1)[vi] > 1e-07)[:, None]
            MO[k].append(np.zeros((len(vi), 3)) if d is None else d[vi] * U)
            MN[k].append(dn)
    c = np.concatenate
    return dict(P=c(P), N=c(N), UV=c(UV), J=c(J), W=c(W), T=c(T), MO={k: c(v) for k, v in MO.items()}, MN={k: c(v) for k, v in MN.items()})
# triangles near each other in the file: kinder to the vertex cache; vertices in the order they are used
def order(b):
    f = b['T']
    m = b['P'][f].mean(1)
    g = ((m - m.min(0)) / (np.ptp(m, axis=0) + 1e-09) * 63).astype(np.int64)
    z = sum(((g[:, a] >> k & 1) << 3 * k + a for k in range(6) for a in range(3)))
    f = f[np.argsort(z, kind='stable')]
    seen, first = np.unique(f.reshape(-1), return_index=True)
    o = seen[np.argsort(first)]
    inv = np.zeros(len(b['P']), int)
    inv[o] = np.arange(len(o))
    b['T'] = inv[f]
    for k in ('P', 'N', 'UV', 'J', 'W'):
        b[k] = b[k][o]
    for k in b['MO']:
        b['MO'][k] = b['MO'][k][o]
        b['MN'][k] = b['MN'][k][o]
    return b
images, textures, materials, meshes = ([], [], [], [])
def tex(path, q, size=None, lossless=False):
    im = Image.open(path)
    im = im if im.mode == 'RGBA' else im.convert('RGB')
    im = im.resize((size, size), Image.LANCZOS) if size and im.width != size else im
    f = io.BytesIO()
    im.save(f, 'WEBP', quality=q, method=6, lossless=lossless)
    images.append({'bufferView': view(f.getvalue()), 'mimeType': 'image/webp', 'name': os.path.basename(path)[:-4]})
    textures.append({'sampler': 0, 'extensions': {'EXT_texture_webp': {'source': len(images) - 1}}})
    print('sheet', os.path.basename(path), '%.2f MB' % (f.tell() / 1000000.0))
    return len(textures) - 1
for name, names, shapes, sheet, rough in (('Cloth', ('shirt', 'legs'), ('raise',), 'cloth', 0.92), ('Skin', ('head', 'neck', 'arm_l', 'arm_r', 'lock'), ('blink', 'smile', 'brows', 'open', 'bend'), 'skin', 0.72), ('Hair', ('hair',), (), 'hair', 0.82)):
    b = order(bundle(names, shapes))
    print(name, 'vertices', len(b['P']), 'triangles', len(b['T']))
    A = {'POSITION': acc(b['P'], 'f', 'VEC3', 34962, minmax=True), 'NORMAL': acc(np.round(b['N'] * 127), 'b', 'VEC3', 34962, True), 'TEXCOORD_0': acc(np.round((b['UV'] % 1.0000001 if name != 'Skin' else b['UV'] / 2) * 65535).clip(0, 65535), 'H', 'VEC2', 34962, True), 'JOINTS_0': acc(b['J'], 'B', 'VEC4', 34962), 'WEIGHTS_0': acc(b['W'], 'B', 'VEC4', 34962, True)}
    tg = [{'POSITION': few(b['MO'][k], True), 'NORMAL': few(b['MN'][k])} for k in shapes]
    idx = acc(b['T'], 'H' if len(b['P']) < 65536 else 'I', 'SCALAR', 34963)
    c = tex(f'{S}/{sheet}-colour.png', 92 if name == 'Skin' else 90)
    n = None if name == 'Hair' else tex(f'{S}/{sheet}-normal.png', 88)
    T_ = lambda i: {'index': i} if name != 'Skin' else {'index': i, 'extensions': {'KHR_texture_transform': {'scale': [2, 2]}}}
    materials.append({'name': name, 'doubleSided': True, 'pbrMetallicRoughness': {'baseColorTexture': T_(c), 'metallicFactor': 0, 'roughnessFactor': rough}, **({'alphaMode': 'BLEND'} if n is None else {'normalTexture': T_(n)})})
    meshes.append({'name': name, 'primitives': [{'attributes': A, 'indices': idx, 'material': len(materials) - 1, **({'targets': tg} if tg else {})}], **({'weights': [0] * len(shapes), 'extras': {'targetNames': list(shapes)}} if tg else {})})
# skeleton: local places against the parent, y along the bone
W0 = {n: (M.LOC[n], mt(M.HEAD[n])) for n in B}
nodes = [{'name': 'Samuel', 'children': [1, 1 + len(B), 2 + len(B), 3 + len(B)], 'extras': {'height_m': 1.78, 'eyes': np.load(S + '/face/eyes.npy').round(5).tolist()}}]
for n in B:
    p = PAR[IX[n]]
    R, h = W0[n]
    Rp, hp = W0[p] if p else (np.eye(3), np.zeros(3))
    nodes.append({'name': n, 'rotation': Rot.from_matrix(Rp.T @ R).as_quat().round(7).tolist(), 'translation': (Rp.T @ (h - hp)).round(6).tolist(), 'children': [1 + IX[c] for c in B if PAR[IX[c]] == n]})
    if not nodes[-1]['children']:
        del nodes[-1]['children']
inv = np.stack([np.linalg.inv(np.block([[W0[n][0], W0[n][1][:, None]], [np.zeros(3), 1]])).T for n in B])
skin = {'name': 'Samuel', 'joints': [1 + i for i in range(len(B))], 'skeleton': 1, 'inverseBindMatrices': acc(inv, 'f', 'MAT4')}
nodes += [{'name': m['name'], 'mesh': i, 'skin': 0} for i, m in enumerate(meshes)]
# clips at 30 a second; helper bones and shapes are driven while he plays, from the bones themselves
def clip(name, pose, seconds, fps=30):
    n = int(round(seconds * fps))
    ts = np.arange(n + 1) / fps
    rows = {b: [] for b in B}
    for t in ts:
        G = pose(t)
        for b in B:
            g = G.get(b, Rot.identity())
            p = PAR[IX[b]]
            gp = G.get(p, Rot.identity()) if p else Rot.identity()
            Rp = M.LOC[p] if p else np.eye(3)
            q = (Rot.from_matrix(Rp).inv() * gp.inv() * g * Rot.from_matrix(M.LOC[b])).as_quat()
            q = -q if rows[b] and np.dot(rows[b][-1], q) < 0 else q
            rows[b].append(q)
    tin = acc(ts, 'f', 'SCALAR', minmax=True)
    ch, sa = ([], [])
    for b in B:
        if '_twist_' in b:
            continue
        r = np.array(rows[b])
        still = np.abs(r - r[0]).max() < 0.0002
        if still:
            sa.append({'input': acc([0.0], 'f', 'SCALAR', minmax=True), 'output': acc(np.round(r[:1] * 32767), 'h', 'VEC4', norm=True)})
        else:
            sa.append({'input': tin, 'output': acc(np.round(r * 32767), 'h', 'VEC4', norm=True)})
        ch.append({'sampler': len(sa) - 1, 'target': {'node': 1 + IX[b], 'path': 'rotation'}})
    print('clip', name, seconds, 's', len(ch), 'bones, moving', sum((1 for s in sa if s['input'] == tin)))
    return {'name': name, 'channels': ch, 'samplers': sa}
def idle(t):
    G, r = M.wavepose(0.0)
    return G
anims = [clip('Idle', idle, 1.0), clip('Wave', lambda t: M.wavepose(min(t, 7.5))[0], 7.5)]
j = {'asset': {'version': '2.0', 'generator': 'tools/npc/samuel'}, 'extensionsUsed': ['EXT_texture_webp', 'KHR_mesh_quantization', 'KHR_texture_transform'], 'extensionsRequired': ['EXT_texture_webp', 'KHR_mesh_quantization'], 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': nodes, 'meshes': meshes, 'skins': [skin], 'materials': materials, 'textures': textures, 'images': images, 'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 33071}], 'animations': anims, 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(bin_)}]}
js = json.dumps(j, separators=(',', ':')).encode()
js += b' ' * (-len(js) % 4)
bin_.extend(b'\x00' * (-len(bin_) % 4))
open(out, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(bin_)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(bin_), b'BIN\x00') + bytes(bin_))
print(out.split('/')[-1], '%.2f MB' % (os.path.getsize(out) / 1000000.0))
