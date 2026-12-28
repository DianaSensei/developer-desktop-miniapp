// Answers the MCP tools in ./mcpTools.ts. Mounted twice, never at once: by
// KafkaExplorer.tsx while this tool is on screen, and as `McpBridge` by the
// app while it is not (docs/plugin-sdk/05-external-install.md in the app's repo).
//
// Tools that work on a cluster take the connection as an argument and go
// straight to `kafkaApi`. Only kafka_connect and kafka_disconnect touch what
// the screen shows, through the same persisted state it uses.

import { usePluginSdkFor } from '@/platform';
import { doneOn, optionalString, pickConnection, requireString, useMcpTools, wholeNumber, type McpArgs, type McpHandlers } from '@/lib/mcp';
import { useKafkaApi } from './api_sdk';
import { kafkaConsumerStore } from './kafkaConsumerStore';
import { fetchMessages } from './mcpData';
import { KAFKA_MCP_TOOLS } from './mcpTools';
import { nextPartition, partitionForKey } from './partitioner';
import type { BrokerConfig, KafkaApi } from './types';
import { useKafkaState, type KafkaState } from './useKafkaState';

async function requireConnection(kafkaApi: KafkaApi, id: unknown): Promise<BrokerConfig> {
  return pickConnection(await kafkaApi.listConfigs(), requireString(id, 'connectionId'), '', 'Kafka');
}

function headersOf(v: unknown): Record<string, string> {
  if (v === undefined || v === null) return {};
  if (typeof v !== 'object' || Array.isArray(v)) throw new Error('"headers" must be an object of text values');
  return Object.fromEntries(Object.entries(v).map(([name, value]) => [name, String(value)]));
}

const matching = <T,>(all: T[], name: (item: T) => string, query: unknown): T[] => {
  const q = optionalString(query)?.toLowerCase();
  return q ? all.filter((item) => name(item).toLowerCase().includes(q)) : all;
};

function buildHandlers(kafkaApi: KafkaApi, state: KafkaState): McpHandlers {
  const broker = async (args: McpArgs) =>
    pickConnection(await kafkaApi.listConfigs(), args.connectionId, state.connectedBrokerId, 'Kafka');
  const target = async (args: McpArgs) => (await broker(args)).id;

  return {
    kafka_list_topics: async (args) => matching(await kafkaApi.listTopics(await target(args)), (t) => t.name, args.query),

    kafka_topic_details: async (args) => {
      const topic = requireString(args.topic, 'topic');
      const id = await target(args);
      const [details, config, consumers] = await Promise.all([
        kafkaApi.topicDetails(id, topic),
        args.includeConfig === true ? kafkaApi.topicConfigs(id, topic) : undefined,
        args.includeGroups === true ? kafkaApi.topicConsumerGroups(id, topic) : undefined,
      ]);
      return {
        ...details,
        // Offsets are -1 where they could not be read; `warnings` says why.
        messages: details.partitions.reduce((sum, p) => sum + Math.max(0, p.latestOffset - p.earliestOffset), 0),
        ...(config && { config: Object.fromEntries(config.map((c) => [c.name, c.value])) }),
        ...(consumers && { consumers }),
      };
    },

    kafka_list_groups: async (args) => {
      const { groups, warnings } = await kafkaApi.listGroups(await target(args));
      return { groups: matching(groups, (g) => g.groupId, args.query), warnings };
    },

    kafka_group_details: async (args) => {
      const groupId = requireString(args.groupId, 'groupId');
      return kafkaApi.groupDetails(await target(args), groupId);
    },

    kafka_fetch_messages: async (args, { signal, progress }) => {
      const topic = requireString(args.topic, 'topic');
      const offset = typeof args.offset === 'number' ? args.offset : undefined;
      const partition = typeof args.partition === 'number' ? args.partition : undefined;
      if (offset !== undefined && partition === undefined) throw new Error('"offset" needs "partition": each partition counts its own offsets');
      const configId = await target(args);
      const { partitions, warnings } = await kafkaApi.topicDetails(configId, topic);
      const wanted = partition === undefined ? partitions : partitions.filter((p) => p.id === partition);
      if (partition !== undefined && wanted.length === 0) throw new Error(`"${topic}" has no partition ${partition}: it has ${partitions.length}, from 0`);
      const result = await fetchMessages(kafkaApi, {
        configId,
        topic,
        partitions: wanted,
        offset,
        limit: wholeNumber(args.limit, 20, 1, 500),
        from: args.from === 'earliest' ? 'earliest' : 'latest',
        sinceMinutes: typeof args.sinceMinutes === 'number' ? args.sinceMinutes : undefined,
        contains: optionalString(args.contains),
      }, { signal, progress });
      return { ...result, ...(warnings.length > 0 && { warnings }) };
    },

    kafka_produce: async (args) => {
      const topic = requireString(args.topic, 'topic');
      if (typeof args.value !== 'string') throw new Error('"value" is required and must be a string');
      const key = typeof args.key === 'string' ? args.key : null;
      const headers = headersOf(args.headers);
      const { id, name } = await broker(args);
      const count = (await kafkaApi.topicDetails(id, topic)).partitions.length;
      if (count === 0) throw new Error(`There is no topic "${topic}"`);
      const partition = typeof args.partition === 'number' ? args.partition : key === null ? nextPartition(count) : partitionForKey(key, count);
      return { connection: name, ...(await kafkaApi.produce(id, topic, partition, key, args.value, headers)) };
    },

    kafka_create_topic: async (args) => {
      const topic = requireString(args.topic, 'topic');
      const partitions = wholeNumber(args.partitions, 1, 1, 10_000);
      const on = await broker(args);
      await kafkaApi.createTopic(on.id, topic, partitions, wholeNumber(args.replicationFactor, 1, 1, 100));
      return doneOn(on);
    },

    kafka_delete_topic: async (args) => {
      const topic = requireString(args.topic, 'topic');
      const on = await broker(args);
      await kafkaApi.deleteTopic(on.id, topic);
      return doneOn(on);
    },

    kafka_list_connections: async () => kafkaApi.listConfigs(),

    kafka_get_connection: async (args) => requireConnection(kafkaApi, args.connectionId),

    kafka_add_connection: async (args) =>
      kafkaApi.saveConfig({
        id: '',
        name: requireString(args.name, 'name'),
        bootstrapServers: requireString(args.bootstrapServers, 'bootstrapServers'),
        saslMechanism: optionalString(args.saslMechanism),
        saslUsername: optionalString(args.saslUsername),
        sslEnabled: args.sslEnabled === true,
      }),

    kafka_update_connection: async (args) => {
      const current = await requireConnection(kafkaApi, args.connectionId);
      return kafkaApi.saveConfig({ ...current, ...(args.patch as Partial<BrokerConfig>), id: current.id });
    },

    kafka_delete_connection: async (args) => {
      const { id } = await requireConnection(kafkaApi, args.connectionId);
      await kafkaApi.deleteConfig(id);
      return { ok: true };
    },

    kafka_test_connection: async (args) => {
      const { id } = await requireConnection(kafkaApi, args.connectionId);
      await kafkaApi.testConnection(id);
      return { ok: true };
    },

    // What pressing Connect in KafkaExplorer.tsx does. One broker is open at a
    // time, so live consumers of the one before are stopped.
    kafka_connect: async (args) => {
      const { id } = await requireConnection(kafkaApi, args.connectionId);
      await kafkaApi.testConnection(id);
      if (state.connectedBrokerId && state.connectedBrokerId !== id) kafkaConsumerStore.stopForBroker(state.connectedBrokerId);
      state.setConnectedBrokerId(id);
      state.setSelectedBrokerId(id);
      return { ok: true, connectedBrokerId: id };
    },

    kafka_disconnect: async () => {
      if (state.connectedBrokerId) kafkaConsumerStore.stopForBroker(state.connectedBrokerId);
      state.setConnectedBrokerId('');
      return { ok: true };
    },

    kafka_connection_status: async () => ({
      selectedBrokerId: state.selectedBrokerId,
      connectedBrokerId: state.connectedBrokerId,
    }),
  };
}

export function useMcpBridge(state: KafkaState, enabled = true): void {
  const sdk = usePluginSdkFor('kafka-explorer');
  useMcpTools(sdk, KAFKA_MCP_TOOLS, buildHandlers(useKafkaApi(), state), enabled);
}

/** Mounted by the app while this tool is not on screen. Shows nothing. */
export function McpBridge(): null {
  useMcpBridge(useKafkaState());
  return null;
}
