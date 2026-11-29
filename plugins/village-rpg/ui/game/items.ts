import type { Item, ItemSlot, ItemStat, Rarity } from '../data/model';

/** Item catalog. Names and stats are original to this game. */
interface ItemDef {
  name: string;
  rarity: Rarity;
  slot: ItemSlot;
  level: number;
  damage?: [number, number];
  attackSpeed?: number;
  primary: ItemStat[];
  bonus: ItemStat[];
  heal?: number;
  value: number;
}

export const ITEM_DEFS: Record<string, ItemDef> = {
  'red-tonic': {
    name: 'Red Tonic',
    rarity: 'common',
    slot: 'consumable',
    level: 1,
    heal: 80,
    primary: [{ label: 'health restored', value: '+80' }],
    bonus: [],
    value: 15,
  },
  'mossbite-dagger': {
    name: 'Mossbite Dagger',
    rarity: 'rare',
    slot: 'weapon',
    level: 3,
    damage: [14, 22],
    attackSpeed: 1.6,
    primary: [
      { label: 'Dexterity', value: '+12' },
      { label: 'Poison on hit', value: '6%' },
    ],
    bonus: [{ label: 'Move speed', value: '+3%' }],
    value: 120,
  },
  'ironbark-vest': {
    name: 'Ironbark Vest',
    rarity: 'rare',
    slot: 'armor',
    level: 4,
    primary: [
      { label: 'Armor', value: '+48' },
      { label: 'Vitality', value: '+10' },
    ],
    bonus: [{ label: 'Thorns', value: '+9 damage' }],
    value: 160,
  },
  'emberfang-cleaver': {
    name: 'Emberfang Cleaver',
    rarity: 'epic',
    slot: 'weapon',
    level: 6,
    damage: [41, 63],
    attackSpeed: 1.2,
    primary: [
      { label: 'Strength', value: '+28' },
      { label: 'Fire damage', value: '+11%' },
    ],
    bonus: [
      { label: 'All resistances', value: '+20' },
      { label: 'Burn chance', value: '8%' },
    ],
    value: 540,
  },
  'starwoven-blade': {
    name: 'Starwoven Blade',
    rarity: 'mythic',
    slot: 'weapon',
    level: 10,
    damage: [88, 131],
    attackSpeed: 1.45,
    primary: [
      { label: 'Strength', value: '+64' },
      { label: 'Critical damage', value: '+40%' },
      { label: 'Arc strike on hit', value: '12%' },
    ],
    bonus: [
      { label: 'All resistances', value: '+55' },
      { label: 'XP from monsters', value: '+15%' },
    ],
    value: 2400,
  },
};

export const RARITY_COLOR: Record<Rarity, string> = {
  common: '#d6d3cb',
  rare: '#6ea8ff',
  epic: '#c27bff',
  mythic: '#ffa94d',
};

export const RARITY_LABEL: Record<Rarity, string> = {
  common: 'Common',
  rare: 'Rare',
  epic: 'Epic',
  mythic: 'Mythic',
};

let counter = 0;
const uid = () => `${Date.now().toString(36)}-${(counter++).toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

export function makeItem(defId: string): Item {
  const def = ITEM_DEFS[defId];
  if (!def) throw new Error(`Unknown item "${defId}"`);
  return { uid: uid(), defId, ...def, primary: [...def.primary], bonus: [...def.bonus] };
}

export function dps(item: Item): number | null {
  if (!item.damage || !item.attackSpeed) return null;
  return ((item.damage[0] + item.damage[1]) / 2) * item.attackSpeed;
}
