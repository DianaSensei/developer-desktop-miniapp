import { describe, expect, it } from 'vitest';
import { murmur2, nextPartition, partitionForKey, splitBatch } from './partitioner';

const hash = (text: string) => murmur2(new TextEncoder().encode(text));

describe('partitioner', () => {
  it('hashes like the Java client', () => {
    // From org.apache.kafka.common.utils.UtilsTest.
    expect(hash('21')).toBe(-973932308);
    expect(hash('foobar')).toBe(-790332482);
    expect(hash('a-little-bit-long-string')).toBe(-985981536);
    expect(hash('a-little-bit-longer-string')).toBe(-1486304829);
    expect(hash('abc')).toBe(479470107);
  });

  it('keeps a key in one partition within range', () => {
    for (const key of ['', 'a', 'khoá', 'order-42']) {
      const p = partitionForKey(key, 6);
      expect(p).toBeGreaterThanOrEqual(0);
      expect(p).toBeLessThan(6);
      expect(partitionForKey(key, 6)).toBe(p);
    }
  });

  it('spreads records without a key', () => {
    expect(new Set([1, 2, 3].map(() => nextPartition(3)))).toEqual(new Set([0, 1, 2]));
  });

  it('splits a batch by key and loses nothing', () => {
    const batch = [
      { key: 'a', value: '1' }, { key: null, value: '2' }, { key: 'a', value: '3' }, { key: null, value: '4' },
    ];
    const split = splitBatch(batch, 2);
    expect([...split.values()].flat()).toHaveLength(4);
    expect(split.get(partitionForKey('a', 2))!.filter((r) => r.key === 'a').map((r) => r.value)).toEqual(['1', '3']);
  });
});
