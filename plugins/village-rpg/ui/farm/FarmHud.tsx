import { maxHp } from '../sim/combat';
import { portraitUrl } from './portrait';
import { useState, type CSSProperties, type ReactNode } from 'react';
import { GAME_MONO } from '../fonts';
import { CLIMATE, exposure } from '../sim/climate';
import { hazardToday, hazardTomorrow } from '../sim/hazards';
import { panel } from '../ItemTooltip';
import { DialogShell } from './DialogShell';
import { pad2, timeOf } from '../sim/clock';
import { CONTENT, SKILLS, type CropDef } from '../sim/content';
import type { NodeSpot } from '../sim/village';
import type { StationSpot } from '../game/world';
import {
  canPlantNow,
  characterLevel,
  nodeAt,
  countInput,
  stationSlots,
  stationQueueCap,
  landPrice,
  plotAt,
  priceFactor,
  rentOf,
  rentOwed,
  sellQuote,
  itemName,
  itemValue,
  nodeRegenLeftMs,
  skillLevel,
  levelStartXp,
  minutesLeft,
  seedKey,
  staminaCost,
  suggestAction,
  tileAt,
  weatherToday,
  rainAreasToday,
  FERTILIZE,
  type VillageState,
} from '../sim/village';
import { toolStamina } from '../sim/shops';
import { ItemIcon, ItemSlot, Section, SLOT_GRID } from './ui';

const C = CONTENT;
const mono = GAME_MONO;
const SKY: Record<string, [string, string]> = { sun: ['☀', 'Nắng'], cloudy: ['☁', 'Nhiều mây'], rain: ['☂', 'Mưa'] };
export const STAR_COLOR = ['#d6d3cb', '#7cc4ff', '#ffd166'];

/** Day, clock and weather, top centre. Health, stamina and gold are in the vitals panel (top left). */
/** `tuned`: test speed-up label, shown while any tuning is on. */
export function ClockBar({ v, tuned, compact }: { v: VillageState; tuned?: string; compact?: boolean }) {
  const t = timeOf(v.gameMs, C.rules);
  const w = weatherToday(v, C);
  const rainElsewhere = w.sky === 'rain' && !rainAreasToday(v, C).has('village');
  const [icon, label] = rainElsewhere ? ['⛅', 'Mưa ở vùng khác'] : SKY[w.sky];
  const ex = exposure(v, C);
  const hzToday = hazardToday(v, C);
  const hzNext = hazardTomorrow(v, C);
  const tempColor = ex.deficit > 0 ? '#7cc4ff' : ex.excess > 0 ? '#ff8a6a' : '#9fe39a';
  const tempTip = `Nhiệt độ ${ex.temp.toFixed(1)}°C ở ${C.world.regions.find((r) => r.id === ex.area)?.name ?? 'làng'} · chống lạnh +${ex.warm}° · chống nóng +${ex.cool}° · thoải mái ${CLIMATE.comfort[0]}–${CLIMATE.comfort[1]}°${ex.deficit > 0 ? ` · THIẾU ẤM ${ex.deficit.toFixed(0)}° (hao thể lực)` : ex.excess > 0 ? ` · QUÁ NÓNG ${ex.excess.toFixed(0)}° (hao thể lực)` : ''}`;
  return (
    <div
      style={{ ...panel, position: 'absolute', left: '50%', top: 12, transform: 'translateX(-50%)', padding: '6px 12px', display: 'flex', gap: compact ? 9 : 14, alignItems: 'center', fontSize: 12, whiteSpace: 'nowrap' }}
    >
      <span>
        <b style={{ color: '#ffd166' }}>Ngày {t.day}</b> · {C.rules.time.seasonNames[t.season]} {t.dayOfSeason}/{C.rules.time.daysPerSeason}
      </span>
      <span style={{ fontFamily: mono, fontSize: 14, color: t.night > 0.5 ? '#a9b8ff' : '#fff3c4' }}>
        {pad2(t.hour)}:{pad2(t.minute)}
      </span>
      <span title={`${label}${w.fogNight ? ' · sương đêm' : ''}`}>
        {icon}
        {!compact && ` ${label}${w.fogNight ? ' · sương đêm' : ''}`}
      </span>
      <span title={tempTip} style={{ color: tempColor, fontFamily: mono }}>
        🌡 {Math.round(ex.temp)}°{ex.deficit > 0 ? ' ❄' : ex.excess > 0 ? ' 🔥' : ''}
      </span>
      {(hzToday || hzNext) && (
        <span title={hzToday ? `${hzToday.name}: ${hzToday.text}` : `Dự báo ngày mai: ${hzNext!.name}. ${hzNext!.text}`} style={{ color: hzToday ? '#ff8a6a' : '#ffd166', border: `1px solid ${hzToday ? '#ff8a6a' : '#ffd166'}`, padding: '0 5px', fontSize: 11 }}>
          {hzToday ? `${hzToday.icon} ${hzToday.name} hôm nay` : `⚠ Mai: ${hzNext!.icon} ${hzNext!.name}`}
        </span>
      )}
      {tuned && (
        <span style={{ color: '#7cc4ff', fontFamily: mono, border: '1px solid #7cc4ff', padding: '0 4px' }} title="Đang bật chế độ thử nghiệm (P)">
          » {tuned}
        </span>
      )}
    </div>
  );
}

/** One chunky bar with its numbers inside: dark frame, a lit top edge and segment ticks. */
function VitalBar({ icon, value, max, color, warn, title }: { icon: string; value: number; max: number; color: string; warn?: string; title: string }) {
  const frac = Math.max(0, Math.min(1, value / max));
  const fill = frac < 0.3 && warn ? warn : color;
  return (
    <div title={title} style={{ display: 'grid', gridTemplateColumns: '14px 1fr', gap: 5, alignItems: 'center' }}>
      <span style={{ fontSize: 11, textAlign: 'center' }}>{icon}</span>
      <span style={{ position: 'relative', height: 15, background: '#0d0b09', border: '2px solid #050403', boxShadow: '0 0 0 1px #5a4a2e', display: 'block' }}>
        <span style={{ display: 'block', height: '100%', width: `${frac * 100}%`, background: `linear-gradient(180deg, ${fill} 0%, ${fill} 45%, rgba(0,0,0,0.28) 46%, rgba(0,0,0,0.28) 100%), ${fill}`, transition: 'width 250ms ease-out' }} />
        <span style={{ position: 'absolute', inset: 0, background: 'repeating-linear-gradient(90deg, transparent 0 13px, rgba(0,0,0,0.3) 13px 14px)' }} />
        <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: mono, fontSize: 10, fontWeight: 700, color: '#fff', textShadow: '0 1px 0 #000, 1px 0 0 #000, -1px 0 0 #000, 0 -1px 0 #000' }}>
          {Math.floor(value)}/{max}
        </span>
      </span>
    </div>
  );
}

/** Portrait, name, level, health, stamina and gold in one compact block, top left. */
export function VitalsPanel({ v, name, compact }: { v: VillageState; name: string; compact?: boolean }) {
  const hpMax = maxHp(v, C);
  const face = portraitUrl();
  return (
    <div style={{ ...panel, position: 'absolute', left: 70, top: 12, padding: '7px 10px 7px 8px', width: compact ? 224 : 262, pointerEvents: 'none', display: 'grid', gridTemplateColumns: '56px 1fr', gap: 9, alignItems: 'center' }} data-hud="vitals">
      <div style={{ width: 56, height: 56, border: '2px solid #080504', boxShadow: '0 0 0 1px #c9a227', background: '#27323f', overflow: 'hidden' }}>
        {face && <img src={face} alt="" draggable={false} style={{ width: 52, height: 52, imageRendering: 'pixelated', display: 'block' }} />}
      </div>
      <div style={{ display: 'grid', gap: 4, minWidth: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontSize: 12, whiteSpace: 'nowrap', gap: 6 }}>
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', textTransform: 'uppercase', letterSpacing: 0.5 }}>
            <b style={{ color: '#ffd166' }}>{name}</b> <span style={{ color: '#bfb6a3', fontSize: 11 }}>Cấp {characterLevel(v, C)}</span>
          </span>
          <span style={{ color: '#ffd166', fontFamily: mono }}>● {v.gold}</span>
        </div>
        <VitalBar icon="❤️" value={v.combat.hp} max={hpMax} color="#d9453f" warn="#ff3b3b" title="Máu: hồi dần; R uống thuốc" />
        <VitalBar icon="⚡" value={v.stamina} max={C.rules.stamina.max} color="#3fae5f" title="Thể lực: hồi dần; ăn để hồi nhanh (F)" />
      </div>
    </div>
  );
}

/**
 * The bag (B or the 🎒 button, bottom left): what can be planted — seed
 * slots with their number key, fertilizer — and every item held, as a grid
 * of icons with counts. Food slots eat on click. Closed, the button still
 * shows the selected seed.
 */
export function SeedBar({
  v,
  selected,
  onSelect,
  onEat,
  onEquip,
  open,
  onToggle,
}: {
  v: VillageState;
  selected: string | null;
  onSelect(id: string): void;
  onEat(key: string): void;
  onEquip(key: string): void;
  open: boolean;
  onToggle(): void;
}) {
  const inSeason = C.crops.filter((c) => canPlantNow(v, c, C));
  const fertKey = C.shopRules.fertilizer.item;
  const plantables: { id: string; key: string; count: number; title: string; color?: CropDef }[] = [
    ...C.crops
      .filter((c) => (v.items[seedKey(c.id)] ?? 0) > 0 || canPlantNow(v, c, C))
      .map((c) => ({
        id: c.id,
        key: seedKey(c.id),
        count: v.items[seedKey(c.id)] ?? 0,
        title: canPlantNow(v, c, C) ? `Hạt ${c.name} · ${c.growMinutes} phút · bán ${c.sellPrice}` : `Hạt ${c.name} · chỉ gieo vào mùa ${c.seasons.map((x) => C.rules.time.seasonNames[x]).join(', ')}`,
        color: c,
      })),
    ...((v.items[fertKey] ?? 0) > 0 ? [{ id: FERTILIZE, key: fertKey, count: v.items[fertKey], title: C.shopRules.fertilizer.text }] : []),
  ];
  const hotkey = (id: string) => {
    const i = id === FERTILIZE ? inSeason.length : inSeason.findIndex((c) => c.id === id);
    return i >= 0 && i < 9 ? String(i + 1) : '';
  };
  const goods = Object.entries(v.items)
    .filter(([k, n]) => n > 0 && !k.startsWith('seed:') && k !== fertKey)
    .sort(([a], [b]) => a.localeCompare(b));
  const sel = plantables.find((p) => p.id === selected);
  const offSeason = C.crops.filter((c) => (v.items[seedKey(c.id)] ?? 0) > 0 && !canPlantNow(v, c, C));
  const [tab, setTab] = useState<string>('all');
  /** One item of the bag: eats food, equips gear (one click), shows its card on hover. */
  const slot = (k: string, n: number) => {
    const g = C.goods.get(k);
    const food = g?.stamina;
    const stars = k.startsWith('crop:') ? Number(k.split(':')[2]) : 0;
    return (
      <ItemSlot
        height={36}
        key={k}
        itemKey={k}
        title={`${itemName(k, C)}${stars ? ` ${'★'.repeat(stars)}` : ''}${food ? ` · bấm để ăn: +${food} thể lực${g?.hp ? ` +${g.hp} máu` : ''}` : ''}${g?.gear ? ' · bấm để mặc / cầm' : ''}${sellable(k) ? ` · bán ~${itemValue(k, C)}` : ''}${C.shopRules.tools[k] ? ` · ${C.shopRules.tools[k].text}` : ''}`}
        count={n}
        corner={stars ? '★'.repeat(stars) : ''}
        cornerColor={stars ? STAR_COLOR[stars - 1] : undefined}
        tint={food ? '#5c7a3a' : g?.gear ? '#6a5a8a' : undefined}
        onClick={food ? () => onEat(k) : g?.gear ? () => onEquip(k) : undefined}
      >
        <ItemIcon k={k} size={18} />
      </ItemSlot>
    );
  };

  return (
    <>
      <button
        type="button"
        onClick={onToggle}
        title={open ? 'Đóng túi đồ (B)' : 'Mở túi đồ (B)'}
        aria-pressed={open}
        style={{
          ...panel,
          position: 'absolute',
          left: 12,
          top: 12,
          width: 46,
          height: 46,
          fontSize: 22,
          cursor: 'pointer',
          padding: 0,
          boxShadow: open ? 'inset 0 0 0 1px #ffd166, 0 0 0 1px #000' : 'inset 0 0 0 1px #6b5a36, 0 0 0 1px #000',
          zIndex: 4,
        }}
      >
        🎒
        <span style={{ position: 'absolute', right: -4, bottom: -4 }}>
          <KeyCap>B</KeyCap>
        </span>
      </button>
      {!open && sel && (
        <div style={{ ...panel, position: 'absolute', left: 340, bottom: 20, padding: '3px 8px', fontSize: 12, display: 'flex', gap: 6, alignItems: 'center', pointerEvents: 'none' }}>
          {sel.color ? <Dot c={sel.color} /> : '🌿'} {sel.color ? sel.color.name : 'Phân bón'} <span style={{ fontFamily: mono, color: '#bfb6a3' }}>×{sel.count}</span>
        </div>
      )}
      {open && (
        <div style={{ ...panel, position: 'absolute', left: 70, bottom: 12, padding: '4px 8px 8px', width: 296, zIndex: 4, maxHeight: 'min(440px, calc(100% - 190px))', overflowY: 'auto' }} data-hud="bag">
          <div role="tablist" style={{ display: 'flex', gap: 2, borderBottom: '1px solid #3a342c', marginBottom: 6, position: 'sticky', top: -4, background: '#14110e', paddingTop: 2, zIndex: 1 }}>
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                title={t.title}
                onClick={() => setTab(t.id)}
                style={{ background: tab === t.id ? '#2a2418' : 'transparent', border: 'none', borderBottom: `2px solid ${tab === t.id ? '#ffd166' : 'transparent'}`, color: tab === t.id ? '#ffd166' : '#bfb6a3', padding: '3px 7px', fontSize: 13, cursor: 'pointer', fontFamily: 'inherit' }}
              >
                {t.icon}
              </button>
            ))}
            <span style={{ marginLeft: 'auto', fontSize: 10.5, color: '#8a8272', alignSelf: 'center', whiteSpace: 'nowrap' }}>
              {TABS.find((t) => t.id === tab)?.title}
            </span>
          </div>
          {(tab === 'all' || tab === 'seed') && (
            <>
              <div style={BAG_GRID}>
                {plantables.map((p) => {
                  const usable = p.id === FERTILIZE || inSeason.some((c) => c.id === p.id);
                  return (
                    <ItemSlot
                      height={36}
                      key={p.id}
                      itemKey={p.key}
                      title={p.title}
                      selected={selected === p.id}
                      dim={!usable}
                      corner={usable ? hotkey(p.id) : '🔒'}
                      count={p.count}
                      onClick={usable ? () => onSelect(p.id) : undefined}
                    >
                      <ItemIcon k={p.key} size={18} />
                    </ItemSlot>
                  );
                })}
                {tab === 'all' && goods.map(([k, n]) => slot(k, n))}
              </div>
              {tab === 'seed' && (
                <div style={{ fontSize: 10.5, color: '#8a8272', marginTop: 4 }}>
                  <KeyCap>1–9</KeyCap> chọn · <KeyCap>Q</KeyCap> đổi
                  {offSeason.length > 0 && ` · 🔒 trái mùa: ${offSeason.map((c) => c.name).join(', ')}`}
                </div>
              )}
              {tab === 'all' && plantables.length + goods.length === 0 && <div style={{ fontSize: 11, color: '#8a8272' }}>Chưa có gì. Thu hoạch, chặt cây, đập đá, câu cá để có đồ.</div>}
            </>
          )}
          {GROUPS.filter((g) => tab === g.id).map((g) => {
            const items = goods.filter(([k]) => g.match(k));
            return items.length ? <div key={g.id} style={BAG_GRID}>{items.map(([k, n]) => slot(k, n))}</div> : <div key={g.id} style={{ fontSize: 11, color: '#8a8272' }}>Chưa có món nào.</div>;
          })}
        </div>
      )}
    </>
  );
}

/** Bag groups, in order; the first whose `match` fits an item takes it. */
const GROUPS: { id: string; icon: string; title: string; match(k: string): boolean }[] = [
  { id: 'prod', icon: '🧺', title: 'Sản vật: nông sản, cá, trứng sữa', match: (k) => k.startsWith('crop:') || k.startsWith('fish:') || k.startsWith('animal:') },
  { id: 'food', icon: '🍲', title: 'Món ăn: bấm để ăn (F)', match: (k) => k.startsWith('food:') },
  { id: 'mat', icon: '🪵', title: 'Vật liệu & dụng cụ', match: (k) => k.startsWith('res:') || k.startsWith('mat:') || k.startsWith('farm:') || k.startsWith('tool:') },
  { id: 'gear', icon: '⚔️', title: 'Trang bị: bấm để mặc / cầm', match: (k) => k.startsWith('gear:') },
];
const TABS = [{ id: 'all', icon: '🎒', title: 'Tất cả' }, { id: 'seed', icon: '🌱', title: 'Hạt giống & phân bón' }, ...GROUPS.map((g) => ({ id: g.id, icon: g.icon, title: g.title }))];
const BAG_GRID: CSSProperties = { ...SLOT_GRID, gridTemplateColumns: 'repeat(6, 1fr)', gap: 3 };

function Dot({ c, size = 10 }: { c: CropDef; size?: number }) {
  return <span style={{ width: size, height: size, borderRadius: size / 2, background: c.color, boxShadow: `0 0 0 2px ${c.leaf}`, display: 'inline-block' }} />;
}

/** What acting on a tile would do: `act` is done by E / click, `info` is detail. */
export interface Hint {
  act?: string;
  info?: string;
}

/** What E / a click on this tile would do: plot tile, resource node or workshop. */
export function hoverHint(v: VillageState, x: number, y: number, selected: string | null, nodes: NodeSpot[] = [], stations: StationSpot[] = []): Hint | null {
  const spot = nodes.find((n) => n.x === x && n.y === y);
  if (spot) {
    const n = nodeAt(v.nodes, spot.id, C);
    const def = n && C.nodeTypes[n.type];
    if (!n || !def) return null;
    if (n.stock < 1) return { info: `${def.name} đã cạn · mọc lại sau ${Math.ceil(nodeRegenLeftMs(n, C) / 60_000)} phút` };
    return {
      act: n.type === 'wood' ? 'Chặt cây' : 'Đập đá',
      info: `còn ${n.stock}/${def.stock} · −${toolStamina(v, `gather:${n.type}`, def.stamina, C)} thể lực${n.exhausted ? ' · đang hồi chậm vì khai thác cạn' : ''}`,
    };
  }
  const station = stations.find((st) => st.x === x && st.y === y);
  if (station) {
    const st = v.stations[station.id];
    const def = C.stations.get(station.id);
    if (!st || !def) return null;
    if (Object.keys(st.output).length) return { act: `Lấy thành phẩm · ${def.name}` };
    if (st.queue.length) return { act: `Mở ${def.name}`, info: `đang làm ${st.queue.length}/${def.queue} việc · còn ${Math.ceil(st.queue[0].leftMs / 60_000)} phút` };
    return { act: `Mở ${def.name}`, info: 'đặt việc nấu / làm đồ' };
  }
  const plot = plotAt(v, x, y);
  if (plot?.tenure === 'none') return { act: 'Xem mảnh đất', info: `trống ${plot.w}×${plot.h} · thuê ${rentOf(plot, C)}/mùa · mua ${landPrice(v, C)}` };
  const t = tileAt(v, x, y);
  if (!t) return null;
  const a = suggestAction(v, x, y, selected, C);
  if (plot?.locked && a?.kind !== 'harvest') return { act: 'Trả nợ tiền thuê', info: `đất bị khoá: nợ ${rentOwed(v, plot, C)} vàng` };
  const cost = (k: Parameters<typeof staminaCost>[0]) => `−${staminaCost(k, C, v)} thể lực`;
  const fert = t.fert ? ' · đã bón phân' : '';
  const left = (watered: boolean) => Math.ceil(minutesLeft(t.crop!, watered, C) / (t.fert ? 1 + C.shopRules.fertilizer.speedBonus : 1));
  if (a?.kind === 'till') return { act: 'Cuốc đất', info: cost('till') };
  if (a?.kind === 'fertilize') return { act: 'Bón phân', info: `cây lớn nhanh ${Math.round(C.shopRules.fertilizer.speedBonus * 100)}%, dễ ra sao · ${cost('fertilize')}` };
  if (a?.kind === 'plant') {
    const def = C.cropById.get(a.crop)!;
    const have = v.items[seedKey(def.id)] ?? 0;
    return have ? { act: `Gieo ${def.name}`, info: `${def.growMinutes} phút · ${cost('plant')}${fert}` } : { info: `Hết hạt ${def.name} — mua ở chỗ Già Pell, hoặc chọn hạt khác (1–9)` };
  }
  if (a?.kind === 'harvest') return { act: `Thu hoạch ${C.cropById.get(t.crop!.id)!.name}`, info: cost('harvest') };
  if (a?.kind === 'water') return { act: 'Tưới nước', info: `nhanh hơn ${Math.round(C.rules.farming.waterSpeedBonus * 100)}% hôm nay · còn ${left(false)} phút · ${cost('water')}` };
  if (t.crop) return { info: `${C.cropById.get(t.crop.id)!.name} · còn ${left(t.watered)} phút${t.watered ? ' · đã tưới' : ''}${fert}` };
  if (selected === FERTILIZE && t.fert) return { info: 'Đã bón phân · chọn hạt để gieo (phím 1–9)' };
  return { info: 'Đất đã cuốc · chọn hạt giống để gieo (phím 1–9 hoặc Q)' };
}

/**
 * The prompt next to the target: a key badge for what E (keyboard) or a click
 * (mouse) will do, then the detail. Info-only hints have no badge.
 */
export function HoverHint({ hint, x, y, keyboard }: { hint: Hint; x: number; y: number; keyboard: boolean }) {
  return (
    <div
      style={{
        ...panel,
        position: 'absolute',
        left: keyboard ? x : x + 16,
        top: keyboard ? y : y + 14,
        transform: keyboard ? 'translate(-50%, -100%)' : undefined,
        padding: '4px 8px',
        fontSize: 12,
        pointerEvents: 'none',
        whiteSpace: 'nowrap',
        zIndex: 5,
        display: 'flex',
        gap: 6,
        alignItems: 'center',
      }}
    >
      {hint.act && <KeyCap>{keyboard ? 'E' : 'Click'}</KeyCap>}
      {hint.act && <b style={{ color: '#fff3c4', fontWeight: 600 }}>{hint.act}</b>}
      {hint.info && <span style={{ color: hint.act ? '#bfb6a3' : '#e8e2d4' }}>{hint.info}</span>}
    </div>
  );
}

/** A key drawn as a keycap, for prompts and help. */
export function KeyCap({ children }: { children: ReactNode }) {
  return (
    <span
      style={{
        display: 'inline-block',
        minWidth: 14,
        padding: '0 5px',
        border: '1px solid #8a7f6a',
        borderBottomWidth: 2,
        borderRadius: 3,
        background: '#2a2622',
        color: '#ffd166',
        fontFamily: mono,
        fontSize: 11,
        lineHeight: '15px',
        textAlign: 'center',
      }}
    >
      {children}
    </span>
  );
}

/** Old Pell's stall: buy seeds in season, sell the harvest at base prices. */
/** What Mira buys at the market: everything with a price (produce, food, materials). */
export const sellable = (key: string) => /^(crop|food|res|mat|fish|animal|gear):/.test(key);

export function ShopDialog({ v, onBuy, onClose }: { v: VillageState; onBuy(crop: string, qty: number): void; onClose(): void }) {
  const row: CSSProperties = { display: 'grid', gridTemplateColumns: '22px 1fr 44px 44px 44px', gap: 8, alignItems: 'center', padding: '5px 0', borderBottom: '1px solid #2a2622', fontSize: 13 };
  return (
    <DialogShell width={400} onClose={onClose} label="Quầy hạt giống">
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
        <span style={{ color: '#ffd166', fontSize: 14 }}>Quầy hạt giống của Già Pell</span>
        <span style={{ color: '#ffd166', fontFamily: mono }}>● {v.gold}</span>
      </div>
      {C.crops
        .filter((c) => canPlantNow(v, c, C))
        .map((c) => (
          <div key={c.id} style={row}>
            <ItemIcon k={`seed:${c.id}`} size={18} tip />
            <span style={{ minWidth: 0 }}>
              <div style={{ whiteSpace: 'nowrap' }}>Hạt {c.name}</div>
              <div style={{ color: '#9a917f', fontSize: 11, whiteSpace: 'nowrap' }}>
                {c.growMinutes} phút{c.regrowMinutes ? ' · ra quả nhiều lần' : ''} · bán {c.sellPrice}
              </div>
            </span>
            <span style={{ fontFamily: mono, color: '#ffd166', textAlign: 'right' }}>{c.seedPrice}</span>
            <SmallButton onClick={() => onBuy(c.id, 1)} disabled={v.gold < c.seedPrice}>
              +1
            </SmallButton>
            <SmallButton onClick={() => onBuy(c.id, 5)} disabled={v.gold < c.seedPrice * 5}>
              +5
            </SmallButton>
          </div>
        ))}
      <div style={{ fontSize: 11, color: '#9a917f', marginTop: 8 }}>Muốn bán nông sản, món ăn, gỗ đá? Tìm Mira ở quầy chợ cạnh ngã tư.</div>
      <div style={{ textAlign: 'right', marginTop: 8 }}>
        <SmallButton onClick={onClose}>Đóng</SmallButton>
      </div>
    </DialogShell>
  );
}

export function SmallButton({ children, onClick, disabled, primary, title }: { children: ReactNode; onClick(): void; disabled?: boolean; primary?: boolean; title?: string }) {
  const [focused, setFocused] = useState(false);
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      data-primary={primary ? '' : undefined}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={{
        background: focused ? '#3a3020' : '#2a2622',
        border: `1px solid ${focused ? '#ffd166' : '#4a4237'}`,
        boxShadow: focused ? '0 0 0 1px #ffd166' : undefined,
        outline: 'none',
        color: disabled ? '#6b6458' : '#e8e2d4',
        padding: '2px 8px',
        fontSize: 12,
        cursor: disabled ? 'default' : 'pointer',
        fontFamily: 'inherit',
      }}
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
  onUpgrade,
  onCancel,
  onClose,
}: {
  v: VillageState;
  station: string;
  onQueue(recipe: string, qty: number): void;
  onCollect(): void;
  onUpgrade?(): void;
  onCancel?(index: number): void;
  onClose(): void;
}) {
  const def = C.stations.get(station);
  const st = v.stations[station];
  if (!def || !st) return null;
  const output = Object.entries(st.output);
  const slots = stationSlots(v, station, C);
  const cap = stationQueueCap(v, station, C);
  const space = cap - st.queue.length;
  const nextUp = def.upgrades?.[st.level ?? 0];
  const row: CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, padding: '5px 0', borderBottom: '1px solid #2a2622', fontSize: 13 };
  const waiting = st.queue.slice(slots);
  return (
    <DialogShell width={460} onClose={onClose} label="Xưởng">
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
        <span style={{ color: '#ffd166', fontSize: 14 }}>{def.name}</span>
        <span style={{ fontSize: 11, color: '#9a917f' }}>
          {C.skills.names[def.skill]} Lv {skillLevel(v.skills[def.skill], C)} · {st.queue.length}/{cap} việc · {slots} ô
        </span>
      </div>
      {/* Slots: always shown, empty or working, side by side. */}
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(slots, 3)}, 1fr)`, gap: 6 }}>
        {Array.from({ length: slots }, (_, i) => {
          const job = st.queue[i];
          const rc = job ? C.recipeById.get(job.recipe) : undefined;
          const pct = job && rc ? (1 - job.leftMs / (rc.minutes * 60_000)) * 100 : 0;
          return (
            <div key={i} style={{ border: `1px solid ${job ? '#6a5a30' : '#3a342c'}`, background: job ? 'rgba(255,209,102,0.06)' : 'rgba(255,255,255,0.02)', borderRadius: 4, padding: '5px 7px', minHeight: 50 }}>
              <div style={{ fontSize: 10, color: '#8a8272' }}>Ô {i + 1}</div>
              {job && rc ? (
                <>
                  <div style={{ fontSize: 12, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    <ItemIcon k={rc.output} size={13} /> {itemName(rc.output, C)}
                  </div>
                  <span style={{ display: 'block', height: 6, background: '#1a1714', border: '1px solid #000', marginTop: 3 }}>
                    <span style={{ display: 'block', height: '100%', width: `${pct}%`, background: '#ffd166', transition: 'width 900ms linear' }} />
                  </span>
                  <div style={{ fontFamily: mono, fontSize: 10.5, color: '#9a917f', textAlign: 'right' }}>{Math.ceil(job.leftMs / 60_000)} phút</div>
                </>
              ) : (
                <div style={{ fontSize: 11.5, color: '#5d564a', marginTop: 6 }}>trống</div>
              )}
            </div>
          );
        })}
      </div>
      {waiting.length > 0 && (
        <div style={{ fontSize: 11, color: '#bfb6a3', marginTop: 5 }}>
          <div>⏳ Đang chờ ô ({waiting.length}) — bấm ✕ để huỷ và lấy lại nguyên liệu:</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 3 }}>
            {waiting.slice(0, 16).map((j, i) => (
              <button key={i} type="button" disabled={!onCancel} onClick={() => onCancel?.(slots + i)} title="Huỷ việc này" style={{ background: '#1a1714', border: '1px solid #3a342c', color: '#d6d3cb', borderRadius: 3, fontSize: 11, padding: '1px 5px', cursor: 'pointer', fontFamily: 'inherit' }}>
                <ItemIcon k={C.recipeById.get(j.recipe)!.output} size={11} /> ✕
              </button>
            ))}
            {waiting.length > 16 && <span>+{waiting.length - 16}</span>}
          </div>
        </div>
      )}
      {output.length > 0 && (
        <div style={{ ...row, background: 'rgba(47,158,68,0.12)', padding: '6px 8px', margin: '6px 0' }}>
          <span style={{ flex: 1 }}>Thành phẩm: {output.map(([k, n]) => `${itemName(k, C)} ×${n}`).join(', ')}</span>
          <SmallButton primary onClick={onCollect}>
            Lấy hết
          </SmallButton>
        </div>
      )}
      {onUpgrade && (
        <div style={{ ...row, margin: '6px 0 0' }}>
          <span style={{ flex: 1, fontSize: 12 }}>
            {nextUp ? (
              <>
                Nâng cấp xưởng: <b>+1 ô làm song song</b>, +4 chỗ chờ{' '}
                <span style={{ color: '#9a917f' }}>
                  · {nextUp.gold}● {Object.entries(nextUp.items ?? {}).map(([k, n]) => `${itemName(k, C)} ${countInput(v.items, k)}/${n}`).join(' · ')}
                </span>
              </>
            ) : (
              <span style={{ color: '#ffd166' }}>Xưởng đã nâng cấp tối đa ({slots} ô).</span>
            )}
          </span>
          {nextUp && (
            <SmallButton onClick={onUpgrade} disabled={v.gold < nextUp.gold || Object.entries(nextUp.items ?? {}).some(([k, n]) => countInput(v.items, k) < n)}>
              Nâng cấp
            </SmallButton>
          )}
        </div>
      )}
      <div style={{ fontSize: 11, color: '#bfb6a3', margin: '8px 0 2px' }}>CÔNG THỨC · làm 1, 5 hoặc tối đa theo nguyên liệu và chỗ trống</div>
      <div style={{ maxHeight: 'min(300px, calc(100vh - 380px))', overflowY: 'auto' }}>
        {C.recipes
          .filter((rc) => rc.station === station)
          .map((rc) => {
            const canMake = Math.min(space, ...Object.entries(rc.inputs).map(([k, n]) => Math.floor(countInput(v.items, k) / n)));
            const out = C.goods.get(rc.output);
            return (
              <div key={rc.id} style={row}>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <ItemIcon k={rc.output} size={14} tip /> {out?.name}
                  {rc.outputQty && rc.outputQty > 1 ? ` ×${rc.outputQty}` : ''}
                  <div style={{ fontSize: 11, color: '#9a917f' }}>
                    {Object.entries(rc.inputs).map(([k, n], j) => {
                      const have = countInput(v.items, k);
                      return (
                        <span key={k} style={{ color: have >= n ? '#9fe39a' : '#ff8a7a' }}>
                          {j ? ' + ' : ''}
                          <ItemIcon k={k} size={12} tip /> {itemName(k, C)} {have}/{n}
                        </span>
                      );
                    })}
                    {' · '}
                    {rc.minutes} phút{out?.stamina ? ` · +${out.stamina} thể lực` : ''}
                  </div>
                </span>
                <SmallButton onClick={() => onQueue(rc.id, 1)} disabled={canMake < 1}>
                  Làm
                </SmallButton>
                <SmallButton onClick={() => onQueue(rc.id, 5)} disabled={canMake < 2}>
                  ×{Math.min(5, Math.max(2, canMake))}
                </SmallButton>
                <SmallButton onClick={() => onQueue(rc.id, canMake)} disabled={canMake < 3}>
                  Tối đa {canMake > 0 ? canMake : ''}
                </SmallButton>
              </div>
            );
          })}
      </div>
      <div style={{ fontSize: 11, color: '#9a917f', marginTop: 6 }}>Xưởng làm trong lúc bạn chơi; tắt game thì mọi thứ dừng lại, mở lại chạy tiếp.</div>
      <div style={{ textAlign: 'right', marginTop: 8 }}>
        <SmallButton onClick={onClose}>Đóng</SmallButton>
      </div>
    </DialogShell>
  );
}

/** Mira's market: today's prices vs base, and what a sale would pay before you sell. */
export function MarketDialog({ v, onSell, onClose }: { v: VillageState; onSell(key: string, qty: number): void; onClose(): void }) {
  const goods = Object.entries(v.items).filter(([k, n]) => sellable(k) && n > 0);
  const row: CSSProperties = { display: 'grid', gridTemplateColumns: '1fr 36px 52px 56px 84px', gap: 6, alignItems: 'center', padding: '3px 0', borderBottom: '1px solid #2a2622', fontSize: 13 };
  return (
    <DialogShell width={470} onClose={onClose} label="Chợ">
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
        <span style={{ color: '#ffd166', fontSize: 14 }}>Chợ của Mira</span>
        <span style={{ color: '#ffd166', fontFamily: mono }}>● {v.gold}</span>
      </div>
      <div style={{ fontSize: 11, color: '#9a917f', marginBottom: 8 }}>Bán nhiều một món thì giá món đó giảm, rồi hồi dần theo ngày. Bán xen nhiều món sẽ lời hơn.</div>
      {goods.length === 0 && <div style={{ fontSize: 12, color: '#9a917f' }}>Bạn chưa có gì để bán.</div>}
      {goods.length > 0 && (
        <div style={{ ...row, fontSize: 10.5, color: '#8a8272', borderBottom: '1px solid #3a342c' }}>
          <span>Món</span>
          <span style={{ textAlign: 'right' }}>Giá</span>
          <span style={{ textAlign: 'right' }}>Hôm nay</span>
          <span />
          <span />
        </div>
      )}
      <div style={{ maxHeight: 'min(420px, calc(100vh - 220px))', overflowY: 'auto' }}>
      {goods.map(([k, n]) => {
        const f = priceFactor(v, k, C);
        const all = sellQuote(v, k, n, C);
        const pct = Math.round(f * 100);
        const color = pct >= 100 ? '#9fe39a' : pct >= 80 ? '#e9c46a' : '#ff8a7a';
        const stars = k.startsWith('crop:') ? Number(k.split(':')[2]) : 0;
        return (
          <div key={k} style={row}>
            <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              <ItemIcon k={k} size={14} tip /> {itemName(k, C)}
              {stars ? <span style={{ color: STAR_COLOR[stars - 1] }}> {'★'.repeat(stars)}</span> : null}
              <span style={{ color: '#9a917f', fontSize: 11 }}> ×{n}</span>
            </span>
            <span style={{ fontFamily: mono, fontSize: 12, textAlign: 'right' }} title="Giá một đơn vị lúc này">
              {all.unit}
            </span>
            <span style={{ fontFamily: mono, fontSize: 11, color, textAlign: 'right' }} title="So với giá gốc">
              {pct >= 100 ? '▲' : '▼'}
              {pct}%
            </span>
            <SmallButton onClick={() => onSell(k, 1)}>Bán 1</SmallButton>
            <SmallButton onClick={() => onSell(k, n)}>Hết +{all.total}</SmallButton>
          </div>
        );
      })}
      </div>
      <div style={{ textAlign: 'right', marginTop: 8 }}>
        <SmallButton onClick={onClose}>Đóng</SmallButton>
      </div>
    </DialogShell>
  );
}

/** One plot's tenure: rent, buy, or pay off rent owed. */
export function LandDialog({ v, plotId, onAction, onClose }: { v: VillageState; plotId: string; onAction(kind: 'rent' | 'buyLand' | 'payRent'): void; onClose(): void }) {
  const p = v.plots.find((x) => x.id === plotId);
  if (!p) return null;
  const t = timeOf(v.gameMs, C.rules);
  const daysLeft = C.rules.time.daysPerSeason - t.dayOfSeason + 1;
  const rent = rentOf(p, C);
  const owed = rentOwed(v, p, C);
  const price = landPrice(v, C) + owed;
  const name = p.starter ? 'Ruộng nhà' : `Đất ${p.w}×${p.h}`;
  const status = p.tenure === 'own' ? 'Đã mua · không phải trả tiền thuê' : p.tenure === 'rent' ? (p.locked ? `Bị khoá · nợ ${owed} vàng` : `Đang thuê · ${rent} vàng/mùa · kỳ tới sau ${daysLeft} ngày`) : 'Đất trống';
  return (
    <DialogShell width={360} onClose={onClose} label="Đất">
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
        <span style={{ color: '#ffd166', fontSize: 14 }}>{name}</span>
        <span style={{ color: '#ffd166', fontFamily: mono }}>● {v.gold}</span>
      </div>
      <div style={{ fontSize: 13, marginBottom: 10, color: p.locked ? '#ff8a7a' : '#e8e2d4' }}>{status}</div>
      <div style={{ fontSize: 11, color: '#9a917f', marginBottom: 10, lineHeight: 1.6 }}>
        Thuê: trả mỗi mùa, tự trừ đầu mùa. Thiếu tiền thì đất bị khoá (vẫn thu hoạch được) cho tới khi trả nợ.
        <br />
        Mua: trả một lần, giữ vĩnh viễn. Mỗi mảnh mua sau đắt hơn.
      </div>
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
        {p.tenure === 'none' && (
          <SmallButton onClick={() => onAction('rent')} disabled={v.gold < rent}>
            Thuê mùa này −{rent}
          </SmallButton>
        )}
        {owed > 0 && (
          <SmallButton onClick={() => onAction('payRent')} disabled={v.gold < owed}>
            Trả nợ −{owed}
          </SmallButton>
        )}
        {p.tenure !== 'own' && (
          <SmallButton onClick={() => onAction('buyLand')} disabled={v.gold < price}>
            Mua −{price}
          </SmallButton>
        )}
        <SmallButton onClick={onClose}>Đóng</SmallButton>
      </div>
    </DialogShell>
  );
}
