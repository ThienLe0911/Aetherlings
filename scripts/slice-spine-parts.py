#!/usr/bin/env python3
"""
V4.6 Spine/Live2D Multi-Part Slicer & Platform Sprite Generator.

Slices Owner-approved hand-painted V3 artworks into:
  - 2-segment articulated arms (upper_arm + forearm) & legs (thigh + shin)
    with soft rounded overlapping joint caps (zero gaps when bending to 4-legged run!)
  - 3-segment articulated Tail-Whip chains (tail_1 -> tail_2 -> tail_3) for Forms A/B/C
    (swords/daggers completely removed!)
  - 7-part Shadow Briar Wolf (unchanged crisp cutouts)
  - 3 high-readability flat-topped mossy wooden/stone platform sprites
    (exact flat surface at y = 24 / 160 = 0.15 from top!)

Outputs:
  - public/assets/v4/spine/*.png + manifest.json
  - public/assets/v4/platforms/plat_{root,canopy,moss_stone}.png
  - src/v4/engine/spineManifest.ts
  - <artifact_dir>/v46_spine_parts_proof.jpg
  - <artifact_dir>/v46_platforms_proof.png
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
PLAT_DIR = ROOT / "public/assets/v4/platforms"
TS_OUT = ROOT / "src/v4/engine/spineManifest.ts"
ARTIFACT_DIR = Path("/Users/thienlehoang/.gemini/antigravity/brain/c5f1e8ca-fb43-4f2e-9933-80083cce72b1")
PROOF_PATH = ARTIFACT_DIR / "v46_spine_parts_proof.jpg"
PLAT_PROOF_PATH = ARTIFACT_DIR / "v46_platforms_proof.png"

Point = Tuple[float, float]


def make_poly_mask(size: Tuple[int, int], poly: List[Point], feather: float = 3.5) -> Image.Image:
    mask = Image.new("L", size, 0)
    ImageDraw.Draw(mask).polygon(poly, fill=255)
    return mask.filter(ImageFilter.GaussianBlur(radius=feather)) if feather > 0 else mask


def subtract_poly(mask: Image.Image, poly: List[Point], feather: float = 2.8) -> Image.Image:
    cut = make_poly_mask(mask.size, poly, feather=feather)
    m = np.asarray(mask, dtype=np.float32) / 255.0
    c = np.asarray(cut, dtype=np.float32) / 255.0
    return Image.fromarray((np.clip(m * (1.0 - c), 0.0, 1.0) * 255.0).astype(np.uint8))


def add_ellipse(
    mask: Image.Image, cx: float, cy: float, rx: float, ry: float, feather: float = 4.0
) -> Image.Image:
    add = Image.new("L", mask.size, 0)
    ImageDraw.Draw(add).ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=255)
    if feather > 0:
        add = add.filter(ImageFilter.GaussianBlur(radius=feather))
    m = np.asarray(mask, dtype=np.float32)
    a = np.asarray(add, dtype=np.float32)
    return Image.fromarray(np.clip(np.maximum(m, a), 0, 255).astype(np.uint8))


def extract_part(
    src: Image.Image,
    mask: Image.Image,
    bbox: Tuple[int, int, int, int],
    pivot_src: Point,
    attach_src: Optional[Point] = None,
    flip_h: bool = False,
    child_src: Optional[Point] = None,
) -> Tuple[Image.Image, Dict[str, float]]:
    w_src, h_src = src.size
    x0, y0, x1, y1 = [max(0, int(round(v))) for v in bbox]
    x1, y1 = min(w_src, x1), min(h_src, y1)

    src_arr = np.asarray(src.convert("RGBA"), dtype=np.float32)
    m_arr = np.asarray(mask, dtype=np.float32) / 255.0
    out_arr = src_arr.copy()
    out_arr[:, :, 3] *= m_arr

    crop = Image.fromarray(np.clip(out_arr[y0:y1, x0:x1], 0, 255).astype(np.uint8))
    cw, ch = crop.size
    px = pivot_src[0] - x0
    py = pivot_src[1] - y0
    ax = attach_src[0] if attach_src else pivot_src[0]
    ay = attach_src[1] if attach_src else pivot_src[1]

    cdx = (child_src[0] - pivot_src[0]) if child_src else None
    cdy = (child_src[1] - pivot_src[1]) if child_src else None

    if flip_h:
        crop = crop.transpose(Image.FLIP_LEFT_RIGHT)
        px = cw - px
        ax = w_src - ax
        if cdx is not None:
            cdx = -cdx

    meta: Dict[str, float] = {
        "width": cw,
        "height": ch,
        "pivotU": round(px / max(1, cw), 4),
        "pivotV": round(1.0 - (py / max(1, ch)), 4),
        "pivotSrcX": round(ax, 2),
        "pivotSrcY": round(ay, 2),
        "srcW": w_src,
        "srcH": h_src,
    }
    if cdx is not None and cdy is not None:
        meta["childDxPx"] = round(cdx, 2)
        meta["childDyPx"] = round(cdy, 2)
    return crop, meta


def split_limb_two_segments(
    limb_img: Image.Image,
    pivot_src: Point,
    joint_src: Point,
    bbox: Tuple[int, int, int, int],
    w_src: int,
    h_src: int,
    flip_h: bool = False,
    cap_radius: float = 19.0,
) -> Tuple[Tuple[Image.Image, Dict[str, float]], Tuple[Image.Image, Dict[str, float]]]:
    """
    Splits a painted arm or leg cleanly into upper (shoulder/hip -> elbow/knee)
    and lower (elbow/knee -> hand/foot) with generous soft rounded joint overlap
    so bending up to +-110 deg during 4-legged gallop never shows a seam or gap!
    """
    cw, ch = limb_img.size
    x0, y0 = bbox[0], bbox[1]
    jx_loc = joint_src[0] - x0
    jy_loc = joint_src[1] - y0
    px_loc = pivot_src[0] - x0
    py_loc = pivot_src[1] - y0

    arr = np.asarray(limb_img.convert("RGBA"), dtype=np.float32)
    ys, xs = np.indices((ch, cw), dtype=np.float32)

    # Split axis perpendicular to upper segment direction
    dx = jx_loc - px_loc
    dy = jy_loc - py_loc
    dist_len = max(1.0, math.hypot(dx, dy))
    nx, ny = dx / dist_len, dy / dist_len
    # Signed projection relative to joint (+ toward lower limb, - toward upper limb)
    proj = (xs - jx_loc) * nx + (ys - jy_loc) * ny
    d_joint = np.hypot(xs - jx_loc, ys - jy_loc)

    # Generous rounded overlap around the elbow/knee cap
    upper_alpha = np.clip((cap_radius * 0.55 - proj) / 9.0, 0.0, 1.0)
    upper_cap = np.clip((cap_radius - d_joint) / 6.0, 0.0, 1.0)
    upper_mask = np.maximum(upper_alpha, upper_cap)

    lower_alpha = np.clip((proj + cap_radius * 0.55) / 9.0, 0.0, 1.0)
    lower_cap = np.clip((cap_radius - d_joint) / 6.0, 0.0, 1.0)
    lower_mask = np.maximum(lower_alpha, lower_cap)

    u_arr = arr.copy()
    u_arr[:, :, 3] *= upper_mask
    l_arr = arr.copy()
    l_arr[:, :, 3] *= lower_mask

    upper_img = Image.fromarray(np.clip(u_arr, 0, 255).astype(np.uint8))
    lower_img = Image.fromarray(np.clip(l_arr, 0, 255).astype(np.uint8))

    # Tight crop each segment while preserving pivot coords
    def tight_crop(img: Image.Image, p_x: float, p_y: float, attach: Point, child: Optional[Point]):
        a = np.asarray(img)[:, :, 3]
        rys, rxs = np.where(a > 6)
        if len(rxs) == 0:
            rys, rxs = np.array([0, img.height - 1]), np.array([0, img.width - 1])
        pad = 6
        lx0 = max(0, int(rxs.min()) - pad)
        ly0 = max(0, int(rys.min()) - pad)
        lx1 = min(img.width, int(rxs.max()) + pad)
        ly1 = min(img.height, int(rys.max()) + pad)
        c = img.crop((lx0, ly0, lx1, ly1))
        npx = p_x - lx0
        npy = p_y - ly0
        ax, ay = attach
        cdx = (child[0] - attach[0]) if child else None
        cdy = (child[1] - attach[1]) if child else None
        if flip_h:
            c = c.transpose(Image.FLIP_LEFT_RIGHT)
            npx = c.width - npx
            ax = w_src - ax
            if cdx is not None:
                cdx = -cdx
        meta: Dict[str, float] = {
            "width": c.width,
            "height": c.height,
            "pivotU": round(npx / max(1, c.width), 4),
            "pivotV": round(1.0 - (npy / max(1, c.height)), 4),
            "pivotSrcX": round(ax, 2),
            "pivotSrcY": round(ay, 2),
            "srcW": w_src,
            "srcH": h_src,
        }
        if cdx is not None and cdy is not None:
            meta["childDxPx"] = round(cdx, 2)
            meta["childDyPx"] = round(cdy, 2)
        return c, meta

    return (
        tight_crop(upper_img, px_loc, py_loc, pivot_src, joint_src),
        tight_crop(lower_img, jx_loc, jy_loc, joint_src, None),
    )


def paint_tail_segment(
    width_px: int,
    height_px: int,
    r_start: float,
    r_end: float,
    core_col: Tuple[int, int, int],
    edge_col: Tuple[int, int, int],
    tip_glow: Tuple[int, int, int],
    is_tip: bool = False,
    leaf_mode: bool = False,
    src_w: int = 556,
    src_h: int = 648,
) -> Tuple[Image.Image, Dict[str, float]]:
    """
    Creates a lush hand-painted horizontal tail segment pointing LEFT (-X),
    with rounded pivot cap at the right end (pivotU ~ 0.88, pivotV = 0.50).
    """
    img = Image.new("RGBA", (width_px, height_px), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    cy = height_px * 0.5
    pad_r = max(r_start, r_end) + 8
    x_root = width_px - pad_r
    x_tip = pad_r

    if leaf_mode and is_tip:
        # Glowing emerald spirit leaf plume for Form C Knight tail tip!
        pts_outer = [
            (x_root + 10, cy - r_start * 0.65),
            (width_px * 0.45, cy - height_px * 0.34),
            (x_tip - 8, cy),
            (width_px * 0.45, cy + height_px * 0.34),
            (x_root + 10, cy + r_start * 0.65),
        ]
        d.polygon(pts_outer, fill=(*edge_col, 248))
        pts_inner = [
            (x_root + 4, cy - r_start * 0.38),
            (width_px * 0.48, cy - height_px * 0.2),
            (x_tip + 6, cy),
            (width_px * 0.48, cy + height_px * 0.2),
            (x_root + 4, cy + r_start * 0.38),
        ]
        d.polygon(pts_inner, fill=(*core_col, 255))
        d.line([(x_root + 2, cy), (x_tip + 10, cy)], fill=(*tip_glow, 245), width=4)
    else:
        steps = 40
        for i in range(steps + 1):
            t = i / steps  # 0 at root (right), 1 at tip (left)
            x = x_root + (x_tip - x_root) * t
            r = r_start + (r_end - r_start) * t
            if is_tip:
                # Plump silky Ori tail plume taper toward tip with gentle S-lift!
                r = r_start * (1.0 - t) ** 0.68 + math.sin(t * math.pi) * (r_start * 0.62)
                y_off = -math.sin(t * math.pi * 0.88) * 10.0
            else:
                y_off = 0.0
            d.ellipse((x - r, cy + y_off - r, x + r, cy + y_off + r), fill=(*edge_col, 248))
        for i in range(steps + 1):
            t = i / steps
            x = x_root + (x_tip - x_root) * t
            r = (r_start + (r_end - r_start) * t) * 0.74
            if is_tip:
                r = (r_start * (1.0 - t) ** 0.68 + math.sin(t * math.pi) * (r_start * 0.62)) * 0.70
                y_off = -math.sin(t * math.pi * 0.88) * 11.5 - 2.0
            else:
                y_off = -2.5
            mix = t * 0.70 if is_tip else t * 0.25
            cc = tuple(int(core_col[k] * (1 - mix) + tip_glow[k] * mix) for k in range(3))
            d.ellipse((x - r, cy + y_off - r, x + r, cy + y_off + r), fill=(*cc, 255))

    img = img.filter(ImageFilter.GaussianBlur(radius=1.4))
    seg_len = max(24.0, x_root - x_tip)
    return img, {
        "width": width_px,
        "height": height_px,
        "pivotU": round(x_root / max(1, width_px), 4),
        "pivotV": 0.5,
        "pivotSrcX": 0.0,
        "pivotSrcY": 0.0,
        "srcW": src_w,
        "srcH": src_h,
        "segLenPx": round(seg_len, 2),
    }


def slice_fox_tail_three_segments(src: Image.Image) -> List[Tuple[str, Image.Image, Dict[str, float]]]:
    """Slice real painted fluffy Fox tail from hero_b_idle.png into 3 overlapping segments facing LEFT."""
    sz = src.size
    tail_mask = make_poly_mask(
        sz,
        [(458, 454), (546, 436), (622, 408), (716, 422), (742, 492), (674, 562), (558, 578), (474, 540)],
        feather=4.0,
    )
    tail_mask = subtract_poly(tail_mask, [(440, 402), (526, 402), (518, 456), (440, 460)], 3.0)
    tail_mask = subtract_poly(tail_mask, [(440, 466), (508, 498), (508, 580), (442, 580)], 3.0)
    full, _ = extract_part(src, tail_mask, (452, 404, 746, 582), (468, 478), flip_h=True)
    # `full` now flows from root RIGHT (x ~ 274) to fluffy tip LEFT (x ~ 12)!
    w, h = full.size
    arr = np.asarray(full, dtype=np.float32)
    xs = np.indices((h, w), dtype=np.float32)[1]

    # 3 overlapping horizontal slices (right -> middle -> tip left)
    slices = [
        ("b_tail_1", 172, w, 274, 188),
        ("b_tail_2", 90, 212, 194, 108),
        ("b_tail_3", 0, 134, 114, 18),
    ]
    out = []
    for name, x0, x1, piv_x, next_x in slices:
        # Soft feather on cut boundaries
        m = np.ones((h, w), dtype=np.float32)
        if x0 > 0:
            m = np.minimum(m, np.clip((xs - x0) / 20.0, 0.0, 1.0))
        if x1 < w:
            m = np.minimum(m, np.clip((x1 - xs) / 20.0, 0.0, 1.0))
        sa = arr.copy()
        sa[:, :, 3] *= m
        crop = Image.fromarray(np.clip(sa[:, x0:x1], 0, 255).astype(np.uint8))
        # Find centroid Y around pivot column for natural joint alignment
        col_a = sa[:, max(0, piv_x - 8) : min(w, piv_x + 8), 3]
        ys_w = np.where(col_a.max(axis=1) > 40)[0]
        piv_y = float(ys_w.mean()) if len(ys_w) > 0 else h * 0.52
        out.append(
            (
                name,
                crop,
                {
                    "width": crop.width,
                    "height": crop.height,
                    "pivotU": round((piv_x - x0) / max(1, crop.width), 4),
                    "pivotV": round(1.0 - (piv_y / max(1, crop.height)), 4),
                    "pivotSrcX": 0.0,
                    "pivotSrcY": 0.0,
                    "srcW": sz[0],
                    "srcH": sz[1],
                    "segLenPx": round(abs(piv_x - next_x), 2),
                },
            )
        )
    return out


def extend_upper_leg(part: Image.Image, shift_up_px: int = 24) -> Image.Image:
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
        fade = min(1.0, (y / max(1, shift_up_px + top_y)) * 1.65)
        out[y, :, :3] = sample_row[0, :, :3] * 0.85
        out[y, :, 3] = np.maximum(out[y, :, 3], sample_row[0, :, 3] * fade)
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))


def save_part(
    name: str,
    img: Image.Image,
    meta: Dict[str, float],
    manifest: Dict[str, Dict[str, float]],
    preview_items: List[Tuple[str, Image.Image, Dict[str, float]]],
) -> None:
    img.save(OUT_DIR / f"{name}.png", optimize=True)
    manifest[name] = meta
    preview_items.append((name, img, meta))


def slice_form_a(manifest, preview_items) -> None:
    src = Image.open(SRC_DIR / "hero_a_idle.png").convert("RGBA")
    sz = src.size

    ear_l_poly = [(210, 42), (262, 64), (314, 108), (358, 152), (356, 206), (322, 224), (266, 198), (228, 146), (206, 86)]
    save_part("a_ear_l", *extract_part(src, make_poly_mask(sz, ear_l_poly, 3.5), (200, 38, 366, 232), (342, 178)), manifest, preview_items)

    ear_r_poly = [(486, 150), (504, 86), (528, 42), (552, 68), (548, 134), (526, 192), (492, 218), (478, 186)]
    save_part("a_ear_r", *extract_part(src, make_poly_mask(sz, ear_r_poly, 3.2), (472, 38, 556, 226), (484, 176)), manifest, preview_items)

    head_mask = make_poly_mask(sz, [(305, 10), (496, 10), (508, 146), (496, 238), (462, 278), (382, 278), (344, 240), (328, 148)], 3.5)
    head_mask = subtract_poly(subtract_poly(head_mask, ear_l_poly, 2.2), ear_r_poly, 2.2)
    head_mask = add_ellipse(head_mask, 412, 258, 42, 24, 5.0)
    save_part("a_head", *extract_part(src, head_mask, (300, 6, 514, 286), (412, 266)), manifest, preview_items)

    torso_mask = make_poly_mask(sz, [(372, 266), (442, 266), (464, 316), (460, 412), (450, 488), (366, 488), (356, 405), (352, 316)], 4.5)
    torso_mask = add_ellipse(torso_mask, 408, 456, 42, 32, 5.5)
    save_part("a_torso", *extract_part(src, torso_mask, (346, 260, 474, 496), (406, 442)), manifest, preview_items)

    # 2-segment Near Left Arm (sword hilt removed cleanly!)
    arm_l_mask = make_poly_mask(sz, [(334, 294), (374, 312), (364, 362), (326, 424), (304, 458), (272, 464), (258, 434), (282, 376)], 3.5)
    arm_l_mask = subtract_poly(arm_l_mask, [(264, 458), (222, 495), (14, 616), (6, 580), (180, 450), (266, 438)], 2.0)
    arm_l_mask = subtract_poly(arm_l_mask, [(305, 420), (344, 396), (346, 430), (308, 462)], 2.0)
    arm_l_mask = add_ellipse(arm_l_mask, 352, 320, 22, 20, 4.0)
    arm_l_box = (248, 286, 384, 470)
    arm_l_full, _ = extract_part(src, arm_l_mask, arm_l_box, (352, 318))
    u, l = split_limb_two_segments(arm_l_full, (352, 318), (324, 378), arm_l_box, *sz, cap_radius=18)
    save_part("a_uarm_l", *u, manifest, preview_items)
    save_part("a_farm_l", *l, manifest, preview_items)

    # 2-segment Far Right Arm
    arm_r_mask = add_ellipse(make_poly_mask(sz, [(448, 310), (476, 306), (506, 362), (538, 426), (536, 468), (484, 472), (464, 412), (446, 360)], 3.5), 458, 328, 20, 20, 4.0)
    arm_r_box = (440, 300, 548, 478)
    arm_r_full, _ = extract_part(src, arm_r_mask, arm_r_box, (458, 328))
    u, l = split_limb_two_segments(arm_r_full, (458, 328), (486, 388), arm_r_box, *sz, cap_radius=17)
    save_part("a_uarm_r", *u, manifest, preview_items)
    save_part("a_farm_r", *l, manifest, preview_items)

    # 2-segment Near Left Leg
    leg_l_mask = add_ellipse(make_poly_mask(sz, [(346, 416), (414, 420), (412, 498), (378, 578), (372, 646), (294, 646), (308, 558), (326, 474)], 3.5), 376, 444, 30, 28, 5.0)
    leg_l_box = (290, 410, 422, 648)
    leg_l_full, _ = extract_part(src, leg_l_mask, leg_l_box, (376, 444))
    u, l = split_limb_two_segments(leg_l_full, (376, 444), (354, 536), leg_l_box, *sz, cap_radius=21)
    save_part("a_thigh_l", *u, manifest, preview_items)
    save_part("a_shin_l", *l, manifest, preview_items)

    # 2-segment Far Right Leg
    leg_r_mask = add_ellipse(make_poly_mask(sz, [(408, 420), (466, 420), (478, 498), (466, 566), (500, 624), (428, 634), (414, 566), (402, 488)], 3.5), 434, 444, 28, 28, 5.0)
    leg_r_box = (396, 414, 506, 638)
    leg_r_full, _ = extract_part(src, leg_r_mask, leg_r_box, (434, 444))
    u, l = split_limb_two_segments(leg_r_full, (434, 444), (442, 532), leg_r_box, *sz, cap_radius=19)
    save_part("a_thigh_r", *u, manifest, preview_items)
    save_part("a_shin_r", *l, manifest, preview_items)

    # 3-segment Luminous Ori Tail-Whip chain!
    save_part("a_tail_1", *paint_tail_segment(132, 64, 17, 14, (220, 248, 255), (126, 186, 206), (255, 255, 255)), manifest, preview_items)
    save_part("a_tail_2", *paint_tail_segment(136, 60, 14, 13, (224, 250, 255), (122, 188, 212), (165, 248, 255)), manifest, preview_items)
    save_part("a_tail_3", *paint_tail_segment(158, 76, 16, 6, (230, 252, 255), (110, 196, 224), (255, 255, 255), is_tip=True), manifest, preview_items)


def slice_form_b(manifest, preview_items) -> None:
    src = Image.open(SRC_DIR / "hero_b_idle.png").convert("RGBA")
    sz = src.size

    ear_l_poly = [(302, 118), (326, 56), (366, 16), (392, 46), (378, 128), (334, 146)]
    save_part("b_ear_l", *extract_part(src, make_poly_mask(sz, ear_l_poly, 3.0), (294, 12, 398, 152), (344, 134), flip_h=True), manifest, preview_items)

    ear_r_poly = [(384, 132), (424, 62), (512, 22), (528, 56), (484, 138), (434, 166)]
    save_part("b_ear_r", *extract_part(src, make_poly_mask(sz, ear_r_poly, 3.0), (376, 18, 534, 174), (416, 148), flip_h=True), manifest, preview_items)

    head_mask = subtract_poly(subtract_poly(make_poly_mask(sz, [(268, 92), (468, 92), (476, 186), (438, 240), (318, 242), (272, 198)], 3.5), ear_l_poly, 2.2), ear_r_poly, 2.2)
    save_part("b_head", *extract_part(src, head_mask, (262, 86, 484, 248), (382, 232), flip_h=True), manifest, preview_items)

    save_part("b_scarf_tail", *extract_part(src, make_poly_mask(sz, [(422, 206), (514, 154), (668, 140), (740, 224), (736, 276), (584, 306), (428, 294)], 3.5), (416, 136, 744, 310), (434, 246), flip_h=True), manifest, preview_items)
    save_part("b_scarf_neck", *extract_part(src, make_poly_mask(sz, [(298, 212), (448, 208), (452, 276), (392, 304), (308, 298)], 3.5), (294, 204, 458, 310), (376, 256), flip_h=True), manifest, preview_items)

    torso_mask = add_ellipse(make_poly_mask(sz, [(308, 276), (442, 276), (452, 376), (446, 480), (320, 480), (298, 372)], 4.5), 376, 444, 46, 34, 5.5)
    save_part("b_torso", *extract_part(src, torso_mask, (292, 268, 462, 488), (378, 440), flip_h=True), manifest, preview_items)

    # 2-segment Arms (flipped horizontally to face RIGHT)
    arm_l_mask = add_ellipse(make_poly_mask(sz, [(304, 294), (336, 308), (320, 372), (288, 434), (272, 460), (232, 454), (242, 408), (276, 354)], 3.0), 314, 312, 20, 18, 3.8)
    arm_l_box = (226, 288, 344, 466)
    arm_l_full, _ = extract_part(src, arm_l_mask, arm_l_box, (314, 312), flip_h=False)
    u, l = split_limb_two_segments(arm_l_full, (314, 312), (288, 374), arm_l_box, *sz, flip_h=True, cap_radius=17)
    save_part("b_uarm_l", *u, manifest, preview_items)
    save_part("b_farm_l", *l, manifest, preview_items)

    arm_r_mask = add_ellipse(make_poly_mask(sz, [(406, 278), (438, 280), (482, 346), (518, 424), (514, 468), (468, 468), (450, 404), (412, 342)], 3.0), 424, 298, 20, 18, 3.8)
    arm_r_box = (400, 272, 524, 474)
    arm_r_full, _ = extract_part(src, arm_r_mask, arm_r_box, (424, 298), flip_h=False)
    u, l = split_limb_two_segments(arm_r_full, (424, 298), (458, 368), arm_r_box, *sz, flip_h=True, cap_radius=18)
    save_part("b_uarm_r", *u, manifest, preview_items)
    save_part("b_farm_r", *l, manifest, preview_items)

    # 2-segment Legs (flipped horizontally)
    leg_l_mask = add_ellipse(make_poly_mask(sz, [(304, 418), (382, 422), (376, 504), (354, 578), (338, 646), (264, 642), (276, 558), (288, 482)], 3.5), 336, 444, 32, 28, 5.0)
    leg_l_box = (260, 412, 388, 650)
    leg_l_full, _ = extract_part(src, leg_l_mask, leg_l_box, (336, 444), flip_h=False)
    u, l = split_limb_two_segments(leg_l_full, (336, 444), (326, 536), leg_l_box, *sz, flip_h=True, cap_radius=21)
    save_part("b_thigh_l", *u, manifest, preview_items)
    save_part("b_shin_l", *l, manifest, preview_items)

    leg_r_mask = add_ellipse(make_poly_mask(sz, [(372, 418), (456, 422), (488, 504), (506, 596), (510, 658), (448, 658), (434, 566), (394, 498)], 3.5), 416, 444, 32, 28, 5.0)
    leg_r_box = (366, 412, 516, 660)
    leg_r_full, _ = extract_part(src, leg_r_mask, leg_r_box, (416, 444), flip_h=False)
    u, l = split_limb_two_segments(leg_r_full, (416, 444), (450, 540), leg_r_box, *sz, flip_h=True, cap_radius=21)
    save_part("b_thigh_r", *u, manifest, preview_items)
    save_part("b_shin_r", *l, manifest, preview_items)

    # 3-segment real fluffy painted Fox tail!
    for name, img, meta in slice_fox_tail_three_segments(src):
        save_part(name, img, meta, manifest, preview_items)


def slice_form_c(manifest, preview_items) -> None:
    src = Image.open(SRC_DIR / "hero_c_idle.png").convert("RGBA")
    sz = src.size

    ear_l_poly = [(238, 128), (264, 46), (312, 12), (320, 68), (288, 146)]
    save_part("c_ear_l", *extract_part(src, make_poly_mask(sz, ear_l_poly, 3.0), (232, 8, 326, 154), (274, 138)), manifest, preview_items)

    ear_r_poly = [(368, 138), (414, 52), (484, 16), (488, 72), (434, 154)]
    save_part("c_ear_r", *extract_part(src, make_poly_mask(sz, ear_r_poly, 3.0), (362, 12, 494, 164), (388, 142)), manifest, preview_items)

    head_mask = subtract_poly(subtract_poly(make_poly_mask(sz, [(212, 126), (316, 84), (412, 118), (422, 232), (376, 294), (254, 294), (212, 224)], 3.5), ear_l_poly, 2.2), ear_r_poly, 2.2)
    save_part("c_head", *extract_part(src, head_mask, (206, 80, 428, 300), (316, 276)), manifest, preview_items)

    arm_l_poly = [(216, 362), (262, 366), (238, 444), (216, 474), (178, 466), (186, 412)]
    arm_r_poly = [(402, 366), (446, 362), (486, 422), (486, 472), (438, 474), (422, 434)]
    cloak_mask = subtract_poly(
        subtract_poly(
            make_poly_mask(sz, [(200, 292), (426, 260), (496, 356), (558, 502), (528, 492), (474, 402), (422, 490), (344, 488), (316, 558), (274, 486), (186, 372)], 4.0),
            arm_l_poly,
            2.2,
        ),
        arm_r_poly,
        2.2,
    )
    save_part("c_cloak", *extract_part(src, cloak_mask, (182, 254, 566, 564), (316, 326)), manifest, preview_items)

    # 2-segment Arms (clean hands, daggers & hilt curves removed!)
    arm_l_clean = subtract_poly(make_poly_mask(sz, arm_l_poly, 3.0), [(170, 444), (218, 434), (210, 484), (168, 482)], 2.0)
    arm_l_clean = subtract_poly(arm_l_clean, [(216, 420), (268, 418), (268, 480), (212, 480)], 2.0)
    arm_l_box = (174, 356, 268, 474)
    arm_l_full, _ = extract_part(src, arm_l_clean, arm_l_box, (238, 376))
    u, l = split_limb_two_segments(arm_l_full, (238, 376), (220, 416), arm_l_box, *sz, cap_radius=16)
    save_part("c_uarm_l", *u, manifest, preview_items)
    save_part("c_farm_l", *l, manifest, preview_items)

    arm_r_clean = subtract_poly(make_poly_mask(sz, arm_r_poly, 3.0), [(448, 434), (498, 444), (498, 484), (456, 484)], 2.0)
    arm_r_clean = subtract_poly(arm_r_clean, [(394, 418), (446, 418), (448, 480), (394, 480)], 2.0)
    arm_r_box = (396, 356, 492, 474)
    arm_r_full, _ = extract_part(src, arm_r_clean, arm_r_box, (424, 376))
    u, l = split_limb_two_segments(arm_r_full, (424, 376), (442, 416), arm_r_box, *sz, cap_radius=16)
    save_part("c_uarm_r", *u, manifest, preview_items)
    save_part("c_farm_r", *l, manifest, preview_items)

    # 2-segment Legs
    leg_l_mask = make_poly_mask(sz, [(252, 472), (306, 478), (306, 558), (288, 626), (252, 626), (250, 542)], 3.0)
    leg_l_box = (246, 466, 316, 632)
    leg_l_full, _ = extract_part(src, leg_l_mask, leg_l_box, (284, 488))
    u, l = split_limb_two_segments(leg_l_full, (284, 488), (280, 552), leg_l_box, *sz, cap_radius=18)
    save_part("c_thigh_l", *u, manifest, preview_items)
    save_part("c_shin_l", *l, manifest, preview_items)

    leg_r_mask = make_poly_mask(sz, [(348, 478), (416, 478), (438, 562), (434, 646), (398, 646), (376, 562)], 3.0)
    leg_r_box = (342, 472, 444, 650)
    leg_r_full, _ = extract_part(src, leg_r_mask, leg_r_box, (378, 492))
    u, l = split_limb_two_segments(leg_r_full, (378, 492), (402, 560), leg_r_box, *sz, cap_radius=18)
    save_part("c_thigh_r", *u, manifest, preview_items)
    save_part("c_shin_r", *l, manifest, preview_items)

    # 3-segment Emerald Rune-Leaf Vine Tail-Whip!
    save_part("c_tail_1", *paint_tail_segment(130, 58, 15, 13, (94, 158, 114), (36, 66, 48), (110, 231, 183), src_w=sz[0], src_h=sz[1]), manifest, preview_items)
    save_part("c_tail_2", *paint_tail_segment(134, 54, 13, 12, (82, 168, 126), (34, 70, 52), (103, 245, 200), src_w=sz[0], src_h=sz[1]), manifest, preview_items)
    save_part("c_tail_3", *paint_tail_segment(162, 76, 14, 5, (112, 224, 172), (38, 92, 68), (210, 255, 242), is_tip=True, leaf_mode=True, src_w=sz[0], src_h=sz[1]), manifest, preview_items)


def slice_wolf(manifest, preview_items) -> None:
    src = Image.open(SRC_DIR / "monster_briar.png").convert("RGBA")
    sz = src.size

    save_part("w_tail", *extract_part(src, make_poly_mask(sz, [(2, 168), (88, 152), (176, 114), (204, 154), (168, 224), (82, 260), (4, 238)], 4.0), (0, 110, 210, 266), (186, 156)), manifest, preview_items)

    head_mask = add_ellipse(make_poly_mask(sz, [(456, 4), (588, 4), (638, 146), (638, 234), (546, 234), (478, 198), (452, 108)], 4.0), 488, 142, 34, 48, 6.0)
    save_part("w_head", *extract_part(src, head_mask, (446, 0, 640, 240), (484, 148)), manifest, preview_items)

    save_part("w_torso", *extract_part(src, make_poly_mask(sz, [(162, 92), (344, 34), (464, 18), (512, 114), (492, 214), (376, 236), (254, 218), (170, 206)], 5.0), (156, 14, 518, 244), (336, 158)), manifest, preview_items)

    save_part("w_leg_bl", *extract_part(src, make_poly_mask(sz, [(182, 146), (262, 148), (242, 242), (192, 294), (200, 358), (120, 358), (128, 266)], 3.5), (116, 142, 266, 361), (218, 178)), manifest, preview_items)

    img, meta = extract_part(src, make_poly_mask(sz, [(238, 194), (308, 194), (296, 276), (338, 338), (274, 342), (236, 268)], 3.5), (232, 190, 344, 348), (274, 212))
    img = extend_upper_leg(img, shift_up_px=24)
    meta["height"] = img.height
    meta["pivotV"] = round(1.0 - ((212 - 190 + 24) / max(1, img.height)), 4)
    save_part("w_leg_br", img, meta, manifest, preview_items)

    save_part("w_leg_fl", *extract_part(src, make_poly_mask(sz, [(342, 174), (424, 176), (434, 266), (454, 360), (382, 360), (358, 264)], 3.5), (338, 170, 458, 361), (394, 196)), manifest, preview_items)

    img, meta = extract_part(src, make_poly_mask(sz, [(434, 198), (496, 200), (528, 276), (586, 338), (524, 346), (464, 274)], 3.5), (430, 194, 592, 352), (470, 224))
    img = extend_upper_leg(img, shift_up_px=24)
    meta["height"] = img.height
    meta["pivotV"] = round(1.0 - ((224 - 194 + 24) / max(1, img.height)), 4)
    save_part("w_leg_fr", img, meta, manifest, preview_items)


def generate_platform_sprites() -> None:
    """
    Generate 3 painterly, high-readability flat-topped mossy wooden/stone platforms (512x160)
    blended with the real hand-painted bark/moss/flower texture from `prop_3.png`.
    Exact walkable top surface sits at y = 24px (topRatio = 24 / 160 = 0.15) so feet touch wood
    with 0.00m hover gap while popping clearly against the dark forest backdrop at Z = 40.5!
    """
    PLAT_DIR.mkdir(parents=True, exist_ok=True)
    W, H = 512, 160
    TOP_Y = 24

    # Sample the real hand-painted mossy fallen log strip from prop_3.png
    prop3 = Image.open(SRC_DIR / "prop_3.png").convert("RGBA")
    # Crop rich central bark+moss horizontal band and tile softly
    bark_band = prop3.crop((145, 112, 340, 212)).resize((W, 92), Image.BICUBIC)
    bark_arr = np.asarray(bark_band, dtype=np.float32)

    styles = {
        "root": {
            "tint": np.array([1.18, 1.05, 0.90]),
            "moss_hi": (148, 224, 152),
            "moss_mid": (62, 128, 76),
            "rim": (182, 250, 212),
            "blossom": (150, 248, 255),
        },
        "canopy": {
            "tint": np.array([0.88, 1.18, 0.98]),
            "moss_hi": (146, 236, 178),
            "moss_mid": (50, 126, 88),
            "rim": (158, 252, 232),
            "blossom": (252, 232, 148),
        },
        "moss_stone": {
            "tint": np.array([0.84, 1.08, 1.24]),
            "moss_hi": (132, 226, 206),
            "moss_mid": (46, 116, 112),
            "rim": (176, 248, 255),
            "blossom": (200, 246, 255),
        },
    }

    rng = np.random.default_rng(46)
    preview = Image.new("RGB", (W + 40, (H + 36) * 3 + 20), (8, 20, 30))
    pdraw = ImageDraw.Draw(preview)

    for idx, (style_name, pal) in enumerate(styles.items()):
        img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(img)

        # Organic gnarled wooden/stone silhouette with flat walkable top at y = TOP_Y
        bottom_pts: List[Point] = []
        for i in range(25):
            u = i / 24.0
            x = 10 + (W - 20) * u
            taper = math.sin(u * math.pi) ** 0.52
            thickness = 22 + taper * 54 + math.sin(u * 17.0) * 5 + float(rng.uniform(-4, 4))
            bottom_pts.append((x, TOP_Y + thickness))
        top_pts: List[Point] = [(10, TOP_Y + 4), (W - 10, TOP_Y + 4)]
        shape_mask = Image.new("L", (W, H), 0)
        ImageDraw.Draw(shape_mask).polygon(top_pts + list(reversed(bottom_pts)), fill=255)
        shape_mask = shape_mask.filter(ImageFilter.GaussianBlur(radius=1.4))

        # Fill body with real tinted painted bark texture + soft top-down lighting!
        body_rgb = np.zeros((H, W, 4), dtype=np.float32)
        src_slice = np.clip(bark_arr * pal["tint"][None, None, :][..., :3] if bark_arr.shape[2] == 3 else bark_arr, 0, 255)
        # Apply RGB tint and boost visibility so bough stands out clearly against dark forest
        ys_local, xs_local = np.indices((92, W))
        shade = 1.25 - (ys_local / 92.0) * 0.65
        for c in range(3):
            col = src_slice[:, :, c] * pal["tint"][c] * shade
            body_rgb[TOP_Y : TOP_Y + 92, :, c] = np.clip(col, 0, 255)
        # Dark warm shadow fill for any pixel outside prop_3's curved alpha
        sm = np.asarray(shape_mask, dtype=np.float32) / 255.0
        for c, fb in enumerate([58, 66, 54]):
            t_b = np.clip((np.arange(H)[:, None] - TOP_Y) / 72.0, 0, 1)
            fallback = fb * pal["tint"][c] * (1.25 - t_b * 0.72)
            orig_a = np.zeros((H, W), dtype=np.float32)
            orig_a[TOP_Y : TOP_Y + 92, :] = np.clip(bark_arr[:, :, 3] / 255.0, 0, 1)
            body_rgb[:, :, c] = np.where(orig_a > 0.35, body_rgb[:, :, c] * orig_a + fallback * (1 - orig_a), fallback)
        body_rgb[:, :, 3] = sm * 255.0
        img = Image.fromarray(np.clip(body_rgb, 0, 255).astype(np.uint8))

        # Painted hanging root tendrils & soft glowing bioluminescent vines underneath
        vd = ImageDraw.Draw(img)
        for vx in [64, 128, 212, 294, 384, 444]:
            vlen = int(rng.integers(26, 62))
            vy0 = TOP_Y + int(rng.integers(42, 62))
            sw = int(rng.integers(-14, 15))
            pts = [(vx, vy0), (vx + sw * 0.7, vy0 + vlen * 0.5), (vx + sw * 0.25, vy0 + vlen)]
            vd.line(pts, fill=(24, 34, 28, 215), width=4)
            vd.line(pts, fill=(*pal["moss_mid"], 195), width=2)
            tx, ty = pts[-1]
            vd.ellipse((tx - 4, ty - 4, tx + 4, ty + 4), fill=(*pal["blossom"], 230))
            vd.ellipse((tx - 2, ty - 2, tx + 2, ty + 2), fill=(255, 255, 255, 255))

        # Organic lush moss carpet flush along exact flat walkable line y = TOP_Y!
        moss = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        md = ImageDraw.Draw(moss)
        # Soft luminous mist halo hugging walkable top edge (unmistakable platform cue!)
        md.rounded_rectangle((14, TOP_Y - 3, W - 14, TOP_Y + 12), radius=6, fill=(*pal["rim"], 95))
        for mx in range(18, W - 14, 18):
            rx = int(rng.integers(12, 22))
            ry = int(rng.integers(7, 19))
            md.ellipse((mx - rx, TOP_Y - 1, mx + rx, TOP_Y + ry), fill=(*pal["moss_mid"], 240))
            if rng.random() > 0.3:
                md.ellipse((mx - rx * 0.75, TOP_Y - 1, mx + rx * 0.75, TOP_Y + ry * 0.52), fill=(*pal["moss_hi"], 245))
        moss = moss.filter(ImageFilter.GaussianBlur(radius=1.1))
        img = Image.alpha_composite(img, moss)

        # Delicate painted spirit blossoms & crisp glowing rim right on TOP_Y
        fd = ImageDraw.Draw(img)
        for bx in [58, 132, 216, 304, 392, 450]:
            by = TOP_Y - 4 - int(rng.integers(0, 6))
            # Soft stem & glowing flower petals
            fd.line([(bx, TOP_Y + 2), (bx, by + 2)], fill=(*pal["moss_hi"], 220), width=2)
            fd.ellipse((bx - 6, by - 5, bx + 6, by + 5), fill=(*pal["blossom"], 165))
            fd.ellipse((bx - 3, by - 3, bx + 3, by + 3), fill=(255, 255, 255, 250))
        fd.line([(16, TOP_Y), (W - 16, TOP_Y)], fill=(*pal["rim"], 235), width=2)
        img.save(PLAT_DIR / f"plat_{style_name}.png", optimize=True)

        oy = 16 + idx * (H + 36)
        preview.paste(img, (20, oy), img)
        pdraw.line([(10, oy + TOP_Y), (W + 30, oy + TOP_Y)], fill=(255, 70, 70), width=1)
        pdraw.text((20, oy + H + 4), f"plat_{style_name}.png - walkable top Y = {TOP_Y}/{H} (0.15)", fill=(168, 240, 255))

    preview.save(PLAT_PROOF_PATH)


def build_proof_sheet(items: List[Tuple[str, Image.Image, Dict[str, float]]]) -> None:
    cols = 7
    cell_w, cell_h = 196, 178
    rows = math.ceil(len(items) / cols)
    sheet = Image.new("RGB", (cols * cell_w, rows * cell_h), (14, 24, 34))
    draw = ImageDraw.Draw(sheet)

    for idx, (name, img, meta) in enumerate(items):
        cx = (idx % cols) * cell_w
        cy = (idx // cols) * cell_h
        for ry in range(0, cell_h - 22, 16):
            for rx in range(0, cell_w, 16):
                col = (24, 38, 50) if ((rx // 16 + ry // 16) % 2 == 0) else (16, 27, 37)
                draw.rectangle((cx + rx, cy + ry, cx + rx + 15, cy + ry + 15), fill=col)

        scale = min((cell_w - 22) / max(1, img.width), (cell_h - 36) / max(1, img.height))
        nw, nh = max(1, int(round(img.width * scale))), max(1, int(round(img.height * scale)))
        thumb = img.resize((nw, nh), Image.LANCZOS)
        ox = cx + (cell_w - nw) // 2
        oy = cy + (cell_h - 22 - nh) // 2
        sheet.paste(thumb, (ox, oy), thumb)

        px = ox + int(round(meta["pivotU"] * nw))
        py = oy + int(round((1.0 - meta["pivotV"]) * nh))
        draw.line((px - 7, py, px + 7, py), fill=(255, 65, 65), width=2)
        draw.line((px, py - 7, px, py + 7), fill=(255, 65, 65), width=2)

        draw.rectangle((cx, cy + cell_h - 22, cx + cell_w - 1, cy + cell_h - 1), fill=(8, 15, 22))
        draw.text((cx + 6, cy + cell_h - 16), f"{name}", fill=(170, 238, 255))

    sheet.save(PROOF_PATH, quality=92)


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    # Remove legacy weapon sprites cleanly so no unused assets remain
    for old_name in ["a_sword.png", "b_sword.png", "c_dagger_l.png", "c_dagger_r.png", "a_arm_l.png", "a_arm_r.png", "a_leg_l.png", "a_leg_r.png", "a_tail.png", "b_arm_l.png", "b_arm_r.png", "b_leg_l.png", "b_leg_r.png", "b_tail.png", "c_arm_l.png", "c_arm_r.png", "c_leg_l.png", "c_leg_r.png"]:
        p = OUT_DIR / old_name
        if p.exists():
            p.unlink()

    manifest: Dict[str, Dict[str, float]] = {}
    preview_items: List[Tuple[str, Image.Image, Dict[str, float]]] = []

    slice_form_a(manifest, preview_items)
    slice_form_b(manifest, preview_items)
    slice_form_c(manifest, preview_items)
    slice_wolf(manifest, preview_items)
    generate_platform_sprites()

    (OUT_DIR / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")

    ts_lines = [
        "// Auto-generated by scripts/slice-spine-parts.py (V4.6) — do not edit manually.",
        "export interface SpinePartSpec {",
        "  width: number;",
        "  height: number;",
        "  pivotU: number;",
        "  pivotV: number;",
        "  pivotSrcX: number;",
        "  pivotSrcY: number;",
        "  srcW: number;",
        "  srcH: number;",
        "  childDxPx?: number;",
        "  childDyPx?: number;",
        "  segLenPx?: number;",
        "}",
        "",
        f"export const SPINE_MANIFEST = {json.dumps(manifest, indent=2)} as const satisfies Record<string, SpinePartSpec>;",
        "",
        "export type SpinePartKey = keyof typeof SPINE_MANIFEST;",
        "",
    ]
    TS_OUT.write_text("\n".join(ts_lines), encoding="utf-8")
    build_proof_sheet(preview_items)
    print(f"Sliced {len(manifest)} V4.6 parts into {OUT_DIR}")
    print(f"Generated 3 platform sprites in {PLAT_DIR}")
    print(f"Wrote proofs: {PROOF_PATH}, {PLAT_PROOF_PATH}")


if __name__ == "__main__":
    main()
