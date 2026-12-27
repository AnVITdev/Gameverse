"""Sinh texture thủ tục (sàn đá, cỏ, đường đua) cho các game."""
import os
import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "assets", "textures")
os.makedirs(OUT, exist_ok=True)


def stone_floor():
    size = 512
    rng = np.random.default_rng(3)
    img = np.zeros((size, size, 3), np.float32)
    cell = size // 4
    for ty in range(4):
        for tx in range(4):
            c = 0.16 + rng.normal(0, 0.022)
            col = np.array([c * 0.9, c * 0.96, c * 1.15], np.float32)
            img[ty * cell:(ty + 1) * cell, tx * cell:(tx + 1) * cell] = col
    img += rng.normal(0, 0.03, (size, size, 1)).astype(np.float32)
    # vân đá mờ
    n = rng.normal(0, 1, (size // 4, size // 4)).astype(np.float32)
    n = np.asarray(Image.fromarray(((n - n.min()) / (n.max() - n.min()) * 255).astype(np.uint8)).resize((size, size), Image.BICUBIC), np.float32) / 255.0
    img += (n[..., None] - 0.5) * 0.07
    for i in range(4):
        img[i * cell:i * cell + 5, :, :] *= 0.32
        img[:, i * cell:i * cell + 5, :] *= 0.32
    for ty in range(4):
        for tx in range(4):
            y0, x0 = ty * cell, tx * cell
            img[y0 + 5:y0 + 8, x0 + 5:x0 + cell - 3] += 0.055
            img[y0 + 5:y0 + cell - 3, x0 + 5:x0 + 8] += 0.04
            img[y0 + cell - 6:y0 + cell - 3, x0 + 5:x0 + cell - 3] -= 0.04
    # đốm rêu phát sáng nhẹ
    noise = rng.random((size // 8, size // 8))
    noise = np.asarray(Image.fromarray((noise * 255).astype(np.uint8)).resize((size, size), Image.BICUBIC), np.float32) / 255.0
    moss = np.clip((noise - 0.78) * 6.0, 0, 1)
    img[..., 0] += moss * 0.02
    img[..., 1] += moss * 0.10
    img[..., 2] += moss * 0.10
    im = Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.35))
    im.save(os.path.join(OUT, "stone_floor.png"))


def grass():
    size = 512
    rng = np.random.default_rng(11)
    base = np.zeros((size, size, 3), np.float32)
    base[..., 0] = 0.16
    base[..., 1] = 0.34
    base[..., 2] = 0.16
    n1 = rng.normal(0, 0.05, (size, size, 1)).astype(np.float32)
    n2 = rng.random((size // 16, size // 16)).astype(np.float32)
    n2 = np.asarray(Image.fromarray((n2 * 255).astype(np.uint8)).resize((size, size), Image.BICUBIC), np.float32) / 255.0
    img = base + n1 + (n2[..., None] - 0.5) * np.array([0.08, 0.14, 0.04], np.float32)
    im = Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8))
    im.save(os.path.join(OUT, "grass.png"))


if __name__ == "__main__":
    stone_floor()
    grass()
    print("TEXTURES_DONE")
