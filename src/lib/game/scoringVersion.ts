/**
 * Bump when scoring or the level curve changes in a way that makes saved
 * progress, grades and stats meaningless. Settings are kept.
 */
export const SCORING_VERSION = 2;
const VERSION_KEY = 'echo_scoring_version';

const PROGRESS_KEYS = [
  'echo_classic_progress',
  'echo_chapter_progress',
  'echo_chapter_stats',
  'echo_active_boons',
  'echo_seen_chapter_intros',
  'echo_custom_stats',
  'echo_custom_active_session',
];

/** Wipe campaign progress, grades and the logbook (Settings → Reset). Settings are kept. */
export function resetAllProgress(storage: Storage = localStorage): void {
  PROGRESS_KEYS.forEach(key => storage.removeItem(key));
}

/** Clear progress saved under an older scoring version. Returns true if it did. */
export function resetProgressIfScoringChanged(storage: Storage = localStorage): boolean {
  try {
    if (Number(storage.getItem(VERSION_KEY)) === SCORING_VERSION) return false;
    PROGRESS_KEYS.forEach(key => storage.removeItem(key));
    storage.setItem(VERSION_KEY, String(SCORING_VERSION));
    return true;
  } catch {
    return false;
  }
}
