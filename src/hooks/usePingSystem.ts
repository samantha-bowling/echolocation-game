import { useState, useCallback } from 'react';
import { Position, Target, PhantomTarget, getTargetCenter, driftTarget } from '@/lib/game/coords';
import { audioEngine, type EchoSource } from '@/lib/audio/engine';
import { CustomGameConfig } from '@/lib/game/customConfig';
import { ChapterConfig } from '@/lib/game/chapters';

export interface StoredPing {
  position: Position;
  targetPosition: Position;
  timestamp: number;
  isReplayed?: boolean;
  /** Decoys that answered this ping, where they were and how they sounded */
  decoyReturns?: EchoSource[];
}

export interface PingSystemOptions {
  /** Pings available this round (Infinity for unlimited). */
  initialPings: number;
  arenaSize: { width: number; height: number };
  /** May be null while a screen is still setting up its first round. */
  target: Target | null;
  /** Decoys that answer every ping alongside the real target */
  decoys?: PhantomTarget[];
  config?: CustomGameConfig;
  chapterConfig?: ChapterConfig;
  /** Replays available this round (-1 = unlimited, 0/undefined = none). */
  replaysAvailable?: number;
  /** Restore a saved round (Custom mode resume). */
  initialHistory?: StoredPing[];
  onReplayUsed?: () => void;
  onTargetMove?: (newTarget: Target) => void;
  /** Called with the shrunken target (re-centered on its old center). */
  onTargetResize?: (resized: Target) => void;
}

const DEFAULT_CUSTOM_MOVE_DISTANCE = 30;

/** Max distance used to scale ping loudness/direction. */
export function getPingMaxDistance(arena: { width: number; height: number }): number {
  return Math.max(arena.width, arena.height);
}

export function usePingSystem({
  initialPings,
  arenaSize,
  target,
  decoys,
  config,
  chapterConfig,
  replaysAvailable,
  initialHistory,
  onReplayUsed,
  onTargetMove,
  onTargetResize,
}: PingSystemOptions) {
  const [pingHistory, setPingHistory] = useState<StoredPing[]>(() => initialHistory ?? []);
  const [pingsUsed, setPingsUsed] = useState(() => initialHistory?.length ?? 0);
  const [replaysUsed, setReplaysUsed] = useState(0);

  // Derived from props so a boon/config change takes effect immediately
  const pingsRemaining = Math.max(0, initialPings - pingsUsed);
  const replaysRemaining = replaysAvailable === -1
    ? -1
    : Math.max(0, (replaysAvailable ?? 0) - replaysUsed);

  /** Returns true if a ping was actually fired. */
  const handlePing = (clickPos: Position): boolean => {
    if (!target) return false;
    if (pingsRemaining <= 0) return false;

    const targetCenter = getTargetCenter(target);
    const decoyReturns: EchoSource[] = (decoys ?? [])
      .filter(d => d.tell)
      .map(d => ({ position: getTargetCenter(d), tell: d.tell }));
    setPingHistory(prev => [...prev, {
      position: clickPos,
      targetPosition: targetCenter,
      timestamp: Date.now(),
      isReplayed: false,
      decoyReturns,
    }]);

    audioEngine.playPingWithReturns(
      clickPos,
      [{ position: targetCenter }, ...decoyReturns],
      getPingMaxDistance(arenaSize)
    );

    // Haptic feedback on mobile
    if ('vibrate' in navigator) {
      navigator.vibrate(15);
    }

    setPingsUsed(prev => prev + 1);

    const mechanic = chapterConfig?.specialMechanic;
    const details = chapterConfig?.mechanicDetails;
    let nextTarget: Target = target;

    // Shrinking target (Chapter 2 & 5)
    if ((mechanic === 'shrinking_target' || mechanic === 'combined_challenge') && onTargetResize) {
      const shrinkAmount = details?.shrinkAmount || 3;
      const minSize = details?.minTargetSize || 40;
      const newSize = Math.max(minSize, target.size - shrinkAmount);
      // Shrink around the center so the target doesn't creep up-left
      const delta = (target.size - newSize) / 2;
      nextTarget = {
        ...target,
        size: newSize,
        position: { x: target.position.x + delta, y: target.position.y + delta },
      };
      onTargetResize(nextTarget);
    }

    // Moving target (Chapter 3 & 5)
    if ((mechanic === 'moving_target' || mechanic === 'combined_challenge') && onTargetMove) {
      onTargetMove(driftTarget(nextTarget, arenaSize, details?.moveDistance || 30));
    } else if (config?.movementMode === 'after-pings' && onTargetMove && !mechanic) {
      // Custom game movement
      onTargetMove(driftTarget(target, arenaSize, DEFAULT_CUSTOM_MOVE_DISTANCE));
    }

    return true;
  };

  const handleReplayPing = (pingIndex: number): boolean => {
    if (replaysRemaining !== -1 && replaysRemaining <= 0) return false;
    if (pingIndex < 0 || pingIndex >= pingHistory.length) return false;

    const originalPing = pingHistory[pingIndex];

    // Replay from the ORIGINAL positions, decoys included
    audioEngine.playPingWithReturns(
      originalPing.position,
      [{ position: originalPing.targetPosition }, ...(originalPing.decoyReturns ?? [])],
      getPingMaxDistance(arenaSize)
    );

    setReplaysUsed(prev => prev + 1);
    setPingHistory(prev => prev.map((p, i) =>
      i === pingIndex ? { ...p, isReplayed: true } : p
    ));

    onReplayUsed?.();
    return true;
  };

  const resetPings = useCallback(() => {
    setPingHistory([]);
    setPingsUsed(0);
    setReplaysUsed(0);
  }, []);

  return {
    pingHistory,
    pingsRemaining,
    pingsUsed,
    replaysRemaining,
    replaysUsed,
    handlePing,
    handleReplayPing,
    resetPings,
  };
}
