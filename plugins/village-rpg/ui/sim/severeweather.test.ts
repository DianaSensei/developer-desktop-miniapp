import { describe, expect, it } from 'vitest';
import { CONTENT as C } from './content';
import { hazardOn } from './hazards';
import { weatherFor } from './weather';

describe('thunderstorms and blizzards', () => {
  const days = C.rules.time.daysPerSeason;
  const seasonOf = (d: number) => Math.floor(d / days) % 4;
  const count = (seed: number, f: (w: ReturnType<typeof weatherFor>, season: number) => boolean) => {
    let n = 0;
    for (let d = 0; d < days * 4 * 6; d++) if (f(weatherFor(seed, d, seasonOf(d), C.rules), seasonOf(d))) n++;
    return n;
  };

  it('thunderstorms come in spring to autumn, blizzards only in winter, and both are precipitation', () => {
    for (const seed of [1, 7, 42]) {
      expect(count(seed, (w) => w.severe === 'storm')).toBeGreaterThan(0);
      expect(count(seed, (w) => w.severe === 'blizzard')).toBeGreaterThan(0);
      expect(count(seed, (w, s) => w.severe === 'storm' && s === 3)).toBe(0);
      expect(count(seed, (w, s) => w.severe === 'blizzard' && s !== 3)).toBe(0);
      expect(count(seed, (w) => w.severe !== null && w.sky !== 'rain')).toBe(0);
    }
  });

  it('a blizzard day brings the blizzard incident (cold, crop loss) and a storm day the storm one', () => {
    let blizzard = 0;
    let storm = 0;
    for (let d = 0; d < days * 4 * 6; d++) {
      const w = weatherFor(7, d, seasonOf(d), C.rules);
      const h = hazardOn(7, d, C);
      if (w.severe === 'blizzard' && h?.id === 'blizzard') blizzard++;
      if (w.severe === 'storm' && h?.id === 'storm') storm++;
      if (h?.id === 'blizzard') expect(w.severe).toBe('blizzard');
      if (h?.id === 'storm') expect(w.severe).toBe('storm');
    }
    expect(blizzard).toBeGreaterThan(0);
    expect(storm).toBeGreaterThan(0);
  });
});
