import { describe, expect, it, vi } from 'vitest';
import { LocalSaveRepository, type KeyValueStore } from './localRepository';
import { InvalidSaveError, newSave, parseSave } from './model';
import { GameApi, normalizeServerUrl, RemoteSaveRepository } from './remoteRepository';
import { AuthError, NetworkError, SaveConflictError } from './repository';

function memoryStore(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    get: (k) => data.get(k) ?? null,
    set: (k, v) => void data.set(k, v),
    remove: (k) => void data.delete(k),
  };
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('parseSave', () => {
  it('accepts a fresh save', () => {
    const s = newSave('Hero', { x: 1, y: 2 });
    expect(parseSave(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });

  it('rejects unknown schema and broken fields', () => {
    const s = newSave('Hero', { x: 1, y: 2 });
    expect(() => parseSave({ ...s, schema: 99 })).toThrow(InvalidSaveError);
    expect(() => parseSave({ ...s, player: { ...s.player, hp: -1 } })).toThrow(/player.hp/);
    expect(() => parseSave({ ...s, hotbar: [] })).toThrow(/hotbar/);
    expect(() => parseSave(null)).toThrow(InvalidSaveError);
  });
});

describe('LocalSaveRepository (offline)', () => {
  it('returns null before the first save, then round-trips with a bumped revision', async () => {
    const store = memoryStore();
    const repo = new LocalSaveRepository(store);
    expect(await repo.load()).toBeNull();
    const stored = await repo.save(newSave('Hero', { x: 0, y: 0 }));
    expect(stored.revision).toBe(1);
    expect(await repo.load()).toEqual(stored);
  });

  it('refuses corrupted storage instead of loading half a save', async () => {
    const store = memoryStore();
    store.set('save.offline', JSON.stringify({ schema: 1 }));
    await expect(new LocalSaveRepository(store).load()).rejects.toThrow(InvalidSaveError);
  });
});

describe('normalizeServerUrl', () => {
  it('adds a scheme and strips trailing slashes', () => {
    expect(normalizeServerUrl('localhost:8787/')).toBe('http://localhost:8787');
    expect(normalizeServerUrl('https://game.example.com/api/')).toBe('https://game.example.com/api');
  });
});

describe('RemoteSaveRepository (online)', () => {
  it('sends the bearer token and the expected revision', async () => {
    const save = newSave('Hero', { x: 0, y: 0 });
    const fetchFn = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init!.body));
      return json(200, { save: { ...body.save, revision: body.expectedRevision + 1 } });
    });
    const repo = new RemoteSaveRepository(new GameApi('http://localhost:8787', fetchFn, 'tok'), 'hero');
    const stored = await repo.save(save);
    expect(stored.revision).toBe(1);
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe('http://localhost:8787/api/save');
    expect((init!.headers as Record<string, string>).Authorization).toBe('Bearer tok');
    expect(JSON.parse(String(init!.body)).expectedRevision).toBe(0);
    expect(repo.label).toBe('hero@localhost:8787');
  });

  it('maps 404 to "no save", 409 to a conflict carrying the server copy, 401 to AuthError', async () => {
    const remote = { ...newSave('Other', { x: 0, y: 0 }), revision: 7 };
    const responses = [json(404, {}), json(409, { save: remote }), json(401, {})];
    const api = new GameApi('http://localhost:8787', async () => responses.shift()!, 'tok');
    const repo = new RemoteSaveRepository(api, 'hero');
    expect(await repo.load()).toBeNull();
    const err = await repo.save(newSave('Hero', { x: 0, y: 0 })).catch((e) => e);
    expect(err).toBeInstanceOf(SaveConflictError);
    expect(err.remote.revision).toBe(7);
    await expect(repo.load()).rejects.toBeInstanceOf(AuthError);
    expect(api.signedIn).toBe(false);
  });

  it('wraps transport failures in NetworkError', async () => {
    const api = new GameApi('http://localhost:1', async () => {
      throw new TypeError('connection refused');
    });
    await expect(api.login('a', 'b')).rejects.toBeInstanceOf(NetworkError);
  });
});
