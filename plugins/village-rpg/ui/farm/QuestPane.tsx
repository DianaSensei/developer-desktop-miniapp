/**
 * The quests tab of a resident's window, the same for every resident: the story quests that are theirs
 * (what to do, how far you are, the reward, where to go), a button to hand over goods when that is the task,
 * and the request they have for you today.
 */
import { CONTENT as C, type QuestReward } from '../sim/content';
import { KIND_ICON, KIND_LABEL, questsFor, type QuestEntry } from '../sim/quests';
import { holdingFor } from '../sim/social';
import { itemName, type VillageState } from '../sim/village';
import { SmallButton } from './FarmHud';
import { ItemIcon } from './ui';

const muted = { color: '#9a917f', fontSize: 11 } as const;
const card = (state: QuestEntry['state']) => ({
  display: 'grid',
  gridTemplateColumns: '26px 1fr auto',
  gap: 8,
  alignItems: 'center',
  background: state === 'active' ? '#2a2418' : '#1d1915',
  opacity: state === 'upcoming' ? 0.6 : state === 'done' ? 0.75 : 1,
  borderRadius: 8,
  padding: '6px 8px',
});

/** Where a fight or a trip happens, in words. */
function whereOf(e: QuestEntry): string | null {
  if (!e.target) return null;
  if (e.target.kind === 'place') return C.world.landmarks.find((l) => l.id === e.target!.id)?.name ?? (e.target.id === 'camp' ? 'Trại cũ' : null);
  const z = C.combat.zones.find((zone) => zone.monster === e.target!.id);
  if (!z) return null;
  const cx = (z.area[0] + z.area[2]) / 2;
  const cy = (z.area[1] + z.area[3]) / 2;
  const region = C.world.regions.find((r) => cx >= r.area[0] && cx <= r.area[2] && cy >= r.area[1] && cy <= r.area[3]);
  return region?.name ?? null;
}

const rewardRow = (r: QuestReward | undefined) =>
  r && (r.gold || r.items || r.page) ? (
    <span style={{ ...muted, display: 'inline-flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
      🎁
      {r.gold ? <span>{r.gold} ●</span> : null}
      {Object.entries(r.items ?? {}).map(([k, n]) => (
        <span key={k} style={{ display: 'inline-flex', gap: 3, alignItems: 'center' }}>
          <ItemIcon k={k} size={12} tip />
          {n}
        </span>
      ))}
      {r.page ? <span>📜</span> : null}
    </span>
  ) : null;

export function QuestPane({ v, npc, onDeliver, onTurnIn }: { v: VillageState; npc: string; onDeliver(): void; onTurnIn(): void }) {
  const { entries, doneBefore } = questsFor(v, npc, C);
  const req = v.npcs[npc]?.request;
  const goods = (m: Record<string, number>) =>
    Object.entries(m).map(([k, n]) => (
      <span key={k} style={{ display: 'inline-flex', gap: 4, alignItems: 'center', marginRight: 6 }}>
        <ItemIcon k={k} size={14} tip />
        {n} {itemName(k, C)}
      </span>
    ));
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      <div style={{ display: 'grid', gap: 4 }}>
        <div style={{ ...muted, textTransform: 'uppercase', letterSpacing: 0.8, fontSize: 10 }}>Nhiệm vụ cốt truyện</div>
        {entries.length === 0 && <div style={muted}>Không có nhiệm vụ nào lúc này.</div>}
        {entries.map((e) => {
          const where = e.state === 'active' ? whereOf(e) : null;
          return (
            <div key={e.key} style={card(e.state)} data-quest={e.state}>
              <span title={KIND_LABEL[e.kind]} style={{ fontSize: 18, textAlign: 'center' }}>
                {e.state === 'done' ? '✓' : KIND_ICON[e.kind]}
              </span>
              <span style={{ minWidth: 0, fontSize: 12.5, lineHeight: 1.45 }}>
                <span style={{ color: e.state === 'active' ? '#ffd166' : '#e8e2d4' }}>{e.text}</span>
                <div style={muted}>
                  {KIND_LABEL[e.kind]}
                  {e.progress && e.progress.need > 1 ? ` · ${e.progress.have}/${e.progress.need}` : ''}
                  {where ? ` · 📍 ${where}` : ''}
                  {e.hasConversation ? ' · ❗ có chuyện cần nói (tab Trò chuyện)' : ''}
                </div>
                {e.state !== 'done' && rewardRow(e.reward)}
              </span>
              {e.state === 'active' && e.give ? (
                <SmallButton primary={e.give.enough} disabled={!e.give.enough} onClick={onTurnIn}>
                  Nộp {e.give.key === 'gold' ? `${e.give.qty} ●` : `${e.give.qty} ${itemName(e.give.key, C)}`}
                </SmallButton>
              ) : (
                <span />
              )}
            </div>
          );
        })}
        {doneBefore > 0 && <div style={muted}>✓ Đã hoàn thành {doneBefore} nhiệm vụ của người này trong các chương trước.</div>}
      </div>

      <div style={{ display: 'grid', gap: 4 }}>
        <div style={{ ...muted, textTransform: 'uppercase', letterSpacing: 0.8, fontSize: 10 }}>Việc nhờ hôm nay</div>
        {req ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
            <span style={{ flex: 1 }}>
              {goods({ [req.item]: req.qty })} <span style={muted}>(có {holdingFor(v, req.item)})</span>
            </span>
            <span style={{ color: '#ffd166' }}>+{req.gold} ●</span>
            <SmallButton primary={holdingFor(v, req.item) >= req.qty} onClick={onDeliver} disabled={holdingFor(v, req.item) < req.qty}>
              Giao
            </SmallButton>
          </div>
        ) : (
          <div style={muted}>✓ Đã giao hôm nay. Mai có việc mới.</div>
        )}
        <div style={muted}>Giao xong: +{C.social.requestPoints} điểm thân thiết, và vàng. Việc nhờ cũng có trên bảng tin.</div>
      </div>
    </div>
  );
}
