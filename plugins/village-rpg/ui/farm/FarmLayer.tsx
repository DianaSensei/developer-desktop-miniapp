import type { Vec2 } from '../data/model';
import { ClockBar, hoverHint, HoverHint, LandDialog, MarketDialog, SeedBar, ShopDialog, WorkshopDialog } from './FarmHud';
import type { World } from '../game/world';
import { useVillageState, type VillageApi } from './useVillage';

interface Props {
  api: VillageApi;
  selectedSeed: string | null;
  onSelectSeed(id: string): void;
  hint: { tile: Vec2; x: number; y: number } | null;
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
}

/**
 * Everything on screen that changes with the village clock. It subscribes to
 * the village store itself, so the per-second tick re-renders only this layer,
 * not the whole game screen.
 */
export function FarmLayer({ api, selectedSeed, onSelectSeed, hint, shopOpen, onBuy, onCloseShop, marketOpen, onSell, onCloseMarket, landPlot, onLand, onCloseLand, world, workshop, onQueue, onCollect, onCloseWorkshop, onEat }: Props) {
  const v = useVillageState(api);
  if (!v) return null;
  const text = hint ? hoverHint(v, hint.tile.x, hint.tile.y, selectedSeed, world.nodes, world.stations) : null;
  return (
    <>
      <ClockBar v={v} />
      <SeedBar v={v} selected={selectedSeed} onSelect={onSelectSeed} onEat={onEat} />
      {hint && text && <HoverHint text={text} x={hint.x} y={hint.y} />}
      {shopOpen && <ShopDialog v={v} onBuy={onBuy} onClose={onCloseShop} />}
      {marketOpen && <MarketDialog v={v} onSell={onSell} onClose={onCloseMarket} />}
      {landPlot && <LandDialog v={v} plotId={landPlot} onAction={onLand} onClose={onCloseLand} />}
      {workshop && <WorkshopDialog v={v} station={workshop} onQueue={onQueue} onCollect={onCollect} onClose={onCloseWorkshop} />}
    </>
  );
}
