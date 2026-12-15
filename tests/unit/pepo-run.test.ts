import { describe, expect, it } from 'vitest';
import { GROUND, JUMP, RUN_BOB, bob, clampDt, hit, jump, newGame, runFrame, sprite, step } from '../../src/lib/pepo-run';

const FRAME = 1 / 60;

describe('ペポ ラン：ジャンプ', () => {
  it('地面から1回、空中でもう1回（二段ジャンプ）。3回目は効かない', () => {
    const g = newGame();
    expect(jump(g)).toBe(true);
    expect(g.vy).toBe(JUMP);
    step(g, FRAME, () => 0.5);
    expect(jump(g)).toBe(true);
    expect(g.vy).toBeCloseTo(JUMP * 0.85);
    expect(jump(g)).toBe(false);
    expect(g.jumps).toBe(2);
  });

  it('着地すると、また2回跳べる', () => {
    const g = newGame();
    jump(g);
    for (let i = 0; i < 60; i++) step(g, FRAME, () => 0.5);
    expect(g.y).toBe(0);
    expect(g.jumps).toBe(0);
  });

  it('ジャンプは画面の外に出ない（二段でも上の端より下）', () => {
    const g = newGame();
    jump(g);
    let top = 0;
    for (let i = 0; i < 90; i++) {
      step(g, FRAME, () => 0.5);
      if (i === 12) jump(g);
      top = Math.min(top, g.y);
    }
    expect(GROUND - 76 + top).toBeGreaterThan(0); // 絵の高さ 76px
  });
});

describe('ペポ ラン：時間', () => {
  it('経過時間はマイナスにしない（最初のコマの時刻が押した時刻より前でも止まらない。2026-12-15 の不具合）', () => {
    expect(clampDt(100, 130)).toBe(0);
    expect(clampDt(116, 100)).toBeCloseTo(0.016);
    expect(clampDt(1000, 0)).toBeCloseTo(1 / 30); // タブを離れて戻っても一気に進めない
  });

  it('走る絵は 1〜4 だけ（run0 にならない）', () => {
    for (const t of [-0.05, 0, 0.1, 0.25, 0.35, 12.34]) expect([1, 2, 3, 4]).toContain(runFrame(t));
    expect([0, 0.1, 0.2, 0.3, 0.4].map(runFrame)).toEqual([1, 2, 3, 4, 1]);
  });
});

describe('ペポ ラン：絵の選び方', () => {
  it('待つ→正面、ぶつかった→ERROR、空中→ジャンプ／二段、地面→走る', () => {
    const g = newGame();
    expect(sprite('ready', g)).toBe('front');
    expect(sprite('over', g)).toBe('error');
    expect(sprite('play', g)).toBe('run1');
    g.y = -10;
    g.jumps = 1;
    expect(sprite('play', g)).toBe('jump');
    g.jumps = 2;
    expect(sprite('play', g)).toBe('jump2');
  });
});

describe('ペポ ラン：当たり判定とバグ', () => {
  it('四角どうしが重なったら当たり、辺が触れるだけなら当たらない', () => {
    expect(hit({ x: 0, y: 0, w: 10, h: 10 }, { x: 5, y: 5, w: 10, h: 10 })).toBe(true);
    expect(hit({ x: 0, y: 0, w: 10, h: 10 }, { x: 10, y: 0, w: 5, h: 5 })).toBe(false);
  });

  it('跳ばないと、数秒でバグにぶつかってアウト', () => {
    const g = newGame();
    let out = false;
    for (let i = 0; i < 60 * 5 && !out; i++) out = step(g, FRAME, () => 0.5);
    expect(out).toBe(true);
    expect(g.dist).toBeGreaterThan(0);
  });

  it('近づいたバグを跳べば、よけ続けられる（遊べる難しさ）', () => {
    const g = newGame();
    let out = false;
    for (let i = 0; i < 60 * 20 && !out; i++) {
      // バグがペポの少し先（跳んでから 0.05〜0.2 秒で届くところ）に来たら跳ぶ
      if (g.y === 0 && g.bugs.some((b) => b.x > 96 + g.speed * 0.05 && b.x < 96 + g.speed * 0.2)) jump(g);
      out = step(g, FRAME, () => 0.5);
    }
    expect(out).toBe(false);
    expect(Math.floor(g.dist)).toBeGreaterThan(150);
  });
});

describe('ペポ ラン：走るときの上下', () => {
  it('両足がそろう②④だけ持ち上げる。①③・空中・待つ・ERROR はそのまま', () => {
    const g = newGame();
    expect([0, 0.1, 0.2, 0.3].map((t) => ((g.t = t), bob('play', g)))).toEqual([0, -RUN_BOB, 0, -RUN_BOB]);
    g.t = 0.1;
    expect(bob('ready', g)).toBe(0);
    expect(bob('over', g)).toBe(0);
    g.y = -10;
    expect(bob('play', g)).toBe(0);
  });
});
