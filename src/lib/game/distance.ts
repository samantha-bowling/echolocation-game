import { Position } from './coords';

/**
 * Calculate Euclidean distance between two points
 */
export function calculateDistance(pos1: Position, pos2: Position): number {
  const dx = pos2.x - pos1.x;
  const dy = pos2.y - pos1.y;
  return Math.sqrt(dx * dx + dy * dy);
}

/**
 * Calculate normalized distance (0-1) within bounds
 */
export function normalizedDistance(
  pos1: Position,
  pos2: Position,
  maxDistance: number
): number {
  const distance = calculateDistance(pos1, pos2);
  return Math.min(distance / maxDistance, 1);
}

/**
 * Get directional info for audio panning
 * Returns: { angle: degrees, horizontalRatio: -1 to 1, verticalRatio: -1 to 1 }
 */
export function getDirection(from: Position, to: Position) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  
  const angle = Math.atan2(dy, dx) * (180 / Math.PI);
  const distance = Math.sqrt(dx * dx + dy * dy);
  
  return {
    angle,
    horizontalRatio: distance > 0 ? dx / distance : 0, // -1 (left) to 1 (right)
    verticalRatio: distance > 0 ? dy / distance : 0,   // -1 (up) to 1 (down)
    distance,
  };
}

/**
 * Calculate proximity percentage (100% = exact match, 0% = far away)
 */
export function calculateProximity(
  guess: Position,
  target: Position,
  maxDistance: number
): number {
  const distance = calculateDistance(guess, target);
  const proximity = Math.max(0, 100 - (distance / maxDistance) * 100);
  return Math.round(proximity);
}

export interface ProximityModifiers {
  /** Widens the falloff: >1 means near misses lose accuracy more slowly. */
  proximityMultiplier?: number;
  /** Enlarges the contact for scoring: 1.2 counts guesses within 1.2 radii as hits. */
  radiusMultiplier?: number;
}

/** Accuracy reaches 0 this many contact radii outside the rim. */
export const ACCURACY_FALLOFF_RADII = 4;
/** Guesses within this fraction of the radius from the centre are bullseyes. */
export const BULLSEYE_FRACTION = 1 / 3;

export interface GuessResult {
  /** 0-100. 100 on the contact, falling to 0 at ACCURACY_FALLOFF_RADII outside it. */
  accuracy: number;
  /** The guess landed on the contact */
  hit: boolean;
  /** The guess landed within a third of the radius of the centre */
  bullseye: boolean;
  /** Pixels between the guess and the contact's rim (0 on a hit) */
  missDistance: number;
}

/**
 * Judge a final guess against the contact itself, so contact size is what
 * makes a level harder: everything is measured in contact radii.
 */
export function measureGuess(
  guess: Position,
  targetCenter: Position,
  targetSize: number,
  modifiers: ProximityModifiers = {}
): GuessResult {
  const { proximityMultiplier = 1, radiusMultiplier = 1 } = modifiers;
  const radius = Math.max(1, targetSize / 2);
  const scoringRadius = radius * Math.max(1, radiusMultiplier);
  const distance = calculateDistance(guess, targetCenter);
  const missDistance = Math.max(0, distance - scoringRadius);
  const falloff = ACCURACY_FALLOFF_RADII * radius * Math.max(0.1, proximityMultiplier);
  const hit = missDistance === 0;
  return {
    accuracy: hit ? 100 : Math.min(99, Math.round(Math.max(0, 100 - (missDistance / falloff) * 100))),
    hit,
    bullseye: distance <= radius * BULLSEYE_FRACTION,
    missDistance: Math.round(missDistance),
  };
}

/** Accuracy (0-100) for a final guess; see measureGuess. */
export function calculateRoundProximity(
  guess: Position,
  targetCenter: Position,
  targetSize: number,
  modifiers: ProximityModifiers = {}
): number {
  return measureGuess(guess, targetCenter, targetSize, modifiers).accuracy;
}

/**
 * Classic mode sizes are tuned for the 800x600 desktop arena. Smaller arenas
 * (phones) scale contacts, drift and shrink down with them, because the
 * audio already scales to the arena.
 */
export const REFERENCE_ARENA_DIAGONAL = 1000;
export function getArenaScale(arena: { width: number; height: number }): number {
  return Math.min(1, Math.hypot(arena.width, arena.height) / REFERENCE_ARENA_DIAGONAL);
}
