import { describe, it, expect } from 'vitest';
import { AudioEngine } from '../engine';

const position = AudioEngine.getRelativeSourcePosition;

describe('relative spatial audio', () => {
  it('places the sound on the side of the click the target is on', () => {
    const target = { x: 400, y: 300 };
    expect(position({ x: 100, y: 300 }, target, 800).x).toBeGreaterThan(0); // target to the right
    expect(position({ x: 700, y: 300 }, target, 800).x).toBeLessThan(0); // target to the left
  });

  it('places the sound above when the target is above the click', () => {
    expect(position({ x: 400, y: 500 }, { x: 400, y: 300 }, 800).y).toBeGreaterThan(0);
    expect(position({ x: 400, y: 100 }, { x: 400, y: 300 }, 800).y).toBeLessThan(0);
  });

  it('changes with where you ping, not just where the target is', () => {
    const target = { x: 400, y: 300 };
    const a = position({ x: 100, y: 100 }, target, 800);
    const b = position({ x: 700, y: 500 }, target, 800);
    expect(a.x).not.toBe(b.x);
    expect(a.y).not.toBe(b.y);
  });

  it('is centered when pinging right on the target', () => {
    const p = position({ x: 400, y: 300 }, { x: 400, y: 300 }, 800);
    expect(Math.abs(p.x)).toBe(0);
    expect(Math.abs(p.y)).toBe(0);
    expect(p.z).toBeLessThan(0);
  });
});
