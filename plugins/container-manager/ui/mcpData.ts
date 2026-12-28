// What the MCP tools answer with, apart from the bridge so that it can be
// tested without one.

import { clip, type McpArgs, type McpCall } from '@/lib/mcp';
import type {
  ContainerApi, ContainerConnection, ContainerResourceUpdate, ContainerSummary, DiskUsageSummary, LogLine, PullProgress, SystemDataUsageResponse,
} from './types';

/** The daemon's list has every label and mount of every container; this has
 *  what tells them apart. container_inspect has the rest. */
export function containerRow(c: ContainerSummary) {
  return {
    id: c.Id.slice(0, 12),
    name: c.Names?.[0]?.replace(/^\//, ''),
    image: c.Image,
    state: c.State,
    status: c.Status,
    ports: [...new Set((c.Ports ?? []).map((p) => `${p.PublicPort ? `${p.PublicPort}->` : ''}${p.PrivatePort}/${p.Type}`))],
    networks: Object.keys(c.NetworkSettings?.Networks ?? {}),
    composeProject: c.Labels?.['com.docker.compose.project'],
    composeService: c.Labels?.['com.docker.compose.service'],
  };
}

const SECRET_NAME = /pass|pwd|secret|token|credential|private|(^|_)(api_?|access_?|encryption_?|signing_?)?key(_|$)|(^|_)auth(_|$)/i;
const MASK = '••••••••';

/** `NAME=value` entries with what looks like a credential masked: here a
 *  container's passwords would end up in the client's logs. */
export function maskEnv(env: string[]): string[] {
  return env.map((entry) => {
    const eq = entry.indexOf('=');
    const name = eq < 0 ? entry : entry.slice(0, eq);
    const value = eq < 0 ? '' : entry.slice(eq + 1);
    // "*_FILE" names a file that holds the secret.
    if (value && SECRET_NAME.test(name) && !/_FILE$/i.test(name)) return `${name}=${MASK}`;
    return entry.replace(/(:\/\/[^/\s:@]*:)[^/\s@]+@/g, `$1${MASK}@`);
  });
}

/** A credential given on the command line, as in `--requirepass secret`. */
export const maskCommand = (command: string | undefined): string | undefined =>
  command?.replace(/(--?[\w-]*(?:pass|pwd|secret|token|credential|api-?key)[\w-]*(?:=|\s+))(?!-)("[^"]*"|'[^']*'|\S+)/gi, `$1${MASK}`);

/** Logs only come as a stream. It has ended for our purpose when nothing more
 *  came for a while, or when it has gone on for long. */
const FIRST_LINE_MS = 1_500;
const QUIET_MS = 400;
const MAX_MS = 10_000;
const MAX_LINES = 5_000;

export interface LogOptions {
  containerId: string;
  tail: string;
  since: number;
  until: number;
  timestamps: boolean;
}

export async function collectLogs(api: Pick<ContainerApi, 'logsStart'>, config: ContainerConnection, o: LogOptions, signal?: AbortSignal): Promise<LogLine[]> {
  const lines: LogLine[] = [];
  let done = () => {};
  const finished = new Promise<void>((resolve) => {
    done = resolve;
  });
  let quiet: ReturnType<typeof setTimeout> | undefined;
  const wait = (ms: number) => {
    clearTimeout(quiet);
    quiet = setTimeout(done, ms);
  };
  const longest = setTimeout(done, MAX_MS);
  signal?.addEventListener('abort', () => done(), { once: true });
  try {
    const subscription = await api.logsStart(config, o.containerId, o.tail, o.since, o.until, o.timestamps, (line) => {
      lines.push(line);
      if (lines.length >= MAX_LINES) done();
      else wait(QUIET_MS);
    });
    if (lines.length === 0) wait(FIRST_LINE_MS);
    await finished;
    await subscription.stop();
  } finally {
    clearTimeout(quiet);
    clearTimeout(longest);
  }
  return lines;
}

const MAX_LOG = 60_000;

/** As text, the newest part when it is too long. */
export function logText(lines: LogLine[], contains?: string) {
  const text = contains?.toLowerCase();
  const wanted = text === undefined ? lines : lines.filter((l) => l.message.toLowerCase().includes(text));
  const out: string[] = [];
  let size = 0;
  for (let i = wanted.length - 1; i >= 0 && size < MAX_LOG; i--) {
    const { stream, message, timestamp } = wanted[i];
    const line = `${stream === 'stderr' ? 'stderr| ' : ''}${timestamp ? `${timestamp} ` : ''}${clip(message.replace(/\r?\n$/, ''), 4_000)}`;
    out.unshift(line);
    size += line.length + 1;
  }
  return { log: out.join('\n'), lines: out.length, ...(out.length < wanted.length && { olderLinesLeftOut: wanted.length - out.length }) };
}

/** Only the limits that were given, in the units of the daemon. */
export function limitsOf(args: McpArgs): ContainerResourceUpdate {
  const limits: ContainerResourceUpdate = {};
  const bytes = (mb: number) => (mb < 0 ? -1 : Math.round(mb * 1024 * 1024));
  if (typeof args.cpus === 'number') {
    limits.nanoCpus = Math.round(args.cpus * 1e9);
    // The daemon takes a CPU limit in one form only (see ContainerResourcesDialog.tsx).
    if (args.cpus > 0) Object.assign(limits, { cpuQuota: 0, cpuPeriod: 0 });
  }
  if (typeof args.memoryMb === 'number') limits.memoryBytes = bytes(args.memoryMb);
  if (typeof args.memoryAndSwapMb === 'number') limits.memorySwapBytes = bytes(args.memoryAndSwapMb);
  if (typeof args.pidsLimit === 'number') limits.pidsLimit = args.pidsLimit;
  if (typeof args.restartPolicy === 'string') limits.restartPolicy = args.restartPolicy;
  if (Object.keys(limits).length === 0) throw new Error('Say which limit to change: cpus, memoryMb, memoryAndSwapMb, pidsLimit or restartPolicy.');
  return limits;
}

const LARGEST = 20;

export function diskUsage(usage: SystemDataUsageResponse, volumes: Record<string, number>) {
  const part = (u: DiskUsageSummary | undefined) => ({ count: u?.TotalCount ?? 0, inUse: u?.ActiveCount ?? 0, bytes: u?.TotalSize ?? 0, freeableBytes: u?.Reclaimable ?? 0 });
  return {
    images: part(usage.ImageUsage),
    containers: part(usage.ContainerUsage),
    volumes: part(usage.VolumeUsage),
    buildCache: part(usage.BuildCacheUsage),
    largestVolumes: Object.entries(volumes).sort((a, b) => b[1] - a[1]).slice(0, LARGEST).map(([name, bytes]) => ({ name, bytes })),
  };
}

/** `name:tag`, `name@digest` or a name alone. A colon before the last slash
 *  belongs to the registry's port. */
export function imageParts(reference: string): { image: string; tag: string } {
  const given = reference.trim();
  const at = given.indexOf('@');
  if (at > 0) return { image: given.slice(0, at), tag: given.slice(at + 1) };
  const colon = given.lastIndexOf(':');
  return colon > given.lastIndexOf('/') ? { image: given.slice(0, colon), tag: given.slice(colon + 1) || 'latest' } : { image: given, tag: 'latest' };
}

const REPORT_EVERY_MS = 1_000;

/** Pulls an image. The daemon cannot be told to stop, so giving up only ends
 *  the waiting. */
export async function pull(
  api: Pick<ContainerApi, 'imagePull'>, conn: ContainerConnection, image: string, tag: string, { signal, progress }: McpCall, now: () => number = Date.now,
): Promise<void> {
  const layers = new Map<string, boolean>();
  let last = -Infinity;
  let reports = 0;
  const report = (p: PullProgress) => {
    // The first line names the tag, not a layer.
    if (p.id && p.id !== tag) layers.set(p.id, layers.get(p.id) || /^(Pull complete|Already exists)/i.test(p.status));
    if (now() - last < REPORT_EVERY_MS) return;
    last = now();
    // Layers turn up on the way, so what is done of them would go down.
    progress(++reports, undefined, layers.size === 0 ? 'starting' : `${[...layers.values()].filter(Boolean).length} of ${layers.size} layers ready`);
  };
  signal.throwIfAborted();
  await new Promise<void>((resolve, reject) => {
    signal.addEventListener('abort', () => reject(new Error('Stopped waiting. The runtime may still finish the download.')), { once: true });
    api.imagePull(conn, image, tag, report).then(resolve, reject);
  });
}
