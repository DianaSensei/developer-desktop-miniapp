// What the MCP tools that read and write keys answer with, apart from the
// bridge so that it can be tested without one.

import { clip } from '@/lib/mcp';
import { hitRate, parseInfo } from './format';
import { visibleText } from './text';
import type { KeySummary, KeyValue, RedisApi, RedisOverview, RedisReply } from './types';

/** One value. Enough for a document, not for a file. */
const MAX_TEXT = 20_000;
/** One element among many. */
const MAX_ELEMENT = 2_000;
const MAX_REPLY_ITEMS = 1_000;
/** A scan answers with what it has after this long, and a cursor to go on. */
const SCAN_BUDGET_MS = 20_000;

export function overviewOf({ info, dbsize }: RedisOverview) {
  const { Server = {}, Clients = {}, Memory = {}, Stats = {}, Replication = {}, Keyspace = {} } = parseInfo(info);
  return {
    version: Server.redis_version,
    mode: Server.redis_mode,
    role: Replication.role,
    uptimeSeconds: Number(Server.uptime_in_seconds ?? 0),
    connectedClients: Number(Clients.connected_clients ?? 0),
    usedMemory: Memory.used_memory_human,
    maxMemory: Memory.maxmemory_human,
    evictionPolicy: Memory.maxmemory_policy,
    opsPerSecond: Number(Stats.instantaneous_ops_per_sec ?? 0),
    hitRate: hitRate(Stats.keyspace_hits, Stats.keyspace_misses),
    evictedKeys: Number(Stats.evicted_keys ?? 0),
    keysInDb: dbsize,
    keyspace: Keyspace,
  };
}

export async function scan(
  api: Pick<RedisApi, 'scanKeys' | 'keySummary'>,
  o: { configId: string; db: number; pattern: string; type?: string; limit: number; cursor: number },
  { signal, now = Date.now }: { signal?: AbortSignal; now?: () => number } = {},
): Promise<{ keys: KeySummary[]; cursor: number }> {
  const seen = new Set<string>();
  const keys: KeySummary[] = [];
  const until = now() + SCAN_BUDGET_MS;
  let { cursor } = o;
  do {
    signal?.throwIfAborted();
    const page = await api.scanKeys(o.configId, o.db, cursor, o.pattern, Math.min(o.limit, 500));
    const fresh = [...new Set(page.keys)].filter((k) => !seen.has(k));
    fresh.forEach((k) => seen.add(k));
    if (fresh.length > 0) {
      const rows = await api.keySummary(o.configId, o.db, fresh);
      keys.push(...rows.filter((row) => !o.type || row.type === o.type));
    }
    cursor = page.cursor;
  } while (cursor !== 0 && keys.length < o.limit && now() < until);
  // Not cut to `limit`: the cursor is past these, so they would be lost.
  return { keys, cursor };
}

const element = (text: string) => clip(visibleText(text), MAX_ELEMENT);

/** `more` says that there are elements beyond those returned. */
export function valueOf(value: KeyValue, limit: number): Record<string, unknown> {
  const some = <T,>(all: T[], truncated: boolean) => ({ items: all.slice(0, limit), more: truncated || all.length > limit });
  switch (value.type) {
    case 'none':
      return { exists: false };
    case 'string':
      return { type: 'string', ttlMs: value.ttlMs, value: clip(visibleText(value.value), MAX_TEXT) };
    case 'hash': {
      const { items, more } = some(value.fields, value.truncated);
      return { type: 'hash', ttlMs: value.ttlMs, fields: items.map(([f, v]) => ({ field: element(f), value: element(v) })), more };
    }
    case 'list': {
      const { items, more } = some(value.items, value.truncated);
      return { type: 'list', ttlMs: value.ttlMs, items: items.map(element), more };
    }
    case 'set': {
      const { items, more } = some(value.members, value.truncated);
      return { type: 'set', ttlMs: value.ttlMs, members: items.map(element), more };
    }
    case 'zset': {
      const { items, more } = some(value.members, value.truncated);
      return { type: 'zset', ttlMs: value.ttlMs, members: items.map(([member, score]) => ({ member: element(member), score })), more };
    }
    case 'stream': {
      const { items, more } = some(value.entries, value.truncated);
      return {
        type: 'stream',
        ttlMs: value.ttlMs,
        entries: items.map(([id, fields]) => ({ id, fields: fields.map(([f, v]) => ({ field: element(f), value: element(v) })) })),
        more,
      };
    }
    case 'unsupported':
      return { type: value.redisType, ttlMs: value.ttlMs, note: 'DevTool cannot show this type; try redis_command.' };
  }
}

/** A reply as plain JSON. An error reply is thrown, so the client sees it as one. */
export function replyOf(reply: RedisReply): unknown {
  switch (reply.kind) {
    case 'Nil':
      return null;
    case 'Error':
      throw new Error(reply.data);
    case 'Array': {
      const items: unknown[] = reply.data.slice(0, MAX_REPLY_ITEMS).map((item) => (item.kind === 'Error' ? `(error) ${item.data}` : replyOf(item)));
      if (reply.data.length > MAX_REPLY_ITEMS) items.push(`… ${reply.data.length - MAX_REPLY_ITEMS} more`);
      return items;
    }
    case 'Bulk':
      return clip(visibleText(reply.data), MAX_TEXT);
    default:
      return reply.data;
  }
}

/** Left to the user, in the app's own CLI: what empties or reconfigures a
 *  server, shows its credentials, stops it for everyone while it works, or
 *  never answers. A script can do all of that from the inside. */
const REFUSED = new Set([
  'FLUSHALL', 'FLUSHDB', 'SWAPDB', 'SHUTDOWN', 'CONFIG', 'ACL', 'AUTH', 'HELLO', 'DEBUG', 'MODULE', 'MIGRATE', 'REPLICAOF', 'SLAVEOF',
  'FAILOVER', 'CLUSTER', 'SAVE', 'BGSAVE', 'BGREWRITEAOF', 'MONITOR', 'SYNC', 'PSYNC', 'RESET', 'QUIT', 'CLIENT',
  'EVAL', 'EVALSHA', 'SCRIPT', 'FCALL', 'FUNCTION',
  'SUBSCRIBE', 'PSUBSCRIBE', 'SSUBSCRIBE', 'WAIT', 'WAITAOF', 'BLPOP', 'BRPOP', 'BRPOPLPUSH', 'BLMOVE', 'BLMPOP', 'BZPOPMIN', 'BZPOPMAX', 'BZMPOP',
]);

export function checkedCommand(given: unknown): string[] {
  if (!Array.isArray(given) || given.length === 0 || !given.every((a) => typeof a === 'string' || typeof a === 'number')) {
    throw new Error('"command" is required: an array of strings, the command first');
  }
  const command = given.map(String);
  const name = command[0].trim().toUpperCase();
  if (/\s/.test(name)) throw new Error('Put each argument of "command" in its own item, e.g. ["GET", "key"]');
  const waits = (name === 'XREAD' || name === 'XREADGROUP') && command.some((a) => a.toUpperCase() === 'BLOCK');
  if (name === 'KEYS') throw new Error('KEYS stops the server for everyone while it looks at every key. Use redis_scan_keys.');
  if (REFUSED.has(name) || waits) {
    throw new Error(`${name} is not available over MCP. The user can run it in DevTool → Redis → CLI.`);
  }
  if (name === 'SELECT') throw new Error('Pass "db" instead of SELECT: every call has its own connection.');
  return [name, ...command.slice(1)];
}
