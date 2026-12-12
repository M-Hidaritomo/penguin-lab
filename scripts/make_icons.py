"""favicon 一式（public/ 直下）を作る。ローカルで手動実行する（CI では動かさない）。

使い方:
    python scripts/make_icons.py                  # 今の足あとの絵から作る
    python scripts/make_icons.py <正方形の画像>    # 別の絵（512px 以上の正方形の PNG など）から作る

作るもの:
    public/favicon.ico          16 / 32 / 48px
    public/apple-touch-icon.png 180px（角丸なし。iOS が角を丸める）
    public/icon-192.png         192px（site.webmanifest 用）
    public/icon-512.png         512px（同上）

アイコンの絵を差し替えるときは次の2か所だけ:
    1. public/favicon.svg（ブラウザのタブ用。SVG）
    2. このスクリプトに新しい絵の PNG を渡して実行（上の4つが作り直される）
HTML 側（src/layouts/BaseLayout.astro）は触らなくてよい。
絵を渡さないときは、favicon.svg と同じ足あとを Pillow で描く（座標は favicon.svg と同じ 24 マス）。
新しいパッケージは不要（Pillow のみ）。
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"

BG = (249, 248, 247)  # --color-bg
INK = (63, 90, 120)  # --color-accent
SS = 4  # 描画は4倍で行い、縮小してなめらかにする


def draw_paw(size: int, rounded: bool, inset: float) -> Image.Image:
    """足あとを描く。rounded=True は favicon.svg と同じ角丸の地、False は全面べた塗り。
    inset は絵を地の中でどれだけ小さくするか（0.0=favicon.svg と同じ大きさ）。"""
    s = size * SS
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if rounded:
        d.rounded_rectangle((0, 0, s - 1, s - 1), radius=s * 6 / 24, fill=BG)
    else:
        d.rectangle((0, 0, s, s), fill=BG)
    k = s / 24 * (1 - inset)  # 24 マス → 画素
    off = s * inset / 2

    def e(cx, cy, rx, ry):
        d.ellipse((off + (cx - rx) * k, off + (cy - ry) * k, off + (cx + rx) * k, off + (cy + ry) * k), fill=INK)

    e(12, 16, 5.5, 4.5)
    for cx, cy in ((4.5, 10.5), (9, 5.5), (15, 5.5), (19.5, 10.5)):
        e(cx, cy, 2.4, 2.4)
    return img.resize((size, size), Image.LANCZOS)


def from_source(path: str, size: int) -> Image.Image:
    img = Image.open(path).convert("RGBA")
    if img.width != img.height:
        raise SystemExit("正方形の画像を渡してください")
    return img.resize((size, size), Image.LANCZOS)


def main() -> int:
    if len(sys.argv) > 2:
        print(__doc__)
        return 2
    src = sys.argv[1] if len(sys.argv) == 2 else None

    def make(size: int, rounded: bool, inset: float) -> Image.Image:
        return from_source(src, size) if src else draw_paw(size, rounded, inset)

    # 丸角の地は ico だけ。ホーム画面用は全面べた塗りで、絵を少し小さくして角の余白を取る
    make(48, True, 0.0).save(PUBLIC / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
    for name, size in (("apple-touch-icon.png", 180), ("icon-192.png", 192), ("icon-512.png", 512)):
        make(size, False, 0.3).convert("RGB").save(PUBLIC / name, optimize=True)
    for name in ("favicon.ico", "apple-touch-icon.png", "icon-192.png", "icon-512.png"):
        print(name, (PUBLIC / name).stat().st_size, "bytes")
    print("OK")
    return 0


if __name__ == "__main__":
    sys.exit(main())
