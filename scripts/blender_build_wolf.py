"""
V6.5 Blender 5.3+ High-Craft Shadow Briar Wolf Generator (`.glb`).
Analytical 2-Bone IK (step=1, 30fps) + Elastic Spine Coil/Stretch + Packed 512x512 Painterly Fur UV Texture!
"""

from __future__ import annotations

import math
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import numpy as np
import bpy
import bmesh
from mathutils import Euler, Matrix, Quaternion, Vector

ROOT = Path("/Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings")
OUT_PATH = ROOT / "public/assets/v6/models/wolf_briar.glb"
ARTIFACT_DIR = Path("/Users/thienlehoang/.gemini/antigravity/brain/c5f1e8ca-fb43-4f2e-9933-80083cce72b1")


def clear_scene() -> None:
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    for col in list(bpy.data.collections):
        bpy.data.collections.remove(col)
    for blks in (bpy.data.meshes, bpy.data.armatures, bpy.data.materials, bpy.data.actions, bpy.data.images, bpy.data.cameras, bpy.data.lights):
        for b in list(blks):
            if b.users == 0:
                blks.remove(b)
    if not bpy.context.scene.collection.children:
        bpy.context.scene.collection.children.link(bpy.data.collections.new("Collection"))


def _smooth_fur_noise(rng: np.random.Generator, gh: int, gw: int, size: int) -> np.ndarray:
    grid = rng.normal(0.0, 1.0, (gh, gw)).astype(np.float32)
    yy = np.linspace(0, gh - 1.001, size, dtype=np.float32)
    xx = np.linspace(0, gw - 1.001, size, dtype=np.float32)
    yi = np.floor(yy).astype(np.int32)
    xi = np.floor(xx).astype(np.int32)
    yf = (yy - yi)[:, None]
    xf = (xx - xi)[None, :]
    y1 = np.minimum(yi + 1, gh - 1)
    x1 = np.minimum(xi + 1, gw - 1)
    top = grid[yi[:, None], xi[None, :]] * (1.0 - xf) + grid[yi[:, None], x1[None, :]] * xf
    bot = grid[y1[:, None], xi[None, :]] * (1.0 - xf) + grid[y1[:, None], x1[None, :]] * xf
    return top * (1.0 - yf) + bot * yf


def gen_wolf_fur_tex(size: int = 512) -> bpy.types.Image:
    yy, xx = np.indices((size, size), dtype=np.float32)
    u = xx / max(1, size - 1)
    v = yy / max(1, size - 1)
    wx = u * 3.40 - 1.90
    wz = v * 1.95
    t_up = np.clip((wz - 0.50) / 0.90, 0.0, 1.0)[..., None]
    bot = np.array([0.05, 0.04, 0.10])
    top = np.array([0.26, 0.24, 0.38])
    rgb = bot * (1.0 - t_up) + top * t_up
    # Silky anisotropic painted fur brushstrokes (zero diagonal waffle!)
    rng = np.random.default_rng(77)
    nb = _smooth_fur_noise(rng, 24, 6, size)
    nm = _smooth_fur_noise(rng, 58, 12, size)
    nf = _smooth_fur_noise(rng, 128, 22, size)
    stroke = nb * 0.025 + nm * 0.018 + nf * 0.012
    rgb = np.clip(rgb + stroke[..., None], 0.0, 1.0)
    # Subtle glowing teal-violet briar veins across muscular shoulders
    vd = np.abs((wz - 1.04) - 0.1 * np.sin((wx - 0.25) * 9.0))
    vm = np.clip((0.024 - vd) / 0.024, 0.0, 1.0) * np.clip(1.0 - np.abs(wx - 0.2) / 0.55, 0.0, 1.0)
    rgb = np.clip(rgb + np.array([0.22, 0.58, 0.48]) * (vm[..., None] * 0.52), 0.0, 1.0)
    rgba = np.ones((size, size, 4), dtype=np.float32)
    rgba[:, :, :3] = rgb
    im = bpy.data.images.new("fur_tex_wolf", width=size, height=size, alpha=False)
    im.pixels.foreach_set(rgba.ravel())
    im.pack()
    return im


def make_tex_mat(name, img, roughness=0.74, em=None, em_str=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    t = nt.nodes.new("ShaderNodeTexImage")
    t.image = img
    nt.links.new(t.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = roughness
    if em and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = em
        bsdf.inputs["Emission Strength"].default_value = em_str
    return m


def make_solid_mat(name, col, roughness=0.2, em=None, em_str=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = col
    bsdf.inputs["Roughness"].default_value = roughness
    if em and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = em
        bsdf.inputs["Emission Strength"].default_value = em_str
    return m


def add_loft(bm, sections, ring_verts=14, z_squash_bot=1.0):
    rings, created = [], []
    n = len(sections)
    for i, (cx, cy, cz, ry, rz) in enumerate(sections):
        c = Vector((cx, cy, cz))
        if i == 0:
            t = (Vector(sections[1][:3]) - c).normalized()
        elif i == n - 1:
            t = (c - Vector(sections[i - 1][:3])).normalized()
        else:
            t = (Vector(sections[i + 1][:3]) - Vector(sections[i - 1][:3])).normalized()
        up_ref = Vector((0, 0, 1)) if abs(t.z) < 0.92 else Vector((1, 0, 0))
        sy = up_ref.cross(t).normalized()
        if sy.y < 0:
            sy = -sy
        lu = t.cross(sy).normalized()
        if lu.z < 0 and abs(t.z) < 0.7:
            lu = -lu
        ring = []
        for k in range(ring_verts):
            a = (k / ring_verts) * math.tau
            ca, sa = math.cos(a), math.sin(a)
            us = rz * (z_squash_bot if sa < 0 else 1.0)
            v = bm.verts.new(c + sy * (ca * ry) + lu * (sa * us))
            ring.append(v)
            created.append(v)
        rings.append(ring)
    for i in range(n - 1):
        r0, r1 = rings[i], rings[i + 1]
        for k in range(ring_verts):
            k1 = (k + 1) % ring_verts
            bm.faces.new((r0[k], r0[k1], r1[k1], r1[k]))
    t0 = (Vector(sections[1][:3]) - Vector(sections[0][:3])).normalized()
    vc0 = bm.verts.new(Vector(sections[0][:3]) - t0 * min(sections[0][3], sections[0][4]) * 0.4)
    t1 = (Vector(sections[-1][:3]) - Vector(sections[-2][:3])).normalized()
    vc1 = bm.verts.new(Vector(sections[-1][:3]) + t1 * min(sections[-1][3], sections[-1][4]) * 0.4)
    created.extend([vc0, vc1])
    for k in range(ring_verts):
        k1 = (k + 1) % ring_verts
        bm.faces.new((rings[0][k1], rings[0][k], vc0))
        bm.faces.new((rings[-1][k], rings[-1][k1], vc1))
    return created


def assign_mat(bm, verts, idx):
    vs = set(verts)
    for f in bm.faces:
        if all(v in vs for v in f.verts):
            f.material_index = idx


def apply_side_uvs(mesh):
    uv = mesh.uv_layers.new(name="UVMap")
    for poly in mesh.polygons:
        for li in poly.loop_indices:
            v = mesh.vertices[mesh.loops[li].vertex_index].co
            uv.data[li].uv = (max(0.002, min(0.998, (v.x + 1.90) / 3.40)), max(0.002, min(0.998, v.z / 1.95)))


def build_wolf():
    img = gen_wolf_fur_tex(512)
    mat_fur = make_tex_mat("wolf_fur", img, roughness=0.76, em=(0.14, 0.08, 0.28, 1.0), em_str=0.08)
    mat_briar = make_solid_mat("wolf_briar", (0.16, 0.42, 0.34, 1.0), roughness=0.58, em=(0.24, 0.72, 0.56, 1.0), em_str=0.25)
    mat_eye = make_solid_mat("wolf_eye", (0.94, 0.32, 1.0, 1.0), roughness=0.08, em=(0.95, 0.30, 1.0, 1.0), em_str=3.4)
    mat_fang = make_solid_mat("wolf_fang", (0.92, 0.92, 0.98, 1.0), roughness=0.28)
    mat_pupil = make_solid_mat("wolf_pupil", (0.04, 0.01, 0.08, 1.0), roughness=0.18)

    bm = bmesh.new()
    part_groups: List[Tuple[List, str]] = []

    def track(verts, tag: str):
        part_groups.append((verts, tag))
        return verts

    assign_mat(bm, track(add_loft(bm, [
        (-0.82, 0.0, 0.92, 0.12, 0.13),
        (-0.68, 0.0, 0.98, 0.22, 0.24),
        (-0.46, 0.0, 1.00, 0.24, 0.27),
        (-0.18, 0.0, 0.93, 0.20, 0.22),
        (0.12, 0.0, 0.97, 0.25, 0.29),
        (0.42, 0.0, 1.07, 0.29, 0.35),
        (0.68, 0.0, 1.20, 0.22, 0.25),
        (0.88, 0.0, 1.29, 0.21, 0.22),
        (1.04, 0.0, 1.28, 0.19, 0.18),
        (1.20, 0.0, 1.22, 0.11, 0.11),
        (1.34, 0.0, 1.19, 0.068, 0.066),
    ], ring_verts=16, z_squash_bot=0.9), "body"), 0)

    assign_mat(bm, track(add_loft(bm, [
        (0.32, 0.0, 0.88, 0.22, 0.22),
        (0.56, 0.0, 0.96, 0.25, 0.24),
        (0.76, 0.0, 1.12, 0.18, 0.18),
    ], ring_verts=12), "body"), 0)

    assign_mat(bm, track(add_loft(bm, [
        (0.96, 0.0, 1.14, 0.105, 0.06),
        (1.16, 0.0, 1.10, 0.08, 0.048),
        (1.31, 0.0, 1.09, 0.048, 0.03),
    ], ring_verts=10), "jaw"), 0)

    for ys in (-0.046, 0.046):
        fr = bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=0.017, radius2=0.002, depth=0.068)
        for v in fr["verts"]:
            v.co = Vector((v.co.x + 1.26, v.co.y + ys, -v.co.z + 1.158))
        assign_mat(bm, track(fr["verts"], "head"), 3)

    for ys in (-1.0, 1.0):
        er = bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=8, radius=0.056)
        for v in er["verts"]:
            v.co = Vector((v.co.x * 1.28 + 1.05, v.co.y * 0.56 + ys * 0.150, v.co.z * 0.68 + 1.315))
        assign_mat(bm, track(er["verts"], "head"), 2)

        pr = bmesh.ops.create_uvsphere(bm, u_segments=8, v_segments=6, radius=0.022)
        for v in pr["verts"]:
            v.co = Vector((v.co.x * 0.45 + 1.072, v.co.y * 0.48 + ys * 0.175, v.co.z * 1.25 + 1.315))
        assign_mat(bm, track(pr["verts"], "head"), 4)

    for s_tag, ys in (("ear_L", -1.0), ("ear_R", 1.0)):
        assign_mat(bm, track(add_loft(bm, [
            (0.90, ys * 0.115, 1.40, 0.055, 0.08),
            (0.84, ys * 0.145, 1.54, 0.038, 0.052),
            (0.76, ys * 0.16, 1.66, 0.015, 0.018),
        ], ring_verts=8), s_tag), 0)

    for sx, sz, lean, h_sp in [
        (0.56, 1.35, -0.18, 0.22),
        (0.36, 1.34, -0.22, 0.26),
        (0.14, 1.24, -0.22, 0.20),
        (-0.14, 1.16, -0.24, 0.18),
        (-0.42, 1.20, -0.24, 0.17),
    ]:
        for ys in (-0.06, 0.06):
            assign_mat(bm, track(add_loft(bm, [
                (sx, ys, sz - 0.05, 0.048, 0.062),
                (sx + lean * 0.5, ys * 1.15, sz + h_sp * 0.52, 0.028, 0.034),
                (sx + lean, ys * 1.2, sz + h_sp, 0.01, 0.012),
            ], ring_verts=7), "body"), 1)

    for side, ys in (("L", -1.0), ("R", 1.0)):
        fy = ys * 0.158
        assign_mat(bm, track(add_loft(bm, [
            (0.46, fy, 0.98, 0.125, 0.155),
            (0.40, fy, 0.64, 0.092, 0.105),
            (0.44, fy, 0.34, 0.070, 0.074),
            (0.48, fy, 0.14, 0.058, 0.060),
            (0.56, fy, 0.052, 0.088, 0.052),
        ], ring_verts=12, z_squash_bot=0.72), f"front_{side}"), 0)

        hy = ys * 0.165
        assign_mat(bm, track(add_loft(bm, [
            (-0.50, hy, 0.98, 0.145, 0.18),
            (-0.36, hy, 0.64, 0.108, 0.125),
            (-0.64, hy, 0.36, 0.070, 0.078),
            (-0.60, hy, 0.14, 0.058, 0.060),
            (-0.52, hy, 0.052, 0.088, 0.052),
        ], ring_verts=12, z_squash_bot=0.72), f"hind_{side}"), 0)

    assign_mat(bm, track(add_loft(bm, [
        (-0.76, 0.0, 0.94, 0.12, 0.13),
        (-1.08, 0.0, 0.87, 0.18, 0.19),
        (-1.38, 0.0, 0.82, 0.16, 0.17),
        (-1.66, 0.0, 0.78, 0.085, 0.085),
        (-1.82, 0.0, 0.76, 0.032, 0.032),
    ], ring_verts=12), "tail"), 0)

    bm.verts.ensure_lookup_table()
    bm.verts.index_update()
    vert_tags: Dict[int, str] = {}
    for verts, tag in part_groups:
        for v in verts:
            vert_tags[v.index] = tag

    min_z = min(v.co.z for v in bm.verts)
    for v in bm.verts:
        v.co.z -= min_z
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    mesh = bpy.data.meshes.new("WolfMesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("Wolf_Briar", mesh)
    bpy.context.scene.collection.objects.link(obj)
    for m in (mat_fur, mat_briar, mat_eye, mat_fang, mat_pupil):
        obj.data.materials.append(m)
    for poly in obj.data.polygons:
        poly.use_smooth = True

    arm_d = bpy.data.armatures.new("WolfArm")
    arm_o = bpy.data.objects.new("WolfArmature", arm_d)
    bpy.context.scene.collection.objects.link(arm_o)
    bpy.context.view_layer.objects.active = arm_o
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_d.edit_bones

    def mk(name, h, t, parent=None):
        b = eb.new(name)
        b.head = Vector(h)
        b.tail = Vector(t)
        b.roll = 0.0
        if parent:
            b.parent = eb[parent]
        return b

    mk("Root", (0, 0, 0), (0, 0, 0.28))
    mk("Pelvis", (-0.54, 0, 0.98), (-0.22, 0, 0.95), "Root")
    mk("Spine_01", (-0.22, 0, 0.95), (0.12, 0, 0.96), "Pelvis")
    mk("Spine_02", (0.12, 0, 0.96), (0.42, 0, 1.07), "Spine_01")
    mk("Chest", (0.42, 0, 1.07), (0.68, 0, 1.20), "Spine_02")
    mk("Neck", (0.68, 0, 1.20), (0.90, 0, 1.29), "Chest")
    mk("Head", (0.90, 0, 1.29), (1.30, 0, 1.22), "Neck")
    mk("Jaw", (1.00, 0, 1.15), (1.30, 0, 1.09), "Head")
    mk("Ear_L", (0.89, -0.115, 1.40), (0.76, -0.16, 1.66), "Head")
    mk("Ear_R", (0.89, 0.115, 1.40), (0.76, 0.16, 1.66), "Head")
    for i, (x0, z0, x1, z1) in enumerate([
        (-0.76, 0.95, -1.04, 0.88),
        (-1.04, 0.88, -1.32, 0.82),
        (-1.32, 0.82, -1.58, 0.78),
        (-1.58, 0.78, -1.82, 0.76),
    ]):
        mk(f"Tail_0{i + 1}", (x0, 0, z0), (x1, 0, z1), "Pelvis" if i == 0 else f"Tail_0{i}")

    for s, ys in [("L", -1.0), ("R", 1.0)]:
        fy = ys * 0.158
        mk(f"FrontUpper_{s}", (0.46, fy, 0.98), (0.40, fy, 0.64), "Chest")
        mk(f"FrontLower_{s}", (0.40, fy, 0.64), (0.48, fy, 0.14), f"FrontUpper_{s}")
        mk(f"FrontPaw_{s}", (0.48, fy, 0.14), (0.59, fy, 0.02), f"FrontLower_{s}")
        hy = ys * 0.165
        mk(f"HindUpper_{s}", (-0.50, hy, 0.98), (-0.36, hy, 0.64), "Pelvis")
        mk(f"HindLower_{s}", (-0.36, hy, 0.64), (-0.60, hy, 0.14), f"HindUpper_{s}")
        mk(f"HindPaw_{s}", (-0.60, hy, 0.14), (-0.48, hy, 0.02), f"HindLower_{s}")

    segs = {b.name: (b.head.copy(), b.tail.copy()) for b in eb if b.name != "Root"}
    bpy.ops.object.mode_set(mode="OBJECT")
    obj.parent = arm_o
    vgs = {n: obj.vertex_groups.new(name=n) for n in segs}

    def sd(p, a, b):
        ab = b - a
        l2 = ab.length_squared
        t = 0.0 if l2 < 1e-6 else max(0.0, min(1.0, (p - a).dot(ab) / l2))
        return (p - (a + ab * t)).length

    spine = ["Pelvis", "Spine_01", "Spine_02", "Chest", "Neck", "Head"]
    tails = [f"Tail_0{i}" for i in range(1, 5)]
    # Exact part-locked weights BEFORE Subsurf (ZERO belly spikes forever!)
    for v in obj.data.vertices:
        p = v.co
        tag = vert_tags.get(v.index, "body")
        if tag == "head":
            vgs["Head"].add([v.index], 1.0, "REPLACE")
            continue
        if tag == "jaw":
            vgs["Jaw"].add([v.index], 1.0, "REPLACE")
            continue
        if tag == "ear_L":
            vgs["Ear_L"].add([v.index], 1.0, "REPLACE")
            continue
        if tag == "ear_R":
            vgs["Ear_R"].add([v.index], 1.0, "REPLACE")
            continue
        if tag == "tail":
            cand, sig = (["Pelvis"] + tails if p.x > -0.84 else tails), 0.24
        elif tag in ("front_L", "front_R"):
            s = tag[-1]
            cand, sig = ([f"FrontUpper_{s}", f"FrontLower_{s}", f"FrontPaw_{s}"] + (["Chest"] if p.z > 0.80 else [])), 0.16
        elif tag in ("hind_L", "hind_R"):
            s = tag[-1]
            cand, sig = ([f"HindUpper_{s}", f"HindLower_{s}", f"HindPaw_{s}"] + (["Pelvis"] if p.z > 0.80 else [])), 0.17
        else:
            cand, sig = list(spine), 0.26
        ws = sorted([(n, math.exp(-((sd(p, *segs[n]) / sig) ** 2))) for n in cand], key=lambda x: x[1], reverse=True)[:3]
        tot = sum(w for _, w in ws) or 1.0
        for n, w in ws:
            if w / tot > 0.01:
                vgs[n].add([v.index], w / tot, "REPLACE")

    sub = obj.modifiers.new("Subsurf", "SUBSURF")
    sub.levels = 1
    sub.render_levels = 2
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=sub.name)
    am = obj.modifiers.new("Armature", "ARMATURE")
    am.object = arm_o
    apply_side_uvs(obj.data)
    return arm_o, obj


def build_wolf_anims(arm_o):
    bpy.context.view_layer.objects.active = arm_o
    bpy.ops.object.mode_set(mode="POSE")
    pbs = arm_o.pose.bones
    r3 = {pb.name: pb.bone.matrix_local.to_3x3() for pb in pbs}
    rest_ang, bone_len = {}, {}
    for pb in pbs:
        pb.rotation_mode = "QUATERNION"
        v = pb.bone.tail_local - pb.bone.head_local
        rest_ang[pb.name] = math.atan2(v.x, -v.z)
        bone_len[pb.name] = v.length

    def rot(name, ry, rz=0.0):
        pb = pbs.get(name)
        if not pb:
            return
        m = Matrix.Rotation(ry, 3, "Y") @ Matrix.Rotation(rz, 3, "Z")
        pb.rotation_quaternion = (r3[name].inverted() @ m @ r3[name]).to_quaternion()

    def loc(dx=0.0, dy=0.0, dz=0.0):
        pbs["Pelvis"].location = r3["Pelvis"].inverted() @ Vector((dx, dy, dz))

    def reset():
        for pb in pbs:
            pb.rotation_quaternion = Quaternion((1, 0, 0, 0))
            pb.location = Vector((0, 0, 0))

    def key(f):
        for pb in pbs:
            pb.keyframe_insert(data_path="rotation_quaternion", frame=f)
        pbs["Pelvis"].keyframe_insert(data_path="location", frame=f)

    def ik(kind, side, tx, tz, parent_y, paw_ang):
        un, ln, pn = f"{kind}Upper_{side}", f"{kind}Lower_{side}", f"{kind}Paw_{side}"
        L1, L2 = bone_len[un], bone_len[ln]
        s = arm_o.matrix_world @ pbs[un].head
        dx, dz = tx - s.x, tz - s.z
        d = max(abs(L1 - L2) + 0.02, min(L1 + L2 - 0.015, math.hypot(dx, dz)))
        base = math.atan2(dx, -dz)
        a = math.acos(max(-1.0, min(1.0, (L1 * L1 + d * d - L2 * L2) / (2.0 * L1 * d))))
        au = base + (-1.0 if kind == "Front" else 1.0) * a
        mx, mz = s.x + L1 * math.sin(au), s.z - L1 * math.cos(au)
        al = math.atan2(tx - mx, -(tz - mz))
        wu, wl, wp = -(au - rest_ang[un]), -(al - rest_ang[ln]), -(paw_ang - rest_ang[pn])
        rot(un, wu - parent_y)
        rot(ln, wl - wu)
        rot(pn, wp - wl)

    def ftraj(u, cx, stride, lh, se, is_f):
        u = u % 1.0
        xf, xb = cx + stride * 0.5, cx - stride * 0.5
        if u < se:
            s = u / se
            return xf + (xb - xf) * s, 0.10 + max(0.0, (s - 0.86) / 0.14) * 0.06, 1.48 - max(0.0, (s - 0.82) / 0.18) * 0.55
        s = (u - se) / (1.0 - se)
        return xb + (xf - xb) * (0.5 - 0.5 * math.cos(s * math.pi)), 0.10 + math.sin(s * math.pi) * lh, 1.48 - math.sin(s * math.pi) * (0.90 if is_f else 0.70)

    def spine_fn(pel, s1, s2, ch, nk, hd, jaw=0.0, pz=0.0, px=0.0):
        loc(dx=px, dz=pz)
        rot("Pelvis", pel)
        rot("Spine_01", s1)
        rot("Spine_02", s2)
        rot("Chest", ch)
        rot("Neck", nk)
        rot("Head", hd)
        rot("Jaw", jaw)
        bpy.context.view_layer.update()
        return pel, pel + s1 + s2 + ch

    def push(name, frames, fn):
        act = bpy.data.actions.new(name)
        if not arm_o.animation_data:
            arm_o.animation_data_create()
        arm_o.animation_data.action = act
        for f in range(0, frames + 1):
            reset()
            fn(f / max(1, frames))
            key(f)
        trk = arm_o.animation_data.nla_tracks.new()
        trk.name = name
        st = trk.strips.new(name, 0, act)
        st.action_frame_start = 0
        st.action_frame_end = frames
        arm_o.animation_data.action = None

    def anim_idle(t):
        p = t * math.tau
        py, cy = spine_fn(math.sin(p) * 0.025, math.sin(p - 0.3) * 0.03, 0.0, -math.sin(p) * 0.035, 0.08, -0.04, 0.08 + math.sin(p) * 0.05, math.sin(p) * 0.02)
        ik("Front", "L", 0.48, 0.10, cy, 1.48)
        ik("Front", "R", 0.42, 0.10, cy, 1.48)
        ik("Hind", "L", -0.54, 0.10, py, 1.48)
        ik("Hind", "R", -0.46, 0.10, py, 1.48)
        for i in range(4):
            rot(f"Tail_0{i + 1}", math.sin(p - i * 0.55) * 0.16)

    def anim_patrol(t):
        p = t * math.tau
        py, cy = spine_fn(math.sin(p) * 0.06, -math.sin(p - 0.3) * 0.08, math.sin(p - 0.6) * 0.06, -math.sin(p - 0.9) * 0.06, 0.16, -0.10, 0.12, math.sin(p * 2.0) * 0.035 - 0.05)
        for k, s, uo, cx, is_f in [("Hind", "L", 0.0, -0.50, False), ("Front", "L", 0.25, 0.46, True), ("Hind", "R", 0.5, -0.50, False), ("Front", "R", 0.75, 0.46, True)]:
            px, pz, pa = ftraj(t + uo, cx, 0.68, 0.24, 0.60, is_f)
            ik(k, s, px, pz, cy if is_f else py, pa)
        for i in range(4):
            rot(f"Tail_0{i + 1}", math.sin(p - i * 0.55) * 0.18)

    def anim_chase(t):
        p = t * math.tau
        coil = math.sin(p)
        # Convex arch on coil (+1), sleek stretched gallop on flight (-1)
        py, cy = spine_fn(-coil * 0.20, coil * 0.12, coil * 0.14, coil * 0.10, -0.10 - coil * 0.18, 0.08 + coil * 0.08, 0.30 + max(0.0, -coil) * 0.14, 0.06 - coil * 0.04 + max(0.0, -coil) * 0.06)
        for side, ph_off in [("L", 0.0), ("R", 0.14)]:
            pf = p - ph_off
            px = 0.56 - 0.38 * math.sin(pf)
            pz = 0.10 + 0.20 * (0.5 - 0.5 * math.cos(pf)) + 0.08 * max(0.0, -math.sin(pf))
            pa = 1.48 - 0.62 * max(0.0, -math.cos(pf)) + 0.25 * max(0.0, -math.sin(pf))
            ik("Front", side, px, pz, cy, pa)
        for side, ph_off in [("L", 0.0), ("R", 0.14)]:
            ph = p - ph_off
            px = -0.52 + 0.38 * math.sin(ph)
            pz = 0.10 + 0.16 * (0.5 + 0.5 * math.cos(ph)) + 0.10 * max(0.0, -math.sin(ph))
            pa = 1.48 + 0.52 * max(0.0, -math.sin(ph)) - 0.38 * max(0.0, math.cos(ph))
            ik("Hind", side, px, pz, py, pa)
        for i in range(4):
            rot(f"Tail_0{i + 1}", 0.02 + coil * 0.10 + math.sin(p - i * 0.55) * 0.20)

    def anim_windup(t):
        k = math.sin(t * math.pi * 0.5)
        py, cy = spine_fn(0.18 * k, 0.0, 0.0, 0.20 * k, -0.18 * k, -0.14 * k, 0.56 * k, -0.28 * k, -0.14 * k)
        ik("Front", "L", 0.54, 0.10, cy, 1.48)
        ik("Front", "R", 0.44, 0.10, cy, 1.48)
        ik("Hind", "L", -0.60, 0.10, py, 1.48)
        ik("Hind", "R", -0.48, 0.10, py, 1.48)
        for i in range(4):
            rot(f"Tail_0{i + 1}", 0.20 * k)

    def anim_lunge(t):
        py, cy = spine_fn(-0.26, -0.10, -0.06, 0.08, 0.10, 0.06, 0.62, 0.12)
        ik("Front", "L", 0.96, 0.44, cy, 0.72)
        ik("Front", "R", 0.84, 0.38, cy, 0.78)
        ik("Hind", "L", -1.16, 0.28, py, 2.2)
        ik("Hind", "R", -1.04, 0.34, py, 2.1)
        for i in range(4):
            rot(f"Tail_0{i + 1}", -0.16)

    def anim_stagger(t):
        k = math.sin(t * math.pi)
        py, cy = spine_fn(-0.28 * k, 0.08 * k, 0.0, -0.08 * k, -0.24 * k, -0.28 * k, 0.44 * k, 0.08 * k, -0.18 * k)
        ik("Front", "L", 0.48, 0.10, cy, 1.48)
        ik("Front", "R", 0.42, 0.10, cy, 1.48)
        ik("Hind", "L", -0.54, 0.10, py, 1.48)
        ik("Hind", "R", -0.46, 0.10, py, 1.48)

    push("Idle", 48, anim_idle)
    push("Patrol", 36, anim_patrol)
    push("Chase", 22, anim_chase)
    push("Windup", 20, anim_windup)
    push("Lunge", 18, anim_lunge)
    push("Stagger", 16, anim_stagger)
    bpy.ops.object.mode_set(mode="OBJECT")


def render_wolf_sheet(arm_o, out_path):
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE"
    sc.render.resolution_x = 640
    sc.render.resolution_y = 360
    sc.world.use_nodes = True
    bg = sc.world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.04, 0.08, 0.13, 1.0)
    k = bpy.data.lights.new("Key", "AREA")
    k.energy = 190
    ko = bpy.data.objects.new("Key", k)
    ko.location = (2.8, -3.5, 3.0)
    ko.rotation_euler = Euler((0.9, 0.0, 0.65))
    bpy.context.scene.collection.objects.link(ko)
    r = bpy.data.lights.new("Rim", "AREA")
    r.energy = 260
    r.color = (0.68, 0.45, 1.0)
    ro = bpy.data.objects.new("Rim", r)
    ro.location = (-2.6, 2.8, 2.8)
    ro.rotation_euler = Euler((-0.9, 0.0, -2.35))
    bpy.context.scene.collection.objects.link(ro)
    cd = bpy.data.cameras.new("Cam")
    cd.lens = 40
    co = bpy.data.objects.new("Cam", cd)
    co.location = (-0.10, -5.7, 1.02)
    co.rotation_euler = Euler((math.pi * 0.5, 0.0, 0.0))
    bpy.context.scene.collection.objects.link(co)
    sc.camera = co

    panels = [("Patrol", 9), ("Chase", 6), ("Chase", 17), ("Windup", 18)]
    imgs = []
    for idx, (tn, f) in enumerate(panels):
        for tr in arm_o.animation_data.nla_tracks:
            tr.mute = tr.name != tn
        sc.frame_set(f)
        tp = Path(f"/tmp/v65_wolf_p{idx}.png")
        sc.render.filepath = str(tp)
        bpy.ops.render.render(write_still=True)
        imgs.append(tp)
    for tr in arm_o.animation_data.nla_tracks:
        tr.mute = False

    w, h = 640, 360
    sheet = np.zeros((h * 2, w * 2, 4), dtype=np.float32)
    for i, tp in enumerate(imgs):
        im = bpy.data.images.load(str(tp))
        buf = np.empty(w * h * 4, dtype=np.float32)
        im.pixels.foreach_get(buf)
        row = 1 - (i // 2)
        col = i % 2
        sheet[row * h : (row + 1) * h, col * w : (col + 1) * w, :] = buf.reshape((h, w, 4))
    oi = bpy.data.images.new("v65_wolf_sheet", width=w * 2, height=h * 2, alpha=False)
    oi.pixels.foreach_set(sheet.ravel())
    oi.filepath_raw = str(out_path)
    oi.file_format = "PNG"
    oi.save()


def main():
    clear_scene()
    arm_o, mesh_o = build_wolf()
    build_wolf_anims(arm_o)
    render_wolf_sheet(arm_o, ARTIFACT_DIR / "v65_blender_wolf_motion.png")
    bpy.ops.object.select_all(action="DESELECT")
    arm_o.select_set(True)
    mesh_o.select_set(True)
    bpy.context.view_layer.objects.active = arm_o
    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(OUT_PATH),
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_animations=True,
        export_nla_strips=True,
        export_force_sampling=True,
        export_bake_animation=True,
        export_materials="EXPORT",
    )
    print("EXPORTED_V65_WOLF:", round(OUT_PATH.stat().st_size / 1024, 1), "KB")


if __name__ == "__main__":
    main()
