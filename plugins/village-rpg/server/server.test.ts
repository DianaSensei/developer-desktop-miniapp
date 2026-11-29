// Runs under the default jsdom environment (vitest.setup.ts needs `window`);
// Node's own fetch and http are still the ones in use.
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { newSave } from '../ui/data/model';
import { GameApi } from '../ui/data/remoteRepository';
import { SaveConflictError, AuthError } from '../ui/data/repository';
// @ts-expect-error — plain .mjs with no type declarations
import { createServer } from './server.mjs';

/** Drives the real reference server through the plugin's real client. */
describe('reference server + GameApi', () => {
  let server: import('node:http').Server;
  let base = '';

  beforeAll(async () => {
    server = createServer();
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(() => new Promise<void>((r) => server.close(() => r())));

  it('registers, saves, loads, and detects a second device', async () => {
    const deviceA = new GameApi(base, fetch);
    await deviceA.register('hero', 'correct horse');
    expect(await deviceA.getSave()).toBeNull();

    const first = await deviceA.putSave(newSave('Hero', { x: 1, y: 1 }), 0);
    expect(first.revision).toBe(1);

    const deviceB = new GameApi(base, fetch);
    await deviceB.login('hero', 'correct horse');
    const onB = (await deviceB.getSave())!;
    expect(onB.revision).toBe(1);
    const second = await deviceB.putSave({ ...onB, player: { ...onB.player, gold: 50 } }, onB.revision);
    expect(second.revision).toBe(2);

    // Device A still thinks the server is at revision 1.
    const err = await deviceA.putSave(first, first.revision).catch((e) => e);
    expect(err).toBeInstanceOf(SaveConflictError);
    expect(err.remote.player.gold).toBe(50);
  });

  it('rejects bad credentials, duplicate usernames and missing tokens', async () => {
    const api = new GameApi(base, fetch);
    await api.register('second', 'password1');
    await expect(new GameApi(base, fetch).register('second', 'password1')).rejects.toBeInstanceOf(AuthError);
    await expect(new GameApi(base, fetch).login('second', 'wrong-pass')).rejects.toBeInstanceOf(AuthError);
    await expect(new GameApi(base, fetch, 'forged-token').getSave()).rejects.toBeInstanceOf(AuthError);
  });

  it('rejects malformed saves', async () => {
    const api = new GameApi(base, fetch);
    const token = await api.register('third', 'password1');
    const res = await fetch(`${base}/api/save`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ expectedRevision: 0, save: { schema: 1 } }),
    });
    expect(res.status).toBe(400);
  });
});
