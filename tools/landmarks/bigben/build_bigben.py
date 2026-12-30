"""Big Ben (Elizabeth Tower) + Palace of Westminster river frontage, desktop bake.
The Parliament is bmesh here, unwrapped and baked in Cycles; the tower comes from tower.py. One mesh, one atlas: tower on the left half, Parliament
on the right; colour and night light 2048 x 1024, packed ORM at half that.
Run: blender -b --python tools/landmarks/bigben/build_bigben.py    -> assets/models/source/bigben/bigben.hd.raw.glb
All coordinates below are authored in glTF space (Y up, metres); V() maps them to Blender (Z up)."""
import bpy, bmesh, math, os, sys, time, json, struct
import numpy as np
from mathutils import Vector, geometry

HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True; sys.path.insert(0, HERE)
import tower

OUT = os.path.abspath(os.path.join(HERE, '..', '..', '..', 'assets', 'models', 'source', 'bigben'))
TEX = os.path.join(OUT, 'tex')
os.makedirs(TEX, exist_ok=True)
SIZE = 1024
S, SL, GD, GL, DK = range(5)   # authoring slots
MATS = ['stone', 'slate', 'gold', 'glass', 'slit']
ROUGH = [.86, .55, .42, .16, .8]
METAL = [0, 0, .45, .8, 0]   # glass mirrors the sky: at 4% the river windows were black holes
STONE = ('#b2946e', '#cbae86')   # the tower's limestone, a little sootier
V = lambda x, y, z: Vector((x, -z, y))
TZ = 2.0  # tower axis z: its face stands just clear of the Parliament's buttresses
ELIZABETH_X, VICTORIA_X = 35.15, 4.05


def arch(uc, v0, w, h):
    sp = max(h - .95 * w, h * .5)
    return [(uc - w / 2, v0), (uc + w / 2, v0), (uc + w / 2, v0 + sp), (uc + .36 * w, v0 + sp + .45 * (h - sp)),
            (uc, v0 + h), (uc - .36 * w, v0 + sp + .45 * (h - sp)), (uc - w / 2, v0 + sp)]


class B:
    def __init__(s):
        s.bm = bmesh.new()

    def poly(s, pts, m, hint):
        q = [pts[0]]
        for p in pts[1:]:
            if max(abs(p[i] - q[-1][i]) for i in range(3)) > 1e-6: q.append(p)
        if len(q) > 1 and max(abs(q[0][i] - q[-1][i]) for i in range(3)) <= 1e-6: q.pop()
        if len(q) < 3: return
        try: f = s.bm.faces.new([s.bm.verts.new(V(*p)) for p in q])
        except ValueError: return
        f.material_index = m; f.normal_update()
        if f.normal.dot(V(*hint)) < 0: bmesh.ops.reverse_faces(s.bm, faces=[f])

    def box(s, cx, y0, cz, w, h, d, m=S, skip=()):
        x0, x1, z0, z1, y1 = cx - w / 2, cx + w / 2, cz - d / 2, cz + d / 2, y0 + h
        F = {'+x': ((1, 0, 0), [(x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)]),
             '-x': ((-1, 0, 0), [(x0, y0, z0), (x0, y1, z0), (x0, y1, z1), (x0, y0, z1)]),
             '+y': ((0, 1, 0), [(x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1)]),
             '-y': ((0, -1, 0), [(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)]),
             '+z': ((0, 0, 1), [(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]),
             '-z': ((0, 0, -1), [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0)])}
        for k, (n, p) in F.items():
            if k not in skip: s.poly(p, m, n)

    def frus(s, cx, y0, cz, a0, b0, a1, b1, h, m, top=False, bot=False):
        Bo = [(cx - a0, y0, cz - b0), (cx + a0, y0, cz - b0), (cx + a0, y0, cz + b0), (cx - a0, y0, cz + b0)]
        T = [(cx - a1, y0 + h, cz - b1), (cx + a1, y0 + h, cz - b1), (cx + a1, y0 + h, cz + b1), (cx - a1, y0 + h, cz + b1)]
        for i in range(4):
            j = (i + 1) % 4
            s.poly([Bo[i], Bo[j], T[j], T[i]], m, ((Bo[i][0] + Bo[j][0]) / 2 - cx, 0, (Bo[i][2] + Bo[j][2]) / 2 - cz))
        if top: s.poly(T, m, (0, 1, 0))
        if bot: s.poly(Bo, m, (0, -1, 0))

    def ring(s, cx, cz, o, i, y0, h, m, top=True, bot=True, ib=None):
        ib = ib or i; y1 = y0 + h
        C = lambda hx, hz, y: [(cx - hx, y, cz - hz), (cx + hx, y, cz - hz), (cx + hx, y, cz + hz), (cx - hx, y, cz + hz)]
        Ob, Ot, It, Ib = C(*o, y0), C(*o, y1), C(*i, y1), C(*ib, y0)
        for k in range(4):
            j = (k + 1) % 4
            s.poly([Ob[k], Ob[j], Ot[j], Ot[k]], m, ((Ob[k][0] + Ob[j][0]) / 2 - cx, 0, (Ob[k][2] + Ob[j][2]) / 2 - cz))
            if top: s.poly([Ot[k], Ot[j], It[j], It[k]], m, (0, 1, 0))
            if bot: s.poly([Ob[k], Ob[j], Ib[j], Ib[k]], m, (0, -1, 0))

    def wall(s, O, U, N, w, h, ops, m=S, depth=.25):
        """Planar wall w x h with pointed/round openings: ops = [(outline_uv, pane_mat|None, depth|None)]."""
        P = lambda u, v: (O[0] + U[0] * u, O[1] + v, O[2] + U[2] * u)
        outer = [(0, 0), (w, 0), (w, h), (0, h)]
        polys = [outer] + [o[0] for o in ops]
        flat = [p for pl in polys for p in pl]
        for a, b, c in geometry.tessellate_polygon([[Vector((u, v, 0)) for u, v in pl] for pl in polys]):
            s.poly([P(*flat[a]), P(*flat[b]), P(*flat[c])], m, N)
        for pts, pm, dp in ops:
            dp = dp or depth
            Q = lambda u, v, d: tuple(P(u, v)[i] - N[i] * d for i in range(3))
            cu = sum(p[0] for p in pts) / len(pts); cv = sum(p[1] for p in pts) / len(pts)
            for i in range(len(pts)):
                a, b = pts[i], pts[(i + 1) % len(pts)]
                du, dv = cu - (a[0] + b[0]) / 2, cv - (a[1] + b[1]) / 2
                s.poly([Q(*a, 0), Q(*b, 0), Q(*b, dp), Q(*a, dp)], m, (U[0] * du, dv, U[2] * du))
            if pm is not None: s.poly([Q(*p, dp) for p in pts], pm, N)

    def sides(s, cx, cz, hx, hz, y0, h, ops_fn, m=S, depth=.25):
        for N, U in tower.SIDES:
            wd = 2 * hx if N[2] else 2 * hz
            O = (cx + N[0] * hx - U[0] * wd / 2, y0, cz + N[2] * hz - U[2] * wd / 2)
            s.wall(O, U, N, wd, h, ops_fn(wd, N), m, depth)


def palace(b):
    X0, X1 = 5.6, 33.3; bw = (X1 - X0) / 10
    for sgn in (1, -1):
        N = (0, 0, sgn); U = (sgn, 0, 0)
        O = (X0 if sgn > 0 else X1, .8, 3.6 * sgn)
        ops = []
        for i in range(10):
            uc = (i + .5) * bw
            if sgn > 0 and i == 4: ops.append((arch(uc, .05, 1.5, 3.1), DK, None))
            else: ops += [(arch(uc + dx, .5, .62, 2.5), GL, None) for dx in (-.37, .37)]
            ops += [(arch(uc + dx, 3.4, .62, 2.4), GL, None) for dx in (-.37, .37)]
        b.wall(O, U, N, X1 - X0, 6.2, ops)
        zc = 3.6 * sgn
        b.box(20, 0, zc + .075 * sgn, 34.0, .8, .15, S, ['-y', '-z' if sgn > 0 else '+z'])             # plinth slab
        for i in range(1, 10):                                                                      # buttresses + pinnacles
            x = X0 + i * bw
            b.box(x, .8, zc + .2 * sgn, .7, 3.15, .4, S, ['-y', '-z' if sgn > 0 else '+z'])
            b.box(x, 3.95, zc + .15 * sgn, .5, 3.05, .3, S, ['-y', '-z' if sgn > 0 else '+z'])
            b.box(x, 7.0, zc + .2 * sgn, .34, 1.0, .34, S, ['-y'])
            b.frus(x, 8.0, zc + .2 * sgn, .17, .17, 0, 0, .8, S)
        for i in range(10):                                                                         # string courses between buttresses
            x = X0 + (i + .5) * bw
            b.box(x, 3.95, zc + .075 * sgn, bw - .5, .2, .15, S, ['-y', '-z' if sgn > 0 else '+z'])
        b.box(20, 7.0, zc - .1 * sgn + 0 * sgn, X1 - X0, 0.9, .5, S, ['-y'])                        # cornice + parapet block
        n = 15
        for i in range(n):
            b.box(X0 + (i + .5) * (X1 - X0) / n, 7.9, zc - .0 * sgn, .55, .5, .35, S, ['-y'])
    # roof (hipped between the pavilions) with lantern turrets
    b.poly([(X0, 7.9, 3.25), (X1, 7.9, 3.25), (X1, 10.2, 0), (X0, 10.2, 0)], SL, (0, 1, 1))
    b.poly([(X0, 7.9, -3.25), (X1, 7.9, -3.25), (X1, 10.2, 0), (X0, 10.2, 0)], SL, (0, 1, -1))
    for x in (9, 14.5, 20, 25.5, 30):
        b.box(x, 10.0, 0, .9, 1.3, .9, S, ['-y']); b.frus(x, 11.3, 0, .6, .6, 0, 0, 1.6, SL); b.frus(x, 12.9, 0, .05, .05, 0, 0, .35, GD)
    # end pavilions
    for cx, x0, x1 in ((VICTORIA_X, 2.5, 5.6), (ELIZABETH_X, 33.3, 37.0)):
        w = x1 - x0; behind = cx > 10   # the clock tower takes the front half of the eastern pavilion
        for sgn in ((-1,) if behind else (1, -1)):
            N = (0, 0, sgn); U = (sgn, 0, 0)
            ops = [(arch(w / 2, .5, 1.0, 2.6), GL, None), (arch(w / 2, 3.4, 1.0, 2.4), GL, None)]
            b.wall((x0 if sgn > 0 else x1, .8, 3.75 * sgn), U, N, w, 7.4, ops)
            b.box(cx, 8.2, 3.85 * sgn, w, .3, .2, S, ['-y'])
        for px_ in (x0 + .25, x1 - .25):
            for sz in ((-1,) if behind else (-1, 1)):
                b.box(px_, 8.5, sz * 3.65, .4, 1.1, .4, S, ['-y']); b.frus(px_, 9.6, sz * 3.65, .2, .2, 0, 0, .9, SL); b.frus(px_, 10.5, sz * 3.65, .04, .04, 0, 0, .3, GD)
        if cx < 10:
            b.poly([(x0, .8, 3.75), (x0, .8, -3.75), (x0, 8.2, -3.75), (x0, 8.2, 3.75)], S, (-1, 0, 0))
        else:
            b.poly([(x1, .8, 0), (x1, .8, -3.75), (x1, 8.2, -3.75), (x1, 8.2, 0)], S, (1, 0, 0))
        b.ring(cx, -1.9 if behind else 0, (1.85, 2.05 if behind else 3.95), (.01, .01) if behind else (1.55, 1.9), 8.2, .3, S)
    # Victoria-style tower on the western end
    cx = VICTORIA_X
    def vt(wd, N):
        return [(arch(wd / 2, .9, .95, 3.4), GL, None), (arch(wd / 2, 5.6, .95, 3.4), GL, None)]
    b.sides(cx, 0, 1.55, 1.9, 8.5, 12, vt)
    b.ring(cx, 0, (1.82, 2.17), (1.55, 1.9), 20.4, .4, S)
    for sx in (-1, 1):
        for sz in (-1, 1):
            b.box(cx + sx * 1.38, 8.5, sz * 1.72, .4, 11.9, .4, S, ['-y'])
            b.box(cx + sx * 1.62, 20.8, sz * 1.97, .3, .5, .3, S, ['-y']); b.frus(cx + sx * 1.62, 21.3, sz * 1.97, .15, .15, 0, 0, .7, GD)
    b.frus(cx, 20.8, 0, 1.62, 1.97, 0, 0, 3.2, SL)
    b.frus(cx, 24.0, 0, .06, .06, 0, 0, 2.5, GD)




def make():
    b = B(); palace(b); bm = b.bm
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    bm.loops.layers.uv.new('UVMap')
    me = bpy.data.meshes.new('BigBen_HD'); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new('BigBen_HD', me); bpy.context.scene.collection.objects.link(ob)
    for n in MATS: me.materials.append(bpy.data.materials.new(n))
    bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(35))
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=.004)
    bpy.ops.uv.pack_islands(margin=.006, rotate=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    return ob


# ---------------------------------------------------------------- baking the Parliament
def lin(h): return (*(float(c) for c in tower.srgb(h)), 1)


def mat_nodes(m, chan, img, idx):
    nt = m.node_tree; N = nt.nodes; Lk = nt.links; N.clear()
    out = N.new('ShaderNodeOutputMaterial'); em = N.new('ShaderNodeEmission'); Lk.new(em.outputs[0], out.inputs[0])
    it = N.new('ShaderNodeTexImage'); it.image = img; N.active = it; it.select = True
    def node(t, **k):
        x = N.new(t)
        for a, v in k.items(): setattr(x, a, v)
        return x
    def link(a, b_): Lk.new(a, b_)
    name = MATS[idx]
    if chan == 'RM':
        em.inputs['Color'].default_value = (1, ROUGH[idx], METAL[idx], 1); return
    tc = node('ShaderNodeTexCoord'); P = tc.outputs['Object']
    def noise(scale, detail, stretch=(1, 1, 1)):
        mp = node('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch; link(P, mp.inputs['Vector'])
        nz = node('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = scale; nz.inputs['Detail'].default_value = detail
        link(mp.outputs[0], nz.inputs['Vector']); return nz.outputs['Fac']
    def ramp(fac, c0, c1):
        r = node('ShaderNodeValToRGB'); r.color_ramp.elements[0].color = lin(c0); r.color_ramp.elements[1].color = lin(c1)
        link(fac, r.inputs['Fac']); return r.outputs['Color']
    def mul(a, b_):
        x = node('ShaderNodeMixRGB', blend_type='MULTIPLY'); x.inputs['Fac'].default_value = 1
        link(a, x.inputs['Color1']); link(b_, x.inputs['Color2']); return x.outputs['Color']
    zsep = node('ShaderNodeSeparateXYZ'); link(P, zsep.inputs[0]); Z = zsep.outputs['Z']
    def albedo():
        if name == 'slate': return ramp(noise(25, 4), '#7d7e7a', '#9a9b95')
        c = mul(ramp(noise(3, 6, (1, 1, .35)), *STONE), ramp(noise(45, 3), '#d8d8d8', '#ffffff'))
        d = node('ShaderNodeMath', operation='DIVIDE'); d.inputs[1].default_value = .5; link(Z, d.inputs[0])
        fr = node('ShaderNodeMath', operation='FRACT'); link(d.outputs[0], fr.inputs[0])
        lt = node('ShaderNodeMath', operation='LESS_THAN'); lt.inputs[1].default_value = .05; link(fr.outputs[0], lt.inputs[0])
        ma = node('ShaderNodeMath', operation='MULTIPLY_ADD'); ma.inputs[1].default_value = -.2; ma.inputs[2].default_value = 1; link(lt.outputs[0], ma.inputs[0])
        c = mul(c, ma.outputs[0])
        c = mul(c, ramp(noise(7, 5, (1, 1, .07)), '#c2b8a6', '#ffffff'))   # rain runs down the wall
        ao = node('ShaderNodeAmbientOcclusion', samples=8); ao.inputs['Distance'].default_value = .7   # and soot stays in the hollows
        return mul(c, ramp(ao.outputs['AO'], '#877a66', '#ffffff'))
    COL = {'slit': '#2b2a2c', 'gold': tower.COLOUR['gold'], 'glass': '#a3bac8'}
    if chan == 'ALB':
        if name in COL: em.inputs['Color'].default_value = lin(COL[name])
        else: link(albedo(), em.inputs['Color'])
    elif name == 'stone':   # night light: a faint flood on the walls, every window lit
        link(albedo(), em.inputs['Color'])
        mr = node('ShaderNodeMapRange'); mr.inputs[1].default_value = 0; mr.inputs[2].default_value = 12; mr.inputs[3].default_value = .15; mr.inputs[4].default_value = .10
        link(Z, mr.inputs[0]); link(mr.outputs[0], em.inputs['Strength'])
    else:
        glow = {'gold': (COL['gold'], .07), 'glass': ('#ffc46b', .5), 'slit': ('#ffc46b', .5)}.get(name, ('#000000', 0))
        em.inputs['Color'].default_value = lin(glow[0]); em.inputs['Strength'].default_value = glow[1]


def bake(ob, chan, btype, cs):
    img = bpy.data.images.new(f'bake_{chan}', SIZE, SIZE, alpha=False)
    img.colorspace_settings.name = cs
    for i, m in enumerate(ob.data.materials):
        m.use_nodes = True
        mat_nodes(m, chan if chan != 'AO' else 'RM', img, i)       # AO ignores shaders; only the active image node matters
    r = bpy.context.scene.render.bake
    r.margin = 8; r.margin_type = 'EXTEND'; r.use_clear = True
    bpy.ops.object.bake(type=btype)
    return np.array(img.pixels[:], np.float32).reshape(SIZE, SIZE, 4)[..., :3]


def save(px, name, cs):
    im = bpy.data.images.new(name, px.shape[1], px.shape[0], alpha=False); im.colorspace_settings.name = cs
    im.pixels.foreach_set(np.concatenate([px, np.ones((*px.shape[:2], 1))], -1).astype(np.float32).ravel())
    im.filepath_raw = os.path.join(TEX, f'hd_{name}.png'); im.file_format = 'PNG'; im.save(); return im.filepath_raw


def run():
    t0 = time.time()
    encode = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055).clip(0, 1)
    face = tower.sheet(TEX); face = [encode(face[0]), face[1].clip(0, 1), encode(face[2])]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.use_denoising = False
    sc.view_settings.view_transform = 'Standard'
    ob = make(); tw = tower.tower_object(ELIZABETH_X, TZ); parliament = sum(len(p.vertices) - 2 for p in ob.data.polygons)
    w = bpy.data.worlds.new('w'); sc.world = w; w.light_settings.distance = 5.0
    sc.cycles.samples = 24; alb = bake(ob, 'ALB', 'EMIT', 'sRGB'); sc.cycles.samples = 4; emi = bake(ob, 'EMI', 'EMIT', 'sRGB'); rm = bake(ob, 'RM', 'EMIT', 'Non-Color')
    sc.cycles.samples = 48; orm = np.stack([bake(ob, 'AO', 'AO', 'Non-Color')[..., 0], rm[..., 1], rm[..., 2]], -1)
    # verify: every lit pane must be emissive at its UV centre and shrunken corners
    uvd = ob.data.uv_layers.active.data; tot = {}; lit = {}
    for pl in ob.data.polygons:
        n = MATS[pl.material_index]
        if n not in ('glass', 'slit'): continue
        uvs = [uvd[i].uv for i in pl.loop_indices]; c = sum(uvs, uvs[0] * 0) / len(uvs)
        ok = all(emi[min(SIZE - 1, int((c[1] + .8 * (u[1] - c[1])) * SIZE)), min(SIZE - 1, int((c[0] + .8 * (u[0] - c[0])) * SIZE))].max() > .05 for u in [c] + uvs)
        tot[n] = tot.get(n, 0) + 1; lit[n] = lit.get(n, 0) + ok
    print('LITCHECK', {n: f'{lit[n]}/{tot[n]}' for n in tot})
    for l in uvd: l.uv.x = .5 + l.uv.x / 2
    half = lambda a: a.reshape(SIZE // 2, 2, SIZE, 2, 3).mean((1, 3))
    maps = [np.hstack(p) for p in zip(face, (alb, orm, emi))]
    albedo, packed, night = save(maps[0], 'albedo', 'sRGB'), save(half(maps[1]), 'orm', 'Non-Color'), save(maps[2], 'emissive', 'sRGB')
    # one mesh, one material: standard ORM packing
    ob.data.materials.clear(); tw.data.materials.clear(); bpy.ops.object.select_all(action='DESELECT'); tw.select_set(True); ob.select_set(True); bpy.context.view_layer.objects.active = ob; bpy.ops.object.join()
    m = bpy.data.materials.new('BigBenAtlas'); m.use_nodes = True; m.use_backface_culling = True; N = m.node_tree.nodes; L = m.node_tree.links; N.clear()
    out = N.new('ShaderNodeOutputMaterial'); pb = N.new('ShaderNodeBsdfPrincipled'); L.new(pb.outputs[0], out.inputs[0])
    def tx(path, cs):
        t = N.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(path); t.image.colorspace_settings.name = cs; return t
    ta, to, te = tx(albedo, 'sRGB'), tx(packed, 'Non-Color'), tx(night, 'sRGB')
    sep = N.new('ShaderNodeSeparateColor'); L.new(to.outputs['Color'], sep.inputs['Color'])
    L.new(ta.outputs['Color'], pb.inputs['Base Color']); L.new(sep.outputs['Green'], pb.inputs['Roughness']); L.new(sep.outputs['Blue'], pb.inputs['Metallic'])
    L.new(te.outputs['Color'], pb.inputs['Emission Color']); pb.inputs['Emission Strength'].default_value = 1.0
    ng = bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree'); ng.interface.new_socket('Occlusion', in_out='INPUT', socket_type='NodeSocketFloat')
    gn = N.new('ShaderNodeGroup'); gn.node_tree = ng; L.new(sep.outputs['Red'], gn.inputs['Occlusion'])
    ob.data.materials.append(m)
    for pl in ob.data.polygons: pl.material_index = 0
    glb = os.path.join(OUT, 'bigben.hd.raw.glb')
    bpy.ops.export_scene.gltf(filepath=glb, export_format='GLB', use_selection=True, export_yup=True, export_apply=True,
                              export_image_format='AUTO', export_cameras=False, export_lights=False)
    with open(glb, 'rb') as f: f.read(12); ln, _ = struct.unpack('<II', f.read(8)); j = json.loads(f.read(ln))
    box = next(a for a in j['accessors'] if 'min' in a and a['type'] == 'VEC3')
    return dict(tris=sum(len(p.vertices) - 2 for p in ob.data.polygons), parliament=parliament, min=[round(x, 3) for x in box['min']], max=[round(x, 3) for x in box['max']],
                images=len(j.get('images', [])), mats=[x['name'] for x in j['materials']], glb=glb, seconds=round(time.time() - t0, 1))


if __name__ == '__main__': print('RESULT', json.dumps(run(), indent=1))
