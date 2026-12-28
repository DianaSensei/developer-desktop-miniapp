// MCP tools of this plugin. Each name here has a handler in ./mcpBridge.ts
// (mcpBridge.test.ts fails when they differ). Written for an LLM to read.

import { fields, withHints, type McpToolDef } from '@/lib/mcp';

const connectionId = {
  type: 'string',
  description: 'Id from container_list_connections. Default: the connection open in the app, or the only saved one.',
};
const onConnection = (properties: Record<string, unknown>, required: string[] = []) =>
  ({ type: 'object', properties: { ...properties, connectionId }, required });
const containerId = { type: 'string', description: 'Id or name.' };
const onContainer = onConnection({ containerId }, ['containerId']);
const byId = { type: 'object', properties: { connectionId: { type: 'string' } }, required: ['connectionId'] };

const TOOLS: McpToolDef[] = [
  {
    name: 'container_list',
    description: 'Containers with image, state, ports, networks and Compose project. Only running ones unless `all` is true.',
    inputSchema: onConnection({ all: { type: 'boolean' }, query: { type: 'string', description: 'Only names, images or Compose projects that contain this.' } }),
  },
  {
    name: 'container_inspect',
    description: 'One container: image, status, health, exit code, command, restart policy, env, labels, mounts, ports, networks and resource limits. Env values and command options that look like credentials are shown as dots.',
    inputSchema: onContainer,
  },
  {
    name: 'container_logs',
    description: 'Recent log output of a container, as it is now (not a live tail); lines from stderr start with "stderr| ".',
    inputSchema: onConnection({
      containerId,
      tail: { type: 'string', default: '100', description: 'A number of lines, or "all".' },
      contains: { type: 'string', description: 'Only lines of that tail that contain this text (any case).' },
      since: { type: 'integer', minimum: 0, description: 'Unix seconds.' },
      until: { type: 'integer', minimum: 0, description: 'Unix seconds.' },
      timestamps: { type: 'boolean' },
    }, ['containerId']),
  },
  { name: 'container_stats', description: 'CPU, memory and network use of a running container right now.', inputSchema: onContainer },
  { name: 'container_start', description: 'Start a stopped container.', inputSchema: onContainer },
  { name: 'container_stop', description: 'Stop a running container.', inputSchema: onContainer },
  { name: 'container_restart', description: 'Restart a container.', inputSchema: onContainer },
  { name: 'container_pause', description: 'Freeze a running container without stopping it.', inputSchema: onContainer },
  { name: 'container_unpause', description: 'Let a paused container go on.', inputSchema: onContainer },
  {
    name: 'container_remove',
    description: 'Remove a container and what is written inside it. `force` true removes it even while running.',
    inputSchema: onConnection({ containerId, force: { type: 'boolean' } }, ['containerId']),
  },
  {
    name: 'container_set_limits',
    description: 'Change limits of a container while it keeps running. Only what is given changes; 0 removes a limit. Raising `memoryMb` above the container\'s memory + swap needs `memoryAndSwapMb` too.',
    inputSchema: onConnection({
      containerId,
      cpus: { type: 'number', minimum: 0, description: 'For example 1.5.' },
      memoryMb: { type: 'number', minimum: 0 },
      memoryAndSwapMb: { type: 'number', minimum: -1, description: 'Memory and swap together; -1 for no limit.' },
      pidsLimit: { type: 'integer', minimum: 0 },
      restartPolicy: { type: 'string', enum: ['no', 'always', 'unless-stopped', 'on-failure'] },
    }, ['containerId']),
  },
  {
    name: 'container_disk_usage',
    description: 'What images, containers, volumes and the build cache take up, how much of it container_prune can free, and the largest volumes.',
    inputSchema: onConnection({}),
  },
  {
    name: 'container_prune',
    description: 'Delete everything of one kind that no container uses. There is no undo: `stoppedContainers` loses what was written inside them, and `volumes` the data of unnamed volumes. `danglingImages` are layers without a name, `unusedImages` all images without a container. Look at container_disk_usage first.',
    inputSchema: onConnection({ what: { type: 'string', enum: ['stoppedContainers', 'danglingImages', 'unusedImages', 'volumes', 'networks'] } }, ['what']),
  },
  {
    name: 'container_pull_image',
    description: 'Download an image, or the current version of one. Reports progress; the runtime goes on downloading if you stop waiting.',
    inputSchema: onConnection({ image: { type: 'string', description: 'For example "postgres:17" or "ghcr.io/org/app:1.2". Without a tag it is "latest".' } }, ['image']),
  },
  { name: 'container_list_images', description: 'Images with their tags, creation time and size.', inputSchema: onConnection({}) },
  {
    name: 'container_image_details',
    description: 'One image: tags, digests, size, platform, command, entrypoint, env, working dir, exposed ports, labels and layer count.',
    inputSchema: onConnection({ imageId: { type: 'string' } }, ['imageId']),
  },
  {
    name: 'container_remove_image',
    description: 'Remove an image. `force` true removes it even if a stopped container uses it.',
    inputSchema: onConnection({ imageId: { type: 'string' }, force: { type: 'boolean' } }, ['imageId']),
  },
  { name: 'container_list_volumes', description: 'Volumes with driver and mount point.', inputSchema: onConnection({}) },
  { name: 'container_list_networks', description: 'Networks with driver and scope.', inputSchema: onConnection({}) },
  {
    name: 'container_remove_volume',
    description: 'Delete a volume with the data in it. There is no undo. Fails while a container uses it.',
    inputSchema: onConnection({ name: { type: 'string' } }, ['name']),
  },
  {
    name: 'container_remove_network',
    description: 'Remove a network. Fails while a container is attached to it.',
    inputSchema: onConnection({ name: { type: 'string', description: 'Name or id.' } }, ['name']),
  },
  {
    name: 'container_detect_sockets',
    description: 'Container runtimes found on this computer (Docker Desktop, colima, OrbStack, Podman, …) with the socket path container_add_connection needs.',
    inputSchema: { type: 'object', properties: {} },
  },
  { name: 'container_list_connections', description: 'Saved container connections (id, name, socketPath).', inputSchema: { type: 'object', properties: {} } },
  { name: 'container_get_connection', description: 'One saved container connection by id.', inputSchema: byId },
  {
    name: 'container_add_connection',
    description: 'Save a new container connection and return it with its id. `socketPath` is a Unix socket or Windows named pipe; container_detect_sockets finds it.',
    inputSchema: { type: 'object', properties: { name: { type: 'string' }, socketPath: { type: 'string' } }, required: ['name', 'socketPath'] },
  },
  {
    name: 'container_update_connection',
    description: 'Change a saved container connection. Only the fields in `patch` change.',
    inputSchema: {
      type: 'object',
      properties: { connectionId: { type: 'string' }, patch: fields({ name: { type: 'string' }, socketPath: { type: 'string' } }) },
      required: ['connectionId', 'patch'],
    },
  },
  { name: 'container_delete_connection', description: 'Delete a saved container connection. Containers are not touched.', inputSchema: byId },
  { name: 'container_test_connection', description: 'Check that a saved container connection can be reached.', inputSchema: byId },
  {
    name: 'container_connect',
    description: 'Open a saved connection in the app\'s Containers screen, for the user to see. The other tools do not need it: they take `connectionId`.',
    inputSchema: byId,
  },
  { name: 'container_disconnect', description: 'Close the connection open in the app\'s Containers screen.', inputSchema: { type: 'object', properties: {} } },
  { name: 'container_connection_status', description: 'Which connection is open in the app\'s Containers screen.', inputSchema: { type: 'object', properties: {} } },
];

export const CONTAINER_MCP_TOOLS = withHints(TOOLS, {
  reads: [
    'container_list', 'container_inspect', 'container_logs', 'container_stats', 'container_list_images', 'container_image_details',
    'container_list_volumes', 'container_list_networks', 'container_disk_usage', 'container_detect_sockets', 'container_list_connections',
    'container_get_connection', 'container_test_connection', 'container_connection_status',
  ],
  adds: ['container_start', 'container_unpause', 'container_pull_image', 'container_add_connection', 'container_connect', 'container_disconnect'],
  repeatable: [
    'container_start', 'container_stop', 'container_pause', 'container_unpause', 'container_set_limits', 'container_prune', 'container_pull_image',
    'container_update_connection', 'container_delete_connection', 'container_connect', 'container_disconnect',
  ],
  inApp: [
    'container_detect_sockets', 'container_list_connections', 'container_get_connection', 'container_add_connection',
    'container_update_connection', 'container_delete_connection', 'container_disconnect', 'container_connection_status',
  ],
});
