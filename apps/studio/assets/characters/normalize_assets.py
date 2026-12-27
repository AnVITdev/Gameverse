"""Chuan hoa anh nhan vat: tach nen trang phang -> trong suot,
cat sat nhan vat, dua ve khung SIZE x SIZE, chan sat day (pivot 0.5/0.98).

Dung: python normalize_assets.py [thu_muc_png]
Doc: docs/character-assets.md
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw

SIZE = 512
FOOT_GAP = 10  # px tu chan toi day khung


def remove_white(im: Image.Image) -> Image.Image:
    """Flood-fill nen trang tu 4 goc de khong khoet vung trang ben trong nhan vat."""
    mask = im.convert("L")  # nen trang = 255 o cac goc
    w, h = mask.size
    for corner in [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]:
        ImageDraw.floodfill(mask, corner, 0, thresh=28)
    alpha = mask.point(lambda p: 255 if p > 0 else 0)
    out = im.convert("RGBA")
    out.putalpha(alpha)
    return out


def normalize(src: Path, dst: Path) -> None:
    im = remove_white(Image.open(src))
    bbox = im.getbbox()
    if bbox:
        im = im.crop(bbox)
    scale = min(SIZE / im.width, (SIZE - FOOT_GAP) / im.height)
    nw, nh = max(1, round(im.width * scale)), max(1, round(im.height * scale))
    im = im.resize((nw, nh), Image.LANCZOS)
    canvas = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    canvas.alpha_composite(im, ((SIZE - nw) // 2, SIZE - FOOT_GAP - nh))
    canvas.save(dst)
    print(f"{src.name} -> {dst.name} ({nw}x{nh})")


def main() -> None:
    folder = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).parent / "png"
    out = folder.with_name("png-normalized")
    out.mkdir(exist_ok=True)
    for src in sorted(folder.glob("*-*.png")):
        normalize(src, out / src.name)


if __name__ == "__main__":
    main()
