"""HP の画像をまとめて作る。ローカルで手動実行する（CI では動かさない）。

使い方（app/website で）:
    python scripts/make_images.py                 # 全部作る
    python scripts/make_images.py --selftest      # 切り抜きの自己チェックだけ

入力（既定はリポジトリの決まった場所。--docs / --tools で変えられる）:
    ../../docs/design/characters/<id>-pixel-sheet.jpg  研究員のドット絵のシート（2026-12-14）。左上の①正面を使う
    ../../docs/design/logo/v7/pixels.txt            ロゴのドット絵（16x16。ファビコン・アイコンの元）
    ../dev-dashboard/tools/make-images.py           背景を透明にする処理（to_transparent）
出力:
    public/members/<id>.webp   300x380、背景透明、全員同じ背の高さ（docs/design/website-2026-12.md 5章）
    public/favicon.ico・favicon-32.png・apple-touch-icon.png（同 5-2。ドット絵を整数倍で並べる）
    public/ogp.png             1200x630（同 6章。ヘッドレスの Chrome / Edge で撮る）
    <docs>/design/sns/icon-logo-pixel-400.png  X・note のアイコン（HP には入れない）
研究員の絵は縮小だけで、元より大きくはしない。ドット絵は 1 ドットを整数 px にして、にじませない。
"""
import argparse
import importlib.util
import subprocess
import sys
import tempfile
from collections import deque
from pathlib import Path

from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
IDS = "penta konko poko hime koko moko mike piyo holo kumaji".split()  # src/data/members.ts と同じ順
BODY, CW, CH = 360, 300, 380
HOLE_TOL, HOLE_MIN = 6, 150  # 大きくすると白い服の影に穴があく（5章）
INK, WHITE, FLOOR = (0x1E, 0x26, 0x40), (255, 255, 255), (0xF1, 0xE6, 0xD3)  # ロゴの紺・白、HP の床の色（--floor）
OGP_W, OGP_H, OGP_MAX = 1200, 630, 300 * 1024
BROWSERS = [
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
]


def load_tools(path: Path):
    spec = importlib.util.spec_from_file_location("make_images_tools", path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def remove_holes(img: Image.Image, bg) -> None:
    """縁から届かない、絵に囲まれた背景色のかたまり（脚のあいだなど）を透明にする。"""
    w, h = img.size
    px = img.load()
    seen = bytearray(w * h)

    def near(c):
        return c[3] and max(abs(c[0] - bg[0]), abs(c[1] - bg[1]), abs(c[2] - bg[2])) <= HOLE_TOL

    for y in range(h):
        for x in range(w):
            if seen[y * w + x] or not near(px[x, y]):
                continue
            comp, q = [], deque([(x, y)])
            seen[y * w + x] = 1
            while q:
                cx, cy = q.popleft()
                comp.append((cx, cy))
                for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                    if 0 <= nx < w and 0 <= ny < h and not seen[ny * w + nx] and near(px[nx, ny]):
                        seen[ny * w + nx] = 1
                        q.append((nx, ny))
            if len(comp) >= HOLE_MIN:
                for p in comp:
                    px[p] = (0, 0, 0, 0)


def cut_member(sheet: Image.Image, tools) -> Image.Image:
    """シートの①正面を切り抜き、300x380 の透明な枠の下中央に、高さ 360 でそろえて置く。"""
    rgb = sheet.convert("RGB")
    w, h = rgb.size
    bg = tools.background_color(rgb)
    # ①だけ先に切ると、コマの縁に触れている子で背景色が取れないため、シート全体を透明にしてから切る
    full = tools.to_transparent(rgb).convert("RGBA")
    a = full.getchannel("A").load()
    # 1段目と2段目のすき間＝不透明な点がいちばん少ない行（完全に透明な行が無い子もいる）
    bottom = min(range(h // 4, h // 2), key=lambda y: sum(a[x, y] > 8 for x in range(w // 4)))
    t = full.crop((0, 0, w // 4, bottom))
    remove_holes(t, bg)
    alpha = t.getchannel("A").filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.6))
    t.putalpha(alpha)
    t = t.crop(alpha.point(lambda v: 255 if v > 8 else 0).getbbox())
    s = min(BODY / t.height, CW / t.width)
    t = t.resize((round(t.width * s), round(t.height * s)), Image.LANCZOS)
    canvas = Image.new("RGBA", (CW, CH), (0, 0, 0, 0))
    canvas.alpha_composite(t, ((CW - t.width) // 2, CH - t.height))
    return canvas


def make_members(chars: Path, out: Path, tools) -> list[Image.Image]:
    out.mkdir(parents=True, exist_ok=True)
    tiles = []
    for i in IDS:
        tile = cut_member(Image.open(chars / f"{i}-pixel-sheet.jpg"), tools)
        tile.save(out / f"{i}.webp", "WEBP", quality=88)
        print(f"  members/{i}.webp {(out / f'{i}.webp').stat().st_size // 1024}KB")
        tiles.append(tile)
    return tiles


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


OGP_HTML = """<!doctype html><meta charset="utf-8">
<link rel="stylesheet" href="%(css)s">
<style>
html,body{margin:0;width:1200px;height:630px;overflow:hidden;background:#FBF8F2;color:#2E2A33;
  font-family:'Zen Maru Gothic',sans-serif;font-weight:700;text-align:center}
.floor{position:absolute;left:0;right:0;bottom:0;height:189px;background:#F1E6D3}
h1{position:absolute;left:0;right:0;top:72px;margin:0;font-size:80px;line-height:1.2}
p{position:absolute;left:0;right:0;top:190px;margin:0;font-size:40px;line-height:1.3}
ul{position:absolute;left:24px;right:24px;bottom:40px;display:flex;margin:0;padding:0;list-style:none}
li{flex:1 1 0;margin:0 -14px}
img{display:block;width:100%%}
</style>
<div class="floor"></div>
<h1>ぺんぎんラボ</h1>
<p>つくりたいものを、つくって出す。</p>
<ul>%(imgs)s</ul>
"""


def make_ogp(tiles: list[Image.Image], out: Path) -> None:
    browser = next((b for b in BROWSERS if Path(b).exists()), None)
    if not browser:
        raise SystemExit("Chrome / Edge が見つかりません（OGP だけ作れません）")
    css = (ROOT / "node_modules/@fontsource/zen-maru-gothic/700.css").as_uri()
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        for i, t in zip(IDS, tiles):
            t.save(tmp / f"{i}.png")
        imgs = "".join(f'<li><img src="{i}.png" alt=""></li>' for i in IDS)
        (tmp / "ogp.html").write_text(OGP_HTML % {"css": css, "imgs": imgs}, encoding="utf-8")
        shot = tmp / "shot.png"
        subprocess.run([browser, "--headless", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files",
                        f"--window-size={OGP_W},{OGP_H}", f"--screenshot={shot}", (tmp / "ogp.html").as_uri()],
                       check=True, capture_output=True)
        img = Image.open(shot).convert("RGB")
        img.quantize(colors=256, method=Image.Quantize.MEDIANCUT).save(out, optimize=True)
    size = out.stat().st_size
    assert Image.open(out).size == (OGP_W, OGP_H) and size <= OGP_MAX, (Image.open(out).size, size)
    print(f"  ogp.png {size // 1024}KB")


def selftest(tools) -> None:
    """白い服の子（背景に近い色）に穴をあけず、脚のあいだの背景は消えることを確かめる。"""
    W, H = 400, 400
    sheet = Image.new("RGB", (W, H), (221, 221, 221))
    px = sheet.load()
    for y in range(10, 90):  # ①のコマ：濃い輪郭の中に、白い服と、脚のあいだの背景
        for x in range(20, 80):
            edge = x in (20, 79) or y in (10, 89) or (x in (45, 55) and y > 60)
            px[x, y] = (40, 40, 60) if edge else (221, 221, 221) if 46 <= x <= 54 and y > 60 else (250, 250, 250)
    tile = cut_member(sheet, tools)
    assert tile.size == (CW, CH)
    a = tile.getchannel("A")
    assert a.getpixel((CW // 2, CH - 20)) == 0, "脚のあいだが消えていない"
    assert a.getpixel((CW // 2, CH - BODY // 2)) == 255, "白い服に穴があいた"
    print("selftest OK")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--docs", type=Path, default=ROOT / "../../docs")
    ap.add_argument("--tools", type=Path, default=ROOT / "../dev-dashboard/tools/make-images.py")
    ap.add_argument("--selftest", action="store_true")
    args = ap.parse_args()
    tools = load_tools(args.tools)
    selftest(tools)
    if args.selftest:
        return 0
    public = ROOT / "public"
    tiles = make_members(args.docs / "design/characters", public / "members", tools)
    make_icons(args.docs / "design/logo/v7/pixels.txt", public, args.docs / "design/sns/icon-logo-pixel-400.png")
    make_ogp(tiles, public / "ogp.png")
    return 0


if __name__ == "__main__":
    sys.exit(main())
