import { describe, expect, it } from 'vitest';
import { prepCurrent, prepSteps, startedFact } from '../../src/data/company';
import { buildFacts, factText } from '../../src/lib/facts';
import { introText } from '../../src/lib/intro';
import { productsLabel } from '../../src/lib/labels';
import { members } from '../../src/data/members';
import { products } from '../../src/data/products';
import { siteConfig } from '../../src/config';

describe('buildFacts（事実の帯）', () => {
  const build = (memberCount: number, productCount: number) =>
    buildFacts({ started: startedFact, memberCount, productCount }).map(factText);

  it('0本：文言どおり', () => {
    expect(build(10, 0)).toEqual(['2026年10月に始動', 'AIの社員10名と代表', '公開サービス 0本（選定中）']);
  });
  it('1本以上：「公開サービス n本」（選定中は付かない）', () => {
    expect(build(10, 1)[2]).toBe('公開サービス 1本');
    expect(build(10, 3)[2]).toBe('公開サービス 3本');
  });
  it('社員数は引数から作る', () => {
    expect(build(7, 0)[1]).toBe('AIの社員7名と代表');
  });
  it('数字だけが強調（strong）される', () => {
    const f = buildFacts({ started: startedFact, memberCount: 10, productCount: 0 })[2];
    expect(f.strong).toBe('0');
    expect(f.before + f.after).toBe('公開サービス 本（選定中）');
  });
  it('「設立」とは書かない', () => {
    expect(startedFact).not.toContain('設立');
  });
});

describe('productsLabel（見出しとナビで共通）', () => {
  it('0本＝これからつくるもの／1本以上＝つくっているもの', () => {
    expect(productsLabel(0)).toBe('これからつくるもの');
    expect(productsLabel(1)).toBe('つくっているもの');
    expect(productsLabel(5)).toBe('つくっているもの');
  });
});

describe('introText（ヒーロー説明・description）', () => {
  it('0本：選定中・まだ公開していません', () => {
    const t = introText(10, 0);
    expect(t).toBe(
      'AIの社員10名と代表で運営する小さな会社です。最初のサービスは選定中で、まだ公開していません。選ぶ過程も、うまくいかなかったことも、XとnoteでAIで何かをつくる人と共有します。',
    );
  });
  it('1本以上：「選定中」「まだ公開していません」が残らない（仮の文）', () => {
    for (const n of [1, 2]) {
      const t = introText(10, n);
      expect(t).not.toContain('選定中');
      expect(t).not.toContain('まだ公開していません');
      expect(t).toContain('最初のサービスを公開しました。');
      expect(t).not.toMatch(/たくさん|業界初|解決/);
    }
  });
  it('社員数は引数から作る', () => {
    expect(introText(7, 0)).toContain('AIの社員7名と代表');
  });
});

describe('データと文言', () => {
  it('3ステップの「いま」は範囲内（今は 0＝調べる）', () => {
    expect(prepSteps).toEqual(['調べる', '選ぶ', 'つくって公開']);
    expect(prepCurrent).toBe(0);
    expect(prepCurrent).toBeLessThan(prepSteps.length);
  });
  it('description の社員数は members.length から作られる', () => {
    expect(siteConfig.description).toBe(introText(members.length, products.length));
    expect(siteConfig.description).toContain(`AIの社員${members.length}名と代表で運営する小さな会社です。`);
  });
  it('OGP の画像ファイル名は ogp-v2.png、alt に見出しの文言が入る', () => {
    expect(siteConfig.ogImageFile).toBe('ogp-v2.png');
    expect(siteConfig.ogImageAlt).toContain('『AIの社員と、会社をつくっています』');
  });
  it('サービスが空のあいだ、ナビ・見出しは「これからつくるもの」', () => {
    expect(products).toHaveLength(0);
    expect(productsLabel(products.length)).toBe('これからつくるもの');
  });
});
