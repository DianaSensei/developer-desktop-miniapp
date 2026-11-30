import type { Vec2 } from '../data/model';
import { ClockBar, hoverHint, HoverHint, type Hint, LandDialog, MarketDialog, SeedBar, ShopDialog, WorkshopDialog } from './FarmHud';
import type { World } from '../game/world';
import { CONTENT } from '../sim/content';
import { useVillageState, type VillageApi } from './useVillage';
import { BeaconDialog, BoardDialog, BuyDialog, JournalDialog, NpcDialog, PlayerPanel, StatusPanel, TradeDialog } from './SocialHud';
import type { Trading } from './useTrading';

/** Village life dialogs (residents, notice board, beacon, journal). */
export interface SocialProps {
  playerName: string;
  npc: { id: string; line: string } | null;
  onGift(npc: string, key: string): void;
  onDeliver(npc: string): void;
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
  hint: { tile: Vec2; x: number; y: number; keyboard?: boolean } | null;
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
  onQueue(recipe: string): void;
  onCollect(): void;
  onCloseWorkshop(): void;
  onEat(key: string): void;
  social: SocialProps;
  showStatus: boolean;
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
export function FarmLayer({ api, selectedSeed, onSelectSeed, hint, shopOpen, onBuy, onCloseShop, marketOpen, onSell, onCloseMarket, landPlot, onLand, onCloseLand, world, workshop, onQueue, onCollect, onCloseWorkshop, onEat, social, showStatus, statusTop, tuned }: Props) {
  const v = useVillageState(api);
  if (!v) return null;
  const at = (p: { x: number; y: number }) => !!hint && hint.tile.x === p.x && hint.tile.y === p.y;
  const npc = hint ? world.npcs.find((n) => Math.hypot(n.x - hint.tile.x, n.y - hint.tile.y) < 0.8) : undefined;
  const res = npc ? CONTENT.residentById.get(npc.id) : undefined;
  const text: Hint | null = !hint
    ? null
    : res
      ? { act: `Nói chuyện với ${res.name}`, info: res.job }
      : at(world.beacon)
        ? v.beacon.stage >= CONTENT.beacon.stages.length
          ? { info: 'Ngọn đèn canh · đã sáng trọn vẹn' }
          : { act: 'Góp vào ngọn đèn', info: CONTENT.beacon.stages[v.beacon.stage].name }
        : at(world.board)
          ? { act: 'Xem bảng tin', info: `${CONTENT.residents.filter((r) => v.npcs[r.id]?.request).length} việc nhờ hôm nay` }
          : (hoverHint(v, hint.tile.x, hint.tile.y, selectedSeed, world.nodes, world.stations) ?? (hint.keyboard ? { act: 'Đi tới đây' } : null));
  return (
    <>
      <ClockBar v={v} tuned={tuned} />
      {showStatus && <StatusPanel v={v} top={statusTop} />}
      <PlayerPanel v={v} name={social.playerName} />
      <SeedBar v={v} selected={selectedSeed} onSelect={onSelectSeed} onEat={onEat} />
      {hint && text && <HoverHint hint={text} x={hint.x} y={hint.y} keyboard={!!hint.keyboard} />}
      {shopOpen && <ShopDialog v={v} onBuy={onBuy} onClose={onCloseShop} />}
      {marketOpen && <MarketDialog v={v} onSell={onSell} onClose={onCloseMarket} />}
      {landPlot && <LandDialog v={v} plotId={landPlot} onAction={onLand} onClose={onCloseLand} />}
      {workshop && <WorkshopDialog v={v} station={workshop} onQueue={onQueue} onCollect={onCollect} onClose={onCloseWorkshop} />}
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
          onClose={social.onCloseNpc}
        />
      )}
      {social.buyShop && <BuyDialog v={v} shop={social.buyShop} onBuy={social.onBuyItem} onClose={social.onCloseBuy} />}
      {social.boardOpen && <BoardDialog v={v} onDeliver={social.onDeliver} onTrade={social.onOpenTrade} onClose={social.onCloseBoard} />}
      {social.tradeOpen && <TradeDialog v={v} trading={social.trading} onClose={social.onCloseTrade} />}
      {social.beaconOpen && <BeaconDialog v={v} onContribute={social.onContribute} onClose={social.onCloseBeacon} />}
      {social.journalOpen && <JournalDialog v={v} onClose={social.onCloseJournal} />}
    </>
  );
}
