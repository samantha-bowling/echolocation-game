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
  SPARE_PING_BONUS,
  calculateTimeScore,
} from '../scoring';
import type { GuessResult } from '../distance';

const guessAt = (accuracy: number, hit = accuracy === 100, bullseye = false): GuessResult =>
  ({ accuracy, hit, bullseye, missDistance: hit ? 0 : 10 });

describe('calculateScore', () => {
  it('makes landing on the contact the core of the score', () => {
    const miss = calculateScore(guessAt(90), { pingsUsed: 4, totalPings: 4, timeSeconds: 20 });
    const hit = calculateScore(guessAt(100), { pingsUsed: 4, totalPings: 4, timeSeconds: 20 });
    const bullseye = calculateScore(guessAt(100, true, true), { pingsUsed: 4, totalPings: 4, timeSeconds: 20 });
    expect(miss.total).toBe(540);
    expect(hit.total).toBe(800);
    expect(bullseye.total).toBe(900);
  });

  it('pays a little for spare pings, never enough to beat listening', () => {
    const spare = calculateScore(guessAt(80), { pingsUsed: 1, totalPings: 5, timeSeconds: 20 });
    expect(spare.components.sparePingBonus).toBe(4 * SPARE_PING_BONUS);
    // Four spare pings are worth less than the accuracy one good ping buys
    const usedThem = calculateScore(guessAt(100), { pingsUsed: 5, totalPings: 5, timeSeconds: 20 });
    expect(usedThem.total).toBeGreaterThan(spare.total);
  });

  it('never gives a negative spare-ping bonus, and none for unlimited pings', () => {
    expect(calculateScore(guessAt(80), { pingsUsed: 5, totalPings: 3, timeSeconds: 20 }).components.sparePingBonus).toBe(0);
    expect(calculateScore(guessAt(80), { pingsUsed: 2, totalPings: Infinity, timeSeconds: 20 }).components.sparePingBonus).toBe(0);
  });

  it('only scores time in challenge mode (or a timed custom game)', () => {
    const base = { pingsUsed: 2, totalPings: 4, timeSeconds: 10 };
    expect(calculateScore(guessAt(80), base).components.timeScore).toBe(0);
    expect(calculateScore(guessAt(80), { ...base, difficulty: 'challenge' }).components.timeScore).toBe(75);
    expect(calculateScore(guessAt(80), { ...base, timed: true }).components.timeScore).toBe(75);
  });

  it('scores time: +150 down to 0 by 20s, flat to 60s, then -3/s', () => {
    expect(calculateTimeScore(0)).toBe(150);
    expect(calculateTimeScore(20)).toBe(0);
    expect(calculateTimeScore(60)).toBe(0);
    expect(calculateTimeScore(100)).toBe(-120);
  });

  it('applies time-penalty boons to penalties only', () => {
    const at = (timeSeconds: number, timePenaltyMultiplier: number) => calculateScore(guessAt(80), {
      pingsUsed: 2, totalPings: 4, timeSeconds, difficulty: 'challenge', timePenaltyMultiplier,
    }).components.timeScore;
    expect(at(100, 1)).toBe(-120);
    expect(at(100, 0.4)).toBe(-48);
    expect(at(100, 0)).toBe(0);
    expect(at(10, 0)).toBe(75);
  });

  it('gives a replay bonus only for limited replays', () => {
    const base = { pingsUsed: 2, totalPings: 4, timeSeconds: 20 };
    expect(calculateScore(guessAt(80), { ...base, replaysUsed: 1, replaysAvailable: 3 }).components.replayBonus).toBe(50);
    expect(calculateScore(guessAt(80), { ...base, replaysAvailable: -1 }).components.replayBonus).toBe(0);
  });

  it('applies the hint penalty after chapter 1 only', () => {
    const base = { pingsUsed: 2, totalPings: 4, timeSeconds: 20, hintUsed: true };
    expect(calculateScore(guessAt(80), { ...base, chapter: 1 }).components.hintPenalty).toBe(0);
    expect(calculateScore(guessAt(80), { ...base, chapter: 2 }).components.hintPenalty).toBe(-150);
  });
});

describe('ranks', () => {
  it('uses the threshold table for the difficulty', () => {
    expect(getRankThresholds('normal')).toBe(RANK_THRESHOLDS_NORMAL);
    expect(getRankThresholds('challenge')).toBe(RANK_THRESHOLDS_CHALLENGE);
    expect(getRank(860, 'normal')).toBe('S-');
    expect(getRank(860, 'challenge')).toBe('A');
    expect(getRank(800, 'normal')).toBe('A');
    expect(getRank(500, 'normal')).toBe('B');
    expect(getRank(550, 'challenge')).toBe('B');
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
    // Normal: A is 800, A+ is 830 -> 810 is one third of the way
    expect(getProgressToNextRank(810, 'A', 'normal')).toBeCloseTo(33.33, 1);
    // Challenge: A is 850, A+ is 880 -> 870 is two thirds
    expect(getProgressToNextRank(870, 'A', 'challenge')).toBeCloseTo(66.67, 1);
  });
});

describe('generateStrategicTips', () => {
  it('tells you to spend pings after a miss with pings left', () => {
    const score = calculateScore(guessAt(85), { pingsUsed: 1, totalPings: 4, timeSeconds: 20 });
    expect(generateStrategicTips(score, guessAt(85), 1, 4, 20, false)[0]).toMatch(/spend your pings/i);
  });

  it('skips time tips when time is not scored', () => {
    const score = calculateScore(guessAt(80), { pingsUsed: 2, totalPings: 4, timeSeconds: 90 });
    const tips = generateStrategicTips(score, guessAt(80), 2, 4, 90, false);
    expect(tips.some(t => /second|faster/i.test(t))).toBe(false);
  });
});
