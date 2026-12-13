import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { memberImage, members } from '../../src/data/members';
import { products } from '../../src/data/products';

describe('members', () => {
  it('10人が仕様の順にそろう', () => {
    expect(members.map((m) => m.id)).toEqual([
      'penta', 'konko', 'poko', 'hime', 'koko', 'moko', 'mike', 'piyo', 'holo', 'kumaji',
    ]);
    expect(members.map((m) => m.name)).toEqual([
      'ペンタ', 'コンコ', 'ポコ', 'ヒメ', 'ココ', 'モコ', 'ミケ', 'ピヨ', 'ホロ', 'クマジ',
    ]);
  });
  it('id・名前に重複がなく、全項目が空でない。色は #RRGGBB', () => {
    expect(new Set(members.map((m) => m.id)).size).toBe(10);
    expect(new Set(members.map((m) => m.name)).size).toBe(10);
    for (const m of members) {
      for (const v of Object.values(m)) expect(v.trim()).not.toBe('');
      expect(m.color).toMatch(/^#[0-9A-F]{6}$/i);
    }
  });
  it('ドット絵が実在し 16×16 の SVG', () => {
    for (const m of members) {
      const p = path.join(process.cwd(), 'public', memberImage(m));
      expect(existsSync(p), p).toBe(true);
      expect(readFileSync(p, 'utf8')).toContain('viewBox="0 0 16 16"');
    }
  });
});

describe('products', () => {
  it('ぺんぎんタイピングを準備中（url 空）で載せる', () => {
    expect(products.map((p) => p.name)).toEqual(['ぺんぎんタイピング（仮）']);
    expect(products[0].url).toBe('');
  });
});
