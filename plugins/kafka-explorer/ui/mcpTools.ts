// MCP tools of this plugin. Each name here has a handler in ./mcpBridge.ts
// (mcpBridge.test.ts fails when they differ). Written for an LLM to read.

import { fields, withHints, type McpToolDef } from '@/lib/mcp';

const connectionId = {
  type: 'string',
  description: 'Id from kafka_list_connections. Default: the broker connected in the app, or the only saved one.',
};
const onConnection = (properties: Record<string, unknown>, required: string[] = []) =>
  ({ type: 'object', properties: { ...properties, connectionId }, required });
const byId = { type: 'object', properties: { connectionId: { type: 'string' } }, required: ['connectionId'] };

const brokerFields = {
  name: { type: 'string' },
  bootstrapServers: { type: 'string', description: 'Comma-separated host:port list.' },
  saslMechanism: { type: 'string' },
  saslUsername: { type: 'string' },
  sslEnabled: { type: 'boolean' },
};

const TOOLS: McpToolDef[] = [
  {
    name: 'kafka_list_topics',
    description: 'Topics of a cluster with their partition count and replication factor.',
    inputSchema: onConnection({ query: { type: 'string', description: 'Only names that contain this.' } }),
  },
  {
    name: 'kafka_topic_details',
    description: 'One topic: partitions with leader and offsets, message count, and on request its configuration and the lag of its consumer groups (slow on a cluster with many groups).',
    inputSchema: onConnection({ topic: { type: 'string' }, includeConfig: { type: 'boolean' }, includeGroups: { type: 'boolean' } }, ['topic']),
  },
  {
    name: 'kafka_list_groups',
    description: 'Consumer groups of a cluster with their state.',
    inputSchema: onConnection({ query: { type: 'string', description: 'Only group ids that contain this.' } }),
  },
  {
    name: 'kafka_group_details',
    description: 'One consumer group: state, members, and committed offset and lag per topic partition.',
    inputSchema: onConnection({ groupId: { type: 'string' } }, ['groupId']),
  },
  {
    name: 'kafka_fetch_messages',
    description: 'Read messages of a topic without a consumer group, so no committed offset moves. By default the newest ones across all partitions, newest first. `complete` false in the answer means that not everything asked for could be looked at.',
    inputSchema: onConnection({
      topic: { type: 'string' },
      limit: { type: 'integer', minimum: 1, maximum: 500, default: 20 },
      partition: { type: 'integer', minimum: 0, description: 'Default: all of them.' },
      offset: { type: 'integer', minimum: 0, description: 'Read forward from this offset; needs `partition`.' },
      from: { type: 'string', enum: ['latest', 'earliest'], default: 'latest' },
      sinceMinutes: { type: 'number', minimum: 0, description: 'Only messages of the last so many minutes.' },
      contains: { type: 'string', description: 'Only messages whose key, value or a header contains this text (any case). Looks at up to 2000 messages per partition.' },
    }, ['topic']),
  },
  {
    name: 'kafka_produce',
    description: 'Write one message to a topic. Consumers of the topic will act on it, and it cannot be taken back. Without `partition` the key decides, as in Kafka\'s own producers. Returns partition and offset.',
    inputSchema: onConnection({
      topic: { type: 'string' },
      value: { type: 'string' },
      key: { type: 'string' },
      headers: { type: 'object', additionalProperties: { type: 'string' } },
      partition: { type: 'integer', minimum: 0 },
    }, ['topic', 'value']),
  },
  {
    name: 'kafka_create_topic',
    description: 'Create a topic.',
    inputSchema: onConnection({
      topic: { type: 'string' },
      partitions: { type: 'integer', minimum: 1, maximum: 10_000, default: 1 },
      replicationFactor: { type: 'integer', minimum: 1, maximum: 100, default: 1 },
    }, ['topic']),
  },
  {
    name: 'kafka_delete_topic',
    description: 'Delete a topic with all its messages. There is no undo.',
    inputSchema: onConnection({ topic: { type: 'string' } }, ['topic']),
  },
  {
    name: 'kafka_list_connections',
    description: 'Saved Kafka brokers (id, name, bootstrapServers, saslMechanism, saslUsername, sslEnabled). Passwords are neither saved nor returned: this tool cannot log in with SASL yet.',
    inputSchema: { type: 'object', properties: {} },
  },
  { name: 'kafka_get_connection', description: 'One saved Kafka broker by id.', inputSchema: byId },
  {
    name: 'kafka_add_connection',
    description: 'Save a new Kafka broker and return it with its id. `sslEnabled` defaults to false.',
    inputSchema: {
      type: 'object',
      properties: {
        ...brokerFields,
      },
      required: ['name', 'bootstrapServers'],
    },
  },
  {
    name: 'kafka_update_connection',
    description: 'Change a saved Kafka broker. Only the fields in `patch` change.',
    inputSchema: {
      type: 'object',
      properties: { connectionId: { type: 'string' }, patch: fields(brokerFields) },
      required: ['connectionId', 'patch'],
    },
  },
  { name: 'kafka_delete_connection', description: 'Delete a saved Kafka broker. The cluster and its data are not touched.', inputSchema: byId },
  { name: 'kafka_test_connection', description: 'Check that a saved Kafka broker can be reached.', inputSchema: byId },
  {
    name: 'kafka_connect',
    description: 'Open a saved broker in the app\'s Kafka screen, for the user to see. Stops live consumers of the broker that was open. The other tools do not need it: they take `connectionId`.',
    inputSchema: byId,
  },
  {
    name: 'kafka_disconnect',
    description: 'Close the broker open in the app\'s Kafka screen and stop its live consumers.',
    inputSchema: { type: 'object', properties: {} },
  },
  { name: 'kafka_connection_status', description: 'Which broker is open in the app\'s Kafka screen.', inputSchema: { type: 'object', properties: {} } },
];

export const KAFKA_MCP_TOOLS = withHints(TOOLS, {
  reads: [
    'kafka_list_topics', 'kafka_topic_details', 'kafka_list_groups', 'kafka_group_details', 'kafka_fetch_messages',
    'kafka_list_connections', 'kafka_get_connection', 'kafka_test_connection', 'kafka_connection_status',
  ],
  adds: ['kafka_produce', 'kafka_create_topic', 'kafka_add_connection', 'kafka_connect', 'kafka_disconnect'],
  repeatable: ['kafka_delete_topic', 'kafka_update_connection', 'kafka_delete_connection', 'kafka_connect', 'kafka_disconnect'],
  inApp: [
    'kafka_list_connections', 'kafka_get_connection', 'kafka_add_connection', 'kafka_update_connection', 'kafka_delete_connection',
    'kafka_disconnect', 'kafka_connection_status',
  ],
});
