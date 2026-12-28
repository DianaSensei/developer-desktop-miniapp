import { describe, expect, it } from 'vitest';
import { bulkFailure } from './actionFailure';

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
