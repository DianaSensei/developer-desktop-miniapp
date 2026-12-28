// Answers the MCP tools in ./mcpTools.ts. Mounted twice, never at once: by
// RabbitClient.tsx while this tool is on screen, and as `McpBridge` by the app
// while it is not (docs/plugin-sdk/05-external-install.md in the app's repo).
//
// Tools that work on a broker take the connection as an argument and go
// straight to `rabbitApi` (AMQP) or `rabbitMgmt` (the management API, which an
// `amqpOnly` connection does not have). Only rabbit_connect and
// rabbit_disconnect touch what the screen shows, through the same persisted
// state it uses.

import { usePluginSdkFor } from '@/platform';
import { clip, doneOn, optionalString, patched, pickConnection, requireString, useMcpTools, wholeNumber, type McpArgs, type McpHandlers } from '@/lib/mcp';
import { rabbitMgmt } from './api';
import { useRabbitApi } from './api_sdk';
import { consumerStore } from './consumerStore';
import { knownNamesStore } from './knownNamesStore';
import { peek } from './mcpPeek';
import { RABBIT_MCP_TOOLS } from './mcpTools';
import type { MessageProperties, RabbitApi, RabbitConnection } from './types';
import { useRabbitState, type RabbitState } from './useRabbitState';

async function requireConnection(rabbitApi: RabbitApi, id: unknown): Promise<RabbitConnection> {
  return pickConnection(await rabbitApi.listConfigs(), requireString(id, 'connectionId'), '', 'RabbitMQ');
}

// As RabbitClient.tsx's handleConnect: AMQP always, the management API only
// when the connection says that the broker has it.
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

const matching = <T extends { name: string }>(all: T[], query: unknown): T[] => {
  const q = optionalString(query)?.toLowerCase();
  return q ? all.filter((item) => item.name.toLowerCase().includes(q)) : all;
};

/** What an amqpOnly connection is asked about: the names given, or known. */
function namesToAsk(given: unknown, known: string[], what: string): string[] {
  const names = Array.isArray(given) ? given.filter((n): n is string => typeof n === 'string' && n !== '') : known;
  if (names.length === 0) {
    throw new Error(`This connection is AMQP only, and AMQP cannot list ${what}. Pass "names", or set amqpOnly to false if the broker has the management API.`);
  }
  return names;
}

const headersOf = (given: unknown): Record<string, string> | undefined =>
  (given ? Object.fromEntries(Object.entries(given).map(([name, value]) => [name, String(value)])) : undefined);

function propertiesOf(v: unknown): MessageProperties {
  const given = (v ?? {}) as MessageProperties;
  const headers = headersOf(given.headers);
  return { persistent: true, ...given, ...(headers && { headers }) };
}

function buildHandlers(rabbitApi: RabbitApi, state: RabbitState): McpHandlers {
  const target = async (args: McpArgs) =>
    pickConnection(await rabbitApi.listConfigs(), args.connectionId, state.connectedConnId, 'RabbitMQ');

  return {
    rabbit_overview: async (args) => {
      const conn = await target(args);
      if (conn.amqpOnly) throw new Error('This connection is AMQP only: an overview needs the management API. Set amqpOnly to false if the broker has it.');
      // A user may see the overview and not the nodes.
      const [o, nodes] = await Promise.all([rabbitMgmt.overview(conn), rabbitMgmt.nodes(conn).catch(() => [])]);
      return {
        version: o.rabbitmq_version,
        cluster: o.cluster_name,
        objects: o.object_totals,
        messages: o.queue_totals,
        rates: {
          publish: o.message_stats?.publish_details?.rate ?? 0,
          deliverGet: o.message_stats?.deliver_get_details?.rate ?? 0,
          ack: o.message_stats?.ack_details?.rate ?? 0,
        },
        nodes: nodes.map((n) => ({
          name: n.name, running: n.running, memoryUsed: n.mem_used, memoryLimit: n.mem_limit, diskFree: n.disk_free, diskFreeLimit: n.disk_free_limit,
          // The broker stops taking messages while one of these is on.
          alarms: [...(n.mem_alarm ? ['memory'] : []), ...(n.disk_free_alarm ? ['disk'] : [])],
        })),
      };
    },

    rabbit_list_queues: async (args) => {
      const conn = await target(args);
      if (conn.amqpOnly) {
        const names = namesToAsk(args.names, knownNamesStore.getQueues(conn.id), 'queues');
        return { queues: matching(await rabbitApi.amqpQueuesInfo(conn.id, names), args.query) };
      }
      const { items, page, pageCount, filteredCount } = await rabbitMgmt.listQueuesPaged(conn, {
        page: wholeNumber(args.page, 1, 1, 1_000_000), pageSize: 100, name: optionalString(args.query),
      });
      return {
        queues: items.map((q) => ({
          name: q.name, state: q.state, messages: q.messages, ready: q.messages_ready, unacked: q.messages_unacknowledged, consumers: q.consumers,
        })),
        page,
        pageCount,
        total: filteredCount,
      };
    },

    rabbit_queue_details: async (args) => {
      const queue = requireString(args.queue, 'queue');
      const conn = await target(args);
      if (conn.amqpOnly) return (await rabbitApi.amqpQueuesInfo(conn.id, [queue]))[0];
      const [q, bindings] = await Promise.all([rabbitMgmt.queue(conn, queue), rabbitMgmt.queueBindings(conn, queue)]);
      return {
        name: q.name, vhost: q.vhost, state: q.state, durable: q.durable, autoDelete: q.auto_delete, exclusive: q.exclusive, arguments: q.arguments,
        messages: q.messages, ready: q.messages_ready, unacked: q.messages_unacknowledged, consumers: q.consumers, memoryBytes: q.memory,
        publishRate: q.message_stats?.publish_details?.rate, deliverGetRate: q.message_stats?.deliver_get_details?.rate,
        bindings: bindings.map((b) => ({ exchange: b.source, routingKey: b.routing_key })),
      };
    },

    rabbit_list_exchanges: async (args) => {
      const conn = await target(args);
      if (!conn.amqpOnly) return { exchanges: matching(await rabbitMgmt.listExchanges(conn), args.query) };
      const names = namesToAsk(args.names, knownNamesStore.getExchanges(conn.id), 'exchanges');
      return { exchanges: matching(await rabbitApi.amqpExchangesInfo(conn.id, names), args.query) };
    },

    rabbit_exchange_details: async (args) => {
      const exchange = requireString(args.exchange, 'exchange');
      const conn = await target(args);
      if (conn.amqpOnly) return (await rabbitApi.amqpExchangesInfo(conn.id, [exchange]))[0];
      const [e, bindings] = await Promise.all([rabbitMgmt.exchange(conn, exchange), rabbitMgmt.exchangeBindings(conn, exchange)]);
      return {
        name: e.name, vhost: e.vhost, type: e.type, durable: e.durable, autoDelete: e.auto_delete, internal: e.internal, arguments: e.arguments,
        bindings: bindings.map((b) => ({ to: b.destination, kind: b.destination_type, routingKey: b.routing_key })),
      };
    },

    rabbit_peek_messages: async (args, { signal }) => {
      const queue = requireString(args.queue, 'queue');
      const conn = await target(args);
      return { messages: await peek(rabbitApi, conn.id, queue, wholeNumber(args.limit, 10, 1, 100), signal) };
    },

    rabbit_publish: async (args) => {
      if (typeof args.payload !== 'string') throw new Error('"payload" is required and must be a string');
      if (typeof args.routingKey !== 'string') throw new Error('"routingKey" is required and must be a string');
      const conn = await target(args);
      const outcome = await rabbitApi.publish({
        configId: conn.id,
        exchange: optionalString(args.exchange) ?? '',
        routingKey: args.routingKey,
        payload: args.payload,
        properties: propertiesOf(args.properties),
        // So that the answer says whether a queue got it.
        mandatory: true,
        confirm: true,
      });
      return { connection: conn.name, ...outcome };
    },

    rabbit_request: async (args) => {
      if (typeof args.payload !== 'string') throw new Error('"payload" is required and must be a string');
      if (typeof args.routingKey !== 'string') throw new Error('"routingKey" is required and must be a string');
      const conn = await target(args);
      const started = Date.now();
      const reply = await rabbitApi.rpcCall({
        configId: conn.id,
        exchange: optionalString(args.exchange) ?? '',
        routingKey: args.routingKey,
        payload: args.payload,
        correlationId: optionalString(args.correlationId),
        contentType: optionalString(args.contentType) ?? 'application/json',
        headers: headersOf(args.headers),
        timeoutMs: wholeNumber(args.timeoutMs, 10_000, 100, 25_000),
      });
      return { connection: conn.name, ...reply, payload: clip(reply.payload, 20_000), ms: Date.now() - started };
    },

    rabbit_create_queue: async (args) => {
      const queue = requireString(args.queue, 'queue');
      const conn = await target(args);
      const durable = args.durable !== false;
      if (conn.amqpOnly) {
        await rabbitApi.amqpDeclareQueue(conn.id, queue, durable, false);
        knownNamesStore.addQueue(conn.id, queue);
      } else {
        await rabbitMgmt.createQueue(conn, queue, durable);
      }
      return doneOn(conn);
    },

    rabbit_create_exchange: async (args) => {
      const exchange = requireString(args.exchange, 'exchange');
      const conn = await target(args);
      const type = optionalString(args.type) ?? 'direct';
      const durable = args.durable !== false;
      if (conn.amqpOnly) {
        await rabbitApi.amqpDeclareExchange(conn.id, exchange, type, durable, false, false);
        knownNamesStore.addExchange(conn.id, exchange);
      } else {
        await rabbitMgmt.createExchange(conn, exchange, type, durable);
      }
      return doneOn(conn);
    },

    rabbit_bind_queue: async (args) => {
      const queue = requireString(args.queue, 'queue');
      const exchange = requireString(args.exchange, 'exchange');
      const conn = await target(args);
      const routingKey = optionalString(args.routingKey) ?? '';
      if (conn.amqpOnly) await rabbitApi.amqpBindQueue(conn.id, queue, exchange, routingKey);
      else await rabbitMgmt.createBinding(conn, exchange, 'q', queue, routingKey);
      return doneOn(conn);
    },

    rabbit_list_connections: async () => (await rabbitApi.listConfigs()).map(withoutSecrets),

    rabbit_get_connection: async (args) => withoutSecrets(await requireConnection(rabbitApi, args.connectionId)),

    rabbit_add_connection: async (args) => {
      const conn: RabbitConnection = {
        ...(Array.isArray(args.extraHosts) ? { extraHosts: args.extraHosts as string[] } : {}),
        ...(typeof args.connectionName === 'string' ? { connectionName: args.connectionName } : {}),
        id: '',
        name: requireString(args.name, 'name'),
        host: optionalString(args.host) ?? 'localhost',
        port: typeof args.port === 'number' ? args.port : 15672,
        vhost: optionalString(args.vhost) ?? '/',
        username: typeof args.username === 'string' ? args.username : 'guest',
        password: typeof args.password === 'string' ? args.password : 'guest',
        useTls: args.useTls === true,
        amqpPort: typeof args.amqpPort === 'number' ? args.amqpPort : 5672,
        amqpOnly: args.amqpOnly !== false,
      };
      return withoutSecrets(await rabbitApi.saveConfig(conn));
    },

    rabbit_update_connection: async (args) => {
      const current = await requireConnection(rabbitApi, args.connectionId);
      const { next, forgotten } = patched(current, args.patch, {
        address: ['host', 'port', 'amqpPort', 'extraHosts'],
        secrets: { password: '', clientPkcs12B64: null, clientPkcs12Password: null },
      });
      const saved = withoutSecrets(await rabbitApi.saveConfig(next));
      return forgotten.length === 0 ? saved : { ...saved, note: 'The stored password and client certificate were removed, since the connection now goes to another address or is no longer encrypted. The user can enter them again in DevTool.' };
    },

    rabbit_delete_connection: async (args) => {
      const { id } = await requireConnection(rabbitApi, args.connectionId);
      await rabbitApi.deleteConfig(id);
      return { ok: true };
    },

    rabbit_test_connection: async (args) => {
      await testConnection(rabbitApi, await requireConnection(rabbitApi, args.connectionId));
      return { ok: true };
    },

    // What pressing Connect in RabbitClient.tsx does. One connection is open
    // at a time, so live consumers of the one before are stopped.
    rabbit_connect: async (args) => {
      const conn = await requireConnection(rabbitApi, args.connectionId);
      await testConnection(rabbitApi, conn);
      if (state.connectedConnId && state.connectedConnId !== conn.id) consumerStore.stopForConn(state.connectedConnId);
      state.setConnectedConnId(conn.id);
      state.setSelectedConnId(conn.id);
      return { ok: true, connectedConnId: conn.id };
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

export function useMcpBridge(state: RabbitState, enabled = true): void {
  const sdk = usePluginSdkFor('rabbit-client');
  useMcpTools(sdk, RABBIT_MCP_TOOLS, buildHandlers(useRabbitApi(), state), enabled);
}

/** Mounted by the app while this tool is not on screen. Shows nothing. */
export function McpBridge(): null {
  useMcpBridge(useRabbitState());
  return null;
}
