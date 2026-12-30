"""Shared by the landmarks whose walls are carved in full, photographed square-on and worn by a light model (Big Ben, Tower Bridge).

  Relief   collects polygons in face coordinates: u along the face, y up, d out of it; each carries an ink (a material number)
  shot()   photographs a Relief: which ink, which way it faces, how deep in a hollow, optionally how lamps light it
  the rest turns those passes into atlas maps and packs them into one glTF material"""
import bpy, math
import numpy as np
from mathutils import Vector, geometry

hw = lambda profile, y: float(np.interp(y, [p[0] for p in profile], [p[1] for p in profile]))


def srgb(h):
    c = np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)


def gothic(uc, y0, w, h, n=6):
    """Pointed arch, bottom left first."""
    rise = .866 * w; sp = max(h - rise, h * .3); k = (h - sp) / rise
    right = [(uc - w / 2 + w * math.cos(t), y0 + sp + k * w * math.sin(t)) for t in np.linspace(0, math.pi / 3, n)]
    return [(uc - w / 2, y0), (uc + w / 2, y0)] + right + [(2 * uc - u, y) for u, y in right[-2::-1]]


def circle(uc, yc, r, n=24):
    return [(uc + r * math.cos(2 * math.pi * i / n), yc + r * math.sin(2 * math.pi * i / n)) for i in range(n)]


class Relief:
    def __init__(s): s.v, s.f, s.m = [], [], []

    def face(s, pts, ink):
        n = len(s.v); s.v += [(u, -d, y) for u, y, d in pts]; s.f.append(list(range(n, n + len(pts)))); s.m.append(ink)

    def box(s, u0, u1, y0, y1, d, ink, back=.6):
        b = d - back
        s.face([(u0, y0, d), (u1, y0, d), (u1, y1, d), (u0, y1, d)], ink)
        s.face([(u0, y1, d), (u1, y1, d), (u1, y1, b), (u0, y1, b)], ink); s.face([(u0, y0, b), (u1, y0, b), (u1, y0, d), (u0, y0, d)], ink)
        s.face([(u0, y0, b), (u0, y0, d), (u0, y1, d), (u0, y1, b)], ink); s.face([(u1, y0, d), (u1, y0, b), (u1, y1, b), (u1, y1, d)], ink)

    def plate(s, outer, d, ink, holes=(), depth=.3, pane=None):
        """Flat outline at depth d with its edges, and its holes: reveals of `depth` and a pane at the back."""
        loops = [outer, *holes]; flat = [p for lp in loops for p in lp]
        for t in geometry.tessellate_polygon([[Vector((u, y, 0)) for u, y in lp] for lp in loops]):
            a, b, c = (flat[i] for i in t)
            if (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]) < 0: b, c = c, b
            s.face([(*a, d), (*b, d), (*c, d)], ink)
        for k, lp in enumerate(loops):
            for i in range(len(lp)):
                a, b = lp[i], lp[(i + 1) % len(lp)]
                if k: a, b = b, a
                s.face([(*a, d - depth), (*b, d - depth), (*b, d), (*a, d)], ink)
        if pane is not None:
            for k, lp in enumerate(holes): s.face([(*p, d - depth) for p in lp], pane[k] if isinstance(pane, list) else pane)

    def bar(s, a, b, w, d, ink, back=.3):
        du, dy = b[0] - a[0], b[1] - a[1]; l = math.hypot(du, dy) or 1; nu, ny = -dy / l * w / 2, du / l * w / 2
        s.plate([(a[0] - nu, a[1] - ny), (b[0] - nu, b[1] - ny), (b[0] + nu, b[1] + ny), (a[0] + nu, a[1] + ny)], d, ink, depth=back)

    def ring(s, uc, yc, r, w, d, ink, n=24): s.plate(circle(uc, yc, r, n), d, ink, [circle(uc, yc, r - w, n)], depth=.1)

    def ball(s, uc, yc, r, d, ink):
        for a, (h0, r0) in enumerate([(0, 1), (.5, .87), (.87, .5)]):
            h1, r1 = [(.5, .87), (.87, .5), (1, 0)][a]
            for i in range(10):
                p = lambda k, rr, hh: (uc + r * rr * math.cos(k * math.pi / 5), yc + r * rr * math.sin(k * math.pi / 5), d + r * hh)
                s.face([p(i, r0, h0), p(i + 1, r0, h0), p(i + 1, r1, h1), p(i, r1, h1)] if r1 else [p(i, r0, h0), p(i + 1, r0, h0), (uc, yc, d + r)], ink)

    def roll(s, u0, u1, y, r, d, ink, n=6):
        """Half-round moulding across the face: light on its back, shade under it."""
        p = [(y - r * math.cos(math.pi * i / n), d + r * math.sin(math.pi * i / n)) for i in range(n + 1)]
        for (ya, da), (yb, db) in zip(p, p[1:]): s.face([(u0, ya, da), (u1, ya, da), (u1, yb, db), (u0, yb, db)], ink)

    def lattice(s, uc, y0, w, h, n, d, ink=0, t=.1):
        for i in range(n):
            a, b = y0 + h * i / n, y0 + h * (i + 1) / n
            for q in (1, -1): s.bar((uc - q * w / 2, a), (uc + q * w / 2, b), t, d, ink)

    def slope(s, profile, ink):
        for (y0, a), (y1, b) in zip(profile, profile[1:]): s.face([(-a, y0, a), (a, y0, a), (b, y1, b), (-b, y1, b)], ink)

    def seams(s, profile, pitch, w, ink):
        k = int(profile[0][1] / pitch)
        for i in range(-k, k + 1):
            u = i * pitch
            for (y0, a), (y1, b) in zip(profile, profile[1:]):
                if abs(u) >= a - .05: break
                top = y1 if abs(u) <= b else y0 + (y1 - y0) * (a - abs(u)) / (a - b); dt = hw(profile, top)
                s.face([(u - w / 2, y0, a + .04), (u + w / 2, y0, a + .04), (u + w / 2, top, dt + .04), (u - w / 2, top, dt + .04)], ink)


def shot(relief, centre, width, height, y0, density, path, lamps=None):
    """Orthographic passes at `density` pixels per metre, aliased: ink (material), normal, near and far occlusion.
    lamps = [((u, y, d), watts, size)]: a fifth pass, `flood`, the light those lamps throw on the relief."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    me = bpy.data.meshes.new('face'); me.from_pydata(relief.v, [], relief.f); me.update()
    me.attributes.new('ink', 'FLOAT', 'FACE').data.foreach_set('value', np.array(relief.m, np.float32))
    ob = bpy.data.objects.new('face', me); sc = bpy.context.scene; sc.collection.objects.link(ob)
    mat = bpy.data.materials.new('pass'); mat.use_nodes = True; me.materials.append(mat); nt = mat.node_tree
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.use_denoising = False; sc.cycles.pixel_filter_type = 'BOX'; sc.cycles.filter_width = .01
    sc.render.film_transparent = True; sc.view_settings.view_transform = 'Raw'
    sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_depth = '32'; sc.render.image_settings.color_mode = 'RGBA'
    sc.render.resolution_x, sc.render.resolution_y = round(width * density), round(height * density)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
    cam.data.type = 'ORTHO'; cam.data.ortho_scale = max(width, height); cam.data.clip_end = 100
    cam.location = (centre, -50, y0 + height / 2); cam.rotation_euler = (math.pi / 2, 0, 0)
    out = {}
    for (u, y, d), watts, size in lamps or ():
        l = bpy.data.objects.new('lamp', bpy.data.lights.new('lamp', 'POINT')); l.data.energy = watts; l.data.shadow_soft_size = size; l.location = (u, -d, y); sc.collection.objects.link(l)
    for name, samples in (('ink', 1), ('normal', 1), ('near', 8), ('far', 8), *((('flood', 24),) if lamps else ())):
        nt.nodes.clear(); o = nt.nodes.new('ShaderNodeOutputMaterial'); e = nt.nodes.new('ShaderNodeEmission'); nt.links.new(e.outputs[0], o.inputs[0])
        if name == 'ink': a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'ink'; nt.links.new(a.outputs['Fac'], e.inputs['Color'])
        elif name == 'normal': a = nt.nodes.new('ShaderNodeNewGeometry'); v = nt.nodes.new('ShaderNodeVectorMath'); v.operation = 'MULTIPLY_ADD'; v.inputs[1].default_value = v.inputs[2].default_value = (.5, .5, .5); nt.links.new(a.outputs['Normal'], v.inputs[0]); nt.links.new(v.outputs[0], e.inputs['Color'])
        elif name == 'flood': a = nt.nodes.new('ShaderNodeBsdfDiffuse'); a.inputs['Color'].default_value = (1, 1, 1, 1); nt.links.new(a.outputs[0], o.inputs[0])
        else: a = nt.nodes.new('ShaderNodeAmbientOcclusion'); a.samples = 4; a.inputs['Distance'].default_value = {'near': .35, 'far': 2.2}[name]; nt.links.new(a.outputs['AO'], e.inputs['Color'])
        sc.cycles.samples = samples; sc.render.filepath = f'{path}_{name}.exr'; bpy.ops.render.render(write_still=True)
        im = bpy.data.images.load(f'{path}_{name}.exr'); im.colorspace_settings.name = 'Non-Color'
        px = np.empty(im.size[0] * im.size[1] * 4, np.float32); im.pixels.foreach_get(px); out[name] = px.reshape(im.size[1], im.size[0], 4)
    return out


def noise(shape, cells, rng):
    """Smooth value noise, cells = (rows, columns)."""
    g = rng.random((cells[0] + 2, cells[1] + 2)); y = np.linspace(0, cells[0], shape[0]); x = np.linspace(0, cells[1], shape[1])
    iy, ix = y.astype(int), x.astype(int); f = lambda t: t * t * (3 - 2 * t); fy, fx = f(y - iy)[:, None], f(x - ix)[None]
    a, b, c, d = g[iy][:, ix], g[iy][:, ix + 1], g[iy + 1][:, ix], g[iy + 1][:, ix + 1]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy


def shrink(a, over): h, w = a.shape[0] // over, a.shape[1] // over; return a[:h * over, :w * over].reshape(h, over, w, over, -1).mean((1, 3))


def bleed(a, cover, steps=48):
    """Spread colour into the empty parts, so that no mip mixes background into an edge."""
    a = a.copy(); have = cover.copy()
    for _ in range(steps):
        if have.all(): break
        tot = np.zeros_like(a); n = np.zeros(have.shape, np.float32)
        for ax, sh in ((0, 1), (0, -1), (1, 1), (1, -1)):
            m = np.roll(have, sh, ax); tot += np.roll(a, sh, ax) * m[..., None]; n += m
        new = ~have & (n > 0); a[new] = tot[new] / n[new][:, None]; have |= new
    return a


def save_map(px, path, cs):
    """Float image (rows from the bottom) -> PNG."""
    im = bpy.data.images.new('map', px.shape[1], px.shape[0], alpha=False); im.colorspace_settings.name = cs
    im.pixels.foreach_set(np.concatenate([px, np.ones((*px.shape[:2], 1))], -1).astype(np.float32).ravel())
    im.filepath_raw = path; im.file_format = 'PNG'; im.save(); return path


def atlas_material(name, albedo, packed, night):
    """One opaque material: colour, ORM (occlusion, roughness, metalness) and emissive from three image files."""
    m = bpy.data.materials.new(name); m.use_nodes = True; m.use_backface_culling = True; N = m.node_tree.nodes; L = m.node_tree.links; N.clear()
    out = N.new('ShaderNodeOutputMaterial'); pb = N.new('ShaderNodeBsdfPrincipled'); L.new(pb.outputs[0], out.inputs[0])
    def tx(path, cs):
        t = N.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(path); t.image.colorspace_settings.name = cs; return t
    ta, to, te = tx(albedo, 'sRGB'), tx(packed, 'Non-Color'), tx(night, 'sRGB')
    sep = N.new('ShaderNodeSeparateColor'); L.new(to.outputs['Color'], sep.inputs['Color'])
    L.new(ta.outputs['Color'], pb.inputs['Base Color']); L.new(sep.outputs['Green'], pb.inputs['Roughness']); L.new(sep.outputs['Blue'], pb.inputs['Metallic'])
    L.new(te.outputs['Color'], pb.inputs['Emission Color']); pb.inputs['Emission Strength'].default_value = 1.0
    ng = bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree'); ng.interface.new_socket('Occlusion', in_out='INPUT', socket_type='NodeSocketFloat')
    gn = N.new('ShaderNodeGroup'); gn.node_tree = ng; L.new(sep.outputs['Red'], gn.inputs['Occlusion'])
    return m
