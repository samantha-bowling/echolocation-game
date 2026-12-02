import { useState, useEffect } from 'react';
import { Target } from '@/lib/game/coords';
import { generateHint, shouldShowHint, Hint } from '@/lib/game/hints';
import { StoredPing } from './usePingSystem';

export interface HintSystemOptions {
  enabled: boolean;
  pingsUsed: number;
  totalPings: number;
  target: Target | null;
  pingHistory: StoredPing[];
  arenaSize?: { width: number; height: number };
}

const DEFAULT_ARENA = { width: 800, height: 600 };

export function useHintSystem({
  enabled,
  pingsUsed,
  totalPings,
  target,
  pingHistory,
  arenaSize = DEFAULT_ARENA,
}: HintSystemOptions) {
  const [currentHint, setCurrentHint] = useState<Hint | null>(null);
  const [showHint, setShowHint] = useState(false);

  // Auto-generate hints when threshold is met
  useEffect(() => {
    if (!enabled || !target || pingHistory.length === 0) return;

    if (shouldShowHint(pingsUsed, totalPings)) {
      const lastPing = pingHistory[pingHistory.length - 1];
      const hint = generateHint(lastPing.position, target, arenaSize);
      setCurrentHint(hint);
      setShowHint(true);
    }
  }, [enabled, pingsUsed, totalPings, target, pingHistory, arenaSize]);

  const dismissHint = () => {
    setShowHint(false);
  };

  const resetHints = () => {
    setCurrentHint(null);
    setShowHint(false);
  };

  return {
    currentHint,
    showHint,
    setShowHint,
    dismissHint,
    resetHints,
  };
}
