// テスト環境：本番（GitHub Pages の /penguin-lab/）と同じ中身を組み立て、テストしてから、この PC で表示する。
// --host なので、同じ Wi-Fi のスマホからも「Network」の URL で見られる。止めるときは Ctrl+C
import { execSync } from 'node:child_process';

const env = { ...process.env, BASE_PATH: '/penguin-lab/', SITE_ORIGIN: 'https://m-hidaritomo.github.io' };
const run = (cmd) => execSync(cmd, { stdio: 'inherit', env });

run('npx vitest run');
run('npx astro build');
run('npx vitest run --config vitest.dist.config.ts');
console.log('\nテスト環境: http://localhost:4321/penguin-lab/ を開いてください\n');
// Astro はプレビューを1つしか動かせないので、前のが残っていたら止める（無ければ何もしない）
try {
  execSync('npx astro preview stop', { stdio: 'ignore', env });
} catch {
  // 動いていなければ失敗するが、問題ない
}
run('npx astro preview --host --port 4321');
