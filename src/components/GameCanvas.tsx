import { useState, useEffect, memo } from 'react';
import { Position, Target, getTargetCenter, PhantomTarget } from '@/lib/game/coords';
import { Hint } from '@/lib/game/hints';
import { GamePhase } from '@/hooks/useGamePhase';
import { StoredPing } from '@/hooks/usePingSystem';
import { ArrowRight, ArrowUp, Volume2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { isCheatActive } from '@/lib/game/cheats';
import { useIsMobile } from '@/hooks/use-mobile';

interface Ripple {
  id: number;
  x: number;
  y: number;
}

export interface GameCanvasProps {
  arenaSize: { width: number; height: number };
  target: Target;
  pingHistory: StoredPing[];
  finalGuess: Position | null;
  gamePhase: GamePhase;
  gameState: string;
  showHint: boolean;
  currentHint: Hint | null;
  targetMoveCount?: number;
  targetMoveHistory?: Position[];
  phantomTargets?: PhantomTarget[];
  showTargetMovementIndicator?: boolean;
  showPingLocations?: boolean;
  onCanvasClick: (e: React.MouseEvent<HTMLDivElement>) => void;
  onPingReplay?: (pingIndex: number) => void;
  replaysRemaining?: number;
  replaysUsed?: number;
  canvasRef: React.RefObject<HTMLDivElement>;
  chapter?: number; // Classic mode chapter (undefined for Custom/Tutorial)
  /**
   * Phantom chapters: where the real target started, drawn exactly like the
   * decoys so the player sees N+1 identical circles and must listen.
   */
  realTargetDecoy?: Target;
  /** Phantom Sight boon: decoys render fainter than the real circle. */
  phantomsDimmed?: boolean;
  /** Custom mode decoys are heard, not seen, until the round ends. */
  decoysHiddenWhilePlaying?: boolean;
}

export const GameCanvas = memo(function GameCanvas({
  arenaSize,
  target,
  pingHistory,
  finalGuess,
  gamePhase,
  gameState,
  showHint,
  currentHint,
  targetMoveCount = 0,
  targetMoveHistory = [],
  phantomTargets = [],
  showTargetMovementIndicator = false,
  showPingLocations = true,
  onCanvasClick,
  onPingReplay,
  replaysRemaining,
  replaysUsed,
  canvasRef,
  chapter,
  realTargetDecoy,
  phantomsDimmed = false,
  decoysHiddenWhilePlaying = false,
}: GameCanvasProps) {
  const targetCenter = getTargetCenter(target);
  const [showRevealHint, setShowRevealHint] = useState(false);
  const [ripples, setRipples] = useState<Ripple[]>([]);
  const isMobile = useIsMobile();

  // Ripple when a new ping lands
  const lastPing = pingHistory.length > 0 ? pingHistory[pingHistory.length - 1] : null;
  const lastPingTimestamp = lastPing?.timestamp;
  const lastPingX = lastPing?.position.x;
  const lastPingY = lastPing?.position.y;
  useEffect(() => {
    if (lastPingTimestamp === undefined || lastPingX === undefined || lastPingY === undefined) return;
    const newRipple: Ripple = { id: lastPingTimestamp, x: lastPingX, y: lastPingY };
    setRipples(prev => [...prev, newRipple]);
    const timeout = setTimeout(() => {
      setRipples(prev => prev.filter(r => r.id !== newRipple.id));
    }, 600);
    return () => clearTimeout(timeout);
  }, [lastPingTimestamp, lastPingX, lastPingY]);

  // Random blink effect for REVEAL_TARGET cheat (only Chapters 2-3)
  useEffect(() => {
    const isChapters2or3 = chapter === 2 || chapter === 3;
    if (!isCheatActive('REVEAL_TARGET') || !isChapters2or3 || gameState === 'summary' || gameState === 'round-transition') {
      setShowRevealHint(false);
      return;
    }

    let timeout: ReturnType<typeof setTimeout>;
    const scheduleNextBlink = () => {
      // Random interval between blinks: 3-8 seconds, each blink lasts 200ms
      timeout = setTimeout(() => {
        setShowRevealHint(true);
        timeout = setTimeout(() => {
          setShowRevealHint(false);
          scheduleNextBlink();
        }, 200);
      }, 3000 + Math.random() * 5000);
    };

    scheduleNextBlink();
    return () => clearTimeout(timeout);
  }, [gameState, chapter]);

  const isPlaying = gameState !== 'summary' && gameState !== 'round-transition';

  // Player's own "this one's fake" marks on decoy circles (reset each round)
  const [crossedOut, setCrossedOut] = useState<string[]>([]);
  useEffect(() => {
    setCrossedOut([]);
  }, [phantomTargets, realTargetDecoy]);
  const toggleCrossedOut = (key: string) =>
    setCrossedOut(prev => (prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]));

  // Real target's starting circle + phantoms, shuffled into a stable order
  const decoyCircles = [
    ...phantomTargets.map(p => ({ key: p.id, target: p as Target, isPhantom: true })),
    ...(realTargetDecoy && phantomTargets.length > 0
      ? [{ key: 'real-decoy', target: realTargetDecoy, isPhantom: false }]
      : []),
  ].sort((a, b) => a.target.position.x - b.target.position.x);

  // Direction of the most recent drift (degrees, 0 = right)
  const lastDriftAngle = targetMoveHistory.length > 0
    ? (() => {
        const from = targetMoveHistory[targetMoveHistory.length - 1];
        return Math.atan2(targetCenter.y - from.y, targetCenter.x - from.x) * 180 / Math.PI;
      })()
    : null;

  return (
    <div className="relative flex items-center justify-center">
      {/* Hint Display */}
      {showHint && currentHint && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-10 flat-card bg-accent/20 border-accent/50 backdrop-blur-sm max-w-xs animate-fade-in">
          <div className="flex items-center gap-2 text-accent-foreground">
            {currentHint.visualCue?.type === 'arrow' && (
              <ArrowRight 
                className="w-4 h-4 text-accent" 
                style={{ 
                  transform: `rotate(${(currentHint.visualCue.data.angle * 180 / Math.PI)}deg)` 
                }}
              />
            )}
            <p className="text-sm font-medium">{currentHint.message}</p>
          </div>
        </div>
      )}

      {/* Game Canvas */}
      <div
        ref={canvasRef}
        onClick={onCanvasClick}
        className="relative bg-card border-2 border-border rounded-2xl shadow-lg overflow-hidden select-none touch-manipulation"
        style={{
          width: arenaSize.width,
          height: arenaSize.height,
          cursor: gamePhase === 'placing' ? 'crosshair' : 'pointer',
          overscrollBehavior: 'none',
          touchAction: 'manipulation',
        }}
      >
        {/* Target Movement Indicator */}
        {showTargetMovementIndicator && targetMoveCount > 0 && (
          <div className="absolute top-2 right-2 flex items-center gap-1 text-xs text-muted-foreground bg-muted/80 px-2 py-1 rounded">
            {lastDriftAngle !== null && (
              <ArrowUp
                className="w-3 h-3"
                aria-label="Last drift direction"
                style={{ transform: `rotate(${lastDriftAngle + 90}deg)` }}
              />
            )}
            Target moved {targetMoveCount}x
          </div>
        )}

        {/* Motion Trails - Show target movement history */}
        {gameState === 'summary' && targetMoveHistory.length > 0 && (
          <svg
            className="absolute inset-0 pointer-events-none"
            style={{ width: '100%', height: '100%' }}
          >
            <defs>
              <marker
                id="arrowhead"
                markerWidth="6"
                markerHeight="6"
                refX="5"
                refY="3"
                orient="auto"
              >
                <polygon
                  points="0 0, 6 3, 0 6"
                  fill="hsl(var(--muted-foreground))"
                  opacity="0.4"
                />
              </marker>
            </defs>
            {targetMoveHistory.map((pos, i) => (
              <g key={i}>
                {/* Ghost target at previous position */}
                <circle
                  cx={pos.x}
                  cy={pos.y}
                  r={target.size / 2}
                  fill="hsl(var(--muted))"
                  opacity={0.1 + (i / targetMoveHistory.length) * 0.1}
                  stroke="hsl(var(--muted-foreground))"
                  strokeWidth="1"
                  strokeDasharray="4 2"
                  strokeOpacity="0.2"
                />
                {/* Arrow to next position */}
                {i < targetMoveHistory.length && (
                  <line
                    x1={pos.x}
                    y1={pos.y}
                    x2={i === targetMoveHistory.length - 1 ? targetCenter.x : targetMoveHistory[i + 1].x}
                    y2={i === targetMoveHistory.length - 1 ? targetCenter.y : targetMoveHistory[i + 1].y}
                    stroke="hsl(var(--muted-foreground))"
                    strokeWidth="1.5"
                    strokeOpacity="0.3"
                    markerEnd="url(#arrowhead)"
                  />
                )}
              </g>
            ))}
          </svg>
        )}

        {/* Phantom Targets - Show during gameplay */}
        {isPlaying && !decoysHiddenWhilePlaying && decoyCircles.map((circle) => {
          const crossed = crossedOut.includes(circle.key);
          return (
            <div
              key={circle.key}
              onContextMenu={(e) => {
                e.preventDefault();
                toggleCrossedOut(circle.key);
              }}
              title={crossed ? 'Crossed out. Right-click to restore' : 'Right-click to cross out'}
              className={cn(
                "absolute rounded-full border-2 border-muted-foreground/20 bg-muted/10 animate-glitch",
                circle.isPhantom && phantomsDimmed && "opacity-40",
                crossed && "opacity-50"
              )}
              style={{
                left: circle.target.position.x,
                top: circle.target.position.y,
                width: circle.target.size,
                height: circle.target.size,
              }}
            >
              {crossed && (
                <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 100 100" aria-hidden="true">
                  <path d="M22 24 L78 76 M78 22 L24 78" stroke="hsl(var(--echo-warning))" strokeWidth="7" strokeLinecap="round" fill="none" />
                </svg>
              )}
            </div>
          );
        })}
        {isPlaying && !decoysHiddenWhilePlaying && decoyCircles.length > 0 && (
          <div className="absolute left-3 bottom-3 text-xs text-muted-foreground bg-muted/70 px-2 py-1 rounded pointer-events-none">
            Every contact answers. Right-click one to cross it out.
          </div>
        )}

        {/* Phantom Targets - Show with labels in summary */}
        {phantomTargets.length > 0 && !isPlaying && (
          <>
            {phantomTargets.map((phantom) => {
              const phantomCenter = getTargetCenter(phantom);
              return (
                <div key={phantom.id}>
                  <div
                    className="absolute rounded-full border-2 border-muted-foreground/30 bg-muted/20"
                    style={{
                      left: phantom.position.x,
                      top: phantom.position.y,
                      width: phantom.size,
                      height: phantom.size,
                    }}
                  />
                  <div
                    className="absolute text-xs font-semibold text-muted-foreground px-2 py-1 bg-muted/80 rounded"
                    style={{
                      left: phantomCenter.x - 25,
                      top: phantomCenter.y - 30,
                    }}
                  >
                    DECOY
                  </div>
                </div>
              );
            })}
          </>
        )}

        {/* Reveal Target Cheat - Random Quick Blink */}
        {showRevealHint && (
          <div
            className="absolute rounded-full border border-accent/20 pointer-events-none transition-opacity duration-100"
            style={{
              left: target.position.x,
              top: target.position.y,
              width: target.size,
              height: target.size,
              background: 'rgba(59, 130, 246, 0.08)',
              opacity: 0.15,
            }}
          />
        )}

        {/* Ripple effects */}
        {ripples.map(ripple => (
          <div
            key={ripple.id}
            className="ping-ripple"
            style={{
              left: ripple.x - 20,
              top: ripple.y - 20,
              width: 40,
              height: 40,
            }}
          />
        ))}

        {/* Consolidated SVG overlay for all connecting lines */}
        {showPingLocations && pingHistory.length > 1 && (
          <svg
            className="absolute inset-0 pointer-events-none"
            style={{ width: '100%', height: '100%' }}
          >
            {pingHistory.slice(0, -1).map((ping, i) => (
              <line
                key={i}
                x1={ping.position.x}
                y1={ping.position.y}
                x2={pingHistory[i + 1].position.x}
                y2={pingHistory[i + 1].position.y}
                stroke="hsl(var(--primary))"
                strokeWidth="1"
                strokeOpacity="0.3"
                strokeDasharray="4 4"
              />
            ))}
            {/* Guess-to-target line */}
            {(gameState === 'summary' || gameState === 'round-transition') && finalGuess && (
              <line
                x1={finalGuess.x}
                y1={finalGuess.y}
                x2={targetCenter.x}
                y2={targetCenter.y}
                stroke="hsl(var(--accent))"
                strokeWidth="2"
                strokeDasharray="6 3"
              />
            )}
          </svg>
        )}

        {/* Ping History markers */}
        {showPingLocations && pingHistory.map((ping, i) => {
          const isReplayable = onPingReplay && (replaysRemaining === undefined || replaysRemaining === -1 || replaysRemaining > 0);
          const hasBeenReplayed = ping.isReplayed;
          
          return (
            <div
              key={i}
              onClick={(e) => {
                if (isReplayable && gamePhase === 'pinging') {
                  e.stopPropagation();
                  onPingReplay(i);
                }
              }}
              className={cn(
                "absolute rounded-full transition-all flex items-center justify-center text-xs font-bold",
                isMobile ? "w-8 h-8" : "w-6 h-6",
                isReplayable && gamePhase === 'pinging'
                  ? "cursor-pointer hover:scale-125 hover:border-2 hover:border-accent bg-primary/40"
                  : "bg-primary",
                hasBeenReplayed && "ring-2 ring-accent ring-offset-1 ring-offset-background"
              )}
              style={{
                left: ping.position.x - (isMobile ? 16 : 12),
                top: ping.position.y - (isMobile ? 16 : 12),
                opacity: 0.6 - (i / pingHistory.length) * 0.3,
                animation: hasBeenReplayed ? 'pulse 1s ease-in-out' : 'none',
              }}
              title={isReplayable ? 'Click to replay ping' : undefined}
            >
              {isReplayable && gamePhase === 'pinging' ? (
                <Volume2 className="w-3 h-3 text-primary-foreground" />
              ) : (
                <span className="text-primary-foreground">{i + 1}</span>
              )}
              <div className="absolute inset-0 rounded-full bg-primary/30 animate-ping-fade" />
            </div>
          );
        })}

        {/* Final Guess Marker */}
        {finalGuess && (
          <div
            className="absolute w-8 h-8"
            style={{
              left: finalGuess.x - 16,
              top: finalGuess.y - 16,
            }}
          >
            <div className="relative w-full h-full">
              {/* Crosshair */}
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-full h-0.5 bg-destructive" />
              </div>
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-0.5 h-full bg-destructive" />
              </div>
              <div className="absolute inset-0 rounded-full border-2 border-destructive animate-ping" />
            </div>
          </div>
        )}

        {/* Show target after guess is confirmed */}
        {(gameState === 'summary' || gameState === 'round-transition') && (
          <>
            <div
              className="absolute rounded-full border-2 border-accent bg-accent/20"
              style={{
                left: target.position.x,
                top: target.position.y,
                width: target.size,
                height: target.size,
              }}
            />
            <div
              className="absolute text-xs font-semibold text-accent px-2 py-1 bg-accent/80 rounded"
              style={{
                left: targetCenter.x - 20,
                top: targetCenter.y - 30,
              }}
            >
              REAL
            </div>
          </>
        )}
      </div>
    </div>
  );
});
