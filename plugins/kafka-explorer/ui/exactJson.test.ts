import { describe, expect, it } from 'vitest';
import { parseExact, reformatJson, stringifyExact } from './exactJson';

describe('exactJson', () => {
  it('formats without touching numbers', () => {
    expect(reformatJson('{"id":12345678901234567890,"amount":10000.00}', '  '))
      .toBe('{\n  "id": 12345678901234567890,\n  "amount": 10000.00\n}');
  });

  it('keeps numbers through a parsed batch', () => {
    const [record] = parseExact('[{"value":{"id":12345678901234567890}}]') as Array<{ value: unknown }>;
    expect(stringifyExact(record.value, '')).toBe('{"id":12345678901234567890}');
  });
});
