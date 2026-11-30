/** One glyph per item, for the bag grid and lists. Crops and seeds use their crop colour instead (see ItemIcon). */
const ICONS: Record<string, string> = {
  'res:log': '🪵',
  'res:stone': '🪨',
  'mat:plank': '🟫',
  'mat:fence': '🚧',
  'food:turnip_stew': '🍲',
  'food:bread': '🍞',
  'food:tomato_soup': '🥣',
  'food:pumpkin_pie': '🥧',
  'food:grilled_fish': '🍢',
  'food:fish_soup': '🍜',
  'fish:koi': '🐠',
  'animal:egg': '🥚',
  'animal:milk': '🥛',
  'food:omelette': '🍳',
  'food:milk_pudding': '🍮',
  'farm:fertilizer': '🌿',
  'tool:hoe': '⚒️',
  'tool:can': '🚿',
  'tool:axe': '🪓',
  'tool:pick': '⛏️',
};

export function itemGlyph(key: string): string | null {
  if (ICONS[key]) return ICONS[key];
  if (key.startsWith('fish:')) return '🐟';
  if (key.startsWith('food:')) return '🍽️';
  if (key.startsWith('tool:')) return '🔧';
  return null;
}
