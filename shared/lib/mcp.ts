// What every plugin's MCP bridge shares. This file is the same in all plugin
// branches; `ui/mcpBridge.ts` and `ui/mcpTools.ts` are the plugin's own.

import { useEffect, useRef } from 'react';
import type { PluginSdk } from '@/platform';
import { isTauri } from '@/lib/platform';

export interface McpToolDef {
  name: string;
  description: string;
  /** Checked by the app before a handler sees the arguments, so it has to name
   *  every argument the handler reads. Objects in it need `fields()`. */
  inputSchema: Record<string, unknown>;
  /** MCP's hints. `readOnlyHint` also decides what a client may still do when
   *  the user made this tool read-only in Settings → MCP. */
  annotations?: { readOnlyHint?: boolean; destructiveHint?: boolean; idempotentHint?: boolean; openWorldHint?: boolean };
}

export type McpArgs = Record<string, unknown>;

/** What a handler can know and say about the call it works on. */
export interface McpCall {
  /** Aborted when the client gave up on the call. */
  signal: AbortSignal;
  /** How far a long call has come, in numbers that only go up. Each one also
   *  gives it two more minutes. */
  progress(done: number, total?: number, message?: string): void;
}
export type McpHandlers = Record<string, (args: McpArgs, call: McpCall) => Promise<unknown>>;

/** An object that takes these fields and no others. */
export const fields = (properties: Record<string, unknown>, required: string[] = []) =>
  ({ type: 'object', properties, ...(required.length > 0 ? { required } : {}), additionalProperties: false });

/**
 * Adds the hints to a catalogue. `reads` change nothing at all; `adds` change
 * something but overwrite and delete nothing. Everything else counts as
 * destructive, which makes clients ask before they call it. `repeatable` are
 * the changes that a second call does not repeat; `inApp` only touch what the
 * app itself saves, while the others reach a server.
 */
export function withHints(
  tools: McpToolDef[],
  { reads, adds, repeatable = [], inApp = [] }: { reads: string[]; adds: string[]; repeatable?: string[]; inApp?: string[] },
): McpToolDef[] {
  return tools.map((tool) => {
    const readOnlyHint = reads.includes(tool.name);
    // Beside these, only what differs from the hint's default in MCP.
    return {
      ...tool,
      annotations: {
        readOnlyHint,
        destructiveHint: !readOnlyHint && !adds.includes(tool.name),
        ...(!readOnlyHint && repeatable.includes(tool.name) ? { idempotentHint: true } : {}),
        ...(inApp.includes(tool.name) ? { openWorldHint: false } : {}),
      },
    };
  });
}

/**
 * Registers `tools` with the app and answers calls to them while `enabled`.
 * Everything goes through the SDK, so it is checked against the manifest
 * (`native`, `mcp_`) and audited like any other call of the plugin.
 */
export function useMcpTools(sdk: PluginSdk, tools: McpToolDef[], handlers: McpHandlers, enabled: boolean): void {
  // One listener for as long as it is enabled, answering from the last render.
  const latest = useRef(handlers);
  latest.current = handlers;

  useEffect(() => {
    if (!isTauri || !enabled) return;
    let stopped = false;
    let registered = false;
    const unlisten: (() => void)[] = [];
    const running = new Map<string, AbortController>();

    void (async () => {
      unlisten.push(await sdk.native.listen<{ id: string }>('mcp:cancel', ({ id }) => running.get(id)?.abort()));
      unlisten.push(await sdk.native.listen<{ id: string; tool: string; args: McpArgs | null }>('mcp:call', async ({ id, tool, args }) => {
        // Every bridge in the app hears every call: leave the others' alone.
        if (!Object.hasOwn(latest.current, tool)) return;
        const abort = new AbortController();
        running.set(id, abort);
        const call: McpCall = {
          signal: abort.signal,
          // An app from before progress existed does not know the command.
          progress: (progress, total, message) =>
            void sdk.native.invoke('mcp_progress', { id, progress, total: total ?? null, message: message ?? null }).catch(() => {}),
        };
        let answer: { result: unknown; error: string | null };
        try {
          answer = { result: (await latest.current[tool](args ?? {}, call)) ?? null, error: null };
        } catch (e) {
          answer = { result: null, error: e instanceof Error ? e.message : String(e) };
        }
        running.delete(id);
        // So that the next call sees what this one changed in the state.
        await rendered();
        await sdk.native.invoke('mcp_respond', { id, ...answer });
      }));
      if (stopped) {
        unlisten.forEach((stop) => stop());
        return;
      }
      // Only now, so that no tool is listed before something answers it.
      registered = true;
      await sdk.native.invoke('mcp_register_tools', { pluginId: sdk.id, tools });
    })().catch((e: unknown) => console.error(`[mcp] ${sdk.id} could not start`, e));

    return () => {
      stopped = true;
      if (registered) unlisten.forEach((stop) => stop());
      // The app counts registrations: one of these for each of those.
      if (registered) sdk.native.invoke('mcp_unregister_tools', { pluginId: sdk.id }).catch(() => {});
    };
  }, [enabled, sdk, tools]);
}

/** Lets React render: it does so in a task of its own, queued by the update,
 *  so that one is over two turns later. */
async function rendered(): Promise<void> {
  await nextTurn();
  await nextTurn();
}

/** Not `setTimeout`: timers slow down to one a second while the window is
 *  hidden. */
function nextTurn(): Promise<void> {
  return new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => {
      port1.close();
      resolve();
    };
    port2.postMessage(null);
  });
}

// ── Arguments ───────────────────────────────────────────────────────────────

export function requireString(v: unknown, name: string): string {
  if (typeof v !== 'string' || !v) throw new Error(`"${name}" is required and must be a string`);
  return v;
}

export const optionalString = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined);

/** A whole number between `min` and `max`, or `fallback` when none is given. */
export function wholeNumber(v: unknown, fallback: number, min: number, max: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.trunc(v))) : fallback;
}

/**
 * The saved connection a call is about: the one it names, else the one that is
 * connected in the app, else the only one there is.
 */
export function pickConnection<T extends { id: string; name: string }>(
  all: T[], given: unknown, connectedId: string, what: string,
): T {
  if (typeof given === 'string' && given) {
    const found = all.find((c) => c.id === given);
    if (!found) throw new Error(`No ${what} connection with id "${given}"`);
    return found;
  }
  const connected = all.find((c) => c.id === connectedId);
  if (connected) return connected;
  if (all.length === 1) return all[0];
  throw new Error(all.length === 0
    ? `There is no saved ${what} connection yet.`
    : `Say which ${what} connection with "connectionId": ${all.map((c) => `${c.id} (${c.name})`).join(', ')}`);
}

/**
 * A saved connection with a client's changes. When these send it to another
 * server, or turn encryption off, the stored `secrets` do not go along: a
 * client could otherwise have a password that it never sees delivered to an
 * address of its choice. It can give new ones in the same patch.
 */
export function patched<T extends { id: string; useTls: boolean; secretsProblem?: string }>(
  current: T, given: unknown, { address, secrets }: { address: (keyof T)[]; secrets: Partial<T> },
): { next: T; forgotten: (keyof T)[] } {
  const { id: _id, ...patch } = (given ?? {}) as Partial<T>;
  const next = { ...current, ...patch } as T;
  const moved = address.some((key) => JSON.stringify(next[key] ?? null) !== JSON.stringify(current[key] ?? null));
  if (!moved && !(current.useTls && !next.useTls)) return { next, forgotten: [] };
  // Locked away for now, and back with the new address once it can be read.
  if (current.secretsProblem) throw new Error(`The address was not changed: ${current.secretsProblem}`);
  const forgotten = (Object.keys(secrets) as (keyof T)[]).filter((key) => current[key] && !(key in patch));
  for (const key of forgotten) next[key] = secrets[key] as T[keyof T];
  return { next, forgotten };
}

// ── Results ─────────────────────────────────────────────────────────────────

/** The answer to a change. It names the connection, since the client may have
 *  left the choice to the app. */
export const doneOn = (connection: { name: string }, more: Record<string, unknown> = {}) =>
  ({ ok: true, connection: connection.name, ...more });

/** Shortens a long text and says so: a result is read by a model, whole. */
export function clip(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max)}… [${text.length - max} more characters]`;
}
