import { describe, expect, it } from 'vitest';
import Footer from '../../src/components/Footer.astro';
import Header from '../../src/components/Header.astro';
import Members from '../../src/components/Members.astro';
import NotFound from '../../src/components/NotFound.astro';
import NoteSection from '../../src/components/NoteSection.astro';
import Products from '../../src/components/Products.astro';
import { members } from '../../src/data/members';
import type { NoteFeedResult } from '../../src/lib/note-feed';
import { render } from './render';

const articles = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    title: `記事${i + 1}`,
    url: `https://note.com/test/n/${i + 1}`,
    publishedAt: `2026-10-0${9 - i}T15:30:00.000Z`,
  }));
const count = (html: string, s: string) => html.split(s).length - 1;

describe('Products', () => {
  const WIP = '1本目のサービスを開発中です。公開したらここでお知らせします';
  it('空 → 開発中カード1枚', async () => {
    const html = await render(Products, { products: [] });
    expect(count(html, WIP)).toBe(1);
    expect(html).toContain('products-wip');
  });
  it('1件以上 → サービスカードのみ', async () => {
    const html = await render(Products, {
      products: [{ name: 'テストサービス', summary: '面倒を解決します。', url: 'https://example.com/', status: '公開中' }],
    });
    expect(html).not.toContain(WIP);
    expect(html).toContain('テストサービス');
    expect(html).toContain('公開中');
    expect(html).toContain('href="https://example.com/"');
    expect(html).toContain('rel="noopener noreferrer"');
  });
  it('不正な url はリンクを出さない', async () => {
    const html = await render(Products, {
      products: [{ name: 'X', summary: 's', url: 'javascript:alert(1)' }],
    });
    expect(html).not.toContain('javascript:');
    expect(html).not.toContain('見る →');
  });
});

describe('Members', () => {
  it('10枚・組織図順・alt あり', async () => {
    const html = await render(Members, { members });
    expect(count(html, '<li class="member-card"')).toBe(10);
    const pos = members.map((m) => html.indexOf(`alt="${m.name}（${m.motif}）のイラスト"`));
    expect(pos.every((p) => p >= 0)).toBe(true);
    expect([...pos].sort((x, y) => x - y)).toEqual(pos);
    for (const m of members) expect(html).toContain(`alt="${m.name}（${m.motif}）のイラスト"`);
    expect(html).toContain('ぺんぎんラボの社員は、代表と一緒に働くAIのキャラクターです。');
  });
  it('モーションの対象：見出し・説明・カード10枚に data-reveal が付く', async () => {
    const html = await render(Members, { members });
    expect(count(html, 'data-reveal="card"')).toBe(10);
    expect(html).toMatch(/<h2[^>]*data-reveal/);
    expect(html).toMatch(/members__lead"[^>]*data-reveal data-reveal-delay="0.08"/);
  });
});

describe('NoteSection', () => {
  const noteUrl = 'https://note.com/test';
  const run = (feed: NoteFeedResult, url = noteUrl) => render(NoteSection, { feed, noteUrl: url });

  it('5件', async () => {
    const html = await run({ state: 'fresh', articles: articles(5) });
    expect(count(html, 'class="article"')).toBe(5);
    expect(html).toContain('2026年10月10日');
    expect(html).toContain('noteで読む →');
    expect(count(html, 'target="_blank"')).toBe(6);
    expect(count(html, 'rel="noopener noreferrer"')).toBe(6);
  });
  it('準備中（ボタン・リンクなし）', async () => {
    const html = await run({ state: 'unconfigured' }, '');
    expect(html).toContain('準備中です。noteでの発信を始めたら、ここに新着を表示します。');
    expect(html).not.toContain('<a ');
  });
  it('noteで読むのみ', async () => {
    for (const feed of [{ state: 'link-only', reason: 'x' }, { state: 'fresh', articles: [] }] as NoteFeedResult[]) {
      const html = await run(feed);
      expect(html).toContain('noteで読む →');
      expect(html).not.toContain('class="article"');
    }
  });
  it('1〜4件・キャッシュ表示', async () => {
    const html = await run({ state: 'cached', articles: articles(2), reason: 'x' });
    expect(count(html, 'class="article"')).toBe(2);
    expect(html).toContain('noteで読む →');
  });
});

describe('Footer', () => {
  it('両方空でも「準備中」（外部リンクなし）。アイコンは2つとも出る', async () => {
    const html = await render(Footer, { xUrl: '', noteUrl: '', year: 2026 });
    expect(html).toContain('X（準備中）');
    expect(html).toContain('note（準備中）');
    expect(count(html, 'sns__icon')).toBe(2);
    expect(html).not.toContain('target="_blank"');
    expect(html).not.toMatch(/href="https?:/);
    expect(html).toContain('© 2026 ぺんぎんラボ');
  });
  it('設定時はリンク。アイコンは装飾（aria-hidden）', async () => {
    const html = await render(Footer, { xUrl: 'https://x.com/a', noteUrl: 'https://note.com/a' });
    expect(html).toContain('href="https://x.com/a"');
    expect(html).toContain('href="https://note.com/a"');
    expect(count(html, 'sns__icon')).toBe(2);
    expect((html.match(/<svg[^>]*sns__icon[^>]*aria-hidden="true"/g) ?? []).length).toBe(2);
    expect(html).not.toContain('準備中');
    expect(html).toContain('rel="noopener noreferrer"');
  });
  it('ページの先頭へ戻るリンクがある（ヘッダーの id へ）', async () => {
    for (const props of [{ xUrl: '', noteUrl: '' }, { xUrl: 'https://x.com/a', noteUrl: 'https://note.com/a' }]) {
      const html = await render(Footer, props);
      expect(html).toContain('href="#site-header"');
      expect(html).toContain('ページの先頭へ');
    }
  });
});

describe('Header', () => {
  const labels = [
    ['私たち', '私たちについて', '#about'],
    ['つくるもの', 'つくっているもの', '#products'],
    ['社員', '社員紹介', '#members'],
    ['ノート', '開発ノート', '#notes'],
  ];
  it('スマホ用の短い名前と正式名の両方があり、リンクは4つ', async () => {
    const html = await render(Header, {});
    expect((html.match(/<li[ >]/g) ?? []).length).toBe(4);
    for (const [short, full, href] of labels) {
      expect(html).toContain(`>${short}</span>`);
      expect(html).toContain(`>${full}</span>`);
      expect(html).toContain(`href="${href}"`);
    }
  });
  it('トップ以外（404 など）では、ページ内リンクの前にトップのパスが付く', async () => {
    const html = await render(Header, { onHome: false });
    for (const [, , href] of labels) expect(html).toMatch(new RegExp(`href="[^"]*/${href}"`));
    expect(html).not.toContain('href="#about"');
  });
});

describe('NotFound（404）', () => {
  it('見出し・説明・トップへ戻るボタン・ペンタの画像', async () => {
    const html = await render(NotFound, {});
    expect(count(html, '<h1')).toBe(1);
    expect(html).toContain('ページが見つかりません');
    expect(html).toContain('アドレスが変わったか、まだ作っていないページかもしれません。');
    expect(html).toMatch(/<a class="btn" href="\/[^"]*"[^>]*>トップへもどる<\/a>/);
    expect(html).toMatch(/<img[^>]*alt="[^"]+"/);
  });
});
