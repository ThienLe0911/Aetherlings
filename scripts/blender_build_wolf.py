"""
V6.1 Blender 5.1+ High-Craft Painterly Shadow Briar Wolf Generator (`.glb`).
Fixes belly spike bug, adds lush charcoal-violet vertex color gradient,
compact jagged thorn spines (no spaghetti spikes!), muscular legs & fierce jaw.
"""

from __future__ import annotations

import math
from pathlib import Path
from typing import Dict, List, Optional, Tuple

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
    for blks in (bpy.data.meshes, bpy.data.armatures, bpy.data.materials, bpy.data.actions, bpy.data.cameras, bpy.data.lights):
        for b in list(blks):
            if b.users == 0:
                blks.remove(b)
    if not bpy.context.scene.collection.children:
        bpy.context.scene.collection.children.link(bpy.data.collections.new("Collection"))


def make_vcol_mat(name, roughness=0.72, em=None, em_str=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    vc = nt.nodes.new("ShaderNodeVertexColor")
    vc.layer_name = "Col"
    nt.links.new(vc.outputs["Color"], bsdf.inputs["Base Color"])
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


def mix_col(a, b, t):
    t = max(0.0, min(1.0, t))
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(4))


def paint_wolf_colors(mesh):
    if "Col" in mesh.color_attributes:
        mesh.color_attributes.remove(mesh.color_attributes["Col"])
    ca = mesh.color_attributes.new(name="Col", type="FLOAT_COLOR", domain="CORNER")
    for poly in mesh.polygons:
        is_briar = poly.material_index == 1
        for li in poly.loop_indices:
            v = mesh.vertices[mesh.loops[li].vertex_index].co
            if is_briar:
                t = max(0.0, min(1.0, (v.z - 1.15) / 0.36))
                ca.data[li].color = mix_col((0.08, 0.16, 0.14, 1.0), (0.34, 0.72, 0.56, 1.0), t)
            else:
                t_up = max(0.0, min(1.0, (v.z - 0.50) / 0.90))
                col = mix_col((0.06, 0.05, 0.12, 1.0), (0.24, 0.22, 0.36, 1.0), t_up)
                if v.z < 0.25:
                    col = mix_col(col, (0.04, 0.04, 0.08, 1.0), 0.55)
                ca.data[li].color = col


def build_wolf():
    mat_fur = make_vcol_mat("wolf_fur", roughness=0.76, em=(0.14, 0.08, 0.28, 1.0), em_str=0.10)
    mat_briar = make_vcol_mat("wolf_briar", roughness=0.62, em=(0.24, 0.65, 0.50, 1.0), em_str=0.22)
    mat_eye = make_solid_mat("wolf_eye", (0.94, 0.32, 1.0, 1.0), roughness=0.08, em=(0.95, 0.30, 1.0, 1.0), em_str=3.4)
    mat_fang = make_solid_mat("wolf_fang", (0.92, 0.92, 0.98, 1.0), roughness=0.28)

    bm = bmesh.new()

    body_secs = [
        (-0.82, 0.0, 0.92, 0.12, 0.13),
        (-0.68, 0.0, 0.98, 0.22, 0.24),
        (-0.46, 0.0, 1.00, 0.24, 0.27),
        (-0.18, 0.0, 0.93, 0.20, 0.22),
        (0.12, 0.0, 0.97, 0.25, 0.29),
        (0.42, 0.0, 1.07, 0.29, 0.35), # Muscular hunched predator shoulders!
        (0.68, 0.0, 1.20, 0.22, 0.25),
        (0.88, 0.0, 1.29, 0.21, 0.22),
        (1.04, 0.0, 1.28, 0.19, 0.18),
        (1.20, 0.0, 1.22, 0.11, 0.11),
        (1.34, 0.0, 1.19, 0.068, 0.066),
    ]
    assign_mat(bm, add_loft(bm, body_secs, ring_verts=16, z_squash_bot=0.9), 0)

    # Thick shaggy shoulder mane ruff
    assign_mat(bm, add_loft(bm, [
        (0.32, 0.0, 0.88, 0.22, 0.22),
        (0.56, 0.0, 0.96, 0.25, 0.24),
        (0.76, 0.0, 1.12, 0.18, 0.18),
    ], ring_verts=12), 0)

    jaw_secs = [
        (0.96, 0.0, 1.14, 0.105, 0.06),
        (1.16, 0.0, 1.10, 0.08, 0.048),
        (1.31, 0.0, 1.09, 0.048, 0.03),
    ]
    assign_mat(bm, add_loft(bm, jaw_secs, ring_verts=10), 0)

    for ys in (-0.046, 0.046):
        f_res = bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=0.017, radius2=0.002, depth=0.068)
        for v in f_res["verts"]:
            v.co = Vector((v.co.x + 1.26, v.co.y + ys, -v.co.z + 1.158))
        assign_mat(bm, f_res["verts"], 3)

    for ys in (-1.0, 1.0):
        e_res = bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=8, radius=0.056)
        for v in e_res["verts"]:
            v.co = Vector((v.co.x * 1.25 + 1.05, v.co.y * 0.56 + ys * 0.148, v.co.z * 0.72 + 1.315))
        assign_mat(bm, e_res["verts"], 2)

    for ys in (-1.0, 1.0):
        assign_mat(bm, add_loft(bm, [
            (0.90, ys * 0.115, 1.40, 0.055, 0.08),
            (0.84, ys * 0.145, 1.54, 0.038, 0.052),
            (0.76, ys * 0.16, 1.66, 0.015, 0.018),
        ], ring_verts=8), 0)

    # Compact sharp mossy-briar dorsal spines (fierce, NOT spaghetti antennas!)
    for sx, sz, lean, h_sp in [
        (0.56, 1.35, -0.18, 0.22),
        (0.36, 1.34, -0.22, 0.26),
        (0.14, 1.24, -0.22, 0.20),
        (-0.14, 1.16, -0.24, 0.18),
        (-0.42, 1.20, -0.24, 0.17),
    ]:
        for ys in (-0.06, 0.06):
            assign_mat(bm, add_loft(bm, [
                (sx, ys, sz - 0.05, 0.048, 0.062),
                (sx + lean * 0.5, ys * 1.15, sz + h_sp * 0.52, 0.028, 0.034),
                (sx + lean, ys * 1.2, sz + h_sp, 0.01, 0.012),
            ], ring_verts=7), 1)

    # Muscular wolf legs tucked inside body width
    for ys in (-1.0, 1.0):
        fy = ys * 0.158
        assign_mat(bm, add_loft(bm, [
            (0.46, fy, 0.98, 0.125, 0.155),
            (0.40, fy, 0.64, 0.092, 0.105),
            (0.44, fy, 0.34, 0.070, 0.074),
            (0.48, fy, 0.14, 0.058, 0.060),
            (0.56, fy, 0.052, 0.088, 0.052),
        ], ring_verts=12, z_squash_bot=0.72), 0)

        hy = ys * 0.165
        assign_mat(bm, add_loft(bm, [
            (-0.50, hy, 0.98, 0.145, 0.18),
            (-0.36, hy, 0.64, 0.108, 0.125),
            (-0.64, hy, 0.36, 0.070, 0.078),
            (-0.60, hy, 0.14, 0.058, 0.060),
            (-0.52, hy, 0.052, 0.088, 0.052),
        ], ring_verts=12, z_squash_bot=0.72), 0)

    # Ragged bushy shadow tail
    assign_mat(bm, add_loft(bm, [
        (-0.76, 0.0, 0.94, 0.12, 0.13),
        (-1.08, 0.0, 0.87, 0.18, 0.19),
        (-1.38, 0.0, 0.82, 0.16, 0.17),
        (-1.66, 0.0, 0.78, 0.085, 0.085),
        (-1.82, 0.0, 0.76, 0.032, 0.032),
    ], ring_verts=12), 0)

    bm.verts.ensure_lookup_table()
    min_z = min(v.co.z for v in bm.verts)
    for v in bm.verts:
        v.co.z -= min_z
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    mesh = bpy.data.meshes.new("WolfMesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("Wolf_Briar", mesh)
    bpy.context.scene.collection.objects.link(obj)
    for m in (mat_fur, mat_briar, mat_eye, mat_fang):
        obj.data.materials.append(m)
    for poly in obj.data.polygons:
        poly.use_smooth = True
    sub = obj.modifiers.new("Subsurf", "SUBSURF")
    sub.levels = 1
    sub.render_levels = 2
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=sub.name)
    paint_wolf_colors(obj.data)

    # 24-bone Wolf Armature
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
    am = obj.modifiers.new("Armature", "ARMATURE")
    am.object = arm_o
    vgs = {n: obj.vertex_groups.new(name=n) for n in segs}

    def sd(p, a, b):
        ab = b - a
        l2 = ab.length_squared
        t = 0.0 if l2 < 1e-6 else max(0.0, min(1.0, (p - a).dot(ab) / l2))
        return (p - (a + ab * t)).length

    spine = ["Pelvis", "Spine_01", "Spine_02", "Chest", "Neck", "Head"]
    tails = [f"Tail_0{i}" for i in range(1, 5)]
    for v in obj.data.vertices:
        p = v.co
        # STRICT region lock prevents belly triangle pulls 100%!
        if p.x < -0.78 and p.z > 0.55:
            cand, sig = tails, 0.24
        elif p.x > 0.95 and p.z < 1.175:
            cand, sig = ["Jaw"], 0.12
        elif p.z > 1.40 and 0.72 < p.x < 0.98:
            cand, sig = (["Ear_L"] if p.y < 0 else ["Ear_R"]), 0.14
        elif p.z < 0.72 and abs(p.y) > 0.045 and p.x >= 0.08:
            s = "L" if p.y < 0 else "R"
            cand, sig = [f"FrontUpper_{s}", f"FrontLower_{s}", f"FrontPaw_{s}"], 0.16
        elif p.z < 0.72 and abs(p.y) > 0.045 and p.x < 0.08:
            s = "L" if p.y < 0 else "R"
            cand, sig = [f"HindUpper_{s}", f"HindLower_{s}", f"HindPaw_{s}"], 0.17
        else:
            cand, sig = list(spine), 0.26
        ws = sorted([(n, math.exp(-((sd(p, *segs[n]) / sig) ** 2))) for n in cand], key=lambda x: x[1], reverse=True)[:3]
        tot = sum(w for _, w in ws) or 1.0
        for n, w in ws:
            if w / tot > 0.01:
                vgs[n].add([v.index], w / tot, "REPLACE")
    return arm_o, obj


def build_wolf_anims(arm_o):
    bpy.context.view_layer.objects.active = arm_o
    bpy.ops.object.mode_set(mode="POSE")
    pbs = arm_o.pose.bones
    r3 = {pb.name: pb.bone.matrix_local.to_3x3() for pb in pbs}
    for pb in pbs:
        pb.rotation_mode = "QUATERNION"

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

    def push(name, frames, fn):
        act = bpy.data.actions.new(name)
        if not arm_o.animation_data:
            arm_o.animation_data_create()
        arm_o.animation_data.action = act
        for f in range(0, frames + 1, 2):
            reset()
            fn(f / max(1, frames))
            key(f)
        reset()
        fn(1.0)
        key(frames)
        trk = arm_o.animation_data.nla_tracks.new()
        trk.name = name
        st = trk.strips.new(name, 0, act)
        st.action_frame_start = 0
        st.action_frame_end = frames
        arm_o.animation_data.action = None

    def leg_cyc(phase, is_f, amp=1.0, gallop=False):
        u = ((phase % math.tau) + math.tau) % math.tau / math.tau
        se = 0.44 if gallop else 0.58
        fwd = (-0.54 if is_f else -0.44) * amp if gallop else (-0.30 if is_f else -0.26) * amp
        bck = (0.48 if is_f else 0.60) * amp if gallop else (0.28 if is_f else 0.34) * amp
        if u < se:
            s = u / se
            up = fwd + (bck - fwd) * s
            return up, math.sin(s * math.pi) * (-0.08 if is_f else 0.08) * amp, -up * 0.4
        s = (u - se) / (1.0 - se)
        up = bck + (fwd - bck) * (0.5 - 0.5 * math.cos(s * math.pi))
        lf = math.sin(s * math.pi)
        return up, (0.60 if is_f else 0.72) * lf * amp, (0.62 if is_f else 0.52) * lf * amp

    def anim_idle(t):
        p = t * math.tau
        loc(dz=math.sin(p) * 0.02)
        rot("Chest", math.sin(p) * 0.04)
        rot("Head", 0.06 + math.sin(p * 0.5) * 0.04)
        rot("Jaw", 0.08 + math.sin(p) * 0.06)
        for i in range(4):
            rot(f"Tail_0{i + 1}", math.sin(p - i * 0.5) * 0.14)

    def anim_patrol(t):
        p = t * math.tau
        loc(dz=math.sin(p * 2.0) * 0.025 - 0.04)
        rot("Neck", 0.12)
        rot("Head", -0.06)
        rot("Jaw", 0.10)
        for k, s, ph, is_f in [("Hind", "L", p, False), ("Front", "L", p + 1.57, True), ("Hind", "R", p + 3.14, False), ("Front", "R", p + 4.71, True)]:
            u, lo, pw = leg_cyc(ph, is_f, 0.95, False)
            rot(f"{k}Upper_{s}", u)
            rot(f"{k}Lower_{s}", lo)
            rot(f"{k}Paw_{s}", pw)
        for i in range(4):
            rot(f"Tail_0{i + 1}", math.sin(p - i * 0.55) * 0.16)

    def anim_chase(t):
        p = t * math.tau
        loc(dz=math.sin(p) * 0.09 + 0.03)
        rot("Pelvis", math.sin(p) * 0.22)
        rot("Spine_01", -math.sin(p - 0.25) * 0.20)
        rot("Chest", math.sin(p - 0.65) * 0.12)
        rot("Head", -0.08)
        rot("Jaw", 0.26 + math.sin(p) * 0.12)
        for k, s, ph, is_f in [("Front", "L", p, True), ("Front", "R", p - 0.5, True), ("Hind", "L", p + 3.14, False), ("Hind", "R", p + 2.64, False)]:
            u, lo, pw = leg_cyc(ph, is_f, 1.0, True)
            rot(f"{k}Upper_{s}", u)
            rot(f"{k}Lower_{s}", lo)
            rot(f"{k}Paw_{s}", pw)
        for i in range(4):
            rot(f"Tail_0{i + 1}", -0.06 + math.sin(p - i * 0.55) * 0.20)

    def anim_windup(t):
        k = math.sin(t * math.pi * 0.5)
        loc(dx=-0.12 * k, dz=-0.24 * k)
        rot("Pelvis", 0.16 * k)
        rot("Chest", 0.18 * k)
        rot("Head", -0.18 * k)
        rot("Jaw", 0.50 * k)
        for s in ("L", "R"):
            rot(f"FrontUpper_{s}", -0.44 * k)
            rot(f"FrontLower_{s}", 0.56 * k)
            rot(f"HindUpper_{s}", 0.44 * k)
            rot(f"HindLower_{s}", -0.56 * k)
        for i in range(4):
            rot(f"Tail_0{i + 1}", 0.18 * k)

    def anim_lunge(t):
        loc(dz=0.12)
        rot("Pelvis", -0.22)
        rot("Spine_01", -0.10)
        rot("Head", 0.08)
        rot("Jaw", 0.58)
        for s in ("L", "R"):
            rot(f"FrontUpper_{s}", -0.80)
            rot(f"FrontLower_{s}", 0.18)
            rot(f"HindUpper_{s}", 0.82)
            rot(f"HindLower_{s}", 0.12)
        for i in range(4):
            rot(f"Tail_0{i + 1}", -0.14)

    def anim_stagger(t):
        k = math.sin(t * math.pi)
        loc(dx=-0.16 * k, dz=0.06 * k)
        rot("Pelvis", -0.28 * k)
        rot("Neck", -0.24 * k)
        rot("Head", -0.28 * k)
        rot("Jaw", 0.44 * k)

    push("Idle", 48, anim_idle)
    push("Patrol", 36, anim_patrol)
    push("Chase", 22, anim_chase)
    push("Windup", 20, anim_windup)
    push("Lunge", 18, anim_lunge)
    push("Stagger", 16, anim_stagger)
    bpy.ops.object.mode_set(mode="OBJECT")


def render_preview(arm_o):
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE"
    sc.render.resolution_x = 1200
    sc.render.resolution_y = 680
    sc.world.use_nodes = True
    bg = sc.world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.04, 0.08, 0.13, 1.0)
    k = bpy.data.lights.new("Key", "AREA")
    k.energy = 180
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
    cd.lens = 45
    co = bpy.data.objects.new("Cam", cd)
    co.location = (-0.1, -5.0, 1.02)
    co.rotation_euler = Euler((math.pi * 0.5, 0.0, 0.0))
    bpy.context.scene.collection.objects.link(co)
    sc.camera = co
    chase = arm_o.animation_data.nla_tracks.get("Chase")
    for tr in arm_o.animation_data.nla_tracks:
        tr.mute = tr != chase
    sc.frame_set(6)
    sc.render.filepath = str(ARTIFACT_DIR / "v6_blender_wolf_preview.png")
    bpy.ops.render.render(write_still=True)
    for tr in arm_o.animation_data.nla_tracks:
        tr.mute = False


def main():
    clear_scene()
    arm_o, mesh_o = build_wolf()
    build_wolf_anims(arm_o)
    render_preview(arm_o)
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
    print("EXPORTED_V61_WOLF:", round(OUT_PATH.stat().st_size / 1024, 1), "KB")


if __name__ == "__main__":
    main()
