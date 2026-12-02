import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react';
import { panel } from '../ItemTooltip';
import type { VillageState } from '../sim/village';
import { itemInfo } from './itemInfo';
import { GAME_MONO } from '../fonts';
import { CONTENT } from '../sim/content';
import { itemGlyph } from './icons';
import { RARITY_COLOR, RARITY_NAME, rarityOf } from './rarity';
import { itemIconUrl } from './itemIcons';

/**
 * Shared pieces for dialogs and panels, so every screen reads the same way:
 * a Section is one boxed part (icon + title + hint on the right), an
 * ItemSlot is one item as an icon with its count and a corner badge.
 */

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').toLowerCase();

/**
 * A list shown a page at a time (no scrolling) with a search box over the names. The page size is fixed,
 * so the dialog keeps one height whatever the list holds; the search ignores case and accents ("ca chep" finds "Cá chép").
 */
export function PagedList<T>({ items, text, render, perPage = 6, empty = 'Không có gì.' }: { items: T[]; text(item: T): string; render(item: T, index: number): ReactNode; perPage?: number; empty?: ReactNode }) {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(0);
  const needle = plain(q.trim());
  const shown = needle ? items.filter((it) => plain(text(it)).includes(needle)) : items;
  const pages = Math.max(1, Math.ceil(shown.length / perPage));
  const at = Math.min(page, pages - 1);
  const btn = (off: boolean): CSSProperties => ({ width: 26, height: 24, padding: 0, border: 'none', borderRadius: 6, background: '#2a241c', color: off ? '#4a4237' : '#e8e2d4', fontSize: 14, cursor: off ? 'default' : 'pointer', fontFamily: 'inherit' });
  return (
    <div>
      {items.length > Math.min(perPage, 4) && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, margin: '2px 0 6px' }}>
          <span aria-hidden>🔍</span>
          <input
            aria-label="Tìm theo tên"
            placeholder="Tìm theo tên…"
            value={q}
            onChange={(e) => (setQ(e.target.value), setPage(0))}
            onKeyDown={(e) => e.stopPropagation()}
            style={{ flex: 1, minWidth: 0, background: '#16130f', border: 'none', borderRadius: 6, color: '#e8e2d4', fontFamily: 'inherit', fontSize: 12, padding: '4px 8px', outline: 'none' }}
          />
          {q && (
            <button type="button" title="Xoá tìm kiếm" onClick={() => (setQ(''), setPage(0))} style={btn(false)}>
              ✕
            </button>
          )}
        </div>
      )}
      {shown.length === 0 ? <div style={{ fontSize: 12, color: '#8a8272', padding: '6px 2px' }}>{q ? 'Không thấy món nào tên như vậy.' : empty}</div> : shown.slice(at * perPage, (at + 1) * perPage).map((it, i) => <div key={at * perPage + i}>{render(it, at * perPage + i)}</div>)}
      {pages > 1 && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 6, marginTop: 6, fontFamily: GAME_MONO, fontSize: 11, color: '#bfb6a3' }}>
          <span style={{ marginRight: 'auto', color: '#8a8272' }}>{shown.length} mục</span>
          <button type="button" title="Trang trước" disabled={at === 0} onClick={() => setPage(at - 1)} style={btn(at === 0)}>
            ‹
          </button>
          {at + 1}/{pages}
          <button type="button" title="Trang sau" disabled={at >= pages - 1} onClick={() => setPage(at + 1)} style={btn(at >= pages - 1)}>
            ›
          </button>
        </div>
      )}
    </div>
  );
}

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
/** True while Shift is held: the item card then shows its long lines in full. */
function useShiftHeld(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const f = (e: KeyboardEvent) => setOn(e.shiftKey);
    window.addEventListener('keydown', f);
    window.addEventListener('keyup', f);
    return () => {
      window.removeEventListener('keydown', f);
      window.removeEventListener('keyup', f);
    };
  }, []);
  return on;
}

export function ItemCardLayer({ v }: { v: VillageState }) {
  const t = useSyncExternalStore(subscribeTip, () => tip, () => tip);
  const shift = useShiftHeld();
  const ref = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);
  // Measure the card, then place it fully on screen (above the item if it would run off the bottom).
  useLayoutEffect(() => {
    const h = ref.current?.offsetHeight ?? 0;
    if (h !== height) setHeight(h);
  });
  if (!t) return null;
  const info = itemInfo(v, t.key);
  const W = 250;
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const right = t.rect.right + 8 + W < vw;
  const left = right ? t.rect.right + 8 : Math.max(8, t.rect.left - 8 - W);
  const top = Math.max(8, Math.min(t.rect.top, vh - height - 8));
  const color = RARITY_COLOR[info.rarity];
  // Lines grouped under small headings, in a fixed order.
  const GROUP_OF: Record<string, string> = {
    'Chỉ số': 'ĐẶC TÍNH', 'Hiệu ứng': 'ĐẶC TÍNH', Ô: 'ĐẶC TÍNH', Ăn: 'ĐẶC TÍNH', 'Hồi máu': 'ĐẶC TÍNH', 'Tác dụng': 'ĐẶC TÍNH', Dùng: 'ĐẶC TÍNH', 'Cách dùng': 'ĐẶC TÍNH', 'Trạng thái': 'ĐẶC TÍNH',
    'Rơi từ': 'NGUỒN GỐC', 'Trong rương': 'NGUỒN GỐC', 'Bán ở': 'NGUỒN GỐC', 'Đổi lấy': 'NGUỒN GỐC', 'Khai thác': 'NGUỒN GỐC', 'Có từ': 'NGUỒN GỐC', Mua: 'NGUỒN GỐC', 'Câu được': 'NGUỒN GỐC', 'Làm ra từ': 'NGUỒN GỐC',
    'Nấu / làm': 'SỬ DỤNG', Xây: 'SỬ DỤNG', 'Thức ăn': 'SỬ DỤNG', 'Đổi được': 'SỬ DỤNG', 'Làm quà': 'SỬ DỤNG',
  };
  const ORDER = ['ĐẶC TÍNH', 'THÔNG TIN', 'NGUỒN GỐC', 'SỬ DỤNG'];
  const price = info.lines.find((l) => l.label === 'Giá gốc');
  const groups = ORDER.map((g) => ({ g, lines: info.lines.filter((l) => l.label !== 'Giá gốc' && (GROUP_OF[l.label] ?? 'THÔNG TIN') === g) })).filter((x) => x.lines.length);
  return (
    <div ref={ref} style={{ ...panel, position: 'fixed', left, top, width: W, padding: 0, zIndex: 50, pointerEvents: 'none', fontSize: 12, visibility: height ? 'visible' : 'hidden' }} data-hud="item-card">
      {/* Header: icon, name and kind on one row, the headline number (price, damage...) at the right. */}
      <div style={{ padding: '8px 10px', display: 'flex', gap: 9, alignItems: 'center' }}>
        <div style={{ width: 38, height: 38, flex: 'none', borderRadius: 8, background: `radial-gradient(circle at 50% 40%, ${color}44, #0e0c0a 80%)`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <ItemIcon k={t.key} size={22} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ color, fontSize: 13.5, fontWeight: 700, lineHeight: 1.2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {info.name}
            {info.stars > 0 && <span style={{ color: ['#d6d3cb', '#7cc4ff', '#ffd166'][info.stars - 1] }}> {'★'.repeat(info.stars)}</span>}
          </div>
          <div style={{ color, opacity: 0.8, fontSize: 10.5 }}>
            {RARITY_NAME[info.rarity]} · {info.kind}
          </div>
        </div>
        {info.headline && (
          <div style={{ textAlign: 'right', flex: 'none' }}>
            <div style={{ fontSize: 9.5, color: '#9a917f' }}>{info.headline.label}</div>
            <div style={{ fontSize: 20, fontWeight: 700, lineHeight: 1.05, color: '#fff' }}>{info.headline.value}</div>
          </div>
        )}
      </div>
      {groups.map(({ g, lines }) => {
        // Where it comes from and what it is for can run long: one line each until Shift is held.
        const long = g === 'NGUỒN GỐC' || g === 'SỬ DỤNG';
        return (
          <div key={g} style={{ background: '#16130f', padding: '5px 10px' }}>
            <div style={{ fontSize: 9.5, letterSpacing: 1, color: '#8a8272', marginBottom: 1, display: 'flex', justifyContent: 'space-between' }}>
              <span>{g}</span>
              {long && !shift && lines.some((l) => l.text.length > 34) && <span>Shift: xem đủ</span>}
            </div>
            {lines.map((l, i) => (
              <div key={i} style={{ display: 'grid', gridTemplateColumns: '58px minmax(0, 1fr)', gap: 6, lineHeight: 1.4 }}>
                <span style={{ color: '#8a8272' }}>{l.label}</span>
                <span style={{ color: l.ok === true ? '#9fe39a' : l.ok === false ? '#ff8a7a' : l.label === 'Hiệu ứng' ? '#b6e0f5' : '#e8e2d4', ...(long && !shift ? { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } : {}) }}>
                  {l.ok === false ? '🔒 ' : ''}
                  {l.text}
                </span>
              </div>
            ))}
          </div>
        );
      })}
      {info.memory && (
        <div style={{ padding: '6px 10px', background: '#1d1810', color: '#d8c9a0', fontStyle: 'italic', lineHeight: 1.45 }} data-item-memory>
          “{info.memory}”
        </div>
      )}
      <div style={{ padding: '4px 10px 6px', display: 'flex', justifyContent: 'space-between', fontSize: 10.5, color: '#bfb6a3' }}>
        <span>{price ? price.text.replace(' · bán ở chỗ Mira', '') : ''}</span>
        <span>
          đang có <b style={{ color: '#4fa3ff' }}>{info.have}</b>
        </span>
      </div>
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
  const rar = itemKey ? rarityOf(itemKey) : 'common';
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
        border: 'none',
        borderRadius: 7,
        background: selected || focused ? '#5a4a28' : tint ? `${tint}55` : rar !== 'common' ? `radial-gradient(circle at 50% 45%, ${RARITY_COLOR[rar]}22, #1a1714 80%)` : '#1a1714',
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
