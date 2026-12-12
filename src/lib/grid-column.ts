/**
 * グリッド内の列番号（0 始まり）を、実際の位置から求める。
 * 最終行だけ列を指定して中央寄せにしているグリッド（社員カードの 4・4・2）でも、
 * 「何番目の子か」ではなく「何列目に置かれたか」で数えられる。
 *
 * @param offsetLeft 対象の左端（親の基準）
 * @param firstLeft 先頭の子の左端（先頭の子は必ず 0 列目）
 * @param trackWidth 1列の幅
 * @param gap 列の間隔
 * @param cols 列数（gridTemplateColumns から数えたもの）
 */
export function columnIndex(offsetLeft: number, firstLeft: number, trackWidth: number, gap: number, cols: number): number {
  const step = trackWidth + gap;
  if (!(step > 0) || cols <= 1) return 0;
  const col = Math.round((offsetLeft - firstLeft) / step);
  return Math.min(Math.max(col, 0), cols - 1);
}

/** 列ごとの遅れ（列番号 × 0.08s、最大 0.24s） */
export function columnDelaySeconds(col: number): number {
  return Math.min(col * 0.08, 0.24);
}
