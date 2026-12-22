import type { KeySummary, RedisApi } from './types';

export interface ScanResult {
  /** 0 when the whole database has been looked at. */
  cursor: number;
  rows: KeySummary[];
}

export interface ScanOptions {
  configId: string;
  db: number;
  cursor: number;
  pattern: string;
  count: number;
  /** Keys already listed: SCAN may return a key more than once. */
  known: ReadonlySet<string>;
  /** Whether the list would show this row (the type filter). */
  isShown: (row: KeySummary) => boolean;
  /** Called after each step; return false to stop there. */
  onProgress: (scanned: number) => boolean;
}

/** So that a type filter without matches does not load a whole database. */
const MAX_ROWS = 10_000;

/**
 * Loads the next keys, going on until there is one to show. A page of SCAN can
 * be empty while there are matches further on, so "nothing on this page" says
 * nothing about the database.
 */
export async function scanUntilShown(api: Pick<RedisApi, 'scanKeys' | 'keySummary'>, o: ScanOptions): Promise<ScanResult> {
  const seen = new Set(o.known);
  const rows: KeySummary[] = [];
  let { cursor } = o;
  let scanned = 0;
  for (;;) {
    const page = await api.scanKeys(o.configId, o.db, cursor, o.pattern, o.count);
    const keys = [...new Set(page.keys)].filter((k) => !seen.has(k));
    keys.forEach((k) => seen.add(k));
    if (keys.length > 0) rows.push(...await api.keySummary(o.configId, o.db, keys));
    cursor = page.cursor;
    scanned += page.scanned;
    const goOn = o.onProgress(scanned);
    if (!goOn || cursor === 0 || rows.length >= MAX_ROWS || rows.some(o.isShown)) return { cursor, rows };
  }
}
