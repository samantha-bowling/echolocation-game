import { describe, it, expect } from 'vitest';
import { generateHint, generateQuadrantHint, shouldShowHint } from '../hints';
import type { Target } from '../coords';

const bounds = { width: 800, height: 600 };
const at = (x: number, y: number, size = 60): Target => ({ position: { x: x - size / 2, y: y - size / 2 }, size } as Target);

describe('hints', () => {
  it('names the quarter holding the contact centre', () => {
    expect(generateQuadrantHint(at(100, 100), bounds).visualCue).toEqual({ type: 'grid', data: { quadrant: 'upper-left' } });
    expect(generateQuadrantHint(at(700, 100), bounds).visualCue).toEqual({ type: 'grid', data: { quadrant: 'upper-right' } });
    expect(generateQuadrantHint(at(100, 500), bounds).visualCue).toEqual({ type: 'grid', data: { quadrant: 'lower-left' } });
    expect(generateQuadrantHint(at(700, 500), bounds).message).toBe('Contact is in the lower right quarter');
  });

  it('gives the quarter by default and the exact bearing only when asked', () => {
    const target = at(700, 300);
    expect(generateHint({ x: 100, y: 300 }, target, bounds).type).toBe('quadrant');
    const detailed = generateHint({ x: 100, y: 300 }, target, bounds, 'detailed');
    expect(detailed.type).toBe('directional');
    expect(detailed.visualCue).toEqual({ type: 'arrow', data: { angle: 0 } });
  });

  it('unlocks after most pings are spent', () => {
    expect(shouldShowHint(2, 5)).toBe(false);
    expect(shouldShowHint(3, 5)).toBe(true);
  });
});
