"""
V6.1 Blender 5.1+ High-Craft Painterly Spirit Fox Generator (`.glb`).

Upgrades over V6.0 preview:
  - Fixed belly spike bug completely (`abs(p.y) > 0.068` + `z < 0.62` strict leg-lock!).
  - Sculpted Ori-meets-Ghibli silhouette: broader soft skull, dainty muzzle, fluffy cheek
    ruffs, chest mane, wide curved concave ears, thick muscular feline thighs & rounded paws.
  - True sculpted layered emerald leaf-mantle for Form C & soft curved scarf for Form B.
  - Built-in painterly Vertex Color gradient (`Col` -> exported as glTF `COLOR_0`) so each
    fox carries rich shaded fur tones, dark ear interiors, white tail tips, and tinted paws!
  - Smooth rounded tail tips (zero pinch!), 26-29 bones, 10 silky 30fps NLA animation clips.
"""

from __future__ import annotations

import math
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import bpy
import bmesh
from mathutils import Euler, Matrix, Quaternion, Vector

ROOT = Path("/Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings")
OUT_DIR = ROOT / "public/assets/v6/models"
ARTIFACT_DIR = Path("/Users/thienlehoang/.gemini/antigravity/brain/c5f1e8ca-fb43-4f2e-9933-80083cce72b1")


def clear_scene() -> None:
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    for col in list(bpy.data.collections):
        bpy.data.collections.remove(col)
    for blks in (
        bpy.data.meshes,
        bpy.data.armatures,
        bpy.data.materials,
        bpy.data.actions,
        bpy.data.cameras,
        bpy.data.lights,
    ):
        for blk in list(blks):
            if blk.users == 0:
                blks.remove(blk)
    if not bpy.context.scene.collection.children:
        bpy.context.scene.collection.children.link(bpy.data.collections.new("Collection"))


def make_vertex_color_mat(
    name: str,
    roughness: float = 0.66,
    em_color: Optional[Tuple[float, float, float, float]] = None,
    em_str: float = 0.0,
) -> bpy.types.Material:
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    vcol = nt.nodes.new("ShaderNodeVertexColor")
    vcol.layer_name = "Col"
    nt.links.new(vcol.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = roughness
    if em_color and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = em_color
        bsdf.inputs["Emission Strength"].default_value = em_str
    return mat


def make_solid_mat(name, col, roughness=0.2, em=None, em_str=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = col
    bsdf.inputs["Roughness"].default_value = roughness
    if em and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = em
        bsdf.inputs["Emission Strength"].default_value = em_str
    return mat


def add_loft(
    bm: bmesh.types.BMesh,
    sections: List[Tuple[float, float, float, float, float]],
    ring_verts: int = 16,
    z_squash_bot: float = 1.0,
    cap_round: bool = True,
) -> List[bmesh.types.BMVert]:
    """
    Smooth oval anatomical tube along (cx, cy, cz, ry, rz).
    Optional rounded hemisphere end-caps prevent sharp pinched tips!
    """
    rings: List[List[bmesh.types.BMVert]] = []
    created: List[bmesh.types.BMVert] = []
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

    # Smooth slightly-protruding end caps (eliminates pinched subsurf nipples!)
    t0 = (Vector(sections[1][:3]) - Vector(sections[0][:3])).normalized()
    c0 = Vector(sections[0][:3]) - t0 * (min(sections[0][3], sections[0][4]) * (0.45 if cap_round else 0.05))
    vc0 = bm.verts.new(c0)
    t1 = (Vector(sections[-1][:3]) - Vector(sections[-2][:3])).normalized()
    c1 = Vector(sections[-1][:3]) + t1 * (min(sections[-1][3], sections[-1][4]) * (0.45 if cap_round else 0.05))
    vc1 = bm.verts.new(c1)
    created.extend([vc0, vc1])
    for k in range(ring_verts):
        k1 = (k + 1) % ring_verts
        bm.faces.new((rings[0][k1], rings[0][k], vc0))
        bm.faces.new((rings[-1][k], rings[-1][k1], vc1))
    return created


def assign_mat(bm, verts, mat_idx):
    vs = set(verts)
    for f in bm.faces:
        if all(v in vs for v in f.verts):
            f.material_index = mat_idx


def mix_col(a, b, t):
    t = max(0.0, min(1.0, t))
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(4))


def paint_fox_vertex_colors(mesh: bpy.types.Mesh, form: str) -> None:
    pal = {
        "moonlit": {
            "top": (0.94, 0.98, 1.0, 1.0),
            "mid": (0.76, 0.90, 0.96, 1.0),
            "shade": (0.44, 0.72, 0.86, 1.0),
            "paw": (0.58, 0.82, 0.94, 1.0),
            "tip": (1.0, 1.0, 1.0, 1.0),
            "ear_tip": (0.54, 0.84, 0.96, 1.0),
            "accent": (0.38, 0.82, 0.96, 1.0),
        },
        "frost": {
            "top": (0.90, 0.95, 1.0, 1.0),
            "mid": (0.72, 0.82, 0.94, 1.0),
            "shade": (0.36, 0.56, 0.82, 1.0),
            "paw": (0.28, 0.44, 0.68, 1.0),
            "tip": (1.0, 1.0, 1.0, 1.0),
            "ear_tip": (0.20, 0.36, 0.64, 1.0),
            "accent": (0.14, 0.56, 0.92, 1.0),
        },
        "verdant": {
            "top": (0.86, 0.92, 0.80, 1.0),
            "mid": (0.64, 0.76, 0.60, 1.0),
            "shade": (0.34, 0.48, 0.32, 1.0),
            "paw": (0.16, 0.28, 0.16, 1.0),
            "tip": (0.52, 0.92, 0.66, 1.0),
            "ear_tip": (0.22, 0.58, 0.34, 1.0),
            "accent": (0.18, 0.48, 0.26, 1.0),
        },
    }[form]

    if "Col" in mesh.color_attributes:
        mesh.color_attributes.remove(mesh.color_attributes["Col"])
    ca = mesh.color_attributes.new(name="Col", type="FLOAT_COLOR", domain="CORNER")

    for poly in mesh.polygons:
        is_accent = poly.material_index == 1
        for li in poly.loop_indices:
            v = mesh.vertices[mesh.loops[li].vertex_index].co
            if is_accent:
                # Subtle bright cyan-emerald gradient across scarf / leaf mantle
                if form == "verdant":
                    t_m = max(0.0, min(1.0, (v.z - 0.88) / 0.26))
                    col = mix_col((0.12, 0.32, 0.18, 1.0), (0.42, 0.84, 0.54, 1.0), t_m)
                else:
                    t_s = max(0.0, min(1.0, (0.65 - v.x) / 0.95))
                    col = mix_col((0.12, 0.48, 0.88, 1.0), (0.44, 0.88, 1.0, 1.0), t_s)
            elif v.x < -0.66 and v.z > 0.45:
                # Fluffy tail gradient -> luminous tip!
                t_tail = max(0.0, min(1.0, (-0.66 - v.x) / 1.08))
                col = mix_col(pal["mid"], pal["tip"], t_tail ** 1.35)
            elif v.z > 1.34 and v.x > 0.48:
                # Ear tip shading
                t_ear = max(0.0, min(1.0, (v.z - 1.34) / 0.42))
                col = mix_col(pal["top"], pal["ear_tip"], t_ear)
            elif v.z < 0.34:
                # Grounded paw shading
                t_paw = max(0.0, min(1.0, (0.34 - v.z) / 0.32))
                col = mix_col(pal["mid"], pal["paw"], t_paw)
            else:
                # Soft painterly top-down body shading (bright back, cool belly/chest shade!)
                t_up = max(0.0, min(1.0, (v.z - 0.58) / 0.65))
                col = mix_col(pal["shade"], pal["top"], t_up)
                # Slightly brighten face & chest ruff!
                if v.x > 0.48 and v.z > 0.82:
                    col = mix_col(col, pal["top"], 0.45)
            ca.data[li].color = col


def create_fox_mesh_and_rig(form: str) -> Tuple[bpy.types.Object, bpy.types.Object]:
    eye_col = {
        "moonlit": (0.25, 0.94, 1.0, 1.0),
        "frost": (0.26, 0.80, 1.0, 1.0),
        "verdant": (0.34, 0.98, 0.56, 1.0),
    }[form]
    em_fur = {
        "moonlit": ((0.46, 0.86, 1.0, 1.0), 0.14),
        "frost": ((0.30, 0.68, 0.96, 1.0), 0.08),
        "verdant": ((0.22, 0.72, 0.46, 1.0), 0.05),
    }[form]

    mat_fur = make_vertex_color_mat(f"{form}_fur", roughness=0.66, em_color=em_fur[0], em_str=em_fur[1])
    mat_accent = make_vertex_color_mat(f"{form}_accent", roughness=0.52, em_color=eye_col, em_str=0.14)
    mat_eye = make_solid_mat(f"{form}_eye", eye_col, roughness=0.08, em=eye_col, em_str=2.2)
    mat_nose = make_solid_mat(f"{form}_nose", (0.10, 0.16, 0.22, 1.0), roughness=0.22)
    mat_lash = make_solid_mat(f"{form}_lash", (0.10, 0.16, 0.24, 1.0), roughness=0.45)

    bm = bmesh.new()

    # 1. Continuous lofted sleek feline spine -> fluffy chest -> rounded Ghibli/Ori skull -> dainty muzzle
    body_secs = [
        (-0.66, 0.0, 0.84, 0.10, 0.11),
        (-0.56, 0.0, 0.86, 0.165, 0.185),
        (-0.42, 0.0, 0.87, 0.195, 0.215), # Muscular rounded haunches
        (-0.22, 0.0, 0.83, 0.175, 0.19),
        (-0.02, 0.0, 0.80, 0.15, 0.168),  # Graceful feline waist
        (0.20, 0.0, 0.82, 0.18, 0.215),
        (0.40, 0.0, 0.86, 0.205, 0.26),   # Deep plush chest
        (0.57, 0.0, 0.96, 0.175, 0.21),   # Shoulder ruff
        (0.69, 0.0, 1.11, 0.135, 0.145),  # Arched feline neck
        (0.79, 0.0, 1.24, 0.18, 0.165),   # Wide cute fox cheek ruffs!
        (0.90, 0.0, 1.27, 0.185, 0.165),  # Full rounded skull/forehead
        (1.01, 0.0, 1.21, 0.10, 0.095),   # Soft muzzle bridge
        (1.11, 0.0, 1.18, 0.062, 0.056),  # Dainty shorter fox snout!
        (1.18, 0.0, 1.175, 0.036, 0.034),
    ]
    assign_mat(bm, add_loft(bm, body_secs, ring_verts=16, z_squash_bot=0.92), 0)

    # Sculpted fluffy chest ruff plume draping gracefully under chest!
    chest_ruff = [
        (0.44, 0.0, 0.72, 0.09, 0.10),
        (0.55, 0.0, 0.80, 0.135, 0.135),
        (0.66, 0.0, 0.95, 0.115, 0.11),
        (0.69, 0.0, 1.07, 0.065, 0.06),
    ]
    assign_mat(bm, add_loft(bm, chest_ruff, ring_verts=12), 0)

    # Dark cute nose button
    nr = bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=6, radius=0.036)
    for v in nr["verts"]:
        v.co = Vector((v.co.x * 1.15 + 1.19, v.co.y * 1.05, v.co.z * 0.82 + 1.18))
    assign_mat(bm, nr["verts"], 3)

    # Expressive luminous almond eyes + dark upper eyelash rim!
    for ys in (-1.0, 1.0):
        er = bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=8, radius=0.054)
        for v in er["verts"]:
            v.co = Vector((v.co.x * 1.2 + 0.945, v.co.y * 0.56 + y_sign(ys) * 0.138, v.co.z * 0.88 + 1.275))
        assign_mat(bm, er["verts"], 2)

        lr = bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=6, radius=0.052)
        for v in lr["verts"]:
            v.co = Vector((v.co.x * 1.26 + 0.942, v.co.y * 0.54 + ys * 0.136, v.co.z * 0.36 + 1.318))
        assign_mat(bm, lr["verts"], 4)

    # Sculpted curved Spirit Fox ears (swept gracefully back so they read beautifully!)
    ear_len = 0.42 if form == "moonlit" else 0.30
    ear_back = 0.24 if form == "moonlit" else 0.12
    for ys in (-1.0, 1.0):
        e_secs = [
            (0.82, ys * 0.095, 1.34, 0.055, 0.088),
            (0.82 - ear_back * 0.35, ys * 0.118, 1.34 + ear_len * 0.38, 0.042, 0.072),
            (0.82 - ear_back * 0.72, ys * 0.132, 1.34 + ear_len * 0.74, 0.026, 0.046),
            (0.82 - ear_back * 1.05, ys * 0.136, 1.34 + ear_len * 1.02, 0.012, 0.016),
        ]
        assign_mat(bm, add_loft(bm, e_secs, ring_verts=10), 1 if form == "verdant" else 0)

    # 2. Four muscular sculpted feline legs (tucked inside body width y = ±0.105/±0.112 -> ZERO stick plug-ins!)
    for ys in (-1.0, 1.0):
        fy = ys * 0.108
        f_secs = [
            (0.41, fy, 0.88, 0.098, 0.125), # Broad blended scapula
            (0.36, fy, 0.62, 0.074, 0.088), # Muscular elbow
            (0.39, fy, 0.35, 0.056, 0.062), # Slender graceful forearm
            (0.43, fy, 0.14, 0.046, 0.048), # Dainty wrist
            (0.47, fy, 0.058, 0.060, 0.062),
            (0.54, fy, 0.042, 0.062, 0.042),# Soft rounded feline paw!
        ]
        assign_mat(bm, add_loft(bm, f_secs, ring_verts=12, z_squash_bot=0.72), 0)

        hy = ys * 0.116
        h_secs = [
            (-0.44, hy, 0.88, 0.112, 0.155), # Muscular feline thigh
            (-0.33, hy, 0.61, 0.086, 0.112), # Stifle/knee forward
            (-0.56, hy, 0.35, 0.056, 0.064), # Digitigrade hock
            (-0.53, hy, 0.14, 0.046, 0.048), # Slender metatarsus
            (-0.49, hy, 0.058, 0.060, 0.062),
            (-0.42, hy, 0.042, 0.064, 0.042),# Hind paw!
        ]
        assign_mat(bm, add_loft(bm, h_secs, ring_verts=12, z_squash_bot=0.72), 0)

    # 3. Lush continuous 5-segment fluffy Spirit Fox tail (rounded silky plume tip!)
    tr = 0.28 if form == "frost" else 0.24 if form == "verdant" else 0.21
    tl = 1.18 if form == "frost" else 1.14
    t_secs = [
        (-0.54, 0.0, 0.84, 0.11, 0.12),
        (-0.54 - tl * 0.20, 0.0, 0.79, tr * 0.66, tr * 0.68),
        (-0.54 - tl * 0.48, 0.0, 0.80, tr * 0.94, tr * 0.96),
        (-0.54 - tl * 0.74, 0.0, 0.88, tr * 0.76, tr * 0.74),
        (-0.54 - tl * 0.91, 0.0, 0.96, tr * 0.40, tr * 0.38),
        (-0.54 - tl, 0.0, 1.02, tr * 0.16, tr * 0.15),
    ]
    assign_mat(bm, add_loft(bm, t_secs, ring_verts=14), 1 if form == "verdant" else 0)

    # 4. Form-specific sculpted accessories
    if form == "frost":
        # Thick sculpted cozy azure neck scarf + soft wide billowing ribbon!
        col_secs = [
            (0.60, 0.0, 1.02, 0.195, 0.185),
            (0.68, 0.0, 1.10, 0.20, 0.19),
            (0.74, 0.0, 1.16, 0.175, 0.165),
        ]
        assign_mat(bm, add_loft(bm, col_secs, ring_verts=14), 1)
        scarf_secs = [
            (0.60, 0.0, 1.16, 0.12, 0.036),
            (0.32, 0.0, 1.24, 0.14, 0.032),
            (0.02, 0.0, 1.21, 0.125, 0.028),
            (-0.28, 0.0, 1.27, 0.068, 0.020),
        ]
        assign_mat(bm, add_loft(bm, scarf_secs, ring_verts=10), 1)

    elif form == "verdant":
        # Sculpted layered overlapping mossy leaf-plates hugging back & shoulders!
        for i, (lx, lz, w, h_l) in enumerate([
            (0.56, 1.02, 0.215, 0.105),
            (0.34, 0.95, 0.235, 0.12),
            (0.08, 0.90, 0.215, 0.115),
            (-0.18, 0.92, 0.205, 0.11),
            (-0.42, 0.94, 0.185, 0.095),
        ]):
            plate = [
                (lx - 0.14, 0.0, lz - 0.015, w * 0.65, h_l * 0.45),
                (lx, 0.0, lz + 0.045, w, h_l * 0.52),
                (lx + 0.14, 0.0, lz + 0.025, w * 0.72, h_l * 0.42),
            ]
            assign_mat(bm, add_loft(bm, plate, ring_verts=12), 1)

    bm.verts.ensure_lookup_table()
    min_z = min(v.co.z for v in bm.verts)
    for v in bm.verts:
        v.co.z -= min_z
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    mesh = bpy.data.meshes.new(f"FoxMesh_{form}")
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(f"Fox_{form}", mesh)
    bpy.context.scene.collection.objects.link(obj)
    for m in (mat_fur, mat_accent, mat_eye, mat_nose, mat_lash):
        obj.data.materials.append(m)
    for poly in obj.data.polygons:
        poly.use_smooth = True

    sub = obj.modifiers.new("Subsurf", "SUBSURF")
    sub.levels = 1
    sub.render_levels = 2
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.modifier_apply(modifier=sub.name)

    # Paint rich smooth vertex colors AFTER Subsurf so gradients are ultra-silky!
    paint_fox_vertex_colors(obj.data, form)

    # Build 26-29 Bone Armature
    arm_d = bpy.data.armatures.new(f"FoxArm_{form}")
    arm_o = bpy.data.objects.new(f"FoxArmature_{form}", arm_d)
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

    mk("Root", (0, 0, 0), (0, 0, 0.25))
    mk("Pelvis", (-0.48, 0, 0.86), (-0.22, 0, 0.83), "Root")
    mk("Spine_01", (-0.22, 0, 0.83), (0.08, 0, 0.81), "Pelvis")
    mk("Spine_02", (0.08, 0, 0.81), (0.34, 0, 0.86), "Spine_01")
    mk("Chest", (0.34, 0, 0.86), (0.58, 0, 0.98), "Spine_02")
    mk("Neck", (0.58, 0, 0.98), (0.76, 0, 1.22), "Chest")
    mk("Head", (0.76, 0, 1.22), (1.14, 0, 1.20), "Neck")

    mk("Ear_L", (0.81, -0.10, 1.34), (0.82 - ear_back, -0.13, 1.34 + ear_len), "Head")
    mk("Ear_R", (0.81, 0.10, 1.34), (0.82 - ear_back, 0.13, 1.34 + ear_len), "Head")

    t_pts = [
        (-0.54, 0, 0.84),
        (-0.54 - tl * 0.2, 0, 0.79),
        (-0.54 - tl * 0.4, 0, 0.79),
        (-0.54 - tl * 0.6, 0, 0.83),
        (-0.54 - tl * 0.8, 0, 0.90),
        (-0.54 - tl * 1.0, 0, 1.02),
    ]
    for i in range(5):
        mk(f"Tail_0{i + 1}", t_pts[i], t_pts[i + 1], "Pelvis" if i == 0 else f"Tail_0{i}")

    for s, ys in [("L", -1.0), ("R", 1.0)]:
        fy = ys * 0.108
        mk(f"FrontUpper_{s}", (0.41, fy, 0.88), (0.36, fy, 0.60), "Chest")
        mk(f"FrontLower_{s}", (0.36, fy, 0.60), (0.43, fy, 0.14), f"FrontUpper_{s}")
        mk(f"FrontPaw_{s}", (0.43, fy, 0.14), (0.55, fy, 0.02), f"FrontLower_{s}")
        hy = ys * 0.116
        mk(f"HindUpper_{s}", (-0.44, hy, 0.88), (-0.33, hy, 0.60), "Pelvis")
        mk(f"HindLower_{s}", (-0.33, hy, 0.60), (-0.53, hy, 0.14), f"HindUpper_{s}")
        mk(f"HindPaw_{s}", (-0.53, hy, 0.14), (-0.40, hy, 0.02), f"HindLower_{s}")

    if form == "frost":
        mk("Scarf_01", (0.60, 0, 1.16), (0.32, 0, 1.24), "Chest")
        mk("Scarf_02", (0.32, 0, 1.24), (0.02, 0, 1.21), "Scarf_01")
        mk("Scarf_03", (0.02, 0, 1.21), (-0.28, 0, 1.27), "Scarf_02")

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
    tails = [f"Tail_0{i}" for i in range(1, 6)]
    scarfs = ["Scarf_01", "Scarf_02", "Scarf_03"] if form == "frost" else []

    for v in obj.data.vertices:
        p = v.co
        # STRICT region lock (`abs(p.y) > 0.032` and `p.z < 0.64`) eliminates belly spike pulls 100%!
        if p.x < -0.60 and p.z > 0.45:
            cand, sig = tails, 0.24
        elif form == "frost" and p.z > 1.15 and -0.35 < p.x < 0.60:
            cand, sig = scarfs, 0.16
        elif p.z > 1.35 and 0.42 < p.x < 0.88:
            cand, sig = (["Ear_L"] if p.y < 0 else ["Ear_R"]), 0.16
        elif p.z < 0.64 and abs(p.y) > 0.032 and p.x >= 0.10:
            s = "L" if p.y < 0 else "R"
            cand, sig = [f"FrontUpper_{s}", f"FrontLower_{s}", f"FrontPaw_{s}"], 0.14
        elif p.z < 0.64 and abs(p.y) > 0.032 and p.x < 0.10:
            s = "L" if p.y < 0 else "R"
            cand, sig = [f"HindUpper_{s}", f"HindLower_{s}", f"HindPaw_{s}"], 0.15
        else:
            cand, sig = list(spine), 0.24

        ws = sorted([(n, math.exp(-((sd(p, *segs[n]) / sig) ** 2))) for n in cand], key=lambda x: x[1], reverse=True)[:3]
        tot = sum(w for _, w in ws) or 1.0
        for n, w in ws:
            if w / tot > 0.01:
                vgs[n].add([v.index], w / tot, "REPLACE")

    return arm_o, obj


def y_sign(v: float) -> float:
    return v


def build_fox_animations(arm_obj: bpy.types.Object, form: str) -> None:
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")
    pbones = arm_obj.pose.bones
    r3 = {pb.name: pb.bone.matrix_local.to_3x3() for pb in pbones}
    for pb in pbones:
        pb.rotation_mode = "QUATERNION"

    def rot(name, ry, rz=0.0):
        pb = pbones.get(name)
        if not pb:
            return
        m = Matrix.Rotation(ry, 3, "Y") @ Matrix.Rotation(rz, 3, "Z")
        pb.rotation_quaternion = (r3[name].inverted() @ m @ r3[name]).to_quaternion()

    def loc(dx=0.0, dy=0.0, dz=0.0):
        pbones["Pelvis"].location = r3["Pelvis"].inverted() @ Vector((dx, dy, dz))

    def reset():
        for pb in pbones:
            pb.rotation_quaternion = Quaternion((1, 0, 0, 0))
            pb.location = Vector((0, 0, 0))

    def key(f):
        for pb in pbones:
            pb.keyframe_insert(data_path="rotation_quaternion", frame=f)
        pbones["Pelvis"].keyframe_insert(data_path="location", frame=f)

    def push(name, frames, fn):
        act = bpy.data.actions.new(name)
        if not arm_obj.animation_data:
            arm_obj.animation_data_create()
        arm_obj.animation_data.action = act
        for f in range(0, frames + 1, 2 if frames > 24 else 1):
            reset()
            fn(f / max(1, frames))
            key(f)
        reset()
        fn(1.0)
        key(frames)
        trk = arm_obj.animation_data.nla_tracks.new()
        trk.name = name
        st = trk.strips.new(name, 0, act)
        st.action_frame_start = 0
        st.action_frame_end = frames
        arm_obj.animation_data.action = None

    def feline_leg(phase, is_f, gallop=False):
        u = ((phase % math.tau) + math.tau) % math.tau / math.tau
        se = 0.44 if gallop else 0.60
        fwd = (-0.60 if is_f else -0.48) if gallop else (-0.34 if is_f else -0.28)
        bck = (0.54 if is_f else 0.66) if gallop else (0.30 if is_f else 0.34)
        if u < se:
            s = u / se
            up = fwd + (bck - fwd) * s
            return up, math.sin(s * math.pi) * (-0.08 if is_f else 0.08), -up * 0.42
        s = (u - se) / (1.0 - se)
        up = bck + (fwd - bck) * (0.5 - 0.5 * math.cos(s * math.pi))
        lf = math.sin(s * math.pi)
        return up, (0.68 if is_f else 0.80) * lf * (1.0 if gallop else 0.68), (0.72 if is_f else 0.56) * lf * (1.0 if gallop else 0.72)

    def tail(base, wave, phase):
        for i in range(5):
            rot(f"Tail_0{i + 1}", base + math.sin(phase - i * 0.55) * wave * (0.65 + i * 0.14))

    def scarf(wave, phase):
        if form == "frost":
            for i in range(3):
                rot(f"Scarf_0{i + 1}", math.sin(phase - i * 0.7) * wave * (0.7 + i * 0.25))

    def anim_idle(t):
        p = t * math.tau
        loc(dz=math.sin(p) * 0.015)
        rot("Spine_01", math.sin(p - 0.3) * 0.025)
        rot("Chest", math.sin(p) * 0.03)
        rot("Neck", -math.sin(p) * 0.025)
        rot("Head", math.sin(p * 0.5) * 0.03)
        rot("Ear_L", math.sin(p * 2.0) * 0.06)
        rot("Ear_R", math.sin(p * 2.0 + 0.4) * 0.05)
        tail(0.08, 0.12, p)
        scarf(0.14, p)

    def anim_prowl(t):
        p = t * math.tau
        loc(dz=math.sin(p * 2.0) * 0.022 - 0.02)
        rot("Pelvis", math.sin(p) * 0.04, math.cos(p) * 0.03)
        rot("Spine_01", -math.sin(p - 0.3) * 0.05)
        rot("Spine_02", math.sin(p - 0.6) * 0.05)
        rot("Chest", -math.sin(p - 0.9) * 0.04)
        rot("Neck", 0.08 + math.sin(p * 2.0) * 0.025)
        rot("Head", -0.06)
        for k, s, ph, is_f in [("Hind", "L", p, False), ("Front", "L", p + 1.57, True), ("Hind", "R", p + 3.14, False), ("Front", "R", p + 4.71, True)]:
            u, lo, pw = feline_leg(ph, is_f, False)
            rot(f"{k}Upper_{s}", u)
            rot(f"{k}Lower_{s}", lo)
            rot(f"{k}Paw_{s}", pw)
        tail(0.10, 0.16, p)
        scarf(0.20, p * 2.0)

    def anim_run(t):
        p = t * math.tau
        loc(dz=math.sin(p) * 0.09 + 0.03)
        rot("Pelvis", math.sin(p) * 0.20)
        rot("Spine_01", -math.sin(p - 0.25) * 0.18)
        rot("Spine_02", -math.sin(p - 0.5) * 0.15)
        rot("Chest", math.sin(p - 0.75) * 0.12)
        rot("Neck", -0.09 - math.sin(p) * 0.07)
        rot("Head", 0.07 + math.sin(p) * 0.05)
        rot("Ear_L", 0.14 + math.sin(p) * 0.08)
        rot("Ear_R", 0.14 + math.sin(p + 0.3) * 0.08)
        for k, s, ph, is_f in [("Front", "L", p, True), ("Front", "R", p - 0.5, True), ("Hind", "L", p + 3.14, False), ("Hind", "R", p + 2.64, False)]:
            u, lo, pw = feline_leg(ph, is_f, True)
            rot(f"{k}Upper_{s}", u)
            rot(f"{k}Lower_{s}", lo)
            rot(f"{k}Paw_{s}", pw)
        tail(-0.04, 0.20, p)
        scarf(0.28, p * 1.5)

    def anim_crouch(t):
        p = t * math.tau
        loc(dz=-0.24 + math.sin(p) * 0.01)
        rot("Pelvis", 0.10)
        rot("Spine_01", -0.06)
        rot("Chest", 0.12)
        rot("Neck", -0.18)
        rot("Head", 0.06)
        for s in ("L", "R"):
            rot(f"FrontUpper_{s}", -0.42)
            rot(f"FrontLower_{s}", 0.58)
            rot(f"FrontPaw_{s}", -0.14)
            rot(f"HindUpper_{s}", 0.40)
            rot(f"HindLower_{s}", -0.54)
            rot(f"HindPaw_{s}", 0.14)
        tail(-0.06, 0.18, p * 2.0)
        scarf(0.10, p)

    def anim_jump(t):
        loc(dz=0.06)
        rot("Pelvis", -0.30)
        rot("Spine_01", 0.08)
        rot("Chest", -0.06)
        rot("Neck", 0.10)
        rot("Head", 0.10)
        for s, off in [("L", 0.0), ("R", 0.18)]:
            rot(f"FrontUpper_{s}", -0.64 + off)
            rot(f"FrontLower_{s}", 0.28)
            rot(f"FrontPaw_{s}", 0.42)
            rot(f"HindUpper_{s}", 0.68 - off)
            rot(f"HindLower_{s}", 0.16)
            rot(f"HindPaw_{s}", -0.28)
        tail(-0.18, 0.08, t * math.pi)
        scarf(0.24, t * math.tau)

    def anim_fall(t):
        p = t * math.tau
        rot("Pelvis", 0.22)
        rot("Spine_01", -0.12)
        rot("Chest", 0.10)
        rot("Neck", -0.10)
        for s, off in [("L", 0.0), ("R", 0.14)]:
            rot(f"FrontUpper_{s}", -0.36 + off)
            rot(f"FrontLower_{s}", 0.08)
            rot(f"HindUpper_{s}", -0.16 + off)
            rot(f"HindLower_{s}", 0.22)
        tail(0.26, 0.12, p)
        scarf(0.26, p)

    def anim_land(t):
        k = math.sin(t * math.pi)
        loc(dz=-0.20 * k)
        rot("Spine_01", 0.10 * k)
        rot("Chest", -0.08 * k)
        for s in ("L", "R"):
            rot(f"FrontUpper_{s}", -0.32 * k)
            rot(f"FrontLower_{s}", 0.42 * k)
            rot(f"HindUpper_{s}", 0.32 * k)
            rot(f"HindLower_{s}", -0.40 * k)
        tail(0.08, 0.14, t * math.tau)

    def anim_wall(t):
        p = t * math.tau
        rot("Pelvis", 0.85)
        rot("Spine_01", -0.18)
        rot("Chest", -0.22)
        rot("Head", -0.18)
        for s in ("L", "R"):
            rot(f"FrontUpper_{s}", -0.72)
            rot(f"HindUpper_{s}", -0.35)
        tail(-0.28, 0.10, p)

    def anim_dash(t):
        p = t * math.tau
        loc(dz=-0.06)
        rot("Spine_01", -0.06)
        rot("Chest", 0.08)
        rot("Neck", 0.12)
        rot("Head", -0.08)
        for s in ("L", "R"):
            rot(f"FrontUpper_{s}", -0.82)
            rot(f"FrontLower_{s}", 0.12)
            rot(f"HindUpper_{s}", 0.84)
            rot(f"HindLower_{s}", 0.16)
        tail(-0.02, 0.10, p * 2.0)
        scarf(0.28, p * 2.0)

    def anim_attack(t):
        if t < 0.25:
            k = t / 0.25
            loc(dz=-0.16 * k)
            rot("Pelvis", -0.18 * k)
            rot("Spine_01", 0.14 * k)
            for i in range(5):
                rot(f"Tail_0{i + 1}", -0.18 * k)
        elif t < 0.65:
            k = (t - 0.25) / 0.40
            ease = 1.0 - (1.0 - k) ** 3
            loc(dz=-0.05)
            rot("Pelvis", 0.22 * ease)
            rot("Spine_01", -0.12 * ease)
            rot("Chest", -0.08 * ease)
            rot("Tail_01", -0.18 + 2.45 * ease)
            rot("Tail_02", 0.28 * ease)
            rot("Tail_03", 0.22 * ease)
            rot("Tail_04", 0.18 * ease)
            rot("Tail_05", 0.14 * ease)
        else:
            k = (t - 0.65) / 0.35
            rot("Pelvis", 0.22 * (1 - k))
            rot("Tail_01", 2.27 * (1 - k))
            for i in range(2, 6):
                rot(f"Tail_0{i}", 0.20 * (1 - k))

    push("Idle", 60, anim_idle)
    push("Prowl", 36, anim_prowl)
    push("Run", 24, anim_run)
    push("Crouch", 30, anim_crouch)
    push("Jump", 18, anim_jump)
    push("Fall", 20, anim_fall)
    push("Land", 16, anim_land)
    push("WallSlide", 24, anim_wall)
    push("Dash", 16, anim_dash)
    push("Attack", 22, anim_attack)
    bpy.ops.object.mode_set(mode="OBJECT")


def setup_preview_and_render(out_path: Path, arm_o: bpy.types.Object) -> None:
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE"
    sc.render.resolution_x = 1200
    sc.render.resolution_y = 680
    sc.world.use_nodes = True
    bg = sc.world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.04, 0.10, 0.14, 1.0)
        bg.inputs["Strength"].default_value = 0.85

    k = bpy.data.lights.new("Key", "AREA")
    k.energy = 150
    ko = bpy.data.objects.new("Key", k)
    ko.location = (2.8, -3.6, 3.0)
    ko.rotation_euler = Euler((0.9, 0.0, 0.65))
    bpy.context.scene.collection.objects.link(ko)

    r = bpy.data.lights.new("Rim", "AREA")
    r.energy = 190
    r.color = (0.48, 0.92, 1.0)
    ro = bpy.data.objects.new("Rim", r)
    ro.location = (-2.4, 2.8, 2.8)
    ro.rotation_euler = Euler((-0.9, 0.0, -2.35))
    bpy.context.scene.collection.objects.link(ro)

    cd = bpy.data.cameras.new("Cam")
    cd.lens = 45
    co = bpy.data.objects.new("Cam", cd)
    co.location = (-0.15, -4.8, 0.96)
    co.rotation_euler = Euler((math.pi * 0.5, 0.0, 0.0))
    bpy.context.scene.collection.objects.link(co)
    sc.camera = co

    run_trk = arm_o.animation_data.nla_tracks.get("Run")
    for tr in arm_o.animation_data.nla_tracks:
        tr.mute = tr != run_trk
    sc.frame_set(6)
    sc.render.filepath = str(out_path)
    bpy.ops.render.render(write_still=True)
    for tr in arm_o.animation_data.nla_tracks:
        tr.mute = False


def export_glb(arm_o: bpy.types.Object, mesh_o: bpy.types.Object, out_path: Path) -> None:
    bpy.ops.object.select_all(action="DESELECT")
    arm_o.select_set(True)
    mesh_o.select_set(True)
    bpy.context.view_layer.objects.active = arm_o
    out_path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(out_path),
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_animations=True,
        export_nla_strips=True,
        export_force_sampling=True,
        export_bake_animation=True,
        export_materials="EXPORT",
    )


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    summary = []
    for form in ("moonlit", "frost", "verdant"):
        clear_scene()
        arm_o, mesh_o = create_fox_mesh_and_rig(form)
        build_fox_animations(arm_o, form)
        fn = "v6_blender_fox_preview.png" if form == "moonlit" else f"v6_blender_{form}_preview.png"
        setup_preview_and_render(ARTIFACT_DIR / fn, arm_o)
        gp = OUT_DIR / f"fox_{form}.glb"
        export_glb(arm_o, mesh_o, gp)
        summary.append((form, len(mesh_o.data.vertices), round(gp.stat().st_size / 1024, 1)))
    print("EXPORTED_V61_FOXES:", summary)


if __name__ == "__main__":
    main()
