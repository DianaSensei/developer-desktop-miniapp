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
  'res:iron_ore': '🔩',
  'res:herb': '🌿',
  'res:slime_gel': '🫧',
  'res:wolf_pelt': '🐺',
  'res:wolf_fang': '🦷',
  'res:shadow_essence': '🌑',
  'res:ember_core': '🔥',
  'mat:iron_bar': '🧱',
  'food:herb_tea': '🍵',
  'food:heal_potion': '🧪',
  'gear:wood_sword': '🗡️',
  'gear:hunter_spear': '🔱',
  'gear:iron_sword': '⚔️',
  'gear:moon_blade': '🌙',
  'gear:cloth_armor': '👕',
  'gear:wolf_coat': '🧥',
  'gear:iron_armor': '🛡️',
  'gear:fang_charm': '📿',
  'gear:lantern_charm': '🏮',
  'gear:ember_charm': '🔶',
  'gear:bone_dagger': '🔪',
  'gear:shadow_cloak': '🥷',
  'gear:thorn_mail': '🌵',
  'gear:herb_amulet': '🍀',
  'gear:hunter_ring': '💍',
};

export function itemGlyph(key: string): string | null {
  if (ICONS[key]) return ICONS[key];
  if (key.startsWith('fish:')) return '🐟';
  if (key.startsWith('food:')) return '🍽️';
  if (key.startsWith('tool:')) return '🔧';
  if (key.startsWith('gear:')) return '⚔️';
  return null;
}
