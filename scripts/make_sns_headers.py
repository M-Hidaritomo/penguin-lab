"""X・note のヘッダー画像を作る。ローカルで手動実行する（CI では動かさない）。

使い方:
    python scripts/make_sns_headers.py <元画像のパス> <出力フォルダ>

出力: 2026-10-19-x-header.png（1500x500）、2026-10-19-note-header.png（1920x1006）
仕様: docs/design/sns/2026-10-19-profile-images.md の 3-2・3-3。文字なし、背景 #F9F8F7。
各キャラは crop_members.py の locate / make_card で「自分の成分だけ」を切り出し、
縮小（LANCZOS。拡大はしない）して、足元をそろえて並べる。
隣と重なる部分は暗い方（輪郭・色のある方）を残すので、背景色が隣を隠さない。
"""
import sys
from pathlib import Path

from PIL import Image, ImageChops

sys.path.insert(0, str(Path(__file__).parent))
import crop_members as cm  # noqa: E402

ORDER = ["konko", "poko", "hime", "kerota", "penta", "moko", "mike", "piyo", "holo", "kumaji"]
FOOT_IN_CARD = cm.SIZE - cm.FOOT_MARGIN  # make_card の足元の y

# (ファイル名, サイズ, 倍率, 足元y, 中心x, 個別のずらし {id: dx})
SPECS = [
    ("2026-10-19-x-header.png", (1500, 500), 0.5, 315, [145 + 140 * i for i in range(10)], {}),
    ("2026-10-19-note-header.png", (1920, 1006), 0.42, 570, [410 + 120 * i for i in range(10)], {}),
]


def compose(cards, size, scale, foot_y, centers, shifts):
    canvas = Image.new("RGB", size, cm.BG)
    boxes = {}
    for mid, cx in zip(ORDER, centers):
        cx += shifts.get(mid, 0)
        card = cards[mid]
        n = round(cm.SIZE * scale)
        small = card.resize((n, n), Image.LANCZOS)
        x = cx - n // 2
        y = foot_y - round(FOOT_IN_CARD * scale)
        region = canvas.crop((x, y, x + n, y + n))
        canvas.paste(ImageChops.darker(region, small), (x, y))
        boxes[mid] = (x, y, x + n, y + n)
    return canvas


def main() -> int:
    if len(sys.argv) != 3:
        print(__doc__)
        return 2
    sheet = Image.open(sys.argv[1]).convert("RGB")
    out_dir = Path(sys.argv[2])
    out_dir.mkdir(parents=True, exist_ok=True)
    ref = cm.paper_color(sheet)
    found = cm.locate(sheet, ref)
    cards = {mid: cm.make_card(sheet, ref, found[mid]) for mid in ORDER}
    for name, size, scale, foot_y, centers, shifts in SPECS:
        img = compose(cards, size, scale, foot_y, centers, shifts)
        img.save(out_dir / name, optimize=True)
        print(name, img.size, (out_dir / name).stat().st_size // 1024, "KB")
    return 0


if __name__ == "__main__":
    sys.exit(main())
