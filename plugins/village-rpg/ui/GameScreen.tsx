import { RENDER_QUALITIES, type RenderQuality } from './game/quality';
import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import type { SaveData, Vec2 } from './data/model';
import type { SaveRepository } from './data/repository';
import { useSaveSync, type SyncStatus } from './data/useSaveSync';
import { GameCanvas, type GameFx, type MonsterHint } from './game/GameCanvas';
import { penAt, pondAt, type Npc, type World } from './game/world';
import { placement } from './game/building';
import { FILL_COST } from './sim/building';
import { chip, panel } from './ItemTooltip';
import { useEnter, type EnterKind } from './useEnter';
import { STAR_COLOR } from './farm/FarmHud';
import { FarmLayer } from './farm/FarmLayer';
import { DialogShell, focusFirst, isFormField, useInputModeTracking } from './farm/DialogShell';
import { useTrading } from './farm/useTrading';
import { useUpdates, type UpdateState } from './farm/useUpdates';
import type { PluginSdk } from '@/platform';
import manifest from '../manifest.plugin.json';
import { applyWaitScales, DEFAULT_TUNING, isTuned, parseTuning, TIME_SCALES, WAIT_SCALES, type Tuning } from './sim/tuning';
import { dayMs } from './sim/clock';
import { goodsLabel } from './farm/SocialHud';
import { SmallButton } from './farm/FarmHud';
import { needName } from './farm/SocialHud';
import { useVillage } from './farm/useVillage';
import { CONTENT } from './sim/content';
import { areaAt } from './sim/weather';
import { hazardById } from './sim/hazards';
import { canPlantNow, FERTILIZE, itemName, nodeAt, plotAt, rentOf, skillLevel, suggestAction, tileAt, type Action, type VillageEvent } from './sim/village';
import { biteTable } from './sim/fishing';
import { pendingScene, sceneFor } from './sim/dialogue';
import { puzzlesAt } from './sim/puzzle';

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
  sdk: PluginSdk;
}

export function GameScreen({ world, repo, initial, onExit, sdk }: Props) {
  const sync = useSaveSync(repo, initial);
  const { save, update } = sync;
  const keysRef = useRef(new Set<string>());
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => rootRef.current?.focus(), []);
  const [toast, setToast] = useState<string | null>(null);
  const [showStats, setShowStats] = useState(false);
  const [renderQuality, setRenderQuality] = useState<RenderQuality>(() => readPref<RenderQuality>('style', 'pixel'));
  useEffect(() => writePref('style', renderQuality), [renderQuality]);
  const [showTimers, setShowTimers] = useState(() => readPref('timers', true));
  const [showStatus, setShowStatus] = useState(() => readPref('status', false));
  const [showMap, setShowMap] = useState(() => readPref('minimap', true));
  useEffect(() => writePref('minimap', showMap), [showMap]);
  const [showGoals, setShowGoals] = useState(() => readPref('goals', true));
  useEffect(() => writePref('goals', showGoals), [showGoals]);
  const [bagOpen, setBagOpen] = useState(() => readPref('bag', false));
  useEffect(() => writePref('bag', bagOpen), [bagOpen]);
  const [testOpen, setTestOpen] = useState(false);
  const [updateOpen, setUpdateOpen] = useState(false);
  const [pondDialog, setPondDialog] = useState<{ pond: string; tile: Vec2 } | null>(null);
  const [machine, setMachine] = useState<string | null>(null);
  /** Pulling a building down always asks first. */
  const [confirmDemolish, setConfirmDemolish] = useState<{ title: string; text: string; button: string; run(): void } | null>(null);
  const askDemolish = (what: string, id: string | undefined, confirmed = false): void => {
    if (confirmed) {
      perform({ kind: 'demolish', what, id });
      return;
    }
    const pen = CONTENT.penById.get(what);
    const name = pen?.name ?? CONTENT.building.buildables[what]?.name ?? CONTENT.building.defaults?.[what]?.name ?? what;
    setConfirmDemolish({ title: `🧹 Dỡ ${name}?`, text: `Công trình sẽ biến mất và bạn lấy lại ${Math.round(CONTENT.building.refund * 100)}% vật liệu. ${pen ? 'Các con vật trong chuồng được bán lại. ' : ''}Không hoàn tác được.`, button: 'Dỡ', run: () => perform({ kind: 'demolish', what, id }) });
  };
  const [sheetOpen, setSheetOpen] = useState(false);
  const [codexOpen, setCodexOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [buildOpen, setBuildOpen] = useState(false);
  /** Building: the pen / buildable being placed. */
  const [placing, setPlacing] = useState<string | null>(null);
  const [placeRot, setPlaceRot] = useState(false);
  placement.rot = placeRot && !!placing;
  useEffect(() => setPlaceRot(false), [placing]);
  const [penDialog, setPenDialog] = useState<string | null>(null);
  const [tuning, setTuning] = useState<Tuning>(() => parseTuning(readPref('tuning', DEFAULT_TUNING)));
  // First visit: one hint at where the instructions are, then never again.
  useEffect(() => {
    if (readPref('helpTipShown', false)) return;
    const id = setTimeout(() => {
      flash('Mới chơi? Nhấn H để xem phím tắt và cách chơi. Gợi ý [E] hiện ngay trên ô bạn chọn.');
      writePref('helpTipShown', true);
    }, 1500);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => writePref('timers', showTimers), [showTimers]);
  useEffect(() => writePref('status', showStatus), [showStatus]);
  useEffect(() => {
    writePref('tuning', tuning);
    applyWaitScales(CONTENT, tuning);
  }, [tuning]);
  const fxRef = useRef<GameFx | null>(null);
  const areaRef = useRef('village');
  const [selectedSeed, setSelectedSeed] = useState<string | null>('turnip');
  const [shopOpen, setShopOpen] = useState(false);
  const [workshop, setWorkshop] = useState<string | null>(null);
  const [marketOpen, setMarketOpen] = useState(false);
  const [landPlot, setLandPlot] = useState<string | null>(null);
  const [npcTalk, setNpcTalk] = useState<{ id: string; line: string } | null>(null);
  const [boardOpen, setBoardOpen] = useState(false);
  const [beaconOpen, setBeaconOpen] = useState(false);
  const [journalOpen, setJournalOpen] = useState(false);
  const [scene, setScene] = useState<string | null>(null);
  const [bookOpen, setBookOpen] = useState(false);
  const [factionOpen, setFactionOpen] = useState(false);
  const [puzzle, setPuzzle] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [buyShop, setBuyShop] = useState<string | null>(null);
  const [tradeOpen, setTradeOpen] = useState(false);
  useInputModeTracking();
  const anyDialog = shopOpen || !!workshop || marketOpen || !!landPlot || !!npcTalk || boardOpen || beaconOpen || journalOpen || menuOpen || helpOpen || !!buyShop || tradeOpen || testOpen || updateOpen || !!pondDialog || !!machine || !!confirmDemolish || sheetOpen || codexOpen || mapOpen || !!penDialog || !!scene || bookOpen || factionOpen || !!puzzle;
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
    setBookOpen(false);
    setFactionOpen(false);
    setPuzzle(null);
    setMenuOpen(false);
    setHelpOpen(false);
    setMapOpen(false);
    setBuyShop(null);
    setTradeOpen(false);
    setTestOpen(false);
    setUpdateOpen(false);
    setPondDialog(null);
    setMachine(null);
    setConfirmDemolish(null);
    setSheetOpen(false);
    setCodexOpen(false);
    setPenDialog(null);
  };
  const [hint, setHint] = useState<{ tile: Vec2; x: number; y: number; keyboard?: boolean; monster?: MonsterHint } | null>(null);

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
      const fished = events.filter((e) => e.type === 'caught' && e.auto).length;
      const lit = events.find((e) => e.type === 'beaconStage');
      const beacon = lit && lit.type === 'beaconStage' ? ` · ${lit.name} đã mở` : '';
      flash(`Bạn vắng ${away}${ready ? ` · ${ready} ô đã chín` : ''}${fished ? ` · lưới kéo được ${fished} cá` : ''}${rent}${beacon}`);
      return;
    }
    for (const e of events) {
      if (e.type === 'hazard') {
        const hz = hazardById(e.id);
        const parts = [e.lostCrops ? `mất ${e.lostCrops} cây` : '', e.savedCrops ? `giữ được ${e.savedCrops} cây nhờ chuẩn bị` : '', e.lostStructures ? `hỏng ${e.lostStructures} công trình (xây lại ở K)` : ''].filter(Boolean);
        flash(`${hz?.icon ?? '⚠'} ${hz?.name ?? 'Sự cố'}${parts.length ? ': ' + parts.join(' · ') : ''}`);
      }
      if (e.type === 'newDay') {
        const sky = e.weather.severe === 'storm' ? 'Giông bão: sét và gió giật, che bạt cho ruộng' : e.weather.severe === 'blizzard' ? 'Bão tuyết: mặc ấm, phủ rơm cho ruộng' : e.weather.sky === 'rain' ? (e.rainHere === false ? 'Mưa ở một số vùng khác, làng không mưa' : 'Trời mưa: ruộng đã được tưới') : e.weather.sky === 'cloudy' ? 'Trời nhiều mây' : 'Trời nắng';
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
      } else if (e.type === 'liraFed') {
        fxRef.current?.floatText(`Lira ${e.vein}/${C.lira.max}`, '#cfe8ff');
      } else if (e.type === 'factionJoined') {
        flash(`Bạn đã gia nhập ${C.factionById.get(e.faction)?.name}.`);
      } else if (e.type === 'factionLeft') {
        flash(`Bạn đã rời ${C.factionById.get(e.faction)?.name}${e.taken.length ? ` và mất ${e.taken.map((k) => itemName(k, C)).join(', ')}` : ''}.`);
      } else if (e.type === 'factionBought') {
        fxRef.current?.floatText(`Mua ${itemName(e.item, C)}`, '#ffcf7a');
      } else if (e.type === 'factionQuest') {
        flash(`Hoàn thành việc của ${C.factionById.get(e.faction)?.name}.`);
      } else if (e.type === 'beaconStage') {
        fxRef.current?.floatText(`${e.name}!`, '#ffcf7a');
        flash(`${e.name} đã mở.${e.stage === 1 ? ' Đất phía đông đã mở.' : ''}`);
      } else if (e.type === 'page') {
        flash(`Bạn tìm thấy một trang nhật ký: "${C.pages.get(e.id)?.title}" (phím J)`);
      } else if (e.type === 'penBuilt') {
        const def = C.penById.get(e.pen);
        fxRef.current?.floatText(`${def?.name} đã xây xong!`, '#ffd166');
        flash(`${def?.name} đã xây xong. Mua ${C.animals.animals[def?.animal ?? '']?.name.toLowerCase()} rồi cho ăn mỗi ngày.`);
      } else if (e.type === 'animalBought') {
        fxRef.current?.floatText(`Chào ${e.name}!`, '#e8d3a8');
      } else if (e.type === 'animalsFed') {
        fxRef.current?.floatText(`Đã cho ${e.count} con ăn`, '#9fe39a');
      } else if (e.type === 'animalPetted') {
        fxRef.current?.floatText(`♥ ${e.name}`, '#ff6b8a');
      } else if (e.type === 'collected') {
        fxRef.current?.floatText(`+${e.qty} ${itemName(e.item, C)}`, '#e8d3a8');
      } else if (e.type === 'basket') {
        const n = Object.values(e.goods).reduce((a, q) => a + q, 0);
        fxRef.current?.floatText(`+${n} cá từ giỏ`, '#9fd3f0');
      } else if (e.type === 'caught' && e.auto) {
        // The hung rod: counted in the basket and the status panel, no pop-up per fish.
      } else if (e.type === 'caught') {
        const name = itemName(e.item, C);
        fxRef.current?.floatText(`${e.perfect ? 'Hoàn hảo! ' : ''}+1 ${name}`, e.perfect ? '#ffd166' : '#9fd3f0');
        if (C.fishing.species.find((f) => f.item === e.item)?.rare) flash(`Bạn câu được ${name}, loài cá hiếm!`);
      } else if (e.type === 'bought') {
        fxRef.current?.floatText(`+${e.qty} ${itemName(e.item, C)}`, '#e8d3a8');
        if (e.item.startsWith('tool:')) flash(`${itemName(e.item, C)}: ${C.shopRules.tools[e.item]?.text}`);
      } else if (e.type === 'bartered') {
        const b = C.barterById.get(e.offer);
        if (b) fxRef.current?.floatText(Object.entries(b.get).map(([k, n]) => `+${n} ${itemName(k, C)}`).join(' '), '#e8d3a8');
      } else if (e.type === 'defeated') {
        const m = C.combat.monsters[e.monster];
        const got = Object.entries(e.drops).map(([k, n]) => `+${n} ${itemName(k, C)}`);
        fxRef.current?.floatText([`+${e.gold} vàng`, ...got].join(' '), '#ffd166');
        if (m?.boss) flash(`Bạn đã hạ ${m.name}!`);
      } else if (e.type === 'fainted') {
        fxRef.current?.teleport(world.spawn.x, world.spawn.y);
        flash(`Bạn ngất đi và được Kael cõng về làng.${e.goldLost ? ` Rơi mất ${e.goldLost} vàng.` : ''} Uống thuốc (R) trước khi máu cạn.`);
      } else if (e.type === 'healed') {
        fxRef.current?.floatText(`+${Math.round(e.hp)} máu`, '#ff8a8a');
      } else if (e.type === 'nodeGone') {
        flash(`${e.name} đã hết và biến mất. Sẽ mọc lại ở chỗ khác sau khoảng ${e.minutes} phút chơi.`);
      } else if (e.type === 'nodeBack') {
        fxRef.current?.floatText(`${e.name} mới mọc!`, '#9fe39a');
      } else if (e.type === 'chestOpened') {
        const got = Object.entries(e.items).map(([k, n]) => `+${n} ${itemName(k, C)}`);
        fxRef.current?.floatText([`+${e.gold} vàng`, ...got].join(' '), '#ffd166');
        flash(`${C.combat.chests.tiers[e.tier]?.name ?? 'Rương'}: ${e.gold} vàng${got.length ? ', ' + got.join(', ') : ''}`);
      } else if (e.type === 'autoFarmStopped') {
        flash('Máy trồng gặt đã tự tắt: hết hạt giống, cây đã gặt xong.');
      } else if (e.type === 'skillLevel') {
        fxRef.current?.floatText(`${C.combat.skills[e.skill]?.name ?? e.skill} cấp ${e.level}!`, '#ffd166');
      } else if (e.type === 'enhanced') {
        fxRef.current?.floatText(`${itemName(e.item, C)} +${e.level}!`, '#ffd166');
      } else if (e.type === 'dismantled') {
        const got = Object.entries(e.back).map(([k, n]) => `+${n} ${itemName(k, C)}`).join(' ');
        fxRef.current?.floatText(`Tách ${itemName(e.item, C)}: ${got}`, '#9fe0b0');
      } else if (e.type === 'equipped') {
        fxRef.current?.floatText(`Trang bị: ${itemName(e.item, C)}`, '#e8d3a8');
      } else if (e.type === 'storyStep') {
        const ch = C.chapters.find((c) => c.id === e.chapter);
        const i = ch ? ch.steps.findIndex((x) => x.id === e.step) : -1;
        const next = ch?.steps[i + 1];
        if (next) flash(`✓ Tiếp theo: ${next.text}`);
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
  const village = useVillage(save, update, sync.generation, onVillageEvents, world, tuning.timeScale);
  const updates = useUpdates(sdk, async () => {
    // The app restarts after an update: make sure the latest state is stored.
    const v = village.get();
    if (v) update((s) => (s.village === v ? s : { ...s, village: v }));
    await new Promise((r) => setTimeout(r, 0));
    await sync.flush();
  });
  // A new version: say so once per version, then it stays as a button in the top bar.
  const announced = useRef<string | null>(null);
  useEffect(() => {
    if (!updates.available || !updates.latest || announced.current === updates.latest) return;
    announced.current = updates.latest;
    const latest = updates.latest;
    // After the first-visit tip has had its turn (one toast at a time).
    const id = setTimeout(() => flash(`Có bản mới ${latest} (bạn đang chạy ${manifest.version}). Nhấn U để cập nhật ngay trong game.`), 5000);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [updates.available, updates.latest]);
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

  // A scene that starts by itself (waking up, the first night) takes the screen as soon as nothing else is open.
  useEffect(() => {
    const id = setInterval(() => {
      if (scene || anyDialog) return;
      const v = village.get();
      const p = v && pendingScene(v, CONTENT);
      if (p) {
        keysRef.current.clear();
        setScene(p.id);
      }
    }, 400);
    return () => clearInterval(id);
  });

  // ── Fishing: cast, wait for the bite, reel in within the window ─────────
  const fishing = useRef<{ pond: string; tile: Vec2; phase: 'wait' | 'bite'; biteAt: number; timer: number } | null>(null);
  const [fishPhase, setFishPhase] = useState<'wait' | 'bite' | null>(null);
  const stopFishing = (msg?: string) => {
    if (fishing.current) clearTimeout(fishing.current.timer);
    fishing.current = null;
    fxRef.current?.setBobber(null);
    setFishPhase(null);
    if (msg) flash(msg);
  };
  useEffect(() => () => stopFishing(), []); // eslint-disable-line react-hooks/exhaustive-deps
  const startFishing = (pond: string, tile: Vec2) => {
    const cur = village.get();
    const n = cur ? nodeAt(cur.nodes, pond, CONTENT) : undefined;
    if (!cur || !n) return;
    if (n.stock < 1) return flash('Ao đang vắng cá, chờ cá về lại (xem số phút trên ao).');
    if (cur.stamina < (CONTENT.nodeTypes.pond?.stamina ?? 0)) return flash('Hết thể lực. Ăn gì đó hoặc nghỉ một lát.');
    // Nothing bites at this hour or season for this angler: say so now, not after the wait.
    if (!biteTable(cur, CONTENT, skillLevel(cur.skills.fishing, CONTENT), 'manual', pond).length) return flash('Giờ này chưa có cá nào cắn câu ở ao này (xem bảng các loài cá).');
    const fr = CONTENT.fishing;
    const wait = (fr.biteSeconds[0] + Math.random() * (fr.biteSeconds[1] - fr.biteSeconds[0])) * 1000;
    const bite = () => {
      const f = fishing.current;
      if (!f) return;
      f.phase = 'bite';
      f.biteAt = performance.now();
      fxRef.current?.setBobber({ ...tile, bite: true });
      setFishPhase('bite');
      f.timer = window.setTimeout(() => stopFishing('Cá đã chạy mất. Kéo cần ngay khi thấy "!".'), fr.reelSeconds * 1000);
    };
    fishing.current = { pond, tile, phase: 'wait', biteAt: 0, timer: window.setTimeout(bite, wait) };
    fxRef.current?.setBobber({ ...tile, bite: false });
    setFishPhase('wait');
  };
  const reel = () => {
    const f = fishing.current;
    if (!f) return;
    if (f.phase !== 'bite') return stopFishing('Giật sớm quá, cá chưa cắn câu.');
    const perfect = performance.now() - f.biteAt <= CONTENT.fishing.perfectSeconds * 1000;
    stopFishing();
    perform({ kind: 'fish', pond: f.pond, perfect });
  };

  const onFarmTile = useCallback(
    (t: Vec2) => {
      const cur = village.get();
      if (!cur) return;
      const mach = cur.structures.find((st) => st.kind === 'harvester' && st.x === t.x && st.y === t.y);
      if (mach) {
        closeDialogs();
        setMachine(mach.id);
        return;
      }
      const penProp = penAt(world, t.x, t.y);
      if (penProp?.id) {
        closeDialogs();
        setPenDialog(penProp.id);
        return;
      }
      const pond = pondAt(world, t.x, t.y);
      if (pond) {
        // While a line is out, E / click reels in; otherwise the pond dialog (manual or hung rod).
        if (fishing.current) reel();
        else {
          closeDialogs();
          setPondDialog({ pond: pond.id, tile: t });
        }
        return;
      }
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
      // Walked away from the water: the line comes in.
      const f = fishing.current;
      if (f && Math.hypot(f.tile.x - pos.x, f.tile.y - pos.y) > 2) stopFishing('Bạn đã thu cần.');
      update((s) => (s.player.pos.x === pos.x && s.player.pos.y === pos.y ? s : { ...s, player: { ...s.player, pos } }));
      // The temperature depends on the area the hero stands in.
      const area = areaAt(world.regionAt, world.width, pos.x, pos.y);
      if (area !== areaRef.current) {
        areaRef.current = area;
        village.perform({ kind: 'setArea', area });
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [gen, update, village],
  );

  const onTalk = useCallback(
    (npc: Npc) => {
      if (genRef.current !== gen) return;
      const r = village.perform({ kind: 'talk', npc: npc.id });
      if (!r.ok) return flash(r.reason);
      const said = r.events.find((e) => e.type === 'talked');
      closeDialogs();
      const v = village.get();
      const sc = v && sceneFor(v, npc.id, CONTENT);
      if (sc) return setScene(sc.id);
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
    } else if ((e.shiftKey && (k === 'q' || k === 'e' || e.code === 'KeyQ' || e.code === 'KeyE')) || e.code === 'BracketLeft' || e.code === 'BracketRight') {
      // Turn the view a quarter turn: Shift+Q / Shift+E, or [ and ]. (Plain Q and E keep their jobs: next seed, and act.)
      // `code` is checked too: with a Vietnamese input method `key` can be 'Process' or 'Dead' while the physical key is still Q or E.
      fxRef.current?.rotateView(e.code === 'KeyQ' || e.code === 'BracketLeft' || k === 'q' ? -1 : 1);
    } else if (MOVE_KEYS.has(k) && e.shiftKey) {
      // Shift + direction: move the free cursor one tile (screen-aligned), like pointing with the mouse.
      const d: Record<string, [number, number]> = { w: [-1, -1], arrowup: [-1, -1], s: [1, 1], arrowdown: [1, 1], a: [-1, 1], arrowleft: [-1, 1], d: [1, -1], arrowright: [1, -1] };
      fxRef.current?.moveCursor(...d[k]);
    } else if (MOVE_KEYS.has(k)) {
      keysRef.current.add(k);
      setNpcTalk(null);
      if (fishing.current) stopFishing('Bạn đã thu cần.');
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
    } else if (/^[1-9]$/.test(k) && fxRef.current?.skillStatus().inWilds && (village.get()?.combat.learned.length ?? 0) > 0) {
      // In the wilds the number keys are combat skills; elsewhere they pick seeds.
      const id = village.get()?.combat.hotbar[Number(k) - 1];
      if (id) fxRef.current?.useSkill(id);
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
    } else if (k === 'r') {
      // While placing a non-square building, R turns it; otherwise R drinks the best potion.
      const b = placing ? CONTENT.building.buildables[placing] : undefined;
      if (b && b.w !== b.h) setPlaceRot((x) => !x);
      else perform({ kind: 'heal' });
    } else if (k === 'x') {
      // The roll: the canvas polls this marker (like the E tap) so it works while walking.
      if (!e.repeat) keysRef.current.add('x');
    } else if (k === 'l') {
      closeDialogs();
      setLandPlot('home');
    } else if (k === 'y') {
      const open = factionOpen;
      closeDialogs();
      setFactionOpen(!open);
    } else if (k === 'o') {
      const open = bookOpen;
      closeDialogs();
      setBookOpen(!open);
    } else if (k === 'j') {
      const open = journalOpen;
      closeDialogs();
      setJournalOpen(!open);
    } else if (k === 't') {
      const open = tradeOpen;
      closeDialogs();
      setTradeOpen(!open);
    } else if (k === 'u') {
      const open = updateOpen;
      closeDialogs();
      setUpdateOpen(!open);
      if (!open && !updates.checking) void updates.check();
    } else if (k === 'k') {
      const open = buildOpen;
      closeDialogs();
      setPlacing(null);
      setBuildOpen(!open);
    } else if (k === 'n') {
      const open = codexOpen;
      closeDialogs();
      setCodexOpen(!open);
    } else if (k === 'c') {
      const open = sheetOpen;
      closeDialogs();
      setSheetOpen(!open);
    } else if (k === 'b') {
      setBagOpen((x) => !x);
    } else if (k === 'v') {
      setShowTimers((x) => !x);
    } else if (k === 'i') {
      setShowStatus((x) => !x);
    } else if (k === 'g') {
      setShowGoals((x) => !x);
    } else if (k === 'm' && e.shiftKey) {
      setShowMap((x) => !x);
    } else if (k === 'm') {
      const open = mapOpen;
      closeDialogs();
      setMapOpen(!open);
    } else if (k === 'p') {
      const open = testOpen;
      closeDialogs();
      setTestOpen(!open);
    } else if (k === 'h' || k === '?') {
      const open = helpOpen;
      closeDialogs();
      setHelpOpen(!open);
    } else if (k === 'escape') {
      // Esc closes what is open (the free cursor first); with nothing open it brings up the menu.
      if (fxRef.current?.clearCursor()) {
        setHint(null);
        e.preventDefault();
        return;
      }
      if (placing) {
        setPlacing(null);
        e.preventDefault();
        return;
      }
      if (buildOpen) {
        setBuildOpen(false);
        e.preventDefault();
        return;
      }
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
    !!pondAt(world, t.x, t.y) ||
    !!penAt(world, t.x, t.y) ||
    world.nodes.some((n) => n.x === t.x && n.y === t.y) ||
    world.stations.some((st) => st.x === t.x && st.y === t.y);

  /** Save, menu and sync dot: sits under the minimap (or alone top right when the minimap is hidden). */
  const systemCluster = (
    <span style={{ display: 'flex', gap: 4, alignItems: 'center', fontSize: 11 }}>
      <span style={{ color: statusColor, marginRight: 3 }} title={`${repo.mode === 'online' ? 'ONLINE' : 'OFFLINE'} · ${sync.error ?? statusText}`}>
        ●
      </span>
      <HudButton onClick={() => fxRef.current?.rotateView(-1)} title="Xoay camera sang trái (Shift+Q hoặc [)">↺</HudButton>
      <HudButton onClick={() => fxRef.current?.rotateView(1)} title="Xoay camera sang phải (Shift+E hoặc ])">↻</HudButton>
      <HudButton onClick={() => fxRef.current?.zoomBy(1)} title="Phóng to (cuộn chuột lên)">＋</HudButton>
      <HudButton onClick={() => fxRef.current?.zoomBy(-1)} title="Thu nhỏ (cuộn chuột xuống)">－</HudButton>
      <HudButton onClick={sync.saveNow} title="Lưu (Ctrl+S)">💾</HudButton>
      {updates.available && updates.latest && (
        <HudButton onClick={() => (closeDialogs(), setUpdateOpen(true))} title={`Có bản mới ${updates.latest} (U)`}>
          <span style={{ color: '#7bd88f' }}>⬆</span>
        </HudButton>
      )}
      <HudButton onClick={() => (closeDialogs(), setMenuOpen(true))} title="Menu (Esc)">☰</HudButton>
    </span>
  );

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
        showTimers={showTimers}
        quality={renderQuality}
        onMoved={onMoved}
        onTalk={onTalk}
        farmRef={village.farmRef}
        onFarmTile={onFarmTile}
        isInteractive={interactive}
        onHoverTile={(tile, at, keyboard, monster) => setHint(tile && at ? { tile, ...at, keyboard, monster } : null)}
        onHurt={(monster, guard, mult) => perform({ kind: 'hurt', monster, guard, mult })}
        onSkill={(skill) => perform({ kind: 'useSkill', skill }).ok}
        onChest={(tier) => perform({ kind: 'openChest', tier })}
        onDodge={() => perform({ kind: 'dodge' }).ok}
        placing={placing}
        onPlace={(what, x, y) => {
          if (what === '__demolish') {
            // Quick demolish: whatever of yours stands on the tile (a structure, a starting building or a pen).
            const b = [...world.structures, ...world.props].find((p) => !p.hidden && x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h && (p.id?.startsWith('struct:') || CONTENT.building.defaults?.[p.kind] || p.kind === 'coop' || p.kind === 'barn'));
            if (!b) return flash('Không có công trình của bạn ở ô này.');
            if (b.id?.startsWith('struct:')) askDemolish(b.kind, b.id.slice(7));
            else if (b.kind === 'coop' || b.kind === 'barn') askDemolish(b.id!, undefined);
            else askDemolish(b.kind, `prop:${b.kind}@${b.x},${b.y}`);
            return;
          }
          const r = perform({ kind: 'build', what, x, y, rot: placement.rot });
          if (r.ok && CONTENT.penById.has(what)) setPlacing(null);
        }}
        onPlaceNode={(node, x, y) => village.perform({ kind: 'placeNode', node, x, y })}
        onExplore={(cells) => village.perform({ kind: 'explore', cells })}
        onDefeat={(monster) => perform({ kind: 'defeat', monster })}
        onVisit={(place) => {
          perform({ kind: 'visit', place });
          // A puzzle that belongs to this place opens by itself; if one waits for the night, say so.
          const v = village.get();
          const here = v && puzzlesAt(v, CONTENT, place);
          if (here?.open.length) {
            closeDialogs();
            setPuzzle(here.open[0].id);
          } else if (here?.closed) flash(here.closed);
        }}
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

      {toast && (
        <Enter kind="rise" animKey={toast} base="translateX(-50%)" style={{ ...panel, position: 'absolute', left: '50%', bottom: 110, transform: 'translateX(-50%)', padding: '6px 12px', fontSize: 13, maxWidth: 'calc(100% - 32px)' }}>
          {toast}
        </Enter>
      )}

      {!showMap && <div data-hud="system" style={{ position: 'absolute', right: 12, top: 12, zIndex: 3 }}>{systemCluster}</div>}

      <FarmLayer
        machine={machine}
        onMachine={(a) => void perform(a)}
        onCloseMachine={() => setMachine(null)}
        topRight={systemCluster}
        api={village}
        selectedSeed={selectedSeed}
        onSelectSeed={setSelectedSeed}
        hint={hint}
        onEquip={(item) => perform({ kind: 'equip', item })}
        onUnequip={(slot) => perform({ kind: 'unequip', slot })}
        onStorySeen={() => perform({ kind: 'storySeen' })}
        onEnhance={(item) => perform({ kind: 'enhance', item })}
        onDismantle={(item) => perform({ kind: 'dismantle', item })}
        onLearnSkill={(skill) => perform({ kind: 'learnSkill', skill })}
        onSetHotbar={(slot, skill) => perform({ kind: 'setHotbar', slot, skill })}
        skillsRef={fxRef}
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
        onQueue={(recipe, qty) => perform({ kind: 'queue', station: workshop!, recipe, qty })}
        onCollect={() => perform({ kind: 'collect', station: workshop! })}
        onUpgradeStation={() => perform({ kind: 'upgradeStation', station: workshop! })}
        onUpgradeTool={(tool) => perform({ kind: 'upgradeTool', tool })}
        onCancelJob={(index) => perform({ kind: 'cancelJob', station: workshop!, index })}
        onCloseWorkshop={() => setWorkshop(null)}
        onEat={(key) => perform({ kind: 'eat', key })}
        showStatus={showStatus}
        onToggleStatus={() => setShowStatus((x) => !x)}
        showGoals={showGoals}
        showMap={showMap}
        onToggleGoals={() => setShowGoals((x) => !x)}
        sheetOpen={sheetOpen}
        buildOpen={buildOpen}
        placing={placing}
        onToggleBuild={() => {
          const open = buildOpen;
          closeDialogs();
          setPlacing(null);
          setBuildOpen(!open);
        }}
        onStartPlacing={(what) => setPlacing(what)}
        onDemolish={(what, id, confirmed) => askDemolish(what, id, confirmed)}
        mapOpen={mapOpen}
        onToggleFullMap={() => {
          const open = mapOpen;
          closeDialogs();
          setMapOpen(!open);
        }}
        codexOpen={codexOpen}
        onToggleCodex={() => {
          const open = codexOpen;
          closeDialogs();
          setCodexOpen(!open);
        }}
        onRotate={(d) => fxRef.current?.rotateView(d)}
        onToggleSheet={() => {
          const open = sheetOpen;
          closeDialogs();
          setSheetOpen(!open);
        }}
        bagOpen={bagOpen}
        onToggleBag={() => setBagOpen((x) => !x)}
        fishPhase={fishPhase}
        tuned={isTuned(tuning) ? (tuning.timeScale > 1 ? `x${tuning.timeScale}` : 'chờ ngắn') : undefined}
        social={{
          playerName: save.player.name,
          npc: npcTalk,
          onGift: (npc, key) => perform({ kind: 'gift', npc, key }),
          onTurnIn: (npc) => void perform({ kind: 'turnin', npc }),
          onChoose: (dialogue, node, choice) => perform({ kind: 'choose', dialogue, node, choice }).ok,
          onDeliver: (npc) => perform({ kind: 'deliver', npc }),
          onClaimTask: (id) => perform({ kind: 'claimTask', id }),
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
          pond: pondDialog?.pond ?? null,
          onPondManual: () => {
            const d = pondDialog;
            setPondDialog(null);
            if (d) startFishing(d.pond, d.tile);
          },
          onPondAuto: (kind) => {
            const r = perform(kind === 'autoFishStart' ? { kind, pond: pondDialog!.pond } : { kind });
            if (r.ok && kind === 'autoFishStart') flash('Đã giăng lưới. Cá tự vào giỏ trong lúc bạn chơi (tắt game thì lưới dừng).');
          },
          onFillPond: () => {
            const d = pondDialog;
            if (!d) return;
            setPondDialog(null);
            setConfirmDemolish({ title: '🪨 Lấp ao này?', text: `Tốn ${FILL_COST.gold} vàng và ${FILL_COST['res:stone']} đá. Ao biến thành đất cỏ, cá trong ao mất hết. Không hoàn tác được.`, button: 'Lấp ao', run: () => void perform({ kind: 'fillPond', pond: d.pond }) });
          },
          onClosePond: () => setPondDialog(null),
          pen: penDialog,
          onPenAction: (a) => perform(a),
          onClosePen: () => setPenDialog(null),
          boardOpen,
          onCloseBoard: () => setBoardOpen(false),
          beaconOpen,
          onCloseBeacon: () => setBeaconOpen(false),
          journalOpen,
          onCloseJournal: () => setJournalOpen(false),
          scene,
          onCloseScene: () => setScene(null),
          bookOpen,
          onCloseBook: () => setBookOpen(false),
          factionOpen,
          onToggleFaction: () => {
            const open = factionOpen;
            closeDialogs();
            setFactionOpen(!open);
          },
          onFaction: {
            join: (id: string) => void perform({ kind: 'faction', op: 'join', id }),
            leave: () => void perform({ kind: 'faction', op: 'leave' }),
            buy: (item: string) => void perform({ kind: 'factionBuy', item }),
            claim: (quest: string) => void perform({ kind: 'factionClaim', quest }),
            learn: (skill: string) => void perform({ kind: 'learnSkill', skill }),
          },
          onFeedLira: (item: string) => void perform({ kind: 'feedLira', item }),
          onToggleBook: () => {
            const open = bookOpen;
            closeDialogs();
            setBookOpen(!open);
          },
          puzzle,
          onOpenPuzzle: (id: string) => {
            closeDialogs();
            setPuzzle(id);
          },
          onTryPuzzle: (id: string, answer: number[]) => {
            const r = perform({ kind: 'solve', puzzle: id, answer });
            return r.ok && r.events.some((e) => e.type === 'solved');
          },
          onClosePuzzle: () => setPuzzle(null),
        }}
      />

      {confirmDemolish && (
        <DialogShell center width={320} onClose={() => setConfirmDemolish(null)} label="Dỡ công trình">
          <div style={{ color: '#ff8a7a', fontSize: 15, marginBottom: 6 }}>{confirmDemolish.title}</div>
          <div style={{ fontSize: 12.5, color: '#bfb6a3', lineHeight: 1.5, marginBottom: 12 }}>{confirmDemolish.text}</div>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <SmallButton onClick={() => setConfirmDemolish(null)}>Thôi (Esc)</SmallButton>
            <SmallButton
              primary
              onClick={() => {
                const c = confirmDemolish;
                setConfirmDemolish(null);
                c.run();
              }}
            >
              {confirmDemolish.button}
            </SmallButton>
          </div>
        </DialogShell>
      )}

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
            <SmallButton onClick={() => (setMenuOpen(false), setTestOpen(true))}>Thử nghiệm: tăng tốc thời gian (P)</SmallButton>
            <SmallButton onClick={() => (setMenuOpen(false), setUpdateOpen(true), void updates.check())}>
              {updates.available ? `Cập nhật lên ${updates.latest} (U)` : 'Kiểm tra cập nhật (U)'}
            </SmallButton>
            <SmallButton
              onClick={() => {
                const i = RENDER_QUALITIES.findIndex((q) => q.id === renderQuality);
                setRenderQuality(RENDER_QUALITIES[(i + 1) % RENDER_QUALITIES.length].id);
              }}
            >
              Đồ hoạ: {RENDER_QUALITIES.find((q) => q.id === renderQuality)?.name} ↻
            </SmallButton>
            <SmallButton onClick={() => (setMenuOpen(false), setShowStats((v) => !v))}>Hiện/ẩn FPS (F3)</SmallButton>
            <SmallButton onClick={onExit}>Lưu và thoát</SmallButton>
          </div>
          <div style={{ fontSize: 11, color: '#9a917f', marginTop: 10 }}>
            Village RPG {manifest.version} · {repo.label} · {statusText}
          </div>
        </DialogShell>
      )}
      {helpOpen && <HelpDialog onClose={() => setHelpOpen(false)} />}
      {updateOpen && <UpdateDialog updates={updates} onClose={() => setUpdateOpen(false)} />}
      {testOpen && (
        <TestDialog
          tuning={tuning}
          onChange={setTuning}
          onSkip={(hours) => village.skip((dayMs(CONTENT.rules) / 24) * hours)}
          onClose={() => setTestOpen(false)}
        />
      )}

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

function HudButton({ children, onClick, title }: { children: ReactNode; onClick(): void; title?: string }) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      style={{ ...chip, width: 28, height: 28, padding: 0, fontSize: 14, cursor: 'pointer', fontFamily: 'inherit' }}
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
  ['W A S D / mũi tên', 'Đi lại (hoặc click chuột lên đất). Hướng theo màn hình: W lên, S xuống, A trái, D phải; bấm hai phím để đi chéo.'],
  ['E / Space / Enter', 'Làm việc với ô đang chọn (khung vàng, có gợi ý [E] ngay trên ô): cuốc, gieo, tưới, thu hoạch, chặt cây, đập đá, mở bếp, bàn mộc, đèn, bảng tin; nói chuyện với người ở gần.'],
  ['Ô nào được chọn?', '1) người ở sát bạn; 2) ô ngay trước mặt theo hướng vừa đi, nếu ở đó có việc để làm; 3) ô ruộng bạn đang đứng. Khung trắng mờ là ô trước mặt; đường chấm vàng nối bạn với ô sẽ được làm.'],
  ['Cuộn chuột', 'Phóng to / thu nhỏ camera (cảnh 3D); cũng có nút ＋ －. Mức zoom được nhớ.'],
  ['Shift + Q · Shift + E · [ · ]', 'Xoay camera 90° sang trái / phải (cảnh 3D); cũng có hai nút ↺ ↻ trên thanh bên trái. Q và E thường vẫn là đổi hạt giống và hành động.'],
  ['Shift + hướng', 'Con trỏ tự do (khung xanh): chọn ô bất kỳ như dùng chuột; E để đi tới và làm. Esc hoặc đi bình thường để bỏ con trỏ.'],
  ['Giữ E khi đi', 'Làm liền cả hàng ruộng (như kéo chuột qua các ô).'],
  ['Câu cá (E ở ao)', 'Mở Ao cá: Câu tay (E lần nữa), chờ phao hiện “!” rồi nhấn E kịp lúc; kéo ngay lúc cá cắn là hoàn hảo, dễ ra cá hiếm. Hoặc Giăng lưới: lưới kéo 1–3 con mỗi lượt, cá tự vào giỏ trong lúc bạn chơi. Mỗi khu vực có ao và loài cá riêng. Cấp Câu cá mở thêm loài và tăng tỉ lệ cá hiếm.'],
  ['1–9 / Q', 'Chọn hạt giống (hoặc phân bón) / đổi lần lượt. Ở vùng hoang (sau cầu đá), khi đã học kỹ năng: 1–8 là kỹ năng chiến đấu.'],
  ['E (gần quái)', 'Đánh quái: giữ E để chém liên tục, 3 nhát liền nhau thành Liên hoàn (nhát cuối mạnh hơn, đẩy lùi). Bấm E khi quái ở xa trong ~4,5 ô: lao tới đánh. Quái loé đỏ + vòng đỏ dưới chân là sắp ra đòn: bước ra ngoài vòng hoặc lăn.'],
  ['X', 'Lăn né: lướt ~3 ô theo hướng đang đi, không bị trúng đòn ~0,35s. Lăn đúng lúc quái ra đòn → né hoàn hảo, +30% công trong 2,5s. Tốn 3 thể lực, hồi 1,1s.'],
  ['Kỹ năng (1–8)', 'Ở vùng hoang: phím số hoặc click vào ô kỹ năng. Rê chuột lên ô để xem sát thương ước tính, hồi chiêu, thể lực. Ô viền trắng sáng = vừa hồi xong. Hiệu ứng đang có hiện thành thanh trên hàng ô.'],
  ['R', 'Uống thuốc / dùng món hồi máu tốt nhất.'],
  ['G', 'Hiện/ẩn bảng mục tiêu (nhiệm vụ chương).'],
  ['B', 'Mở/đóng túi đồ (hoặc nút 🎒 trên thanh bên trái).'],
  ['Chuồng (E ở chuồng)', 'Chuồng gà, chuồng bò cạnh ao: xây bằng hàng rào, ván, (đá), vàng. Mua thú, cho ăn lúa mì mỗi ngày; sáng hôm sau có trứng/sữa. Vuốt ve mỗi ngày để thân hơn, dễ được thêm sản phẩm.'],
  ['K', 'Xây dựng (bảng bên phải, như túi đồ): bấm một món rồi bấm đất, hoặc kéo thẳng ra bản đồ; giữ chuột kéo để đặt liền nhiều ô; R xoay công trình không vuông; 🧹 Dỡ nhanh rồi bấm công trình (có hỏi xác nhận, trả lại 50%).'],
  ['Máy trồng gặt', 'Xây trong mảnh đất bạn thuê hoặc mua (K → Nông trại). Bấm vào máy: chọn hạt, nạp hạt giống và phân bón, rồi bật. Máy tự cuốc, gieo, chờ, gặt; hết hạt thì gặt nốt và tự tắt.'],
  ['Ao & hồ', 'K → Nông trại: Ao đào, Hồ đào (xây cạnh nhau thành một mặt nước lớn), câu cá và giăng lưới như ao thường. Lấp ao: dỡ ao đào, hoặc bấm ao có sẵn → Lấp ao (80 vàng + 8 đá).'],
  ['Thời tiết', 'Có giông bão (xuân đến thu) và bão tuyết (đông): hại cây và công trình gỗ. Cột thu lôi che công trình, bạt và rơm phủ ruộng, đồ chống lạnh cho bão tuyết. Bảng đồng hồ báo trước ngày mai.'],
  ['Rèn trang bị bậc cao', 'Lò rèn: thỏi thép tinh (thỏi sắt + lõi lửa) và trang bị bậc cao cần nguyên liệu từ boss cùng trang bị bậc thấp làm thành phần (bị dùng hết). Boss rơi nguyên liệu: mảnh băng, mão xương, lõi nhầy, vảy rồng tro.'],
  ['N', 'Sổ tay và Thành tựu: mọi vật phẩm, quái vật (mục mở ra khi bạn từng có món đó / từng hạ quái đó), cách dùng, nguồn gốc, tỉ lệ rơi; tab 🏆 liệt kê thành tựu và tiến độ.'],
  ['C', 'Nhân vật: cấp, thể lực, kỹ năng, dụng cụ (hoặc bấm vào avatar góc trái trên). Tab Chiến đấu: kéo kỹ năng vào ô phím, rê chuột xem sát thương/phạm vi; kỹ năng lên cấp 1–10 khi dùng.'],
  ['F', 'Ăn món hồi thể lực tốt nhất.'],
  ['L · J · T', 'Đất nhà · Nhật ký · Chợ người chơi (online).'],
  ['O', 'Sổ điều tra: các bí ẩn, manh mối đã tìm và gợi ý cho manh mối chưa thấy. Biên Niên Sử luôn hiện số mảnh đã gom.'],
  ['Y', 'Phe phái: gia nhập một trong bốn phe, mua đồ phe, học kỹ năng phe, nhận việc phe giao. Rời phe thì mất đồ phe và 48 giờ game sau mới vào phe khác được.'],
  ['Cảnh truyện', 'Cảnh toàn màn hình: phím 1–9 chọn câu trả lời, Space / Enter hiện hết chữ hoặc đi tiếp. Câu đố mở khi bạn tới đúng nơi (hoặc từ đèn giữa làng).'],
  ['V', 'Hiện/ẩn thời gian còn lại trên ô ruộng, xưởng, cây đá đang mọc lại.'],
  ['M', 'Bản đồ toàn cảnh: mọi vùng theo tên, địa danh, cổng chưa mở, rương, quái và boss đang có, vùng bạn đã khám phá (Esc đóng).'],
  ['Shift + M', 'Bật/tắt bản đồ nhỏ góc dưới phải: mũi tên chỉ hướng bạn nhìn, chấm quái đỏ, boss nhấp nháy (mũi tên ở rìa chỉ hướng), rương, cổng khóa, ◆ xanh là nơi nhiệm vụ cần đến. + / − để phóng to / thu nhỏ.'],
  ['I · G', 'Hiện/ẩn bảng Tình hình (dưới dòng mục tiêu) · dòng mục tiêu (góc trái trên). Hoặc nút 📊 🎯 ở thanh nút góc dưới phải.'],
  ['P', 'Thử nghiệm: tăng tốc thời gian, rút ngắn thời gian chờ, tua nhanh.'],
  ['U', 'Kiểm tra và cập nhật phiên bản game ngay khi đang chơi (game tự lưu trước).'],
  ['H / ?', 'Bảng này.'],
  ['Esc', 'Bỏ con trỏ / đóng hộp thoại / mở menu.'],
  ['Ctrl+S · F3', 'Lưu ngay · FPS.'],
  ['Trong hộp thoại', 'Mũi tên / WASD chọn nút · Enter / Space / E bấm · Tab vòng nút · Alt + mũi tên dời hộp thoại · Esc đóng.'],
  ['Chuột', 'Click để đi và làm việc · kéo qua nhiều ô ruộng để làm lần lượt · kéo hộp thoại để dời chỗ.'],
];

/** Per-device display preferences and test tuning (not part of the save). */
function readPref<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(`village-rpg:pref:${key}`);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}
function writePref(key: string, value: unknown): void {
  try {
    localStorage.setItem(`village-rpg:pref:${key}`, JSON.stringify(value));
  } catch {
    // Storage blocked: the preference lasts for this session only.
  }
}

/** In-game update: current vs newest version, save and open DevTool's update dialog. */
function UpdateDialog({ updates, onClose }: { updates: UpdateState; onClose(): void }) {
  const muted = { fontSize: 12, color: '#9a917f', lineHeight: 1.6 } as const;
  return (
    <DialogShell width={420} onClose={onClose} label="Cập nhật">
      <div style={{ color: '#ffd166', fontSize: 14, marginBottom: 8 }}>Phiên bản</div>
      <div style={{ fontSize: 13, marginBottom: 8 }}>
        Đang chạy <b>{manifest.version}</b>
        {updates.latest && (
          <>
            {' · '}mới nhất <b style={{ color: updates.available ? '#7bd88f' : undefined }}>{updates.latest}</b>
          </>
        )}
      </div>
      {!updates.supported ? (
        <div style={muted}>Bản DevTool này chưa cho game tự cập nhật. Cập nhật ở Settings → Extensions → Village RPG, rồi khởi động lại.</div>
      ) : updates.checking ? (
        <div style={muted}>Đang kiểm tra…</div>
      ) : updates.error ? (
        <div style={{ ...muted, color: '#ff8a7a' }}>{updates.error}</div>
      ) : updates.available ? (
        <div style={muted}>Game sẽ lưu, rồi DevTool mở hộp thoại cập nhật (xem bản mới, quyền, rồi cài). Cài xong bấm “Khởi động lại” để chơi bản mới.</div>
      ) : (
        <div style={muted}>Bạn đang dùng bản mới nhất.</div>
      )}
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 12 }}>
        {updates.supported && !updates.available && (
          <SmallButton onClick={() => void updates.check()} disabled={updates.checking}>
            Kiểm tra lại
          </SmallButton>
        )}
        {updates.available && (
          <SmallButton primary onClick={() => void updates.install().then(onClose)}>
            Lưu và cập nhật
          </SmallButton>
        )}
        <SmallButton onClick={onClose}>{updates.available ? 'Để sau' : 'Đóng'}</SmallButton>
      </div>
    </DialogShell>
  );
}

/** Testing: speed up the world, shorten specific waits, jump ahead. */
function TestDialog({ tuning, onChange, onSkip, onClose }: { tuning: Tuning; onChange(t: Tuning): void; onSkip(hours: number): void; onClose(): void }) {
  const row = (label: string, key: keyof Tuning, values: number[], hint: string) => (
    <div style={{ marginBottom: 8 }}>
      <div style={{ fontSize: 12, marginBottom: 3 }}>
        {label} <span style={{ color: '#9a917f', fontSize: 11 }}>· {hint}</span>
      </div>
      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
        {values.map((n) => (
          <SmallButton key={n} primary={tuning[key] === n} onClick={() => onChange({ ...tuning, [key]: n })}>
            {tuning[key] === n ? `▸ x${n}` : `x${n}`}
          </SmallButton>
        ))}
      </div>
    </div>
  );
  return (
    <DialogShell width={460} onClose={onClose} label="Thử nghiệm">
      <div style={{ color: '#ffd166', fontSize: 14, marginBottom: 4 }}>Thử nghiệm</div>
      <div style={{ fontSize: 11, color: '#9a917f', marginBottom: 10 }}>
        Chỉ để test, lưu trên máy này (không vào bản lưu). Đồng hồ hiện » khi đang bật.
      </div>
      {row('Tốc độ thời gian', 'timeScale', TIME_SCALES, 'cả đồng hồ, ngày, cây lớn, xưởng, thể lực chạy nhanh hơn')}
      {row('Cây lớn nhanh', 'grow', WAIT_SCALES, 'chỉ thời gian cây lớn')}
      {row('Xưởng làm nhanh', 'craft', WAIT_SCALES, 'chỉ bếp và bàn mộc')}
      {row('Cây, đá mọc lại nhanh', 'regen', WAIT_SCALES, 'chỉ tài nguyên chung')}
      <div style={{ fontSize: 12, margin: '10px 0 3px' }}>Tua nhanh</div>
      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
        <SmallButton onClick={() => onSkip(1)}>+1 giờ</SmallButton>
        <SmallButton onClick={() => onSkip(6)}>+6 giờ</SmallButton>
        <SmallButton onClick={() => onSkip(24)}>+1 ngày</SmallButton>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 12 }}>
        <SmallButton onClick={() => onChange(DEFAULT_TUNING)}>Về bình thường</SmallButton>
        <SmallButton onClick={onClose}>Đóng</SmallButton>
      </div>
    </DialogShell>
  );
}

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
