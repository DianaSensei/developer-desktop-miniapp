/**
 * Animal pens: build a coop / barn once (fences, planks, stone, gold), buy
 * animals, feed them each game day and pet them. An animal fed today gives
 * its product the next morning — a second one with a chance that grows with
 * its love — waiting at the pen until collected.
 */
import type { Content } from './content';
import { hash01 } from './weather';
import type { VillageEvent, VillageState } from './village';

export interface AnimalState {
  id: string;
  kind: string;
  name: string;
  /** 0–100: petting and feeding raise it, a hungry day lowers it. */
  love: number;
  /** Game day index it was last fed / petted (-1 = never). */
  fedDay: number;
  pettedDay: number;
  /** Products waiting to be collected. */
  waiting: number;
}

export interface PenState {
  built: boolean;
  animals: AnimalState[];
  /** Top-left tile it stands on (absent: the pen's `home` in animals.json). */
  x?: number;
  y?: number;
}

export type AnimalAction =
  | { kind: 'buildPen'; pen: string }
  | { kind: 'buyAnimal'; pen: string }
  | { kind: 'feedPen'; pen: string }
  | { kind: 'petAnimal'; pen: string; animal: string }
  | { kind: 'collectPen'; pen: string };

export const emptyPens = (content: Content): Record<string, PenState> =>
  Object.fromEntries(content.animals.pens.map((p) => [p.id, { built: false, animals: [] }]));

/** Item keys a feed entry matches ("crop:<id>" = every quality, lowest first). */
const feedKeys = (key: string) => (/^crop:[^:]+$/.test(key) ? [1, 2, 3].map((st) => `${key}:${st}`) : [key]);
export const feedHeld = (s: VillageState, key: string) => feedKeys(key).reduce((a, k) => a + (s.items[k] ?? 0), 0);
function takeFeed(s: VillageState, key: string, n: number): void {
  let left = n;
  for (const k of feedKeys(key)) {
    const t = Math.min(left, s.items[k] ?? 0);
    if (!t) continue;
    s.items[k] -= t;
    if (s.items[k] === 0) delete s.items[k];
    left -= t;
  }
}

const held = (s: VillageState, key: string) => (key === 'gold' ? s.gold : feedHeld(s, key));

/** Applies an animal action to an already-cloned state. Returns a refusal reason, or null. */
export function animalAct(s: VillageState, action: AnimalAction, day: number, content: Content, events: VillageEvent[]): string | null {
  const def = content.penById.get(action.pen);
  const pen = s.pens[action.pen];
  if (!def || !pen) return 'Không có chuồng này.';
  const kind = content.animals.animals[def.animal];
  if (action.kind === 'buildPen') {
    if (pen.built) return `${def.name} đã xây rồi.`;
    for (const [k, n] of Object.entries(def.build)) {
      if (held(s, k) < n) return `Thiếu ${k === 'gold' ? 'vàng' : (content.goods.get(k)?.name ?? k)} (có ${held(s, k)}, cần ${n}).`;
    }
    for (const [k, n] of Object.entries(def.build)) {
      if (k === 'gold') s.gold -= n;
      else takeFeed(s, k, n);
    }
    s.pens = { ...s.pens, [action.pen]: { built: true, animals: [], x: pen.x, y: pen.y } };
    events.push({ type: 'penBuilt', pen: action.pen });
    return null;
  }
  if (!pen.built) return `Cần xây ${def.name} trước.`;
  const animals = pen.animals.map((a) => ({ ...a }));
  const setAnimals = () => (s.pens = { ...s.pens, [action.pen]: { ...pen, animals } });
  switch (action.kind) {
    case 'buyAnimal': {
      if (animals.length >= def.capacity) return `${def.name} đã đủ ${def.capacity} con.`;
      if (s.gold < kind.price) return `Không đủ vàng (cần ${kind.price}).`;
      s.gold -= kind.price;
      const used = new Set(animals.map((a) => a.name));
      const name = kind.names.find((n) => !used.has(n)) ?? `${kind.name} ${animals.length + 1}`;
      animals.push({ id: `${def.animal}-${s.actions}`, kind: def.animal, name, love: 0, fedDay: -1, pettedDay: -1, waiting: 0 });
      setAnimals();
      events.push({ type: 'animalBought', pen: action.pen, name });
      return null;
    }
    case 'feedPen': {
      const hungry = animals.filter((a) => a.fedDay !== day);
      if (!hungry.length) return 'Hôm nay đã cho ăn hết rồi.';
      let fed = 0;
      for (const a of hungry) {
        // Their own feed, or hay (the grass you plant) when that runs out.
        if (Object.entries(kind.feed).every(([k, n]) => feedHeld(s, k) >= n)) for (const [k, n] of Object.entries(kind.feed)) takeFeed(s, k, n);
        else if (feedHeld(s, 'res:hay') >= 1) takeFeed(s, 'res:hay', 1);
        else break;
        a.fedDay = day;
        a.love = Math.min(100, a.love + content.animals.fedLove);
        fed++;
      }
      if (!fed) {
        const [k, n] = Object.entries(kind.feed)[0];
        return `Thiếu thức ăn: mỗi con cần ${n} ${content.goods.get(k)?.name ?? content.cropById.get(k.split(':')[1])?.name ?? k}.`;
      }
      setAnimals();
      events.push({ type: 'animalsFed', pen: action.pen, count: fed });
      return null;
    }
    case 'petAnimal': {
      const a = animals.find((x) => x.id === action.animal);
      if (!a) return 'Không có con này.';
      if (a.pettedDay === day) return `${a.name} đã được vuốt ve hôm nay.`;
      a.pettedDay = day;
      a.love = Math.min(100, a.love + content.animals.petLove);
      setAnimals();
      events.push({ type: 'animalPetted', pen: action.pen, name: a.name });
      return null;
    }
    case 'collectPen': {
      const n = animals.reduce((x, a) => x + a.waiting, 0);
      if (!n) return 'Chưa có sản phẩm. Cho ăn hôm nay, sáng mai sẽ có.';
      for (const a of animals) a.waiting = 0;
      s.items[kind.product] = (s.items[kind.product] ?? 0) + n;
      setAnimals();
      events.push({ type: 'collected', pen: action.pen, item: kind.product, qty: n });
      return null;
    }
  }
}

/** New game day `day`: animals fed yesterday give their product; hungry ones lose love. */
/** Fences the player built around a pen (within `pastureRadius` tiles of it). */
export function fencesAround(s: VillageState, penId: string, content: Content): number {
  const def = content.penById.get(penId);
  const pen = s.pens[penId];
  if (!def || !pen) return 0;
  const px = (pen.x ?? def.home[0]) + 1;
  const py = (pen.y ?? def.home[1]) + 1;
  const r = content.animals.pastureRadius ?? 5;
  return s.structures.filter((st) => st.kind === 'fence' && Math.abs(st.x - px) <= r && Math.abs(st.y - py) <= r).length;
}
/** A pen fenced in well enough lets its animals roam and graze: no feeding needed. */
export const isPasture = (s: VillageState, penId: string, content: Content): boolean => fencesAround(s, penId, content) >= (content.animals.pastureFences ?? 8);

export function dailyAnimals(s: VillageState, day: number, content: Content): void {
  const r = content.animals;
  for (const [penId, pen] of Object.entries(s.pens)) {
    if (!pen.built || !pen.animals.length) continue;
    const grazing = isPasture(s, penId, content);
    const animals = pen.animals.map((a, i) => {
      const next = { ...a };
      if (grazing && a.fedDay !== day - 1) {
        // Roaming in a fenced pasture: grazing counts as a meal, and they are happy there.
        next.love = Math.min(100, a.love + Math.max(1, Math.floor(r.fedLove / 2)));
        next.waiting = Math.min(r.maxWaiting, a.waiting + 1);
      } else if (a.fedDay === day - 1) {
        const bonus = hash01(s.seed, day, i + penId.length * 31, 17) < a.love / r.bonusLoveDivisor ? 1 : 0;
        next.waiting = Math.min(r.maxWaiting, a.waiting + 1 + bonus);
      } else if (a.fedDay >= 0) next.love = Math.max(0, a.love - r.hungryLove);
      return next;
    });
    s.pens = { ...s.pens, [penId]: { ...pen, animals } };
  }
}
