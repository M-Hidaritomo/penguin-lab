import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { companyWords, forbiddenWords, toneWords } from './forbidden-words';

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

  it('アイコン一式が dist にある', () => {
    for (const f of ['favicon.ico', 'favicon-32.png', 'apple-touch-icon.png']) {
      expect(existsSync(path.join(dist, f)), f).toBe(true);
    }
  });

  // Astro のスコープ属性（data-astro-cid-xxx）を外して、文言をそのまま探せるようにする
  const html = () => read(path.join(dist, 'index.html')).replace(/ data-astro-cid-[a-z0-9]+/g, '');

  it('ヘッダーのロゴはドット絵のペンギン（docs/design/logo/v7）', () => {
    expect(existsSync(path.join(dist, 'brand/logo-mark.svg'))).toBe(true);
    const header = html().match(/<header[\s\S]*?<\/header>/)?.[0] ?? '';
    expect(header).toContain(`src="${base}brand/logo-mark.svg"`);
    expect(header).toContain('ぺんぎんラボ');
  });

  it('キャラ（研究員・ペポ）を出さない。研究員の欄も絵のファイルも無い（2026-12-14）', () => {
    const h = html();
    expect(h).not.toContain('id="members"');
    expect(h).not.toContain('members/');
    expect(h).not.toContain('penta');
    expect(existsSync(path.join(dist, 'members'))).toBe(false);
  });

  it('「やっていること」は出さない（2026-12-13）', () => {
    expect(html()).not.toContain('id="doing"');
  });

  it('作品はヒーローの直後で、仕様の順に並ぶ', () => {
    const h = html();
    expect(h).toContain('href="#products"');
    const ids = ['site-header', 'main', 'hero', 'products', 'notes', 'site-footer'];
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
      const raw = read(f); // 大文字・小文字を区別する（"forceObject" などの中の ceo を拾わない）
      for (const w of companyWords) if (raw.includes(w)) hits.push(`${f}: ${w}`);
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
    expect(h).toContain('<title>ぺんぎんラボ</title>');
    expect(h).toContain('© ' + new Date().getFullYear() + ' ぺんぎんラボ');
  });

  it('仕様4章の文言・スキップリンクがある', () => {
    const h = html();
    for (const t of [
      'つくりたいものを、つくって出す。小さなゲームやツールを作っているところです。',
      '<h1 id="hero-title">ぺんぎんラボ</h1>',
      'つくりたいものを、つくって出す。</p>',
      '小さなゲームやツールを作っています。できたものから、ここで公開します。',
      'property="og:image:alt" content="ぺんぎんラボ つくりたいものを、つくって出す。"',
      'href="#main"',
    ]) expect(h, t).toContain(t);
  });

  it('title・description・OGP がある（og:image は絶対URL）', () => {
    const h = html();
    expect(h).toMatch(/<title>[^<]+<\/title>/);
    for (const key of ['name="description"', 'property="og:title"', 'property="og:description"']) {
      expect(h).toMatch(new RegExp(`<meta ${key} content="[^"]+"`));
    }
    expect(h).toMatch(/<meta property="og:image" content="https?:\/\/[^"]+\/ogp\.png"/);
    expect(h).toContain('name="twitter:card" content="summary_large_image"');
  });

  it('すべての img に alt がある。飾り（ロゴ・準備中のビーカー）は空', () => {
    const imgs = html().match(/<img\b[^>]*>/g) ?? [];
    for (const tag of imgs) expect(tag).toMatch(/\balt="[^"]*"/);
    expect(imgs.filter((t) => /alt=""/.test(t))).toHaveLength(2);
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
    // 出してよい JS は HP 自身のゲーム（ペポ ラン）だけ（2026-12-15。それまでは JS を出さない方針）
    const scripts = h.match(/<script\b[^>]*>/gi) ?? [];
    expect(scripts.length).toBeGreaterThan(0);
    for (const tag of scripts) {
      expect(tag).toMatch(/type="module"/);
      const src = tag.match(/\bsrc="([^"]*)"/)?.[1];
      if (src) expect(src.startsWith(`${base}_astro/`), src).toBe(true);
    }
  });

  it('ヒーローにミニゲーム「ペポ ラン」があり、8枚の絵が dist にある（2026-12-15）', () => {
    const h = html();
    const hero = h.slice(h.indexOf('id="hero"'), h.indexOf('id="products"'));
    expect(hero).toContain('data-pepo-run');
    expect(hero).toContain('ペポ ラン');
    expect(hero.indexOf('data-pepo-run')).toBeLessThan(hero.indexOf('X を見る'));
    const sprites: Record<string, string> = JSON.parse((h.match(/data-sprites="([^"]*)"/)?.[1] ?? '{}').replaceAll('&quot;', '"'));
    expect(Object.keys(sprites)).toHaveLength(8);
    for (const src of Object.values(sprites)) {
      expect(src.startsWith(base), src).toBe(true);
      expect(existsSync(path.join(dist, src.slice(base.length))), src).toBe(true);
    }
  });

  it('OGP 画像が 1200x630・300KB 以下', () => {
    const p = path.join(dist, 'ogp.png');
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeLessThanOrEqual(300 * 1024);
    const buf = readFileSync(p);
    expect(buf.readUInt32BE(16)).toBe(1200);
    expect(buf.readUInt32BE(20)).toBe(630);
  });
});
