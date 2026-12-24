// MCP bridge — frontend half, RabbitMQ Client tool. Connection management
// only (list/add/update/delete/test/connect/disconnect) — no queue/exchange/
// publish/consume/RPC operations, unlike the API Client and Mock Server
// bridges. Same shape as those (and as redis/mcpBridge.ts, kafka/mcpBridge.ts):
// the Rust sidecar (src-tauri/src/bin/devtool-mcp-server.rs) forwards each
// tool call to the loopback control server (src-tauri/src/mcp_bridge.rs) as
// an `mcp:call` Tauri event; `useMcpBridge` answers it by running the
// matching handler below, then reports back via `mcp_respond`.
//
// Connection CRUD (list/add/update/delete) needs no React state at all —
// `rabbitApi` is a thin wrapper over `sdk.service.call` to the sidecar
// (this repo's `sidecar/`, shipped as `devtool-svc-rabbit`), which reads/writes
// a JSON file in its own service-data dir, so it can be called
// directly from here regardless of whether RabbitClient.tsx is mounted.
// Test/connect additionally call `rabbitMgmt.testConnection` (a plain HTTP
// request to the broker's management API) when the profile isn't
// AMQP-only — same two-step check as RabbitClient.tsx's own handleConnect.
// Only connect/disconnect touches persisted UI state (`connectedConnId`),
// which is why those go through the same `RabbitState` instance
// `RabbitClient.tsx` itself holds, passed in as an argument, instead of a
// second independent `usePersistentState` instance.
//
// Only one mount point calls this hook: `RabbitClient.tsx`, while the tool
// is on screen. RabbitMQ Client is a route-scoped installable plugin (see
// docs/decisions/architecture/optional-broker-plugins.md in the host repo),
// so unlike API Client/Mock Server there is no app-root background bridge —
// MCP calls simply go unanswered while this route isn't open. `enabled`
// still exists so the per-tool MCP toggle (Settings → MCP) can gate the
// listener without changing the hooks called on every render.

import { useEffect, useRef } from 'react';
import { usePluginSdkFor } from '@/platform';
import { isTauri } from '@/lib/platform';
import { useRabbitApi } from './api_sdk';
import type { RabbitApi, RabbitConnection } from './types';
import { rabbitMgmt } from './api';
import { consumerStore } from './consumerStore';
import type { RabbitState } from './useRabbitState';
import { RABBIT_MCP_TOOLS } from './mcpTools';

interface McpCallEvent {
  id: string;
  tool: string;
  args: Record<string, unknown>;
}

type ToolHandler = (args: Record<string, unknown>) => Promise<unknown>;

function requireString(v: unknown, name: string): string {
  if (typeof v !== 'string' || !v) throw new Error(`"${name}" is required and must be a string`);
  return v;
}

async function requireConnection(rabbitApi: RabbitApi, id: string): Promise<RabbitConnection> {
  const all = await rabbitApi.listConfigs();
  const conn = all.find((c) => c.id === id);
  if (!conn) throw new Error(`No RabbitMQ connection with id "${id}"`);
  return conn;
}

// Same two-step check RabbitClient.tsx's handleConnect runs: AMQP is always
// tested; the management API is only tested when the profile isn't
// AMQP-only (an AMQP-only broker may not expose it at all).
async function testConnection(rabbitApi: RabbitApi, conn: RabbitConnection): Promise<void> {
  await rabbitApi.amqpTest(conn);
  if (!conn.amqpOnly) await rabbitMgmt.testConnection(conn);
}

/**
 * A connection as MCP clients see it. Its secrets stay in the app: what is
 * answered here ends up in the client's own logs and model context.
 */
function withoutSecrets(conn: RabbitConnection) {
  const { password, clientPkcs12B64, clientPkcs12Password: _pkcs12Password, secretsInVault: _mark, ...rest } = conn;
  return { ...rest, hasPassword: !!password, hasClientIdentity: !!clientPkcs12B64 };
}

function buildHandlers(rabbitApi: RabbitApi, state: RabbitState): Record<string, ToolHandler> {
  return {
    rabbit_list_connections: async () => (await rabbitApi.listConfigs()).map(withoutSecrets),

    rabbit_get_connection: async (args) =>
      withoutSecrets(await requireConnection(rabbitApi, requireString(args.connectionId, 'connectionId'))),

    rabbit_add_connection: async (args) => {
      const conn: RabbitConnection = {
        id: '',
        name: requireString(args.name, 'name'),
        host: typeof args.host === 'string' && args.host ? args.host : 'localhost',
        port: typeof args.port === 'number' ? args.port : 15672,
        vhost: typeof args.vhost === 'string' && args.vhost ? args.vhost : '/',
        username: typeof args.username === 'string' ? args.username : 'guest',
        password: typeof args.password === 'string' ? args.password : 'guest',
        useTls: typeof args.useTls === 'boolean' ? args.useTls : false,
        amqpPort: typeof args.amqpPort === 'number' ? args.amqpPort : 5672,
        amqpOnly: typeof args.amqpOnly === 'boolean' ? args.amqpOnly : true,
      };
      return withoutSecrets(await rabbitApi.saveConfig(conn));
    },

    // `patch` is a partial RabbitConnection — only included fields change.
    // No nested objects on this type, so a plain shallow merge is correct
    // (unlike update_request's script/auth/body — see apiclient/mcpBridge.ts).
    rabbit_update_connection: async (args) => {
      const id = requireString(args.connectionId, 'connectionId');
      const current = await requireConnection(rabbitApi, id);
      const patch = (args.patch ?? {}) as Partial<RabbitConnection>;
      return withoutSecrets(await rabbitApi.saveConfig({ ...current, ...patch, id }));
    },

    rabbit_delete_connection: async (args) => {
      const id = requireString(args.connectionId, 'connectionId');
      await requireConnection(rabbitApi, id);
      await rabbitApi.deleteConfig(id);
      return { ok: true };
    },

    // Verifies reachability without changing the connected/selected state —
    // same as the UI's own "Connect" button before it marks the connection live.
    rabbit_test_connection: async (args) => {
      const conn = await requireConnection(rabbitApi, requireString(args.connectionId, 'connectionId'));
      await testConnection(rabbitApi, conn);
      return { ok: true };
    },

    // Tests reachability, then marks the connection live (mirrors
    // RabbitClient.tsx's handleConnect) — stopping any live consumers still
    // running against a previously-connected connection, since only one
    // connection is live at a time.
    rabbit_connect: async (args) => {
      const id = requireString(args.connectionId, 'connectionId');
      const conn = await requireConnection(rabbitApi, id);
      await testConnection(rabbitApi, conn);
      if (state.connectedConnId && state.connectedConnId !== id) {
        consumerStore.stopForConn(state.connectedConnId);
      }
      state.setConnectedConnId(id);
      state.setSelectedConnId(id);
      return { ok: true, connectedConnId: id };
    },

    rabbit_disconnect: async () => {
      if (state.connectedConnId) consumerStore.stopForConn(state.connectedConnId);
      state.setConnectedConnId('');
      return { ok: true };
    },

    rabbit_connection_status: async () => ({
      selectedConnId: state.selectedConnId,
      connectedConnId: state.connectedConnId,
    }),
  };
}

// Registers the single `mcp:call` listener once and keeps it answering with
// the *latest* Rabbit state via a ref, matching this repo's convention for
// long-lived event listeners that read changing React state (see
// docs/ai/CLAUDE.md's "Stable refs for long-lived event listeners") — same
// pattern as the API Client's/Mock Server's/Redis's/Kafka's `useMcpBridge`.
export function useMcpBridge(state: RabbitState, enabled = true): void {
  const sdk = usePluginSdkFor('rabbit-client');
  const rabbitApi = useRabbitApi();
  const handlersRef = useRef<Record<string, ToolHandler>>({});
  handlersRef.current = buildHandlers(rabbitApi, state);

  useEffect(() => {
    if (!isTauri || !enabled) return;
    let cancelled = false;
    let unlisten: (() => void) | null = null;

    (async () => {
      // Bundled with THIS plugin, not the platform — devtool-mcp-server.rs has
      // no compiled-in tool list of its own (see that file), so registering
      // here is what makes its tools show up in `list_tools` at all. Same
      // 'native' + allowlist gate as `mcp_respond` below.
      await sdk.native.invoke('mcp_register_tools', { pluginId: sdk.id, tools: RABBIT_MCP_TOOLS });
      // Qua SDK: sự kiện `mcp:call` và lệnh `mcp_respond` đều nằm trong quyền
      // 'native' + allowlist của plugin, nên cầu nối này cũng hiện trong nhật ký
      // như mọi lời gọi khác thay vì là một đường đi vòng.
      const fn = await sdk.native.listen<McpCallEvent>('mcp:call', async (payload) => {
        const { id, tool, args } = payload;
        const handler = handlersRef.current[tool];
        // Not one of this bridge's tools — leave it alone rather than
        // answering "unknown tool", since several bridges may be listening
        // on the shared mcp:call event at once (see McpBackgroundBridge.tsx).
        if (!handler) return;
        try {
          const result = await handler(args ?? {});
          await sdk.native.invoke('mcp_respond', { id, result: result ?? null, error: null });
        } catch (e) {
          await sdk.native.invoke('mcp_respond', { id, result: null, error: (e as Error).message ?? String(e) });
        }
      });
      if (cancelled) fn();
      else unlisten = fn;
    })();

    return () => {
      cancelled = true;
      unlisten?.();
      // Best-effort — this plugin's tools stop answering the moment
      // `mcp:call` is unlistened anyway; unregistering just keeps
      // `list_tools` honest about what will actually answer right now.
      sdk.native.invoke('mcp_unregister_tools', { pluginId: sdk.id }).catch(() => {});
    };
  }, [enabled, sdk]);
}
