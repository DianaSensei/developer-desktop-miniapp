import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { GAME_MONO } from './fonts';
import { HOTBAR_SIZE, xpForLevel, type Item, type SaveData, type Vec2 } from './data/model';
import type { SaveRepository } from './data/repository';
import { useSaveSync, type SyncStatus } from './data/useSaveSync';
import { GameCanvas, type GameFx } from './game/GameCanvas';
import { makeItem, RARITY_COLOR } from './game/items';
import type { LootSpot, Npc, World } from './game/world';
import { ItemTooltip, panel } from './ItemTooltip';
import { pulse, useEnter, type EnterKind } from './useEnter';
import { STAR_COLOR } from './farm/FarmHud';
import { FarmLayer } from './farm/FarmLayer';
import { useVillage } from './farm/useVillage';
import { CONTENT } from './sim/content';
import { canPlantNow, itemName, plotAt, rentOf, suggestAction, tileAt, type VillageEvent } from './sim/village';

const MOVE_KEYS = new Set(['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright']);

const STATUS_TEXT: Record<SyncStatus, [string, string]> = {
  saved: ['Saved', '#7bd88f'],
  dirty: ['Unsaved changes', '#e9c46a'],
  saving: ['Saving…', '#e9c46a'],
  error: ['Save failed, retrying', '#ff8a7a'],
  conflict: ['Save conflict', '#ff8a7a'],
  'signed-out': ['Signed out', '#ff8a7a'],
};

interface Props {
  world: World;
  repo: SaveRepository;
  initial: SaveData;
  onExit(): void;
}

/** Applies XP and handles level-ups (each level: +20 max HP, +10 max MP, full heal). */
function gainXp(s: SaveData, amount: number): SaveData {
  let { level, xp, maxHp, maxMp, hp, mp } = s.player;
  xp += amount;
  while (xp >= xpForLevel(level)) {
    xp -= xpForLevel(level);
    level += 1;
    maxHp += 20;
    maxMp += 10;
    hp = maxHp;
    mp = maxMp;
  }
  return { ...s, player: { ...s.player, level, xp, maxHp, maxMp, hp, mp } };
}

export function GameScreen({ world, repo, initial, onExit }: Props) {
  const sync = useSaveSync(repo, initial);
  const { save, update } = sync;
  const keysRef = useRef(new Set<string>());
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => rootRef.current?.focus(), []);
  const [dialog, setDialog] = useState<{ npc: Npc; line: string } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [hovered, setHovered] = useState<{ item: Item; x: number; y: number } | null>(null);
  const [showBag, setShowBag] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const fxRef = useRef<GameFx | null>(null);
  const [selectedSeed, setSelectedSeed] = useState<string | null>('turnip');
  const [shopOpen, setShopOpen] = useState(false);
  const [workshop, setWorkshop] = useState<string | null>(null);
  const [marketOpen, setMarketOpen] = useState(false);
  const [landPlot, setLandPlot] = useState<string | null>(null);
  /** At most one dialog at a time. */
  const closeDialogs = () => {
    setShopOpen(false);
    setWorkshop(null);
    setMarketOpen(false);
    setLandPlot(null);
  };
  const [hint, setHint] = useState<{ tile: Vec2; x: number; y: number } | null>(null);

  // ── Village (farm + clock + weather), see sim/village.ts ────────────────
  const onVillageEvents = useCallback((events: VillageEvent[], info: { awayMs?: number }) => {
    const C = CONTENT;
    const ready = events.filter((e) => e.type === 'cropReady').length;
    if (info.awayMs && info.awayMs > 60_000) {
      const mins = Math.round(info.awayMs / 60_000);
      const away = mins >= 60 ? `${Math.floor(mins / 60)} giờ ${mins % 60} phút` : `${mins} phút`;
      const paid = events.reduce((sum, e) => sum + (e.type === 'rentPaid' ? e.amount : 0), 0);
      const unpaid = events.some((e) => e.type === 'rentUnpaid');
      const rent = unpaid ? ' · thiếu tiền thuê: đất bị khoá, bán hàng ở chỗ Mira rồi trả nợ (phím L)' : paid ? ` · đã trả ${paid} vàng tiền thuê` : '';
      flash(`Bạn vắng ${away}${ready ? ` · ${ready} ô đã chín` : ''}${rent}`);
      return;
    }
    for (const e of events) {
      if (e.type === 'newDay') {
        const sky = e.weather.sky === 'rain' ? 'Trời mưa: ruộng đã được tưới' : e.weather.sky === 'cloudy' ? 'Trời nhiều mây' : 'Trời nắng';
        const season = C.rules.time.seasonNames[e.season];
        const first = (e.day - 1) % C.rules.time.daysPerSeason === 0;
        flash(`${first ? `Sang mùa ${season} · ` : ''}Ngày ${e.day} · ${sky}`);
        // Last day of the season: warn if the rent due tomorrow is not covered.
        const cur = village.get();
        if (cur && e.day % C.rules.time.daysPerSeason === 0) {
          const due = cur.plots.filter((p) => p.tenure === 'rent' && !p.locked).reduce((a, p) => a + rentOf(p, C), 0);
          if (due > cur.gold) flash(`Ngày cuối mùa: sáng mai cần ${due} vàng tiền thuê, bạn có ${cur.gold}.`);
        }
      } else if (e.type === 'harvest') {
        const def = C.cropById.get(e.crop)!;
        fxRef.current?.floatText(`+1 ${def.name} ${'★'.repeat(e.stars)}`, STAR_COLOR[e.stars - 1]);
      } else if (e.type === 'levelUp') {
        fxRef.current?.floatText(`${C.skills.names[e.skill]} Lv ${e.level}!`, '#ffd166');
      } else if (e.type === 'gathered') {
        fxRef.current?.floatText(`+${e.qty} ${itemName(e.item, C)}`, '#e8d3a8');
      } else if (e.type === 'ate') {
        fxRef.current?.floatText(`+${Math.round(e.stamina)} thể lực`, '#7bd88f');
      } else if (e.type === 'rentPaid') {
        flash(`Đã trả ${e.amount} vàng tiền thuê đất`);
      } else if (e.type === 'rentUnpaid') {
        flash(`Không đủ ${e.owed} vàng tiền thuê: đất bị khoá (vẫn thu hoạch được). Bán hàng ở chỗ Mira rồi trả nợ.`);
      } else if (e.type === 'jobDone') {
        flash(`${C.stations.get(e.station)?.name}: ${itemName(e.output, C)} xong`);
      }
    }
    if (ready && !info.awayMs) flash(ready === 1 ? 'Một ô ruộng vừa chín' : `${ready} ô ruộng vừa chín`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const village = useVillage(save, update, sync.generation, onVillageEvents, world);

  const lastReason = useRef({ text: '', at: 0 });
  const onFarmTile = useCallback(
    (t: Vec2) => {
      const cur = village.get();
      if (!cur) return;
      const node = world.nodes.find((n) => n.x === t.x && n.y === t.y);
      const station = world.stations.find((st) => st.x === t.x && st.y === t.y);
      if (station) {
        // Collect finished goods straight away; open the workshop either way.
        if (Object.keys(cur.stations[station.id]?.output ?? {}).length) village.perform({ kind: 'collect', station: station.id });
        closeDialogs();
        setWorkshop(station.id);
        return;
      }
      const plot = plotAt(cur, t.x, t.y);
      const here = tileAt(cur, t.x, t.y);
      const wouldHarvest = !!here?.crop && here.crop.growth >= 1;
      if (plot && (plot.tenure === 'none' || (plot.locked && !wouldHarvest))) {
        // Free or locked land: show what it takes to farm it.
        closeDialogs();
        setLandPlot(plot.id);
        return;
      }
      const action = node ? ({ kind: 'gather', node: node.id } as const) : suggestAction(cur, t.x, t.y, selectedSeed, CONTENT);
      if (!action) {
        const tile = tileAt(cur, t.x, t.y);
        flash(tile?.crop ? 'Cây đang lớn, đã tưới hôm nay.' : 'Chọn hạt giống trước (phím Q).');
        return;
      }
      const r = village.perform(action);
      if (!r.ok) {
        // Same refusal repeatedly (clicking fast) → say it once.
        const now = Date.now();
        if (r.reason !== lastReason.current.text || now - lastReason.current.at > 2000) flash(r.reason);
        lastReason.current = { text: r.reason, at: now };
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [village, selectedSeed],
  );

  /** Eat the food that best fills the missing stamina without wasting much. */
  const eatBest = () => {
    const cur = village.get();
    if (!cur) return;
    const missing = CONTENT.rules.stamina.max - cur.stamina;
    const foods = Object.keys(cur.items)
      .filter((k) => k.startsWith('food:') && cur.items[k] > 0)
      .map((k) => ({ k, s: CONTENT.goods.get(k)?.stamina ?? 0 }))
      .sort((a, b) => Math.abs(a.s - missing) - Math.abs(b.s - missing));
    if (!foods.length) return flash('Chưa có món ăn. Nấu ở bếp ngoài trời cạnh ruộng.');
    const r = village.perform({ kind: 'eat', key: foods[0].k });
    if (!r.ok) flash(r.reason);
  };

  const cycleSeed = () => {
    const v = village.get();
    if (!v) return;
    const options = CONTENT.crops.filter((c) => canPlantNow(v, c, CONTENT)).map((c) => c.id);
    if (!options.length) return;
    const i = selectedSeed ? options.indexOf(selectedSeed) : -1;
    setSelectedSeed(options.at((i + 1) % options.length)!);
  };

  const sell = (key: string, qty: number) => {
    const before = village.get()?.gold ?? 0;
    const r = village.perform({ kind: 'sell', key, qty });
    if (!r.ok) return flash(r.reason);
    fxRef.current?.floatText(`+${r.state.gold - before} vàng`, '#ffd166');
  };

  // Celebrate level-ups in the world, not only in the HUD number.
  const prevLevel = useRef(save.player.level);
  useEffect(() => {
    if (save.player.level > prevLevel.current) {
      fxRef.current?.floatText(`LEVEL ${save.player.level}!`, '#ffd166');
      pulse(rootRef.current?.querySelector('[data-hud="level"]'));
    }
    prevLevel.current = save.player.level;
  }, [save.player.level]);

  // Callbacks from a world instance that has since been replaced are ignored.
  const genRef = useRef(sync.generation);
  genRef.current = sync.generation;
  const gen = sync.generation;

  const lootTaken = useMemo(() => new Set(save.lootTaken), [save.lootTaken]);
  const byUid = useMemo(() => new Map(save.inventory.map((i) => [i.uid, i])), [save.inventory]);

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((t) => (t === msg ? null : t)), 2500);
  };

  const onMoved = useCallback(
    (pos: Vec2) => {
      if (genRef.current !== gen) return;
      update((s) => (s.player.pos.x === pos.x && s.player.pos.y === pos.y ? s : { ...s, player: { ...s.player, pos } }));
    },
    [gen, update],
  );

  const onLoot = useCallback(
    (spot: LootSpot) => {
      if (genRef.current !== gen) return;
      const item = makeItem(spot.defId);
      update((s) => {
        if (s.lootTaken.includes(spot.id)) return s;
        const hotbar = [...s.hotbar];
        if (item.slot === 'consumable') {
          const free = hotbar.indexOf(null);
          if (free !== -1) hotbar[free] = item.uid;
        }
        return gainXp({ ...s, inventory: [...s.inventory, item], hotbar, lootTaken: [...s.lootTaken, spot.id] }, 40);
      });
      flash(`Picked up ${item.name}`);
      // Wait for the gem to reach the player (pickup tween is 0.6 s).
      setTimeout(() => fxRef.current?.floatText('+40 XP', '#c9a2ff'), 450);
    },
    [gen, update],
  );

  const onTalk = useCallback(
    (npc: Npc) => {
      if (genRef.current !== gen) return;
      const line = npc.lines[Math.floor(Math.random() * npc.lines.length)];
      // Old Pell runs the seed stall: open it instead of a plain line.
      if (npc.id === 'farmer') {
        closeDialogs();
        setShopOpen(true);
      } else if (npc.id === 'merchant') {
        // Mira runs the market.
        closeDialogs();
        setMarketOpen(true);
      } else setDialog({ npc, line });
      if (npc.heals) {
        update((s) => ({ ...s, player: { ...s.player, hp: s.player.maxHp, mp: s.player.maxMp } }));
        fxRef.current?.floatText('Restored', '#7bd88f');
      }
    },
    [gen, update],
  );

  const activateSlot = (index: number) => {
    const uid = save.hotbar[index];
    const item = uid ? byUid.get(uid) : undefined;
    pulse(rootRef.current?.querySelector(`[data-slot="${index}"]`));
    if (!item) return;
    if (item.slot === 'consumable') {
      fxRef.current?.floatText(`+${item.heal ?? 0} HP`, '#7bd88f');
      update((s) => ({
        ...s,
        player: { ...s.player, hp: Math.min(s.player.maxHp, s.player.hp + (item.heal ?? 0)) },
        inventory: s.inventory.filter((i) => i.uid !== uid),
        hotbar: s.hotbar.map((h) => (h === uid ? null : h)),
      }));
      flash(`Used ${item.name}`);
    }
  };

  const assignToHotbar = (item: Item) => {
    update((s) => {
      if (s.hotbar.includes(item.uid)) return { ...s, hotbar: s.hotbar.map((h) => (h === item.uid ? null : h)) };
      const free = s.hotbar.indexOf(null);
      if (free === -1) return s;
      const hotbar = [...s.hotbar];
      hotbar[free] = item.uid;
      return { ...s, hotbar };
    });
  };

  // Keys are captured on the game's own focusable root, so they never reach
  // the host app's shortcuts while you play, and stop the moment focus leaves.
  const onKeyDown = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    if (MOVE_KEYS.has(k)) {
      keysRef.current.add(k);
      setDialog(null);
    } else if (/^[0-9]$/.test(k)) {
      activateSlot(k === '0' ? 9 : Number(k) - 1);
    } else if (k === 'f3') {
      setShowStats((v) => !v);
    } else if (k === 'i' || k === 'b') {
      setShowBag((v) => !v);
    } else if (k === 'q') {
      cycleSeed();
    } else if (k === 'f') {
      eatBest();
    } else if (k === 'l') {
      closeDialogs();
      setLandPlot('home');
    } else if (k === 'escape') {
      setDialog(null);
      setShowBag(false);
      closeDialogs();
    } else {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
  };
  const onKeyUp = (e: KeyboardEvent) => keysRef.current.delete(e.key.toLowerCase());

  const p = save.player;
  const [statusText, statusColor] = STATUS_TEXT[sync.status];

  return (
    <div
      ref={rootRef}
      tabIndex={0}
      onMouseDown={(e) => {
        // Clicking the map (not a form control) gives the game keyboard focus back.
        if (e.target instanceof HTMLCanvasElement) rootRef.current?.focus();
      }}
      onClick={(e) => {
        // After a click on a HUD button (sell, cook, rent…) hand focus back to the
        // game: the clicked button often disappears (item sold out, dialog closed)
        // and focus would fall to <body>, where Esc and the game keys stop working.
        const t = e.target as HTMLElement;
        if (t.closest('input, textarea, select')) return;
        setTimeout(() => {
          if (!document.activeElement || document.activeElement === document.body || !rootRef.current?.contains(document.activeElement)) {
            rootRef.current?.focus({ preventScroll: true });
          }
        }, 0);
      }}
      onKeyDown={onKeyDown}
      onKeyUp={onKeyUp}
      onBlur={() => keysRef.current.clear()}
      style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden', outline: 'none', userSelect: 'none' }}
    >
      <GameCanvas
        key={sync.generation}
        world={world}
        initialPos={save.player.pos}
        lootTaken={lootTaken}
        keysRef={keysRef}
        fxRef={fxRef}
        showStats={showStats}
        onMoved={onMoved}
        onLoot={onLoot}
        onTalk={onTalk}
        farmRef={village.farmRef}
        onFarmTile={onFarmTile}
        isInteractive={(t) => world.nodes.some((n) => n.x === t.x && n.y === t.y) || world.stations.some((st) => st.x === t.x && st.y === t.y)}
        onHoverTile={(tile, at) => setHint(tile && at ? { tile, ...at } : null)}
      />

      {/* Vignette + warm grade. A CSS layer is composited by the GPU, so it
          costs the canvas nothing per frame. */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          background:
            'radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 55%, rgba(8,6,20,0.55) 100%), linear-gradient(180deg, rgba(255,190,120,0.06), rgba(40,30,90,0.10))',
        }}
      />

      {/* Portrait + level, top-left */}
      <div style={{ ...panel, position: 'absolute', left: 12, top: 12, padding: '8px 12px', minWidth: 200 }}>
        <div data-hud="level" style={{ fontSize: 14, fontWeight: 700, color: '#ffd166', transformOrigin: 'left center' }}>
          {p.name} <span style={{ color: '#bfb6a3', fontWeight: 400 }}>· Lv {p.level}</span>
        </div>
        <Bar value={p.xp} max={xpForLevel(p.level)} color="#c9a227" height={5} />
        <div style={{ fontSize: 11, color: '#9a917f', marginTop: 4 }}>
          {p.xp}/{xpForLevel(p.level)} XP · {p.gold} gold
        </div>
      </div>

      {/* Mode + sync state, top-right */}
      <div style={{ ...panel, position: 'absolute', right: 12, top: 60, padding: '6px 10px', fontSize: 12, display: 'flex', gap: 10, alignItems: 'center' }}>
        <span
          style={{
            padding: '1px 6px',
            border: `1px solid ${repo.mode === 'online' ? '#6ea8ff' : '#9a917f'}`,
            color: repo.mode === 'online' ? '#6ea8ff' : '#d6d3cb',
          }}
        >
          {repo.mode === 'online' ? 'ONLINE' : 'OFFLINE'}
        </span>
        <span style={{ color: '#bfb6a3' }}>{repo.label}</span>
        <span style={{ color: statusColor }} title={sync.error ?? undefined}>
          ● {statusText}
        </span>
        <HudButton onClick={sync.saveNow}>Save</HudButton>
        <HudButton onClick={onExit}>Exit</HudButton>
      </div>

      {/* NPC dialog */}
      {dialog && (
        <Enter kind="drop" animKey={dialog} base="translateX(-50%)" style={{ ...panel, position: 'absolute', left: '50%', top: 70, transform: 'translateX(-50%)', padding: '10px 14px', maxWidth: 420 }}>
          <div style={{ color: '#ffd166', fontSize: 13, marginBottom: 4 }}>{dialog.npc.name}</div>
          <div style={{ fontSize: 14 }}>“{dialog.line}”</div>
          {dialog.npc.heals && <div style={{ fontSize: 12, color: '#7bd88f', marginTop: 6 }}>Health and mana restored.</div>}
        </Enter>
      )}

      {toast && (
        <Enter kind="rise" animKey={toast} base="translateX(-50%)" style={{ ...panel, position: 'absolute', left: '50%', bottom: 110, transform: 'translateX(-50%)', padding: '6px 12px', fontSize: 13 }}>
          {toast}
        </Enter>
      )}

      <FarmLayer
        api={village}
        selectedSeed={selectedSeed}
        onSelectSeed={setSelectedSeed}
        hint={hint}
        shopOpen={shopOpen}
        onBuy={(crop, qty) => {
          const r = village.perform({ kind: 'buy', crop, qty });
          if (!r.ok) flash(r.reason);
          else setSelectedSeed(crop);
        }}
        onCloseShop={() => setShopOpen(false)}
        marketOpen={marketOpen}
        onSell={sell}
        onCloseMarket={() => setMarketOpen(false)}
        landPlot={landPlot}
        onLand={(kind) => {
          const r = village.perform({ kind, plot: landPlot! });
          if (!r.ok) flash(r.reason);
          else if (kind === 'buyLand') fxRef.current?.floatText('Đất của bạn!', '#ffd166');
        }}
        onCloseLand={() => setLandPlot(null)}
        world={world}
        workshop={workshop}
        onQueue={(recipe) => {
          const r = village.perform({ kind: 'queue', station: workshop!, recipe });
          if (!r.ok) flash(r.reason);
        }}
        onCollect={() => {
          const r = village.perform({ kind: 'collect', station: workshop! });
          if (!r.ok) flash(r.reason);
        }}
        onCloseWorkshop={() => setWorkshop(null)}
        onEat={(key) => {
          const r = village.perform({ kind: 'eat', key });
          if (!r.ok) flash(r.reason);
        }}
      />

      {/* Bag */}
      {showBag && (
        <Enter kind="slide-left" style={{ ...panel, position: 'absolute', right: 12, top: 108, width: 300, padding: 10 }}>
          <div style={{ fontSize: 13, color: '#ffd166', marginBottom: 8 }}>Bag ({save.inventory.length}) — click to put on / take off hotbar</div>
          {save.inventory.length === 0 && <div style={{ fontSize: 12, color: '#9a917f' }}>Empty. Walk over glowing loot to pick it up.</div>}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 4 }}>
            {save.inventory.map((item) => (
              <Slot
                key={item.uid}
                item={item}
                active={save.hotbar.includes(item.uid)}
                onClick={() => assignToHotbar(item)}
                onHover={(e) => setHovered(e ? { item, ...e } : null)}
              />
            ))}
          </div>
        </Enter>
      )}

      {/* HP / MP + hotbar, bottom */}
      <div style={{ position: 'absolute', left: '50%', bottom: 12, transform: 'translateX(-50%)', width: 'min(640px, calc(100% - 24px))' }}>
        <div style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
          <LabeledBar value={p.hp} max={p.maxHp} color="#b3262b" />
          <LabeledBar value={p.mp} max={p.maxMp} color="#2d6fd6" />
        </div>
        <div style={{ ...panel, display: 'grid', gridTemplateColumns: `repeat(${HOTBAR_SIZE}, 1fr)`, gap: 4, padding: 6 }}>
          {save.hotbar.map((uid, i) => {
            const item = uid ? byUid.get(uid) : undefined;
            return (
              <Slot
                key={i}
                item={item}
                hotkey={i === 9 ? '0' : String(i + 1)}
                dataSlot={i}
                onClick={() => activateSlot(i)}
                onHover={(e) => setHovered(e && item ? { item, ...e } : null)}
              />
            );
          })}
        </div>
      </div>

      {hovered && (
        <FadeTooltip
          key={hovered.item.uid}
          item={hovered.item}
          style={{ position: 'fixed', left: Math.min(hovered.x + 16, window.innerWidth - 300), top: Math.max(8, hovered.y - 260), zIndex: 10 }}
        />
      )}

      {sync.conflict && <ConflictDialog local={save} remote={sync.conflict} onChoose={sync.resolveConflict} />}

      {sync.status === 'signed-out' && (
        <Modal>
          <div style={{ fontSize: 15, color: '#ffd166', marginBottom: 8 }}>Session expired</div>
          <div style={{ fontSize: 13, marginBottom: 12 }}>Sign in again to keep saving. Progress since the last save is kept until you leave this screen.</div>
          <HudButton onClick={onExit}>Back to sign in</HudButton>
        </Modal>
      )}

      <div style={{ position: 'absolute', left: 12, top: 96, width: 220, fontSize: 11, lineHeight: 1.5, color: 'rgba(255,255,255,0.6)', fontFamily: GAME_MONO, textShadow: '0 1px 2px #000', pointerEvents: 'none' }}>
        Click / WASD đi · click ruộng, cây, đá, bếp, bàn mộc để làm việc · Mira mua hàng · Q đổi hạt · F ăn · L đất · F3 FPS
      </div>
    </div>
  );
}

const BAR_EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)';
const pct = (value: number, max: number) => `${Math.max(0, Math.min(100, (value / max) * 100))}%`;

function Bar({ value, max, color, height = 8 }: { value: number; max: number; color: string; height?: number }) {
  return (
    <div style={{ background: '#2a2622', height, marginTop: 4, border: '1px solid #000' }}>
      <div style={{ width: pct(value, max), height: '100%', background: color, transition: `width 450ms ${BAR_EASE}` }} />
    </div>
  );
}

function LabeledBar({ value, max, color }: { value: number; max: number; color: string }) {
  return (
    <div style={{ flex: 1, position: 'relative', height: 20, background: '#1a1714', border: '2px solid #4a4237', overflow: 'hidden' }}>
      {/* Ghost bar: lingers, then drains after the real bar, so a loss reads as motion. */}
      <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: pct(value, max), background: 'rgba(255,240,200,0.35)', transition: `width 600ms ease-in 300ms` }} />
      <div style={{ position: 'relative', width: pct(value, max), height: '100%', background: `linear-gradient(180deg, ${color}, ${color}cc)`, transition: `width 350ms ${BAR_EASE}` }} />
      <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, color: '#fff', fontFamily: GAME_MONO, textShadow: '0 1px 2px #000' }}>
        {value}/{max}
      </div>
    </div>
  );
}

function Slot({
  item,
  hotkey,
  dataSlot,
  active,
  onClick,
  onHover,
}: {
  item?: Item;
  hotkey?: string;
  dataSlot?: number;
  active?: boolean;
  onClick(): void;
  onHover(pos: { x: number; y: number } | null): void;
}) {
  const color = item ? RARITY_COLOR[item.rarity] : '#3a342c';
  const glyph = !item ? '' : item.slot === 'consumable' ? '⚗' : item.slot === 'armor' ? '⛨' : '⚔';
  return (
    <button
      type="button"
      data-slot={dataSlot}
      onClick={onClick}
      onMouseMove={(e) => onHover({ x: e.clientX, y: e.clientY })}
      onMouseLeave={() => onHover(null)}
      style={{
        position: 'relative',
        aspectRatio: '1',
        background: item ? 'radial-gradient(circle, #2c2722 0%, #15130f 100%)' : '#15130f',
        border: `2px solid ${active ? '#ffd166' : color}`,
        color,
        fontSize: 22,
        cursor: item ? 'pointer' : 'default',
        padding: 0,
      }}
    >
      {glyph}
      {hotkey && <span style={{ position: 'absolute', right: 3, bottom: 1, fontSize: 11, color: '#e8e2d4', fontFamily: GAME_MONO }}>{hotkey}</span>}
    </button>
  );
}

function HudButton({ children, onClick }: { children: string; onClick(): void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{ background: '#2a2622', border: '1px solid #4a4237', color: '#e8e2d4', padding: '2px 8px', fontSize: 12, cursor: 'pointer', fontFamily: 'inherit' }}
    >
      {children}
    </button>
  );
}

function Modal({ children }: { children: ReactNode }) {
  return (
    <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 20 }}>
      <Enter kind="pop" style={{ ...panel, padding: 16, maxWidth: 440 }}>
        {children}
      </Enter>
    </div>
  );
}

function ConflictDialog({ local, remote, onChoose }: { local: SaveData; remote: SaveData; onChoose(c: 'remote' | 'local'): void }) {
  const row = (label: string, s: SaveData): [string, string] => [label, `Lv ${s.player.level} · ${s.inventory.length} items · ${new Date(s.updatedAt).toLocaleString()}`];
  const rows = [row('Server', remote), row('This device', local)];
  const cell: CSSProperties = { padding: '4px 8px', fontSize: 13 };
  return (
    <Modal>
      <div style={{ fontSize: 15, color: '#ffd166', marginBottom: 8 }}>This account was saved from another device</div>
      <div style={{ fontSize: 13, marginBottom: 10 }}>Choose which progress to keep. The other copy is discarded.</div>
      <table style={{ borderCollapse: 'collapse', marginBottom: 12 }}>
        <tbody>
          {rows.map(([l, v]) => (
            <tr key={l}>
              <td style={{ ...cell, color: '#bfb6a3' }}>{l}</td>
              <td style={cell}>{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div style={{ display: 'flex', gap: 8 }}>
        <HudButton onClick={() => onChoose('remote')}>Use server copy</HudButton>
        <HudButton onClick={() => onChoose('local')}>Keep this device's</HudButton>
      </div>
    </Modal>
  );
}

/** A div that plays an entrance animation on mount (and when `animKey` changes). */
function Enter({ kind, animKey, base = '', style, children }: { kind: EnterKind; animKey?: unknown; base?: string; style: CSSProperties; children: ReactNode }) {
  const ref = useEnter<HTMLDivElement>(kind, animKey, base);
  return (
    <div ref={ref} style={style}>
      {children}
    </div>
  );
}

function FadeTooltip(props: Parameters<typeof ItemTooltip>[0]) {
  const ref = useEnter<HTMLDivElement>('fade', undefined, '', 140);
  return (
    <div ref={ref} style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 10 }}>
      <ItemTooltip {...props} />
    </div>
  );
}
