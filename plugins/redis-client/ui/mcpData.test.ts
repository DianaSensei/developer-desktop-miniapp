import { describe, expect, it, vi } from 'vitest';
import { checkedCommand, overviewOf, replyOf, scan, valueOf } from './mcpData';
import type { KeySummary } from './types';

const row = (key: string, type = 'string'): KeySummary => ({ key, type, ttlMs: -1 });

describe('scan', () => {
  const pages: Record<number, { cursor: number; keys: string[] }> = {
    0: { cursor: 5, keys: ['a', 'b'] },
    5: { cursor: 9, keys: [] },
    9: { cursor: 12, keys: ['b', 'h:1'] },
    12: { cursor: 0, keys: ['c'] },
  };
  const api = () => ({
    scanKeys: vi.fn(async (_c: string, _d: number, cursor: number) => ({ ...pages[cursor], scanned: 10 })),
    keySummary: vi.fn(async (_c: string, _d: number, keys: string[]) => keys.map((k) => row(k, k.startsWith('h:') ? 'hash' : 'string'))),
  });
  const o = { configId: 'c1', db: 0, pattern: '*', limit: 100, cursor: 0 };

  it('goes on past empty pages and lists no key twice', async () => {
    expect(await scan(api(), o)).toEqual({ keys: [row('a'), row('b'), row('h:1', 'hash'), row('c')], cursor: 0 });
  });

  it('stops at the limit, and its cursor continues where it stopped', async () => {
    const first = await scan(api(), { ...o, limit: 2 });
    expect(first).toEqual({ keys: [row('a'), row('b')], cursor: 5 });
    const rest = await scan(api(), { ...o, cursor: first.cursor });
    expect(rest.keys.map((k) => k.key)).toEqual(['b', 'h:1', 'c']);
  });

  it('keeps looking for a type until there is one', async () => {
    expect(await scan(api(), { ...o, type: 'hash', limit: 1 })).toEqual({ keys: [row('h:1', 'hash')], cursor: 12 });
  });

  it('answers with what it has when the time is up', async () => {
    let t = 0;
    expect((await scan(api(), o, { now: () => (t += 15_000) })).cursor).toBe(9);
  });
});

describe('valueOf', () => {
  it('says that a long value was shortened', () => {
    const v = valueOf({ type: 'string', value: 'x'.repeat(20_005), ttlMs: -1 }, 10);
    expect(v.value).toMatch(/^x+… \[5 more characters\]$/);
  });

  it('returns at most `limit` elements and says that there are more', () => {
    expect(valueOf({ type: 'zset', members: [['a', 1], ['b', 2]], ttlMs: 5, truncated: false }, 1))
      .toEqual({ type: 'zset', ttlMs: 5, members: [{ member: 'a', score: 1 }], more: true });
    expect(valueOf({ type: 'hash', fields: [['f', 'v']], ttlMs: -1, truncated: false }, 1).more).toBe(false);
  });
});

describe('replyOf', () => {
  it('is plain JSON, and an error is an error', () => {
    expect(replyOf({ kind: 'Array', data: [{ kind: 'Int', data: 1 }, { kind: 'Nil' }, { kind: 'Error', data: 'no' }] })).toEqual([1, null, '(error) no']);
    expect(() => replyOf({ kind: 'Error', data: 'WRONGTYPE' })).toThrow('WRONGTYPE');
  });
});

describe('checkedCommand', () => {
  it('passes data commands on', () => {
    expect(checkedCommand(['hset', 'k', 'f', 1])).toEqual(['HSET', 'k', 'f', '1']);
    expect(checkedCommand(['XREAD', 'STREAMS', 's', '0'])).toHaveLength(4);
  });

  it.each([['flushall'], [' FLUSHDB '], ['config', 'get', 'requirepass'], ['ACL', 'LIST'], ['SUBSCRIBE', 'x'], ['BLPOP', 'l', '0'], ['XREAD', 'block', '0', 'STREAMS', 's', '$'],
    ['EVAL', 'return redis.call("FLUSHALL")', '0'], ['EVALSHA', 'abc', '0'], ['FCALL', 'f', '0'], ['SCRIPT', 'LOAD', 'x'], ['FUNCTION', 'LOAD', 'x']])(
    'refuses %s', (...command) => {
      expect(() => checkedCommand(command)).toThrow(/not available over MCP/);
    });

  it('points to the scan instead of KEYS, and lets read-only scripts run', () => {
    expect(() => checkedCommand(['keys', '*'])).toThrow(/redis_scan_keys/);
    expect(checkedCommand(['EVAL_RO', 'return 1', '0'])[0]).toBe('EVAL_RO');
  });

  it('explains a command given as one string', () => {
    expect(() => checkedCommand(['GET key'])).toThrow(/its own item/);
    expect(() => checkedCommand('GET key')).toThrow(/array of strings/);
    expect(() => checkedCommand(['SELECT', '3'])).toThrow(/"db"/);
  });
});

it('overviewOf reads INFO', () => {
  const info = '# Server\r\nredis_version:7.4.0\r\nuptime_in_seconds:60\r\n# Memory\r\nused_memory_human:1.0M\r\n# Stats\r\nkeyspace_hits:3\r\nkeyspace_misses:1\r\n# Keyspace\r\ndb0:keys=2,expires=0';
  expect(overviewOf({ info, dbsize: 2 })).toMatchObject({ version: '7.4.0', uptimeSeconds: 60, usedMemory: '1.0M', hitRate: '75.0%', keysInDb: 2, keyspace: { db0: 'keys=2,expires=0' } });
});
