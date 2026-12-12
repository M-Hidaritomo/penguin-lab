export type Fact = {
  /** 数字の前の文字 */
  before: string;
  /** 強調する数字（なければ省略） */
  strong?: string;
  /** 数字の後の文字 */
  after: string;
};

/** 帯の文字をひとつながりにしたもの（テスト・読み上げの確認用） */
export function factText(f: Fact): string {
  return `${f.before}${f.strong ?? ''}${f.after}`;
}

/**
 * 事実の帯の3項目。社員数・公開サービス数は引数（members.length / products.length）から作る。
 * 0本のとき「公開サービス 0本（選定中）」、1本以上のとき「公開サービス n本」。
 */
export function buildFacts(opts: { started: string; memberCount: number; productCount: number }): Fact[] {
  const { started, memberCount, productCount } = opts;
  return [
    { before: started, after: '' },
    { before: `AIの社員${memberCount}名と代表`, after: '' },
    productCount === 0
      ? { before: '公開サービス ', strong: '0', after: '本（選定中）' }
      : { before: '公開サービス ', strong: String(productCount), after: '本' },
  ];
}
