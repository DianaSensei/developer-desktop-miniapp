import { useMemo, useState } from 'react';
import { GAME_MONO } from '../fonts';
import { CONTENT } from '../sim/content';
import { itemName, seenKey, type VillageState } from '../sim/village';
import { DialogShell } from './DialogShell';
import { KeyCap, SmallButton } from './FarmHud';
import { itemInfo } from './itemInfo';
import { ItemIcon, PagedList } from './ui';
import { ACHIEVEMENTS, achievementEarned, achievementProgress } from '../sim/achievements';

const C = CONTENT;
const mono = GAME_MONO;

interface Entry {
  /** Codex key (crops without stars); also the `seen` key. */
  key: string;
  /** A real item key for the info card. */
  card: string;
  group: string;
  monster?: string;
}

const GROUPS: { id: string; icon: string; name: string }[] = [
  { id: 'all', icon: '📖', name: 'Tất cả' },
  { id: 'seed', icon: '🌱', name: 'Hạt giống' },
  { id: 'crop', icon: '🧺', name: 'Nông sản' },
  { id: 'food', icon: '🍲', name: 'Món ăn' },
  { id: 'wild', icon: '🐟', name: 'Cá & chăn nuôi' },
  { id: 'mat', icon: '🪵', name: 'Vật liệu' },
  { id: 'gear', icon: '⚔️', name: 'Trang bị' },
  { id: 'monster', icon: '👹', name: 'Quái vật' },
];

function groupOf(k: string): string {
  if (k.startsWith('seed:')) return 'seed';
  if (k.startsWith('crop:')) return 'crop';
  if (k.startsWith('food:')) return 'food';
  if (k.startsWith('fish:') || k.startsWith('animal:')) return 'wild';
  if (k.startsWith('gear:')) return 'gear';
  return 'mat';
}

/** Every item and monster in the game, in a fixed order. */
function allEntries(): Entry[] {
  const out: Entry[] = [];
  for (const c of C.crops) out.push({ key: `seed:${c.id}`, card: `seed:${c.id}`, group: 'seed' });
  for (const c of C.crops) out.push({ key: `crop:${c.id}`, card: `crop:${c.id}:1`, group: 'crop' });
  for (const g of C.goods.values()) out.push({ key: g.key, card: g.key, group: groupOf(g.key) });
  for (const id of Object.keys(C.combat.monsters)) out.push({ key: `monster:${id}`, card: '', group: 'monster', monster: id });
  const order = GROUPS.map((g) => g.id);
  return out.sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group));
}

const nameOf = (e: Entry) => (e.monster ? C.combat.monsters[e.monster].name : e.key.startsWith('seed:') ? `Hạt ${C.cropById.get(e.key.slice(5))?.name}` : itemName(e.card, C));

/** Codex (N): every item and monster with how it works; entries unlock the first time you own the item / defeat the monster. */
const ATTACK_NAMES: Record<string, string> = { swing: 'vồ', slam: 'đập đất', pounce: 'nhảy chồm', charge: 'lao tới', bolt: 'bắn', volley: 'bắn loạt', summon: 'triệu hồi' };

export function CodexDialog({ v, onClose }: { v: VillageState; onClose(): void }) {
  const entries = useMemo(allEntries, []);
  const [group, setGroup] = useState('all');
  const [view, setView] = useState<'codex' | 'ach'>('codex');
  const doneCount = ACHIEVEMENTS.filter((a) => achievementEarned(v, a, C)).length;
  const unlocked = (e: Entry) => (e.monster ? (v.combat.kills[e.monster] ?? 0) > 0 : !!v.seen[seenKey(e.key)]);
  const list = entries.filter((e) => group === 'all' || e.group === group);
  const [sel, setSel] = useState<string>(() => entries.find((e) => unlocked(e))?.key ?? entries[0].key);
  const cur = entries.find((e) => e.key === sel) ?? list[0];
  const total = entries.length;
  const got = entries.filter(unlocked).length;
  return (
    <DialogShell width={700} onClose={onClose} label="Sổ tay">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
        <span style={{ display: 'flex', gap: 4 }}>
          {(['codex', 'ach'] as const).map((id) => (
            <button key={id} type="button" onClick={() => setView(id)} style={{ border: 'none', borderRadius: 8, padding: '3px 12px', fontSize: 13, fontFamily: 'inherit', cursor: 'pointer', background: view === id ? '#5a4a28' : '#2a241c', color: view === id ? '#ffd166' : '#bfb6a3' }}>
              {id === 'codex' ? '📖 Sổ tay' : `🏆 Thành tựu ${doneCount}/${ACHIEVEMENTS.length}`}
            </button>
          ))}
        </span>
        <span style={{ fontSize: 11, color: '#9a917f' }}>
          {view === 'codex' ? `đã mở ${got}/${total} · món nào bạn từng có (hoặc quái từng hạ) sẽ hiện chi tiết` : 'tính từ tiến trình của bạn, không cần nhận'} · <KeyCap>N</KeyCap>
        </span>
      </div>
      {view === 'ach' ? (
        <AchievementsPane v={v} />
      ) : (
        <>
      <div role="tablist" style={{ display: 'flex', gap: 2, flexWrap: 'wrap', borderBottom: '1px solid #3a342c', marginBottom: 6 }}>
        {GROUPS.map((g) => {
          const n = entries.filter((e) => (g.id === 'all' || e.group === g.id) && unlocked(e)).length;
          const t = entries.filter((e) => g.id === 'all' || e.group === g.id).length;
          return (
            <button
              key={g.id}
              type="button"
              role="tab"
              aria-selected={group === g.id}
              onClick={() => setGroup(g.id)}
              style={{ background: group === g.id ? '#2a2418' : 'transparent', border: 'none', borderBottom: `2px solid ${group === g.id ? '#ffd166' : 'transparent'}`, color: group === g.id ? '#ffd166' : '#bfb6a3', padding: '3px 8px', fontSize: 12, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap' }}
            >
              {g.icon} {g.name} <span style={{ fontFamily: mono, fontSize: 10, color: '#8a8272' }}>{n}/{t}</span>
            </button>
          );
        })}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '240px 1fr', gap: 10, alignItems: 'start' }}>
        <div>
          <PagedList items={list} text={(e) => (unlocked(e) ? nameOf(e) : '')} perPage={10} render={(e) => {
            const open = unlocked(e);
            return (
              <button
                key={e.key}
                type="button"
                onClick={() => setSel(e.key)}
                style={{ display: 'flex', width: '100%', alignItems: 'center', gap: 6, padding: '3px 6px', background: sel === e.key ? '#3a3020' : 'transparent', border: `1px solid ${sel === e.key ? '#ffd166' : 'transparent'}`, color: open ? '#e8e2d4' : '#6b6458', fontFamily: 'inherit', fontSize: 12, cursor: 'pointer', textAlign: 'left' }}
              >
                <span style={{ width: 20, textAlign: 'center', filter: open ? undefined : 'grayscale(1) brightness(0.4)' }}>{e.monster ? '👹' : <ItemIcon k={e.card} size={14} />}</span>
                <span style={{ flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{open ? nameOf(e) : '???'}</span>
                {open && !e.monster && (v.items[e.card] ?? 0) > 0 && <span style={{ fontFamily: mono, fontSize: 10, color: '#9a917f' }}>×{v.items[e.card]}</span>}
              </button>
            );
          }} />
        </div>
        <div style={{ borderLeft: '1px solid #3a342c', paddingLeft: 10 }}>{cur && <Detail v={v} e={cur} open={unlocked(cur)} />}</div>
      </div>
        </>
      )}
      <div style={{ textAlign: 'right', marginTop: 8 }}>
        <SmallButton onClick={onClose}>Đóng</SmallButton>
      </div>
    </DialogShell>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', gap: 8, fontSize: 12, lineHeight: 1.5, marginTop: 3 }}>
      <span style={{ width: 84, flex: 'none', color: '#8a8272' }}>{label}</span>
      <span style={{ color: '#e8e2d4' }}>{children}</span>
    </div>
  );
}

function Detail({ v, e, open }: { v: VillageState; e: Entry; open: boolean }) {
  if (!open) {
    return (
      <div style={{ color: '#8a8272', fontSize: 12, lineHeight: 1.6 }}>
        <div style={{ fontSize: 15, color: '#6b6458' }}>???</div>
        {e.monster ? 'Hạ con quái này một lần để mở mục này.' : 'Chưa từng sở hữu. Có món này trong túi một lần là mục này mở ra, kèm cách dùng và nguồn gốc.'}
        <div style={{ marginTop: 6 }}>Nhóm: {GROUPS.find((g) => g.id === e.group)?.name}</div>
      </div>
    );
  }
  if (e.monster) return <MonsterDetail v={v} id={e.monster} />;
  const info = itemInfo(v, e.card);
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <ItemIcon k={e.card} size={24} />
        <div>
          <div style={{ color: '#fff3c4', fontSize: 14, fontWeight: 600 }}>{info.name}</div>
          <div style={{ color: '#9a917f', fontSize: 11 }}>
            {info.kind} · đang có {e.card.startsWith('crop:') ? [1, 2, 3].reduce((a, s) => a + (v.items[`${e.key}:${s}`] ?? 0), 0) : info.have}
          </div>
        </div>
      </div>
      {info.lines.map((l, i) => (
        <Row key={i} label={l.label}>
          <span style={{ color: l.ok === true ? '#9fe39a' : l.ok === false ? '#ff8a7a' : undefined }}>
            {l.ok === true ? '✓ ' : l.ok === false ? '🔒 ' : ''}
            {l.text}
          </span>
        </Row>
      ))}
      {info.memory && <div style={{ marginTop: 8, color: '#d8c9a0', fontStyle: 'italic', lineHeight: 1.5 }}>“{info.memory}”</div>}
    </div>
  );
}

function MonsterDetail({ v, id }: { v: VillageState; id: string }) {
  const m = C.combat.monsters[id];
  const zones = C.combat.zones.filter((z) => z.monster === id);
  return (
    <div>
      <div style={{ color: '#fff3c4', fontSize: 14, fontWeight: 600 }}>
        👹 {m.name} {m.boss && <span style={{ color: '#ff8a7a', fontSize: 11 }}>boss</span>}
      </div>
      <div style={{ color: '#9a917f', fontSize: 11 }}>đã hạ {v.combat.kills[id] ?? 0} con</div>
      <Row label="Chỉ số">
        ❤️ {m.hp} · ⚔️ {m.atk} · 🛡️ {m.def} · tốc độ {m.speed}
      </Row>
      <Row label="Đòn đánh">
        {[...m.attacks, ...(m.enrage?.attacks ?? [])].map((a) => `${ATTACK_NAMES[a.type]} (báo trước ${a.windup}s)`).join(' · ')}
        {m.enrage ? ` · dưới ${Math.round(m.enrage.at * 100)}% máu nó nổi điên: nhanh hơn, báo trước ngắn hơn` : ''}
      </Row>
      {(m.weight ?? 1) > 1.5 && <Row label="Nặng">khó đẩy lùi, hiếm khi choáng</Row>}
      {!!m.evade && <Row label="Né">{Math.round(m.evade * 100)}% né đòn (cần chính xác)</Row>}
      <Row label="Thưởng">
        {m.xp} kinh nghiệm chiến đấu · {m.gold[0]}–{m.gold[1]} vàng
      </Row>
      <Row label="Xuất hiện">
        {zones.map((z) => `x ${z.area[0]}–${z.area[2]}, mỗi ~${z.every}s, tối đa ${z.max}${z.stage ? `, sau lớp ấn ${z.stage}` : ''}`).join(' · ')}
        {m.night ? ' · chỉ ban đêm' : ''}
        {m.boss ? ' · mỗi ngày một lần' : ''}
      </Row>
      <div style={{ color: '#8a8272', fontSize: 11, marginTop: 8 }}>RƠI ĐỒ</div>
      {m.drops.map(([k, ch, q, q2]) => (
        <div key={k} style={{ display: 'flex', gap: 8, fontSize: 12, lineHeight: 1.6, alignItems: 'center' }}>
          <ItemIcon k={k} size={14} tip />
          <span style={{ flex: 1 }}>{itemName(k, C)}</span>
          <span style={{ fontFamily: mono, color: '#9a917f' }}>{q2 && q2 > q ? `${q}–${q2}` : q}×</span>
          <span style={{ fontFamily: mono, width: 44, textAlign: 'right', color: ch >= 0.5 ? '#9fe39a' : ch >= 0.1 ? '#e9c46a' : '#ff9f6a' }}>{Math.round(ch * 100)}%</span>
        </div>
      ))}
    </div>
  );
}

/** The achievements: done ones lit and first, the rest with how far you are. */
function AchievementsPane({ v }: { v: VillageState }) {
  const earned = (a: (typeof ACHIEVEMENTS)[number]) => achievementEarned(v, a, C);
  const items = ACHIEVEMENTS.map((a, i) => ({ a, i, p: achievementProgress(v, a, C) })).sort((x, y) => Number(earned(y.a)) - Number(earned(x.a)) || x.i - y.i);
  return (
    <PagedList
      items={items}
      text={(x) => `${x.a.name} ${x.a.text}`}
      perPage={7}
      render={(x) => {
        const done = earned(x.a);
        return (
          <div style={{ display: 'grid', gridTemplateColumns: '34px 1fr 140px', gap: 10, alignItems: 'center', padding: '5px 8px', margin: '2px 0', borderRadius: 8, background: done ? '#2c2618' : '#1d1915', opacity: done ? 1 : 0.8 }}>
            <span style={{ fontSize: 22, textAlign: 'center', filter: done ? undefined : 'grayscale(1) brightness(0.6)' }}>{x.a.icon}</span>
            <span style={{ minWidth: 0 }}>
              <b style={{ color: done ? '#ffd166' : '#bfb6a3', fontSize: 13 }}>{x.a.name}</b>
              <div style={{ fontSize: 11, color: '#9a917f' }}>{x.a.text}</div>
            </span>
            <span style={{ fontFamily: mono, fontSize: 11, textAlign: 'right', color: done ? '#7bd88f' : '#bfb6a3' }}>
              {done ? '✓ Hoàn thành' : `${Math.min(x.p.have, x.p.need).toLocaleString('vi-VN')}/${x.p.need.toLocaleString('vi-VN')}`}
              {!done && (
                <span style={{ display: 'block', height: 4, borderRadius: 2, background: '#15120f', marginTop: 3, overflow: 'hidden' }}>
                  <span style={{ display: 'block', height: '100%', width: `${(x.p.have / x.p.need) * 100}%`, background: '#e9c46a' }} />
                </span>
              )}
            </span>
          </div>
        );
      }}
    />
  );
}
