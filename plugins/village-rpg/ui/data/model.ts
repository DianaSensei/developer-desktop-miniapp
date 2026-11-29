/**
 * Save-game model shared by both storage modes.
 *
 * Offline and online store the exact same `SaveData` document; only where it
 * lives differs (see `repository.ts`). Keeping one shape means a save can move
 * between modes (offline → online upload) without conversion.
 */

import { CONTENT } from '../sim/content';
import { parseVillage, type VillageState } from '../sim/village';

/** 2: adds `village` (farm, clock, stamina, goods). Schema-1 saves load with village = null. */
export const SAVE_SCHEMA = 2;

/** Hard cap on a serialized save. The reference server enforces the same. */
export const MAX_SAVE_BYTES = 256 * 1024;

export type Rarity = 'common' | 'rare' | 'epic' | 'mythic';
export type ItemSlot = 'weapon' | 'armor' | 'consumable';

export interface ItemStat {
  label: string;
  value: string;
}

export interface Item {
  /** Unique per instance, so two copies of the same drop stay distinct. */
  uid: string;
  /** Key into the item catalog (`items.ts`). */
  defId: string;
  name: string;
  rarity: Rarity;
  slot: ItemSlot;
  level: number;
  /** Weapon damage range; absent on non-weapons. */
  damage?: [number, number];
  attackSpeed?: number;
  primary: ItemStat[];
  bonus: ItemStat[];
  /** Consumables: HP restored on use. */
  heal?: number;
  value: number;
}

export interface Vec2 {
  x: number;
  y: number;
}

export interface PlayerState {
  name: string;
  level: number;
  xp: number;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  gold: number;
  pos: Vec2;
}

export interface SaveData {
  schema: number;
  /**
   * Incremented by whoever stores the save. Online, the server owns it and
   * uses it for optimistic concurrency (two devices on one account).
   */
  revision: number;
  updatedAt: string;
  player: PlayerState;
  inventory: Item[];
  /** Hotbar slots 1–0, each an item uid or null. */
  hotbar: (string | null)[];
  /** Ids of world loot already picked up, so it does not respawn. */
  lootTaken: string[];
  /** Rules-engine state (sim/village.ts). null until the game creates it. */
  village: VillageState | null;
}

export const HOTBAR_SIZE = 10;

export function xpForLevel(level: number): number {
  return 100 * level * level;
}

export function newSave(name: string, spawn: Vec2): SaveData {
  return {
    schema: SAVE_SCHEMA,
    revision: 0,
    updatedAt: new Date().toISOString(),
    player: {
      name,
      level: 1,
      xp: 0,
      hp: 230,
      maxHp: 230,
      mp: 350,
      maxMp: 350,
      gold: 0,
      pos: { ...spawn },
    },
    inventory: [],
    hotbar: Array.from({ length: HOTBAR_SIZE }, () => null),
    lootTaken: [],
    village: null,
  };
}

export class InvalidSaveError extends Error {
  constructor(reason: string) {
    super(`Save data is invalid: ${reason}`);
    this.name = 'InvalidSaveError';
  }
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/**
 * Checks a document read from storage or the network before the game trusts
 * it. Throws `InvalidSaveError`; never returns a half-valid save.
 */
export function parseSave(raw: unknown): SaveData {
  if (!isObj(raw)) throw new InvalidSaveError('not an object');
  if (raw.schema !== 1 && raw.schema !== SAVE_SCHEMA) throw new InvalidSaveError(`unsupported schema ${String(raw.schema)}`);
  if (!isNum(raw.revision) || raw.revision < 0) throw new InvalidSaveError('bad revision');
  if (typeof raw.updatedAt !== 'string') throw new InvalidSaveError('bad updatedAt');

  const p = raw.player;
  if (!isObj(p)) throw new InvalidSaveError('missing player');
  if (typeof p.name !== 'string' || !p.name) throw new InvalidSaveError('bad player.name');
  for (const k of ['level', 'xp', 'hp', 'maxHp', 'mp', 'maxMp', 'gold'] as const) {
    if (!isNum(p[k]) || (p[k] as number) < 0) throw new InvalidSaveError(`bad player.${k}`);
  }
  if (!isObj(p.pos) || !isNum(p.pos.x) || !isNum(p.pos.y)) throw new InvalidSaveError('bad player.pos');

  if (!Array.isArray(raw.inventory)) throw new InvalidSaveError('bad inventory');
  for (const it of raw.inventory) {
    if (!isObj(it) || typeof it.uid !== 'string' || typeof it.defId !== 'string' || typeof it.name !== 'string') {
      throw new InvalidSaveError('bad inventory item');
    }
  }
  if (!Array.isArray(raw.hotbar) || raw.hotbar.length !== HOTBAR_SIZE) throw new InvalidSaveError('bad hotbar');
  if (!raw.hotbar.every((h) => h === null || typeof h === 'string')) throw new InvalidSaveError('bad hotbar slot');
  if (!Array.isArray(raw.lootTaken) || !raw.lootTaken.every((l) => typeof l === 'string')) {
    throw new InvalidSaveError('bad lootTaken');
  }
  let village: VillageState | null = null;
  if (raw.schema === SAVE_SCHEMA && raw.village != null) {
    try {
      village = parseVillage(raw.village, CONTENT);
    } catch (e) {
      throw new InvalidSaveError(e instanceof Error ? e.message : 'bad village');
    }
  }
  // Schema 1 → 2: same document plus an empty village slot.
  return { ...(raw as unknown as SaveData), schema: SAVE_SCHEMA, village };
}

export function serializeSave(save: SaveData): string {
  const json = JSON.stringify(save);
  if (json.length > MAX_SAVE_BYTES) throw new InvalidSaveError(`larger than ${MAX_SAVE_BYTES} bytes`);
  return json;
}
