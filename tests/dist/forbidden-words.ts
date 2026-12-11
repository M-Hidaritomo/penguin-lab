// 紹介しないサービス名・モデル名。語そのものをソースに書かないため base64 で持つ。
const encoded = ['YXBwLVJGUA==', 'U29ubmV0', 'T3B1cw=='];

export const forbiddenWords: string[] = encoded.map((s) => Buffer.from(s, 'base64').toString('utf8'));

// 会社の形をやめたので出さない言葉（仕様 3-1）。旧ミッションは前半だけで探す
export const companyWords = ['会社', '社員', 'CEO', 'AIの社員', '設立', '平日1投稿', '月2本', 'AIと一緒に、人の役に立つ'];

// キャラクターの口調（成果物に出さない）
export const toneWords = ['〜じゃ', 'ケロ！', 'メェ', 'にゃ', 'ぴよ！'];
