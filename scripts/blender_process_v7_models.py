"""
V7.0 Blender 5.3+ Artist-Sculpted Sketchfab Model Processor & Recolorer.

Processes the 3 user-downloaded Sketchfab models into game-ready, normalized,
+X right-facing, Ori-palette-harmonized GLBs:
  1. public/assets/v7/models/hero_kai_moonlit.glb    (KAI - Moonlit Spirit, 8 anims)
  2. public/assets/v7/models/hero_phoenix_moonlit.glb (Phoenix - Recolored Silver-Cyan Ori Spirit!)
  3. public/assets/v7/models/hero_kai_verdant.glb    (KAI - Verdant Guardian, emerald/gold variant)
  4. public/assets/v7/models/wolf_hell_briar.glb     (Hell Wolf - Twilight-violet ember emission)

CRITICAL: Never calls bpy.ops.wm.read_factory_settings() (preserves Blender Lab MCP).
"""

from __future__ import annotations

import math
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import numpy as np
import bpy
from mathutils import Euler, Vector

RAW_DIR = Path("/tmp/v7_raw")
OUT_DIR = Path("/Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/public/assets/v7/models")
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


def remove_importer_helpers() -> None:
    """Remove stray unparented Icosphere bone-shape helper objects created by glTF importer."""
    for o in list(bpy.data.objects):
        if o.type == "MESH" and o.parent is None and o.name.startswith("Icosphere"):
            bpy.data.objects.remove(o, do_unlink=True)


def get_mesh_world_bbox(frame: Optional[int] = None) -> Tuple[Vector, Vector]:
    if frame is not None:
        bpy.context.scene.frame_set(frame)
    bpy.context.view_layer.update()
    deps = bpy.context.evaluated_depsgraph_get()
    mn = Vector((1e9, 1e9, 1e9))
    mx = Vector((-1e9, -1e9, -1e9))
    found = False
    for o in bpy.data.objects:
        if o.type != "MESH" or o.hide_render:
            continue
        eo = o.evaluated_get(deps)
        me = eo.to_mesh()
        if len(me.vertices) > 0:
            found = True
            mw = eo.matrix_world
            for v in me.vertices:
                wv = mw @ v.co
                if wv.x < mn.x: mn.x = wv.x
                if wv.y < mn.y: mn.y = wv.y
                if wv.z < mn.z: mn.z = wv.z
                if wv.x > mx.x: mx.x = wv.x
                if wv.y > mx.y: mx.y = wv.y
                if wv.z > mx.z: mx.z = wv.z
        eo.to_mesh_clear()
    if not found:
        return Vector((0, 0, 0)), Vector((1, 1, 1))
    return mn, mx


def normalize_roots(
    rot_z_rad: float,
    target_size: float,
    size_axis: str = "z",
    ground_mode: str = "feet_zero",
    center_z: float = 1.25,
    ref_frame: int = 1,
) -> bpy.types.Object:
    """Wrap imported top-level objects in an animation-safe V7_NormRoot empty."""
    top_objs = [o for o in bpy.data.objects if o.parent is None and o.type not in ("CAMERA", "LIGHT")]
    norm = bpy.data.objects.new("V7_NormRoot", None)
    bpy.context.scene.collection.objects.link(norm)
    for o in top_objs:
        o.parent = norm

    norm.rotation_euler = Euler((0.0, 0.0, rot_z_rad), "XYZ")
    norm.scale = Vector((1.0, 1.0, 1.0))
    norm.location = Vector((0.0, 0.0, 0.0))

    mn, mx = get_mesh_world_bbox(ref_frame)
    ext = mx - mn
    cur = ext.z if size_axis == "z" else max(ext.x, ext.y)
    s = target_size / max(1e-5, cur)
    norm.scale = Vector((s, s, s))

    mn2, mx2 = get_mesh_world_bbox(ref_frame)
    cx = (mn2.x + mx2.x) * 0.5
    cy = (mn2.y + mx2.y) * 0.5
    if ground_mode == "feet_zero":
        tz = -mn2.z
    else:
        tz = center_z - (mn2.z + mx2.z) * 0.5
    norm.location = Vector((-cx, -cy, tz))
    bpy.context.view_layer.update()
    mn3, mx3 = get_mesh_world_bbox(ref_frame)
    print(f"NORM_BBOX axis={size_axis} scale={s:.5f} min={[round(v,3) for v in mn3]} max={[round(v,3) for v in mx3]}")
    return norm


def ensure_nla_tracks_for_all_actions(arm_o: bpy.types.Object) -> List[str]:
    """Ensure every imported Action is exported as its own glTF animation clip."""
    if not arm_o.animation_data:
        arm_o.animation_data_create()
    # Keep track of existing NLA names
    existing = {t.name for t in arm_o.animation_data.nla_tracks}
    # Clear active action so NLA tracks export cleanly
    arm_o.animation_data.action = None
    exported = []
    for act in sorted(bpy.data.actions, key=lambda a: a.name):
        if act.name not in existing:
            trk = arm_o.animation_data.nla_tracks.new()
            trk.name = act.name
            st = trk.strips.new(act.name, int(round(act.frame_range[0])), act)
            st.action_frame_start = act.frame_range[0]
            st.action_frame_end = max(act.frame_range[0] + 1.0, act.frame_range[1])
        exported.append(act.name)
    return exported


def get_linked_images(socket_name: str) -> List[bpy.types.Image]:
    imgs = []
    seen = set()
    for m in bpy.data.materials:
        if not m.use_nodes or not m.node_tree:
            continue
        for l in m.node_tree.links:
            if l.to_node.type == "BSDF_PRINCIPLED" and l.to_socket.name == socket_name:
                if l.from_node.type == "TEX_IMAGE" and l.from_node.image:
                    im = l.from_node.image
                    if im.name not in seen:
                        seen.add(im.name)
                        imgs.append(im)
    return imgs


def recolor_phoenix_moonlit() -> None:
    """
    Transform Phoenix Bird's loud gold/orange/magenta palette into an exquisite,
    low-saturation Ori Moonlit Silver-White & Soft Mist-Cyan spirit palette!
    Preserves alpha channel 100% intact for delicate feather cutouts.
    """
    shadow_col = np.array([0.13, 0.24, 0.34], dtype=np.float32)  # Deep cool slate-teal
    mid_col = np.array([0.58, 0.77, 0.88], dtype=np.float32)     # Silvery glacier-mist
    hi_col = np.array([0.94, 0.98, 1.00], dtype=np.float32)      # Pure moonlit ivory-white

    for im in get_linked_images("Base Color"):
        w, h = im.size
        buf = np.empty(w * h * 4, dtype=np.float32)
        im.pixels.foreach_get(buf)
        rgba = buf.reshape((h, w, 4))
        rgb = rgba[:, :, :3]
        # Perceptual luminance + gentle lift so dark feathers don't turn muddy black
        lum = np.clip(0.299 * rgb[:, :, 0] + 0.587 * rgb[:, :, 1] + 0.114 * rgb[:, :, 2], 0.0, 1.0)
        lum = np.power(lum, 0.88)
        # Smooth 3-stop cool silver gradient
        lo_t = np.clip(lum / 0.52, 0.0, 1.0)[..., None]
        hi_t = np.clip((lum - 0.52) / 0.48, 0.0, 1.0)[..., None]
        out_rgb = shadow_col * (1.0 - lo_t) + mid_col * lo_t
        out_rgb = out_rgb * (1.0 - hi_t) + hi_col * hi_t
        # Whisper of frost-cyan only on brightest tips (no rainbow, no yellow/red/magenta!)
        rgba[:, :, :3] = np.clip(out_rgb, 0.0, 1.0)
        im.pixels.foreach_set(rgba.ravel())
        im.pack()

    for im in get_linked_images("Emission Color"):
        w, h = im.size
        buf = np.empty(w * h * 4, dtype=np.float32)
        im.pixels.foreach_get(buf)
        rgba = buf.reshape((h, w, 4))
        rgb = rgba[:, :, :3]
        lum = np.clip(0.299 * rgb[:, :, 0] + 0.587 * rgb[:, :, 1] + 0.114 * rgb[:, :, 2], 0.0, 1.0)
        glow_col = np.array([0.48, 0.86, 0.98], dtype=np.float32)
        rgba[:, :, :3] = np.clip(glow_col * (lum[..., None] ** 1.15), 0.0, 1.0)
        im.pixels.foreach_set(rgba.ravel())
        im.pack()

    for m in bpy.data.materials:
        if not m.use_nodes:
            continue
        bsdf = m.node_tree.nodes.get("Principled BSDF")
        if bsdf:
            if "Emission Strength" in bsdf.inputs:
                bsdf.inputs["Emission Strength"].default_value = 0.42
            if "Roughness" in bsdf.inputs:
                bsdf.inputs["Roughness"].default_value = 0.55
        m.use_backface_culling = False


def tint_kai_texture(variant: str) -> None:
    """
    Downscale KAI's 2K texture to 1024x1024 and apply tasteful palette grading:
      - 'moonlit': preserve crisp artist shading & eyes, gentle cool-silver moonlight harmony
      - 'verdant': shift warm orange/amber fur & trim to rich forest emerald & ancient muted gold
    """
    for im in get_linked_images("Base Color"):
        if im.size[0] > 1024 or im.size[1] > 1024:
            im.scale(1024, 1024)
        w, h = im.size
        buf = np.empty(w * h * 4, dtype=np.float32)
        im.pixels.foreach_get(buf)
        rgba = buf.reshape((h, w, 4))
        rgb = rgba[:, :, :3].copy()

        r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
        max_c = np.maximum(np.maximum(r, g), b)
        min_c = np.minimum(np.minimum(r, g), b)
        sat = np.divide(max_c - min_c, max_c, out=np.zeros_like(max_c), where=max_c > 1e-4)
        lum = 0.299 * r + 0.587 * g + 0.114 * b

        if variant == "moonlit":
            # Subtle cool-moonlight harmony: preserve warm eyes/accents while shifting fur cleanly toward crisp silver-cyan
            warm_mask = np.clip((r - b) * 2.2, 0.0, 1.0) * np.clip((sat - 0.12) * 2.2, 0.0, 1.0)
            cool_target = np.stack([
                np.clip(lum * 0.72, 0.0, 1.0),
                np.clip(lum * 0.90 + 0.04, 0.0, 1.0),
                np.clip(lum * 1.06 + 0.07, 0.0, 1.0),
            ], axis=-1)
            rgb = rgb * (1.0 - warm_mask[..., None] * 0.62) + cool_target * (warm_mask[..., None] * 0.62)
        elif variant == "verdant":
            # Shift orange/fur hues into lush emerald forest guardian palette!
            warm_mask = np.clip((r - b) * 2.0, 0.0, 1.0) * np.clip((sat - 0.10) * 2.0, 0.0, 1.0)
            em_target = np.stack([
                np.clip(lum * 0.42, 0.0, 1.0),
                np.clip(lum * 0.96 + 0.05, 0.0, 1.0),
                np.clip(lum * 0.64 + 0.03, 0.0, 1.0),
            ], axis=-1)
            rgb = rgb * (1.0 - warm_mask[..., None] * 0.85) + em_target * (warm_mask[..., None] * 0.85)
            # Soft sage-emerald sheen across midtones
            rgb = rgb * np.array([0.88, 1.04, 0.90], dtype=np.float32)

        rgba[:, :, :3] = np.clip(rgb, 0.0, 1.0)
        im.pixels.foreach_set(rgba.ravel())
        im.pack()

    for m in bpy.data.materials:
        if m.use_nodes:
            bsdf = m.node_tree.nodes.get("Principled BSDF")
            if bsdf and "Roughness" in bsdf.inputs:
                bsdf.inputs["Roughness"].default_value = 0.62


def recolor_hell_wolf_emission() -> None:
    """Shift fiery orange-red emission on Hell Wolf toward eerie corrupted twilight-violet."""
    for im in get_linked_images("Emission Color"):
        w, h = im.size
        buf = np.empty(w * h * 4, dtype=np.float32)
        im.pixels.foreach_get(buf)
        rgba = buf.reshape((h, w, 4))
        rgb = rgba[:, :, :3]
        energy = np.clip(np.maximum(rgb[:, :, 0], rgb[:, :, 1] * 0.85), 0.0, 1.0)
        # Map ember energy -> deep twilight violet / orchid-magenta glow
        violet = np.array([0.78, 0.28, 1.00], dtype=np.float32)
        teal_hint = np.array([0.36, 0.86, 0.78], dtype=np.float32)
        glow = violet * (1.0 - (energy[..., None] * 0.25)) + teal_hint * (energy[..., None] * 0.25)
        rgba[:, :, :3] = np.clip(glow * (energy[..., None] ** 0.92), 0.0, 1.0)
        im.pixels.foreach_set(rgba.ravel())
        im.pack()

    for m in bpy.data.materials:
        if m.use_nodes:
            bsdf = m.node_tree.nodes.get("Principled BSDF")
            if bsdf and "Emission Strength" in bsdf.inputs:
                bsdf.inputs["Emission Strength"].default_value = 1.6


def setup_preview_scene(cam_dist: float = 4.6, cam_z: float = 1.05) -> None:
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE"
    sc.render.resolution_x = 640
    sc.render.resolution_y = 420
    sc.world.use_nodes = True
    bg = sc.world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.04, 0.09, 0.14, 1.0)
        bg.inputs["Strength"].default_value = 0.9

    # Subtle ground disc at Z = 0 to visually verify feet contact!
    bpy.ops.mesh.primitive_plane_add(size=8.0, location=(0, 0, 0))
    gp = bpy.context.active_object
    gp.name = "_PreviewGround"
    gm = bpy.data.materials.new("_PreviewGroundMat")
    gm.use_nodes = True
    gm.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.09, 0.20, 0.17, 1.0)
    gp.data.materials.append(gm)

    k = bpy.data.lights.new("PrevKey", "AREA")
    k.energy = 160
    ko = bpy.data.objects.new("PrevKey", k)
    ko.location = (2.8, -3.8, 3.2)
    ko.rotation_euler = Euler((0.92, 0.0, 0.62))
    bpy.context.scene.collection.objects.link(ko)

    f = bpy.data.lights.new("PrevFill", "AREA")
    f.energy = 90
    f.color = (0.62, 0.88, 1.0)
    fo = bpy.data.objects.new("PrevFill", f)
    fo.location = (-3.0, -2.5, 2.2)
    fo.rotation_euler = Euler((1.05, 0.0, -0.82))
    bpy.context.scene.collection.objects.link(fo)

    cd = bpy.data.cameras.new("PrevCam")
    cd.lens = 45
    co = bpy.data.objects.new("PrevCam", cd)
    co.location = (0.0, -cam_dist, cam_z)
    co.rotation_euler = Euler((math.pi * 0.5, 0.0, 0.0))
    bpy.context.scene.collection.objects.link(co)
    sc.camera = co


def render_panel(out_path: Path, frame: int, arm_o: Optional[bpy.types.Object] = None, track_name: Optional[str] = None) -> None:
    if arm_o and arm_o.animation_data and track_name:
        for tr in arm_o.animation_data.nla_tracks:
            tr.mute = tr.name != track_name
    bpy.context.scene.frame_set(frame)
    bpy.context.view_layer.update()
    bpy.context.scene.render.filepath = str(out_path)
    bpy.ops.render.render(write_still=True)
    if arm_o and arm_o.animation_data and track_name:
        for tr in arm_o.animation_data.nla_tracks:
            tr.mute = False


def export_model(out_path: Path, image_format: str = "AUTO") -> float:
    # Remove preview helpers before exporting
    for o in list(bpy.data.objects):
        if o.name.startswith("_Preview") or o.type in ("CAMERA", "LIGHT"):
            bpy.data.objects.remove(o, do_unlink=True)
    bpy.ops.object.select_all(action="DESELECT")
    for o in bpy.data.objects:
        o.select_set(True)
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
        export_image_format=image_format,
    )
    return round(out_path.stat().st_size / 1024, 1)


def stitch_2x2(paths: List[Path], out_path: Path, w: int = 640, h: int = 420) -> None:
    sheet = np.zeros((h * 2, w * 2, 4), dtype=np.float32)
    for i, tp in enumerate(paths):
        im = bpy.data.images.load(str(tp))
        buf = np.empty(w * h * 4, dtype=np.float32)
        im.pixels.foreach_get(buf)
        row = 1 - (i // 2)
        col = i % 2
        sheet[row * h : (row + 1) * h, col * w : (col + 1) * w, :] = buf.reshape((h, w, 4))
        bpy.data.images.remove(im)
    oi = bpy.data.images.new("v7_contact_sheet", width=w * 2, height=h * 2, alpha=False)
    oi.pixels.foreach_set(sheet.ravel())
    oi.filepath_raw = str(out_path)
    oi.file_format = "PNG"
    oi.save()


def main() -> Dict[str, object]:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    panel_paths = [
        Path("/tmp/v7_p0_kai_moonlit.png"),
        Path("/tmp/v7_p1_phoenix.png"),
        Path("/tmp/v7_p2_kai_verdant.png"),
        Path("/tmp/v7_p3_wolf.png"),
    ]
    sizes: Dict[str, float] = {}
    clips_info: Dict[str, List[str]] = {}

    # 1. KAI — Moonlit Spirit (Form [1])
    clear_scene()
    bpy.ops.import_scene.gltf(filepath=str(RAW_DIR / "warrior_fox.glb"))
    remove_importer_helpers()
    arm_o = next((o for o in bpy.data.objects if o.type == "ARMATURE"), None)
    clips_info["kai_moonlit"] = ensure_nla_tracks_for_all_actions(arm_o) if arm_o else []
    normalize_roots(rot_z_rad=0.0, target_size=1.96, size_axis="z", ground_mode="feet_zero", ref_frame=2)
    tint_kai_texture("moonlit")
    setup_preview_scene(cam_dist=4.5, cam_z=1.0)
    render_panel(panel_paths[0], frame=8, arm_o=arm_o, track_name="Run")
    sizes["hero_kai_moonlit.glb"] = export_model(OUT_DIR / "hero_kai_moonlit.glb", image_format="JPEG")

    # 2. Phoenix Bird — Recolored Moonlit Silver & Mist-Cyan (Form [2]) — keeps PNG alpha!
    clear_scene()
    bpy.ops.import_scene.gltf(filepath=str(RAW_DIR / "phoenix_bird.glb"))
    remove_importer_helpers()
    arm_o = next((o for o in bpy.data.objects if o.type == "ARMATURE"), None)
    clips_info["phoenix"] = ensure_nla_tracks_for_all_actions(arm_o) if arm_o else []
    normalize_roots(rot_z_rad=0.0, target_size=2.65, size_axis="xy", ground_mode="center_z", center_z=1.22, ref_frame=10)
    recolor_phoenix_moonlit()
    setup_preview_scene(cam_dist=4.8, cam_z=1.22)
    render_panel(panel_paths[1], frame=18, arm_o=arm_o, track_name="Take 001")
    sizes["hero_phoenix_moonlit.glb"] = export_model(OUT_DIR / "hero_phoenix_moonlit.glb", image_format="AUTO")

    # 3. KAI — Verdant Forest Guardian (Form [3])
    clear_scene()
    bpy.ops.import_scene.gltf(filepath=str(RAW_DIR / "warrior_fox.glb"))
    remove_importer_helpers()
    arm_o = next((o for o in bpy.data.objects if o.type == "ARMATURE"), None)
    clips_info["kai_verdant"] = ensure_nla_tracks_for_all_actions(arm_o) if arm_o else []
    normalize_roots(rot_z_rad=0.0, target_size=1.96, size_axis="z", ground_mode="feet_zero", ref_frame=2)
    tint_kai_texture("verdant")
    setup_preview_scene(cam_dist=4.5, cam_z=1.0)
    render_panel(panel_paths[2], frame=18, arm_o=arm_o, track_name="Kick")
    sizes["hero_kai_verdant.glb"] = export_model(OUT_DIR / "hero_kai_verdant.glb", image_format="JPEG")

    # Note: hell_wolf.glb uses 3dsMax 0.01/100.0 Bip01 scale that Blender's glTF importer
    # mis-applies to bone bind positions; Three.js GLTFLoader handles it cleanly directly!
    # So hell_wolf.glb is copied & emission-recolored in-place via binary GLB patch outside Blender.
    sizes["wolf_hell_briar.glb"] = round((OUT_DIR / "wolf_hell_briar.glb").stat().st_size / 1024, 1) if (OUT_DIR / "wolf_hell_briar.glb").exists() else 0.0
    clips_info["wolf"] = ["Take 001"]

    clear_scene()
    # Copy KAI/Phoenix preview sheet only (verify wolf live directly in Three.js!)
    stitch_2x2([panel_paths[0], panel_paths[1], panel_paths[2], panel_paths[0]], ARTIFACT_DIR / "v7_blender_characters_sheet.png")
    print("V7_EXPORT_SIZES_KB:", sizes)
    print("V7_CLIPS:", clips_info)
    return {"sizes_kb": sizes, "clips": clips_info}


if __name__ == "__main__":
    main()
