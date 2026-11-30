import { timeOf } from '../sim/clock';
import { CONTENT } from '../sim/content';
import { autoInterval } from '../sim/fishing';
import { beaconRemaining } from '../sim/social';
import { canPlantNow, itemName, itemValue, marketKey, priceFactor, seedKey, skillLevel, type VillageState } from '../sim/village';

const C = CONTENT;

/** One line of an item card: what it is for, or a condition (ok = met, false = not met). */
export interface InfoLine {
  label: string;
  text: string;
  ok?: boolean;
}

export interface ItemInfo {
  name: string;
  stars: number;
  kind: string;
  have: number;
  lines: InfoLine[];
}

const KIND: [string, string][] = [
  ['seed:', 'Hạt giống'],
  ['crop:', 'Nông sản'],
  ['food:', 'Món ăn'],
  ['fish:', 'Cá'],
  ['animal:', 'Sản phẩm chăn nuôi'],
  ['res:', 'Tài nguyên'],
  ['mat:', 'Vật liệu'],
  ['farm:', 'Đồ làm vườn'],
  ['tool:', 'Dụng cụ'],
];

const seasons = (list: number[]) => (list.length === 4 ? 'cả năm' : `mùa ${list.map((x) => C.rules.time.seasonNames[x]).join(', ')}`);
const join = (xs: string[]) => xs.filter(Boolean).join(', ');

/** Does a recipe / need key accept this item? ("crop:<id>" any quality, "fish:*" any fish, "food:*" any food). */
const accepts = (need: string, key: string) =>
  need === key || (need === 'fish:*' && key.startsWith('fish:')) || (need === 'food:*' && key.startsWith('food:')) || (/^crop:[^:]+$/.test(need) && key.startsWith(`${need}:`));

/**
 * Everything worth knowing about an item, for its hover card: what it does,
 * what it is used for and any condition on using it, checked against the
 * current village (season, levels, tools owned, beacon needs…).
 */
export function itemInfo(v: VillageState, key: string): ItemInfo {
  const lines: InfoLine[] = [];
  const stars = /^crop:[^:]+:([123])$/.exec(key) ? Number(key.split(':')[2]) : 0;
  const kind = KIND.find(([p]) => key.startsWith(p))?.[1] ?? 'Vật phẩm';
  const have = v.items[key] ?? 0;
  const t = timeOf(v.gameMs, C.rules);
  const good = C.goods.get(key);

  // Seeds: when they can be planted, how long they take, what they give.
  if (key.startsWith('seed:')) {
    const crop = C.cropById.get(key.slice(5))!;
    const now = canPlantNow(v, crop, C);
    lines.push({ label: 'Gieo', text: `${seasons(crop.seasons)}${now ? ' · đang đúng mùa' : ` · trái mùa (bây giờ là ${C.rules.time.seasonNames[t.season]})`}`, ok: now });
    lines.push({ label: 'Lớn', text: `${Math.round(crop.growMinutes)} phút${crop.regrowMinutes ? ` · sau đó ra lại mỗi ${Math.round(crop.regrowMinutes)} phút` : ''} · tưới để nhanh hơn` });
    lines.push({ label: 'Thu hoạch', text: `${crop.name}, bán ~${crop.sellPrice} (★ cao bán đắt hơn)` });
    lines.push({ label: 'Mua', text: `Già Pell · ${crop.seedPrice} vàng/hạt` });
  }

  if (key === C.shopRules.fertilizer.item) {
    lines.push({ label: 'Dùng', text: C.shopRules.fertilizer.text });
    lines.push({ label: 'Cách dùng', text: 'chọn trong túi đồ như hạt giống (phím số), rồi E / click vào ô đã cuốc' });
  }

  const tool = C.shopRules.tools[key];
  if (tool) {
    lines.push({ label: 'Tác dụng', text: tool.text });
    lines.push({ label: 'Trạng thái', text: have ? 'đã có · tự có tác dụng, không cần cầm' : 'chưa có · mua ở lò rèn của Borra', ok: have > 0 });
  }

  // Food: stamina.
  if (good?.stamina) lines.push({ label: 'Ăn', text: `+${good.stamina} thể lực · bấm vào món trong túi đồ, hoặc F (tự chọn món vừa đủ)` });

  // Fish: when and from what level it bites.
  const fish = C.fishing.species.find((f) => f.item === key);
  if (fish) {
    const level = skillLevel(v.skills.fishing, C);
    lines.push({ label: 'Câu được', text: `${seasons(fish.seasons)}${fish.hours ? ` · ${fish.hours[0]}h–${fish.hours[1]}h` : ' · mọi giờ'}${fish.rare ? ' · hiếm (câu tay, kéo hoàn hảo dễ ra hơn)' : ''}` });
    lines.push({ label: 'Cần', text: `Câu cá cấp ${fish.minLevel} (bạn cấp ${level})`, ok: level >= fish.minLevel });
    if (level >= fish.minLevel) lines.push({ label: 'Cần treo', text: `~${Math.round(autoInterval(level, C) / 60_000)} phút/con, ít ra cá hiếm` });
  }

  // Animal products: where they come from.
  const fromPen = C.animals.pens.find((p) => C.animals.animals[p.animal].product === key);
  if (fromPen) {
    const a = C.animals.animals[fromPen.animal];
    lines.push({ label: 'Có từ', text: `${fromPen.name}: ${a.name.toLowerCase()} được cho ăn hôm nay → sáng mai`, ok: v.pens?.[fromPen.id]?.built });
  }

  // Selling: today's price.
  if (/^(crop|food|res|mat|fish|animal):/.test(key)) {
    const base = itemValue(key, C);
    const f = priceFactor(v, marketKey(key), C);
    lines.push({ label: 'Bán', text: `Mira trả ~${Math.max(1, Math.round(base * f))} (${Math.round(f * 100)}% giá gốc ${base})` });
  }

  // Uses: recipes, buildings, the beacon, trades.
  const recipes = C.recipes.filter((r) => Object.keys(r.inputs).some((n) => accepts(n, key)));
  if (recipes.length) lines.push({ label: 'Nấu / làm', text: join(recipes.map((r) => `${itemName(r.output, C)} (${C.stations.get(r.station)?.name})`)) });
  const madeBy = C.recipes.find((r) => r.output === key);
  if (madeBy) lines.push({ label: 'Làm ra từ', text: `${join(Object.entries(madeBy.inputs).map(([k, n]) => `${n} ${itemName(k, C)}`))} · ${C.stations.get(madeBy.station)?.name}` });
  const pens = C.animals.pens.filter((p) => !v.pens?.[p.id]?.built && p.build[key]);
  if (pens.length) lines.push({ label: 'Xây', text: join(pens.map((p) => `${p.name} cần ${p.build[key]}`)) });
  const feeds = Object.values(C.animals.animals).filter((a) => Object.keys(a.feed).some((n) => accepts(n, key)));
  if (feeds.length) lines.push({ label: 'Thức ăn', text: join(feeds.map((a) => `${a.name} (${Object.values(a.feed)[0]}/con/ngày)`)) });
  const left = beaconRemaining(v, C);
  const beaconNeed = Object.entries(left).find(([k, n]) => n > 0 && accepts(k, key));
  if (beaconNeed) lines.push({ label: 'Ngọn đèn', text: `còn cần ${beaconNeed[1]}` });
  const trades = C.barters.filter((b) => Object.keys(b.give).some((n) => accepts(n, key)));
  if (trades.length) lines.push({ label: 'Đổi được', text: join(trades.map((b) => `${C.residentById.get(b.npc)?.name} → ${join(Object.entries(b.get).map(([k, n]) => `${n} ${itemName(k, C)}`))}`)) });

  // People: who asks for it today, who loves / likes it as a gift.
  const base = key.startsWith('crop:') ? key.split(':').slice(0, 2).join(':') : key;
  const asks = C.residents.filter((r) => {
    const req = v.npcs[r.id]?.request;
    return req && accepts(req.item, key);
  });
  if (asks.length) lines.push({ label: 'Đang nhờ', text: join(asks.map((r) => `${r.name} (${v.npcs[r.id].request!.qty}, +${v.npcs[r.id].request!.gold} vàng)`)), ok: true });
  const loves = C.residents.filter((r) => r.loves.includes(base)).map((r) => r.name);
  const likes = C.residents.filter((r) => r.likes.includes(base)).map((r) => r.name);
  if (loves.length || likes.length) lines.push({ label: 'Làm quà', text: join([loves.length ? `♥♥ ${loves.join(', ')}` : '', likes.length ? `♥ ${likes.join(', ')}` : '']) });

  const name = key.startsWith('seed:') ? `Hạt ${C.cropById.get(key.slice(5))?.name}` : itemName(key, C);
  return { name, stars, kind, have: key.startsWith('seed:') ? (v.items[seedKey(key.slice(5))] ?? 0) : have, lines };
}
