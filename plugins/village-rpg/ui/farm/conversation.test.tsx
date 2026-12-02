// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { CONTENT as C } from '../sim/content';
import { act, newVillage, parseVillage, type VillageState } from '../sim/village';
import { buildVillage } from '../game/world';
import { NpcDialog } from './SocialHud';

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
const dialog = (v: VillageState, npc: string, onChoose: (d: string, n: string, c: number) => boolean) =>
  createElement(NpcDialog, { v, npc, line: 'Chào bạn.', onGift: () => {}, onDeliver: () => {}, onChoose, onBarter: () => {}, onLearnSkill: () => {}, onClose: () => {} });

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
