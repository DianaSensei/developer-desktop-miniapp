/**
 * Set dressing from the KayKit packs, mixed by place so the map tells where you are:
 * workshop stock (Resource Bits) by the forge and the carpenter, pumpkins and banners
 * (Halloween Bits, Platformer) around the village, signposts and lanterns at the crossroads
 * and the bridge, and a graveyard with a jack-o'-lantern in the wilds.
 * Pure decoration: nothing here blocks a tile.
 */
import { Container3D } from '@pixi/3d';
import { groundHeight } from './iso';
import { kayProp, type KayPack } from './kay';

type D = [pack: KayPack, name: string, x: number, z: number, ry?: number, scale?: number];

const R = Math.PI;
const DECOR: D[] = [
  // ── workshops: what they work with ──
  ['resources', 'Iron_Bars_Stack_Small', 8.3, 4.6, 0.4, 0.9],
  ['resources', 'Stone_Bricks_Stack_Small', 8.5, 6.2, 1.1, 0.9],
  ['resources', 'Copper_Bars_Stack_Small', 6.3, 6.4, 0.2, 0.9],
  ['resources', 'Wood_Planks_Stack_Medium', 10.5, 19.3, 0.2, 0.9],
  ['resources', 'Wood_Log_Stack', 10.3, 20.5, 1.4, 0.9],
  ['resources', 'Wood_Planks_Stack_Small', 8.0, 20.6, 0.5, 0.9],
  ['resources', 'Textiles_Stack_Small', 16.3, 13.2, 0.3, 0.9],
  ['dungeon', 'coin_stack_medium', 15.9, 12.5, 0.4, 0.9],
  ['dungeon', 'keg_decorated', 14.3, 12.5, 0.9, 0.8],
  ['dungeon', 'barrel_small_stack', 9.3, 7.5, 0.5, 0.9],
  ['dungeon', 'sword_shield', 24.7, 11.1, -0.6, 0.8],
  // ── the village: pumpkins by the doors, banners, signposts, a rail on the bridge ──
  ['halloween', 'pumpkin_orange', 2.3, 5.4, 0.5, 0.9],
  ['halloween', 'pumpkin_orange', 2.9, 5.7, 2.1, 0.6],
  ['halloween', 'pumpkin_orange', 20.4, 6.6, 1, 0.9],
  ['halloween', 'pumpkin_orange', 15.6, 7.1, 3, 0.6],
  ['halloween', 'pumpkin_orange', 6.6, 16.6, 0.2, 0.9],
  ['halloween', 'pumpkin_orange', 6.9, 17.1, 2.4, 0.6],
  ['platformer', 'flag_A_red', 11.1, 8.3, 0.4, 0.8],
  ['platformer', 'flag_C_blue', 12.9, 8.3, -0.4, 0.8],
  ['platformer', 'flag_B_green', 9.4, 14.4, 0.2, 0.7],
  ['platformer', 'signage_arrow_stand_yellow', 28.7, 11.0, 0.6, 0.7],
  ['platformer', 'signage_arrow_stand_yellow', 14.3, 12.2, -2.4, 0.7],
  ['platformer', 'sign', 21.6, 12.6, 0.3, 0.7],
  ['halloween', 'lantern_standing', 25.4, 10.4, 0, 1],
  ['halloween', 'lantern_standing', 28.4, 13.6, 0, 1],
  // ── the wilds: a camp with lanterns, the thorn gate, the graveyard by the lair ──
  ['halloween', 'lantern_standing', 34.3, 4.5, 0, 1],
  ['dungeon', 'torch_lit', 36.5, 5.1, 0, 0.9],
  ['dungeon', 'torch_lit', 44.2, 11.3, 0, 0.9],
  ['dungeon', 'torch_lit', 46.7, 12.6, 0, 0.9],
  ['halloween', 'lantern_standing', 38.3, 10.3, 0, 1],
  ['halloween', 'lantern_standing', 38.3, 13.7, 0, 1],
  ['halloween', 'gravestone', 43.8, 10.4, 0.3, 1.1],
  ['halloween', 'grave_A', 46.4, 10.6, -0.4, 1],
  ['halloween', 'gravemarker_A', 43.4, 13.5, 0.8, 1],
  ['halloween', 'skull', 44.6, 13.4, 1.3, 1],
  ['halloween', 'bone_A', 46.1, 13.8, 0.2, 1],
  ['halloween', 'ribcage', 47.3, 12.2, 1.9, 1],
  ['halloween', 'coffin', 45.2, 9.3, 0.5, 1],
  ['halloween', 'fence_broken', 42.8, 11.6, R / 2, 1],
  ['halloween', 'pumpkin_orange_jackolantern', 43.6, 11.6, 0.9, 0.7],
];

export function buildDecor(): Container3D {
  const root = new Container3D();
  for (const [pack, name, x, z, ry = 0, s = 1] of DECOR) {
    const m = kayProp(pack, name);
    if (!m) continue;
    m.position.set(x, groundHeight(x, z), z);
    m.rotation.set(0, ry, 0);
    m.scale.set(s, s, s);
    root.addChild(m);
  }
  return root;
}
