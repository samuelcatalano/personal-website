# Step 1 of the pedestrian pack: Microsoft Rocketbox FBX (people and motion capture) -> plain arrays for pack.mjs.
# Run: blender -b --factory-startup -noaudio -P tools/npc/people/extract.py -- people|clips [name ...]
# Reads cast.json beside this file and the sources in assets/models/source/rocketbox (git-ignored); writes to its extract/ folder.
import json
import os
import sys

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.environ.get("RB_SRC", os.path.join(HERE, "../../../assets/models/source/rocketbox"))
OUT = os.path.join(SRC, "extract")
CAST = json.load(open(os.path.join(HERE, "cast.json")))
os.makedirs(OUT, exist_ok=True)

# The skeleton the site animates: [name, parent, Biped bone]; the files prefix the bone with the armature's own name (Bip01, children Bip02). The FBX files hang the thighs from the spine and the clavicles from the
# neck, but the capture moves the thighs with the pelvis and the clavicles with the chest: only these parents keep every bone length
# constant through a clip (0.0 mm; the FBX parents drift by up to 48 mm).
BONES = [
    ("com", -1, None), ("pelvis", 0, "Pelvis"), ("spine", 0, "Spine"), ("spine1", 2, "Spine1"), ("spine2", 3, "Spine2"),
    ("neck", 4, "Neck"), ("head", 5, "Head"),
    ("clavicle_l", 4, "L Clavicle"), ("upperarm_l", 7, "L UpperArm"), ("forearm_l", 8, "L Forearm"), ("hand_l", 9, "L Hand"),
    ("clavicle_r", 4, "R Clavicle"), ("upperarm_r", 11, "R UpperArm"), ("forearm_r", 12, "R Forearm"), ("hand_r", 13, "R Hand"),
    ("thigh_l", 1, "L Thigh"), ("calf_l", 15, "L Calf"), ("foot_l", 16, "L Foot"), ("toe_l", 17, "L Toe0"),
    ("thigh_r", 1, "R Thigh"), ("calf_r", 19, "R Calf"), ("foot_r", 20, "R Foot"), ("toe_r", 21, "R Toe0"),
]
IX = {b[0]: i for i, b in enumerate(BONES)}
TRACKS = len(BONES)
# Helper bones, driven at runtime (js/world/crowd-rig.js): the roll of an upper arm or thigh fades in from the shoulder or hip, the
# hand's roll spreads along the forearm, and two bones per hand close the fingers around a prop.
HELPERS = ["upperarm_base_l", "upperarm_base_r", "forearm_roll_l", "forearm_roll_r", "thigh_base_l", "thigh_base_r",
           "fingers_l", "fingertips_l", "fingers_r", "fingertips_r"]
for h in HELPERS:
    IX[h] = len(IX)
C = np.array([[1.0, 0, 0], [0, 0, 1.0], [0, -1.0, 0]])  # Blender (z up, facing -y) -> three.js (y up, facing +z); left stays at +x


def split(m):
    m = np.array(m)
    r = m[:3, :3]
    return C @ (r / np.linalg.norm(r, axis=0)), C @ m[:3, 3]


def quat(r):  # rotation matrix -> (x, y, z, w)
    k = np.array([[r[0, 0] - r[1, 1] - r[2, 2], 0, 0, 0], [r[1, 0] + r[0, 1], r[1, 1] - r[0, 0] - r[2, 2], 0, 0],
                  [r[2, 0] + r[0, 2], r[2, 1] + r[1, 2], r[2, 2] - r[0, 0] - r[1, 1], 0],
                  [r[2, 1] - r[1, 2], r[0, 2] - r[2, 0], r[1, 0] - r[0, 1], r[0, 0] + r[1, 1] + r[2, 2]]]) / 3.0
    _, v = np.linalg.eigh(k, UPLO="L")
    q = v[:, -1]
    return q if q[3] >= 0 else -q


def load(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.wm.fbx_import(filepath=path)
    return next(o for o in bpy.data.objects if o.type == "ARMATURE")


def find(name, folder):
    for root, _d, files in os.walk(os.path.join(SRC, folder)):
        for f in files:
            if f.split(".")[0] == name and f.lower().endswith(".fbx"):
                return os.path.join(root, f)
    raise FileNotFoundError(name)


FINGERS = [f"Finger{a}{b}" for a in range(5) for b in ("", "1", "2")]


# ---------------------------------------------------------------- clips
def clip(entry):
    arm = load(find(entry["name"], "Animations"))
    scene, action = bpy.context.scene, bpy.data.actions[0]
    f0, f1 = [int(round(x)) for x in action.frame_range]
    first = f0 + int(entry.get("from", 0) * 30)
    last = min(f1, f0 + int(entry["to"] * 30)) if "to" in entry else f1
    step = 30 // entry.get("fps", 30)
    frames = list(range(first, last + 1, step))
    rot, pos, hands = [], [], []
    for f in frames:
        scene.frame_set(f)
        world = [split(arm.matrix_world if b is None else arm.matrix_world @ arm.pose.bones[f"{arm.name} {b}"].matrix) for _n, _p, b in BONES]
        rot.append([r for r, _ in world])
        pos.append([p for _, p in world])
        hands.append([[split(arm.matrix_world @ arm.pose.bones[f"{arm.name} {s} {g}"].matrix)[0] for g in FINGERS] for s in "LR"])
    rot, pos = np.array(rot), np.array(pos)
    loop = entry.get("loop", True)
    n = len(frames) - 1 if loop else len(frames)  # a loop's last frame repeats its first
    t = np.arange(len(frames))[:, None]
    travel = pos[-1, 0] - pos[0, 0]
    travel[1] = 0
    drift = travel * t / max(1, len(frames) - 1)  # even travel leaves; the surge and sway of the hips stay
    com = pos[:, 0] - drift
    if entry.get("walk"):
        com[:, [0, 2]] -= com[:n, [0, 2]].mean(0)
    else:
        com[:, [0, 2]] -= com[0, [0, 2]] * 0 + pos[:n, [IX["foot_l"], IX["foot_r"]]][:, :, [0, 2]].mean((0, 1))  # stand over the feet
    local = np.empty((len(frames), TRACKS, 4))
    for i, (_n, p, _b) in enumerate(BONES):
        for k in range(len(frames)):
            local[k, i] = quat(rot[k, i] if p < 0 else rot[k, p].T @ rot[k, i])
    for k in range(1, len(frames)):  # same hemisphere from frame to frame, so the runtime can blend linearly
        flip = (local[k] * local[k - 1]).sum(-1) < 0
        local[k][flip] *= -1
    if loop:  # close the loop: the small end error spreads over the clip
        end = local[-1] * np.where((local[-1] * local[0]).sum(-1) < 0, -1, 1)[:, None]
        err, cerr = end - local[0], com[-1] - com[0]
        for k in range(len(frames)):
            w = k / (len(frames) - 1) - 0.5
            local[k] = local[k] * np.where((local[k] * local[0]).sum(-1) < 0, 1, 1)[:, None] - err * w * (np.abs(err).max() < 0.2)
            com[k] = com[k] - cerr * w
        local /= np.linalg.norm(local, axis=-1, keepdims=True)
    # planted feet: the toe or heel is low and still over the ground
    dt = step / 30
    contact = np.zeros(len(frames), np.uint8)
    for bit, side in ((1, "l"), (2, "r")):
        toe, heel = pos[:, IX["toe_" + side]], pos[:, IX["foot_" + side]]
        still = []
        for k in range(len(frames)):
            a, b = max(0, k - 1), min(len(frames) - 1, k + 1)
            still.append(min(np.hypot(*(toe[b] - toe[a])[[0, 2]]), np.hypot(*(heel[b] - heel[a])[[0, 2]])) / ((b - a) * dt))
        contact |= (((np.array(still) < 0.22) & (toe[:, 1] < toe[:, 1].min() + 0.035)) * bit).astype(np.uint8)
    base = f"clip_{entry['name']}"
    np.round(np.clip(local[:n], -1, 1) * 32767).astype("<i2").tofile(os.path.join(OUT, base + ".rot"))
    np.round(com[:n] * 10000).astype("<i2").tofile(os.path.join(OUT, base + ".com"))
    contact[:n].tofile(os.path.join(OUT, base + ".feet"))
    seconds = (len(frames) - 1) * dt
    leg = float(sum(np.linalg.norm(pos[0, IX[a]] - pos[0, IX[b]]) for a, b in (("thigh_l", "calf_l"), ("calf_l", "foot_l"))))  # the actor's leg: hip heights and speeds scale by it
    grip = [[quat((rot[len(frames) // 2, IX["hand_l" if s == 0 else "hand_r"]] if j % 3 == 0 else hands[len(frames) // 2][s][j - 1]).T
                  @ hands[len(frames) // 2][s][j]).tolist() for j in range(15)] for s in range(2)]
    meta = dict(name=entry["name"], frames=n, fps=30 // step, seconds=seconds, loop=loop, speed=float(np.hypot(travel[0], travel[2]) / seconds),
                leg=leg, grip=grip, contact=[float((contact[:n] & 1).mean()), float((contact[:n] >> 1).mean())])
    json.dump(meta, open(os.path.join(OUT, base + ".json"), "w"))
    print("CLIP", entry["name"], "frames", n, "fps", meta["fps"], "s", round(seconds, 2), "speed", round(meta["speed"], 3), "leg", round(leg, 3),
          "contact", np.round(meta["contact"], 2), flush=True)


# ---------------------------------------------------------------- people
def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def person(entry):
    arm = load(find(entry["name"], "Avatars"))
    ob = next(o for o in bpy.data.objects if o.type == "MESH")
    me = ob.data
    bind = [split(arm.matrix_world if b is None else arm.matrix_world @ arm.data.bones[f"{arm.name} {b}"].matrix_local) for _n, _p, b in BONES]
    finger = {s: [split(arm.matrix_world @ arm.data.bones[f"{arm.name} {s} {g}"].matrix_local) for g in FINGERS] for s in "LR"}
    # relaxed hands from the capture, baked into the bind pose: no per-finger bones at runtime
    grip = json.load(open(os.path.join(OUT, f"clip_{CAST['relaxedHands'][entry['kind']]}.json")))["grip"]
    relaxed = {}
    for si, s in enumerate("LR"):
        hr, hp = bind[IX["hand_" + s.lower()]]
        for j, g in enumerate(FINGERS):
            pr0, pp0 = (hr, hp) if j % 3 == 0 else finger[s][j - 1]
            pr, pp = (hr, hp) if j % 3 == 0 else relaxed[s, j - 1]
            r0, p0 = finger[s][j]
            x, y, z, w = grip[si][j]
            q = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                          [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
            relaxed[s, j] = (pr @ q, pp + pr @ (pr0.T @ (p0 - pp0)))
    names = {g.index: g.name.replace(arm.name + " ", "") for g in ob.vertex_groups}
    mw = np.array(ob.matrix_world)
    co = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get("co", co)
    co = (co.reshape(-1, 3) @ mw[:3, :3].T + mw[:3, 3]) @ C.T
    n_v = len(co)
    weight = np.zeros((n_v, len(IX)))
    move_r = np.tile(np.eye(3), (n_v, 1, 1)) * 0
    move_p = np.zeros((n_v, 3))
    biped = {b: i for i, (_n, _p, b) in enumerate(BONES) if b}
    face = 0
    for v in me.vertices:
        total = sum(g.weight for g in v.groups) or 1.0
        for g in v.groups:
            w, name = g.weight / total, names[g.group]
            if w <= 0:
                continue
            r, p = np.eye(3), np.zeros(3)
            if name[2:] in FINGERS:
                s, j = name[0], FINGERS.index(name[2:])
                r0, p0 = finger[s][j]
                r1, p1 = relaxed[s, j]
                r = r1 @ r0.T
                p = p1 - r @ p0
                low = s.lower()
                bone = f"hand_{low}" if j < 3 else f"fingers_{low}" if j % 3 == 0 else f"fingertips_{low}"
                weight[v.index, IX[bone]] += w
            else:
                if name not in biped:  # eyes, lids, brows, lips: the face does not move at street distance
                    face += 1
                weight[v.index, biped.get(name, IX["head"])] += w
            move_r[v.index] += w * r
            move_p[v.index] += w * p
    pos = np.einsum("vij,vj->vi", move_r, co) + move_p
    # spread the roll of the limbs
    for s in "lr":
        for bone, child, helper, a, b, at_end in ((f"upperarm_{s}", f"forearm_{s}", f"upperarm_base_{s}", 0.05, 0.85, False),
                                                 (f"thigh_{s}", f"calf_{s}", f"thigh_base_{s}", 0.0, 0.6, False),
                                                 (f"forearm_{s}", f"hand_{s}", f"forearm_roll_{s}", 0.15, 0.95, True)):
            p0, p1 = bind[IX[bone]][1], bind[IX[child]][1]
            along = (co - p0) @ (p1 - p0) / ((p1 - p0) @ (p1 - p0))
            k = smooth(a, b, along)
            share = k if at_end else 1 - k
            moved = weight[:, IX[bone]] * share
            weight[:, IX[helper]] += moved
            weight[:, IX[bone]] -= moved
    # triangles, one vertex per distinct (vertex, uv, normal, material)
    me.calc_loop_triangles()
    tri_loop = np.empty(len(me.loop_triangles) * 3, np.int64)
    me.loop_triangles.foreach_get("loops", tri_loop)
    tri_mat = np.array([t.material_index for t in me.loop_triangles])
    loop_v = np.empty(len(me.loops), np.int64)
    me.loops.foreach_get("vertex_index", loop_v)
    uv = np.empty(len(me.loops) * 2)
    me.uv_layers[0].data.foreach_get("uv", uv)
    uv = uv.reshape(-1, 2)
    nor = np.empty(len(me.loops) * 3)
    me.corner_normals.foreach_get("vector", nor)
    nm = np.linalg.inv(mw[:3, :3]).T
    nor = (nor.reshape(-1, 3) @ nm.T) @ C.T
    nor = np.einsum("vij,vj->vi", move_r[loop_v], nor)
    nor /= np.linalg.norm(nor, axis=1, keepdims=True) + 1e-12
    kind = [0 if m.name.endswith("_body") else 1 if m.name.endswith("_head") else 2 for m in me.materials]  # 2: hair cards
    loop_kind = np.zeros(len(me.loops), np.int64)
    loop_kind[tri_loop] = np.repeat(np.array(kind)[tri_mat], 3)
    key = np.column_stack([loop_v, np.round(uv * 8192), np.round(nor * 64), loop_kind]).astype(np.int64)[tri_loop]
    _u, first, index = np.unique(key, axis=0, return_index=True, return_inverse=True)
    pick = tri_loop[first]
    lv = loop_v[pick]
    top = np.argsort(-weight[lv], axis=1)[:, :4]
    w4 = np.take_along_axis(weight[lv], top, 1)
    w4 /= w4.sum(1, keepdims=True)
    w8 = np.floor(w4 * 255 + 0.5).astype(np.int64)
    w8[:, 0] += 255 - w8.sum(1)
    # bind frames: 23 captured bones, then the helpers
    helper = [bind[IX["upperarm_l"]], bind[IX["upperarm_r"]], bind[IX["forearm_l"]], bind[IX["forearm_r"]], bind[IX["thigh_l"]], bind[IX["thigh_r"]]]
    for s in "LR":
        for joint in (0, 1):  # knuckles, then the middle joints: the average pivot, turning about the middle finger's axis
            helper.append((relaxed[s, 6 + joint][0], np.mean([relaxed[s, 3 * f + joint][1] for f in range(1, 5)], axis=0)))
    frames = bind + helper
    base = f"person_{entry['name']}"
    pos[lv].astype("<f4").tofile(os.path.join(OUT, base + ".pos"))
    nor[pick].astype("<f4").tofile(os.path.join(OUT, base + ".nor"))
    uv[pick].astype("<f4").tofile(os.path.join(OUT, base + ".uv"))
    top.astype("<u1").tofile(os.path.join(OUT, base + ".joints"))
    w8.astype("<u1").tofile(os.path.join(OUT, base + ".weights"))
    loop_kind[pick].astype("<u1").tofile(os.path.join(OUT, base + ".kind"))
    index.reshape(-1).astype("<u4").tofile(os.path.join(OUT, base + ".index"))
    tex = os.path.join(os.path.dirname(find(entry["name"], "Avatars")), "../Textures")
    maps = {k: next((os.path.normpath(os.path.join(tex, f)) for f in sorted(os.listdir(tex)) if f.lower().endswith(k + ".tga")), None)
            for k in ("body_color", "head_color", "opacity_color")}
    meta = dict(name=entry["name"], vertices=int(len(pick)), triangles=int(len(tri_mat)), height=float(pos[:, 1].max()), hip=float(bind[0][1][1]),
                bones=[dict(q=quat(r).tolist(), p=p.tolist()) for r, p in frames], maps=maps, uv=[uv[pick].min(0).tolist(), uv[pick].max(0).tolist()])
    json.dump(meta, open(os.path.join(OUT, base + ".json"), "w"))
    print("PERSON", entry["name"], "v", meta["vertices"], "tris", meta["triangles"], "height", round(meta["height"], 3), "hip", round(meta["hip"], 3),
          "face influences", face, "uv", np.round(meta["uv"], 2).tolist(), flush=True)


what, only = sys.argv[sys.argv.index("--") + 1], set(sys.argv[sys.argv.index("--") + 2:])
for e in CAST["clips" if what == "clips" else "people"]:
    if not only or e["name"] in only:
        (clip if what == "clips" else person)(e)
json.dump(dict(bones=[b[0] for b in BONES] + HELPERS, parents=[b[1] for b in BONES], tracks=TRACKS), open(os.path.join(OUT, "skeleton.json"), "w"))
