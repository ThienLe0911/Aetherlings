"""Extract clean transparent RGBA sprites from V8 chroma-key generated images."""

import glob
import os
from collections import deque
import numpy as np
from PIL import Image

SRC_DIR = "/Users/thienlehoang/.gemini/antigravity/brain/c5f1e8ca-fb43-4f2e-9933-80083cce72b1"
OUT_DIR = "/Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/public/assets/v8"
os.makedirs(OUT_DIR, exist_ok=True)


def remove_chroma_bg(img: Image.Image, key: str) -> Image.Image:
    rgba = img.convert("RGBA")
    arr = np.array(rgba, dtype=np.float32)
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    h, w, _ = arr.shape

    if key == "green":
        score = g - np.maximum(r, b)
        # Edge-connected flood fill so green interior details stay safe!
        cand = (score > 26.0) | ((g > 150.0) & (r < 120.0) & (b < 120.0))
    else:
        score = np.minimum(r, b) - g
        cand = (score > 28.0) | ((r > 150.0) & (b > 150.0) & (g < 115.0))

    visited = np.zeros((h, w), dtype=bool)
    q: deque[tuple[int, int]] = deque()
    for x in range(w):
        for y in (0, h - 1):
            if cand[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if cand[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))

    while q:
        cy, cx = q.popleft()
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            ny, nx = cy + dy, cx + dx
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and cand[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    alpha = np.where(visited, 0.0, 255.0)

    # Also clear isolated bright chroma holes (between arms/staff/wings)
    if key == "green":
        strong_hole = (score > 68.0) & (g > 165.0)
        soft_mask = np.clip((score - 6.0) / 36.0, 0.0, 1.0)
        arr[:, :, 1] = np.clip(g - soft_mask * np.maximum(0.0, g - np.maximum(r, b)) * 0.95, 0, 255)
        # Extra despill for golden flame fringes mixed with green chroma background
        warm_spill = (r > 130.0) & (g > r * 0.92) & (b < r * 0.65)
        arr[:, :, 1] = np.where(warm_spill, np.minimum(arr[:, :, 1], r * 0.88), arr[:, :, 1])
    else:
        strong_hole = (score > 72.0) & (r > 165.0) & (b > 165.0)
        soft_mask = np.clip((score - 12.0) / 52.0, 0.0, 1.0)
        arr[:, :, 0] = np.clip(r - soft_mask * np.maximum(0.0, r - g) * 0.72, 0, 255)
        arr[:, :, 2] = np.clip(b - soft_mask * np.maximum(0.0, b - g) * 0.72, 0, 255)

    alpha = np.where(strong_hole, 0.0, alpha)

    # Soften 1px fringe around removed background
    edge_removed = np.zeros_like(visited)
    edge_removed[1:, :] |= visited[:-1, :]
    edge_removed[:-1, :] |= visited[1:, :]
    edge_removed[:, 1:] |= visited[:, :-1]
    edge_removed[:, :-1] |= visited[:, 1:]
    fringe = edge_removed & (~visited) & (score > 6.0)
    alpha = np.where(fringe, np.clip((1.0 - np.clip(score / 42.0, 0.0, 1.0)) * 255.0, 0, 255), alpha)

    arr[:, :, 3] = alpha
    return Image.fromarray(arr.astype(np.uint8), "RGBA")


def crop_and_fit(img: Image.Image, target_size: int, pad: int = 14) -> Image.Image:
    alpha = np.array(img)[:, :, 3]
    ys, xs = np.where(alpha > 20)
    if len(xs) == 0:
        return img.resize((target_size, target_size), Image.Resampling.LANCZOS)
    x0 = max(0, int(xs.min()) - pad)
    y0 = max(0, int(ys.min()) - pad)
    x1 = min(img.width, int(xs.max()) + pad)
    y1 = min(img.height, int(ys.max()) + pad)
    cropped = img.crop((x0, y0, x1, y1))

    # Fit inside a square canvas preserving exact aspect ratio, anchored nicely to bottom-center!
    scale = min((target_size - 16) / cropped.width, (target_size - 16) / cropped.height)
    nw = max(1, int(round(cropped.width * scale)))
    nh = max(1, int(round(cropped.height * scale)))
    resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)
    out = Image.new("RGBA", (target_size, target_size), (0, 0, 0, 0))
    ox = (target_size - nw) // 2
    oy = target_size - nh - 8
    out.alpha_composite(resized, (ox, oy))
    return out


SPECS = [
    ("v8_raw_boss_mushroom*", "boss_mushroom_sovereign.png", "green", 512),
    ("v8_raw_boss_eclipse*", "boss_eclipse_entity.png", "green", 512),
    ("v8_raw_enemy_beetle*", "enemy_shield_beetle.png", "magenta", 384),
    ("v8_raw_npc_owl*", "npc_owl_sage.png", "green", 384),
]

for pattern, dst_name, key, sz in SPECS:
    matches = sorted(glob.glob(os.path.join(SRC_DIR, pattern)))
    if not matches:
        print(f"MISSING: {pattern}")
        continue
    src_path = matches[-1]
    raw = Image.open(src_path)
    clean = remove_chroma_bg(raw, key)
    final = crop_and_fit(clean, sz)
    dst_path = os.path.join(OUT_DIR, dst_name)
    final.save(dst_path, optimize=True)
    # Also save dark-bg preview for quick visual QA
    prev = Image.new("RGBA", (sz, sz), (8, 20, 34, 255))
    prev.alpha_composite(final)
    prev.convert("RGB").save(os.path.join(SRC_DIR, f"preview_{dst_name}"), quality=92)
    print(f"OK: {dst_path} ({final.size[0]}x{final.size[1]})")
