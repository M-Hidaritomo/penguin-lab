import { describe, expect, it } from 'vitest';
import Footer from '../../src/components/Footer.astro';
import Header from '../../src/components/Header.astro';
import Members from '../../src/components/Members.astro';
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
const product = { name: 'テストの作品', summary: '小さなゲームです。', url: 'https://example.com/' };

describe('Products（作品）', () => {
  it('0本 → セクションを出さない', async () => {
    const html = await render(Products, { products: [] });
    expect(html).not.toContain('id="products"');
    expect(html).not.toContain('作品');
  });
  it('url が空 → 「準備中」で、リンクを出さない', async () => {
    const html = await render(Products, { products: [{ ...product, url: '' }] });
    expect(html).toContain('テストの作品');
    expect(html).toContain('準備中');
    expect(html).toContain('pixel/beaker.svg'); // 準備中の横のビーカー
    expect(html).toContain('pixel/penta.svg');
    expect(html).toContain('さくひん 1'); // ゲームのウィンドウ風のタイトルバー（2026-12-14）
    expect(html).not.toContain('遊ぶ');
    expect(html).not.toContain('href=');
  });
  it('1本 → カードと「遊ぶ」リンク（新しいタブ）', async () => {
    const html = await render(Products, { products: [product] });
    expect(html).toContain('id="products"');
    expect(html).toContain('テストの作品');
    expect(html).toContain('小さなゲームです。');
    expect(html).toContain('href="https://example.com/"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain('（新しいタブで開きます）');
    expect(html).not.toContain('準備中');
    expect(html).not.toContain('pixel/beaker.svg');
  });
  it('不正な url はリンクを出さない', async () => {
    const html = await render(Products, { products: [{ ...product, url: 'javascript:alert(1)' }] });
    expect(html).not.toContain('javascript:');
    expect(html).not.toContain('遊ぶ');
  });
});

describe('Header', () => {
  it('作品0本 → 研究員・ノートだけ', async () => {
    const html = await render(Header, { hasProducts: false, hasNotes: true });
    expect(html).not.toContain('href="#products"');
    expect(html.indexOf('href="#members"')).toBeLessThan(html.indexOf('href="#notes"'));
    expect(html).toContain('ぺんぎんラボ');
  });
  it('作品1本以上 → 先頭に「作品」', async () => {
    const html = await render(Header, { hasProducts: true, hasNotes: true });
    expect(html.indexOf('href="#products"')).toBeGreaterThan(0);
    expect(html.indexOf('href="#products"')).toBeLessThan(html.indexOf('href="#members"'));
  });
  it('note 未設定 → ノートのリンクを出さない', async () => {
    const html = await render(Header, { hasProducts: false, hasNotes: false });
    expect(html).not.toContain('href="#notes"');
  });
});

describe('Members', () => {
  it('10枚・仕様の順・名前・動物・ひとこと・alt', async () => {
    const html = await render(Members, { members });
    expect(count(html, '<li class="card px"')).toBe(10);
    const pos = members.map((m) => html.indexOf(`alt="${m.name}（${m.animal}の着ぐるみ）"`));
    expect(pos.every((p) => p >= 0)).toBe(true);
    expect([...pos].sort((x, y) => x - y)).toEqual(pos);
    for (const m of members) {
      expect(html).toContain(m.word);
      expect(html).toContain(`members/${m.id}.webp`);
    }
    expect(html).toContain('ぺんぎんラボにいる、動物の着ぐるみを着た10人です。これから作るゲームやツールにも出てくる予定です。');
  });
});

describe('NoteSection', () => {
  const noteUrl = 'https://note.com/test';
  const run = (feed: NoteFeedResult, url = noteUrl) => render(NoteSection, { feed, noteUrl: url });

  it('記事あり → 一覧（YYYY.MM.DD）と「note で読む」', async () => {
    const html = await run({ state: 'fresh', articles: articles(3) });
    expect(count(html, 'class="article"')).toBe(3);
    expect(html).toContain('2026.10.10');
    expect(html).toContain('note で読む');
    expect(count(html, 'target="_blank"')).toBe(4);
    expect(count(html, 'rel="noopener noreferrer"')).toBe(4);
  });
  it('キャッシュの記事も出す', async () => {
    const html = await run({ state: 'cached', articles: articles(2), reason: 'x' });
    expect(count(html, 'class="article"')).toBe(2);
  });
  it('0件・取得失敗 → 一覧なしで「note を見る」だけ', async () => {
    for (const feed of [{ state: 'link-only', reason: 'x' }, { state: 'fresh', articles: [] }] as NoteFeedResult[]) {
      const html = await run(feed);
      expect(html).toContain('記事は note にまとめています。');
      expect(html).toContain('note を見る');
      expect(html).not.toContain('class="article"');
    }
  });
  it('note 未設定 → セクションを出さない', async () => {
    const html = await run({ state: 'unconfigured' }, '');
    expect(html).not.toContain('id="notes"');
  });
});

describe('Footer', () => {
  it('URL あり → X・note のリンクと ©', async () => {
    const html = await render(Footer, { xUrl: 'https://x.com/a', noteUrl: 'https://note.com/a', year: 2026 });
    expect(html).toContain('href="https://x.com/a"');
    expect(html).toContain('href="https://note.com/a"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain('© 2026 ぺんぎんラボ');
  });
  it('URL 空 → リンクなしで © だけ', async () => {
    const html = await render(Footer, { xUrl: '', noteUrl: '', year: 2026 });
    expect(html).not.toContain('<a ');
    expect(html).toContain('© 2026 ぺんぎんラボ');
  });
});
