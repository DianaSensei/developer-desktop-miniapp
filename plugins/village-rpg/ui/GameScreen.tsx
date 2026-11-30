import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import type { SaveData, Vec2 } from './data/model';
import type { SaveRepository } from './data/repository';
import { useSaveSync, type SyncStatus } from './data/useSaveSync';
import { GameCanvas, type GameFx } from './game/GameCanvas';
import type { Npc, World } from './game/world';
import { panel } from './ItemTooltip';
import { useEnter, type EnterKind } from './useEnter';
import { STAR_COLOR } from './farm/FarmHud';
import { FarmLayer } from './farm/FarmLayer';
import { DialogShell, focusFirst, isFormField, useInputModeTracking } from './farm/DialogShell';
import { useTrading } from './farm/useTrading';
import { goodsLabel } from './farm/SocialHud';
import { SmallButton } from './farm/FarmHud';
import { needName } from './farm/SocialHud';
import { useVillage } from './farm/useVillage';
import { CONTENT } from './sim/content';
import { canPlantNow, FERTILIZE, itemName, plotAt, rentOf, suggestAction, tileAt, type Action, type VillageEvent } from './sim/village';

const MOVE_KEYS = new Set(['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright']);

const STATUS_TEXT: Record<SyncStatus, [string, string]> = {
  saved: ['Đã lưu', '#7bd88f'],
  dirty: ['Chưa lưu', '#e9c46a'],
  saving: ['Đang lưu…', '#e9c46a'],
  error: ['Lưu lỗi, đang thử lại', '#ff8a7a'],
  conflict: ['Xung đột bản lưu', '#ff8a7a'],
  'signed-out': ['Đã đăng xuất', '#ff8a7a'],
};

const GIFT_TEXT = { loved: ['Rất thích món này!', '#ff6b8a'], liked: ['Thích món này', '#ffb3c4'], other: ['Cảm ơn nhé', '#d6d3cb'] } as const;

interface Props {
  world: World;
  repo: SaveRepository;
  initial: SaveData;
  onExit(): void;
}

export function GameScreen({ world, repo, initial, onExit }: Props) {
  const sync = useSaveSync(repo, initial);
  const { save, update } = sync;
  const keysRef = useRef(new Set<string>());
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => rootRef.current?.focus(), []);
  const [toast, setToast] = useState<string | null>(null);
  const [showStats, setShowStats] = useState(false);
  const fxRef = useRef<GameFx | null>(null);
  const [selectedSeed, setSelectedSeed] = useState<string | null>('turnip');
  const [shopOpen, setShopOpen] = useState(false);
  const [workshop, setWorkshop] = useState<string | null>(null);
  const [marketOpen, setMarketOpen] = useState(false);
  const [landPlot, setLandPlot] = useState<string | null>(null);
  const [npcTalk, setNpcTalk] = useState<{ id: string; line: string } | null>(null);
  const [boardOpen, setBoardOpen] = useState(false);
  const [beaconOpen, setBeaconOpen] = useState(false);
  const [journalOpen, setJournalOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [buyShop, setBuyShop] = useState<string | null>(null);
  const [tradeOpen, setTradeOpen] = useState(false);
  useInputModeTracking();
  const anyDialog = shopOpen || !!workshop || marketOpen || !!landPlot || !!npcTalk || boardOpen || beaconOpen || journalOpen || menuOpen || helpOpen || !!buyShop || tradeOpen;
  // When the last dialog closes (Esc, a button that closes it), hand the
  // keyboard back to the game instead of leaving focus on the page.
  useEffect(() => {
    if (anyDialog) return;
    const a = document.activeElement;
    if (!a || a === document.body || !rootRef.current?.contains(a)) rootRef.current?.focus({ preventScroll: true });
  }, [anyDialog]);
  /** At most one dialog at a time. */
  const closeDialogs = () => {
    setShopOpen(false);
    setWorkshop(null);
    setMarketOpen(false);
    setLandPlot(null);
    setNpcTalk(null);
    setBoardOpen(false);
    setBeaconOpen(false);
    setJournalOpen(false);
    setMenuOpen(false);
    setHelpOpen(false);
    setBuyShop(null);
    setTradeOpen(false);
  };
  const [hint, setHint] = useState<{ tile: Vec2; x: number; y: number } | null>(null);

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((t) => (t === msg ? null : t)), 3000);
  };

  // ── Village (farm, clock, weather, residents, beacon), see sim/ ─────────
  const onVillageEvents = useCallback((events: VillageEvent[], info: { awayMs?: number }) => {
    const C = CONTENT;
    const ready = events.filter((e) => e.type === 'cropReady').length;
    if (info.awayMs && info.awayMs > 60_000) {
      const mins = Math.round(info.awayMs / 60_000);
      const away = mins >= 60 ? `${Math.floor(mins / 60)} giờ ${mins % 60} phút` : `${mins} phút`;
      const paid = events.reduce((sum, e) => sum + (e.type === 'rentPaid' ? e.amount : 0), 0);
      const unpaid = events.some((e) => e.type === 'rentUnpaid');
      const rent = unpaid ? ' · thiếu tiền thuê: đất bị khoá, bán hàng ở chỗ Mira rồi trả nợ (phím L)' : paid ? ` · đã trả ${paid} vàng tiền thuê` : '';
      const lit = events.find((e) => e.type === 'beaconStage');
      const beacon = lit && lit.type === 'beaconStage' ? ` · dân làng đã thắp xong "${lit.name}"!` : '';
      flash(`Bạn vắng ${away}${ready ? ` · ${ready} ô đã chín` : ''}${rent}${beacon}`);
      return;
    }
    for (const e of events) {
      if (e.type === 'newDay') {
        const sky = e.weather.sky === 'rain' ? 'Trời mưa: ruộng đã được tưới' : e.weather.sky === 'cloudy' ? 'Trời nhiều mây' : 'Trời nắng';
        const season = C.rules.time.seasonNames[e.season];
        const first = (e.day - 1) % C.rules.time.daysPerSeason === 0;
        flash(`${first ? `Sang mùa ${season} · ` : ''}Ngày ${e.day} · ${sky} · bảng tin có việc mới`);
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
      } else if (e.type === 'talked') {
        if (e.stamina > 0) fxRef.current?.floatText(`+${Math.round(e.stamina)} thể lực`, '#7bd88f');
      } else if (e.type === 'gifted') {
        const [text, color] = GIFT_TEXT[e.reaction];
        fxRef.current?.floatText(text, color);
      } else if (e.type === 'delivered') {
        fxRef.current?.floatText(`+${e.gold} vàng`, '#ffd166');
        flash(`Đã giao cho ${C.residentById.get(e.npc)?.name}`);
      } else if (e.type === 'heartUp') {
        flash(`♥ ${C.residentById.get(e.npc)?.name} quý bạn hơn (${e.hearts} tim)`);
      } else if (e.type === 'contributed') {
        fxRef.current?.floatText(`Góp ${e.qty} ${needName(e.key)}`, '#ffcf7a');
      } else if (e.type === 'beaconStage') {
        fxRef.current?.floatText(`Ngọn đèn: ${e.name}!`, '#ffcf7a');
        flash(`Cả làng đã thắp xong "${e.name}"!${e.stage === 1 ? ' Đất phía đông đã mở.' : ''}`);
      } else if (e.type === 'page') {
        flash(`Bạn tìm thấy một trang nhật ký: "${C.pages.get(e.id)?.title}" (phím J)`);
      } else if (e.type === 'bought') {
        fxRef.current?.floatText(`+${e.qty} ${itemName(e.item, C)}`, '#e8d3a8');
        if (e.item.startsWith('tool:')) flash(`${itemName(e.item, C)}: ${C.shopRules.tools[e.item]?.text}`);
      } else if (e.type === 'bartered') {
        const b = C.barterById.get(e.offer);
        if (b) fxRef.current?.floatText(Object.entries(b.get).map(([k, n]) => `+${n} ${itemName(k, C)}`).join(' '), '#e8d3a8');
      } else if (e.type === 'tutorialStep') {
        const next = C.tutorial[e.step];
        if (next) flash(`✓ Tiếp theo: ${next.text}`);
        else {
          fxRef.current?.floatText(`+${C.tutorialReward.gold} vàng`, '#ffd166');
          flash('Bạn đã qua ngày đầu tiên ở Làng Rìa Sáng.');
        }
      }
    }
    if (ready && !info.awayMs) flash(ready === 1 ? 'Một ô ruộng vừa chín' : `${ready} ô ruộng vừa chín`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const village = useVillage(save, update, sync.generation, onVillageEvents, world);
  const trading = useTrading(repo, village, (goods) => {
    fxRef.current?.floatText('Hàng từ chợ đã về', '#e8d3a8');
    flash(`Nhận từ chợ người chơi: ${Object.entries(goods).map(([k, n]) => `${n} ${goodsLabel(k)}`).join(', ')}`);
  });

  /** Performs an action; a refusal is shown (once, even when clicked repeatedly). */
  const lastReason = useRef({ text: '', at: 0 });
  const perform = (action: Action) => {
    const r = village.perform(action);
    if (!r.ok) {
      const now = Date.now();
      if (r.reason !== lastReason.current.text || now - lastReason.current.at > 2000) flash(r.reason);
      lastReason.current = { text: r.reason, at: now };
    }
    return r;
  };

  const onFarmTile = useCallback(
    (t: Vec2) => {
      const cur = village.get();
      if (!cur) return;
      if (t.x === world.beacon.x && t.y === world.beacon.y) {
        closeDialogs();
        setBeaconOpen(true);
        return;
      }
      if (t.x === world.board.x && t.y === world.board.y) {
        closeDialogs();
        setBoardOpen(true);
        return;
      }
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
        flash(here?.crop ? 'Cây đang lớn, đã tưới hôm nay.' : selectedSeed === FERTILIZE && here?.fert ? 'Ô này đã bón phân. Chọn hạt để gieo (phím 1–9).' : 'Chọn hạt giống trước (phím Q).');
        return;
      }
      perform(action);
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
    perform({ kind: 'eat', key: foods[0].k });
  };

  const cycleSeed = () => {
    const options = seedOptions();
    if (!options.length) return;
    const i = selectedSeed ? options.indexOf(selectedSeed) : -1;
    setSelectedSeed(options.at((i + 1) % options.length)!);
  };

  const sell = (key: string, qty: number) => {
    const before = village.get()?.gold ?? 0;
    const r = perform({ kind: 'sell', key, qty });
    if (r.ok) fxRef.current?.floatText(`+${r.state.gold - before} vàng`, '#ffd166');
  };

  // Callbacks from a world instance that has since been replaced are ignored.
  const genRef = useRef(sync.generation);
  genRef.current = sync.generation;
  const gen = sync.generation;

  const onMoved = useCallback(
    (pos: Vec2) => {
      if (genRef.current !== gen) return;
      update((s) => (s.player.pos.x === pos.x && s.player.pos.y === pos.y ? s : { ...s, player: { ...s.player, pos } }));
    },
    [gen, update],
  );

  const onTalk = useCallback(
    (npc: Npc) => {
      if (genRef.current !== gen) return;
      const r = village.perform({ kind: 'talk', npc: npc.id });
      if (!r.ok) return flash(r.reason);
      const said = r.events.find((e) => e.type === 'talked');
      closeDialogs();
      setNpcTalk({ id: npc.id, line: said && said.type === 'talked' ? said.line : '' });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [gen, village],
  );

  /** Seeds that can be planted now, in seed-bar order (keys 1–9). */
  const seedOptions = () => {
    const v = village.get();
    if (!v) return [];
    const crops = CONTENT.crops.filter((c) => canPlantNow(v, c, CONTENT)).map((c) => c.id);
    return (v.items[CONTENT.shopRules.fertilizer.item] ?? 0) > 0 ? [...crops, FERTILIZE] : crops;
  };

  // Keys are captured on the game's own focusable root, so they never reach
  // the host app's shortcuts while you play, and stop the moment focus leaves.
  // Every action has a key: the mouse is optional.
  const onKeyDown = (e: KeyboardEvent) => {
    if (isFormField(e.target)) return; // typing in a field is not a game key
    const k = e.key.toLowerCase();
    const onButton = e.target instanceof HTMLButtonElement;
    if ((e.ctrlKey || e.metaKey) && k === 's') {
      sync.saveNow();
      flash('Đã lưu');
    } else if (e.ctrlKey || e.metaKey || e.altKey) {
      return;
    } else if (MOVE_KEYS.has(k)) {
      keysRef.current.add(k);
      setNpcTalk(null);
    } else if (k === 'e' || k === ' ' || k === 'enter') {
      // On a focused HUD button these press it; on the map they act on the target tile.
      if (onButton) {
        if (k !== 'e') return;
        (e.target as HTMLButtonElement).click();
      } else {
        keysRef.current.add(k);
        // A tap shorter than one frame still counts: the canvas consumes this marker.
        if (!e.repeat) keysRef.current.add('tap');
      }
    } else if (/^[1-9]$/.test(k)) {
      const id = seedOptions()[Number(k) - 1];
      if (id) setSelectedSeed(id);
    } else if (k === 'tab' && anyDialog && !onButton) {
      // Mouse-opened dialog: Tab hands it the keyboard.
      focusFirst(rootRef.current?.querySelector<HTMLElement>('[data-dialog]') ?? null);
    } else if (k === 'f3') {
      setShowStats((v) => !v);
    } else if (k === 'q') {
      cycleSeed();
    } else if (k === 'f') {
      eatBest();
    } else if (k === 'l') {
      closeDialogs();
      setLandPlot('home');
    } else if (k === 'j') {
      const open = journalOpen;
      closeDialogs();
      setJournalOpen(!open);
    } else if (k === 't') {
      const open = tradeOpen;
      closeDialogs();
      setTradeOpen(!open);
    } else if (k === 'h' || k === '?') {
      const open = helpOpen;
      closeDialogs();
      setHelpOpen(!open);
    } else if (k === 'escape') {
      // Esc closes what is open; with nothing open it brings up the menu.
      const open = anyDialog;
      closeDialogs();
      if (!open) setMenuOpen(true);
    } else {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
  };
  const onKeyUp = (e: KeyboardEvent) => keysRef.current.delete(e.key.toLowerCase());

  const [statusText, statusColor] = STATUS_TEXT[sync.status];
  const interactive = (t: Vec2) =>
    (t.x === world.beacon.x && t.y === world.beacon.y) ||
    (t.x === world.board.x && t.y === world.board.y) ||
    world.nodes.some((n) => n.x === t.x && n.y === t.y) ||
    world.stations.some((st) => st.x === t.x && st.y === t.y);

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
        keysRef={keysRef}
        fxRef={fxRef}
        showStats={showStats}
        onMoved={onMoved}
        onTalk={onTalk}
        farmRef={village.farmRef}
        onFarmTile={onFarmTile}
        isInteractive={interactive}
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

      {/* Mode + sync state, top-right */}
      <div style={{ ...panel, position: 'absolute', right: 12, top: 12, padding: '6px 10px', fontSize: 12, display: 'flex', gap: 10, alignItems: 'center' }}>
        <span
          style={{
            padding: '1px 6px',
            border: `1px solid ${repo.mode === 'online' ? '#6ea8ff' : '#9a917f'}`,
            color: repo.mode === 'online' ? '#6ea8ff' : '#d6d3cb',
          }}
        >
          {repo.mode === 'online' ? 'ONLINE' : 'OFFLINE'}
        </span>
        <span style={{ color: statusColor }} title={sync.error ?? repo.label}>
          ● {statusText}
        </span>
        <HudButton onClick={sync.saveNow} title="Ctrl+S">Lưu</HudButton>
        <HudButton onClick={() => (closeDialogs(), setMenuOpen(true))} title="Esc">Menu</HudButton>
      </div>

      {toast && (
        <Enter kind="rise" animKey={toast} base="translateX(-50%)" style={{ ...panel, position: 'absolute', left: '50%', bottom: 110, transform: 'translateX(-50%)', padding: '6px 12px', fontSize: 13, maxWidth: 'calc(100% - 32px)' }}>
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
          if (perform({ kind: 'buy', crop, qty }).ok) setSelectedSeed(crop);
        }}
        onCloseShop={() => setShopOpen(false)}
        marketOpen={marketOpen}
        onSell={sell}
        onCloseMarket={() => setMarketOpen(false)}
        landPlot={landPlot}
        onLand={(kind) => {
          if (perform({ kind, plot: landPlot! }).ok && kind === 'buyLand') fxRef.current?.floatText('Đất của bạn!', '#ffd166');
        }}
        onCloseLand={() => setLandPlot(null)}
        world={world}
        workshop={workshop}
        onQueue={(recipe) => perform({ kind: 'queue', station: workshop!, recipe })}
        onCollect={() => perform({ kind: 'collect', station: workshop! })}
        onCloseWorkshop={() => setWorkshop(null)}
        onEat={(key) => perform({ kind: 'eat', key })}
        social={{
          playerName: save.player.name,
          npc: npcTalk,
          onGift: (npc, key) => perform({ kind: 'gift', npc, key }),
          onDeliver: (npc) => perform({ kind: 'deliver', npc }),
          onCloseNpc: () => setNpcTalk(null),
          onOpenShop: () => {
            closeDialogs();
            setShopOpen(true);
          },
          onOpenMarket: () => {
            closeDialogs();
            setMarketOpen(true);
          },
          buyShop,
          onOpenBuy: (shop) => {
            closeDialogs();
            setBuyShop(shop);
          },
          onBuyItem: (item, qty) => perform({ kind: 'shopBuy', shop: buyShop!, item, qty }),
          onCloseBuy: () => setBuyShop(null),
          onBarter: (offer) => perform({ kind: 'barter', offer }),
          tradeOpen,
          trading,
          onOpenTrade: () => {
            closeDialogs();
            setTradeOpen(true);
          },
          onCloseTrade: () => setTradeOpen(false),
          boardOpen,
          onCloseBoard: () => setBoardOpen(false),
          beaconOpen,
          onContribute: (key, qty) => perform({ kind: 'contribute', key, qty }),
          onCloseBeacon: () => setBeaconOpen(false),
          journalOpen,
          onCloseJournal: () => setJournalOpen(false),
        }}
      />

      {menuOpen && (
        <DialogShell center width={300} onClose={() => setMenuOpen(false)} label="Menu">
          <div style={{ color: '#ffd166', fontSize: 15, marginBottom: 10 }}>Tạm dừng</div>
          <div style={{ display: 'grid', gap: 6 }}>
            <SmallButton primary onClick={() => setMenuOpen(false)}>
              Tiếp tục (Esc)
            </SmallButton>
            <SmallButton
              onClick={() => {
                sync.saveNow();
                flash('Đã lưu');
              }}
            >
              Lưu ngay (Ctrl+S)
            </SmallButton>
            <SmallButton onClick={() => (setMenuOpen(false), setHelpOpen(true))}>Phím tắt (H)</SmallButton>
            <SmallButton onClick={() => (setMenuOpen(false), setJournalOpen(true))}>Nhật ký (J)</SmallButton>
            <SmallButton onClick={() => (setMenuOpen(false), setTradeOpen(true))}>Chợ người chơi (T)</SmallButton>
            <SmallButton onClick={() => (setMenuOpen(false), setShowStats((v) => !v))}>Hiện/ẩn FPS (F3)</SmallButton>
            <SmallButton onClick={onExit}>Lưu và thoát</SmallButton>
          </div>
          <div style={{ fontSize: 11, color: '#9a917f', marginTop: 10 }}>{repo.label} · {statusText}</div>
        </DialogShell>
      )}
      {helpOpen && <HelpDialog onClose={() => setHelpOpen(false)} />}

      {sync.conflict && <ConflictDialog local={save} remote={sync.conflict} onChoose={sync.resolveConflict} />}

      {sync.status === 'signed-out' && (
        <Modal>
          <div style={{ fontSize: 15, color: '#ffd166', marginBottom: 8 }}>Phiên đăng nhập đã hết hạn</div>
          <div style={{ fontSize: 13, marginBottom: 12 }}>Đăng nhập lại để tiếp tục lưu. Tiến độ từ lần lưu cuối vẫn giữ cho tới khi bạn rời màn hình này.</div>
          <HudButton onClick={onExit}>Về màn hình đăng nhập</HudButton>
        </Modal>
      )}
    </div>
  );
}

function HudButton({ children, onClick, title }: { children: string; onClick(): void; title?: string }) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      style={{ background: '#2a2622', border: '1px solid #4a4237', color: '#e8e2d4', padding: '2px 8px', fontSize: 12, cursor: 'pointer', fontFamily: 'inherit' }}
    >
      {children}
    </button>
  );
}

function Modal({ children, onClose = () => {} }: { children: ReactNode; onClose?(): void }) {
  return (
    <DialogShell center width={440} onClose={onClose}>
      {children}
    </DialogShell>
  );
}

const KEYS: [string, string][] = [
  ['W A S D / mũi tên', 'Đi lại (hoặc click chuột lên đất)'],
  ['E / Space / Enter', 'Làm việc với ô trước mặt: cuốc, gieo, tưới, thu hoạch, chặt cây, đập đá, mở bếp, bàn mộc, đèn, bảng tin; nói chuyện với người ở gần'],
  ['Giữ E khi đi', 'Làm liền cả hàng ruộng (như kéo chuột qua các ô)'],
  ['1–9 / Q', 'Chọn hạt giống / đổi hạt'],
  ['F', 'Ăn món hồi thể lực tốt nhất'],
  ['L', 'Đất nhà (thuê, mua, trả nợ)'],
  ['J', 'Nhật ký'],
  ['T', 'Chợ người chơi (online): rao bán, nhận tin rao của người khác'],
  ['H / ?', 'Bảng phím tắt này'],
  ['Esc', 'Đóng hộp thoại / mở menu'],
  ['Ctrl+S', 'Lưu ngay'],
  ['F3', 'FPS'],
  ['Trong hộp thoại', 'Mũi tên / WASD chọn nút · Enter / Space / E bấm · Tab vòng nút · Alt + mũi tên dời hộp thoại · Esc đóng'],
  ['Chuột', 'Click để đi và làm việc · kéo qua nhiều ô ruộng để làm lần lượt · kéo hộp thoại để dời chỗ'],
];

function HelpDialog({ onClose }: { onClose(): void }) {
  return (
    <DialogShell center width={560} onClose={onClose} label="Phím tắt">
      <div style={{ color: '#ffd166', fontSize: 15, marginBottom: 8 }}>Phím tắt</div>
      <div style={{ fontSize: 12, color: '#9a917f', marginBottom: 8 }}>Mọi thao tác đều làm được bằng bàn phím; chuột là tuỳ chọn.</div>
      <table style={{ borderCollapse: 'collapse', width: '100%' }}>
        <tbody>
          {KEYS.map(([k, d]) => (
            <tr key={k}>
              <td style={{ padding: '4px 10px 4px 0', fontSize: 12, color: '#ffd166', whiteSpace: 'nowrap', verticalAlign: 'top' }}>{k}</td>
              <td style={{ padding: '4px 0', fontSize: 12, lineHeight: 1.5 }}>{d}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div style={{ textAlign: 'right', marginTop: 10 }}>
        <SmallButton primary onClick={onClose}>
          Đóng
        </SmallButton>
      </div>
    </DialogShell>
  );
}

function ConflictDialog({ local, remote, onChoose }: { local: SaveData; remote: SaveData; onChoose(c: 'remote' | 'local'): void }) {
  const row = (label: string, s: SaveData): [string, string] => [label, `${s.village?.gold ?? 0} vàng · ${new Date(s.updatedAt).toLocaleString()}`];
  const rows = [row('Máy chủ', remote), row('Máy này', local)];
  const cell: CSSProperties = { padding: '4px 8px', fontSize: 13 };
  return (
    <Modal>
      <div style={{ fontSize: 15, color: '#ffd166', marginBottom: 8 }}>Tài khoản này vừa được lưu từ thiết bị khác</div>
      <div style={{ fontSize: 13, marginBottom: 10 }}>Chọn bản muốn giữ. Bản còn lại sẽ bị bỏ.</div>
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
        <HudButton onClick={() => onChoose('remote')}>Dùng bản máy chủ</HudButton>
        <HudButton onClick={() => onChoose('local')}>Giữ bản máy này</HudButton>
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
