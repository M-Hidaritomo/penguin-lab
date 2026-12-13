export type Member = {
  id: string; // ドット絵 public/pixel/<id>.svg と一致（docs/design/mockups/website-rich/pixel/build_pixels.py で作る）
  name: string;
  animal: string;
  word: string; // ひとこと（docs/design/characters/settings.md の性格から）
  color: string; // 名札の丸の色（キャラのイメージカラー）
};

// 並びは仕様 docs/product/website-spec.md 5章。scripts/make_images.py の IDS と同じ順
export const members: readonly Member[] = [
  { id: 'penta', name: 'ペンタ', animal: 'ペンギン', word: 'マイペースでのんびり', color: '#2B3557' },
  { id: 'konko', name: 'コンコ', animal: '白狐', word: 'しっかり者の世話焼き', color: '#C8323C' },
  { id: 'poko', name: 'ポコ', animal: 'タヌキ', word: '工作好きの発明家', color: '#8A6440' },
  { id: 'hime', name: 'ヒメ', animal: 'ウーパールーパー', word: 'マイペースな芸術家', color: '#E98CA6' },
  { id: 'koko', name: 'ココ', animal: 'フェネック', word: '好奇心いっぱいの冒険家', color: '#E8782A' },
  { id: 'moko', name: 'モコ', animal: 'ヒツジ', word: '夢見がちな不思議ちゃん', color: '#F2C4CE' },
  { id: 'mike', name: 'ミケ', animal: '三毛猫', word: '元気いっぱいのムードメーカー', color: '#E8893A' },
  { id: 'piyo', name: 'ピヨ', animal: 'ヒヨコ', word: '背伸びしたい末っ子', color: '#F5C53A' },
  { id: 'holo', name: 'ホロ', animal: 'フクロウ', word: '冷静な相談役', color: '#7A5238' },
  { id: 'kumaji', name: 'クマジ', animal: 'シロクマ', word: '天才だけど不器用', color: '#4E7FC0' },
];

export const memberImage = (m: Member) => `pixel/${m.id}.svg`;
