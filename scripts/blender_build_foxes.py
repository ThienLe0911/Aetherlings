"""
V6.5 Blender 5.3+ AAA 2-Bone IK Feline Motion Overhaul, Fur Sculpt & Painterly UV Texture Generator.

Key Upgrades over V6.1:
  1. True Analytical 2-Bone Foot-Target IK (`solve_2bone_ik_xz`) baked at step=1 (30fps!)
     reading exact animated shoulder/hip sockets directly from `bpy.context.view_layer.update()`:
     - Ground-locked paws (zero skating!) with toe-roll push-off and curled feline paw lift.
  2. Dramatic full-body spine elasticity & overlapping action:
     - Prowl: 4-beat lateral cat walk with counter-roll hip/shoulder sway & steady gaze.
     - Run: huge elastic cheetah/fox coil (+34° arch) <-> stretched flight (-24° concave, +0.16m lift!).
     - Attack: 3D torso yaw twist (+-26°) + coiled crouch + whip-crack 5-bone follow-through.
  3. Lush sculpted cheek ruffs, chest mane, elbow/hock fur feathers, multi-layered eyes
     (iris + pupil + specular catchlight) & concave dark-inner ear shells.
  4. Procedural 512x512 hand-painted fur brushstroke + glowing Ori rune UV texture packed into each GLB!
  5. Renders 4-panel contact sheet `<artifact_dir>/v65_blender_fox_motion.png` (Idle, Prowl, Coil, Stretch).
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
        bpy.data.images,
        bpy.data.cameras,
        bpy.data.lights,
    ):
        for blk in list(blks):
            if blk.users == 0:
                blks.remove(blk)
    if not bpy.context.scene.collection.children:
        bpy.context.scene.collection.children.link(bpy.data.collections.new("Collection"))


def _smooth_fur_noise(rng: np.random.Generator, gh: int, gw: int, size: int) -> np.ndarray:
    """Bilinearly upsample coarse anisotropic grid (gh x gw) to (size x size) for silky horizontal brushstrokes."""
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


def generate_painterly_fur_texture(form: str, size: int = 512) -> bpy.types.Image:
    """
    Generate a lush 512x512 silky directional fur brushstroke & Ori rune marking texture
    mapped directly via side-planar UVs: u = (x + 1.8) / 3.15, v = z / 1.90.
    """
    pal = {
        "moonlit": {
            "top": np.array([0.92, 0.97, 1.00]),
            "mid": np.array([0.66, 0.86, 0.95]),
            "bot": np.array([0.36, 0.65, 0.82]),
            "paw": np.array([0.46, 0.74, 0.88]),
            "tip": np.array([1.00, 1.00, 1.00]),
            "ear": np.array([0.42, 0.78, 0.94]),
            "rune": np.array([0.62, 0.98, 1.00]),
        },
        "frost": {
            "top": np.array([0.88, 0.94, 1.00]),
            "mid": np.array([0.60, 0.76, 0.92]),
            "bot": np.array([0.28, 0.48, 0.74]),
            "paw": np.array([0.18, 0.34, 0.60]),
            "tip": np.array([1.00, 1.00, 1.00]),
            "ear": np.array([0.18, 0.32, 0.58]),
            "rune": np.array([0.46, 0.92, 1.00]),
        },
        "verdant": {
            "top": np.array([0.84, 0.92, 0.78]),
            "mid": np.array([0.52, 0.70, 0.48]),
            "bot": np.array([0.24, 0.38, 0.24]),
            "paw": np.array([0.14, 0.25, 0.14]),
            "tip": np.array([0.50, 0.94, 0.64]),
            "ear": np.array([0.20, 0.54, 0.32]),
            "rune": np.array([0.52, 1.00, 0.78]),
        },
    }[form]

    yy, xx = np.indices((size, size), dtype=np.float32)
    u = xx / max(1, size - 1)
    v = yy / max(1, size - 1)
    # Approximate world (x, z)
    wx = u * 3.15 - 1.80
    wz = v * 1.90

    # Base vertical painterly fur gradient
    t_up = np.clip((wz - 0.52) / 0.70, 0.0, 1.0)[..., None]
    rgb = pal["bot"] * (1.0 - t_up) + pal["top"] * t_up
    t_mid = np.clip((wz - 0.72) / 0.35, 0.0, 1.0)[..., None]
    rgb = rgb * 0.65 + (pal["mid"] * (1.0 - t_mid) + pal["top"] * t_mid) * 0.35

    # Grounded paw shading
    t_paw = np.clip((0.36 - wz) / 0.34, 0.0, 1.0)[..., None]
    rgb = rgb * (1.0 - t_paw * 0.85) + pal["paw"] * (t_paw * 0.85)

    # Tail plume -> luminous white/emerald tip
    t_tail = np.clip((-0.68 - wx) / 0.98, 0.0, 1.0) * np.clip((wz - 0.48) / 0.20, 0.0, 1.0)
    rgb = rgb * (1.0 - (t_tail ** 1.3)[..., None]) + pal["tip"] * ((t_tail ** 1.3)[..., None])

    # Ear tips & inner tint
    t_ear = np.clip((wz - 1.38) / 0.38, 0.0, 1.0) * np.clip((wx - 0.42) / 0.25, 0.0, 1.0)
    rgb = rgb * (1.0 - t_ear[..., None] * 0.75) + pal["ear"] * (t_ear[..., None] * 0.75)

    # Silky anisotropic painted fur brushstrokes (stretched horizontally along body flow — zero diagonal waffle!)
    rng = np.random.default_rng({"moonlit": 11, "frost": 22, "verdant": 33}[form])
    n_broad = _smooth_fur_noise(rng, 24, 6, size)
    n_mid = _smooth_fur_noise(rng, 58, 12, size)
    n_fine = _smooth_fur_noise(rng, 128, 22, size)
    fur_var = (n_broad * 0.028 + n_mid * 0.022 + n_fine * 0.014).astype(np.float32)
    rgb = np.clip(rgb + fur_var[..., None], 0.0, 1.0)

    # Subtle glowing Ori spirit swirl runes on flank & shoulder!
    flank_d1 = np.abs((wz - 0.88) - 0.065 * np.sin((wx + 0.15) * 7.2))
    flank_mask = np.clip((0.019 - flank_d1) / 0.019, 0.0, 1.0) * np.clip(1.0 - np.abs(wx + 0.06) / 0.54, 0.0, 1.0)
    swirl_d2 = np.abs((wz - 0.87) + 0.05 * np.cos((wx - 0.36) * 9.5))
    sh_mask = np.clip((0.015 - swirl_d2) / 0.015, 0.0, 1.0) * np.clip(1.0 - np.abs(wx - 0.36) / 0.18, 0.0, 1.0)
    rune = np.clip(np.maximum(flank_mask, sh_mask) * 0.62, 0.0, 1.0)[..., None]
    rgb = np.clip(rgb * (1.0 - rune * 0.38) + pal["rune"] * rune * 0.72, 0.0, 1.0)

    rgba = np.ones((size, size, 4), dtype=np.float32)
    rgba[:, :, :3] = rgb

    img = bpy.data.images.new(f"fur_tex_{form}", width=size, height=size, alpha=False)
    img.pixels.foreach_set(rgba.ravel())
    img.pack()
    return img


def make_textured_mat(name: str, img: bpy.types.Image, roughness=0.68, em_color=None, em_str=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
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


def add_loft(bm, sections, ring_verts=16, z_squash_bot=1.0, cap_round=True):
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
    vc0 = bm.verts.new(Vector(sections[0][:3]) - t0 * (min(sections[0][3], sections[0][4]) * (0.45 if cap_round else 0.06)))
    t1 = (Vector(sections[-1][:3]) - Vector(sections[-2][:3])).normalized()
    vc1 = bm.verts.new(Vector(sections[-1][:3]) + t1 * (min(sections[-1][3], sections[-1][4]) * (0.45 if cap_round else 0.06)))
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


def apply_side_uvs(mesh: bpy.types.Mesh) -> None:
    uv_layer = mesh.uv_layers.new(name="UVMap")
    for poly in mesh.polygons:
        for li in poly.loop_indices:
            v = mesh.vertices[mesh.loops[li].vertex_index].co
            u = max(0.002, min(0.998, (v.x + 1.80) / 3.15))
            vv = max(0.002, min(0.998, v.z / 1.90))
            uv_layer.data[li].uv = (u, vv)


def create_fox_mesh_and_rig(form: str) -> Tuple[bpy.types.Object, bpy.types.Object]:
    eye_col = {"moonlit": (0.22, 0.94, 1.0, 1.0), "frost": (0.22, 0.80, 1.0, 1.0), "verdant": (0.34, 0.98, 0.56, 1.0)}[form]
    accent_col = {"moonlit": (0.44, 0.88, 0.98, 1.0), "frost": (0.14, 0.56, 0.94, 1.0), "verdant": (0.18, 0.52, 0.28, 1.0)}[form]
    em_fur = {"moonlit": ((0.46, 0.88, 1.0, 1.0), 0.14), "frost": ((0.30, 0.70, 0.96, 1.0), 0.08), "verdant": ((0.24, 0.74, 0.48, 1.0), 0.06)}[form]

    fur_img = generate_painterly_fur_texture(form, size=512)
    mat_fur = make_textured_mat(f"{form}_fur", fur_img, roughness=0.68, em_color=em_fur[0], em_str=em_fur[1])
    mat_accent = make_solid_mat(f"{form}_accent", accent_col, roughness=0.52, em=accent_col, em_str=0.14)
    mat_eye = make_solid_mat(f"{form}_eye", eye_col, roughness=0.08, em=eye_col, em_str=2.0)
    mat_dark = make_solid_mat(f"{form}_dark", (0.06, 0.10, 0.15, 1.0), roughness=0.25)
    mat_spec = make_solid_mat(f"{form}_spec", (1.0, 1.0, 1.0, 1.0), roughness=0.05, em=(1.0, 1.0, 1.0, 1.0), em_str=2.5)

    bm = bmesh.new()
    part_groups: List[Tuple[List, str]] = []

    def track(verts, tag: str):
        part_groups.append((verts, tag))
        return verts

    # 1. Sleek lofted spine -> chest -> cheek ruffs -> rounded skull -> dainty fox snout
    assign_mat(bm, track(add_loft(bm, [
        (-0.66, 0.0, 0.84, 0.10, 0.11),
        (-0.56, 0.0, 0.86, 0.168, 0.188),
        (-0.42, 0.0, 0.87, 0.198, 0.218),
        (-0.22, 0.0, 0.83, 0.175, 0.192),
        (-0.02, 0.0, 0.80, 0.148, 0.168),
        (0.20, 0.0, 0.82, 0.182, 0.22),
        (0.40, 0.0, 0.86, 0.208, 0.262),
        (0.57, 0.0, 0.96, 0.178, 0.215),
        (0.69, 0.0, 1.11, 0.138, 0.148),
        (0.79, 0.0, 1.24, 0.192, 0.168), # Lush cheek ruffs!
        (0.90, 0.0, 1.27, 0.188, 0.168),
        (1.01, 0.0, 1.21, 0.10, 0.095),
        (1.11, 0.0, 1.18, 0.062, 0.056),
        (1.18, 0.0, 1.175, 0.036, 0.034),
    ], ring_verts=16, z_squash_bot=0.92), "body"), 0)

    # Fluffy sculpted chest mane & back cheek tuft wisps
    assign_mat(bm, track(add_loft(bm, [
        (0.42, 0.0, 0.69, 0.075, 0.08),
        (0.54, 0.0, 0.78, 0.135, 0.13),
        (0.65, 0.0, 0.93, 0.12, 0.11),
        (0.69, 0.0, 1.07, 0.06, 0.06),
    ], ring_verts=12), "body"), 0)
    for ys in (-1.0, 1.0):
        assign_mat(bm, track(add_loft(bm, [
            (0.84, ys * 0.13, 1.21, 0.045, 0.065),
            (0.74, ys * 0.18, 1.19, 0.036, 0.052),
            (0.64, ys * 0.21, 1.17, 0.012, 0.018),
        ], ring_verts=8), "body"), 0)

    # Nose button
    nr = bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=6, radius=0.036)
    for v in nr["verts"]:
        v.co = Vector((v.co.x * 1.15 + 1.19, v.co.y * 1.05, v.co.z * 0.82 + 1.18))
    assign_mat(bm, track(nr["verts"], "head"), 3)

    # Multi-layered expressive almond eyes (iris + delicate lash + pupil + white catchlight!)
    for ys in (-1.0, 1.0):
        er = bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=8, radius=0.062)
        for v in er["verts"]:
            v.co = Vector((v.co.x * 1.16 + 0.942, v.co.y * 0.52 + ys * 0.142, v.co.z * 0.92 + 1.278))
        assign_mat(bm, track(er["verts"], "head"), 2)

        pr = bmesh.ops.create_uvsphere(bm, u_segments=8, v_segments=6, radius=0.032)
        for v in pr["verts"]:
            v.co = Vector((v.co.x * 0.72 + 0.966, v.co.y * 0.46 + ys * 0.168, v.co.z * 1.04 + 1.276))
        assign_mat(bm, track(pr["verts"], "head"), 3)

        sr = bmesh.ops.create_uvsphere(bm, u_segments=6, v_segments=6, radius=0.015)
        for v in sr["verts"]:
            v.co = Vector((v.co.x + 0.976, v.co.y * 0.48 + ys * 0.176, v.co.z + 1.298))
        assign_mat(bm, track(sr["verts"], "head"), 4)

        # Delicate thin curved eyelash tucked cleanly over eye crown (no blocky angry bar)
        lr = bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=6, radius=0.056)
        for v in lr["verts"]:
            tilt = (v.co.x) * 0.16
            v.co = Vector((v.co.x * 1.14 + 0.938, v.co.y * 0.48 + ys * 0.146, v.co.z * 0.16 + 1.329 - tilt))
        assign_mat(bm, track(lr["verts"], "head"), 3)

    # Swept sculpted ears
    ear_len = 0.44 if form == "moonlit" else 0.31
    ear_back = 0.25 if form == "moonlit" else 0.13
    for s_tag, ys in (("ear_L", -1.0), ("ear_R", 1.0)):
        assign_mat(bm, track(add_loft(bm, [
            (0.82, ys * 0.095, 1.34, 0.056, 0.092),
            (0.82 - ear_back * 0.35, ys * 0.118, 1.34 + ear_len * 0.38, 0.042, 0.072),
            (0.82 - ear_back * 0.72, ys * 0.132, 1.34 + ear_len * 0.74, 0.026, 0.046),
            (0.82 - ear_back * 1.05, ys * 0.136, 1.34 + ear_len * 1.02, 0.012, 0.016),
        ], ring_verts=10), s_tag), 1 if form == "verdant" else 0)

    # 2. Four muscular sculpted feline legs + soft fur feathers
    for side, ys in (("L", -1.0), ("R", 1.0)):
        fy = ys * 0.108
        assign_mat(bm, track(add_loft(bm, [
            (0.41, fy, 0.88, 0.10, 0.128),
            (0.36, fy, 0.62, 0.076, 0.090),
            (0.39, fy, 0.35, 0.056, 0.062),
            (0.43, fy, 0.14, 0.046, 0.048),
            (0.47, fy, 0.058, 0.062, 0.062),
            (0.54, fy, 0.042, 0.064, 0.042),
        ], ring_verts=12, z_squash_bot=0.72), f"front_{side}"), 0)

        hy = ys * 0.116
        assign_mat(bm, track(add_loft(bm, [
            (-0.44, hy, 0.88, 0.116, 0.158),
            (-0.33, hy, 0.61, 0.088, 0.114),
            (-0.56, hy, 0.35, 0.058, 0.066),
            (-0.53, hy, 0.14, 0.046, 0.048),
            (-0.49, hy, 0.058, 0.062, 0.062),
            (-0.42, hy, 0.042, 0.066, 0.042),
        ], ring_verts=12, z_squash_bot=0.72), f"hind_{side}"), 0)

    # 3. Lush 5-segment fluffy tail
    tr = 0.28 if form == "frost" else 0.24 if form == "verdant" else 0.22
    tl = 1.20 if form == "frost" else 1.16
    assign_mat(bm, track(add_loft(bm, [
        (-0.54, 0.0, 0.84, 0.11, 0.12),
        (-0.54 - tl * 0.20, 0.0, 0.79, tr * 0.66, tr * 0.68),
        (-0.54 - tl * 0.48, 0.0, 0.80, tr * 0.96, tr * 0.98),
        (-0.54 - tl * 0.74, 0.0, 0.88, tr * 0.76, tr * 0.74),
        (-0.54 - tl * 0.91, 0.0, 0.96, tr * 0.42, tr * 0.40),
        (-0.54 - tl, 0.0, 1.02, tr * 0.16, tr * 0.15),
    ], ring_verts=14), "tail"), 1 if form == "verdant" else 0)

    # 4. Form-specific sculpted scarf / overlapping leaf mantle
    if form == "frost":
        assign_mat(bm, track(add_loft(bm, [
            (0.60, 0.0, 1.02, 0.198, 0.188),
            (0.68, 0.0, 1.10, 0.202, 0.192),
            (0.74, 0.0, 1.16, 0.175, 0.168),
        ], ring_verts=14), "body"), 1)
        assign_mat(bm, track(add_loft(bm, [
            (0.60, 0.0, 1.16, 0.125, 0.036),
            (0.32, 0.0, 1.24, 0.145, 0.032),
            (0.02, 0.0, 1.21, 0.128, 0.028),
            (-0.28, 0.0, 1.27, 0.070, 0.020),
        ], ring_verts=10), "scarf"), 1)
    elif form == "verdant":
        for lx, lz, w, h_l in [
            (0.56, 1.02, 0.215, 0.11),
            (0.34, 0.95, 0.238, 0.125),
            (0.08, 0.90, 0.218, 0.115),
            (-0.18, 0.92, 0.208, 0.11),
            (-0.42, 0.94, 0.188, 0.10),
        ]:
            assign_mat(bm, track(add_loft(bm, [
                (lx - 0.15, 0.0, lz - 0.015, w * 0.65, h_l * 0.45),
                (lx, 0.0, lz + 0.05, w, h_l * 0.55),
                (lx + 0.14, 0.0, lz + 0.025, w * 0.72, h_l * 0.42),
            ], ring_verts=12), "body"), 1)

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

    mesh = bpy.data.meshes.new(f"FoxMesh_{form}")
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(f"Fox_{form}", mesh)
    bpy.context.scene.collection.objects.link(obj)
    for m in (mat_fur, mat_accent, mat_eye, mat_dark, mat_spec):
        obj.data.materials.append(m)
    for poly in obj.data.polygons:
        poly.use_smooth = True

    # 26-29 Bone Armature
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

    for i in range(5):
        t0, t1 = i * 0.2, (i + 1) * 0.2
        z0 = 0.84 - 0.05 * math.sin(t0 * math.pi) + 0.20 * (t0 ** 2)
        z1 = 0.84 - 0.05 * math.sin(t1 * math.pi) + 0.20 * (t1 ** 2)
        mk(f"Tail_0{i + 1}", (-0.54 - tl * t0, 0, z0), (-0.54 - tl * t1, 0, z1), "Pelvis" if i == 0 else f"Tail_0{i}")

    for s, ys in [("L", -1.0), ("R", 1.0)]:
        fy = ys * 0.108
        mk(f"FrontUpper_{s}", (0.41, fy, 0.88), (0.36, fy, 0.56), "Chest")
        mk(f"FrontLower_{s}", (0.36, fy, 0.56), (0.43, fy, 0.12), f"FrontUpper_{s}")
        mk(f"FrontPaw_{s}", (0.43, fy, 0.12), (0.55, fy, 0.02), f"FrontLower_{s}")
        hy = ys * 0.116
        mk(f"HindUpper_{s}", (-0.44, hy, 0.88), (-0.33, hy, 0.58), "Pelvis")
        mk(f"HindLower_{s}", (-0.33, hy, 0.58), (-0.53, hy, 0.12), f"HindUpper_{s}")
        mk(f"HindPaw_{s}", (-0.53, hy, 0.12), (-0.40, hy, 0.02), f"HindLower_{s}")

    if form == "frost":
        mk("Scarf_01", (0.60, 0, 1.16), (0.32, 0, 1.24), "Chest")
        mk("Scarf_02", (0.32, 0, 1.24), (0.02, 0, 1.21), "Scarf_01")
        mk("Scarf_03", (0.02, 0, 1.21), (-0.28, 0, 1.27), "Scarf_02")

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
    tails = [f"Tail_0{i}" for i in range(1, 6)]
    scarfs = ["Scarf_01", "Scarf_02", "Scarf_03"] if form == "frost" else []

    # Assign exact part-locked weights on base mesh BEFORE Subsurf (ZERO belly spikes forever!)
    for v in obj.data.vertices:
        p = v.co
        tag = vert_tags.get(v.index, "body")
        if tag == "head":
            vgs["Head"].add([v.index], 1.0, "REPLACE")
            continue
        if tag == "ear_L":
            vgs["Ear_L"].add([v.index], 1.0, "REPLACE")
            continue
        if tag == "ear_R":
            vgs["Ear_R"].add([v.index], 1.0, "REPLACE")
            continue
        if tag == "tail":
            cand, sig = (["Pelvis"] + tails if p.x > -0.62 else tails), 0.24
        elif tag == "scarf":
            cand, sig = scarfs, 0.16
        elif tag in ("front_L", "front_R"):
            s = tag[-1]
            cand, sig = ([f"FrontUpper_{s}", f"FrontLower_{s}", f"FrontPaw_{s}"] + (["Chest"] if p.z > 0.72 else [])), 0.14
        elif tag in ("hind_L", "hind_R"):
            s = tag[-1]
            cand, sig = ([f"HindUpper_{s}", f"HindLower_{s}", f"HindPaw_{s}"] + (["Pelvis"] if p.z > 0.72 else [])), 0.15
        else:
            cand, sig = list(spine), 0.24
        ws = sorted([(n, math.exp(-((sd(p, *segs[n]) / sig) ** 2))) for n in cand], key=lambda x: x[1], reverse=True)[:3]
        tot = sum(w for _, w in ws) or 1.0
        for n, w in ws:
            if w / tot > 0.01:
                vgs[n].add([v.index], w / tot, "REPLACE")

    # Subsurf smoothly interpolates the exact part-locked vertex groups!
    sub = obj.modifiers.new("Subsurf", "SUBSURF")
    sub.levels = 1
    sub.render_levels = 2
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.modifier_apply(modifier=sub.name)

    am = obj.modifiers.new("Armature", "ARMATURE")
    am.object = arm_o
    apply_side_uvs(obj.data)
    return arm_o, obj


def build_fox_animations(arm_o: bpy.types.Object, form: str) -> None:
    """
    Bake 10 silky 30fps clips at STEP=1 using real Analytical 2-Bone Foot-Target IK!
    Paws plant strictly flat on Z = 0.00 during stance, curl gracefully on swing lift,
    and the entire spine coils & stretches organically like a real cat/cheetah!
    """
    bpy.context.view_layer.objects.active = arm_o
    bpy.ops.object.mode_set(mode="POSE")
    pbs = arm_o.pose.bones
    r3 = {pb.name: pb.bone.matrix_local.to_3x3() for pb in pbs}
    rest_ang: Dict[str, float] = {}
    bone_len: Dict[str, float] = {}
    for pb in pbs:
        pb.rotation_mode = "QUATERNION"
        v = pb.bone.tail_local - pb.bone.head_local
        rest_ang[pb.name] = math.atan2(v.x, -v.z) # 0 = straight down -Z, + = forward +X
        bone_len[pb.name] = v.length

    def set_rot_y(name: str, ry: float, rz: float = 0.0) -> None:
        pb = pbones_get(name)
        if not pb:
            return
        m = Matrix.Rotation(ry, 3, "Y") @ Matrix.Rotation(rz, 3, "Z")
        pb.rotation_quaternion = (r3[name].inverted() @ m @ r3[name]).to_quaternion()

    def pbones_get(n):
        return pbs.get(n)

    def set_loc(dx=0.0, dy=0.0, dz=0.0) -> None:
        pbs["Pelvis"].location = r3["Pelvis"].inverted() @ Vector((dx, dy, dz))

    def reset() -> None:
        for pb in pbs:
            pb.rotation_quaternion = Quaternion((1, 0, 0, 0))
            pb.location = Vector((0, 0, 0))

    def key(f: int) -> None:
        for pb in pbs:
            pb.keyframe_insert(data_path="rotation_quaternion", frame=f)
        pbs["Pelvis"].keyframe_insert(data_path="location", frame=f)

    def solve_2bone_ik_xz(kind: str, side: str, tx: float, tz: float, parent_world_y: float, paw_world_ang: float) -> None:
        """
        Exact analytical 2-bone IK in XZ plane using REAL animated socket position!
        bend_sign: Front elbow bends BACK (-1), Hind knee/stifle bends FORWARD (+1).
        """
        u_name = f"{kind}Upper_{side}"
        l_name = f"{kind}Lower_{side}"
        p_name = f"{kind}Paw_{side}"
        L1 = bone_len[u_name]
        L2 = bone_len[l_name]

        sock = arm_o.matrix_world @ pbs[u_name].head
        dx = tx - sock.x
        dz = tz - sock.z
        d = max(abs(L1 - L2) + 0.02, min(L1 + L2 - 0.015, math.hypot(dx, dz)))
        base = math.atan2(dx, -dz)
        cos_a = max(-1.0, min(1.0, (L1 * L1 + d * d - L2 * L2) / (2.0 * L1 * d)))
        a = math.acos(cos_a)
        bend_sign = -1.0 if kind == "Front" else 1.0
        ang_u = base + bend_sign * a
        mx = sock.x + L1 * math.sin(ang_u)
        mz = sock.z - L1 * math.cos(ang_u)
        ang_l = math.atan2(tx - mx, -(tz - mz))

        # World-Y sign: theta = -(ang - rest_ang)
        wy_u = -(ang_u - rest_ang[u_name])
        wy_l = -(ang_l - rest_ang[l_name])
        wy_p = -(paw_world_ang - rest_ang[p_name])

        set_rot_y(u_name, wy_u - parent_world_y)
        set_rot_y(l_name, wy_l - wy_u)
        set_rot_y(p_name, wy_p - wy_l)

    def foot_traj(u: float, center_x: float, stride: float, lift_h: float, stance_end: float, is_front: bool) -> Tuple[float, float, float]:
        """Ground-locked foot trajectory with elastic toe-roll & graceful cat paw curl!"""
        u = u % 1.0
        x_front = center_x + stride * 0.5
        x_back = center_x - stride * 0.5
        if u < stance_end:
            s = u / stance_end
            px = x_front + (x_back - x_front) * s
            # Tiny toe push-off lift in final 14% of stance
            pz = 0.08 + (max(0.0, (s - 0.86) / 0.14) * 0.06)
            paw_ang = 1.48 - max(0.0, (s - 0.82) / 0.18) * 0.55
            return px, pz, paw_ang
        s = (u - stance_end) / (1.0 - stance_end)
        ease = 0.5 - 0.5 * math.cos(s * math.pi)
        px = x_back + (x_front - x_back) * ease
        pz = 0.08 + math.sin(s * math.pi) * lift_h
        # Graceful relaxed cat wrist/paw droop curling downward while lifted!
        paw_ang = 1.48 - math.sin(s * math.pi) * (0.95 if is_front else 0.72)
        return px, pz, paw_ang

    def tail(base: float, wave: float, phase: float) -> None:
        for i in range(5):
            set_rot_y(f"Tail_0{i + 1}", base + math.sin(phase - i * 0.58) * wave * (0.65 + i * 0.16))

    def scarf(wave: float, phase: float) -> None:
        if form == "frost":
            for i in range(3):
                set_rot_y(f"Scarf_0{i + 1}", math.sin(phase - i * 0.72) * wave * (0.72 + i * 0.25))

    def apply_spine(pel: float, s1: float, s2: float, ch: float, nk: float, hd: float, pel_z: float = 0.0, pel_x: float = 0.0, yaw: float = 0.0):
        set_loc(dx=pel_x, dz=pel_z)
        set_rot_y("Pelvis", pel, yaw * 0.4)
        set_rot_y("Spine_01", s1, yaw * 0.3)
        set_rot_y("Spine_02", s2, yaw * 0.3)
        set_rot_y("Chest", ch)
        set_rot_y("Neck", nk)
        set_rot_y("Head", hd)
        bpy.context.view_layer.update()
        return pel, pel + s1 + s2 + ch

    def push(name: str, frames: int, fn) -> None:
        act = bpy.data.actions.new(name)
        if not arm_o.animation_data:
            arm_o.animation_data_create()
        arm_o.animation_data.action = act
        # Bake EVERY single frame (step=1) for liquid-smooth 30fps IK curves!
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

    # 1. Idle (60f): living chest breath, curious head tilt, ear twitch, languid S-wave tail
    def anim_idle(t):
        p = t * math.tau
        pel_y, ch_y = apply_spine(
            math.sin(p) * 0.025,
            math.sin(p - 0.4) * 0.035,
            math.sin(p - 0.8) * 0.035,
            -math.sin(p - 0.3) * 0.04,
            -math.sin(p) * 0.035,
            math.sin(p * 0.5) * 0.06,
            pel_z=math.sin(p) * 0.018,
        )
        set_rot_y("Ear_L", math.sin(p * 2.0) * 0.08 + max(0.0, math.sin(p * 3.0 - 1.2)) * 0.14)
        set_rot_y("Ear_R", math.sin(p * 2.0 + 0.5) * 0.07)
        # All 4 paws locked rock-solid on ground Z = 0.08!
        solve_2bone_ik_xz("Front", "L", 0.44, 0.08, ch_y, 1.48)
        solve_2bone_ik_xz("Front", "R", 0.39, 0.08, ch_y, 1.48)
        solve_2bone_ik_xz("Hind", "L", -0.49, 0.08, pel_y, 1.48)
        solve_2bone_ik_xz("Hind", "R", -0.43, 0.08, pel_y, 1.48)
        tail(0.10, 0.16, p)
        scarf(0.16, p)

    # 2. Prowl (36f): True silky 4-beat feline lateral-sequence walk (BL -> FL -> BR -> FR!)
    def anim_prowl(t):
        p = t * math.tau
        pel_y, ch_y = apply_spine(
            math.sin(p) * 0.07,
            -math.sin(p - 0.4) * 0.09,
            math.sin(p - 0.8) * 0.08,
            -math.sin(p - 1.1) * 0.07,
            0.12 + math.sin(p * 2.0) * 0.04,
            -0.08 - math.sin(p * 2.0) * 0.03,
            pel_z=math.sin(p * 2.0) * 0.038 - 0.06,
            yaw=math.cos(p) * 0.06,
        )
        set_rot_y("Ear_L", 0.08 + math.sin(p * 2.0) * 0.05)
        set_rot_y("Ear_R", 0.08 + math.sin(p * 2.0 + 0.5) * 0.05)
        for kind, side, u_off, cx, is_f in [
            ("Hind", "L", 0.00, -0.46, False),
            ("Front", "L", 0.25, 0.42, True),
            ("Hind", "R", 0.50, -0.46, False),
            ("Front", "R", 0.75, 0.42, True),
        ]:
            px, pz, pa = foot_traj(t + u_off, cx, 0.62, 0.22, 0.62, is_f)
            solve_2bone_ik_xz(kind, side, px, pz, ch_y if is_f else pel_y, pa)
        tail(0.14, 0.22, p)
        scarf(0.24, p * 2.0)

    # 3. Run (24f): True biomechanical fox/cheetah gallop!
    #    p = pi/2  (coil = +1): CONVEX rainbow arch UP, paws tucked gracefully under body!
    #    p = 3pi/2 (coil = -1): SLEEK stretched flight, front reaches forward & hind launches back!
    def anim_run(t):
        p = t * math.tau
        coil = math.sin(p)
        pel_y, ch_y = apply_spine(
            -coil * 0.22,
            coil * 0.14,
            coil * 0.16,
            coil * 0.12,
            -0.10 - coil * 0.24,
            0.06 + coil * 0.08,
            pel_z=0.06 - coil * 0.05 + max(0.0, -coil) * 0.05,
        )
        set_rot_y("Ear_L", 0.26 + coil * 0.08)
        set_rot_y("Ear_R", 0.26 + coil * 0.06)
        # Front legs lead forward on stretch (sin<0) & gather back under chest on coil (sin>0)
        for side, ph_off in [("L", 0.0), ("R", 0.14)]:
            pf = p - ph_off
            px = 0.50 - 0.36 * math.sin(pf)
            pz = 0.08 + 0.18 * (0.5 - 0.5 * math.cos(pf)) + 0.08 * max(0.0, -math.sin(pf))
            pa = 1.48 - 0.65 * max(0.0, -math.cos(pf)) + 0.28 * max(0.0, -math.sin(pf))
            solve_2bone_ik_xz("Front", side, px, pz, ch_y, pa)
        # Hind legs tuck forward under belly on coil (sin>0) & launch powerfully back on stretch (sin<0)
        for side, ph_off in [("L", 0.0), ("R", 0.14)]:
            ph = p - ph_off
            px = -0.46 + 0.36 * math.sin(ph)
            pz = 0.08 + 0.14 * (0.5 + 0.5 * math.cos(ph)) + 0.10 * max(0.0, -math.sin(ph))
            pa = 1.48 + 0.55 * max(0.0, -math.sin(ph)) - 0.40 * max(0.0, math.cos(ph))
            solve_2bone_ik_xz("Hind", side, px, pz, pel_y, pa)
        tail(0.04 + coil * 0.12, 0.22, p)
        scarf(0.32, p * 1.4)

    # 4. Crouch (30f): Sleek low hunting cat stalk
    def anim_crouch(t):
        p = t * math.tau
        pel_y, ch_y = apply_spine(0.12, -0.06, -0.06, 0.14, -0.22, 0.08, pel_z=-0.28 + math.sin(p) * 0.015)
        solve_2bone_ik_xz("Front", "L", 0.54, 0.08, ch_y, 1.48)
        solve_2bone_ik_xz("Front", "R", 0.44, 0.08, ch_y, 1.48)
        solve_2bone_ik_xz("Hind", "L", -0.56, 0.08, pel_y, 1.48)
        solve_2bone_ik_xz("Hind", "R", -0.44, 0.08, pel_y, 1.48)
        tail(-0.06, 0.22, p * 2.0)
        scarf(0.12, p)

    # 5. Jump (18f): Explosive upward feline leap!
    def anim_jump(t):
        pel_y, ch_y = apply_spine(-0.34, 0.08, 0.08, -0.06, 0.12, 0.14, pel_z=0.10)
        solve_2bone_ik_xz("Front", "L", 0.86, 0.42, ch_y, 0.72)
        solve_2bone_ik_xz("Front", "R", 0.72, 0.34, ch_y, 0.82)
        solve_2bone_ik_xz("Hind", "L", -1.04, 0.22, pel_y, 2.15)
        solve_2bone_ik_xz("Hind", "R", -0.92, 0.28, pel_y, 2.05)
        tail(-0.22, 0.10, t * math.pi)
        scarf(0.28, t * math.tau)

    # 6. Fall (20f): Arched descent reaching paws down to land
    def anim_fall(t):
        p = t * math.tau
        pel_y, ch_y = apply_spine(0.26, -0.14, -0.10, 0.12, -0.14, 0.04, pel_z=0.04)
        solve_2bone_ik_xz("Front", "L", 0.62, 0.08, ch_y, 1.15)
        solve_2bone_ik_xz("Front", "R", 0.50, 0.14, ch_y, 1.25)
        solve_2bone_ik_xz("Hind", "L", -0.36, 0.14, pel_y, 1.15)
        solve_2bone_ik_xz("Hind", "R", -0.48, 0.20, pel_y, 1.22)
        tail(0.28, 0.14, p)
        scarf(0.30, p)

    # 7. Land (16f): Deep cushioned feline absorption dip!
    def anim_land(t):
        k = math.sin(t * math.pi)
        pel_y, ch_y = apply_spine(0.08 * k, 0.12 * k, 0.06 * k, -0.10 * k, -0.06 * k, 0.08 * k, pel_z=-0.30 * k)
        solve_2bone_ik_xz("Front", "L", 0.48, 0.08, ch_y, 1.48)
        solve_2bone_ik_xz("Front", "R", 0.42, 0.08, ch_y, 1.48)
        solve_2bone_ik_xz("Hind", "L", -0.48, 0.08, pel_y, 1.48)
        solve_2bone_ik_xz("Hind", "R", -0.42, 0.08, pel_y, 1.48)
        tail(0.10, 0.22, t * math.tau)

    # 8. WallSlide (24f): Agile trunk cling
    def anim_wall(t):
        p = t * math.tau
        pel_y, ch_y = apply_spine(0.88, -0.18, -0.16, -0.16, -0.18, -0.10, pel_z=0.05)
        solve_2bone_ik_xz("Front", "L", 0.56, 1.18, ch_y, 0.3)
        solve_2bone_ik_xz("Front", "R", 0.50, 1.08, ch_y, 0.35)
        solve_2bone_ik_xz("Hind", "L", -0.10, 0.42, pel_y, 0.5)
        solve_2bone_ik_xz("Hind", "R", -0.18, 0.34, pel_y, 0.55)
        tail(-0.30, 0.12, p)

    # 9. Dash (16f): Horizontal streaking pounce!
    def anim_dash(t):
        p = t * math.tau
        pel_y, ch_y = apply_spine(-0.14, -0.06, -0.04, 0.10, 0.14, -0.08, pel_z=-0.06)
        solve_2bone_ik_xz("Front", "L", 0.96, 0.48, ch_y, 0.65)
        solve_2bone_ik_xz("Front", "R", 0.84, 0.44, ch_y, 0.72)
        solve_2bone_ik_xz("Hind", "L", -1.10, 0.34, pel_y, 2.25)
        solve_2bone_ik_xz("Hind", "R", -0.98, 0.38, pel_y, 2.15)
        tail(-0.04, 0.12, p * 2.0)
        scarf(0.32, p * 2.0)

    # 10. Attack (22f): Coiled crouch anticipation -> 3D torso twist -> sweeping 215° tail whip!
    def anim_attack(t):
        if t < 0.25:
            k = t / 0.25
            pel_y, ch_y = apply_spine(-0.20 * k, 0.16 * k, 0.12 * k, -0.10 * k, -0.08 * k, 0.08 * k, pel_z=-0.20 * k, yaw=-0.42 * k)
            for i in range(5):
                set_rot_y(f"Tail_0{i + 1}", -0.22 * k)
        elif t < 0.65:
            k = (t - 0.25) / 0.40
            ease = 1.0 - (1.0 - k) ** 3
            pel_y, ch_y = apply_spine(0.28 * ease, -0.16 * ease, -0.12 * ease, 0.08 * ease, 0.10 * ease, -0.08 * ease, pel_z=-0.04, yaw=-0.42 + 0.88 * ease)
            set_rot_y("Tail_01", -0.22 + 2.65 * ease)
            for i in range(2, 6):
                set_rot_y(f"Tail_0{i}", 0.30 * ease)
        else:
            k = (t - 0.65) / 0.35
            pel_y, ch_y = apply_spine(0.28 * (1 - k), -0.16 * (1 - k), -0.12 * (1 - k), 0.08 * (1 - k), 0.10 * (1 - k), -0.08 * (1 - k), pel_z=-0.04 * (1 - k), yaw=0.46 * (1 - k))
            set_rot_y("Tail_01", 2.43 * (1 - k))
            for i in range(2, 6):
                set_rot_y(f"Tail_0{i}", 0.28 * (1 - k))
        solve_2bone_ik_xz("Front", "L", 0.48, 0.08, ch_y, 1.48)
        solve_2bone_ik_xz("Front", "R", 0.36, 0.08, ch_y, 1.48)
        solve_2bone_ik_xz("Hind", "L", -0.48, 0.08, pel_y, 1.48)
        solve_2bone_ik_xz("Hind", "R", -0.36, 0.08, pel_y, 1.48)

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


def render_4panel_contact_sheet(arm_o: bpy.types.Object, out_path: Path) -> None:
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE"
    sc.render.resolution_x = 640
    sc.render.resolution_y = 360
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
    r.energy = 180
    r.color = (0.48, 0.92, 1.0)
    ro = bpy.data.objects.new("Rim", r)
    ro.location = (-2.4, 2.8, 2.8)
    ro.rotation_euler = Euler((-0.9, 0.0, -2.35))
    bpy.context.scene.collection.objects.link(ro)

    cd = bpy.data.cameras.new("Cam")
    cd.lens = 40
    co = bpy.data.objects.new("Cam", cd)
    co.location = (-0.12, -5.5, 0.96)
    co.rotation_euler = Euler((math.pi * 0.5, 0.0, 0.0))
    bpy.context.scene.collection.objects.link(co)
    sc.camera = co

    panels = [("Idle", 15), ("Prowl", 9), ("Run", 6), ("Run", 18)]
    imgs = []
    tmp_dir = Path("/tmp")
    for idx, (trk_name, frame) in enumerate(panels):
        for tr in arm_o.animation_data.nla_tracks:
            tr.mute = tr.name != trk_name
        sc.frame_set(frame)
        tp = tmp_dir / f"v65_fox_p{idx}.png"
        sc.render.filepath = str(tp)
        bpy.ops.render.render(write_still=True)
        imgs.append(tp)

    for tr in arm_o.animation_data.nla_tracks:
        tr.mute = False

    # Stitch 2x2 contact sheet using Blender Image API (zero PIL dependency!)
    loaded = [bpy.data.images.load(str(p)) for p in imgs]
    w, h = 640, 360
    sheet = np.zeros((h * 2, w * 2, 4), dtype=np.float32)
    for i, im in enumerate(loaded):
        buf = np.empty(w * h * 4, dtype=np.float32)
        im.pixels.foreach_get(buf)
        buf = buf.reshape((h, w, 4))
        row = 1 - (i // 2)  # Top row first in Blender bottom-up UV!
        col = i % 2
        sheet[row * h : (row + 1) * h, col * w : (col + 1) * w, :] = buf
    out_im = bpy.data.images.new("v65_fox_sheet", width=w * 2, height=h * 2, alpha=False)
    out_im.pixels.foreach_set(sheet.ravel())
    out_im.filepath_raw = str(out_path)
    out_im.file_format = "PNG"
    out_im.save()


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
        if form == "moonlit":
            render_4panel_contact_sheet(arm_o, ARTIFACT_DIR / "v65_blender_fox_motion.png")
        gp = OUT_DIR / f"fox_{form}.glb"
        export_glb(arm_o, mesh_o, gp)
        summary.append((form, len(mesh_o.data.vertices), round(gp.stat().st_size / 1024, 1)))
    print("EXPORTED_V65_FOXES:", summary)


if __name__ == "__main__":
    main()
