import type { CSSProperties, ReactNode } from 'react';
import { GAME_MONO } from '../fonts';
import { panel } from '../ItemTooltip';
import { pad2, timeOf } from '../sim/clock';
import { CONTENT, SKILLS, type CropDef } from '../sim/content';
import type { NodeSpot } from '../sim/village';
import type { StationSpot } from '../game/world';
import {
  canPlantNow,
  countInput,
  itemName,
  nodeRegenLeftMs,
  skillLevel,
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
const mono = GAME_MONO;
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
export function SeedBar({ v, selected, onSelect, onEat }: { v: VillageState; selected: string | null; onSelect(id: string): void; onEat(key: string): void }) {
  const level = skillLevel(v.skills.farming, C);
  const into = v.skills.farming - levelStartXp(level, C);
  const span = levelStartXp(level + 1, C) - levelStartXp(level, C);
  const produce = Object.entries(v.items).filter(([k, n]) => k.startsWith('crop:') && n > 0);
  const goods = Object.entries(v.items).filter(([k, n]) => /^(res|mat|food):/.test(k) && n > 0);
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
      {goods.length > 0 && (
        <div style={{ marginTop: 6, display: 'flex', flexWrap: 'wrap', gap: 4 }}>
          {goods.map(([k, n]) => {
            const food = k.startsWith('food:');
            const g = C.goods.get(k);
            return (
              <button
                key={k}
                type="button"
                onClick={() => food && onEat(k)}
                title={food ? `Ăn: +${g?.stamina} thể lực (phím F ăn nhanh)` : undefined}
                style={{
                  background: '#1a1714',
                  border: `1px solid ${food ? '#5c7a3a' : '#3a342c'}`,
                  color: '#e8e2d4',
                  padding: '1px 6px',
                  fontSize: 11,
                  fontFamily: 'inherit',
                  cursor: food ? 'pointer' : 'default',
                }}
              >
                {itemName(k, C)} ×{n}
                {food ? ' 🍴' : ''}
              </button>
            );
          })}
        </div>
      )}
      <div style={{ marginTop: 6, fontSize: 10.5, color: '#9a917f' }}>
        {SKILLS.map((k) => `${C.skills.names[k]} ${skillLevel(v.skills[k], C)}`).join(' · ')}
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

/** What clicking the hovered tile would do: plot tile, resource node or workshop. */
export function hoverHint(v: VillageState, x: number, y: number, selected: string | null, nodes: NodeSpot[] = [], stations: StationSpot[] = []): string | null {
  const spot = nodes.find((n) => n.x === x && n.y === y);
  if (spot) {
    const n = v.nodes[spot.id];
    const def = n && C.nodeTypes[n.type];
    if (!n || !def) return null;
    const verb = n.type === 'wood' ? 'Chặt cây' : 'Đập đá';
    if (n.stock < 1) return `${def.name} đã cạn · mọc lại sau ${Math.ceil(nodeRegenLeftMs(n, C) / 60_000)} phút`;
    return `${verb} · còn ${n.stock}/${def.stock} · −${def.stamina} thể lực${n.exhausted ? ' · đang hồi chậm vì khai thác cạn' : ''}`;
  }
  const station = stations.find((st) => st.x === x && st.y === y);
  if (station) {
    const st = v.stations[station.id];
    const def = C.stations.get(station.id);
    if (!st || !def) return null;
    if (Object.keys(st.output).length) return `${def.name} · có thành phẩm, click để lấy`;
    if (st.queue.length) return `${def.name} · đang làm ${st.queue.length}/${def.queue} việc · còn ${Math.ceil(st.queue[0].leftMs / 60_000)} phút`;
    return `${def.name} · click để đặt việc`;
  }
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
/** What Old Pell buys: produce and cooked food (materials are kept for building). */
export const sellableAtPell = (key: string) => key.startsWith('crop:') || key.startsWith('food:');

export function ShopDialog({ v, onBuy, onSellAll, onClose }: { v: VillageState; onBuy(crop: string, qty: number): void; onSellAll(): void; onClose(): void }) {
  const produce = Object.entries(v.items).filter(([k, n]) => sellableAtPell(k) && n > 0);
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
        <span style={{ flex: 1 }}>{produce.length ? `Bán toàn bộ nông sản và món ăn (${produce.reduce((a, [, n]) => a + n, 0)})` : 'Chưa có nông sản để bán'}</span>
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

/** A workshop: recipes to queue, the running queue with progress, goods to collect. */
export function WorkshopDialog({
  v,
  station,
  onQueue,
  onCollect,
  onClose,
}: {
  v: VillageState;
  station: string;
  onQueue(recipe: string): void;
  onCollect(): void;
  onClose(): void;
}) {
  const def = C.stations.get(station);
  const st = v.stations[station];
  if (!def || !st) return null;
  const output = Object.entries(st.output);
  const full = st.queue.length >= def.queue;
  const row: CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, padding: '5px 0', borderBottom: '1px solid #2a2622', fontSize: 13 };
  return (
    <div style={{ ...panel, position: 'absolute', left: '50%', top: 70, transform: 'translateX(-50%)', padding: 14, width: 400, zIndex: 6 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
        <span style={{ color: '#ffd166', fontSize: 14 }}>{def.name}</span>
        <span style={{ fontSize: 11, color: '#9a917f' }}>
          {C.skills.names[def.skill]} Lv {skillLevel(v.skills[def.skill], C)} · hàng chờ {st.queue.length}/{def.queue}
        </span>
      </div>
      {st.queue.map((job, i) => {
        const rc = C.recipeById.get(job.recipe)!;
        const total = rc.minutes * 60_000;
        const pct = i === 0 ? (1 - job.leftMs / total) * 100 : 0;
        return (
          <div key={i} style={{ ...row, borderBottom: 'none', padding: '2px 0' }}>
            <span style={{ flex: 1, fontSize: 12 }}>{itemName(rc.output, C)}</span>
            <span style={{ width: 120, height: 8, background: '#1a1714', border: '1px solid #000', display: 'inline-block' }}>
              <span style={{ display: 'block', height: '100%', width: `${pct}%`, background: '#ffd166', transition: 'width 900ms linear' }} />
            </span>
            <span style={{ fontFamily: mono, fontSize: 11, color: '#9a917f', width: 54, textAlign: 'right' }}>
              {i === 0 ? `${Math.ceil(job.leftMs / 60_000)} phút` : 'chờ'}
            </span>
          </div>
        );
      })}
      {output.length > 0 && (
        <div style={{ ...row, background: 'rgba(47,158,68,0.12)', padding: '6px 8px', margin: '6px 0' }}>
          <span style={{ flex: 1 }}>Thành phẩm: {output.map(([k, n]) => `${itemName(k, C)} ×${n}`).join(', ')}</span>
          <SmallButton onClick={onCollect}>Lấy</SmallButton>
        </div>
      )}
      <div style={{ fontSize: 11, color: '#bfb6a3', margin: '8px 0 2px' }}>CÔNG THỨC</div>
      {C.recipes
        .filter((rc) => rc.station === station)
        .map((rc) => {
          const missing = Object.entries(rc.inputs).some(([k, n]) => countInput(v.items, k) < n);
          const out = C.goods.get(rc.output);
          return (
            <div key={rc.id} style={row}>
              <span style={{ flex: 1 }}>
                {out?.name}
                {rc.outputQty && rc.outputQty > 1 ? ` ×${rc.outputQty}` : ''}
                <span style={{ fontSize: 11, color: '#9a917f' }}>
                  {' · '}
                  {Object.entries(rc.inputs).map(([k, n], j) => {
                    const have = countInput(v.items, k);
                    return (
                      <span key={k} style={{ color: have >= n ? '#9fe39a' : '#ff8a7a' }}>
                        {j ? ' + ' : ''}
                        {itemName(k, C)} {have}/{n}
                      </span>
                    );
                  })}
                  {' · '}
                  {rc.minutes} phút{out?.stamina ? ` · +${out.stamina} thể lực` : ''}
                </span>
              </span>
              <SmallButton onClick={() => onQueue(rc.id)} disabled={missing || full}>
                Làm
              </SmallButton>
            </div>
          );
        })}
      <div style={{ fontSize: 11, color: '#9a917f', marginTop: 6 }}>Việc trong hàng chờ vẫn chạy khi bạn tắt game.</div>
      <div style={{ textAlign: 'right', marginTop: 8 }}>
        <SmallButton onClick={onClose}>Đóng</SmallButton>
      </div>
    </div>
  );
}
