import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react';
import { panel } from '../ItemTooltip';
import type { VillageState } from '../sim/village';
import { itemInfo } from './itemInfo';
import { GAME_MONO } from '../fonts';
import { CONTENT } from '../sim/content';
import { itemGlyph } from './icons';
import { itemIconUrl } from './itemIcons';

/**
 * Shared pieces for dialogs and panels, so every screen reads the same way:
 * a Section is one boxed part (icon + title + hint on the right), an
 * ItemSlot is one item as an icon with its count and a corner badge.
 */

export function Section({ icon, title, right, children, dim }: { icon: string; title: string; right?: ReactNode; children: ReactNode; dim?: boolean }) {
  return (
    <div style={{ border: '1px solid #3a342c', background: 'rgba(255,255,255,0.025)', borderRadius: 4, padding: '6px 8px', marginTop: 8, opacity: dim ? 0.6 : 1 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 5, fontSize: 12 }}>
        <span style={{ fontSize: 14 }}>{icon}</span>
        <span style={{ color: '#e9c46a', fontWeight: 600 }}>{title}</span>
        {right && <span style={{ marginLeft: 'auto', fontSize: 10.5, color: '#8a8272', display: 'flex', gap: 4, alignItems: 'center' }}>{right}</span>}
      </div>
      {children}
    </div>
  );
}

// ── Item card on hover / focus ─────────────────────────────────────────────
// One card for the whole screen, drawn by <ItemCardLayer> at the game root,
// so a scrolling panel or a moved dialog never clips or shifts it.
type Tip = { key: string; rect: { left: number; right: number; top: number; bottom: number } } | null;
let tip: Tip = null;
const tipListeners = new Set<() => void>();
const setTip = (t: Tip) => {
  tip = t;
  for (const l of tipListeners) l();
};
const subscribeTip = (l: () => void) => (tipListeners.add(l), () => tipListeners.delete(l));
/** Hides the card when the element showing it goes away (sold out, dialog closed). */
function useTipCleanup(key: string | undefined) {
  useEffect(() => () => {
    if (key && tip?.key === key) setTip(null);
  }, [key]);
}

/** Handlers that show the card for `key` next to the element. */
export function itemTipHandlers(key: string | undefined) {
  if (!key) return {};
  const show = (e: { currentTarget: Element }) => {
    const r = e.currentTarget.getBoundingClientRect();
    setTip({ key, rect: { left: r.left, right: r.right, top: r.top, bottom: r.bottom } });
  };
  const hide = () => setTip(null);
  return { onMouseEnter: show, onMouseLeave: hide, onFocus: show, onBlur: hide };
}

/** Renders the hovered item's card. Mount once, at the game root. */
export function ItemCardLayer({ v }: { v: VillageState }) {
  const t = useSyncExternalStore(subscribeTip, () => tip, () => tip);
  const ref = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);
  // Measure the card, then place it fully on screen (above the item if it would run off the bottom).
  useLayoutEffect(() => {
    const h = ref.current?.offsetHeight ?? 0;
    if (h !== height) setHeight(h);
  });
  if (!t) return null;
  const info = itemInfo(v, t.key);
  const W = 280;
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const right = t.rect.right + 8 + W < vw;
  const left = right ? t.rect.right + 8 : Math.max(8, t.rect.left - 8 - W);
  const top = Math.max(8, Math.min(t.rect.top, vh - height - 8));
  return (
    <div ref={ref} style={{ ...panel, position: 'fixed', left, top, width: W, padding: '8px 10px', zIndex: 50, pointerEvents: 'none', fontSize: 12, visibility: height ? 'visible' : 'hidden' }} data-hud="item-card">
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <ItemIcon k={t.key} size={22} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ color: '#fff3c4', fontWeight: 600, fontSize: 13 }}>
            {info.name}
            {info.stars > 0 && <span style={{ color: ['#d6d3cb', '#7cc4ff', '#ffd166'][info.stars - 1] }}> {'★'.repeat(info.stars)}</span>}
          </div>
          <div style={{ color: '#9a917f', fontSize: 11 }}>
            {info.kind} · đang có {info.have}
          </div>
        </div>
      </div>
      {info.lines.length > 0 && <div style={{ borderTop: '1px solid #3a342c', margin: '6px 0 4px' }} />}
      {info.lines.map((l, i) => (
        <div key={i} style={{ display: 'flex', gap: 6, lineHeight: 1.45, marginTop: 2 }}>
          <span style={{ width: 70, flex: 'none', color: '#8a8272' }}>{l.label}</span>
          <span style={{ color: l.ok === true ? '#9fe39a' : l.ok === false ? '#ff8a7a' : '#e8e2d4' }}>
            {l.ok === true ? '✓ ' : l.ok === false ? '🔒 ' : ''}
            {l.text}
          </span>
        </div>
      ))}
    </div>
  );
}

/** Icon for an item: the crop's colour dot for seeds and produce, else its glyph. `tip`: show its card on hover. */
export function ItemIcon({ k, size = 16, tip: withTip = false }: { k: string; size?: number; tip?: boolean }) {
  const m = /^(?:seed|crop):([^:]+)/.exec(k);
  const crop = m ? CONTENT.cropById.get(m[1]) : undefined;
  const handlers = withTip ? itemTipHandlers(k) : {};
  useTipCleanup(withTip ? k : undefined);
  if (crop) {
    const d = Math.round(size * 0.8);
    return <span {...handlers} style={{ width: d, height: d, borderRadius: d / 2, background: crop.color, boxShadow: `0 0 0 2px ${crop.leaf}`, display: 'inline-block', flex: 'none', cursor: withTip ? 'help' : undefined }} />;
  }
  const url = itemIconUrl(k);
  if (url) {
    const d = Math.round(size * 1.25);
    return <img {...handlers} src={url} alt="" draggable={false} width={d} height={d} style={{ width: d, height: d, imageRendering: 'auto', flex: 'none', verticalAlign: 'middle', cursor: withTip ? 'help' : undefined }} />;
  }
  return (
    <span {...handlers} style={{ fontSize: size, lineHeight: 1, cursor: withTip ? 'help' : undefined }}>
      {itemGlyph(k) ?? '•'}
    </span>
  );
}

export const SLOT_GRID: CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 4 };

export function ItemSlot({
  children,
  title,
  count,
  corner,
  cornerColor,
  selected,
  dim,
  tint,
  onClick,
  height = 42,
  itemKey,
}: {
  children: ReactNode;
  title: string;
  count?: number;
  corner?: string;
  cornerColor?: string;
  selected?: boolean;
  dim?: boolean;
  /** Border colour hinting at what a click does (green = eat, pink = loved gift…). */
  tint?: string;
  onClick?(): void;
  height?: number;
  /** Item shown in the hover / focus card (replaces the plain title). */
  itemKey?: string;
}) {
  const [focused, setFocused] = useState(false);
  const tipH = itemTipHandlers(itemKey);
  useTipCleanup(itemKey);
  return (
    // Never `disabled`: a disabled button gets no hover or focus, and the card
    // (with the reason it cannot be used) must still show.
    <button
      type="button"
      title={itemKey ? undefined : title}
      aria-label={title}
      aria-disabled={!onClick}
      onClick={onClick}
      onMouseEnter={tipH.onMouseEnter}
      onMouseLeave={tipH.onMouseLeave}
      onFocus={(e) => {
        setFocused(true);
        tipH.onFocus?.(e);
      }}
      onBlur={() => {
        setFocused(false);
        tipH.onBlur?.();
      }}
      style={{
        position: 'relative',
        height,
        background: selected ? '#3a3020' : '#1a1714',
        border: `1px solid ${selected || focused ? '#ffd166' : (tint ?? '#3a342c')}`,
        boxShadow: selected ? '0 0 0 1px #ffd166' : undefined,
        outline: 'none',
        opacity: dim ? 0.45 : 1,
        cursor: onClick ? 'pointer' : 'default',
        padding: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: '#e8e2d4',
        fontFamily: 'inherit',
      }}
    >
      {children}
      {corner && <span style={{ position: 'absolute', left: 3, top: 1, fontSize: 9, fontFamily: GAME_MONO, color: cornerColor ?? '#9a917f', letterSpacing: -1 }}>{corner}</span>}
      {count !== undefined && (
        <span style={{ position: 'absolute', right: 3, bottom: 1, fontSize: 10, fontFamily: GAME_MONO, color: count ? '#e8e2d4' : '#6b6458' }}>{count}</span>
      )}
    </button>
  );
}

/** A small rounded tag: status next to a row ("còn 2 lượt", "🔒 4 tim"). */
export function Chip({ children, color = '#9a917f' }: { children: ReactNode; color?: string }) {
  return (
    <span style={{ fontSize: 10.5, color, border: `1px solid ${color}55`, borderRadius: 8, padding: '0 6px', whiteSpace: 'nowrap' }}>{children}</span>
  );
}

/** Window width, so the HUD can switch to a compact layout on narrow windows. */
export function useViewportWidth(): number {
  const [w, setW] = useState(() => (typeof window !== 'undefined' ? window.innerWidth : 1280));
  useEffect(() => {
    const on = () => setW(window.innerWidth);
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return w;
}
