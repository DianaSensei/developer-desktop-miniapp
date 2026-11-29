import type { SaveData } from './model';

export type GameMode = 'offline' | 'online';

/**
 * Where a save lives. The game only talks to this interface, so switching
 * between offline (device storage) and online (server) changes nothing in the
 * game code itself.
 */
export interface SaveRepository {
  readonly mode: GameMode;
  /** Short label for the HUD, e.g. "This device" or "user@host". */
  readonly label: string;
  /** The stored save, or null if this slot has never been saved. */
  load(): Promise<SaveData | null>;
  /**
   * Stores `save` and returns what was actually stored (with the new
   * revision). Throws `SaveConflictError` if someone else saved first.
   */
  save(save: SaveData): Promise<SaveData>;
}

/**
 * Another device saved to the same account since we last loaded. Carries the
 * stored copy so the UI can let the player choose which one wins.
 */
export class SaveConflictError extends Error {
  constructor(public readonly remote: SaveData) {
    super('The save was changed elsewhere since it was loaded.');
    this.name = 'SaveConflictError';
  }
}

/** The server rejected our credentials or the session expired. */
export class AuthError extends Error {
  constructor(message = 'Not signed in, or the session expired.') {
    super(message);
    this.name = 'AuthError';
  }
}

/** The server could not be reached or answered with something unexpected. */
export class NetworkError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NetworkError';
  }
}
