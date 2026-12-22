import { describe, expect, it, vi } from 'vitest';
import { scanUntilShown, type ScanOptions } from './scan';

/** Pages by cursor: `[next cursor, keys]`. */
function fakeApi(pages: Record<number, [number, string[]]>) {
  return {
    scanKeys: vi.fn(async (_c: string, _d: number, cursor: number) => {
      const [next, keys] = pages[cursor];
      return { cursor: next, keys, scanned: 1000 };
    }),
    keySummary: vi.fn(async (_c: string, _d: number, keys: string[]) =>
      keys.map((key) => ({ key, type: key.startsWith('h') ? 'hash' : 'string', ttlMs: -1 }))),
  };
}

const options = (over: Partial<ScanOptions> = {}): ScanOptions => ({
  configId: 'c', db: 0, cursor: 0, pattern: '*', count: 200,
  known: new Set(), isShown: () => true, onProgress: () => true, ...over,
});

describe('scanUntilShown', () => {
  it('goes past empty pages to the first match', async () => {
    const api = fakeApi({ 0: [7, []], 7: [9, []], 9: [12, ['s1']] });
    const result = await scanUntilShown(api, options());
    expect(result).toEqual({ cursor: 12, rows: [{ key: 's1', type: 'string', ttlMs: -1 }] });
  });

  it('goes on while the type filter hides everything, keeping what it loaded', async () => {
    const api = fakeApi({ 0: [7, ['s1']], 7: [9, ['h1']] });
    const result = await scanUntilShown(api, options({ isShown: (r) => r.type === 'hash' }));
    expect(result.rows.map((r) => r.key)).toEqual(['s1', 'h1']);
  });

  it('ends with the database', async () => {
    const api = fakeApi({ 0: [7, []], 7: [0, []] });
    expect(await scanUntilShown(api, options())).toEqual({ cursor: 0, rows: [] });
  });

  it('can be stopped, and then continued from there', async () => {
    const api = fakeApi({ 0: [7, []], 7: [9, []], 9: [0, ['s1']] });
    const progress = vi.fn((scanned: number) => scanned < 2000);
    const first = await scanUntilShown(api, options({ onProgress: progress }));
    expect(first).toEqual({ cursor: 9, rows: [] });
    expect(progress.mock.calls).toEqual([[1000], [2000]]);
    expect((await scanUntilShown(api, options({ cursor: first.cursor }))).rows).toHaveLength(1);
  });

  it('lists a key once', async () => {
    const api = fakeApi({ 0: [7, ['s1', 's1']], 7: [0, ['s1', 's2']] });
    const first = await scanUntilShown(api, options());
    const second = await scanUntilShown(api, options({ cursor: 7, known: new Set(first.rows.map((r) => r.key)) }));
    expect([...first.rows, ...second.rows].map((r) => r.key)).toEqual(['s1', 's2']);
  });
});
