import type { Vec2 } from '../data/model';
import { ClockBar, hoverHint, HoverHint, SeedBar, ShopDialog } from './FarmHud';
import { useVillageState, type VillageApi } from './useVillage';

interface Props {
  api: VillageApi;
  selectedSeed: string | null;
  onSelectSeed(id: string): void;
  hint: { tile: Vec2; x: number; y: number } | null;
  shopOpen: boolean;
  onBuy(crop: string, qty: number): void;
  onSellAll(): void;
  onCloseShop(): void;
}

/**
 * Everything on screen that changes with the village clock. It subscribes to
 * the village store itself, so the per-second tick re-renders only this layer,
 * not the whole game screen.
 */
export function FarmLayer({ api, selectedSeed, onSelectSeed, hint, shopOpen, onBuy, onSellAll, onCloseShop }: Props) {
  const v = useVillageState(api);
  if (!v) return null;
  const text = hint ? hoverHint(v, hint.tile.x, hint.tile.y, selectedSeed) : null;
  return (
    <>
      <ClockBar v={v} />
      <SeedBar v={v} selected={selectedSeed} onSelect={onSelectSeed} />
      {hint && text && <HoverHint text={text} x={hint.x} y={hint.y} />}
      {shopOpen && <ShopDialog v={v} onBuy={onBuy} onSellAll={onSellAll} onClose={onCloseShop} />}
    </>
  );
}
