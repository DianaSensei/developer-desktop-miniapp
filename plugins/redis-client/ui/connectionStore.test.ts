import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PluginSdk } from '@/platform';
import { createConnectionStore, resetConnectionStores, type StoredConnection } from './connectionStore';

interface Conn extends StoredConnection {
  host: string;
  password: string | null;
  key?: string | null;
}

/**
 * An app and a sidecar in memory. `file` is what `connections.json` holds and
 * `vault` what the app's encrypted store holds; both outlive a store, the way
 * they outlive a restart.
 */
function makeWorld(file: Partial<Conn>[] = []) {
  const world = {
    file: file.map((c) => ({ name: c.id, host: 'h', password: null, ...c })) as Conn[],
    vault: new Map<string, string>(),
    vaultError: null as string | null,
    status: { readable: true, error: null } as { readable: boolean; error?: string | null },
    oldService: false,
    failSave: false,
    log: [] as string[],
    methods: vi.fn(),
  };
  const guard = () => {
    if (world.vaultError) throw new Error(world.vaultError);
  };
  const sdk = {
    id: 'demo',
    secrets: {
      get: async (k: string) => { guard(); return world.vault.get(k) ?? null; },
      set: async (k: string, v: string) => { guard(); world.log.push('vault set'); world.vault.set(k, v); },
      delete: async (k: string) => { guard(); world.log.push('vault delete'); world.vault.delete(k); },
    },
    native: {
      invoke: async () => (world.vaultError ? { readable: false, error: world.vaultError } : world.status),
    },
    service: {
      call: async (method: string, params?: { config?: Conn; configId?: string; secrets?: Record<string, string> }) => {
        world.methods(method, params);
        switch (method) {
          case 'list-configs':
            return structuredClone(world.file);
          case 'capabilities':
            if (world.oldService) throw new Error('unknown method');
            return { vaultSecrets: true };
          case 'save-config': {
            if (world.failSave) throw new Error('disk full');
            world.log.push('file save');
            const config = { ...params!.config!, id: params!.config!.id || 'made-by-service' };
            const at = world.file.findIndex((c) => c.id === config.id);
            if (at >= 0) world.file[at] = config;
            else world.file.push(config);
            return structuredClone(config);
          }
          case 'clear-secrets': {
            const config = world.file.find((c) => c.id === params!.configId);
            if (!config || (config.password ?? undefined) !== params!.secrets!.password) return false;
            world.log.push('file clear');
            Object.assign(config, { password: null, key: null, secretsInVault: true });
            return true;
          }
          case 'delete-config':
            world.file = world.file.filter((c) => c.id !== params!.configId);
            return null;
          default:
            throw new Error(`unexpected ${method}`);
        }
      },
    },
  } as unknown as PluginSdk;
  const open = () => {
    resetConnectionStores();
    return createConnectionStore<Conn>(sdk, { password: null, key: null });
  };
  return { world, sdk, open };
}

const inFile = (world: { file: Conn[] }) => JSON.stringify(world.file);
const entry = (id: string) => `connection:${id}`;

beforeEach(() => resetConnectionStores());

describe('moving passwords out of the file', () => {
  it('puts them in the vault first, then clears the file, and the caller sees no difference', async () => {
    const { world, open } = makeWorld([{ id: 'a', password: 's3cret', key: 'k3y' }, { id: 'b' }]);
    const store = open();
    const list = await store.list();
    expect(list.map((c) => [c.id, c.password, c.key ?? null])).toEqual([['a', 's3cret', 'k3y'], ['b', null, null]]);
    expect(inFile(world)).not.toContain('s3cret');
    expect(inFile(world)).not.toContain('k3y');
    expect(world.log).toEqual(['vault set', 'file clear']);
    expect(await store.notice()).toBeNull();
    // After a restart.
    expect((await open().list())[0].password).toBe('s3cret');
  });

  it('leaves the file alone when the vault cannot be opened, and moves on after a retry', async () => {
    const { world, open } = makeWorld([{ id: 'a', password: 's3cret' }]);
    world.vaultError = 'keychain is locked';
    const store = open();
    expect((await store.list())[0].password).toBe('s3cret');
    expect(inFile(world)).toContain('s3cret');
    expect(await store.secretsFor('a')).toBeUndefined();
    const notice = await store.notice();
    expect(notice?.canRetry).toBe(true);
    expect(notice?.message).toContain('keychain is locked');

    world.vaultError = null;
    store.retry();
    await store.list();
    expect(inFile(world)).not.toContain('s3cret');
    expect(await store.notice()).toBeNull();
  });

  it('leaves the file alone when the vault does not give back what was saved', async () => {
    const { world, sdk, open } = makeWorld([{ id: 'a', password: 's3cret' }]);
    (sdk.secrets as { set: unknown }).set = async () => {};
    const store = open();
    expect((await store.list())[0].password).toBe('s3cret');
    expect(inFile(world)).toContain('s3cret');
    expect((await store.notice())?.message).toContain('still kept unencrypted');
  });

  it('lets a password typed in an older plugin version win over the one in the vault', async () => {
    const { world, open } = makeWorld([{ id: 'a', password: 'newer' }]);
    world.vault.set(entry('a'), JSON.stringify({ password: 'older' }));
    expect((await open().list())[0].password).toBe('newer');
    expect(world.vault.get(entry('a'))).toContain('newer');
  });

  it('finds the password of a connection that an older plugin version saved without the mark', async () => {
    const { world, open } = makeWorld([{ id: 'a' }]);
    world.vault.set(entry('a'), JSON.stringify({ password: 's3cret' }));
    expect((await open().list())[0].password).toBe('s3cret');
  });

  it('moves nothing with an app before 1.11.0 or an older service', async () => {
    for (const old of [{ status: { readable: true } }, { oldService: true }]) {
      const { world, open } = makeWorld([{ id: 'a', password: 's3cret' }]);
      Object.assign(world, old);
      const store = open();
      await store.list();
      expect(inFile(world)).toContain('s3cret');
      expect(world.vault.size).toBe(0);
      expect((await store.notice())?.message).toContain('Update');
    }
  });

  it('does it once when several callers load at the same time', async () => {
    const { world, sdk, open } = makeWorld([{ id: 'a', password: 's3cret' }]);
    const view = open();
    const bridge = createConnectionStore<Conn>(sdk, { password: null, key: null });
    await Promise.all([view.list(), bridge.list(), view.list()]);
    expect(world.log).toEqual(['vault set', 'file clear']);
    expect(await bridge.secretsFor('a')).toEqual({ password: 's3cret' });
  });
});

describe('saving', () => {
  it('never writes a password to the file', async () => {
    const { world, open } = makeWorld();
    const store = open();
    const saved = await store.save({ id: '', name: 'New', host: 'h', password: 's3cret' });
    expect(saved.password).toBe('s3cret');
    expect(world.file).toHaveLength(1);
    expect(inFile(world)).not.toContain('s3cret');
    for (const [, params] of world.methods.mock.calls) expect(JSON.stringify(params ?? null)).not.toContain('s3cret');
    expect(await store.secretsFor(saved.id)).toEqual({ password: 's3cret' });
  });

  it('puts the old password back when the file cannot be saved', async () => {
    const { world, open } = makeWorld([{ id: 'a', password: 'old' }]);
    const store = open();
    const [conn] = await store.list();
    world.failSave = true;
    await expect(store.save({ ...conn, password: 'new' })).rejects.toThrow('disk full');
    expect(world.vault.get(entry('a'))).toContain('old');
    await expect(store.save({ id: '', name: 'x', host: 'h', password: 'new' })).rejects.toThrow('disk full');
    expect(world.vault.size).toBe(1);
  });

  it('forgets a password that was cleared', async () => {
    const { world, open } = makeWorld([{ id: 'a', password: 's3cret' }]);
    const store = open();
    const [conn] = await store.list();
    await store.save({ ...conn, password: null });
    expect(world.vault.size).toBe(0);
    expect((await open().list())[0]).toMatchObject({ password: null });
    expect((await open().list())[0].secretsProblem).toBeUndefined();
  });

  it('refuses a new password while the vault is locked, rather than writing it to the file', async () => {
    const { world, open } = makeWorld();
    world.vaultError = 'keychain is locked';
    await expect(open().save({ id: '', name: 'x', host: 'h', password: 's3cret' })).rejects.toThrow('keychain is locked');
    expect(world.file).toHaveLength(0);
  });

  it('still saves another field of a connection whose password is in the file', async () => {
    const { world, open } = makeWorld([{ id: 'a', password: 's3cret' }]);
    world.vaultError = 'keychain is locked';
    const store = open();
    const [conn] = await store.list();
    await store.save({ ...conn, host: 'other' });
    expect(world.file[0]).toMatchObject({ host: 'other', password: 's3cret' });
  });
});

describe('a vault that cannot be read', () => {
  async function movedThenLocked() {
    const made = makeWorld([{ id: 'a', password: 's3cret' }]);
    await made.open().list();
    made.world.vaultError = 'keychain is locked';
    return made;
  }

  it('says so instead of trying without a password', async () => {
    const { open } = await movedThenLocked();
    const store = open();
    const [conn] = await store.list();
    expect(conn.password).toBeNull();
    expect(conn.secretsProblem).toContain('keychain is locked');
    await expect(store.secretsFor('a')).rejects.toThrow('keychain is locked');
    expect((await store.notice())?.canRetry).toBe(true);
  });

  it('keeps the password when the connection is edited meanwhile', async () => {
    const { world, open } = await movedThenLocked();
    const store = open();
    const [conn] = await store.list();
    await store.save({ ...conn, host: 'other' });
    expect(JSON.stringify(world.file)).not.toContain('secretsProblem');

    world.vaultError = null;
    store.retry();
    expect((await store.list())[0]).toMatchObject({ host: 'other', password: 's3cret' });
  });

  it('keeps it too when only reading failed, with the vault said to be open', async () => {
    const { world, sdk, open } = makeWorld([{ id: 'a', password: 's3cret' }]);
    await open().list();
    const { get } = sdk.secrets;
    (sdk.secrets as { get: unknown }).get = async () => { throw new Error('busy'); };
    const store = open();
    const [conn] = await store.list();
    await store.save({ ...conn, host: 'other' });
    (sdk.secrets as { get: unknown }).get = get;
    expect(world.vault.size).toBe(1);
    expect((await store.list())[0].password).toBe('s3cret');
  });

  it('asks for the password again when the vault was replaced', async () => {
    const { world, open } = makeWorld([{ id: 'a', password: 's3cret' }]);
    await open().list();
    world.vault.clear();
    const store = open();
    const [conn] = await store.list();
    expect(conn.secretsProblem).toContain('enter it again');
    await store.save({ ...conn, password: 'again' });
    expect((await store.list())[0]).toMatchObject({ password: 'again' });
    expect(await store.secretsFor('a')).toEqual({ password: 'again' });
  });
});

it('removes the vault entry with the connection', async () => {
  const { world, open } = makeWorld([{ id: 'a', password: 's3cret' }]);
  const store = open();
  await store.list();
  await store.remove('a');
  expect(world.file).toHaveLength(0);
  expect(world.vault.size).toBe(0);
});

it('with the service back at an older version, says what to update and writes nothing out', async () => {
  const { world, open } = makeWorld([{ id: 'a', password: 's3cret' }]);
  await open().list();
  world.oldService = true;
  const store = open();
  const [conn] = await store.list();
  await store.save({ ...conn, host: 'other' });
  expect(inFile(world)).not.toContain('s3cret');
  expect((await store.notice())?.message).toContain('too old');
});
