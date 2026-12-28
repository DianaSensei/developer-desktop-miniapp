import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { createElement } from 'react';
import { render, renderHook, waitFor } from '@testing-library/react';
import type { RabbitState } from './useRabbitState';
import type { RabbitConnection } from './types';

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
const amqpTestMock = vi.fn();
const mgmtTestConnectionMock = vi.fn();
const amqp = {
  publish: vi.fn(), rpcCall: vi.fn(), amqpQueuesInfo: vi.fn(), amqpExchangesInfo: vi.fn(),
  amqpDeclareQueue: vi.fn(), amqpDeclareExchange: vi.fn(), amqpBindQueue: vi.fn(), consumeStart: vi.fn(),
};
const mgmt = {
  overview: vi.fn(), nodes: vi.fn(), listQueuesPaged: vi.fn(), queue: vi.fn(), queueBindings: vi.fn(), createQueue: vi.fn(),
  listExchanges: vi.fn(), exchange: vi.fn(), exchangeBindings: vi.fn(), createExchange: vi.fn(), createBinding: vi.fn(),
};
const stopForConnMock = vi.fn();

vi.mock('@tauri-apps/api/event', () => ({ listen: (...args: unknown[]) => listenMock(...args) }));
vi.mock('@tauri-apps/api/core', () => ({ invoke: (...args: unknown[]) => invokeMock(...args) }));
// Lớp lệnh giờ đến từ `useRabbitApi()` (dựng trên SDK của plugin), nên mock đặt
// ở đó thay vì ở `./types` — test không phải biết lớp lệnh được dựng bằng cách
// nào, chỉ cần biết bridge gọi những hàm nào.
vi.mock('./api_sdk', () => ({
  useRabbitApi: () => ({
    listConfigs: (...a: unknown[]) => listConfigsMock(...a),
    saveConfig: (...a: unknown[]) => saveConfigMock(...a),
    deleteConfig: (...a: unknown[]) => deleteConfigMock(...a),
    amqpTest: (...a: unknown[]) => amqpTestMock(...a),
    ...amqp,
  }),
}));
vi.mock('./api', () => ({
  rabbitMgmt: { testConnection: (...a: unknown[]) => mgmtTestConnectionMock(...a), ...mgmt },
}));
vi.mock('./consumerStore', () => ({
  consumerStore: { stopForConn: (...a: unknown[]) => stopForConnMock(...a) },
}));

type CallHandler = (event: { payload: { id: string; tool: string; args: Record<string, unknown> } }) => void;

async function renderBridge(state: RabbitState) {
  vi.resetModules();
  (window as unknown as { __TAURI_INTERNALS__: unknown }).__TAURI_INTERNALS__ = {};
  const { useMcpBridge } = await import('./mcpBridge');
  return renderHook(() => useMcpBridge(state));
}

function makeConn(overrides: Partial<RabbitConnection> = {}): RabbitConnection {
  return {
    id: 'c1', name: 'Local', host: 'localhost', port: 15672, vhost: '/',
    username: 'guest', password: 'guest', useTls: false, amqpPort: 5672, amqpOnly: true,
    ...overrides,
  };
}

function makeState(overrides: Partial<RabbitState> = {}): RabbitState {
  return {
    selectedConnId: '', setSelectedConnId: vi.fn(),
    connectedConnId: '', setConnectedConnId: vi.fn(),
    view: 'overview', selectedQueue: null, selectedExchange: null,
    rpcPrefill: null, consumerPrefill: null, consumeDetailQueue: null,
    showOverview: vi.fn(), showConnections: vi.fn(), showRpc: vi.fn(), showConsumers: vi.fn(),
    openConsumer: vi.fn(), showQueues: vi.fn(), showExchanges: vi.fn(),
    selectQueue: vi.fn(), selectExchange: vi.fn(),
    refreshKey: 0, refresh: vi.fn(),
    ...overrides,
  } as RabbitState;
}

beforeEach(() => {
  listenMock.mockReset();
  [...Object.values(amqp), ...Object.values(mgmt)].forEach((m) => m.mockReset().mockResolvedValue([]));
  amqp.rpcCall.mockResolvedValue({ payload: 'pong', correlationId: null, contentType: null });
  amqp.publish.mockResolvedValue({ confirmed: true, routed: true, returnReason: null });
  mgmt.listQueuesPaged.mockResolvedValue({ items: [{ name: 'orders', vhost: '/', messages: 3 }], page: 1, pageCount: 1, totalCount: 1, filteredCount: 1 });
  invokeMock.mockReset().mockResolvedValue(undefined);
  listConfigsMock.mockReset().mockResolvedValue([makeConn()]);
  saveConfigMock.mockReset().mockImplementation((c: RabbitConnection) => Promise.resolve({ ...c, id: c.id || 'new-conn-id' }));
  deleteConfigMock.mockReset().mockResolvedValue(undefined);
  amqpTestMock.mockReset().mockResolvedValue(undefined);
  mgmtTestConnectionMock.mockReset().mockResolvedValue(undefined);
  stopForConnMock.mockReset();
});
afterEach(() => {
  delete (window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__;
});

describe('useMcpBridge (RabbitMQ) — web build (no __TAURI_INTERNALS__)', () => {
  it('never registers a listener outside Tauri', async () => {
    vi.resetModules();
    delete (window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__;
    const { useMcpBridge } = await import('./mcpBridge');
    renderHook(() => useMcpBridge(makeState()));
    await new Promise((r) => setTimeout(r, 0));
    expect(listenMock).not.toHaveBeenCalled();
  });
});

describe('useMcpBridge (RabbitMQ) — Tauri desktop', () => {
  let capturedCb: CallHandler | undefined;

  beforeEach(() => {
    capturedCb = undefined;
    unlisten.mockClear();
    listenMock.mockImplementation((event: string, cb: CallHandler) => {
      if (event === 'mcp:call') capturedCb = cb;
      return Promise.resolve(unlisten);
    });
  });

  let callSeq = 0;

  async function call(state: RabbitState, tool: string, args: Record<string, unknown>) {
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
    capturedCb!({ payload: { id: 'other-tool-call', tool: 'mock_status', args: {} } });
    await new Promise((r) => setTimeout(r, 0));
    expect(invokeMock).not.toHaveBeenCalled();
  });

  it('never answers with a password or a client identity, only whether there is one', async () => {
    listConfigsMock.mockResolvedValue([
      makeConn({ password: 'secret', clientPkcs12B64: 'a2V5', clientPkcs12Password: 'p12pw', secretsInVault: true }),
    ]);
    for (const [tool, args] of [
      ['rabbit_list_connections', {}],
      ['rabbit_get_connection', { connectionId: 'c1' }],
      ['rabbit_update_connection', { connectionId: 'c1', patch: { name: 'N' } }],
    ] as const) {
      const res = await call(makeState(), tool, args);
      expect(res.error).toBeNull();
      const text = JSON.stringify(res.result);
      for (const secret of ['"secret"', 'a2V5', 'p12pw']) expect(text).not.toContain(secret);
      expect(text).toContain('"hasPassword":true,"hasClientIdentity":true');
    }
    // Patching another field keeps them.
    expect(saveConfigMock).toHaveBeenLastCalledWith(expect.objectContaining({ name: 'N', password: 'secret', clientPkcs12B64: 'a2V5' }));
  });

  it('rabbit_get_connection finds by id and errors on an unknown one', async () => {
    const ok = await call(makeState(), 'rabbit_get_connection', { connectionId: 'c1' });
    expect((ok.result as RabbitConnection).id).toBe('c1');

    const bad = await call(makeState(), 'rabbit_get_connection', { connectionId: 'nope' });
    expect(bad.result).toBeNull();
    expect(bad.error).toMatch(/No RabbitMQ connection with id/);
  });

  it('rabbit_add_connection defaults port/vhost/credentials/amqpPort/amqpOnly and saves with an empty id', async () => {
    const res = await call(makeState(), 'rabbit_add_connection', { name: 'Staging', host: 'staging.local' });
    expect(saveConfigMock).toHaveBeenCalledWith({
      id: '', name: 'Staging', host: 'staging.local', port: 15672, vhost: '/',
      username: 'guest', password: 'guest', useTls: false, amqpPort: 5672, amqpOnly: true,
    });
    expect((res.result as RabbitConnection).id).toBe('new-conn-id');
  });

  it('stored secrets do not follow a connection to another address', async () => {
    const stored = makeConn({ password: 'secret', clientPkcs12B64: 'a2V5', clientPkcs12Password: 'p12pw', useTls: true });
    listConfigsMock.mockResolvedValue([stored]);
    for (const patch of [{ host: 'elsewhere' }, { amqpPort: 1 }, { extraHosts: ['elsewhere'] }, { useTls: false }]) {
      const res = await call(makeState(), 'rabbit_update_connection', { connectionId: 'c1', patch });
      expect(saveConfigMock).toHaveBeenLastCalledWith({ ...stored, ...patch, password: '', clientPkcs12B64: null, clientPkcs12Password: null });
      expect((res.result as { note: string }).note).toMatch(/were removed/);
    }
    await call(makeState(), 'rabbit_update_connection', { connectionId: 'c1', patch: { vhost: '/dev' } });
    expect(saveConfigMock).toHaveBeenLastCalledWith({ ...stored, vhost: '/dev' });
  });

  it('rabbit_request waits for the reply', async () => {
    const res = await call(makeState(), 'rabbit_request', { routingKey: 'rpc', payload: 'ping', headers: { n: 1 } });
    expect(amqp.rpcCall).toHaveBeenCalledWith(expect.objectContaining({ configId: 'c1', exchange: '', routingKey: 'rpc', headers: { n: '1' }, timeoutMs: 10_000 }));
    expect(res.result).toMatchObject({ connection: 'Local', payload: 'pong' });
  });

  it('rabbit_overview shows what blocks publishers, and does without the nodes', async () => {
    listConfigsMock.mockResolvedValue([makeConn({ amqpOnly: false })]);
    mgmt.overview.mockResolvedValue({ rabbitmq_version: '4.0' });
    mgmt.nodes.mockResolvedValue([{ name: 'rabbit@a', running: true, mem_alarm: true, disk_free_alarm: false }]);
    expect((await call(makeState(), 'rabbit_overview', {})).result).toMatchObject({ version: '4.0', nodes: [{ name: 'rabbit@a', alarms: ['memory'] }] });
    mgmt.nodes.mockRejectedValue(new Error('403'));
    expect((await call(makeState(), 'rabbit_overview', {})).result).toMatchObject({ version: '4.0', nodes: [] });
  });

  it('rabbit_update_connection merges patch onto the existing connection (flat merge)', async () => {
    listConfigsMock.mockResolvedValue([makeConn({ useTls: false })]);
    await call(makeState(), 'rabbit_update_connection', { connectionId: 'c1', patch: { useTls: true } });
    expect(saveConfigMock).toHaveBeenCalledWith(makeConn({ useTls: true }));
  });

  it('rabbit_delete_connection deletes an existing id and errors on an unknown one without deleting', async () => {
    const res = await call(makeState(), 'rabbit_delete_connection', { connectionId: 'c1' });
    expect(deleteConfigMock).toHaveBeenCalledWith('c1');
    expect(res.result).toEqual({ ok: true });

    deleteConfigMock.mockClear();
    const bad = await call(makeState(), 'rabbit_delete_connection', { connectionId: 'nope' });
    expect(bad.error).toMatch(/No RabbitMQ connection with id/);
    expect(deleteConfigMock).not.toHaveBeenCalled();
  });

  it('rabbit_test_connection runs only the AMQP test for an amqpOnly profile, without touching connected state', async () => {
    const state = makeState();
    const res = await call(state, 'rabbit_test_connection', { connectionId: 'c1' });
    expect(amqpTestMock).toHaveBeenCalledWith(makeConn());
    expect(mgmtTestConnectionMock).not.toHaveBeenCalled();
    expect(state.setConnectedConnId).not.toHaveBeenCalled();
    expect(res.result).toEqual({ ok: true });
  });

  it('rabbit_test_connection also runs the management API test when amqpOnly is false', async () => {
    listConfigsMock.mockResolvedValue([makeConn({ amqpOnly: false })]);
    await call(makeState(), 'rabbit_test_connection', { connectionId: 'c1' });
    expect(amqpTestMock).toHaveBeenCalledWith(makeConn({ amqpOnly: false }));
    expect(mgmtTestConnectionMock).toHaveBeenCalledWith(makeConn({ amqpOnly: false }));
  });

  it('rabbit_connect tests and marks the connection live/selected, stopping consumers on the previous connection', async () => {
    const state = makeState({ connectedConnId: 'old-conn' });
    const res = await call(state, 'rabbit_connect', { connectionId: 'c1' });
    expect(amqpTestMock).toHaveBeenCalledWith(makeConn());
    expect(stopForConnMock).toHaveBeenCalledWith('old-conn');
    expect(state.setConnectedConnId).toHaveBeenCalledWith('c1');
    expect(state.setSelectedConnId).toHaveBeenCalledWith('c1');
    expect(res.result).toEqual({ ok: true, connectedConnId: 'c1' });
  });

  it('rabbit_connect does not stop consumers when reconnecting to the already-connected connection', async () => {
    const state = makeState({ connectedConnId: 'c1' });
    await call(state, 'rabbit_connect', { connectionId: 'c1' });
    expect(stopForConnMock).not.toHaveBeenCalled();
  });

  it('rabbit_disconnect stops consumers on the connected connection and clears it', async () => {
    const state = makeState({ connectedConnId: 'c1' });
    const res = await call(state, 'rabbit_disconnect', {});
    expect(stopForConnMock).toHaveBeenCalledWith('c1');
    expect(state.setConnectedConnId).toHaveBeenCalledWith('');
    expect(res.result).toEqual({ ok: true });
  });

  it('rabbit_disconnect is a no-op on stopForConn when nothing is connected', async () => {
    const state = makeState({ connectedConnId: '' });
    await call(state, 'rabbit_disconnect', {});
    expect(stopForConnMock).not.toHaveBeenCalled();
    expect(state.setConnectedConnId).toHaveBeenCalledWith('');
  });

  it('rabbit_connection_status reports the current selection/connection', async () => {
    const state = makeState({ selectedConnId: 'c1', connectedConnId: 'c1' });
    const res = await call(state, 'rabbit_connection_status', {});
    expect(res.result).toEqual({ selectedConnId: 'c1', connectedConnId: 'c1' });
  });

  it('listens before it registers, and unregisters once', async () => {
    const { unmount } = await renderBridge(makeState());
    await waitFor(() => expect(invokeMock).toHaveBeenCalledWith('mcp_register_tools', expect.objectContaining({ pluginId: 'rabbit-client' })));
    expect(listenMock.mock.invocationCallOrder[0]).toBeLessThan(invokeMock.mock.invocationCallOrder[0]);
    unmount();
    expect(unlisten).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(invokeMock.mock.calls.filter((c) => c[0] === 'mcp_unregister_tools')).toHaveLength(1));
  });

  it('answers every tool it lists', async () => {
    const { RABBIT_MCP_TOOLS } = await import('./mcpTools');
    for (const { name } of RABBIT_MCP_TOOLS) await call(makeState(), name, {}); // times out on one without a handler
  });

  it('works on the connection named, else the open one, else the only one', async () => {
    listConfigsMock.mockResolvedValue([makeConn({ amqpOnly: false }), makeConn({ id: 'c2', name: 'Other', amqpOnly: false })]);
    const open = makeState({ connectedConnId: 'c2' });
    await call(open, 'rabbit_list_queues', { query: 'ord' });
    expect(mgmt.listQueuesPaged).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'c2' }), { page: 1, pageSize: 100, name: 'ord' });
    await call(open, 'rabbit_list_queues', { connectionId: 'c1' });
    expect(mgmt.listQueuesPaged).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'c1' }), expect.anything());
    expect((await call(makeState(), 'rabbit_list_queues', {})).error).toMatch(/c1 \(Local\), c2 \(Other\)/);
  });

  it('an AMQP-only connection asks for names, and says why it cannot list', async () => {
    expect((await call(makeState(), 'rabbit_list_queues', {})).error).toMatch(/AMQP cannot list queues/);
    expect((await call(makeState(), 'rabbit_overview', {})).error).toMatch(/management API/);
    await call(makeState(), 'rabbit_list_queues', { names: ['orders'] });
    expect(amqp.amqpQueuesInfo).toHaveBeenLastCalledWith('c1', ['orders']);
    expect(mgmt.listQueuesPaged).not.toHaveBeenCalled();
    // A queue made here is known from then on, as in the app.
    await call(makeState(), 'rabbit_create_queue', { queue: 'made-here' });
    expect(amqp.amqpDeclareQueue).toHaveBeenLastCalledWith('c1', 'made-here', true, false);
  });

  it('rabbit_publish waits for the confirm and asks to be told when nothing got it', async () => {
    const res = await call(makeState(), 'rabbit_publish', { routingKey: 'orders', payload: '{}', properties: { contentType: 'application/json', headers: { n: 1 } } });
    expect(amqp.publish).toHaveBeenCalledWith({
      configId: 'c1', exchange: '', routingKey: 'orders', payload: '{}', mandatory: true, confirm: true,
      properties: { persistent: true, contentType: 'application/json', headers: { n: '1' } },
    });
    expect(res.result).toMatchObject({ routed: true });
  });
});

it('entry.tsx exports the bridge the app mounts, which shows nothing', async () => {
  const { McpBridge } = await import('../entry');
  expect(render(createElement(McpBridge)).container.innerHTML).toBe('');
});
