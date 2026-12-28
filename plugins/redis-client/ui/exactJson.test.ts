import { describe, expect, it } from 'vitest';
import { reformatJson } from './exactJson';

describe('exactJson', () => {
  it('formats without touching numbers', () => {
    expect(reformatJson('{"id":12345678901234567890,"amount":10000.00}', '  '))
      .toBe('{\n  "id": 12345678901234567890,\n  "amount": 10000.00\n}');
  });

});
