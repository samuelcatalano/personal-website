# A free MakeHuman body (CC0, through the installed MPFB add-on) with his build: clean topology, hands, skin weights and face units. Written to donor.npz, glTF axes (y up, facing +z), metres.
import addon_utils, bpy, os, gzip, glob, json, sys, numpy as np
addon_utils.enable('bl_ext.user_default.mpfb', default_set=True)
from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.targetservice import TargetService
S = os.environ['SAMUEL_WORK']
vals = {'gender': 1.0, 'age': 0.5, 'weight': float(os.environ.get('WEIGHT', 0.92)), 'muscle': 0.45, 'height': 0.55, 'proportions': 0.35, 'african': 0, 'asian': 0, 'caucasian': 1}
macros = TargetService.get_default_macro_info_dict()
def walk(d):
    for k in list(d):
        if isinstance(d[k], dict):
            walk(d[k])
        else:
            for n, v in vals.items():
                if n in str(k).lower():
                    d[k] = v
walk(macros)
body = HumanService.create_human(macro_detail_dict=macros, scale=0.1, feet_on_ground=True)
rig = HumanService.add_builtin_rig(body, 'game_engine')
dg = bpy.context.evaluated_depsgraph_get()
bpy.context.view_layer.update()
sk = body.data.shape_keys
n = len(body.data.vertices)
P = np.zeros((n, 3))
basis = np.empty(n * 3)
sk.key_blocks[0].data.foreach_get('co', basis)
basis = basis.reshape(-1, 3)
P = basis.copy()
for k in sk.key_blocks[1:]:
    c = np.empty(n * 3)
    k.data.foreach_get('co', c)
    P += (c.reshape(-1, 3) - basis) * k.value
# Blender -> glTF
M = np.array(body.matrix_world)
P = P @ M[:3, :3].T + M[:3, 3]
G = lambda p: np.stack([p[:, 0], p[:, 2], -p[:, 1]], 1)
vg = {g.index: g.name for g in body.vertex_groups}
bones = [b.name for b in rig.data.bones]
W = np.zeros((n, len(bones)), np.float32)
inbody = np.zeros(n, bool)
groups = {}
for v in body.data.vertices:
    for g in v.groups:
        name = vg[g.group]
        if name in bones:
            W[v.index, bones.index(name)] = g.weight
        if name == 'body':
            inbody[v.index] = True
        elif name not in bones and (not name.startswith(('joint', 'helper'))):
            groups.setdefault(name, []).append(v.index)
uvl = body.data.uv_layers[0].data
tri, tuv = ([], [])
for p in body.data.polygons:
    if not all((inbody[i] for i in p.vertices)):
        continue
    L = list(p.loop_indices)
    for a in range(1, len(L) - 1):
        tri.append([p.vertices[0], p.vertices[a], p.vertices[a + 1]])
        tuv.append([uvl[L[0]].uv[:], uvl[L[a]].uv[:], uvl[L[a + 1]].uv[:]])
RM = np.array(rig.matrix_world)
heads = np.array([(RM @ np.append(np.array(b.head_local), 1))[:3] for b in rig.data.bones])
tails = np.array([(RM @ np.append(np.array(b.tail_local), 1))[:3] for b in rig.data.bones])
par = np.array([bones.index(b.parent.name) if b.parent else -1 for b in rig.data.bones])
units = {}
root = os.path.join(os.path.dirname(sys.modules['bl_ext.user_default.mpfb'].__file__), 'data/targets/expression/units')
for f in sorted(glob.glob(root + '/caucasian/*.gz') + glob.glob(root + '/*.gz')):
    d = np.zeros((n, 3), np.float32)
    for line in gzip.open(f, 'rt'):
        q = line.split()
        if len(q) == 4 and q[0].isdigit() and (int(q[0]) < n):
            d[int(q[0])] = [float(v) * 0.1 for v in q[1:]]
    # already y up, facing +z
    units[os.path.basename(f).replace('.target.gz', '')] = d
np.savez_compressed(S + '/donor.npz', V=G(P).astype(np.float32), body=inbody, tri=np.array(tri), tuv=np.array(tuv, np.float32), W=W, bones=np.array(bones), parent=par, head=G(heads), tail=G(tails), unit_names=np.array(list(units)), units=np.stack(list(units.values())))
b = G(P)[inbody]
print('DONOR body verts', inbody.sum(), 'height %.3f' % (b[:, 1].max() - b[:, 1].min()), 'bones', len(bones), 'units', len(units), list(units)[:6], 'groups', list(groups)[:12])
print('BOUNDS', b.min(0).round(3), b.max(0).round(3))
