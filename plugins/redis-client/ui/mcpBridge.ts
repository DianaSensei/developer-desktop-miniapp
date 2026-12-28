// Answers the MCP tools in ./mcpTools.ts. Mounted twice, never at once: by
// RedisClient.tsx while this tool is on screen, and as `McpBridge` by the app
// while it is not (docs/plugin-sdk/05-external-install.md in the app's repo).
//
// Tools that work on a server take the connection as an argument and go
// straight to `redisApi`. Only redis_connect and redis_disconnect touch what
// the screen shows, through the same persisted state it uses.

import { usePluginSdkFor } from '@/platform';
import { doneOn, optionalString, patched, pickConnection, requireString, useMcpTools, wholeNumber, type McpArgs, type McpHandlers } from '@/lib/mcp';
import { useRedisApi } from './api';
import { checkedCommand, overviewOf, replyOf, scan, valueOf } from './mcpData';
import { REDIS_MCP_TOOLS } from './mcpTools';
import type { RedisApi, RedisConnection } from './types';
import { useRedisState, type RedisState } from './useRedisState';

async function requireConnection(redisApi: RedisApi, id: unknown): Promise<RedisConnection> {
  return pickConnection(await redisApi.listConfigs(), requireString(id, 'connectionId'), '', 'Redis');
}

/**
 * A connection as MCP clients see it. The password stays in the app: what is
 * answered here ends up in the client's own logs and model context.
 */
function withoutPassword(conn: RedisConnection) {
  const { password, secretsInVault: _mark, ...rest } = conn;
  return { ...rest, hasPassword: !!password };
}

function requireKeys(v: unknown): string[] {
  if (!Array.isArray(v) || v.length === 0 || !v.every((k) => typeof k === 'string')) {
    throw new Error('"keys" is required: an array of key names');
  }
  if (v.length > 1000) throw new Error('At most 1000 keys in one call');
  return v;
}

function buildHandlers(redisApi: RedisApi, state: RedisState): McpHandlers {
  /** Which server and database a call is about. */
  const target = async (args: McpArgs) => {
    const conn = pickConnection(await redisApi.listConfigs(), args.connectionId, state.connectedConnId, 'Redis');
    return { conn, id: conn.id, db: wholeNumber(args.db, conn.id === state.connectedConnId ? state.db : 0, 0, 255) };
  };

  return {
    redis_overview: async (args) => {
      const { id, db } = await target(args);
      return overviewOf(await redisApi.overview(id, db));
    },

    redis_scan_keys: async (args, { signal }) => {
      const { id, db } = await target(args);
      return scan(redisApi, {
        configId: id,
        db,
        pattern: optionalString(args.pattern) ?? '*',
        type: optionalString(args.type),
        limit: wholeNumber(args.limit, 100, 1, 1000),
        cursor: wholeNumber(args.cursor, 0, 0, Number.MAX_SAFE_INTEGER),
      }, { signal });
    },

    redis_get_key: async (args) => {
      const key = requireString(args.key, 'key');
      const { id, db } = await target(args);
      const value = valueOf(await redisApi.getKey(id, db, key), wholeNumber(args.limit, 100, 1, 2000));
      if (value.exists === false) return { key, exists: false };
      // MEMORY is refused by some hosted servers; the value matters more.
      const memoryBytes = await redisApi.memoryUsage(id, db, key).catch(() => null);
      return { key, ...value, memoryBytes };
    },

    redis_slowlog: async (args) => {
      const { id } = await target(args);
      return redisApi.slowlog(id, wholeNumber(args.count, 20, 1, 128));
    },

    redis_set_string: async (args) => {
      const key = requireString(args.key, 'key');
      if (typeof args.value !== 'string') throw new Error('"value" is required and must be a string');
      const { conn, id, db } = await target(args);
      const [current] = typeof args.ttlSeconds === 'number' ? [] : await redisApi.keySummary(id, db, [key]);
      if (current && current.type !== 'none') await redisApi.replaceString(id, db, key, args.value); // keeps its TTL
      else await redisApi.setString(id, db, key, args.value, Number(args.ttlSeconds) > 0 ? Math.ceil(Number(args.ttlSeconds)) : null);
      return doneOn(conn, { db });
    },

    redis_set_ttl: async (args) => {
      const key = requireString(args.key, 'key');
      if (typeof args.ttlSeconds !== 'number') throw new Error('"ttlSeconds" is required and must be a number');
      const { conn, id, db } = await target(args);
      await redisApi.setTtl(id, db, key, args.ttlSeconds > 0 ? Math.ceil(args.ttlSeconds) : null);
      return doneOn(conn, { db });
    },

    redis_delete_keys: async (args) => {
      const keys = requireKeys(args.keys);
      const { conn, id, db } = await target(args);
      return doneOn(conn, { db, deleted: await redisApi.deleteKeys(id, db, keys) });
    },

    redis_command: async (args, { signal, progress }) => {
      if ((args.command === undefined) === (args.commands === undefined)) throw new Error('Pass either "command" or "commands".');
      // All of them are checked before the first one runs.
      const commands = args.commands === undefined ? [checkedCommand(args.command)] : (args.commands as unknown[]).map(checkedCommand);
      const { conn, id, db } = await target(args);
      if (args.commands === undefined) return { connection: conn.name, db, reply: replyOf(await redisApi.exec(id, db, commands[0])) };
      const replies: unknown[] = [];
      for (const command of commands) {
        signal.throwIfAborted();
        try {
          replies.push(replyOf(await redisApi.exec(id, db, command)));
        } catch (e) {
          const why = e instanceof Error ? e.message : String(e);
          return { connection: conn.name, db, replies, stopped: `${command[0]}, number ${replies.length + 1} of ${commands.length}, failed: ${why}. The ones before it have run, the ones after it have not.` };
        }
        progress(replies.length, commands.length);
      }
      return { connection: conn.name, db, replies };
    },

    redis_list_connections: async () => (await redisApi.listConfigs()).map(withoutPassword),

    redis_get_connection: async (args) => withoutPassword(await requireConnection(redisApi, args.connectionId)),

    redis_add_connection: async (args) => {
      const conn: RedisConnection = {
        id: '',
        name: requireString(args.name, 'name'),
        host: optionalString(args.host) ?? 'localhost',
        port: typeof args.port === 'number' ? args.port : 6379,
        username: typeof args.username === 'string' ? args.username : null,
        password: typeof args.password === 'string' ? args.password : null,
        useTls: args.useTls === true,
      };
      return withoutPassword(await redisApi.saveConfig(conn));
    },

    redis_update_connection: async (args) => {
      const current = await requireConnection(redisApi, args.connectionId);
      const { next, forgotten } = patched(current, args.patch, { address: ['host', 'port'], secrets: { password: null } });
      const saved = withoutPassword(await redisApi.saveConfig(next));
      return forgotten.length === 0 ? saved : { ...saved, note: 'The stored password was removed, since the connection now goes to another address or is no longer encrypted. The user can enter it again in DevTool.' };
    },

    redis_delete_connection: async (args) => {
      const { id } = await requireConnection(redisApi, args.connectionId);
      await redisApi.deleteConfig(id);
      return { ok: true };
    },

    redis_test_connection: async (args) => {
      await redisApi.testConnection(await requireConnection(redisApi, args.connectionId));
      return { ok: true };
    },

    // What pressing Connect in RedisClient.tsx does.
    redis_connect: async (args) => {
      const conn = await requireConnection(redisApi, args.connectionId);
      await redisApi.testConnection(conn);
      state.setConnectedConnId(conn.id);
      state.setSelectedConnId(conn.id);
      if (typeof args.db === 'number') state.setDb(args.db);
      return { ok: true, connectedConnId: conn.id, db: typeof args.db === 'number' ? args.db : state.db };
    },

    redis_disconnect: async () => {
      state.setConnectedConnId('');
      return { ok: true };
    },

    redis_connection_status: async () => ({
      selectedConnId: state.selectedConnId,
      connectedConnId: state.connectedConnId,
      db: state.db,
    }),
  };
}

export function useMcpBridge(state: RedisState, enabled = true): void {
  const sdk = usePluginSdkFor('redis-client');
  useMcpTools(sdk, REDIS_MCP_TOOLS, buildHandlers(useRedisApi(), state), enabled);
}

/** Mounted by the app while this tool is not on screen. Shows nothing. */
export function McpBridge(): null {
  useMcpBridge(useRedisState());
  return null;
}
