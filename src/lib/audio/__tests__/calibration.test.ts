import { describe, it, expect } from 'vitest';
import { AudioEngine } from '../engine';
import { CALIBRATION_TESTS, CALIBRATION_MAX_DISTANCE } from '../calibration';

const heard = (label: string) => {
  const step = Object.values(CALIBRATION_TESTS).flat().find(s => s.label === label);
  if (!step) throw new Error(`no calibration step "${label}"`);
  return AudioEngine.getRelativeSourcePosition(step.from, step.to, CALIBRATION_MAX_DISTANCE);
};

describe('Settings audio calibration tests', () => {
  it('plays LEFT on the left and RIGHT on the right', () => {
    expect(heard('LEFT channel').x).toBeLessThan(0);
    expect(heard('RIGHT channel').x).toBeGreaterThan(0);
  });

  it('places the left/right pings clearly off-center', () => {
    expect(Math.abs(heard('LEFT channel').x)).toBeGreaterThanOrEqual(3);
    expect(Math.abs(heard('RIGHT channel').x)).toBeGreaterThanOrEqual(3);
  });

  it('plays ABOVE above and BELOW below', () => {
    expect(heard('ABOVE (high pitch)').y).toBeGreaterThan(0);
    expect(heard('BELOW (low pitch)').y).toBeLessThan(0);
  });

  it('labels the diagonal 3D steps by where they sound', () => {
    const upperLeft = heard('UPPER-LEFT');
    expect(upperLeft.x).toBeLessThan(0);
    expect(upperLeft.y).toBeGreaterThan(0);
    const lowerRight = heard('LOWER-RIGHT');
    expect(lowerRight.x).toBeGreaterThan(0);
    expect(lowerRight.y).toBeLessThan(0);
  });

  it('every step is sent from the center', () => {
    for (const step of Object.values(CALIBRATION_TESTS).flat()) {
      expect(step.from).toEqual({ x: 500, y: 500 });
    }
  });
});
