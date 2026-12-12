import { describe, expect, it } from 'vitest';
import Faces from '../../src/components/Faces.astro';
import Facts from '../../src/components/Facts.astro';
import Footer from '../../src/components/Footer.astro';
import Header from '../../src/components/Header.astro';
import Hero from '../../src/components/Hero.astro';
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
  const WIP =
    '最初のサービスは、まだ決まっていません。誰のどんな困りごとを助けるかを調べて、選んでいる途中です。公開日も未定です。調べたことと選んだ理由は、Xとnoteで公開します。';
  it('空 → 選定中カード1枚（見出し・リード・チップ・本文・3ステップ）', async () => {
    const html = await render(Products, { products: [] });
    expect(count(html, WIP)).toBe(1);
    expect(count(html, 'data-testid="products-wip"')).toBe(1);
    expect(html).toContain('これからつくるもの');
    expect(html).not.toContain('>つくっているもの<');
    expect(html).toContain('最初のサービスを、いま選んでいます。');
    expect(html).toContain('>選定中</p>');
    expect(html).not.toContain('開発中');
    for (const s of ['調べる', '選ぶ', 'つくって公開']) expect(html).toContain(`>${s}</span>`);
    expect(html).toContain('いまここ');
    expect(html).toContain('aria-label="サービスができるまでの3ステップ"');
  });
  it('3ステップの「いま」は prepCurrent の位置だけ（aria-current="step" は1つ、「調べる」）', async () => {
    const html = await render(Products, { products: [] });
    expect(count(html, 'aria-current="step"')).toBe(1);
    expect(html).toMatch(/aria-current="step"[^>]*>調べる</);
    expect(count(html, 'いまここ')).toBe(1);
  });
  it('コンコの絵は装飾（alt=""）で、note の準備中（placeholder-card）とは別の見た目', async () => {
    const html = await render(Products, { products: [] });
    expect(html).toMatch(/<img[^>]*members\/konko\.webp[^>]*alt=""/);
    expect(html).not.toContain('placeholder-card');
  });
  it('1件以上 → 見出しは「つくっているもの」。サービスカードのみで選定中カードは出ない', async () => {
    const html = await render(Products, {
      products: [{ name: 'テストサービス', summary: '面倒を解決します。', url: 'https://example.com/', status: '公開中' }],
    });
    expect(html).not.toContain(WIP);
    expect(html).not.toContain('products-wip');
    expect(html).not.toContain('いまここ');
    expect(html).toContain('つくっているもの');
    expect(html).not.toContain('これからつくるもの');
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
  it('人数ぶんのカード・組織図順・alt あり', async () => {
    const html = await render(Members, { members });
    expect(count(html, '<li class="member-card"')).toBe(members.length);
    const pos = members.map((m) => html.indexOf(`alt="${m.name}（${m.motif}）のイラスト"`));
    expect(pos.every((p) => p >= 0)).toBe(true);
    expect([...pos].sort((x, y) => x - y)).toEqual(pos);
    for (const m of members) expect(html).toContain(`alt="${m.name}（${m.motif}）のイラスト"`);
  });
  it('リード・注記・「設定」ラベル（カードの数だけ）。人数は members.length から作る', async () => {
    const html = await render(Members, { members });
    expect(html).toContain(
      `ぺんぎんラボの社員${members.length}名は、AIが担当する役割を、キャラクターにして紹介しています。企画・設計・実装・文章の下書きはAIが行い、何をつくるかを決めることと、公開は代表が行います。`,
    );
    expect(html).toContain('経歴とひとことは、キャラクターの設定です。実在の人物の経歴ではありません。');
    expect(count(html, 'class="member-card__tag"')).toBe(members.length);
    expect(html).not.toContain('代表と一緒に働くAIのキャラクター');
    // 人数を変えると本文の人数も変わる（固定値ではない）
    const three = await render(Members, { members: members.slice(0, 3) });
    expect(three).toContain('ぺんぎんラボの社員3名は、');
    expect(count(three, 'class="member-card__tag"')).toBe(3);
  });
  it('モーションの対象：見出し・説明・カードに data-reveal が付く', async () => {
    const html = await render(Members, { members });
    expect(count(html, 'data-reveal="card"')).toBe(members.length);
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
    ['つくるもの', 'これからつくるもの', '#products'], // サービス0本のあいだ（products.ts は空）
    ['社員', '社員紹介', '#members'],
    ['ノート', '開発ノート', '#notes'],
  ];
  it('サービスの本数でナビの正式名が変わる（0本＝これからつくるもの／1本以上＝つくっているもの）。短い名前は同じ', async () => {
    const zero = await render(Header, { productCount: 0 });
    expect(zero).toContain('>これからつくるもの</span>');
    expect(zero).not.toContain('>つくっているもの</span>');
    const one = await render(Header, { productCount: 1 });
    expect(one).toContain('>つくっているもの</span>');
    expect(one).not.toContain('これからつくるもの');
    for (const html of [zero, one]) expect(html).toContain('>つくるもの</span>');
  });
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

const text = (html: string) => html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');

describe('Hero', () => {
  const X = 'https://x.com/a';
  const NOTE = 'https://note.com/a';
  it('h1・説明・補足が確定版の文言と1字ずつ一致（社員数は members.length）', async () => {
    const html = await render(Hero, { xUrl: X, noteUrl: NOTE });
    expect(html).toMatch(/<h1[^>]*>\s*<span[^>]*>AIの社員と、<\/span><span[^>]*>会社をつくっています<\/span>\s*<\/h1>/);
    expect(html).toContain(
      `ぺんぎんラボは、AIの社員${members.length}名と代表で運営する小さな会社です。最初のサービスは選定中で、まだ公開していません。選ぶ過程も、うまくいかなかったことも、XとnoteでAIで何かをつくる人と共有します。`,
    );
    expect(html).toContain('Xでは平日1投稿、noteでは月2本を目標に発信しています');
    const three = await render(Hero, { xUrl: X, noteUrl: NOTE, memberCount: 3 });
    expect(three).toContain('AIの社員3名と代表で運営する');
  });
  it('サービスが1本以上になったら、説明文に「選定中」「まだ公開していません」が残らない', async () => {
    const zero = await render(Hero, { xUrl: X, noteUrl: NOTE, productCount: 0 });
    expect(zero).toContain('最初のサービスは選定中で、まだ公開していません。');
    for (const n of [1, 3]) {
      const html = await render(Hero, { xUrl: X, noteUrl: NOTE, productCount: n });
      expect(html).not.toContain('選定中');
      expect(html).not.toContain('まだ公開していません');
      expect(html).toContain('最初のサービスを公開しました。');
      expect(html).toContain(`AIの社員${members.length}名と代表で運営する小さな会社です。`);
    }
  });
  it('主ボタン「Xでフォローする」と副ボタン「noteを見る」は新しいタブ。旧ボタンはない', async () => {
    const html = await render(Hero, { xUrl: X, noteUrl: NOTE });
    expect(html).toMatch(/<a class="btn" href="https:\/\/x\.com\/a" target="_blank" rel="noopener noreferrer"[^>]*>\s*Xでフォローする/);
    expect(html).toMatch(/<a class="btn btn--secondary" href="https:\/\/note\.com\/a" target="_blank" rel="noopener noreferrer"[^>]*>\s*noteを見る/);
    expect(count(html, '（新しいタブで開きます）')).toBe(2);
    expect(html).not.toContain('開発の様子を見る');
    expect(html).not.toContain('準備中');
  });
  it('note の記事が1本以上なら副ボタンは「noteで読む」', async () => {
    const html = await render(Hero, { xUrl: X, noteUrl: NOTE, noteArticleCount: 2 });
    expect(html).toMatch(/btn--secondary[^>]*>\s*noteで読む/);
    expect(html).not.toContain('noteを見る');
  });
  it('URL が空のボタンは「準備中」の無効表示（リンクにしない）', async () => {
    const html = await render(Hero, { xUrl: '', noteUrl: '' });
    expect(html).toContain('Xでフォローする（準備中）');
    expect(html).toContain('noteを見る（準備中）');
    expect(count(html, 'aria-disabled="true"')).toBe(2);
    expect(html).not.toContain('target="_blank"');
    expect(html).not.toMatch(/href="https?:/);
  });
  it('ヒーローは motion の対象にしない（JS を待たず最初から見える）', async () => {
    const html = await render(Hero, { xUrl: X, noteUrl: NOTE });
    expect(html).not.toContain('data-hero');
    expect(html).not.toContain('data-reveal');
  });
  it('ペンタは透過版。円は1要素（hero__disc）で、消せば円なしになる', async () => {
    const html = await render(Hero, { xUrl: X, noteUrl: NOTE });
    expect(html).toContain('members/penta-hero.webp');
    expect(count(html, 'class="hero__disc"')).toBe(1);
    expect(html).toMatch(/<img[^>]*alt="ぺんぎんラボのマスコット、ペンタ。青いチェックのマフラーをしたペンギン"/);
  });
});

describe('Facts（事実の帯）', () => {
  it('0本のとき3項目は文言どおり。数字だけ strong', async () => {
    const html = await render(Facts, { memberCount: 10, productCount: 0 });
    expect(count(html, '<li')).toBe(3);
    expect(text(html)).toContain('2026年10月に始動');
    expect(text(html)).toContain('AIの社員10名と代表');
    expect(text(html)).toContain('公開サービス 0本（選定中）');
    expect(html).toMatch(/<strong[^>]*>0<\/strong>/);
    expect(text(html)).not.toContain('設立');
  });
  it('社員数・サービス数に連動する（1本以上は「公開サービス n本」）', async () => {
    const html = await render(Facts, { memberCount: 7, productCount: 2 });
    expect(text(html)).toContain('AIの社員7名と代表');
    expect(text(html)).toContain('公開サービス 2本');
    expect(text(html)).not.toContain('選定中');
  });
  it('最初の画面にかかる帯なので motion の対象にしない', async () => {
    const html = await render(Facts, { memberCount: 10, productCount: 0 });
    expect(html).not.toContain('data-reveal');
  });
  it('aria-label 付きの区画で、数字以外のコピーを増やさない', async () => {
    const html = await render(Facts, { memberCount: 10, productCount: 0 });
    expect(html).toContain('aria-label="ぺんぎんラボの現在の状況"');
    expect(text(html)).not.toMatch(/フォロワー|目標|費用|月0円/);
  });
});

describe('Faces（みんなの顔の帯）', () => {
  it('丸は装飾（リンクにしない・alt=""・読み上げから外す）。リンクは末尾の「社員紹介を見る →」だけ', async () => {
    const html = await render(Faces, { members });
    expect(count(html, 'class="faces__item"')).toBe(members.length);
    expect(count(html, 'alt=""')).toBe(members.length);
    expect(count(html, '<a ')).toBe(1);
    expect(count(html, 'href="#members"')).toBe(1);
    expect(html).toContain('社員紹介を見る →');
    expect(html).toMatch(/<ul class="faces__list"[^>]*aria-hidden="true"/);
  });
  it('帯全体に説明が1つ（人数と名前）。section に aria-label を付けない（region を増やさない）', async () => {
    const html = await render(Faces, { members });
    expect(html).toContain(`社員${members.length}名の顔（${members.map((m) => m.name).join('、')}）`);
    expect(html).toMatch(/<p class="visually-hidden"/);
    expect(html).not.toMatch(/<section[^>]*aria-label/);
    expect(html).not.toContain('aria-labelledby');
  });
  it('最初の画面にかかる帯なので motion の対象にしない（JS を待たず見える）', async () => {
    const html = await render(Faces, { members });
    expect(html).not.toContain('data-reveal');
  });
  it('faceOffset があれば CSS 変数で顔の位置をずらす（既定は 0）', async () => {
    const html = await render(Faces, {
      members: [{ ...members[0], faceOffset: { x: 3, y: -2 } }, members[1]],
    });
    expect(html).toContain('--face-x:3%;--face-y:-2%');
    expect(html).toContain('--face-x:0%;--face-y:0%');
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
