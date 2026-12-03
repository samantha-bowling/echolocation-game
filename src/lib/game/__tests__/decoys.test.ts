import { describe, it, expect } from 'vitest';
import { getDecoyTell, createPhantomsForChapter, createCustomDecoys, getChapterConfig } from '../chapters';
import { generateTargetPosition } from '../coords';
import { getReturnShape, getTravelDelay, REAL_RETURN } from '../../audio/engine';

const ARENA = { width: 800, height: 600 };

describe('decoy giveaways by level', () => {
  it('teaches with dry decoys, then clipped, flat, and a late boss in Chapter 4', () => {
    expect(getDecoyTell(4, 31)).toBe('dry');
    expect(getDecoyTell(4, 32)).toBe('dry');
    expect(getDecoyTell(4, 33)).toBe('clipped');
    expect(getDecoyTell(4, 35)).toBe('clipped');
    expect(getDecoyTell(4, 36)).toBe('flat');
    expect(getDecoyTell(4, 39)).toBe('flat');
    expect(getDecoyTell(4, 40)).toBe('late');
  });

  it('mixes flat and late in Chapter 5, all late on the boss', () => {
    expect(getDecoyTell(5, 41, 0)).toBe('flat');
    expect(getDecoyTell(5, 41, 1)).toBe('late');
    expect(getDecoyTell(5, 50, 0)).toBe('late');
    expect(getDecoyTell(5, 50, 1)).toBe('late');
  });

  it('gives every Chapter 4 decoy a giveaway, and Chapter 1 no decoys', () => {
    const target = generateTargetPosition(ARENA, 100);
    const phantoms = createPhantomsForChapter(getChapterConfig(4), ARENA, target, 38);
    expect(phantoms.length).toBeGreaterThan(0);
    expect(phantoms.every(p => p.tell === 'flat')).toBe(true);
    expect(createPhantomsForChapter(getChapterConfig(1), ARENA, target, 1)).toEqual([]);
  });

  it('Custom mode decoys use clipped and flat', () => {
    const target = generateTargetPosition(ARENA, 100);
    const tells = createCustomDecoys(ARENA, target).map(d => d.tell);
    expect(tells).toEqual(expect.arrayContaining(['clipped', 'flat']));
  });
});

describe('return shapes', () => {
  it('the real target rings out with a full tail at true pitch, on time', () => {
    expect(getReturnShape()).toEqual(REAL_RETURN);
    expect(REAL_RETURN).toEqual({ extraDelay: 0, pitchMultiplier: 1, tailCount: 3 });
  });

  it('each decoy differs from the real return in exactly one way', () => {
    expect(getReturnShape('dry')).toEqual({ ...REAL_RETURN, tailCount: 0 });
    expect(getReturnShape('clipped')).toEqual({ ...REAL_RETURN, tailCount: 1 });
    expect(getReturnShape('flat')).toEqual({ ...REAL_RETURN, pitchMultiplier: 0.94 });
    expect(getReturnShape('late')).toEqual({ ...REAL_RETURN, extraDelay: 0.12 });
  });

  it('farther contacts answer later, within 80–400 ms', () => {
    expect(getTravelDelay(0)).toBeCloseTo(0.08);
    expect(getTravelDelay(1)).toBeCloseTo(0.4);
    expect(getTravelDelay(0.5)).toBeGreaterThan(getTravelDelay(0.2));
    expect(getTravelDelay(5)).toBeCloseTo(0.4);
  });
});
