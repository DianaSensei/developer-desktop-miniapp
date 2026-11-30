import { describe, expect, it } from 'vitest';
import { CONTENT as C } from './content';
import { attackPower, damageDealt, damageTaken, maxHp } from './combat';
import { act, newVillage, parseVillage, type VillageState } from './village';
import { buildVillage } from '../game/world';

const W = buildVillage();
const fresh = (): VillageState => newVillage(C, W.parcels, 7, 1_000, W.nodes);
function must(s: VillageState, a: Parameters<typeof act>[1]): VillageState {
  const r = act(s, a, C);
  if (!r.ok) throw new Error(r.reason);
  return r.state;
}

describe('combat', () => {
  it('equipping gear raises attack / defence and swaps the old piece back into the bag', () => {
    let s = fresh();
    s.items['gear:wood_sword'] = 1;
    s.items['gear:iron_sword'] = 1;
    const base = attackPower(s, C);
    s = must(s, { kind: 'equip', item: 'gear:wood_sword' });
    expect(attackPower(s, C)).toBe(base + 3);
    s = must(s, { kind: 'equip', item: 'gear:iron_sword' });
    expect(s.combat.equip.weapon).toBe('gear:iron_sword');
    expect(s.items['gear:wood_sword']).toBe(1);
    expect(s.items['gear:iron_sword']).toBeUndefined();
    s.items['gear:iron_armor'] = 1;
    const hurt = damageTaken(s, 'wolf', C);
    s = must(s, { kind: 'equip', item: 'gear:iron_armor' });
    expect(damageTaken(s, 'wolf', C)).toBe(Math.max(1, hurt - 7));
    expect(damageDealt(s, 'slime', C)).toBeGreaterThan(0);
  });

  it('a defeat pays gold, may drop items and gives combat xp; bosses once a day', () => {
    let s = fresh();
    const gold = s.gold;
    s = must(s, { kind: 'defeat', monster: 'slime' });
    expect(s.gold).toBeGreaterThan(gold);
    expect(s.skills.combat).toBe(C.combat.monsters.slime.xp);
    expect(s.combat.kills.slime).toBe(1);
    s = must(s, { kind: 'defeat', monster: 'ember_eater' });
    expect(act(s, { kind: 'defeat', monster: 'ember_eater' }, C)).toMatchObject({ ok: false });
  });

  it('fainting sends you home with half health and costs a little gold', () => {
    let s = fresh();
    s.gold = 1000;
    s.combat.hp = 1;
    const r = act(s, { kind: 'hurt', monster: 'wolf' }, C);
    expect(r.ok && r.events.some((e) => e.type === 'fainted')).toBe(true);
    s = (r as { state: VillageState }).state;
    expect(s.combat.hp).toBe(Math.ceil(maxHp(s, C) / 2));
    expect(s.gold).toBe(1000 - Math.min(C.combat.faintGoldMax, 100));
  });

  it('R drinks the best healing item', () => {
    let s = fresh();
    s.combat.hp = 10;
    s.items['food:heal_potion'] = 1;
    s.items['food:herb_tea'] = 1;
    s = must(s, { kind: 'heal' });
    expect(s.items['food:heal_potion']).toBeUndefined();
    expect(s.combat.hp).toBe(10 + 45);
  });
});

describe('story', () => {
  it('chapter 2 runs from talking to Kael to defeating slimes, with step rewards', () => {
    let s = fresh();
    s.tutorial = C.tutorial.length;
    s.beacon = { ...s.beacon, stage: 1 };
    s = must(s, { kind: 'visit', place: 'nowhere' }); // any action re-checks the story
    expect(s.story.chapter).toBe(1);
    expect(s.story.unseen).toBe('ch1');
    s = must(s, { kind: 'storySeen' });
    s = must(s, { kind: 'talk', npc: 'guard' });
    expect(s.items['gear:wood_sword']).toBe(1);
    s = must(s, { kind: 'equip', item: 'gear:wood_sword' });
    expect(s.story.step).toBe(2);
    for (let i = 0; i < 3; i++) s = must(s, { kind: 'defeat', monster: 'slime' });
    expect(s.story.step).toBe(3);
    s = must(s, { kind: 'visit', place: 'camp' });
    expect(s.pages).toContain('journal-4');
  });

  it('an old save with the beacon fully lit finishes chapter 1 on load', () => {
    const s = fresh() as unknown as Record<string, unknown>;
    const old = { ...s, v: 7, tutorial: C.tutorial.length, beacon: { ...(s.beacon as object), stage: 2 } } as Record<string, unknown>;
    delete old.combat;
    delete old.story;
    const v = parseVillage(JSON.parse(JSON.stringify(old)), C);
    expect(v.story.chapter).toBe(1);
    expect(v.story.unseen).toBe('ch1');
    expect(v.skills.combat).toBe(0);
  });
});
