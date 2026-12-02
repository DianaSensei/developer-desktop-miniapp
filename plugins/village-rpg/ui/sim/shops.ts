/**
 * Residents' shops (buying from the village), trade offers (barter) and tools.
 * Pure functions over VillageState, used by village.ts.
 *
 * Stock restocks every game morning; it is tracked lazily: the counters belong
 * to `day`, and a different day means a full shelf. Buying pushes an item's
 * price up (it eases back like market prices), and every heart with the
 * shopkeeper takes a little off.
 */
import { dayIndexOf } from './clock';
import type { Content, ShopDef, WhenCond } from './content';
import { factionOf, whenHolds } from './faction';
import { hearts, holdingFor, take } from './social';
import type { VillageEvent, VillageState } from './village';

export interface ShopState {
  /** Game day the counters below belong to. */
  day: number;
  /** "<shop>:<item>" → bought today. */
  sold: Record<string, number>;
  /** Item → buy price factor (≥ 1), raised by buying, easing back to 1. */
  factor: Record<string, number>;
}

export interface BarterState {
  day: number;
  /** Offer id → times used today. */
  used: Record<string, number>;
}

export type ShopAction =
  | { kind: 'shopBuy'; shop: string; item: string; qty: number }
  | { kind: 'barter'; offer: string }
  /** Player trading: goods leave the save to back an offer (or to pay for one). */
  | { kind: 'escrow'; goods: Record<string, number> }
  /** Player trading: goods arrive from the mailbox (a trade, a cancelled offer, a refund). */
  | { kind: 'receive'; goods: Record<string, number> };

/** Whether an item key can change hands between players (tools cannot). */
export function tradable(key: string, content: Content): boolean {
  if (key === 'gold') return true;
  const m = /^(crop):([a-z0-9_]+):([123])$|^(seed):([a-z0-9_]+)$/.exec(key);
  if (m) return content.cropById.has(m[2] ?? m[5]);
  return /^(res|mat|food|farm|fish|animal):/.test(key) && content.goods.has(key);
}

function goodsProblem(goods: Record<string, number>, content: Content): string | null {
  const entries = Object.entries(goods ?? {});
  if (!entries.length || entries.length > 4) return 'Cần 1–4 loại hàng.';
  for (const [k, n] of entries) {
    if (!tradable(k, content)) return `Không trao đổi được ${k}.`;
    if (!Number.isInteger(n) || n < 1 || n > 9999) return 'Số lượng không hợp lệ.';
  }
  return null;
}

export const emptyShops = (): ShopState => ({ day: -1, sold: {}, factor: {} });
export const emptyBarter = (): BarterState => ({ day: -1, used: {} });

const today = (s: VillageState, content: Content) => dayIndexOf(s.gameMs, content.rules);

/** How many of `item` the shop still has today. */
export function stockLeft(s: VillageState, shop: ShopDef, item: string, content: Content): number {
  const st = shop.stock.find((x) => x.item === item);
  if (!st) return 0;
  const sold = s.shops.day === today(s, content) ? (s.shops.sold[`${shop.id}:${item}`] ?? 0) : 0;
  return Math.max(0, st.daily - sold);
}

/** Share taken off for hearts with the shopkeeper. */
export function heartDiscount(s: VillageState, shop: ShopDef, content: Content): number {
  return hearts(s.npcs[shop.npc]?.points ?? 0, content) * content.shopRules.heartDiscount;
}

/** Cost of buying `qty` now (each unit raises the price a little). */
export function buyQuote(s: VillageState, shop: ShopDef, item: string, qty: number, content: Content): { total: number; unit: number; factorAfter: number } {
  const st = shop.stock.find((x) => x.item === item);
  if (!st) return { total: 0, unit: 0, factorAfter: 1 };
  const { buyRisePerUnit, buyMaxFactor } = content.shopRules;
  const off = 1 - heartDiscount(s, shop, content);
  let f = s.shops.factor[item] ?? 1;
  const unit = Math.max(1, Math.round(st.price * f * off));
  let total = 0;
  for (let i = 0; i < qty; i++) {
    total += Math.max(1, Math.round(st.price * f * off));
    f = Math.min(buyMaxFactor, f * (1 + buyRisePerUnit));
  }
  return { total, unit, factorAfter: f };
}

/** Times an offer can still be used today (0 also when hearts are too low). */
export function barterLeft(s: VillageState, offerId: string, content: Content): number {
  const b = content.barterById.get(offerId);
  if (!b) return 0;
  const used = s.barter.day === today(s, content) ? (s.barter.used[offerId] ?? 0) : 0;
  return Math.max(0, b.daily - used);
}

/** Does a `when` (story flag, optionally with a value) hold? No `when`: always. */
export const whenOk = (s: VillageState, w: WhenCond | undefined, content: Content): boolean => whenHolds(s, w, content);

export const barterUnlocked = (s: VillageState, offerId: string, content: Content): boolean => {
  const b = content.barterById.get(offerId);
  return !!b && hearts(s.npcs[b.npc]?.points ?? 0, content) >= b.minHearts && whenOk(s, b.when, content);
};

/** Stamina for a job, after the best tool the player owns. */
export function toolStamina(s: VillageState, job: string, base: number, content: Content): number {
  let cost = base;
  for (const [tool, def] of Object.entries(content.shopRules.tools)) {
    if ((s.items[tool] ?? 0) < 1 || (def.faction && factionOf(s) !== def.faction)) continue;
    if (def.stamina[job] !== undefined) cost = Math.min(cost, def.stamina[job]);
    // An upgraded tool is cheaper still.
    const lvl = s.toolLevels?.[tool] ?? 0;
    const up = lvl > 0 ? def.upgrades?.[lvl - 1] : undefined;
    if (up && up.stamina[job] !== undefined) cost = Math.min(cost, up.stamina[job]);
  }
  return cost;
}

/** Extra chance of a second unit when gathering `nodeType`, from upgraded tools. */
export function toolBonus(s: VillageState, nodeType: string, content: Content): number {
  let b = 0;
  for (const [tool, def] of Object.entries(content.shopRules.tools)) {
    if ((s.items[tool] ?? 0) < 1 || !def.bonusFor?.includes(nodeType) || (def.faction && factionOf(s) !== def.faction)) continue;
    b += def.baseBonus ?? 0;
    const lvl = s.toolLevels?.[tool] ?? 0;
    if (lvl > 0) b += def.upgrades?.[lvl - 1]?.bonus ?? 0;
  }
  return b;
}

/** Eases buy prices back toward 1 over `fraction` of a game day. */
export function recoverShopPrices(s: VillageState, keep: number): void {
  for (const [k, f] of Object.entries(s.shops.factor)) {
    const next = 1 + (f - 1) * keep;
    if (next < 1.001) delete s.shops.factor[k];
    else s.shops.factor[k] = next;
  }
}

/** Applies a shop / barter action to an already-cloned state. Returns a refusal reason, or null. */
export function shopAct(s: VillageState, action: ShopAction, content: Content, events: VillageEvent[]): string | null {
  const day = today(s, content);
  if (action.kind === 'escrow' || action.kind === 'receive') {
    const problem = goodsProblem(action.goods, content);
    if (problem) return problem;
    const held = (k: string) => (k === 'gold' ? s.gold : (s.items[k] ?? 0));
    if (action.kind === 'escrow') {
      for (const [k, n] of Object.entries(action.goods)) {
        if (held(k) < n) return `Bạn không đủ ${k === 'gold' ? 'vàng' : (content.goods.get(k)?.name ?? k)} (có ${held(k)}, cần ${n}).`;
      }
    }
    const sign = action.kind === 'escrow' ? -1 : 1;
    for (const [k, n] of Object.entries(action.goods)) {
      if (k === 'gold') s.gold += sign * n;
      else {
        s.items[k] = (s.items[k] ?? 0) + sign * n;
        if (s.items[k] === 0) delete s.items[k];
      }
    }
    return null;
  }
  if (action.kind === 'shopBuy') {
    const shop = content.shopById.get(action.shop);
    const st = shop?.stock.find((x) => x.item === action.item);
    if (!shop || !st) return 'Quầy này không bán món đó.';
    if (!Number.isInteger(action.qty) || action.qty < 1 || action.qty > 99) return 'Số lượng không hợp lệ.';
    const name = content.goods.get(action.item)?.name ?? action.item;
    if (action.item.startsWith('tool:') && ((s.items[action.item] ?? 0) > 0 || action.qty > 1)) return `Bạn đã có ${name} rồi.`;
    const left = stockLeft(s, shop, action.item, content);
    if (left < action.qty) return left ? `Hôm nay chỉ còn ${left} ${name}.` : `Hôm nay hết ${name}, mai quay lại nhé.`;
    const q = buyQuote(s, shop, action.item, action.qty, content);
    if (s.gold < q.total) return `Không đủ vàng (cần ${q.total}).`;
    if (s.shops.day !== day) s.shops = { ...s.shops, day, sold: {} };
    const key = `${shop.id}:${action.item}`;
    s.shops = { ...s.shops, sold: { ...s.shops.sold, [key]: (s.shops.sold[key] ?? 0) + action.qty }, factor: { ...s.shops.factor, [action.item]: q.factorAfter } };
    s.gold -= q.total;
    s.items[action.item] = (s.items[action.item] ?? 0) + action.qty;
    events.push({ type: 'bought', shop: shop.id, item: action.item, qty: action.qty, gold: q.total });
    return null;
  }
  const b = content.barterById.get(action.offer);
  if (!b) return 'Không có lời đề nghị này.';
  const who = content.residentById.get(b.npc)?.name ?? b.npc;
  if (!barterUnlocked(s, b.id, content)) return `${who} chỉ đổi món này khi đủ ${b.minHearts} tim.`;
  if (barterLeft(s, b.id, content) < 1) return `${who} đã đổi đủ lượt hôm nay.`;
  for (const [k, n] of Object.entries(b.give)) {
    if (holdingFor(s, k) < n) return `Cần ${n} ${content.goods.get(k)?.name ?? k} để đổi.`;
  }
  for (const [k, n] of Object.entries(b.give)) take(s, k, n);
  for (const [k, n] of Object.entries(b.get)) s.items[k] = (s.items[k] ?? 0) + n;
  if (s.barter.day !== day) s.barter = { day, used: {} };
  s.barter = { ...s.barter, used: { ...s.barter.used, [b.id]: (s.barter.used[b.id] ?? 0) + 1 } };
  events.push({ type: 'bartered', npc: b.npc, offer: b.id });
  return null;
}
