export type SpecialMechanic = 
  | 'shrinking_target' 
  | 'moving_target' 
  | 'phantom_targets' 
  | 'combined_challenge';

export interface ChapterTheme {
  primary: string;
  secondary: string;
  accent: string;
}

export interface MechanicDetails {
  shrinkAmount?: number;
  minTargetSize?: number;
  moveInterval?: number;
  moveDistance?: number;
  phantomCount?: number;
  combinedEffects?: SpecialMechanic[];
}

/**
 * How a chapter ramps. Contact size steps down evenly from level 1 to
 * level 9; pings step down at levels 4 and 7; the boss (level 10) has its own
 * size and budget. Sizes are for the 800x600 desktop arena (see getArenaScale).
 */
export interface ChapterCurve {
  firstSize: number;
  lastSize: number;
  bossSize: number;
  /** Pings for levels 1-3, 4-6, 7-9 and the boss */
  pings: [number, number, number, number];
}

export interface ChapterConfig {
  id: number;
  name: string;
  description: string;
  /** Pings on the chapter's first level (display) */
  basePings: number;
  /** Contact size on the chapter's first level (display) */
  targetSize: number;
  curve: ChapterCurve;
  timeLimit?: number;
  specialMechanic?: SpecialMechanic;
  mechanicDetails?: MechanicDetails;
  theme: ChapterTheme;
  replaysAvailable?: number;
  boonUnlock?: string;
}

import { generatePhantomTargets, type GameBounds, type PhantomTarget, type Target } from './coords';
import type { EchoTell } from '../audio/engine';

export function chapterHasPhantoms(chapter: ChapterConfig): boolean {
  return chapter.specialMechanic === 'phantom_targets' || chapter.specialMechanic === 'combined_challenge';
}

/**
 * How a decoy gives itself away, by chapter and level. Through Chapter 4:
 * dry (no tail) to teach the idea, then a clipped tail, then flatter than the
 * real echo, and the boss's decoys sound right but land after it. Chapter 5
 * mixes flat and late.
 */
export function getDecoyTell(chapterId: number, level: number, decoyIndex: number = 0): EchoTell {
  const levelInChapter = ((level - 1) % 10) + 1;
  if (chapterId === 4) {
    if (levelInChapter <= 2) return 'dry';
    if (levelInChapter <= 5) return 'clipped';
    if (levelInChapter <= 9) return 'flat';
    return 'late';
  }
  if (chapterId === 5) {
    if (levelInChapter === 10) return 'late';
    return decoyIndex % 2 === 0 ? 'flat' : 'late';
  }
  return 'flat';
}

/**
 * Custom mode's "Decoy Sounds": two invisible decoys that answer every ping,
 * one with a clipped tail and one pitched flat.
 */
export function createCustomDecoys(bounds: GameBounds, realTarget: Target): PhantomTarget[] {
  const tells: EchoTell[] = ['clipped', 'flat'];
  return generatePhantomTargets(bounds, realTarget, tells.length)
    .map((phantom, i) => ({ ...phantom, tell: tells[i] }));
}

/** Decoy targets for chapters that use them (empty otherwise). They answer pings. */
export function createPhantomsForChapter(
  chapter: ChapterConfig,
  bounds: GameBounds,
  realTarget: Target,
  level: number
): PhantomTarget[] {
  if (!chapterHasPhantoms(chapter)) return [];
  return generatePhantomTargets(bounds, realTarget, chapter.mechanicDetails?.phantomCount || 2)
    .map((phantom, i) => ({ ...phantom, tell: getDecoyTell(chapter.id, level, i) }));
}

export interface LevelConfig {
  chapter: number;
  level: number;
  pings: number;
  targetSize: number;
  difficulty: 'easy' | 'medium' | 'hard';
}

export const CHAPTERS: ChapterConfig[] = [
  {
    id: 1,
    name: 'First Contact',
    description: '👋 Learn the basics of echolocation',
    basePings: 5,
    targetSize: 110,
    curve: { firstSize: 110, lastSize: 56, bossSize: 56, pings: [5, 4, 3, 3] },
    theme: {
      primary: 'hsl(217, 91%, 60%)', // Blue
      secondary: 'hsl(217, 91%, 70%)',
      accent: 'hsl(217, 91%, 50%)',
    },
    replaysAvailable: -1, // Unlimited replays for learning
  },
  {
    id: 2,
    name: 'Shrinking Echoes',
    description: '🎯 The contact shrinks with every ping',
    basePings: 5,
    targetSize: 100,
    curve: { firstSize: 100, lastSize: 60, bossSize: 60, pings: [5, 4, 3, 3] },
    specialMechanic: 'shrinking_target',
    mechanicDetails: {
      shrinkAmount: 4,
      minTargetSize: 30,
    },
    theme: {
      primary: 'hsl(280, 91%, 60%)', // Purple/Magenta
      secondary: 'hsl(280, 91%, 70%)',
      accent: 'hsl(280, 91%, 50%)',
    },
    replaysAvailable: 0,
  },
  {
    id: 3,
    name: 'Moving Shadows',
    description: '🌊 The contact drifts between pings, so old echoes go stale',
    basePings: 5,
    targetSize: 96,
    curve: { firstSize: 96, lastSize: 54, bossSize: 50, pings: [5, 4, 3, 3] },
    specialMechanic: 'moving_target',
    mechanicDetails: {
      moveInterval: 1,
      moveDistance: 26,
    },
    theme: {
      primary: 'hsl(30, 91%, 60%)', // Orange/Amber
      secondary: 'hsl(30, 91%, 70%)',
      accent: 'hsl(30, 91%, 50%)',
    },
    replaysAvailable: 0,
  },
  {
    id: 4,
    name: 'Echo Interference',
    description: '👻 Hidden decoys answer every ping',
    basePings: 5,
    targetSize: 104,
    curve: { firstSize: 104, lastSize: 64, bossSize: 62, pings: [5, 4, 4, 3] },
    specialMechanic: 'phantom_targets',
    mechanicDetails: {
      phantomCount: 2,
    },
    theme: {
      primary: 'hsl(350, 91%, 60%)', // Red/Pink
      secondary: 'hsl(350, 91%, 70%)',
      accent: 'hsl(350, 91%, 50%)',
    },
    replaysAvailable: 0,
  },
  {
    id: 5,
    name: 'Perfect Silence',
    description: '⚡ All mechanics combined - the ultimate challenge',
    basePings: 5,
    targetSize: 100,
    curve: { firstSize: 100, lastSize: 62, bossSize: 60, pings: [5, 4, 4, 3] },
    specialMechanic: 'combined_challenge',
    mechanicDetails: {
      shrinkAmount: 3,
      minTargetSize: 30,
      moveInterval: 1,
      moveDistance: 22,
      phantomCount: 2,
      combinedEffects: ['shrinking_target', 'moving_target', 'phantom_targets'],
    },
    theme: {
      primary: 'hsl(45, 91%, 70%)', // Gold/White
      secondary: 'hsl(45, 91%, 80%)',
      accent: 'hsl(45, 91%, 60%)',
    },
    replaysAvailable: 0,
  },
];

/**
 * Get chapter number from level (10 levels per chapter)
 */
export function getChapterFromLevel(level: number): number {
  return Math.min(Math.floor((level - 1) / 10) + 1, CHAPTERS.length);
}

/**
 * Get chapter config by chapter ID
 */
export function getChapterConfig(chapter: number): ChapterConfig {
  return CHAPTERS.find(c => c.id === chapter) || CHAPTERS[0];
}

export function getLevelConfig(chapter: number, level: number): LevelConfig {
  const { curve } = getChapterConfig(chapter);
  const levelInChapter = ((level - 1) % 10) + 1;
  const isBossLevel = levelInChapter === 10;
  const difficulty = levelInChapter <= 3 ? 'easy' : levelInChapter <= 6 ? 'medium' : 'hard';

  if (isBossLevel) {
    return { chapter, level, pings: curve.pings[3], targetSize: curve.bossSize, difficulty };
  }
  const step = (curve.lastSize - curve.firstSize) / 8;
  return {
    chapter,
    level,
    pings: curve.pings[levelInChapter <= 3 ? 0 : levelInChapter <= 6 ? 1 : 2],
    targetSize: Math.round(curve.firstSize + step * (levelInChapter - 1)),
    difficulty,
  };
}

export function getChapterProgress(chapter: number, level: number): number {
  const maxLevelsPerChapter = 10;
  return Math.min(100, (level / maxLevelsPerChapter) * 100);
}
