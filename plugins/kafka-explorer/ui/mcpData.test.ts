import { describe, expect, it, vi } from 'vitest';
import { fetchMessages } from './mcpData';
import type { KafkaMessage, PartitionInfo } from './types';

const T0 = Date.parse('2026-01-01T00:00:00Z');
/** Partition p holds one message a minute, at most `page` in one answer. */
const message = (partition: number, offset: number): KafkaMessage => ({
  partition, offset, timestamp: new Date(T0 + offset * 60_000 + partition).toISOString(), key: `k${offset}`, value: `value ${partition}/${offset}`, headers: {},
});
const part = (id: number, earliestOffset: number, latestOffset: number): PartitionInfo => ({ id, leader: 0, earliestOffset, latestOffset });

function broker(partitions: PartitionInfo[], page = 3) {
  return {
    fetchMessages: vi.fn(async (_c: string, _t: string, p: number, offset: number, limit: number, since?: number | null) => {
      const { latestOffset } = partitions.find((x) => x.id === p)!;
      const start = since ? Math.ceil((since - T0 - p) / 60_000) : offset;
      return Array.from({ length: Math.max(0, Math.min(latestOffset - start, limit, page)) }, (_, i) => message(p, start + i));
    }),
  };
}
const ids = (r: { messages: KafkaMessage[] }) => r.messages.map((m) => `${m.partition}/${m.offset}`);
const o = { configId: 'b1', topic: 't', limit: 4, from: 'latest' as const };

describe('fetchMessages', () => {
  it('returns the newest across partitions, although one answer holds fewer', async () => {
    const partitions = [part(0, 0, 10), part(1, 0, 8), part(2, 5, 5)];
    const api = broker(partitions);
    const r = await fetchMessages(api, { ...o, partitions });
    expect(ids(r)).toEqual(['0/9', '0/8', '1/7', '0/7']);
    expect(r.complete).toBe(true);
    // An empty partition would make the broker wait for a message.
    expect(api.fetchMessages.mock.calls.every((c) => c[2] !== 2)).toBe(true);
  });

  it('reads forward from an offset or the start', async () => {
    const partitions = [part(0, 2, 10)];
    expect(ids(await fetchMessages(broker(partitions), { ...o, partitions, offset: 5 }))).toEqual(['0/5', '0/6', '0/7', '0/8']);
    expect(ids(await fetchMessages(broker(partitions), { ...o, partitions, from: 'earliest' }))).toEqual(['0/2', '0/3', '0/4', '0/5']);
  });

  it('finds by text further back than the limit', async () => {
    const partitions = [part(0, 0, 50)];
    const r = await fetchMessages(broker(partitions), { ...o, partitions, contains: 'VALUE 0/7' });
    expect(ids(r)).toEqual(['0/7']);
    expect(r).toMatchObject({ matched: 1, scanned: 50, complete: true });
  });

  it('keeps to the time span', async () => {
    const partitions = [part(0, 0, 10)];
    const r = await fetchMessages(broker(partitions), { ...o, partitions, sinceMinutes: 2.5 }, { now: () => T0 + 10 * 60_000 });
    expect(ids(r)).toEqual(['0/9', '0/8']);
  });

  it('says when it could not look at everything', async () => {
    const partitions = [part(0, 0, 5_000)];
    expect((await fetchMessages(broker(partitions, 500), { ...o, partitions, contains: 'x' })).complete).toBe(false);
    const since = await fetchMessages(broker(partitions, 500), { ...o, partitions, sinceMinutes: 4_000 }, { now: () => T0 + 5_000 * 60_000 });
    expect(since.complete).toBe(false);
    let t = 0;
    expect((await fetchMessages(broker(partitions, 1), { ...o, partitions }, { now: () => (t += 30_000) })).complete).toBe(false);
  });

  it('reports each partition, and stops when the client gives up', async () => {
    const partitions = [part(0, 0, 3), part(1, 0, 3)];
    const progress = vi.fn();
    await fetchMessages(broker(partitions), { ...o, partitions }, { progress });
    expect(progress.mock.calls.map((c) => c.slice(0, 2))).toEqual([[1, 2], [2, 2]]);
    const client = new AbortController();
    client.abort();
    await expect(fetchMessages(broker(partitions), { ...o, partitions }, { signal: client.signal })).rejects.toThrow();
  });
});
