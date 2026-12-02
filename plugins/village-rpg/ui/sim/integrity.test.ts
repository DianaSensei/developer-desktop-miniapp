import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { CONTENT as C } from './content';
import { ACHIEVEMENTS, achievementDone, markAchieved } from './achievements';
import { newVillage } from './village';
import { buildVillage } from '../game/world';
import tasksJson from '../content/tasks.json';

const DIR = join(__dirname, '../content');
const KEY = /^(seed|crop|res|mat|food|gear|tool|fish|farm|animal):[A-Za-z0-9_]+(:[123])?$/;

/** Every item-key-looking string in a content file, with where it was found. */
function keysIn(o: unknown, where: string, out: [string, string][]): void {
  if (Array.isArray(o)) o.forEach((v) => keysIn(v, where, out));
  else if (o && typeof o === 'object')
    for (const [k, v] of Object.entries(o)) {
      if (KEY.test(k)) out.push([k, where]);
      keysIn(v, `${where}/${k}`, out);
    }
  else if (typeof o === 'string' && KEY.test(o)) out.push([o, where]);
}

describe('content cross-references', () => {
  it('every item named in any content file exists', () => {
    const found: [string, string][] = [];
    for (const f of readdirSync(DIR).filter((n) => n.endsWith('.json') && n !== 'goods.json')) keysIn(JSON.parse(readFileSync(join(DIR, f), 'utf8')), f, found);
    const bad = found.filter(([k]) => {
      const [p, id] = k.split(':');
      if (p === 'seed' || p === 'crop') return !C.cropById.has(id);
      return !C.goods.has(k);
    });
    expect(bad).toEqual([]);
  });

  it('daily and weekly tasks listen to real events', () => {
    const src = readFileSync(join(__dirname, 'village.ts'), 'utf8');
    const events = new Set([...src.matchAll(/\| \{ type: '(\w+)'/g)].map((m) => m[1]));
    const t = tasksJson as { daily: { id: string; on: string }[]; weekly: { id: string; on: string }[] };
    expect([...t.daily, ...t.weekly].filter((d) => !events.has(d.on)).map((d) => d.id)).toEqual([]);
  });
});

describe('achievements', () => {
  const W = buildVillage();
  it('stay earned after the progress is lost', () => {
    const s = newVillage(C, W.parcels, 3, 1_000, W.nodes);
    const gold = ACHIEVEMENTS.find((a) => a.check.kind === 'gold');
    expect(gold).toBeTruthy();
    s.gold = (gold!.check as { n: number }).n;
    markAchieved(s, C);
    expect(s.achieved?.[gold!.id]).toBe(true);
    s.gold = 0;
    expect(achievementDone(s, gold!, C)).toBe(false);
    markAchieved(s, C);
    expect(s.achieved?.[gold!.id]).toBe(true);
  });
});
