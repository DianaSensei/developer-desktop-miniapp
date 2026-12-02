/**
 * Combat rules: health, equipment and what a fight is worth. Monsters move
 * and swing in the client (game/monsters.ts); the engine owns everything
 * that persists or can be cheated: health, damage taken (from the monster's
 * attack and the player's armour), rewards for a defeat, fainting.
 */
import { rankIn } from './faction';
import { GEAR_SLOTS, type CombatSkillDef, type Content, type GearEffect, type GearSlot } from './content';
import { dayIndexOf } from './clock';
import { hash01 } from './weather';
import type { VillageEvent, VillageState } from './village';

export interface CombatState {
  hp: number;
  equip: Record<GearSlot, string | null>;
  /** Monsters defeated, by monster id. */
  kills: Record<string, number>;
  /** Game day a boss was last defeated, by monster id (bosses return the next day). */
  bossDay: Record<string, number>;
  /** Combat skills learned (any number). */
  learned: string[];
  /** Enhancement level by gear item (0–enhance.max). */
  upgrades: Record<string, number>;
  /** Treasure chests opened, by tier. */
  chests: Record<string, number>;
  /** Skills on the hotbar (keys 1–8 in the wilds); null = empty slot. */
  hotbar: (string | null)[];
  /** Times each skill has been cast: its level (1–10) comes from this. */
  skillXp: Record<string, number>;
}

export type CombatAction =
  | { kind: 'equip'; item: string }
  | { kind: 'unequip'; slot: GearSlot }
  /** Breaks one spare piece of gear down into materials. */
  | { kind: 'dismantle'; item: string }
  | { kind: 'defeat'; monster: string }
  | { kind: 'hurt'; monster: string; guard?: number; mult?: number }
  /** Drink / eat the item that restores the most health (R). */
  | { kind: 'heal' }
  | { kind: 'learnSkill'; skill: string }
  | { kind: 'enhance'; item: string }
  | { kind: 'openChest'; tier: string }
  | { kind: 'setHotbar'; slot: number; skill: string | null }
  /** Pays a skill's stamina (and applies its heal); the client plays out the rest. */
  | { kind: 'useSkill'; skill: string }
  /** The roll (X): pays its stamina; the client does the movement and the invulnerability. */
  | { kind: 'dodge' };

export const emptyCombat = (content: Content): CombatState => ({
  hp: content.combat.baseHp,
  equip: { weapon: null, armor: null, charm: null },
  kills: {},
  bossDay: {},
  learned: [],
  upgrades: {},
  chests: {},
  hotbar: Array.from({ length: content.combat.hotbarSize }, () => null),
  skillXp: {},
});

export const SKILL_MAX = 10;
/** Casts at which a skill reaches each level (level 1 at 0 casts, level 10 at 240). */
const CASTS_AT = [0, 8, 20, 36, 56, 80, 110, 146, 190, 240];

export function skillLevelOf(s: VillageState, id: string): number {
  const xp = s.combat.skillXp?.[id] ?? 0;
  let lvl = 1;
  for (let i = 1; i < CASTS_AT.length; i++) if (xp >= CASTS_AT[i]) lvl = i + 1;
  return lvl;
}

/** Casts so far, the casts this level started at, and where the next level starts (null at the top). */
export function skillProgress(s: VillageState, id: string): { xp: number; from: number; to: number | null } {
  const xp = s.combat.skillXp?.[id] ?? 0;
  const lvl = skillLevelOf(s, id);
  return { xp, from: CASTS_AT[lvl - 1], to: lvl >= SKILL_MAX ? null : CASTS_AT[lvl] };
}

/** A skill at a level: +10% power per level, +5% duration, +3% reach, −3% cooldown. */
export function scaleSkill(sk: CombatSkillDef, level: number): CombatSkillDef {
  const n = Math.max(0, Math.min(SKILL_MAX, level) - 1);
  return {
    ...sk,
    mult: sk.mult === undefined ? undefined : Math.round(sk.mult * (1 + 0.1 * n) * 100) / 100,
    hp: sk.hp === undefined ? undefined : Math.round(sk.hp * (1 + 0.1 * n)),
    seconds: sk.seconds === undefined ? undefined : Math.round(sk.seconds * (1 + 0.05 * n) * 10) / 10,
    radius: sk.radius === undefined ? undefined : Math.round(sk.radius * (1 + 0.03 * n) * 10) / 10,
    tiles: sk.tiles === undefined ? undefined : Math.round(sk.tiles * (1 + 0.03 * n) * 10) / 10,
    cooldown: Math.round(sk.cooldown * (1 - 0.03 * n) * 10) / 10,
  };
}

/** How far from the hero a skill finds its target (tiles). */
export const SKILL_TARGET_RANGE = 3.8;

/**
 * What a skill does at a level, as short label/value rows for its tooltip: damage, control, heal,
 * stamina, cooldown, cast range, area of effect, and the condition to use it (rows appear only when they apply).
 */
export function skillRows(sk: CombatSkillDef, level: number, atk: number): { label: string; text: string }[] {
  const s = scaleSkill(sk, level);
  const m = s.mult ?? 1;
  const dmg = `×${m} công (≈${Math.round(atk * m)})`;
  const rows: { label: string; text: string }[] = [];
  const e = s.effect;
  if (['strike', 'stun', 'sweep', 'wave', 'lunge', 'quake', 'rend', 'execute'].includes(e)) rows.push({ label: 'Sát thương', text: dmg });
  if (e === 'parry') rows.push({ label: 'Sát thương', text: `${dmg} phản lại` });
  if (e === 'strike') rows.push({ label: 'Khống chế', text: 'đẩy lùi mạnh' });
  if (e === 'stun' || e === 'quake') rows.push({ label: 'Khống chế', text: `choáng ${s.seconds}s` });
  if (e === 'rend') rows.push({ label: 'Khống chế', text: 'chảy máu 4s' });
  if (e === 'parry') rows.push({ label: 'Khống chế', text: 'choáng kẻ đánh 1,5s' });
  if (e === 'heal') rows.push({ label: 'Hồi máu', text: `${s.hp}` });
  if (e === 'guard') rows.push({ label: 'Hiệu ứng', text: `giảm ${Math.round((s.reduce ?? 0) * 100)}% sát thương, ${s.seconds}s` });
  if (e === 'rally') rows.push({ label: 'Hiệu ứng', text: `công ×${m}, ${s.seconds}s` });
  if (e === 'frenzy') rows.push({ label: 'Hiệu ứng', text: `đánh nhanh +${Math.round((m - 1) * 100)}%, ${s.seconds}s` });
  if (e === 'dash') rows.push({ label: 'Hiệu ứng', text: 'không bị trúng đòn ~0,45s' });
  if (e === 'lunge') rows.push({ label: 'Hiệu ứng', text: 'không bị trúng đòn lúc lao' });
  rows.push({ label: 'Thể lực', text: `${s.stamina}` });
  rows.push({ label: 'Hồi chiêu', text: `${s.cooldown}s` });
  const cast = ['strike', 'stun', 'rend', 'execute'].includes(e) ? `${SKILL_TARGET_RANGE} ô (cần mục tiêu)` : e === 'dash' || e === 'lunge' ? `lao ${s.tiles} ô theo hướng đi` : e === 'wave' ? `bắn ra phía trước` : 'tại chỗ';
  rows.push({ label: 'Tầm thi triển', text: cast });
  const area = e === 'sweep' || e === 'quake' ? `vòng ${s.radius} ô quanh bạn` : e === 'wave' ? `đường dài ${s.radius} ô` : e === 'lunge' ? `đường ${s.tiles} ô, rộng ~2 ô` : ['strike', 'stun', 'rend', 'execute'].includes(e) ? '1 mục tiêu' : e === 'parry' ? 'kẻ đánh trúng đòn' : 'bản thân';
  rows.push({ label: 'Phạm vi', text: area });
  if (e === 'execute') rows.push({ label: 'Điều kiện', text: `mục tiêu dưới ${Math.round((s.below ?? 0.4) * 100)}% máu` });
  else if (['sweep', 'quake'].includes(e)) rows.push({ label: 'Điều kiện', text: 'có quái trong phạm vi' });
  return rows;
}

/** Each condition for learning a skill, met or not (for the teacher's dialog). */
export function skillConditions(s: VillageState, id: string, content: Content): { text: string; ok: boolean }[] {
  const sk = content.combat.skills[id];
  if (!sk) return [];
  const n = sk.needs;
  const out: { text: string; ok: boolean }[] = [];
  if (sk.faction) {
    const f = content.factionById.get(sk.faction);
    const rank = sk.rank ?? 1;
    out.push({ text: `Hội viên ${f?.name} bậc ${f?.ranks[rank - 1]?.name}`, ok: s.story.flags?.faction === sk.faction && rankIn(s, sk.faction, content) >= rank });
  }
  if (n.level) out.push({ text: `Chiến đấu cấp ${n.level}`, ok: levelOf(s.skills.combat, content) >= n.level });
  if (n.hearts) {
    const pts = s.npcs[content.combat.teacher]?.points ?? 0;
    out.push({ text: `${n.hearts} tim với ${content.residentById.get(content.combat.teacher)?.name}`, ok: Math.floor(pts / content.social.pointsPerHeart) >= n.hearts });
  }
  for (const [m, k] of Object.entries(n.kills ?? {})) out.push({ text: `Hạ ${k} ${content.combat.monsters[m].name} (${Math.min(k, s.combat.kills[m] ?? 0)}/${k})`, ok: (s.combat.kills[m] ?? 0) >= k });
  for (const [it, k] of Object.entries(n.items ?? {})) out.push({ text: `${k} ${content.goods.get(it)?.name ?? it}`, ok: (s.items[it] ?? 0) >= k });
  if (n.gold) out.push({ text: `${n.gold} vàng`, ok: s.gold >= n.gold });
  return out;
}

/** A quantity between `min` and `max` (inclusive) from one roll in [0, 1). */
export const rollQty = (min: number, max: number | undefined, r: number) => (max && max > min ? min + Math.floor(r * (max - min + 1)) : min);

const levelOf = (xp: number, content: Content) => Math.floor(Math.sqrt(xp / content.skills.base)) + 1;

/** A piece's stat after enhancement: +statPerLevel per level, at least +1 each. */
export function enhancedStat(base: number, level: number, content: Content): number {
  if (!base || !level) return base;
  return base + Math.max(level, Math.round(base * content.combat.enhance.statPerLevel * level));
}

/** Sum of a stat over worn gear (with enhancement). */
function gearSum(s: VillageState, stat: 'atk' | 'def' | 'hp', content: Content): number {
  let n = 0;
  for (const slot of GEAR_SLOTS) {
    const k = s.combat.equip[slot];
    if (k && (!content.goods.get(k)?.faction || content.goods.get(k)?.faction === s.story.flags?.faction)) n += enhancedStat(content.goods.get(k)?.gear?.[stat] ?? 0, s.combat.upgrades[k] ?? 0, content);
  }
  return n;
}

/** Sum of a special effect over worn gear (crit chance, thorns damage, …). */
/** Rook, if you hid him in the forest, comes along and finds more on what monsters drop. */
export const ROOK_LOOT = 0.15;
/** And throws a knife: every ROOK_EVERY seconds, at what is within ROOK_RANGE tiles, for this share of your own hit. */
export const ROOK_EVERY = 5;
export const ROOK_RANGE = 6;
export const ROOK_SHARE = 0.5;

export function effectSum(s: VillageState, effect: GearEffect, content: Content): number {
  let n = 0;
  for (const slot of GEAR_SLOTS) {
    const k = s.combat.equip[slot];
    if (k) n += content.goods.get(k)?.gear?.effects?.[effect] ?? 0;
  }
  return n;
}

/** What breaking one `item` down would return (materials, not gold), by its recipe and rarity. */
export function dismantleYield(s: VillageState, item: string, content: Content): Record<string, number> {
  const g = content.goods.get(item);
  if (!g?.gear) return {};
  const rule = content.combat.dismantle;
  const rarity = g.rarity ?? 'common';
  const out: Record<string, number> = {};
  const recipe = content.recipes.find((r) => r.output === item);
  if (recipe) {
    const ratio = rule.ratio[rarity] ?? 0.5;
    const entries = Object.entries(recipe.inputs).filter(([k]) => !k.startsWith('crop:'));
    entries.forEach(([k, n], i) => {
      const got = Math.floor(n * ratio);
      if (got > 0) out[k] = got;
      else if (i === 0 && !Object.keys(out).length) out[k] = 1;
    });
    if (!Object.keys(out).length && entries[0]) out[entries[0][0]] = 1;
  } else for (const [k, n] of Object.entries(rule.fallback[rarity] ?? {})) out[k] = n;
  // The last copy takes its enhancement with it: part of the bars come back.
  const lvl = s.combat.upgrades[item] ?? 0;
  const spare = (s.items[item] ?? 0) <= 1 && s.combat.equip[g.gear.slot] !== item;
  if (lvl > 0 && spare) {
    let bars = 0;
    for (let i = 0; i < lvl; i++) bars += content.combat.enhance.bars[i] ?? 0;
    const back = Math.floor(bars * rule.enhanceRefund);
    if (back > 0) out['mat:iron_bar'] = (out['mat:iron_bar'] ?? 0) + back;
  }
  return out;
}

/** What the next enhancement of `item` costs, or null at the maximum. */
export function enhanceCost(s: VillageState, item: string, content: Content): { bars: number; gold: number; level: number } | null {
  const lvl = s.combat.upgrades[item] ?? 0;
  const en = content.combat.enhance;
  return lvl >= en.max ? null : { bars: en.bars[lvl], gold: en.gold[lvl], level: lvl + 1 };
}

export function maxHp(s: VillageState, content: Content): number {
  const c = content.combat;
  return c.baseHp + c.hpPerLevel * (levelOf(s.skills.combat, content) - 1) + gearSum(s, 'hp', content);
}
export function attackPower(s: VillageState, content: Content): number {
  const c = content.combat;
  return c.baseAtk + c.atkPerLevel * (levelOf(s.skills.combat, content) - 1) + gearSum(s, 'atk', content);
}
export const defense = (s: VillageState, content: Content) => gearSum(s, 'def', content);

/** Damage one hit of `monster` does to the player now. */
export function damageTaken(s: VillageState, monster: string, content: Content): number {
  const m = content.combat.monsters[monster];
  return m ? Math.max(1, m.atk - defense(s, content)) : 0;
}

/** Damage one swing does to `monster`. */
export function damageDealt(s: VillageState, monster: string, content: Content): number {
  const m = content.combat.monsters[monster];
  return m ? Math.max(1, attackPower(s, content) - m.def) : 0;
}

/** Whether a boss is around today (bosses come back the day after a defeat). */
export const bossAvailable = (s: VillageState, monster: string, content: Content) =>
  (s.combat.bossDay[monster] ?? -1) !== dayIndexOf(s.gameMs, content.rules);

/** Health regained over `ms` of real time. */
export function regenHp(s: VillageState, ms: number, content: Content): void {
  const max = maxHp(s, content);
  if (s.combat.hp >= max) return;
  s.combat = { ...s.combat, hp: Math.min(max, s.combat.hp + ((content.combat.regenPerMinute + effectSum(s, 'regen', content)) * ms) / 60_000) };
}

/** Applies a combat action to an already-cloned state. Returns a refusal reason, or null. */
export function combatAct(s: VillageState, action: CombatAction, content: Content, events: VillageEvent[], gainCombatXp: (xp: number) => void): string | null {
  switch (action.kind) {
    case 'equip': {
      const g = content.goods.get(action.item);
      if (!g?.gear) return 'Món này không mặc / cầm được.';
      if ((s.items[action.item] ?? 0) < 1) return `Bạn không có ${g.name}.`;
      if (g.faction && s.story.flags?.faction !== g.faction) return `${g.name} chỉ thành viên ${content.factionById.get(g.faction)?.name ?? 'phe'} mới dùng được.`;
      const slot = g.gear.slot;
      const prev = s.combat.equip[slot];
      s.items[action.item] -= 1;
      if (s.items[action.item] === 0) delete s.items[action.item];
      if (prev) s.items[prev] = (s.items[prev] ?? 0) + 1;
      s.combat = { ...s.combat, equip: { ...s.combat.equip, [slot]: action.item } };
      s.combat.hp = Math.min(s.combat.hp, maxHp(s, content));
      events.push({ type: 'equipped', item: action.item, slot });
      return null;
    }
    case 'dismantle': {
      const g = content.goods.get(action.item);
      if (!g?.gear) return 'Món này không tách được.';
      if ((s.items[action.item] ?? 0) < 1) return `Bạn không có ${g.name} để tách (đồ đang mặc phải tháo ra trước).`;
      const back = dismantleYield(s, action.item, content);
      s.items[action.item] -= 1;
      if (s.items[action.item] === 0) {
        delete s.items[action.item];
        if (s.combat.equip[g.gear.slot] !== action.item && (s.combat.upgrades[action.item] ?? 0) > 0) {
          const { [action.item]: _gone, ...rest } = s.combat.upgrades;
          s.combat = { ...s.combat, upgrades: rest };
        }
      }
      for (const [k, n] of Object.entries(back)) s.items[k] = (s.items[k] ?? 0) + n;
      events.push({ type: 'dismantled', item: action.item, back });
      return null;
    }
    case 'unequip': {
      const prev = s.combat.equip[action.slot];
      if (!prev) return 'Ô này đang trống.';
      s.items[prev] = (s.items[prev] ?? 0) + 1;
      s.combat = { ...s.combat, equip: { ...s.combat.equip, [action.slot]: null } };
      s.combat.hp = Math.min(s.combat.hp, maxHp(s, content));
      return null;
    }
    case 'defeat': {
      const m = content.combat.monsters[action.monster];
      if (!m) return 'Không có quái này.';
      const day = dayIndexOf(s.gameMs, content.rules);
      if (m.boss) {
        if (!bossAvailable(s, action.monster, content)) return `${m.name} đã bị hạ hôm nay.`;
      }
      const roll = (salt: number) => hash01(s.seed, s.actions, salt, 23);
      const gold = Math.round((m.gold[0] + (m.gold[1] - m.gold[0]) * roll(1)) * (1 + effectSum(s, 'loot', content) + (s.story.flags?.rook_met === 'help' ? ROOK_LOOT : 0)));
      const kh = effectSum(s, 'killHeal', content);
      if (kh) s.combat = { ...s.combat, hp: Math.min(maxHp(s, content), s.combat.hp + kh) };
      const drops: Record<string, number> = {};
      m.drops.forEach(([k, chance, qty, qmax], i) => {
        if (roll(10 + i) < chance) drops[k] = (drops[k] ?? 0) + rollQty(qty, qmax, roll(40 + i));
      });
      s.gold += gold;
      for (const [k, n] of Object.entries(drops)) s.items[k] = (s.items[k] ?? 0) + n;
      s.combat = {
        ...s.combat,
        kills: { ...s.combat.kills, [action.monster]: (s.combat.kills[action.monster] ?? 0) + 1 },
        bossDay: m.boss ? { ...s.combat.bossDay, [action.monster]: day } : s.combat.bossDay,
      };
      events.push({ type: 'defeated', monster: action.monster, gold, drops });
      gainCombatXp(m.xp);
      return null;
    }
    case 'hurt': {
      const full = damageTaken(s, action.monster, content);
      if (!full) return 'Không có quái này.';
      const dmg = Math.max(1, Math.round(full * Math.min(3, Math.max(0.1, action.mult ?? 1)) * (1 - Math.min(0.9, Math.max(0, action.guard ?? 0)))));
      const hp = s.combat.hp - dmg;
      if (hp > 0) {
        s.combat = { ...s.combat, hp };
        events.push({ type: 'hurt', monster: action.monster, dmg });
        return null;
      }
      // Fainted: carried home by the guard, half health, a share of gold lost.
      const lost = Math.min(content.combat.faintGoldMax, Math.floor(s.gold * content.combat.faintGoldShare));
      s.gold -= lost;
      s.combat = { ...s.combat, hp: Math.ceil(maxHp(s, content) / 2) };
      events.push({ type: 'fainted', monster: action.monster, goldLost: lost });
      return null;
    }
    case 'openChest': {
      const t = content.combat.chests.tiers[action.tier];
      if (!t) return 'Không có loại rương này.';
      const roll = (salt: number) => hash01(s.seed, s.actions, salt, 37);
      const gold = Math.round((t.gold[0] + (t.gold[1] - t.gold[0]) * roll(1)) * (1 + effectSum(s, 'loot', content)));
      const items: Record<string, number> = {};
      t.loot.forEach(([k, chance, qty, qmax], i) => {
        if (roll(10 + i) < chance) items[k] = (items[k] ?? 0) + rollQty(qty, qmax, roll(60 + i));
      });
      s.gold += gold;
      for (const [k, n] of Object.entries(items)) s.items[k] = (s.items[k] ?? 0) + n;
      s.combat = { ...s.combat, chests: { ...s.combat.chests, [action.tier]: (s.combat.chests[action.tier] ?? 0) + 1 } };
      events.push({ type: 'chestOpened', tier: action.tier, gold, items });
      return null;
    }
    case 'enhance': {
      const g = content.goods.get(action.item)?.gear;
      if (!g) return 'Món này không tôi luyện được.';
      const worn = s.combat.equip[g.slot] === action.item;
      if (!worn && (s.items[action.item] ?? 0) < 1) return 'Bạn không có món này.';
      const cost = enhanceCost(s, action.item, content);
      if (!cost) return 'Đã tôi luyện tối đa.';
      if ((s.items['mat:iron_bar'] ?? 0) < cost.bars) return `Thiếu thỏi sắt (cần ${cost.bars}).`;
      if (s.gold < cost.gold) return `Thiếu vàng (cần ${cost.gold}).`;
      s.items['mat:iron_bar'] -= cost.bars;
      if (s.items['mat:iron_bar'] === 0) delete s.items['mat:iron_bar'];
      s.gold -= cost.gold;
      s.combat = { ...s.combat, upgrades: { ...s.combat.upgrades, [action.item]: cost.level } };
      events.push({ type: 'enhanced', item: action.item, level: cost.level });
      return null;
    }
    case 'learnSkill': {
      const sk = content.combat.skills[action.skill];
      if (!sk) return 'Không có kỹ năng này.';
      if (s.combat.learned.includes(action.skill)) return `Bạn đã biết ${sk.name}.`;
      const missing = skillConditions(s, action.skill, content).find((c) => !c.ok);
      if (missing) return `Chưa đủ điều kiện: ${missing.text}.`;
      if (sk.needs.gold) s.gold -= sk.needs.gold;
      for (const [k, n] of Object.entries(sk.needs.items ?? {})) {
        s.items[k] -= n;
        if (s.items[k] === 0) delete s.items[k];
      }
      const hotbar = [...s.combat.hotbar];
      const free = hotbar.indexOf(null);
      if (free >= 0) hotbar[free] = action.skill;
      s.combat = { ...s.combat, learned: [...s.combat.learned, action.skill], hotbar };
      events.push({ type: 'skillLearned', skill: action.skill, slot: free });
      return null;
    }
    case 'setHotbar': {
      if (!Number.isInteger(action.slot) || action.slot < 0 || action.slot >= content.combat.hotbarSize) return 'Ô phím tắt không hợp lệ.';
      if (action.skill !== null && !s.combat.learned.includes(action.skill)) return 'Bạn chưa học kỹ năng này.';
      // A skill sits in one slot only: moving it clears the old one.
      const hotbar = s.combat.hotbar.map((x) => (x === action.skill ? null : x));
      hotbar[action.slot] = action.skill;
      s.combat = { ...s.combat, hotbar };
      return null;
    }
    case 'useSkill': {
      const sk = content.combat.skills[action.skill];
      if (!sk || !s.combat.learned.includes(action.skill)) return 'Bạn chưa học kỹ năng này.';
      if (s.stamina < sk.stamina) return `Không đủ thể lực cho ${sk.name} (cần ${sk.stamina}).`;
      s.stamina -= sk.stamina;
      const before = skillLevelOf(s, action.skill);
      const scaled = scaleSkill(sk, before);
      if (sk.effect === 'heal' && scaled.hp) s.combat = { ...s.combat, hp: Math.min(maxHp(s, content), s.combat.hp + scaled.hp) };
      s.combat = { ...s.combat, skillXp: { ...s.combat.skillXp, [action.skill]: (s.combat.skillXp[action.skill] ?? 0) + 1 } };
      const after = skillLevelOf(s, action.skill);
      if (after > before) events.push({ type: 'skillLevel', skill: action.skill, level: after });
      return null;
    }
    case 'dodge': {
      const d = content.combat.dodge;
      if (s.stamina < d.stamina) return `Không đủ thể lực để lăn (cần ${d.stamina}).`;
      s.stamina -= d.stamina;
      return null;
    }
    case 'heal': {
      const max = maxHp(s, content);
      if (s.combat.hp >= max) return 'Máu đang đầy.';
      let best: string | null = null;
      let bestHp = 0;
      for (const [k, n] of Object.entries(s.items)) {
        const hp = content.goods.get(k)?.hp ?? 0;
        if (n > 0 && hp > bestHp) (best = k), (bestHp = hp);
      }
      if (!best) return 'Không có thuốc hay món nào hồi máu. Mua thuốc ở chỗ Thessa, hoặc nấu ở bếp.';
      s.items[best] -= 1;
      if (s.items[best] === 0) delete s.items[best];
      const gained = Math.min(bestHp, max - s.combat.hp);
      s.combat = { ...s.combat, hp: s.combat.hp + gained };
      const st = content.goods.get(best)?.stamina ?? 0;
      if (st) s.stamina = Math.min(content.rules.stamina.max, s.stamina + st);
      events.push({ type: 'healed', key: best, hp: gained });
      return null;
    }
  }
}

const pct = (x: number) => `${Math.round(x * 100)}%`;
/** Short Vietnamese text for each special effect of a piece of gear. */
export function effectTexts(key: string, content: Content): string[] {
  const e = content.goods.get(key)?.gear?.effects;
  if (!e) return [];
  const out: string[] = [];
  if (e.crit) out.push(`${pct(e.crit)} chí mạng (×2)`);
  if (e.critDmg) out.push(`chí mạng gây thêm ${pct(e.critDmg)} sát thương`);
  if (e.speed) out.push(`${e.speed > 0 ? '+' : '−'}${pct(Math.abs(e.speed))} tốc độ đánh`);
  if (e.range) out.push(`${e.range > 0 ? '+' : '−'}${Math.abs(e.range)} ô tầm đánh`);
  if (e.accuracy) out.push(`+${pct(e.accuracy)} chính xác`);
  if (e.bleed) out.push(`${pct(e.bleed)} gây chảy máu`);
  if (e.knock) out.push(`+${pct(e.knock)} đẩy lùi`);
  if (e.burn) out.push(`thiêu ${e.burn}/giây trong 4 giây`);
  if (e.dodge) out.push(`${pct(e.dodge)} né đòn`);
  if (e.thorns) out.push(`phản ${e.thorns} sát thương`);
  if (e.regen) out.push(`hồi ${e.regen} máu/phút`);
  if (e.killHeal) out.push(`hồi ${e.killHeal} máu khi hạ quái`);
  if (e.loot) out.push(`+${pct(e.loot)} vàng từ quái`);
  if (e.warm) out.push(`chống lạnh ${e.warm}°C`);
  if (e.cool) out.push(`chống nóng ${e.cool}°C`);
  return out;
}
