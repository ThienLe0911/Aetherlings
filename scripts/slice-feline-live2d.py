#!/usr/bin/env python3
"""
V5.0 Feline Quadrupedal Spirit Fox Live2D Slicer (22+ parts/form!) & Deep-Forest Foliage Extractor.

Inputs:
  - public/assets/v5/raw/fox_{a,b,c}_clean.png (960x640 RGBA, right-facing strict side profile)
  - public/assets/v5/raw/foliage_clean.png (chroma-keyed 2x2 forest foliage sheet)

Outputs:
  - public/assets/v5/spine/*.png (67+ painted Live2D parts + eye blink/fierce overlays)
  - public/assets/v5/foliage/{bush,grass_tuft,bounce_shroom,climb_trunk,hanging_vine,fg_canopy_branch}.png
  - src/v4/engine/felineManifest.ts
  - <artifact_dir>/v5_live2d_parts_proof.jpg
  - <artifact_dir>/v5_foliage_proof.png
"""

from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path("/Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings")
RAW_DIR = ROOT / "public/assets/v5/raw"
SPINE_DIR = ROOT / "public/assets/v5/spine"
FOL_DIR = ROOT / "public/assets/v5/foliage"
TS_OUT = ROOT / "src/v4/engine/felineManifest.ts"
ARTIFACT_DIR = Path("/Users/thienlehoang/.gemini/antigravity/brain/c5f1e8ca-fb43-4f2e-9933-80083cce72b1")

Point = Tuple[float, float]


def make_poly_mask(size: Tuple[int, int], poly: List[Point], feather: float = 3.5) -> Image.Image:
    mask = Image.new("L", size, 0)
    ImageDraw.Draw(mask).polygon(poly, fill=255)
    return mask.filter(ImageFilter.GaussianBlur(radius=feather)) if feather > 0 else mask


def subtract_poly(mask: Image.Image, poly: List[Point], feather: float = 3.0) -> Image.Image:
    cut = make_poly_mask(mask.size, poly, feather=feather)
    m = np.asarray(mask, dtype=np.float32) / 255.0
    c = np.asarray(cut, dtype=np.float32) / 255.0
    return Image.fromarray((np.clip(m * (1.0 - c), 0.0, 1.0) * 255.0).astype(np.uint8))


def add_ellipse(
    mask: Image.Image, cx: float, cy: float, rx: float, ry: float, feather: float = 4.5
) -> Image.Image:
    add = Image.new("L", mask.size, 0)
    ImageDraw.Draw(add).ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=255)
    if feather > 0:
        add = add.filter(ImageFilter.GaussianBlur(radius=feather))
    m = np.asarray(mask, dtype=np.float32)
    a = np.asarray(add, dtype=np.float32)
    return Image.fromarray(np.clip(np.maximum(m, a), 0, 255).astype(np.uint8))


def extract_tight(
    src: Image.Image,
    mask: Image.Image,
    pivot_src: Point,
    child_src: Optional[Point] = None,
    pad: int = 6,
) -> Tuple[Image.Image, Dict[str, float]]:
    w_src, h_src = src.size
    arr = np.asarray(src.convert("RGBA"), dtype=np.float32)
    m = np.asarray(mask, dtype=np.float32) / 255.0
    out = arr.copy()
    out[:, :, 3] *= m

    ys, xs = np.where(out[:, :, 3] > 8)
    if len(xs) == 0:
        x0, y0, x1, y1 = 0, 0, 64, 64
    else:
        x0 = max(0, int(xs.min()) - pad)
        y0 = max(0, int(ys.min()) - pad)
        x1 = min(w_src, int(xs.max()) + pad + 1)
        y1 = min(h_src, int(ys.max()) + pad + 1)

    crop = Image.fromarray(np.clip(out[y0:y1, x0:x1], 0, 255).astype(np.uint8))
    cw, ch = crop.size
    px = pivot_src[0] - x0
    py = pivot_src[1] - y0
    meta: Dict[str, float] = {
        "width": cw,
        "height": ch,
        "pivotU": round(px / max(1, cw), 4),
        "pivotV": round(1.0 - (py / max(1, ch)), 4),
        "pivotSrcX": round(pivot_src[0], 2),
        "pivotSrcY": round(pivot_src[1], 2),
        "srcW": w_src,
        "srcH": h_src,
    }
    if child_src is not None:
        meta["childDxPx"] = round(child_src[0] - pivot_src[0], 2)
        meta["childDyPx"] = round(child_src[1] - pivot_src[1], 2)
    return crop, meta


def split_leg_three_segments(
    src: Image.Image,
    leg_mask: Image.Image,
    p_top: Point,
    p_mid: Point,
    p_bot: Point,
    cap_mid: float = 17.0,
    cap_bot: float = 13.0,
) -> Tuple[
    Tuple[Image.Image, Dict[str, float]],
    Tuple[Image.Image, Dict[str, float]],
    Tuple[Image.Image, Dict[str, float]],
]:
    """
    Splits a painted feline leg cleanly into 3 articulated segments:
      - Upper (hip/shoulder -> knee/elbow)
      - Middle (knee/elbow -> ankle/wrist)
      - Paw (ankle/wrist -> toes)
    Uses rounded overlapping fur caps around both joints so bending never shows seams!
    """
    w_src, h_src = src.size
    arr = np.asarray(src.convert("RGBA"), dtype=np.float32)
    m_base = np.asarray(leg_mask, dtype=np.float32) / 255.0
    ys, xs = np.indices((h_src, w_src), dtype=np.float32)

    def proj_axis(a: Point, b: Point):
        dx, dy = b[0] - a[0], b[1] - a[1]
        l = max(1.0, math.hypot(dx, dy))
        return dx / l, dy / l

    n1x, n1y = proj_axis(p_top, p_mid)
    n2x, n2y = proj_axis(p_mid, p_bot)
    s1 = (xs - p_mid[0]) * n1x + (ys - p_mid[1]) * n1y
    s2 = (xs - p_bot[0]) * n2x + (ys - p_bot[1]) * n2y
    d1 = np.hypot(xs - p_mid[0], ys - p_mid[1])
    d2 = np.hypot(xs - p_bot[0], ys - p_bot[1])

    # Segment 1: upper limb (stops softly below p_mid with rounded cap)
    m1 = np.maximum(
        np.clip((cap_mid * 0.55 - s1) / 8.0, 0.0, 1.0),
        np.clip((cap_mid - d1) / 5.5, 0.0, 1.0),
    ) * m_base

    # Segment 2: middle limb (between p_mid and p_bot with caps on both ends)
    m2_lo = np.maximum(
        np.clip((s1 + cap_mid * 0.55) / 8.0, 0.0, 1.0),
        np.clip((cap_mid - d1) / 5.5, 0.0, 1.0),
    )
    m2_hi = np.maximum(
        np.clip((cap_bot * 0.55 - s2) / 7.0, 0.0, 1.0),
        np.clip((cap_bot - d2) / 5.0, 0.0, 1.0),
    )
    m2 = np.minimum(m2_lo, m2_hi) * m_base

    # Segment 3: feline paw (below p_bot with ankle/wrist cap)
    m3 = np.maximum(
        np.clip((s2 + cap_bot * 0.55) / 7.0, 0.0, 1.0),
        np.clip((cap_bot - d2) / 5.0, 0.0, 1.0),
    ) * m_base

    return (
        extract_tight(src, Image.fromarray((m1 * 255).astype(np.uint8)), p_top, p_mid),
        extract_tight(src, Image.fromarray((m2 * 255).astype(np.uint8)), p_mid, p_bot),
        extract_tight(src, Image.fromarray((m3 * 255).astype(np.uint8)), p_bot, None),
    )


def slice_tail_four_segments(
    src: Image.Image,
    tail_poly: List[Point],
    x_root: int,
    x_tip: int,
    prefix: str,
) -> List[Tuple[str, Image.Image, Dict[str, float]]]:
    """Slice lush painted fox tail cleanly into 4 overlapping horizontal segments (root -> tip)."""
    sz = src.size
    mask = make_poly_mask(sz, tail_poly, feather=4.5)
    m_base = np.asarray(mask, dtype=np.float32) / 255.0
    arr = np.asarray(src.convert("RGBA"), dtype=np.float32)
    h, w = m_base.shape
    xs = np.indices((h, w), dtype=np.float32)[1]

    span = x_root - x_tip
    # 4 segment pivot columns from right (root) -> left (tip)
    pivs = [
        x_root,
        x_root - span * 0.25,
        x_root - span * 0.50,
        x_root - span * 0.75,
        x_tip,
    ]
    out = []
    for i in range(4):
        px_r = pivs[i]
        px_l = pivs[i + 1]
        # Soft curved overlap boundaries so whipping the tail ±90° never shows flat vertical edges!
        m_seg = m_base.copy()
        if i > 0:
            edge_r = np.clip((px_r + 16.0 - xs) / 28.0, 0.0, 1.0)
            m_seg *= edge_r
        if i < 3:
            edge_l = np.clip((xs - (px_l - 16.0)) / 28.0, 0.0, 1.0)
            m_seg *= edge_l
        # Find vertical fur centroid around right pivot column so joints never pop!
        col_lo = max(0, int(px_r - 6))
        col_hi = min(w, int(px_r + 6))
        ys_w = np.where((m_base[:, col_lo:col_hi] * (arr[:, col_lo:col_hi, 3] / 255.0)).max(axis=1) > 0.25)[0]
        piv_y = float(ys_w.mean()) if len(ys_w) > 0 else h * 0.5
        col_lo2 = max(0, int(px_l - 6))
        col_hi2 = min(w, int(px_l + 6))
        ys_w2 = np.where((m_base[:, col_lo2:col_hi2] * (arr[:, col_lo2:col_hi2, 3] / 255.0)).max(axis=1) > 0.25)[0]
        child_y = float(ys_w2.mean()) if len(ys_w2) > 0 else piv_y
        # Add generous circular fur cap at right pivot on tail_2..4
        if i > 0:
            ys_all, xs_all = np.indices((h, w), dtype=np.float32)
            rad = max(24.0, (ys_w.max() - ys_w.min()) * 0.48) if len(ys_w) > 1 else 28.0
            cap = np.clip((rad - np.hypot(xs_all - px_r, ys_all - piv_y)) / 10.0, 0.0, 1.0) * m_base
            m_seg = np.maximum(m_seg, cap)

        crop, meta = extract_tight(
            src,
            Image.fromarray((m_seg * 255).astype(np.uint8)),
            (px_r, piv_y),
            (px_l, child_y) if i < 3 else None,
        )
        meta["segLenPx"] = round(abs(px_r - px_l), 2)
        out.append((f"{prefix}_tail_{i + 1}", crop, meta))
    return out


def make_eye_overlays(
    src: Image.Image,
    eye_center: Point,
    fur_color: Tuple[int, int, int],
    lid_color: Tuple[int, int, int],
    glow_color: Tuple[int, int, int],
    prefix: str,
) -> List[Tuple[str, Image.Image, Dict[str, float]]]:
    """Create crisp painted eye_blink and eye_fierce action overlays matching each fox."""
    w_src, h_src = src.size
    ew, eh = 64, 44
    cx, cy = ew / 2, eh / 2

    # Blink: smooth closed curved lash in exact fur + dark lid tone
    blink = Image.new("RGBA", (ew, eh), (0, 0, 0, 0))
    bd = ImageDraw.Draw(blink)
    bd.ellipse((cx - 22, cy - 15, cx + 22, cy + 15), fill=(*fur_color, 252))
    blink = blink.filter(ImageFilter.GaussianBlur(radius=2.6))
    bd = ImageDraw.Draw(blink)
    bd.arc((cx - 17, cy - 8, cx + 17, cy + 12), start=12, end=168, fill=(*lid_color, 255), width=4)

    # Fierce: narrowed luminous spirit combat eye for tail-whip attacks!
    fierce = Image.new("RGBA", (ew, eh), (0, 0, 0, 0))
    fd = ImageDraw.Draw(fierce)
    fd.polygon([(cx - 19, cy - 8), (cx + 18, cy + 2), (cx + 10, cy + 8), (cx - 16, cy + 1)], fill=(*lid_color, 240))
    fd.polygon([(cx - 14, cy + 1), (cx + 15, cy - 3), (cx + 10, cy + 6), (cx - 12, cy + 5)], fill=(*glow_color, 255))
    fd.ellipse((cx - 4, cy - 1, cx + 4, cy + 5), fill=(255, 255, 255, 255))
    fierce = fierce.filter(ImageFilter.GaussianBlur(radius=0.8))

    out = []
    for name, img in [(f"{prefix}_eye_blink", blink), (f"{prefix}_eye_fierce", fierce)]:
        out.append(
            (
                name,
                img,
                {
                    "width": ew,
                    "height": eh,
                    "pivotU": 0.5,
                    "pivotV": 0.5,
                    "pivotSrcX": round(eye_center[0], 2),
                    "pivotSrcY": round(eye_center[1], 2),
                    "srcW": w_src,
                    "srcH": h_src,
                },
            )
        )
    return out


def save_part(name, img, meta, manifest, previews):
    img.save(SPINE_DIR / f"{name}.png", optimize=True)
    manifest[name] = meta
    previews.append((name, img, meta))


def slice_fox_form(
    cfg: Dict,
    manifest: Dict[str, Dict[str, float]],
    previews: List[Tuple[str, Image.Image, Dict[str, float]]],
) -> None:
    p = cfg["prefix"]
    src = Image.open(RAW_DIR / cfg["file"]).convert("RGBA")
    sz = src.size

    # Ears
    ear_l_m = make_poly_mask(sz, cfg["ear_l"], 2.8)
    ear_r_m = make_poly_mask(sz, cfg["ear_r"], 2.8)
    save_part(f"{p}_ear_l", *extract_tight(src, ear_l_m, cfg["ear_l_piv"]), manifest, previews)
    save_part(f"{p}_ear_r", *extract_tight(src, ear_r_m, cfg["ear_r_piv"]), manifest, previews)

    # Head (subtract ears)
    head_m = subtract_poly(subtract_poly(make_poly_mask(sz, cfg["head"], 3.2), cfg["ear_l"], 2.0), cfg["ear_r"], 2.0)
    save_part(f"{p}_head", *extract_tight(src, head_m, cfg["head_piv"]), manifest, previews)

    # Neck
    neck_m = add_ellipse(make_poly_mask(sz, cfg["neck"], 4.0), cfg["neck_piv"][0], cfg["neck_piv"][1], 32, 28, 5.0)
    save_part(f"{p}_neck", *extract_tight(src, neck_m, cfg["neck_piv"], cfg["head_piv"]), manifest, previews)

    # Optional Scarf Tail (Form B)
    if "scarf_tail" in cfg:
        sc_m = make_poly_mask(sz, cfg["scarf_tail"], 3.2)
        save_part(f"{p}_scarf_tail", *extract_tight(src, sc_m, cfg["scarf_piv"]), manifest, previews)

    # 3-segment flexible feline spine (rump -> waist -> chest), cleanly subtracting legs!
    rump_m = make_poly_mask(sz, cfg["rump"], 4.5)
    rump_m = add_ellipse(rump_m, cfg["waist_piv"][0], cfg["waist_piv"][1], 36, 46, 7.0)
    rump_m = subtract_poly(rump_m, cfg["hind_cut"], 3.5)
    save_part(f"{p}_rump", *extract_tight(src, rump_m, cfg["rump_piv"], cfg["waist_piv"]), manifest, previews)

    waist_m = make_poly_mask(sz, cfg["waist"], 4.5)
    waist_m = add_ellipse(waist_m, cfg["waist_piv"][0], cfg["waist_piv"][1], 36, 46, 7.0)
    waist_m = add_ellipse(waist_m, cfg["chest_piv"][0], cfg["chest_piv"][1], 38, 48, 7.0)
    waist_m = subtract_poly(waist_m, cfg["hind_cut"], 3.5)
    save_part(f"{p}_waist", *extract_tight(src, waist_m, cfg["waist_piv"], cfg["chest_piv"]), manifest, previews)

    chest_m = make_poly_mask(sz, cfg["chest"], 4.5)
    chest_m = add_ellipse(chest_m, cfg["chest_piv"][0], cfg["chest_piv"][1], 40, 48, 7.0)
    chest_m = subtract_poly(chest_m, cfg["front_cut"], 3.5)
    save_part(f"{p}_chest", *extract_tight(src, chest_m, cfg["chest_piv"], cfg["neck_piv"]), manifest, previews)

    # 3-segment front feline legs (uarm -> farm -> paw), subtracting sibling leg sliver!
    for side in ("l", "r"):
        lc = cfg[f"front_{side}"]
        lm = add_ellipse(make_poly_mask(sz, lc["poly"], 2.4), lc["top"][0], lc["top"][1], 22, 22, 4.0)
        if "cut" in lc:
            lm = subtract_poly(lm, lc["cut"], 2.2)
        u, f, pw = split_leg_three_segments(src, lm, lc["top"], lc["mid"], lc["bot"], cap_mid=16, cap_bot=12)
        save_part(f"{p}_uarm_{side}", *u, manifest, previews)
        save_part(f"{p}_farm_{side}", *f, manifest, previews)
        save_part(f"{p}_paw_{side}", *pw, manifest, previews)

    # 3-segment digitigrade hind legs (thigh -> shin -> hpaw), subtracting tail fur!
    for side in ("l", "r"):
        lc = cfg[f"hind_{side}"]
        lm = add_ellipse(make_poly_mask(sz, lc["poly"], 2.4), lc["top"][0], lc["top"][1], 24, 24, 4.5)
        if side == "l":
            lm = subtract_poly(lm, cfg["tail"], 2.8)
        if "cut" in lc:
            lm = subtract_poly(lm, lc["cut"], 2.2)
        u, f, pw = split_leg_three_segments(src, lm, lc["top"], lc["mid"], lc["bot"], cap_mid=18, cap_bot=13)
        save_part(f"{p}_thigh_{side}", *u, manifest, previews)
        save_part(f"{p}_shin_{side}", *f, manifest, previews)
        save_part(f"{p}_hpaw_{side}", *pw, manifest, previews)

    # 4-segment fluffy tail
    for name, img, meta in slice_tail_four_segments(src, cfg["tail"], cfg["tail_root_x"], cfg["tail_tip_x"], p):
        save_part(name, img, meta, manifest, previews)

    # Action Eye Overlays (blink & fierce)
    for name, img, meta in make_eye_overlays(
        src, cfg["eye_center"], cfg["fur_col"], cfg["lid_col"], cfg["glow_col"], p
    ):
        save_part(name, img, meta, manifest, previews)


def slice_foliage_and_props() -> None:
    FOL_DIR.mkdir(parents=True, exist_ok=True)
    fol = Image.open(RAW_DIR / "foliage_clean.png").convert("RGBA")
    hw, hh = fol.width // 2, fol.height // 2
    quads = {
        "bush": (0, 0, hw, hh),
        "grass_tuft": (hw, 0, fol.width, hh),
        "bounce_shroom": (0, hh, hw, fol.height),
        "climb_trunk": (hw, hh, fol.width, fol.height),
    }

    saved = []
    for name, box in quads.items():
        q = fol.crop(box)
        arr = np.asarray(q)
        ys, xs = np.where(arr[:, :, 3] > 18)
        pad = 10
        x0, y0 = max(0, int(xs.min()) - pad), max(0, int(ys.min()) - pad)
        x1, y1 = min(q.width, int(xs.max()) + pad + 1), min(q.height, int(ys.max()) + pad + 1)
        crop = q.crop((x0, y0, x1, y1))
        # Normalize climb_trunk to clean vertical repeat-ready bark cliff
        if name == "climb_trunk":
            crop = crop.resize((220, 512), Image.LANCZOS)
        elif name == "bounce_shroom":
            crop.thumbnail((256, 256), Image.LANCZOS)
        else:
            crop.thumbnail((320, 260), Image.LANCZOS)
        crop.save(FOL_DIR / f"{name}.png", optimize=True)
        saved.append((name, crop))

    # Lush painterly Hanging Glowing Forest Vine (organic tapered leaves + soft glow buds!)
    vw, vh = 120, 420
    vine = Image.new("RGBA", (vw, vh), (0, 0, 0, 0))
    vd = ImageDraw.Draw(vine)
    pts = []
    for i in range(32):
        t = i / 31.0
        pts.append((vw * 0.5 + math.sin(t * math.pi * 2.4) * 16.0, t * (vh - 18)))
    for i in range(len(pts) - 1):
        w_st = max(2, int(6 * (1.0 - i / 36.0)))
        vd.line([pts[i], pts[i + 1]], fill=(10, 28, 24, 242), width=w_st + 2)
        vd.line([pts[i], pts[i + 1]], fill=(32, 78, 56, 232), width=w_st)
    rng = np.random.default_rng(77)
    for i in range(2, 30):
        lx, ly = pts[i]
        side = -1 if i % 2 == 0 else 1
        ang = -0.35 + (0.2 if side > 0 else -0.2) + float(rng.uniform(-0.22, 0.22))
        ln = float(rng.uniform(14, 26)) * (1.0 - i / 62.0)
        ex = lx + side * math.cos(ang) * ln
        ey = ly + ln * 0.58
        nx, ny = -side * 0.3, 0.5
        leaf = [
            (lx, ly),
            (lx + (ex - lx) * 0.45 + nx * 9, ly + (ey - ly) * 0.45 - ny * 7),
            (ex, ey),
            (lx + (ex - lx) * 0.45 - nx * 9, ly + (ey - ly) * 0.45 + ny * 9),
        ]
        vd.polygon(leaf, fill=(18, 56, 42, 238) if i % 3 else (28, 84, 62, 238))
        vd.line([(lx, ly), (ex, ey)], fill=(62, 148, 108, 190), width=1)
        if i % 5 == 0:
            vd.ellipse((lx + side * 6 - 7, ly + 8 - 7, lx + side * 6 + 7, ly + 8 + 7), fill=(86, 235, 208, 130))
            vd.ellipse((lx + side * 6 - 3, ly + 8 - 3, lx + side * 6 + 3, ly + 8 + 3), fill=(210, 255, 245, 250))
    vine = vine.filter(ImageFilter.GaussianBlur(radius=0.7))
    vine.save(FOL_DIR / "hanging_vine.png", optimize=True)
    saved.append(("hanging_vine", vine))

    # Procedural Dark Foreground Overhanging Canopy Branch Silhouette (for framing deep forest top!)
    bw, bh = 512, 220
    br = Image.new("RGBA", (bw, bh), (0, 0, 0, 0))
    bd = ImageDraw.Draw(br)
    bd.polygon([(0, 0), (bw, 0), (bw, 36), (390, 92), (245, 118), (95, 76), (0, 140)], fill=(5, 14, 18, 240))
    for i in range(42):
        cx = float(rng.uniform(10, bw - 10))
        cy = float(rng.uniform(6, 130 - abs(cx - bw * 0.5) * 0.22))
        rx = float(rng.uniform(22, 58))
        ry = float(rng.uniform(12, 32))
        col = (6, 18, 22, 235) if i % 3 else (11, 29, 30, 215)
        bd.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=col)
    br = br.filter(ImageFilter.GaussianBlur(radius=1.8))
    br.save(FOL_DIR / "fg_canopy_branch.png", optimize=True)
    saved.append(("fg_canopy_branch", br))

    # Proof sheet
    pw, ph = 320, 320
    sheet = Image.new("RGB", (pw * 3, ph * 2), (16, 26, 36))
    sd = ImageDraw.Draw(sheet)
    for i, (name, im) in enumerate(saved):
        ox = (i % 3) * pw
        oy = (i // 3) * ph
        t = im.copy()
        t.thumbnail((pw - 24, ph - 40), Image.LANCZOS)
        sheet.paste(t, (ox + (pw - t.width) // 2, oy + (ph - 26 - t.height) // 2), t)
        sd.rectangle((ox, oy + ph - 26, ox + pw, oy + ph), fill=(8, 16, 22))
        sd.text((ox + 10, oy + ph - 20), name, fill=(140, 248, 200))
    sheet.save(ARTIFACT_DIR / "v5_foliage_proof.png")


def build_parts_proof(items: List[Tuple[str, Image.Image, Dict[str, float]]]) -> None:
    cols = 8
    cw, ch = 160, 148
    rows = math.ceil(len(items) / cols)
    sheet = Image.new("RGB", (cols * cw, rows * ch), (14, 24, 34))
    draw = ImageDraw.Draw(sheet)
    for i, (name, im, meta) in enumerate(items):
        cx = (i % cols) * cw
        cy = (i // cols) * ch
        for ry in range(0, ch - 20, 16):
            for rx in range(0, cw, 16):
                draw.rectangle((cx + rx, cy + ry, cx + rx + 15, cy + ry + 15), fill=(26, 38, 50) if ((rx // 16 + ry // 16) % 2 == 0) else (16, 26, 36))
        sc = min((cw - 16) / max(1, im.width), (ch - 32) / max(1, im.height))
        nw, nh = max(1, int(round(im.width * sc))), max(1, int(round(im.height * sc)))
        th = im.resize((nw, nh), Image.LANCZOS)
        ox = cx + (cw - nw) // 2
        oy = cy + (ch - 20 - nh) // 2
        sheet.paste(th, (ox, oy), th)
        px = ox + int(round(meta["pivotU"] * nw))
        py = oy + int(round((1.0 - meta["pivotV"]) * nh))
        draw.line((px - 6, py, px + 6, py), fill=(255, 70, 70), width=2)
        draw.line((px, py - 6, px, py + 6), fill=(255, 70, 70), width=2)
        draw.rectangle((cx, cy + ch - 20, cx + cw, cy + ch), fill=(8, 15, 22))
        draw.text((cx + 5, cy + ch - 16), name, fill=(170, 238, 255))
    sheet.save(ARTIFACT_DIR / "v5_live2d_parts_proof.jpg", quality=92)


FORMS_CFG = [
    {
        "prefix": "a",
        "file": "fox_a_clean.png",
        "ear_l": [(658, 84), (728, 88), (795, 134), (795, 198), (735, 204), (668, 168)],
        "ear_l_piv": (758, 172),
        "ear_r": [(718, 66), (788, 74), (848, 132), (836, 162), (762, 132)],
        "ear_r_piv": (804, 146),
        "head": [(728, 128), (855, 118), (938, 198), (918, 258), (824, 272), (735, 255)],
        "head_piv": (786, 224),
        "neck": [(675, 224), (792, 208), (820, 290), (748, 344), (682, 316)],
        "neck_piv": (716, 288),
        "rump": [(318, 240), (478, 232), (484, 378), (446, 424), (324, 412)],
        "rump_piv": (395, 315),
        "waist": [(426, 232), (590, 234), (582, 396), (432, 392)],
        "waist_piv": (458, 308),
        "chest": [(530, 228), (762, 224), (772, 382), (710, 444), (546, 410)],
        "chest_piv": (550, 306),
        "hind_cut": [(290, 398), (528, 400), (548, 598), (275, 598)],
        "front_cut": [(592, 388), (848, 382), (855, 598), (588, 598)],
        "front_l": {"poly": [(596, 336), (674, 336), (682, 598), (608, 598), (600, 448)], "cut": [(678, 334), (848, 334), (848, 598), (686, 598)], "top": (642, 356), "mid": (644, 456), "bot": (654, 540)},
        "front_r": {"poly": [(688, 334), (764, 334), (844, 514), (842, 578), (788, 578), (724, 456), (686, 390)], "top": (716, 352), "mid": (762, 434), "bot": (808, 518)},
        "hind_l": {"poly": [(308, 326), (402, 326), (390, 424), (350, 512), (370, 598), (288, 598), (286, 480)], "cut": [(398, 344), (550, 344), (550, 598), (398, 598)], "top": (374, 354), "mid": (328, 456), "bot": (318, 542)},
        "hind_r": {"poly": [(404, 344), (504, 344), (496, 454), (548, 546), (546, 594), (470, 594), (424, 482)], "top": (446, 360), "mid": (444, 464), "bot": (480, 538)},
        "tail": [(38, 430), (140, 346), (266, 294), (372, 248), (372, 338), (286, 458), (168, 526), (38, 526)],
        "tail_root_x": 356,
        "tail_tip_x": 42,
        "eye_center": (856, 186),
        "fur_col": (235, 248, 252),
        "lid_col": (52, 86, 112),
        "glow_col": (110, 242, 255),
    },
    {
        "prefix": "b",
        "file": "fox_b_clean.png",
        "ear_l": [(720, 44), (806, 52), (812, 162), (732, 164)],
        "ear_l_piv": (764, 140),
        "ear_r": [(782, 48), (866, 56), (860, 156), (788, 152)],
        "ear_r_piv": (820, 136),
        "head": [(692, 122), (848, 116), (938, 206), (912, 266), (776, 276), (696, 242)],
        "head_piv": (748, 232),
        "neck": [(640, 224), (778, 212), (816, 332), (748, 368), (642, 316)],
        "neck_piv": (678, 296),
        "scarf_tail": [(350, 162), (510, 162), (656, 204), (654, 248), (508, 262), (350, 230)],
        "scarf_piv": (644, 224),
        "rump": [(318, 282), (470, 274), (474, 428), (434, 456), (322, 448)],
        "rump_piv": (390, 348),
        "waist": [(426, 274), (586, 276), (576, 434), (434, 428)],
        "waist_piv": (456, 346),
        "chest": [(528, 266), (748, 256), (768, 404), (696, 464), (546, 434)],
        "chest_piv": (548, 344),
        "hind_cut": [(288, 436), (508, 436), (518, 598), (282, 598)],
        "front_cut": [(588, 426), (762, 426), (768, 598), (585, 598)],
        "front_l": {"poly": [(592, 364), (668, 364), (674, 598), (608, 598), (602, 476)], "cut": [(672, 362), (760, 362), (760, 598), (674, 598)], "top": (646, 386), "mid": (640, 476), "bot": (646, 544)},
        "front_r": {"poly": [(674, 362), (754, 362), (758, 588), (692, 588), (682, 470)], "top": (698, 384), "mid": (704, 476), "bot": (716, 540)},
        "hind_l": {"poly": [(308, 348), (398, 352), (386, 444), (352, 514), (374, 598), (294, 598), (292, 492)], "cut": [(396, 364), (520, 364), (520, 598), (396, 598)], "top": (368, 382), "mid": (328, 474), "bot": (322, 542)},
        "hind_r": {"poly": [(400, 364), (498, 364), (476, 462), (512, 540), (506, 592), (434, 592), (398, 488)], "top": (434, 388), "mid": (418, 476), "bot": (446, 536)},
        "tail": [(38, 392), (168, 354), (274, 314), (366, 294), (366, 384), (270, 486), (132, 518), (36, 480)],
        "tail_root_x": 350,
        "tail_tip_x": 42,
        "eye_center": (832, 178),
        "fur_col": (222, 238, 250),
        "lid_col": (36, 72, 118),
        "glow_col": (86, 212, 255),
    },
    {
        "prefix": "c",
        "file": "fox_c_clean.png",
        "ear_l": [(764, 58), (824, 62), (822, 174), (768, 172)],
        "ear_l_piv": (794, 152),
        "ear_r": [(826, 70), (888, 76), (884, 176), (828, 174)],
        "ear_r_piv": (846, 154),
        "head": [(730, 140), (866, 134), (936, 222), (912, 276), (796, 286), (734, 256)],
        "head_piv": (778, 236),
        "neck": [(678, 226), (804, 216), (824, 326), (748, 368), (678, 316)],
        "neck_piv": (710, 286),
        "rump": [(326, 266), (484, 258), (486, 424), (446, 464), (332, 444)],
        "rump_piv": (395, 344),
        "waist": [(430, 242), (598, 238), (588, 434), (438, 428)],
        "waist_piv": (462, 336),
        "chest": [(538, 224), (768, 222), (792, 412), (716, 474), (558, 440)],
        "chest_piv": (564, 334),
        "hind_cut": [(314, 438), (546, 438), (556, 608), (308, 608)],
        "front_cut": [(620, 428), (820, 428), (826, 608), (618, 608)],
        "front_l": {"poly": [(618, 376), (694, 376), (706, 606), (636, 606), (626, 488)], "cut": [(698, 378), (836, 378), (836, 606), (708, 606)], "top": (664, 396), "mid": (668, 490), "bot": (678, 552)},
        "front_r": {"poly": [(704, 378), (776, 378), (828, 540), (824, 596), (758, 596), (712, 474)], "top": (728, 398), "mid": (748, 488), "bot": (768, 548)},
        "hind_l": {"poly": [(336, 358), (434, 362), (416, 456), (378, 524), (398, 608), (318, 608), (322, 502)], "cut": [(430, 370), (570, 370), (570, 608), (430, 608)], "top": (398, 392), "mid": (352, 490), "bot": (348, 554)},
        "hind_r": {"poly": [(434, 370), (544, 370), (512, 474), (562, 550), (558, 598), (484, 598), (434, 494)], "top": (476, 396), "mid": (464, 490), "bot": (498, 546)},
        "tail": [(38, 356), (178, 338), (288, 304), (404, 276), (402, 374), (294, 498), (154, 520), (38, 456)],
        "tail_root_x": 388,
        "tail_tip_x": 42,
        "eye_center": (844, 200),
        "fur_col": (206, 224, 198),
        "lid_col": (28, 58, 38),
        "glow_col": (98, 248, 168),
    },
]


def main() -> None:
    SPINE_DIR.mkdir(parents=True, exist_ok=True)
    for old in SPINE_DIR.glob("*.png"):
        old.unlink()

    manifest: Dict[str, Dict[str, float]] = {}
    previews: List[Tuple[str, Image.Image, Dict[str, float]]] = []
    for cfg in FORMS_CFG:
        slice_fox_form(cfg, manifest, previews)

    slice_foliage_and_props()

    (SPINE_DIR / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    ts = [
        "// Auto-generated by scripts/slice-feline-live2d.py (V5.0) — do not edit manually.",
        "export interface FelinePartSpec {",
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
        f"export const FELINE_MANIFEST = {json.dumps(manifest, indent=2)} as const satisfies Record<string, FelinePartSpec>;",
        "",
        "export type FelinePartKey = keyof typeof FELINE_MANIFEST;",
        "",
    ]
    TS_OUT.write_text("\n".join(ts), encoding="utf-8")
    build_parts_proof(previews)
    print(f"Sliced {len(manifest)} V5.0 Live2D feline parts into {SPINE_DIR}")
    print(f"Wrote foliage sprites into {FOL_DIR}")


if __name__ == "__main__":
    main()
