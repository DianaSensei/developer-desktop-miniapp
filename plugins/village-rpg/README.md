# Village RPG

A 2.5D isometric RPG that runs as a DevTool plugin, with two save modes:

| Mode | Where the save lives | Needs |
|---|---|---|
| **Offline** | `sdk.storage` (`devtool:village-rpg:save.offline`) on this device | nothing |
| **Online** | a game server, one save per account | a server URL in the manifest's `hosts` |

## Layout

```
ui/
  VillageRpg.tsx        mode menu, sign-in, offline → online upload
  GameScreen.tsx        HUD, hotbar, bag, NPC dialog, conflict dialog
  ItemTooltip.tsx       item card (name, rarity, DPS, stat groups)
  data/
    model.ts            SaveData shape + validation (shared by both modes)
    repository.ts       SaveRepository interface + error types
    localRepository.ts  offline: sdk.storage
    remoteRepository.ts online: GameApi over sdk.http.fetch
    useSaveSync.ts      debounced autosave, flush on hide, conflict handling
  game/
    world.ts            village map, A* pathfinding
    renderer.ts         Canvas 2D isometric renderer (placeholder art, no assets)
    GameCanvas.tsx      frame loop, click-to-move, WASD
    items.ts            item catalog
server/
  server.mjs            reference server (node:http, no dependencies)
```

The game only talks to `SaveRepository`. Offline and online store the same
`SaveData` document, which is why an offline character can be uploaded to an
account.

## Running the server

```bash
node plugins/village-rpg/server/server.mjs                  # http://localhost:8787
PORT=9000 DATA_FILE=/var/lib/vrpg.json node plugins/village-rpg/server/server.mjs
```

API: `POST /api/register`, `POST /api/login`, `GET /api/save`,
`PUT /api/save {save, expectedRevision}`. Passwords are scrypt-hashed; session
tokens are stored as SHA-256 hashes; the session token on the client lives in
`sdk.secrets`, not plain storage.

**Two devices, one account:** every PUT carries the revision the client last
saw. If another device saved in between, the server answers 409 with its copy
and the game asks which one to keep.

**Production:** the manifest only allows `localhost` and `127.0.0.1`. Add your
server's domain to `hosts` in `manifest.plugin.json` (the host app blocks every
other host), put it behind HTTPS, and swap the JSON file for a real database.
The server trusts whatever valid save the client sends. That is fine for
syncing single-player progress, but anything competitive (leaderboards,
trading, PvP) needs the game rules to run on the server.

## Replacing the placeholder art

`renderer.ts` draws everything procedurally. To use sprites, load images once
and replace a `draw*` function body with `ctx.drawImage(...)`. Depth sorting
and the camera stay the same. A plugin bundle is a single JS file, so either
inline small sprite sheets as data URLs or fetch them from an allowed host.
