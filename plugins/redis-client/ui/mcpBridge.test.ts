import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { createElement } from 'react';
import { render, renderHook, waitFor } from '@testing-library/react';
import type { RedisState } from './useRedisState';
import type { RedisConnection } from './types';

/**
 * `isTauri` is computed once at module load from `'__TAURI_INTERNALS__' in
 * window`, so — same gotcha as apiclient/mcpBridge.test.ts — it must be set
 * BEFORE importing `mcpBridge.ts`, with `vi.resetModules()` forcing a fresh
 * load, or the bridge's effect no-ops in plain jsdom.
 */

const listenMock = vi.fn();
const invokeMock = vi.fn();
const unlisten = vi.fn();
const listConfigsMock = vi.fn();
const saveConfigMock = vi.fn();
const deleteConfigMock = vi.fn();
const testConnectionMock = vi.fn();
const getKeyMock = vi.fn();
const keySummaryMock = vi.fn();
const memoryUsageMock = vi.fn();
const setStringMock = vi.fn();
const replaceStringMock = vi.fn();
const deleteKeysMock = vi.fn();
const execMock = vi.fn();

vi.mock('@tauri-apps/api/event', () => ({ listen: (...args: unknown[]) => listenMock(...args) }));
vi.mock('@tauri-apps/api/core', () => ({ invoke: (...args: unknown[]) => invokeMock(...args) }));
// Lớp lệnh giờ đến từ `useRedisApi()` (dựng trên SDK của plugin), nên mock đặt
// ở đó thay vì ở `./types` — và nhờ vậy test không phải biết lớp lệnh được dựng
// bằng cách nào, chỉ cần biết bridge gọi những hàm nào.
vi.mock('./api', () => ({
  useRedisApi: () => ({
    listConfigs: (...a: unknown[]) => listConfigsMock(...a),
    saveConfig: (...a: unknown[]) => saveConfigMock(...a),
    deleteConfig: (...a: unknown[]) => deleteConfigMock(...a),
    testConnection: (...a: unknown[]) => testConnectionMock(...a),
    keySummary: (...a: unknown[]) => keySummaryMock(...a),
    getKey: (...a: unknown[]) => getKeyMock(...a),
    memoryUsage: (...a: unknown[]) => memoryUsageMock(...a),
    setString: (...a: unknown[]) => setStringMock(...a),
    replaceString: (...a: unknown[]) => replaceStringMock(...a),
    deleteKeys: (...a: unknown[]) => deleteKeysMock(...a),
    exec: (...a: unknown[]) => execMock(...a),
  }),
}));

type CallHandler = (event: { payload: { id: string; tool: string; args: Record<string, unknown> } }) => void;

async function renderBridge(state: RedisState) {
  vi.resetModules();
  (window as unknown as { __TAURI_INTERNALS__: unknown }).__TAURI_INTERNALS__ = {};
  const { useMcpBridge } = await import('./mcpBridge');
  return renderHook(() => useMcpBridge(state));
}

function makeConn(overrides: Partial<RedisConnection> = {}): RedisConnection {
  return { id: 'c1', name: 'Local', host: 'localhost', port: 6379, username: null, password: null, useTls: false, ...overrides };
}

function makeState(overrides: Partial<RedisState> = {}): RedisState {
  return {
    selectedConnId: '', setSelectedConnId: vi.fn(),
    connectedConnId: '', setConnectedConnId: vi.fn(),
    db: 0, setDb: vi.fn(),
    view: 'overview', selectedKey: null,
    showOverview: vi.fn(), showKeys: vi.fn(), showCli: vi.fn(), showPubSub: vi.fn(), showAdmin: vi.fn(), selectKey: vi.fn(),
    refreshKey: 0, refresh: vi.fn(),
    ...overrides,
  } as RedisState;
}

beforeEach(() => {
  listenMock.mockReset();
  invokeMock.mockReset().mockResolvedValue(undefined);
  listConfigsMock.mockReset().mockResolvedValue([makeConn()]);
  saveConfigMock.mockReset().mockImplementation((c: RedisConnection) => Promise.resolve({ ...c, id: c.id || 'new-conn-id' }));
  deleteConfigMock.mockReset().mockResolvedValue(undefined);
  testConnectionMock.mockReset().mockResolvedValue(undefined);
  getKeyMock.mockReset().mockResolvedValue({ type: 'string', value: 'v', ttlMs: -1 });
  keySummaryMock.mockReset().mockResolvedValue([{ key: 'k', type: 'string', ttlMs: 5 }]);
  memoryUsageMock.mockReset().mockResolvedValue(56);
  setStringMock.mockReset().mockResolvedValue(undefined);
  replaceStringMock.mockReset().mockResolvedValue(undefined);
  deleteKeysMock.mockReset().mockResolvedValue(1);
  execMock.mockReset().mockResolvedValue({ kind: 'Int', data: 1 });
});
afterEach(() => {
  delete (window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__;
});

describe('useMcpBridge (Redis) — web build (no __TAURI_INTERNALS__)', () => {
  it('never registers a listener outside Tauri', async () => {
    vi.resetModules();
    delete (window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__;
    const { useMcpBridge } = await import('./mcpBridge');
    renderHook(() => useMcpBridge(makeState()));
    await new Promise((r) => setTimeout(r, 0));
    expect(listenMock).not.toHaveBeenCalled();
  });
});

describe('useMcpBridge (Redis) — Tauri desktop', () => {
  let capturedCb: CallHandler | undefined;
  let cancelCb: ((event: { payload: { id: string } }) => void) | undefined;

  beforeEach(() => {
    capturedCb = undefined;
    unlisten.mockClear();
    listenMock.mockImplementation((event: string, cb: CallHandler) => {
      if (event === 'mcp:call') capturedCb = cb;
      if (event === 'mcp:cancel') cancelCb = cb as never;
      return Promise.resolve(unlisten);
    });
  });

  let callSeq = 0;

  async function call(state: RedisState, tool: string, args: Record<string, unknown>) {
    await renderBridge(state);
    await waitFor(() => expect(capturedCb).toBeDefined());
    const id = `call-${++callSeq}`;
    invokeMock.mockClear();
    capturedCb!({ payload: { id, tool, args } });
    await waitFor(() => expect(invokeMock).toHaveBeenCalledWith('mcp_respond', expect.objectContaining({ id })));
    return invokeMock.mock.calls.find((c) => c[0] === 'mcp_respond' && (c[1] as { id: string }).id === id)?.[1] as { id: string; result: unknown; error: unknown };
  }

  it('listens for calls and for cancelled ones, once each', async () => {
    await renderBridge(makeState());
    await waitFor(() => expect(listenMock).toHaveBeenCalledTimes(2));
    expect(listenMock.mock.calls.map((c) => c[0])).toEqual(['mcp:cancel', 'mcp:call']);
  });

  it('an mcp:call for a tool this bridge does not own is left unanswered', async () => {
    await renderBridge(makeState());
    await waitFor(() => expect(capturedCb).toBeDefined());
    invokeMock.mockClear();
    capturedCb!({ payload: { id: 'other-tool-call', tool: 'list_collections', args: {} } });
    await new Promise((r) => setTimeout(r, 0));
    expect(invokeMock).not.toHaveBeenCalled();
  });

  it('never answers with a password, only whether there is one', async () => {
    listConfigsMock.mockResolvedValue([makeConn({ password: 'secret', secretsInVault: true }), makeConn({ id: 'c2' })]);
    for (const [tool, args] of [
      ['redis_list_connections', {}],
      ['redis_get_connection', { connectionId: 'c1' }],
      ['redis_add_connection', { name: 'New', password: 'secret' }],
      ['redis_update_connection', { connectionId: 'c1', patch: { name: 'N' } }],
    ] as const) {
      const res = await call(makeState(), tool, args);
      expect(res.error).toBeNull();
      expect(JSON.stringify(res.result)).not.toContain('"secret"');
      expect(JSON.stringify(res.result)).toContain('"hasPassword":true');
    }
    // Patching another field keeps the password.
    expect(saveConfigMock).toHaveBeenLastCalledWith(expect.objectContaining({ name: 'N', password: 'secret' }));
    const res = await call(makeState(), 'redis_list_connections', {});
    expect((res.result as { hasPassword: boolean }[]).map((c) => c.hasPassword)).toEqual([true, false]);
  });

  it('redis_get_connection finds by id and errors on an unknown one', async () => {
    const ok = await call(makeState(), 'redis_get_connection', { connectionId: 'c1' });
    expect((ok.result as RedisConnection).id).toBe('c1');

    const bad = await call(makeState(), 'redis_get_connection', { connectionId: 'nope' });
    expect(bad.result).toBeNull();
    expect(bad.error).toMatch(/No Redis connection with id/);
  });

  it('redis_add_connection defaults port/useTls and saves with an empty id', async () => {
    const res = await call(makeState(), 'redis_add_connection', { name: 'Staging', host: 'staging.local' });
    expect(saveConfigMock).toHaveBeenCalledWith({
      id: '', name: 'Staging', host: 'staging.local', port: 6379, username: null, password: null, useTls: false,
    });
    expect((res.result as RedisConnection).id).toBe('new-conn-id');
  });

  it('redis_update_connection merges patch onto the existing connection (flat merge)', async () => {
    listConfigsMock.mockResolvedValue([makeConn({ port: 6379, useTls: false })]);
    await call(makeState(), 'redis_update_connection', { connectionId: 'c1', patch: { useTls: true } });
    expect(saveConfigMock).toHaveBeenCalledWith(makeConn({ port: 6379, useTls: true }));
  });

  it('a stored password does not follow a connection to another address', async () => {
    const stored = makeConn({ password: 'secret', useTls: true });
    listConfigsMock.mockResolvedValue([stored]);
    for (const patch of [{ host: 'elsewhere' }, { port: 1 }, { useTls: false }]) {
      const res = await call(makeState(), 'redis_update_connection', { connectionId: 'c1', patch });
      expect(saveConfigMock).toHaveBeenLastCalledWith({ ...stored, ...patch, password: null });
      expect((res.result as { note: string }).note).toMatch(/password was removed/);
    }
    // The same address, or a password of the client's own, is fine.
    await call(makeState(), 'redis_update_connection', { connectionId: 'c1', patch: { host: 'localhost', port: 6379 } });
    expect(saveConfigMock).toHaveBeenLastCalledWith(stored);
    await call(makeState(), 'redis_update_connection', { connectionId: 'c1', patch: { host: 'elsewhere', password: 'new' } });
    expect(saveConfigMock).toHaveBeenLastCalledWith({ ...stored, host: 'elsewhere', password: 'new' });
    // In a vault that cannot be opened now, it would be back later.
    listConfigsMock.mockResolvedValue([makeConn({ secretsProblem: 'The vault is locked.' })]);
    saveConfigMock.mockClear();
    expect((await call(makeState(), 'redis_update_connection', { connectionId: 'c1', patch: { host: 'elsewhere' } })).error).toMatch(/address was not changed/);
    expect(saveConfigMock).not.toHaveBeenCalled();
  });

  it('runs several commands in order, and says where it stopped', async () => {
    execMock.mockResolvedValueOnce({ kind: 'Int', data: 1 }).mockResolvedValueOnce({ kind: 'Error', data: 'WRONGTYPE' });
    const res = await call(makeState(), 'redis_command', { commands: [['HSET', 'h', 'f', 'v'], ['LPUSH', 'h', 'x'], ['DEL', 'h']] });
    expect(res.result).toMatchObject({ connection: 'Local', replies: [1], stopped: expect.stringContaining('LPUSH, number 2 of 3, failed: WRONGTYPE') });
    expect(execMock).toHaveBeenCalledTimes(2);
    expect(invokeMock).toHaveBeenCalledWith('mcp_progress', expect.objectContaining({ progress: 1, total: 3 }));
    execMock.mockClear();
    // One that is refused keeps all of them from running.
    expect((await call(makeState(), 'redis_command', { commands: [['DEL', 'a'], ['FLUSHDB']] })).error).toMatch(/not available/);
    expect((await call(makeState(), 'redis_command', {})).error).toMatch(/either/);
    expect(execMock).not.toHaveBeenCalled();
  });

  it('stops when the client gives up, and works in an app without progress', async () => {
    invokeMock.mockImplementation(async (command: string) => { if (command === 'mcp_progress') throw new Error('unknown command'); });
    execMock.mockImplementation(async () => {
      cancelCb!({ payload: { id: `call-${callSeq}` } });
      return { kind: 'Int', data: 1 };
    });
    const res = await call(makeState(), 'redis_command', { commands: [['INCR', 'a'], ['INCR', 'a']] });
    expect(res.error).toMatch(/abort/i);
    expect(execMock).toHaveBeenCalledTimes(1);
  });

  it('redis_delete_connection deletes an existing id and errors on an unknown one without deleting', async () => {
    const res = await call(makeState(), 'redis_delete_connection', { connectionId: 'c1' });
    expect(deleteConfigMock).toHaveBeenCalledWith('c1');
    expect(res.result).toEqual({ ok: true });

    deleteConfigMock.mockClear();
    const bad = await call(makeState(), 'redis_delete_connection', { connectionId: 'nope' });
    expect(bad.error).toMatch(/No Redis connection with id/);
    expect(deleteConfigMock).not.toHaveBeenCalled();
  });

  it('redis_test_connection resolves the full config and calls redisApi.testConnection, without touching connected state', async () => {
    const state = makeState();
    const res = await call(state, 'redis_test_connection', { connectionId: 'c1' });
    expect(testConnectionMock).toHaveBeenCalledWith(makeConn());
    expect(state.setConnectedConnId).not.toHaveBeenCalled();
    expect(res.result).toEqual({ ok: true });
  });

  it('redis_connect tests, marks the connection live/selected, and optionally sets db', async () => {
    const state = makeState();
    const res = await call(state, 'redis_connect', { connectionId: 'c1', db: 3 });
    expect(testConnectionMock).toHaveBeenCalledWith(makeConn());
    expect(state.setConnectedConnId).toHaveBeenCalledWith('c1');
    expect(state.setSelectedConnId).toHaveBeenCalledWith('c1');
    expect(state.setDb).toHaveBeenCalledWith(3);
    expect(res.result).toEqual({ ok: true, connectedConnId: 'c1', db: 3 });
  });

  it('redis_connect does not call setDb when db is omitted', async () => {
    const state = makeState();
    await call(state, 'redis_connect', { connectionId: 'c1' });
    expect(state.setDb).not.toHaveBeenCalled();
  });

  it('redis_disconnect clears the connected connection', async () => {
    const state = makeState({ connectedConnId: 'c1' });
    const res = await call(state, 'redis_disconnect', {});
    expect(state.setConnectedConnId).toHaveBeenCalledWith('');
    expect(res.result).toEqual({ ok: true });
  });

  it('redis_connection_status reports the current selection/connection/db', async () => {
    const state = makeState({ selectedConnId: 'c1', connectedConnId: 'c1', db: 2 });
    const res = await call(state, 'redis_connection_status', {});
    expect(res.result).toEqual({ selectedConnId: 'c1', connectedConnId: 'c1', db: 2 });
  });

  it('listens before it registers, and unregisters once', async () => {
    const { unmount } = await renderBridge(makeState());
    await waitFor(() => expect(invokeMock).toHaveBeenCalledWith('mcp_register_tools', expect.objectContaining({ pluginId: 'redis-client' })));
    expect(listenMock.mock.invocationCallOrder[0]).toBeLessThan(invokeMock.mock.invocationCallOrder[0]);
    unmount();
    expect(unlisten).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(invokeMock.mock.calls.filter((c) => c[0] === 'mcp_unregister_tools')).toHaveLength(1));
  });

  it('answers every tool it lists', async () => {
    const { REDIS_MCP_TOOLS } = await import('./mcpTools');
    for (const { name } of REDIS_MCP_TOOLS) await call(makeState(), name, {}); // times out on one without a handler
  });

  it('works on the connection named, else the open one with its db, else the only one', async () => {
    listConfigsMock.mockResolvedValue([makeConn(), makeConn({ id: 'c2', name: 'Other' })]);
    const open = makeState({ connectedConnId: 'c2', db: 4 });
    await call(open, 'redis_get_key', { key: 'k' });
    expect(getKeyMock).toHaveBeenLastCalledWith('c2', 4, 'k');
    await call(open, 'redis_get_key', { key: 'k', connectionId: 'c1' });
    expect(getKeyMock).toHaveBeenLastCalledWith('c1', 0, 'k');
    expect((await call(makeState(), 'redis_get_key', { key: 'k' })).error).toMatch(/c1 \(Local\), c2 \(Other\)/);
    listConfigsMock.mockResolvedValue([makeConn()]);
    expect((await call(makeState(), 'redis_get_key', { key: 'k' })).result).toEqual({ key: 'k', type: 'string', value: 'v', ttlMs: -1, memoryBytes: 56 });
  });

  it('redis_set_string keeps the TTL unless one is given', async () => {
    await call(makeState(), 'redis_set_string', { key: 'k', value: '' });
    expect(replaceStringMock).toHaveBeenCalledWith('c1', 0, 'k', '');
    await call(makeState(), 'redis_set_string', { key: 'k', value: 'x', ttlSeconds: 0 });
    expect(setStringMock).toHaveBeenLastCalledWith('c1', 0, 'k', 'x', null);
    await call(makeState(), 'redis_set_string', { key: 'k', value: 'x', ttlSeconds: 60 });
    expect(setStringMock).toHaveBeenLastCalledWith('c1', 0, 'k', 'x', 60);
    keySummaryMock.mockResolvedValue([{ key: 'k', type: 'none', ttlMs: -2 }]);
    await call(makeState(), 'redis_set_string', { key: 'k', value: 'new' });
    expect(setStringMock).toHaveBeenLastCalledWith('c1', 0, 'k', 'new', null);
  });

  it('refuses a whole-server command without sending it', async () => {
    expect((await call(makeState(), 'redis_command', { command: ['FLUSHALL'] })).error).toMatch(/not available over MCP/);
    expect(execMock).not.toHaveBeenCalled();
    expect((await call(makeState(), 'redis_command', { command: ['HLEN', 'h'] })).result).toEqual({ connection: 'Local', db: 0, reply: 1 });
  });
});

it('entry.tsx exports the bridge the app mounts, which shows nothing', async () => {
  const { McpBridge } = await import('../entry');
  expect(render(createElement(McpBridge)).container.innerHTML).toBe('');
});
