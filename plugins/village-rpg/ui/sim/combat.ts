/**
 * Combat rules: health, equipment and what a fight is worth. Monsters move
 * and swing in the client (game/monsters.ts); the engine owns everything
 * that persists or can be cheated: health, damage taken (from the monster's
 * attack and the player's armour), rewards for a defeat, fainting.
 */
import { GEAR_SLOTS, type Content, type GearSlot } from './content';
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
  /** Skills on the hotbar (keys 1–8 in the wilds); null = empty slot. */
  hotbar: (string | null)[];
}

export type CombatAction =
  | { kind: 'equip'; item: string }
  | { kind: 'unequip'; slot: GearSlot }
  | { kind: 'defeat'; monster: string }
  | { kind: 'hurt'; monster: string; guard?: number }
  /** Drink / eat the item that restores the most health (R). */
  | { kind: 'heal' }
  | { kind: 'learnSkill'; skill: string }
  | { kind: 'setHotbar'; slot: number; skill: string | null }
  /** Pays a skill's stamina (and applies its heal); the client plays out the rest. */
  | { kind: 'useSkill'; skill: string };

export const emptyCombat = (content: Content): CombatState => ({
  hp: content.combat.baseHp,
  equip: { weapon: null, armor: null, charm: null },
  kills: {},
  bossDay: {},
  learned: [],
  hotbar: Array.from({ length: content.combat.hotbarSize }, () => null),
});

/** Each condition for learning a skill, met or not (for the teacher's dialog). */
export function skillConditions(s: VillageState, id: string, content: Content): { text: string; ok: boolean }[] {
  const sk = content.combat.skills[id];
  if (!sk) return [];
  const n = sk.needs;
  const out: { text: string; ok: boolean }[] = [];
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

const levelOf = (xp: number, content: Content) => Math.floor(Math.sqrt(xp / content.skills.base)) + 1;

/** Sum of a stat over worn gear. */
function gearSum(s: VillageState, stat: 'atk' | 'def' | 'hp', content: Content): number {
  let n = 0;
  for (const slot of GEAR_SLOTS) {
    const k = s.combat.equip[slot];
    if (k) n += content.goods.get(k)?.gear?.[stat] ?? 0;
  }
  return n;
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
  s.combat = { ...s.combat, hp: Math.min(max, s.combat.hp + (content.combat.regenPerMinute * ms) / 60_000) };
}

/** Applies a combat action to an already-cloned state. Returns a refusal reason, or null. */
export function combatAct(s: VillageState, action: CombatAction, content: Content, events: VillageEvent[], gainCombatXp: (xp: number) => void): string | null {
  switch (action.kind) {
    case 'equip': {
      const g = content.goods.get(action.item);
      if (!g?.gear) return 'Món này không mặc / cầm được.';
      if ((s.items[action.item] ?? 0) < 1) return `Bạn không có ${g.name}.`;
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
      const gold = Math.round(m.gold[0] + (m.gold[1] - m.gold[0]) * roll(1));
      const drops: Record<string, number> = {};
      m.drops.forEach(([k, chance, qty], i) => {
        if (roll(10 + i) < chance) drops[k] = (drops[k] ?? 0) + qty;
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
      const dmg = Math.max(1, Math.round(full * (1 - Math.min(0.9, Math.max(0, action.guard ?? 0)))));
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
      if (sk.effect === 'heal' && sk.hp) s.combat = { ...s.combat, hp: Math.min(maxHp(s, content), s.combat.hp + sk.hp) };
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
      if (!best) return 'Không có thuốc hay món nào hồi máu. Mua thuốc ở chỗ Thảo, hoặc nấu ở bếp.';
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
