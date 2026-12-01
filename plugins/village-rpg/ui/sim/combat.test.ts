import { describe, expect, it } from 'vitest';
import { CONTENT as C } from './content';
import { attackPower, damageDealt, dismantleYield, damageTaken, effectSum, enhanceCost, maxHp, SKILL_MAX, scaleSkill, skillLevelOf, skillRows } from './combat';
import { act, advance, exploredDims, newVillage, parseVillage, type VillageState } from './village';
import { buildVillage, findPath, walkable as walkableAt } from '../game/world';
import { applyNodeStates, pickNodeSpot } from '../game/nodeSpots';
import { applyWorldState, canBuildAt } from '../game/building';

const W = buildVillage();
const fresh = (): VillageState => newVillage(C, W.parcels, 7, 1_000, W.nodes);
const advanceBy = (s: VillageState, ms: number) => advance(s, ms, C).state;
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

describe('gear effects and enhancement', () => {
  it('worn gear adds its special effects; enhancement raises stats and costs bars and gold', () => {
    let s = fresh();
    s.items['gear:iron_sword'] = 1;
    s.items['gear:wolf_coat'] = 1;
    s = must(s, { kind: 'equip', item: 'gear:iron_sword' });
    s = must(s, { kind: 'equip', item: 'gear:wolf_coat' });
    expect(effectSum(s, 'crit', C)).toBeCloseTo(0.1);
    expect(effectSum(s, 'dodge', C)).toBeCloseTo(0.08);
    const atk = attackPower(s, C);
    expect(act(s, { kind: 'enhance', item: 'gear:iron_sword' }, C)).toMatchObject({ ok: false });
    s.items['mat:iron_bar'] = 20;
    s.gold = 2000;
    const c = enhanceCost(s, 'gear:iron_sword', C)!;
    s = must(s, { kind: 'enhance', item: 'gear:iron_sword' });
    expect(s.gold).toBe(2000 - c.gold);
    expect(s.items['mat:iron_bar']).toBe(20 - c.bars);
    expect(attackPower(s, C)).toBeGreaterThan(atk);
    s.items['mat:iron_bar'] = 40;
    s.gold = 5000;
    for (let i = 0; i < 4; i++) s = must(s, { kind: 'enhance', item: 'gear:iron_sword' });
    expect(enhanceCost(s, 'gear:iron_sword', C)).toBeNull();
  });
  it('kill-heal and loot bonuses apply on a defeat; regen adds to health regeneration', () => {
    let s = fresh();
    s.items['gear:hunter_ring'] = 1;
    s = must(s, { kind: 'equip', item: 'gear:hunter_ring' });
    s.combat.hp = 10;
    s = must(s, { kind: 'defeat', monster: 'slime' });
    expect(s.combat.hp).toBe(10 + 12);
  });
});

describe('drops, zones and chests', () => {
  it('quantity ranges stay inside [min, max]; a sure drop always drops', () => {
    for (let i = 0; i < 20; i++) {
      let s = fresh();
      s.actions = i * 7;
      s = must(s, { kind: 'defeat', monster: 'ember_eater' });
      expect(s.items['res:ember_core']).toBe(1);
      expect(s.items['res:shadow_essence']).toBeGreaterThanOrEqual(3);
      expect(s.items['res:shadow_essence']).toBeLessThanOrEqual(5);
    }
  });

  it('content: every zone and chest area lies in the wilds; tiers are known', () => {
    for (const z of C.combat.zones) {
      expect(z.area[0], z.id).toBeGreaterThanOrEqual(W.wildsX);
      expect(z.area[2], z.id).toBeLessThan(W.width);
      expect(C.combat.monsters[z.monster]).toBeDefined();
    }
    for (const a of C.combat.chests.areas) {
      expect(a.area[0]).toBeGreaterThanOrEqual(W.wildsX);
      for (const id of Object.keys(a.weights)) expect(C.combat.chests.tiers[id]).toBeDefined();
    }
  });

  it('opening a chest pays gold within the tier range and may give items; opened chests are counted', () => {
    const t = C.combat.chests.tiers.gold;
    let s = fresh();
    const gold = s.gold;
    s = must(s, { kind: 'openChest', tier: 'gold' });
    expect(s.gold - gold).toBeGreaterThanOrEqual(t.gold[0]);
    expect(s.gold - gold).toBeLessThanOrEqual(t.gold[1]);
    expect(s.items['mat:iron_bar']).toBeGreaterThanOrEqual(2); // a sure drop of 2–4
    expect(s.combat.chests.gold).toBe(1);
    expect(act(s, { kind: 'openChest', tier: 'nope' }, C)).toMatchObject({ ok: false });
  });
});

describe('chapter 3', () => {
  it('runs through the hermit, the miner, the ash shrine and the swamp boss, with rewards and pages', () => {
    let s = fresh();
    s.tutorial = C.tutorial.length;
    s.beacon = { ...s.beacon, stage: 2 };
    s.story = { chapter: 2, step: 0, count: 0, unseen: null };
    s = must(s, { kind: 'talk', npc: 'hermit' });
    expect(s.items['food:heal_potion']).toBe(2);
    s = must(s, { kind: 'talk', npc: 'miner' });
    const gold = s.gold;
    s = must(s, { kind: 'visit', place: 'ash-shrine' });
    expect(s.pages).toContain('journal-6');
    expect(s.story.step).toBe(3);
    s = must(s, { kind: 'defeat', monster: 'bog_matron' });
    expect(s.pages).toContain('journal-7');
    expect(s.story.chapter).toBe(3);
    expect(s.story.unseen).toBe('ch3');
    expect(s.gold).toBeGreaterThan(gold + 500);
    expect(s.items['gear:thorn_mail']).toBeGreaterThanOrEqual(1);
  });
  it('the landmarks the story visits exist on the map', () => {
    const w = buildVillage();
    for (const ch of C.chapters) for (const st of ch.steps) if (st.check.visit) expect(w.places.some((p) => p.id === st.check.visit), st.check.visit).toBe(true);
  });
});

describe('the big map', () => {
  it('is generated the same way every time, with every region inside the map and reachable once the gates are open', () => {
    const a = buildVillage();
    const b = buildVillage();
    expect(a.props.length).toBe(b.props.length);
    expect(a.nodes.map((n) => n.id)).toEqual(b.nodes.map((n) => n.id));
    const open = { ...a, openStage: 9 };
    for (const r of C.world.regions) {
      const cx = Math.round((r.area[0] + r.area[2]) / 2);
      const cy = Math.round((r.area[1] + r.area[3]) / 2);
      // Some walkable tile in the middle of each region can be reached from the village.
      let found = false;
      for (let d = 0; d < 6 && !found; d++) for (let dy = -d; dy <= d && !found; dy++) for (let dx = -d; dx <= d && !found; dx++) {
        if (!walkableAt(open, cx + dx, cy + dy)) continue;
        found = findPath(open, a.spawn, { x: cx + dx, y: cy + dy }) !== null;
      }
      expect(found, r.id).toBe(true);
    }
  });

  it('exploring marks map cells once, ignores bad ones, and old saves keep the village known', () => {
    const w = buildVillage();
    let s = newVillage(C, w.parcels, 7, 1_000, w.nodes);
    const { cols } = exploredDims(C);
    const far = 5 * cols + 9;
    expect(s.explored[far]).toBe('0');
    s = must(s, { kind: 'explore', cells: [far, -3, 99999, 1.5] });
    expect(s.explored[far]).toBe('1');
    expect(s.explored.length).toBe(exploredDims(C).cols * exploredDims(C).rows);
    const old = JSON.parse(JSON.stringify(s));
    delete old.explored;
    const back = parseVillage(old, C);
    expect(back.explored[0]).toBe('1'); // the village
    expect(back.explored[far]).toBe('0');
  });
});

describe('building', () => {
  it('builds a pen anywhere valid, then demolishes it for half the cost back (animals too)', () => {
    const w = buildVillage();
    let s = newVillage(C, w.parcels, 7, 1_000, w.nodes);
    s.items['mat:fence'] = 10;
    s.items['mat:plank'] = 20;
    s.gold = 1000;
    applyWorldState(w, s);
    const ok = canBuildAt(w, s, 'coop', 20, 5);
    expect(ok.ok, ok.reason).toBe(true);
    s = must(s, { kind: 'build', what: 'coop', x: 20, y: 5 });
    expect(s.pens.coop).toMatchObject({ built: true, x: 20, y: 5 });
    expect(s.gold).toBe(800);
    applyWorldState(w, s);
    expect(w.blocked[5][20]).toBe(true);
    expect(canBuildAt(w, s, 'bench', 20, 5).ok).toBe(false); // occupied
    expect(act(s, { kind: 'build', what: 'coop', x: 8, y: 5 }, C)).toMatchObject({ ok: false }); // already built
    s = must(s, { kind: 'buyAnimal', pen: 'coop' });
    const gold = s.gold;
    s = must(s, { kind: 'demolish', what: 'coop' });
    expect(s.pens.coop.built).toBe(false);
    expect(s.gold).toBe(gold + 100 + Math.floor(C.animals.animals.chicken.price * C.building.refund));
    applyWorldState(w, s);
    expect(w.blocked[5][20]).toBe(false);
  });

  it('decorations: cost, no building on fields or roads, refund on demolish', () => {
    const w = buildVillage();
    let s = newVillage(C, w.parcels, 7, 1_000, w.nodes);
    s.gold = 500;
    s = must(s, { kind: 'build', what: 'flowers', x: 20, y: 5 });
    expect(s.gold).toBe(475);
    expect(s.structures).toHaveLength(1);
    expect(canBuildAt(w, s, 'fence', 7, 15).ok).toBe(false); // the home plot
    expect(canBuildAt(w, s, 'fence', 12, 5).ok).toBe(false); // the road
    expect(act(s, { kind: 'build', what: 'lamp', x: 21, y: 5 }, C)).toMatchObject({ ok: false }); // no materials
    const id = s.structures[0].id;
    s = must(s, { kind: 'demolish', what: 'flowers', id });
    expect(s.structures).toHaveLength(0);
    expect(s.gold).toBe(475 + Math.floor(25 * C.building.refund));
  });
});

describe('vanishing nodes', () => {
  it('a used-up tree disappears, comes back due after its time, and is placed near other trees', () => {
    const w = buildVillage();
    let s = newVillage(C, w.parcels, 7, 1_000, w.nodes);
    const id = 'tree-1';
    s.nodes[id] = { type: 'wood', stock: 1, regenMs: 0, exhausted: false };
    s.stamina = 100;
    s = must(s, { kind: 'gather', node: id });
    expect(s.nodes[id].gone).toBe(true);
    expect(act(s, { kind: 'gather', node: id }, C)).toMatchObject({ ok: false });
    expect(applyNodeStates(w, s.nodes)).toBe(true);
    expect(w.props.find((p) => p.id === id)!.hidden).toBe(true);
    s = advance(s, (C.nodeTypes.wood.respawnMinutes! + 1) * 60_000, C).state;
    expect(s.nodes[id].place).toBe(true);
    const at = pickNodeSpot(w, s, id, { x: 12, y: 14 }, () => 0.5)!;
    expect(at).not.toBeNull();
    expect(at.x).toBeLessThan(26); // stays in the village, not out on the empty meadow to the south
    expect(at.y).toBeLessThan(26);
    expect(w.blocked[at.y][at.x]).toBe(false);
    s = must(s, { kind: 'placeNode', node: id, x: at.x, y: at.y });
    expect(s.nodes[id].stock).toBe(C.nodeTypes.wood.stock);
    applyNodeStates(w, s.nodes);
    expect(w.blocked[at.y][at.x]).toBe(true);
    expect(w.nodes.find((n) => n.id === id)).toMatchObject(at);
  });
});

describe('workshop slots', () => {
  it('runs `slots` jobs side by side and can queue several at once', () => {
    let s = fresh();
    s.items['res:log'] = 40;
    const slots = C.stations.get('carpenter')!.slots;
    expect(slots).toBeGreaterThan(1);
    s = must(s, { kind: 'queue', station: 'carpenter', recipe: 'plank', qty: 4 });
    expect(s.stations.carpenter.queue).toHaveLength(4);
    expect(s.items['res:log']).toBe(40 - 4 * 2);
    const per = C.recipeById.get('plank')!.minutes * 60_000;
    // After one job's time, `slots` jobs are done at once; the rest are still waiting.
    const r = advanceBy(s, per);
    expect(r.stations.carpenter.queue).toHaveLength(4 - slots);
    expect(r.stations.carpenter.output['mat:plank']).toBe(slots * 2);
  });
  it('queues as many as it can when materials or room run short, and refuses when none fit', () => {
    let s = fresh();
    s.items['res:log'] = 5; // plank needs 2 logs → 2 jobs
    s = must(s, { kind: 'queue', station: 'carpenter', recipe: 'plank', qty: 9 });
    expect(s.stations.carpenter.queue).toHaveLength(2);
    s.items['res:log'] = 1;
    expect(act(s, { kind: 'queue', station: 'carpenter', recipe: 'plank', qty: 2 }, C)).toMatchObject({ ok: false });
  });
});

describe('dodge and combos', () => {
  it('the roll costs stamina and refuses when there is too little', () => {
    let s = fresh();
    const cost = C.combat.dodge.stamina;
    s = must(s, { kind: 'dodge' });
    expect(s.stamina).toBe(C.rules.stamina.max - cost);
    s.stamina = cost - 1;
    expect(act(s, { kind: 'dodge' }, C)).toMatchObject({ ok: false });
  });
  it('the combo chain has one multiplier per hit and the last hit is the strongest', () => {
    const m = C.combat.combo.mult;
    expect(m).toHaveLength(C.combat.combo.hits);
    expect(m[m.length - 1]).toBe(Math.max(...m));
  });
  it('wolves leap, wraiths shoot and bosses have an area blow (content)', () => {
    const types = (k: string) => new Set(C.combat.monsters[k].attacks.map((x) => x.type));
    expect(types('wolf').has('pounce')).toBe(true);
    expect(types('wraith').has('bolt')).toBe(true);
    expect(types('ember_eater').has('slam')).toBe(true);
    for (const k of ['alpha_wolf', 'crag_titan', 'cinder_lord']) {
      expect(C.combat.monsters[k].boss).toBe(true);
      expect(C.combat.monsters[k].enrage).toBeTruthy();
      expect(C.combat.monsters[k].attacks.length).toBeGreaterThanOrEqual(4);
    }
  });
});

describe('dismantling gear', () => {
  it('returns a share of the recipe by rarity, and only a spare piece can go', () => {
    let s = fresh();
    s.items['gear:war_hammer'] = 2;
    const back = dismantleYield(s, 'gear:war_hammer', C);
    expect(back['mat:iron_bar']).toBe(Math.floor(5 * C.combat.dismantle.ratio.epic));
    s = must(s, { kind: 'dismantle', item: 'gear:war_hammer' });
    expect(s.items['gear:war_hammer']).toBe(1);
    expect(s.items['mat:iron_bar']).toBe(back['mat:iron_bar']);
    expect(act(fresh(), { kind: 'dismantle', item: 'gear:war_hammer' }, C).ok).toBe(false);
    expect(act(fresh(), { kind: 'dismantle', item: 'res:bone' }, C).ok).toBe(false);
  });
  it('gear without a recipe returns the rarity fallback, and the last enhanced copy refunds bars', () => {
    let s = fresh();
    s.items['gear:thorn_mail'] = 1;
    s.combat = { ...s.combat, upgrades: { 'gear:thorn_mail': 2 } };
    const back = dismantleYield(s, 'gear:thorn_mail', C);
    const bars = C.combat.enhance.bars[0] + C.combat.enhance.bars[1];
    expect(back['mat:iron_bar'] ?? 0).toBeGreaterThanOrEqual(Math.floor(bars * C.combat.dismantle.enhanceRefund));
    s = must(s, { kind: 'dismantle', item: 'gear:thorn_mail' });
    expect(s.combat.upgrades['gear:thorn_mail']).toBeUndefined();
    expect(s.items['gear:thorn_mail']).toBeUndefined();
  });
  it('new weapons carry their own stats', () => {
    expect(effectSum({ ...fresh(), combat: { ...fresh().combat, equip: { weapon: 'gear:bone_dagger', armor: null, charm: null } } }, 'speed', C)).toBeGreaterThan(0);
    expect(C.goods.get('gear:war_hammer')!.gear!.effects!.knock).toBeGreaterThan(0.5);
    expect(C.goods.get('gear:hunter_spear')!.gear!.effects!.range).toBeGreaterThan(0);
  });
});

describe('combat skills', () => {
  it('need all their conditions, cost gold and items, and fill the hotbar (max 8 slots)', () => {
    let s = fresh();
    expect(act(s, { kind: 'learnSkill', skill: 'power_strike' }, C)).toMatchObject({ ok: false });
    s.skills.combat = 400;
    s.gold = 5000;
    s = must(s, { kind: 'learnSkill', skill: 'power_strike' });
    expect(s.gold).toBe(4900);
    expect(s.combat.hotbar[0]).toBe('power_strike');
    expect(act(s, { kind: 'learnSkill', skill: 'power_strike' }, C)).toMatchObject({ ok: false });
    // Kill-gated skill refuses until the kills are in.
    expect(act(s, { kind: 'learnSkill', skill: 'whirl' }, C)).toMatchObject({ ok: false });
    s.combat.kills.slime = 10;
    s.npcs.guard = { ...(s.npcs.guard ?? { talkedDay: -1, giftedDay: -1, request: null }), points: 60 };
    s = must(s, { kind: 'learnSkill', skill: 'whirl' });
    // Items are consumed.
    s.items['res:herb'] = 4;
    s = must(s, { kind: 'learnSkill', skill: 'second_wind' });
    expect(s.items['res:herb']).toBeUndefined();
    expect(C.combat.hotbarSize).toBe(8);
    expect(s.combat.hotbar).toHaveLength(8);
  });

  it('a skill sits in one slot only; using one pays stamina and refuses unlearned skills', () => {
    let s = fresh();
    s.skills.combat = 400;
    s.gold = 5000;
    s = must(s, { kind: 'learnSkill', skill: 'power_strike' });
    s = must(s, { kind: 'setHotbar', slot: 3, skill: 'power_strike' });
    expect(s.combat.hotbar[0]).toBeNull();
    expect(s.combat.hotbar[3]).toBe('power_strike');
    const before = s.stamina;
    s = must(s, { kind: 'useSkill', skill: 'power_strike' });
    expect(s.stamina).toBe(before - C.combat.skills.power_strike.stamina);
    expect(act(s, { kind: 'useSkill', skill: 'dash' }, C)).toMatchObject({ ok: false });
    expect(act(s, { kind: 'setHotbar', slot: 8, skill: null }, C)).toMatchObject({ ok: false });
  });

  it('guard reduces damage from a monster hit', () => {
    const s = fresh();
    const full = act(s, { kind: 'hurt', monster: 'wolf' }, C);
    const guarded = act(s, { kind: 'hurt', monster: 'wolf', guard: 0.6 }, C);
    expect(full.ok && guarded.ok && (guarded as { state: VillageState }).state.combat.hp > (full as { state: VillageState }).state.combat.hp).toBe(true);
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

  it('skills level up by use (1 to 10) and get stronger and quicker at each level', () => {
    let s = fresh();
    s.combat = { ...s.combat, learned: ['power_strike'], hotbar: ['power_strike', ...s.combat.hotbar.slice(1)] };
    expect(skillLevelOf(s, 'power_strike')).toBe(1);
    for (let i = 0; i < 8; i++) {
      s.stamina = C.rules.stamina.max;
      s = must(s, { kind: 'useSkill', skill: 'power_strike' });
    }
    expect(skillLevelOf(s, 'power_strike')).toBe(2);
    s.combat = { ...s.combat, skillXp: { power_strike: 9999 } };
    expect(skillLevelOf(s, 'power_strike')).toBe(SKILL_MAX);
    const base = C.combat.skills.power_strike;
    const top = scaleSkill(base, SKILL_MAX);
    expect(top.mult!).toBeGreaterThan(base.mult!);
    expect(top.cooldown).toBeLessThan(base.cooldown);
    expect(skillRows(base, 1, 10).map((r) => r.label)).toEqual(expect.arrayContaining(['Sát thương', 'Thể lực', 'Hồi chiêu', 'Tầm thi triển', 'Phạm vi']));
  });
});
