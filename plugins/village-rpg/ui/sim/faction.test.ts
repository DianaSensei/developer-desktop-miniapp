import { describe, expect, it } from 'vitest';
import { CONTENT as C } from './content';
import { act, advance, newVillage, type VillageState } from './village';
import { buildVillage } from '../game/world';
import { dayMs } from './clock';
import { cooldownLeft, factionOf, rankOf } from './faction';
import { toolStamina } from './shops';
import { dialogueFor } from './dialogue';
import { zoneWhen } from '../game/monsters';

const W = buildVillage();
const fresh = (done: string[] = ['lamp_wake', 'lamp_lira', 'lamp_village', 'lamp_night', 'forest_mist']): VillageState => {
  const s = newVillage(C, W.parcels, 3, 1_000, W.nodes);
  s.story = { ...s.story, done };
  s.gold = 5000;
  return s;
};
const must = (s: VillageState, a: Parameters<typeof act>[1]) => {
  const r = act(s, a, C);
  if (!r.ok) throw new Error(r.reason);
  return r.state;
};
const join = (s: VillageState, id: string) => must(s, { kind: 'faction', op: 'join', id });
const withRep = (s: VillageState, rep: Record<string, number>): VillageState => ({ ...s, story: { ...s.story, rep: { dl: 0, gh: 0, hk: 0, ht: 0, ...rep } } });

describe('factions: joining', () => {
  it('a faction finds you only after its chapter, and you can be in one at a time', () => {
    const early = fresh([]);
    expect(act(early, { kind: 'faction', op: 'join', id: 'dl' }, C)).toMatchObject({ ok: false, reason: expect.stringContaining('chưa tìm tới') });
    const s = join(fresh(), 'dl');
    expect(factionOf(s)).toBe('dl');
    expect(rankOf(s, C)).toBe(1);
    expect(act(s, { kind: 'faction', op: 'join', id: 'ht' }, C)).toMatchObject({ ok: false, reason: expect.stringContaining('đang ở một phe') });
    expect(act(fresh(), { kind: 'faction', op: 'join', id: 'nope' }, C).ok).toBe(false);
  });

  it('standing sets the rank', () => {
    const s = join(fresh(), 'gh');
    expect(rankOf(withRep(s, { gh: 4 }), C)).toBe(2);
    expect(rankOf(withRep(s, { gh: 9 }), C)).toBe(3);
    expect(rankOf(withRep(s, { gh: 0 }), C)).toBe(1);
  });
});

describe('factions: leaving', () => {
  const member = () => {
    let s = withRep(join(fresh(), 'ht'), { ht: 5 });
    s = must(s, { kind: 'factionBuy', item: 'tool:master_pick' });
    s = must(s, { kind: 'factionBuy', item: 'gear:guild_ring' });
    s = must(s, { kind: 'equip', item: 'gear:guild_ring' });
    return s;
  };

  it('costs standing and every faction good, worn ones too', () => {
    const s = member();
    expect(s.combat.equip.charm).toBe('gear:guild_ring');
    const out = must(s, { kind: 'faction', op: 'leave' });
    expect(factionOf(out)).toBeNull();
    expect(out.items['tool:master_pick']).toBeUndefined();
    expect(out.combat.equip.charm).toBeUndefined();
    expect(out.story.rep?.ht).toBe(2);
    expect(act(fresh(), { kind: 'faction', op: 'leave' }, C).ok).toBe(false);
  });

  it('no faction takes you for 48 game hours, then any does', () => {
    const out = must(member(), { kind: 'faction', op: 'leave' });
    expect(act(out, { kind: 'faction', op: 'join', id: 'dl' }, C)).toMatchObject({ ok: false, reason: expect.stringContaining('giờ trong game') });
    expect(cooldownLeft(out, C)).toBe(2 * dayMs(C.rules));
    const day = advance(out, dayMs(C.rules), C).state;
    expect(cooldownLeft(day, C)).toBeGreaterThan(0);
    expect(act(day, { kind: 'faction', op: 'join', id: 'dl' }, C).ok).toBe(false);
    const later = advance(day, dayMs(C.rules) + 1000, C).state;
    expect(cooldownLeft(later, C)).toBe(0);
    expect(factionOf(join(later, 'dl'))).toBe('dl');
    expect(factionOf(join(later, 'ht'))).toBe('ht');
  });
});

describe('factions: what only members can use', () => {
  it('a faction tool works only for its members', () => {
    const base = fresh();
    base.items['tool:village_hoe'] = 1;
    expect(toolStamina(base, 'till', 2, C)).toBe(2);
    expect(toolStamina(join(base, 'dl'), 'till', 2, C)).toBe(0);
    const other = join(base, 'ht');
    other.items['tool:village_hoe'] = 1;
    expect(toolStamina(other, 'till', 2, C)).toBe(2);
  });

  it('faction gear will not be worn by a stranger, and the store sells by rank', () => {
    const s = fresh();
    s.items['gear:night_dagger'] = 1;
    expect(act(s, { kind: 'equip', item: 'gear:night_dagger' }, C)).toMatchObject({ ok: false, reason: expect.stringContaining('Hội kín') });
    const m = join(fresh(), 'hk');
    expect(act(m, { kind: 'factionBuy', item: 'gear:night_dagger' }, C)).toMatchObject({ ok: false, reason: expect.stringContaining('Kẻ giấu mặt') });
    expect(must(m, { kind: 'factionBuy', item: 'food:night_wine' }).items['food:night_wine']).toBe(1);
    const up = withRep(m, { hk: 4 });
    const bought = must(up, { kind: 'factionBuy', item: 'gear:night_dagger' });
    expect(act(bought, { kind: 'factionBuy', item: 'gear:night_dagger' }, C)).toMatchObject({ ok: false, reason: expect.stringContaining('đã có') });
    expect(act(fresh(), { kind: 'factionBuy', item: 'food:night_wine' }, C).ok).toBe(false);
  });

  it('a recipe waits for the right faction and rank', () => {
    const rc = C.recipeById.get('blessed_bread')!;
    const s = fresh();
    Object.assign(s.items, { 'food:bread': 1, 'res:herb': 2 });
    expect(act(s, { kind: 'queue', station: 'kitchen', recipe: rc.id }, C).ok).toBe(false);
    const rank1 = join(s, 'gh');
    expect(act(rank1, { kind: 'queue', station: 'kitchen', recipe: rc.id }, C).ok).toBe(false);
    expect(act(withRep(rank1, { gh: 4 }), { kind: 'queue', station: 'kitchen', recipe: rc.id }, C).ok).toBe(true);
  });

  it('the Church\'s patrols leave its own members alone', () => {
    const zone = C.combat.zones.find((z) => z.id === 'deep-patrol')!;
    expect(zoneWhen(zone.when, {})).toBe(true);
    expect(zoneWhen(zone.when, { faction: 'dl' })).toBe(true);
    expect(zoneWhen(zone.when, { faction: 'gh' })).toBe(false);
  });
});

describe('factions: errands and stories', () => {
  it('an errand takes what it asks for, pays standing (and costs a rival some), and happens once', () => {
    let s = join(fresh(), 'gh');
    s.items['res:slime_gel'] = 8;
    expect(act(s, { kind: 'factionClaim', quest: 'mud' }, C)).toMatchObject({ ok: false, reason: expect.stringContaining('Thanh Vệ') });
    s = withRep(s, { gh: 4, dl: 3 });
    s = must(s, { kind: 'factionClaim', quest: 'mud' });
    expect(s.items['res:slime_gel']).toBeUndefined();
    expect(s.story.rep).toMatchObject({ gh: 6, dl: 2 });
    expect(act(s, { kind: 'factionClaim', quest: 'mud' }, C)).toMatchObject({ ok: false, reason: expect.stringContaining('đã xong') });
    const poor = join(fresh(), 'gh');
    expect(act(poor, { kind: 'factionClaim', quest: 'tax' }, { ...C }).ok).toBe(true);
    expect(act({ ...poor, gold: 10 }, { kind: 'factionClaim', quest: 'tax' }, C).ok).toBe(false);
  });

  it('reaching the last rank takes a few errands, not an afternoon', () => {
    let s = join(fresh(), 'dl');
    s.items = { 'food:bread': 10, 'mat:plank': 15, 'food:antidote': 3 };
    for (const q of ['bread', 'roof', 'antidote', 'fund']) s = must(s, { kind: 'factionClaim', quest: q });
    expect(rankOf(s, C)).toBe(3);
  });

  it('each faction\'s leader tells its story by rank, and only to members', () => {
    for (const f of C.factions) {
      const s = join(fresh(), f.id);
      expect(dialogueFor(s, f.leader, C)?.id).toBe(`${f.id}_s1`);
      expect(dialogueFor(withRep(s, { [f.id]: 4 }), f.leader, C)?.id).toBe(`${f.id}_s1`); // the first one is still waiting to be heard
    }
    const stranger = fresh();
    expect(dialogueFor(stranger, 'isolde', C)?.id).not.toBe('gh_s1');
  });

  it('the stories can be played to their ends and each leaves a clue in the book', () => {
    for (const f of C.factions) {
      let s = withRep(join(fresh(), f.id), { [f.id]: 9 });
      for (const n of [1, 2, 3]) {
        const d = C.dialogueById.get(`${f.id}_s${n}`)!;
        let node = d.start;
        for (let g = 0; g < 8; g++) {
          const c = d.nodes[node].choices[0];
          s = must(s, { kind: 'choose', dialogue: d.id, node, choice: 0 });
          if (!c.next) break;
          node = c.next;
        }
        expect(s.story.flags?.[d.id], d.id).toBeDefined();
      }
    }
  });
});

describe('factions: combat for every faction', () => {
  it('each faction has a weapon, an armour and a charm, and two skills of its own', () => {
    for (const f of C.factions) {
      const slots = new Set(f.store.map((st) => C.goods.get(st.item)?.gear?.slot).filter(Boolean));
      expect([...slots].sort(), f.id).toEqual(['armor', 'charm', 'weapon']);
      expect(Object.values(C.combat.skills).filter((sk) => sk.faction === f.id), f.id).toHaveLength(2);
    }
  });

  it('a faction skill is learned by members of enough rank, and lost with the faction', () => {
    const skill = 'verdict'; // Church, rank 2
    let s = join(fresh(), 'gh');
    s.skills.combat = 10_000;
    expect(act(s, { kind: 'learnSkill', skill }, C)).toMatchObject({ ok: false, reason: expect.stringContaining('Thanh Vệ') });
    s = withRep(s, { gh: 4 });
    s = must(s, { kind: 'learnSkill', skill });
    expect(s.combat.learned).toContain(skill);
    expect(s.combat.hotbar).toContain(skill);
    const out = must(s, { kind: 'faction', op: 'leave' });
    expect(out.combat.learned).not.toContain(skill);
    expect(out.combat.hotbar).not.toContain(skill);
    const outsider = fresh();
    outsider.skills.combat = 10_000;
    expect(act(outsider, { kind: 'learnSkill', skill }, C).ok).toBe(false);
  });

  it('a faction weapon hits harder than a plain iron sword, and the strongest need the top rank', () => {
    const atk = (k: string) => C.goods.get(k)!.gear!.atk ?? 0;
    expect(atk('gear:owner_hammer')).toBeGreaterThan(atk('gear:iron_sword'));
    expect(atk('gear:guard_sword')).toBeGreaterThan(atk('gear:iron_sword'));
    const ht = C.factionById.get('ht')!;
    expect(ht.store.find((st) => st.item === 'gear:owner_hammer')!.rank).toBe(3);
  });
});
