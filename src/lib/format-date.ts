const JST_OFFSET_MS = 9 * 60 * 60 * 1000;

/** ISO 8601 を JST の「2026.10.10」形式にする。Intl・実行環境のタイムゾーンには頼らない。 */
export function formatJaDate(iso: string): string {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return '';
  const d = new Date(t + JST_OFFSET_MS);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}.${p(d.getUTCMonth() + 1)}.${p(d.getUTCDate())}`;
}
