#!/usr/bin/env python3
"""
Slice Owner-approved hand-painted V3 artworks into clean, soft-feathered
Spine/Live2D body-part PNGs + pivot manifest for Three.js hierarchical rigging.

Outputs:
  - public/assets/v4/spine/*.png
  - public/assets/v4/spine/manifest.json
  - src/v4/engine/spineManifest.ts
  - <artifact_dir>/v45_spine_parts_proof.jpg  (contact sheet with red + pivots)
"""

from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path("/Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings")
SRC_DIR = ROOT / "public/assets/v3"
OUT_DIR = ROOT / "public/assets/v4/spine"
TS_OUT = ROOT / "src/v4/engine/spineManifest.ts"
PROOF_PATH = Path(
    "/Users/thienlehoang/.gemini/antigravity/brain/c5f1e8ca-fb43-4f2e-9933-80083cce72b1/v45_spine_parts_proof.jpg"
)

Point = Tuple[float, float]


def make_poly_mask(
    size: Tuple[int, int],
    poly: List[Point],
    feather: float = 3.5,
) -> Image.Image:
    mask = Image.new("L", size, 0)
    draw = ImageDraw.Draw(mask)
    draw.polygon(poly, fill=255)
    if feather > 0:
        mask = mask.filter(ImageFilter.GaussianBlur(radius=feather))
    return mask


def subtract_poly(mask: Image.Image, poly: List[Point], feather: float = 3.0) -> Image.Image:
    cut = make_poly_mask(mask.size, poly, feather=feather)
    m = np.asarray(mask, dtype=np.float32) / 255.0
    c = np.asarray(cut, dtype=np.float32) / 255.0
    out = np.clip(m * (1.0 - c), 0.0, 1.0)
    return Image.fromarray((out * 255.0).astype(np.uint8), mode="L")


def add_ellipse(
    mask: Image.Image,
    cx: float,
    cy: float,
    rx: float,
    ry: float,
    feather: float = 4.0,
) -> Image.Image:
    add = Image.new("L", mask.size, 0)
    draw = ImageDraw.Draw(add)
    draw.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=255)
    if feather > 0:
        add = add.filter(ImageFilter.GaussianBlur(radius=feather))
    m = np.asarray(mask, dtype=np.float32)
    a = np.asarray(add, dtype=np.float32)
    return Image.fromarray(np.clip(np.maximum(m, a), 0, 255).astype(np.uint8), mode="L")


def extract_part(
    src: Image.Image,
    mask: Image.Image,
    bbox: Tuple[int, int, int, int],
    pivot_src: Point,
    attach_src: Optional[Point] = None,
    flip_h: bool = False,
) -> Tuple[Image.Image, Dict[str, float]]:
    """Crop masked region from src and compute normalized pivot metadata."""
    w_src, h_src = src.size
    x0, y0, x1, y1 = [int(round(v)) for v in bbox]
    x0 = max(0, x0)
    y0 = max(0, y0)
    x1 = min(w_src, x1)
    y1 = min(h_src, y1)

    src_arr = np.asarray(src.convert("RGBA"), dtype=np.float32)
    m_arr = np.asarray(mask, dtype=np.float32) / 255.0

    # Multiply original alpha with mask alpha
    out_arr = src_arr.copy()
    out_arr[:, :, 3] *= m_arr

    crop = Image.fromarray(np.clip(out_arr[y0:y1, x0:x1], 0, 255).astype(np.uint8), mode="RGBA")
    cw, ch = crop.size
    px = pivot_src[0] - x0
    py = pivot_src[1] - y0
    ax = (attach_src[0] if attach_src else pivot_src[0])
    ay = (attach_src[1] if attach_src else pivot_src[1])

    if flip_h:
        crop = crop.transpose(Image.FLIP_LEFT_RIGHT)
        px = cw - px
        ax = w_src - ax

    pivot_u = px / max(1, cw)
    # V=1 is top in Three.js PlaneGeometry, V=0 is bottom
    pivot_v = 1.0 - (py / max(1, ch))

    return crop, {
        "width": cw,
        "height": ch,
        "pivotU": round(pivot_u, 4),
        "pivotV": round(pivot_v, 4),
        "pivotSrcX": round(ax, 2),
        "pivotSrcY": round(ay, 2),
        "srcW": w_src,
        "srcH": h_src,
    }


def extract_weapon_upright(
    src: Image.Image,
    mask: Image.Image,
    hilt_src: Point,
    tip_src: Point,
    flip_h: bool = False,
    padding: int = 18,
) -> Tuple[Image.Image, Dict[str, float]]:
    """
    Rotate a weapon cutout cleanly so its hilt is at bottom-center and tip points straight UP (+Y).
    """
    src_arr = np.asarray(src.convert("RGBA"), dtype=np.float32)
    m_arr = np.asarray(mask, dtype=np.float32) / 255.0
    out_arr = src_arr.copy()
    out_arr[:, :, 3] *= m_arr
    full = Image.fromarray(np.clip(out_arr, 0, 255).astype(np.uint8), mode="RGBA")

    hx, hy = hilt_src
    tx, ty = tip_src
    if flip_h:
        full = full.transpose(Image.FLIP_LEFT_RIGHT)
        hx = full.width - hx
        tx = full.width - tx

    # Vector from hilt -> tip in image coords (+Y down)
    vx = tx - hx
    vy = ty - hy
    length = math.hypot(vx, vy)
    # Desired vector in image coords is (0, -length) (straight up)
    # Angle from current vector to (0, -1): atan2(vx, -vy)
    # PIL rotates counter-clockwise for positive degrees
    rot_deg = math.degrees(math.atan2(vx, -vy))

    # Build a centered canvas around the hilt so rotation never clips
    half = int(math.ceil(length + 90))
    canvas = Image.new("RGBA", (half * 2, half * 2), (0, 0, 0, 0))
    ox = int(round(half - hx))
    oy = int(round(half - hy))
    canvas.paste(full, (ox, oy), full)

    rotated = canvas.rotate(rot_deg, resample=Image.BICUBIC, center=(half, half))

    # Find tight alpha bbox while preserving horizontal symmetry around hilt center (half)
    r_arr = np.asarray(rotated)
    alpha = r_arr[:, :, 3]
    ys, xs = np.where(alpha > 14)
    if len(xs) == 0:
        raise RuntimeError("Weapon extraction produced empty image!")

    y_min = max(0, int(ys.min()) - padding)
    y_max = min(rotated.height, int(ys.max()) + padding)
    max_dx = max(abs(int(xs.min()) - half), abs(int(xs.max()) - half)) + padding
    x_min = max(0, half - max_dx)
    x_max = min(rotated.width, half + max_dx)

    crop = rotated.crop((x_min, y_min, x_max, y_max))
    cw, ch = crop.size
    pivot_u = (half - x_min) / max(1, cw)
    pivot_v = 1.0 - ((half - y_min) / max(1, ch))
    tip_px_from_pivot = length
    return crop, {
        "width": cw,
        "height": ch,
        "pivotU": round(pivot_u, 4),
        "pivotV": round(pivot_v, 4),
        "pivotSrcX": round(hilt_src[0], 2),
        "pivotSrcY": round(hilt_src[1], 2),
        "bladeLenPx": round(tip_px_from_pivot, 2),
        "srcW": src.width,
        "srcH": src.height,
    }


def paint_soft_fur_patch(
    img: Image.Image,
    pts: List[Point],
    width: float,
    color_core: Tuple[int, int, int],
    color_edge: Tuple[int, int, int],
) -> Image.Image:
    """Smoothly paint a tapered luminous fur bridge matching the Ori art style."""
    # Evaluate smooth polyline samples with rounded endcaps and subtle width taper
    overlay = Image.new("RGBA", img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)
    samples: List[Point] = []
    for i in range(len(pts) - 1):
        x0, y0 = pts[i]
        x1, y1 = pts[i + 1]
        for s in range(12):
            t = s / 12.0
            samples.append((x0 + (x1 - x0) * t, y0 + (y1 - y0) * t))
    samples.append(pts[-1])
    n = len(samples)
    for i, (px, py) in enumerate(samples):
        u = i / max(1, n - 1)
        # Smooth bell taper: blends cleanly into upper tail and root!
        taper = 0.55 + 0.45 * math.sin(u * math.pi)
        r_edge = width * 0.58 * taper
        d.ellipse((px - r_edge, py - r_edge, px + r_edge, py + r_edge), fill=(*color_edge, 240))
    for i, (px, py) in enumerate(samples):
        u = i / max(1, n - 1)
        taper = 0.50 + 0.50 * math.sin(u * math.pi)
        r_core = width * 0.36 * taper
        d.ellipse((px - r_core, py - r_core - 2.0, px + r_core, py + r_core - 2.0), fill=(*color_core, 250))
    overlay = overlay.filter(ImageFilter.GaussianBlur(radius=3.8))
    return Image.alpha_composite(img, overlay)


def extend_upper_leg(part: Image.Image, shift_up_px: int = 24) -> Image.Image:
    """Extend upper thigh/shoulder pixels softly upward so far wolf legs tuck under torso."""
    arr = np.asarray(part.convert("RGBA"), dtype=np.float32)
    h, w, _ = arr.shape
    ys, _ = np.where(arr[:, :, 3] > 30)
    if len(ys) == 0:
        return part
    top_y = int(ys.min())
    sample_y = min(h - 1, top_y + 12)
    out = np.zeros((h + shift_up_px, w, 4), dtype=np.float32)
    out[shift_up_px:, :, :] = arr
    sample_row = arr[sample_y : sample_y + 1, :, :]
    for y in range(shift_up_px + top_y + 1):
        # Taper softly towards top so it blends cleanly behind torso
        t = y / max(1, shift_up_px + top_y)
        fade = min(1.0, t * 1.65)
        out[y, :, :3] = sample_row[0, :, :3] * 0.85
        out[y, :, 3] = np.maximum(out[y, :, 3], sample_row[0, :, 3] * fade)
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), mode="RGBA")


def save_part(
    name: str,
    img: Image.Image,
    meta: Dict[str, float],
    manifest: Dict[str, Dict[str, float]],
    preview_items: List[Tuple[str, Image.Image, Dict[str, float]]],
) -> None:
    out_path = OUT_DIR / f"{name}.png"
    img.save(out_path, optimize=True)
    manifest[name] = meta
    preview_items.append((name, img, meta))


def slice_form_a(manifest, preview_items) -> None:
    """hero_a_idle.png (556x648) — Moonlit Spirit (already facing RIGHT +X)."""
    src = Image.open(SRC_DIR / "hero_a_idle.png").convert("RGBA")
    sz = src.size

    # Clean sword silhouette polygon (excludes tail tip above & feet right)
    sword_poly = [
        (338, 396), (346, 412), (288, 466), (266, 514),
        (216, 560), (144, 594), (66, 616), (6, 618),
        (14, 588), (64, 540), (124, 492), (168, 458),
        (232, 424), (266, 408), (308, 394),
    ]
    sword_mask = make_poly_mask(sz, sword_poly, feather=2.2)
    sword_img, sword_meta = extract_weapon_upright(
        src, sword_mask, hilt_src=(285, 434), tip_src=(22, 600), flip_h=False, padding=14
    )
    save_part("a_sword", sword_img, sword_meta, manifest, preview_items)

    # Outer Left Ear (big ear pointing up-left)
    ear_l_poly = [
        (210, 42), (262, 64), (314, 108), (358, 152),
        (356, 206), (322, 224), (266, 198), (228, 146), (206, 86),
    ]
    ear_l_mask = make_poly_mask(sz, ear_l_poly, feather=3.5)
    img, meta = extract_part(src, ear_l_mask, (200, 38, 366, 232), (342, 178))
    save_part("a_ear_l", img, meta, manifest, preview_items)

    # Outer Right Ear (far ear pointing up-right)
    ear_r_poly = [
        (486, 150), (504, 86), (528, 42), (552, 68),
        (548, 134), (526, 192), (492, 218), (478, 186),
    ]
    ear_r_mask = make_poly_mask(sz, ear_r_poly, feather=3.2)
    img, meta = extract_part(src, ear_r_mask, (472, 38, 556, 226), (484, 176))
    save_part("a_ear_r", img, meta, manifest, preview_items)

    # Head + two glowing horns/antlers (ears excluded cleanly)
    head_mask = make_poly_mask(
        sz,
        [
            (305, 10), (496, 10), (508, 146), (496, 238),
            (462, 278), (382, 278), (344, 240), (328, 148),
        ],
        feather=3.5,
    )
    head_mask = subtract_poly(head_mask, ear_l_poly, feather=2.2)
    head_mask = subtract_poly(head_mask, ear_r_poly, feather=2.2)
    head_mask = add_ellipse(head_mask, 412, 258, 42, 24, feather=5.0)
    img, meta = extract_part(src, head_mask, (300, 6, 514, 286), (412, 266))
    save_part("a_head", img, meta, manifest, preview_items)

    # Torso (neck overlap + chest + waist + pelvis overlap, clean chin trimmed)
    torso_mask = make_poly_mask(
        sz,
        [
            (372, 266), (442, 266), (464, 316), (460, 412),
            (450, 488), (366, 488), (356, 405), (352, 316),
        ],
        feather=4.5,
    )
    torso_mask = add_ellipse(torso_mask, 408, 456, 42, 32, feather=5.5)
    img, meta = extract_part(src, torso_mask, (346, 260, 474, 496), (406, 442))
    save_part("a_torso", img, meta, manifest, preview_items)

    # Near Left Arm (sword arm, sword blade & pommel removed cleanly)
    arm_l_mask = make_poly_mask(
        sz,
        [
            (334, 294), (374, 312), (364, 362), (326, 424),
            (304, 458), (272, 464), (258, 434), (282, 376),
        ],
        feather=3.5,
    )
    blade_cut = [
        (264, 458), (222, 495), (14, 616), (6, 580),
        (180, 450), (266, 438),
    ]
    arm_l_mask = subtract_poly(arm_l_mask, blade_cut, feather=2.0)
    # Trim small dark hilt stub sticking right of gripping fist
    arm_l_mask = subtract_poly(arm_l_mask, [(305, 420), (344, 396), (346, 430), (308, 462)], feather=2.0)
    arm_l_mask = add_ellipse(arm_l_mask, 352, 320, 22, 20, feather=4.0)
    img, meta = extract_part(src, arm_l_mask, (248, 286, 384, 470), (352, 318))
    save_part("a_arm_l", img, meta, manifest, preview_items)

    # Far Right Arm
    arm_r_mask = make_poly_mask(
        sz,
        [
            (448, 310), (476, 306), (506, 362), (538, 426),
            (536, 468), (484, 472), (464, 412), (446, 360),
        ],
        feather=3.5,
    )
    arm_r_mask = add_ellipse(arm_r_mask, 458, 328, 20, 20, feather=4.0)
    img, meta = extract_part(src, arm_r_mask, (440, 300, 548, 478), (458, 328))
    save_part("a_arm_r", img, meta, manifest, preview_items)

    # Near Left Leg
    leg_l_mask = make_poly_mask(
        sz,
        [
            (346, 416), (414, 420), (412, 498), (378, 578),
            (372, 646), (294, 646), (308, 558), (326, 474),
        ],
        feather=3.5,
    )
    leg_l_mask = add_ellipse(leg_l_mask, 376, 444, 30, 28, feather=5.0)
    img, meta = extract_part(src, leg_l_mask, (290, 410, 422, 648), (376, 444))
    save_part("a_leg_l", img, meta, manifest, preview_items)

    # Far Right Leg
    leg_r_mask = make_poly_mask(
        sz,
        [
            (408, 420), (466, 420), (478, 498), (466, 566),
            (500, 624), (428, 634), (414, 566), (402, 488),
        ],
        feather=3.5,
    )
    leg_r_mask = add_ellipse(leg_r_mask, 434, 444, 28, 28, feather=5.0)
    img, meta = extract_part(src, leg_r_mask, (396, 414, 506, 638), (434, 444))
    save_part("a_leg_r", img, meta, manifest, preview_items)

    # Tail — extract upper painted fur plume + lower root cleanly, bridge smoothly with tapered fur
    tail_src = src.copy()
    # Clean organic S-curve silhouette around the real tail (drops sword aura wisps completely!)
    tail_mask = make_poly_mask(
        sz,
        [
            (116, 294), (206, 292), (242, 344), (226, 424),
            (226, 476), (254, 504), (304, 496), (344, 466),
            (360, 476), (334, 514), (274, 536), (218, 526),
            (184, 478), (178, 396), (118, 354),
        ],
        feather=4.5,
    )
    tail_img, tail_meta = extract_part(tail_src, tail_mask, (112, 286, 368, 554), (344, 474))
    # Clear only the small dark sword-guard pixels inside the curve (softly, no hard box edge)
    t_arr = np.asarray(tail_img, dtype=np.float32)
    ys, xs = np.indices((t_arr.shape[0], t_arr.shape[1]))
    lum = (t_arr[:, :, 0] + t_arr[:, :, 1] + t_arr[:, :, 2]) / 3.0
    dx_b = (xs - 135.0) / 52.0
    dy_b = (ys - 208.0) / 48.0
    in_ellipse = (dx_b * dx_b + dy_b * dy_b) < 1.0
    t_arr[in_ellipse & (lum < 175), 3] *= 0.0
    tail_img = Image.fromarray(np.clip(t_arr, 0, 255).astype(np.uint8), mode="RGBA")
    tail_img = paint_soft_fur_patch(
        tail_img,
        [(80, 122), (79, 158), (92, 194), (120, 218), (158, 224), (196, 214), (226, 196)],
        width=28,
        color_core=(216, 245, 252),
        color_edge=(126, 186, 206),
    )
    save_part("a_tail", tail_img, tail_meta, manifest, preview_items)


def slice_form_b(manifest, preview_items) -> None:
    """hero_b_idle.png (750x660) — Spirit Fox, flipped horizontally so hero faces RIGHT (+X)."""
    src = Image.open(SRC_DIR / "hero_b_idle.png").convert("RGBA")
    sz = src.size

    # Curved crescent sword (orig left -> flipped right)
    sword_poly = [
        (278, 408), (296, 434), (242, 478), (204, 526),
        (134, 560), (54, 560), (8, 504), (66, 506),
        (138, 488), (196, 444), (240, 412),
    ]
    sword_mask = make_poly_mask(sz, sword_poly, feather=2.2)
    sword_img, sword_meta = extract_weapon_upright(
        src, sword_mask, hilt_src=(262, 434), tip_src=(24, 508), flip_h=True, padding=14
    )
    save_part("b_sword", sword_img, sword_meta, manifest, preview_items)

    # Far ear (orig left ear)
    ear_l_poly = [(302, 118), (326, 56), (366, 16), (392, 46), (378, 128), (334, 146)]
    img, meta = extract_part(
        src, make_poly_mask(sz, ear_l_poly, 3.0), (294, 12, 398, 152), (344, 134), flip_h=True
    )
    save_part("b_ear_l", img, meta, manifest, preview_items)

    # Near big ear (orig right ear)
    ear_r_poly = [(384, 132), (424, 62), (512, 22), (528, 56), (484, 138), (434, 166)]
    img, meta = extract_part(
        src, make_poly_mask(sz, ear_r_poly, 3.0), (376, 18, 534, 174), (416, 148), flip_h=True
    )
    save_part("b_ear_r", img, meta, manifest, preview_items)

    # Head (excluding both ears & scarf)
    head_mask = make_poly_mask(
        sz,
        [(268, 92), (468, 92), (476, 186), (438, 240), (318, 242), (272, 198)],
        feather=3.5,
    )
    head_mask = subtract_poly(head_mask, ear_l_poly, 2.2)
    head_mask = subtract_poly(head_mask, ear_r_poly, 2.2)
    img, meta = extract_part(src, head_mask, (262, 86, 484, 248), (382, 232), flip_h=True)
    save_part("b_head", img, meta, manifest, preview_items)

    # Flowing Scarf Tails (trailing ribbon -> flipped to trail LEFT!)
    scarf_t_mask = make_poly_mask(
        sz,
        [(422, 206), (514, 154), (668, 140), (740, 224), (736, 276), (584, 306), (428, 294)],
        feather=3.5,
    )
    img, meta = extract_part(src, scarf_t_mask, (416, 136, 744, 310), (434, 246), flip_h=True)
    save_part("b_scarf_tail", img, meta, manifest, preview_items)

    # Scarf Neck Collar
    scarf_n_mask = make_poly_mask(
        sz,
        [(298, 212), (448, 208), (452, 276), (392, 304), (308, 298)],
        feather=3.5,
    )
    img, meta = extract_part(src, scarf_n_mask, (294, 204, 458, 310), (376, 256), flip_h=True)
    save_part("b_scarf_neck", img, meta, manifest, preview_items)

    # Torso (cleanly below scarf collar)
    torso_mask = make_poly_mask(
        sz,
        [(308, 276), (442, 276), (452, 376), (446, 480), (320, 480), (298, 372)],
        feather=4.5,
    )
    torso_mask = add_ellipse(torso_mask, 376, 444, 46, 34, 5.5)
    img, meta = extract_part(src, torso_mask, (292, 268, 462, 488), (378, 440), flip_h=True)
    save_part("b_torso", img, meta, manifest, preview_items)

    # Sword-holding arm (orig left -> flipped near RIGHT arm, tightened cleanly)
    arm_l_mask = make_poly_mask(
        sz,
        [(304, 294), (336, 308), (320, 372), (288, 434), (272, 460), (232, 454), (242, 408), (276, 354)],
        feather=3.0,
    )
    arm_l_mask = add_ellipse(arm_l_mask, 314, 312, 20, 18, 3.8)
    img, meta = extract_part(src, arm_l_mask, (226, 288, 344, 466), (314, 312), flip_h=True)
    save_part("b_arm_l", img, meta, manifest, preview_items)

    # Free arm (orig right -> flipped far LEFT arm, tightened cleanly)
    arm_r_mask = make_poly_mask(
        sz,
        [(406, 278), (438, 280), (482, 346), (518, 424), (514, 468), (468, 468), (450, 404), (412, 342)],
        feather=3.0,
    )
    arm_r_mask = add_ellipse(arm_r_mask, 424, 298, 20, 18, 3.8)
    img, meta = extract_part(src, arm_r_mask, (400, 272, 524, 474), (424, 298), flip_h=True)
    save_part("b_arm_r", img, meta, manifest, preview_items)

    # Front/near leg (orig left)
    leg_l_mask = make_poly_mask(
        sz,
        [(304, 418), (382, 422), (376, 504), (354, 578), (338, 646), (264, 642), (276, 558), (288, 482)],
        feather=3.5,
    )
    leg_l_mask = add_ellipse(leg_l_mask, 336, 444, 32, 28, 5.0)
    img, meta = extract_part(src, leg_l_mask, (260, 412, 388, 650), (336, 444), flip_h=True)
    save_part("b_leg_l", img, meta, manifest, preview_items)

    # Rear/far leg (orig right)
    leg_r_mask = make_poly_mask(
        sz,
        [(372, 418), (456, 422), (488, 504), (506, 596), (510, 658), (448, 658), (434, 566), (394, 498)],
        feather=3.5,
    )
    leg_r_mask = add_ellipse(leg_r_mask, 416, 444, 32, 28, 5.0)
    img, meta = extract_part(src, leg_r_mask, (366, 412, 516, 660), (416, 444), flip_h=True)
    save_part("b_leg_r", img, meta, manifest, preview_items)

    # Fluffy Fox Tail (orig right -> flipped LEFT, clean root!)
    tail_mask = make_poly_mask(
        sz,
        [(458, 454), (546, 436), (622, 408), (716, 422), (742, 492), (674, 562), (558, 578), (474, 540)],
        feather=4.0,
    )
    tail_mask = subtract_poly(tail_mask, [(440, 402), (526, 402), (518, 456), (440, 460)], 3.0)
    tail_mask = subtract_poly(tail_mask, [(440, 466), (508, 498), (508, 580), (442, 580)], 3.0)
    img, meta = extract_part(src, tail_mask, (450, 404, 746, 582), (468, 478), flip_h=True)
    save_part("b_tail", img, meta, manifest, preview_items)


def slice_form_c(manifest, preview_items) -> None:
    """hero_c_idle.png (674x654) — Leaf Knight, strip mossy floor patch."""
    src = Image.open(SRC_DIR / "hero_c_idle.png").convert("RGBA")
    sz = src.size

    # Left & Right glowing daggers
    dag_l_mask = make_poly_mask(
        sz,
        [(188, 428), (242, 444), (192, 502), (96, 566), (14, 588), (16, 548), (104, 484)],
        feather=2.0,
    )
    img, meta = extract_weapon_upright(src, dag_l_mask, (206, 456), (26, 568), flip_h=False, padding=14)
    save_part("c_dagger_l", img, meta, manifest, preview_items)

    dag_r_mask = make_poly_mask(
        sz,
        [(422, 442), (476, 426), (576, 498), (652, 564), (648, 608), (556, 576), (464, 506)],
        feather=2.0,
    )
    img, meta = extract_weapon_upright(src, dag_r_mask, (456, 456), (636, 588), flip_h=False, padding=14)
    save_part("c_dagger_r", img, meta, manifest, preview_items)

    # Left & Right luminous ears
    ear_l_poly = [(238, 128), (264, 46), (312, 12), (320, 68), (288, 146)]
    img, meta = extract_part(src, make_poly_mask(sz, ear_l_poly, 3.0), (232, 8, 326, 154), (274, 138))
    save_part("c_ear_l", img, meta, manifest, preview_items)

    ear_r_poly = [(368, 138), (414, 52), (484, 16), (488, 72), (434, 154)]
    img, meta = extract_part(src, make_poly_mask(sz, ear_r_poly, 3.0), (362, 12, 494, 164), (388, 142))
    save_part("c_ear_r", img, meta, manifest, preview_items)

    # Hooded Head (excluding 2 ears)
    head_mask = make_poly_mask(
        sz,
        [(212, 126), (316, 84), (412, 118), (422, 232), (376, 294), (254, 294), (212, 224)],
        feather=3.5,
    )
    head_mask = subtract_poly(head_mask, ear_l_poly, 2.2)
    head_mask = subtract_poly(head_mask, ear_r_poly, 2.2)
    img, meta = extract_part(src, head_mask, (206, 80, 428, 300), (316, 276))
    save_part("c_head", img, meta, manifest, preview_items)

    # Leaf Cloak + Rune Tabard + trailing side leaf (arms excluded, stray leaf specks trimmed)
    arm_l_poly = [(216, 362), (262, 366), (238, 444), (216, 474), (178, 466), (186, 412)]
    arm_r_poly = [(402, 366), (446, 362), (486, 422), (486, 472), (438, 474), (422, 434)]
    cloak_mask = make_poly_mask(
        sz,
        [(200, 292), (426, 260), (496, 356), (558, 502), (528, 492), (474, 402), (422, 490), (344, 488), (316, 558), (274, 486), (186, 372)],
        feather=4.0,
    )
    cloak_mask = subtract_poly(cloak_mask, arm_l_poly, 2.2)
    cloak_mask = subtract_poly(cloak_mask, arm_r_poly, 2.2)
    img, meta = extract_part(src, cloak_mask, (182, 254, 566, 564), (316, 326))
    save_part("c_cloak", img, meta, manifest, preview_items)

    # Left & Right Arms (cleanly trimmed of sword pommels)
    arm_l_clean = subtract_poly(make_poly_mask(sz, arm_l_poly, 3.0), [(170, 444), (214, 438), (206, 484), (168, 482)], 2.0)
    img, meta = extract_part(src, arm_l_clean, (174, 356, 268, 474), (238, 376))
    save_part("c_arm_l", img, meta, manifest, preview_items)

    arm_r_clean = subtract_poly(make_poly_mask(sz, arm_r_poly, 3.0), [(450, 438), (498, 444), (498, 484), (458, 484)], 2.0)
    img, meta = extract_part(src, arm_r_clean, (396, 356, 492, 474), (424, 376))
    save_part("c_arm_r", img, meta, manifest, preview_items)

    # Left & Right Legs (cleanly stripped of ground grass & cloak hem!)
    leg_l_mask = make_poly_mask(
        sz,
        [(252, 472), (306, 478), (306, 558), (288, 626), (252, 626), (250, 542)],
        feather=3.0,
    )
    img, meta = extract_part(src, leg_l_mask, (246, 466, 316, 632), (284, 488))
    save_part("c_leg_l", img, meta, manifest, preview_items)

    leg_r_mask = make_poly_mask(
        sz,
        [(348, 478), (416, 478), (438, 562), (434, 646), (398, 646), (376, 562)],
        feather=3.0,
    )
    img, meta = extract_part(src, leg_r_mask, (342, 472, 444, 650), (378, 492))
    save_part("c_leg_r", img, meta, manifest, preview_items)


def slice_wolf(manifest, preview_items) -> None:
    """monster_briar.png (640x361) — Shadow Briar Wolf (already facing RIGHT +X)."""
    src = Image.open(SRC_DIR / "monster_briar.png").convert("RGBA")
    sz = src.size

    # Tail
    tail_mask = make_poly_mask(
        sz,
        [(2, 168), (88, 152), (176, 114), (204, 154), (168, 224), (82, 260), (4, 238)],
        feather=4.0,
    )
    img, meta = extract_part(src, tail_mask, (0, 110, 210, 266), (186, 156))
    save_part("w_tail", img, meta, manifest, preview_items)

    # Head + horns + glowing violet eye
    head_mask = make_poly_mask(
        sz,
        [(456, 4), (588, 4), (638, 146), (638, 234), (546, 234), (478, 198), (452, 108)],
        feather=4.0,
    )
    head_mask = add_ellipse(head_mask, 488, 142, 34, 48, 6.0)
    img, meta = extract_part(src, head_mask, (446, 0, 640, 240), (484, 148))
    save_part("w_head", img, meta, manifest, preview_items)

    # Torso & gnarled briar back
    torso_mask = make_poly_mask(
        sz,
        [(162, 92), (344, 34), (464, 18), (512, 114), (492, 214), (376, 236), (254, 218), (170, 206)],
        feather=5.0,
    )
    img, meta = extract_part(src, torso_mask, (156, 14, 518, 244), (336, 158))
    save_part("w_torso", img, meta, manifest, preview_items)

    # Near back leg (w_leg_bl)
    lbl_mask = make_poly_mask(
        sz,
        [(182, 146), (262, 148), (242, 242), (192, 294), (200, 358), (120, 358), (128, 266)],
        feather=3.5,
    )
    img, meta = extract_part(src, lbl_mask, (116, 142, 266, 361), (218, 178))
    save_part("w_leg_bl", img, meta, manifest, preview_items)

    # Far back leg (w_leg_br) — extended smoothly up behind torso
    lbr_mask = make_poly_mask(
        sz,
        [(238, 194), (308, 194), (296, 276), (338, 338), (274, 342), (236, 268)],
        feather=3.5,
    )
    img, meta = extract_part(src, lbr_mask, (232, 190, 344, 348), (274, 212))
    img = extend_upper_leg(img, shift_up_px=24)
    meta["height"] = img.height
    meta["pivotV"] = round(1.0 - ((212 - 190 + 24) / max(1, img.height)), 4)
    save_part("w_leg_br", img, meta, manifest, preview_items)

    # Near front leg (w_leg_fl)
    lfl_mask = make_poly_mask(
        sz,
        [(342, 174), (424, 176), (434, 266), (454, 360), (382, 360), (358, 264)],
        feather=3.5,
    )
    img, meta = extract_part(src, lfl_mask, (338, 170, 458, 361), (394, 196))
    save_part("w_leg_fl", img, meta, manifest, preview_items)

    # Far front leg (w_leg_fr) — extended smoothly up behind chest
    lfr_mask = make_poly_mask(
        sz,
        [(434, 198), (496, 200), (528, 276), (586, 338), (524, 346), (464, 274)],
        feather=3.5,
    )
    img, meta = extract_part(src, lfr_mask, (430, 194, 592, 352), (470, 224))
    img = extend_upper_leg(img, shift_up_px=24)
    meta["height"] = img.height
    meta["pivotV"] = round(1.0 - ((224 - 194 + 24) / max(1, img.height)), 4)
    save_part("w_leg_fr", img, meta, manifest, preview_items)


def build_proof_sheet(items: List[Tuple[str, Image.Image, Dict[str, float]]]) -> None:
    cols = 6
    cell_w, cell_h = 220, 200
    rows = math.ceil(len(items) / cols)
    sheet = Image.new("RGB", (cols * cell_w, rows * cell_h), (14, 24, 34))
    draw = ImageDraw.Draw(sheet)

    # Subtle checkerboard per cell so alpha edges are 100% visible
    for idx, (name, img, meta) in enumerate(items):
        cx = (idx % cols) * cell_w
        cy = (idx // cols) * cell_h
        for ry in range(0, cell_h - 24, 16):
            for rx in range(0, cell_w, 16):
                col = (24, 38, 50) if ((rx // 16 + ry // 16) % 2 == 0) else (16, 27, 37)
                draw.rectangle((cx + rx, cy + ry, cx + rx + 15, cy + ry + 15), fill=col)

        scale = min((cell_w - 28) / max(1, img.width), (cell_h - 42) / max(1, img.height))
        nw = max(1, int(round(img.width * scale)))
        nh = max(1, int(round(img.height * scale)))
        thumb = img.resize((nw, nh), Image.LANCZOS)
        ox = cx + (cell_w - nw) // 2
        oy = cy + (cell_h - 24 - nh) // 2
        sheet.paste(thumb, (ox, oy), thumb)

        # Red + crosshair at pivot
        px = ox + int(round(meta["pivotU"] * nw))
        py = oy + int(round((1.0 - meta["pivotV"]) * nh))
        draw.line((px - 8, py, px + 8, py), fill=(255, 65, 65), width=2)
        draw.line((px, py - 8, px, py + 8), fill=(255, 65, 65), width=2)

        draw.rectangle((cx, cy + cell_h - 24, cx + cell_w - 1, cy + cell_h - 1), fill=(8, 15, 22))
        draw.text((cx + 8, cy + cell_h - 18), f"{name} ({img.width}x{img.height})", fill=(170, 238, 255))

    sheet.save(PROOF_PATH, quality=92)


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    TS_OUT.parent.mkdir(parents=True, exist_ok=True)

    manifest: Dict[str, Dict[str, float]] = {}
    preview_items: List[Tuple[str, Image.Image, Dict[str, float]]] = []

    slice_form_a(manifest, preview_items)
    slice_form_b(manifest, preview_items)
    slice_form_c(manifest, preview_items)
    slice_wolf(manifest, preview_items)

    (OUT_DIR / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")

    ts_lines = [
        "// Auto-generated by scripts/slice-spine-parts.py — do not edit manually.",
        "export interface SpinePartSpec {",
        "  width: number;",
        "  height: number;",
        "  pivotU: number;",
        "  pivotV: number;",
        "  pivotSrcX: number;",
        "  pivotSrcY: number;",
        "  srcW: number;",
        "  srcH: number;",
        "  bladeLenPx?: number;",
        "}",
        "",
        f"export const SPINE_MANIFEST = {json.dumps(manifest, indent=2)} as const satisfies Record<string, SpinePartSpec>;",
        "",
        "export type SpinePartKey = keyof typeof SPINE_MANIFEST;",
        "",
    ]
    TS_OUT.write_text("\n".join(ts_lines), encoding="utf-8")
    build_proof_sheet(preview_items)
    print(f"Sliced {len(manifest)} parts into {OUT_DIR}")
    print(f"Wrote manifest: {TS_OUT}")
    print(f"Wrote proof sheet: {PROOF_PATH}")


if __name__ == "__main__":
    main()
