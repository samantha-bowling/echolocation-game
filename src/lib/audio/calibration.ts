import type { Position } from '../game/coords';

export type CalibrationTestType = 'leftRight' | 'distance' | 'pitch' | 'spatial3D';

export interface CalibrationStep {
  /** Shown to the player while the ping plays */
  label: string;
  /** Where the ping is sent from (the listener) */
  from: Position;
  /** Where the sound should appear to come from */
  to: Position;
  /** Milliseconds after the test starts */
  delayMs: number;
}

/** Scale used by every calibration ping (a 1000×1000 virtual arena). */
export const CALIBRATION_MAX_DISTANCE = 1000;

const CENTER: Position = { x: 500, y: 500 };

/**
 * Settings → Audio Setup Tests.
 *
 * Pings are positioned relative to where they are sent from (see
 * AudioEngine.getRelativeSourcePosition), so every step sends from the
 * center and places the target in the direction the label names.
 */
export const CALIBRATION_TESTS: Record<CalibrationTestType, CalibrationStep[]> = {
  leftRight: [
    { label: 'LEFT channel', from: CENTER, to: { x: 100, y: 500 }, delayMs: 100 },
    { label: 'RIGHT channel', from: CENTER, to: { x: 900, y: 500 }, delayMs: 1500 },
  ],
  distance: [
    { label: 'CLOSE (loud)', from: CENTER, to: { x: 520, y: 500 }, delayMs: 100 },
    { label: 'FAR (quiet)', from: CENTER, to: { x: 900, y: 500 }, delayMs: 1800 },
  ],
  pitch: [
    { label: 'ABOVE (high pitch)', from: CENTER, to: { x: 500, y: 100 }, delayMs: 100 },
    { label: 'BELOW (low pitch)', from: CENTER, to: { x: 500, y: 900 }, delayMs: 1800 },
  ],
  spatial3D: [
    { label: 'UPPER-LEFT', from: CENTER, to: { x: 200, y: 300 }, delayMs: 100 },
    { label: 'LOWER-RIGHT', from: CENTER, to: { x: 800, y: 700 }, delayMs: 1600 },
    { label: 'ABOVE', from: CENTER, to: { x: 500, y: 100 }, delayMs: 3100 },
    { label: 'BELOW', from: CENTER, to: { x: 500, y: 900 }, delayMs: 4600 },
  ],
};
