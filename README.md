# ぺんぎんラボ 公式サイト

ぺんぎんラボの HP（1ページ構成）のソースです。作ったものと研究員を見せる入口です。仕様は `docs/product/website-spec.md`、デザインは `docs/design/website-2026-12.md`（リポジトリ penguin-lab 側）。Astro で静的に生成し、GitHub Pages で公開します。

## ローカルで動かす

```
npm ci
npm run dev        # http://localhost:4321
```

## テスト・ビルド

```
npm test           # 単体・コンポーネントテスト（ネットワークには接続しません）
npm run build      # dist/ に出力
npm run test:dist  # ビルド後の成果物の検査（事前に build が必要）
npm run check      # build と上記すべてを順に実行
```

GitHub Pages のサブパスで確認する場合：`BASE_PATH=/<リポジトリ名> npm run build && npm run preview`

## 設定とデータ

| ファイル | 内容 |
|---|---|
| `src/config.ts` | サイト名・説明・X と note の URL |
| `src/data/members.ts` | 研究員（名前・動物・ひとこと・色） |
| `src/data/products.ts` | つくったもの（公開した作品だけ。空のときはセクションもヘッダーのリンクも出さない） |

note の URL を `src/config.ts` の `noteUrl` に入れると、ビルド時に RSS から新着3件を取得して「ノート」に表示します。取得に失敗した場合は前回の取得結果を表示し、ビルドは止まりません（`NOTE_FEED_OFFLINE=1` で取得せずに確認できます）。

## 公開

`main` への push と、毎日 JST 6:00 に GitHub Actions がビルドして GitHub Pages へ公開します（`.github/workflows/deploy.yml`）。

公開までの流れ（2026-12-13 オーナー決定）：

1. 作業ブランチで `npm run staging`（テスト環境）。テストを通したうえで、本番と同じ中身を http://localhost:4321/penguin-lab/ に表示する。同じ Wi-Fi のスマホからは、表示される「Network」の URL に `/penguin-lab/` を付けて開く
2. オーナーがテスト環境を見て「OK」と言ったら、Claude がそのブランチを `main` に入れて push する（OK が無いまま push しない）
3. push のあと、GitHub Actions の Deploy が成功したことと、本番の表示を Claude が確かめて報告する

## 画像の作り直し

研究員の切り抜き（`public/members/`）・アイコン・OGP 画像は、キャラクターシートとアイコンの元絵から作ります。シートを差し替えたら実行してください（Pillow と、Chrome か Edge が必要）。

```
python -m pip install -r scripts/requirements.txt
python scripts/make_images.py
```
