import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { moveFocus } from './farm/DialogShell';
import { usePluginSdk, usePluginState } from '@/platform';
import manifest from '../manifest.plugin.json';
import { LocalSaveRepository } from './data/localRepository';
import { newSave, type SaveData } from './data/model';
import { GameApi, normalizeServerUrl, RemoteSaveRepository } from './data/remoteRepository';
import type { SaveRepository } from './data/repository';
import { buildVillage } from './game/world';
import { GameScreen } from './GameScreen';
import { panel } from './ItemTooltip';

const SESSION_KEY = 'online.session';
const DEFAULT_SERVER = 'http://localhost:8787';

interface StoredSession {
  serverUrl: string;
  username: string;
  token: string;
}

type Screen =
  | { kind: 'menu' }
  | { kind: 'offline-new' }
  | { kind: 'online-login' }
  | { kind: 'online-empty'; repo: RemoteSaveRepository; username: string; offline: SaveData | null }
  | { kind: 'playing'; repo: SaveRepository; save: SaveData };

/** Same rule the host's SDK applies to `sdk.http.fetch` (see platform/manifest.ts there). */
export function hostAllowed(hosts: readonly string[], url: string): boolean {
  const hostname = new URL(url).hostname.toLowerCase();
  return hosts.some((p) => {
    const pattern = p.toLowerCase();
    if (pattern === '*') return true;
    if (pattern.startsWith('*.')) return hostname === pattern.slice(2) || hostname.endsWith(pattern.slice(1));
    return hostname === pattern;
  });
}

export function VillageRpg() {
  const sdk = usePluginSdk();
  const world = useMemo(() => buildVillage(), []);
  const local = useMemo(() => new LocalSaveRepository(sdk.storage), [sdk]);
  const [serverUrl, setServerUrl] = usePluginState(sdk, 'online.serverUrl', DEFAULT_SERVER);
  const [screen, setScreen] = useState<Screen>({ kind: 'menu' });
  const menuRef = useRef<HTMLDivElement>(null);
  // Keyboard first: each menu screen starts with focus on its first control
  // (forms focus their first field themselves).
  useEffect(() => {
    const el = menuRef.current;
    if (el && !el.contains(document.activeElement)) el.querySelector<HTMLElement>('input, button:not([disabled])')?.focus();
  }, [screen.kind]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const fetchFn = (input: string, init?: RequestInit) => sdk.http.fetch(input, init);

  // ── Offline ────────────────────────────────────────────────────────────
  const playOffline = () =>
    run(async () => {
      const existing = await local.load();
      if (existing) setScreen({ kind: 'playing', repo: local, save: existing });
      else setScreen({ kind: 'offline-new' });
    });

  // ── Online ─────────────────────────────────────────────────────────────
  const enterOnline = async (api: GameApi, username: string) => {
    const repo = new RemoteSaveRepository(api, username);
    const remote = await repo.load();
    if (remote) {
      setScreen({ kind: 'playing', repo, save: remote });
      return;
    }
    const offline = await local.load().catch(() => null);
    setScreen({ kind: 'online-empty', repo, username, offline });
  };

  const playOnline = () =>
    run(async () => {
      // Resume a stored session if there is one; fall back to the sign-in form.
      const raw = await sdk.secrets.get(SESSION_KEY);
      if (raw) {
        const s = JSON.parse(raw) as StoredSession;
        try {
          await enterOnline(new GameApi(s.serverUrl, fetchFn, s.token), s.username);
          return;
        } catch {
          await sdk.secrets.delete(SESSION_KEY);
        }
      }
      setScreen({ kind: 'online-login' });
    });

  const signIn = (kind: 'login' | 'register', url: string, username: string, password: string) =>
    run(async () => {
      const base = normalizeServerUrl(url);
      if (!hostAllowed(manifest.hosts, base)) {
        throw new Error(
          `"${new URL(base).hostname}" is not in this plugin's allowed hosts (${manifest.hosts.join(', ')}). ` +
            'Add it to "hosts" in manifest.plugin.json and release a new version.',
        );
      }
      setServerUrl(base);
      const api = new GameApi(base, fetchFn);
      const token = kind === 'login' ? await api.login(username, password) : await api.register(username, password);
      await sdk.secrets.set(SESSION_KEY, JSON.stringify({ serverUrl: base, username, token } satisfies StoredSession));
      await enterOnline(api, username);
    });

  const signOut = async () => {
    await sdk.secrets.delete(SESSION_KEY);
    setScreen({ kind: 'menu' });
  };

  // ── Render ─────────────────────────────────────────────────────────────
  if (screen.kind === 'playing') {
    return (
      <GameScreen
        world={world}
        repo={screen.repo}
        initial={screen.save}
        onExit={() => setScreen({ kind: 'menu' })}
        sdk={sdk}
      />
    );
  }

  return (
    <Backdrop>
      <div
        ref={menuRef}
        onKeyDown={(e) => {
          // Arrow keys move between the menu's buttons (not inside text fields).
          if (e.target instanceof HTMLInputElement) return;
          const k = e.key;
          if (k === 'ArrowDown' || k === 'ArrowUp' || k === 'ArrowLeft' || k === 'ArrowRight') {
            e.preventDefault();
            moveFocus(e.currentTarget, k === 'ArrowDown' ? 'down' : k === 'ArrowUp' ? 'up' : k === 'ArrowLeft' ? 'left' : 'right');
          }
        }}
        style={{ ...panel, width: 'min(460px, calc(100% - 32px))', padding: 20 }}
      >
        <div style={{ textAlign: 'center', marginBottom: 16 }}>
          <div style={{ fontSize: 22, fontWeight: 700, color: '#ffd166', letterSpacing: 2 }}>VILLAGE RPG</div>
          <div style={{ fontSize: 12, color: '#9a917f' }}>v{manifest.version}</div>
        </div>

        {screen.kind === 'menu' && (
          <div style={{ display: 'grid', gap: 10 }}>
            <ModeCard title="Offline" desc="Play on this device. Progress is saved locally and never leaves your computer." onClick={playOffline} disabled={busy} />
            <ModeCard title="Online" desc="Sign in to a game server. Progress follows your account to any device." onClick={playOnline} disabled={busy} />
          </div>
        )}

        {screen.kind === 'offline-new' && (
          <NameForm
            title="New offline character"
            busy={busy}
            onBack={() => setScreen({ kind: 'menu' })}
            onSubmit={(name) => setScreen({ kind: 'playing', repo: local, save: newSave(name, world.spawn) })}
          />
        )}

        {screen.kind === 'online-login' && (
          <LoginForm
            initialUrl={serverUrl}
            busy={busy}
            onBack={() => setScreen({ kind: 'menu' })}
            onSubmit={signIn}
            onSignOut={signOut}
          />
        )}

        {screen.kind === 'online-empty' && (
          <div style={{ display: 'grid', gap: 10 }}>
            <div style={{ fontSize: 14 }}>
              No save on the server for <b>{screen.username}</b> yet.
            </div>
            {screen.offline && (
              <MenuButton
                disabled={busy}
                onClick={() =>
                  setScreen({ kind: 'playing', repo: screen.repo, save: { ...screen.offline!, revision: 0 } })
                }
              >
                Upload my offline character (Lv {screen.offline.player.level})
              </MenuButton>
            )}
            <MenuButton disabled={busy} onClick={() => setScreen({ kind: 'playing', repo: screen.repo, save: newSave(screen.username, world.spawn) })}>
              Start a new character
            </MenuButton>
            <MenuButton disabled={busy} onClick={signOut}>
              Sign out
            </MenuButton>
          </div>
        )}

        {error && <div style={{ marginTop: 12, fontSize: 13, color: '#ff8a7a' }}>{error}</div>}
      </div>
    </Backdrop>
  );
}

function Backdrop({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'radial-gradient(ellipse at center, #2b3a24 0%, #121a10 100%)',
      }}
    >
      {children}
    </div>
  );
}

const inputStyle: CSSProperties = {
  width: '100%',
  boxSizing: 'border-box',
  background: '#0f0e0c',
  border: '1px solid #4a4237',
  color: '#e8e2d4',
  padding: '6px 8px',
  fontSize: 13,
  fontFamily: 'inherit',
};

function MenuButton({ children, onClick, disabled, primary }: { children: ReactNode; onClick(): void; disabled?: boolean; primary?: boolean }) {
  const [focused, setFocused] = useState(false);
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={{
        background: primary ? '#6b4f12' : '#2a2622',
        border: `1px solid ${focused ? '#ffd166' : primary ? '#c9a227' : '#4a4237'}`,
        boxShadow: focused ? '0 0 0 1px #ffd166' : undefined,
        outline: 'none',
        color: '#e8e2d4',
        padding: '8px 12px',
        fontSize: 13,
        cursor: disabled ? 'default' : 'pointer',
        opacity: disabled ? 0.6 : 1,
        fontFamily: 'inherit',
        textAlign: 'left',
      }}
    >
      {children}
    </button>
  );
}

function ModeCard({ title, desc, onClick, disabled }: { title: string; desc: string; onClick(): void; disabled: boolean }) {
  return (
    <MenuButton onClick={onClick} disabled={disabled}>
      <div style={{ fontSize: 15, fontWeight: 700, color: '#ffd166', marginBottom: 2 }}>{title}</div>
      <div style={{ fontSize: 12, color: '#bfb6a3', whiteSpace: 'normal' }}>{desc}</div>
    </MenuButton>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label style={{ display: 'grid', gap: 4, fontSize: 12, color: '#bfb6a3' }}>
      {label}
      {children}
    </label>
  );
}

function NameForm({ title, busy, onBack, onSubmit }: { title: string; busy: boolean; onBack(): void; onSubmit(name: string): void }) {
  const [name, setName] = useState('Wanderer');
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim()) onSubmit(name.trim().slice(0, 24));
      }}
      style={{ display: 'grid', gap: 10 }}
    >
      <div style={{ fontSize: 14 }}>{title}</div>
      <Field label="Character name">
        <input style={inputStyle} value={name} onChange={(e) => setName(e.target.value)} maxLength={24} autoFocus />
      </Field>
      <div style={{ display: 'flex', gap: 8 }}>
        <MenuButton onClick={onBack}>Back</MenuButton>
        <button type="submit" disabled={busy || !name.trim()} style={{ display: 'none' }} />
        <MenuButton primary disabled={busy || !name.trim()} onClick={() => name.trim() && onSubmit(name.trim().slice(0, 24))}>
          Start
        </MenuButton>
      </div>
    </form>
  );
}

function LoginForm({
  initialUrl,
  busy,
  onBack,
  onSubmit,
  onSignOut,
}: {
  initialUrl: string;
  busy: boolean;
  onBack(): void;
  onSubmit(kind: 'login' | 'register', url: string, username: string, password: string): void;
  onSignOut(): void;
}) {
  const [url, setUrl] = useState(initialUrl);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const ready = !busy && url.trim() && username.trim() && password;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) onSubmit('login', url, username.trim(), password);
      }}
      style={{ display: 'grid', gap: 10 }}
    >
      <Field label="Server">
        <input style={inputStyle} value={url} onChange={(e) => setUrl(e.target.value)} placeholder={DEFAULT_SERVER} />
      </Field>
      <Field label="Username">
        <input style={inputStyle} value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoFocus />
      </Field>
      <Field label="Password (8+ characters for a new account)">
        <input style={inputStyle} type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
      </Field>
      <button type="submit" style={{ display: 'none' }} />
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <MenuButton onClick={onBack}>Back</MenuButton>
        <MenuButton primary disabled={!ready} onClick={() => onSubmit('login', url, username.trim(), password)}>
          {busy ? 'Connecting…' : 'Sign in'}
        </MenuButton>
        <MenuButton disabled={!ready} onClick={() => onSubmit('register', url, username.trim(), password)}>
          Create account
        </MenuButton>
        <MenuButton onClick={onSignOut}>Forget saved session</MenuButton>
      </div>
    </form>
  );
}
