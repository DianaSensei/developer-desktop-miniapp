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

## What is still not an open world

1. **Everything is in memory and in the save.** All 374 nodes are in the village state, cloned on
   every action and written on every save. Fine at 400; at 10 000 (a 512×512 map) it is ~1 MB and
   the clone shows up. Next step: nodes keyed by chunk and created on first touch (full stock is
   the default), saved only when changed.
2. **Props and the blocked grid are whole-map arrays.** At 262 000 tiles they are still fine in
   memory (a few MB) but the per-frame prop loop is a linear scan. Next step: a chunk index so
   only props in view are visited.
3. **A* is whole-map and unbounded.** 9 ms for 91 steps; a 500-step walk across a huge map would
   be hundreds of ms. Next step: clicks beyond ~80 tiles walk a straight leg first, or
   hierarchical A* over chunks.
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

The engine handles a map of about 100×100 comfortably today and the rendering side is ready for
several times that. Truly large open worlds (hundreds of tiles a side, or many players) need the
chunked state in points 1–3 first; that is a few days of work, not a rewrite.
