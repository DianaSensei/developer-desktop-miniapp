// MCP tools of this plugin. Each name here has a handler in ./mcpBridge.ts
// (mcpBridge.test.ts fails when they differ). Written for an LLM to read.

import { fields, withHints, type McpToolDef } from '@/lib/mcp';

const connectionId = {
  type: 'string',
  description: 'Id from redis_list_connections. Default: the connection open in the app, or the only saved one.',
};
const db = { type: 'integer', minimum: 0, maximum: 255, description: 'Logical database, mostly 0 to 15. Default: the one open in the app for its connection, else 0.' };
const onConnection = (properties: Record<string, unknown>, required: string[] = []) =>
  ({ type: 'object', properties: { ...properties, connectionId, db }, required });
const byId = { type: 'object', properties: { connectionId: { type: 'string' } }, required: ['connectionId'] };

const address = {
  host: { type: 'string' }, port: { type: 'integer', minimum: 1, maximum: 65535 }, useTls: { type: 'boolean' },
  username: { type: 'string' }, password: { type: 'string' },
};

const TOOLS: McpToolDef[] = [
  {
    name: 'redis_overview',
    description: 'Version, uptime, memory, clients, hit rate and key counts per database of a Redis server.',
    inputSchema: onConnection({}),
  },
  {
    name: 'redis_scan_keys',
    description: 'Find keys by pattern (SCAN, so it does not block the server), each with its type and TTL in ms (-1 = none). Goes on until it has `limit` keys or has looked at the whole database; `cursor` other than 0 in the answer means that there is more: pass it back to go on.',
    inputSchema: onConnection({
      pattern: { type: 'string', description: 'Glob, e.g. "user:*". Default "*".' },
      type: { type: 'string', enum: ['string', 'hash', 'list', 'set', 'zset', 'stream'] },
      limit: { type: 'integer', minimum: 1, maximum: 1000, default: 100 },
      cursor: { type: 'integer', minimum: 0 },
    }),
  },
  {
    name: 'redis_get_key',
    description: 'Read one key of any type: value, TTL in ms (-1 = none) and memory in bytes. Long values are shortened and say so.',
    inputSchema: onConnection({
      key: { type: 'string' },
      limit: { type: 'integer', minimum: 1, maximum: 2000, default: 100, description: 'Elements of a hash, list, set, sorted set or stream.' },
    }, ['key']),
  },
  {
    name: 'redis_slowlog',
    description: 'The slowest recent commands, with their duration in microseconds.',
    inputSchema: onConnection({ count: { type: 'integer', minimum: 1, maximum: 128, default: 20 } }),
  },
  {
    name: 'redis_set_string',
    description: 'Set a string key, replacing any value it has. Keeps the TTL of an existing key unless `ttlSeconds` is given (0 = no expiry). For other types use redis_command (HSET, RPUSH, SADD, ZADD, …).',
    inputSchema: onConnection({ key: { type: 'string' }, value: { type: 'string' }, ttlSeconds: { type: 'number', minimum: 0 } }, ['key', 'value']),
  },
  {
    name: 'redis_set_ttl',
    description: 'Set when a key expires. `ttlSeconds` 0 removes the expiry.',
    inputSchema: onConnection({ key: { type: 'string' }, ttlSeconds: { type: 'number', minimum: 0 } }, ['key', 'ttlSeconds']),
  },
  {
    name: 'redis_delete_keys',
    description: 'Delete the keys named, at most 1000 in one call. Returns how many existed. There is no undo.',
    inputSchema: onConnection({ keys: { type: 'array', items: { type: 'string' }, minItems: 1, maxItems: 1000 } }, ['keys']),
  },
  {
    name: 'redis_command',
    description: 'Run one Redis command, e.g. ["HGET", "user:1", "name"]. Use the tools above where one fits. To run several, pass them as `commands` instead: they run in order, and one that fails ends them. Commands about the server itself, scripts, whole-database deletes, KEYS and commands that wait or subscribe are refused; the user can run those in the app\'s CLI.',
    inputSchema: onConnection({
      command: { type: 'array', items: { type: 'string' }, minItems: 1, description: 'The command and its arguments, one item each.' },
      commands: { type: 'array', items: { type: 'array', items: { type: 'string' }, minItems: 1 }, minItems: 1, maxItems: 200 },
    }),
  },
  {
    name: 'redis_list_connections',
    description: 'Saved Redis connections (id, name, host, port, username, useTls). hasPassword says whether a password is saved; the password itself never leaves the app.',
    inputSchema: { type: 'object', properties: {} },
  },
  { name: 'redis_get_connection', description: 'One saved Redis connection by id.', inputSchema: byId },
  {
    name: 'redis_add_connection',
    description: 'Save a new Redis connection and return it with its id. `port` defaults to 6379, `useTls` to false.',
    inputSchema: {
      type: 'object',
      properties: {
        ...address, name: { type: 'string' },
      },
      required: ['name'],
    },
  },
  {
    name: 'redis_update_connection',
    description: 'Change a saved Redis connection. Only the fields in `patch` change. Include `password` only to replace it. A new host or port, or turning TLS off, removes the stored password unless a new one comes with it.',
    inputSchema: {
      type: 'object',
      properties: { connectionId: { type: 'string' }, patch: fields({ name: { type: 'string' }, ...address }) },
      required: ['connectionId', 'patch'],
    },
  },
  {
    name: 'redis_delete_connection',
    description: 'Delete a saved Redis connection. The server and its data are not touched.',
    inputSchema: byId,
  },
  { name: 'redis_test_connection', description: 'Check that a saved Redis connection can be reached.', inputSchema: byId },
  {
    name: 'redis_connect',
    description: 'Open a saved connection in the app\'s Redis screen, for the user to see. The other tools do not need it: they take `connectionId`.',
    inputSchema: { type: 'object', properties: { connectionId: { type: 'string' }, db }, required: ['connectionId'] },
  },
  { name: 'redis_disconnect', description: 'Close the connection open in the app\'s Redis screen.', inputSchema: { type: 'object', properties: {} } },
  { name: 'redis_connection_status', description: 'Which connection and database are open in the app\'s Redis screen.', inputSchema: { type: 'object', properties: {} } },
];

export const REDIS_MCP_TOOLS = withHints(TOOLS, {
  reads: [
    'redis_overview', 'redis_scan_keys', 'redis_get_key', 'redis_slowlog', 'redis_list_connections',
    'redis_get_connection', 'redis_test_connection', 'redis_connection_status',
  ],
  adds: ['redis_add_connection', 'redis_connect', 'redis_disconnect'],
  repeatable: ['redis_set_string', 'redis_set_ttl', 'redis_delete_keys', 'redis_update_connection', 'redis_delete_connection', 'redis_connect', 'redis_disconnect'],
  inApp: [
    'redis_list_connections', 'redis_get_connection', 'redis_add_connection', 'redis_update_connection', 'redis_delete_connection',
    'redis_disconnect', 'redis_connection_status',
  ],
});
