// Answers the MCP tools in ./mcpTools.ts. Mounted twice, never at once: by
// ContainerManager.tsx while this tool is on screen, and as `McpBridge` by the
// app while it is not (docs/plugin-sdk/05-external-install.md in the app's repo).
//
// Tools that work on a runtime take the connection as an argument and go
// straight to `containerApi`. Only container_connect and container_disconnect
// touch what the screen shows, through the same persisted state it uses.

import { usePluginSdkFor } from '@/platform';
import { doneOn, optionalString, pickConnection, requireString, useMcpTools, wholeNumber, type McpArgs, type McpHandlers } from '@/lib/mcp';
import { useContainerApi } from './api_sdk';
import { collectLogs, containerRow, diskUsage, imageParts, limitsOf, logText, maskCommand, maskEnv, pull } from './mcpData';
import { CONTAINER_MCP_TOOLS } from './mcpTools';
import type { ContainerApi, ContainerConnection } from './types';
import { useContainerState, type ContainerToolState } from './useContainerState';

async function requireConnection(containerApi: ContainerApi, id: unknown): Promise<ContainerConnection> {
  return pickConnection(await containerApi.listConfigs(), requireString(id, 'connectionId'), '', 'container');
}

function buildHandlers(containerApi: ContainerApi, state: ContainerToolState): McpHandlers {
  const target = async (args: McpArgs): Promise<ContainerConnection> => {
    const all = await containerApi.listConfigs();
    if (all.length === 0) throw new Error('There is no saved container connection yet. container_detect_sockets finds what container_add_connection needs.');
    return pickConnection(all, args.connectionId, state.connectedConnId, 'container');
  };
  /** The tools that do one thing to one container. */
  const act = (run: (config: ContainerConnection, id: string, args: McpArgs) => Promise<void>) => async (args: McpArgs) => {
    const id = requireString(args.containerId, 'containerId');
    const conn = await target(args);
    await run(conn, id, args);
    return doneOn(conn);
  };

  return {
    container_list: async (args) => {
      const rows = (await containerApi.list(await target(args), args.all === true)).map(containerRow);
      const q = optionalString(args.query)?.toLowerCase();
      return q ? rows.filter((r) => [r.name, r.image, r.composeProject].some((s) => s?.toLowerCase().includes(q))) : rows;
    },

    container_inspect: async (args) => {
      const id = requireString(args.containerId, 'containerId');
      const details = await containerApi.details(await target(args), id);
      return { ...details, command: maskCommand(details.command), env: maskEnv(details.env ?? []) };
    },

    container_logs: async (args, { signal }) => {
      const containerId = requireString(args.containerId, 'containerId');
      const config = await target(args);
      const lines = await collectLogs(containerApi, config, {
        containerId,
        tail: typeof args.tail === 'number' ? String(args.tail) : optionalString(args.tail) ?? '100',
        since: wholeNumber(args.since, 0, 0, Number.MAX_SAFE_INTEGER),
        until: wholeNumber(args.until, 0, 0, Number.MAX_SAFE_INTEGER),
        timestamps: args.timestamps === true,
      }, signal);
      // The log of a container that is not there is empty too; this says so.
      if (lines.length === 0) await containerApi.details(config, containerId);
      return logText(lines, optionalString(args.contains));
    },

    // One sample, not a stream: what the container table shows.
    container_stats: async (args) => {
      const id = requireString(args.containerId, 'containerId');
      const config = await target(args);
      const stats = (await containerApi.statsSnapshot(config, [id]))[id];
      if (!stats) throw new Error(`No stats available for container "${id}" (is it running?)`);
      return stats;
    },

    container_start: act((c, id) => containerApi.start(c, id)),
    container_stop: act((c, id) => containerApi.stop(c, id)),
    container_restart: act((c, id) => containerApi.restart(c, id)),
    container_pause: act((c, id) => containerApi.pause(c, id)),
    container_unpause: act((c, id) => containerApi.unpause(c, id)),
    container_remove: act((c, id, args) => containerApi.remove(c, id, args.force === true)),

    container_set_limits: act((c, id, args) => containerApi.updateResources(c, id, limitsOf(args))),

    container_disk_usage: async (args) => {
      const conn = await target(args);
      const [usage, volumes] = await Promise.all([containerApi.systemDf(conn), containerApi.volumeSizes(conn).catch(() => ({}))]);
      return diskUsage(usage, volumes);
    },

    container_prune: async (args) => {
      const conn = await target(args);
      const prune = {
        stoppedContainers: () => containerApi.prune(conn),
        danglingImages: () => containerApi.imagePrune(conn, true),
        unusedImages: () => containerApi.imagePrune(conn, false),
        volumes: () => containerApi.volumePrune(conn),
        networks: () => containerApi.networkPrune(conn),
      };
      const what = requireString(args.what, 'what');
      if (!Object.hasOwn(prune, what)) throw new Error(`"what" must be one of ${Object.keys(prune).join(', ')}`);
      const { deleted, spaceReclaimed } = await prune[what as keyof typeof prune]();
      return doneOn(conn, { deleted, freedBytes: spaceReclaimed });
    },

    container_pull_image: async (args, call) => {
      const { image, tag } = imageParts(requireString(args.image, 'image'));
      const conn = await target(args);
      await pull(containerApi, conn, image, tag, call);
      return doneOn(conn, { image, tag });
    },

    container_list_images: async (args) =>
      (await containerApi.imageList(await target(args))).map((i) => ({ id: i.Id, tags: i.RepoTags ?? [], created: i.Created, size: i.Size })),

    container_image_details: async (args) => {
      const id = requireString(args.imageId, 'imageId');
      const details = await containerApi.imageDetails(await target(args), id);
      return { ...details, env: maskEnv(details.env ?? []) };
    },

    container_remove_image: async (args) => {
      const id = requireString(args.imageId, 'imageId');
      const conn = await target(args);
      await containerApi.imageRemove(conn, id, args.force === true);
      return doneOn(conn);
    },

    container_remove_volume: async (args) => {
      const conn = await target(args);
      await containerApi.volumeRemove(conn, requireString(args.name, 'name'), false);
      return doneOn(conn);
    },

    container_remove_network: async (args) => {
      const conn = await target(args);
      await containerApi.networkRemove(conn, requireString(args.name, 'name'));
      return doneOn(conn);
    },

    container_list_volumes: async (args) => containerApi.volumeList(await target(args)),
    container_list_networks: async (args) => containerApi.networkList(await target(args)),
    container_detect_sockets: async () => containerApi.detectSockets(),

    container_list_connections: async () => containerApi.listConfigs(),

    container_get_connection: async (args) => requireConnection(containerApi, args.connectionId),

    container_add_connection: async (args) =>
      containerApi.saveConfig({ id: '', name: requireString(args.name, 'name'), socketPath: requireString(args.socketPath, 'socketPath') }),

    container_update_connection: async (args) => {
      const current = await requireConnection(containerApi, args.connectionId);
      return containerApi.saveConfig({ ...current, ...(args.patch as Partial<ContainerConnection>), id: current.id });
    },

    container_delete_connection: async (args) => {
      const { id } = await requireConnection(containerApi, args.connectionId);
      await containerApi.deleteConfig(id);
      return { ok: true };
    },

    container_test_connection: async (args) => {
      await containerApi.testConnection(await requireConnection(containerApi, args.connectionId));
      return { ok: true };
    },

    // What pressing Connect in ContainerManager.tsx does.
    container_connect: async (args) => {
      const conn = await requireConnection(containerApi, args.connectionId);
      await containerApi.testConnection(conn);
      state.setConnectedConnId(conn.id);
      state.setSelectedConnId(conn.id);
      return { ok: true, connectedConnId: conn.id };
    },

    container_disconnect: async () => {
      state.setConnectedConnId('');
      return { ok: true };
    },

    container_connection_status: async () => ({
      selectedConnId: state.selectedConnId,
      connectedConnId: state.connectedConnId,
    }),
  };
}

export function useMcpBridge(state: ContainerToolState, enabled = true): void {
  const sdk = usePluginSdkFor('container-manager');
  useMcpTools(sdk, CONTAINER_MCP_TOOLS, buildHandlers(useContainerApi(), state), enabled);
}

/** Mounted by the app while this tool is not on screen. Shows nothing. */
export function McpBridge(): null {
  useMcpBridge(useContainerState());
  return null;
}
