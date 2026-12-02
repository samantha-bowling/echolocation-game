import { describe, it, expect } from 'vitest';
import {
  calculateScore,
  canProgressToNextLevel,
  getRank,
  getRankColor,
  getRankThresholds,
  getProgressToNextRank,
  generateStrategicTips,
  PROGRESSION_RANKS,
  RANK_THRESHOLDS_NORMAL,
  RANK_THRESHOLDS_CHALLENGE,
} from '../scoring';

describe('calculateScore', () => {
  it('never gives negative ping efficiency when bonus pings are used', () => {
    // 3 base pings + 2 from a boon = 5 available, all 5 used
    const withBoonTotal = calculateScore(80, 5, 5, 20, 2);
    expect(withBoonTotal.components.pingEfficiencyBonus).toBe(0);

    // Even if a caller passes the base total by mistake, it clamps at 0
    const wrongTotal = calculateScore(80, 5, 3, 20, 2);
    expect(wrongTotal.components.pingEfficiencyBonus).toBeGreaterThanOrEqual(0);
  });

  it('rewards unused pings proportionally', () => {
    const result = calculateScore(80, 1, 4, 20, 1);
    expect(result.components.pingEfficiencyBonus).toBe(150); // 3/4 of 200
  });

  it('only scores time in challenge mode', () => {
    expect(calculateScore(80, 2, 4, 5, 1, 0, undefined, false, 'normal').components.timeScore).toBe(0);
    expect(calculateScore(80, 2, 4, 5, 1, 0, undefined, false, 'challenge').components.timeScore).toBe(200);
  });

  it('applies time-penalty boons to penalties only', () => {
    const slow = (mult: number) =>
      calculateScore(80, 2, 4, 95, 2, 0, undefined, false, 'challenge', mult).components.timeScore;
    expect(slow(1)).toBe(-200);
    expect(slow(0.4)).toBe(-80);
    expect(slow(0)).toBe(0);

    // A fast time's bonus is untouched by the multiplier
    const fast = calculateScore(80, 2, 4, 5, 2, 0, undefined, false, 'challenge', 0);
    expect(fast.components.timeScore).toBe(200);
  });

  it('gives a replay bonus only for limited replays', () => {
    expect(calculateScore(80, 2, 4, 20, 2, 1, 3).components.replayBonus).toBe(150);
    expect(calculateScore(80, 2, 4, 20, 1, 0, -1).components.replayBonus).toBe(0);
  });

  it('applies the hint penalty after chapter 1 only', () => {
    expect(calculateScore(80, 2, 4, 20, 1, 0, undefined, true).components.hintPenalty).toBe(0);
    expect(calculateScore(80, 2, 4, 20, 2, 0, undefined, true).components.hintPenalty).toBe(-100);
  });
});

describe('ranks', () => {
  it('uses the threshold table for the difficulty', () => {
    expect(getRankThresholds('normal')).toBe(RANK_THRESHOLDS_NORMAL);
    expect(getRankThresholds('challenge')).toBe(RANK_THRESHOLDS_CHALLENGE);
    expect(getRank(860, 'normal')).toBe('S');
    expect(getRank(860, 'challenge')).toBe('A');
  });

  it('lets every B-or-better rank progress on regular levels', () => {
    for (const rank of PROGRESSION_RANKS) {
      expect(canProgressToNextLevel(rank, false)).toBe(true);
    }
    for (const rank of ['C+', 'C', 'C-', 'D']) {
      expect(canProgressToNextLevel(rank, false)).toBe(false);
    }
  });

  it('requires A or better on boss levels', () => {
    expect(canProgressToNextLevel('A', true)).toBe(true);
    expect(canProgressToNextLevel('A-', true)).toBe(false);
    expect(canProgressToNextLevel('B+', true)).toBe(false);
  });

  it('colors every rank by its letter (no minus ranks fall through to red)', () => {
    expect(getRankColor('A-').text).toBe(getRankColor('A').text);
    expect(getRankColor('S-').text).toBe(getRankColor('S').text);
    expect(getRankColor('C-').text).toBe(getRankColor('C').text);
    expect(getRankColor('D').text).toContain('red');
  });

  it('computes progress against the same difficulty table', () => {
    // Normal: A is 650, A+ is 725 -> 700 is two thirds of the way
    expect(getProgressToNextRank(700, 'A', 'normal')).toBeCloseTo(66.67, 1);
    // Challenge: A is 850, A+ is 925 -> 875 is one third
    expect(getProgressToNextRank(875, 'A', 'challenge')).toBeCloseTo(33.33, 1);
  });
});

describe('generateStrategicTips', () => {
  it('skips time tips when time is not scored', () => {
    const score = calculateScore(80, 2, 4, 50, 1);
    const tips = generateStrategicTips(score, 80, 2, 4, 50, false);
    expect(tips.some(t => /second|faster/i.test(t))).toBe(false);
  });
});
