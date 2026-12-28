// MCP tools of this plugin. Each name here has a handler in ./mcpBridge.ts
// (mcpBridge.test.ts fails when they differ). Written for an LLM to read.

import { fields, withHints, type McpToolDef } from '@/lib/mcp';

const connectionId = {
  type: 'string',
  description: 'Id from rabbit_list_connections. Default: the connection open in the app, or the only saved one.',
};
const onConnection = (properties: Record<string, unknown>, required: string[] = []) =>
  ({ type: 'object', properties: { ...properties, connectionId }, required });
const byId = { type: 'object', properties: { connectionId: { type: 'string' } }, required: ['connectionId'] };

const text = { type: 'string' };
const names = { type: 'object', additionalProperties: text };
const port = { type: 'integer', minimum: 1, maximum: 65535 };
const address = {
  host: text, port: { ...port, description: 'Management API' }, amqpPort: port, vhost: text,
  username: text, password: text, useTls: { type: 'boolean' }, amqpOnly: { type: 'boolean' },
  extraHosts: { type: 'array', items: text, description: '"host" or "host:port", tried when the first host does not answer.' },
  connectionName: { ...text, description: 'What the broker shows for this connection.' },
};

const TOOLS: McpToolDef[] = [
  {
    name: 'rabbit_overview',
    description: 'Version, cluster name, object counts, message totals and rates of a RabbitMQ broker, and its nodes with memory, disk and anything that blocks publishers. Needs a connection with the management API (amqpOnly false).',
    inputSchema: onConnection({}),
  },
  {
    name: 'rabbit_list_queues',
    description: 'Queues of the connection\'s vhost with message and consumer counts, 100 a page. A connection with amqpOnly true cannot list a broker: it answers for `names`, or for the queues used in the app before.',
    inputSchema: onConnection({
      query: { type: 'string', description: 'Only names that contain this.' },
      page: { type: 'integer', minimum: 1, default: 1 },
      names: { type: 'array', items: { type: 'string' }, description: 'Only for amqpOnly connections.' },
    }),
  },
  {
    name: 'rabbit_queue_details',
    description: 'One queue: state, counts, rates, arguments and bindings. With amqpOnly true: whether it exists, and its counts.',
    inputSchema: onConnection({ queue: { type: 'string' } }, ['queue']),
  },
  {
    name: 'rabbit_list_exchanges',
    description: 'Exchanges of the connection\'s vhost with type and flags. A connection with amqpOnly true answers for `names`, or for the exchanges used in the app before.',
    inputSchema: onConnection({
      query: { type: 'string', description: 'Only names that contain this.' },
      names: { type: 'array', items: { type: 'string' }, description: 'Only for amqpOnly connections.' },
    }),
  },
  {
    name: 'rabbit_exchange_details',
    description: 'One exchange: type, flags, arguments and what is bound to it. With amqpOnly true: whether it exists.',
    inputSchema: onConnection({ exchange: { type: 'string' } }, ['exchange']),
  },
  {
    name: 'rabbit_peek_messages',
    description: 'Look at the first messages of a queue without taking them out. They are held back from other consumers for a moment, then return to the queue marked as redelivered; on a queue with a delivery limit that counts as one delivery.',
    inputSchema: onConnection({ queue: { type: 'string' }, limit: { type: 'integer', minimum: 1, maximum: 100, default: 10 } }, ['queue']),
  },
  {
    name: 'rabbit_publish',
    description: 'Publish one message and wait for the broker to confirm it. Consumers will act on it, and it cannot be taken back. `routed` false means that no queue got it. To reach a queue directly leave out `exchange` and use the queue\'s name as `routingKey`.',
    inputSchema: onConnection({
      payload: { type: 'string' },
      routingKey: { type: 'string' },
      exchange: { type: 'string' },
      properties: {
        ...fields({
          contentType: text, contentEncoding: text, correlationId: text, replyTo: text, messageId: text, type: text, appId: text, userId: text,
          expiration: { ...text, description: 'Milliseconds' }, priority: { type: 'integer', minimum: 0, maximum: 255 },
          persistent: { type: 'boolean', default: true }, headers: names,
        }),
      },
    }, ['payload', 'routingKey']),
  },
  {
    name: 'rabbit_request',
    description: 'Send a request and wait for its reply (RPC over direct reply-to), to try a service that answers over RabbitMQ. The service does what the request asks. Fails when no reply comes within `timeoutMs`; the request may still be worked on.',
    inputSchema: onConnection({
      payload: text, routingKey: text, exchange: text,
      timeoutMs: { type: 'integer', minimum: 100, maximum: 25_000, default: 10_000 },
      contentType: { ...text, default: 'application/json' }, correlationId: text, headers: names,
    }, ['payload', 'routingKey']),
  },
  {
    name: 'rabbit_create_queue',
    description: 'Create a queue. `durable` defaults to true. Fails when it exists with other settings.',
    inputSchema: onConnection({ queue: { type: 'string' }, durable: { type: 'boolean' } }, ['queue']),
  },
  {
    name: 'rabbit_create_exchange',
    description: 'Create an exchange. `type` defaults to direct, `durable` to true.',
    inputSchema: onConnection({
      exchange: { type: 'string' },
      type: { type: 'string', enum: ['direct', 'fanout', 'topic', 'headers'] },
      durable: { type: 'boolean' },
    }, ['exchange']),
  },
  {
    name: 'rabbit_bind_queue',
    description: 'Bind a queue to an exchange, so that messages with this routing key reach it.',
    inputSchema: onConnection({ queue: { type: 'string' }, exchange: { type: 'string' }, routingKey: { type: 'string', description: 'Default "".' } }, ['queue', 'exchange']),
  },
  {
    name: 'rabbit_list_connections',
    description: 'Saved RabbitMQ connections (id, name, host, ports, vhost, username, useTls, amqpOnly, …). hasPassword and hasClientIdentity say whether those are saved; they never leave the app.',
    inputSchema: { type: 'object', properties: {} },
  },
  { name: 'rabbit_get_connection', description: 'One saved RabbitMQ connection by id.', inputSchema: byId },
  {
    name: 'rabbit_add_connection',
    description: 'Save a new RabbitMQ connection and return it with its id. `host` defaults to localhost, `amqpPort` to 5672. Set `amqpOnly` false (default true) when the broker has the management API, on `port` (default 15672), to list queues and exchanges.',
    inputSchema: {
      type: 'object',
      properties: {
        name: text, ...address,
      },
      required: ['name'],
    },
  },
  {
    name: 'rabbit_update_connection',
    description: 'Change a saved RabbitMQ connection. Only the fields in `patch` change. Include `password` only to replace it. A new host or port, or turning TLS off, removes the stored password and client certificate unless a new password comes with it.',
    inputSchema: {
      type: 'object',
      properties: { connectionId: { type: 'string' }, patch: fields({ name: text, ...address }) },
      required: ['connectionId', 'patch'],
    },
  },
  { name: 'rabbit_delete_connection', description: 'Delete a saved RabbitMQ connection. The broker and its data are not touched.', inputSchema: byId },
  { name: 'rabbit_test_connection', description: 'Check that a saved RabbitMQ connection can be reached.', inputSchema: byId },
  {
    name: 'rabbit_connect',
    description: 'Open a saved connection in the app\'s RabbitMQ screen, for the user to see. Stops live consumers of the connection that was open. The other tools do not need it: they take `connectionId`.',
    inputSchema: byId,
  },
  {
    name: 'rabbit_disconnect',
    description: 'Close the connection open in the app\'s RabbitMQ screen and stop its live consumers.',
    inputSchema: { type: 'object', properties: {} },
  },
  { name: 'rabbit_connection_status', description: 'Which connection is open in the app\'s RabbitMQ screen.', inputSchema: { type: 'object', properties: {} } },
];

export const RABBIT_MCP_TOOLS = withHints(TOOLS, {
  reads: [
    'rabbit_overview', 'rabbit_list_queues', 'rabbit_queue_details', 'rabbit_list_exchanges', 'rabbit_exchange_details',
    'rabbit_list_connections', 'rabbit_get_connection', 'rabbit_test_connection', 'rabbit_connection_status',
  ],
  // Peeking marks messages as redelivered, so it is not a read.
  adds: [
    'rabbit_peek_messages', 'rabbit_publish', 'rabbit_request', 'rabbit_create_queue', 'rabbit_create_exchange', 'rabbit_bind_queue',
    'rabbit_add_connection', 'rabbit_connect', 'rabbit_disconnect',
  ],
  repeatable: [
    'rabbit_create_queue', 'rabbit_create_exchange', 'rabbit_bind_queue', 'rabbit_update_connection', 'rabbit_delete_connection',
    'rabbit_connect', 'rabbit_disconnect',
  ],
  inApp: [
    'rabbit_list_connections', 'rabbit_get_connection', 'rabbit_add_connection', 'rabbit_update_connection', 'rabbit_delete_connection',
    'rabbit_disconnect', 'rabbit_connection_status',
  ],
});
