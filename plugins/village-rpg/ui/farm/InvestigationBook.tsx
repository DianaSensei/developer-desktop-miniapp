/**
 * The investigation book (key J): one tab per mystery. A counted mystery (the chronicle) always shows n/total
 * with its unfound slots blank; the others list the clues found and a hint for the next one.
 * Below sit the three things your choices have added up to: what Lira was taught, what you left behind, who trusts you.
 */
import { useState } from 'react';
import { CONTENT as C } from '../sim/content';
import type { VillageState } from '../sim/village';
import { DialogShell } from './DialogShell';
import { SmallButton } from './FarmHud';

export const foundCount = (v: VillageState, mystery: string): number => (C.investigation.mysteries.find((m) => m.id === mystery)?.clues ?? []).filter((c) => v.clues?.[c.id] !== undefined).length;

export function InvestigationBook({ v, onClose }: { v: VillageState; onClose(): void }) {
  const [tab, setTab] = useState(C.investigation.mysteries[0]?.id ?? '');
  const m = C.investigation.mysteries.find((x) => x.id === tab);
  if (!m) return null;
  const found = foundCount(v, m.id);
  const total = m.total ?? m.clues.length;
  return (
    <DialogShell width={520} onClose={onClose} label="Sổ điều tra">
      <div style={{ color: '#ffd166', fontSize: 15, marginBottom: 6 }}>📖 Sổ điều tra</div>
      <div role="tablist" style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 8 }}>
        {C.investigation.mysteries.map((x) => (
          <button key={x.id} role="tab" aria-selected={x.id === tab} type="button" onClick={() => setTab(x.id)} style={{ background: x.id === tab ? '#4a3a1c' : '#2a2418', color: x.id === tab ? '#fff3c4' : '#c8bfa8', border: 'none', borderRadius: 8, padding: '5px 10px', fontFamily: 'inherit', fontSize: 12, cursor: 'pointer' }}>
            {x.title} {foundCount(v, x.id)}/{x.total ?? x.clues.length}
          </button>
        ))}
      </div>
      <div style={{ fontSize: 12, color: '#9a917f', marginBottom: 8, lineHeight: 1.5 }}>{m.intro}</div>
      <div style={{ display: 'grid', gap: 5 }}>
        {m.clues.map((c) => {
          const has = v.clues?.[c.id] !== undefined;
          return (
            <div key={c.id} style={{ background: '#2a2418', borderRadius: 8, padding: '6px 10px', fontSize: 13, lineHeight: 1.5, color: has ? '#f1e6c8' : '#7a7264' }}>
              {has ? c.text : `? ${c.hint ?? 'Chưa tìm thấy.'}`}
            </div>
          );
        })}
        {Array.from({ length: Math.max(0, total - m.clues.length) }, (_, i) => (
          <div key={`blank${i}`} style={{ background: '#211c12', borderRadius: 8, padding: '6px 10px', fontSize: 12, color: '#5a5444' }}>
            ▢ Chưa tìm thấy mảnh nào ở đây
          </div>
        ))}
      </div>
      <div style={{ marginTop: 10, fontSize: 12, color: '#9a917f' }}>Đã tìm {found}/{total}.</div>
      <div style={{ marginTop: 10, display: 'grid', gap: 3, fontSize: 12, color: '#c8bfa8' }}>
        {v.story.values && Object.keys(v.story.values).length > 0 && <div>Điều bạn dạy Lira: {Object.entries(v.story.values).map(([k, n]) => `${k} ${n}`).join(' · ')}</div>}
        {v.story.flags?.rook_met === 'help' && <div>Đồng hành: Rook (+15% vàng khi hạ quái, ném dao vào quái gần bạn mỗi 5 giây)</div>}
        {v.story.rep && Object.keys(v.story.rep).length > 0 && <div>Danh tiếng: {Object.entries(v.story.rep).map(([k, n]) => `${k} ${n}`).join(' · ')}</div>}
      </div>
      <div style={{ textAlign: 'right', marginTop: 10 }}>
        <SmallButton onClick={onClose}>Đóng</SmallButton>
      </div>
    </DialogShell>
  );
}
