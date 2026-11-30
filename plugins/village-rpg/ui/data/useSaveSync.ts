import { useCallback, useEffect, useRef, useState } from 'react';
import type { SaveData } from './model';
import { AuthError, SaveConflictError, type SaveRepository } from './repository';

export type SyncStatus = 'saved' | 'dirty' | 'saving' | 'error' | 'conflict' | 'signed-out';

export interface SaveSync {
  save: SaveData;
  update(fn: (s: SaveData) => SaveData): void;
  status: SyncStatus;
  error: string | null;
  conflict: SaveData | null;
  /** Pick the server's copy ("remote") or overwrite it with this device's ("local"). */
  resolveConflict(choice: 'remote' | 'local'): void;
  /** Bumped when the save is replaced from outside (conflict → remote); remount the world on it. */
  generation: number;
  saveNow(): void;
  /** Saves now and resolves once the write finished (or failed). */
  flush(): Promise<void>;
}

/**
 * Keeps the in-memory save and the repository in step: debounced autosave,
 * one request in flight at a time, flush when the window is hidden or the
 * tool unmounts. Works the same for both modes; only the delay differs
 * (local writes are free, server writes are not).
 */
export function useSaveSync(repo: SaveRepository, initial: SaveData): SaveSync {
  const [save, setSave] = useState(initial);
  // A save that was never stored (new character, or an offline character
  // being uploaded) starts dirty so the first autosave writes it.
  const neverStored = initial.revision === 0;
  const [status, setStatus] = useState<SyncStatus>(neverStored ? 'dirty' : 'saved');
  const [error, setError] = useState<string | null>(null);
  const [conflict, setConflict] = useState<SaveData | null>(null);
  const [generation, setGeneration] = useState(0);

  const saveRef = useRef(save);
  saveRef.current = save;
  const lastStored = useRef<SaveData | null>(neverStored ? null : initial);
  const inFlight = useRef(false);
  const blocked = useRef(false); // conflict or auth failure: stop autosaving until resolved
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const delay = repo.mode === 'offline' ? 800 : 4000;

  const push = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const sent = saveRef.current;
    if (sent === lastStored.current || inFlight.current || blocked.current) return;
    inFlight.current = true;
    setStatus('saving');
    try {
      const stored = await repo.save(sent);
      lastStored.current = stored;
      setSave((cur) => {
        if (cur === sent) return stored;
        // Changed while the request was out: keep the new state, adopt the new revision.
        return { ...cur, revision: stored.revision, updatedAt: stored.updatedAt };
      });
      setError(null);
      setStatus(saveRef.current === sent ? 'saved' : 'dirty');
    } catch (e) {
      if (e instanceof SaveConflictError) {
        blocked.current = true;
        setConflict(e.remote);
        setStatus('conflict');
      } else if (e instanceof AuthError) {
        blocked.current = true;
        setStatus('signed-out');
        setError(e.message);
      } else {
        setStatus('error');
        setError(e instanceof Error ? e.message : String(e));
      }
    } finally {
      inFlight.current = false;
    }
  }, [repo]);

  // Debounced autosave whenever the save changes.
  useEffect(() => {
    if (save === lastStored.current || blocked.current) return;
    setStatus((s) => (s === 'saving' ? s : 'dirty'));
    // Throttle, not debounce: the village clock changes the save every second,
    // so restarting the timer on each change would postpone saving forever.
    if (timer.current) return;
    timer.current = setTimeout(() => void push(), inFlight.current ? 500 : delay);
  }, [save, push, delay]);

  // Retry after a network error with a fixed back-off.
  useEffect(() => {
    if (status !== 'error') return;
    const t = setTimeout(() => void push(), 10_000);
    return () => clearTimeout(t);
  }, [status, push]);

  // Flush when the window is hidden and when the tool is closed.
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') void push();
    };
    document.addEventListener('visibilitychange', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      void push();
    };
  }, [push]);

  const update = useCallback((fn: (s: SaveData) => SaveData) => setSave(fn), []);

  const resolveConflict = useCallback(
    (choice: 'remote' | 'local') => {
      const remote = conflict;
      if (!remote) return;
      blocked.current = false;
      setConflict(null);
      if (choice === 'remote') {
        lastStored.current = remote;
        setSave(remote);
        setGeneration((g) => g + 1);
        setStatus('saved');
      } else {
        // Rebase this device's save on the server revision, then save it over the top.
        setSave((cur) => ({ ...cur, revision: remote.revision }));
      }
    },
    [conflict],
  );

  return { save, update, status, error, conflict, resolveConflict, generation, saveNow: () => void push(), flush: () => push() };
}
