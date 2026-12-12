import { describe, expect, it } from 'vitest';
import { columnDelaySeconds, columnIndex } from '../../src/lib/grid-column';

// 4列（1列 204px、間隔 24px）の社員グリッド。左端は 0, 228, 456, 684
const W = 204;
const GAP = 24;
const left = (col: number) => col * (W + GAP);
const idx = (col: number) => columnIndex(left(col) + 100, 100, W, GAP, 4);

describe('columnIndex（グリッド内の列番号を位置から求める）', () => {
  it('4列：先頭の行は 0,1,2,3', () => {
    expect([0, 1, 2, 3].map(idx)).toEqual([0, 1, 2, 3]);
  });
  it('最終行の2人を 2・3 列目に置いても、列番号は 1 と 2（個数順の 0,1 にならない）', () => {
    // 9人目は左端 228（2列目）、10人目は 456（3列目）
    expect(idx(1)).toBe(1);
    expect(idx(2)).toBe(2);
  });
  it('1列のとき・間隔が 0 以下の幅のときは 0', () => {
    expect(columnIndex(500, 0, 300, 24, 1)).toBe(0);
    expect(columnIndex(500, 0, 0, 0, 4)).toBe(0);
  });
  it('端数があっても四捨五入で正しい列になり、範囲外にならない', () => {
    expect(columnIndex(229.4, 0, W, GAP, 4)).toBe(1);
    expect(columnIndex(-30, 0, W, GAP, 4)).toBe(0);
    expect(columnIndex(5000, 0, W, GAP, 4)).toBe(3);
  });
});

describe('columnDelaySeconds（列番号 × 0.08s、最大 0.24s）', () => {
  it('0,1,2,3 列目 → 0, 0.08, 0.16, 0.24', () => {
    expect([0, 1, 2, 3].map(columnDelaySeconds).map((n) => Number(n.toFixed(2)))).toEqual([0, 0.08, 0.16, 0.24]);
  });
  it('それ以上でも 0.24 を超えない', () => {
    expect(columnDelaySeconds(7)).toBe(0.24);
  });
});
