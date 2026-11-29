import { parseSave, serializeSave, type SaveData } from './model';
import type { SaveRepository } from './repository';

/** The slice of `sdk.storage` this repository needs (keeps tests SDK-free). */
export interface KeyValueStore {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
}

export const LOCAL_SAVE_KEY = 'save.offline';

/**
 * Offline mode: the save is a JSON string in the plugin's own storage
 * namespace (`devtool:village-rpg:save.offline`). No network, no account.
 */
export class LocalSaveRepository implements SaveRepository {
  readonly mode = 'offline' as const;
  readonly label = 'This device';

  constructor(
    private readonly store: KeyValueStore,
    private readonly key = LOCAL_SAVE_KEY,
  ) {}

  async load(): Promise<SaveData | null> {
    const raw = this.store.get(this.key);
    if (raw === null) return null;
    return parseSave(JSON.parse(raw));
  }

  async save(save: SaveData): Promise<SaveData> {
    const stored: SaveData = { ...save, revision: save.revision + 1, updatedAt: new Date().toISOString() };
    this.store.set(this.key, serializeSave(stored));
    return stored;
  }

  clear(): void {
    this.store.remove(this.key);
  }
}
