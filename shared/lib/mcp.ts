// What every plugin's MCP bridge shares. This file is the same in all plugin
// branches; `ui/mcpBridge.ts` and `ui/mcpTools.ts` are the plugin's own.

import { useEffect, useRef } from 'react';
import type { PluginSdk } from '@/platform';
import { isTauri } from '@/lib/platform';

export interface McpToolDef {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  /** MCP's hints. `readOnlyHint` also decides what a client may still do when
   *  the user made this tool read-only in Settings → MCP. */
  annotations?: { readOnlyHint?: boolean; destructiveHint?: boolean };
}

export type McpArgs = Record<string, unknown>;
export type McpHandlers = Record<string, (args: McpArgs) => Promise<unknown>>;

/**
 * Adds the hints to a catalogue. `reads` change nothing at all; `adds` change
 * something but overwrite and delete nothing. Everything else counts as
 * destructive, which makes clients ask before they call it.
 */
export function withHints(tools: McpToolDef[], { reads, adds }: { reads: string[]; adds: string[] }): McpToolDef[] {
  return tools.map((tool) => {
    const readOnlyHint = reads.includes(tool.name);
    return { ...tool, annotations: { readOnlyHint, destructiveHint: !readOnlyHint && !adds.includes(tool.name) } };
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
    let unlisten: (() => void) | null = null;

    void (async () => {
      const stop = await sdk.native.listen<{ id: string; tool: string; args: McpArgs | null }>('mcp:call', async ({ id, tool, args }) => {
        // Every bridge in the app hears every call: leave the others' alone.
        if (!Object.hasOwn(latest.current, tool)) return;
        let answer: { result: unknown; error: string | null };
        try {
          answer = { result: (await latest.current[tool](args ?? {})) ?? null, error: null };
        } catch (e) {
          answer = { result: null, error: e instanceof Error ? e.message : String(e) };
        }
        // So that the next call sees what this one changed in the state.
        await rendered();
        await sdk.native.invoke('mcp_respond', { id, ...answer });
      });
      if (stopped) {
        stop();
        return;
      }
      unlisten = stop;
      // Only now, so that no tool is listed before something answers it.
      registered = true;
      await sdk.native.invoke('mcp_register_tools', { pluginId: sdk.id, tools });
    })().catch((e: unknown) => console.error(`[mcp] ${sdk.id} could not start`, e));

    return () => {
      stopped = true;
      unlisten?.();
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

// ── Results ─────────────────────────────────────────────────────────────────

/** Shortens a long text and says so: a result is read by a model, whole. */
export function clip(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max)}… [${text.length - max} more characters]`;
}
