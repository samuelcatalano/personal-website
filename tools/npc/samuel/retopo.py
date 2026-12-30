# blender -b -P retopo.py -- in.npz name out.npz method(quad|dec) faces : even, animation-friendly mesh from a detailed part
import bpy, sys, numpy as np, time
src, name, dst, method, faces = sys.argv[sys.argv.index('--') + 1:][:5]
d = np.load(src)
V, T = (d[name + '_V'], d[name + '_T'])
bpy.ops.wm.read_factory_settings(use_empty=True)
t0 = time.time()
K = 1000.0
me = bpy.data.meshes.new(name)
me.from_pydata((V * K).tolist(), [], T.tolist())
me.validate()
ob = bpy.data.objects.new(name, me)
bpy.context.scene.collection.objects.link(ob)
bpy.context.view_layer.objects.active = ob
ob.select_set(True)
import bmesh
bm = bmesh.new()
bm.from_mesh(ob.data)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.05)
def tidy():
    for _ in range(30):
        bad = {f for e in bm.edges if len(e.link_faces) > 2 for f in e.link_faces} | {f for f in bm.faces if f.calc_area() < 1e-07}
        if bad:
            bmesh.ops.delete(bm, geom=list(bad), context='FACES')
        tips = [v for v in bm.verts if v.link_faces and sum((1 for e in v.link_edges if len(e.link_faces) == 1)) > 2]
        if tips:
            bmesh.ops.delete(bm, geom=tips, context='VERTS')
        loose = [v for v in bm.verts if not v.link_faces]
        bmesh.ops.delete(bm, geom=loose, context='VERTS')
        wire = [e for e in bm.edges if not e.link_faces]
        bmesh.ops.delete(bm, geom=wire, context='EDGES')
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        flip = {f for e in bm.edges if len(e.link_faces) == 2 and (not e.is_contiguous) for f in e.link_faces}
        if flip:
            bmesh.ops.delete(bm, geom=list(flip), context='FACES')
        if not bad and (not tips) and (not flip):
            return
tidy()
for _ in range(4):
    before = sum((len(e.link_faces) == 1 for e in bm.edges))
    bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if len(e.link_faces) == 1], sides=60)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
    tidy()
# keep the largest piece
seen = set()
best = []
for v in bm.verts:
    if v in seen:
        continue
    st, comp = ([v], [])
    seen.add(v)
    while st:
        x = st.pop()
        comp.append(x)
        for e in x.link_edges:
            y = e.other_vert(x)
            if y not in seen:
                seen.add(y)
                st.append(y)
    if len(comp) > len(best):
        best = comp
keep = set(best)
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v not in keep], context='VERTS')
print('multi', sum((len(e.link_faces) > 2 for e in bm.edges)), 'wire', sum((not e.link_faces for e in bm.edges)), 'flipped', sum((len(e.link_faces) == 2 and (not e.is_contiguous) for e in bm.edges)), 'border', sum((len(e.link_faces) == 1 for e in bm.edges)))
bm.to_mesh(ob.data)
bm.free()
ob.data.update()
if method == 'quad':
    r = bpy.ops.object.quadriflow_remesh(use_mesh_symmetry=False, use_preserve_sharp=False, use_preserve_boundary=True, preserve_attributes=False, smooth_normals=False, mode='FACES', target_faces=int(faces), seed=0)
    print('QUADRIFLOW', r)
else:
    m = ob.modifiers.new('d', 'DECIMATE')
    m.ratio = int(faces) / len(ob.data.polygons)
    m.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier='d')
me = ob.data
P = np.empty(len(me.vertices) * 3)
me.vertices.foreach_get('co', P)
P = P.reshape(-1, 3) / K
me.calc_loop_triangles()
F = np.empty(len(me.loop_triangles) * 3, int)
me.loop_triangles.foreach_get('vertices', F)
quads = [list(p.vertices) for p in me.polygons]
q = np.full((len(quads), 4), -1)
[q.__setitem__((i, slice(0, len(x))), x[:4]) for i, x in enumerate(quads)]
np.savez(dst, V=P, T=F.reshape(-1, 3), Q=q)
print('RETOPO', name, 'verts', len(P), 'faces', len(quads), 'tris', len(F) // 3, '%.0fs' % (time.time() - t0))
