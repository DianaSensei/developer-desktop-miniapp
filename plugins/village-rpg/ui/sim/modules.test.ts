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
import { dialogueDone, dialogueFor, nodeText, pendingScene, sceneFor, visibleChoices } from './dialogue';
import { hintsUnlocked, puzzleOpen, puzzleSolved, puzzleTries, puzzlesAt } from './puzzle';
import { KIND_ICON, kindOf, questsFor, stepTarget } from './quests';
import dialoguesJson from '../content/dialogues.json';
import { residentGone, residentLine } from './social';
import { barterUnlocked } from './shops';
import { ROOK_EVERY, ROOK_SHARE } from './combat';
import { liraStarted, liraVein } from './lira';
import { dayMs } from './clock';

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
  if (flag === 'lira_fed') {
    s.items['food:herb_tea'] = 1;
    return must(s, { kind: 'feedLira', item: 'food:herb_tea' });
  }
  const p = C.puzzles.find((x) => (x.flag ?? `solved:${x.id}`) === flag);
  if (!p) return null;
  for (const [k, n] of Object.entries(p.requires?.items ?? {})) s.items[k] = Math.max(s.items[k] ?? 0, n);
  if (p.requires?.flag) s.story = { ...s.story, flags: { ...(s.story.flags ?? {}), [p.requires.flag]: 'yes' } };
  s.clues = { ...(s.clues ?? {}), ...Object.fromEntries((p.requires?.clues ?? []).map((id) => [id, 1])) };
  if (p.night) s.gameMs = Math.ceil(((24 - C.rules.time.startHour) / 24) * dayMs(C.rules)); // midnight
  return must(s, { kind: 'solve', puzzle: p.id, answer: p.solution });
}

describe('story', () => {
  const doStep = (s: VillageState, step: (typeof C.chapters)[number]['steps'][number]): VillageState => {
    const c = step.check;
    if (c.tutorialDone) s.tutorial = C.tutorial.length;
    else if (c.built !== undefined) s.structures = [...s.structures, ...Array.from({ length: c.n ?? 1 }, (_, i) => ({ id: `t${i}`, kind: c.built!, x: 20 + i, y: 5 }))];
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
    expect(seen.length).toBeGreaterThan(total / 2); // some steps are finished by the scene that starts by itself
    // The first clues of the book have been found on the way.
    for (const id of ['letter_text', 'f01', 'kael_sleepless', 'lamp_glyphs', 'the_mark']) expect(s.clues?.[id], id).toBeDefined();
    expect(s.items['gear:lira_pin']).toBe(1);
    expect(s.items['tool:seal_glove']).toBeGreaterThanOrEqual(1);
  });

  it('every journal page is reachable and none is orphaned', () => {
    const granted = new Set<string>(['journal-1', ...C.beacon.stages.flatMap((b) => b.unlocks.pages)]);
    const reward = (r?: { page?: string }) => r?.page && granted.add(r.page);
    for (const ch of C.chapters) (reward(ch.reward), ch.steps.forEach((st) => reward(st.reward)));
    for (const d of C.dialogues) for (const n of Object.values(d.nodes)) for (const c of n.choices) reward(c.reward);
    expect([...C.pages.keys()].filter((id) => !granted.has(id))).toEqual([]);
  });

  it('residents say the line of a story chapter once it has been reached', () => {
    const r = C.residentById.get('healer')!;
    const night = r.lines['from:lamp_night'];
    expect(night?.length).toBeGreaterThan(0);
    const said = (story: { chapter: number; done?: string[] }) => new Set(Array.from({ length: 40 }, (_, d) => residentLine(r, 0, 5, d, C, story)));
    expect([...said({ chapter: 0 })].some((l) => night.includes(l))).toBe(false);
    const lastKey = [...C.chapters].reverse().map((c) => `from:${c.id}`).find((k) => r.lines[k])!;
    const last = r.lines[lastKey];
    expect([...said({ chapter: C.chapters.length - 1 })].some((l) => last.includes(l))).toBe(true); // the latest chapter's line takes over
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
    const need = (C.chapters.flatMap((c) => c.steps.map((st) => st.check.flag)).filter(Boolean) as string[]).filter((f) => f !== 'lira_fed'); // that one is set by feeding Lira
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

describe('season 1: the forest', () => {
  const choose = (s: VillageState, d: string, path: [string, number][]) => path.reduce((st, [node, choice]) => must(st, { kind: 'choose', dialogue: d, node, choice }), s);
  const hollow = () => atStep('forest_veyra', 'parley');

  it('the border pillars open only with the right three directions, and hint after wrong tries', () => {
    const p = C.puzzleById.get('pillars')!;
    let s = atStep('forest_mist', 'pillars');
    expect(puzzleOpen(s, p, C)).toBe(true);
    for (let i = 0; i < 3; i++) s = must(s, { kind: 'solve', puzzle: 'pillars', answer: [0, 0, 0] });
    expect(hintsUnlocked(s, p)).toHaveLength(1);
    s = must(s, { kind: 'solve', puzzle: 'pillars', answer: p.solution });
    expect(s.clues?.f02).toBeDefined();
    expect(s.story.cur).toBe('forest_mist');
  });

  it('Rook joins either way, with a different standing: hiding him pleases the secret society, handing him over the Church', () => {
    const helped = choose(atStep('forest_mist', 'rook_end'), 'rook_end', [['e1', 0], ['e2', 0], ['r3h', 0], ['r4h', 0], ['r5h', 0]]);
    expect(helped.story.flags?.rook_met).toBe('help');
    expect(helped.story.rep?.hk).toBe(1);
    expect(helped.clues?.rook_mark).toBeDefined();
    const gave = choose(atStep('forest_mist', 'rook_end'), 'rook_end', [['e1', 0], ['e2', 1], ['r3g', 0], ['r4g', 0]]);
    expect(gave.story.flags?.rook_met).toBe('give');
    expect(gave.story.rep?.gh).toBe(1);
    expect(gave.clues?.rook_mark).toBeUndefined();
  });

  it('the three ways to meet Veyra pay differently and count toward the record', () => {
    const kill = choose(hollow(), 'veyra_talk', [['v1', 0], ['v2', 0], ['v3', 0], ['v4', 0], ['v5k', 0], ['v6k', 0]]);
    expect(kill.items['gear:veyra_fang']).toBe(1);
    expect(kill.story.trace?.g).toBe(1);
    const spare = choose(hollow(), 'veyra_talk', [['v1', 0], ['v2', 0], ['v3', 0], ['v4', 1], ['v5s', 0]]);
    expect(spare.items['seed:serpent_root']).toBe(2);
    expect(spare.story.trace?.t).toBe(1);
    let bond = hollow();
    bond = choose(bond, 'veyra_talk', [['v1', 0], ['v2', 0], ['v3', 0], ['v4', 2], ['v5b', 0], ['v5n', 0], ['v5b', 1]]); // a wrong riddle answer sends her back to ask again
    expect(act(bond, { kind: 'choose', dialogue: 'veyra_talk', node: 'v5y', choice: 0 }, C).ok).toBe(false); // the promise costs 10 logs, and you have none
    bond.items['res:log'] = 12;
    bond = choose(bond, 'veyra_talk', [['v5y', 0], ['v6b', 0]]);
    expect(bond.items['res:log']).toBe(2);
    expect(bond.items['gear:veyra_scale']).toBe(1);
    expect(bond.story.trace?.k).toBe(1);
    for (const s of [kill, spare, bond]) expect(s.story.flags?.veyra_end).toBeDefined();
  });

  it('a seed that only Veyra gives is not sold at the stall and grows into a rare crop', () => {
    expect(C.cropById.get('serpent_root')?.rare).toBe(true);
  });

  it('the twelfth pillar shows only at night: by day the story waits and says why', () => {
    const p = C.puzzleById.get('twelfth_pillar')!;
    const s = atStep('forest_stone', 'moon');
    s.gameMs = 0; // 6 in the morning
    expect(puzzleOpen(s, p, C)).toBe(false);
    expect(act(s, { kind: 'solve', puzzle: p.id, answer: p.solution }, C).ok).toBe(false);
    expect(puzzlesAt(s, C, 'twelfth-pillar').closed).toMatch(/giữa đêm/);
    const night = { ...s, gameMs: Math.ceil(((24 - C.rules.time.startHour) / 24) * dayMs(C.rules)) };
    expect(puzzleOpen(night, p, C)).toBe(true);
    expect(puzzlesAt(night, C, 'twelfth-pillar').open).toHaveLength(1);
  });

  it('Veyra and Rook are not in the world until the hollow, and the stone scene tells a dead Veyra apart', () => {
    for (const id of ['veyra', 'rook']) expect(C.residentById.get(id)!.appears).toBe('forest_veyra/hollow');
    const stone = C.dialogueById.get('stone_scene')!;
    const dead = { ...atStep('forest_stone', 'stone') };
    dead.story = { ...dead.story, flags: { veyra_end: 'kill' } };
    const alive = atStep('forest_stone', 'stone');
    expect(nodeText(dead, stone, 's1', C)).toMatch(/Valdor/);
    expect(nodeText(alive, stone, 's1', C)).toMatch(/Veyra/);
  });

  it('the chapters follow each other, and the first clue of the prophecy is found at the end', () => {
    let s = atStep('forest_stone', 'prophecy');
    s = playFlag(s, 'prophecy_1');
    expect(s.clues?.p01).toBeDefined();
    expect(s.clues?.gate_cracked).toBeDefined();
  });
});

describe('season 2: the swamp', () => {
  const choose = (s: VillageState, d: string, path: [string, number][]) => path.reduce((st, [node, choice]) => must(st, { kind: 'choose', dialogue: d, node, choice }), s);

  it('the deduction needs all three dots joined the right way, and wrong tries unlock hints', () => {
    const p = C.puzzleById.get('deduction')!;
    let s = atStep('swamp_body', 'scene');
    for (let i = 0; i < 3; i++) s = must(s, { kind: 'solve', puzzle: p.id, answer: [2, 0, 0] });
    expect(hintsUnlocked(s, p)).toHaveLength(1);
    s = must(s, { kind: 'solve', puzzle: p.id, answer: p.solution });
    expect(s.clues?.deduction).toBeDefined();
  });

  it('the water filter asks for what you carry, in the ratio 2 : 1 : 3', () => {
    const p = C.puzzleById.get('filter_water')!;
    const empty = atStep('swamp_water', 'recipe');
    expect(puzzleOpen(empty, p, C)).toBe(false);
    const s = atStep('swamp_water', 'recipe');
    Object.assign(s.items, { 'res:charcoal': 2, 'res:herb': 1, 'res:stone': 3 });
    expect(puzzleOpen(s, p, C)).toBe(true);
    expect(p.solution).toEqual([2, 1, 3]);
  });

  it('the raiders come only at night, and cleaning the water costs real herbs and tea', () => {
    expect(C.combat.monsters.hybrid.night).toBe(true);
    const base = atStep('swamp_mother', 'naiya');
    const bondPath: [string, number][] = [['a1', 0], ['a2', 0], ['a3', 2]];
    const ready = choose(base, 'naiya_talk', bondPath);
    expect(act(ready, { kind: 'choose', dialogue: 'naiya_talk', node: 'a4b', choice: 0 }, C).ok).toBe(false);
    Object.assign(ready.items, { 'res:herb': 8, 'food:herb_tea': 2 });
    const done = choose(ready, 'naiya_talk', [['a4b', 0]]);
    expect(done.story.flags?.naiya_end).toBe('bond');
    expect(done.story.trace?.k).toBe(1);
    expect(done.items['res:herb']).toBeUndefined();
    const kill = choose(atStep('swamp_mother', 'naiya'), 'naiya_talk', [['a1', 0], ['a2', 0], ['a3', 0], ['a4k', 0], ['a5k', 0]]);
    expect(kill.items['gear:naiya_robe']).toBe(1);
    const spare = choose(atStep('swamp_mother', 'naiya'), 'naiya_talk', [['a1', 0], ['a2', 0], ['a3', 1], ['a4s', 0]]);
    expect(spare.items['seed:night_lotus']).toBe(2);
  });

  it('Neris can be hidden or reported, and the second body brings the pocket fragment and the prophecy line', () => {
    const hid = choose(atStep('swamp_water', 'neris'), 'neris_meet', [['n1', 0], ['n2', 0], ['n3', 0]]);
    expect(hid.story.flags?.neris_met).toBe('hide');
    expect(hid.story.rep?.hk).toBe(1);
    const rep = choose(atStep('swamp_water', 'neris'), 'neris_meet', [['n1', 0], ['n2', 0], ['n3', 1]]);
    expect(rep.story.rep?.gh).toBe(1);
    const body = playFlag(atStep('swamp_order', 'second'), 'second_body');
    expect(body.clues?.f06).toBeDefined();
    const vein = playFlag(atStep('swamp_mother', 'reveal'), 'vein_known');
    expect(vein.clues?.p02).toBeDefined();
  });

  it('what you tell Kael is remembered, and Lira learns from how you answer her question about the dead', () => {
    for (const [i, who] of ['keep', 'lira', 'rook'].entries()) {
      const s = choose(atStep('swamp_order', 'kael'), 'kael_night', [['k1', 0], ['k2', i]]);
      expect(s.story.flags?.kael_said).toBe(who);
    }
    const s = choose(atStep('swamp_order', 'lira'), 'lira_teach3', [['l1', 0], ['l2a', 0]]);
    expect(s.story.values?.tb).toBe(1);
  });

  it('Neris and Naiya wait for their chapter', () => {
    expect(C.residentById.get('neris')!.appears).toBe('swamp_water/neris');
    expect(C.residentById.get('naiya')!.appears).toBe('swamp_mother/pool');
  });
});

describe('the rest of the plan: companions, the raid, the glove, small secrets', () => {
  const choose = (s: VillageState, d: string, path: [string, number][]) => path.reduce((st, [node, choice]) => must(st, { kind: 'choose', dialogue: d, node, choice }), s);
  const fences = (s: VillageState, n: number) => ({ ...s, structures: Array.from({ length: n }, (_, i) => ({ id: `f${i}`, kind: 'fence', x: 20 + i, y: 5 })) });

  it('with six fences up the baker is safe; without them she is gone and the village says so', () => {
    const safe = fences(atStep('swamp_water', 'dawn'), 6);
    const d = C.dialogueById.get('raid_dawn')!;
    expect(visibleChoices(safe, d, 'd1', C)).toHaveLength(1);
    const kept = choose(safe, 'raid_dawn', [['d1', 1], ['d2s', 0]]);
    expect(kept.story.flags?.raid_done).toBe('safe');
    expect(residentGone(kept, 'baker')).toBe(false);
    const lost = atStep('swamp_water', 'dawn');
    expect(visibleChoices(lost, d, 'd1', C)).toHaveLength(1);
    const after = choose(lost, 'raid_dawn', [['d1', 0], ['d2l', 0]]);
    expect(residentGone(after, 'baker')).toBe(true);
    expect(act(after, { kind: 'talk', npc: 'baker' }, C)).toMatchObject({ ok: false, reason: expect.stringContaining('không còn ở làng') });
    expect(after.npcs.baker.request).toBeTruthy(); // the old request is dropped at the next dawn
    expect(advance(after, dayMs(C.rules), C).state.npcs.baker.request).toBeNull();
  });

  it('Rook, if hidden, finds more on what monsters drop', () => {
    const gold = (flag?: string) => {
      const s = atStep('swamp_water', 'defend');
      if (flag) s.story = { ...s.story, flags: { ...(s.story.flags ?? {}), rook_met: flag } };
      return (must(s, { kind: 'defeat', monster: 'wolf' }) as VillageState).gold - s.gold;
    };
    expect(gold('help')).toBeGreaterThanOrEqual(gold());
  });

  it('the glove reaches farther after the prophecy, and the drowned pillar needs that', () => {
    const p = C.puzzleById.get('drowned_pillar')!;
    const base = atStep('swamp_water', 'enter');
    base.items['tool:seal_glove'] = 1;
    expect(puzzleOpen(base, p, C)).toBe(false);
    const reach = choose(atStep('forest_stone', 'prophecy'), 'prophecy_scene', [['p1', 0], ['p2', 0], ['p3', 0], ['p4', 0]]);
    expect(reach.story.flags?.glove_reach).toBe('yes');
    const swamp = { ...reach, story: { ...reach.story, done: [...(reach.story.done ?? [])] } };
    swamp.items['tool:seal_glove'] = 1;
    expect(puzzleOpen(swamp, p, C)).toBe(true);
  });

  it('the hen follows only someone who kept their word to Veyra, and the frog pays in coins for bread', () => {
    const base = atStep('swamp_body', 'found');
    base.story = { ...base.story, flags: { prophecy_1: 'yes', veyra_end: 'bond' } };
    base.items['food:bread'] = 2;
    const d = C.dialogueById.get('hen_crown')!;
    expect(visibleChoices(base, d, 'c1', C)).toHaveLength(1);
    const bonded = choose(base, 'hen_crown', [['c1', 0], ['c2f', 0]]);
    expect(bonded.items['gear:hen_crown']).toBe(1);
    const killed = { ...base, story: { ...base.story, flags: { prophecy_1: 'yes', veyra_end: 'kill' } } };
    expect(choose(killed, 'hen_crown', [['c1', 2], ['c2n', 0]]).items['gear:hen_crown']).toBeUndefined();
    const frog = choose(base, 'frog_coin', [['f1', 0], ['f2', 0]]);
    expect(frog.items['res:ancient_coin']).toBe(1);
    expect(frog.items['food:bread']).toBe(1);
  });

  it('Orrin trades herbs for tonics, and the Veyra armour is a chapter reward', () => {
    expect(C.barters.some((b) => b.npc === 'hermit' && b.get['food:heal_potion'])).toBe(true);
    expect(C.chapters.find((c) => c.id === 'forest_stone')!.reward?.items?.['gear:veyra_hide']).toBe(1);
  });
});

describe('seasons 1 and 2 finished: what you chose changes the world', () => {
  const choose = (s: VillageState, d: string, path: [string, number][]) => path.reduce((st, [node, choice]) => must(st, { kind: 'choose', dialogue: d, node, choice }), s);
  const withFlags = (s: VillageState, flags: Record<string, string>): VillageState => ({ ...s, story: { ...s.story, flags: { ...(s.story.flags ?? {}), ...flags } } });

  it('the forest asks for four fences before you go in, and the quest tab calls it building', () => {
    const s = atStep('forest_mist', 'fence');
    expect(kindOf(C.chapters.find((c) => c.id === 'forest_mist')!.steps[1])).toBe('build');
    const built = { ...s, structures: Array.from({ length: 4 }, (_, i) => ({ id: `f${i}`, kind: 'fence', x: 20 + i, y: 5 })) };
    const after = must(built, { kind: 'explore', cells: [] });
    expect(C.chapters[after.story.chapter].steps[after.story.step]?.id).not.toBe('fence');
  });

  it('killing Veyra fills the forest with shades by day, and the cheese trade opens only after a promise', () => {
    const zone = C.combat.zones.find((z) => z.id === 'void-forest')!;
    expect(zone.when).toEqual({ flag: 'veyra_end', is: 'kill' });
    const barter = C.barterById.get('valdor-mist-cheese')!;
    const base = fresh();
    expect(barterUnlocked(base, barter.id, C)).toBe(false);
    expect(barterUnlocked(withFlags(base, { veyra_end: 'spare' }), barter.id, C)).toBe(false);
    expect(barterUnlocked(withFlags(base, { veyra_end: 'bond' }), barter.id, C)).toBe(true);
  });

  it('Valdor says what happened to the forest according to what you did', () => {
    const d = C.dialogueById.get('valdor_after')!;
    const text = (end: string) => nodeText(withFlags(fresh(), { veyra_end: end }), d, 'a2', C);
    expect(text('kill')).toMatch(/bóng đen/);
    expect(text('spare')).toMatch(/chưa tới được/);
    expect(text('bond')).toMatch(/pho mát/);
  });

  it('killing Naiya takes Neris with her; sparing or cleaning the water leaves her, and cleaning gives her back a piece of her name', () => {
    const kill = choose(atStep('swamp_mother', 'naiya'), 'naiya_talk', [['a1', 0], ['a2', 0], ['a3', 0], ['a4k', 0], ['a5k', 0]]);
    expect(residentGone(kill, 'neris')).toBe(true);
    const spare = choose(atStep('swamp_mother', 'naiya'), 'naiya_talk', [['a1', 0], ['a2', 0], ['a3', 1], ['a4s', 0]]);
    expect(residentGone(spare, 'neris')).toBe(false);
    const d = C.dialogueById.get('neris_after')!;
    expect(nodeText(withFlags(fresh(), { naiya_end: 'bond' }), d, 'n2', C)).toMatch(/chữ N/);
    expect(C.combat.zones.find((z) => z.id === 'void-swamp')!.when).toEqual({ flag: 'naiya_end', is: 'kill' });
  });

  it('a recipe someone taught you stays closed until then', () => {
    const rc = C.recipeById.get('antidote')!;
    const s = fresh();
    s.items['res:herb'] = 2;
    s.items['crop:night_lotus:1'] = 1;
    expect(act(s, { kind: 'queue', station: 'kitchen', recipe: rc.id }, C)).toMatchObject({ ok: false, reason: expect.stringContaining('chưa biết công thức') });
    const taught = withFlags(s, { 'solved:filter_water': 'yes' });
    expect(act(taught, { kind: 'queue', station: 'kitchen', recipe: rc.id }, C).ok).toBe(true);
  });

  it('a wrong deduction costs half an hour of the day', () => {
    const s = atStep('swamp_body', 'scene');
    const r = act(s, { kind: 'solve', puzzle: 'deduction', answer: [2, 0, 0] }, C);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.state.gameMs).toBeGreaterThan(s.gameMs);
  });
});

describe('the chase after Rook', () => {
  it('the guards only run after you while the chase is on, and it ends when you decide about Rook', () => {
    const zone = C.combat.zones.find((z) => z.id === 'chase-patrol')!;
    expect(zone.when).toEqual({ flag: 'chase_active', is: 'yes' });
    const start = playFlag(atStep('forest_mist', 'rook'), 'rook_seen');
    expect(start.story.flags?.chase_active).toBe('yes');
    expect(C.chapters[start.story.chapter].steps[start.story.step].id).toBe('chase');
    const there = must(start, { kind: 'visit', place: 'rook-hideout' });
    expect(C.chapters[there.story.chapter].steps[there.story.step].id).toBe('rook_end');
    const hid = playFlag(there, 'rook_met');
    expect(hid.story.flags?.chase_active).toBe('no');
  });

  it('the map marker for a puzzle step points at the place where the puzzle is', () => {
    const step = C.chapters.find((c) => c.id === 'forest_mist')!.steps.find((s) => s.id === 'pillars')!;
    const places = C.world.landmarks.map((l) => ({ id: l.id, x: l.center[0], y: l.center[1] }));
    expect(stepTarget(step, places, C)).toEqual(places.find((p) => p.id === 'border-pillars'));
  });
});

describe('nothing is left dangling', () => {
  it('every clue in the book can be found somewhere', () => {
    const granted = new Set<string>();
    const add = (r?: { clues?: string[] }) => r?.clues?.forEach((c) => granted.add(c));
    for (const ch of C.chapters) (add(ch.reward), ch.steps.forEach((s) => add(s.reward)));
    for (const d of C.dialogues) for (const n of Object.values(d.nodes)) for (const c of n.choices) add(c.reward);
    for (const p of C.puzzles) add(p.reward);
    for (const f of C.factions) f.quests.forEach((q) => add(q.reward));
    // The first lines of counted collections are placed by hand and can come from the story's own beginning.
    expect([...C.clueById.keys()].filter((k) => !granted.has(k))).toEqual([]);
  });

  it('every rare seed has a use in a recipe', () => {
    const used = new Set(C.recipes.flatMap((r) => Object.keys(r.inputs)));
    for (const c of C.crops.filter((x) => x.rare)) expect([...used].some((k) => k.startsWith(`crop:${c.id}`)), c.id).toBe(true);
  });

  it('Zeph tempts you at both guardians and says something about each outcome', () => {
    expect(pendingScene(atStep('forest_veyra', 'hollow'), C)?.id).toBe('zeph_hollow');
    expect(pendingScene(atStep('swamp_mother', 'pool'), C)?.id).toBe('zeph_pool');
    const after = (flag: string, v: string) => ({ ...fresh(), story: { ...fresh().story, flags: { [flag]: v } } });
    expect(nodeText(after('veyra_end', 'kill'), C.dialogueById.get('zeph_after_veyra')!, 'a1', C)).toMatch(/giết nó rồi/);
    expect(nodeText(after('veyra_end', 'spare'), C.dialogueById.get('zeph_after_veyra')!, 'a1', C)).toMatch(/tha nó/);
    expect(nodeText(after('naiya_end', 'bond'), C.dialogueById.get('zeph_after_naiya')!, 'a1', C)).toMatch(/làm sạch/);
  });

  it('villagers have something to say about the later chapters', () => {
    const talkers = C.residents.filter((r) => Object.keys(r.lines).some((k) => /^from:(forest|swamp)/.test(k))).map((r) => r.id);
    expect(talkers.length).toBeGreaterThanOrEqual(14);
  });
});

describe('the rest of the plan, part two', () => {
  it('the main scenes notice which faction you are in', () => {
    const base = atStep('swamp_water', 'dawn');
    const d = C.dialogueById.get('raid_dawn')!;
    const texts = ['dl', 'gh', 'hk', 'ht'].map((f) => nodeText({ ...base, story: { ...base.story, flags: { faction: f } } }, d, 'd1', C));
    expect(new Set(texts).size).toBe(4);
    expect(nodeText(base, d, 'd1', C)).not.toBe(texts[0]);
  });

  it('a member gets an extra thing to say to Veyra and Naiya, and a stranger does not see it', () => {
    const base = atStep('forest_veyra', 'parley');
    const d = C.dialogueById.get('veyra_talk')!;
    const member = { ...base, story: { ...base.story, flags: { faction: 'hk' } } };
    expect(visibleChoices(member, d, 'v3', C)).toHaveLength(3);
    expect(visibleChoices(base, d, 'v3', C)).toHaveLength(2);
    const n = C.dialogueById.get('naiya_talk')!;
    expect(visibleChoices(member, n, 'a3', C).length).toBe(visibleChoices(base, n, 'a3', C).length + 1);
  });

  it('Rook\'s knife is a fraction of your own blow, now and then', () => {
    expect(ROOK_SHARE).toBeGreaterThan(0);
    expect(ROOK_SHARE).toBeLessThan(1);
    expect(ROOK_EVERY).toBeGreaterThanOrEqual(3);
  });
});

describe('season 3: the crag', () => {
  const choose = (s: VillageState, d: string, path: [string, number][]) => path.reduce((st, [node, choice]) => must(st, { kind: 'choose', dialogue: d, node, choice }), s);
  const withFlags = (s: VillageState, flags: Record<string, string>): VillageState => ({ ...s, story: { ...s.story, flags: { ...(s.story.flags ?? {}), ...flags } } });

  it('Tor is missing from the village while he is trapped, and back when he is saved', () => {
    const start = playFlag(atStep('crag_dig', 'call'), 'tor_missing');
    expect(residentGone(start, 'miner')).toBe(true);
    const saved = choose(withFlags(atStep('crag_trapped', 'rescue'), { machine_choice: 'on' }), 'rescue_scene', [['r1', 0], ['r2t', 0]]);
    expect(residentGone(saved, 'miner')).toBe(false);
    expect(saved.story.flags?.rescue).toBe('tor');
    expect(saved.clues?.f07).toBeDefined();
  });

  it('the scale needs what you carry, and the mirrors need the reaching glove and hurt when wrong', () => {
    const scale = C.puzzleById.get('scale_machine')!;
    expect(puzzleOpen(atStep('crag_dig', 'scale'), scale, C)).toBe(false);
    const s = atStep('crag_dig', 'scale');
    Object.assign(s.items, { 'res:stone': 3, 'res:iron_ore': 1, 'res:charcoal': 2 });
    expect(puzzleOpen(s, scale, C)).toBe(true);
    const mirror = C.puzzleById.get('mirror_hall')!;
    const m = atStep('crag_dig', 'mirrors');
    m.items['tool:seal_glove'] = 1;
    expect(puzzleOpen(m, mirror, C)).toBe(false); // the glove does not reach yet
    const reach = withFlags(m, { glove_reach: 'yes' });
    expect(puzzleOpen(reach, mirror, C)).toBe(true);
    const before = reach.combat.hp;
    const after = must(reach, { kind: 'solve', puzzle: mirror.id, answer: [0, 0, 0] });
    expect(after.combat.hp).toBeLessThan(before);
    expect(after.combat.hp).toBeGreaterThanOrEqual(1);
  });

  it('saving everyone is possible either way you chose before; the machine ends up off', () => {
    for (const m of ['off', 'on']) {
      const s = choose(withFlags(atStep('crag_trapped', 'rescue'), { machine_choice: m }), 'rescue_scene', [['r1', 0], ['r2a', 0]]);
      expect(s.story.flags?.rescue).toBe('all');
      expect(s.story.flags?.machine_choice).toBe('off');
    }
    const d = C.dialogueById.get('rescue_scene')!;
    expect(visibleChoices(withFlags(atStep('crag_trapped', 'rescue'), { machine_choice: 'on' }), d, 'r1', C)).toHaveLength(2);
  });

  it('Ordun: a wrong name sends you back, the right one needs what you read at the bottom of the mine', () => {
    const base = atStep('crag_trapped', 'ordun');
    const bond = choose(base, 'ordun_talk', [['u1', 0], ['u1p', 0], ['u2', 2], ['u3b', 0], ['u3n', 0], ['u3b', 1], ['u3y', 0]]);
    expect(bond.story.flags?.ordun_end).toBe('bond');
    expect(bond.story.trace?.k).toBe(1);
    expect(bond.clues?.p02b).toBeDefined();
    const kill = choose(base, 'ordun_talk', [['u1', 0], ['u1p', 0], ['u2', 0], ['u3k', 0]]);
    expect(kill.items['gear:ordun_hammer']).toBe(1);
    const spare = choose(base, 'ordun_talk', [['u1', 0], ['u1p', 0], ['u2', 1], ['u3s', 0]]);
    expect(spare.items['seed:stone_bloom']).toBe(2);
    expect(C.cropById.get('stone_bloom')?.rare).toBe(true);
  });

  it('Skadira asks for your silence: the puzzle waits for three fragments from before', () => {
    const p = C.puzzleById.get('silence_trial')!;
    const s = atStep('crag_peak', 'silence');
    expect(puzzleOpen(s, p, C)).toBe(false);
    s.clues = { f01: 1, f02: 1, f03: 1 };
    expect(puzzleOpen(s, p, C)).toBe(true);
    const done = must(s, { kind: 'solve', puzzle: p.id, answer: p.solution });
    expect(done.clues?.f09).toBeDefined();
  });

  it('the vision gives the first page of the stranger\'s diary, and the letter\'s ink', () => {
    const s = playFlag(atStep('crag_peak', 'vision'), 'vision_seen');
    expect(s.clues?.butcher_note1).toBeDefined();
    expect(s.clues?.ink_dry).toBeDefined();
    expect(C.investigation.mysteries.find((m) => m.id === 'butcher')?.total).toBe(9);
  });

  it('Lira asks why you came back quiet, and how you answer teaches her', () => {
    const s = choose(atStep('crag_peak', 'lira'), 'lira_teach4', [['l1', 2], ['l2c', 0]]);
    expect(s.story.values?.pk).toBe(1);
    expect(s.story.flags?.lira_teach4).toBe('pk');
  });

  it('the guardians of the peak and the heart wait for their chapters', () => {
    expect(C.residentById.get('skadira')!.appears).toBe('crag_peak/climb');
    expect(C.residentById.get('ordun')!.appears).toBe('crag_trapped/ordun_hall');
  });
});

describe('season 3 finished: what you chose changes the crag', () => {
  const withFlags = (s: VillageState, flags: Record<string, string>): VillageState => ({ ...s, story: { ...s.story, flags: { ...(s.story.flags ?? {}), ...flags } } });

  it('leaving the machine on brings grey guards; killing Ordun brings golems down the slopes', () => {
    expect(C.combat.zones.find((z) => z.id === 'crag-grey')!.when).toEqual({ flag: 'machine_choice', is: 'on' });
    expect(C.combat.zones.find((z) => z.id === 'crag-quake')!.when).toEqual({ flag: 'ordun_end', is: 'kill' });
    expect(C.combat.monsters.grey_guard.name).toBe('Lính áo xám');
  });

  it('Tor trades ore for bread after a bond, and stone after a spare, and nothing after a kill', () => {
    const base = fresh();
    expect(barterUnlocked(withFlags(base, { ordun_end: 'bond' }), 'tor-bond-ore', C)).toBe(true);
    expect(barterUnlocked(withFlags(base, { ordun_end: 'spare' }), 'tor-bond-ore', C)).toBe(false);
    expect(barterUnlocked(withFlags(base, { ordun_end: 'spare' }), 'tor-spare-stone', C)).toBe(true);
    expect(barterUnlocked(withFlags(base, { ordun_end: 'kill' }), 'tor-spare-stone', C)).toBe(false);
  });

  it('the vision also teaches the glove to hold, and that opens the cache behind the ice, which needs the number from the first page', () => {
    const glove = playFlag(atStep('crag_peak', 'vision'), 'vision_seen');
    expect(glove.story.flags?.glove_hold).toBe('yes');
    const p = C.puzzleById.get('cache_door')!;
    expect(puzzleOpen(fresh(), p, C)).toBe(false);
    glove.items['tool:seal_glove'] = 1;
    expect(puzzleOpen(glove, p, C)).toBe(true);
    const done = must(glove, { kind: 'solve', puzzle: p.id, answer: p.solution });
    expect(done.clues?.butcher_note2).toBeDefined();
    expect(done.clues?.butcher_note3).toBeDefined();
    expect(stepTarget(C.chapters.find((c) => c.id === 'crag_dig')!.steps[0], [], C)).toBeNull();
  });

  it('Zeph tempts you at Ordun and talks about it afterwards; Valdor and Skadira have their say', () => {
    expect(pendingScene(atStep('crag_trapped', 'ordun_hall'), C)?.id).toBe('zeph_heart');
    const flags = (e: string, m = 'off') => withFlags(fresh(), { ordun_end: e, machine_choice: m });
    expect(nodeText(flags('kill'), C.dialogueById.get('zeph_after_ordun')!, 'a1', C)).toMatch(/đập vỡ/);
    expect(nodeText(flags('bond'), C.dialogueById.get('zeph_after_ordun')!, 'a1', C)).toMatch(/tên người tạc/);
    expect(nodeText(flags('kill'), C.dialogueById.get('valdor_crag')!, 'a1', C)).toMatch(/núi lở/);
    expect(nodeText(flags('spare', 'on'), C.dialogueById.get('valdor_crag')!, 'a2', C)).toMatch(/còn đập nhè nhẹ/);
    const v = withFlags(fresh(), { vision_seen: 'yes' });
    v.clues = { ink_dry: 1 };
    expect(dialogueFor(v, 'skadira', C)?.id).toBe('skadira_verse');
    expect(playFlag(v, 'skadira_verse').clues?.p03a).toBeDefined();
  });

  it('a member has something to say to Ordun, and the main scenes of the crag notice the faction', () => {
    const base = atStep('crag_trapped', 'ordun');
    const d = C.dialogueById.get('ordun_talk')!;
    const member = withFlags(base, { faction: 'ht' });
    expect(visibleChoices(member, d, 'u2', C).length).toBe(visibleChoices(base, d, 'u2', C).length + 1);
    const o = C.dialogueById.get('order_scene')!;
    const texts = ['gh', 'dl', 'ht'].map((f) => nodeText(withFlags(atStep('crag_dig', 'order'), { faction: f }), o, 'o2', C));
    expect(new Set(texts).size).toBe(3);
  });

  it('villagers speak about the crag too', () => {
    const talkers = C.residents.filter((r) => Object.keys(r.lines).some((k) => /^from:crag/.test(k))).map((r) => r.id);
    expect(talkers.length).toBeGreaterThanOrEqual(12);
  });
});

describe('season 4: the ash field', () => {
  const choose = (s: VillageState, d: string, path: [string, number][]) => path.reduce((st, [node, choice]) => must(st, { kind: 'choose', dialogue: d, node, choice }), s);
  const withFlags = (s: VillageState, flags: Record<string, string>): VillageState => ({ ...s, story: { ...s.story, flags: { ...(s.story.flags ?? {}), ...flags } } });

  it('Lira\'s Mạch starts when the chapter does, falls with the days, and is fed with food', () => {
    const before = fresh();
    expect(liraVein(before, C)).toBeNull();
    const s = atStep('ash_fade', 'feed');
    expect(liraStarted(s)).toBe(true);
    expect(liraVein(s, C)).toBe(C.lira.startAt);
    const later = { ...s, gameMs: s.gameMs + 3 * dayMs(C.rules) };
    expect(liraVein(later, C)).toBeCloseTo(C.lira.startAt - 3 * C.lira.decayPerDay, 5);
    later.items['food:antidote'] = 1;
    const fed = must(later, { kind: 'feedLira', item: 'food:antidote' });
    expect(liraVein(fed, C)).toBeCloseTo(C.lira.startAt - 3 * C.lira.decayPerDay + 15, 0);
    expect(fed.story.flags?.lira_fed).toBe('yes');
    expect(act(fed, { kind: 'feedLira', item: 'res:log' }, C).ok).toBe(false);
    expect(act(fresh(), { kind: 'feedLira', item: 'food:herb_tea' }, C).ok).toBe(false);
  });

  it('what you chose with Kalrath changes how fast she fades, from then on and not backwards', () => {
    const s = atStep('ash_dragon', 'kal');
    const t0 = s.gameMs + 2 * dayMs(C.rules);
    const kill = choose({ ...s, gameMs: t0 }, 'kalrath_talk', [['k1', 0], ['k2', 0], ['k3', 0], ['k4', 0], ['k5k', 0]]);
    const here = liraVein(kill, C)!;
    expect(here).toBeCloseTo(C.lira.startAt - 2 * C.lira.decayPerDay, 0);
    const day = liraVein({ ...kill, gameMs: t0 + dayMs(C.rules) }, C)!;
    expect(here - day).toBeCloseTo(C.lira.decayPerDay * 1.5, 1);
    const bond = withFlags(kill, { kalrath_end: 'bond' });
    const slow = liraVein({ ...bond, gameMs: kill.gameMs + dayMs(C.rules) }, C)!;
    expect(here - slow).toBeLessThan(C.lira.decayPerDay);
  });

  it('the statues need gestures, not blows, and a wrong one burns', () => {
    const p = C.puzzleById.get('statue_law')!;
    const s = atStep('ash_field', 'law');
    const hp = s.combat.hp;
    const burnt = must(s, { kind: 'solve', puzzle: p.id, answer: [1, 0, 1] });
    expect(burnt.combat.hp).toBeLessThan(hp);
    const done = must(s, { kind: 'solve', puzzle: p.id, answer: p.solution });
    expect(done.clues?.f10).toBeDefined();
    expect(done.clues?.statue_note).toBeDefined();
  });

  it('the seven memories need the two earlier leads, cost time when wrong, and the answer is three false ones', () => {
    const p = C.puzzleById.get('seven_shards')!;
    const s = atStep('ash_field', 'memory');
    expect(puzzleOpen(s, p, C)).toBe(false);
    s.clues = { scar_mismatch: 1, ink_dry: 1 };
    expect(puzzleOpen(s, p, C)).toBe(true);
    expect(p.solution.filter((x) => x === 1)).toHaveLength(3);
    const wrong = must(s, { kind: 'solve', puzzle: p.id, answer: [0, 0, 0, 0, 0, 0, 0] });
    expect(wrong.gameMs).toBeGreaterThan(s.gameMs);
    const done = must(s, { kind: 'solve', puzzle: p.id, answer: p.solution });
    expect(done.clues?.memory_false).toBeDefined();
    expect(done.clues?.f11).toBeDefined();
  });

  it('the dream is a long scene that starts by itself', () => {
    expect(pendingScene(atStep('ash_field', 'dream'), C)?.id).toBe('ash_dream');
    expect(playFlag(atStep('ash_field', 'dream'), 'dream_seen').clues?.dream_table).toBeDefined();
  });

  it('breaking the chain needs the seals gathered over three seasons and the glove; killing and sparing do not', () => {
    const base = atStep('ash_dragon', 'kal');
    const d = C.dialogueById.get('kalrath_talk')!;
    expect(visibleChoices(base, d, 'k5b', C)).toHaveLength(1); // only "come back later"
    const ready = { ...base, clues: { f02: 1, f04: 1, f07: 1 } };
    ready.items['tool:seal_glove'] = 1;
    expect(visibleChoices(ready, d, 'k5b', C)).toHaveLength(2);
    const bond = choose(ready, 'kalrath_talk', [['k1', 0], ['k2', 0], ['k3', 0], ['k4', 2], ['k5b', 0]]);
    expect(bond.story.flags?.kalrath_end).toBe('bond');
    expect(bond.items['gear:kalrath_ember']).toBe(1);
    expect(bond.clues?.p03).toBeDefined();
    const spare = choose(base, 'kalrath_talk', [['k1', 0], ['k2', 0], ['k3', 0], ['k4', 1], ['k5s', 0]]);
    expect(spare.items['seed:dragon_fire']).toBeGreaterThanOrEqual(3);
    const kill = choose(base, 'kalrath_talk', [['k1', 0], ['k2', 0], ['k3', 0], ['k4', 0], ['k5k', 0]]);
    expect(kill.items['gear:kalrath_scale']).toBe(1);
  });

  it('the consequences: frost after a kill, embers after a spare, an ally\'s trade after a bond, and the dragon broth feeds Lira best', () => {
    expect(C.combat.zones.find((z) => z.id === 'ash-frost')!.when).toEqual({ flag: 'kalrath_end', is: 'kill' });
    expect(C.combat.zones.find((z) => z.id === 'ash-burn')!.when).toEqual({ flag: 'kalrath_end', is: 'spare' });
    expect(barterUnlocked(withFlags(fresh(), { kalrath_end: 'bond' }), 'kalrath-ember', C)).toBe(true);
    expect(barterUnlocked(withFlags(fresh(), { kalrath_end: 'kill' }), 'kalrath-ember', C)).toBe(false);
    expect(Math.max(...Object.values(C.lira.feed))).toBe(C.lira.feed['food:dragon_broth']);
    expect(C.cropById.get('dragon_fire')?.rare).toBe(true);
  });

  it('the scale shows the old teacher, the hidden gate is named, and Lira remembers the table at the end', () => {
    const s = playFlag(atStep('ash_memory', 'scale'), 'scale_seen');
    expect(s.clues?.f12).toBeDefined();
    expect(s.clues?.g13_a).toBeDefined();
    expect(C.investigation.mysteries.find((m) => m.id === 'gate13')?.total).toBe(3);
    expect(pendingScene(atStep('ash_memory', 'hook'), C)?.id).toBe('lira_hook4');
    const l = choose(atStep('ash_memory', 'lira'), 'lira_teach5', [['l1', 0], ['l2a', 0]]);
    expect(l.story.values?.tb).toBe(1);
  });

  it('Zeph, the faction and the villagers all have their say in the ash field', () => {
    expect(pendingScene(atStep('ash_dragon', 'flame'), C)?.id).toBe('zeph_ash');
    const k = C.dialogueById.get('kalrath_talk')!;
    const base = atStep('ash_dragon', 'kal');
    expect(visibleChoices(withFlags(base, { faction: 'hk' }), k, 'k4', C).length).toBe(visibleChoices(base, k, 'k4', C).length + 1);
    const talkers = C.residents.filter((r) => Object.keys(r.lines).some((key) => /^from:ash/.test(key))).map((r) => r.id);
    expect(talkers.length).toBeGreaterThanOrEqual(12);
    expect(nodeText(withFlags(fresh(), { kalrath_end: 'kill' }), C.dialogueById.get('zeph_after_kalrath')!, 'a1', C)).toMatch(/giết bà ta/);
  });

  it('the statue gives a rare seed for bread, and Lira and Ilva speak when her Mạch is low', () => {
    const base = withFlags(fresh(), {});
    base.items['food:bread'] = 1;
    const s = choose(base, 'statue_bread', [['s1', 0], ['s2', 0]]);
    expect(s.items['seed:dragon_fire']).toBe(1);
    const low = atStep('ash_fade', 'feed');
    low.story = { ...low.story, flags: { ...(low.story.flags ?? {}), exam_done: 'yes', truth_told: 'yes', lira_val: '30', lira_at: String(low.gameMs) } };
    expect(dialogueFor(low, 'lira', C)?.id).toBe('lira_fading');
    expect(dialogueFor(low, 'healer', C)?.id).not.toBe('ilva_low'); // not below 25 yet
    const lower = { ...low, story: { ...low.story, flags: { ...low.story.flags, lira_val: '10' } } };
    expect(dialogueFor(lower, 'healer', C)?.id).toBe('ilva_low');
  });
});
