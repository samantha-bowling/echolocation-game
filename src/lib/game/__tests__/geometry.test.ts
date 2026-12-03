import { describe, it, expect } from 'vitest';
import { generateTargetPosition, generatePhantomTargets, driftTarget, getTargetCenter } from '../coords';
import { calculateRoundProximity, calculateDistance, measureGuess, getArenaScale } from '../distance';
import { getCompletedChapterIds, getLevelsCompleted, type ChapterStats } from '../chapterStats';
import { getMobileArenaSize } from '@/hooks/useArenaSize';

const ARENA = { width: 800, height: 600 };

describe('generateTargetPosition', () => {
  it('keeps the same margin on every side', () => {
    let minX = Infinity, minY = Infinity, maxRight = -Infinity, maxBottom = -Infinity;
    for (let i = 0; i < 2000; i++) {
      const t = generateTargetPosition(ARENA, 100);
      minX = Math.min(minX, t.position.x);
      minY = Math.min(minY, t.position.y);
      maxRight = Math.max(maxRight, t.position.x + t.size);
      maxBottom = Math.max(maxBottom, t.position.y + t.size);
    }
    expect(minX).toBeGreaterThanOrEqual(50);
    expect(minY).toBeGreaterThanOrEqual(50);
    expect(maxRight).toBeLessThanOrEqual(ARENA.width - 50);
    expect(maxBottom).toBeLessThanOrEqual(ARENA.height - 50);
  });

  it('still fits tiny arenas', () => {
    const t = generateTargetPosition({ width: 120, height: 120 }, 100);
    expect(t.position.x).toBeGreaterThanOrEqual(0);
    expect(t.position.x + t.size).toBeLessThanOrEqual(120);
  });
});

describe('driftTarget', () => {
  it('moves by the requested distance when not clamped', () => {
    const start = { position: { x: 300, y: 200 }, size: 80 };
    const moved = driftTarget(start, ARENA, 30, 50, () => 0); // angle 0 = right
    expect(moved.position).toEqual({ x: 330, y: 200 });
  });

  it('never leaves the arena margins', () => {
    let t = { position: { x: 60, y: 60 }, size: 80 };
    for (let i = 0; i < 500; i++) {
      t = driftTarget(t, ARENA, 40);
      expect(t.position.x).toBeGreaterThanOrEqual(50);
      expect(t.position.y).toBeGreaterThanOrEqual(50);
      expect(t.position.x + t.size).toBeLessThanOrEqual(ARENA.width - 50);
      expect(t.position.y + t.size).toBeLessThanOrEqual(ARENA.height - 50);
    }
  });
});

describe('generatePhantomTargets', () => {
  it('keeps decoys away from the real target', () => {
    const real = generateTargetPosition(ARENA, 80);
    const phantoms = generatePhantomTargets(ARENA, real, 2);
    for (const p of phantoms) {
      expect(calculateDistance(getTargetCenter(p), getTargetCenter(real))).toBeGreaterThanOrEqual(150);
    }
  });
});

describe('measureGuess', () => {
  const center = { x: 400, y: 300 };

  it('is a full-accuracy hit anywhere on the contact', () => {
    const edge = measureGuess({ x: 439, y: 300 }, center, 80);
    expect(edge).toMatchObject({ accuracy: 100, hit: true, bullseye: false, missDistance: 0 });
    expect(measureGuess({ x: 410, y: 300 }, center, 80).bullseye).toBe(true);
  });

  it('falls to 0 four radii outside the rim, measured in contact radii', () => {
    // 80px contact: radius 40, falloff 160px
    expect(measureGuess({ x: 520, y: 300 }, center, 80)).toMatchObject({ accuracy: 50, hit: false, missDistance: 80 });
    expect(measureGuess({ x: 600, y: 300 }, center, 80).accuracy).toBe(0);
    // The same miss on a contact half the size scores much lower
    expect(measureGuess({ x: 480, y: 300 }, center, 40).accuracy).toBeLessThan(measureGuess({ x: 480, y: 300 }, center, 80).accuracy);
  });

  it('never rounds a miss up to 100', () => {
    expect(measureGuess({ x: 441, y: 300 }, center, 80)).toMatchObject({ accuracy: 99, hit: false });
  });

  it('counts guesses within the boosted radius as hits with a radius boon', () => {
    expect(measureGuess({ x: 446, y: 300 }, center, 80, { radiusMultiplier: 1.2 }).hit).toBe(true);
    expect(measureGuess({ x: 446, y: 300 }, center, 80).hit).toBe(false);
  });

  it('widens the falloff with a proximity boon', () => {
    const guess = { x: 520, y: 300 };
    expect(calculateRoundProximity(guess, center, 80, { proximityMultiplier: 1.15 }))
      .toBeGreaterThan(calculateRoundProximity(guess, center, 80));
  });
});

describe('getArenaScale', () => {
  it('is 1 on the desktop arena and scales phones down', () => {
    expect(getArenaScale(ARENA)).toBe(1);
    expect(getArenaScale({ width: 1200, height: 900 })).toBe(1);
    expect(getArenaScale({ width: 334, height: 418 })).toBeCloseTo(0.535, 2);
  });
});

describe('chapter stats helpers', () => {
  const stat = (completed: boolean, normal: number, challenge: number) => ({
    completed,
    normal: { levelsCompleted: normal },
    challenge: { levelsCompleted: challenge },
  }) as unknown as ChapterStats;

  it('returns real chapter ids, not list positions', () => {
    expect(getCompletedChapterIds({ 1: stat(true, 10, 0), 2: stat(false, 3, 0), 3: stat(true, 10, 10) })).toEqual([1, 3]);
  });

  it('counts levels across both difficulties', () => {
    expect(getLevelsCompleted(stat(false, 3, 7))).toBe(7);
    expect(getLevelsCompleted(undefined)).toBe(0);
  });
});

describe('getMobileArenaSize', () => {
  it('never collapses on short screens', () => {
    expect(getMobileArenaSize(390, 500).height).toBeGreaterThanOrEqual(240);
    expect(getMobileArenaSize(390, 844)).toEqual({ width: 358, height: 424 });
    expect(getMobileArenaSize(390, 844, 56)).toEqual({ width: 334, height: 418 });
  });
});
