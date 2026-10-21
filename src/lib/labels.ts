/**
 * 「つくっているもの」セクションの名前。見出しとヘッダーのナビで同じ名前を使う（食い違わせない）。
 * サービスが0本のあいだは「これからつくるもの」、1本以上になったら「つくっているもの」。
 */
export function productsLabel(productCount: number): string {
  return productCount === 0 ? 'これからつくるもの' : 'つくっているもの';
}
