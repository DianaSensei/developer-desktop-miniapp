import { describe, expect, it } from 'vitest';
import { mergeNewest, mergeOldest, readPartitions } from './allPartitions';
import type { KafkaMessage } from './types';

const msg = (partition: number, offset: number, second: number): KafkaMessage => ({
  partition, offset, key: null, value: '', headers: {}, timestamp: new Date(second * 1000).toISOString(),
});
const ids = (list: KafkaMessage[]) => list.map((m) => `${m.partition}/${m.offset}`);

describe('mergeNewest', () => {
  it('takes the newest over all partitions and says where each one stopped', () => {
    const page = mergeNewest(new Map([
      [0, [msg(0, 1, 10), msg(0, 2, 40)]],
      [1, [msg(1, 7, 20), msg(1, 8, 30)]],
      [2, [msg(2, 5, 1)]],
      [3, []],
    ]), 3);
    expect(ids(page.messages)).toEqual(['0/2', '1/8', '1/7']);
    // Nothing of partition 2 was shown yet, so its next page includes 5.
    expect(page.before).toEqual({ 0: 2, 1: 7, 2: 6 });
  });

  it('leaves no gap in a partition whose timestamps go backwards', () => {
    const page = mergeNewest(new Map([[0, [msg(0, 1, 90), msg(0, 2, 5)]], [1, [msg(1, 1, 50)]]]), 2);
    expect(ids(page.messages)).toEqual(['1/1', '0/2']);
    expect(page.before[0]).toBe(2);
  });

  it('returns everything when there is less than a page', () => {
    expect(mergeNewest(new Map([[0, [msg(0, 0, 1)]]]), 50).messages).toHaveLength(1);
  });
});

describe('mergeOldest', () => {
  it('orders by time', () => {
    expect(ids(mergeOldest(new Map([[0, [msg(0, 1, 9)]], [1, [msg(1, 1, 3), msg(1, 2, 12)]]]), 2))).toEqual(['1/1', '0/1']);
  });
});

describe('readPartitions', () => {
  it('keeps what could be read and names what could not', async () => {
    const reads = await readPartitions([0, 1, 2], async (p) => {
      if (p === 1) throw new Error('broker is down');
      return [msg(p, 0, 1)];
    }, 2);
    expect([...reads.pages.keys()].sort()).toEqual([0, 2]);
    expect(reads.problems).toEqual(['P1: broker is down']);
  });
});
