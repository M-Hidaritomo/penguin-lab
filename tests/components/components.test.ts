import { describe, expect, it } from 'vitest';
import Footer from '../../src/components/Footer.astro';
import Header from '../../src/components/Header.astro';
import NoteSection from '../../src/components/NoteSection.astro';
import PepoRun from '../../src/components/PepoRun.astro';
import Products from '../../src/components/Products.astro';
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
    expect(html).not.toContain('penta'); // キャラは出さない（2026-12-14）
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
  it('作品0本 → ノートだけ。研究員のリンクは出さない（2026-12-14）', async () => {
    const html = await render(Header, { hasProducts: false, hasNotes: true });
    expect(html).not.toContain('href="#products"');
    expect(html).not.toContain('href="#members"');
    expect(html).toContain('href="#notes"');
    expect(html).toContain('ぺんぎんラボ');
  });
  it('作品1本以上 → 先頭に「作品」', async () => {
    const html = await render(Header, { hasProducts: true, hasNotes: true });
    expect(html.indexOf('href="#products"')).toBeGreaterThan(0);
    expect(html.indexOf('href="#products"')).toBeLessThan(html.indexOf('href="#notes"'));
  });
  it('note 未設定 → ノートのリンクを出さない', async () => {
    const html = await render(Header, { hasProducts: false, hasNotes: false });
    expect(html).not.toContain('href="#notes"');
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

describe('PepoRun（ミニゲーム、2026-12-15）', () => {
  it('画面・START・遊び方と、8枚の絵（待つ・走る4・ジャンプ・二段・ERROR）', async () => {
    const html = (await render(PepoRun, {})).replace(/ data-astro-cid-[a-z0-9]+/g, '');
    expect(html).toContain('<canvas width="720" height="260" aria-label="ミニゲームの画面。ペポがバグをジャンプでよけます"');
    expect(html).toContain('<button type="button">START</button>');
    expect(html).toContain('ジャンプ：スペース／↑／クリック／タップ');
    const sprites = JSON.parse((html.match(/data-sprites="([^"]*)"/)?.[1] ?? '{}').replaceAll('&quot;', '"'));
    expect(Object.keys(sprites).sort()).toEqual(['error', 'front', 'jump', 'jump2', 'run1', 'run2', 'run3', 'run4']);
  });
});
