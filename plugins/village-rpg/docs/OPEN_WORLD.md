# Open world: where the game stands

Written when the map grew from 48×26 to 96×72 tiles (0.7). Numbers are from
`npm test`-time measurements and the playtest harness on a laptop-class CPU.

## What the map is now

- The village (x 0–25, y 0–25) and the river are hand-placed (`game/world.ts`). East and south
  there are five regions generated from `content/world.json`: Rừng hoang, Rừng sâu, Núi Đá Xám,
  Đầm lầy Sương, Đồng Tro. Each has its ground, groves (smooth noise, so trees and rocks clump),
  trails, ponds, monsters (`combat.json` zones) and chests, and a beacon stage that lights it.
- The same map for everyone: the generator seed is fixed, so a shared village and later online
  play see the same world. The map is 5.5× the tiles of before (6 912).

## Measured

| | now (96×72 = 6 912 tiles; was 48×26 = 1 248) |
|---|---|
| props / gatherable nodes | 665 / 374 |
| world build | 23 ms |
| save size (new game) | 28 KB |
| path across the whole map (A*, 91 steps) | 9 ms (binary heap) |
| engine tick (advance 1 s) | 0.18 ms |
| frame work, Pixel style (half-res) | 0.7–0.9 ms, 60 fps |
| frame work, Sắc nét (2×) | 2.9–3.3 ms, 60 fps |

(The old map was not measured the same way, so there is no before column.)

## What had to change to get here

- **Ground** is painted in chunks the first time they come into view (two per frame at most,
  the first frame all of them) and dropped when unseen: memory follows the screen, not the map.
  Before, the whole ground was baked at start; for this map at 2× that is a canvas of roughly 10 750 × 5 400 px (~230 MB), which is why it had to stop.
- **Props** share a few art variants per kind (trees, rocks, ore, bushes, dead trees), and the
  wind-sway frames are shared too, instead of one sprite per instance.
- **Pathfinding** uses a binary heap (the old linear scan of the open list grows with the map).
- **Monsters and chests** only spawn near the player (zones within ~45 tiles) and are forgotten
  beyond ~70; a zone far away costs nothing.
- **Minimap** (M) with fog of war: `explored` in the save, one bit per 8×8 tiles.
- Gatherable nodes that would be walled in by generation are dropped by the generator itself,
  so every node can be reached (checked by a test).

## Second pass (technical limits worked on)

- **Saved nodes are sparse.** Only trees, rocks, ore, herbs and ponds that differ from the default
  (used, regrowing, gone, moved) are in the save; an untouched node is read as "full, at home"
  from its id (`<prefix>-<n>`, see `idPrefix` in `gathering.json`) and dropped from the save when it
  has regrown. New game save: 28 KB → 3.8 KB, engine tick 0.18 → 0.03 ms, and neither grows with
  the number of nodes on the map. Old saves are trimmed on load.
- **Ground chunks only walk their own tiles** (the grid range under the chunk's screen rectangle),
  so painting a chunk no longer costs the whole map.
- **Pathfinding is bounded**: past 20 000 expanded tiles it returns the path to the closest point
  reached instead of searching on (a far click walks a leg, then the player clicks again).
- **Respawning nodes** stay in their own region (the village side is the village, x and y < 26)
  and only appear near others of their kind.
- Measured on a synthetic 300×300 map (the regions stay where they are, the rest is empty land):
  world build 82 ms, a 311-step path 7 ms, save 5 KB, engine tick 0.03 ms.
- Not changed, and not a measured problem: the per-frame loop over props (665 now; 20 000 would be
  about 0.2 ms), so no spatial index was added.

## What is still not an open world

1. **Other state is still whole-world.** Plots, pens, structures and the explored string are
   small, but a world with thousands of player-built structures or parcels would need chunking too.
2. **Props and the blocked grid are whole-map arrays.** Fine in memory up to a few hundred
   thousand tiles; generation runs once at load (about 1 s at 260 000 tiles would block the UI,
   so a map that size should generate in chunks, off the main thread).
3. **A* is flat.** Bounded now, but a hierarchical search over chunks would find long routes
   around obstacles in one go.
4. **Hand-placed content is coordinates in JSON** (NPC places, zones, parcels). It scales to a
   dozen regions, not to hundreds; later regions need an editor or generated points of interest.
5. **The village sits in the north-west corner.** The map grows east and south only because all
   existing coordinates are anchored at (0, 0). A world offset in `buildVillage` would centre it;
   every content coordinate would shift with it.
6. **Online.** One shared village is possible (same map, state on the server), but a *shared open
   world* means state per chunk, interest management and authority over spawns, none of which is
   built. Monsters and chests are still client-side and would have to move to the server.
7. **Content, not tech, is the limit now:** three more monster looks are tinted variants, and
   each region has one idea. A bigger map needs more reasons to go there (towns, dungeons,
   quests per region, region bosses).

## Verdict

The engine and renderer now handle a map of 300×300 structurally (state, ground, pathing cost no
longer grow with the map); what limits a bigger world is content, whole-map generation at load and
anything online. Many players in one world is still unbuilt.
