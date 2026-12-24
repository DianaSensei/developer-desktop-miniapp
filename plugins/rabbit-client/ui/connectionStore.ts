import type { PluginSdk } from '@/platform';

/**
 * Saved connections, with their passwords in DevTool's secret vault.
 *
 * The sidecar keeps the connections in `connections.json`, a plain file. The
 * vault (AES-256-GCM, key in the OS keychain) can only be reached from here,
 * through `sdk.secrets`. So this file splits a connection on save, joins it on
 * load, and hands the sidecar the password with each call that needs it; the
 * sidecar never writes that one down.
 *
 * Rules it keeps:
 *   - A password is taken out of the file only after it was read back from the
 *     vault, and only if the file still holds that same password.
 *   - When the vault cannot be opened nothing moves and nothing is forgotten;
 *     the connection carries `secretsProblem` instead.
 *   - With an app or a service too old for this, passwords stay in the file as
 *     before, and `notice()` says what to update.
 */

/** What a connection needs for this file to handle it. */
export interface StoredConnection {
  id: string;
  name: string;
  /** Set in the file when the secrets are in the vault. */
  secretsInVault?: boolean;
  /** Never saved: why the secrets could not be read just now. */
  secretsProblem?: string;
}

/** Why passwords are not being protected, or cannot be used. */
export interface StoreNotice {
  message: string;
  /** Trying again can help (the keychain was locked or access was denied). */
  canRetry: boolean;
}

type Protection =
  | { kind: 'vault' }
  | { kind: 'locked'; reason: string }
  | { kind: 'old-app' }
  | { kind: 'old-service' };

/** Secret fields with a value; an absent one is not set. */
type Secrets = Record<string, string>;

interface SharedState {
  protection: Promise<Protection> | null;
  /** By connection id, as of the last load. `null` until then. */
  known: Map<string, Known> | null;
  moveError: string | null;
  /** Loads and saves run one after another. */
  queue: Promise<unknown>;
}

type Known =
  /** Still in the file; the sidecar has them. */
  | { where: 'file'; secrets: Secrets }
  | { where: 'vault'; secrets: Secrets }
  /** `missing`: the vault opened and does not have them any more. */
  | { where: 'vault'; problem: string; missing: boolean };

// The view, the MCP bridge and the consumer store each make their own API
// object, some on their own SDK object, so the state is shared by plugin id.
const states = new Map<string, SharedState>();

function stateFor(id: string): SharedState {
  let state = states.get(id);
  if (!state) {
    state = { protection: null, known: null, moveError: null, queue: Promise.resolve() };
    states.set(id, state);
  }
  return state;
}

/** For tests. */
export function resetConnectionStores(): void {
  states.clear();
}

const messageOf = (e: unknown): string => (e instanceof Error ? e.message : String(e));
const vaultKey = (id: string): string => `connection:${id}`;

const same = (a: Secrets, b: Secrets): boolean => {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((k) => a[k] === b[k]);
};

function parseSecrets(raw: string): Secrets {
  const value: unknown = JSON.parse(raw);
  if (typeof value !== 'object' || value === null) throw new Error('not an object');
  return Object.fromEntries(Object.entries(value).filter((e): e is [string, string] => typeof e[1] === 'string'));
}

export interface ConnectionStore<C extends StoredConnection> {
  list(): Promise<C[]>;
  save(config: C): Promise<C>;
  remove(id: string): Promise<void>;
  /**
   * What to send with a call about a saved connection: its secrets, or
   * `undefined` when the sidecar has all it needs. Throws when they cannot be
   * read, so that the user sees that rather than a refused login.
   */
  secretsFor(id: string): Promise<Secrets | undefined>;
  notice(): Promise<StoreNotice | null>;
  /** Looks again whether the vault can be opened. */
  retry(): void;
}

/**
 * `blank` names the secret fields and what the file holds in their place. It
 * must be a value that the sidecar's earlier versions accept there.
 */
export function createConnectionStore<C extends StoredConnection>(
  sdk: PluginSdk,
  blank: Partial<C>,
): ConnectionStore<C> {
  const state = stateFor(sdk.id);
  const fields = Object.keys(blank);

  const secretsOf = (config: C): Secrets => {
    const values = config as unknown as Record<string, unknown>;
    return Object.fromEntries(
      fields.flatMap((f) => (typeof values[f] === 'string' && values[f] !== '' ? [[f, values[f] as string]] : [])),
    );
  };
  const has = (secrets: Secrets): boolean => Object.keys(secrets).length > 0;

  /** As it goes to the file. */
  const forFile = (config: C, secretsInVault: boolean): C => {
    const { secretsProblem: _problem, ...rest } = config;
    return { ...rest, ...blank, secretsInVault } as C;
  };

  function inTurn<T>(work: () => Promise<T>): Promise<T> {
    const result = state.queue.then(work, work);
    state.queue = result.catch(() => {});
    return result;
  }

  async function probe(): Promise<Protection> {
    try {
      const support = await sdk.service.call<{ vaultSecrets?: boolean } | null>('capabilities');
      if (!support?.vaultSecrets) return { kind: 'old-service' };
    } catch {
      return { kind: 'old-service' };
    }
    try {
      // `error` came with DevTool 1.11.0. Until then the app could replace the
      // vault's key when the keychain refused it, and lose what was inside.
      const status = await sdk.native.invoke<{ readable: boolean; error?: string | null }>('secret_vault_status');
      if (!('error' in status)) return { kind: 'old-app' };
      return status.readable ? { kind: 'vault' } : { kind: 'locked', reason: status.error ?? 'unknown reason' };
    } catch {
      return { kind: 'old-app' };
    }
  }

  // Asked once: each look at a locked keychain can show a system prompt.
  const protection = (): Promise<Protection> => (state.protection ??= probe());

  /** Puts secrets into the vault, and is sure that they are there. */
  async function putInVault(id: string, secrets: Secrets): Promise<void> {
    await sdk.secrets.set(vaultKey(id), JSON.stringify(secrets));
    const back = await sdk.secrets.get(vaultKey(id));
    if (back === null || !same(parseSecrets(back), secrets)) {
      throw new Error('The vault did not return what was saved in it.');
    }
  }

  /** Reads one connection's secrets, and moves them if they are in the file. */
  async function load(config: C, current: Protection): Promise<Known | null> {
    const inFile = secretsOf(config);
    if (has(inFile)) {
      // Also when the vault has an entry: the one in the file was put there
      // later, by an earlier version of this plugin.
      if (current.kind !== 'vault') return { where: 'file', secrets: inFile };
      try {
        await putInVault(config.id, inFile);
        const cleared = await sdk.service.call<boolean>('clear-secrets', { configId: config.id, secrets: inFile });
        if (cleared !== true) throw new Error('The connection changed while its password was being moved.');
        return { where: 'vault', secrets: inFile };
      } catch (e) {
        state.moveError = messageOf(e);
        return { where: 'file', secrets: inFile };
      }
    }
    // Asked for unmarked connections too: an earlier version of this plugin
    // drops the mark when it saves one.
    try {
      const raw = await sdk.secrets.get(vaultKey(config.id));
      if (raw !== null) return { where: 'vault', secrets: parseSecrets(raw) };
    } catch (e) {
      if (!config.secretsInVault) return null;
      const reason = current.kind === 'locked' ? current.reason : messageOf(e);
      return {
        where: 'vault',
        problem: `DevTool's secret vault can't be opened, so this connection's password can't be read. ${reason}`,
        missing: false,
      };
    }
    return config.secretsInVault
      ? {
          where: 'vault',
          problem: "This connection's password is no longer in DevTool's secret vault. Edit the connection and enter it again.",
          missing: true,
        }
      : null;
  }

  const join = (config: C, known: Known | null): C => {
    if (!known || known.where === 'file') return config;
    if ('problem' in known) return { ...config, secretsProblem: known.problem };
    return { ...config, ...known.secrets };
  };

  async function loadAll(): Promise<C[]> {
    const configs = (await sdk.service.call<C[]>('list-configs')) ?? [];
    const askedBefore = state.protection !== null;
    let current = await protection();
    if (current.kind === 'old-service' && askedBefore) {
      // Free to ask again, and the last answer may have been a failed call.
      state.protection = null;
      current = await protection();
    }
    const known = new Map<string, Known>();
    state.moveError = null;
    const joined: C[] = [];
    for (const config of configs) {
      const one = await load(config, current);
      if (one) known.set(config.id, one);
      joined.push(join(config, one));
    }
    state.known = known;
    return joined;
  }

  async function saveInVault(config: C, secrets: Secrets): Promise<C> {
    // Made here rather than by the sidecar: the vault entry comes first, so
    // that a crash in between leaves an unused entry and not a lost password.
    const id = config.id || crypto.randomUUID();
    const before = await sdk.secrets.get(vaultKey(id));
    await putInVault(id, secrets);
    try {
      return await sdk.service.call<C>('save-config', { config: forFile({ ...config, id }, true) });
    } catch (e) {
      if (before === null) await sdk.secrets.delete(vaultKey(id)).catch(() => {});
      else await sdk.secrets.set(vaultKey(id), before).catch(() => {});
      throw e;
    }
  }

  async function saveOne(config: C): Promise<C> {
    const secrets = secretsOf(config);
    const known = state.known?.get(config.id) ?? null;
    let current = await protection();
    if (current.kind === 'locked' && has(secrets)) {
      // The user pressed Save, so a system prompt now is no surprise.
      state.protection = null;
      current = await protection();
    }
    const remember = (saved: C, one: Known | null): C => {
      if (one) state.known?.set(saved.id, one);
      else state.known?.delete(saved.id);
      return join(saved, one);
    };
    const saveAsIs = async (one: Known | null): Promise<C> => {
      const { secretsProblem: _problem, ...rest } = config;
      return remember(await sdk.service.call<C>('save-config', { config: rest }), one);
    };

    // Nothing to do in the vault: its secrets are the same, or they can't be
    // read just now and none was typed, which must not count as "no password".
    const untouched =
      known?.where === 'vault' &&
      ('problem' in known ? !known.missing && !has(secrets) : same(known.secrets, secrets));
    if (untouched) {
      return remember(await sdk.service.call<C>('save-config', { config: forFile(config, true) }), known);
    }
    if (current.kind === 'old-app' || current.kind === 'old-service') {
      return saveAsIs(has(secrets) ? { where: 'file', secrets } : null);
    }
    if (has(secrets)) {
      if (current.kind === 'vault') return remember(await saveInVault(config, secrets), { where: 'vault', secrets });
      // It is in the file already, so saving another field adds no copy.
      if (known?.where === 'file' && same(known.secrets, secrets)) return saveAsIs(known);
      throw new Error(`The password can't be saved: DevTool's secret vault can't be opened. ${current.reason}`);
    }
    const saved = await sdk.service.call<C>('save-config', { config: forFile(config, false) });
    // After the save, and not ignored: an entry left behind would be used again.
    if (known?.where === 'vault') await sdk.secrets.delete(vaultKey(saved.id));
    return remember(saved, null);
  }

  return {
    list: () => inTurn(loadAll),
    save: (config) =>
      inTurn(async () => {
        if (!state.known) await loadAll();
        return saveOne(config);
      }),
    remove: (id) =>
      inTurn(async () => {
        await sdk.service.call<void>('delete-config', { configId: id });
        const known = state.known?.get(id);
        state.known?.delete(id);
        // The connection is gone either way; what may stay is encrypted.
        if (known?.where === 'vault') await sdk.secrets.delete(vaultKey(id)).catch(() => {});
      }),
    async secretsFor(id) {
      if (!state.known) await inTurn(loadAll).catch(() => {});
      const known = state.known?.get(id);
      if (!known || known.where === 'file') return undefined;
      if ('problem' in known) throw new Error(known.problem);
      return known.secrets;
    },
    async notice() {
      const current = await protection();
      const all = [...(state.known?.values() ?? [])];
      const inFile = all.some((k) => k.where === 'file');
      if (current.kind === 'locked' && all.some((k) => k.where === 'vault')) {
        return { message: `DevTool's secret vault can't be opened, so saved passwords can't be used or changed. ${current.reason}`, canRetry: true };
      }
      if (current.kind === 'locked' && inFile) {
        return { message: `Passwords here are still kept unencrypted, because DevTool's secret vault can't be opened. ${current.reason}`, canRetry: true };
      }
      if (current.kind === 'old-service' && all.some((k) => k.where === 'vault')) {
        return { message: "This plugin's service is too old to use the passwords in DevTool's secret vault. Update it in Settings → Extensions, then restart DevTool.", canRetry: false };
      }
      if (!inFile) return null;
      if (current.kind === 'old-app') {
        return { message: 'Passwords here are still kept unencrypted. Update DevTool to 1.11.0 or later to move them into its secret vault.', canRetry: false };
      }
      if (current.kind === 'old-service') {
        return { message: "Passwords here are still kept unencrypted. Update this plugin's service in Settings → Extensions, then restart DevTool.", canRetry: false };
      }
      return { message: `Some passwords could not be moved into DevTool's secret vault and are still kept unencrypted. ${state.moveError ?? ''}`.trim(), canRetry: true };
    },
    retry() {
      state.protection = null;
    },
  };
}
