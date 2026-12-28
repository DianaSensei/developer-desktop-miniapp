// The "All partitions" view of a topic: each partition is read on its own (the
// protocol has no other way) and the pages are merged by time.

import type { KafkaMessage } from './types';

const timeOf = (m: KafkaMessage) => {
  const t = Date.parse(m.timestamp);
  return Number.isNaN(t) ? 0 : t;
};

export interface MergedPage {
  messages: KafkaMessage[];
  /** Per partition, the offset the next older page has to stop before. */
  before: Record<number, number>;
}

/**
 * The newest `limit` messages of several partitions.
 *
 * Within a partition messages are taken strictly from the highest offset down,
 * so what is left out is always one block below `before` and the next page
 * starts exactly there, also when a producer set timestamps out of order.
 */
export function mergeNewest(pages: Map<number, KafkaMessage[]>, limit: number): MergedPage {
  const queues = [...pages].map(([partition, messages]) => ({
    partition,
    queue: [...messages].sort((a, b) => b.offset - a.offset),
    at: 0,
  }));
  const messages: KafkaMessage[] = [];
  while (messages.length < limit) {
    let best: (typeof queues)[number] | null = null;
    for (const q of queues) {
      if (q.at < q.queue.length && (!best || timeOf(q.queue[q.at]) > timeOf(best.queue[best.at]))) best = q;
    }
    if (!best) break;
    messages.push(best.queue[best.at++]);
  }
  const before: Record<number, number> = {};
  for (const { partition, queue, at } of queues) {
    if (queue.length === 0) continue;
    before[partition] = at > 0 ? queue[at - 1].offset : queue[0].offset + 1;
  }
  return { messages, before };
}

/** The first `limit` messages by time, for "since": the oldest come first. */
export function mergeOldest(pages: Map<number, KafkaMessage[]>, limit: number): KafkaMessage[] {
  return [...pages.values()].flat()
    .sort((a, b) => timeOf(a) - timeOf(b) || a.partition - b.partition || a.offset - b.offset)
    .slice(0, limit);
}

export interface PartitionReads {
  pages: Map<number, KafkaMessage[]>;
  /** "P3: reason" for each partition that could not be read. */
  problems: string[];
}

/** Reads the partitions a few at a time, so a topic with many of them does not
 *  open as many connections at once. One that fails does not hide the others. */
export async function readPartitions(
  partitions: number[],
  read: (partition: number) => Promise<KafkaMessage[]>,
  parallel = 6,
): Promise<PartitionReads> {
  const pages = new Map<number, KafkaMessage[]>();
  const problems = new Map<number, string>();
  const queue = [...partitions];
  await Promise.all(Array.from({ length: Math.min(parallel, queue.length) }, async () => {
    for (let partition = queue.shift(); partition !== undefined; partition = queue.shift()) {
      try {
        pages.set(partition, await read(partition));
      } catch (e) {
        problems.set(partition, String(e instanceof Error ? e.message : e));
      }
    }
  }));
  return {
    pages,
    problems: partitions.filter((p) => problems.has(p)).map((p) => `P${p}: ${problems.get(p)}`),
  };
}
