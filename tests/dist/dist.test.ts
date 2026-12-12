import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { members } from '../../src/data/members';
import { products } from '../../src/data/products';
import { forbiddenWords, toneWords } from './forbidden-words';

const root = process.cwd();
const dist = path.join(root, 'dist');
const rawBase = process.env.BASE_PATH || '/';
const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = path.join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}
const TEXT = /\.(html|css|js|json|svg|txt|xml|webmanifest|map)$/i;
const read = (p: string) => readFileSync(p, 'utf8');

describe('dist（npm run build の後に実行）', () => {
  it('index.html が存在する', () => {
    expect(existsSync(path.join(dist, 'index.html'))).toBe(true);
  });

  const html = () => read(path.join(dist, 'index.html'));

  it('セクションが仕様の順に並ぶ（ヘッダー → ヒーロー → 事実の帯 → 顔の帯 → 私たち → これからつくるもの → 社員 → ノート → フッター）', () => {
    const h = html();
    const ids = ['site-header', 'hero', 'facts', 'faces', 'about', 'products', 'members', 'notes', 'site-footer'];
    const pos = ids.map((id) => h.indexOf(`id="${id}"`));
    expect(pos.every((p) => p >= 0)).toBe(true);
    expect([...pos].sort((a, b) => a - b)).toEqual(pos);
  });

  it('禁止語・口調が dist とソースの全テキストに含まれない', () => {
    const files = [
      ...walk(dist),
      ...walk(path.join(root, 'src')),
      ...walk(path.join(root, 'public')),
      ...walk(path.join(root, 'scripts')),
      path.join(root, 'README.md'),
    ].filter((f) => TEXT.test(f) || /\.(astro|ts|py|md|yml)$/.test(f));
    const hits: string[] = [];
    for (const f of files) {
      if (!existsSync(f)) continue;
      const text = read(f).toLowerCase();
      for (const w of forbiddenWords) if (text.includes(w.toLowerCase())) hits.push(`${f}: ${w.length}文字の禁止語`);
      for (const w of toneWords) if (text.includes(w)) hits.push(`${f}: ${w}`);
    }
    expect(hits).toEqual([]);
  });

  it('社名が「ぺんぎんラボ」で、旧表記「ペンギンラボ」が残っていない', () => {
    const files = [
      ...walk(dist).filter((f) => TEXT.test(f)),
      ...walk(path.join(root, 'src')),
      path.join(root, 'README.md'),
    ];
    for (const f of files) expect(read(f), f).not.toContain('ペンギンラボ');
    const h = html();
    expect(h).toMatch(/<title>ぺんぎんラボ/);
    expect(h).toMatch(/<span[^>]*>ぺんぎんラボ<[/]span>/);
    expect(h).toContain('© ' + new Date().getFullYear() + ' ぺんぎんラボ');
    expect(h).toContain(`AIの社員${members.length}名と代表で運営する小さな会社です。`);
  });

  it('旧ミッション・旧ヒーローの文言が、ビルド後の HTML とソース（src）に残っていない', () => {
    const files = [...walk(dist).filter((f) => /\.(html|css|js|json|svg|xml|webmanifest)$/i.test(f)), ...walk(path.join(root, 'src'))];
    const old = ['日常の面倒をなくす', '小さなWebアプリで解決', '開発の様子を見る', '開発中', 'ケロタ', '毎日の「めんどうだな」', '設立'];
    const hits: string[] = [];
    for (const f of files) {
      const t = read(f);
      for (const w of old) if (t.includes(w)) hits.push(`${f}: ${w}`);
    }
    expect(hits).toEqual([]);
  });

  it('確定版の文言：title・ヒーロー・事実の帯・これからつくるもの・社員紹介', () => {
    const h = html();
    const plain = h.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
    expect(h).toContain('<title>ぺんぎんラボ｜AIの社員と、会社をつくっています</title>');
    expect(h).toMatch(/<h1[^>]*>\s*<span[^>]*>AIの社員と、<\/span><span[^>]*>会社をつくっています<\/span>\s*<\/h1>/);
    expect(plain).toContain('Xでフォローする');
    expect(plain).toContain('noteを見る');
    expect(plain).toContain('Xでは平日1投稿、noteでは月2本を目標に発信しています');
    expect(plain).toContain('2026年10月に始動');
    expect(plain).toContain(`AIの社員${members.length}名と代表`);
    expect(plain).toContain(`公開サービス ${products.length}本（選定中）`);
    expect(plain).toContain('AIと一緒に、人の役に立つサービスをつくり、その過程を公開します。');
    expect(plain).toContain('最初のサービスを、いま選んでいます。');
    expect(plain).toContain('経歴とひとことは、キャラクターの設定です。実在の人物の経歴ではありません。');
    // 見出しとナビが食い違わない（サービス0本のあいだは「これからつくるもの」）
    expect(h).toMatch(/<h2 id="products-title"[^>]*>[\s\S]*?これからつくるもの/);
    expect(h).toContain('>これからつくるもの</span>');
    expect(h).not.toContain('>つくっているもの<');
    expect(h).toContain('>つくるもの</span>');
    expect((h.match(/class="member-card__tag"/g) ?? []).length).toBe(members.length);
  });

  it('ヒーローは motion の対象外（data-hero なし）。ヒーローと同じ領域は最初から見える', () => {
    const h = html();
    expect(h).not.toContain('data-hero');
    const hero = h.slice(h.indexOf('id="hero"'), h.indexOf('id="facts"'));
    expect(hero).not.toContain('data-reveal');
    expect(hero).toContain('hero__disc');
    expect(hero).toContain('members/penta-hero.webp');
  });

  it('title・description・OGP がある（og:image は絶対URL）', () => {
    const h = html();
    expect(h).toMatch(/<title>[^<]+<\/title>/);
    for (const key of ['name="description"', 'property="og:title"', 'property="og:description"']) {
      expect(h).toMatch(new RegExp(`<meta ${key} content="[^"]+"`));
    }
    expect(h).toMatch(/<meta property="og:image" content="https?:\/\/[^"]+\/ogp-v2\.png"/);
    expect(h).not.toMatch(/\/ogp\.png/); // 古い名前（キャッシュされた画像）を参照しない
    expect(h).toContain('name="twitter:card" content="summary_large_image"');
  });

  it('すべての img に alt がある。意味のある画像は空でなく、装飾（顔の帯・コンコの絵）だけ alt=""', () => {
    const imgs = html().match(/<img\b[^>]*>/g) ?? [];
    expect(imgs.length).toBeGreaterThanOrEqual(members.length);
    let decorative = 0;
    for (const tag of imgs) {
      expect(tag).toMatch(/\balt="[^"]*"/);
      if (/\balt=""/.test(tag)) decorative++;
      else expect(tag).toMatch(/\balt="[^"]+"/);
    }
    expect(decorative).toBe(members.length + 1); // 顔の帯 + 選定中カードのコンコ
  });

  it('/ で始まる src・href・CSS の url() が base で始まり、参照先が実在する', () => {
    const refs: string[] = [];
    const h = html();
    for (const m of h.matchAll(/\b(?:src|href)="(\/[^"]*)"/g)) refs.push(m[1]);
    for (const f of walk(dist).filter((f) => f.endsWith('.css'))) {
      for (const m of read(f).matchAll(/url\(\s*["']?(\/[^"')]+)/g)) refs.push(m[1]);
    }
    expect(refs.length).toBeGreaterThan(0);
    for (const ref of refs) {
      expect(ref.startsWith(base), ref).toBe(true);
      const rel = decodeURIComponent(ref.slice(base.length).split(/[?#]/)[0]);
      const target = path.join(dist, rel);
      const ok = rel === '' || rel.endsWith('/') ? existsSync(path.join(target, 'index.html')) : existsSync(target);
      expect(ok, ref).toBe(true);
    }
  });

  it('外部スクリプト・計測タグがない', () => {
    const h = html();
    expect(h).not.toMatch(/<script\b[^>]*\bsrc="https?:/i);
    expect(h).not.toMatch(/googletagmanager|google-analytics|gtag\(|plausible|clarity\.ms|hotjar/i);
  });

  // <script> は「js-motion を付けるインライン」と「自社バンドルの module」だけ許可する
  const scripts = () =>
    [...html().matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].map((m) => ({ attrs: m[1], body: m[2] }));

  it('<script> は js-motion のインラインと自社バンドルだけ（外部 URL は禁止）', () => {
    const list = scripts();
    expect(list.length).toBeGreaterThan(0);
    for (const { attrs, body } of list) {
      const src = attrs.match(/\bsrc="([^"]*)"/)?.[1];
      if (src) {
        expect(src.startsWith(base), src).toBe(true); // 自社バンドル（base 始まり）
        expect(existsSync(path.join(dist, decodeURIComponent(src.slice(base.length).split(/[?#]/)[0]))), src).toBe(true);
      } else if (/\btype="module"/.test(attrs)) {
        // Astro が小さなバンドルをインライン化した場合
        expect(body).not.toMatch(/<script/i);
      } else {
        expect(body).toContain("classList.add('js-motion')");
        expect(body).not.toMatch(/https?:\/\//);
      }
    }
  });

  it('head に js-motion のインラインスクリプトがあり、reduced-motion を見て、1.5秒の保険がある', () => {
    const inline = scripts().find((s) => !/\bsrc=/.test(s.attrs) && s.body.includes("classList.add('js-motion')"));
    expect(inline).toBeTruthy();
    const body = inline!.body;
    expect(body).toContain('(prefers-reduced-motion: reduce)');
    expect(body).toMatch(/setTimeout\([\s\S]*classList\.remove\('js-motion'\)[\s\S]*1500\)/);
    expect(body).toContain('__jsMotionTimer');
    const h = html();
    expect(h.indexOf("classList.add('js-motion')")).toBeLessThan(h.indexOf('</head>'));
  });

  it('data-reveal が付いている（見出し・カード）。最初の画面にかかるヒーロー・事実の帯・顔の帯には付けない', () => {
    const h = html();
    const count = (re: RegExp) => (h.match(re) ?? []).length;
    expect(count(/\bdata-reveal(?=[\s>=])/g)).toBeGreaterThanOrEqual(4 + 4 + members.length); // 見出し4 + 説明 + カード
    expect(count(/\bdata-reveal="card"/g)).toBeGreaterThanOrEqual(4 + members.length + 1); // 行動指針4 + 社員 + 選定中カード
    const top = h.slice(h.indexOf('id="hero"'), h.indexOf('id="about"')); // ヒーロー〜顔の帯
    expect(top).toContain('id="facts"');
    expect(top).toContain('id="faces"');
    expect(top).not.toContain('data-reveal');
    // 顔の帯：丸は装飾（リンクなし）、section に aria-label なし
    const faces = h.slice(h.indexOf('id="faces"'), h.indexOf('id="about"'));
    expect(faces).not.toMatch(/aria-label/);
    expect((faces.match(/<a /g) ?? []).length).toBe(1);
    // 社員カードすべてが対象
    expect(count(/<li class="member-card"[^>]*data-reveal="card"/g)).toBe(members.length);
  });

  it('隠す CSS は .js-motion の下に1か所だけで、HTML 本文は隠れていない', () => {
    const css = walk(dist)
      .filter((f) => f.endsWith('.css'))
      .map(read)
      .join('\n');
    const hiding = css.match(/[^{}]*\[data-reveal\][^{}]*\{[^}]*opacity:\s*0[^}]*\}/g) ?? [];
    expect(hiding.length).toBe(1);
    expect(hiding[0]).toMatch(/\.js-motion/);
    // js-motion が付いていない HTML の状態で、opacity:0 を直接かけるルールが他に無い
    const html0 = html();
    expect(html0).not.toMatch(/<html[^>]*class="[^"]*js-motion/);
    expect(html0).not.toMatch(/data-(?:reveal|hero)[^>]*style="[^"]*opacity:\s*0/);
    // ヒーローは隠さない：隠すルールに data-hero を含めない
    expect(hiding[0]).not.toContain('data-hero');
    expect(css).not.toContain('data-hero');
  });

  it('motion のバンドルが dist に出ていて、reduced-motion の早期 return とホバーの影を CSS 変数から取る処理を含む', () => {
    const js = [
      ...walk(dist)
        .filter((f) => f.endsWith('.js'))
        .map(read),
      html(), // 小さなバンドルは HTML にインライン化されることがある
    ].join('\n');
    expect(js).toContain('prefers-reduced-motion: reduce');
    expect(js).toContain('__jsMotionTimer');
    expect(js).toContain('--shadow-card-hover');
  });

  it('motion のバンドルは、保険のタイマーが先に働いて js-motion が外れていたら動きを付けない', () => {
    const js = [
      ...walk(dist)
        .filter((f) => f.endsWith('.js'))
        .map(read),
      html(),
    ].join('\n');
    expect(js).toMatch(/contains\([`"']js-motion[`"']\)/);
  });

  // ---- 仕上げ（A）----
  const cssAll = () =>
    walk(dist)
      .filter((f) => f.endsWith('.css'))
      .map(read)
      .join('\n');
  const norm = (s: string) => s.replace(/\s+/g, '');

  it('社員グリッド：基本2列、1024px〜は4列で、最終行（2人）は2・3列目に置く', () => {
    const css = norm(cssAll());
    // 基本（スマホ・タブレット）は2列
    // 圧縮でプロパティの順番が入れ替わるので、順番に依存しない書き方にする
    expect(css).toMatch(/\.member-grid[^{]*\{(?=[^}]*display:grid)[^}]*grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
    // 1024px〜は4列（圧縮後は (width>=1024px) の形になる）
    expect(css).toMatch(/@media\((?:min-width:|width>=)1024px\)\{[^@]*?\.member-grid[^{]*\{[^}]*grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/);
    // 3列は使わない
    expect(css).not.toMatch(/\.member-grid[^{]*\{[^}]*repeat\(3,/);
    // 最終行の2人は 2列目・3列目
    expect(css).toMatch(/:nth-child\(4n\+1\):nth-last-child\(2\)\{grid-column:2\}/);
    expect(css).toMatch(/:nth-child\(4n\+2\):last-child\{grid-column:3\}/);
    // 旧ルール（奇数人目を1列目から広げる）が残っていない
    expect(css).not.toMatch(/:last-child:nth-child\(odd\)/);
  });

  it('社員カードの画像枠は 320px までで中央寄せ（2列のとき拡大してぼやけない）', () => {
    const css = norm(cssAll());
    expect(css).toMatch(/\.member-card__img[^{]*\{[^}]*max-width:320px/);
    expect(css).toMatch(/\.member-card__img[^{]*\{[^}]*margin-inline:auto/);
  });

  it('社員カードの文字：1字だけの行を防ぐ指定と、役職チップの角丸（2行でも楕円にならない）', () => {
    const css = norm(cssAll());
    expect(css).toMatch(/\.member-card__tagline[^{]*\{[^}]*text-wrap:pretty/);
    expect(css).toMatch(/\.member-card__career[^{]*\{[^}]*text-wrap:pretty/);
    expect(css).toMatch(/\.member-card__role[^{]*\{[^}]*border-radius:14px/);
  });

  it('スキップリンクが body の先頭にあり、main#main へ飛ぶ', () => {
    const h = html();
    expect(h).toMatch(/<body[^>]*>\s*<a class="skip-link" href="#main"[^>]*>本文へ移動<\/a>/);
    expect(h).toMatch(/<main id="main"/);
    expect(h.indexOf('class="skip-link"')).toBeLessThan(h.indexOf('id="site-header"'));
    expect(norm(cssAll())).toMatch(/\.skip-link:focus\{top:/);
  });

  it('記事リストのフォーカス枠は内側に引いてある（overflow:hidden で切れない）', () => {
    expect(norm(cssAll())).toMatch(/\.article[^{:]*:focus-visible[^{]*\{[^}]*outline-offset:-4px/);
  });

  it('足あとの色は飾り用トークン（背景 bg-alt の上でも見える）', () => {
    const css = cssAll();
    expect(css).toMatch(/--color-ornament:\s*#c9b8a0/i);
    expect(norm(css)).toMatch(/\.paw[^{]*\{[^}]*color:var\(--color-ornament\)/);
  });

  it('色の変化に transition（動きを減らす設定のときは付けない）', () => {
    const css = norm(cssAll());
    expect(css).toMatch(/@media\(prefers-reduced-motion:no-preference\)\{[^@]*?\.btn\{transition:background-color[^}]*\}/);
    expect(css).toMatch(/\.btn:active\{background:var\(--color-accent-active\)\}/);
  });

  it('404 ページ：トップへ戻るボタン・noindex・ヘッダーとフッター・スキップ先', () => {
    const p = path.join(dist, '404.html');
    expect(existsSync(p)).toBe(true);
    const h = read(p);
    expect(h).toContain('ページが見つかりません');
    expect(h).toContain('トップへもどる');
    expect(h).toMatch(new RegExp(`<a class="btn" href="${base}"[^>]*>トップへもどる`));
    expect(h).toContain('<meta name="robots" content="noindex"');
    expect(h).not.toContain('rel="canonical"');
    expect(h).toContain('id="site-header"');
    expect(h).toContain('id="site-footer"');
    expect(h).toMatch(/<main id="main"/);
    expect(h).toContain('class="skip-link"');
    // ヘッダーのページ内リンクは、トップのパス付き（404 のまま # に飛ぶと何も起きない）
    expect(h).toContain(`href="${base}#about"`);
    expect((h.match(/<h1\b/g) ?? []).length).toBe(1);
    // 参照先が実在する
    for (const m of h.matchAll(/\b(?:src|href)="(\/[^"]*)"/g)) {
      expect(m[1].startsWith(base), m[1]).toBe(true);
      const rel = decodeURIComponent(m[1].slice(base.length).split(/[?#]/)[0]);
      const target = path.join(dist, rel);
      expect(rel === '' ? existsSync(path.join(dist, 'index.html')) : existsSync(target), m[1]).toBe(true);
    }
  });

  it('favicon 一式：SVG・ICO・apple-touch-icon（180px）・manifest が head にあり、実在する', () => {
    const h = html();
    expect(h).toMatch(new RegExp(`<link rel="icon" href="${base}favicon\\.ico" sizes="32x32"`));
    expect(h).toMatch(new RegExp(`<link rel="icon" type="image/svg\\+xml" href="${base}favicon\\.svg"`));
    expect(h).toMatch(new RegExp(`<link rel="apple-touch-icon" href="${base}apple-touch-icon\\.png"`));
    expect(h).toMatch(new RegExp(`<link rel="manifest" href="${base}site\\.webmanifest"`));
    for (const f of ['favicon.svg', 'favicon.ico', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'site.webmanifest']) {
      expect(existsSync(path.join(dist, f)), f).toBe(true);
    }
    const png = (f: string) => readFileSync(path.join(dist, f));
    for (const [f, size] of [['apple-touch-icon.png', 180], ['icon-192.png', 192], ['icon-512.png', 512]] as const) {
      const b = png(f);
      expect(b.subarray(1, 4).toString('latin1'), f).toBe('PNG');
      expect(b.readUInt32BE(16), f).toBe(size);
      expect(b.readUInt32BE(20), f).toBe(size);
    }
    // ICO は先頭 4 バイトが 00 00 01 00
    expect([...readFileSync(path.join(dist, 'favicon.ico')).subarray(0, 4)]).toEqual([0, 0, 1, 0]);
  });

  it('site.webmanifest は JSON として読め、アイコンが実在する', () => {
    const m = JSON.parse(read(path.join(dist, 'site.webmanifest')));
    expect(m.name).toBe('ぺんぎんラボ');
    expect(m.icons.length).toBeGreaterThanOrEqual(2);
    for (const icon of m.icons) expect(existsSync(path.join(dist, icon.src)), icon.src).toBe(true);
  });

  it('OGP：og:image:alt / twitter:image:alt がある', () => {
    const h = html();
    expect(h).toMatch(/<meta property="og:image:alt" content="[^"]+"/);
    expect(h).toMatch(/<meta name="twitter:image:alt" content="[^"]+"/);
  });

  it('ヘッダーはスマホ用の短い名前と正式名の両方を持つ', () => {
    const h = html();
    for (const t of ['私たち', 'つくるもの', '社員', 'ノート']) expect(h).toContain(`>${t}</span>`);
    expect(h).toContain('>私たちについて</span>');
  });

  it('OGP 画像 ogp-v2.png が 1200x630・300KB 以下（内容の検査は scripts/make_ogp.py が撮影時に行う）', () => {
    const p = path.join(dist, 'ogp-v2.png');
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeLessThanOrEqual(300 * 1024);
    const buf = readFileSync(p);
    expect(buf.readUInt32BE(16)).toBe(1200);
    expect(buf.readUInt32BE(20)).toBe(630);
  });

  it('OGP の alt に見出しの文言が入っている', () => {
    const h = html();
    expect(h).toContain('『AIの社員と、会社をつくっています』の文字');
  });

  it('ヒーロー用の透過ペンタ：400x400・アルファあり・80KB 以下・社員カードの penta.webp は別ファイル', () => {
    const p = path.join(dist, 'members', 'penta-hero.webp');
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeLessThanOrEqual(80 * 1024);
    const b = readFileSync(p);
    expect(b.subarray(0, 4).toString('latin1')).toBe('RIFF');
    expect(b.subarray(8, 12).toString('latin1')).toBe('WEBP');
    // 拡張形式（VP8X）の flags の 0x10 がアルファあり。幅・高さは 24 ビットで「値-1」
    expect(b.subarray(12, 16).toString('latin1')).toBe('VP8X');
    expect(b[20] & 0x10).toBe(0x10);
    expect(b.readUIntLE(24, 3) + 1).toBe(400);
    expect(b.readUIntLE(27, 3) + 1).toBe(400);
    expect(existsSync(path.join(dist, 'members', 'penta.webp'))).toBe(true);
  });

  it('ヒーローの円は --color-accent-soft、ボタンは既存トークンだけ（色コードの直書きがない）', () => {
    const css = cssAll();
    expect(norm(css)).toMatch(/\.hero__disc[^{]*\{[^}]*background:var\(--color-accent-soft\)/);
    expect(norm(css)).toMatch(/\.btn--secondary\{[^}]*color:var\(--color-accent\)/);
  });

  it('ヘッダーのスマホのリンクは 44px 以上（min-width と min-height）', () => {
    const css = norm(cssAll());
    expect(css).toMatch(/\.nav[^{]*a[^{]*\{[^}]*min-width:44px/);
    expect(css).toMatch(/\.nav[^{]*a[^{]*\{[^}]*min-height:44px/);
  });
});
