"""OGP 画像（public/ogp-v2.png, 1200x630）を作る。ローカルで手動実行する（CI では動かさない）。

使い方（app/website で）:
    python scripts/make_ogp.py ../../docs/design/characters/penta-sheet.png public/ogp-v2.png

構図は docs/design/website-design.md 12-7。左に文字、右にペンタ（400x400 のまま、拡大しない）。
文言: 社名 / 見出し2行「AIの社員と、」「会社をつくっています」 / 3行目「AIの社員N名と代表の、小さな会社」。
N は crop_member_sheets.IDS の人数から作る（手で書き換えない）。
ペンタは crop_member_sheets.py と同じ処理（キャラクターシートの「ノーマル」）で切り出した 400 角のカードをそのまま使う。
HTML を一時フォルダに作り、ヘッドレスの Chrome / Edge でスクリーンショットを撮る。
画像は data: URI で HTML に埋め込み、読み込みを待ってから撮る（ペンタが消える事故の対策）。
新しいパッケージは不要（Pillow と、入っているブラウザだけ）。

撮ったあと、ペンタが確実に入っているかをスクリプトの中で検査し、満たさなければ失敗（終了コード 1）で終わる:
  1. 右半分（x 600〜1200）で、背景 #F9F8F7 と違う画素が 10% 以上
  2. 右半分に、ペンタの体の色（#5E6B7C 付近、各チャンネル ±24）の画素が 5,000 以上
  3. 外接矩形（背景と違う画素の範囲）が、ペンタの置き場所の目安に入っている（表示もする）
検査に通っても、出力した PNG は必ず目で見て確認してからコミットすること。
"""
import base64
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
import crop_member_sheets as cms  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
FONTS = ROOT / "node_modules/@fontsource/zen-maru-gothic/files"
BROWSERS = [
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
]
W, H = 1200, 630
MAX_BYTES = 300 * 1024
BG = (0xF9, 0xF8, 0xF7)
PENTA_BOTTOM = 81  # ペンタの置き場所（画像の下端から 81px 上。12-7 の 56px から約 25px 上げた＝足元の影が収まる）
PENTA_FOOT_MARGIN = 31  # 400px のペンタ画像の、足先より下の余白（実測）
BOTTOM_EXPECT = H - PENTA_BOTTOM - PENTA_FOOT_MARGIN  # 外接矩形の下端の目安（518）
PENTA_BODY =(0x5E, 0x6B, 0x7C)

HTML = """<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:Z;font-weight:700;src:url('%(f)s/zen-maru-gothic-japanese-700-normal.woff2')}
@font-face{font-family:ZL;font-weight:700;src:url('%(f)s/zen-maru-gothic-latin-700-normal.woff2')}
html,body{margin:0;width:1200px;height:630px;background:#f9f8f7;color:#4a3728;font-family:ZL,Z,sans-serif;font-weight:700;overflow:hidden}
.t0{position:absolute;left:80px;top:96px;font-size:44px;line-height:56px;letter-spacing:.02em}
.rule{position:absolute;left:80px;top:164px;width:120px;height:4px;background:#3f5a78;border-radius:2px}
.t1{position:absolute;left:80px;top:196px;font-size:56px;line-height:76px;letter-spacing:.02em}
.t3{position:absolute;left:80px;top:380px;font-size:32px;line-height:44px;color:#6e5a4c}
.paws{position:absolute;left:84px;top:500px;display:flex;gap:34px;color:#c9b8a0}
img{position:absolute;right:80px;bottom:%(bottom)dpx;width:400px;height:400px}
</style>
<div class="t0">ぺんぎんラボ</div><div class="rule"></div>
<div class="t1">AIの社員と、<br>会社をつくっています</div>
<div class="t3">%(t3)s</div>
<div class="paws">%(paws)s</div>
<img src="%(img)s">
"""
PAW = ('<svg width="30" height="30" viewBox="0 0 24 24"><g fill="currentColor"><ellipse cx="12" cy="16" rx="5.5" ry="4.5"/>'
       '<circle cx="4.5" cy="10.5" r="2.4"/><circle cx="9" cy="5.5" r="2.4"/><circle cx="15" cy="5.5" r="2.4"/>'
       '<circle cx="19.5" cy="10.5" r="2.4"/></g></svg>')


def differs(px, ref, tol):
    return any(abs(px[i] - ref[i]) > tol for i in range(3))


def verify(img: Image.Image) -> list:
    """ペンタが確実に入っているかの検査。問題の文字列のリストを返す（空なら合格）。"""
    img = img.convert("RGB")
    problems = []
    right = img.crop((600, 0, W, H))
    raw = right.tobytes()  # getdata() は新しい Pillow で非推奨なので使わない
    pixels = [(raw[i], raw[i + 1], raw[i + 2]) for i in range(0, len(raw), 3)]
    rw = W - 600
    total = len(pixels)
    non_bg = sum(1 for p in pixels if differs(p, BG, 12))
    ratio = non_bg / total
    print(f"右半分の背景と違う画素: {non_bg} / {total} ({ratio:.1%})")
    if ratio < 0.10:
        problems.append("ペンタがありません（右半分の非背景画素が 10% 未満）")
    # 手描きの体色は #5E6B7C より明るくばらつくので、色の一致ではなく「暗い画素（毛の部分）」で数える
    # 見出しの右端（約 651）と混ざらないよう、暗い画素も外接矩形も x 680 以降で数える
    body = sum(1 for i, p in enumerate(pixels) if 600 + i % rw >= 680 and max(p) < 160)
    print(f"x 680 以降の暗い画素（ペンタの毛）: {body}")
    if body < 5000:
        problems.append("ペンタの暗い画素（毛）が 5,000 未満です")
    # 外接矩形（背景と違う画素の範囲）
    xs, ys = [], []
    for i, p in enumerate(pixels):
        x = 600 + i % rw
        if x >= 680 and differs(p, BG, 12):
            xs.append(x)
            ys.append(i // rw)
    if not xs:
        problems.append("x 680 以降に何も描かれていません（ペンタがありません）")
    else:
        box = (min(xs), min(ys), max(xs), max(ys))
        print(f"ペンタの外接矩形 (左,上,右,下): {box}  ← 目安: 左 700 前後、下 {BOTTOM_EXPECT} 前後")
        # 目安から大きく外れたら失敗（置き場所が違う／切れている）
        if not (680 <= box[0] <= 800):
            problems.append(f"外接矩形の左端 x={box[0]} が目安（700 前後）から外れています")
        if not (BOTTOM_EXPECT - 30 <= box[3] <= BOTTOM_EXPECT + 30):
            problems.append(f"外接矩形の下端 y={box[3]} が目安（{BOTTOM_EXPECT} 前後）から外れています")
    return problems


def main() -> int:
    if len(sys.argv) != 3:
        print(__doc__)
        return 2
    sheet = Image.open(sys.argv[1]).convert("RGB")
    penta, _ = cms.make(sheet)
    browser = next((b for b in BROWSERS if Path(b).exists()), None)
    if not browser:
        print("Chrome / Edge が見つかりません")
        return 1
    count = len(cms.IDS)
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        png = tmp / "penta.png"
        penta.save(png)
        data_uri = "data:image/png;base64," + base64.b64encode(png.read_bytes()).decode("ascii")
        html = HTML % {
            "f": FONTS.as_uri(),
            "img": data_uri,
            "paws": PAW * 3,
            "bottom": PENTA_BOTTOM,
            "t3": f"AIの社員{count}名と代表の、小さな会社",
        }
        (tmp / "ogp.html").write_text(html, encoding="utf-8")
        out = Path(sys.argv[2]).resolve()
        # 一時フォルダに撮って検査し、合格したときだけ出力先へ移す（古い画像を検査して OK になる事故を防ぐ）
        shot = tmp / "shot.png"
        subprocess.run([browser, "--headless", "--disable-gpu", "--hide-scrollbars",
                        "--virtual-time-budget=3000",
                        f"--window-size={W},{H}", f"--screenshot={shot}", (tmp / "ogp.html").as_uri()],
                       check=True, capture_output=True)
        if not shot.exists():
            print("スクリーンショットが撮れませんでした")
            return 1
        img = Image.open(shot)
        img.load()
        size = shot.stat().st_size
        print(f"ペンタ {penta.size} ogp {img.size} {size // 1024}KB")
        problems = []
        if img.size != (W, H):
            problems.append(f"サイズが {img.size} です（{W}x{H} が必要）")
        if size > MAX_BYTES:
            problems.append(f"{size // 1024}KB で 300KB を超えています")
        problems += verify(img)
        if problems:
            print("検証に失敗（出力先のファイルは変更していません）:")
            for p in problems:
                print(" -", p)
            return 1
        out.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(shot, out)
    print(f"OK: {out}（画像を目で見て確認してからコミットしてください）")
    return 0


if __name__ == "__main__":
    sys.exit(main())
