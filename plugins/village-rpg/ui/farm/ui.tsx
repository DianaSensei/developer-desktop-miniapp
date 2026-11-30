import { useState, type CSSProperties, type ReactNode } from 'react';
import { GAME_MONO } from '../fonts';
import { CONTENT } from '../sim/content';
import { itemGlyph } from './icons';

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

/** Icon for an item: the crop's colour dot for seeds and produce, else its glyph. */
export function ItemIcon({ k, size = 16 }: { k: string; size?: number }) {
  const m = /^(?:seed|crop):([^:]+)/.exec(k);
  const crop = m ? CONTENT.cropById.get(m[1]) : undefined;
  if (crop) {
    const d = Math.round(size * 0.8);
    return <span style={{ width: d, height: d, borderRadius: d / 2, background: crop.color, boxShadow: `0 0 0 2px ${crop.leaf}`, display: 'inline-block', flex: 'none' }} />;
  }
  return <span style={{ fontSize: size, lineHeight: 1 }}>{itemGlyph(k) ?? '•'}</span>;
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
}) {
  const [focused, setFocused] = useState(false);
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      onClick={onClick}
      disabled={!onClick}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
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
