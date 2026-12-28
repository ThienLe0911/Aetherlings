import os
import sys
import numpy as np
from PIL import Image
from collections import deque

SRC_DIR = "/Users/thienlehoang/.gemini/antigravity/brain/c5f1e8ca-fb43-4f2e-9933-80083cce72b1"
OUT_DIR = "/Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/public/assets/v3"
PREVIEW_DIR = SRC_DIR


def remove_magenta_bg(img: Image.Image) -> Image.Image:
    rgba = img.convert("RGBA")
    arr = np.array(rgba, dtype=np.float32)
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

    # Detect magenta dominance: high R and B relative to G, plus closeness to pure #FF00FF
    magenta_score = np.minimum(r, b) - g
    dist_magenta = np.sqrt((r - 255.0) ** 2 + (g - 0.0) ** 2 + (b - 255.0) ** 2)

    # Smooth alpha matte so anti-aliased edges stay lush and clean
    alpha = np.clip((magenta_score - 38.0) / 72.0, 0.0, 1.0)
    hard_bg = (dist_magenta < 120.0) | (magenta_score > 110.0)
    soft_alpha = 1.0 - alpha
    soft_alpha[hard_bg] = 0.0

    # Despill magenta tint from semi-transparent edge pixels
    spill = np.clip((magenta_score - 12.0) / 90.0, 0.0, 1.0)
    r_clean = r - spill * np.maximum(0.0, r - g) * 0.65
    b_clean = b - spill * np.maximum(0.0, b - g) * 0.65
    # Boost edge luminance gently toward cool moonlight so outlines blend beautifully on dark forest
    arr[:, :, 0] = np.clip(r_clean, 0, 255)
    arr[:, :, 1] = np.clip(g, 0, 255)
    arr[:, :, 2] = np.clip(b_clean, 0, 255)
    arr[:, :, 3] = np.clip(soft_alpha * 255.0, 0, 255)
    return Image.fromarray(arr.astype(np.uint8), "RGBA")


def crop_to_content(img: Image.Image, pad: int = 12) -> Image.Image:
    alpha = np.array(img)[:, :, 3]
    ys, xs = np.where(alpha > 18)
    if len(xs) == 0:
        return img
    x0 = max(0, int(xs.min()) - pad)
    y0 = max(0, int(ys.min()) - pad)
    x1 = min(img.width, int(xs.max()) + pad)
    y1 = min(img.height, int(ys.max()) + pad)
    return img.crop((x0, y0, x1, y1))


def split_props_by_x_projection(img: Image.Image, out_prefix: str) -> list[str]:
    alpha = np.array(img)[:, :, 3] > 28
    col_has = alpha.any(axis=0)
    segments = []
    in_seg = False
    start = 0
    for x, val in enumerate(col_has):
        if val and not in_seg:
            in_seg = True
            start = x
        elif not val and in_seg:
            in_seg = False
            if x - start > 32:
                segments.append((start, x))
    if in_seg and len(col_has) - start > 32:
        segments.append((start, len(col_has)))

    saved = []
    if len(segments) >= 2:
        for i, (x0, x1) in enumerate(segments[:3]):
            piece = crop_to_content(img.crop((max(0, x0 - 10), 0, min(img.width, x1 + 10), img.height)), 10)
            path = os.path.join(OUT_DIR, f"{out_prefix}_{i + 1}.png")
            piece.save(path)
            saved.append(path)
    else:
        # Fallback split into 3 thirds cleanly
        w = img.width // 3
        for i in range(3):
            piece = crop_to_content(img.crop((i * w, 0, (i + 1) * w if i < 2 else img.width, img.height)), 10)
            path = os.path.join(OUT_DIR, f"{out_prefix}_{i + 1}.png")
            piece.save(path)
            saved.append(path)
    return saved


def make_dark_preview(img: Image.Image, out_path: str) -> None:
    bg = Image.new("RGBA", (img.width + 64, img.height + 64), (10, 24, 36, 255))
    bg.alpha_composite(img, (32, 32))
    bg.convert("RGB").save(out_path, quality=92)


def main():
    os.makedirs(OUT_DIR, exist_ok=True)

    # 1. Wide background
    bg_src = os.path.join(SRC_DIR, "v3_bg_forest_wide_1798459346802.jpg")
    if os.path.exists(bg_src):
        bg = Image.open(bg_src).convert("RGB")
        bg = bg.resize((1920, 1080), Image.Resampling.LANCZOS)
        bg.save(os.path.join(OUT_DIR, "bg_forest_wide.jpg"), quality=90)
        print("Saved bg_forest_wide.jpg")

    # 2. Ancient hero tree
    tree_src = os.path.join(SRC_DIR, "v3_tree_hero_ancient_1798459339332.jpg")
    if os.path.exists(tree_src):
        tree = crop_to_content(remove_magenta_bg(Image.open(tree_src)), 14)
        tree.thumbnail((960, 1100), Image.Resampling.LANCZOS)
        tree.save(os.path.join(OUT_DIR, "tree_ancient.png"))
        make_dark_preview(tree, os.path.join(PREVIEW_DIR, "v3_preview_tree_cutout.jpg"))
        print(f"Saved tree_ancient.png {tree.size}")

    # 3. Foliage props (ferns, mushrooms, root flowers)
    props_src = os.path.join(SRC_DIR, "v3_foliage_props_1798459338532.jpg")
    if os.path.exists(props_src):
        clean_props = remove_magenta_bg(Image.open(props_src))
        paths = split_props_by_x_projection(clean_props, "prop")
        make_dark_preview(crop_to_content(clean_props, 12), os.path.join(PREVIEW_DIR, "v3_preview_props_cutout.jpg"))
        print("Saved props:", paths)

    # 4. Shadow Briar creature
    mob_src = os.path.join(SRC_DIR, "v3_monster_briar_1798459338275.jpg")
    if os.path.exists(mob_src):
        mob = crop_to_content(remove_magenta_bg(Image.open(mob_src)), 12)
        mob.thumbnail((640, 520), Image.Resampling.LANCZOS)
        mob.save(os.path.join(OUT_DIR, "monster_briar.png"))
        make_dark_preview(mob, os.path.join(PREVIEW_DIR, "v3_preview_monster_cutout.jpg"))
        print(f"Saved monster_briar.png {mob.size}")


if __name__ == "__main__":
    main()
