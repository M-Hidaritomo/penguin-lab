"""SNS 投稿画像（note 見出し・X 画像）を作る。ローカルで手動実行する（CI では動かさない）。

使い方:
    python scripts/make_post_images.py <出力フォルダ> [画像名...]
    例) python scripts/make_post_images.py ../../docs/design/sns x-mike note-header

画像名を省くと全部作る。名前は下の IMAGES のキー。
方向性: docs/design/sns/2026-10-19-post-images.md
HTML を一時フォルダに作り、ヘッドレスの Chrome / Edge でスクリーンショット（make_ogp.py と同じ方式）。
イラストは public/members/*.webp を拡大せずに使う。新しいパッケージは不要。
"""
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
from make_ogp import BROWSERS, FONTS  # noqa: E402
import crop_member_sheets as cms  # noqa: E402

MEMBERS = (Path(__file__).resolve().parent.parent / "public/members").as_uri()
OLD_SHEETS = Path(__file__).resolve().parents[3] / "docs/design/characters/old"
FONT_CSS = (FONTS.parent / "700.css").as_uri()
TMP_DIR = None  # main() が実行時に一時フォルダを入れる（旧シートの切り出しキャッシュ用）
_OLD_CACHE = {}

# 毎週ここだけ書き換える文言
X_HP_CHIP = "今日、noteで公開予定"  # note が遅れる日は「近日、noteで公開」

BASE = """<!doctype html><meta charset="utf-8"><style>
@import url('%s');
*{box-sizing:border-box}
html,body{margin:0;width:%dpx;height:%dpx;background:#F9F8F7;color:#4A3728;
 font-family:'Zen Maru Gothic',sans-serif;font-weight:700;letter-spacing:.02em;overflow:hidden}
.abs{position:absolute}
.sub{color:#6E5A4C}.ac{color:#3F5A78}
.card{background:#fff;border-radius:24px;border:1.5px solid #DDD3C4;box-shadow:0 2px 8px rgba(74,55,40,.08)}
.chip{display:inline-flex;align-items:center;height:56px;padding:0 24px;border-radius:999px;background:#DCE5EE;white-space:nowrap}
.code{font-family:monospace;font-weight:700;letter-spacing:0}
.row{display:flex;align-items:center;height:90px}
.row .mk{width:44px}.row .desc{margin-left:auto}
.old{text-decoration:line-through;text-decoration-thickness:3px}
img.m{display:block}
</style>"""
PAW = ('<svg width="%d" height="%d" viewBox="0 0 24 24" style="color:#DDD3C4"><g fill="currentColor">'
       '<ellipse cx="12" cy="16" rx="5.5" ry="4.5"/><circle cx="4.5" cy="10.5" r="2.4"/><circle cx="9" cy="5.5" r="2.4"/>'
       '<circle cx="15" cy="5.5" r="2.4"/><circle cx="19.5" cy="10.5" r="2.4"/></g></svg>')


def paws(n=3, size=36, gap=28):
    return f'<div style="display:flex;gap:{gap}px">{PAW % (size, size) * n}</div>'


def code_card(style, fs=48, mk=30, desc=30, pad="10px 40px"):
    """dist/（原因・取り消し線）と /dist/（修正）の2行。"""
    def row(mark, code, text):
        return (f'<div class="row"><span class="mk sub" style="font-size:{mk}px">{mark}</span>{code}'
                f'<span class="desc sub" style="font-size:{desc}px">{text}</span></div>')
    old = f'<span class="code old sub" style="font-size:{fs}px">dist/</span>'
    new = f'<span class="code" style="font-size:{fs}px"><span class="ac">/</span>dist/</span>'
    return (f'<div class="card abs" style="{style};padding:{pad}">'
            f'{row("×", old, "どこの dist も対象")}{row("○", new, "直下の dist だけ")}</div>')


def member(name, size=400):
    return f'<img class="m" src="{MEMBERS}/{name}.webp" width="{size}" height="{size}">'


OLD_SEARCH = (0, 80, 520, 620)  # 旧シートは絵が大きく太いため、新シート用の SEARCH より広め

def old_member(name, size=300):
    """旧版シート（docs/design/characters/old）からノーマル全身を切り出し、tmp に保存して使う。"""
    if name not in _OLD_CACHE:
        sheet = Image.open(OLD_SHEETS / f"{name}-sheet.png").convert("RGB")
        img, _ = cms.make(sheet, search=OLD_SEARCH)
        path = TMP_DIR / f"old_{name}.png"
        img.save(path)
        _OLD_CACHE[name] = path.as_uri()
    return f'<img class="m" src="{_OLD_CACHE[name]}" width="{size}" height="{size}">'


def note_header():
    return (
        '<div class="abs" style="left:0;width:1280px;top:88px;text-align:center;font-size:72px;line-height:94px">'
        '予算<span class="ac">0円</span>で、HPを作った</div>'
        + code_card("left:260px;top:206px;width:760px;height:200px")
        + '<div class="abs sub" style="left:0;width:1280px;top:432px;text-align:center;font-size:30px;line-height:48px">'
          '公開の途中で、1行の設定につまずきました</div>'
        + f'<div class="abs" style="left:1088px;top:494px">{member("penta", 128)}</div>'
    )


def x_mendo():
    return (
        '<div class="abs" style="left:80px;top:0;height:900px;display:flex;flex-direction:column;justify-content:center">'
        '<div style="font-size:104px;line-height:135px"><span style="margin-left:-.5em">『めんどう』</span><br>ひとつ、教えて</div>'
        '<div class="sub" style="margin-top:24px;font-size:36px;line-height:50px">ぺんぎんラボは、そこから考えます</div>'
        f'<div style="margin-top:32px">{paws()}</div></div>'
        f'<div class="abs" style="left:1060px;top:250px">{member("penta")}</div>'
    )


def x_mike():
    return (
        f'<div class="card abs" style="left:80px;top:210px;width:480px;height:480px;padding:40px">{member("mike")}</div>'
        '<div class="abs" style="left:640px;top:210px;height:480px;display:flex;flex-direction:column;'
        'justify-content:center;align-items:flex-start">'
        '<div class="chip" style="font-size:32px">社員紹介</div>'
        '<div style="margin-top:24px;font-size:144px;line-height:187px">ミケ</div>'
        '<div class="sub" style="font-size:48px;line-height:62px">ねこ・テストとコードの確認</div>'
        '<div class="chip" style="margin-top:32px;font-size:32px">AIのキャラクターです</div></div>'
    )


def x_hp_0yen():
    return (
        '<div class="abs" style="left:80px;top:0;height:900px;display:flex;flex-direction:column;'
        'justify-content:center;align-items:flex-start">'
        '<div class="sub" style="font-size:36px;line-height:50px">HPの作り方</div>'
        '<div class="ac" style="font-size:240px;line-height:240px">0円</div>'
        f'<div class="chip" style="margin-top:24px;font-size:32px">{X_HP_CHIP}</div></div>'
        '<div class="abs sub" style="left:880px;top:280px;font-size:32px;line-height:44px">つまずいた1行</div>'
        + code_card("left:880px;top:330px;width:640px;height:240px", fs=48, mk=32, desc=32, pad="30px 28px")
    )


def x_weekly():
    cards = "".join(
        f'<div class="card abs" style="left:{100 + i * 480}px;top:240px;width:440px;height:220px;'
        'display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px">'
        f'<div class="ac" style="width:56px;height:56px;border-radius:50%;background:#DCE5EE;display:flex;'
        f'align-items:center;justify-content:center;font-size:32px">{i + 1}</div>'
        f'<div style="font-size:44px;line-height:62px">{t}</div></div>'
        for i, t in enumerate(["HPを公開", "ビルドが失敗", "noteに書いた"]))
    names = "konko poko hime kerota moko penta mike piyo holo kumaji".split()
    row = "".join(member(n, 120) for n in names)
    return (
        '<div class="abs" style="left:80px;top:72px;font-size:96px;line-height:118px">今週のこと</div>'
        + cards
        + f'<div class="abs" style="left:200px;top:560px;display:flex">{row}</div>'
        + '<div class="abs sub" style="left:0;width:1600px;top:730px;text-align:center;font-size:32px;line-height:44px">'
          '今週もこのチームで</div>'
    )


def x_plan_meeting():
    cards = "".join(
        f'<div class="card abs" style="left:{980 + i * 24}px;top:{260 + i * 24}px;width:220px;height:300px"></div>'
        for i in range(3))
    return (
        '<div class="abs" style="left:80px;top:0;height:900px;display:flex;flex-direction:column;justify-content:center">'
        '<div style="font-size:104px;line-height:135px">候補を<br>比べています</div>'
        '<div class="sub" style="margin-top:24px;font-size:36px;line-height:50px">最終決定を待っている段階です</div>'
        f'<div style="margin-top:32px">{paws()}</div></div>'
        + cards
        + f'<div class="abs" style="left:760px;top:560px">{member("konko", 200)}</div>'
    )


def x_illust_update():
    arrow = ('<div class="abs" style="left:1135px;top:441px;width:40px;height:6px;background:#3F5A78">'
             '<div style="position:absolute;right:-16px;top:-9px;border-left:20px solid #3F5A78;'
             'border-top:12px solid transparent;border-bottom:12px solid transparent"></div></div>')
    chip_before = ('<div class="abs" style="left:840px;top:316px;height:40px;padding:0 20px;'
                   'border-radius:999px;background:#DDD3C4;color:#6E5A4C;font-size:32px;'
                   'display:flex;align-items:center">前</div>')
    chip_now = ('<div class="abs" style="left:1200px;top:316px;height:40px;padding:0 20px;'
                'border-radius:999px;background:#DCE5EE;color:#4A3728;font-size:32px;'
                'display:flex;align-items:center">今</div>')
    return (
        '<div class="abs" style="left:80px;top:0;height:900px;display:flex;flex-direction:column;justify-content:center">'
        '<div class="sub" style="font-size:36px;line-height:50px">会社HPの社員イラスト</div>'
        '<div style="margin-top:24px;font-size:96px;line-height:125px">新しい<br>バージョンに</div>'
        f'<div style="margin-top:32px">{paws()}</div></div>'
        f'<div class="card abs" style="left:820px;top:300px;width:300px;height:300px;display:flex;'
        f'align-items:center;justify-content:center">{old_member("penta", 240)}</div>'
        f'<div class="card abs" style="left:1180px;top:300px;width:300px;height:300px;display:flex;'
        f'align-items:center;justify-content:center">{member("penta", 240)}</div>'
        + arrow + chip_before + chip_now
    )


def x_mendo_toi():
    return (
        '<div class="abs" style="left:80px;top:0;height:900px;display:flex;flex-direction:column;justify-content:center">'
        '<div style="font-size:104px;line-height:135px"><span style="margin-left:-.5em">『めんどう』</span>を<br>'
        'ひとつ、教えて</div>'
        '<div class="sub" style="margin-top:24px;font-size:36px;line-height:50px">小さなことでも大丈夫です</div>'
        f'<div style="margin-top:32px">{paws()}</div></div>'
        f'<div class="abs" style="left:1060px;top:250px">{member("piyo")}</div>'
    )


def x_weekly_1030():
    cards = "".join(
        f'<div class="card abs" style="left:{100 + i * 480}px;top:240px;width:440px;height:220px;'
        'display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px">'
        f'<div class="ac" style="width:56px;height:56px;border-radius:50%;background:#DCE5EE;display:flex;'
        f'align-items:center;justify-content:center;font-size:32px">{i + 1}</div>'
        f'<div style="font-size:44px;line-height:62px;text-align:center">{t}</div></div>'
        for i, t in enumerate(["候補を比べる会議をした", "社員イラストを更新した", "最終決定はオーナー待ち"]))
    names = "konko poko hime koko moko penta mike piyo holo kumaji".split()
    row = "".join(member(n, 120) for n in names)
    return (
        '<div class="abs" style="left:80px;top:72px;font-size:96px;line-height:118px">今週のこと</div>'
        + cards
        + f'<div class="abs" style="left:200px;top:560px;display:flex">{row}</div>'
        + '<div class="abs sub" style="left:0;width:1600px;top:730px;text-align:center;font-size:32px;line-height:44px">'
          '来週も、決まり次第</div>'
    )


# 名前: (ファイル名, 幅, 高さ, 中身)
IMAGES = {
    "note-header": ("2026-10-19-note-header-hp-0yen.png", 1280, 670, note_header),
    "x-mendo": ("2026-10-20-x-mendo.png", 1600, 900, x_mendo),
    "x-mike": ("2026-10-21-x-mike.png", 1600, 900, x_mike),
    "x-hp-0yen": ("2026-10-22-x-hp-0yen.png", 1600, 900, x_hp_0yen),
    "x-weekly": ("2026-10-23-x-weekly.png", 1600, 900, x_weekly),
    "x-plan-meeting": ("2026-10-27-x-plan-meeting.png", 1600, 900, x_plan_meeting),
    "x-illust-update": ("2026-10-28-x-illust-update.png", 1600, 900, x_illust_update),
    "x-mendo-toi": ("2026-10-29-x-mendo-toi.png", 1600, 900, x_mendo_toi),
    "x-weekly-1030": ("2026-10-30-x-weekly.png", 1600, 900, x_weekly_1030),
}


def main() -> int:
    if len(sys.argv) < 2:
        print(__doc__)
        return 2
    out_dir = Path(sys.argv[1]).resolve()
    names = sys.argv[2:] or list(IMAGES)
    bad = [n for n in names if n not in IMAGES]
    if bad:
        print(f"知らない画像名: {bad}（使えるのは {list(IMAGES)}）")
        return 2
    browser = next((b for b in BROWSERS if Path(b).exists()), None)
    if not browser:
        print("Chrome / Edge が見つかりません")
        return 1
    out_dir.mkdir(parents=True, exist_ok=True)
    ok = True
    global TMP_DIR
    with tempfile.TemporaryDirectory() as tmp:
        TMP_DIR = Path(tmp)
        for name in names:
            fname, w, h, body = IMAGES[name]
            page = Path(tmp) / f"{name}.html"
            page.write_text(BASE % (FONT_CSS, w, h) + body(), encoding="utf-8")
            out = out_dir / fname
            subprocess.run([browser, "--headless", "--disable-gpu", "--hide-scrollbars",
                            "--force-device-scale-factor=1", "--virtual-time-budget=5000",
                            f"--window-size={w},{h}", f"--screenshot={out}", page.as_uri()],
                           check=True, capture_output=True)
            size = Image.open(out).size
            kb = out.stat().st_size // 1024
            good = size == (w, h) and kb <= 1024
            ok &= good
            print(f"{'OK ' if good else 'NG '}{fname} {size} {kb}KB")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
