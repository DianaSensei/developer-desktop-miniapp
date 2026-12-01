import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import type { SaveData } from '../data/model';
import type { FrameState } from '../game/renderer';
import { CONTENT } from '../sim/content';
import { act, advance, catchUp, ensureWorld, newVillage, type Action, type ActResult, type NodeSpot, type ParcelSpot, type VillageEvent, type VillageState } from '../sim/village';

const TICK_MS = 1000; // one game minute
/**
 * The clock ticks every second, but writing it into the save (and so
 * re-rendering the whole game screen) every second cost visible frames on slow
 * machines. HUD parts subscribe to the store instead; the save is updated on
 * every action/event and otherwise every few ticks. Losing a few seconds of
 * clock on a crash is harmless: the world just resumes from the last save.
 */
const COMMIT_EVERY_TICKS = 5;
/** Longest gap between two ticks that still counts as playing time. */
const MAX_TICK_GAP_MS = 5_000;

export interface VillageApi {
  /** Read every frame by the canvas; never triggers a React render. */
  farmRef: React.MutableRefObject<FrameState['farm'] | null>;
  /** Current state for the HUD (same object the canvas draws). */
  get(): VillageState | null;
  /** For useSyncExternalStore: notified on every tick and action. */
  subscribe(listener: () => void): () => void;
  perform(action: Action): ActResult;
  /** Testing: jumps the world forward by `gameMs` of world time. */
  skip(gameMs: number): void;
}

/** Re-renders the calling component on every village change (tick or action). */
export function useVillageState(api: VillageApi): VillageState | null {
  return useSyncExternalStore(api.subscribe, api.get, api.get);
}

/**
 * Runs the village rules engine inside the game screen:
 *  - creates the village on first play (or for a schema-1 save),
 *  - catches up time spent away (capped), then ticks once per game minute,
 *  - applies player actions through the same `act()` a server would run,
 *  - writes the state into the save so autosave persists it.
 *
 * State lives in a ref (the canvas reads it at 60 fps); React is told once
 * per tick or action via `update`.
 */
export function useVillage(
  save: SaveData,
  update: (fn: (s: SaveData) => SaveData) => void,
  generation: number,
  onEvents: (events: VillageEvent[], info: { awayMs?: number }) => void,
  world: { nodes: NodeSpot[]; parcels: ParcelSpot[] },
  /** Testing: world time runs this many times faster while playing. */
  timeScale = 1,
): VillageApi {
  const scaleRef = useRef(timeScale);
  scaleRef.current = timeScale;
  const lastTick = useRef(Date.now());
  const worldRef = useRef(world);
  const ref = useRef<VillageState | null>(null);
  const farmRef = useRef<FrameState['farm'] | null>(null);
  const events = useRef(onEvents);
  events.current = onEvents;
  const saveRef = useRef(save);
  saveRef.current = save;
  const listeners = useRef(new Set<() => void>());
  const ticks = useRef(0);

  /** Updates the live state (canvas + subscribed HUD); `persist` also writes it into the save. */
  const commit = useCallback(
    (v: VillageState, persist = true) => {
      ref.current = v;
      farmRef.current = { village: v, content: CONTENT };
      for (const l of listeners.current) l();
      if (persist) update((s) => (s.village === v ? s : { ...s, village: v }));
    },
    [update],
  );

  // (Re)load from the save: on mount, and when the save is replaced from outside
  // (conflict resolved with the server copy → new generation).
  useEffect(() => {
    const now = Date.now();
    // ensureWorld adds state for trees/rocks/workshops the save does not know yet.
    const saved = saveRef.current.village;
    const { nodes, parcels } = worldRef.current;
    const v = saved ? ensureWorld(saved, nodes, CONTENT, parcels) : newVillage(CONTENT, parcels, Math.floor(Math.random() * 2 ** 31), now, nodes);
    const r = catchUp(v, now, CONTENT);
    commit(r.state);
    if (r.events.length || r.awayMs > 60_000) events.current(r.events, { awayMs: r.awayMs });
  }, [generation, commit]);

  useEffect(() => {
    lastTick.current = Date.now();
    const id = setInterval(() => {
      const v = ref.current;
      if (!v) return;
      const now = Date.now();
      // The world runs only while the game is open: a tick advances by the time
      // since the last one, capped so a sleeping laptop or a long freeze does
      // not count as play.
      // Hidden (minimised, another window on top): not playing, so the world
      // waits. Browsers also slow hidden timers to ~1/min, which would make
      // the world crawl instead of either running or pausing.
      const hidden = document.visibilityState === 'hidden';
      // While hidden (another tool on top) the clock is left where it was, so coming back counts the time away
      // like a close and reopen: the world caught up in the background, up to the offline cap.
      if (hidden) return;
      if (now - v.lastRealMs > MAX_TICK_GAP_MS && scaleRef.current === 1 && CONTENT.rules.time.offlineCapHours > 0) {
        const back = catchUp(v, now, CONTENT);
        lastTick.current = now;
        commit(back.state);
        if (back.events.length || back.awayMs > 60_000) events.current(back.events, { awayMs: back.awayMs });
        return;
      }
      const delta = Math.min(Math.max(0, now - v.lastRealMs), MAX_TICK_GAP_MS) * scaleRef.current;
      lastTick.current = now;
      const step = advance(v, delta, CONTENT);
      const r = { state: { ...step.state, lastRealMs: now }, events: step.events };
      ticks.current += 1;
      commit(r.state, r.events.length > 0 || ticks.current % COMMIT_EVERY_TICKS === 0);
      if (r.events.length) events.current(r.events, {});
    }, timeScale > 1 ? TICK_MS / 4 : TICK_MS);
    // Hidden or closing: make sure the latest clock is in the save the autosave flushes.
    const flush = () => {
      if (ref.current) update((s) => (s.village === ref.current ? s : { ...s, village: ref.current }));
    };
    document.addEventListener('visibilitychange', flush);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', flush);
      flush();
    };
  }, [commit, update, timeScale > 1]);

  const perform = useCallback(
    (action: Action): ActResult => {
      const v = ref.current;
      if (!v) return { ok: false, reason: 'Làng chưa sẵn sàng.' };
      const r = act(v, action, CONTENT);
      if (r.ok) {
        commit(r.state);
        if (r.events.length) events.current(r.events, {});
      }
      return r;
    },
    [commit],
  );

  const skip = useCallback(
    (gameMs: number) => {
      const v = ref.current;
      if (!v) return;
      const r = advance(v, gameMs, CONTENT);
      commit({ ...r.state, lastRealMs: Date.now() });
      if (r.events.length) events.current(r.events, {});
    },
    [commit],
  );

  const subscribe = useCallback((l: () => void) => {
    listeners.current.add(l);
    return () => listeners.current.delete(l);
  }, []);
  const get = useCallback(() => ref.current, []);

  return { farmRef, get, subscribe, perform, skip };
}
