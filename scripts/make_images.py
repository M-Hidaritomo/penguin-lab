"""HP の画像をまとめて作る。ローカルで手動実行する（CI では動かさない）。

使い方（app/website で）:
    python scripts/make_images.py                 # 全部作る

入力（既定はリポジトリの決まった場所。--docs で変えられる）:
    ../../docs/design/logo/v7/pixels.txt            ロゴのドット絵（16x16。ファビコン・アイコン・OGP の元）
出力:
    public/favicon.ico・favicon-32.png・apple-touch-icon.png（同 5-2。ドット絵を整数倍で並べる）
    public/ogp.png             1200x630。キャラなし：ロゴのドット絵と文字だけ（2026-12-14。ヘッドレスの Chrome / Edge で撮る）
    <docs>/design/sns/icon-logo-pixel-400.png  X・note のアイコン（HP には入れない）
ドット絵は 1 ドットを整数 px にして、にじませない。HP にキャラは出さない（2026-12-14 オーナー）。
"""
import argparse
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
INK, WHITE, FLOOR = (0x1E, 0x26, 0x40), (255, 255, 255), (0xF1, 0xE6, 0xD3)  # ロゴの紺・白、HP の床の色（--floor）
OGP_W, OGP_H, OGP_MAX = 1200, 630, 300 * 1024
BROWSERS = [
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
]


def load_pixels(path: Path) -> list[str]:
    rows = path.read_text(encoding="utf-8").split()
    assert len(rows) == 16 and all(len(r) == 16 and set(r) <= set("#o.") for r in rows), path
    return rows


def draw_pixels(rows: list[str], side: int, cell: int) -> Image.Image:
    """16x16 のドット絵を、1 ドット cell px で side 角の中央に置く。背景は床の色（暗いタブでも形が消えない）"""
    img = Image.new("RGB", (side, side), FLOOR)
    off = (side - 16 * cell) // 2
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch != ".":
                img.paste(INK if ch == "#" else WHITE, (off + x * cell, off + y * cell, off + (x + 1) * cell, off + (y + 1) * cell))
    return img


def make_icons(pixels_path: Path, public: Path, sns_out: Path) -> None:
    rows = load_pixels(pixels_path)
    draw_pixels(rows, 180, 10).save(public / "apple-touch-icon.png")
    draw_pixels(rows, 32, 2).save(public / "favicon-32.png")
    # 16・32・48 はそれぞれ描いて入れる（Pillow に縮めさせるとドットがにじむ）
    ico = [draw_pixels(rows, 16 * k, k) for k in (1, 2, 3)]
    ico[2].save(public / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)], append_images=ico[:2])
    with Image.open(public / "favicon.ico") as f:
        f.size = (16, 16)
        assert list(f.convert("RGB").getdata()) == list(ico[0].getdata()), "ICO の 16px がにじんだ"
    sns_out.parent.mkdir(parents=True, exist_ok=True)
    draw_pixels(rows, 400, 18).save(sns_out)
    print(f"  icons OK（X・note 用 {sns_out}）")


OGP_LOGO_CELL = 16  # ロゴ 16x16 を 1 ドット 16px（256px 角）で並べる
OGP_HTML = """<!doctype html><meta charset="utf-8">
<link rel="stylesheet" href="%(css)s">
<style>
html,body{margin:0;width:1200px;height:630px;overflow:hidden;background:#DFE8F5;color:#2B3557;
  font-family:'DotGothic16',monospace;text-align:center}
img{position:absolute;left:472px;top:64px;width:256px;height:256px;image-rendering:pixelated}
h1{position:absolute;left:0;right:0;top:340px;margin:0;font-size:96px;font-weight:400;line-height:1.2}
p{position:absolute;left:0;right:0;top:472px;margin:0;font-size:44px;line-height:1.3}
.steps{position:absolute;left:0;right:0;bottom:0;height:32px;background:
  linear-gradient(90deg,#2B3557 50%%,transparent 50%%) 0 0/64px 16px repeat-x,
  linear-gradient(90deg,transparent 50%%,#2B3557 50%%) 0 16px/64px 16px repeat-x}
</style>
<img src="logo.png" alt="">
<h1>ぺんぎんラボ</h1>
<p>つくりたいものを、つくって出す。</p>
<div class="steps"></div>
"""


def make_ogp(rows: list[str], out: Path) -> None:
    browser = next((b for b in BROWSERS if Path(b).exists()), None)
    if not browser:
        raise SystemExit("Chrome / Edge が見つかりません（OGP だけ作れません）")
    css = (ROOT / "node_modules/@fontsource/dotgothic16/400.css").as_uri()
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        logo = draw_pixels(rows, 16 * OGP_LOGO_CELL, OGP_LOGO_CELL)
        bg = logo.getpixel((0, 0))  # draw_pixels の背景（床の色）を透明にして空色に乗せる
        logo = logo.convert("RGBA")
        logo.putdata([(0, 0, 0, 0) if p[:3] == bg else p for p in logo.getdata()])
        logo.save(tmp / "logo.png")
        (tmp / "ogp.html").write_text(OGP_HTML % {"css": css}, encoding="utf-8")
        shot = tmp / "shot.png"
        subprocess.run([browser, "--headless", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files",
                        f"--window-size={OGP_W},{OGP_H}", f"--screenshot={shot}", (tmp / "ogp.html").as_uri()],
                       check=True, capture_output=True)
        img = Image.open(shot).convert("RGB")
        img.quantize(colors=256, method=Image.Quantize.MEDIANCUT).save(out, optimize=True)
    size = out.stat().st_size
    assert Image.open(out).size == (OGP_W, OGP_H) and size <= OGP_MAX, (Image.open(out).size, size)
    print(f"  ogp.png {size // 1024}KB")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--docs", type=Path, default=ROOT / "../../docs")
    args = ap.parse_args()
    public = ROOT / "public"
    pixels = args.docs / "design/logo/v7/pixels.txt"
    make_icons(pixels, public, args.docs / "design/sns/icon-logo-pixel-400.png")
    make_ogp(load_pixels(pixels), public / "ogp.png")
    return 0


if __name__ == "__main__":
    sys.exit(main())
