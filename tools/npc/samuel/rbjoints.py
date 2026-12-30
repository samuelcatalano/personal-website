import bpy, sys, json, numpy as np
f, out = sys.argv[sys.argv.index('--') + 1:][:2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=f)
arm = [o for o in bpy.context.scene.objects if o.type == 'ARMATURE'][0]
M = np.array(arm.matrix_world)
d = {}
for b in arm.data.bones:
    d[b.name] = [(M @ np.append(np.array(p), 1))[:3].tolist() for p in (b.head_local, b.tail_local)]
json.dump(d, open(out, 'w'))
print('JOINTS', len(d), [n for n in d if ' L Finger' in n or 'L_Finger' in n or 'L Hand' in n or ('L Forearm' in n)][:20])
