"""ヒーロー用の、背景が透明なペンタ（public/members/penta-hero.webp, 400x400）を作る。
ローカルで手動実行する（CI では動かさない）。社員カードの penta.webp は変えない。

使い方（app/website で）:
    python scripts/make_penta_hero.py ../../docs/design/characters/penta-sheet.png public/members/penta-hero.webp
    python scripts/make_penta_hero.py <シート> <出力> --erode 2 --preview preview.png

処理（crop_member_sheets.make と同じ切り出し範囲・同じ縮尺。拡大しない）:
  1. シートの「ノーマル」から本体を切り出し、400 角の窓に貼る
  2. crop_members.flatten_background が「外側の背景」と判定した画素を、#F9F8F7 にする代わりにアルファ 0 にする
     （判定には目印の色を使う。キャラクター内部の白は対象外）
  3. 縁を --erode 画素（既定 1）だけ内側に寄せ、アルファを弱くぼかす（0.6 画素）
  4. WebP（品質 85。80KB を超えたら品質を 5 ずつ下げる。70 未満になるなら失敗）で保存

確認（必須。目で見る）:
    --preview を付けると、#DCE5EE の上に置いた 2 倍の拡大画像を保存する。
    毛の縁に明るい縁取り（ハロ）が出ていないか見る。出たら --erode を 2, 3 と増やす。
    それでも目立つなら円をやめる（Hero.astro の .hero__disc を消す）。
新しいパッケージは不要（Pillow のみ）。
"""
import argparse
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageFilter

sys.path.insert(0, str(Path(__file__).parent))
import crop_member_sheets as cms  # noqa: E402
import crop_members as cm  # noqa: E402

SENTINEL = (255, 0, 255)  # 外側の画素の目印（絵に出てこない色）
DISC = (0xDC, 0xE5, 0xEE)  # --color-accent-soft（確認用の下地）
MAX_BYTES = 80 * 1024
BLUR = 0.6


def cut_out(sheet: Image.Image, erode: int):
    """cms.make と同じ手順で切り出し、(RGBA 400x400, 窓の一辺) を返す。"""
    ref = cms.paper_of(sheet)
    region = sheet.crop((0, 0, cms.SEARCH_W, cms.SEARCH_H))
    own = cms.body_mask(region, ref)
    region = sheet.crop((0, 0, cms.SEARCH_W, cms.SEARCH_H))
    ink = cm.ink_mask(region, ref, cms.THRESHOLD)
    x0, y0, x1, y1 = ImageChops.multiply(own.filter(ImageFilter.MinFilter(cms.GROW * 2 + 1)), ink).getbbox()
    win = round(cm.SIZE / cms.SCALE)
    wx0 = (x0 + x1) // 2 - win // 2
    wy1 = y1 + round(cm.FOOT_MARGIN / cms.SCALE)
    wy0 = wy1 - win
    canvas = Image.new("RGB", (win, win), ref)
    own_only = Image.composite(region, Image.new("RGB", region.size, ref), own)
    canvas.paste(own_only, (-wx0, -wy0))

    # flatten_background は外側を cm.BG に塗る。その色を目印に替えて呼び、外側の画素を求める
    saved = cm.BG
    cm.BG = SENTINEL
    try:
        marked = cm.flatten_background(canvas, ref, tol=10)
    finally:
        cm.BG = saved
    diff = ImageChops.difference(marked, Image.new("RGB", marked.size, SENTINEL))
    r, g, b = diff.split()
    outside = ImageChops.lighter(ImageChops.lighter(r, g), b).point(lambda v: 255 if v == 0 else 0)
    inside = ImageChops.invert(outside)  # 255 = キャラクター側

    # 色は、外側を従来どおり #F9F8F7 にしたもの（縁の画素が目印色に染まらない）
    rgb = Image.composite(Image.new("RGB", marked.size, cm.BG), marked, outside)
    rgb = rgb.resize((cm.SIZE, cm.SIZE), Image.LANCZOS)
    alpha = inside.resize((cm.SIZE, cm.SIZE), Image.LANCZOS).point(lambda v: 255 if v >= 128 else 0)
    if erode > 0:
        alpha = alpha.filter(ImageFilter.MinFilter(erode * 2 + 1))
    alpha = alpha.filter(ImageFilter.GaussianBlur(BLUR))
    out = rgb.convert("RGBA")
    out.putalpha(alpha)
    return out, win


def save_webp(img: Image.Image, path: Path) -> int:
    for quality in range(85, 65, -5):
        img.save(path, "WEBP", quality=quality, method=6)
        size = path.stat().st_size
        if size <= MAX_BYTES:
            print(f"品質 {quality}: {size // 1024}KB")
            return quality
    return 0


def main() -> int:
    ap = argparse.ArgumentParser(description="ヒーロー用の透過ペンタ penta-hero.webp を作る")
    ap.add_argument("sheet")
    ap.add_argument("out")
    ap.add_argument("--erode", type=int, default=1, help="縁を内側に寄せる画素数（既定 1）")
    ap.add_argument("--preview", help="#DCE5EE の上に 2 倍で置いた確認用 PNG の保存先")
    args = ap.parse_args()

    sheet = Image.open(args.sheet).convert("RGB")
    img, win = cut_out(sheet, args.erode)
    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    quality = save_webp(img, out)

    problems = []
    if not quality:
        problems.append("80KB 以下になりません（品質 70 でも超えます）")
    check = Image.open(out)
    if check.size != (cm.SIZE, cm.SIZE):
        problems.append(f"サイズが {check.size}")
    if check.mode != "RGBA":
        problems.append(f"アルファがありません（モード {check.mode}）")
    else:
        a = check.getchannel("A")
        corners = [a.getpixel(p) for p in [(0, 0), (399, 0), (0, 399), (399, 399)]]
        if any(c != 0 for c in corners):
            problems.append(f"四隅が透明ではありません {corners}")
        if a.getpixel((200, 230)) < 250:
            problems.append("中央付近（体）が透明です")
        hist = a.histogram()
        semi = sum(hist[1:255])
        print(f"半透明の画素: {semi} 、透明: {hist[0]} 、不透明: {hist[255]}")
        if a.crop((0, 0, 400, 6)).getextrema()[1] > 20:
            problems.append("上端が切れています")

    if args.preview:
        bg = Image.new("RGBA", check.size, DISC + (255,))
        bg.alpha_composite(check.convert("RGBA"))
        bg.resize((cm.SIZE * 2, cm.SIZE * 2), Image.NEAREST).convert("RGB").save(args.preview)
        print(f"確認用の画像: {args.preview}（毛の縁に明るい縁取りが出ていないか、目で見てください）")

    if problems:
        check.close()
        out.unlink(missing_ok=True)  # 失敗した画像を残さない（あとのテストが通ってしまうのを防ぐ）
        print("検証に失敗（出力ファイルを削除しました）:")
        for p in problems:
            print(" -", p)
        return 1
    print(f"OK: {out}（窓 {win}px → 400px。--preview で必ずハロを確認）")
    return 0


if __name__ == "__main__":
    sys.exit(main())
