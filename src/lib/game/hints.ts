import { Position, Target } from './coords';

export type Quadrant = 'upper-left' | 'upper-right' | 'lower-left' | 'lower-right';

export interface Hint {
  type: 'quadrant' | 'directional';
  message: string;
  visualCue?:
    | { type: 'arrow'; data: { angle: number } }
    | { type: 'grid'; data: { quadrant: Quadrant } };
}

export type HintLevel = 'basic' | 'detailed';

function contactCenter(target: Target): Position {
  return { x: target.position.x + target.size / 2, y: target.position.y + target.size / 2 };
}

/**
 * Basic hint: which quarter of the scope the contact is in. Deliberately
 * coarse, so it rescues a lost diver without placing the guess for them.
 */
export function generateQuadrantHint(target: Target, bounds: { width: number; height: number }): Hint {
  const c = contactCenter(target);
  const vertical = c.y < bounds.height / 2 ? 'upper' : 'lower';
  const horizontal = c.x < bounds.width / 2 ? 'left' : 'right';
  const quadrant = `${vertical}-${horizontal}` as Quadrant;
  return {
    type: 'quadrant',
    message: `Contact is in the ${vertical} ${horizontal} quarter`,
    visualCue: { type: 'grid', data: { quadrant } },
  };
}

/**
 * Detailed hint (Custom only): the exact bearing from the last ping to the
 * contact. Strong enough to solve a dive, so it stays out of scored modes.
 */
export function generateBearingHint(from: Position, target: Target): Hint {
  const c = contactCenter(target);
  const dx = c.x - from.x;
  const dy = c.y - from.y;
  const direction = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
  return {
    type: 'directional',
    message: `Bearing from your last ping: ${direction}`,
    visualCue: { type: 'arrow', data: { angle: Math.atan2(dy, dx) } },
  };
}

export function generateHint(
  lastPing: Position,
  target: Target,
  bounds: { width: number; height: number },
  level: HintLevel = 'basic'
): Hint {
  return level === 'detailed' ? generateBearingHint(lastPing, target) : generateQuadrantHint(target, bounds);
}

/**
 * Hints unlock once most of the pings are spent
 */
export function shouldShowHint(pingsUsed: number, totalPings: number): boolean {
  return pingsUsed >= Math.floor(totalPings * 0.6);
}
