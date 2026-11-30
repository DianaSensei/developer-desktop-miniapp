/**
 * Balance guard rails, checked by simulation on every test run. They encode
 * design intent from the GDD, not exact numbers, so content can be tuned
 * freely as long as the game keeps its promises. `npm run sim` prints the
 * full table.
 */
import { describe, expect, it } from 'vitest';
import { CONTENT } from './content';
import { checkIns, formatReport, SCHEDULES, simulate } from './simulate';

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

  it('the starter plot\'s rent stays a modest share of even a 2-hourly player\'s income', () => {
    const r = by('Ghé 2 phút mỗi 2 giờ');
    const rent = CONTENT.rules.land.starterRentPerSeason;
    const seasons = 540 / 120;
    const incomePerSeason = (r.netGold + rent * seasons) / seasons; // before rent
    expect(rent / incomePerSeason).toBeLessThan(0.35);
  });

  it('beacon stage 1 is lit within about 2–4 hours of check-ins every 30 min, residents helping', () => {
    const r = by('Ghé 2 phút mỗi 30 phút');
    expect(r.beaconLit).not.toBeNull();
    expect(r.beaconLit!).toBeGreaterThanOrEqual(120);
    expect(r.beaconLit!).toBeLessThanOrEqual(240);
  });

  it('the player, not the residents, does most of the work on the beacon (60–90%)', () => {
    const r = by('Ghé 2 phút mỗi 30 phút');
    expect(r.playerShare).toBeGreaterThan(0.6);
    expect(r.playerShare).toBeLessThan(0.9);
  });

  it('the market rewards variety: choosing crops by price earns ≥10% more than planting only turnips', () => {
    const day = checkIns('mỗi 30 phút', 30, 2, 540);
    const varied = simulate(CONTENT, day, { gather: false }).netGold; // no beacon spending in this comparison
    const mono = simulate(CONTENT, day, { gather: false, fixedCrop: 'turnip' }).netGold;
    if (process.env.SIM_REPORT) console.log(`Đa dạng ${varied} vàng · chỉ củ cải ${mono} vàng`);
    expect(varied).toBeGreaterThan(mono * 1.1);
  });

  it('stamina paces play without blocking a 4×4 plot most of the time', () => {
    for (const r of reports) expect(r.staminaBlocked).toBeLessThan(0.25);
  });
});
