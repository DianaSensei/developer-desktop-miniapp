// What the MCP tools answer with, apart from the bridge so that it can be
// tested without one.

import { clip } from '@/lib/mcp';
import type { ContainerApi, ContainerConnection, ContainerSummary, LogLine } from './types';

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

export async function collectLogs(api: Pick<ContainerApi, 'logsStart'>, config: ContainerConnection, o: LogOptions): Promise<LogLine[]> {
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
