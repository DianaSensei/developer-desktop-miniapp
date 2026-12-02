/**
 * A dial puzzle (content/puzzles.json): each dial cycles through its symbols; "Thử" asks the game to check them.
 * Wrong tries are counted by the game and unlock hints (one per three tries), shown here.
 */
import { useState } from 'react';
import { CONTENT as C } from '../sim/content';
import { hintsUnlocked, puzzleTries } from '../sim/puzzle';
import type { VillageState } from '../sim/village';
import { DialogShell } from './DialogShell';
import { SmallButton } from './FarmHud';

export function PuzzleDialog({ v, puzzle, onTry, onClose }: { v: VillageState; puzzle: string; /** Returns true when the answer was right. */ onTry(answer: number[]): boolean; onClose(): void }) {
  const p = C.puzzleById.get(puzzle)!;
  const [vals, setVals] = useState<number[]>(() => p.dials.map(() => 0));
  const [msg, setMsg] = useState('');
  const hints = hintsUnlocked(v, p);
  const tries = puzzleTries(v, p.id);
  const turn = (i: number, by: number) => setVals((a) => a.map((x, j) => (j === i ? (x + by + p.dials[i].symbols.length) % p.dials[i].symbols.length : x)));
  const attempt = () => {
    if (onTry(vals)) onClose();
    else setMsg(p.wrongMinutes ? `Chưa đúng. Bạn mất ${p.wrongMinutes} phút suy nghĩ lại từ đầu.` : 'Chưa đúng. Các ký hiệu không phản ứng.');
  };
  return (
    <DialogShell width={460} onClose={onClose} label={p.title}>
      <div style={{ color: '#ffd166', fontSize: 15, marginBottom: 6 }}>{p.title}</div>
      <div style={{ fontSize: 13, lineHeight: 1.55, color: '#e8e2d4', marginBottom: 10 }}>{p.text}</div>
      <div style={{ display: 'flex', gap: 10, justifyContent: 'center', margin: '10px 0' }}>
        {p.dials.map((d, i) => (
          <div key={i} style={{ display: 'grid', gap: 4, justifyItems: 'center' }}>
            <div style={{ fontSize: 11, color: '#9a917f' }}>{d.label}</div>
            <SmallButton onClick={() => turn(i, -1)} aria-label={`${d.label} trước`}>▲</SmallButton>
            <div role="img" aria-label={`${d.label}: ${d.symbols[vals[i]]}`} style={{ background: '#2a2418', borderRadius: 10, minWidth: 64, padding: '10px 6px', fontSize: 26, textAlign: 'center' }}>{d.symbols[vals[i]]}</div>
            <SmallButton onClick={() => turn(i, 1)} aria-label={`${d.label} sau`}>▼</SmallButton>
          </div>
        ))}
      </div>
      {msg && <div style={{ color: '#ff8a7a', fontSize: 12, textAlign: 'center' }}>{msg}</div>}
      {hints.map((h, i) => (
        <div key={i} style={{ fontSize: 12, color: '#9ad0ff', marginTop: 4 }}>💡 {h}</div>
      ))}
      {(p.hints?.length ?? 0) > hints.length && <div style={{ fontSize: 11, color: '#8a8272', marginTop: 4 }}>Còn {3 - (tries % 3)} lần thử sai nữa sẽ có gợi ý.</div>}
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 12 }}>
        <SmallButton onClick={onClose}>Để sau</SmallButton>
        <SmallButton onClick={attempt}>Thử</SmallButton>
      </div>
    </DialogShell>
  );
}
