/**
 * KayKit models (CC0, Kay Lousberg, www.kaylousberg.com): six adventurers on one
 * skeleton, a shared set of clips, weapons, and nature and resource props. The
 * plugin is a single file, so the GLBs are inlined as data URLs; `tools/build_kay_assets.py`
 * packs them from the original archives.
 *
 * The clips come from another file than the characters, and pixi names a track by
 * node index, which differs between files. We rename every track to its bone's name
 * once, so any clip plays on any character.
 */
import { AnimationPlayer, Container3D, Mesh3D, Model3D, type Scene3DSource } from '@pixi/3d';
import { Assets } from 'pixi.js';
import animUrl from './kay/anim.glb?inline';
import barbarianUrl from './kay/Barbarian.glb?inline';
import dungeonUrl from './kay/dungeon.glb?inline';
import skMageUrl from './kay/Skeleton_Mage.glb?inline';
import skMinionUrl from './kay/Skeleton_Minion.glb?inline';
import skRogueUrl from './kay/Skeleton_Rogue.glb?inline';
import skWarriorUrl from './kay/Skeleton_Warrior.glb?inline';
import halloweenUrl from './kay/halloween.glb?inline';
import knightUrl from './kay/Knight.glb?inline';
import mageUrl from './kay/Mage.glb?inline';
import natureUrl from './kay/nature.glb?inline';
import platformerUrl from './kay/platformer.glb?inline';
import rangerUrl from './kay/Ranger.glb?inline';
import resourcesUrl from './kay/resources.glb?inline';
import rogueHoodedUrl from './kay/Rogue_Hooded.glb?inline';
import rogueUrl from './kay/Rogue.glb?inline';
import weaponsUrl from './kay/weapons.glb?inline';

export type KayChar = 'Knight' | 'Mage' | 'Barbarian' | 'Rogue' | 'Rogue_Hooded' | 'Ranger' | 'Skeleton_Mage' | 'Skeleton_Minion' | 'Skeleton_Rogue' | 'Skeleton_Warrior';
const CHAR_URLS: Record<KayChar, string> = { Skeleton_Mage: skMageUrl, Skeleton_Minion: skMinionUrl, Skeleton_Rogue: skRogueUrl, Skeleton_Warrior: skWarriorUrl, Knight: knightUrl, Mage: mageUrl, Barbarian: barbarianUrl, Rogue: rogueUrl, Rogue_Hooded: rogueHoodedUrl, Ranger: rangerUrl };

interface Loaded {
  chars: Record<string, Scene3DSource>;
  anim: Scene3DSource;
  weapons: Scene3DSource;
  nature: Scene3DSource;
  resources: Scene3DSource;
  halloween: Scene3DSource;
  platformer: Scene3DSource;
  dungeon: Scene3DSource;
}
let loaded: Loaded | null = null;
let loading: Promise<boolean> | null = null;

/** Reads the node names out of a GLB held as a data URL. */
function nodeNames(dataUrl: string): string[] {
  const bin = atob(dataUrl.slice(dataUrl.indexOf(',') + 1));
  const len = bin.charCodeAt(12) | (bin.charCodeAt(13) << 8) | (bin.charCodeAt(14) << 16) | (bin.charCodeAt(15) << 24);
  const text = bin.slice(20, 20 + len);
  return (JSON.parse(text).nodes as { name?: string }[]).map((n) => n.name ?? '');
}

/** Loads every KayKit file once. Resolves false (and the game keeps its own models) if anything fails. */
export function loadKay(): Promise<boolean> {
  if (loaded) return Promise.resolve(true);
  loading ??= (async () => {
    try {
      const load = (u: string) => Assets.load<Scene3DSource>({ src: u, alias: u.slice(0, 80) + u.length });
      const [anim, weapons, nature, resources, halloween, platformer, dungeon] = await Promise.all([load(animUrl), load(weaponsUrl), load(natureUrl), load(resourcesUrl), load(halloweenUrl), load(platformerUrl), load(dungeonUrl)]);
      const names = nodeNames(animUrl);
      for (const a of Object.values(anim.animations)) {
        for (const t of a.tracks) {
          const [id, ...rest] = String(t.label).split('.');
          const k = Number.parseInt(id, 10);
          if (!Number.isNaN(k) && names[k]) t.label = `${names[k]}.${rest.join('.')}`;
        }
      }
      const chars: Record<string, Scene3DSource> = {};
      for (const [k, u] of Object.entries(CHAR_URLS)) chars[k] = await load(u);
      loaded = { chars, anim, weapons, nature, resources, halloween, platformer, dungeon };
      return true;
    } catch (e) {
      console.warn('KayKit models unavailable, using built-in figures', e);
      return false;
    }
  })();
  return loading;
}
export const kayReady = (): boolean => loaded !== null;

export type KayPack = 'weapons' | 'nature' | 'resources' | 'halloween' | 'platformer' | 'dungeon';
/** One model of a pack (each is a scene named after the model). */
export function kayProp(pack: KayPack, name: string, ownMaterials = false): Model3D | null {
  if (!loaded) return null;
  const source = loaded[pack];
  if (!source.scene[name]) return null;
  return new Model3D({ source, scene: name, castShadow: true, receiveShadow: true, materials: ownMaterials ? (m) => m.clone() : undefined });
}
export const kayHas = (pack: KayPack, name: string): boolean => !!loaded?.[pack].scene[name];

/** A character with the shared clips ready to play. */
export function kayCharacter(char: KayChar, tint?: number): { model: Model3D; player: AnimationPlayer } | null {
  if (!loaded) return null;
  const model = new Model3D({
    source: loaded.chars[char],
    autoUpdate: false,
    materials: tint === undefined ? undefined : (m) => m.clone({ baseColor: tint }),
  });
  const player = new AnimationPlayer({ target: model, animations: loaded.anim.animations, autoPlay: false, autoUpdate: false });
  return { model, player };
}

/** Walks a model for its first skinned mesh: its parent is the space the bones live in. */
export function skinnedMesh(root: Container3D): Mesh3D | null {
  for (const c of root.children) {
    if (c instanceof Mesh3D && c.skeleton) return c;
    if (c instanceof Container3D) {
      const r = skinnedMesh(c);
      if (r) return r;
    }
  }
  return null;
}
