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
import { STORY_REV, turnIn } from './story';
import { dialogueDone, dialogueFor, nodeText, pendingScene, sceneFor } from './dialogue';
import { hintsUnlocked, puzzleOpen, puzzleSolved, puzzleTries } from './puzzle';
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


/** A save standing at the given chapter and step of the story. */
const atStep = (chapterId: string, stepId: string): VillageState => {
  const s = fresh();
  s.tutorial = C.tutorial.length;
  const done = C.chapters.slice(0, C.chapters.findIndex((c) => c.id === chapterId)).map((c) => c.id);
  s.story = { ...s.story, done, cur: chapterId, step: C.chapters.find((c) => c.id === chapterId)!.steps.findIndex((st) => st.id === stepId), count: 0, chapter: 0 };
  return parseVillage(plain(s), C);
};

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

/** Solves the puzzle that sets `flag`, holding what it asks for. */
function solveFlag(s: VillageState, flag: string): VillageState | null {
  const p = C.puzzles.find((x) => (x.flag ?? `solved:${x.id}`) === flag);
  if (!p) return null;
  for (const [k, n] of Object.entries(p.requires?.items ?? {})) s.items[k] = Math.max(s.items[k] ?? 0, n);
  return must(s, { kind: 'solve', puzzle: p.id, answer: p.solution });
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
    } else if (c.flag) return solveFlag(s, c.flag) ?? playFlag(s, c.flag);
    else if (c.talk) return must(s, { kind: 'talk', npc: c.talk });
    else if (c.visit) return must(s, { kind: 'visit', place: c.visit });
    else if (c.defeat) for (let i = 0; i < (c.n ?? 1); i++) s = must(s, { kind: 'defeat', monster: c.defeat });
    return must(s, { kind: 'explore', cells: [] }); // any action lets the story look at the state
  };

  it('the whole story can be played from the first chapter to the last, step by step', () => {
    let s = fresh();
    const total = C.chapters.reduce((a, c) => a + c.steps.length, 0);
    const seen: string[] = [];
    const scene = (d: { nodes: Record<string, { choices: { end?: boolean; set?: Record<string, string> }[] }> }) => Object.values(d.nodes).flatMap((n) => n.choices).find((c) => c.end && c.set)!.set!;
    for (let guard = 0; guard < total + 5 && s.story.chapter < C.chapters.length; guard++) {
      // A scene that starts by itself plays first, as it would in the game.
      const auto = pendingScene(s, C);
      if (auto) s = playFlag(s, Object.keys(scene(auto))[0]);
      if (s.story.chapter >= C.chapters.length) break;
      const ch = C.chapters[s.story.chapter];
      const step = ch.steps[s.story.step];
      seen.push(`${ch.id}/${step.id}`);
      const before = s.story.chapter * 1000 + s.story.step;
      s = doStep(s, step);
      expect(s.story.chapter * 1000 + s.story.step, `${ch.id}/${step.id} did not advance`).toBeGreaterThan(before);
    }
    expect(s.story.chapter).toBe(C.chapters.length);
    expect(seen.length).toBeGreaterThan(total - 4); // a few steps are finished by the scene that starts by itself
    // The first clues of the book have been found on the way.
    for (const id of ['letter_text', 'f01', 'kael_sleepless', 'lamp_glyphs', 'the_mark']) expect(s.clues?.[id], id).toBeDefined();
    expect(s.items['gear:lira_pin']).toBe(1);
    expect(s.items['tool:seal_glove']).toBeGreaterThanOrEqual(1);
  });

  it('every journal page is reachable and none is orphaned', () => {
    const granted = new Set<string>(['journal-1', ...C.beacon.stages.flatMap((b) => b.unlocks.pages)]);
    const reward = (r?: { page?: string }) => r?.page && granted.add(r.page);
    for (const ch of C.chapters) for (const st of ch.steps) reward(st.reward);
    for (const d of C.dialogues) for (const n of Object.values(d.nodes)) for (const c of n.choices) reward(c.reward);
    expect([...C.pages.keys()].filter((id) => !granted.has(id))).toEqual([]);
  });

  it('residents say the line of a story chapter once it has been reached', () => {
    const r = C.residentById.get('healer')!;
    const night = r.lines['from:lamp_night'];
    expect(night?.length).toBeGreaterThan(0);
    const said = (story: { chapter: number; done?: string[] }) => new Set(Array.from({ length: 40 }, (_, d) => residentLine(r, 0, 5, d, C, story)));
    expect([...said({ chapter: 0 })].some((l) => night.includes(l))).toBe(false);
    expect([...said({ chapter: C.chapters.length - 1 })].some((l) => night.includes(l))).toBe(true);
    expect([...said({ chapter: 0, done: ['lamp_night'] })].some((l) => night.includes(l))).toBe(true);
  });

  it('the names in the story come from the game: renaming a resident renames it in every line', () => {
    const named = C.chapters.flatMap((c) => c.steps.map((s) => s.text)).join(' ');
    expect(named).toContain(C.residentById.get('guard')!.name);
    expect(named).toContain(C.residentById.get('lira')!.name);
    expect(JSON.stringify([...C.pages.values()])).not.toMatch(/\{[a-z]+\.[a-z0-9_]+\}/);
  });

  it('a story that names something the game does not have is refused with a readable error', () => {
    const bad = (story: unknown, quests?: unknown) => () => buildContent(cropsJson, rulesJson, undefined, undefined, undefined, undefined, undefined, story, undefined, undefined, undefined, undefined, quests);
    const base = JSON.parse(JSON.stringify(storyJson));
    expect(bad({ ...base, refs: { ...base.refs, 'npc.keeper': 'no_such_resident' } })).toThrow(/names nothing/);
    const noRef = JSON.parse(JSON.stringify(base));
    delete noRef.refs['npc.guard'];
    expect(bad(noRef)).toThrow(/unknown reference/);
    const q = JSON.parse(JSON.stringify(questsJson));
    q.chapters[1].requires = ['nowhere'];
    expect(bad(base, q)).toThrow(/requires unknown chapter/);
  });

  it('chapters are found by id, so a save keeps its place when the list changes', () => {
    const s = fresh();
    s.tutorial = C.tutorial.length;
    s.story = { ...s.story, done: ['lamp_wake', 'lamp_lira'], cur: 'lamp_village', step: 1, count: 0, chapter: 99 };
    const out = parseVillage(plain(s), C);
    expect(out.story.cur).toBe('lamp_village');
    expect(out.story.chapter).toBe(C.chapters.findIndex((c) => c.id === 'lamp_village'));
    expect(out.story.step).toBe(1);
    // The chapter being played finished elsewhere: the next open one is picked.
    const s2 = plain(s);
    s2.story.done = ['lamp_wake', 'lamp_lira', 'lamp_village'];
    expect(parseVillage(s2, C).story.cur).toBe('lamp_night');
  });

  it('an older save follows the rewritten story from its first chapter', () => {
    const s = plain(fresh());
    s.story = { chapter: 5, step: 1, count: 0, unseen: null };
    const out = parseVillage(s, C);
    expect(out.story.chapter).toBeLessThanOrEqual(1);
    expect(out.story.rev).toBe(STORY_REV);
  });
});

describe('conversations and scenes', () => {
  it('a resident offers the conversation tied to the story step, and only then', () => {
    expect(dialogueFor(fresh(), 'guard', C)).toBeNull();
    expect(dialogueFor(atStep('lamp_wake', 'gate'), 'guard', C)?.id).toBe('gate_scene');
    expect(dialogueFor(atStep('lamp_wake', 'gate'), 'zeph', C)).toBeNull();
    expect(sceneFor(atStep('lamp_wake', 'gate'), 'guard', C)?.id).toBe('gate_scene');
  });

  it('scenes that start by themselves wait for their step and are offered once', () => {
    expect(pendingScene(fresh(), C)?.id).toBe('wake_scene');
    expect(pendingScene(atStep('lamp_wake', 'gate'), C)).toBeNull();
    let s = atStep('lamp_lira', 'glyphs');
    expect(pendingScene(s, C)?.id).toBe('lira_lamp');
    s = playFlag(s, 'lira_lamp_intro');
    expect(dialogueDone(s, 'lira_lamp')).toBe(true);
    expect(pendingScene(s, C)).toBeNull();
    expect(s.clues?.f01).toBeDefined();
  });

  it('answers walk the scene, set flags, grant clues, and the answer that ends it moves the story on', () => {
    let s = atStep('lamp_wake', 'gate');
    s = must(s, { kind: 'choose', dialogue: 'gate_scene', node: 'g1', choice: 0 });
    expect(s.story.flags?.gate_passed).toBeUndefined();
    for (const [node, choice] of [['g2', 0], ['g3', 0], ['g4', 0], ['g5', 0], ['g6', 0]] as const) s = must(s, { kind: 'choose', dialogue: 'gate_scene', node, choice });
    expect(s.story.flags?.gate_passed).toBe('yes');
    expect(s.clues?.kael_sleepless).toBeDefined();
    expect(dialogueDone(s, 'gate_scene')).toBe(true);
    expect(s.story.step).toBeGreaterThan(1);
    expect(act(s, { kind: 'choose', dialogue: 'gate_scene', node: 'g1', choice: 0 }, C).ok).toBe(false);
  });

  it('what the player teaches Lira, spares or kills, and how the Church sees them is counted', () => {
    let s = atStep('lamp_lira', 'teach');
    s = must(s, { kind: 'choose', dialogue: 'lira_teach1', node: 't1', choice: 0 });
    expect(s.story.values).toMatchObject({ tb: 1, td: 0, pk: 0 });
    let z = atStep('lamp_wake', 'zeph');
    z = must(z, { kind: 'choose', dialogue: 'zeph_intro', node: 'z3', choice: 2 }); // kill the chicken
    expect(z.story.trace).toMatchObject({ g: 1, t: 0, k: 0 });
    let n = atStep('lamp_night', 'night');
    n = must(n, { kind: 'choose', dialogue: 'night_scene', node: 'n2', choice: 0 });
    n = must(n, { kind: 'choose', dialogue: 'night_scene', node: 'n3', choice: 1 });
    expect(n.story.rep).toMatchObject({ gh: 1, dl: 1, hk: 0 });
  });

  it('refuses answers that are not allowed: unknown, out of range, or skipping the story step', () => {
    const s = fresh();
    expect(act(s, { kind: 'choose', dialogue: 'nope', node: 'g1', choice: 0 }, C).ok).toBe(false);
    expect(act(s, { kind: 'choose', dialogue: 'gate_scene', node: 'g1', choice: 0 }, C).ok).toBe(false); // not at that step yet
    expect(act(atStep('lamp_wake', 'gate'), { kind: 'choose', dialogue: 'gate_scene', node: 'g1', choice: 99 }, C).ok).toBe(false);
  });

  it('every conversation can be finished, every flag a step waits for can be set, and no text is left unresolved', () => {
    for (const d of C.dialogues) expect(JSON.stringify(d), d.id).not.toMatch(/\{[a-z]+\.[a-z0-9_]+\}|@[a-z]+\./);
    const need = C.chapters.flatMap((c) => c.steps.map((st) => st.check.flag)).filter(Boolean) as string[];
    for (const f of need) {
      const puzzle = C.puzzles.find((x) => (x.flag ?? `solved:${x.id}`) === f);
      const d = C.dialogues.find((x) => Object.values(x.nodes).some((n) => n.choices.some((c) => c.set?.[f] !== undefined)));
      const at = (puzzle?.at ?? d?.at)!;
      const [ch, st] = at.split('/');
      expect(() => (puzzle ? solveFlag(atStep(ch, st), f) : playFlag(atStep(ch, st), f)), f).not.toThrow();
    }
  });

  it('a bad conversation file is refused with a readable error', () => {
    const base = JSON.parse(JSON.stringify(dialoguesJson));
    const bad = (mut: (d: typeof base) => void) => () => {
      const copy = JSON.parse(JSON.stringify(base));
      mut(copy);
      return buildContent(cropsJson, rulesJson, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, copy);
    };
    expect(bad((d) => (d.dialogues[1].nodes.g1.choices[0].next = 'nowhere'))).toThrow(/unknown node/);
    expect(bad((d) => (d.dialogues[1].at = 'lamp_wake/nope'))).toThrow(/not a chapter\/step/);
    expect(bad((d) => (d.dialogues[1].npc = '@npc.nobody'))).toThrow(/unknown reference/);
    expect(bad((d) => d.dialogues[1].nodes.g6.choices.forEach((c: { end?: boolean }) => delete c.end))).toThrow();
    expect(bad((d) => (d.dialogues = d.dialogues.filter((x: { id: string }) => x.id !== 'gate_scene')))).toThrow(/nothing sets flag/);
    expect(bad((d) => (d.dialogues[0].nodes.n1.speaker = 'nobody'))).toThrow(/unknown speaker/);
    expect(bad((d) => delete d.dialogues[0].at)).toThrow(/needs "at"/);
  });
});

describe('quests with a resident', () => {
  it('lists the quest the story is at under the resident who gives it, with its kind', () => {
    const { entries } = questsFor(atStep('lamp_wake', 'gate'), 'guard', C);
    const active = entries.find((e) => e.state === 'active')!;
    expect(active.key).toBe('lamp_wake/gate');
    expect(active.kind).toBe('talk');
    expect(active.hasConversation).toBe(true);
    expect(questsFor(atStep('lamp_wake', 'gate'), 'baker', C).entries).toHaveLength(0);
  });

  it('hands over items or gold to the right resident, and only then moves on', () => {
    const fake = { ...C, chapters: [{ id: 't', title: 't', intro: '', outro: '', steps: [{ id: 's', text: '', check: { give: 'res:stone', n: 2, to: 'miner' } }, { id: 'g', text: '', check: { give: 'gold', n: 100, to: 'merchant' } }] }] };
    const s = fresh();
    s.story = { ...s.story, chapter: 0, step: 0, count: 0, cur: 't', done: [] };
    const ev: never[] = [];
    expect(turnIn(s, 'miner', fake, ev)).toMatch(/Chưa đủ/);
    s.items['res:stone'] = 2;
    expect(turnIn(s, 'merchant', fake, ev)).toMatch(/Không có gì để nộp/);
    expect(turnIn(s, 'miner', fake, ev)).toBeNull();
    expect(s.items['res:stone'] ?? 0).toBe(0);
    s.story = { ...s.story, step: 1 };
    s.gold = 50;
    expect(turnIn(s, 'merchant', fake, ev)).toMatch(/Chưa đủ/);
    s.gold = 130;
    expect(turnIn(s, 'merchant', fake, ev)).toBeNull();
    expect(s.gold).toBe(30);
  });

  it('every quest kind has an icon and the map can point at fights and places', () => {
    const w = buildVillage();
    for (const ch of C.chapters) for (const st of ch.steps) {
      expect(KIND_ICON[kindOf(st)], `${ch.id}/${st.id}`).toBeTruthy();
      if (st.check.defeat || st.check.visit) expect(stepTarget(st, w.places, C), `${ch.id}/${st.id} has no place on the map`).not.toBeNull();
    }
  });
});

describe('puzzles', () => {
  const glyphs = () => C.puzzleById.get('lamp_glyphs')!;
  it('opens only at its story step, counts wrong tries, and shows hints as they pile up', () => {
    expect(puzzleOpen(fresh(), glyphs(), C)).toBe(false);
    expect(act(fresh(), { kind: 'solve', puzzle: 'lamp_glyphs', answer: glyphs().solution }, C).ok).toBe(false);
    let s = atStep('lamp_lira', 'glyphs');
    expect(puzzleOpen(s, glyphs(), C)).toBe(true);
    const wrong = [0, 0, 0];
    for (let i = 0; i < 3; i++) {
      const r = act(s, { kind: 'solve', puzzle: 'lamp_glyphs', answer: wrong }, C);
      expect(r.ok).toBe(true);
      if (!r.ok) throw new Error('unreachable');
      expect(r.events).toContainEqual({ type: 'wrong', puzzle: 'lamp_glyphs' });
      expect(puzzleSolved(r.state, glyphs())).toBe(false);
      s = r.state;
      expect(puzzleTries(s, 'lamp_glyphs')).toBe(i + 1);
    }
    expect(puzzleTries(s, 'lamp_glyphs')).toBe(3);
    expect(hintsUnlocked(s, glyphs())).toHaveLength(1);
    expect(act(s, { kind: 'solve', puzzle: 'lamp_glyphs', answer: [1, 2] }, C).ok).toBe(false); // wrong shape
  });

  it('solving sets its flag, pays its reward (clues and the keepsake), and cannot be done twice', () => {
    let s = atStep('lamp_lira', 'glyphs');
    s = must(s, { kind: 'solve', puzzle: 'lamp_glyphs', answer: glyphs().solution });
    expect(puzzleSolved(s, glyphs())).toBe(true);
    expect(s.clues?.lamp_glyphs).toBeDefined();
    expect(s.items['gear:lira_pin']).toBe(1);
    expect(act(s, { kind: 'solve', puzzle: 'lamp_glyphs', answer: glyphs().solution }, C).ok).toBe(false);
  });

  it('a puzzle that needs an item stays shut without it', () => {
    const s = atStep('lamp_village', 'glove');
    const p = C.puzzleById.get('glove_trial')!;
    expect(puzzleOpen(s, p, C)).toBe(false);
    s.items['tool:seal_glove'] = 1;
    expect(puzzleOpen(s, p, C)).toBe(true);
  });
});

describe('the investigation book', () => {
  it('has a counted chronicle of 36 fragments, and a clue is found once', () => {
    const chronicle = C.investigation.mysteries.find((m) => m.id === 'chronicle')!;
    expect(chronicle.total).toBe(36);
    let s = atStep('lamp_lira', 'glyphs');
    s = playFlag(s, 'lira_lamp_intro');
    const found = Object.keys(s.clues ?? {}).filter((id) => C.clueById.get(id)?.mystery === 'chronicle');
    expect(found).toEqual(['f01']);
    const at = s.clues!.f01;
    s = must(s, { kind: 'explore', cells: [] });
    expect(s.clues!.f01).toBe(at);
  });
});
