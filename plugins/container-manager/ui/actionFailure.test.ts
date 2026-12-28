import { describe, expect, it } from 'vitest';
import { bulkFailure, reasonOf } from './actionFailure';

const no = (message: string): PromiseSettledResult<unknown> => ({ status: 'rejected', reason: new Error(message) });
const yes: PromiseSettledResult<unknown> = { status: 'fulfilled', value: undefined };

describe('bulkFailure', () => {
  it('says nothing when everything worked', () => {
    expect(bulkFailure([yes, yes], ['a', 'b'])).toBeNull();
  });

  it('names what failed and why', () => {
    expect(bulkFailure([yes, no('port is already allocated')], ['db', 'web']))
      .toBe('1 of 2 failed (web): port is already allocated');
  });

  it('shortens a long list of names', () => {
    expect(bulkFailure(Array.from({ length: 5 }, () => no('in use')), ['a', 'b', 'c', 'd', 'e']))
      .toBe('5 of 5 failed (a, b, c and 2 more): in use');
  });
});

describe('reasonOf', () => {
  it('leaves out the status code and the long id', () => {
    const e = new Error(`Docker responded with status code 500: driver failed on endpoint web (${'0a'.repeat(32)}): Bind for 0.0.0.0:8080 failed: port is already allocated`);
    expect(reasonOf(e)).toBe('driver failed on endpoint web: Bind for 0.0.0.0:8080 failed: port is already allocated');
  });
});
