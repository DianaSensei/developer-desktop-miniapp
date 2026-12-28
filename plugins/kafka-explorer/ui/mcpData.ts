// Reading messages for kafka_fetch_messages, apart from the bridge so that it
// can be tested without one.

import { clip, type McpCall } from '@/lib/mcp';
import type { KafkaApi, KafkaMessage, PartitionInfo } from './types';

const MAX_VALUE = 10_000;
/** Messages looked at per partition when only some of them are wanted. */
const SCAN = 2_000;
const AT_ONCE = 6;
const BUDGET_MS = 40_000;

export interface FetchOptions {
  configId: string;
  topic: string;
  partitions: PartitionInfo[];
  limit: number;
  from: 'latest' | 'earliest';
  offset?: number;
  sinceMinutes?: number;
  contains?: string;
}

export async function fetchMessages(
  api: Pick<KafkaApi, 'fetchMessages'>,
  o: FetchOptions,
  { signal, progress, now = Date.now }: Partial<McpCall> & { now?: () => number } = {},
) {
  const until = now() + BUDGET_MS;
  const since = o.sinceMinutes === undefined ? null : now() - o.sinceMinutes * 60_000;
  const want = o.contains !== undefined || since !== null ? SCAN : o.limit;
  const forward = o.offset !== undefined || o.from === 'earliest';
  let complete = true;

  /** One answer of a broker can be short of what was asked for, so go on
   *  until there is enough or the partition ends. */
  const read = async (p: PartitionInfo): Promise<KafkaMessage[]> => {
    const found: KafkaMessage[] = [];
    let next = o.offset ?? (forward || since !== null ? p.earliestOffset : p.latestOffset - want);
    next = Math.max(next, p.earliestOffset);
    if (o.contains !== undefined && !forward && since === null && next > p.earliestOffset) complete = false;
    let timestamp = since;
    while (next < p.latestOffset && found.length < want) {
      signal?.throwIfAborted();
      if (now() > until) {
        complete = false;
        break;
      }
      const page = await api.fetchMessages(o.configId, o.topic, p.id, next, want - found.length, timestamp);
      const fresh = page.filter((m) => m.offset >= next);
      if (fresh.length === 0) break;
      found.push(...fresh);
      next = fresh[fresh.length - 1].offset + 1;
      timestamp = null;
    }
    // Something of the time span, or that might contain the text, is left.
    if (want === SCAN && found.length >= want && next < p.latestOffset) complete = false;
    return found;
  };

  const queue = o.partitions.filter((p) => p.latestOffset > p.earliestOffset);
  const total = queue.length;
  let done = 0;
  const all: KafkaMessage[] = [];
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    for (let p = queue.shift(); p; p = queue.shift()) {
      all.push(...await read(p));
      done += 1;
      progress?.(done, total, 'partitions read');
    }
  }));

  const text = o.contains?.toLowerCase();
  const matches = text === undefined ? all : all.filter((m) => has(m, text));
  const sign = forward ? 1 : -1;
  matches.sort((a, b) => sign * (Date.parse(a.timestamp) - Date.parse(b.timestamp) || a.partition - b.partition || a.offset - b.offset));
  return {
    messages: matches.slice(0, o.limit).map((m) => ({ ...m, value: m.value === null ? null : clip(m.value, MAX_VALUE) })),
    matched: matches.length,
    scanned: all.length,
    complete,
  };
}

function has(m: KafkaMessage, text: string): boolean {
  return [m.key, m.value, ...Object.values(m.headers)].some((s) => s?.toLowerCase().includes(text));
}
