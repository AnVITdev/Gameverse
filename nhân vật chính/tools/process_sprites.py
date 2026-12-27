"""Turn the raw white-background anime images into clean transparent game sprites.

Raw files in assets/characters/<stem>/raw:
  <stem>.jpg            -> pose "idle"
  <stem>__<pose>.jpg    -> pose run / attack / jump / hurt

For each file:
  1. Flood-fill the white background from the border -> transparent.
  2. Remove enclosed white holes listed in HOLES (white gaps between arm and body, ...).
  3. Feather the 1px anti-aliased fringe so no white halo stays on dark UI.
  4. Crop to the character, scale to fit, and paste onto a fixed 768x1024 canvas
     (feet aligned to the bottom) so every character and pose has the same size / pivot.

Outputs (each character gets its own folder):
  assets/characters/<stem>/<pose>.png           transparent sprites
  assets/characters/<stem>/raw/<file>.jpg       raw white-background images
  assets/characters/<stem>/character.json       metadata for one character
  assets/characters/spritesheet_<pose>.png      5x3 sheet per pose, 384x512 per cell
  assets/characters/manifest.json               metadata for the game
"""
from collections import deque
from pathlib import Path
import json
import math

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
CHAR_ROOT = ROOT / "assets" / "characters"

CANVAS_W, CANVAS_H = 768, 1024
PAD_TOP, PAD_BOTTOM = 12, 12
CELL_W, CELL_H = 384, 512
COLS = 5

# (key, label) in sheet order
POSES = [
    ("idle", "Đứng yên"),
    ("run", "Chạy"),
    ("attack", "Tấn công"),
    ("jump", "Nhảy"),
    ("hurt", "Trúng đòn"),
]

# slot -> (file stem, name, title, element, weapon, role)
CHARACTERS = [
    ("01_hoa_nhan", "Hỏa Nhẫn", "Hỏa Diệm Nhẫn Giả", "Hỏa", "Kunai", "main"),
    ("02_bang_kiem_si", "Băng Kiếm Sĩ", "Băng Sương Kiếm Sĩ", "Băng", "Katana băng", "main"),
    ("03_loi_thuong_si", "Lôi Thương Sĩ", "Lôi Đình Thương Sĩ", "Lôi", "Thương vàng", "main"),
    ("04_tho_quyen_su", "Thổ Quyền Sư", "Thổ Nham Quyền Sư", "Thổ", "Quyền thạch", "main"),
    ("05_phong_thich_khach", "Phong Ảnh Thích Khách", "Phong Ảnh Thích Khách", "Phong", "Song đao", "main"),
    ("06_hu_khong_phap_su", "Hư Không Pháp Sư", "Hư Không Ma Nữ", "Hư không", "Trượng cầu tím", "main"),
    ("07_quang_minh_cung_thu", "Quang Minh Cung Thủ", "Quang Minh Cung Thủ", "Quang", "Cung vàng", "main"),
    ("08_hac_am_tu_than", "Hắc Ám Tử Thần", "Hắc Ám Tử Thần", "Hắc ám", "Lưỡi hái", "main"),
    ("09_thanh_y_su", "Thánh Y Sư", "Thánh Y Sư", "Mộc", "Trượng lá", "main"),
    ("10_long_quyen_vo_si", "Long Quyền Võ Sĩ", "Long Quyền Võ Sĩ", "Hỏa / Long", "Long trảo quyền", "main"),
    ("11_thiet_giap_ve", "Thiết Giáp Vệ", "Hộ Vệ Khiên Thép", "Thép", "Khiên tháp và kiếm ngắn", "side"),
    ("12_thuy_vu_nu", "Thủy Vũ Nữ", "Vũ Nữ Sóng Xanh", "Thủy", "Song kiếm ngắn", "side"),
    ("13_muc_dong_phong", "Mục Đồng Phong", "Trinh Sát Gió", "Phong", "Ná cao su", "side"),
    ("14_hoa_dang_su", "Hỏa Đăng Sứ", "Người Giữ Lửa Đêm", "Hỏa", "Trượng đèn lồng lửa", "side"),
]

# Enclosed white background holes (between arm and body, between legs, ...) that the
# border flood fill cannot reach. Key = raw file stem (e.g. "03_loi_thuong_si__run").
# Each seed is an (x, y) pixel near the hole in the raw 832x1248 image; the script
# snaps it to the nearest white pixel of the hole. White highlights / capes / fur /
# blades / orbs must NOT be listed here.
HOLES = {
    "01_hoa_nhan": [(251, 472)],
    "02_bang_kiem_si": [(316, 468), (500, 468), (350, 500), (520, 480), (260, 690)],
    "03_loi_thuong_si": [(300, 800), (520, 550), (492, 290), (530, 640), (545, 950)],
    "03_loi_thuong_si__run": [(320, 450), (425, 765)],
    "03_loi_thuong_si__attack": [],
    "03_loi_thuong_si__jump": [(315, 480), (325, 735), (495, 290), (610, 430)],
    "03_loi_thuong_si__hurt": [(520, 470), (495, 290), (645, 405), (540, 640)],
    "04_tho_quyen_su__jump": [(410, 800)],
    "06_hu_khong_phap_su": [(270, 400)],
    "06_hu_khong_phap_su__run": [(560, 400), (520, 570), (490, 580)],
    "06_hu_khong_phap_su__attack": [(280, 330)],
    "06_hu_khong_phap_su__jump": [(200, 400), (600, 620), (540, 300), (150, 460)],
    "06_hu_khong_phap_su__hurt": [(270, 380), (600, 650)],
    "08_hac_am_tu_than__attack": [(650, 450)],
    "08_hac_am_tu_than__jump": [(220, 410), (210, 460)],
    "10_long_quyen_vo_si__jump": [(420, 770)],
    "13_muc_dong_phong": [(255, 821)],
    "13_muc_dong_phong__run": [(671, 559), (714, 471)],
    "13_muc_dong_phong__attack": [(659, 621), (552, 246), (602, 417), (609, 187), (489, 271), (643, 434)],
    "13_muc_dong_phong__jump": [(145, 656)],
    "13_muc_dong_phong__hurt": [(89, 267)],
    "14_hoa_dang_su": [(271, 617), (526, 495), (293, 1095)],
    "14_hoa_dang_su__run": [(546, 565)],
    "14_hoa_dang_su__hurt": [(282, 546), (609, 947)],
}


def remove_white_background(img: Image.Image, holes: list = (), tol: int = 30, sat_tol: int = 22) -> Image.Image:
    rgb = np.asarray(img.convert("RGB")).astype(np.int16)
    h, w, _ = rgb.shape
    mn = rgb.min(axis=2)
    sat = rgb.max(axis=2) - mn
    dist = 255 - mn  # 0 = pure white
    candidate = (dist <= tol) & (sat <= sat_tol)

    bg = np.zeros((h, w), dtype=bool)
    dq = deque()
    for x in range(w):
        for y in (0, h - 1):
            if candidate[y, x] and not bg[y, x]:
                bg[y, x] = True
                dq.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if candidate[y, x] and not bg[y, x]:
                bg[y, x] = True
                dq.append((y, x))

    hole_white = (dist <= 24) & (sat <= 14)
    for sx, sy in holes:
        # The seed only marks the area; snap it to the nearest white pixel of the hole.
        found = None
        for radius in range(0, 120):
            for dy in range(-radius, radius + 1):
                for dx in range(-radius, radius + 1):
                    if max(abs(dx), abs(dy)) != radius:
                        continue
                    nx, ny = sx + dx, sy + dy
                    if 0 <= ny < h and 0 <= nx < w and hole_white[ny, nx] and not bg[ny, nx]:
                        found = (ny, nx)
                        break
                if found:
                    break
            if found:
                break
        if found and not bg[found]:
            bg[found] = True
            dq.append(found)

    while dq:
        y, x = dq.popleft()
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= ny < h and 0 <= nx < w and not bg[ny, nx]:
                if candidate[ny, nx] or hole_white[ny, nx]:
                    bg[ny, nx] = True
                    dq.append((ny, nx))

    alpha = np.where(bg, 0, 255).astype(np.int16)

    # Drop small detached fragments (AI artifacts such as a stray boot).
    alpha = drop_detached_fragments(alpha)

    # Feather: pixels touching the removed background that are still light get
    # partial alpha, which removes the white halo around the outline.
    padded = np.pad(bg, 1, constant_values=True)
    touches_bg = (
        padded[:-2, 1:-1] | padded[2:, 1:-1] | padded[1:-1, :-2] | padded[1:-1, 2:]
    )
    fringe = (~bg) & touches_bg & (dist < 70) & (sat < 40)
    alpha[fringe] = np.clip(dist[fringe] * 255 // 70, 0, 255)

    out = np.dstack([rgb.astype(np.uint8), alpha.astype(np.uint8)])
    return Image.fromarray(out, "RGBA")


def drop_detached_fragments(alpha: np.ndarray, min_area: int = 1200, min_ratio: float = 0.05) -> np.ndarray:
    h, w = alpha.shape
    solid = alpha > 16
    seen = np.zeros_like(solid)
    comps = []  # (area, pixels)
    for y in range(h):
        for x in range(w):
            if solid[y, x] and not seen[y, x]:
                dq = deque([(y, x)])
                seen[y, x] = True
                pts = []
                while dq:
                    cy, cx = dq.popleft()
                    pts.append((cy, cx))
                    for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                        if 0 <= ny < h and 0 <= nx < w and solid[ny, nx] and not seen[ny, nx]:
                            seen[ny, nx] = True
                            dq.append((ny, nx))
                comps.append(pts)
    if len(comps) <= 1:
        return alpha
    largest = max(len(p) for p in comps)
    limit = max(min_area, int(largest * min_ratio))
    for pts in comps:
        if len(pts) < limit:
            ys = [p[0] for p in pts]
            xs = [p[1] for p in pts]
            # also blank the soft fringe right around the fragment
            y0, y1 = max(0, min(ys) - 2), min(h, max(ys) + 3)
            x0, x1 = max(0, min(xs) - 2), min(w, max(xs) + 3)
            alpha[y0:y1, x0:x1] = 0
    return alpha


def clean_and_place(sprite: Image.Image) -> Image.Image:
    a = np.asarray(sprite)[:, :, 3]
    ys, xs = np.where(a > 16)
    if len(xs) == 0:
        raise ValueError("empty sprite after background removal")
    left, right, top, bottom = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    sprite = sprite.crop((left, top, right, bottom))

    max_w = CANVAS_W - 16
    max_h = CANVAS_H - PAD_TOP - PAD_BOTTOM
    scale = min(max_w / sprite.width, max_h / sprite.height)
    new_size = (max(1, round(sprite.width * scale)), max(1, round(sprite.height * scale)))
    sprite = sprite.resize(new_size, Image.LANCZOS)

    canvas = Image.new("RGBA", (CANVAS_W, CANVAS_H), (0, 0, 0, 0))
    x = (CANVAS_W - sprite.width) // 2
    y = CANVAS_H - PAD_BOTTOM - sprite.height
    canvas.alpha_composite(sprite, (x, y))
    return canvas


def raw_path(stem: str, pose: str):
    name = stem if pose == "idle" else f"{stem}__{pose}"
    raw_dir = CHAR_ROOT / stem / "raw"
    return next((p for p in raw_dir.glob(name + ".*")
                 if p.suffix.lower() in (".png", ".jpg", ".jpeg")), None)


def main() -> None:
    rows = math.ceil(len(CHARACTERS) / COLS)
    sprites: dict[tuple[str, str], Image.Image] = {}
    manifest = []

    for index, (stem, name, title, element, weapon, role) in enumerate(CHARACTERS, start=1):
        folder = CHAR_ROOT / stem
        folder.mkdir(parents=True, exist_ok=True)
        poses, raw_files = {}, {}
        for pose, _label in POSES:
            src = raw_path(stem, pose)
            if src is None:
                print(f"[skip] {stem}__{pose}: no raw image")
                continue
            key = src.stem  # e.g. "03_loi_thuong_si__run" or "03_loi_thuong_si"
            raw = Image.open(src)
            sprite = clean_and_place(remove_white_background(raw, HOLES.get(key, ())))
            out_path = folder / f"{pose}.png"
            sprite.save(out_path, optimize=True)
            sprites[(stem, pose)] = sprite
            poses[pose] = f"assets/characters/{stem}/{pose}.png"
            raw_files[pose] = f"assets/characters/{stem}/raw/{src.name}"
            print(f"[ok] {out_path.relative_to(ROOT)}")

        entry = {
            "id": index,
            "key": stem.split("_", 1)[1],
            "name": name,
            "title": title,
            "element": element,
            "weapon": weapon,
            "role": role,
            "stem": stem,
            "folder": f"assets/characters/{stem}",
            "sheet": {"row": (index - 1) // COLS, "col": (index - 1) % COLS},
            "poses": poses,
            "raw": raw_files,
        }
        manifest.append(entry)
        single = {
            "id": index, "key": entry["key"], "name": name, "title": title,
            "element": element, "weapon": weapon, "role": role, "stem": stem,
            "sprite": {"width": CANVAS_W, "height": CANVAS_H},
            "poses": {k: f"{k}.png" for k in poses},
            "raw": {k: f"raw/{Path(v).name}" for k, v in raw_files.items()},
        }
        (folder / "character.json").write_text(
            json.dumps(single, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )

    # 5x3 sprite sheet per pose, every cell the same size (sprite scaled to fit the cell)
    sheets = {}
    for pose, label in POSES:
        sheet = Image.new("RGBA", (CELL_W * COLS, CELL_H * rows), (0, 0, 0, 0))
        count = 0
        for index, (stem, *_rest) in enumerate(CHARACTERS):
            if (stem, pose) not in sprites:
                continue
            row, col = divmod(index, COLS)
            cell = sprites[(stem, pose)].resize((CELL_W, CELL_H), Image.LANCZOS)
            sheet.alpha_composite(cell, (col * CELL_W, row * CELL_H))
            count += 1
        sheet_path = CHAR_ROOT / f"spritesheet_{pose}.png"
        sheet.save(sheet_path, optimize=True)
        sheets[pose] = {
            "label": label,
            "file": f"assets/characters/spritesheet_{pose}.png",
            "cellWidth": CELL_W,
            "cellHeight": CELL_H,
            "cols": COLS,
            "rows": rows,
            "filled": count,
        }
        print(f"[ok] {sheet_path.relative_to(ROOT)}  {count} cells")

    meta = {
        "sprite": {"width": CANVAS_W, "height": CANVAS_H},
        "poses": [{"key": k, "label": l} for k, l in POSES],
        "roles": {"main": "Nhân vật chính", "side": "Nhân vật phụ"},
        "sheets": sheets,
        "characters": manifest,
    }
    (ROOT / "assets" / "characters" / "manifest.json").write_text(
        json.dumps(meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    total = len(sprites)
    print(f"[ok] manifest with {len(manifest)} characters, {total} sprites")


if __name__ == "__main__":
    main()
