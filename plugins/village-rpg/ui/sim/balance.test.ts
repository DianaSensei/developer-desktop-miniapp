/**
 * Balance guard rails, checked by simulation on every test run. They encode
 * design intent from the GDD, not exact numbers, so content can be tuned
 * freely as long as the game keeps its promises. `npm run sim` prints the
 * full table.
 */
import { describe, expect, it } from 'vitest';
import { CONTENT } from './content';
import { formatReport, SCHEDULES, simulate } from './simulate';

const reports = SCHEDULES.map((s) => simulate(CONTENT, s));
const by = (name: string) => reports.find((r) => r.schedule === name)!;

if (process.env.SIM_REPORT) console.log(`\nBalance report (spring, 4×4 plot)\n\n${formatReport(reports)}\n`);

describe('balance (GDD intent)', () => {
  it('pillar 1: even a 2-minute check-in every 2 hours makes progress', () => {
    expect(by('Ghé 2 phút mỗi 2 giờ').netGold).toBeGreaterThan(0);
  });

  it('busy players are not punished too hard: checking in every 30 min earns at least 35% of non-stop play', () => {
    expect(by('Ghé 2 phút mỗi 30 phút').netGold / by('Chơi liên tục 9 giờ').netGold).toBeGreaterThan(0.35);
  });

  it('playing more still pays: non-stop play out-earns check-ins', () => {
    expect(by('Chơi liên tục 9 giờ').netGold).toBeGreaterThan(by('Ghé 2 phút mỗi 30 phút').netGold);
  });

  it('beacon stage 1 (600 gold) takes about 1.5–3 hours of a day with check-ins every 30 min', () => {
    const t = by('Ghé 2 phút mỗi 30 phút').goldMilestones[600];
    expect(t).not.toBeNull();
    expect(t!).toBeGreaterThanOrEqual(90);
    expect(t!).toBeLessThanOrEqual(180);
  });

  it('rent (100 gold per 2-hour season) stays a modest share of a busy player\'s income', () => {
    const perSeason = (by('Ghé 2 phút mỗi 2 giờ').netGold / 540) * 120;
    expect(100 / perSeason).toBeLessThan(0.5);
  });

  it('beacon stage 1 materials (40 planks, 30 stone, 600 gold) take about 2–4 hours with check-ins every 30 min', () => {
    const t = by('Ghé 2 phút mỗi 30 phút').beaconReady;
    expect(t).not.toBeNull();
    expect(t!).toBeGreaterThanOrEqual(120);
    expect(t!).toBeLessThanOrEqual(240);
  });

  it('stamina paces play without blocking a 4×4 plot most of the time', () => {
    for (const r of reports) expect(r.staminaBlocked).toBeLessThan(0.25);
  });
});
