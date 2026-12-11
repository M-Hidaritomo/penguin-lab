export type Product = { name: string; summary: string; url: string };

// 公開した作品だけを入れる（作りかけは入れない）。0本の間は「つくったもの」を出さない
export const products: readonly Product[] = [];
