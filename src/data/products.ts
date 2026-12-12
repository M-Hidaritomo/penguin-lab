// url が空の作品は「準備中」として出す（2026-12-13 オーナー決定）。公開したら url を入れる
export type Product = { name: string; summary: string; url: string };

export const products: readonly Product[] = [
  {
    name: 'ぺんぎんタイピング（仮）',
    summary: 'かなを行ごとに、ステージで少しずつ練習できるタイピングです。',
    url: '',
  },
];
