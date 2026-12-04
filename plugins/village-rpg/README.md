# Village RPG

> **Moved.** Development of Village RPG continues in [DianaSensei/starlight-world](https://github.com/DianaSensei/starlight-world) (full history of this plugin preserved, split into `sim`, `content`, `runtime`, `ui` packages, plus a browser build). The plugin id `village-rpg` is unchanged. This copy is kept as the previous version and is no longer updated; new work and releases go to the new repository.

A 2.5D isometric life-sim RPG that runs as a DevTool plugin. You are summoned
to the village of Làng Rìa Sáng: farm, gather, cook and build, get to know the
residents, and help the whole village relight its beacon.

Two save modes:

| Mode | Where the save lives | Needs |
|---|---|---|
| **Offline** | `sdk.storage` (`devtool:village-rpg:save.offline`) on this device | nothing |
| **Online** | a game server, one save per account | a server URL in the manifest's `hosts` |

## Layout

```
ui/
  VillageRpg.tsx        mode menu, sign-in, offline → online upload
  GameScreen.tsx        game screen: input, dialogs, event toasts, conflict dialog
  data/
    model.ts            SaveData shape + validation (shared by both modes)
    repository.ts       SaveRepository interface + error types
    localRepository.ts  offline: sdk.storage
    remoteRepository.ts online: GameApi over sdk.http.fetch
    useSaveSync.ts      debounced autosave, flush on hide, conflict handling
  game/
    world.ts            village map, A* pathfinding
    npcMotion.ts        residents walk their daily schedule
    sprites.ts          procedural art, drawn once into offscreen canvases
    renderer.ts         cached isometric renderer, depth sorting, lighting
    particles.ts        typed-array particle pool (smoke, sparks, fireflies…)
    quality.ts          adaptive render resolution
    GameCanvas.tsx      frame loop, click-to-move, WASD, F3 stats
    items.ts            item catalog
    characters.ts       character animation sets: Aseprite sheet or placeholder art
    anim/
      easing.ts         easing curves, damp(), tween list
      clip.ts           animation clips with per-frame durations and directions
      aseprite.ts       Aseprite sprite-sheet loader (JSON + PNG)
      motion.ts         acceleration, eased arrival, distance-driven walk cycle
  farm/
    useVillage.ts       runs the rules engine in the game: ticks, catch-up, actions
    FarmLayer.tsx       HUD that follows the clock (re-renders alone each tick)
    DialogShell.tsx     dialog frame: keyboard navigation, focus, drag to move
    FarmHud.tsx         clock/weather/stamina bar, seed bar, hover hint, shop, market, land, workshops
    SocialHud.tsx       residents, notice board, beacon, first-day checklist, journal
  sim/                  RULES ENGINE — pure TS, no DOM; the future server runs it too
    content.ts          loads + validates content/*.json
    clock.ts            game time from one number (1 real s = 1 game min)
    weather.ts          deterministic weather per (world seed, day)
    village.ts          state, advance(), act(): farm, trade, gather, craft, land
    social.ts           residents (affection, requests), beacon stages, first day, journal
    shops.ts            residents' shops (daily stock, rising prices), trades, tools
    fishing.ts          catches by hand or by a hung rod, species by season/hour/level
    animals.ts          pens, feeding, petting, daily products
    simulate.ts         scripted player for balance runs
  content/
    crops.json          crops: season, grow time, prices — edit freely
    rules.json          time, stamina, farming, weather odds, starter kit
    goods.json          materials and food (sell price, stamina restored)
    recipes.json        workshops (queue size, skill) and recipes
    gathering.json      tree/rock nodes (stock, regrowth, overuse) and skills
    npcs.json           residents: schedule, likes, requests, lines
    beacon.json         beacon stages: needs and what each unlocks
    story.json          journal pages and the first-day steps
    shops.json          what each resident sells, trade offers, tools, fertilizer
    fishing.json        fish species (season, hour, level), manual timing, hung rod
    animals.json        pens (build cost, capacity), animals (price, feed, product), love
server/
  server.mjs            reference server (node:http, no dependencies)
```

## Content and balance

**The world runs only while the game is open.** Closing it pauses everything
(crops, workshops, regrowth, the hung rod, rent); opening it resumes the clock
where it stopped (`rules.json` `time.offlineCapHours: 0`; a positive value
would catch up that many hours of time away instead). Note: the balance
simulator still advances time continuously between its check-ins, i.e. it
models a game left open; its schedules need revisiting for the paused world.


All tunable numbers live in `ui/content/*.json`. They are validated at load
(a typo fails with a readable message) and checked by simulation on every test
run: `ui/sim/balance.test.ts` encodes the design intent (a 2-minute check-in
every 30 minutes earns at least 35% of non-stop play, beacon stage 1 takes
1.5–3 hours of such check-ins, stamina does not block a 4×4 plot, rent stays
a modest share of income — the starter plot rents for less so even a
2-hourly player keeps it —, choosing crops by market price earns over 10% more
than monoculture, beacon stage 1 materials — 40 planks, 30 stone,
600 gold — take 2–4 hours of such check-ins). `npm run sim` prints the full
table.

The game only talks to `SaveRepository`. Offline and online store the same
`SaveData` document, which is why an offline character can be uploaded to an
account.

## Playing

What appears on screen, and when, follows [docs/UI_RULES.md](docs/UI_RULES.md):
state stays on screen, instructions appear by the target or on demand (H).

Everything can be done from the keyboard; the mouse is optional.

| Keyboard | Mouse | |
|---|---|---|
| WASD / arrows | click the ground | walk |
| E / Space / Enter | click it | act on the target: till, plant, water, harvest, gather, open a workshop, the beacon, the notice board; talk to a resident |
| hold E while walking | drag across plot tiles | work a whole row, tile by tile |
| 1–9 / Q | click a seed | choose seed (or fertilizer); in the wilds, once a skill is learned, 1–8 are combat skills |
| E near a monster | click it | attack (hold E to keep swinging) |
| R · G | 🎯 button | drink the best healing item · goals panel |
| F | click a food | eat |
| L · J · T · H | | land · journal · player market · key list |
| Shift + direction | point anywhere | free cursor: E walks there and acts |
| V · I | | timers on tiles · status panel |
| B · C | 🎒 · 👤 buttons | bag · character sheet (level, stamina, skills and what each level gives, tools, friendships) |
| P | | testing: speed up time, shorten waits, skip ahead |
| U | update pill | check for / install a new version of the game |
| Esc | Menu button | close dialog / open menu |
| Ctrl+S | Save button | save now |

**The wilds and combat.** East of the village a river is crossed by a stone
bridge that opens when the first beacon stage is lit; beyond it lie the
wilds (slimes, wolves, night wraiths, ore, herbs) and, behind black thorns that
fall when the second stage is lit, the deep woods where the Ember Eater
(a boss, once a game day) waits. Monsters flash red and show "!" before they
hit: step away to dodge. Health regenerates, potions (Thessa, or cook them) heal
mid-fight; fainting carries you home with half health and costs a little gold.
Combat level raises attack and health; gear (weapon / armour / charm, from
Borra, the forge, or drops) is worn from the character sheet (C). Kael teaches
combat skills with conditions (level, gold, items, kills, hearts); learn as
many as you like and put up to 8 on the hotbar (keys 1–8 in the wilds).
Gear has special effects (crit, burn, dodge, thorns, regen, heal on defeat,
bonus gold) and a worn piece can be enhanced +1…+5 at the character sheet for
iron bars and gold. Monsters drop items by chance (item cards list each source and its
percentage), spawn in zones with their own rate, maximum and beacon stage, and
random treasure chests (wood, silver, gold) appear in the wilds, more valuable
deeper in, and vanish if left alone: open one with E when you are next to it.
Spawn zones, drop tables and chest loot are data in `content/combat.json`.
Monsters, skills, gear and rewards are data in `content/combat.json`,
`goods.json`, `recipes.json` (Lò rèn).

**The map (M for the minimap).** 96×72 tiles: the village, a river with the
stone bridge, and five regions east and south (Rừng hoang, Rừng sâu, Núi Đá
Xám, Đầm lầy Sương, Đồng Tro) generated from `content/world.json` with their
own monsters and chests; the minimap shows what you have explored. See
`docs/OPEN_WORLD.md` for the assessment of what it takes to go bigger.

**Building (K).** Pens are no longer fixed on the map: pick the coop or barn
(or a fence, lamp, bench, flower bed) in the build menu, move the green/red
preview with the keyboard cursor or the mouse over free grass or dirt in the
village (not fields, roads or people), and E / click places it. Demolishing
gives back half the cost (and half the price of animals inside). Lamps glow at
night. Costs and the catalogue are in `content/buildings.json` and
`animals.json`.

**Workshops, resource nodes, codex.** Each workshop has fixed parallel slots
(kitchen 3, carpenter 2, forge 2) and queues one, five or the maximum of a
recipe at once. Trees, rocks, ore and herbs vanish when used up and come back
a while later near others of their kind. The codex (N) lists every item and
monster, unlocked by owning the item / defeating the monster.

**Combat feel (0.8).** Walking is faster (5.4 tiles/s) and snappier; swings
chain into a 3-hit combo (the last hit is heavier), pressing attack with a
monster nearby lunges at it, the roll (X) dodges with a short invulnerable
window and rewards a perfectly timed roll. Hits freeze the game for a few
frames, shake the screen, flash the monster, knock it back and throw sparks and
damage numbers; being hit flashes the screen red (and keeps a pulse at low
health). Every skill has its own effect (heavy slash and shockwave, expanding
ring, a flying crescent, a dash streak, a shield bubble, a fire aura, healing
motes, stars over a stunned monster) and the hotbar shows cooldown sweeps, a
flash when ready, a shake when it fails, a card with the numbers on hover, and
chips for the buffs you carry. Wolves leap, wraiths shoot bolts, bosses slam an
area (telegraphed on the ground), monsters circle the player and are knocked
back. Tuning is in `content/combat.json`.

**Combat depth (0.9).** Every monster has an attack list (`attacks` in
`content/combat.json`) it picks from by distance and weight: swing, slam
(ground-crack circle), pounce (leaps, lands in a circle), charge (a dash along
a line), bolt, volley (a fan of bolts) and summon (calls minions that vanish
with their caller). Each shape is drawn on the ground while it winds up. Hits
now shove monsters back a visible distance (heavier monsters and bosses budge
less) and build up poise: enough staggers them, interrupting what they were
doing (a boss winding up an attack has super-armour). Below a share of its
health a boss enrages: faster, shorter wind-ups, extra attacks. Monsters steer
around walls as circles, plan a route (A*) when blocked, keep their distance
(archers) and flit (bats). New monsters (bat, bone archer, bone knight, golem)
and bosses (alpha wolf, crag titan, cinder lord) spawn in the new regions.
Gear carries distinctive stats: attack speed, reach, crit damage, accuracy
(offsets a monster's evade), bleed and knockback, plus a weapon type (sword,
dagger, spear, hammer, blade) that changes how the swing looks. Spare gear can
be dismantled in the bag for a share of its recipe by rarity (`dismantle` in
`combat.json`; enhancement bars come back from the last copy) or sold. Six new
skills (pierce, quake, rend, execute, parry, frenzy) are taught by Kael. The
body animates per action (lean while running, wind-up and follow-through for
each weapon, spin, somersault roll, flinch). Walkers cut corners (string-pulled
A* paths) and residents give each other room. **M** opens the whole map
(regions, places, locked gates, chests, monsters, explored share); **Shift+M**
toggles the minimap, which now shows monsters, chests and shut gates.

**Characters and monsters (art).** The player and all eight residents have their own build and gear (smith: broad with hammer; healer: robe; farmer: hoe and straw hat; merchant: satchel; guard: helmet, spear, shield; herbalist: basket; hermit: stooped, long beard, cane; miner: lamp helmet and pickaxe) — set in `Palette` (`game/sprites.ts`) and `NPC_PALETTES` (`game/renderer.ts`). Bosses and the bone knight are drawn as variants (`MONSTER_VARIANTS`: base drawing plus horns, mane, crystals, armour) and picked with `sprite` in `combat.json`.

**Readable actions (0.9).** The player has a drawn pose for each action — swing, thrust, smash, cast, guard and flinch (`POSES` in `game/renderer.ts`, arm angles through `CharPose` in `game/sprites.ts`) — and the weapon is held in the hand through the swing. A monster's wind-up is coloured by the kind of attack (red swing, orange slam, yellow leap, pink charge, purple shots, violet summon) with a sign and its name over its head.

**3D world (0.9).** The ground, props, lights and shadows are 3D (PixiJS 3D, `game/scene3d.ts`, `game/props3d.ts`, `game/ground3d.ts`): an orthographic camera 30° above the ground turned 45°, so tiles land exactly where the 2D iso maths puts them (picking, effects, floating text and health bars stay on the 2D canvas above, unchanged). The player, the eight residents and every monster are 3D figures with joints (`game/chars3d.ts`, `game/monsters3d.ts`): they walk, stand, swing, thrust, smash, cast, guard, flinch and roll by moving head, torso, arms and legs (the arm angles come from `game/poses.ts`), carry their tools, flash white when hit and red when winding up, and turn toward where they walk or what they aim at. The pixel-art sprites remain for the 2D fallback. Day and night are real lighting (sun, sky fill, warm point lights on lamps, forge, windows, camp, bloom); resource nodes shrink to saplings until they regrow. Tilled soil, crops (four growth stages, each crop its own look: wheat stalks, turnips, tomatoes, pumpkins), the animals in front of the pens (chickens, cows) and the chests in the wilds are 3D too (`game/farm3d.ts`). Gates and loot are still 2D sprites drawn over the world. **Shift+Q / Shift+E** turn the camera a quarter turn (eased); the angle lives in `game/iso.ts`, so picking, movement keys, facing and the 2D effects turn with it. If WebGL is missing the game falls back to the 2D renderer; `localStorage['village-rpg:pref:3d'] = 'off'` forces that.

**Story.** `content/quests.json` holds chapters of steps (first day, beacon,
talk, equip, defeat, visit, items); the goals panel (G) shows the current
step and a finished chapter shows its ending and the next one. Chapters 1–3
exist (chapter 3 sends you to the swamp hermit, the mountain miner, the ash shrine and the swamp boss); more come as content.

**Fishing.** E (or a click) at the pond opens it: fish by hand — wait for the
float's "!" and reel in with E in time; reeling right at the bite is a
perfect catch with better odds for rare fish — or hang a rod that drops a fish
into a small basket every few minutes while you play, with no
stamina cost but worse odds. The fishing level unlocks species and raises the
rare odds; the pond's fish run out and come back like trees and rocks. Fish
sell to Mira, cook into grilled fish / fish soup, are gifts and trade goods.

**Animals.** The coop and the barn by the pond are built once (fences, planks,
stone, gold — this is what fences are for), then hold chickens / cows bought
at the pen. Feed them wheat each game day: an animal fed today gives an egg /
milk the next morning, a second one with a chance that grows with its love
(petting once a day, feeding; hungry days lower it). Eggs and milk sell, cook
into omelettes and milk pudding, and trade. Values in `animals.json`.

**Trading.** Old Pell sells seeds and Mira buys everything at supply/demand
prices. Residents also sell: Mira has materials and food, Borra tools (each
makes one job cheaper in stamina), Ilva fertilizer (faster growth and
better quality until harvest). Stock comes back every game morning, buying
pushes a price up for a while, and each heart with the shopkeeper takes 1%
off. Each resident also offers a few trades (some need hearts), a few times a
day. Reselling at a profit is allowed for now and will be tuned by balancing:
`npm run sim` lists every buy → craft / trade → sell loop with its best-case
margin.

**Player market (online, T or the notice board).** Post an offer ("5 turnip
seeds for 20 gold"); what you offer leaves your bag while it is listed.
Whoever takes it pays, and the server drops each side's goods into their
mailbox, which the game claims every 20 seconds. Cancelling sends your goods
back. Goods leave the save before the server is asked and come back if it
refuses, so a failed call never duplicates anything; a taken offer can only
be taken once. Tools cannot be traded.

The keyboard target (the tile in the direction you last walked, or a resident
close by) is outlined in gold, with the same hint the mouse hover shows. In
dialogs, arrows / WASD move between buttons, Enter / Space / E press, Tab
cycles, Alt + arrows move the dialog (the mouse drags it), Esc closes. A dialog
opened from the keyboard takes focus; one opened with a click leaves the keys
on the game (Tab hands them to the dialog). The title menu is keyboard-driven
too (arrows, Enter).

## Updating while playing

The game checks for a newer release when it opens and every 30 minutes
(`sdk.updates`, DevTool SDK 1.3+). A new version shows a toast once and a
"Có bản mới … U" pill; **U** (or the menu) opens the version dialog: "Lưu và
cập nhật" saves, then DevTool's own install dialog shows the new version and
its permissions, and offers the restart. The game never installs anything
itself. On older DevTool builds the dialog points to Settings → Extensions.

## Running the server

```bash
node plugins/village-rpg/server/server.mjs                  # http://localhost:8787
PORT=9000 DATA_FILE=/var/lib/vrpg.json node plugins/village-rpg/server/server.mjs
```

API: `POST /api/register`, `POST /api/login`, `GET /api/save`,
`PUT /api/save {save, expectedRevision}`; player trading: `GET /api/trades`,
`POST /api/trades {give, want}`, `POST /api/trades/accept {id}`,
`POST /api/trades/cancel {id}`, `POST /api/mail/claim`. Passwords are scrypt-hashed; session
tokens are stored as SHA-256 hashes; the session token on the client lives in
`sdk.secrets`, not plain storage.

**Two devices, one account:** every PUT carries the revision the client last
saw. If another device saved in between, the server answers 409 with its copy
and the game asks which one to keep.

**Production:** the manifest only allows `localhost` and `127.0.0.1`. Add your
server's domain to `hosts` in `manifest.plugin.json` (the host app blocks every
other host), put it behind HTTPS, and swap the JSON file for a real database.
The server trusts whatever valid save the client sends. That is fine for
syncing progress, and trading completes on the server (an offer is taken
once), but what a player claims to hold is still trusted: anything
competitive (leaderboards, PvP) needs the game rules to run on the server.

## Look

The default style is Pixel: the world is drawn at half size and enlarged
without smoothing so every art pixel is a chunky square, every sprite gets a
dark outline (`outlined()` in `game/sprites.ts`) and a light colour grade is
applied. Menu → Đồ hoạ switches between Pixel, Sắc nét (native resolution),
Tự động and Nhẹ máy. Panels share one ornate frame, items have rarity colours,
the item card shows a framed icon, a headline stat and grouped lines, and the
wanderer has a pixel portrait (`farm/portrait.ts`). Items have drawn icons
(`farm/itemIcons.ts`).

## Rendering and 60 fps

Nothing is path-filled per frame. At start (and when the render scale
changes) the renderer bakes:

- the ground (textured tiles, grass fringes, soft prop shadows) into
  ≤1024 px chunks. One big canvas would pass the GPU's max texture size
  (often 4096 px) at 2x, and browsers then fall back to a slow copy path;
- every prop, every character walk frame (both facings), glows, gems, beams;
- 9 pre-sheared wind frames per tree and wheat tuft, so swaying is a plain
  1:1 blit instead of a transformed draw.

A frame is then: blit the visible ground chunks, cull + depth-sort ~100
sprites, additive light glows, particles. Vignette and colour grade are a CSS
layer, composited by the GPU for free.

**Adaptive resolution** (`quality.ts`): if our per-frame work stays over
10 ms, or frames arrive slower than 18 ms apart, the internal resolution
drops a step (2x → 1.5x → 1x → 0.75x). A frame-drop downgrade is checked
after 2 s: if it did not make frames faster, the bottleneck is elsewhere
(compositor, another app) and it is undone. It climbs back after a quiet
period. Changing scale re-bakes the caches (~150 ms, a one-off hitch).

Press **F3** in game for fps, ms/frame, scale and particle count. To profile
one scale, run in DevTools: `document.querySelector('canvas').dataset.forceScale = '1.5'`.

Measured in headless Chromium (software rendering), 1600×1000 at 2x DPR,
walking:

| | before | after |
|---|---|---|
| normal CPU | 58 fps | 60 fps at 2x |
| CPU throttled ×4 | 15 fps | 59–60 fps (settles at 0.75x) |

## Animation

- **Walking has weight.** The player accelerates to full speed in ~0.18 s,
  turns in an arc with the keyboard, and eases into the destination when
  following a click path (speed is capped by the distance left, v² = 2·a·d).
- **No foot sliding.** The walk cycle advances by distance travelled, not
  time: one cycle per 1.15 tiles, at any speed. On stopping, the current step
  finishes instead of freezing mid-stride. 8 walk frames.
- **Tweens:** harvest, gold and skill level-ups float up with a pop; a ring
  expands where you click; residents walk their schedule with the same
  distance-driven walk cycle, wait when you come close, turn to face you and
  pop their talk bubble in.
- **HUD:** toasts and modals animate in with the Web Animations API (no
  stylesheet needed). All UI animation is skipped when the OS asks for
  reduced motion.

## Replacing the placeholder art

**Characters: Aseprite sheets.** Export with *File → Export Sprite Sheet*,
"JSON Data" on (Hash or Array, trimmed or not, no rotation). Tags `idle` and
`walk`; draw facing right (left is mirrored unless a `walk_left` tag exists);
optional slice `pivot` marks the feet. Per-frame durations and
forward/reverse/ping-pong directions are honoured. Register it in
`game/characters.ts`:

```ts
import heroJson from './assets/hero.json';
import heroPng from './assets/hero.png?inline'; // inlined as a data URL
CHARACTER_SHEETS.player = { json: heroJson, image: heroPng, pixelSize: 2 };
```

Frames are cut once with nearest-neighbour scaling (crisp pixels) and then
blitted like any other sprite. A sheet that fails to parse logs a warning and
falls back to the placeholder art.

**Everything else** is drawn in `sprites.ts`. To use images, load them once
and return them as `Sprite`s (canvas + anchor) from the same functions. The
renderer only blits sprites, so nothing else changes. A plugin bundle is a
single JS file: either inline small sprite sheets as data URLs or fetch them
from an allowed host.

## KayKit models (CC0)

The player and the nine residents are KayKit adventurers (Knight, Mage, Barbarian, Rogue, Rogue_Hooded, Ranger) with their own clips (idle, walk, run, slash, stab, chop, spin, cast, block, hit, dodge). Trees, rocks, ore, the dead trees of the wilds and held weapons come from the KayKit Forest Nature, Resource Bits, Halloween Bits and Adventurers packs; the Platformer pack gives banners and signposts. `game/decor3d.ts` mixes them by place: workshop stock, pumpkins and banners in the village, lanterns at the bridge and the thorn gate, a graveyard by the lair. Credit: **Kay Lousberg, www.kaylousberg.com** (CC0, credit optional; licence in `ui/game/kay/LICENSE-KayKit.txt`).

- `ui/game/kay/*.glb` are packed from the original archives by `tools/build_kay_assets.py` (`python3 -I tools/build_kay_assets.py <unzipped packs> <out>`). Clips keep only rotations and the hips translation, as 16-bit quaternions.
- The bundle inlines them as data URLs (`scripts/makePluginConfig.mjs`, `?inline` imports), which brings it to ~11.7 MB (4.5 MB gzipped).
- `game/kay.ts` loads them and renames each clip's tracks to bone names, so any clip plays on any character. `game/kayChars.ts` maps game state to clips and attaches weapons to `handslot.r/.l`. Monsters keep their built-in models. If loading fails, everything falls back to the built-in figures.
- Not used: the Super Pixel Effects Gigapack (unTied Games licence: no redistribution of the files outside a game product, attribution required), pending a decision on whether this repository is public.

Polish in 1.0: trees between the camera and the hero turn see-through, the hero chops, mines, digs and picks with the matching KayKit clip and tool, residents wave when you come close, and the glare on bright crowns is lower (bloom and exposure).

1.1: the KayKit Skeletons pack gives the bone archer (rogue with a bow), bone knight (warrior with sword and shield), the bone minion and the wraith (a tinted skeleton mage), with clips by state (idle, walk, attack by type, stagger, death). The Dungeon pack gives the chests (wood, silver, gold), barrels, crates, a keg and coins at the market, torches in the wilds and a sword-and-shield stand by the guard. Both are CC0, credit Kay Lousberg.

Combat feel (after 1.1): monsters are no longer knocked back and the player is not shoved when hit (a hit still builds poise and can stagger); screen shake is about a third as strong and hit-stop freezes for less than half as long. The `knock` gear stat and skill shoves therefore no longer move monsters.

## Building and land (work in progress)

Buildable with K: fence, lamp, bench, flowers, **wooden path** (+15% speed), **stone path** (+30%; the village's cobbled road is +10%), **bridge** (on river or pond water, +15%) and **well** (waters every tilled tile within 5 tiles each morning and when tilling). Paths and bridges can be walked over; demolishing a bridge blocks its water tile again. **Ash** (tro) comes from the burnt trees of the wilds (`ash-n` nodes, 3 each, regrowing) and makes fertilizer at the kitchen (3 ash + 1 herb).

Decided direction, not built yet: land stays rented or bought, but a plot can have different uses (field, pasture, orchard, building lot); several animal kinds, free-range and self-built fenced pens; plantable trees, hedges and grass; crafting split into tools and gear with more kinds, upgrades only at the smith; more daily and weekly quests; an economy where every item has a use and a way to be sold.

## Workshops, tasks and auto-harvest

- **Workshop upgrades:** each workshop can be upgraded up to three times (gold and planks/iron bars, see `upgrades` in `content/recipes.json`): +1 working slot (jobs run side by side) and +4 queue places each. A waiting job can be cancelled for its ingredients back.
- **Daily and weekly tasks** (`content/tasks.json`, `sim/tasks.ts`): 3 daily tasks (new each game day) and 3 weekly ones (new every 7 game days), picked from pools by the world seed, counted from gathering, harvesting, crafting, hunting, fishing, pen products, deliveries and building, and claimed at the notice board.
- **Bù nhìn gặt** (scarecrow, build with K): harvests every ripe crop within 4 tiles by itself, up to 8 per tick, into the bag and with no stamina cost.
- Camera: Shift+Q / Shift+E, `[` / `]` (also work with a Vietnamese input method, which reports the keys differently), or the ↺ ↻ buttons on the left bar.
- Not built yet, asked for: weather hazards and disasters (storm, drought, flood, frost, fire, pests) with ways to prepare, prevent and repair them from crafted goods and gold, and new products for that.

## Fishing: regional ponds and nets

Every area now has ponds of different sizes (wilds, deep woods, crag, swamp, ash fields; `ponds` in `content/world.json`) and its own fish (`regions` per species in `content/fishing.json`; the pond dialog lists only that pond's fish): sunfish (wilds), eel and glowfin (deep woods), icefish and golden trout (crag), mudskipper and swamp gar (swamp), lava eel and ember carp (ash fields), besides carp, perch, trout, catfish and koi. The "hung rod" is now a **net**: every 3 real minutes it hauls 1 to 3 fish into a basket of 24, with no stamina cost.

## Processing buildings, brick paths and the smith's upgrades

- **Processing buildings** (K, one of each, 2×2): sawmill (3 logs → 4 planks, bulk fences), kiln (stone → bricks, logs → charcoal), mill (wheat and corn → flour and cornmeal), smokehouse (fish + charcoal → smoked fish) and dairy (milk → cheese, butter). They are workshops (slots, queue, upgrades like the others). Flour, cheese and cornmeal feed new kitchen dishes (pancake, flour bread, cheese toast, corn porridge). A building with jobs or goods inside cannot be demolished. **Brick path** (+40%) uses the kiln's bricks, and so does the well.
- The forge (Lò rèn) is now an actual workshop on the map: gear recipes (swords, armour, charms) are made there.
- **Gear upgrades only at the smith** (Borra, "Nâng cấp" tab); the character sheet only shows the gear.

New residents: **Bram** (builder: bricks, planks, stone; trades iron for bricks), **Sera** (hunter: potions, herbs; wants pelts, fangs, gel; trades pelts for iron) and **Pip** (fisherman: charcoal, grilled fish; wants fish; trades carp for charcoal). They have their own schedules, requests, gifts, shops, barters, portraits and 3D looks. The status panel lists only workshops that exist.

Rocky tiers: the crag has stepped rock massifs (`cliffs` in `content/world.json`: stacked rectangles, each a terrace about 0.9 tile higher, drawn with rock strata and boulders on top, blocking their tiles; none covers a trail, pond or landmark). Slopes you can walk on, and a larger map, are not built yet.

Building sizes: every buildable has its own footprint (`w`, `h` in `content/buildings.json`). Workshops now differ: sawmill 3×2, kiln 2×2, mill 2×3, smokehouse 2×1, dairy 3×2; the 3D models stretch to their footprint and every tile of it opens the workshop.

## The land south of the village (map ×3)

The map is now 96 × 216 (three times the area). South of the village, peaceful regions with no monsters: **Vườn quả** (orchard), **Vùng hồ** (lakes, with large ponds), **Đồng cỏ Gió** (meadow), **Cánh đồng xa** (far fields) and **Rừng sồi** (oak grove), joined by dirt roads along x = 14 and across at rows 96, 146 and 196, with eleven more ponds and two camps. The river stays continuous; the way over it down there is a southern bridge (rows 95–97, east of the village) that opens with the beacon's first stage. New fish: minnow, bream and pike, besides the regional ones. For speed the 3D scene hides props, grass and workshops farther than 52 tiles from the camera, and the pathfinder may search up to 60000 tiles.

## Clouds, regional rain and temperature

- **Clouds** drift over the 3D world with soft shadows on the ground; on a rainy day the clouds over a raining area are bigger and dark (`game/sky3d.ts`).
- **Rain is regional**: a rainy day rains on some areas only (the village at 70%, every region at 50%, always at least one; `rainAreas` in `sim/weather.ts`). The rain you see and the grey sky follow the area under the hero; only rain on the village waters the fields (wells still do). The clock bar says when it rains elsewhere.
- **Temperature** (`content/climate.json`, `sim/climate.ts`): season average + area offset (crag −9°, ash fields +15°…) − night − rain ± a daily wobble, shown in the clock bar (🌡). Outside the 10–28° comfort range, each degree drains stamina per game hour. **Protection**: gear with `warm` / `cool` (wolf coat, cloth armour, new Frost charm, Sun amulet, linen shirt, padded vest; the forge makes them) and dishes that protect for 8 game hours (warming stew, cool salad, melon juice, roast squash, herb tea).

## Animals, planting and pulling buildings down

- **Seven animals**, each with a pen and a product: chickens (eggs), cows (milk), sheep (wool), goats (goat milk), pigs (truffles), ducks (duck eggs), rabbits (fur). Wool, fur, goat milk and truffles feed new recipes (wool coat and rabbit scarf keep you warm; goat cheese; truffle pasta).
- **Free range**: build `fence` pieces around a pen (8 within 5 tiles, shown in the pen dialog) and its animals graze by themselves: no daily feeding, a little love each day, one product a day. Hand-feeding still gives more.
- **Planting trees, hedges and grass** on your plots (seeds from the farmer): oak and pine give logs, a hedge gives fences, meadow grass gives hay (also accepted as feed by any animal). They regrow, so a plot can be an orchard, a woodlot or a pasture.
- **Starting buildings can be pulled down**: the three houses, barrels, crates and the well appear in the K menu under "Công trình của bạn" and return materials (and gold for houses); the freed tiles can be built on.

## Tool upgrades and economy

- **Tools** (hoe, axe, pickaxe, watering can, new **scythe** and **fishing rod**) can be upgraded at the smith, only there (Borra, "Nâng cấp" tab; gold and iron bars): upgraded axes and picks swing cheaper and give an extra unit more often (+20% / +40%), the hoe tills and harvests for no stamina.
- Balance: the strongest resale loops of the new workshops were trimmed (bulk planks 3→3, bulk fences 4 planks→3, bricks 3 stone→1 brick, Bram's iron-for-bricks 1→2); `npm run sim` lists every buy → craft → sell margin.

## Hills, incidents and fixes

- **Hills** (`hills` in `content/world.json`, `game/terrain.ts`): smooth rises in the crag and the southern lands; the ground mesh, props, characters, shadows and the camera follow the height, uphill is slower (down to ×0.65) and downhill faster (up to ×1.25). The 2D overlays and mouse picking account for height (`game/iso.ts`), so clicks still land on the tile under the pointer. The village and its fields are flat.
- **Incidents** (`content/hazards.json`, `sim/hazards.ts`): storm, frost, pests, drought, fire, heat wave and cold snap, per day from the seed, so tomorrow's is shown in the clock bar. Preparing: tarps (storm), straw mulch (frost; both made from hay you grow), pesticide (herbs + ash), a scarecrow in reach (pests), a well near buildings (fire); the bag's items are used up automatically. After a loss: replant, rebuild with K; fire leaves ash. Heat waves and cold snaps move the temperature by 8°, so warm or cool gear and dishes matter.
- The full map (M) keeps its size while the mouse moves; clouds fade over the hero; when the camera cannot turn the game now says why (3D off, still starting, or the reason it failed to start).
