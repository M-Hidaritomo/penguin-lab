export const mission = {
  body: 'AIと一緒に、人の役に立つサービスをつくり、その過程を公開します。',
};

export type Principle = { no: number; title: string; body: string };

export const principles: readonly Principle[] = [
  { no: 1, title: '面倒を見つける', body: '機能の前に「誰のどんな面倒か」を言葉にします。' },
  { no: 2, title: '小さく出す', body: '完璧より公開。まず出して、反応から学びます。' },
  { no: 3, title: 'お金をかけない', body: '無料枠の中で工夫します。' },
  { no: 4, title: '正直に発信する', body: '誇張しません。うまくいかなかったことも学びとして共有します。' },
];

// 事実の帯。「始動」と書く（法人登記があると読まれる言い方は避ける）。
// 社員数・公開サービス数は手で書かず、members.length / products.length から作る（src/lib/facts.ts）。
// サービスを公開したとき、または社員数が変わったときに CEO が見直す（ホロのチェック）。
export const startedFact = '2026年10月に始動';

// 「つくっているもの」が空のときの3ステップ。prepCurrent は「いま」の位置（0 始まり）。ここ1か所で変える
export const prepSteps = ['調べる', '選ぶ', 'つくって公開'] as const;
export const prepCurrent = 0;
