import { maxHp } from '../sim/combat';
import { portraitUrl } from './portrait';
import { useState, type CSSProperties, type ReactNode } from 'react';
import { GAME_MONO } from '../fonts';
import { CLIMATE, exposure } from '../sim/climate';
import { hazardToday, hazardTomorrow } from '../sim/hazards';
import { chip, panel } from '../ItemTooltip';
import { DialogShell } from './DialogShell';
import { pad2, timeOf } from '../sim/clock';
import { CONTENT, type CropDef } from '../sim/content';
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
import { toolStamina, whenOk } from '../sim/shops';
import { emptyAutoFarm, machinePlot, plotCounts, STEP_MS, type AutoFarmAction } from '../sim/autofarm';
import { ItemIcon, ItemSlot, PagedList, SLOT_GRID } from './ui';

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
  const [icon, label] = rainElsewhere ? ['⛅', w.severe === 'blizzard' ? 'Bão tuyết ở vùng khác' : w.severe === 'storm' ? 'Giông ở vùng khác' : 'Mưa ở vùng khác'] : w.severe === 'storm' ? ['⛈', 'Giông bão: sấm sét, gió giật'] : w.severe === 'blizzard' ? ['🌨', 'Bão tuyết: lạnh buốt, tầm nhìn xa kém'] : SKY[w.sky];
  const ex = exposure(v, C);
  const hzToday = hazardToday(v, C);
  const hzNext = hazardTomorrow(v, C);
  const tempColor = ex.deficit > 0 ? '#7cc4ff' : ex.excess > 0 ? '#ff8a6a' : '#9fe39a';
  const tempTip = `Nhiệt độ ${ex.temp.toFixed(1)}°C ở ${C.world.regions.find((r) => r.id === ex.area)?.name ?? 'làng'} · chống lạnh +${ex.warm}° · chống nóng +${ex.cool}° · thoải mái ${CLIMATE.comfort[0]}–${CLIMATE.comfort[1]}°${ex.deficit > 0 ? ` · THIẾU ẤM ${ex.deficit.toFixed(0)}° (hao thể lực)` : ex.excess > 0 ? ` · QUÁ NÓNG ${ex.excess.toFixed(0)}° (hao thể lực)` : ''}`;
  const hz = hzToday ?? hzNext;
  const skyLabel = `${label}${w.fogNight ? ' · sương đêm' : ''}`;
  return (
    <div
      style={{ ...chip, position: 'absolute', left: '50%', top: 12, transform: 'translateX(-50%)', padding: '0 10px', height: 22, display: 'flex', gap: compact ? 7 : 11, alignItems: 'center', fontSize: 10.5, whiteSpace: 'nowrap', pointerEvents: 'auto', cursor: 'default' }}
      data-hud="clock"
    >
      <span title={`Ngày ${t.day}`}>📅 <b style={{ color: '#ffd166' }}>{t.day}</b></span>
      <span title={`${C.rules.time.seasonNames[t.season]}, ngày ${t.dayOfSeason}/${C.rules.time.daysPerSeason}`}>🌸 {compact ? C.rules.time.seasonNames[t.season] : `${C.rules.time.seasonNames[t.season]} ${t.dayOfSeason}/${C.rules.time.daysPerSeason}`}</span>
      <span style={{ fontFamily: mono, fontSize: 11.5, color: t.night > 0.5 ? '#a9b8ff' : '#fff3c4' }}>
        {pad2(t.hour)}:{pad2(t.minute)}
      </span>
      <span title={skyLabel}>{icon}</span>
      <span title={tempTip} style={{ color: tempColor, fontFamily: mono }}>
        🌡{Math.round(ex.temp)}°
      </span>
      {hz && (
        <span title={hzToday ? `${hzToday.name} hôm nay: ${hzToday.text}` : `Dự báo ngày mai: ${hzNext!.name}. ${hzNext!.text}`} style={{ color: hzToday ? '#ff8a6a' : '#ffd166' }}>
          {hzToday ? hz.icon : `⚠${hz.icon}`}
        </span>
      )}
      {tuned && (
        <span style={{ color: '#7cc4ff', fontFamily: mono }} title="Đang bật chế độ thử nghiệm (P)">
          »{tuned}
        </span>
      )}
    </div>
  );
}

/** One chunky bar with its numbers inside: dark frame, a lit top edge and segment ticks. */
function VitalBar({ value, max, color, warn, title }: { value: number; max: number; color: string; warn?: string; title: string }) {
  const frac = Math.max(0, Math.min(1, value / max));
  const fill = frac < 0.3 && warn ? warn : color;
  return (
    <span title={title} style={{ position: 'relative', height: 13, background: '#0d0b09', border: '1px solid #050403', boxShadow: '0 0 0 1px #5a4a2e', display: 'block' }}>
      <span style={{ display: 'block', height: '100%', width: `${frac * 100}%`, background: fill, transition: 'width 250ms ease-out' }} />
      <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: mono, fontSize: 9.5, fontWeight: 700, color: '#fff', textShadow: '0 1px 0 #000, 1px 0 0 #000, -1px 0 0 #000, 0 -1px 0 #000' }}>
        {Math.floor(value)}/{max}
      </span>
    </span>
  );
}

/**
 * Top left, 164 wide: a small avatar (click: character sheet) with the level and any hard status
 * as icons under it, and beside it the name, gold and two thin bars. Details live in tooltips.
 */
export function VitalsPanel({ v, name, onOpen }: { v: VillageState; name: string; compact?: boolean; onOpen?(): void }) {
  const hpMax = maxHp(v, C);
  const face = portraitUrl();
  const ex = exposure(v, C);
  const hz = hazardToday(v, C);
  const status: { icon: string; tip: string }[] = [];
  if (ex.deficit > 0) status.push({ icon: '❄', tip: `Quá lạnh: thiếu ấm ${ex.deficit.toFixed(0)}°, hao thể lực` });
  if (ex.excess > 0) status.push({ icon: '🔥', tip: `Quá nóng: ${ex.excess.toFixed(0)}° vượt mức, hao thể lực` });
  if (hz) status.push({ icon: hz.icon, tip: `${hz.name}: ${hz.text}` });
  if (v.combat.hp < hpMax * 0.3) status.push({ icon: '🩸', tip: 'Máu thấp: R uống thuốc' });
  return (
    <div style={{ position: 'absolute', left: 12, top: 12, width: 164, display: 'grid', gridTemplateColumns: '38px 1fr', gap: 6, alignItems: 'start', pointerEvents: 'auto' }} data-hud="vitals">
      <div style={{ display: 'grid', gap: 2, justifyItems: 'center' }}>
        <button
          type="button"
          onClick={onOpen}
          title="Nhân vật, kỹ năng (C)"
          style={{ ...chip, width: 38, height: 38, padding: 0, cursor: 'pointer', overflow: 'hidden', pointerEvents: 'auto', background: '#27323f' }}
        >
          {face && <img src={face} alt="" draggable={false} style={{ width: 34, height: 34, imageRendering: 'pixelated', display: 'block', margin: '0 auto' }} />}
        </button>
        <span title="Cấp nhân vật" style={{ fontFamily: mono, fontSize: 9.5, color: '#ffd166', lineHeight: 1 }}>Lv {characterLevel(v, C)}</span>
        <span style={{ display: 'flex', gap: 1, flexWrap: 'wrap', justifyContent: 'center', pointerEvents: 'auto' }}>
          {status.map((s, i) => (
            <span key={i} title={s.tip} style={{ fontSize: 11, lineHeight: 1 }}>
              {s.icon}
            </span>
          ))}
        </span>
      </div>
      <div style={{ ...chip, padding: '3px 6px 5px', display: 'grid', gap: 3, minWidth: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontSize: 10.5, whiteSpace: 'nowrap', gap: 4 }}>
          <b style={{ color: '#ffd166', overflow: 'hidden', textOverflow: 'ellipsis', textTransform: 'uppercase', letterSpacing: 0.4 }}>{name}</b>
          <span title="Vàng" style={{ color: '#ffd166', fontFamily: mono }}>● {v.gold}</span>
        </div>
        <VitalBar value={v.combat.hp} max={hpMax} color="#d9453f" warn="#ff3b3b" title="Máu: hồi dần; R uống thuốc" />
        <VitalBar value={v.stamina} max={C.rules.stamina.max} color="#3fae5f" title="Thể lực: hồi dần; ăn để hồi nhanh (F)" />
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
}: {
  v: VillageState;
  selected: string | null;
  onSelect(id: string): void;
  onEat(key: string): void;
  onEquip(key: string): void;
  open: boolean;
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
  const [page, setPage] = useState(0);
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

  const plantSlot = (p: (typeof plantables)[number]) => {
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
  };
  const group = GROUPS.find((g) => g.id === tab);
  const cells: ReactNode[] =
    tab === 'all' ? [...plantables.map(plantSlot), ...goods.map(([k, n]) => slot(k, n))] : tab === 'seed' ? plantables.map(plantSlot) : group ? goods.filter(([k]) => group.match(k)).map(([k, n]) => slot(k, n)) : [];
  const perPage = BAG_COLS * BAG_ROWS;
  const pages = Math.max(1, Math.ceil(cells.length / perPage));
  const pageNo = Math.min(page, pages - 1);
  const pageCells = cells.slice(pageNo * perPage, (pageNo + 1) * perPage);
  return (
    <>
      {!open && sel && (
        <div style={{ ...panel, position: 'absolute', right: 12, bottom: 48, padding: '3px 8px', fontSize: 11, display: 'flex', gap: 6, alignItems: 'center', pointerEvents: 'none' }}>
          {sel.color ? <Dot c={sel.color} /> : '🌿'} {sel.color ? sel.color.name : 'Phân bón'} <span style={{ fontFamily: mono, color: '#bfb6a3' }}>×{sel.count}</span>
        </div>
      )}
      {open && (
        <div style={{ ...panel, position: 'absolute', right: 12, bottom: 48, padding: 8, width: 296, zIndex: 8 }} data-hud="bag">
          {/* A fixed 6 × 5 page, whatever is inside: the extra items go to the next page. */}
          <div style={{ position: 'relative' }}>
            <div style={{ ...BAG_GRID, gridTemplateRows: `repeat(${BAG_ROWS}, 36px)`, alignContent: 'start' }}>{pageCells}</div>
            {cells.length === 0 && <div style={{ position: 'absolute', left: 4, top: 6, right: 4, fontSize: 11, color: '#8a8272' }}>{tab === 'all' ? 'Chưa có gì. Thu hoạch, chặt cây, đập đá, câu cá để có đồ.' : 'Chưa có món nào.'}</div>}
          </div>
          {tab === 'seed' && (
            <div style={{ fontSize: 10.5, color: '#8a8272', marginTop: 4 }}>
              <KeyCap>1–9</KeyCap> chọn · <KeyCap>Q</KeyCap> đổi
              {offSeason.length > 0 && ` · 🔒 trái mùa: ${offSeason.map((c) => c.name).join(', ')}`}
            </div>
          )}
          {/* Tabs and pager sit at the bottom, next to the toolbar that opened the bag. */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 2, marginTop: 8, paddingTop: 6, borderTop: '1px solid #2a2622' }}>
            <div role="tablist" style={{ display: 'flex', gap: 2 }}>
              {TABS.map((tb) => (
                <button
                  key={tb.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === tb.id}
                  title={tb.title}
                  onClick={() => (setTab(tb.id), setPage(0))}
                  style={{ background: tab === tb.id ? '#5a4a28' : '#2a241c', border: 'none', borderRadius: 7, color: tab === tb.id ? '#ffd166' : '#bfb6a3', width: 28, height: 28, fontSize: 14, cursor: 'pointer', fontFamily: 'inherit', padding: 0 }}
                >
                  {tb.icon}
                </button>
              ))}
            </div>
            <span style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 4, fontFamily: mono, fontSize: 11, color: '#bfb6a3' }}>
              <button type="button" title="Trang trước" disabled={pageNo === 0} onClick={() => setPage(pageNo - 1)} style={pagerBtn(pageNo === 0)}>‹</button>
              {pageNo + 1}/{pages}
              <button type="button" title="Trang sau" disabled={pageNo >= pages - 1} onClick={() => setPage(pageNo + 1)} style={pagerBtn(pageNo >= pages - 1)}>›</button>
            </span>
          </div>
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
const BAG_COLS = 6;
const BAG_ROWS = 5;
const BAG_GRID: CSSProperties = { ...SLOT_GRID, gridTemplateColumns: `repeat(${BAG_COLS}, 1fr)`, gap: 3 };
const pagerBtn = (off: boolean): CSSProperties => ({ width: 24, height: 24, padding: 0, border: 'none', borderRadius: 6, background: '#2a241c', color: off ? '#4a4237' : '#e8e2d4', fontSize: 14, cursor: off ? 'default' : 'pointer', fontFamily: 'inherit' });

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
      act: ({ wood: 'Chặt cây', ash: 'Thu tro', stone: 'Đập đá', ore: 'Đào quặng', herb: 'Hái thảo dược', grain: 'Gặt lúa dại' } as Record<string, string>)[n.type] ?? def.name,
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
    return have ? { act: `Gieo ${def.name}`, info: `${def.growMinutes} phút · ${cost('plant')}${fert}` } : { info: `Hết hạt ${def.name} — mua ở chỗ Pell, hoặc chọn hạt khác (1–9)` };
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
  // Past the middle of the screen the hint opens to the left of the pointer, so long ones are never cut off at the edge.
  const flip = !keyboard && typeof window !== 'undefined' && x > window.innerWidth * 0.5;
  return (
    <div
      style={{
        ...panel,
        position: 'absolute',
        ...(flip ? { right: window.innerWidth - x + 16 } : { left: keyboard ? x : x + 16 }),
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
        border: 'none',
        borderRadius: 5,
        background: '#3d352a',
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
        <span style={{ color: '#ffd166', fontSize: 14 }}>Quầy hạt giống của Pell</span>
        <span style={{ color: '#ffd166', fontFamily: mono }}>● {v.gold}</span>
      </div>
      {C.crops
        .filter((c) => !c.rare && canPlantNow(v, c, C))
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
        background: focused ? '#5a4a28' : primary ? '#4a3d22' : '#372f25',
        border: 'none',
        borderRadius: 7,
        outline: 'none',
        color: disabled ? '#6b6458' : '#e8e2d4',
        padding: '3px 10px',
        fontSize: 12,
        cursor: disabled ? 'default' : 'pointer',
        fontFamily: 'inherit',
      }}
    >
      {children}
    </button>
  );
}

/**
 * The auto-farm machine: a clear ON/OFF switch, the crop it plants, the seeds and fertilizer loaded into it,
 * and what its plot is doing. It plants while seeds last, waits, harvests, and stops by itself when they run out.
 */
export function AutoFarmDialog({ v, id, onAct, onClose }: { v: VillageState; id: string; onAct(a: AutoFarmAction): void; onClose(): void }) {
  const at = machinePlot(v, id, C);
  const st = v.autoFarm?.[id] ?? emptyAutoFarm();
  const counts = plotCounts(v, id, C);
  const fertKey = C.shopRules.fertilizer.item;
  const bagSeeds = st.seed ? (v.items[seedKey(st.seed)] ?? 0) : 0;
  const bagFert = v.items[fertKey] ?? 0;
  const crop = st.seed ? C.cropById.get(st.seed) : undefined;
  const status = !at
    ? 'Máy phải đứng trong mảnh đất bạn thuê hoặc mua.'
    : st.on
      ? `Đang chạy: ${counts.ripe} chín · ${counts.growing} đang lớn · ${counts.empty} ô trống`
      : st.seeds === 0 && counts.growing + counts.ripe === 0 && st.seed
        ? 'Đã dừng: hết hạt giống. Nạp thêm rồi bật lại.'
        : 'Đang tắt.';
  const loader = (what: 'seed' | 'fert', label: string, inMachine: number, inBag: number, enabled: boolean) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 0', borderBottom: '1px solid #2a2622', fontSize: 13 }}>
      <span style={{ flex: 1 }}>
        {label} <b style={{ fontFamily: mono }}>{inMachine}</b> <span style={{ color: '#8a8272', fontSize: 11 }}>trong máy · túi {inBag}</span>
      </span>
      {[-10, -1, 1, 10].map((q) => (
        <SmallButton key={q} disabled={!enabled || (q < 0 ? inMachine < 1 : inBag < 1)} onClick={() => onAct({ kind: 'autoLoad', id, what, qty: q })}>
          {q > 0 ? `+${q}` : q}
        </SmallButton>
      ))}
    </div>
  );
  return (
    <DialogShell width={440} onClose={onClose} label="Máy trồng gặt">
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
        <span style={{ color: '#ffd166', fontSize: 14, flex: 1 }}>🧑‍🌾 Máy trồng gặt</span>
        <button
          type="button"
          role="switch"
          aria-checked={st.on}
          onClick={() => onAct({ kind: 'autoPower', id, on: !st.on })}
          title={st.on ? 'Bấm để tắt máy' : 'Bấm để bật máy'}
          style={{ border: 'none', borderRadius: 16, padding: '5px 16px', fontFamily: 'inherit', fontSize: 13, fontWeight: 800, cursor: 'pointer', background: st.on ? '#2f8f4e' : '#4a4237', color: st.on ? '#eaffef' : '#bfb6a3' }}
        >
          {st.on ? '● ĐANG BẬT' : '○ ĐANG TẮT'}
        </button>
      </div>
      <div style={{ fontSize: 12, color: st.on ? '#7bd88f' : '#bfb6a3', marginBottom: 8 }}>{status}</div>
      <div style={{ fontSize: 11, color: '#bfb6a3', margin: '4px 0 2px' }}>LOẠI HẠT ĐỂ TRỒNG {crop && <b style={{ color: '#ffd166' }}>· {crop.name}</b>}</div>
      <PagedList
        items={C.crops}
        text={(c) => c.name}
        perPage={4}
        render={(c) => {
          const ok = canPlantNow(v, c, C);
          const have = v.items[seedKey(c.id)] ?? 0;
          return (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '3px 0', fontSize: 12.5, opacity: ok ? 1 : 0.55 }}>
              <ItemIcon k={seedKey(c.id)} size={14} />
              <span style={{ flex: 1 }}>
                {c.name} <span style={{ color: '#8a8272' }}>· {c.growMinutes} phút · túi {have}{ok ? '' : ' · trái mùa'}</span>
              </span>
              <SmallButton primary={st.seed === c.id} onClick={() => onAct({ kind: 'autoSeed', id, crop: c.id })}>
                {st.seed === c.id ? '✓ Đang chọn' : 'Chọn'}
              </SmallButton>
            </div>
          );
        }}
      />
      {loader('seed', '🌱 Hạt giống', st.seeds, bagSeeds, !!st.seed)}
      {loader('fert', '🧪 Phân bón', st.fert, bagFert, true)}
      <div style={{ fontSize: 11, color: '#8a8272', marginTop: 8 }}>
        Mỗi ~{STEP_MS / 1000}s máy làm một việc (gặt, hoặc cuốc và gieo một ô), không tốn thể lực. Hết hạt: máy gặt nốt cây đang lớn rồi tự tắt. Gỡ máy ở bảng Xây dựng (K).
      </div>
      <div style={{ textAlign: 'right', marginTop: 8 }}>
        <SmallButton onClick={onClose}>Đóng</SmallButton>
      </div>
    </DialogShell>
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
  onDemolish,
}: {
  v: VillageState;
  station: string;
  onQueue(recipe: string, qty: number): void;
  onCollect(): void;
  onUpgrade?(): void;
  onCancel?(index: number): void;
  onClose(): void;
  /** Pull the building down (a part of the cost comes back); absent when it cannot be. */
  onDemolish?(): void;
}) {
  const [confirming, setConfirming] = useState(false);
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
      {/* Slots: one slim row each, always shown (empty or working), same columns top to bottom. */}
      <div style={{ display: 'grid', gap: 3 }}>
        {Array.from({ length: slots }, (_, i) => {
          const job = st.queue[i];
          const rc = job ? C.recipeById.get(job.recipe) : undefined;
          const pct = job && rc ? (1 - job.leftMs / (rc.minutes * 60_000)) * 100 : 0;
          return (
            <div key={i} style={{ display: 'grid', gridTemplateColumns: '18px 140px 1fr 52px', gap: 8, alignItems: 'center', height: 28, padding: '0 8px', borderRadius: 7, background: job ? '#2c2618' : '#221e19', fontSize: 12.5 }}>
              <span style={{ color: '#8a8272', fontFamily: mono, fontSize: 11 }}>{i + 1}</span>
              {job && rc ? (
                <>
                  <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    <ItemIcon k={rc.output} size={14} /> {itemName(rc.output, C)}
                  </span>
                  <span style={{ display: 'block', height: 6, borderRadius: 3, background: '#15120f', overflow: 'hidden' }}>
                    <span style={{ display: 'block', height: '100%', width: `${pct}%`, background: '#ffd166', transition: 'width 900ms linear' }} />
                  </span>
                  <span style={{ fontFamily: mono, fontSize: 11, color: '#bfb6a3', textAlign: 'right' }}>{Math.ceil(job.leftMs / 60_000)} ph</span>
                </>
              ) : (
                <span style={{ gridColumn: '2 / 5', color: '#5d564a', fontSize: 11.5 }}>trống</span>
              )}
            </div>
          );
        })}
      </div>
      {waiting.length > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 4, marginTop: 6, fontSize: 11, color: '#bfb6a3' }}>
          <span title="Việc đang chờ có ô trống. Bấm một mục để huỷ và lấy lại nguyên liệu.">⏳ Chờ ({waiting.length})</span>
          {waiting.slice(0, 16).map((j, i) => (
            <button key={i} type="button" disabled={!onCancel} onClick={() => onCancel?.(slots + i)} title={`Huỷ ${itemName(C.recipeById.get(j.recipe)!.output, C)} và lấy lại nguyên liệu`} style={{ background: '#372f25', border: 'none', color: '#d6d3cb', borderRadius: 6, fontSize: 11, padding: '1px 6px', cursor: 'pointer', fontFamily: 'inherit' }}>
              <ItemIcon k={C.recipeById.get(j.recipe)!.output} size={11} /> ✕
            </button>
          ))}
          {waiting.length > 16 && <span>+{waiting.length - 16}</span>}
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
      <div>
        <PagedList items={C.recipes.filter((rc) => rc.station === station && whenOk(v, rc.when, C))} text={(rc) => C.goods.get(rc.output)?.name ?? ''} perPage={5} render={(rc) => {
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
          }} />
      </div>
      <div style={{ fontSize: 11, color: '#9a917f', marginTop: 6 }}>Xưởng làm trong lúc bạn chơi; tắt game thì mọi thứ dừng lại, mở lại chạy tiếp.</div>
      <div style={{ textAlign: 'right', marginTop: 8 }}>
        <SmallButton onClick={onClose}>Đóng</SmallButton>
      </div>
          {onDemolish && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8, paddingTop: 6, borderTop: '1px solid #2a2622', fontSize: 11.5, color: '#9a917f' }}>
          <span style={{ flex: 1 }}>
            {st.queue.length > 0 || output.length > 0 ? 'Gỡ bỏ: hoàn tất và lấy hết thành phẩm trước.' : `Gỡ bỏ ${def.name}: trả lại ${Math.round(C.building.refund * 100)}% vật liệu.`}
          </span>
          {confirming ? (
            <>
              <SmallButton primary onClick={onDemolish}>Gỡ luôn</SmallButton>
              <SmallButton onClick={() => setConfirming(false)}>Thôi</SmallButton>
            </>
          ) : (
            <SmallButton disabled={st.queue.length > 0 || output.length > 0} onClick={() => setConfirming(true)}>🧱 Gỡ bỏ</SmallButton>
          )}
        </div>
      )}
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
      <div>
      <PagedList items={goods} text={([k]) => itemName(k, C)} perPage={7} render={([k, n]) => {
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
      }} />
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
