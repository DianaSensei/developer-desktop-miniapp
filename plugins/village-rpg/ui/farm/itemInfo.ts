import { dismantleYield, effectTexts, enhancedStat } from '../sim/combat';
import { CONTENT, type Rarity } from '../sim/content';
import { canPlantNow, itemName, itemValue, seedKey, skillLevel, type VillageState } from '../sim/village';

const C = CONTENT;

/** One line of an item card: what it is for, or a condition (ok = met, false = not met). */
export interface InfoLine {
  label: string;
  text: string;
  ok?: boolean;
}

export interface ItemInfo {
  rarity: Rarity;
  /** The one number worth seeing first (attack, stamina, price). */
  headline: { label: string; value: string } | null;
  name: string;
  stars: number;
  kind: string;
  have: number;
  lines: InfoLine[];
  /** The item's own story, one line (goods.json `memory`). */
  memory?: string;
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
  ['gear:', 'Trang bị'],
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
  const good = C.goods.get(key);

  // Seeds: when they can be planted, how long they take, what they give.
  if (key.startsWith('seed:')) {
    const crop = C.cropById.get(key.slice(5))!;
    const now = canPlantNow(v, crop, C);
    lines.push({ label: 'Gieo', text: seasons(crop.seasons), ok: now });
    lines.push({ label: 'Lớn', text: `${Math.round(crop.growMinutes)} phút` });
    lines.push(
      crop.regrowMinutes
        ? { label: 'Thu hoạch', text: `nhiều lần: ra quả lại mỗi ${Math.round(crop.regrowMinutes)} phút, tới khi hết mùa của nó` }
        : { label: 'Thu hoạch', text: 'một lần, rồi gieo lại' },
    );
    lines.push({ label: 'Cho ra', text: `${crop.name} · giá gốc ${crop.sellPrice}` });
    lines.push(crop.rare ? { label: 'Hạt', text: 'hiếm, không bán ở quầy' } : { label: 'Mua', text: `Pell · ${crop.seedPrice} vàng/hạt` });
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

  if (good?.hp) lines.push({ label: 'Hồi máu', text: `+${good.hp} máu · phím R uống món hồi máu tốt nhất, hoặc bấm vào trong túi` });

  // Gear: stats, slot, whether it is worn.
  if (good?.gear) {
    const g = good.gear;
    const worn = v.combat.equip[g.slot] === key;
    const up = v.combat.upgrades[key] ?? 0;
    lines.push({ label: 'Chỉ số', text: `${[g.atk ? `+${enhancedStat(g.atk, up, C)} công` : '', g.def ? `+${enhancedStat(g.def, up, C)} thủ` : '', g.hp ? `+${enhancedStat(g.hp, up, C)} máu tối đa` : ''].filter(Boolean).join(' · ')}${up ? ` (tôi luyện +${up})` : ''}` });
    for (const t of effectTexts(key, C)) lines.push({ label: 'Hiệu ứng', text: t });
    const back = Object.entries(dismantleYield(v, key, C)).map(([m, n]) => `${n} ${itemName(m, C)}`).join(', ');
    if (back) lines.push({ label: 'Tách', text: `nhận ${back} (nút Tách trong bảng Nhân vật)` });
    lines.push({ label: 'Ô', text: `${{ weapon: 'Vũ khí', armor: 'Áo giáp', charm: 'Bùa' }[g.slot]}${g.type ? ` (${{ sword: 'kiếm', dagger: 'dao găm', spear: 'giáo', hammer: 'búa', blade: 'lưỡi cong' }[g.type] ?? g.type})` : ''} · mặc/cầm ở bảng Nhân vật (C)${worn ? ' · đang mặc' : ''}` });
  }

  // Monster drops.
  const droppers = Object.values(C.combat.monsters).filter((m) => m.drops.some(([k]) => k === key));
  if (droppers.length) {
    lines.push({
      label: 'Rơi từ',
      text: join(
        Object.values(C.combat.monsters)
          .map((m) => {
            const d = m.drops.find(([k]) => k === key);
            return d ? `${m.name} ${Math.round(d[1] * 100)}%${m.night ? ' (đêm)' : ''}${m.boss ? ' (boss)' : ''}` : '';
          })
          .filter(Boolean),
      ),
    });
  }
  const chestTiers = Object.values(C.combat.chests.tiers).flatMap((t) => {
    const d = t.loot.find(([k]) => k === key);
    return d ? [`${t.name} ${Math.round(d[1] * 100)}%`] : [];
  });
  if (chestTiers.length) lines.push({ label: 'Trong rương', text: join(chestTiers) });

  // Fish: when and from what level it bites.
  const fish = C.fishing.species.find((f) => f.item === key);
  if (fish) {
    const level = skillLevel(v.skills.fishing, C);
    lines.push({ label: 'Câu được', text: `${seasons(fish.seasons)}${fish.hours ? ` · ${fish.hours[0]}h–${fish.hours[1]}h` : ' · mọi giờ'}${fish.rare ? ' · hiếm (câu tay, kéo hoàn hảo dễ ra hơn)' : ''}` });
    lines.push({ label: 'Cần', text: `Câu cá cấp ${fish.minLevel}`, ok: level >= fish.minLevel });
  }

  // Animal products: where they come from.
  const fromPen = C.animals.pens.find((p) => C.animals.animals[p.animal].product === key);
  if (fromPen) {
    const a = C.animals.animals[fromPen.animal];
    lines.push({ label: 'Có từ', text: `${fromPen.name}: ${a.name.toLowerCase()} được cho ăn hôm nay → sáng mai`, ok: v.pens?.[fromPen.id]?.built });
  }

  // Where it comes from: nodes, shops, trades.
  const nodes = Object.values(C.nodeTypes).filter((n) => n.item === key && n.item !== 'fish:carp');
  if (nodes.length) lines.push({ label: 'Khai thác', text: join(nodes.map((n) => `${n.name} (${n.stamina} thể lực)`)) });
  const sells = C.shops.flatMap((sh) => sh.stock.filter((x) => x.item === key).map((x) => `${C.residentById.get(sh.npc)?.name}: ${x.price} vàng`));
  if (sells.length) lines.push({ label: 'Bán ở', text: join(sells) });
  const gets = C.barters.filter((b) => key in b.get);
  if (gets.length) lines.push({ label: 'Đổi lấy', text: join(gets.map((b) => `${C.residentById.get(b.npc)?.name} (${join(Object.entries(b.give).map(([k, n]) => `${n} ${itemName(k, C)}`))})`)) });

  // Selling: the item's own price (the market moves it day to day).
  if (/^(crop|food|res|mat|fish|animal|gear):/.test(key) && !key.startsWith('seed:')) lines.push({ label: 'Giá gốc', text: `${itemValue(key, C)} vàng · bán ở chỗ Mira` });

  // Uses: recipes, buildings, the beacon, trades.
  const recipes = C.recipes.filter((r) => Object.keys(r.inputs).some((n) => accepts(n, key)));
  if (recipes.length) lines.push({ label: 'Nấu / làm', text: join(recipes.map((r) => `${itemName(r.output, C)} (${C.stations.get(r.station)?.name})`)) });
  const madeBy = C.recipes.find((r) => r.output === key);
  if (madeBy) lines.push({ label: 'Làm ra từ', text: `${join(Object.entries(madeBy.inputs).map(([k, n]) => `${n} ${itemName(k, C)}`))} · ${C.stations.get(madeBy.station)?.name}` });
  const pens = C.animals.pens.filter((p) => !v.pens?.[p.id]?.built && p.build[key]);
  if (pens.length) lines.push({ label: 'Xây', text: join(pens.map((p) => `${p.name} cần ${p.build[key]}`)) });
  const feeds = Object.values(C.animals.animals).filter((a) => Object.keys(a.feed).some((n) => accepts(n, key)));
  if (feeds.length) lines.push({ label: 'Thức ăn', text: join(feeds.map((a) => `${a.name} (${Object.values(a.feed)[0]}/con/ngày)`)) });
  const trades = C.barters.filter((b) => Object.keys(b.give).some((n) => accepts(n, key)));
  if (trades.length) lines.push({ label: 'Đổi được', text: join(trades.map((b) => `${C.residentById.get(b.npc)?.name} → ${join(Object.entries(b.get).map(([k, n]) => `${n} ${itemName(k, C)}`))}`)) });

  if (good?.faction) {
    const f = C.factionById.get(good.faction);
    lines.push({ label: 'Phe', text: `Chỉ hội viên ${f?.name} dùng được, mất khi rời phe`, ok: v.story.flags?.faction === good.faction });
  }

  // People: who asks for it today, who loves / likes it as a gift.
  const base = key.startsWith('crop:') ? key.split(':').slice(0, 2).join(':') : key;
  const loves = C.residents.filter((r) => r.loves.includes(base)).map((r) => r.name);
  const likes = C.residents.filter((r) => r.likes.includes(base)).map((r) => r.name);
  if (loves.length || likes.length) lines.push({ label: 'Làm quà', text: join([loves.length ? `♥♥ ${loves.join(', ')}` : '', likes.length ? `♥ ${likes.join(', ')}` : '']) });

  const name = key.startsWith('seed:') ? `Hạt ${C.cropById.get(key.slice(5))?.name}` : itemName(key, C);
  let headline: ItemInfo['headline'] = null;
  if (good?.gear) {
    const up = v.combat.upgrades[key] ?? 0;
    const g = good.gear;
    headline = g.atk ? { label: 'CÔNG', value: `+${enhancedStat(g.atk, up, C)}` } : g.def ? { label: 'THỦ', value: `+${enhancedStat(g.def, up, C)}` } : g.hp ? { label: 'MÁU', value: `+${enhancedStat(g.hp, up, C)}` } : null;
  } else if (good?.stamina) headline = { label: 'THỂ LỰC', value: `+${good.stamina}` };
  else if (/^(crop|food|res|mat|fish|animal):/.test(key)) headline = { label: 'GIÁ GỐC', value: `${itemValue(key, C)}` };
  return { rarity: good?.rarity ?? 'common', headline, name, stars, kind, have: key.startsWith('seed:') ? (v.items[seedKey(key.slice(5))] ?? 0) : have, lines, memory: good?.memory };
}
