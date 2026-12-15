// ミニゲーム「ペポ ラン」の計算（描くのは components/PepoRun.astro）。見本 docs/design/mockups/website-dot/f-pepo-run.html
// 体力なし・ぶつかったらアウト・操作はジャンプだけ（空中でもう1回＝二段ジャンプ）

export const W = 720;
export const H = 260;
export const GROUND = H - 28;
export const P = { x: 64, w: 44, h: 64 }; // ペポの当たり判定の大きさ（絵より少し小さく）
export const G = 2600; // 重力（px/秒²）
export const JUMP = -640; // ジャンプの初速（px/秒）。1回で約 80px、二段で約 135px 上がる
export const BUG_SIZE = 32;

export type Box = { x: number; y: number; w: number; h: number };
export type Bug = { x: number; w: number; h: number };
export type State = 'ready' | 'play' | 'over';
export type Game = {
  y: number; // 地面からの高さ（上がマイナス）
  vy: number;
  jumps: number; // 地面を離れてから跳んだ回数
  bugs: Bug[];
  speed: number; // px/秒
  dist: number; // スコア
  next: number; // 次のバグまでの秒数
  t: number; // 走った時間（走る絵のコマ送り用）
};

export function newGame(): Game {
  return { y: 0, vy: 0, jumps: 0, bugs: [], speed: 300, dist: 0, next: 0.9, t: 0 };
}

export function hit(a: Box, b: Box): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

export function jump(g: Game): boolean {
  if (g.jumps >= 2) return false;
  g.vy = g.jumps === 0 ? JUMP : JUMP * 0.85;
  g.jumps++;
  return true;
}

// 最初のコマの時刻は START を押した時刻より前のことがあるので、0 未満にしない。タブを離れたあとも一気に進めない
export function clampDt(now: number, last: number): number {
  return Math.max(0, Math.min((now - last) / 1000, 1 / 30));
}

// 走る4コマを1秒に10コマで繰り返す
export function runFrame(t: number): 1 | 2 | 3 | 4 {
  return (1 + (((Math.floor(t * 10) % 4) + 4) % 4)) as 1 | 2 | 3 | 4;
}

export function sprite(st: State, g: Game): string {
  if (st === 'over') return 'error';
  if (st !== 'play') return 'front';
  if (g.y < 0) return g.jumps >= 2 ? 'jump2' : 'jump';
  return `run${runFrame(g.t)}`;
}

// 走る②④（両足がそろうコマ）は体を少し持ち上げて描く。絵は4コマとも体の高さが同じなので、ここで上下させる
export const RUN_BOB = 3;
export function bob(st: State, g: Game): number {
  const s = sprite(st, g);
  return s === 'run2' || s === 'run4' ? -RUN_BOB : 0;
}

// 1コマ進める。バグにぶつかったら true
export function step(g: Game, dt: number, rand: () => number = Math.random): boolean {
  g.t += dt;
  g.vy += G * dt;
  g.y = Math.min(0, g.y + g.vy * dt);
  if (g.y === 0 && g.vy > 0) {
    g.vy = 0;
    g.jumps = 0;
  }
  g.speed += 6 * dt;
  g.dist += (g.speed * dt) / 40;
  g.next -= dt;
  if (g.next <= 0) {
    g.bugs.push({ x: W, w: BUG_SIZE, h: BUG_SIZE });
    g.next = 0.75 + rand() * 1.1 - Math.min(g.speed - 300, 300) / 1000;
  }
  for (const b of g.bugs) b.x -= g.speed * dt;
  g.bugs = g.bugs.filter((b) => b.x > -40);
  // 足もとと横を少し甘くして、理不尽なアウトを減らす
  const me = { x: P.x + 8, y: GROUND - P.h + g.y + 6, w: P.w - 16, h: P.h - 10 };
  return g.bugs.some((b) => hit(me, { x: b.x + 4, y: GROUND - b.h + 4, w: b.w - 8, h: b.h - 4 }));
}
