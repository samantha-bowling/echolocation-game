import type { EchoTell } from '../audio/engine';

export interface Position {
  x: number;
  y: number;
}

export interface Target {
  position: Position;
  size: number; // diameter of the circle
}

export interface GameBounds {
  width: number;
  height: number;
}

export interface PhantomTarget extends Target {
  id: string;
  isReal: false;
  /** How this decoy gives itself away when it answers a ping (silent if unset) */
  tell?: EchoTell;
}

/**
 * Generate a random hidden target position within bounds
 */
export function generateTargetPosition(
  bounds: GameBounds,
  targetSize: number,
  margin: number = 50
): Target {
  // Keep the same margin on every side so targets aren't biased toward the
  // right/bottom edges. Fall back to centering if the arena is too small.
  const rangeX = Math.max(0, bounds.width - targetSize - margin * 2);
  const rangeY = Math.max(0, bounds.height - targetSize - margin * 2);
  const minX = rangeX > 0 ? margin : Math.max(0, (bounds.width - targetSize) / 2);
  const minY = rangeY > 0 ? margin : Math.max(0, (bounds.height - targetSize) / 2);
  
  return {
    position: {
      x: minX + Math.random() * rangeX,
      y: minY + Math.random() * rangeY,
    },
    size: targetSize,
  };
}

/**
 * Move a target a fixed distance in a random direction, staying inside the
 * same margins used for spawning.
 */
export function driftTarget<T extends Target>(
  target: T,
  bounds: GameBounds,
  distance: number,
  margin: number = 50,
  random: () => number = Math.random
): T {
  const angle = random() * Math.PI * 2;
  const minX = Math.min(margin, Math.max(0, bounds.width - target.size) / 2);
  const minY = Math.min(margin, Math.max(0, bounds.height - target.size) / 2);
  const maxX = Math.max(minX, bounds.width - target.size - minX);
  const maxY = Math.max(minY, bounds.height - target.size - minY);
  return {
    ...target,
    position: {
      x: Math.max(minX, Math.min(maxX, target.position.x + Math.cos(angle) * distance)),
      y: Math.max(minY, Math.min(maxY, target.position.y + Math.sin(angle) * distance)),
    },
  };
}

/**
 * Check if a guess position is within the target (circular bounds)
 */
export function isWithinTarget(guess: Position, target: Target): boolean {
  const center = getTargetCenter(target);
  const dx = guess.x - center.x;
  const dy = guess.y - center.y;
  const distance = Math.sqrt(dx * dx + dy * dy);
  const radius = target.size / 2;
  return distance <= radius;
}

/**
 * Get the center point of a target
 */
export function getTargetCenter(target: Target): Position {
  return {
    x: target.position.x + target.size / 2,
    y: target.position.y + target.size / 2,
  };
}

/**
 * Generate phantom targets that don't overlap with the real target
 */
export function generatePhantomTargets(
  bounds: GameBounds,
  realTarget: Target,
  count: number,
  minDistance: number = 150
): PhantomTarget[] {
  const phantoms: PhantomTarget[] = [];
  const realCenter = getTargetCenter(realTarget);
  
  for (let i = 0; i < count; i++) {
    let attempts = 0;
    let phantom: PhantomTarget | null = null;
    
    while (attempts < 50 && !phantom) {
      const candidate = generateTargetPosition(bounds, realTarget.size);
      const candidateCenter = getTargetCenter(candidate);
      
      // Check distance from real target
      const dx = candidateCenter.x - realCenter.x;
      const dy = candidateCenter.y - realCenter.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      
      // Check distance from other phantoms
      const tooCloseToOthers = phantoms.some(p => {
        const pCenter = getTargetCenter(p);
        const pdx = candidateCenter.x - pCenter.x;
        const pdy = candidateCenter.y - pCenter.y;
        return Math.sqrt(pdx * pdx + pdy * pdy) < minDistance;
      });
      
      if (distance >= minDistance && !tooCloseToOthers) {
        phantom = {
          ...candidate,
          id: `phantom-${i}`,
          isReal: false,
        };
      }
      
      attempts++;
    }
    
    if (phantom) {
      phantoms.push(phantom);
    }
  }
  
  return phantoms;
}
