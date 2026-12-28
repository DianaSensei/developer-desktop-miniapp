import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { createElement } from 'react';
import { render, renderHook, waitFor } from '@testing-library/react';
import type { KafkaState } from './useKafkaState';
import type { BrokerConfig } from './types';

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
const data = {
  listTopics: vi.fn(),
  topicDetails: vi.fn(),
  topicConfigs: vi.fn(),
  topicConsumerGroups: vi.fn(),
  produce: vi.fn(),
  fetchMessages: vi.fn(),
  deleteTopic: vi.fn(),
  createTopic: vi.fn(),
  listGroups: vi.fn(),
  groupDetails: vi.fn(),
};
const stopForBrokerMock = vi.fn();

vi.mock('@tauri-apps/api/event', () => ({ listen: (...args: unknown[]) => listenMock(...args) }));
vi.mock('@tauri-apps/api/core', () => ({ invoke: (...args: unknown[]) => invokeMock(...args) }));
// Lớp lệnh giờ đến từ `useKafkaApi()` (dựng trên SDK của plugin), nên mock đặt ở
// đó thay vì ở `./types` — test không phải biết lớp lệnh được dựng bằng cách
// nào, chỉ cần biết bridge gọi những hàm nào.
vi.mock('./api_sdk', () => ({
  useKafkaApi: () => ({
    listConfigs: (...a: unknown[]) => listConfigsMock(...a),
    saveConfig: (...a: unknown[]) => saveConfigMock(...a),
    deleteConfig: (...a: unknown[]) => deleteConfigMock(...a),
    testConnection: (...a: unknown[]) => testConnectionMock(...a),
    ...data,
  }),
}));
vi.mock('./kafkaConsumerStore', () => ({
  kafkaConsumerStore: { stopForBroker: (...a: unknown[]) => stopForBrokerMock(...a) },
}));

type CallHandler = (event: { payload: { id: string; tool: string; args: Record<string, unknown> } }) => void;

async function renderBridge(state: KafkaState) {
  vi.resetModules();
  (window as unknown as { __TAURI_INTERNALS__: unknown }).__TAURI_INTERNALS__ = {};
  const { useMcpBridge } = await import('./mcpBridge');
  return renderHook(() => useMcpBridge(state));
}

function makeConn(overrides: Partial<BrokerConfig> = {}): BrokerConfig {
  return { id: 'b1', name: 'Local', bootstrapServers: 'localhost:9092', sslEnabled: false, ...overrides };
}

function makeState(overrides: Partial<KafkaState> = {}): KafkaState {
  return {
    selectedBrokerId: '', setSelectedBrokerId: vi.fn(),
    connectedBrokerId: '', setConnectedBrokerId: vi.fn(),
    view: 'topics', selectedTopic: null, selectedGroup: null,
    selectedTab: 'data', setSelectedTab: vi.fn(),
    consumePrefill: null, producePrefill: null, consumeDetailTopic: null,
    showTopics: vi.fn(), showGroups: vi.fn(), showConsumers: vi.fn(), openConsumer: vi.fn(), showProduce: vi.fn(),
    selectTopic: vi.fn(), selectGroup: vi.fn(),
    refreshKey: 0, refresh: vi.fn(),
    ...overrides,
  } as KafkaState;
}

beforeEach(() => {
  listenMock.mockReset();
  invokeMock.mockReset().mockResolvedValue(undefined);
  listConfigsMock.mockReset().mockResolvedValue([makeConn()]);
  saveConfigMock.mockReset().mockImplementation((c: BrokerConfig) => Promise.resolve({ ...c, id: c.id || 'new-conn-id' }));
  deleteConfigMock.mockReset().mockResolvedValue(undefined);
  testConnectionMock.mockReset().mockResolvedValue(undefined);
  stopForBrokerMock.mockReset();
  Object.values(data).forEach((m) => m.mockReset().mockResolvedValue({ groups: [], warnings: [] }));
  data.listTopics.mockResolvedValue([{ name: 'orders', partitionCount: 3, replicationFactor: 1 }, { name: 'users', partitionCount: 1, replicationFactor: 1 }]);
  data.topicDetails.mockResolvedValue({
    name: 'orders', replicationFactor: 1, warnings: [],
    partitions: [0, 1, 2].map((id) => ({ id, leader: 1, earliestOffset: 0, latestOffset: id })),
  });
  data.topicConfigs.mockResolvedValue([{ name: 'retention.ms', value: '1000' }]);
  data.fetchMessages.mockResolvedValue([]);
  data.produce.mockResolvedValue({ partition: 1, offset: 7 });
});
afterEach(() => {
  delete (window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__;
});

describe('useMcpBridge (Kafka) — web build (no __TAURI_INTERNALS__)', () => {
  it('never registers a listener outside Tauri', async () => {
    vi.resetModules();
    delete (window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__;
    const { useMcpBridge } = await import('./mcpBridge');
    renderHook(() => useMcpBridge(makeState()));
    await new Promise((r) => setTimeout(r, 0));
    expect(listenMock).not.toHaveBeenCalled();
  });
});

describe('useMcpBridge (Kafka) — Tauri desktop', () => {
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

  async function call(state: KafkaState, tool: string, args: Record<string, unknown>) {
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

  it('kafka_list_connections returns whatever kafkaApi.listConfigs resolves', async () => {
    listConfigsMock.mockResolvedValue([makeConn({ saslUsername: 'me' })]);
    const res = await call(makeState(), 'kafka_list_connections', {});
    expect(res.error).toBeNull();
    expect(res.result).toEqual([makeConn({ saslUsername: 'me' })]);
  });

  it('kafka_get_connection finds by id and errors on an unknown one', async () => {
    const ok = await call(makeState(), 'kafka_get_connection', { connectionId: 'b1' });
    expect((ok.result as BrokerConfig).id).toBe('b1');

    const bad = await call(makeState(), 'kafka_get_connection', { connectionId: 'nope' });
    expect(bad.result).toBeNull();
    expect(bad.error).toMatch(/No Kafka connection with id/);
  });

  it('kafka_add_connection defaults sslEnabled, saves with an empty id and leaves out a password', async () => {
    const res = await call(makeState(), 'kafka_add_connection', {
      name: 'Staging', bootstrapServers: 'staging:9092', saslPassword: 'secret',
    });
    expect(saveConfigMock).toHaveBeenCalledWith({
      id: '', name: 'Staging', bootstrapServers: 'staging:9092',
      saslMechanism: undefined, saslUsername: undefined, sslEnabled: false,
    });
    expect((res.result as BrokerConfig).id).toBe('new-conn-id');
  });

  it('kafka_update_connection merges patch onto the existing connection (flat merge)', async () => {
    listConfigsMock.mockResolvedValue([makeConn({ sslEnabled: false })]);
    await call(makeState(), 'kafka_update_connection', { connectionId: 'b1', patch: { sslEnabled: true } });
    expect(saveConfigMock).toHaveBeenCalledWith(makeConn({ sslEnabled: true }));
  });

  it('kafka_delete_connection deletes an existing id and errors on an unknown one without deleting', async () => {
    const res = await call(makeState(), 'kafka_delete_connection', { connectionId: 'b1' });
    expect(deleteConfigMock).toHaveBeenCalledWith('b1');
    expect(res.result).toEqual({ ok: true });

    deleteConfigMock.mockClear();
    const bad = await call(makeState(), 'kafka_delete_connection', { connectionId: 'nope' });
    expect(bad.error).toMatch(/No Kafka connection with id/);
    expect(deleteConfigMock).not.toHaveBeenCalled();
  });

  it('kafka_test_connection calls kafkaApi.testConnection by id, without touching connected state', async () => {
    const state = makeState();
    const res = await call(state, 'kafka_test_connection', { connectionId: 'b1' });
    expect(testConnectionMock).toHaveBeenCalledWith('b1');
    expect(state.setConnectedBrokerId).not.toHaveBeenCalled();
    expect(res.result).toEqual({ ok: true });
  });

  it('kafka_connect tests and marks the broker live/selected, stopping consumers on the previous broker', async () => {
    const state = makeState({ connectedBrokerId: 'old-broker' });
    const res = await call(state, 'kafka_connect', { connectionId: 'b1' });
    expect(testConnectionMock).toHaveBeenCalledWith('b1');
    expect(stopForBrokerMock).toHaveBeenCalledWith('old-broker');
    expect(state.setConnectedBrokerId).toHaveBeenCalledWith('b1');
    expect(state.setSelectedBrokerId).toHaveBeenCalledWith('b1');
    expect(res.result).toEqual({ ok: true, connectedBrokerId: 'b1' });
  });

  it('kafka_connect does not stop consumers when reconnecting to the already-connected broker', async () => {
    const state = makeState({ connectedBrokerId: 'b1' });
    await call(state, 'kafka_connect', { connectionId: 'b1' });
    expect(stopForBrokerMock).not.toHaveBeenCalled();
  });

  it('kafka_disconnect stops consumers on the connected broker and clears it', async () => {
    const state = makeState({ connectedBrokerId: 'b1' });
    const res = await call(state, 'kafka_disconnect', {});
    expect(stopForBrokerMock).toHaveBeenCalledWith('b1');
    expect(state.setConnectedBrokerId).toHaveBeenCalledWith('');
    expect(res.result).toEqual({ ok: true });
  });

  it('kafka_disconnect is a no-op on stopForBroker when nothing is connected', async () => {
    const state = makeState({ connectedBrokerId: '' });
    await call(state, 'kafka_disconnect', {});
    expect(stopForBrokerMock).not.toHaveBeenCalled();
    expect(state.setConnectedBrokerId).toHaveBeenCalledWith('');
  });

  it('kafka_connection_status reports the current selection/connection', async () => {
    const state = makeState({ selectedBrokerId: 'b1', connectedBrokerId: 'b1' });
    const res = await call(state, 'kafka_connection_status', {});
    expect(res.result).toEqual({ selectedBrokerId: 'b1', connectedBrokerId: 'b1' });
  });

  it('listens before it registers, and unregisters once', async () => {
    const { unmount } = await renderBridge(makeState());
    await waitFor(() => expect(invokeMock).toHaveBeenCalledWith('mcp_register_tools', expect.objectContaining({ pluginId: 'kafka-explorer' })));
    expect(listenMock.mock.invocationCallOrder[0]).toBeLessThan(invokeMock.mock.invocationCallOrder[0]);
    unmount();
    expect(unlisten).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(invokeMock.mock.calls.filter((c) => c[0] === 'mcp_unregister_tools')).toHaveLength(1));
  });

  it('answers every tool it lists', async () => {
    const { KAFKA_MCP_TOOLS } = await import('./mcpTools');
    for (const { name } of KAFKA_MCP_TOOLS) await call(makeState(), name, {}); // times out on one without a handler
  });

  it('works on the connection named, else the open one, else the only one', async () => {
    listConfigsMock.mockResolvedValue([makeConn(), makeConn({ id: 'b2', name: 'Other' })]);
    await call(makeState({ connectedBrokerId: 'b2' }), 'kafka_list_topics', {});
    expect(data.listTopics).toHaveBeenLastCalledWith('b2');
    await call(makeState({ connectedBrokerId: 'b2' }), 'kafka_list_topics', { connectionId: 'b1' });
    expect(data.listTopics).toHaveBeenLastCalledWith('b1');
    expect((await call(makeState(), 'kafka_list_topics', {})).error).toMatch(/b1 \(Local\), b2 \(Other\)/);
    listConfigsMock.mockResolvedValue([makeConn()]);
    expect((await call(makeState(), 'kafka_list_topics', { query: 'ORD' })).result).toEqual([{ name: 'orders', partitionCount: 3, replicationFactor: 1 }]);
  });

  it('kafka_topic_details scans groups only when asked', async () => {
    const plain = await call(makeState(), 'kafka_topic_details', { topic: 'orders' });
    expect(plain.result).toMatchObject({ messages: 3 });
    expect(data.topicConsumerGroups).not.toHaveBeenCalled();
    const full = await call(makeState(), 'kafka_topic_details', { topic: 'orders', includeConfig: true, includeGroups: true });
    expect(full.result).toMatchObject({ config: { 'retention.ms': '1000' }, consumers: { groups: [] } });
  });

  it('kafka_produce picks the partition as the Produce screen does', async () => {
    const { partitionForKey } = await import('./partitioner');
    await call(makeState(), 'kafka_produce', { topic: 'orders', key: 'user-1', value: 'v', headers: { a: 1 } });
    expect(data.produce).toHaveBeenLastCalledWith('b1', 'orders', partitionForKey('user-1', 3), 'user-1', 'v', { a: '1' });
    await call(makeState(), 'kafka_produce', { topic: 'orders', value: '', partition: 2 });
    expect(data.produce).toHaveBeenLastCalledWith('b1', 'orders', 2, null, '', {});
  });

  it('kafka_fetch_messages explains an offset without a partition, and one that is not there', async () => {
    expect((await call(makeState(), 'kafka_fetch_messages', { topic: 'orders', offset: 3 })).error).toMatch(/needs "partition"/);
    expect((await call(makeState(), 'kafka_fetch_messages', { topic: 'orders', partition: 9 })).error).toMatch(/no partition 9/);
    expect(data.fetchMessages).not.toHaveBeenCalled();
  });
});

it('entry.tsx exports the bridge the app mounts, which shows nothing', async () => {
  const { McpBridge } = await import('../entry');
  expect(render(createElement(McpBridge)).container.innerHTML).toBe('');
});
