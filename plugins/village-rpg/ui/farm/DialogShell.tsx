import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { panel } from '../ItemTooltip';

/**
 * Last kind of input: a dialog opened from the keyboard takes keyboard focus
 * (so arrows move between its buttons); one opened by a click leaves focus on
 * the game, so the mouse player keeps walking with WASD as before.
 */
export const inputMode: { kind: 'keyboard' | 'mouse' } = { kind: 'mouse' };

/** Tracks inputMode while the game screen is mounted. */
export function useInputModeTracking(): void {
  useEffect(() => {
    const kb = () => (inputMode.kind = 'keyboard');
    const mouse = () => (inputMode.kind = 'mouse');
    window.addEventListener('keydown', kb, true);
    window.addEventListener('pointerdown', mouse, true);
    return () => {
      window.removeEventListener('keydown', kb, true);
      window.removeEventListener('pointerdown', mouse, true);
    };
  }, []);
}

const buttonsIn = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled])')];
/** Text fields and selects handle their own keys (typing, arrows to change a value). */
export const isFormField = (t: EventTarget | null) => t instanceof HTMLInputElement || t instanceof HTMLSelectElement || t instanceof HTMLTextAreaElement;

export function focusFirst(root: HTMLElement | null): void {
  if (!root) return;
  // The primary action, if marked, else the first enabled button.
  const b = root.querySelector<HTMLElement>('button[data-primary]:not([disabled])') ?? root.querySelector<HTMLElement>('button:not([disabled])') ?? buttonsIn(root)[0];
  b?.focus({ preventScroll: true });
}

type Dir = 'up' | 'down' | 'left' | 'right' | 'next' | 'prev';

/** Moves focus to the button in that direction (by on-screen position), or linearly for next/prev. */
export function moveFocus(root: HTMLElement, dir: Dir): void {
  const items = buttonsIn(root);
  if (!items.length) return;
  const cur = document.activeElement as HTMLElement | null;
  const i = cur ? items.indexOf(cur) : -1;
  if (i < 0) return items[0].focus();
  const n = items.length;
  if (dir === 'next') return items[(i + 1) % n].focus();
  if (dir === 'prev') return items[(i - 1 + n) % n].focus();
  const r = cur!.getBoundingClientRect();
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  let best: HTMLElement | null = null;
  let bestScore = Infinity;
  for (const b of items) {
    if (b === cur) continue;
    const rb = b.getBoundingClientRect();
    const dx = rb.left + rb.width / 2 - cx;
    const dy = rb.top + rb.height / 2 - cy;
    const along = dir === 'down' ? dy : dir === 'up' ? -dy : dir === 'right' ? dx : -dx;
    const across = dir === 'up' || dir === 'down' ? Math.abs(dx) : Math.abs(dy);
    if (along < 4) continue;
    // Left/right stay on the same row.
    if ((dir === 'left' || dir === 'right') && across > r.height) continue;
    const score = along + across * 2;
    if (score < bestScore) (bestScore = score), (best = b);
  }
  if (best) best.focus();
  else if (dir === 'left' || dir === 'up') items[(i - 1 + n) % n].focus();
  else items[(i + 1) % n].focus();
}

const NAV: Record<string, Dir> = { arrowup: 'up', w: 'up', arrowdown: 'down', s: 'down', arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right' };

/**
 * Frame for every in-game dialog. Keyboard: arrows / WASD move between
 * buttons, Tab cycles (kept inside), Enter / Space / E press, Esc closes,
 * Alt + arrows move the dialog. Mouse: drag it anywhere that is not a button.
 */
export function DialogShell({
  width,
  onClose,
  children,
  center = false,
  label,
  style,
}: {
  width: number;
  onClose(): void;
  children: ReactNode;
  /** Centered over a dark backdrop (modal) instead of near the top. */
  center?: boolean;
  label?: string;
  style?: CSSProperties;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [off, setOff] = useState({ x: 0, y: 0 });
  const dragFrom = useRef<{ px: number; py: number; ox: number; oy: number } | null>(null);
  const owned = useRef(false);

  useLayoutEffect(() => {
    if (center || inputMode.kind === 'keyboard') {
      focusFirst(ref.current);
      owned.current = true;
    }
  }, [center]);
  // A pressed button can disappear or turn disabled (sold out, queue full),
  // dropping focus to the page; hand it to another button so keys keep working.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (el.contains(document.activeElement)) owned.current = true;
    const id = requestAnimationFrame(() => {
      const a = document.activeElement;
      if (owned.current && (!a || a === document.body || (a instanceof HTMLButtonElement && a.disabled))) focusFirst(el);
    });
    return () => cancelAnimationFrame(id);
  });

  const onKeyDown = (e: KeyboardEvent) => {
    const el = ref.current!;
    const k = e.key.toLowerCase();
    if (isFormField(e.target) && k !== 'escape' && k !== 'tab') {
      // Typing, arrows and Enter belong to the field; only keep them from the game.
      e.stopPropagation();
      return;
    }
    if (e.altKey && k.startsWith('arrow')) {
      const d = 24;
      setOff((o) => ({ x: o.x + (k === 'arrowleft' ? -d : k === 'arrowright' ? d : 0), y: o.y + (k === 'arrowup' ? -d : k === 'arrowdown' ? d : 0) }));
    } else if (NAV[k] && !e.ctrlKey && !e.metaKey && !e.altKey) {
      moveFocus(el, NAV[k]);
    } else if (k === 'tab') {
      moveFocus(el, e.shiftKey ? 'prev' : 'next');
    } else if (k === 'e') {
      if (document.activeElement instanceof HTMLButtonElement && el.contains(document.activeElement)) document.activeElement.click();
    } else if (k === 'escape') {
      onClose();
    } else if (k === 'enter' || k === ' ') {
      // Native button activation; just keep it from reaching the game.
      e.stopPropagation();
      return;
    } else {
      return; // game keys (Q, F, J, H…) still work with a dialog open
    }
    owned.current = true;
    e.preventDefault();
    e.stopPropagation();
  };

  const onPointerDown = (e: PointerEvent) => {
    // Buttons and draggable things (skills, items) keep their own mouse: capturing the pointer here would cancel their drag.
    if (e.button !== 0 || (e.target as HTMLElement).closest('button, [draggable="true"], input, select, textarea')) return;
    dragFrom.current = { px: e.clientX, py: e.clientY, ox: off.x, oy: off.y };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: PointerEvent) => {
    const d = dragFrom.current;
    if (d) setOff({ x: d.ox + e.clientX - d.px, y: d.oy + e.clientY - d.py });
  };
  const onPointerUp = () => (dragFrom.current = null);

  const box = (
    <div
      ref={ref}
      role="dialog"
      aria-label={label}
      data-dialog=""
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      style={{
        ...panel,
        position: center ? 'relative' : 'absolute',
        left: center ? undefined : '50%',
        top: center ? undefined : 70,
        transform: center ? `translate(${off.x}px, ${off.y}px)` : `translate(calc(-50% + ${off.x}px), ${off.y}px)`,
        padding: 14,
        width,
        maxWidth: 'calc(100% - 32px)',
        maxHeight: center ? 'calc(100% - 48px)' : 'calc(100% - 84px)',
        overflowY: 'auto',
        zIndex: 6,
        cursor: dragFrom.current ? 'grabbing' : 'grab',
        ...style,
      }}
    >
      {children}
    </div>
  );
  if (!center) return box;
  return (
    <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 20 }}>{box}</div>
  );
}
