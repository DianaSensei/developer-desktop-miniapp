import { useCallback, useEffect, useState } from 'react';
import type { PluginSdk } from '@/platform';

/** Re-check while the game stays open (a release can land mid-session). */
const CHECK_EVERY_MS = 30 * 60_000;

export interface UpdateState {
  /** The host can update this plugin in place (DevTool with SDK 1.3+). */
  supported: boolean;
  installed: string | null;
  latest: string | null;
  available: boolean;
  checking: boolean;
  error: string | null;
  check(): Promise<void>;
  /** Saves first (the app restarts after an update), then opens the host's update dialog. */
  install(): Promise<void>;
}

export function useUpdates(sdk: PluginSdk, beforeInstall: () => Promise<void> | void): UpdateState {
  const supported = typeof sdk.updates?.check === 'function';
  const [state, setState] = useState<{ installed: string | null; latest: string | null; available: boolean; checking: boolean; error: string | null }>({
    installed: null,
    latest: null,
    available: false,
    checking: false,
    error: null,
  });

  const check = useCallback(async () => {
    if (!sdk.updates) return;
    setState((s) => ({ ...s, checking: true, error: null }));
    try {
      const r = await sdk.updates.check();
      setState({ ...r, checking: false, error: r.installed && !r.latest ? 'Không đọc được thông tin phiên bản mới (mất mạng?)' : null });
    } catch (e) {
      setState((s) => ({ ...s, checking: false, error: e instanceof Error ? e.message : String(e) }));
    }
  }, [sdk]);

  useEffect(() => {
    if (!supported) return;
    void check();
    const id = setInterval(() => void check(), CHECK_EVERY_MS);
    return () => clearInterval(id);
  }, [supported, check]);

  const install = useCallback(async () => {
    if (!sdk.updates) return;
    await beforeInstall();
    const ok = await sdk.updates.install();
    if (!ok) setState((s) => ({ ...s, error: 'Bản này không cài từ market hay URL nên không cập nhật tại chỗ được.' }));
  }, [sdk, beforeInstall]);

  return { supported, ...state, check, install };
}
