/**
 * The factions panel (key H). Without a faction: the four of them, what each offers and whether you can join.
 * In one: your rank and standing, what the faction sells, its errands, and leaving (which asks twice).
 */
import { useState } from 'react';
import { CONTENT as C, type FactionDef } from '../sim/content';
import { skillConditions } from '../sim/combat';
import { cooldownLeft, factionOf, gameSpan, joinBlock, LEAVE_PENALTY, questClaimed, rankIn, REJOIN_HOURS } from '../sim/faction';
import { itemName, type VillageState } from '../sim/village';
import { DialogShell } from './DialogShell';
import { SmallButton } from './FarmHud';
import { ItemIcon } from './ui';

const muted = { color: '#9a917f', fontSize: 11 } as const;
const card = { background: '#2a2418', borderRadius: 10, padding: '8px 10px' } as const;

export interface FactionActions {
  join(id: string): void;
  leave(): void;
  buy(item: string): void;
  claim(quest: string): void;
  learn(skill: string): void;
}

function Overview({ v, actions }: { v: VillageState; actions: FactionActions }) {
  const left = cooldownLeft(v, C);
  return (
    <>
      <div style={{ ...muted, marginBottom: 6, lineHeight: 1.5 }}>Bạn chưa theo phe nào. Mỗi lúc chỉ ở một phe. Rời phe thì mất {LEAVE_PENALTY} điểm danh tiếng, mất đồ của phe, và {REJOIN_HOURS} giờ game sau mới vào phe khác được.</div>
      {left > 0 && <div style={{ color: '#ffb36b', fontSize: 12, marginBottom: 6 }}>Còn {gameSpan(left, C)} (giờ game) nữa mới vào phe khác được.</div>}
      <div style={{ display: 'grid', gap: 6 }}>
        {C.factions.map((f) => {
          const block = joinBlock(v, f.id, C);
          return (
            <div key={f.id} style={card}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span style={{ color: f.color, fontSize: 14 }}>
                  {f.icon} {f.name}
                </span>
                <SmallButton onClick={() => actions.join(f.id)} disabled={!!block}>
                  Gia nhập
                </SmallButton>
              </div>
              <div style={{ fontSize: 12, lineHeight: 1.45, margin: '4px 0', color: '#e8e2d4' }}>{f.blurb}</div>
              <div style={muted}>{f.perks.join(' · ')}</div>
              {block && <div style={{ ...muted, color: '#ff8a7a', marginTop: 3 }}>{block}</div>}
            </div>
          );
        })}
      </div>
    </>
  );
}

function Member({ v, f, actions }: { v: VillageState; f: FactionDef; actions: FactionActions }) {
  const [tab, setTab] = useState<'store' | 'skills' | 'quests' | 'leave'>('store');
  const [sure, setSure] = useState(false);
  const rank = rankIn(v, f.id, C);
  const rep = v.story.rep?.[f.id] ?? 0;
  const next = f.ranks[rank];
  return (
    <>
      <div style={{ ...card, marginBottom: 8 }}>
        <div style={{ color: f.color, fontSize: 15 }}>
          {f.icon} {f.name} · {f.ranks[rank - 1].name}
        </div>
        <div style={{ ...muted, marginTop: 2 }}>
          Danh tiếng {rep}
          {next ? ` (bậc ${next.name} từ ${next.rep})` : ' (bậc cao nhất)'}. Nói với {C.residentById.get(f.leader)?.name} để nghe chuyện của phe.
        </div>
        {next && <div style={{ height: 6, background: '#1a1714', borderRadius: 3, marginTop: 4 }}><div style={{ height: '100%', borderRadius: 3, width: `${Math.min(100, (rep / next.rep) * 100)}%`, background: f.color }} /></div>}
      </div>
      <div role="tablist" style={{ display: 'flex', gap: 4, marginBottom: 8 }}>
        {([['store', 'Kho phe'], ['skills', 'Kỹ năng'], ['quests', 'Việc phe giao'], ['leave', 'Rời phe']] as const).map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} type="button" onClick={() => (setTab(id), setSure(false))} style={{ background: tab === id ? '#4a3a1c' : '#2a2418', color: tab === id ? '#fff3c4' : '#c8bfa8', border: 'none', borderRadius: 8, padding: '5px 10px', fontFamily: 'inherit', fontSize: 12, cursor: 'pointer' }}>
            {label}
          </button>
        ))}
      </div>
      {tab === 'store' && (
        <div style={{ display: 'grid', gap: 4 }}>
          {f.store.map((st) => {
            const locked = rank < st.rank;
            const owned = /^(tool|gear):/.test(st.item) && ((v.items[st.item] ?? 0) > 0 || Object.values(v.combat.equip).includes(st.item));
            return (
              <div key={st.item} style={{ ...card, display: 'flex', alignItems: 'center', gap: 8, opacity: locked ? 0.6 : 1 }}>
                <ItemIcon k={st.item} size={20} tip />
                <span style={{ flex: 1, fontSize: 13 }}>
                  {itemName(st.item, C)}
                  {locked && <span style={{ ...muted, marginLeft: 6 }}>(bậc {f.ranks[st.rank - 1].name})</span>}
                </span>
                <span style={{ fontSize: 12 }}>{st.price} ●</span>
                <SmallButton onClick={() => actions.buy(st.item)} disabled={locked || owned || v.gold < st.price}>
                  {owned ? 'Đã có' : 'Mua'}
                </SmallButton>
              </div>
            );
          })}
        </div>
      )}
      {tab === 'skills' && (
        <div style={{ display: 'grid', gap: 4 }}>
          <div style={muted}>Kỹ năng chiến đấu của phe. Học xong tự vào thanh phím tắt; rời phe là mất. Xếp phím ở bảng Nhân vật (C).</div>
          {Object.entries(C.combat.skills).filter(([, sk]) => sk.faction === f.id).map(([id, sk]) => {
            const known = v.combat.learned.includes(id);
            const conds = skillConditions(v, id, C);
            return (
              <div key={id} style={{ ...card, display: 'flex', alignItems: 'center', gap: 8, opacity: known ? 0.6 : 1 }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13 }}>{sk.icon} {sk.name}{known ? ' ✓' : ''}</div>
                  <div style={{ fontSize: 12, color: '#e8e2d4' }}>{sk.text}</div>
                  <div style={muted}>
                    {conds.map((c, i) => (
                      <span key={i} style={{ color: c.ok ? '#9fe39a' : '#ff8a7a', marginRight: 8 }}>
                        {c.ok ? '✓' : '✗'} {c.text}
                      </span>
                    ))}
                  </div>
                </div>
                <SmallButton onClick={() => actions.learn(id)} disabled={known || !conds.every((c) => c.ok)}>
                  Học
                </SmallButton>
              </div>
            );
          })}
        </div>
      )}
      {tab === 'quests' && (
        <div style={{ display: 'grid', gap: 4 }}>
          {f.quests.map((q) => {
            const done = questClaimed(v, f.id, q.id);
            const locked = rank < q.rank;
            const give = [q.give.gold ? `${q.give.gold} ●` : '', ...Object.entries(q.give.items ?? {}).map(([k, n]) => `${n} ${itemName(k, C)}`)].filter(Boolean).join(', ');
            const rep = Object.entries(q.rep ?? {}).map(([k, n]) => `${C.factionById.get(k)?.name ?? k} ${n > 0 ? '+' : ''}${n}`).join(', ');
            const have = (q.give.gold ?? 0) <= v.gold && Object.entries(q.give.items ?? {}).every(([k, n]) => (v.items[k] ?? 0) >= n);
            return (
              <div key={q.id} style={{ ...card, display: 'flex', alignItems: 'center', gap: 8, opacity: done || locked ? 0.6 : 1 }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13 }}>{done ? '✓ ' : ''}{q.text}</div>
                  <div style={muted}>
                    Nộp {give} · {rep}
                    {locked ? ` · cần bậc ${f.ranks[q.rank - 1].name}` : ''}
                  </div>
                </div>
                <SmallButton onClick={() => actions.claim(q.id)} disabled={done || locked || !have}>
                  Nộp
                </SmallButton>
              </div>
            );
          })}
        </div>
      )}
      {tab === 'leave' && (
        <div style={card}>
          <div style={{ fontSize: 13, lineHeight: 1.5 }}>Rời {f.name}: mất {LEAVE_PENALTY} điểm danh tiếng với phe này, mất tất cả đồ của phe (cả đồ đang mặc), các công thức của phe khóa lại. {REJOIN_HOURS} giờ game sau mới vào phe khác được, kể cả phe này.</div>
          <div style={{ marginTop: 8, display: 'flex', gap: 8 }}>
            {sure ? (
              <>
                <SmallButton onClick={() => actions.leave()}>Chắc chắn rời phe</SmallButton>
                <SmallButton onClick={() => setSure(false)}>Ở lại</SmallButton>
              </>
            ) : (
              <SmallButton onClick={() => setSure(true)}>Rời phe…</SmallButton>
            )}
          </div>
        </div>
      )}
    </>
  );
}

export function FactionDialog({ v, actions, onClose }: { v: VillageState; actions: FactionActions; onClose(): void }) {
  const mine = factionOf(v);
  const f = mine ? C.factionById.get(mine) : undefined;
  return (
    <DialogShell width={520} onClose={onClose} label="Phe phái">
      <div style={{ color: '#ffd166', fontSize: 15, marginBottom: 6 }}>⚑ Phe phái</div>
      {f ? <Member v={v} f={f} actions={actions} /> : <Overview v={v} actions={actions} />}
      <div style={{ textAlign: 'right', marginTop: 10 }}>
        <SmallButton onClick={onClose}>Đóng</SmallButton>
      </div>
    </DialogShell>
  );
}
