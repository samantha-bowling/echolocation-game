import { useState, useCallback } from 'react';
import { Position } from '@/lib/game/coords';

export type GamePhase = 'pinging' | 'placing' | 'confirming';

export interface InitialGamePhase {
  phase: GamePhase;
  finalGuess: Position | null;
}

export function useGamePhase(initial?: InitialGamePhase) {
  const [gamePhase, setGamePhase] = useState<GamePhase>(() => {
    if (!initial) return 'pinging';
    // A "confirming" phase without a guess isn't valid; fall back to placing
    if (initial.phase === 'confirming' && !initial.finalGuess) return 'placing';
    return initial.phase;
  });
  const [finalGuess, setFinalGuess] = useState<Position | null>(initial?.finalGuess ?? null);

  const handlePlaceFinalGuess = useCallback(() => {
    setGamePhase('placing');
  }, []);

  const handleRepositionGuess = useCallback(() => {
    setFinalGuess(null);
    setGamePhase('placing');
  }, []);

  const handleGoBackToPinging = useCallback(() => {
    setFinalGuess(null);
    setGamePhase('pinging');
  }, []);

  const handleSetFinalGuess = useCallback((position: Position) => {
    setFinalGuess(position);
    setGamePhase('confirming');
  }, []);

  /** Apply a guess from elsewhere (e.g. another tab); null clears it without changing phase. */
  const restoreFinalGuess = useCallback((position: Position | null) => {
    setFinalGuess(position);
    if (position) setGamePhase('confirming');
  }, []);

  const resetPhase = useCallback(() => {
    setGamePhase('pinging');
    setFinalGuess(null);
  }, []);

  return {
    gamePhase,
    finalGuess,
    setFinalGuess: handleSetFinalGuess,
    restoreFinalGuess,
    handlePlaceFinalGuess,
    handleRepositionGuess,
    handleGoBackToPinging,
    resetPhase,
  };
}
