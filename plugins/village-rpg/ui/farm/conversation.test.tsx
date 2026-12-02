// @vitest-environment jsdom
import { act as reactAct } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { CONTENT as C } from '../sim/content';
import { act, newVillage, parseVillage, type VillageState } from '../sim/village';
import { buildVillage } from '../game/world';
import { NpcDialog } from './SocialHud';
import { StoryScene } from './StoryScene';
import { InvestigationBook } from './InvestigationBook';
import { PuzzleDialog } from './PuzzleDialog';
import { FactionDialog } from './FactionDialog';
import { pendingScene } from '../sim/dialogue';
import { TYPE_SPEED, Typed } from './talkAnim';

// The portrait is drawn on a canvas, which jsdom does not have.
vi.mock('./Portrait', () => ({ Portrait: () => null }));

afterEach(cleanup);

const W = buildVillage();
/** A new village standing at a step of the story, the earlier chapters done. */
const at = (chapter: string, step: string, mutate?: (s: VillageState) => void): VillageState => {
  const s = newVillage(C, W.parcels, 7, 1_000, W.nodes);
  s.tutorial = C.tutorial.length;
  mutate?.(s);
  const done = C.chapters.slice(0, C.chapters.findIndex((c) => c.id === chapter)).map((c) => c.id);
  const ch = C.chapters.find((c) => c.id === chapter)!;
  const idx = ch.steps.findIndex((st) => st.id === step);
  s.story = { ...s.story, done, cur: chapter, step: idx, count: 0, chapter: C.chapters.indexOf(ch) };
  return parseVillage(JSON.parse(JSON.stringify(s)), C);
};
const dialog = (v: VillageState, npc: string, onChoose: (d: string, n: string, c: number) => boolean, onTurnIn: () => void = () => {}) =>
  createElement(NpcDialog, { v, npc, line: 'Chào bạn.', onGift: () => {}, onDeliver: () => {}, onChoose, onTurnIn, onBarter: () => {}, onLearnSkill: () => {}, onClose: () => {} });

describe('the resident window: talk tab', () => {
  it('opens on the conversation the story has for this resident, with its answers', () => {
    const calls: [string, string, number][] = [];
    render(dialog(at('lamp_village', 'valdor'), 'valdor', (d, n, c) => (calls.push([d, n, c]), true)));
    expect(screen.getByText(/Chào bạn/)).toBeTruthy();
    const first = C.dialogueById.get('valdor_glove')!;
    const choice = first.nodes[first.start].choices[0];
    fireEvent.click(screen.getByText(choice.text, { exact: false }));
    expect(calls).toEqual([['valdor_glove', first.start, 0]]);
    expect(screen.getAllByText(/./).length).toBeGreaterThan(0);
  });

  it('does not move on when the game refuses the answer', () => {
    const d = C.dialogueById.get('valdor_glove')!;
    const nextText = d.nodes[d.nodes[d.start].choices[0].next!].text;
    render(dialog(at('lamp_village', 'valdor'), 'valdor', () => false));
    fireEvent.click(screen.getByText(d.nodes[d.start].choices[0].text, { exact: false }));
    expect(screen.queryByText(nextText.slice(0, 20), { exact: false })).toBeNull();
  });

  it('with no story to tell, you chat about topics, and deeper ones wait for more hearts', () => {
    const v = newVillage(C, W.parcels, 7, 1_000, W.nodes);
    render(dialog(v, 'farmer', () => true));
    fireEvent.click(screen.getByRole('tab', { name: /Trò chuyện/ }));
    const topic = C.residentById.get('farmer')!.topics![0];
    fireEvent.click(screen.getByText(topic.ask, { exact: false }));
    expect(screen.getByText(topic.say.slice(0, 20), { exact: false })).toBeTruthy();
  });
});

describe('the resident window: quests tab', () => {
  it('shows the quest the resident gives and what kind it is', () => {
    render(dialog(at('lamp_lira', 'meet'), 'lira', () => true));
    fireEvent.click(screen.getByRole('tab', { name: /Nhiệm vụ/ }));
    expect(screen.getAllByText(/Trò chuyện|Nói chuyện|Gặp/).length).toBeGreaterThan(0);
  });

  it('tells a resident with no story quest, and keeps the daily request', () => {
    render(dialog(at('lamp_lira', 'meet'), 'baker', () => true));
    fireEvent.click(screen.getByRole('tab', { name: /Nhiệm vụ/ }));
    expect(screen.getByText(/Không có nhiệm vụ nào/)).toBeTruthy();
    expect(screen.getByText(/Việc nhờ hôm nay/)).toBeTruthy();
  });
});

describe('the full-screen story scene', () => {
  it('plays a scene node by node, sending each answer to the game, and closes at the end', () => {
    const calls: string[] = [];
    let closed = 0;
    const v = at('lamp_wake', 'wake');
    const d = pendingScene(v, C)!;
    expect(d.id).toBe('wake_scene');
    render(createElement(StoryScene, { v, dialogue: d.id, onChoose: (dl, n, c) => (calls.push(`${n}:${c}`), true), onClose: () => closed++ }));
    expect(screen.getByRole('dialog', { name: /Cảnh truyện/ })).toBeTruthy();
    let node = d.start;
    for (let guard = 0; guard < 10 && node; guard++) {
      const c = d.nodes[node].choices[0];
      fireEvent.click(screen.getByText(c.text, { exact: false }));
      if (!c.next) break;
      node = c.next;
    }
    expect(calls.length).toBeGreaterThan(1);
    expect(closed).toBe(1);
  });

  it('keys 1-9 answer', () => {
    const calls: string[] = [];
    const v = at('lamp_wake', 'wake');
    render(createElement(StoryScene, { v, dialogue: 'wake_scene', onChoose: (dl, n, c) => (calls.push(`${n}:${c}`), true), onClose: () => {} }));
    fireEvent.keyDown(window, { key: '1' });
    expect(calls).toEqual(['n1:0']);
  });
});

describe('the investigation book', () => {
  it('always shows the chronicle as n/36 with blank slots, and reveals clues as they are found', () => {
    const v = at('lamp_lira', 'glyphs');
    const { rerender } = render(createElement(InvestigationBook, { v, onClose: () => {} }));
    expect(screen.getByRole('tab', { name: /Biên Niên Sử Gãy 0\/36/ })).toBeTruthy();
    expect(screen.getAllByText(/Chưa tìm thấy mảnh nào/).length).toBeGreaterThan(0);
    const f = { ...v, clues: { f01: 1 } };
    rerender(createElement(InvestigationBook, { v: f, onClose: () => {} }));
    expect(screen.getByRole('tab', { name: /Biên Niên Sử Gãy 1\/36/ })).toBeTruthy();
  });
});

describe('the puzzle panel', () => {
  it('turns dials and reports the answer; hints appear after wrong tries', () => {
    const p = C.puzzleById.get('lamp_glyphs')!;
    const tries: number[][] = [];
    const v = at('lamp_lira', 'glyphs', (s) => void s);
    const { rerender } = render(createElement(PuzzleDialog, { v, puzzle: p.id, onTry: (a) => (tries.push(a), false), onClose: () => {} }));
    fireEvent.click(screen.getByRole('button', { name: 'Thử' }));
    expect(tries).toEqual([p.dials.map(() => 0)]);
    expect(screen.getByText(/Chưa đúng/)).toBeTruthy();
    expect(screen.queryByText(/💡/)).toBeNull();
    const wrong = { ...v, story: { ...v.story, flags: { ...(v.story.flags ?? {}), [`tries:${p.id}`]: '3' } } };
    rerender(createElement(PuzzleDialog, { v: wrong, puzzle: p.id, onTry: () => false, onClose: () => {} }));
    expect(screen.getAllByText(/💡/).length).toBe(1);
  });
});

describe('conversation animation', () => {
  // The text is drawn whole, with the part not yet typed hidden: what is visible is the outer text minus the hidden rest.
  const visible = (c: HTMLElement) => {
    const outer = c.querySelector('span')!;
    const rest = outer.querySelector('span')?.textContent ?? '';
    return (outer.textContent ?? '').slice(0, (outer.textContent ?? '').length - rest.length);
  };
  it('the words type themselves out', () => {
    vi.useFakeTimers();
    try {
      const text = 'Một câu khá dài để gõ từng chữ một.';
      let done = 0;
      const { container } = render(createElement(Typed, { text, animate: true, onDone: () => done++ }));
      expect(visible(container)).toBe('');
      reactAct(() => vi.advanceTimersByTime(300));
      expect(visible(container).length).toBeGreaterThan(0);
      expect(visible(container).length).toBeLessThan(text.length);
      expect(done).toBe(0);
      reactAct(() => vi.advanceTimersByTime((text.length / TYPE_SPEED) * 1000 + 200));
      expect(visible(container)).toBe(text);
      expect(done).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('a click shows all the words at once', () => {
    vi.useFakeTimers();
    try {
      const text = 'Một câu khá dài để gõ từng chữ một.';
      const { container } = render(createElement(Typed, { text, animate: true }));
      fireEvent.click(container.querySelector('span')!);
      expect(visible(container)).toBe(text);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('the factions panel', () => {
  const actions = () => {
    const calls: string[] = [];
    return { calls, a: { join: (id: string) => calls.push(`join:${id}`), leave: () => calls.push('leave'), buy: (i: string) => calls.push(`buy:${i}`), claim: (q: string) => calls.push(`claim:${q}`), learn: (k: string) => calls.push(`learn:${k}`) } };
  };
  const open = (done: string[]) => {
    const v = at('lamp_lira', 'meet');
    return { ...v, story: { ...v.story, done } };
  };

  it('shows all four factions and lets you join only those that have found you', () => {
    const { calls, a } = actions();
    render(createElement(FactionDialog, { v: open(['lamp_wake', 'lamp_lira']), actions: a, onClose: () => {} }));
    for (const name of ['Hội Làng', 'Giáo hội', 'Hội kín', 'Hội Thợ']) expect(screen.getAllByText(new RegExp(name)).length).toBeGreaterThan(0);
    const joins = screen.getAllByRole('button', { name: 'Gia nhập' }) as HTMLButtonElement[];
    expect(joins.map((b) => b.disabled)).toEqual([false, true, true, true]);
    fireEvent.click(joins[0]);
    expect(calls).toEqual(['join:dl']);
  });

  it('a member sees the store and errands, and leaving asks twice', () => {
    const { calls, a } = actions();
    const base = open(['lamp_wake', 'lamp_lira']);
    const v = { ...base, gold: 1000, story: { ...base.story, flags: { ...(base.story.flags ?? {}), faction: 'dl' }, rep: { dl: 1, gh: 0, hk: 0, ht: 0 } } };
    render(createElement(FactionDialog, { v, actions: a, onClose: () => {} }));
    expect(screen.getByText(/Người trong làng/)).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button', { name: 'Mua' })[0]);
    expect(calls).toEqual(['buy:tool:village_hoe']);
    fireEvent.click(screen.getByRole('tab', { name: 'Việc phe giao' }));
    expect(screen.getByText(/Phát 10 ổ bánh mì/)).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Rời phe' }));
    fireEvent.click(screen.getByRole('button', { name: /Rời phe…/ }));
    expect(calls).toEqual(['buy:tool:village_hoe']);
    fireEvent.click(screen.getByRole('button', { name: 'Chắc chắn rời phe' }));
    expect(calls).toEqual(['buy:tool:village_hoe', 'leave']);
  });
});
