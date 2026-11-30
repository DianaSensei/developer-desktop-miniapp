import { CONTENT, type Rarity } from '../sim/content';

export const RARITY_COLOR: Record<Rarity, string> = {
  common: '#d6d3cb',
  uncommon: '#7bd88f',
  rare: '#6ea8ff',
  epic: '#c27bff',
  legendary: '#ffa94d',
};
export const RARITY_NAME: Record<Rarity, string> = {
  common: 'Thường',
  uncommon: 'Khá',
  rare: 'Hiếm',
  epic: 'Sử thi',
  legendary: 'Huyền thoại',
};

/** Rarity of an item key ("common" unless goods.json says otherwise; produce and seeds are common). */
export const rarityOf = (key: string): Rarity => CONTENT.goods.get(key)?.rarity ?? 'common';
