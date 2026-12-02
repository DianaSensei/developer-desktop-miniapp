import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { GAME_MONO } from '../fonts';
import { chip, panel } from '../ItemTooltip';
import { dayIndexOf } from '../sim/clock';
import { CONTENT, GEAR_SLOTS, SKILLS, type GearSlot, type SkillId } from '../sim/content';
import type { SkillStatus } from '../game/GameCanvas';
import { attackPower, defense, dismantleYield, effectTexts, enhanceCost, enhancedStat, maxHp, SKILL_MAX, skillConditions, skillLevelOf, skillProgress, skillRows } from '../sim/combat';
import { currentStep } from '../sim/story';
import { Portrait } from './Portrait';
import { ConversationPane } from './Conversation';
import { QuestPane } from './QuestPane';
import { TalkStyles, animationsOn, talking } from './talkAnim';
import { questsFor } from '../sim/quests';
import type { Mood } from '../game/portrait';
import { dialogueFor } from '../sim/dialogue';
import { beaconRemaining, hearts, holdingFor } from '../sim/social';
import { barterLeft, barterUnlocked, buyQuote, heartDiscount, stockLeft, tradable } from '../sim/shops';
import type { Trading } from './useTrading';
import { taskDef } from '../sim/tasks';
import { fencesAround, isPasture } from '../sim/animals';
import { biteTable, pondRegion } from '../sim/fishing';
import { FILL_COST } from '../sim/building';
import { characterLevel, itemName, itemValue, minutesLeft, nodeAt, skillLevel, type VillageState } from '../sim/village';
import { autoInterval } from '../sim/fishing';
import { timeOf } from '../sim/clock';
import { KeyCap, sellable, SmallButton, STAR_COLOR } from './FarmHud';
import { itemGlyph } from './icons';
import { Chip, ItemIcon, ItemSlot, Section, SLOT_GRID, PagedList } from './ui';
import { DialogShell } from './DialogShell';
import { openPuzzles } from '../sim/puzzle';

const C = CONTENT;
const mono = GAME_MONO;
const row: CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, padding: '4px 0', borderBottom: '1px solid #2a2622', fontSize: 13 };
const muted: CSSProperties = { color: '#9a917f', fontSize: 11 };

/** Name of a beacon need key ("gold", "food:*", item keys). */
export function needName(key: string): string {
  if (key === 'gold') return 'Vàng';
  if (key === 'food:*') return 'Món ăn (bất kỳ)';
  return itemName(key, C);
}

const whoName = (who: string) => (who === 'player' ? 'Bạn' : (C.residentById.get(who)?.name ?? who));

function Dialog({ title, right, width = 400, children, onClose }: { title: ReactNode; right?: ReactNode; width?: number; children: ReactNode; onClose(): void }) {
  return (
    <DialogShell width={width} onClose={onClose} label={typeof title === 'string' ? title : undefined}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8, gap: 8 }}>
        <span style={{ color: '#ffd166', fontSize: 14 }}>{title}</span>
        {right}
      </div>
      {children}
      <div style={{ textAlign: 'right', marginTop: 10 }}>
        <SmallButton onClick={onClose}>Đóng</SmallButton>
      </div>
    </DialogShell>
  );
}

export function Hearts({ points }: { points: number }) {
  const h = hearts(points, C);
  const into = points - h * C.social.pointsPerHeart;
  return (
    <span title={`${h}/${C.social.maxHearts} tim · ${into}/${C.social.pointsPerHeart} tới tim kế`} style={{ letterSpacing: 1, fontSize: 12 }}>
      {Array.from({ length: C.social.maxHearts }, (_, i) => (
        <span key={i} style={{ color: i < h ? '#ff6b8a' : '#4a4237' }}>
          ♥
        </span>
      ))}
    </span>
  );
}

/** Talking to a resident: today's line, then one box per thing you can do with them. */
export function NpcDialog({
  v,
  npc,
  line,
  onGift,
  onDeliver,
  onChoose,
  onTurnIn,
  onShop,
  onMarket,
  onBuy,
  onBarter,
  onLearnSkill,
  onEnhance,
  onUpgradeTool,
  onClose,
}: {
  v: VillageState;
  npc: string;
  line: string;
  onGift(key: string): void;
  onDeliver(): void;
  /** Gives an answer in a conversation (dialogues.json); false when the game refused it. */
  onChoose(dialogue: string, node: string, choice: number): boolean;
  /** Hands over what the current quest asks for, to this resident. */
  onTurnIn(): void;
  onShop?(): void;
  onMarket?(): void;
  /** Opens this resident's shop (if they have one). */
  onBuy?(shop: string): void;
  onBarter(offer: string): void;
  onLearnSkill(skill: string): void;
  /** The smith upgrades worn and carried gear (only here, not in the character sheet). */
  onEnhance?(item: string): void;
  /** …and the tools they own. */
  onUpgradeTool?(tool: string): void;
  onClose(): void;
}) {
  const r = C.residentById.get(npc);
  const st = v.npcs[npc];
  if (!r || !st) return null;
  const day = dayIndexOf(v.gameMs, C.rules);
  const giftedToday = st.giftedDay === day;
  const gifts = Object.entries(v.items).filter(([k, n]) => sellable(k) && n > 0);
  const base = (k: string) => (k.startsWith('crop:') ? k.split(':').slice(0, 2).join(':') : k);
  const req = st.request;
  const shop = C.shops.find((sh) => sh.npc === npc);
  const offers = C.barters.filter((b) => b.npc === npc);
  const h = hearts(st.points, C);
  const goodsRow = (m: Record<string, number>) => (
    <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
      {Object.entries(m).map(([k, n]) => (
        <span key={k} style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}>
          <ItemIcon k={k} size={14} tip />
          {n} {itemName(k, C)}
        </span>
      ))}
    </span>
  );
  const teaches = C.combat.teacher === npc;
  const story = dialogueFor(v, npc, C);
  const tabs: { id: string; icon: string; label: string; badge?: string; show: boolean }[] = [
    { id: 'talk', icon: '💬', label: 'Trò chuyện', badge: story ? '❗' : undefined, show: true },
    { id: 'quests', icon: '📋', label: 'Nhiệm vụ', badge: req || questsFor(v, npc, C).entries.some((e) => e.state === 'active') ? '!' : undefined, show: true },
    { id: 'shop', icon: '🛒', label: 'Mua bán', show: !!(onShop || onMarket || (shop && onBuy)) },
    { id: 'barter', icon: '🔁', label: 'Đổi đồ', badge: offers.some((b) => barterUnlocked(v, b.id, C) && barterLeft(v, b.id, C) > 0) ? '•' : undefined, show: offers.length > 0 },
    { id: 'skills', icon: '⚔️', label: 'Dạy kỹ năng', badge: teaches && Object.keys(C.combat.skills).some((id) => !v.combat.learned.includes(id) && skillConditions(v, id, C).every((c) => c.ok)) ? '!' : undefined, show: teaches },
    { id: 'upgrade', icon: '⚒', label: 'Nâng cấp', show: npc === 'smith' && !!onEnhance },
    { id: 'gift', icon: '🎁', label: 'Tặng quà', show: true },
  ].filter((t) => t.show);
  const [tab, setTab] = useState(() => (story ? 'talk' : req ? 'quests' : tabs.find((t) => t.id === 'shop') ? 'shop' : teaches ? 'skills' : 'gift'));
  const cur = tabs.some((t) => t.id === tab) ? tab : tabs[0].id;
  const [face, setFace] = useState<{ mood: Mood; speaking: boolean }>({ mood: 'normal', speaking: false });
  return (
    <Dialog
      title={
        <>
          {r.name} <span style={muted}>· {r.job}</span>
        </>
      }
      right={
        <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <Hearts points={st.points} />
          <span style={{ ...muted, fontFamily: mono }}>
            {h}/{C.social.maxHearts}
          </span>
        </span>
      }
      width={500}
      onClose={onClose}
    >
      <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
        <div className="vrpg-anim" style={face.speaking && animationsOn() ? talking : undefined}>
          <Portrait id={npc} scale={1} mood={cur === 'talk' && face.mood !== 'normal' ? face.mood : giftedToday || h >= C.social.maxHearts - 1 ? 'smile' : 'normal'} />
        </div>
        <TalkStyles />
        <div style={{ flex: 1, minWidth: 0, fontSize: 12, color: '#bfb6a3', lineHeight: 1.6 }}>
          <div>{giftedToday ? '🎁 Hôm nay bạn đã tặng quà' : '🎁 Hôm nay chưa tặng quà'}</div>
          <div>{req ? '📋 Có việc nhờ chưa giao' : '✓ Không có việc nhờ'}</div>
        </div>
      </div>

      <div role="tablist" style={{ display: 'flex', flexWrap: 'wrap', gap: 4, margin: '8px 0 6px', borderBottom: '1px solid #3a342c' }}>
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={cur === t.id}
            onClick={() => setTab(t.id)}
            style={{
              background: cur === t.id ? '#2a2418' : 'transparent',
              color: cur === t.id ? '#ffd166' : '#bfb6a3',
              border: 'none',
              borderBottom: `2px solid ${cur === t.id ? '#ffd166' : 'transparent'}`,
              padding: '4px 8px',
              fontFamily: 'inherit',
              fontSize: 12,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            {t.icon} {t.label}
            {t.badge && <span style={{ color: '#ff9f6a', marginLeft: 3 }}>{t.badge}</span>}
          </button>
        ))}
      </div>

      <div style={{ minHeight: 180 }}>
        {cur === 'talk' && <ConversationPane v={v} npc={npc} greeting={line} onChoose={onChoose} onFace={(mood, speaking) => setFace({ mood, speaking })} />}
        {cur === 'quests' && <QuestPane v={v} npc={npc} onDeliver={onDeliver} onTurnIn={onTurnIn} />}

        {cur === 'upgrade' && onEnhance && (
          <div style={{ display: 'grid', gap: 5 }}>
            <div style={muted}>Tôi luyện bằng thỏi sắt và vàng. Chỉ thợ rèn mới làm được: công cụ làm việc nhẹ hơn và thêm sản lượng, trang bị tăng chỉ số chính.</div>
            <div style={{ ...craftGrid, color: '#8a8272', fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.8, borderBottom: '1px solid #3a342c', paddingBottom: 2 }}>
              <span />
              <span>Công cụ · hiệu quả sau nâng</span>
              <span>Chi phí</span>
              <span />
            </div>
            {onUpgradeTool && Object.entries(C.shopRules.tools).filter(([k, t]) => (v.items[k] ?? 0) > 0 && t.upgrades?.length).map(([k, t]) => {
              const lvl = v.toolLevels?.[k] ?? 0;
              const next = t.upgrades![lvl];
              const ok = !!next && v.gold >= next.gold && Object.entries(next.items ?? {}).every(([ik, n]) => (v.items[ik] ?? 0) >= n);
              return (
                <div key={k} style={craftGrid}>
                  <ItemIcon k={k} size={22} tip />
                  <span style={{ minWidth: 0 }}>
                    {itemName(k, C)} <b style={{ color: '#ffd166' }}>cấp {lvl + 1}/{t.upgrades!.length + 1}</b>
                    <div style={craftSub}>{next ? `${Object.entries(next.stamina).map(([j, n]) => `${GATHER_LABEL[j.replace('gather:', '')] ?? j.replace('gather:', '')} ${n} thể lực`).join(' · ')}${next.bonus ? ` · +${Math.round(next.bonus * 100)}% sản lượng` : ''}` : 'Đã tối đa'}</div>
                  </span>
                  {next ? (
                    <>
                      <span style={craftCost}>
                        <span style={{ color: v.gold >= next.gold ? '#e8e2d4' : '#ff8a7a' }}>{next.gold} ●</span>
                        {Object.entries(next.items ?? {}).map(([ik, n]) => (
                          <span key={ik} style={{ color: (v.items[ik] ?? 0) >= n ? '#e8e2d4' : '#ff8a7a' }}>{n} {itemName(ik, C)}</span>
                        ))}
                      </span>
                      <SmallButton primary={ok} disabled={!ok} onClick={() => onUpgradeTool(k)}>⚒ Nâng</SmallButton>
                    </>
                  ) : (
                    <>
                      <span />
                      <Chip color="#ffd166">tối đa</Chip>
                    </>
                  )}
                </div>
              );
            })}
            <div style={{ ...craftGrid, color: '#8a8272', fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.8, borderBottom: '1px solid #3a342c', paddingBottom: 2, marginTop: 6 }}>
              <span />
              <span>Trang bị · chỉ số hiện tại</span>
              <span>Chi phí</span>
              <span />
            </div>
            {[...new Set([...GEAR_SLOTS.map((sl) => v.combat.equip[sl]).filter((k): k is string => !!k), ...Object.keys(v.items).filter((k) => C.goods.get(k)?.gear && v.items[k] > 0)])].map((k) => {
              const cost = enhanceCost(v, k, C);
              const lvl = v.combat.upgrades[k] ?? 0;
              const have = v.items['mat:iron_bar'] ?? 0;
              const ok = !!cost && have >= cost.bars && v.gold >= cost.gold;
              return (
                <div key={k} style={craftGrid}>
                  <ItemIcon k={k} size={22} tip />
                  <span style={{ minWidth: 0 }}>
                    {itemName(k, C)} {lvl > 0 && <b style={{ color: '#ffd166' }}>+{lvl}</b>}
                    <div style={craftSub}>{gearText(k, lvl)}</div>
                  </span>
                  {cost ? (
                    <>
                      <span style={craftCost}>
                        <span style={{ color: v.gold >= cost.gold ? '#e8e2d4' : '#ff8a7a' }}>{cost.gold} ●</span>
                        <span style={{ color: have >= cost.bars ? '#e8e2d4' : '#ff8a7a' }}>{cost.bars} thỏi sắt ({have})</span>
                      </span>
                      <SmallButton primary={ok} disabled={!ok} onClick={() => onEnhance(k)}>
                        ⚒ +{cost.level}
                      </SmallButton>
                    </>
                  ) : (
                    <>
                      <span />
                      <Chip color="#ffd166">tối đa</Chip>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {cur === 'shop' && (
          <div style={{ display: 'grid', gap: 6 }}>
            {onShop && <SmallButton onClick={onShop}>🌱 Mua hạt giống</SmallButton>}
            {shop && onBuy && <SmallButton onClick={() => onBuy(shop.id)}>🛍️ {shop.name}</SmallButton>}
            {onMarket && <SmallButton onClick={onMarket}>💰 Bán nông sản, đồ, cá…</SmallButton>}
            {shop && <div style={muted}>Mỗi tim thân thiết giảm {Math.round(C.shopRules.heartDiscount * 100)}% giá ({Math.round(heartDiscount(v, shop, C) * 100)}% hiện tại).</div>}
          </div>
        )}

        {cur === 'barter' && (
          <div>
            {offers.map((b) => {
              const open = barterUnlocked(v, b.id, C);
              const left = barterLeft(v, b.id, C);
              const enough = Object.entries(b.give).every(([k, n]) => holdingFor(v, k) >= n);
              return (
                <div key={b.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, padding: '4px 0', borderTop: '1px solid #2a2622', color: open ? undefined : '#6b6458' }}>
                  <span style={{ flex: 1, display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                    {goodsRow(b.give)} <span style={{ color: '#8a8272' }}>→</span> {goodsRow(b.get)}
                  </span>
                  {open ? <Chip color={left ? '#9fe39a' : '#9a917f'}>còn {left}</Chip> : <Chip>🔒 {b.minHearts} tim</Chip>}
                  <SmallButton onClick={() => onBarter(b.id)} disabled={!open || !left || !enough}>
                    Đổi
                  </SmallButton>
                </div>
              );
            })}
          </div>
        )}

        {cur === 'skills' && <SkillTeacher v={v} onLearn={onLearnSkill} />}

        {cur === 'gift' && (
          <div>
            <div style={{ ...muted, marginBottom: 4 }}>{giftedToday ? '✓ Đã tặng hôm nay' : 'Mỗi ngày 1 món · ♥♥ rất thích · ♥ thích'}</div>
            {gifts.length === 0 ? (
              <div style={muted}>Bạn chưa có gì để tặng.</div>
            ) : (
              <div style={{ ...SLOT_GRID, gridTemplateColumns: 'repeat(8, 1fr)', opacity: giftedToday ? 0.55 : 1 }}>
                {gifts.map(([k, n]) => {
                  const loved = r.loves.includes(base(k));
                  const liked = r.likes.includes(base(k));
                  const stars = k.startsWith('crop:') ? Number(k.split(':')[2]) : 0;
                  return (
                    <ItemSlot
                      key={k}
                      itemKey={k}
                      height={36}
                      title={`Tặng ${itemName(k, C)}${stars ? ` ${'★'.repeat(stars)}` : ''}${loved ? ' · rất thích (+' + C.social.giftPoints.loved + ')' : liked ? ' · thích (+' + C.social.giftPoints.liked + ')' : ' · (+' + C.social.giftPoints.other + ')'}`}
                      count={n}
                      corner={loved ? '♥♥' : liked ? '♥' : stars ? '★'.repeat(stars) : ''}
                      cornerColor={loved || liked ? '#ff6b8a' : stars ? STAR_COLOR[stars - 1] : undefined}
                      tint={loved ? '#a84a64' : liked ? '#7a4a56' : undefined}
                      onClick={giftedToday ? undefined : () => onGift(k)}
                    >
                      <ItemIcon k={k} />
                    </ItemSlot>
                  );
                })}
              </div>
            )}
            <div style={{ ...muted, marginTop: 4 }}>
              ♥♥ {r.loves.map((k) => itemName(k, C)).join(', ')} · ♥ {r.likes.map((k) => itemName(k, C)).join(', ')}
            </div>
          </div>
        )}
      </div>
    </Dialog>
  );
}

/** The combat teacher's list: every skill, its conditions (met or not), and learn. */
function SkillTeacher({ v, onLearn }: { v: VillageState; onLearn(skill: string): void }) {
  const ids = Object.keys(C.combat.skills);
  return (
    <div>
      <div style={{ ...muted, marginBottom: 4 }}>
        Học bao nhiêu tuỳ ý, nhưng thanh phím tắt chỉ có {C.combat.hotbarSize} ô (phím 1–{C.combat.hotbarSize} khi ở vùng hoang). Xếp phím ở bảng Nhân vật (C).
      </div>
      <PagedList items={ids} text={(id) => C.combat.skills[id].name} perPage={5} render={(id) => {
        const sk = C.combat.skills[id];
        const known = v.combat.learned.includes(id);
        const conds = skillConditions(v, id, C);
        const can = !known && conds.every((c) => c.ok);
        return (
          <div key={id} style={{ borderTop: '1px solid #2a2622', padding: '5px 0', opacity: known ? 0.6 : 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5 }}>
              <span style={{ fontSize: 16 }}>{sk.icon}</span>
              <b style={{ color: '#ffd166' }}>{sk.name}</b>
              <span style={muted}>
                hồi {sk.cooldown}s · {sk.stamina} thể lực
              </span>
              <span style={{ marginLeft: 'auto' }}>
                {known ? <Chip color="#9fe39a">✓ đã học</Chip> : <SmallButton primary={can} disabled={!can} onClick={() => onLearn(id)}>Học</SmallButton>}
              </span>
            </div>
            <div style={{ fontSize: 11.5, color: '#cfc7b4' }}>{sk.text}</div>
            {!known && (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', fontSize: 11, marginTop: 2 }}>
                {conds.map((c) => (
                  <span key={c.text} style={{ color: c.ok ? '#9fe39a' : '#ff8a7a' }}>
                    {c.ok ? '✓' : '✗'} {c.text}
                  </span>
                ))}
              </div>
            )}
          </div>
        );
      }} />
    </div>
  );
}

/** A resident's shop: today's stock, price (rises as you buy), what a tool does. */
export function BuyDialog({ v, shop: shopId, onBuy, onClose }: { v: VillageState; shop: string; onBuy(item: string, qty: number): void; onClose(): void }) {
  const shop = C.shopById.get(shopId);
  if (!shop) return null;
  const off = heartDiscount(v, shop, C);
  const owner = C.residentById.get(shop.npc);
  return (
    <Dialog title={shop.name} right={<span style={{ color: '#ffd166', fontFamily: mono }}>● {v.gold}</span>} width={460} onClose={onClose}>
      <div style={{ ...muted, marginBottom: 6 }}>
        Hàng về mỗi sáng. Mua nhiều một món thì giá nhích lên, rồi hạ dần theo ngày.
        {off > 0 ? ` ${owner?.name} bớt cho bạn ${Math.round(off * 100)}% vì quen thân.` : ` Thân với ${owner?.name} sẽ được bớt giá.`}
      </div>
      <div>
      <PagedList items={shop.stock} text={(st) => itemName(st.item, C)} perPage={6} render={(st) => {
        const left = stockLeft(v, shop, st.item, C);
        const one = buyQuote(v, shop, st.item, 1, C);
        const five = buyQuote(v, shop, st.item, Math.min(5, left), C);
        const tool = C.shopRules.tools[st.item];
        const fert = st.item === C.shopRules.fertilizer.item;
        const owned = !!tool && (v.items[st.item] ?? 0) > 0;
        const pct = Math.round((one.unit / st.price) * 100);
        return (
          <div key={st.item} style={{ ...row, alignItems: 'flex-start', display: 'grid', gridTemplateColumns: '1fr 44px 40px 64px 76px', gap: 6 }}>
            <span style={{ minWidth: 0 }}>
              <ItemIcon k={st.item} size={14} tip /> {itemName(st.item, C)}
              <span style={muted}> {owned ? '· đã có' : `· còn ${left}`}</span>
              {(tool || fert) && <div style={muted}>{tool ? tool.text : C.shopRules.fertilizer.text}</div>}
              {C.goods.get(st.item)?.gear && (
                <div style={muted}>
                  {SLOT_NAME[C.goods.get(st.item)!.gear!.slot].name}: {gearText(st.item)}
                </div>
              )}
              {C.goods.get(st.item)?.hp && <div style={muted}>Hồi {C.goods.get(st.item)!.hp} máu</div>}
              {!tool && !fert && (v.items[st.item] ?? 0) > 0 && <span style={muted}> · đang có {v.items[st.item]}</span>}
            </span>
            <span style={{ fontFamily: mono, fontSize: 12, color: '#ffd166' }} title="Giá một món lúc này">
              {one.unit}
            </span>
            <span style={{ fontFamily: mono, fontSize: 11, width: 40, textAlign: 'right', color: pct > 105 ? '#ff8a7a' : pct < 100 ? '#9fe39a' : '#9a917f' }} title="So với giá gốc">
              {pct}%
            </span>
            <SmallButton onClick={() => onBuy(st.item, 1)} disabled={owned || left < 1 || v.gold < one.unit}>
              Mua{tool ? '' : ' 1'}
            </SmallButton>
            {!tool && !C.goods.get(st.item)?.gear ? (
              <SmallButton onClick={() => onBuy(st.item, Math.min(5, left))} disabled={left < 2 || v.gold < five.total}>
                {Math.min(5, left) || 5} · {five.total}
              </SmallButton>
            ) : (
              <span />
            )}
          </div>
        );
      }} />
      </div>
    </Dialog>
  );
}

/** The notice board: every resident's request today, delivered from here. */
export function BoardDialog({ v, onDeliver, onClaim, onTrade, onClose }: { v: VillageState; onDeliver(npc: string): void; onClaim?(id: string): void; onTrade?(): void; onClose(): void }) {
  const taskRows = (title: string, list: { id: string; progress: number; claimed: boolean }[], hint: string) => (
    <div style={{ marginBottom: 8 }}>
      <div style={{ ...muted, margin: '4px 0 3px' }}>
        <b style={{ color: '#e9c46a' }}>{title}</b> · {hint}
      </div>
      {list.map((t) => {
        const d = taskDef(t.id);
        if (!d) return null;
        const done = t.progress >= d.count;
        return (
          <div key={t.id} style={{ ...row, opacity: t.claimed ? 0.5 : 1 }}>
            <span style={{ flex: 1, minWidth: 0 }}>
              {d.text} <span style={muted}>({t.progress}/{d.count})</span>
              <span style={{ display: 'block', height: 5, background: '#1a1714', border: '1px solid #000', marginTop: 2 }}>
                <span style={{ display: 'block', height: '100%', width: `${(t.progress / d.count) * 100}%`, background: done ? '#7bd88f' : '#ffd166' }} />
              </span>
            </span>
            <span style={{ fontFamily: mono, color: '#ffd166', whiteSpace: 'nowrap' }}>+{d.gold}{d.items ? ` +${Object.entries(d.items).map(([k, n]) => `${n} ${itemName(k, C)}`).join(', ')}` : ''}</span>
            <SmallButton primary={done && !t.claimed} onClick={() => onClaim?.(t.id)} disabled={!done || t.claimed || !onClaim}>
              {t.claimed ? 'Đã nhận' : 'Nhận'}
            </SmallButton>
          </div>
        );
      })}
    </div>
  );
  return (
    <Dialog title="Bảng tin của làng" right={<span style={{ color: '#ffd166', fontFamily: mono }}>● {v.gold}</span>} onClose={onClose}>
      {taskRows('Nhiệm vụ hằng ngày', v.tasks.daily, 'đổi mỗi ngày trong game')}
      {taskRows('Nhiệm vụ hằng tuần', v.tasks.weekly, 'đổi mỗi 7 ngày, thưởng lớn hơn')}
      <div style={{ ...muted, marginBottom: 6 }}>Mỗi ngày mỗi người nhờ một việc. Giao được thì có vàng và thêm tình cảm.</div>
      {onTrade && (
        <div style={{ marginBottom: 6 }}>
          <SmallButton onClick={onTrade}>Chợ người chơi (T)</SmallButton>
        </div>
      )}
      {C.residents.map((r) => {
        const req = v.npcs[r.id]?.request;
        const have = req ? holdingFor(v, req.item) : 0;
        return (
          <div key={r.id} style={row}>
            <span style={{ width: 80, color: '#e9c46a' }}>{r.name}</span>
            {req ? (
              <>
                <span style={{ flex: 1 }}>
                  <ItemIcon k={req.item} size={14} tip /> {req.qty} {itemName(req.item, C)} <span style={muted}>(có {have})</span>
                </span>
                <span style={{ fontFamily: mono, color: '#ffd166' }}>+{req.gold}</span>
                <SmallButton onClick={() => onDeliver(r.id)} disabled={have < req.qty}>
                  Giao
                </SmallButton>
              </>
            ) : (
              <span style={{ flex: 1, ...muted }}>Đã giao hôm nay ✓</span>
            )}
          </div>
        );
      })}
    </Dialog>
  );
}

/** The beacon: what the open stage still needs, who has given, a button per need. */
export function BeaconDialog({ v, onContribute, onPuzzle, onClose }: { v: VillageState; onContribute(key: string, qty: number): void; onPuzzle?(id: string): void; onClose(): void }) {
  const stages = C.beacon.stages;
  const stage = stages[v.beacon.stage];
  const puzzles = onPuzzle ? openPuzzles(v, C, 'ngọn đèn') : [];
  const puzzleRows = puzzles.map((p) => (
    <div key={p.id} style={{ ...row, justifyContent: 'space-between' }}>
      <span>🗝️ {p.title}</span>
      <SmallButton onClick={() => onPuzzle!(p.id)}>Giải</SmallButton>
    </div>
  ));
  if (!stage) {
    return (
      <Dialog title="Ngọn đèn canh" onClose={onClose}>
        <div style={{ fontSize: 13 }}>Ngọn đèn đã sáng trọn vẹn. Cả làng cảm ơn bạn.</div>
        {puzzleRows}
      </Dialog>
    );
  }
  const remaining = beaconRemaining(v, C);
  const total = Object.values(v.beacon.byWho).reduce((a, n) => a + n, 0);
  return (
    <Dialog
      title={
        <>
          Ngọn đèn canh <span style={muted}>· giai đoạn {v.beacon.stage + 1}/{stages.length}: {stage.name}</span>
        </>
      }
      width={460}
      onClose={onClose}
    >
      {puzzleRows}
      <div style={{ ...muted, marginBottom: 6 }}>
        Cả làng cùng góp. Thắp xong sẽ mở {stage.unlocks.parcels.length ? 'đất mới phía đông và ' : ''}một trang nhật ký.
      </div>
      {Object.entries(stage.needs).map(([k, need]) => {
        const given = v.beacon.given[k] ?? 0;
        const left = remaining[k] ?? 0;
        const have = holdingFor(v, k);
        const step = k === 'gold' ? 50 : 1;
        return (
          <div key={k} style={{ ...row, flexWrap: 'wrap' }}>
            <span style={{ width: 130, display: 'flex', gap: 4, alignItems: 'center' }}>
              {k === 'gold' ? '●' : k === 'food:*' ? '🍽️' : <ItemIcon k={k} size={14} tip />} {needName(k)}
            </span>
            <span style={{ flex: 1, minWidth: 100 }}>
              <span style={{ display: 'block', height: 8, background: '#1a1714', border: '1px solid #000' }}>
                <span style={{ display: 'block', height: '100%', width: `${(given / need) * 100}%`, background: left ? '#e9a23b' : '#7bd88f', transition: 'width 300ms ease-out' }} />
              </span>
            </span>
            <span style={{ fontFamily: mono, fontSize: 12, width: 78, textAlign: 'right' }}>
              {given}/{need}
            </span>
            <SmallButton onClick={() => onContribute(k, step)} disabled={!left || have < 1}>
              +{step}
            </SmallButton>
            <SmallButton onClick={() => onContribute(k, Math.min(left, have))} disabled={!left || have < 1}>
              Góp {Math.min(left, have)}
            </SmallButton>
          </div>
        );
      })}
      {total > 0 && (
        <div style={{ ...muted, marginTop: 8 }}>
          Đã góp:{' '}
          {Object.entries(v.beacon.byWho)
            .sort((a, b) => b[1] - a[1])
            .map(([w, n]) => `${whoName(w)} ${Math.round((n / total) * 100)}%`)
            .join(' · ')}
        </div>
      )}
    </Dialog>
  );
}

/** Top-left: who you are, plus the first-day checklist until it is done. */
/** "Chương 3 · Tiêu đề": the number comes from the chapter's place in the list, so reordering chapters renumbers them. */
export const chapterLabel = (idx: number): string => (C.chapters[idx] ? `Chương ${idx + 1} · ${C.chapters[idx].title}` : '');

export function PlayerPanel({ v }: { v: VillageState; name?: string; compact?: boolean }) {
  const steps = C.tutorial;
  let text = '';
  if (v.tutorial < steps.length) text = steps[v.tutorial].text;
  else {
    const step = currentStep(v, C);
    const ch = C.chapters[v.story.chapter];
    if (step) {
      const n = step.check.n ?? 1;
      text = `${step.text}${n > 1 ? ` (${v.story.count}/${n})` : ''}`;
    } else text = ch ? 'Đã xong mọi chương hiện có' : '';
  }
  if (!text) return null;
  const chapter = v.tutorial >= steps.length ? chapterLabel(v.story.chapter) : 'Ngày đầu tiên';
  return (
    <div style={{ ...chip, position: 'absolute', left: 12, top: 80, width: 164, padding: '2px 6px', display: 'flex', gap: 4, alignItems: 'center', fontSize: 10, color: '#fff3c4', whiteSpace: 'nowrap', pointerEvents: 'auto' }} data-hud="goals">
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', flex: 1 }} title={`${chapter ? `${chapter}: ` : ''}${text}`}>▸ {text}</span>
      <KeyCap>G</KeyCap>
    </div>
  );
}

/** Shown once when a chapter ends: its ending, rewards, and what comes next. */
export function ChapterDialog({ v, onClose }: { v: VillageState; onClose(): void }) {
  const idx = C.chapters.findIndex((c) => c.id === v.story.unseen);
  const ch = C.chapters[idx];
  if (!ch) return null;
  const next = C.chapters[v.story.chapter];
  const r = ch.reward;
  return (
    <Dialog title={`✦ Hoàn thành · ${chapterLabel(idx)}`} width={480} onClose={onClose}>
      <div style={{ fontSize: 13, lineHeight: 1.65, color: '#e8e2d4', fontStyle: 'italic' }}>{ch.outro}</div>
      {r && (
        <Section icon="🎁" title="Phần thưởng">
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', fontSize: 12 }}>
            {r.gold ? <span>● {r.gold} vàng</span> : null}
            {Object.entries(r.items ?? {}).map(([k, n]) => (
              <span key={k}>
                <ItemIcon k={k} size={14} tip /> {n} {itemName(k, C)}
              </span>
            ))}
          </div>
        </Section>
      )}
      {next && (
        <Section icon="📜" title={chapterLabel(v.story.chapter)}>
          <div style={{ fontSize: 12, lineHeight: 1.55 }}>{next.intro}</div>
          <div style={{ fontSize: 12, marginTop: 4, color: '#fff3c4' }}>▸ {next.steps[0].text}</div>
        </Section>
      )}
    </Dialog>
  );
}

/** Journal pages found so far. */
export function JournalDialog({ v, onClose }: { v: VillageState; onClose(): void }) {
  const [sel, setSel] = useState(v.pages.at(-1) ?? null);
  const page = sel ? C.pages.get(sel) : undefined;
  return (
    <Dialog title={`Nhật ký (${v.pages.length}/${C.pages.size})`} width={480} onClose={onClose}>
      {v.pages.length === 0 && <div style={muted}>Chưa có trang nào. Hoàn thành ngày đầu tiên và thắp ngọn đèn để tìm thấy chúng.</div>}
      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 8 }}>
        {v.pages.map((id, i) => (
          <SmallButton key={id} onClick={() => setSel(id)}>
            {sel === id ? '▸ ' : ''}Trang {i + 1}
          </SmallButton>
        ))}
      </div>
      {page && (
        <div>
          <div style={{ color: '#e9c46a', fontSize: 13, marginBottom: 4 }}>{page.title}</div>
          <div style={{ fontSize: 13, lineHeight: 1.6, color: '#e8e2d4', fontStyle: 'italic' }}>{page.text}</div>
        </div>
      )}
    </Dialog>
  );
}

/** "crop:turnip:2" → "Củ cải ★★", "gold" → "Vàng". */
export function goodsLabel(key: string): string {
  if (key === 'gold') return 'Vàng';
  const m = /^crop:[^:]+:([123])$/.exec(key);
  return m ? `${itemName(key, C)} ${'★'.repeat(Number(m[1]))}` : itemName(key, C);
}

const goodsText = (g: Record<string, number>) =>
  Object.entries(g)
    .map(([k, n]) => `${n} ${goodsLabel(k)}`)
    .join(' + ');

/** Every key a player could ask for in a trade. */
function wantKeys(): string[] {
  const keys: string[] = [];
  for (const c of C.crops) for (const st of [1, 2, 3]) keys.push(`crop:${c.id}:${st}`);
  for (const c of C.crops) keys.push(`seed:${c.id}`);
  for (const k of C.goods.keys()) if (tradable(k, C)) keys.push(k);
  keys.push('gold');
  return keys;
}

/** Craft/upgrade lists: icon | name and effect | cost | button, the same four columns in every row. */
const craftGrid: CSSProperties = { display: 'grid', gridTemplateColumns: '26px minmax(0, 1fr) 138px 66px', gap: 8, alignItems: 'center', fontSize: 12.5, padding: '4px 4px', borderRadius: 6 };
const craftSub: CSSProperties = { color: '#9a917f', fontSize: 10.5, lineHeight: 1.3 };
const craftCost: CSSProperties = { display: 'flex', flexDirection: 'column', fontFamily: mono, fontSize: 11, lineHeight: 1.35, textAlign: 'right' };
const GATHER_LABEL: Record<string, string> = { till: 'Cuốc đất', water: 'Tưới', pond: 'Câu cá', wood: 'Chặt gỗ', ash: 'Thu tro', stone: 'Đập đá', ore: 'Đào quặng', grain: 'Gặt lúa' };
const field: CSSProperties = { background: '#1a1714', border: '1px solid #4a4237', color: '#e8e2d4', fontFamily: 'inherit', fontSize: 12, padding: '2px 4px' };

/** Player market (online): open offers from everyone, and a form to post one. */
export function TradeDialog({ v, trading, onClose }: { v: VillageState; trading: Trading; onClose(): void }) {
  const holdings = [...Object.entries(v.items).filter(([k, n]) => n > 0 && tradable(k, C)), ...(v.gold > 0 ? ([['gold', v.gold]] as [string, number][]) : [])];
  const wants = wantKeys();
  const [giveKey, setGiveKey] = useState(holdings[0]?.[0] ?? '');
  const [giveQty, setGiveQty] = useState(1);
  const [wantKey, setWantKey] = useState('gold');
  const [wantQty, setWantQty] = useState(10);
  const { refresh } = trading;
  useEffect(() => {
    void refresh();
  }, [refresh]);

  if (!trading.available) {
    return (
      <Dialog title="Chợ người chơi" onClose={onClose}>
        <div style={{ fontSize: 13, lineHeight: 1.6 }}>
          Trao đổi với người chơi khác cần chơi <b>online</b> (máy chủ giữ bảng tin rao và hộp thư). Thoát ra menu và chọn Online để dùng.
        </div>
      </Dialog>
    );
  }
  const have = (k: string) => (k === 'gold' ? v.gold : (v.items[k] ?? 0));
  const giveOk = !!giveKey && giveQty >= 1 && have(giveKey) >= giveQty && giveQty <= 9999;
  const wantOk = !!wantKey && wantQty >= 1 && wantQty <= 9999 && wantKey !== giveKey;
  return (
    <Dialog
      title="Chợ người chơi"
      right={
        <SmallButton onClick={() => void trading.refresh()} disabled={trading.loading}>
          {trading.loading ? 'Đang tải…' : 'Làm mới'}
        </SmallButton>
      }
      width={520}
      onClose={onClose}
    >
      <div style={{ ...muted, marginBottom: 6 }}>
        Món bạn đem bán được giữ lại khi đăng tin; ai nhận thì hàng tự về hộp thư của cả hai. Huỷ tin thì món quay về bạn.
      </div>
      {trading.error && <div style={{ fontSize: 12, color: '#ff8a7a', marginBottom: 6 }}>{trading.error}</div>}
      <div style={{ marginBottom: 10 }}>
        {trading.offers.length === 0 && <div style={muted}>Chưa có tin rao nào. Đăng tin đầu tiên bên dưới.</div>}
        <PagedList items={trading.offers} text={(o) => [...Object.keys(o.give), ...Object.keys(o.want)].map((k) => itemName(k, C)).join(' ')} perPage={4} render={(o) => {
          const mine = o.seller === trading.me;
          const canPay = Object.entries(o.want).every(([k, n]) => have(k) >= n);
          return (
            <div key={o.id} style={row}>
              <span style={{ width: 90, color: mine ? '#ffd166' : '#e9c46a', overflow: 'hidden', textOverflow: 'ellipsis' }}>{mine ? 'Bạn' : o.seller}</span>
              <span style={{ flex: 1 }}>
                bán {goodsText(o.give)} <span style={muted}>· lấy</span> {goodsText(o.want)}
              </span>
              {mine ? (
                <SmallButton onClick={() => void trading.cancel(o)}>Huỷ</SmallButton>
              ) : (
                <SmallButton onClick={() => void trading.accept(o)} disabled={!canPay}>
                  Nhận
                </SmallButton>
              )}
            </div>
          );
        }} />
      </div>
      <div style={{ fontSize: 12, color: '#bfb6a3', marginBottom: 4 }}>Đăng tin</div>
      <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', fontSize: 12 }}>
        Bán
        <input aria-label="Số lượng bán" type="number" min={1} max={9999} value={giveQty} onChange={(e) => setGiveQty(Math.floor(Number(e.target.value)) || 0)} style={{ ...field, width: 56 }} />
        <select aria-label="Món bán" value={giveKey} onChange={(e) => setGiveKey(e.target.value)} style={field}>
          {holdings.map(([k, n]) => (
            <option key={k} value={k}>
              {goodsLabel(k)} (có {n})
            </option>
          ))}
        </select>
        lấy
        <input aria-label="Số lượng muốn" type="number" min={1} max={9999} value={wantQty} onChange={(e) => setWantQty(Math.floor(Number(e.target.value)) || 0)} style={{ ...field, width: 56 }} />
        <select aria-label="Món muốn" value={wantKey} onChange={(e) => setWantKey(e.target.value)} style={field}>
          {wants.map((k) => (
            <option key={k} value={k}>
              {goodsLabel(k)}
            </option>
          ))}
        </select>
        <SmallButton primary onClick={() => void trading.post({ [giveKey]: giveQty }, { [wantKey]: wantQty })} disabled={!giveOk || !wantOk}>
          Đăng
        </SmallButton>
      </div>
    </Dialog>
  );
}

type StatusRow = { group?: string; icon: string; label: string; value: ReactNode; tone?: 'good' | 'warn' | 'info' | 'mute' };

/** Every line of the status panel; the alerts strip shows only the ones that ask for action. */
function statusRows(v: VillageState): StatusRow[] {
  const fz = C.shopRules.fertilizer.speedBonus;
  let ripe = 0;
  let growing = 0;
  let dry = 0;
  let empty = 0;
  let soonest = Infinity;
  for (const p of v.plots) {
    if (p.tenure === 'none') continue;
    for (const t of p.tiles) {
      if (!t.crop) {
        if (t.soil === 'tilled') empty++;
        continue;
      }
      if (t.crop.growth >= 1) ripe++;
      else {
        growing++;
        if (!t.watered) dry++;
        soonest = Math.min(soonest, minutesLeft(t.crop, t.watered, C) / (t.fert ? 1 + fz : 1));
      }
    }
  }
  const today = dayIndexOf(v.gameMs, C.rules);
  const rows: StatusRow[] = [];
  let grp = 'Nông trại';
  rows.push({ group: grp, icon: '🌾', label: 'Ruộng', value: `${ripe} chín · ${growing} đang lớn`, tone: ripe ? 'good' : undefined });
  if (growing) rows.push({ group: grp, icon: '⏱️', label: 'Chín tiếp', value: `${Math.max(1, Math.ceil(soonest))} phút` });
  if (dry || empty) rows.push({ group: grp, icon: '💧', label: 'Cần làm', value: [dry ? `${dry} chưa tưới` : '', empty ? `${empty} ô trống` : ''].filter(Boolean).join(' · '), tone: 'warn' });
  grp = 'Xưởng';
  for (const def of C.stations.values()) {
    // A processing building that is not built yet is not a workshop to list.
    if (C.building.buildables[def.id]?.station && !v.structures.some((s) => s.kind === def.id)) continue;
    const st = v.stations[def.id];
    const out = st ? Object.keys(st.output).length > 0 : false;
    const job = st?.queue[0];
    rows.push({ group: grp,
      icon: ({ kitchen: '🍳', forge: '🔨', carpenter: '🪚', sawmill: '🪚', kiln: '🧱', mill: '🌾', smokehouse: '🐟', dairy: '🧀' } as Record<string, string>)[def.id] ?? '🪚',
      label: def.name,
      value: out ? 'có thành phẩm' : job ? `${st!.queue.length} việc · ${Math.max(1, Math.ceil(job.leftMs / 60_000))} phút` : 'rảnh',
      tone: out ? 'good' : job ? undefined : 'mute',
    });
  }
  grp = 'Chăn nuôi · câu cá';
  for (const d of C.animals.pens) {
    const pen = v.pens?.[d.id];
    if (!pen?.built || !pen.animals.length) continue;
    const hungry = pen.animals.filter((a) => a.fedDay !== today).length;
    const waiting = pen.animals.reduce((a, x) => a + x.waiting, 0);
    rows.push({ group: grp,
      icon: d.id === 'coop' ? '🐔' : '🐄',
      label: d.name,
      value: [hungry ? `${hungry} đói` : '', waiting ? `${waiting} sản phẩm` : ''].filter(Boolean).join(' · ') || 'no ✓',
      tone: hungry ? 'warn' : waiting ? 'good' : 'mute',
    });
  }
  if (v.autoFish) {
    const n = Object.values(v.autoFish.basket).reduce((a, x) => a + x, 0);
    rows.push({ group: grp, icon: '🎣', label: 'Cần câu', value: `giỏ ${n}/${C.fishing.auto.basket}`, tone: n >= C.fishing.auto.basket ? 'good' : 'info' });
  }
  grp = 'Làng';
  const requests = C.residents.filter((r) => v.npcs[r.id]?.request).length;
  rows.push({ group: grp, icon: '📋', label: 'Việc nhờ', value: requests ? `${requests} chưa giao` : 'xong hết', tone: requests ? 'warn' : 'mute' });
  const stage = C.beacon.stages[v.beacon.stage];
  const pct = stage
    ? Math.round((Object.entries(stage.needs).reduce((a, [k, n]) => a + Math.min(n, v.beacon.given[k] ?? 0) / n, 0) / Object.keys(stage.needs).length) * 100)
    : 100;
  rows.push({ group: grp, icon: '🏮', label: 'Ngọn đèn', value: stage ? `${stage.name} ${pct}%` : 'đã sáng ✓', tone: stage ? undefined : 'good' });
  return rows;
}

/** Whether anything in the status list waits for you (ripe crops, thirsty plots, finished workshops, hungry animals, open requests): a dot on its button, nothing more. */
export const hasStatusAlerts = (v: VillageState): boolean => statusRows(v).some((r) => (r.tone === 'good' || r.tone === 'warn') && r.label !== 'Ngọn đèn');

/** Full "what needs me" list, one line per thing. Toggled with I. */
export function StatusPanel({ v, compact }: { v: VillageState; compact?: boolean }) {
  const rows = statusRows(v);
  const color = { good: '#7bd88f', warn: '#ffb347', info: '#9fd3f0', mute: '#8a8272' };
  const groups: { name: string; rows: StatusRow[] }[] = [];
  for (const r of rows) {
    const g = groups.find((x) => x.name === r.group);
    if (g) g.rows.push(r);
    else groups.push({ name: r.group ?? '', rows: [r] });
  }
  return (
    <div style={{ ...panel, position: 'absolute', left: 12, top: 100, padding: 0, width: compact ? 230 : 270, pointerEvents: 'none' }} data-hud="status">
      <div style={{ padding: '5px 10px', background: '#0e0c09', borderBottom: '1px solid #6b5a36', fontSize: 12, color: '#ffd166', display: 'flex', justifyContent: 'space-between', alignItems: 'center', letterSpacing: 0.5, textTransform: 'uppercase' }}>
        <span>📊 Tình hình</span>
        <span style={{ display: 'flex', gap: 4, alignItems: 'center', color: '#8a8272', textTransform: 'none', fontSize: 10.5 }}>
          <KeyCap>I</KeyCap> ẩn
        </span>
      </div>
      <div style={{ padding: '2px 10px 6px' }}>
        {groups.map((g) => (
          <div key={g.name}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', fontSize: 9.5, color: '#8a8272', textTransform: 'uppercase', letterSpacing: 0.8, borderBottom: '1px solid #3a342c', margin: '6px 0 2px', paddingBottom: 1 }}>
              <span>{g.name}</span>
              <span>Trạng thái</span>
            </div>
            {g.rows.map((r, i) => (
              <div key={i} style={{ display: 'grid', gridTemplateColumns: '18px 1fr auto', gap: 4, alignItems: 'center', fontSize: 11.5, lineHeight: 1.6, whiteSpace: 'nowrap' }}>
                <span>{r.icon}</span>
                <span style={{ color: '#bfb6a3', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.label}</span>
                <span style={{ textAlign: 'right', color: r.tone ? color[r.tone] : '#e8e2d4', fontWeight: r.tone === 'good' || r.tone === 'warn' ? 700 : 400 }}>{r.value}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}


/** The pond: fish by hand (better odds, timing), or hang a rod that fills a basket on its own. */
export function PondDialog({
  v,
  pond,
  onManual,
  onAuto,
  onFill,
  onClose,
}: {
  v: VillageState;
  pond: string;
  onManual(): void;
  onAuto(kind: 'autoFishStart' | 'autoFishCollect' | 'autoFishStop'): void;
  /** Fill the pond in (natural ponds only; a dug one is demolished). */
  onFill(): void;
  onClose(): void;
}) {
  const n = nodeAt(v.nodes, pond, C);
  const level = skillLevel(v.skills.fishing, C);
  const auto = v.autoFish;
  const here = auto?.pond === pond;
  const inBasket = auto ? Object.values(auto.basket).reduce((a, x) => a + x, 0) : 0;
  const every = Math.round(autoInterval(level, C) / 60_000);
  const t = timeOf(v.gameMs, C.rules);
  const fr = C.fishing;
  const now = (f: (typeof fr.species)[number]) =>
    f.seasons.includes(t.season) && (!f.hours || (f.hours[0] <= f.hours[1] ? t.hour >= f.hours[0] && t.hour < f.hours[1] : t.hour >= f.hours[0] || t.hour < f.hours[1]));
  const species = fr.species.filter((f) => !f.regions || f.regions.includes(pondRegion(C, pond)));
  const biting = biteTable(v, C, level, 'manual', pond); // what can bite right now for this angler
  const fishRow: CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0', borderBottom: '1px solid #2a2622', fontSize: 13 };
  const fishCols: CSSProperties = { display: 'grid', gridTemplateColumns: '20px minmax(0, 1fr) 150px 40px', gap: 8, alignItems: 'center' };
  return (
    <Dialog
      title={
        <>
          🎣 Ao cá <span style={muted}>· {C.world.regions.find((r) => r.id === pondRegion(C, pond))?.name ?? 'Làng Rìa Sáng'} · Câu cá cấp {level}</span>
        </>
      }
      right={<span style={{ fontSize: 12, color: n && n.stock > 0 ? '#9fd3f0' : '#9a917f' }}>{n && n.stock > 0 ? `còn ${n.stock} con` : 'vắng cá'}</span>}
      width={460}
      onClose={onClose}
    >
      {/* Two ways to fish, one slim row each; the rules are in the tooltips. */}
      <div style={{ ...fishRow }}>
        <span style={{ flex: 1 }} title={`Chờ phao hiện “!” rồi nhấn E (hoặc click ao). Kéo ngay lúc cá cắn: hoàn hảo, dễ ra cá hiếm. −${C.nodeTypes.pond.stamina} thể lực/con.`}>
          🎣 <b>Câu tay</b> <span style={muted}>· −{C.nodeTypes.pond.stamina} thể lực/con</span>
          {n && n.stock > 0 && !biting.length && <div style={{ fontSize: 11, color: '#ffb347' }}>Giờ này chưa có cá nào cắn câu ở ao này.</div>}
        </span>
        <SmallButton primary onClick={onManual} disabled={!n || n.stock < 1 || !biting.length}>
          Câu
        </SmallButton>
      </div>
      <div style={{ ...fishRow }}>
        <span style={{ flex: 1, minWidth: 0 }} title={`Mỗi ~${every} phút lưới kéo 1–${fr.auto.netSize ?? 1} con vào giỏ (${fr.auto.basket} con) trong lúc bạn chơi; không tốn thể lực, ít ra cá hiếm. Cấp càng cao càng nhanh.${auto && !here ? ' Bạn đang giăng lưới ở ao khác.' : ''}`}>
          🕸️ <b>Giăng lưới</b> <span style={muted}>· ~{every} phút/lần, giỏ {fr.auto.basket}</span>
          {auto && !here && <div style={{ fontSize: 11, color: '#ffb347' }}>Lưới đang ở ao khác.</div>}
          {here && (
            <div style={{ fontSize: 11.5, marginTop: 2 }} title={inBasket ? Object.entries(auto!.basket).map(([k, q]) => `${q} ${itemName(k, C)}`).join(', ') : 'Giỏ trống'}>
              Giỏ <span style={{ fontFamily: mono }}>{inBasket}/{fr.auto.basket}</span>
              <span style={{ display: 'block', height: 5, borderRadius: 3, background: '#15120f', marginTop: 2, overflow: 'hidden' }}>
                <span style={{ display: 'block', height: '100%', width: `${(inBasket / fr.auto.basket) * 100}%`, background: inBasket >= fr.auto.basket ? '#ffb347' : '#7ec8ff' }} />
              </span>
            </div>
          )}
        </span>
        <span style={{ display: 'flex', gap: 4 }}>
          {!auto && <SmallButton onClick={() => onAuto('autoFishStart')}>Giăng</SmallButton>}
          {here && (
            <SmallButton primary={inBasket > 0} onClick={() => onAuto('autoFishCollect')} disabled={!inBasket}>
              Lấy {inBasket}
            </SmallButton>
          )}
          {here && <SmallButton onClick={() => onAuto('autoFishStop')}>Thu</SmallButton>}
        </span>
      </div>
      {/^pond-\d+$/.test(pond) && (
        <div style={{ ...fishRow, fontSize: 12 }}>
          <span style={{ flex: 1, color: '#9a917f' }}>🪨 Lấp ao: {FILL_COST.gold} vàng + {FILL_COST['res:stone']} đá, ao thành đất cỏ</span>
          <SmallButton disabled={!!(auto && here) || v.gold < FILL_COST.gold || (v.items['res:stone'] ?? 0) < FILL_COST['res:stone']} onClick={onFill} title={auto && here ? 'Thu lưới trước' : undefined}>
            Lấp ao
          </SmallButton>
        </div>
      )}
      <div style={{ ...fishCols, color: '#8a8272', fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.8, borderBottom: '1px solid #3a342c', paddingBottom: 2, marginTop: 8 }}>
        <span />
        <span>Loài cá</span>
        <span>Mùa · giờ</span>
        <span style={{ textAlign: 'right' }}>Giá</span>
      </div>
      {species.map((f) => {
        const locked = level < f.minLevel;
        const isBiting = !locked && now(f);
        return (
          <div key={f.item} style={{ ...fishCols, fontSize: 12, lineHeight: 1.7, color: locked ? '#6b6458' : isBiting ? '#e8e2d4' : '#9a917f' }}>
            <span title={locked ? `Cần câu cá cấp ${f.minLevel}` : isBiting ? 'Đang cắn câu' : 'Ngoài mùa hoặc ngoài giờ'} style={{ textAlign: 'center', color: isBiting ? '#7bd88f' : undefined }}>
              {locked ? '🔒' : isBiting ? '●' : '○'}
            </span>
            <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              <ItemIcon k={f.item} size={13} tip /> {itemName(f.item, C)}
              {f.rare && <span style={{ color: '#ffd166' }} title="Cá hiếm"> ★</span>}
            </span>
            <span style={{ fontSize: 11, whiteSpace: 'nowrap' }}>
              {locked ? `cấp ${f.minLevel}` : `${f.seasons.length === 4 ? 'cả năm' : f.seasons.map((x) => C.rules.time.seasonNames[x]).join(', ')}${f.hours ? ` · ${f.hours[0]}–${f.hours[1]}h` : ''}`}
            </span>
            <span style={{ fontFamily: mono, textAlign: 'right' }}>{C.goods.get(f.item)?.sellPrice}</span>
          </div>
        );
      })}
    </Dialog>
  );
}

const SKILL_INFO: Record<SkillId, { icon: string; how: string }> = {
  farming: { icon: '🌾', how: 'thu hoạch' },
  cooking: { icon: '🍳', how: 'nấu ở bếp' },
  carpentry: { icon: '🪚', how: 'làm đồ ở bàn mộc' },
  gathering: { icon: '⛏️', how: 'chặt cây, đập đá' },
  fishing: { icon: '🎣', how: 'câu cá (kéo hoàn hảo được thêm)' },
  combat: { icon: '⚔️', how: 'hạ quái ở rừng hoang, rèn đồ ở lò rèn' },
};

export const SLOT_NAME: Record<GearSlot, { icon: string; name: string }> = {
  weapon: { icon: '🗡️', name: 'Vũ khí' },
  armor: { icon: '🛡️', name: 'Áo giáp' },
  charm: { icon: '📿', name: 'Bùa' },
};

/** "+3 công · +10 máu" for a gear item. */
export function gearText(key: string, level = 0): string {
  const g = C.goods.get(key)?.gear;
  if (!g) return '';
  const st = (n: number | undefined) => enhancedStat(n ?? 0, level, C);
  return [g.atk ? `+${st(g.atk)} công` : '', g.def ? `+${st(g.def)} thủ` : '', g.hp ? `+${st(g.hp)} máu` : ''].filter(Boolean).join(' · ');
}

/** What a skill gives at `level` (and the next one), from the content's perks. */
function skillEffect(skill: SkillId, level: number): string {
  const p = C.skills.perks;
  const pct = (x: number) => `${Math.round(x * 100)}%`;
  switch (skill) {
    case 'farming':
      return `+${pct(p.farmingQualityPerLevel * (level - 1))} tỉ lệ ra sao`;
    case 'cooking':
      return `Bếp làm nhanh hơn ${pct(p.workshopSpeedPerLevel * (level - 1))}`;
    case 'carpentry':
      return `Bàn mộc làm nhanh hơn ${pct(p.workshopSpeedPerLevel * (level - 1))}`;
    case 'gathering': {
      const w = C.nodeTypes.wood;
      return `${pct(w.bonusChance + w.bonusPerLevel * (level - 1))} cơ hội được thêm gỗ/đá`;
    }
    case 'combat':
      return `+${C.combat.atkPerLevel * (level - 1)} công · +${C.combat.hpPerLevel * (level - 1)} máu tối đa`;
    case 'fishing': {
      const open = C.fishing.species.filter((f) => f.minLevel <= level).length;
      const next = C.fishing.species.filter((f) => f.minLevel > level).sort((a, b) => a.minLevel - b.minLevel)[0];
      return `${open}/${C.fishing.species.length} loài · cá hiếm ×${(1 + C.fishing.rareBonusPerLevel * (level - 1)).toFixed(2)} · cần treo ~${Math.round(autoInterval(level, C) / 60_000)} phút/con${next ? ` · cấp ${next.minLevel}: ${itemName(next.item, C)}` : ''}`;
    }
  }
}

function Bar({ value, color = '#ffd166' }: { value: number; color?: string }) {
  return (
    <span style={{ display: 'block', height: 6, background: '#1a1714', border: '1px solid #000' }}>
      <span style={{ display: 'block', height: '100%', width: `${Math.max(0, Math.min(1, value)) * 100}%`, background: color, transition: 'width 300ms ease-out' }} />
    </span>
  );
}

/** Character sheet (C): level, status, skills with what they do, tools, friendships. */
export function CharacterSheet({
  v,
  name,
  onClose,
  onEquip,
  onUnequip,
  onSetHotbar,
  onDismantle,
  onSell,
}: {
  v: VillageState;
  name: string;
  onEnhance(item: string): void;
  onDismantle(item: string): void;
  onSell(key: string, qty: number): void;
  onClose(): void;
  onEquip(item: string): void;
  onUnequip(slot: GearSlot): void;
  onSetHotbar(slot: number, skill: string | null): void;
}) {
  const [tab, setTab] = useState<'me' | 'gear' | 'combat' | 'bond'>('me');
  const hpMax = maxHp(v, C);
  const gearOwned = Object.keys(v.items).filter((k) => C.goods.get(k)?.gear && v.items[k] > 0);
  const lvl = characterLevel(v, C);
  const total = SKILLS.reduce((a, k) => a + v.skills[k], 0);
  const from = C.skills.characterBase * (lvl - 1) ** 2;
  const to = C.skills.characterBase * lvl ** 2;
  const owned = v.plots.filter((p) => p.tenure === 'own').length;
  const rented = v.plots.filter((p) => p.tenure === 'rent').length;
  const tools = Object.keys(C.shopRules.tools).filter((k) => (v.items[k] ?? 0) > 0);
  const section: CSSProperties = { fontSize: 12, color: '#bfb6a3', margin: '10px 0 4px' };
  return (
    <Dialog
      title={
        <>
          👤 {name} <span style={muted}>· Cấp {lvl}</span>
        </>
      }
      right={<KeyCap>C</KeyCap>}
      width={500}
      onClose={onClose}
    >
      <div style={{ maxHeight: 'calc(100vh - 150px)', overflowY: 'auto', paddingRight: 4 }}>
      <div style={{ fontSize: 11, color: '#9a917f', marginBottom: 2, display: 'flex', justifyContent: 'space-between' }}>
        <span>Kinh nghiệm nhân vật (tổng các kỹ năng)</span>
        <span style={{ fontFamily: mono }}>
          {total - from}/{to - from}
        </span>
      </div>
      <Bar value={(total - from) / (to - from)} />

      <div role="tablist" style={{ display: 'flex', gap: 2, margin: '8px 0 2px', borderBottom: '1px solid #3a342c' }}>
        {([['me', '👤', 'Tổng quan'], ['gear', '🛡️', 'Trang bị'], ['combat', '⚔️', 'Chiến đấu'], ['bond', '♥', 'Quan hệ']] as const).map(([id, icon, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            style={{ background: tab === id ? '#2a2418' : 'transparent', border: 'none', borderBottom: `2px solid ${tab === id ? '#ffd166' : 'transparent'}`, color: tab === id ? '#ffd166' : '#bfb6a3', padding: '4px 10px', fontSize: 12, cursor: 'pointer', fontFamily: 'inherit' }}
          >
            {icon} {label}
          </button>
        ))}
      </div>
      {tab === 'me' && (
        <>
      {/* Core numbers only; what each one means is in its tooltip. */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px 14px', fontSize: 12, marginTop: 6 }}>
        <span title={`Thể lực: hồi ${C.rules.stamina.regenPerGameHour}/giờ trong game · ăn để hồi nhanh (F)`}>
          ⚡ <b style={{ fontFamily: mono }}>{Math.floor(v.stamina)}/{C.rules.stamina.max}</b>
          <Bar value={v.stamina / C.rules.stamina.max} color="#7bd88f" />
        </span>
        <span title={`Máu: hồi ${C.combat.regenPerMinute}/phút · thuốc, món ăn (R: uống thuốc tốt nhất)`}>
          ❤️ <b style={{ fontFamily: mono }}>{Math.floor(v.combat.hp)}/{hpMax}</b>
          <Bar value={v.combat.hp / hpMax} color="#e85d5d" />
        </span>
        <span title="Vàng">
          ● <b style={{ fontFamily: mono, color: '#ffd166' }}>{v.gold}</b>
        </span>
        <span title={`Đất: ${owned} của bạn · ${rented} đang thuê`}>
          🏡 <b style={{ fontFamily: mono }}>{owned}</b>
          <span style={muted}> + {rented} thuê</span>
        </span>
      </div>

      <div style={{ ...section, marginTop: 10 }}>Kỹ năng</div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px 14px' }}>
        {SKILLS.map((k) => {
          const level = skillLevel(v.skills[k], C);
          const a = C.skills.base * (level - 1) ** 2;
          const b = C.skills.base * level ** 2;
          return (
            <div key={k} title={`${C.skills.names[k]} cấp ${level}: ${skillEffect(k, level)}\n${v.skills[k] - a}/${b - a} kinh nghiệm\nLên cấp bằng: ${SKILL_INFO[k].how}`} style={{ display: 'grid', gridTemplateColumns: '20px 1fr', gap: 6, alignItems: 'center', fontSize: 12 }}>
              <span style={{ fontSize: 15 }}>{SKILL_INFO[k].icon}</span>
              <span>
                {C.skills.names[k]} <b style={{ color: '#ffd166' }}>{level}</b>
                <Bar value={(v.skills[k] - a) / (b - a)} />
              </span>
            </div>
          );
        })}
      </div>

      <div style={{ ...section, marginTop: 10 }}>Dụng cụ</div>
      {tools.length === 0 ? (
        <div style={muted}>Chưa có. Borra bán dụng cụ giúp tốn ít thể lực hơn.</div>
      ) : (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {tools.map((k) => (
            <span key={k} title={`${itemName(k, C)}: ${C.shopRules.tools[k].text}`} style={{ width: 36, height: 36, borderRadius: 8, background: '#2a241c', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <ItemIcon k={k} size={20} tip />
            </span>
          ))}
        </div>
      )}

        </>
      )}
      {tab === 'gear' && (
        <>
      <div style={section}>
        Trang bị <span style={muted}>· ⚔️ công {attackPower(v, C)} · 🛡️ thủ {defense(v, C)}</span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
        {GEAR_SLOTS.map((slot) => {
          const k = v.combat.equip[slot];
          return (
            <div key={slot} style={{ border: '1px solid #3a342c', borderRadius: 4, padding: '5px 7px', fontSize: 12, minHeight: 52, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
              <div style={{ color: '#8a8272', fontSize: 10.5 }}>
                {SLOT_NAME[slot].icon} {SLOT_NAME[slot].name}
              </div>
              {k ? (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                    <ItemIcon k={k} size={22} tip />
                    <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {itemName(k, C)}
                      {(v.combat.upgrades[k] ?? 0) > 0 && <b style={{ color: '#ffd166' }}> +{v.combat.upgrades[k]}</b>}
                    </span>
                  </div>
                  <div style={{ ...muted, fontSize: 10.5 }}>{gearText(k, v.combat.upgrades[k] ?? 0)}</div>
                  {effectTexts(k, C).map((t) => (
                    <div key={t} style={{ fontSize: 10.5, color: '#9fd3f0', lineHeight: 1.35, paddingLeft: 12, textIndent: -12 }}>
                      ✦ {t}
                    </div>
                  ))}
                  <div style={{ display: 'flex', gap: 4, marginTop: 'auto', paddingTop: 4, flexWrap: 'wrap' }}>
                    <SmallButton onClick={() => onUnequip(slot)}>Tháo</SmallButton>
                    {!enhanceCost(v, k, C) && <Chip color="#ffd166">tối đa</Chip>}
                  </div>
                  {enhanceCost(v, k, C) && <div style={{ ...muted, fontSize: 10 }}>⚒ Nâng cấp ở thợ rèn Borra</div>}
                </>
              ) : (
                <div style={muted}>trống</div>
              )}
            </div>
          );
        })}
      </div>
      {gearOwned.length > 0 && (
        <div style={{ marginTop: 6 }}>
          {gearOwned.map((k) => {
            const back = Object.entries(dismantleYield(v, k, C)).map(([m, n]) => `${n} ${itemName(m, C)}`).join(', ');
            return (
              <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, padding: '5px 0', borderTop: '1px solid #2a2622' }}>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <div>
                    <ItemIcon k={k} size={14} tip /> <b>{itemName(k, C)}</b> ×{v.items[k]} <span style={muted}>· {SLOT_NAME[C.goods.get(k)!.gear!.slot].name} · {gearText(k, v.combat.upgrades[k] ?? 0)}</span>
                  </div>
                  {effectTexts(k, C).map((t) => (
                    <div key={t} style={{ fontSize: 10.5, color: '#9fd3f0' }}>
                      ✦ {t}
                    </div>
                  ))}
                  <div style={{ ...muted, fontSize: 10.5 }}>Tách → {back || 'không được gì'}</div>
                </span>
                <span style={{ display: 'flex', gap: 4, flex: 'none', whiteSpace: 'nowrap' }}>
                  <SmallButton onClick={() => onDismantle(k)} title={`Tách: ${back}`}>
                    Tách
                  </SmallButton>
                  <SmallButton onClick={() => onSell(k, 1)} title="Bán một món cho chợ (giá đổi theo cung cầu)">
                    Bán {itemValue(k, C)}●
                  </SmallButton>
                  <SmallButton primary onClick={() => onEquip(k)}>
                    Mặc / cầm
                  </SmallButton>
                </span>
              </div>
            );
          })}
        </div>
      )}
      {gearOwned.length === 0 && !GEAR_SLOTS.some((sl) => v.combat.equip[sl]) && <div style={muted}>Chưa có. Kael ở đầu cầu đá, lò rèn của Borra, hoặc tự rèn ở Lò rèn.</div>}

        </>
      )}
      {tab === 'combat' && (
        <>
      <CombatTab v={v} onSetHotbar={onSetHotbar} />
        </>
      )}
      {tab === 'bond' && (
        <>
      <div style={section}>Quan hệ</div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2px 16px' }}>
        {C.residents.map((r) => (
          <div key={r.id} style={{ fontSize: 12, display: 'flex', justifyContent: 'space-between', gap: 6 }}>
            <span>{r.name}</span>
            <Hearts points={v.npcs[r.id]?.points ?? 0} />
          </div>
        ))}
      </div>
        </>
      )}
      </div>
    </Dialog>
  );
}

export const ANIMAL_ICON: Record<string, string> = { chicken: '🐔', cow: '🐄', sheep: '🐑', goat: '🐐', pig: '🐖', duck: '🦆', rabbit: '🐇' };

/** A pen: build it, then feed, pet, collect from and add to its animals. */
export function PenDialog({
  v,
  pen: penId,
  onAction,
  onClose,
}: {
  v: VillageState;
  pen: string;
  onAction(a: { kind: 'buildPen' | 'buyAnimal' | 'feedPen' | 'collectPen'; pen: string } | { kind: 'petAnimal'; pen: string; animal: string }): void;
  onClose(): void;
}) {
  const def = C.penById.get(penId);
  const pen = v.pens[penId];
  if (!def || !pen) return null;
  const kind = C.animals.animals[def.animal];
  const icon = ANIMAL_ICON[def.animal] ?? '🐾';
  const day = dayIndexOf(v.gameMs, C.rules);
  const productName = itemName(kind.product, C);
  const [feedKey, feedQty] = Object.entries(kind.feed)[0];
  const feedName = feedKey.startsWith('crop:') ? (C.cropById.get(feedKey.split(':')[1])?.name ?? feedKey) : itemName(feedKey, C);
  const feedHave = holdingFor(v, feedKey);
  const hungry = pen.animals.filter((a) => a.fedDay !== day);
  const waiting = pen.animals.reduce((a, x) => a + x.waiting, 0);
  const have = (k: string) => (k === 'gold' ? v.gold : holdingFor(v, k));
  const canBuild = Object.entries(def.build).every(([k, n]) => have(k) >= n);
  return (
    <Dialog
      title={
        <>
          {icon} {def.name} <span style={muted}>· {kind.name} cho {productName.toLowerCase()} mỗi sáng</span>
        </>
      }
      right={pen.built ? <span style={muted}>{pen.animals.length}/{def.capacity} con</span> : <Chip color="#ffb347">chưa xây</Chip>}
      width={460}
      onClose={onClose}
    >
      {pen.built && (
        <div style={{ ...muted, marginBottom: 6 }}>
          🌾 Thả rong: tự xây hàng rào quanh chuồng (K → Hàng rào). Có từ {C.animals.pastureFences ?? 8} hàng rào trong {C.animals.pastureRadius ?? 5} ô quanh chuồng thì thú ra đồng gặm cỏ, không cần cho ăn mỗi ngày.{' '}
          <b style={{ color: isPasture(v, penId, C) ? '#9fe39a' : '#e9c46a' }}>
            Hàng rào: {fencesAround(v, penId, C)}/{C.animals.pastureFences ?? 8}
            {isPasture(v, penId, C) ? ' · đang thả rong ✓' : ''}
          </b>
        </div>
      )}
      {!pen.built ? (
        <Section icon="🔨" title="Xây chuồng" right="xây một lần, dùng mãi">
          {Object.entries(def.build).map(([k, n]) => (
            <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, padding: '2px 0' }}>
              {k === 'gold' ? <span style={{ fontSize: 14 }}>●</span> : <ItemIcon k={k} size={14} tip />}
              <span style={{ flex: 1 }}>{k === 'gold' ? 'Vàng' : itemName(k, C)}</span>
              <span style={{ fontFamily: mono, color: have(k) >= n ? '#9fe39a' : '#ff8a7a' }}>
                {have(k)}/{n}
              </span>
              <span style={{ width: 14 }}>{have(k) >= n ? '✓' : ''}</span>
            </div>
          ))}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 }}>
            <span style={muted}>Hàng rào làm ở bàn mộc (2 ván → 1 hàng rào).</span>
            <SmallButton primary onClick={() => onAction({ kind: 'buildPen', pen: penId })} disabled={!canBuild}>
              Xây
            </SmallButton>
          </div>
        </Section>
      ) : (
        <>
          <Section icon={icon} title={`Đàn ${kind.name.toLowerCase()}`} right="vuốt ve mỗi ngày: thân hơn, dễ được thêm sản phẩm">
            {pen.animals.length === 0 && <div style={muted}>Chuồng còn trống. Mua {kind.name.toLowerCase()} ở dưới.</div>}
            {pen.animals.map((a) => (
              <div key={a.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, padding: '3px 0', borderTop: '1px solid #2a2622' }}>
                <span style={{ fontSize: 15 }}>{icon}</span>
                <span style={{ width: 52 }}>{a.name}</span>
                <span style={{ width: 70 }} title={`Thân thiết ${a.love}/100`}>
                  <Bar value={a.love / 100} color="#ff6b8a" />
                </span>
                <span style={{ flex: 1, display: 'flex', gap: 4 }}>
                  {a.fedDay === day ? <Chip color="#9fe39a">đã ăn</Chip> : <Chip color="#ffb347">đói</Chip>}
                  {a.waiting > 0 && <Chip color="#7bd88f">{itemGlyph(kind.product)} {a.waiting}</Chip>}
                </span>
                <SmallButton onClick={() => onAction({ kind: 'petAnimal', pen: penId, animal: a.id })} disabled={a.pettedDay === day}>
                  {a.pettedDay === day ? '✓ ♥' : 'Vuốt ve'}
                </SmallButton>
              </div>
            ))}
          </Section>
          <Section icon="🌾" title="Cho ăn" right={`mỗi con ${feedQty} ${feedName}`}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5 }}>
              <span style={{ flex: 1 }}>
                {hungry.length ? `${hungry.length} con chưa ăn hôm nay` : '✓ Đã cho ăn hết hôm nay'} <span style={muted}>· có {feedHave} {feedName}</span>
              </span>
              <SmallButton primary={hungry.length > 0} onClick={() => onAction({ kind: 'feedPen', pen: penId })} disabled={!hungry.length || feedHave < feedQty}>
                Cho ăn
              </SmallButton>
            </div>
          </Section>
          <Section icon="🧺" title="Sản phẩm" right="cho ăn hôm nay → sáng mai có">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5 }}>
              <span style={{ flex: 1, display: 'flex', gap: 6, alignItems: 'center' }}>
                <ItemIcon k={kind.product} tip /> {waiting} {productName} đang chờ
              </span>
              <SmallButton onClick={() => onAction({ kind: 'collectPen', pen: penId })} disabled={!waiting}>
                Lấy
              </SmallButton>
            </div>
          </Section>
          <Section icon="🛒" title="Mua thêm" right={`${pen.animals.length}/${def.capacity} chỗ`}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5 }}>
              <span style={{ flex: 1 }}>
                {icon} {kind.name} <span style={muted}>· Pell mang tới</span>
              </span>
              <span style={{ fontFamily: mono, color: '#ffd166' }}>{kind.price} ●</span>
              <SmallButton onClick={() => onAction({ kind: 'buyAnimal', pen: penId })} disabled={pen.animals.length >= def.capacity || v.gold < kind.price}>
                Mua
              </SmallButton>
            </div>
          </Section>
        </>
      )}
    </Dialog>
  );
}

/** Combat hotbar (keys 1–8 in the wilds) with the roll (X): cooldown sweeps, a flash when a skill is ready again, a shake when it cannot be used, a card on hover, and the buffs you carry. Slots are clickable. */
export function SkillBar({
  v,
  status,
  readyAt,
  onUse,
  onDodge,
}: {
  v: VillageState;
  status: SkillStatus | null;
  readyAt: Record<string, number>;
  onUse(id: string): void;
  onDodge(): void;
}) {
  const [hover, setHover] = useState<string | null>(null);
  if (!status || (!status.inWilds && !v.combat.learned.length)) return null;
  const now = performance.now();
  const atk = attackPower(v, C);
  const dodge = C.combat.dodge;
  const slotBox = (id: string, key: string, icon: ReactNode, cdLeft: number, cdMax: number, opts: { poor?: boolean; dim?: boolean; cost?: number; onClick?(): void; empty?: boolean }) => {
    const failing = status.fail.id === id && now - status.fail.at < 380;
    const ready = now - (readyAt[id] ?? 0) < 420;
    const deg = cdMax > 0 && cdLeft > 0 ? Math.min(360, (cdLeft / cdMax) * 360) : 0;
    return (
      <button
        key={id + key}
        type="button"
        onClick={opts.onClick}
        onMouseEnter={() => setHover(id)}
        onMouseLeave={() => setHover((h) => (h === id ? null : h))}
        tabIndex={-1}
        style={{
          ...panel,
          position: 'relative',
          width: 42,
          height: 42,
          padding: 0,
          fontSize: 20,
          cursor: opts.empty ? 'default' : 'pointer',
          opacity: opts.empty ? 0.4 : opts.dim ? 0.55 : opts.poor ? 0.65 : 1,
          boxShadow: ready ? 'inset 0 0 0 2px #fff, 0 0 12px 2px rgba(255,240,180,0.9), 0 0 0 1px #000' : failing ? 'inset 0 0 0 2px #ff6b5b, 0 0 0 1px #000' : cdLeft > 0 ? 'inset 0 0 0 1px #4a4237, 0 0 0 1px #000' : 'inset 0 0 0 1px #c9a227, 0 0 0 1px #000',
          animation: failing ? 'vrpgShake 0.3s' : undefined,
          transform: ready ? 'scale(1.08)' : undefined,
          transition: 'transform 120ms, box-shadow 120ms',
          color: '#e8e2d4',
        }}
      >
        {icon}
        {deg > 0 && <span style={{ position: 'absolute', inset: 0, background: `conic-gradient(rgba(0,0,0,0.68) ${deg}deg, transparent ${deg}deg)`, transform: 'scaleX(-1)', pointerEvents: 'none' }} />}
        {cdLeft > 0 && <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontFamily: mono, fontWeight: 700, color: '#fff', textShadow: '0 1px 2px #000', pointerEvents: 'none' }}>{cdLeft >= 10 ? Math.ceil(cdLeft) : cdLeft.toFixed(1)}</span>}
        <span style={{ position: 'absolute', left: 3, top: 1, fontSize: 10, fontFamily: mono, color: '#ffd166', textShadow: '0 1px 1px #000' }}>{key}</span>
        {!!opts.cost && <span style={{ position: 'absolute', right: 3, bottom: 1, fontSize: 9, fontFamily: mono, color: opts.poor ? '#ff8a7a' : '#9fe39a', textShadow: '0 1px 1px #000' }}>{opts.cost}</span>}
      </button>
    );
  };
  const card = (id: string) => {
    if (id === 'dodge') {
      return (
        <div>
          <b style={{ color: '#ffd166' }}>Lăn né</b> <span style={muted}>(X)</span>
          <div style={{ fontSize: 11.5, lineHeight: 1.5 }}>Lăn {dodge.distance} ô theo hướng đang đi, không bị trúng đòn trong {dodge.iframes}s. Né trúng lúc quái ra đòn → <b style={{ color: '#ffb347' }}>+30% công</b> trong 2,5s.</div>
          <div style={{ ...muted, fontSize: 11 }}>
            hồi {dodge.cooldown}s · {dodge.stamina} thể lực
          </div>
        </div>
      );
    }
    const sk = C.combat.skills[id];
    if (!sk) return null;
    const lvl = skillLevelOf(v, id);
    return (
      <div>
        <b style={{ color: '#ffd166' }}>
          {sk.icon} {sk.name} <span style={{ fontFamily: mono, fontSize: 11 }}>Lv {lvl}</span>
        </b>
        {skillRows(sk, lvl, atk).map((r) => (
          <div key={r.label} style={{ display: 'grid', gridTemplateColumns: '78px 1fr', fontSize: 11.5, lineHeight: 1.45 }}>
            <span style={{ color: '#8a8272' }}>{r.label}</span>
            <span>{r.text}</span>
          </div>
        ))}
      </div>
    );
  };
  const chip = (icon: string, text: string, left: number, max: number, color: string) => (
    <div key={text} style={{ ...panel, padding: '2px 8px 3px', fontSize: 11, display: 'grid', gap: 2, minWidth: 96 }}>
      <span>
        {icon} {text} <span style={{ fontFamily: mono, color }}>{left.toFixed(1)}s</span>
      </span>
      <span style={{ display: 'block', height: 3, background: '#0d0b09' }}>
        <span style={{ display: 'block', height: '100%', width: `${Math.min(1, left / max) * 100}%`, background: color }} />
      </span>
    </div>
  );
  const guardSk = Object.values(C.combat.skills).find((x) => x.effect === 'guard');
  const rallySk = Object.values(C.combat.skills).find((x) => x.effect === 'rally');
  const parrySk = Object.values(C.combat.skills).find((x) => x.effect === 'parry');
  const frenzySk = Object.values(C.combat.skills).find((x) => x.effect === 'frenzy');
  const chips = [
    status.guard > 0 && guardSk ? chip('🛡️', `Thủ thế −${Math.round((guardSk.reduce ?? 0) * 100)}%`, status.guard, guardSk.seconds ?? 4, '#7ec8ff') : null,
    status.rally > 0 ? chip('🔥', 'Tăng công', status.rally, Math.max(2.5, rallySk?.seconds ?? 8), '#ffb347') : null,
    status.parry > 0 ? chip('⚔️', 'Giữ thế phản đòn', status.parry, parrySk?.seconds ?? 0.7, '#ffe9a3') : null,
    status.haste > 0 ? chip('🌪️', `Cuồng phong +${Math.round(((frenzySk?.mult ?? 1) - 1) * 100)}%`, status.haste, frenzySk?.seconds ?? 6, '#ffd166') : null,
    status.invuln > 0 ? chip('💨', 'Bất khả xâm phạm', status.invuln, 0.5, '#cfe8ff') : null,
    status.combo > 0 ? chip('⚔️', `Liên hoàn ×${status.combo}`, status.comboLeft, C.combat.combo.window, '#ffe9a3') : null,
  ].filter(Boolean);
  const hovered = hover === 'dodge' ? 'dodge' : hover && C.combat.skills[hover] ? hover : null;
  return (
    <div style={{ position: 'absolute', left: '50%', bottom: 12, transform: 'translateX(-50%)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5, zIndex: 3, pointerEvents: 'none' }} data-hud="hotbar">
      <style>{'@keyframes vrpgShake{0%,100%{transform:translateX(0)}20%{transform:translateX(-4px)}40%{transform:translateX(4px)}60%{transform:translateX(-3px)}80%{transform:translateX(3px)}}'}</style>
      {hovered && <div style={{ ...panel, padding: '6px 10px', width: 270, marginBottom: 2 }}>{card(hovered)}</div>}
      {chips.length > 0 && <div style={{ display: 'flex', gap: 5 }}>{chips}</div>}
      <div style={{ display: 'flex', gap: 4, alignItems: 'flex-end', pointerEvents: 'auto' }}>
        {v.combat.hotbar.map((id, i) => {
          const sk = id ? C.combat.skills[id] : null;
          if (!sk || !id) return slotBox(`empty${i}`, String(i + 1), '', 0, 0, { empty: true });
          const cdLeft = status.cd[id] ?? 0;
          const poor = v.stamina < sk.stamina;
          // Skills that need a target dim when there is none (or, for Kết liễu, when it is too healthy).
          const needs = ['strike', 'stun', 'rend', 'execute'].includes(sk.effect);
          const noTarget = status.inWilds && needs && (status.targetHp === null || (sk.effect === 'execute' && status.targetHp > (sk.below ?? 0.4)));
          return slotBox(id, String(i + 1), sk.icon, cdLeft, sk.cooldown, { poor, dim: !status.inWilds || noTarget, cost: sk.stamina, onClick: () => onUse(id) });
        })}
        <span style={{ width: 8 }} />
        {slotBox('dodge', 'X', '💨', status.dodgeCd, dodge.cooldown, { poor: v.stamina < dodge.stamina, dim: !status.inWilds, cost: dodge.stamina, onClick: onDodge })}
      </div>
    </div>
  );
}

/**
 * The build panel (K), laid out like the bag: a fixed page of icon slots, categories and the pager along the bottom,
 * what you hover (or pick) described under the grid. Click a slot to start placing it, or drag it straight onto the map.
 * It stays open beside the game, so you can keep building.
 */
export function BuildDrawer({ v, starting = [], placing, onSelect, onDemolish }: { v: VillageState; /** Buildings that stood from the start and can be pulled down. */ starting?: { id: string; what: string; label: string; extra: string }[]; placing: string | null; onSelect(what: string | null): void; onDemolish(what: string, id?: string): void }) {
  const COLS = 6;
  const ROWS = 3;
  const [cat, setCat] = useState('all');
  const [page, setPage] = useState(0);
  const [q, setQ] = useState('');
  const [hover, setHover] = useState<string | null>(null);
  const [pick, setPick] = useState<string | null>(null);
  const have = (k: string) => (k === 'gold' ? v.gold : (v.items[k] ?? 0));
  const pct = Math.round(C.building.refund * 100);
  type Row = { what: string; icon: string; name: string; text: string; cost: Record<string, number>; built?: boolean; w: number; h: number };
  const rows: Row[] = [
    ...C.animals.pens.map((p) => ({ what: p.id, icon: ANIMAL_ICON[p.animal] ?? '🐾', name: p.name, text: `Nuôi tối đa ${p.capacity} con. Mỗi loại chuồng chỉ một cái.`, cost: p.build, built: v.pens[p.id]?.built, w: 2, h: 2 })),
    ...Object.entries(C.building.buildables).map(([what, b]) => ({ what, icon: b.icon, name: b.name, text: b.text, cost: b.cost, w: b.w, h: b.h })),
  ];
  const mine = [
    ...C.animals.pens.filter((p) => v.pens[p.id]?.built).map((p) => ({ key: `pen:${p.id}`, what: p.id, id: undefined as string | undefined, label: p.name, extra: `${v.pens[p.id].animals.length} con`, icon: ANIMAL_ICON[p.animal] ?? '🐾' })),
    ...v.structures.map((st) => ({ key: `s:${st.id}`, what: st.kind, id: st.id as string | undefined, label: C.building.buildables[st.kind]?.name ?? st.kind, extra: `(${st.x}, ${st.y})`, icon: C.building.buildables[st.kind]?.icon ?? '🏠' })),
    ...starting.map((p) => ({ key: `p:${p.id}`, what: p.what, id: p.id as string | undefined, label: p.label, extra: p.extra, icon: C.building.buildables[p.what]?.icon ?? '🏠' })),
  ];
  const CATS: { id: string; icon: string; name: string; has(what: string): boolean }[] = [
    { id: 'all', icon: '🔨', name: 'Tất cả', has: () => true },
    { id: 'farm', icon: '🌾', name: 'Nông trại, ao, chuồng', has: (w) => !!C.penById.get(w) || ['pond', 'lake', 'well', 'harvester', 'lightning_rod'].includes(w) },
    { id: 'work', icon: '🏭', name: 'Xưởng', has: (w) => !!C.building.buildables[w]?.station },
    { id: 'road', icon: '🛣️', name: 'Đường & cầu', has: (w) => w.startsWith('path_') || w === 'bridge' },
    { id: 'deco', icon: '🪑', name: 'Trang trí', has: (w) => ['fence', 'lamp', 'bench', 'flowers'].includes(w) },
    { id: 'mine', icon: '🏗️', name: `Công trình của bạn (${mine.length})`, has: () => false },
  ];
  const needle = q.trim().toLowerCase();
  const can = (r: Row) => !r.built && Object.entries(r.cost).every(([k, n]) => have(k) >= n);
  const list: (Row | (typeof mine)[number])[] = cat === 'mine' ? mine.filter((m) => !needle || m.label.toLowerCase().includes(needle)) : rows.filter((r) => (CATS.find((c) => c.id === cat) ?? CATS[0]).has(r.what) && (!needle || r.name.toLowerCase().includes(needle))).sort((a, b) => Number(can(b)) - Number(can(a)));
  const per = COLS * ROWS;
  const pages = Math.max(1, Math.ceil(list.length / per));
  const at = Math.min(page, pages - 1);
  const shown = list.slice(at * per, (at + 1) * per);
  const info = cat === 'mine' ? null : rows.find((r) => r.what === (hover ?? placing));
  const pickedMine = cat === 'mine' ? mine.find((m) => m.key === pick) : null;
  const btn = (off: boolean): CSSProperties => ({ width: 24, height: 24, padding: 0, border: 'none', borderRadius: 6, background: '#2a241c', color: off ? '#4a4237' : '#e8e2d4', fontSize: 14, cursor: off ? 'default' : 'pointer', fontFamily: 'inherit' });
  return (
    <div style={{ ...panel, position: 'absolute', right: 12, bottom: 48, width: 296, padding: 8, zIndex: 8 }} data-hud="build">
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
        <span style={{ fontSize: 12, color: '#ffd166' }}>🔨 Xây dựng</span>
        <input aria-label="Tìm theo tên" placeholder="🔍 Tìm theo tên…" value={q} onChange={(e) => (setQ(e.target.value), setPage(0))} onKeyDown={(e) => e.stopPropagation()} style={{ flex: 1, minWidth: 0, background: '#16130f', border: 'none', borderRadius: 6, color: '#e8e2d4', fontFamily: 'inherit', fontSize: 11.5, padding: '3px 8px', outline: 'none' }} />
        <KeyCap>K</KeyCap>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${COLS}, 1fr)`, gridTemplateRows: `repeat(${ROWS}, 40px)`, gap: 3 }}>
        {shown.map((it) => {
          const isMine = 'key' in it;
          const what = it.what;
          const r = isMine ? null : (it as Row);
          const on = isMine ? pick === (it as (typeof mine)[number]).key : placing === what;
          const ok = r ? can(r) : true;
          return (
            <button
              key={isMine ? (it as (typeof mine)[number]).key : what}
              type="button"
              draggable={!isMine}
              title={isMine ? `${(it as (typeof mine)[number]).label} ${(it as (typeof mine)[number]).extra}` : r!.name}
              onMouseEnter={() => !isMine && setHover(what)}
              onMouseLeave={() => setHover(null)}
              onDragStart={(e) => {
                e.dataTransfer.setData('text/x-build', what);
                e.dataTransfer.effectAllowed = 'copy';
                onSelect(what); // the ghost follows the pointer over the map
              }}
              onClick={() => (isMine ? setPick(on ? null : (it as (typeof mine)[number]).key) : onSelect(placing === what ? null : what))}
              style={{ position: 'relative', border: 'none', borderRadius: 7, background: on ? '#5a4a28' : '#2a241c', color: '#e8e2d4', fontSize: 20, cursor: isMine ? 'pointer' : 'grab', opacity: ok ? 1 : 0.45, padding: 0, fontFamily: 'inherit' }}
            >
              {isMine ? (it as (typeof mine)[number]).icon : r!.icon}
              {r?.built && <span style={{ position: 'absolute', right: 3, top: 1, fontSize: 9, color: '#9fe39a' }}>✓</span>}
            </button>
          );
        })}
      </div>
      {/* What the pointer is on: its size, what it does and what it costs (red = missing). */}
      <div style={{ ...chip, marginTop: 6, padding: '5px 8px', minHeight: 74, fontSize: 11.5 }}>
        {info ? (
          <>
            <div>
              <b style={{ color: '#ffd166' }}>{info.name}</b> <span style={{ color: '#8a8272' }}>{info.w}×{info.h} ô</span>
            </div>
            <div style={{ color: '#bfb6a3', fontSize: 11, lineHeight: 1.35, margin: '1px 0 3px' }}>{info.text}</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0 8px' }}>
              {Object.entries(info.cost).map(([k, n]) => (
                <span key={k} style={{ color: have(k) >= n ? '#9fe39a' : '#ff8a7a', whiteSpace: 'nowrap' }}>
                  {k === 'gold' ? '●' : <ItemIcon k={k} size={11} />} {n} {k === 'gold' ? 'vàng' : itemName(k, C)} <span style={{ opacity: 0.7 }}>({have(k)})</span>
                </span>
              ))}
            </div>
          </>
        ) : pickedMine ? (
          <>
            <div>
              <b style={{ color: '#ffd166' }}>{pickedMine.label}</b> <span style={{ color: '#8a8272' }}>{pickedMine.extra}</span>
            </div>
            <div style={{ color: '#bfb6a3', fontSize: 11, margin: '2px 0 5px' }}>Dỡ để lấy lại {pct}% vật liệu.</div>
            <SmallButton primary onClick={() => (onDemolish(pickedMine.what, pickedMine.id), setPick(null))}>🧹 Dỡ</SmallButton>
          </>
        ) : (
          <span style={{ color: '#8a8272' }}>{cat === 'mine' ? 'Bấm một công trình của bạn để dỡ.' : 'Bấm một món rồi bấm đất, hoặc kéo thẳng ra bản đồ. Giữ chuột kéo để đặt liền.'}</span>
        )}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 2, marginTop: 6, paddingTop: 6, borderTop: '1px solid #2a2622' }}>
        {CATS.map((c) => (
          <button key={c.id} type="button" title={c.name} aria-selected={cat === c.id} onClick={() => (setCat(c.id), setPage(0), setPick(null))} style={{ background: cat === c.id ? '#5a4a28' : '#2a241c', border: 'none', borderRadius: 7, width: 28, height: 28, fontSize: 14, cursor: 'pointer', padding: 0 }}>
            {c.icon}
          </button>
        ))}
        <button type="button" title={`Dỡ nhanh: bấm công trình trên bản đồ để dỡ (trả ${pct}%)`} onClick={() => onSelect(placing === '__demolish' ? null : '__demolish')} style={{ background: placing === '__demolish' ? '#6a3a2a' : '#2a241c', border: 'none', borderRadius: 7, width: 28, height: 28, fontSize: 14, cursor: 'pointer', padding: 0, marginLeft: 4 }}>
          🧹
        </button>
        <span style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 4, fontFamily: mono, fontSize: 11, color: '#bfb6a3' }}>
          <button type="button" title="Trang trước" disabled={at === 0} onClick={() => setPage(at - 1)} style={btn(at === 0)}>‹</button>
          {at + 1}/{pages}
          <button type="button" title="Trang sau" disabled={at >= pages - 1} onClick={() => setPage(at + 1)} style={btn(at >= pages - 1)}>›</button>
        </span>
      </div>
    </div>
  );
}

/**
 * The combat tab: the hotbar slots on top, the learned skills below as icons with their level.
 * Drag a skill into a slot (or click a skill, then a slot); drag a slot's skill back to the list to empty it.
 * Hover any icon for the full numbers: damage, control, heal, stamina, ranges and conditions.
 */
function CombatTab({ v, onSetHotbar }: { v: VillageState; onSetHotbar(slot: number, skill: string | null): void }) {
  const [pick, setPick] = useState<string | null>(null);
  const [tip, setTip] = useState<{ id: string; x: number; y: number } | null>(null);
  const atk = attackPower(v, C);
  const tile = (id: string, extra?: { slot?: number }) => {
    const sk = C.combat.skills[id];
    const lvl = skillLevelOf(v, id);
    return (
      <span
        draggable
        onDragStart={(e) => {
          e.dataTransfer.setData('text/plain', id);
          e.dataTransfer.effectAllowed = 'move';
          setTip(null);
        }}
        onMouseEnter={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setTip({ id, x: r.left + r.width / 2, y: r.bottom });
        }}
        onMouseLeave={() => setTip(null)}
        onClick={extra?.slot === undefined ? () => setPick(pick === id ? null : id) : undefined}
        style={{ position: 'relative', width: 40, height: 40, borderRadius: 8, background: pick === id ? '#5a4a28' : '#2a241c', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, cursor: 'grab', flex: 'none' }}
      >
        {sk.icon}
        <span style={{ position: 'absolute', right: 3, bottom: 1, fontSize: 9, fontFamily: mono, color: lvl >= SKILL_MAX ? '#ffd166' : '#bfb6a3' }}>{lvl}</span>
      </span>
    );
  };
  const drop = (slot: number | null) => (e: React.DragEvent) => {
    e.preventDefault();
    const id = e.dataTransfer.getData('text/plain');
    if (!C.combat.skills[id]) return;
    if (slot === null) {
      const at = v.combat.hotbar.indexOf(id);
      if (at >= 0) onSetHotbar(at, null);
    } else onSetHotbar(slot, id);
  };
  const tipSk = tip ? C.combat.skills[tip.id] : null;
  const prog = tip ? skillProgress(v, tip.id) : null;
  return (
    <>
      <div style={{ fontSize: 12, color: '#bfb6a3', marginBottom: 4 }} title={`Kéo kỹ năng vào ô, hoặc bấm kỹ năng rồi bấm ô. Phím 1–${C.combat.hotbarSize} ở vùng hoang. Dùng càng nhiều, kỹ năng càng lên cấp (tối đa ${SKILL_MAX}).`}>
        ⚔ Thanh phím <span style={{ color: '#8a8272' }}>· kéo thả</span>
      </div>
      {v.combat.learned.length === 0 ? (
        <div style={muted}>Chưa học. Kael ở đầu cầu đá dạy kỹ năng (cần cấp, vàng, vật phẩm…).</div>
      ) : (
        <>
          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
            {v.combat.hotbar.map((id, i) => (
              <span
                key={i}
                onDragOver={(e) => e.preventDefault()}
                onDrop={drop(i)}
                onClick={() => pick && onSetHotbar(i, pick)}
                style={{ position: 'relative', width: 44, height: 44, borderRadius: 9, background: '#1b1713', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: pick ? 'copy' : 'default' }}
              >
                <span style={{ position: 'absolute', left: 4, top: 1, fontSize: 9, color: '#8a8272', fontFamily: mono }}>{i + 1}</span>
                {id ? tile(id, { slot: i }) : <span style={{ color: '#4a4237' }}>·</span>}
              </span>
            ))}
          </div>
          <div style={{ fontSize: 12, color: '#bfb6a3', margin: '10px 0 4px' }}>
            Đã học <span style={{ color: '#8a8272' }}>· {v.combat.learned.length}</span>
          </div>
          <div onDragOver={(e) => e.preventDefault()} onDrop={drop(null)} style={{ display: 'flex', gap: 6, flexWrap: 'wrap', minHeight: 44, padding: 4, borderRadius: 9, background: '#16130f' }}>
            {v.combat.learned.map((id) => (
              <span key={id}>{tile(id)}</span>
            ))}
          </div>
        </>
      )}
      {/* Details of the skill under the pointer: inside the tab, so the dialog's scroll never clips it. */}
      <div style={{ ...chip, marginTop: 10, padding: '7px 10px', minHeight: 168, fontSize: 11.5 }}>
        {tip && tipSk && prog ? (
          <>
            <div style={{ color: '#ffd166', fontSize: 13 }}>
              {tipSk.icon} {tipSk.name} <span style={{ fontFamily: mono, fontSize: 11 }}>Cấp {skillLevelOf(v, tip.id)}/{SKILL_MAX}</span>
            </div>
            <div style={{ color: '#9a917f', fontSize: 10.5, margin: '1px 0 4px' }}>
              {prog.to === null ? 'Đã tối đa' : `${prog.xp - prog.from}/${prog.to - prog.from} lần dùng để lên cấp`}
            </div>
            {skillRows(tipSk, skillLevelOf(v, tip.id), atk).map((r) => (
              <div key={r.label} style={{ display: 'grid', gridTemplateColumns: '104px 1fr', lineHeight: 1.45 }}>
                <span style={{ color: '#8a8272' }}>{r.label}</span>
                <span>{r.text}</span>
              </div>
            ))}
          </>
        ) : (
          <span style={{ color: '#6b6458' }}>Rê chuột vào một kỹ năng để xem sát thương, khống chế, hồi máu, thể lực, tầm và phạm vi.</span>
        )}
      </div>
    </>
  );
}
