import os
import numpy as np
from PIL import Image, ImageFilter
from collections import deque

SRC_SHEET = "/Users/thienlehoang/.gemini/antigravity/brain/c5f1e8ca-fb43-4f2e-9933-80083cce72b1/ori_character_redesign_1798450154478.jpg"
TREE_SRC = "/Users/thienlehoang/.gemini/antigravity/brain/c5f1e8ca-fb43-4f2e-9933-80083cce72b1/v3_tree_hero_ancient_1798459339332.jpg"
OUT_DIR = "/Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/public/assets/v3"
PREVIEW_DIR = "/Users/thienlehoang/.gemini/antigravity/brain/c5f1e8ca-fb43-4f2e-9933-80083cce72b1"


def refine_tree_despill():
    rgba = Image.open(TREE_SRC).convert("RGBA")
    arr = np.array(rgba, dtype=np.float32)
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

    magenta_score = np.minimum(r, b) - g
    dist_mag = np.sqrt((r - 255.0) ** 2 + g ** 2 + (b - 255.0) ** 2)

    alpha = 1.0 - np.clip((magenta_score - 22.0) / 56.0, 0.0, 1.0)
    hard_bg = (dist_mag < 135.0) | (magenta_score > 78.0)
    alpha[hard_bg] = 0.0

    # Stronger despill: clamp red/blue excess near green/teal foliage edges
    edge_mask = np.clip((magenta_score + 6.0) / 50.0, 0.0, 1.0)
    arr[:, :, 0] = np.clip(r - edge_mask * np.maximum(0.0, r - g * 0.92), 0, 255)
    arr[:, :, 2] = np.clip(b - edge_mask * np.maximum(0.0, b - g * 1.15) * 0.78, 0, 255)
    arr[:, :, 3] = np.clip(alpha * 255.0, 0, 255)

    out = Image.fromarray(arr.astype(np.uint8))
    ys, xs = np.where(arr[:, :, 3] > 20)
    pad = 14
    out = out.crop((max(0, int(xs.min()) - pad), max(0, int(ys.min()) - pad),
                    min(out.width, int(xs.max()) + pad), min(out.height, int(ys.max()) + pad)))
    out.thumbnail((960, 1100), Image.Resampling.LANCZOS)
    out.save(os.path.join(OUT_DIR, "tree_ancient.png"))

    prev = Image.new("RGBA", (out.width + 64, out.height + 64), (10, 24, 36, 255))
    prev.alpha_composite(out, (32, 32))
    prev.convert("RGB").save(os.path.join(PREVIEW_DIR, "v3_preview_tree_cutout.jpg"), quality=92)
    print(f"Refined tree_ancient.png {out.size}")


def extract_dark_bg_hero(crop_img: Image.Image, erase_rects: list[tuple[int, int, int, int]],
                         lum_thresh: float, is_knight: bool = False,
                         keep_bottom_ratio: float = 0.96,
                         flip_x: bool = False) -> Image.Image:
    rgb = np.array(crop_img.convert("RGB"), dtype=np.float32)
    h, w, _ = rgb.shape
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]

    lum = 0.299 * r + 0.587 * g + 0.114 * b
    # True leafy moss green has strong G over B (forest mist background has B >= G)
    moss_green = g - b
    # True white/cyan fur & glow has high luminance AND balanced RGB or high R+G+B
    max_c = np.maximum(np.maximum(r, g), b)
    min_c = np.minimum(np.minimum(r, g), b)
    sat = (max_c - min_c) / np.maximum(max_c, 1.0)

    if is_knight:
        # Keep bright pale head/eyes/daggers OR true mossy cloak green (g > b + 6 and g > 48) OR glowing runes
        is_bg_candidate = (lum < lum_thresh) & ~((moss_green > 8.0) & (g > 46.0)) & ~((b > 115.0) & (g > 115.0))
    else:
        # Keep bright white/cyan spirit body, glowing blades & scarf; discard dark teal misty forest behind
        # Pure spirit fur is either very bright (lum >= lum_thresh) OR strongly bright-cyan (r > 95 & b > 140)
        is_bg_candidate = (lum < lum_thresh) & ~((r > 125.0) & (g > 155.0) & (b > 175.0))
        # Also remove low-saturation grey-blue tree mist around silhouettes
        is_bg_candidate |= (lum < lum_thresh + 24.0) & (sat > 0.35) & (r < 78.0)

    erased = np.zeros((h, w), dtype=bool)
    for (x0, y0, x1, y1) in erase_rects:
        ex0, ey0 = max(0, x0), max(0, y0)
        ex1, ey1 = min(w, x1), min(h, y1)
        erased[ey0:ey1, ex0:ex1] = True
        is_bg_candidate[ey0:ey1, ex0:ex1] = True

    # Border-seeded flood fill so interior dark eyes / dark hood shadows stay 100% solid!
    bg = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        if is_bg_candidate[0, x]:
            bg[0, x] = True
            q.append((0, x))
        if is_bg_candidate[h - 1, x]:
            bg[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(h):
        if is_bg_candidate[y, 0]:
            bg[y, 0] = True
            q.append((y, 0))
        if is_bg_candidate[y, w - 1]:
            bg[y, w - 1] = True
            q.append((y, w - 1))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not bg[ny, nx] and is_bg_candidate[ny, nx]:
                bg[ny, nx] = True
                q.append((ny, nx))

    bg[erased] = True

    # Keep only main connected character component(s) >= 280px (drops stray floating text/dust/branches!)
    visited = np.zeros((h, w), dtype=bool)
    fg = ~bg
    comps = []
    for sy in range(h):
        for sx in range(w):
            if fg[sy, sx] and not visited[sy, sx]:
                comp = []
                cq = deque([(sy, sx)])
                visited[sy, sx] = True
                while cq:
                    y, x = cq.popleft()
                    comp.append((y, x))
                    for ny, nx in ((y - 1, x), (y + 1, x), (y, cx := x - 1), (y, x + 1)):
                        if 0 <= ny < h and 0 <= nx < w and fg[ny, nx] and not visited[ny, nx]:
                            visited[ny, nx] = True
                            cq.append((ny, nx))
                comps.append(comp)

    keep = np.zeros((h, w), dtype=bool)
    if comps:
        comps.sort(key=len, reverse=True)
        main_size = len(comps[0])
        for i, comp in enumerate(comps):
            if i == 0 or len(comp) >= max(420, int(main_size * 0.04)):
                for y, x in comp:
                    keep[y, x] = True

    alpha_f = keep.astype(np.float32)

    cut_start = int(h * keep_bottom_ratio)
    if cut_start < h:
        for y in range(cut_start, h):
            alpha_f[y, :] *= max(0.0, 1.0 - (y - cut_start) / max(1, (h - cut_start)))

    alpha_img = Image.fromarray((alpha_f * 255.0).astype(np.uint8)).filter(ImageFilter.GaussianBlur(radius=0.85))
    alpha_arr = np.array(alpha_img, dtype=np.float32) / 255.0
    alpha_arr = np.clip((alpha_arr - 0.12) / 0.78, 0.0, 1.0)

    out_rgba = np.zeros((h, w, 4), dtype=np.uint8)
    out_rgba[:, :, :3] = np.clip(rgb, 0, 255).astype(np.uint8)
    out_rgba[:, :, 3] = np.clip(alpha_arr * 255.0, 0, 255).astype(np.uint8)
    img = Image.fromarray(out_rgba)

    ys, xs = np.where(out_rgba[:, :, 3] > 24)
    if len(xs) > 0:
        pad = 10
        img = img.crop((max(0, int(xs.min()) - pad), max(0, int(ys.min()) - pad),
                        min(w, int(xs.max()) + pad), min(h, int(ys.max()) + pad)))

    if flip_x:
        img = img.transpose(Image.Transpose.FLIP_LEFT_RIGHT)

    img = img.resize((img.width * 2, img.height * 2), Image.Resampling.LANCZOS)
    return img


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    refine_tree_despill()

    sheet = Image.open(SRC_SHEET).convert("RGB")

    # Tight non-overlapping label masks ONLY outside character silhouettes
    specs = [
        {
            "name": "hero_a_idle",
            "box": (55, 148, 340, 472),
            "erase": [(0, 0, 96, 98), (0, 200, 74, 224), (264, 70, 285, 198)],
            "lum": 122.0,
            "knight": False,
            "bottom": 0.96,
            "flip": False
        },
        {
            "name": "hero_a_action",
            "box": (85, 505, 392, 720),
            "erase": [(230, 152, 307, 174)],
            "lum": 106.0,
            "knight": False,
            "bottom": 0.98,
            "flip": False
        },
        {
            "name": "hero_b_idle",
            "box": (482, 142, 868, 472),
            "erase": [(0, 0, 108, 72), (0, 165, 90, 220), (305, 130, 386, 170)],
            "lum": 118.0,
            "knight": False,
            "bottom": 0.96,
            "flip": False
        },
        {
            "name": "hero_b_action",
            "box": (522, 505, 868, 718),
            "erase": [(232, 150, 346, 174)],
            "lum": 104.0,
            "knight": False,
            "bottom": 0.97,
            "flip": False
        },
        {
            "name": "hero_c_idle",
            "box": (940, 145, 1285, 472),
            "erase": [(0, 0, 102, 78), (242, 76, 345, 128), (275, 175, 345, 228)],
            "lum": 96.0,
            "knight": True,
            "bottom": 0.96,
            "flip": False
        },
        {
            "name": "hero_c_action",
            "box": (960, 505, 1265, 722),
            "erase": [(236, 114, 305, 138)],
            "lum": 86.0,
            "knight": True,
            "bottom": 0.97,
            "flip": False
        }
    ]

    extracted = []
    for sp in specs:
        crop = sheet.crop(sp["box"])
        img = extract_dark_bg_hero(
            crop,
            sp["erase"],
            sp["lum"],
            is_knight=sp["knight"],
            keep_bottom_ratio=sp["bottom"],
            flip_x=sp["flip"]
        )
        out_path = os.path.join(OUT_DIR, f"{sp['name']}.png")
        img.save(out_path)
        extracted.append((sp["name"], img))
        print(f"Saved {sp['name']}.png {img.size}")

    # Build proof sheet over dark forest blue to visually inspect ALL 6 poses
    cell_w, cell_h = 460, 440
    proof = Image.new("RGBA", (cell_w * 3, cell_h * 2), (10, 26, 38, 255))
    for idx, (name, im) in enumerate(extracted):
        thumb = im.copy()
        thumb.thumbnail((cell_w - 36, cell_h - 36), Image.Resampling.LANCZOS)
        col = idx % 3
        row = idx // 3
        ox = col * cell_w + (cell_w - thumb.width) // 2
        oy = row * cell_h + (cell_h - thumb.height) // 2
        proof.alpha_composite(thumb, (ox, oy))
    proof.convert("RGB").save(os.path.join(PREVIEW_DIR, "v3_preview_heroes_cutout.jpg"), quality=92)
    print("Saved v3_preview_heroes_cutout.jpg")


if __name__ == "__main__":
    main()
