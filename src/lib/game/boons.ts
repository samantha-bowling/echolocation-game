import { isCheatActive } from './cheats';
import type { SpecialMechanic } from './chapters';

export interface Boon {
  id: string;
  name: string;
  description: string;
  unlockChapter: number;
  icon: string;
  effect: BoonEffect;
}

export interface BoonEffect {
  extraPings?: number;
  proximityMultiplier?: number;
  radiusMultiplier?: number;
  timePenaltyMultiplier?: number;
  extraReplays?: number;
  phantomVisibility?: boolean;
  showTrail?: boolean;
  /** Limit radiusMultiplier to chapters with these mechanics. */
  radiusMechanics?: SpecialMechanic[];
}

export type BoonArchetype = 'precision' | 'efficiency' | 'adaptability';

export const BOONS: Boon[] = [
  // ===== PRECISION ARCHETYPE =====
  {
    id: 'sharper_ears',
    name: 'Sharper Ears',
    description: 'Near misses lose points 15% more slowly',
    unlockChapter: 1,
    icon: 'Ear',
    effect: { proximityMultiplier: 1.15 },
  },
  {
    id: 'wide_net',
    name: 'Wide Net',
    description: 'The contact counts as 20% bigger when you guess',
    unlockChapter: 1,
    icon: 'Target',
    effect: { radiusMultiplier: 1.2 },
  },
  {
    id: 'perfect_pitch',
    name: 'Perfect Pitch',
    description: 'Audio clarity increased, easier to judge vertical distance',
    unlockChapter: 1,
    icon: 'Music',
    effect: { proximityMultiplier: 1.1, radiusMultiplier: 1.1 },
  },
  {
    id: 'keen_focus',
    name: 'Keen Focus',
    description: 'Gain +1 ping, and the contact counts as 10% bigger',
    unlockChapter: 1,
    icon: 'Crosshair',
    effect: { extraPings: 1, radiusMultiplier: 1.1 },
  },
  {
    id: 'steady_hand',
    name: 'Steady Hand',
    description: 'The contact counts as 25% bigger when you guess',
    unlockChapter: 1,
    icon: 'Hand',
    effect: { radiusMultiplier: 1.25 },
  },

  // ===== EFFICIENCY ARCHETYPE =====
  {
    id: 'quick_echo',
    name: 'Quick Echo',
    description: 'Reduce time penalty by 40%',
    unlockChapter: 1,
    icon: 'Zap',
    effect: { timePenaltyMultiplier: 0.6 },
  },
  {
    id: 'conservation',
    name: 'Conservation',
    description: 'Gain +2 pings for careful planning',
    unlockChapter: 1,
    icon: 'Battery',
    effect: { extraPings: 2 },
  },
  {
    id: 'second_wind',
    name: 'Second Wind',
    description: 'No time penalty at all, take your time',
    unlockChapter: 1,
    icon: 'Timer',
    effect: { timePenaltyMultiplier: 0 },
  },
  {
    id: 'echo_memory',
    name: 'Echo Memory',
    description: 'Gain 3 ping replays to review your echoes',
    unlockChapter: 1,
    icon: 'RotateCcw',
    effect: { extraReplays: 3 },
  },
  {
    id: 'speed_demon',
    name: 'Speed Demon',
    description: 'Time penalty reduced by 60%, but lose 1 ping',
    unlockChapter: 1,
    icon: 'Rocket',
    effect: { extraPings: -1, timePenaltyMultiplier: 0.4 },
  },

  // ===== ADAPTABILITY ARCHETYPE =====
  {
    id: 'phantom_sight',
    name: 'Phantom Sight',
    description: 'Shows where the decoys are hiding (but not the real contact)',
    unlockChapter: 1,
    icon: 'Eye',
    effect: { phantomVisibility: true },
  },
  {
    id: 'motion_tracker',
    name: 'Motion Tracker',
    description: 'Moving targets leave a faint trail',
    unlockChapter: 1,
    icon: 'Move',
    effect: { showTrail: true },
  },
  {
    id: 'beginners_luck',
    name: "Beginner's Luck",
    description: 'Shrinking contacts count as 30% bigger when you guess',
    unlockChapter: 1,
    icon: 'Sparkles',
    effect: { radiusMultiplier: 1.3, radiusMechanics: ['shrinking_target', 'combined_challenge'] },
  },
  {
    id: 'safety_net',
    name: 'Safety Net',
    description: 'Gain 2 replays, and the contact counts as 15% bigger',
    unlockChapter: 1,
    icon: 'Shield',
    effect: { extraReplays: 2, radiusMultiplier: 1.15 },
  },
  {
    id: 'risk_reward',
    name: 'Risk & Reward',
    description: 'Gain +2 pings but lose all replays',
    unlockChapter: 1,
    icon: 'Dice6',
    effect: { extraPings: 2, extraReplays: -999 },
  },
];

export function getBoonById(id: string): Boon | undefined {
  return BOONS.find(b => b.id === id);
}

export function getUnlockedBoons(completedChapters: number[]): Boon[] {
  // Check if UNLOCK_ALL_BOONS cheat is active
  if (isCheatActive('UNLOCK_ALL_BOONS')) {
    return [...BOONS];
  }
  
  return BOONS.filter(b => completedChapters.includes(b.unlockChapter));
}

export function getBoonsByArchetype(archetype: BoonArchetype): Boon[] {
  const archetypeMap: Record<BoonArchetype, string[]> = {
    precision: ['sharper_ears', 'wide_net', 'perfect_pitch', 'keen_focus', 'steady_hand'],
    efficiency: ['quick_echo', 'conservation', 'second_wind', 'echo_memory', 'speed_demon'],
    adaptability: ['phantom_sight', 'motion_tracker', 'beginners_luck', 'safety_net', 'risk_reward'],
  };
  return BOONS.filter(b => archetypeMap[archetype].includes(b.id));
}

export function getRandomBoonByArchetype(archetype: BoonArchetype, excludeIds: string[] = []): Boon {
  const available = getBoonsByArchetype(archetype).filter(b => !excludeIds.includes(b.id));
  return available[Math.floor(Math.random() * available.length)];
}

export interface AppliedBoonEffects {
  pings: number;
  replays: number | undefined;
  proximityMultiplier: number;
  radiusMultiplier: number;
  timePenaltyMultiplier: number;
  phantomVisibility: boolean;
  showTrail: boolean;
}

export const NO_BOON_EFFECTS = (pings: number, replays: number | undefined): AppliedBoonEffects => ({
  pings,
  replays,
  proximityMultiplier: 1,
  radiusMultiplier: 1,
  timePenaltyMultiplier: 1,
  phantomVisibility: false,
  showTrail: false,
});

export function applyBoonEffects(
  basePings: number,
  baseReplays: number | undefined,
  activeBoons: string[],
  mechanic?: SpecialMechanic
): AppliedBoonEffects {
  const result = NO_BOON_EFFECTS(basePings, baseReplays);

  activeBoons.forEach(boonId => {
    const boon = BOONS.find(b => b.id === boonId);
    if (!boon) return;
    const { effect } = boon;

    if (effect.extraPings) result.pings = Math.max(1, result.pings + effect.extraPings);
    // -1 means unlimited replays; leave it alone
    if (effect.extraReplays && result.replays !== -1) {
      result.replays = Math.max(0, (result.replays ?? 0) + effect.extraReplays);
    }
    if (effect.proximityMultiplier) result.proximityMultiplier *= effect.proximityMultiplier;
    if (effect.radiusMultiplier) {
      const applies = !effect.radiusMechanics || (mechanic !== undefined && effect.radiusMechanics.includes(mechanic));
      if (applies) result.radiusMultiplier *= effect.radiusMultiplier;
    }
    if (effect.timePenaltyMultiplier !== undefined) result.timePenaltyMultiplier *= effect.timePenaltyMultiplier;
    if (effect.phantomVisibility) result.phantomVisibility = true;
    if (effect.showTrail) result.showTrail = true;
  });

  return result;
}
