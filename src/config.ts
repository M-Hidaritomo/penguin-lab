import { members } from './data/members';
import { products } from './data/products';
import { introText } from './lib/intro';

export const siteConfig = {
  siteName: 'ぺんぎんラボ',
  tagline: 'AIの社員と、会社をつくっています',
  // 社員数・サービス数は members.length / products.length から作る（手で書き換え忘れないため）
  description: introText(members.length, products.length),
  ogImageAlt: 'ぺんぎんラボ。青いチェックのマフラーをしたペンギンのペンタと、『AIの社員と、会社をつくっています』の文字',
  ogImageFile: 'ogp-v2.png', // 画像を作り直したらファイル名も変える（X などが古い画像をキャッシュするため）
  xUrl: 'https://x.com/penguinlab_ofcl', // 空ならボタンは「準備中」
  noteUrl: 'https://note.com/penguinlab_ofcl', // 空なら開発ノートは「準備中」で RSS 取得もしない
  noteRssUrl: '', // 通常は空。空なら `${noteUrl}/rss` を使う。形式が違った場合だけ入れる
} as const;
