// Which partition a record goes to, decided here so that the form can show it
// before sending. The sidecar writes to exactly the partition it is given.

import type { BatchRecord } from './types';

// Kafka's default partitioner: murmur2(keyBytes) → toPositive → % numPartitions.
export function murmur2(data: Uint8Array): number {
  const length = data.length;
  const m = 0x5bd1e995;
  const r = 24;
  let h = (0x9747b28c ^ length) | 0;
  const len4 = length & ~3;
  for (let i = 0; i < len4; i += 4) {
    let k = (data[i] & 0xff) | ((data[i + 1] & 0xff) << 8) | ((data[i + 2] & 0xff) << 16) | ((data[i + 3] & 0xff) << 24);
    k = Math.imul(k, m); k ^= k >>> r; k = Math.imul(k, m);
    h = Math.imul(h, m); h ^= k;
  }
  const left = length & 3;
  if (left >= 3) h ^= (data[len4 + 2] & 0xff) << 16;
  if (left >= 2) h ^= (data[len4 + 1] & 0xff) << 8;
  if (left >= 1) { h ^= (data[len4] & 0xff); h = Math.imul(h, m); }
  h ^= h >>> 13; h = Math.imul(h, m); h ^= h >>> 15;
  return h | 0;
}

export function partitionForKey(key: string, numPartitions: number): number {
  return (murmur2(new TextEncoder().encode(key)) & 0x7fffffff) % numPartitions;
}

let next = Math.floor(Math.random() * 1000);

/** A record without a key: the partitions take turns. */
export function nextPartition(numPartitions: number): number {
  return next++ % numPartitions;
}

/** Splits a batch by partition, keeping the order within each one. */
export function splitBatch(records: BatchRecord[], numPartitions: number): Map<number, BatchRecord[]> {
  const byPartition = new Map<number, BatchRecord[]>();
  for (const record of records) {
    const p = record.key === null ? nextPartition(numPartitions) : partitionForKey(record.key, numPartitions);
    const group = byPartition.get(p);
    if (group) group.push(record);
    else byPartition.set(p, [record]);
  }
  return byPartition;
}
