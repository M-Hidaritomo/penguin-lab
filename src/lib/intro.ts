/**
 * ヒーローの説明文と meta description の本文。社員数・サービス数から作る（手で書き換えない）。
 * 0本のあいだは「選定中で、まだ公開していません」。1本以上のときは仮の文（誇張しない）。
 * ※1本以上の文は仮。公開時にホロが確定する。
 */
export function introText(memberCount: number, productCount: number): string {
  const company = `AIの社員${memberCount}名と代表で運営する小さな会社です。`;
  if (productCount === 0) {
    return `${company}最初のサービスは選定中で、まだ公開していません。選ぶ過程も、うまくいかなかったことも、XとnoteでAIで何かをつくる人と共有します。`;
  }
  return `${company}最初のサービスを公開しました。つくる過程も、うまくいかなかったことも、XとnoteでAIで何かをつくる人と共有しています。`;
}
