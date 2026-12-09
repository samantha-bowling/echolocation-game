import type { GuessResult } from './distance';

export interface ScoreComponents {
  /** 6 points per accuracy percent (600 on the contact) */
  accuracy: number;
  /** Landed on the contact */
  hitBonus: number;
  /** Landed within a third of the radius of the centre */
  bullseyeBonus: number;
  /** A small bonus per ping left over (never worth more than listening) */
  sparePingBonus: number;
  /** Challenge mode only */
  timeScore: number;
  replayBonus: number;
  hintPenalty: number;
}

export interface ScoreResult {
  total: number;
  components: ScoreComponents;
  rank: string;
}

export type Difficulty = 'normal' | 'challenge';

export const ACCURACY_POINTS_PER_PERCENT = 6;
export const HIT_BONUS = 200;
export const BULLSEYE_BONUS = 100;
export const SPARE_PING_BONUS = 30;
const REPLAY_UNUSED_BONUS = 25;
const HINT_PENALTY = -150; // Normal, chapters 2-5 only (Challenge has no hints)

/** Challenge mode: up to +150 under 20s, nothing from 20-60s, -3/s after a minute. */
export const FAST_TIME_SECONDS = 20;
export const SLOW_TIME_SECONDS = 60;
export function calculateTimeScore(timeSeconds: number): number {
  if (timeSeconds < FAST_TIME_SECONDS) {
    return Math.round(((FAST_TIME_SECONDS - timeSeconds) / FAST_TIME_SECONDS) * 150);
  }
  if (timeSeconds <= SLOW_TIME_SECONDS) return 0;
  return -Math.round((timeSeconds - SLOW_TIME_SECONDS) * 3);
}

export interface ScoreOptions {
  pingsUsed: number;
  /** Pings the player actually had, boons included */
  totalPings: number;
  timeSeconds: number;
  chapter?: number;
  replaysUsed?: number;
  /** -1 = unlimited (no bonus), undefined/0 = none */
  replaysAvailable?: number;
  hintUsed?: boolean;
  difficulty?: Difficulty;
  /** From boons; softens time penalties only */
  timePenaltyMultiplier?: number;
  /** Custom games with the timer off don't score time */
  timed?: boolean;
}

/**
 * Score a round. Accuracy dominates: landing on the contact is worth 800,
 * a bullseye 900, and each spare ping only 30, so using every ping is never
 * what costs you a level.
 */
export function calculateScore(guess: GuessResult, options: ScoreOptions): ScoreResult {
  const {
    pingsUsed, totalPings, timeSeconds, chapter = 1, replaysUsed = 0, replaysAvailable,
    hintUsed = false, difficulty = 'normal', timePenaltyMultiplier = 1,
    timed = difficulty === 'challenge',
  } = options;

  const accuracy = Math.round(guess.accuracy * ACCURACY_POINTS_PER_PERCENT);
  const hitBonus = guess.hit ? HIT_BONUS : 0;
  const bullseyeBonus = guess.bullseye ? BULLSEYE_BONUS : 0;
  const sparePingBonus = Number.isFinite(totalPings)
    ? Math.max(0, totalPings - pingsUsed) * SPARE_PING_BONUS
    : 0;

  const rawTime = timed ? calculateTimeScore(timeSeconds) : 0;
  const timeScore = rawTime < 0 ? Math.round(rawTime * Math.max(0, timePenaltyMultiplier)) || 0 : rawTime;

  const replayBonus = replaysAvailable !== undefined && replaysAvailable > 0
    ? Math.max(0, replaysAvailable - replaysUsed) * REPLAY_UNUSED_BONUS
    : 0;
  const hintPenalty = hintUsed && chapter > 1 ? HINT_PENALTY : 0;

  const total = Math.max(0, accuracy + hitBonus + bullseyeBonus + sparePingBonus + timeScore + replayBonus + hintPenalty);
  return {
    total,
    components: { accuracy, hitBonus, bullseyeBonus, sparePingBonus, timeScore, replayBonus, hintPenalty },
    rank: getRank(total, difficulty),
  };
}

export interface RankInfo {
  rank: string;
  threshold: number;
}

/**
 * Normal mode. A hit is 800 (A); a bullseye is 900 (S). B (500) is a guess
 * about two-thirds of a radius outside the rim.
 */
export const RANK_THRESHOLDS_NORMAL: RankInfo[] = [
  { rank: 'SS', threshold: 960 },
  { rank: 'S+', threshold: 920 },
  { rank: 'S', threshold: 890 },
  { rank: 'S-', threshold: 850 },
  { rank: 'A+', threshold: 830 },
  { rank: 'A', threshold: 800 },    // Boss requirement: land on the contact
  { rank: 'A-', threshold: 560 },
  { rank: 'B+', threshold: 530 },
  { rank: 'B', threshold: 500 },    // Progression requirement
  { rank: 'C+', threshold: 440 },
  { rank: 'C', threshold: 380 },
  { rank: 'C-', threshold: 300 },
  { rank: 'D', threshold: 0 },
];

/** Challenge mode: 50 higher across the board, made up with speed. */
export const RANK_THRESHOLDS_CHALLENGE: RankInfo[] = RANK_THRESHOLDS_NORMAL.map(({ rank, threshold }) => ({
  rank,
  threshold: threshold === 0 ? 0 : threshold + 50,
}));

export function getRankThresholds(difficulty: Difficulty = 'normal'): RankInfo[] {
  return difficulty === 'challenge' ? RANK_THRESHOLDS_CHALLENGE : RANK_THRESHOLDS_NORMAL;
}

/** Ranks that clear a regular level, best first. Boss levels need A or better. */
export const PROGRESSION_RANKS = ['SS', 'S+', 'S', 'S-', 'A+', 'A', 'A-', 'B+', 'B'];
const BOSS_PROGRESSION_RANKS = ['SS', 'S+', 'S', 'S-', 'A+', 'A'];

/** Display a rank with a real minus sign (ranks are stored as "A-"). */
export const formatRank = (rank: string) => rank.replace('-', '\u2212');

export function getRank(score: number, difficulty: Difficulty = 'normal'): string {
  for (const { rank, threshold } of getRankThresholds(difficulty)) {
    if (score >= threshold) return rank;
  }
  return 'D';
}

/** Regular levels need B or better; boss levels need A (on the contact). */
export function canProgressToNextLevel(rank: string, isBossLevel: boolean = false): boolean {
  return (isBossLevel ? BOSS_PROGRESSION_RANKS : PROGRESSION_RANKS).includes(rank);
}

/**
 * Get color classes for rank display
 */
export function getRankColor(rank: string): {
  bg: string;
  text: string;
  border: string;
} {
  switch (rank) {
    case 'SS':
      return {
        bg: 'bg-gradient-to-br from-purple-500/20 to-pink-500/20',
        text: 'text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-400',
        border: 'border-purple-500/40',
      };
    case 'S+':
      return {
        bg: 'bg-gradient-to-br from-yellow-500/20 to-orange-500/20',
        text: 'text-transparent bg-clip-text bg-gradient-to-r from-yellow-400 to-orange-400',
        border: 'border-yellow-500/40',
      };
  }

  // Every other rank is colored by its letter (S-, A-, C+, C- etc. included)
  switch (rank.charAt(0)) {
    case 'S':
      return { bg: 'bg-yellow-500/20', text: 'text-yellow-400', border: 'border-yellow-500/30' };
    case 'A':
      return { bg: 'bg-green-500/20', text: 'text-green-400', border: 'border-green-500/30' };
    case 'B':
      return { bg: 'bg-blue-500/20', text: 'text-blue-400', border: 'border-blue-500/30' };
    case 'C':
      return { bg: 'bg-orange-500/20', text: 'text-orange-400', border: 'border-orange-500/30' };
    default:
      return { bg: 'bg-red-500/20', text: 'text-red-400', border: 'border-red-500/30' };
  }
}

/**
 * Get next rank info (difficulty-aware)
 */
export function getNextRankInfo(currentRank: string, difficulty: Difficulty = 'normal'): RankInfo | null {
  const thresholds = getRankThresholds(difficulty);
  const currentIndex = thresholds.findIndex(r => r.rank === currentRank);
  return currentIndex > 0 ? thresholds[currentIndex - 1] : null;
}

/**
 * Get points needed to reach next rank (difficulty-aware)
 */
export function getPointsToNextRank(score: number, currentRank: string, difficulty: Difficulty = 'normal'): number {
  const nextRank = getNextRankInfo(currentRank, difficulty);
  return nextRank ? Math.max(0, nextRank.threshold - score) : 0;
}

/**
 * Get progress percentage to next rank
 */
export function getProgressToNextRank(score: number, currentRank: string, difficulty: Difficulty = 'normal'): number {
  const currentThreshold = getRankThresholds(difficulty).find(r => r.rank === currentRank)?.threshold ?? 0;
  const nextRank = getNextRankInfo(currentRank, difficulty);
  
  if (!nextRank) return 100; // Already at max rank
  
  const range = nextRank.threshold - currentThreshold;
  const progress = score - currentThreshold;
  return Math.min(100, Math.max(0, (progress / range) * 100));
}

/**
 * Get flavor text for rank
 */
export function getRankFlavor(rank: string): string {
  const flavors: Record<string, string[]> = {
    'SS': [
      'LEGENDARY! You are a master of the echoes!',
      'TRANSCENDENT! The echoes bow to your skill!',
      'MYTHICAL! You\'ve achieved perfection!',
      'GODLIKE! Unmatched precision and strategy!',
    ],
    'S+': [
      'EXCEPTIONAL! Near-perfect execution!',
      'PHENOMENAL! Elite-tier performance!',
      'OUTSTANDING! You\'ve mastered the game!',
      'SPECTACULAR! Almost legendary!',
    ],
    'S': ['Perfect Echo!', 'Sonar Master', 'Flawless Navigation'],
    'A+': ['Excellent Precision', 'Sharp Hearing', 'Nearly Perfect'],
    'A': ['Great Work', 'Strong Signal', 'Well Done'],
    'B+': ['Good Job', 'Solid Ping', 'Getting Close'],
    'B': ['Not Bad', 'Decent Echo', 'Keep Practicing'],
    'C': ['Room for Improvement', 'Faint Signal', 'Try Again'],
    'D': ['Needs Work', 'Lost Signal', 'Better Luck Next Time'],
  };
  
  const options = flavors[rank] || flavors[rank.charAt(0)] || ['Keep Going'];
  return options[Math.floor(Math.random() * options.length)];
}

/**
 * Up to two tips based on how the round went.
 */
export function generateStrategicTips(
  score: ScoreResult,
  guess: Pick<GuessResult, 'hit' | 'bullseye' | 'accuracy'>,
  pingsUsed: number,
  totalPings: number,
  timeElapsed: number,
  timed: boolean = true
): string[] {
  const tips: string[] = [];
  if (!guess.hit && Number.isFinite(totalPings) && pingsUsed < totalPings) {
    tips.push('Spend your pings. Each one is worth far more in accuracy than the 30 you save');
  }
  if (!guess.hit && guess.accuracy < 80) {
    tips.push('Ping from your best guess: the closer you ping, the sharper the echo');
  }
  if (guess.hit && !guess.bullseye) {
    tips.push(`On the contact. Land in its centre third for a bullseye (+${BULLSEYE_BONUS})`);
  }
  if (timed && timeElapsed > SLOW_TIME_SECONDS) {
    tips.push(`Past ${SLOW_TIME_SECONDS}s, every second costs 3 points`);
  } else if (timed && score.components.timeScore === 0 && guess.hit) {
    tips.push(`Finish under ${FAST_TIME_SECONDS}s for up to +150`);
  }
  return tips.slice(0, 2);
}

/**
 * Custom games use the same scoring. Unlimited pings earn no spare-ping
 * bonus, and time only counts with the timer on.
 */
export function calculateCustomScore(
  guess: GuessResult,
  pingsUsed: number,
  totalPings: number,
  timeSeconds: number,
  timerEnabled: boolean
): ScoreResult {
  return calculateScore(guess, { pingsUsed, totalPings, timeSeconds, timed: timerEnabled });
}

/**
 * Check win condition for custom games
 */
export function checkWinCondition(
  proximity: number,
  pingsUsed: number,
  timeSeconds: number,
  totalScore: number,
  winCondition?: {
    type: 'none' | 'proximity' | 'pings' | 'time' | 'score';
    proximityThreshold?: number;
    maxPings?: number;
    maxTime?: number;
    minScore?: number;
  }
): boolean {
  if (!winCondition) return true;

  switch (winCondition.type) {
    case 'proximity':
      return proximity >= (winCondition.proximityThreshold || 80);
    case 'pings':
      return pingsUsed <= (winCondition.maxPings || 5);
    case 'time':
      return timeSeconds <= (winCondition.maxTime || 30);
    case 'score':
      return totalScore >= (winCondition.minScore || 1000);
    default:
      return true;
  }
}
