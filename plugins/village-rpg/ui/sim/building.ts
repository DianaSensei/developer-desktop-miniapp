/**
 * Building: pens (coop, barn) and decorations (fence, lamp, bench, flowers)
 * placed on free land, and demolished for a part of their cost back. The
 * engine checks costs, overlaps with plots and other structures and bounds;
 * whether a tile is free ground is checked by the game map (game/building.ts)
 * before it asks.
 */
import type { Content } from './content';
import { plotAt, type VillageEvent, type VillageState } from './village';

export interface Structure {
  id: string;
  kind: string;
  x: number;
  y: number;
  /** Turned a quarter: its footprint is the content's w × h swapped. */
  r?: boolean;
}

/** The pond node id of a dug pond (ids read 'pond-…' so the fishing rules treat it as a pond). */
export const dugPondId = (structId: string): string => `pond-d${structId}`;

export type BuildAction = { kind: 'build'; what: string; x: number; y: number; /** Turn a non-square building a quarter. */ rot?: boolean } | { kind: 'demolish'; what: string; id?: string };

const MAX_COORD = 200;

/** Footprint (w × h) of anything buildable: a pen or a decoration. */
export function footprint(what: string, content: Content, rot = false): { w: number; h: number } | null {
  if (content.penById.has(what)) return { w: 2, h: 2 };
  const b = content.building.buildables[what];
  return b ? (rot ? { w: b.h, h: b.w } : { w: b.w, h: b.h }) : null;
}

/** Top-left tile of a built pen (its own spot, or the home of an older save). */
export function penSpot(s: VillageState, penId: string, content: Content): { x: number; y: number } | null {
  const pen = s.pens[penId];
  const def = content.penById.get(penId);
  if (!pen?.built || !def) return null;
  return { x: pen.x ?? def.home[0], y: pen.y ?? def.home[1] };
}

/** Rectangles of everything the player has built. */
export function builtRects(s: VillageState, content: Content): { id: string; x: number; y: number; w: number; h: number }[] {
  const out: { id: string; x: number; y: number; w: number; h: number }[] = [];
  for (const def of content.animals.pens) {
    const at = penSpot(s, def.id, content);
    if (at) out.push({ id: def.id, ...at, w: 2, h: 2 });
  }
  for (const st of s.structures) {
    const f = footprint(st.kind, content, st.r) ?? { w: 1, h: 1 };
    out.push({ id: st.id, x: st.x, y: st.y, w: f.w, h: f.h });
  }
  return out;
}

const overlap = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** Why (x, y) cannot take `what` as far as the engine can tell, or null. */
export function buildProblem(s: VillageState, what: string, x: number, y: number, content: Content, rot = false): string | null {
  const f = footprint(what, content, rot);
  if (!f) return 'Không xây được thứ này.';
  if (![x, y].every((v) => Number.isInteger(v) && v >= 0 && v < MAX_COORD)) return 'Vị trí không hợp lệ.';
  const rect = { x, y, w: f.w, h: f.h };
  if (content.building.buildables[what]?.inPlot) {
    // The auto-farm machine goes on a plot of yours, on a tile with no crop.
    for (let ty = y; ty < y + f.h; ty++) {
      for (let tx = x; tx < x + f.w; tx++) {
        const plot = plotAt(s, tx, ty);
        if (!plot || plot.tenure === 'none') return 'Máy phải đặt trong mảnh đất bạn thuê hoặc mua.';
        if (plot.tiles[(ty - plot.y0) * plot.w + (tx - plot.x0)]?.crop) return 'Ô này đang có cây.';
      }
    }
  } else {
    for (let ty = y; ty < y + f.h; ty++) for (let tx = x; tx < x + f.w; tx++) if (plotAt(s, tx, ty)) return 'Không xây lên đất ruộng.';
  }
  if (content.building.buildables[what]?.station && s.structures.some((st) => st.kind === what)) return 'Đã có công trình này (mỗi loại chỉ xây một).';
  const others = builtRects(s, content).filter((r) => r.id !== what);
  if (others.some((r) => overlap(r, rect))) return 'Chỗ này đã có công trình.';
  return null;
}

const held = (s: VillageState, k: string) => (k === 'gold' ? s.gold : (s.items[k] ?? 0));
const take = (s: VillageState, k: string, n: number) => {
  if (k === 'gold') s.gold -= n;
  else {
    s.items[k] -= n;
    if (s.items[k] === 0) delete s.items[k];
  }
};
const give = (s: VillageState, k: string, n: number) => {
  if (k === 'gold') s.gold += n;
  else s.items[k] = (s.items[k] ?? 0) + n;
};
const name = (k: string, content: Content) => (k === 'gold' ? 'vàng' : (content.goods.get(k)?.name ?? k));

/** What a demolition gives back. */
export function refundOf(cost: Record<string, number>, content: Content): Record<string, number> {
  return Object.fromEntries(Object.entries(cost).map(([k, n]) => [k, Math.floor(n * content.building.refund)]).filter(([, n]) => (n as number) > 0));
}

/** What filling in a natural pond costs. */
export const FILL_COST = { gold: 80, 'res:stone': 8 } as const;

/** Fills a pond that is part of the map (a dug one is demolished instead). Returns a refusal reason, or null. */
export function fillPondAct(s: VillageState, pond: string, content: Content): string | null {
  if (!/^pond-\d+$/.test(pond)) return 'Chỉ lấp được ao có sẵn trên bản đồ ở đây (ao đào thì dỡ).';
  if (s.filledPonds?.includes(pond)) return 'Ao này đã được lấp.';
  if (s.autoFish?.pond === pond) return 'Lưới đang giăng ở ao này: thu lưới trước khi lấp.';
  if (s.gold < FILL_COST.gold) return `Cần ${FILL_COST.gold} vàng để thuê người lấp ao.`;
  if ((s.items['res:stone'] ?? 0) < FILL_COST['res:stone']) return `Thiếu đá (cần ${FILL_COST['res:stone']}, có ${s.items['res:stone'] ?? 0}).`;
  s.gold -= FILL_COST.gold;
  s.items['res:stone'] -= FILL_COST['res:stone'];
  if (s.items['res:stone'] === 0) delete s.items['res:stone'];
  s.filledPonds = [...(s.filledPonds ?? []), pond];
  const { [pond]: _gone, ...rest } = s.nodes; // its fish go with it
  void _gone;
  s.nodes = rest;
  void content;
  return null;
}

/** Applies a build action to an already-cloned state. Returns a refusal reason, or null. */
export function buildAct(s: VillageState, action: BuildAction, content: Content, events: VillageEvent[]): string | null {
  const pen = content.penById.get(action.what);
  const deco = content.building.buildables[action.what];
  if (action.kind === 'build') {
    const rot = !!action.rot && !!deco && deco.w !== deco.h;
    const problem = buildProblem(s, action.what, action.x, action.y, content, rot);
    if (problem) return problem;
    const cost = pen ? pen.build : deco.cost;
    if (pen && s.pens[pen.id]?.built) return `${pen.name} đã xây rồi (dỡ cái cũ để xây lại chỗ khác).`;
    if (deco && s.structures.length >= content.building.maxStructures) return `Đã đủ ${content.building.maxStructures} công trình nhỏ.`;
    for (const [k, n] of Object.entries(cost)) if (held(s, k) < n) return `Thiếu ${name(k, content)} (có ${held(s, k)}, cần ${n}).`;
    for (const [k, n] of Object.entries(cost)) take(s, k, n);
    if (pen) s.pens = { ...s.pens, [pen.id]: { built: true, animals: [], x: action.x, y: action.y } };
    else s.structures = [...s.structures, { id: `${action.what}-${s.actions}`, kind: action.what, x: action.x, y: action.y, ...(rot ? { r: true } : {}) }];
    events.push({ type: 'built', what: action.what, x: action.x, y: action.y });
    return null;
  }
  // Demolish
  if (pen) {
    const ps = s.pens[pen.id];
    if (!ps?.built) return `${pen.name} chưa xây.`;
    const back = refundOf(pen.build, content);
    const kind = content.animals.animals[pen.animal];
    const animalGold = Math.floor(ps.animals.length * kind.price * content.building.refund);
    for (const [k, n] of Object.entries(back)) give(s, k, n);
    s.gold += animalGold;
    s.pens = { ...s.pens, [pen.id]: { built: false, animals: [] } };
    events.push({ type: 'demolished', what: pen.id, refund: { ...back, ...(animalGold ? { gold: (back.gold ?? 0) + animalGold } : {}) } });
    return null;
  }
  if (action.id?.startsWith('prop:')) {
    // A building that stood from the start: pull it down for part of its materials.
    const key = action.id.slice(5);
    const m = /^([a-z_]+)@(\d{1,3}),(\d{1,3})$/.exec(key);
    const def = m ? content.building.defaults?.[m[1]] : undefined;
    if (!m || !def) return 'Không dỡ được thứ này.';
    if (s.removedProps?.includes(key)) return 'Đã dỡ rồi.';
    for (const [k, n] of Object.entries(def.refund)) give(s, k, n);
    s.removedProps = [...(s.removedProps ?? []), key];
    events.push({ type: 'demolished', what: m[1], refund: { ...def.refund } });
    return null;
  }
  const st = s.structures.find((x) => x.id === action.id);
  if (!st) return 'Không có công trình này.';
  const ws = s.stations[st.kind];
  if (content.building.buildables[st.kind]?.station && ws && (ws.queue.length > 0 || Object.keys(ws.output).length > 0)) return 'Xưởng còn việc đang làm hoặc thành phẩm chưa lấy: xong hết rồi hãy phá.';
  if (content.building.buildables[st.kind]?.pond) {
    if (s.autoFish?.pond === dugPondId(st.id)) return 'Lưới đang giăng ở ao này: thu lưới trước khi lấp.';
    const { [dugPondId(st.id)]: _gone, ...rest } = s.nodes; // its fish go with it
    void _gone;
    s.nodes = rest;
  }
  const back = refundOf(content.building.buildables[st.kind]?.cost ?? {}, content);
  for (const [k, n] of Object.entries(back)) give(s, k, n);
  s.structures = s.structures.filter((x) => x !== st);
  events.push({ type: 'demolished', what: st.kind, refund: back });
  return null;
}
