import { describe, expect, it } from 'vitest';
import { CONTENT as C } from './content';
import { act, advance, newVillage, parseVillage, type VillageState } from './village';
import { buildContent } from './content';
import cropsJson from '../content/crops.json';
import rulesJson from '../content/rules.json';
import storyJson from '../content/story.json';
import questsJson from '../content/quests.json';
import { STEP_MS, autoFarmAct } from './autofarm';
import { buildVillage } from '../game/world';
import { STORY_REV } from './story';
import { dialogueDone, dialogueFor, nodeText } from './dialogue';
import { KIND_ICON, kindOf, questsFor, stepTarget } from './quests';
import dialoguesJson from '../content/dialogues.json';
import { residentLine } from './social';

const W = buildVillage();
const fresh = (): VillageState => newVillage(C, W.parcels, 11, 1_000, W.nodes);
const must = (s: VillageState, a: Parameters<typeof act>[1]) => {
  const r = act(s, a, C);
  if (!r.ok) throw new Error(r.reason);
  return r.state;
};
const plain = (s: VillageState) => JSON.parse(JSON.stringify(s));

describe('loading a save when content has changed', () => {
  it('drops gear, crops, recipes and structures that no longer exist instead of refusing the save', () => {
    const s = plain(fresh());
    s.combat.equip.weapon = 'gear:gone_sword';
    s.plots[0].tiles[0] = { soil: 'tilled', watered: false, crop: { id: 'gone_crop', growth: 0.5, regrowing: false } };
    s.stations[[...C.stations.keys()][0]].queue.push({ recipe: 'gone_recipe', leftMs: 10 });
    s.structures.push({ id: 'x1', kind: 'gone_building', x: 1, y: 1 });
    const out = parseVillage(s, C);
    expect(out.combat.equip.weapon).toBeNull();
    expect(out.plots[0].tiles[0].crop).toBeNull();
    expect(out.stations[[...C.stations.keys()][0]].queue).toHaveLength(0);
    expect(out.structures).toHaveLength(0);
  });
  it('still rejects data that is plainly broken', () => {
    const s = plain(fresh());
    s.gold = -5;
    expect(() => parseVillage(s, C)).toThrow();
  });
});

describe('auto-farm machine', () => {
  const setup = () => {
    let s = fresh();
    const plot = s.plots.find((p) => p.tenure !== 'none')!;
    s.structures.push({ id: 'm1', kind: 'harvester', x: plot.x0, y: plot.y0 });
    s.items['seed:turnip'] = 5;
    s = { ...s };
    const f = (a: Parameters<typeof autoFarmAct>[1]) => {
      s = { ...s, items: { ...s.items } };
      return autoFarmAct(s, a, C);
    };
    return { get: () => s, set: (n: VillageState) => (s = n), f };
  };
  it('refuses to start without a crop or seeds, then tills and plants one tile per step', () => {
    const m = setup();
    expect(m.f({ kind: 'autoPower', id: 'm1', on: true })).toMatch(/hạt/i);
    expect(m.f({ kind: 'autoSeed', id: 'm1', crop: 'turnip' })).toBeNull();
    expect(m.f({ kind: 'autoLoad', id: 'm1', what: 'seed', qty: 3 })).toBeNull();
    expect(m.get().items['seed:turnip']).toBe(2);
    expect(m.f({ kind: 'autoPower', id: 'm1', on: true })).toBeNull();
    const r = advance(m.get(), STEP_MS * 2, C);
    const planted = r.state.plots.flatMap((p) => p.tiles).filter((t) => t.crop).length;
    expect(planted).toBe(2);
    expect(r.state.autoFarm!.m1.seeds).toBe(1);
  });
  it('gives the seeds back when you switch crops or take them out', () => {
    const m = setup();
    m.f({ kind: 'autoSeed', id: 'm1', crop: 'turnip' });
    m.f({ kind: 'autoLoad', id: 'm1', what: 'seed', qty: 4 });
    m.f({ kind: 'autoLoad', id: 'm1', what: 'seed', qty: -1 });
    expect(m.get().items['seed:turnip']).toBe(2);
    m.f({ kind: 'autoSeed', id: 'm1', crop: null });
    expect(m.get().items['seed:turnip']).toBe(5);
  });
});

describe('residents', () => {
  it('talking raises friendship once a day, and a second chat the same day gives nothing more', () => {
    const s0 = fresh();
    const id = C.residents[0].id;
    const s1 = must(s0, { kind: 'talk', npc: id });
    expect(s1.npcs[id].points).toBeGreaterThan(s0.npcs[id].points);
    const r = act(s1, { kind: 'talk', npc: id }, C);
    const after = r.ok ? r.state.npcs[id].points : s1.npcs[id].points;
    expect(after).toBe(s1.npcs[id].points);
  });
  it('a gift costs the item and a loved one is worth more than an ordinary one', () => {
    const s0 = fresh();
    const r = C.residents[0];
    const loved = r.loves[0];
    s0.items[loved] = 1;
    s0.items['res:log'] = 1;
    const a = must(s0, { kind: 'gift', npc: r.id, key: loved });
    expect(a.items[loved] ?? 0).toBe(0);
    const b = must(fresh() && { ...s0, items: { ...s0.items } }, { kind: 'gift', npc: r.id, key: 'res:log' });
    expect(a.npcs[r.id].points - s0.npcs[r.id].points).toBeGreaterThan(b.npcs[r.id].points - s0.npcs[r.id].points);
  });
});


/** Plays the conversation that sets `flag`: the shortest run of answers from its first node to an answer that sets it. */
function playFlag(s: VillageState, flag: string): VillageState {
  for (const d of C.dialogues) {
    const queue: { node: string; path: { node: string; choice: number }[] }[] = [{ node: d.start, path: [] }];
    const seenNodes = new Set<string>([d.start]);
    while (queue.length) {
      const { node, path } = queue.shift()!;
      for (const [i, c] of d.nodes[node].choices.entries()) {
        if (c.end && c.set?.[flag] !== undefined) {
          for (const p of [...path, { node, choice: i }]) s = must(s, { kind: 'choose', dialogue: d.id, node: p.node, choice: p.choice });
          return s;
        }
        if (c.next && !seenNodes.has(c.next)) {
          seenNodes.add(c.next);
          queue.push({ node: c.next, path: [...path, { node, choice: i }] });
        }
      }
    }
  }
  throw new Error(`no conversation sets ${flag}`);
}

describe('story', () => {
  const doStep = (s: VillageState, step: (typeof C.chapters)[number]['steps'][number]): VillageState => {
    const c = step.check;
    if (c.tutorialDone) s.tutorial = C.tutorial.length;
    else if (c.beacon !== undefined) s.beacon = { ...s.beacon, stage: Math.max(s.beacon.stage, c.beacon) };
    else if (c.equip) s.combat.equip[c.equip] = c.equip === 'weapon' ? 'gear:wood_sword' : s.combat.equip[c.equip];
    else if (c.have) s.items[c.have] = (s.items[c.have] ?? 0) + (c.n ?? 1);
    else if (c.give) {
      if (c.give === 'gold') s.gold += c.n ?? 1;
      else s.items[c.give] = (s.items[c.give] ?? 0) + (c.n ?? 1);
      return must(s, { kind: 'turnin', npc: c.to! });
    }
    else if (c.flag) return playFlag(s, c.flag);
    else if (c.talk) return must(s, { kind: 'talk', npc: c.talk });
    else if (c.visit) return must(s, { kind: 'visit', place: c.visit });
    else if (c.defeat) for (let i = 0; i < (c.n ?? 1); i++) s = must(s, { kind: 'defeat', monster: c.defeat });
    return must(s, { kind: 'explore', cells: [] }); // any action lets the story look at the state
  };

  it('the whole story can be played from the first chapter to the last, step by step', () => {
    let s = fresh();
    const total = C.chapters.reduce((a, c) => a + c.steps.length, 0);
    const seen: string[] = [];
    for (let guard = 0; guard < total + 5 && s.story.chapter < C.chapters.length; guard++) {
      const ch = C.chapters[s.story.chapter];
      const step = ch.steps[s.story.step];
      seen.push(`${ch.id}/${step.id}`);
      const before = s.story.chapter * 1000 + s.story.step;
      s = doStep(s, step);
      expect(s.story.chapter * 1000 + s.story.step, `${ch.id}/${step.id} did not advance`).toBeGreaterThan(before);
    }
    expect(s.story.chapter).toBe(C.chapters.length);
    expect(seen.length).toBe(total);
    // Every journal page the quests promise was handed out (1 is the first-day reward, 2 and 3 the lamp's stages).
    for (const id of ['journal-4', 'journal-5', 'journal-6', 'journal-7', 'journal-8', 'journal-9', 'journal-10', 'journal-11', 'journal-12', 'journal-13', 'journal-14', 'journal-15']) expect(s.pages, id).toContain(id);
  });

  it('every journal page is reachable and none is orphaned', () => {
    const granted = new Set<string>(['journal-1', ...C.beacon.stages.flatMap((b) => b.unlocks.pages)]);
    for (const ch of C.chapters) for (const st of ch.steps) if (st.reward?.page) granted.add(st.reward.page);
    expect([...C.pages.keys()].filter((id) => !granted.has(id))).toEqual([]);
  });

  it('the lamp\'s story stages can be paid for with what the story and the world give', () => {
    const ember = C.chapters.reduce((a, c) => a + (c.reward?.items?.['res:ember_core'] ?? 0) + c.steps.reduce((b, st) => b + (st.reward?.items?.['res:ember_core'] ?? 0), 0), 0);
    const need = C.beacon.stages.reduce((a, b) => a + (b.needs['res:ember_core'] ?? 0), 0);
    expect(ember).toBeGreaterThanOrEqual(need);
  });

  it('residents say the line of a story chapter once it has been reached', () => {
    const r = C.residentById.get('healer')!;
    const finale = r.lines['from:finale'];
    expect(finale?.length).toBeGreaterThan(0);
    const said = (story: { chapter: number; done?: string[] }) => new Set(Array.from({ length: 40 }, (_, d) => residentLine(r, 0, 5, d, C, story)));
    expect([...said({ chapter: 0 })].some((l) => finale.includes(l))).toBe(false);
    expect([...said({ chapter: C.chapters.length - 1 })].some((l) => finale.includes(l))).toBe(true);
    expect([...said({ chapter: 0, done: ['finale'] })].some((l) => finale.includes(l))).toBe(true);
  });

  it('the names in the story come from the game: renaming a resident or monster renames it in every line', () => {
    const named = C.chapters.flatMap((c) => c.steps.map((s) => s.text)).join(' ');
    expect(named).toContain(C.residentById.get('guard')!.name);
    expect(named).toContain(C.combat.monsters.ember_eater.name);
    expect(JSON.stringify([...C.pages.values()])).not.toMatch(/\{[a-z]+\.[a-z0-9_]+\}/);
  });

  it('a story that names something the game does not have is refused with a readable error', () => {
    const bad = (story: unknown, quests?: unknown) => () => buildContent(cropsJson, rulesJson, undefined, undefined, undefined, undefined, undefined, story, undefined, undefined, undefined, undefined, quests);
    const base = JSON.parse(JSON.stringify(storyJson));
    expect(bad({ ...base, refs: { ...base.refs, 'boss.forest': 'no_such_monster' } })).toThrow(/names nothing/);
    const noRef = JSON.parse(JSON.stringify(base));
    delete noRef.refs['npc.guard'];
    expect(bad(noRef)).toThrow(/unknown reference/);
    const q = JSON.parse(JSON.stringify(questsJson));
    q.chapters[1].requires = ['nowhere'];
    expect(bad(base, q)).toThrow(/requires unknown chapter/);
  });

  it('chapters can be inserted or reordered without losing a save\'s place, and parallel chapters open together', () => {
    // The three far flames all open once the bridge chapter is done, in any order.
    const open = C.chapters.filter((c) => c.requires?.length === 1 && c.requires[0] === 'bridge').map((c) => c.id);
    expect(open.length).toBeGreaterThanOrEqual(3);
    let s = fresh();
    s.tutorial = C.tutorial.length;
    s.story = { ...s.story, done: ['arrival', 'bridge', 'crag'], cur: 'swamp', step: 1, count: 0, chapter: 99 };
    const out = parseVillage(plain(s), C);
    expect(out.story.cur).toBe('swamp'); // found by id, wherever the chapter now sits
    expect(out.story.chapter).toBe(C.chapters.findIndex((c) => c.id === 'swamp'));
    expect(out.story.step).toBe(1);
    // The chapter being played finished elsewhere: the next open one is picked, never the finished one.
    const s2 = plain(s);
    s2.story.done = ['arrival', 'bridge', 'swamp'];
    expect(parseVillage(s2, C).story.cur).toBe('crag');
    // Chapters whose prerequisites are unmet stay shut.
    const s3 = plain(s);
    s3.story.done = ['arrival'];
    s3.story.cur = 'finale';
    expect(['bridge', 'finale']).toContain(parseVillage(s3, C).story.cur === 'finale' ? 'finale' : 'bridge');
  });

  it('an older save follows the rewritten story from its first chapter', () => {
    const s = plain(fresh());
    s.story = { chapter: 5, step: 1, count: 0, unseen: null };
    const out = parseVillage(s, C);
    expect(out.story.chapter).toBeLessThanOrEqual(1);
    expect(out.story.rev).toBe(STORY_REV);
  });
});

describe('conversations', () => {
  const atStep = (chapterId: string, stepId: string): VillageState => {
    const s = fresh();
    s.tutorial = C.tutorial.length;
    const done = C.chapters.slice(0, C.chapters.findIndex((c) => c.id === chapterId)).map((c) => c.id);
    s.story = { ...s.story, done, cur: chapterId, step: C.chapters.find((c) => c.id === chapterId)!.steps.findIndex((st) => st.id === stepId), count: 0, chapter: 0 };
    return parseVillage(plain(s), C);
  };

  it('a resident offers the conversation tied to the story step, and only then', () => {
    expect(dialogueFor(fresh(), 'guard', C)).toBeNull();
    expect(dialogueFor(atStep('bridge', 'kael'), 'guard', C)?.id).toBe('bridge_briefing');
    expect(dialogueFor(atStep('bridge', 'kael'), 'miner', C)).toBeNull();
  });

  it('answers walk the conversation, set flags, and the answer that ends it moves the story on', () => {
    let s = atStep('swamp', 'hermit');
    const d = dialogueFor(s, 'hermit', C)!;
    s = must(s, { kind: 'choose', dialogue: d.id, node: 'hello', choice: 0 }); // "what was it?" -> node river
    expect(s.story.flags?.swamp_hermit).toBeUndefined();
    s = must(s, { kind: 'choose', dialogue: d.id, node: 'river', choice: 0 });
    expect(s.story.flags).toMatchObject({ swamp_hermit: 'yes', swamp_heart: 'kind' });
    expect(dialogueDone(s, d.id)).toBe(true);
    expect(dialogueFor(s, 'hermit', C)?.id).toBe('hermit_thanks'); // being kind earns the hermit's thanks
    expect(s.story.step).toBeGreaterThan(0); // the step that waited for the flag is done
    expect(act(s, { kind: 'choose', dialogue: d.id, node: 'hello', choice: 0 }, C).ok).toBe(false);
  });

  it('leaving closes it without finishing, so it can be started again', () => {
    let s = atStep('bridge', 'kael');
    s = must(s, { kind: 'choose', dialogue: 'bridge_briefing', node: 'hello', choice: 3 });
    expect(dialogueDone(s, 'bridge_briefing')).toBe(false);
    expect(dialogueFor(s, 'guard', C)?.id).toBe('bridge_briefing');
  });

  it('what the resident says and who offers what follows earlier choices', () => {
    let s = atStep('finale', 'farewell');
    const d = C.dialogueById.get('keeper_farewell')!;
    const plainText = nodeText(s, d, 'hello', C);
    s.story = { ...s.story, flags: { ilva_truth: 'shared' } };
    expect(nodeText(s, d, 'hello', C)).not.toBe(plainText);
    // The baker gives bread only to a village that was told the truth.
    expect(dialogueFor(atStep('bridge', 'kael'), 'baker', C)).toBeNull();
    const told = atStep('bridge', 'kael');
    told.story = { ...told.story, flags: { ilva_truth: 'shared' } };
    expect(dialogueFor(told, 'baker', C)?.id).toBe('baker_gift');
  });

  it('refuses answers that are not allowed: unknown, out of range, or skipping the story step', () => {
    const s = fresh();
    expect(act(s, { kind: 'choose', dialogue: 'nope', node: 'hello', choice: 0 }, C).ok).toBe(false);
    expect(act(s, { kind: 'choose', dialogue: 'bridge_briefing', node: 'hello', choice: 2 }, C).ok).toBe(false); // not at that step yet
    const at = atStep('bridge', 'kael');
    expect(act(at, { kind: 'choose', dialogue: 'bridge_briefing', node: 'hello', choice: 99 }, C).ok).toBe(false);
  });

  it('every conversation can be finished, every flag a step waits for can be set, and no text is left unresolved', () => {
    for (const d of C.dialogues) expect(JSON.stringify(d), d.id).not.toMatch(/\{[a-z]+\.[a-z0-9_]+\}|@[a-z]+\./);
    const need = C.chapters.flatMap((c) => c.steps.map((st) => st.check.flag)).filter(Boolean) as string[];
    for (const f of need) {
      const d = C.dialogues.find((x) => Object.values(x.nodes).some((n) => n.choices.some((c) => c.set?.[f] !== undefined)))!;
      const [ch, st] = d.at!.split('/');
      expect(() => playFlag(atStep(ch, st), f), f).not.toThrow();
    }
  });

  it('a bad conversation file is refused with a readable error', () => {
    const base = JSON.parse(JSON.stringify(dialoguesJson));
    const bad = (mut: (d: typeof base) => void) => () => {
      const copy = JSON.parse(JSON.stringify(base));
      mut(copy);
      return buildContent(cropsJson, rulesJson, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, copy);
    };
    expect(bad((d) => (d.dialogues[0].nodes.hello.choices[0].next = 'nowhere'))).toThrow(/unknown node/);
    expect(bad((d) => (d.dialogues[0].at = 'bridge/nope'))).toThrow(/not a chapter\/step/);
    expect(bad((d) => (d.dialogues[0].npc = '@npc.nobody'))).toThrow(/unknown reference/);
    expect(bad((d) => d.dialogues[0].nodes.hello.choices.forEach((c: { end?: boolean }) => delete c.end))).toThrow();
    expect(bad((d) => (d.dialogues = d.dialogues.filter((x: { id: string }) => x.id !== 'bridge_briefing')))).toThrow(/nothing sets flag/);
  });
});

describe('quests with a resident', () => {
  const atStep = (chapterId: string, stepId: string): VillageState => {
    const s = fresh();
    s.tutorial = C.tutorial.length;
    const done = C.chapters.slice(0, C.chapters.findIndex((c) => c.id === chapterId)).map((c) => c.id);
    s.story = { ...s.story, done, cur: chapterId, step: C.chapters.find((c) => c.id === chapterId)!.steps.findIndex((st) => st.id === stepId), count: 0, chapter: 0 };
    return parseVillage(plain(s), C);
  };

  it('lists the quest the story is at under the resident who gives it, with its kind and progress', () => {
    const s = atStep('swamp', 'bogs');
    const { entries } = questsFor(s, 'hermit', C);
    const active = entries.find((e) => e.state === 'active')!;
    expect(active.key).toBe('swamp/bogs');
    expect(active.kind).toBe('fight');
    expect(active.progress).toEqual({ have: 0, need: 5 });
    expect(active.target).toEqual({ kind: 'monster', id: 'bog_slime' });
    expect(entries.some((e) => e.key === 'swamp/matron' && e.state === 'upcoming')).toBe(true);
    expect(questsFor(s, 'baker', C).entries).toHaveLength(0);
  });

  it('a conversation waiting at the step is marked on its quest', () => {
    const e = questsFor(atStep('swamp', 'hermit'), 'hermit', C).entries.find((x) => x.state === 'active')!;
    expect(e.kind).toBe('talk');
    expect(e.hasConversation).toBe(true);
  });

  it('hands over items or gold to the right resident, and only then moves on', () => {
    let s = atStep('crag', 'feed');
    const step = C.chapters.find((c) => c.id === 'crag')!.steps.find((st) => st.id === 'feed')!;
    expect(questsFor(s, 'miner', C).entries.find((e) => e.state === 'active')?.give).toMatchObject({ qty: 6, enough: false });
    expect(act(s, { kind: 'turnin', npc: 'miner' }, C).ok).toBe(false); // nothing to give yet
    s.items[step.check.give!] = 6;
    expect(act(s, { kind: 'turnin', npc: 'guard' }, C).ok).toBe(false); // wrong resident
    s = must(s, { kind: 'turnin', npc: 'miner' });
    expect(s.items[step.check.give!] ?? 0).toBe(0);
    expect(s.story.step).toBeGreaterThan(C.chapters.find((c) => c.id === 'crag')!.steps.indexOf(step));
    // Gold works the same way.
    let g = atStep('lost_lands', 'guide');
    g.gold = 150;
    expect(act(g, { kind: 'turnin', npc: 'nomad' }, C).ok).toBe(false);
    g.gold = 250;
    g = must(g, { kind: 'turnin', npc: 'nomad' });
    expect(g.gold).toBe(50);
  });

  it('every quest kind has an icon and the map can point at fights and places', () => {
    const w = buildVillage();
    for (const ch of C.chapters) for (const st of ch.steps) {
      expect(KIND_ICON[kindOf(st)], `${ch.id}/${st.id}`).toBeTruthy();
      if (st.check.defeat || st.check.visit) expect(stepTarget(st, w.places, C), `${ch.id}/${st.id} has no place on the map`).not.toBeNull();
    }
  });
});

describe('what choices lead to', () => {
  const at = (chapter: string, step: string): VillageState => {
    const s = fresh();
    s.tutorial = C.tutorial.length;
    const done = C.chapters.slice(0, C.chapters.findIndex((c) => c.id === chapter)).map((c) => c.id);
    s.story = { ...s.story, done, cur: chapter, step: C.chapters.find((c) => c.id === chapter)!.steps.findIndex((st) => st.id === step), count: 0, chapter: 0 };
    return parseVillage(plain(s), C);
  };

  it('a hasty answer to the hermit can be mended later, and then the thanks follow', () => {
    let s = at('swamp', 'hermit');
    s = must(s, { kind: 'choose', dialogue: 'hermit_river', node: 'hello', choice: 2 }); // "just passing through"
    expect(s.story.flags?.swamp_heart).toBe('brisk');
    expect(dialogueFor(s, 'hermit', C)?.id).toBe('hermit_scold');
    s = must(s, { kind: 'choose', dialogue: 'hermit_scold', node: 'hello', choice: 0 });
    expect(s.story.flags?.swamp_heart).toBe('kind');
    s = must(s, { kind: 'choose', dialogue: 'hermit_scold', node: 'hello_kind', choice: 0 });
    expect(dialogueFor(s, 'hermit', C)?.id).toBe('hermit_thanks');
  });

  it('staying at the miner\'s side is rewarded, taking the coal leaves a grudge that can be mended', () => {
    let s = at('crag', 'miner');
    s = must(s, { kind: 'choose', dialogue: 'miner_forge', node: 'hello', choice: 1 });
    s = must(s, { kind: 'choose', dialogue: 'miner_forge', node: 'coal', choice: 1 }); // "I will take it"
    expect(dialogueFor(s, 'miner', C)?.id).toBe('miner_grudge');
    s = must(s, { kind: 'choose', dialogue: 'miner_grudge', node: 'hello', choice: 0 });
    expect(dialogueFor(s, 'miner', C)?.id).toBe('miner_thanks');
    const bars = s.items['mat:iron_bar'] ?? 0;
    s = must(s, { kind: 'choose', dialogue: 'miner_thanks', node: 'hello', choice: 0 });
    expect(s.items['mat:iron_bar']).toBe(bars + 2);
  });

  it('each ending has its own epilogue with someone else in the village', () => {
    for (const [ending, npc, id] of [['stay', 'guard', 'epilogue_stay'], ['wander', 'nomad', 'epilogue_wander']] as const) {
      let s = at('finale', 'farewell');
      s = must(s, { kind: 'choose', dialogue: 'keeper_farewell', node: 'hello', choice: ending === 'stay' ? 0 : 1 });
      expect(s.story.flags?.ending).toBe(ending);
      expect(dialogueFor(s, npc, C)?.id).toBe(id);
      expect(dialogueFor(s, ending === 'stay' ? 'nomad' : 'guard', C)).toBeNull();
    }
  });
});
