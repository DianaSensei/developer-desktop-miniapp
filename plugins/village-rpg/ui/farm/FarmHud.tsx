import type { CSSProperties, ReactNode } from 'react';
import { panel } from '../ItemTooltip';
import { pad2, timeOf } from '../sim/clock';
import { CONTENT, type CropDef } from '../sim/content';
import {
  canPlantNow,
  farmLevel,
  itemValue,
  levelStartXp,
  minutesLeft,
  seedKey,
  staminaCost,
  suggestAction,
  tileAt,
  weatherToday,
  type VillageState,
} from '../sim/village';

const C = CONTENT;
const mono = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const SKY: Record<string, [string, string]> = { sun: ['☀', 'Nắng'], cloudy: ['☁', 'Nhiều mây'], rain: ['☂', 'Mưa'] };
export const STAR_COLOR = ['#d6d3cb', '#7cc4ff', '#ffd166'];

/** Clock, weather, stamina and gold, top centre. */
export function ClockBar({ v }: { v: VillageState }) {
  const t = timeOf(v.gameMs, C.rules);
  const w = weatherToday(v, C);
  const [icon, label] = SKY[w.sky];
  const max = C.rules.stamina.max;
  return (
    <div
      style={{ ...panel, position: 'absolute', left: '50%', top: 12, transform: 'translateX(-50%)', padding: '6px 12px', display: 'flex', gap: 14, alignItems: 'center', fontSize: 12, whiteSpace: 'nowrap' }}
    >
      <span>
        <b style={{ color: '#ffd166' }}>Ngày {t.day}</b> · {C.rules.time.seasonNames[t.season]} {t.dayOfSeason}/{C.rules.time.daysPerSeason}
      </span>
      <span style={{ fontFamily: mono, fontSize: 14, color: t.night > 0.5 ? '#a9b8ff' : '#fff3c4' }}>
        {pad2(t.hour)}:{pad2(t.minute)}
      </span>
      <span title={w.fogNight ? 'Đêm nay có sương mù' : undefined}>
        {icon} {label}
        {w.fogNight ? ' · sương đêm' : ''}
      </span>
      <span style={{ display: 'flex', alignItems: 'center', gap: 6 }} title="Thể lực: hồi dần theo thời gian">
        ⚡
        <span style={{ width: 70, height: 8, background: '#1a1714', border: '1px solid #000', display: 'inline-block' }}>
          <span style={{ display: 'block', height: '100%', width: `${(v.stamina / max) * 100}%`, background: '#7bd88f', transition: 'width 300ms ease-out' }} />
        </span>
        <span style={{ fontFamily: mono }}>{Math.floor(v.stamina)}</span>
      </span>
      <span style={{ color: '#ffd166', fontFamily: mono }}>● {v.gold}</span>
    </div>
  );
}

/** Seeds to pick from (Q cycles) and the harvest in store, bottom left. */
export function SeedBar({ v, selected, onSelect }: { v: VillageState; selected: string | null; onSelect(id: string): void }) {
  const level = farmLevel(v.farmXp, C);
  const into = v.farmXp - levelStartXp(level, C);
  const span = levelStartXp(level + 1, C) - levelStartXp(level, C);
  const produce = Object.entries(v.items).filter(([k, n]) => k.startsWith('crop:') && n > 0);
  return (
    <div style={{ ...panel, position: 'absolute', left: 12, bottom: 124, padding: 8, width: 236 }}>
      <div style={{ fontSize: 11, color: '#bfb6a3', marginBottom: 6, display: 'flex', justifyContent: 'space-between' }}>
        <span>Hạt giống (Q đổi)</span>
        <span title={`${into}/${span} XP`}>Trồng trọt Lv {level}</span>
      </div>
      <div style={{ display: 'grid', gap: 4 }}>
        {C.crops.map((c) => {
          const have = v.items[seedKey(c.id)] ?? 0;
          const inSeason = canPlantNow(v, c, C);
          if (!have && !inSeason) return null;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => onSelect(c.id)}
              disabled={!inSeason}
              title={inSeason ? `${c.growMinutes} phút · bán ${c.sellPrice}` : `Chỉ gieo vào mùa ${c.seasons.map((s) => C.rules.time.seasonNames[s]).join(', ')}`}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                background: selected === c.id ? '#3a3020' : '#1a1714',
                border: `1px solid ${selected === c.id ? '#ffd166' : '#3a342c'}`,
                color: inSeason ? '#e8e2d4' : '#6b6458',
                padding: '3px 8px',
                fontSize: 12,
                fontFamily: 'inherit',
                cursor: inSeason ? 'pointer' : 'default',
                textAlign: 'left',
              }}
            >
              <Dot c={c} />
              <span style={{ flex: 1 }}>{c.name}</span>
              <span style={{ fontFamily: mono, color: have ? '#e8e2d4' : '#6b6458' }}>×{have}</span>
            </button>
          );
        })}
      </div>
      {produce.length > 0 && (
        <div style={{ marginTop: 8, fontSize: 11, color: '#bfb6a3', lineHeight: 1.6 }}>
          Kho:{' '}
          {produce.map(([k, n]) => {
            const [, id, stars] = k.split(':');
            const def = C.cropById.get(id);
            return (
              <span key={k} style={{ marginRight: 8, color: '#e8e2d4' }}>
                {def?.name} <span style={{ color: STAR_COLOR[Number(stars) - 1] }}>{'★'.repeat(Number(stars))}</span>×{n}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Dot({ c }: { c: CropDef }) {
  return <span style={{ width: 10, height: 10, borderRadius: 5, background: c.color, boxShadow: `0 0 0 2px ${c.leaf}`, display: 'inline-block' }} />;
}

/** What clicking the hovered plot tile would do. */
export function hoverHint(v: VillageState, x: number, y: number, selected: string | null): string | null {
  const t = tileAt(v, x, y);
  if (!t) return null;
  const a = suggestAction(v, x, y, selected, C);
  const cost = (k: Parameters<typeof staminaCost>[0]) => `−${staminaCost(k, C)} thể lực`;
  if (a?.kind === 'till') return `Cuốc đất · ${cost('till')}`;
  if (a?.kind === 'plant') {
    const def = C.cropById.get(a.crop)!;
    const have = v.items[seedKey(def.id)] ?? 0;
    return have ? `Gieo ${def.name} · ${cost('plant')}` : `Hết hạt ${def.name} — mua ở chỗ Già Pell`;
  }
  if (a?.kind === 'harvest') return `Thu hoạch ${C.cropById.get(t.crop!.id)!.name} · ${cost('harvest')}`;
  if (a?.kind === 'water') {
    const left = Math.ceil(minutesLeft(t.crop!, false, C));
    return `Tưới nước (nhanh hơn ${Math.round(C.rules.farming.waterSpeedBonus * 100)}% hôm nay) · còn ${left} phút · ${cost('water')}`;
  }
  if (t.crop) return `${C.cropById.get(t.crop.id)!.name} · còn ${Math.ceil(minutesLeft(t.crop, t.watered, C))} phút${t.watered ? ' · đã tưới' : ''}`;
  return 'Chọn hạt giống để gieo (phím Q)';
}

export function HoverHint({ text, x, y }: { text: string; x: number; y: number }) {
  return (
    <div style={{ ...panel, position: 'absolute', left: x + 16, top: y + 14, padding: '4px 8px', fontSize: 12, pointerEvents: 'none', whiteSpace: 'nowrap', zIndex: 5 }}>
      {text}
    </div>
  );
}

/** Old Pell's stall: buy seeds in season, sell the harvest at base prices. */
export function ShopDialog({ v, onBuy, onSellAll, onClose }: { v: VillageState; onBuy(crop: string, qty: number): void; onSellAll(): void; onClose(): void }) {
  const produce = Object.entries(v.items).filter(([k, n]) => k.startsWith('crop:') && n > 0);
  const total = produce.reduce((sum, [k, n]) => sum + itemValue(k, C) * n, 0);
  const row: CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, padding: '4px 0', borderBottom: '1px solid #2a2622', fontSize: 13 };
  return (
    <div style={{ ...panel, position: 'absolute', left: '50%', top: 70, transform: 'translateX(-50%)', padding: 14, width: 360, zIndex: 6 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
        <span style={{ color: '#ffd166', fontSize: 14 }}>Quầy hạt giống của Già Pell</span>
        <span style={{ color: '#ffd166', fontFamily: mono }}>● {v.gold}</span>
      </div>
      {C.crops
        .filter((c) => canPlantNow(v, c, C))
        .map((c) => (
          <div key={c.id} style={row}>
            <Dot c={c} />
            <span style={{ flex: 1 }}>
              Hạt {c.name} <span style={{ color: '#9a917f', fontSize: 11 }}>· {c.growMinutes} phút · bán {c.sellPrice}</span>
            </span>
            <span style={{ fontFamily: mono, color: '#ffd166' }}>{c.seedPrice}</span>
            <SmallButton onClick={() => onBuy(c.id, 1)} disabled={v.gold < c.seedPrice}>
              +1
            </SmallButton>
            <SmallButton onClick={() => onBuy(c.id, 5)} disabled={v.gold < c.seedPrice * 5}>
              +5
            </SmallButton>
          </div>
        ))}
      <div style={{ ...row, borderBottom: 'none', marginTop: 6 }}>
        <span style={{ flex: 1 }}>{produce.length ? `Bán toàn bộ nông sản (${produce.reduce((a, [, n]) => a + n, 0)})` : 'Chưa có nông sản để bán'}</span>
        {produce.length > 0 && <span style={{ fontFamily: mono, color: '#ffd166' }}>+{total}</span>}
        <SmallButton onClick={onSellAll} disabled={!produce.length}>
          Bán
        </SmallButton>
      </div>
      <div style={{ fontSize: 11, color: '#9a917f', marginTop: 6 }}>Giá tạm thời cố định; chợ cung cầu sẽ thay quầy này.</div>
      <div style={{ textAlign: 'right', marginTop: 8 }}>
        <SmallButton onClick={onClose}>Đóng</SmallButton>
      </div>
    </div>
  );
}

function SmallButton({ children, onClick, disabled }: { children: ReactNode; onClick(): void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      style={{ background: '#2a2622', border: '1px solid #4a4237', color: disabled ? '#6b6458' : '#e8e2d4', padding: '2px 8px', fontSize: 12, cursor: disabled ? 'default' : 'pointer', fontFamily: 'inherit' }}
    >
      {children}
    </button>
  );
}
