/**
 * Achievements: each one is a check on the save (kills, codex, buildings, gold, levels, friendships...),
 * so old saves earn them at once. Once met, an achievement stays earned (`VillageState.achieved`):
 * spending gold or pulling a building down does not take it back.
 */
import achievementsJson from '../content/achievements.json';
import type { Content } from './content';
import { hearts } from './social';
import { characterLevel, skillLevel, type VillageState } from './village';

export type AchievementCheck =
  | { kind: 'killsAny' | 'seen' | 'built' | 'gold' | 'level' | 'hearts' | 'learned'; n: number }
  | { kind: 'kills'; monster: string; n: number }
  | { kind: 'bosses'; n: number }
  | { kind: 'seenPrefix'; prefix: string; n: number }
  | { kind: 'skill'; skill: string; n: number }
  | { kind: 'heartsPeople'; n: number; hearts: number };

export interface AchievementDef {
  id: string;
  name: string;
  icon: string;
  text: string;
  check: AchievementCheck;
}
export const ACHIEVEMENTS = (achievementsJson as unknown as { achievements: AchievementDef[] }).achievements;

/** How far along an achievement is: `have` of `need`. */
export function achievementProgress(v: VillageState, def: AchievementDef, content: Content): { have: number; need: number } {
  const c = def.check;
  const need = c.kind === 'heartsPeople' ? c.n : c.n;
  const kills = Object.entries(v.combat.kills);
  let have = 0;
  switch (c.kind) {
    case 'killsAny':
      have = kills.reduce((a, [, n]) => a + n, 0);
      break;
    case 'kills':
      have = v.combat.kills[c.monster] ?? 0;
      break;
    case 'bosses':
      have = kills.filter(([id, n]) => n > 0 && content.combat.monsters[id]?.boss).length;
      break;
    case 'seen':
      have = Object.keys(v.seen).length;
      break;
    case 'seenPrefix':
      have = Object.keys(v.seen).filter((k) => k.startsWith(c.prefix)).length;
      break;
    case 'built':
      have = v.structures.length + content.animals.pens.filter((p) => v.pens[p.id]?.built).length;
      break;
    case 'gold':
      have = v.gold;
      break;
    case 'level':
      have = characterLevel(v, content);
      break;
    case 'skill':
      have = skillLevel(v.skills[c.skill as keyof typeof v.skills] ?? 0, content);
      break;
    case 'hearts':
      have = Math.max(0, ...Object.values(v.npcs).map((n) => hearts(n.points, content)));
      break;
    case 'heartsPeople':
      have = Object.values(v.npcs).filter((n) => hearts(n.points, content) >= c.hearts).length;
      break;
    case 'learned':
      have = v.combat.learned.length;
      break;
  }
  return { have: Math.min(have, need), need };
}

export const achievementDone = (v: VillageState, def: AchievementDef, content: Content): boolean => {
  const p = achievementProgress(v, def, content);
  return p.have >= p.need;
};

/** Done now, or earned earlier. */
export const achievementEarned = (v: VillageState, def: AchievementDef, content: Content): boolean => !!v.achieved?.[def.id] || achievementDone(v, def, content);

/** Records the achievements met right now (mutates `v.achieved`, replacing the object, when something is new). */
export function markAchieved(v: VillageState, content: Content): VillageState {
  let got = v.achieved;
  for (const a of ACHIEVEMENTS) if (!got?.[a.id] && achievementDone(v, a, content)) got = { ...got, [a.id]: true };
  if (got !== v.achieved) v.achieved = got;
  return v;
}
