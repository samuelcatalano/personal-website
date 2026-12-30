# blender -b -P unwrap.py -- game.npz out.npz : two atlases, cloth (shirt, trousers, shoes) and skin (head, neck, arms)
import bpy, sys, numpy as np, bmesh, math
src, dst = sys.argv[sys.argv.index('--') + 1:][:2]
d = np.load(src)
ATL = {'cloth': ['shirt', 'legs'], 'skin': ['head', 'neck', 'arm_l', 'arm_r']}
SCALE = {'head': 1.55, 'neck': 1.0, 'arm_l': 1.0, 'arm_r': 1.0, 'shirt': 1.0, 'legs': 0.92}
out = {}
K = 10.0
for atlas, names in ATL.items():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    obs = []
    for n in names:
        V, T, lab = (d[n + '_V'], d[n + '_T'], d[n + '_lab'])
        me = bpy.data.meshes.new(n)
        me.from_pydata((V * K).tolist(), [], T.tolist())
        ob = bpy.data.objects.new(n, me)
        bpy.context.scene.collection.objects.link(ob)
        me.uv_layers.new(name='UV')
        assert len(me.polygons) == len(T)
        obs.append(ob)
        bpy.ops.object.select_all(action='DESELECT')
        ob.select_set(True)
        bpy.context.view_layer.objects.active = ob
        bm = bmesh.new()
        bm.from_mesh(me)
        bm.faces.ensure_lookup_table()
        for e in bm.edges:
            e.seam = bool(len(e.link_faces) == 2 and lab[e.link_faces[0].index] != lab[e.link_faces[1].index])
        # one cut along the inside of the arm and round the palm: the donor's own layout already has it
        if n.startswith('arm'):
            uv = np.load(sys.argv[sys.argv.index('--') + 3])[n[-1] + '_uv']
            bm.to_mesh(me)
            bm.free()
            L = me.uv_layers[0].data
            for p in me.polygons:
                for k, li in enumerate(p.loop_indices):
                    L[li].uv = uv[p.index][k]
        else:
            bm.to_mesh(me)
            bm.free()
            bpy.ops.object.mode_set(mode='EDIT')
            bpy.ops.mesh.select_all(action='SELECT')
            if n in ('head',):
                bpy.ops.uv.smart_project(angle_limit=math.radians(72), island_margin=0.0005, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
            elif n == 'neck':
                bpy.ops.uv.unwrap(method='CONFORMAL', margin=0.001) if False else bpy.ops.uv.smart_project(angle_limit=math.radians(89), island_margin=0.001)
            else:
                bpy.ops.uv.unwrap(method='MINIMUM_STRETCH', fill_holes=True, margin=0.002)
            bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.select_all(action='SELECT')
    bpy.context.view_layer.objects.active = obs[0]
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.average_islands_scale()
    bpy.ops.object.mode_set(mode='OBJECT')
    # more room for what is looked at
    for ob in obs:
        uv = np.empty(len(ob.data.loops) * 2)
        ob.data.uv_layers[0].data.foreach_get('uv', uv)
        uv = uv.reshape(-1, 2)
        s = np.full(len(uv), SCALE[ob.name])
        ob.data.uv_layers[0].data.foreach_set('uv', (uv * s[:, None]).ravel())
    # the face gets twice the size of the hair
    if atlas == 'skin':
        ob = obs[0]
        me = ob.data
        bm = bmesh.new()
        bm.from_mesh(me)
        ul = bm.loops.layers.uv.verify()
        bm.faces.ensure_lookup_table()
        seen = set()
        for f in bm.faces:
            if f.index in seen:
                continue
            st, isl = ([f], [])
            seen.add(f.index)
            while st:
                g = st.pop()
                isl.append(g)
                for l in g.loops:
                    for o in l.edge.link_loops:
                        if o.face.index not in seen and (o[ul].uv - l.link_loop_next[ul].uv).length < 1e-06 and ((o.link_loop_next[ul].uv - l[ul].uv).length < 1e-06):
                            seen.add(o.face.index)
                            st.append(o.face)
            c = sum((g.calc_center_median() / K for g in isl), start=isl[0].calc_center_median() * 0) / len(isl)
            face = abs(c.x) < 0.042 and 0.345 < c.y < 0.432 and (c.z > 0.03)
            k = 1.9 if face else 1.0
            for g in isl:
                for l in g.loops:
                    l[ul].uv = l[ul].uv * k
        bm.to_mesh(me)
        bm.free()
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method='FRACTION', margin=0.0022, shape_method='CONCAVE')
    bpy.ops.object.mode_set(mode='OBJECT')
    for ob in obs:
        uv = np.empty(len(ob.data.loops) * 2)
        ob.data.uv_layers[0].data.foreach_get('uv', uv)
        uv = uv.reshape(-1, 3, 2)
        out[ob.name + '_uv'] = uv
        a = np.abs(np.cross(uv[:, 1] - uv[:, 0], uv[:, 2] - uv[:, 0])).sum() / 2
        print('UV', atlas, ob.name, 'share of the sheet %.3f' % a, 'range', uv.min().round(3), uv.max().round(3))
np.savez(dst, **out)
