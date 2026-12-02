// @vitest-environment jsdom
import { act as reactAct } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { CONTENT as C } from '../sim/content';
import { act, newVillage, parseVillage, type VillageState } from '../sim/village';
import { buildVillage } from '../game/world';
import { NpcDialog } from './SocialHud';
import { TYPE_SPEED, Typed } from './talkAnim';

// The portrait is drawn on a canvas, which jsdom does not have.
vi.mock('./Portrait', () => ({ Portrait: () => null }));

afterEach(cleanup);

const W = buildVillage();
const atBridge = (): VillageState => {
  const s = newVillage(C, W.parcels, 7, 1_000, W.nodes);
  s.tutorial = C.tutorial.length;
  s.story = { ...s.story, done: ['arrival'], cur: 'bridge', step: 0, count: 0, chapter: 0 };
  return parseVillage(JSON.parse(JSON.stringify(s)), C);
};
const dialog = (v: VillageState, npc: string, onChoose: (d: string, n: string, c: number) => boolean, onTurnIn: () => void = () => {}) =>
  createElement(NpcDialog, { v, npc, line: 'Chào bạn.', onGift: () => {}, onDeliver: () => {}, onChoose, onTurnIn, onBarter: () => {}, onLearnSkill: () => {}, onClose: () => {} });

describe('the resident window: talk tab', () => {
  it('opens on the conversation the story has for this resident, with its answers', () => {
    const calls: [string, string, number][] = [];
    render(dialog(atBridge(), 'guard', (d, n, c) => (calls.push([d, n, c]), true)));
    expect(screen.getByText(/Chào bạn/)).toBeTruthy();
    expect(screen.getByText(/Bạn là người được gọi tới/)).toBeTruthy();
    fireEvent.click(screen.getByText(/Kể tôi nghe bên kia có gì/));
    expect(calls).toEqual([['bridge_briefing', 'hello', 0]]);
    // The resident answers with the next node, and the next answers appear.
    expect(screen.getByText(/ăn ánh lửa/)).toBeTruthy();
    expect(screen.getByText(/Tôi hiểu rồi\. Mở đường cho tôi/)).toBeTruthy();
  });

  it('does not move on when the game refuses the answer', () => {
    render(dialog(atBridge(), 'guard', () => false));
    fireEvent.click(screen.getByText(/Kể tôi nghe bên kia có gì/));
    expect(screen.queryByText(/ăn ánh lửa/)).toBeNull();
  });

  it('with no story to tell, you chat about topics, and deeper ones wait for more hearts', () => {
    const v = newVillage(C, W.parcels, 7, 1_000, W.nodes);
    render(dialog(v, 'farmer', () => true));
    fireEvent.click(screen.getByRole('tab', { name: /Trò chuyện/ })); // with no story to tell, the window opens on the request
    fireEvent.click(screen.getByText(/Năm nay mùa màng thế nào/));
    expect(screen.getByText(/Đất ở đây hiền/)).toBeTruthy();
    expect(screen.getByText(/Thân thiết hơn mới hỏi được/)).toBeTruthy();
  });

  it('a conversation closed with "leave" can be taken up again', () => {
    let v = atBridge();
    const { rerender } = render(dialog(v, 'guard', (d, n, c) => {
      const r = act(v, { kind: 'choose', dialogue: d, node: n, choice: c }, C);
      if (r.ok) v = r.state;
      return r.ok;
    }));
    fireEvent.click(screen.getByText(/Để tôi nghĩ thêm/));
    rerender(dialog(v, 'guard', () => true));
    expect(screen.getByText(/Nói tiếp chuyện lúc nãy/)).toBeTruthy();
    fireEvent.click(screen.getByText(/Nói tiếp chuyện lúc nãy/));
    expect(screen.getAllByText(/Bạn là người được gọi tới/).length).toBeGreaterThan(0);
  });
});

describe('the resident window: quests tab', () => {
  const at = (chapter: string, step: string, mutate?: (s: VillageState) => void): VillageState => {
    const s = newVillage(C, W.parcels, 7, 1_000, W.nodes);
    s.tutorial = C.tutorial.length;
    mutate?.(s);
    const done = C.chapters.slice(0, C.chapters.findIndex((c) => c.id === chapter)).map((c) => c.id);
    s.story = { ...s.story, done, cur: chapter, step: C.chapters.find((c) => c.id === chapter)!.steps.findIndex((st) => st.id === step), count: 0, chapter: 0 };
    return parseVillage(JSON.parse(JSON.stringify(s)), C);
  };

  it('shows the quest the resident gives, what kind it is, how far you are and where to go', () => {
    render(dialog(at('swamp', 'bogs'), 'hermit', () => true));
    fireEvent.click(screen.getByRole('tab', { name: /Nhiệm vụ/ }));
    expect(screen.getByText(/Đánh bại 5/)).toBeTruthy();
    expect(screen.getByText(/Chiến đấu · 0\/5/)).toBeTruthy();
    expect(screen.getByText(/📍 Đầm lầy Sương/)).toBeTruthy();
    expect(screen.getByText(/Hạ .* ở giữa đầm lầy/)).toBeTruthy(); // the next quest of theirs, shown as upcoming
  });

  it('a hand-over quest has a button that is off until you have enough, and gives when pressed', () => {
    let turned = 0;
    const step = C.chapters.find((c) => c.id === 'crag')!.steps.find((s) => s.id === 'feed')!;
    const { rerender } = render(dialog(at('crag', 'feed'), 'miner', () => true, () => turned++));
    fireEvent.click(screen.getByRole('tab', { name: /Nhiệm vụ/ }));
    const poor = screen.getByRole('button', { name: /Nộp 6/ }) as HTMLButtonElement;
    expect(poor.disabled).toBe(true);
    rerender(dialog(at('crag', 'feed', (s) => (s.items[step.check.give!] = 6)), 'miner', () => true, () => turned++));
    const rich = screen.getByRole('button', { name: /Nộp 6/ }) as HTMLButtonElement;
    expect(rich.disabled).toBe(false);
    fireEvent.click(rich);
    expect(turned).toBe(1);
  });

  it('tells a resident with no story quest, and keeps the daily request', () => {
    render(dialog(at('swamp', 'bogs'), 'baker', () => true));
    fireEvent.click(screen.getByRole('tab', { name: /Nhiệm vụ/ }));
    expect(screen.getByText(/Không có nhiệm vụ nào/)).toBeTruthy();
    expect(screen.getByText(/Việc nhờ hôm nay/)).toBeTruthy();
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
