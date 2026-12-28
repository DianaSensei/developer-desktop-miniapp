import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { createElement } from 'react';
import { render, renderHook, waitFor } from '@testing-library/react';
import type { ContainerToolState } from './useContainerState';
import type { ContainerConnection, LogLine, StatsFrame } from './types';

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
const listMock = vi.fn();
const detailsMock = vi.fn();
const startMock = vi.fn();
const stopMock = vi.fn();
const restartMock = vi.fn();
const pauseMock = vi.fn();
const unpauseMock = vi.fn();
const removeMock = vi.fn();
const logsStartMock = vi.fn();
const logsStopMock = vi.fn();
const statsSnapshotMock = vi.fn();
const imageListMock = vi.fn();
const imageDetailsMock = vi.fn();
const imageRemoveMock = vi.fn();
const emptyList = vi.fn(async () => []);
const more = {
  updateResources: vi.fn(), systemDf: vi.fn(), volumeSizes: vi.fn(), prune: vi.fn(), imagePrune: vi.fn(), volumePrune: vi.fn(), networkPrune: vi.fn(),
  imagePull: vi.fn(), volumeRemove: vi.fn(), networkRemove: vi.fn(),
};

vi.mock('@tauri-apps/api/event', () => ({ listen: (...args: unknown[]) => listenMock(...args) }));
vi.mock('@tauri-apps/api/core', () => ({
  invoke: (...args: unknown[]) => invokeMock(...args),
}));
// Lớp lệnh giờ đến từ `useContainerApi()` (dựng trên SDK của plugin), nên mock
// đặt ở đó thay vì ở `./types` — test không phải biết lớp lệnh được dựng bằng
// cách nào, chỉ cần biết bridge gọi những hàm nào.
vi.mock('./api_sdk', () => ({
  useContainerApi: () => ({
      listConfigs: (...a: unknown[]) => listConfigsMock(...a),
      saveConfig: (...a: unknown[]) => saveConfigMock(...a),
      deleteConfig: (...a: unknown[]) => deleteConfigMock(...a),
      testConnection: (...a: unknown[]) => testConnectionMock(...a),
      list: (...a: unknown[]) => listMock(...a),
      details: (...a: unknown[]) => detailsMock(...a),
      start: (...a: unknown[]) => startMock(...a),
      stop: (...a: unknown[]) => stopMock(...a),
      restart: (...a: unknown[]) => restartMock(...a),
      pause: (...a: unknown[]) => pauseMock(...a),
      unpause: (...a: unknown[]) => unpauseMock(...a),
      remove: (...a: unknown[]) => removeMock(...a),
      logsStart: (...a: unknown[]) => logsStartMock(...a),
      statsSnapshot: (...a: unknown[]) => statsSnapshotMock(...a),
      imageList: (...a: unknown[]) => imageListMock(...a),
      imageDetails: (...a: unknown[]) => imageDetailsMock(...a),
      imageRemove: (...a: unknown[]) => imageRemoveMock(...a),
      volumeList: emptyList,
      networkList: emptyList,
      detectSockets: emptyList,
      ...more,
    }),
}));

type CallHandler = (event: { payload: { id: string; tool: string; args: Record<string, unknown> } }) => void;

async function renderBridge(state: ContainerToolState) {
  vi.resetModules();
  (window as unknown as { __TAURI_INTERNALS__: unknown }).__TAURI_INTERNALS__ = {};
  const { useMcpBridge } = await import('./mcpBridge');
  return renderHook(() => useMcpBridge(state));
}

function makeConn(overrides: Partial<ContainerConnection> = {}): ContainerConnection {
  return { id: 'c1', name: 'Local', socketPath: '/var/run/docker.sock', ...overrides };
}

function makeState(overrides: Partial<ContainerToolState> = {}): ContainerToolState {
  return {
    selectedConnId: '', setSelectedConnId: vi.fn(),
    connectedConnId: '', setConnectedConnId: vi.fn(),
    view: 'overview',
    showOverview: vi.fn(), showContainers: vi.fn(), showImages: vi.fn(),
    showVolumes: vi.fn(), showNetworks: vi.fn(), showCompose: vi.fn(),
    refreshKey: 0, refresh: vi.fn(),
    ...overrides,
  } as ContainerToolState;
}

beforeEach(() => {
  listenMock.mockReset();
  invokeMock.mockReset().mockResolvedValue(undefined);
  listConfigsMock.mockReset().mockResolvedValue([makeConn()]);
  saveConfigMock.mockReset().mockImplementation((c: ContainerConnection) => Promise.resolve({ ...c, id: c.id || 'new-conn-id' }));
  deleteConfigMock.mockReset().mockResolvedValue(undefined);
  testConnectionMock.mockReset().mockResolvedValue(undefined);
  listMock.mockReset().mockResolvedValue([]);
  detailsMock.mockReset().mockResolvedValue({ id: 'ctr1', name: 'web', running: true, env: ['DB_PASSWORD=pw', 'A=1'] });
  startMock.mockReset().mockResolvedValue(undefined);
  stopMock.mockReset().mockResolvedValue(undefined);
  restartMock.mockReset().mockResolvedValue(undefined);
  pauseMock.mockReset().mockResolvedValue(undefined);
  unpauseMock.mockReset().mockResolvedValue(undefined);
  removeMock.mockReset().mockResolvedValue(undefined);
  logsStopMock.mockReset().mockResolvedValue(undefined);
  logsStartMock.mockReset().mockResolvedValue({ stop: logsStopMock });
  statsSnapshotMock.mockReset().mockResolvedValue({});
  imageListMock.mockReset().mockResolvedValue([]);
  imageDetailsMock.mockReset().mockResolvedValue({ id: 'img1' });
  imageRemoveMock.mockReset().mockResolvedValue(undefined);
  Object.values(more).forEach((m) => m.mockReset().mockResolvedValue({}));
});
afterEach(() => {
  delete (window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__;
});

describe('useMcpBridge (Container) — web build (no __TAURI_INTERNALS__)', () => {
  it('never registers a listener outside Tauri', async () => {
    vi.resetModules();
    delete (window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__;
    const { useMcpBridge } = await import('./mcpBridge');
    renderHook(() => useMcpBridge(makeState()));
    await new Promise((r) => setTimeout(r, 0));
    expect(listenMock).not.toHaveBeenCalled();
  });
});

describe('useMcpBridge (Container) — Tauri desktop', () => {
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

  async function call(state: ContainerToolState, tool: string, args: Record<string, unknown>) {
    await renderBridge(state);
    await waitFor(() => expect(capturedCb).toBeDefined());
    const id = `call-${++callSeq}`;
    invokeMock.mockClear();
    capturedCb!({ payload: { id, tool, args } });
    await waitFor(() => expect(invokeMock).toHaveBeenCalledWith('mcp_respond', expect.objectContaining({ id })), { timeout: 3000 });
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

  // ── Connections ────────────────────────────────────────────────────────

  it('container_list_connections returns whatever containerApi.listConfigs resolves', async () => {
    const res = await call(makeState(), 'container_list_connections', {});
    expect(res.error).toBeNull();
    expect(res.result).toEqual([makeConn()]);
  });

  it('container_get_connection finds by id and errors on an unknown one', async () => {
    const ok = await call(makeState(), 'container_get_connection', { connectionId: 'c1' });
    expect((ok.result as ContainerConnection).id).toBe('c1');

    const bad = await call(makeState(), 'container_get_connection', { connectionId: 'nope' });
    expect(bad.result).toBeNull();
    expect(bad.error).toMatch(/No container connection with id/);
  });

  it('container_add_connection requires name and socketPath, saves with an empty id', async () => {
    const res = await call(makeState(), 'container_add_connection', { name: 'Colima', socketPath: '/tmp/colima.sock' });
    expect(saveConfigMock).toHaveBeenCalledWith({ id: '', name: 'Colima', socketPath: '/tmp/colima.sock' });
    expect((res.result as ContainerConnection).id).toBe('new-conn-id');
  });

  it('container_update_connection merges patch onto the existing connection (flat merge)', async () => {
    await call(makeState(), 'container_update_connection', { connectionId: 'c1', patch: { socketPath: '/tmp/other.sock' } });
    expect(saveConfigMock).toHaveBeenCalledWith(makeConn({ socketPath: '/tmp/other.sock' }));
  });

  it('container_delete_connection deletes an existing id and errors on an unknown one', async () => {
    const res = await call(makeState(), 'container_delete_connection', { connectionId: 'c1' });
    expect(deleteConfigMock).toHaveBeenCalledWith('c1');
    expect(res.result).toEqual({ ok: true });

    deleteConfigMock.mockClear();
    const bad = await call(makeState(), 'container_delete_connection', { connectionId: 'nope' });
    expect(bad.error).toMatch(/No container connection with id/);
    expect(deleteConfigMock).not.toHaveBeenCalled();
  });

  it('container_test_connection tests without touching connected state', async () => {
    const state = makeState();
    const res = await call(state, 'container_test_connection', { connectionId: 'c1' });
    expect(testConnectionMock).toHaveBeenCalledWith(makeConn());
    expect(state.setConnectedConnId).not.toHaveBeenCalled();
    expect(res.result).toEqual({ ok: true });
  });

  it('container_connect tests and marks the connection live/selected', async () => {
    const state = makeState();
    const res = await call(state, 'container_connect', { connectionId: 'c1' });
    expect(testConnectionMock).toHaveBeenCalledWith(makeConn());
    expect(state.setConnectedConnId).toHaveBeenCalledWith('c1');
    expect(state.setSelectedConnId).toHaveBeenCalledWith('c1');
    expect(res.result).toEqual({ ok: true, connectedConnId: 'c1' });
  });

  it('container_disconnect clears the connected connection', async () => {
    const state = makeState({ connectedConnId: 'c1' });
    const res = await call(state, 'container_disconnect', {});
    expect(state.setConnectedConnId).toHaveBeenCalledWith('');
    expect(res.result).toEqual({ ok: true });
  });

  it('container_connection_status reports the current selection/connection', async () => {
    const state = makeState({ selectedConnId: 'c1', connectedConnId: 'c1' });
    const res = await call(state, 'container_connection_status', {});
    expect(res.result).toEqual({ selectedConnId: 'c1', connectedConnId: 'c1' });
  });

  // ── Lifecycle (require an active connection) ──────────────────────────

  it('works on the connection named, else the open one, else the only one', async () => {
    const other = makeConn({ id: 'c2', name: 'Other' });
    listConfigsMock.mockResolvedValue([makeConn(), other]);
    await call(makeState({ connectedConnId: 'c2' }), 'container_list', {});
    expect(listMock).toHaveBeenLastCalledWith(other, false);
    await call(makeState({ connectedConnId: 'c2' }), 'container_list', { connectionId: 'c1' });
    expect(listMock).toHaveBeenLastCalledWith(makeConn(), false);
    expect((await call(makeState(), 'container_list', {})).error).toMatch(/c1 \(Local\), c2 \(Other\)/);
    listConfigsMock.mockResolvedValue([]);
    expect((await call(makeState(), 'container_list', {})).error).toMatch(/container_detect_sockets/);
    expect(listMock).toHaveBeenCalledTimes(2);
  });

  it('container_list resolves the active connection and forwards `all`', async () => {
    listMock.mockResolvedValue([{ Id: 'ctr1', Names: ['/web'] }, { Id: 'ctr2', Names: ['/db'] }]);
    const res = await call(makeState({ connectedConnId: 'c1' }), 'container_list', { all: true, query: 'WEB' });
    expect(listMock).toHaveBeenCalledWith(makeConn(), true);
    expect(res.result).toEqual([expect.objectContaining({ id: 'ctr1' })]);
  });

  it('container_inspect returns curated details without credentials', async () => {
    const res = await call(makeState({ connectedConnId: 'c1' }), 'container_inspect', { containerId: 'ctr1' });
    expect(detailsMock).toHaveBeenCalledWith(makeConn(), 'ctr1');
    expect(res.result).toEqual({ id: 'ctr1', name: 'web', running: true, env: ['DB_PASSWORD=••••••••', 'A=1'] });
  });

  it('container_start/stop/restart/pause/unpause forward to the matching containerApi call', async () => {
    const state = makeState({ connectedConnId: 'c1' });
    await call(state, 'container_start', { containerId: 'ctr1' });
    expect(startMock).toHaveBeenCalledWith(makeConn(), 'ctr1');
    await call(state, 'container_stop', { containerId: 'ctr1' });
    expect(stopMock).toHaveBeenCalledWith(makeConn(), 'ctr1');
    await call(state, 'container_restart', { containerId: 'ctr1' });
    expect(restartMock).toHaveBeenCalledWith(makeConn(), 'ctr1');
    await call(state, 'container_pause', { containerId: 'ctr1' });
    expect(pauseMock).toHaveBeenCalledWith(makeConn(), 'ctr1');
    await call(state, 'container_unpause', { containerId: 'ctr1' });
    expect(unpauseMock).toHaveBeenCalledWith(makeConn(), 'ctr1');
  });

  it('container_remove forwards force', async () => {
    await call(makeState({ connectedConnId: 'c1' }), 'container_remove', { containerId: 'ctr1', force: true });
    expect(removeMock).toHaveBeenCalledWith(makeConn(), 'ctr1', true);
  });

  it('container_stats returns the snapshot for the requested container, errors if absent', async () => {
    const frame: StatsFrame = { cpuPercent: 1.5, memUsageBytes: 100, memLimitBytes: 1000, netRxBytes: 0, netTxBytes: 0 };
    statsSnapshotMock.mockResolvedValue({ ctr1: frame });
    const ok = await call(makeState({ connectedConnId: 'c1' }), 'container_stats', { containerId: 'ctr1' });
    expect(statsSnapshotMock).toHaveBeenCalledWith(makeConn(), ['ctr1']);
    expect(ok.result).toEqual(frame);

    statsSnapshotMock.mockResolvedValue({});
    const bad = await call(makeState({ connectedConnId: 'c1' }), 'container_stats', { containerId: 'ctr1' });
    expect(bad.error).toMatch(/No stats available/);
  });

  it('container_logs collects lines streamed through onLine within the window, then stops the subscription', async () => {
    let capturedOnLine: ((line: LogLine) => void) | undefined;
    logsStartMock.mockImplementation((_config, _id, _tail, _since, _until, _ts, onLine: (line: LogLine) => void) => {
      capturedOnLine = onLine;
      return Promise.resolve({ stop: logsStopMock });
    });

    await renderBridge(makeState({ connectedConnId: 'c1' }));
    await waitFor(() => expect(capturedCb).toBeDefined());
    const id = `call-${++callSeq}`;
    invokeMock.mockClear();
    capturedCb!({ payload: { id, tool: 'container_logs', args: { containerId: 'ctr1' } } });

    await waitFor(() => expect(capturedOnLine).toBeDefined());
    capturedOnLine?.({ stream: 'stdout', message: 'hello' });
    capturedOnLine?.({ stream: 'stdout', message: 'world' });

    await waitFor(
      () => expect(invokeMock).toHaveBeenCalledWith('mcp_respond', expect.objectContaining({ id })),
      { timeout: 3000 },
    );
    const res = invokeMock.mock.calls.find((c) => c[0] === 'mcp_respond' && (c[1] as { id: string }).id === id)?.[1] as { result: unknown };

    expect(logsStartMock).toHaveBeenCalledWith(makeConn(), 'ctr1', '100', 0, 0, false, expect.anything());
    expect(logsStopMock).toHaveBeenCalled();
    expect(res.result).toEqual({ log: 'hello\nworld', lines: 2 });
  }, 10000);

  it('container_logs tells an empty log from a container that is not there', async () => {
    const state = makeState({ connectedConnId: 'c1' });
    expect((await call(state, 'container_logs', { containerId: 'ctr1' })).result).toEqual({ log: '', lines: 0 });
    detailsMock.mockRejectedValue(new Error('No such container: nope'));
    expect((await call(state, 'container_logs', { containerId: 'nope' })).error).toBe('No such container: nope');
  }, 10000);

  // ── Images ─────────────────────────────────────────────────────────────

  it('container_set_limits sends only what was given', async () => {
    const res = await call(makeState(), 'container_set_limits', { containerId: 'web', cpus: 1.5, memoryMb: 0 });
    expect(more.updateResources).toHaveBeenCalledWith(makeConn(), 'web', { nanoCpus: 1_500_000_000, cpuQuota: 0, cpuPeriod: 0, memoryBytes: 0 });
    expect(res.result).toEqual({ ok: true, connection: 'Local' });
    expect((await call(makeState(), 'container_set_limits', { containerId: 'web' })).error).toMatch(/which limit/);
  });

  it('container_prune deletes the one kind that was named', async () => {
    more.imagePrune.mockResolvedValue({ deleted: 2, spaceReclaimed: 10 });
    const res = await call(makeState(), 'container_prune', { what: 'danglingImages' });
    expect(more.imagePrune).toHaveBeenCalledWith(makeConn(), true);
    expect(res.result).toEqual({ ok: true, connection: 'Local', deleted: 2, freedBytes: 10 });
    expect((await call(makeState(), 'container_prune', { what: 'constructor' })).error).toMatch(/must be one of/);
    expect((await call(makeState(), 'container_prune', {})).error).toMatch(/"what" is required/);
    for (const other of ['prune', 'volumePrune', 'networkPrune'] as const) expect(more[other]).not.toHaveBeenCalled();
  });

  it('container_pull_image pulls the tag, and says how it went', async () => {
    const res = await call(makeState(), 'container_pull_image', { image: 'postgres:17' });
    expect(more.imagePull).toHaveBeenCalledWith(makeConn(), 'postgres', '17', expect.any(Function));
    expect(res.result).toEqual({ ok: true, connection: 'Local', image: 'postgres', tag: '17' });
    more.imagePull.mockRejectedValue(new Error('manifest unknown'));
    expect((await call(makeState(), 'container_pull_image', { image: 'nope' })).error).toBe('manifest unknown');
  });

  it('removes a volume or a network, never by force', async () => {
    await call(makeState(), 'container_remove_volume', { name: 'data' });
    expect(more.volumeRemove).toHaveBeenCalledWith(makeConn(), 'data', false);
    await call(makeState(), 'container_remove_network', { name: 'back' });
    expect(more.networkRemove).toHaveBeenCalledWith(makeConn(), 'back');
  });

  it('container_list_images/container_image_details/container_remove_image forward to the active connection', async () => {
    const state = makeState({ connectedConnId: 'c1' });
    imageListMock.mockResolvedValue([{ Id: 'img1' }]);
    const list = await call(state, 'container_list_images', {});
    expect(imageListMock).toHaveBeenCalledWith(makeConn());
    expect(list.result).toEqual([{ id: 'img1', tags: [] }]);

    const details = await call(state, 'container_image_details', { imageId: 'img1' });
    expect(imageDetailsMock).toHaveBeenCalledWith(makeConn(), 'img1');
    expect(details.result).toEqual({ id: 'img1', env: [] });

    const removed = await call(state, 'container_remove_image', { imageId: 'img1', force: true });
    expect(imageRemoveMock).toHaveBeenCalledWith(makeConn(), 'img1', true);
    expect(removed.result).toEqual({ ok: true, connection: 'Local' });
  });

  it('listens before it registers, and unregisters once', async () => {
    const { unmount } = await renderBridge(makeState());
    await waitFor(() => expect(invokeMock).toHaveBeenCalledWith('mcp_register_tools', expect.objectContaining({ pluginId: 'container-manager' })));
    expect(listenMock.mock.invocationCallOrder[0]).toBeLessThan(invokeMock.mock.invocationCallOrder[0]);
    unmount();
    expect(unlisten).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(invokeMock.mock.calls.filter((c) => c[0] === 'mcp_unregister_tools')).toHaveLength(1));
  });

  it('answers every tool it lists', async () => {
    const { CONTAINER_MCP_TOOLS } = await import('./mcpTools');
    for (const { name } of CONTAINER_MCP_TOOLS) await call(makeState(), name, {}); // times out on one without a handler
  });
});

it('entry.tsx exports the bridge the app mounts, which shows nothing', async () => {
  const { McpBridge } = await import('../entry');
  expect(render(createElement(McpBridge)).container.innerHTML).toBe('');
});
