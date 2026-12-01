import type { GearSlot } from '../sim/content';
import { useEffect, useRef, useState } from 'react';
import type { GameFx, SkillStatus } from '../game/GameCanvas';
import { nodeAt, type VillageState } from '../sim/village';
import { gateAt } from '../game/world';
import type { Vec2 } from '../data/model';
import { panel } from '../ItemTooltip';
import { VitalsPanel, ClockBar, hoverHint, HoverHint, KeyCap, type Hint, LandDialog, MarketDialog, SeedBar, ShopDialog, WorkshopDialog } from './FarmHud';
import type { World } from '../game/world';
import { CONTENT } from '../sim/content';
import { dayIndexOf } from '../sim/clock';
import { useVillageState, type VillageApi } from './useVillage';
import { BeaconDialog, BoardDialog, BuyDialog, BuildDialog, ChapterDialog, CharacterSheet, SkillBar, JournalDialog, NpcDialog, PenDialog, AlertsStrip, PlayerPanel, PondDialog, StatusPanel, TradeDialog } from './SocialHud';
import type { Trading } from './useTrading';
import { CodexDialog } from './Codex';
import { MiniMap } from './MiniMap';
import { FullMap } from './FullMap';
import { ItemCardLayer, useViewportWidth } from './ui';

/** Village life dialogs (residents, notice board, beacon, journal). */
export interface SocialProps {
  playerName: string;
  npc: { id: string; line: string } | null;
  onGift(npc: string, key: string): void;
  onDeliver(npc: string): void;
  onClaimTask?(id: string): void;
  onCloseNpc(): void;
  onOpenShop(): void;
  onOpenMarket(): void;
  /** Resident shop currently open (shops.json id), or null. */
  buyShop: string | null;
  onOpenBuy(shop: string): void;
  onBuyItem(item: string, qty: number): void;
  onCloseBuy(): void;
  onBarter(offer: string): void;
  tradeOpen: boolean;
  trading: Trading;
  onOpenTrade(): void;
  onCloseTrade(): void;
  /** Pond dialog open for this pond node, or null. */
  pond: string | null;
  onPondManual(): void;
  onPondAuto(kind: 'autoFishStart' | 'autoFishCollect' | 'autoFishStop'): void;
  onClosePond(): void;
  /** Pen dialog open for this pen id, or null. */
  pen: string | null;
  onPenAction(a: Parameters<Parameters<typeof PenDialog>[0]['onAction']>[0]): void;
  onClosePen(): void;
  boardOpen: boolean;
  onCloseBoard(): void;
  beaconOpen: boolean;
  onContribute(key: string, qty: number): void;
  onCloseBeacon(): void;
  journalOpen: boolean;
  onCloseJournal(): void;
}

interface Props {
  api: VillageApi;
  selectedSeed: string | null;
  onSelectSeed(id: string): void;
  hint: { tile: Vec2; x: number; y: number; keyboard?: boolean; monster?: { id?: string; kind?: 'chest'; name: string; hp: number; maxHp: number } } | null;
  onEquip(item: string): void;
  onUnequip(slot: GearSlot): void;
  onStorySeen(): void;
  onEnhance(item: string): void;
  onDismantle(item: string): void;
  onLearnSkill(skill: string): void;
  onSetHotbar(slot: number, skill: string | null): void;
  skillsRef: { current: Pick<GameFx, 'skillStatus' | 'useSkill' | 'dodge'> | null };
  shopOpen: boolean;
  onBuy(crop: string, qty: number): void;
  onCloseShop(): void;
  marketOpen: boolean;
  onSell(key: string, qty: number): void;
  onCloseMarket(): void;
  landPlot: string | null;
  onLand(kind: 'rent' | 'buyLand' | 'payRent'): void;
  onCloseLand(): void;
  world: World;
  workshop: string | null;
  onQueue(recipe: string, qty: number): void;
  onCollect(): void;
  onUpgradeStation?(): void;
  onUpgradeTool?(tool: string): void;
  onCancelJob?(index: number): void;
  onCloseWorkshop(): void;
  onEat(key: string): void;
  social: SocialProps;
  showStatus: boolean;
  onToggleStatus(): void;
  showGoals: boolean;
  showMap: boolean;
  onToggleGoals(): void;
  bagOpen: boolean;
  onToggleBag(): void;
  sheetOpen: boolean;
  codexOpen: boolean;
  mapOpen: boolean;
  onToggleFullMap(): void;
  buildOpen: boolean;
  placing: string | null;
  onToggleBuild(): void;
  onStartPlacing(what: string): void;
  onDemolish(what: string, id?: string): void;
  onToggleCodex(): void;
  onToggleSheet(): void;
  /** Turn the camera a quarter turn (-1 left, 1 right). */
  onRotate?(dir: 1 | -1): void;
  /** Fishing in progress: waiting for a bite, or a fish is on. */
  fishPhase: 'wait' | 'bite' | null;
  /** Status panel offset (moves down when the update pill is shown). */
  statusTop?: number;
  /** Test speed-up label for the clock bar, or undefined. */
  tuned?: string;
}

/**
 * Everything on screen that changes with the village clock. It subscribes to
 * the village store itself, so the per-second tick re-renders only this layer,
 * not the whole game screen.
 */
export function FarmLayer({ api, selectedSeed, onSelectSeed, hint, shopOpen, onBuy, onCloseShop, marketOpen, onSell, onCloseMarket, landPlot, onLand, onCloseLand, world, workshop, onQueue, onCollect, onUpgradeStation, onUpgradeTool, onCancelJob, onCloseWorkshop, onEat, social, onEquip, onUnequip, onStorySeen, onEnhance, onDismantle, onLearnSkill, onSetHotbar, skillsRef, showStatus, onToggleStatus, showGoals, showMap, onToggleGoals, bagOpen, onToggleBag, sheetOpen, onToggleSheet, onRotate, codexOpen, onToggleCodex, mapOpen, onToggleFullMap, buildOpen, placing, onToggleBuild, onStartPlacing, onDemolish, fishPhase, statusTop, tuned }: Props) {
  const v = useVillageState(api);
  const compact = useViewportWidth() < 1240;
  if (!v) return null;
  const at = (p: { x: number; y: number }) => !!hint && hint.tile.x === p.x && hint.tile.y === p.y;
  const npc = hint ? world.npcs.find((n) => Math.hypot(n.x - hint.tile.x, n.y - hint.tile.y) < 0.8) : undefined;
  const res = npc ? CONTENT.residentById.get(npc.id) : undefined;
  const pond = hint ? world.ponds.find((p) => hint.tile.x >= p.x0 && hint.tile.x < p.x0 + p.w && hint.tile.y >= p.y0 && hint.tile.y < p.y0 + p.h) : undefined;
  const pondNode = pond ? nodeAt(v.nodes, pond.id, CONTENT) : undefined;
  const pondHint = (): Hint => {
    if (fishPhase === 'bite') return { act: 'Kéo cần!', info: 'cá đang cắn câu' };
    if (fishPhase === 'wait') return { info: 'Đang chờ cá cắn câu… nhấn khi phao hiện "!" (đi chỗ khác để thu cần)' };
    const rod = v.autoFish?.pond === pond?.id ? ` · giỏ ${Object.values(v.autoFish!.basket).reduce((a, n) => a + n, 0)}/${CONTENT.fishing.auto.basket}` : '';
    return { act: 'Ao cá', info: `${pondNode && pondNode.stock > 0 ? `còn ${pondNode.stock} con` : 'vắng cá'} · câu tay hoặc giăng lưới${rod}` };
  };
  const penProp = hint ? world.props.find((p) => (p.kind === 'coop' || p.kind === 'barn') && hint.tile.x >= p.x && hint.tile.x < p.x + p.w && hint.tile.y >= p.y && hint.tile.y < p.y + p.h) : undefined;
  const penHint = (): Hint => {
    const def = CONTENT.penById.get(penProp!.id!)!;
    const pen = v.pens[def.id];
    if (!pen?.built) return { act: `Xây ${def.name}`, info: 'cần hàng rào, ván, vàng' };
    const day = dayIndexOf(v.gameMs, CONTENT.rules);
    const hungry = pen.animals.filter((a) => a.fedDay !== day).length;
    const waiting = pen.animals.reduce((a, x) => a + x.waiting, 0);
    return { act: `Mở ${def.name}`, info: `${pen.animals.length}/${def.capacity} con${hungry ? ` · ${hungry} đói` : ''}${waiting ? ` · ${waiting} sản phẩm` : ''}` };
  };
  const gate = hint && !hint.monster ? gateAt(world, hint.tile.x, hint.tile.y) : undefined;
  const text: Hint | null = !hint
    ? null
    : hint.monster
      ? hint.monster.kind === 'chest'
        ? { act: `Mở ${hint.monster.name}`, info: `đứng sát rương · có vàng và vật phẩm ngẫu nhiên` }
        : { act: `Đánh ${hint.monster.name}`, info: hint.keyboard ? `${hint.monster.hp}/${hint.monster.maxHp} máu` : `${hint.monster.hp}/${hint.monster.maxHp} máu · rơi: ${dropText(hint.monster.id)} · lùi khi nó loé đỏ` }
      : gate && v.beacon.stage < gate.stage
        ? { info: `🔒 ${gate.label}` }
        : hint.tile.x === 35 && hint.tile.y === 5
          ? { info: 'Trại cũ của người đến trước' }
          : penProp
      ? penHint()
      : pond
      ? pondHint()
      : res
      ? { act: `Nói chuyện với ${res.name}`, info: res.job }
      : at(world.beacon)
        ? v.beacon.stage >= CONTENT.beacon.stages.length
          ? { info: 'Ngọn đèn canh · đã sáng trọn vẹn' }
          : { act: 'Góp vào ngọn đèn', info: CONTENT.beacon.stages[v.beacon.stage].name }
        : at(world.board)
          ? { act: 'Xem bảng tin', info: `${CONTENT.residents.filter((r) => v.npcs[r.id]?.request).length} việc nhờ hôm nay` }
          : (hoverHint(v, hint.tile.x, hint.tile.y, selectedSeed, world.nodes.filter((n) => n.type !== 'pond'), world.stations) ?? (hint.keyboard ? { act: 'Đi tới đây' } : null));
  return (
    <>
      <VitalsPanel v={v} name={social.playerName} compact={compact} />
      <ClockBar v={v} tuned={tuned} compact={compact} />
      <ItemCardLayer v={v} />
      <SkillBarLive v={v} skillsRef={skillsRef} />
      <AlertsStrip v={v} top={compact ? 44 : 48} />
      {showStatus && <StatusPanel v={v} top={statusTop} compact={compact} />}
      {showGoals && <PlayerPanel v={v} name={social.playerName} compact={compact} />}
      <SeedBar v={v} selected={selectedSeed} onSelect={onSelectSeed} onEat={onEat} onEquip={onEquip} open={bagOpen} onToggle={onToggleBag} />
      {hint && text && <HoverHint hint={text} x={hint.x} y={hint.y} keyboard={!!hint.keyboard} />}
      {shopOpen && <ShopDialog v={v} onBuy={onBuy} onClose={onCloseShop} />}
      {marketOpen && <MarketDialog v={v} onSell={onSell} onClose={onCloseMarket} />}
      {landPlot && <LandDialog v={v} plotId={landPlot} onAction={onLand} onClose={onCloseLand} />}
      {workshop && <WorkshopDialog v={v} station={workshop} onQueue={onQueue} onCollect={onCollect} onUpgrade={onUpgradeStation} onCancel={onCancelJob} onClose={onCloseWorkshop} />}
      {social.npc && (
        <NpcDialog
          v={v}
          npc={social.npc.id}
          line={social.npc.line}
          onGift={(key) => social.onGift(social.npc!.id, key)}
          onDeliver={() => social.onDeliver(social.npc!.id)}
          onShop={social.npc.id === 'farmer' ? social.onOpenShop : undefined}
          onMarket={social.npc.id === 'merchant' ? social.onOpenMarket : undefined}
          onBuy={social.onOpenBuy}
          onBarter={social.onBarter}
          onLearnSkill={(skill) => onLearnSkill(skill)}
          onEnhance={onEnhance}
          onUpgradeTool={onUpgradeTool}
          onClose={social.onCloseNpc}
        />
      )}
      {social.buyShop && <BuyDialog v={v} shop={social.buyShop} onBuy={social.onBuyItem} onClose={social.onCloseBuy} />}
      {social.boardOpen && <BoardDialog v={v} onDeliver={social.onDeliver} onClaim={social.onClaimTask} onTrade={social.onOpenTrade} onClose={social.onCloseBoard} />}
      {/* Dock: a vertical bar down the left edge. The bag (B) is the first button, in FarmHud; the others follow, each showing its key. */}
      <DockButton top={54} icon="👤" k="C" on={sheetOpen} onClick={onToggleSheet} title={sheetOpen ? 'Đóng bảng nhân vật (C)' : 'Nhân vật, kỹ năng (C)'} />
      <DockButton top={98} icon="🔨" k="K" on={buildOpen || !!placing} onClick={onToggleBuild} title={buildOpen ? 'Đóng Xây dựng (K)' : 'Xây dựng (K)'} />
      <DockButton top={142} icon="📖" k="N" on={codexOpen} onClick={onToggleCodex} title={codexOpen ? 'Đóng Sổ tay (N)' : 'Sổ tay vật phẩm, quái vật (N)'} />
      <DockButton top={186} icon="🎯" k="G" on={showGoals} onClick={onToggleGoals} title={showGoals ? 'Ẩn bảng mục tiêu (G)' : 'Hiện bảng mục tiêu (G)'} />
      <DockButton top={230} icon="📊" k="I" on={showStatus} onClick={onToggleStatus} title={showStatus ? 'Ẩn bảng Tình hình (I)' : 'Hiện bảng Tình hình (I)'} />
      {onRotate && (
        <>
          <DockButton top={278} icon="↺" k="[" on={false} onClick={() => onRotate(-1)} title="Xoay camera sang trái (Shift+Q hoặc [)" />
          <DockButton top={322} icon="↻" k="]" on={false} onClick={() => onRotate(1)} title="Xoay camera sang phải (Shift+E hoặc ])" />
        </>
      )}
      {buildOpen && <BuildDialog v={v} starting={world.props.filter((p) => CONTENT.building.defaults?.[p.kind] && !(v.removedProps ?? []).includes(`${p.kind}@${p.x},${p.y}`)).map((p) => ({ id: `prop:${p.kind}@${p.x},${p.y}`, what: p.kind, label: CONTENT.building.defaults![p.kind].name, extra: `(${p.x}, ${p.y})` }))} onPlace={onStartPlacing} onDemolish={onDemolish} onClose={onToggleBuild} />}
      {placing && <PlacingBanner what={placing} />}
      {showMap && <MiniMap v={v} world={world} poll={skillsRef as never} />}
      {mapOpen && <FullMap v={v} world={world} poll={skillsRef as never} onClose={onToggleFullMap} />}
      {codexOpen && <CodexDialog v={v} onClose={onToggleCodex} />}
      {sheetOpen && <CharacterSheet v={v} name={social.playerName} onClose={onToggleSheet} onEquip={onEquip} onUnequip={onUnequip} onSetHotbar={onSetHotbar} onEnhance={onEnhance} onDismantle={onDismantle} onSell={onSell} />}
      {v.story.unseen && <ChapterDialog v={v} onClose={onStorySeen} />}
      {social.pen && <PenDialog v={v} pen={social.pen} onAction={social.onPenAction} onClose={social.onClosePen} />}
      {social.pond && <PondDialog v={v} pond={social.pond} onManual={social.onPondManual} onAuto={social.onPondAuto} onClose={social.onClosePond} />}
      {social.tradeOpen && <TradeDialog v={v} trading={social.trading} onClose={social.onCloseTrade} />}
      {social.beaconOpen && <BeaconDialog v={v} onContribute={social.onContribute} onClose={social.onCloseBeacon} />}
      {social.journalOpen && <JournalDialog v={v} onClose={social.onCloseJournal} />}
    </>
  );
}

function DockButton({ top, icon, k, on, onClick, title }: { top: number; icon: string; k: string; on: boolean; onClick(): void; title: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-pressed={on}
      style={{ ...panel, position: 'absolute', left: 12, top, width: 38, height: 38, fontSize: 18, cursor: 'pointer', padding: 0, opacity: on ? 1 : 0.8, zIndex: 4, boxShadow: on ? 'inset 0 0 0 1px #ffd166, 0 0 0 1px #000' : 'inset 0 0 0 1px #6b5a36, 0 0 0 1px #000' }}
    >
      {icon}
      <span style={{ position: 'absolute', right: -4, bottom: -4 }}>
        <KeyCap>{k}</KeyCap>
      </span>
    </button>
  );
}

/** Polls the canvas for cooldowns a few times a second (they change every frame; React need not). Notes when a cooldown ends, for the "ready" flash. */
function SkillBarLive({ v, skillsRef }: { v: VillageState; skillsRef: Props['skillsRef'] }) {
  const [status, setStatus] = useState<SkillStatus | null>(null);
  const readyAt = useRef<Record<string, number>>({});
  const prev = useRef<Record<string, number>>({});
  useEffect(() => {
    const id = setInterval(() => {
      const st = skillsRef.current?.skillStatus() ?? null;
      if (st) {
        const cds = { ...st.cd, dodge: st.dodgeCd };
        for (const [k, left] of Object.entries(cds)) if ((prev.current[k] ?? 0) > 0 && left <= 0) readyAt.current[k] = performance.now();
        prev.current = cds;
      }
      setStatus(st);
    }, 66);
    return () => clearInterval(id);
  }, [skillsRef]);
  return <SkillBar v={v} status={status} readyAt={readyAt.current} onUse={(id) => skillsRef.current?.useSkill(id)} onDodge={() => skillsRef.current?.dodge()} />;
}

/** "Nhựa chất nhờn 80% · Thảo dược 20%" for a monster's drop table. */
function dropText(id: string | undefined): string {
  const m = id ? CONTENT.combat.monsters[id] : undefined;
  if (!m) return '';
  return m.drops
    .slice()
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([k, ch]) => `${CONTENT.goods.get(k)?.name ?? k} ${Math.round(ch * 100)}%`)
    .join(' · ');
}

/** Shown while placing a building: what, and the keys (state on screen, see UI_RULES). */
function PlacingBanner({ what }: { what: string }) {
  const name = CONTENT.penById.get(what)?.name ?? CONTENT.building.buildables[what]?.name ?? what;
  return (
    <div style={{ position: 'absolute', left: '50%', top: 62, transform: 'translateX(-50%)', ...panel, padding: '5px 12px', fontSize: 12, display: 'flex', gap: 8, alignItems: 'center', pointerEvents: 'none', zIndex: 5 }}>
      🔨 Đặt <b style={{ color: '#ffd166' }}>{name}</b> · xanh = đặt được, đỏ = không · <KeyCap>E</KeyCap> / click đặt · <KeyCap>Esc</KeyCap> thôi
    </div>
  );
}
