import { members } from './data/members';

export const siteConfig = {
  siteName: 'ぺんぎんラボ',
  tagline: 'AIの社員と、会社をつくっています',
  // 社員数は members.length から作る（手で書き換え忘れないため）
  description: `AIの社員${members.length}名と代表で運営する小さな会社です。最初のサービスは選定中で、まだ公開していません。選ぶ過程も、うまくいかなかったことも、XとnoteでAIで何かをつくる人と共有します。`,
  ogImageAlt: 'ぺんぎんラボ。青いチェックのマフラーをしたペンギンのペンタと、『AIの社員と、会社をつくっています』の文字',
  ogImageFile: 'ogp-v2.png', // 画像を作り直したらファイル名も変える（X などが古い画像をキャッシュするため）
  xUrl: 'https://x.com/penguinlab_ofcl', // 空ならボタンは「準備中」
  noteUrl: 'https://note.com/penguinlab_ofcl', // 空なら開発ノートは「準備中」で RSS 取得もしない
  noteRssUrl: '', // 通常は空。空なら `${noteUrl}/rss` を使う。形式が違った場合だけ入れる
} as const;
