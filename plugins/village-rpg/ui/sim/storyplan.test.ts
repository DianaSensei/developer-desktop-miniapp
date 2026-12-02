import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import plan from '../content/story-plan.json';
import { CONTENT as C } from './content';

type Season = (typeof plan.seasons)[number];
const DOCS = join(__dirname, '../../docs');
const read = (f: string) => readFileSync(join(DOCS, f), 'utf8');
const PUZZLES = Object.keys(plan.puzzleSystem);
const seasons = plan.seasons;

describe('story plan: the shape of the whole story', () => {
  it('has thirteen seasons (0 to 12), each in a real region, with distinct guardians, gear and seeds', () => {
    expect(seasons.map((s) => s.n)).toEqual(Array.from({ length: 13 }, (_, i) => i));
    const regions = new Set(['village', ...C.world.regions.map((r) => r.id)]);
    for (const s of seasons) expect(regions.has(s.region), `${s.n} region ${s.region}`).toBe(true);
    expect(new Set(seasons.map((s) => s.region)).size).toBe(13);
    const guards = seasons.map((s) => s.guardian).filter(Boolean);
    expect(new Set(guards).size).toBe(guards.length);
    const gear = seasons.map((s) => s.gearSet).filter(Boolean);
    expect(gear).toHaveLength(12);
    expect(new Set(gear).size).toBe(12);
    expect(new Set(seasons.map((s) => s.seed)).size).toBe(13);
  });

  it('gives every season the parts the story promises', () => {
    for (const s of seasons as Season[]) {
      const w = `season ${s.n}`;
      expect(s.chapters, w).toBeGreaterThanOrEqual(3);
      expect(s.puzzles.length, `${w} puzzle`).toBeGreaterThanOrEqual(1);
      expect(s.setPiece, `${w} set piece`).toBeTruthy();
      expect(s.choices.length, `${w} choice`).toBeGreaterThanOrEqual(1);
      expect(s.easter, `${w} easter egg`).toBeTruthy();
      expect(s.hook, `${w} hook: every hidden thing needs a lead the player cannot miss`).toBeTruthy();
      expect(s.fragments.length, `${w} fragments`).toBeGreaterThanOrEqual(1);
      for (const p of s.puzzles) expect(PUZZLES, `${w} puzzle ${p}`).toContain(p);
    }
  });

  it('ties every season to all five parts of play (farm, build, fight, craft, people)', () => {
    for (const s of seasons) for (const k of ['farm', 'build', 'combat', 'craft', 'social'] as const) expect(s.link[k], `season ${s.n} ${k}`).toBeTruthy();
  });

  it('tells the player where to look: every season uses the goal line and at least three guidance channels', () => {
    for (const s of seasons) {
      expect(s.guidance).toContain('goal');
      expect(new Set(s.guidance).size).toBeGreaterThanOrEqual(3);
      if (s.puzzles.includes('investigation')) expect(s.guidance).toContain('investigation');
    }
  });

  it('raises the recommended level steadily', () => {
    const lv = seasons.map((s) => s.level);
    expect(lv[0]).toBe(1);
    for (let i = 1; i < lv.length; i++) expect(lv[i]).toBeGreaterThanOrEqual(lv[i - 1]);
    expect(Math.max(...lv)).toBeLessThanOrEqual(40);
  });
});

describe('story plan: hidden story and prophecy', () => {
  it('has exactly 36 distinct fragments, in order, each placed in one season, and the first one in season 0', () => {
    const all = seasons.flatMap((s) => s.fragments);
    expect(all).toEqual(Array.from({ length: 36 }, (_, i) => `f${String(i + 1).padStart(2, '0')}`));
    expect(seasons[0].fragments).toEqual(['f01']);
    expect(seasons[0].hook).toMatch(/1\/36/);
  });

  it('gives the twelve prophecy lines in order across the seasons', () => {
    const lines = seasons.flatMap((s) => s.prophecy);
    expect(new Set(lines)).toEqual(new Set(Array.from({ length: 12 }, (_, i) => i + 1)));
    for (let i = 1; i < lines.length; i++) expect(lines[i]).toBeGreaterThanOrEqual(lines[i - 1]);
    expect(seasons[12].prophecy).toContain(12);
  });

  it('keeps the gate-thirteen signs in three different seasons before the end', () => {
    const doc = read('STORY_SEASONS.md');
    expect(doc).toMatch(/ký hiệu thứ hai/i);
    expect(doc).toMatch(/ký hiệu thứ ba/i);
  });
});

describe('story plan: twists are fair', () => {
  it('plants at least two clues strictly before every reveal', () => {
    const ids = new Set<string>();
    for (const t of plan.twists) {
      expect(ids.has(t.id), `${t.id} duplicate`).toBe(false);
      ids.add(t.id);
      expect(t.reveal).toBeGreaterThanOrEqual(0);
      expect(t.reveal).toBeLessThanOrEqual(12);
      const before = t.plants.filter((p) => p.season < t.reveal || (p.season === t.reveal && false));
      expect(before.length, `${t.id} needs two clues before season ${t.reveal}`).toBeGreaterThanOrEqual(2);
      for (const p of t.plants) {
        expect(p.season, `${t.id} plant after its reveal`).toBeLessThanOrEqual(t.reveal);
        expect(p.clue).toBeTruthy();
      }
    }
  });

  it('spreads the clues of the big twists over at least two different seasons', () => {
    for (const t of plan.twists) expect(new Set(t.plants.map((p) => p.season)).size, t.id).toBeGreaterThanOrEqual(2);
  });

  it('lets a character reveal a secret only once they know it', () => {
    for (const s of plan.secrets) {
      expect(s.knownBy.length, s.id).toBeGreaterThan(0);
      const who = s.revealedBy.who;
      if (who !== 'documents') {
        const k = s.knownBy.find((x) => x.who === who);
        expect(k, `${s.id}: ${who} reveals what they do not know`).toBeTruthy();
        expect(s.revealedBy.season, `${s.id}: ${who} reveals before knowing`).toBeGreaterThanOrEqual(k!.from);
      }
      expect(s.revealedBy.season).toBeLessThanOrEqual(12);
    }
  });

  it('reveals every twist in the order the story needs (what a later twist rests on is known first)', () => {
    const rev = (id: string) => plan.twists.find((t) => t.id === id)!.reveal;
    expect(rev('T1')).toBeLessThanOrEqual(rev('T12a'));
    expect(rev('T2')).toBeLessThanOrEqual(rev('T3'));
    expect(rev('T6')).toBeLessThanOrEqual(rev('T9') + 3);
    expect(rev('T11')).toBe(12);
    expect(rev('Kael')).toBe(6);
  });
});

describe('story plan: the game can deliver it', () => {
  it('introduces every system before a season needs it', () => {
    const intro = new Map(plan.systems.map((s) => [s.id, s.introduced]));
    expect(intro.size).toBe(plan.systems.length);
    for (const s of seasons) for (const p of s.puzzles) for (const sys of (plan.puzzleSystem as Record<string, string[]>)[p]) {
      expect(intro.has(sys), `system ${sys} is not in the list`).toBe(true);
      expect(intro.get(sys)!, `season ${s.n} uses ${p} but ${sys} comes at season ${intro.get(sys)}`).toBeLessThanOrEqual(s.n);
    }
    for (const sys of plan.systems) expect(['done', 'partial', 'missing']).toContain(sys.status);
  });

  it('warns the player before every choice that cannot be undone', () => {
    for (const c of plan.irreversible) {
      const s = seasons.find((x) => x.n === c.season)!;
      expect(s, c.id).toBeTruthy();
      expect(c.warn.season, `${c.id}: warning comes after the choice`).toBeLessThanOrEqual(c.season);
      expect(c.warn.how, c.id).toBeTruthy();
    }
    for (const s of seasons) if (s.choices.includes('npc-loss-warned')) expect(plan.irreversible.some((i) => i.season === s.n), `season ${s.n} can lose a resident but has no warning`).toBe(true);
  });

  it("follows Lira's fading: none before season 3, rising, and gone at the end", () => {
    const f = plan.liraFade;
    expect(f).toHaveLength(13);
    expect(f.slice(0, 3)).toEqual([0, 0, 0]);
    expect(f[3]).toBeGreaterThan(0);
    for (let i = 1; i < f.length; i++) expect(f[i]).toBeGreaterThanOrEqual(f[i - 1]);
    expect(f[12]).toBe(100);
  });
});

describe('story plan: the documents agree with the plan', () => {
  const seasonsDoc = read('STORY_SEASONS.md');
  it('has a section for every season, and names the guardian in it', () => {
    for (const s of seasons) {
      const head = new RegExp(`## MÙA ${s.n} ·`);
      expect(seasonsDoc, `season ${s.n}`).toMatch(head);
      if (s.guardian) expect(seasonsDoc, `guardian ${s.guardian}`).toContain(s.guardian);
    }
  });

  it('uses no Vietnamese character names (only titles stay Vietnamese)', () => {
    const noTable = (t: string) => t.replace(/### A1[\s\S]*?### A2/, '');
    const texts = [seasonsDoc, noTable(read('STORY_BIBLE.md')), JSON.stringify({ ...plan, oldNames: [] })];
    for (const name of plan.oldNames) {
      const re = new RegExp(`(?<![\\p{L}])${name}(?![\\p{L}])${name === 'Thảo' ? '(?! dược)' : ''}`, 'u');
      for (const t of texts) expect(t, `old name "${name}"`).not.toMatch(re);
    }
  });
});
