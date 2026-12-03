import { useState, useEffect, memo } from 'react';
import { Position, Target, getTargetCenter, PhantomTarget } from '@/lib/game/coords';
import { Hint } from '@/lib/game/hints';
import { GamePhase } from '@/hooks/useGamePhase';
import { StoredPing } from '@/hooks/usePingSystem';
import { ArrowRight, ArrowUp, Volume2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { isCheatActive } from '@/lib/game/cheats';
import { SonarFilterDefs } from './sonar/ConsoleParts';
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

  const greaseFilter = { filter: 'url(#sonar-grease)' } as const;
  const isReplayableNow = (onPingReplay && (replaysRemaining === undefined || replaysRemaining === -1 || replaysRemaining > 0)) && gamePhase === 'pinging';

  return (
    <div className="relative flex items-center justify-center">
      <SonarFilterDefs />

      {/* Hint, typed on the scope */}
      {showHint && currentHint && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 max-w-xs px-3 py-2 rounded bg-black/70 border border-sonar-phosphor/40 animate-fade-in pointer-events-none">
          <div className="flex items-center gap-2 font-crt text-lg sonar-phosphor-text">
            {currentHint.visualCue?.type === 'arrow' && (
              <ArrowRight
                className="w-4 h-4 text-sonar-phosphor"
                style={{ transform: `rotate(${(currentHint.visualCue.data.angle * 180 / Math.PI)}deg)` }}
              />
            )}
            <p>{currentHint.message}</p>
          </div>
        </div>
      )}

      {/* The scope (CRT tube) */}
      <div
        ref={canvasRef}
        onClick={onCanvasClick}
        className="relative sonar-scope overflow-hidden select-none touch-manipulation"
        style={{
          width: arenaSize.width,
          height: arenaSize.height,
          borderRadius: `${Math.round(arenaSize.width * 0.048)}px / ${Math.round(arenaSize.height * 0.062)}px`,
          cursor: gamePhase === 'placing' ? 'crosshair' : 'pointer',
          overscrollBehavior: 'none',
          touchAction: 'manipulation',
        }}
      >
        {/* Target movement indicator */}
        {showTargetMovementIndicator && targetMoveCount > 0 && (
          <div className="absolute top-3 right-4 z-10 flex items-center gap-1 font-crt text-lg sonar-phosphor-text opacity-80 pointer-events-none">
            {lastDriftAngle !== null && (
              <ArrowUp
                className="w-4 h-4"
                aria-label="Last drift direction"
                style={{ transform: `rotate(${lastDriftAngle + 90}deg)` }}
              />
            )}
            TARGET MOVED {targetMoveCount}X
          </div>
        )}

        {/* Motion trails: where the target has been (after the round) */}
        {gameState === 'summary' && targetMoveHistory.length > 0 && (
          <svg className="absolute inset-0 pointer-events-none" style={{ width: '100%', height: '100%' }} aria-hidden="true">
            <defs>
              <marker id="arrowhead" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                <polygon points="0 0, 6 3, 0 6" fill="rgb(var(--sonar-phosphor))" opacity="0.5" />
              </marker>
            </defs>
            {targetMoveHistory.map((pos, i) => (
              <g key={i}>
                <circle
                  cx={pos.x}
                  cy={pos.y}
                  r={target.size / 2}
                  fill="none"
                  stroke="rgb(var(--sonar-phosphor))"
                  strokeWidth="1"
                  strokeDasharray="4 3"
                  strokeOpacity={0.15 + (i / targetMoveHistory.length) * 0.15}
                />
                <line
                  x1={pos.x}
                  y1={pos.y}
                  x2={i === targetMoveHistory.length - 1 ? targetCenter.x : targetMoveHistory[i + 1].x}
                  y2={i === targetMoveHistory.length - 1 ? targetCenter.y : targetMoveHistory[i + 1].y}
                  stroke="rgb(var(--sonar-phosphor))"
                  strokeWidth="1.5"
                  strokeOpacity="0.35"
                  markerEnd="url(#arrowhead)"
                />
              </g>
            ))}
          </svg>
        )}

        {/* Contacts during play: decoys plus the real target's starting circle, all identical */}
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
                "absolute rounded-full border-[1.5px] border-dashed border-sonar-phosphor/50 animate-glitch",
                circle.isPhantom && phantomsDimmed && "opacity-40",
                crossed && "opacity-60"
              )}
              style={{
                left: circle.target.position.x,
                top: circle.target.position.y,
                width: circle.target.size,
                height: circle.target.size,
                boxShadow: '0 0 10px rgb(var(--sonar-phosphor) / 0.2)',
              }}
            >
              {crossed && (
                <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 100 100" aria-hidden="true" style={greaseFilter}>
                  <path d="M22 24 L78 76 M78 22 L24 78" stroke="#F0E2A0" strokeOpacity="0.9" strokeWidth="7" strokeLinecap="round" fill="none" />
                </svg>
              )}
            </div>
          );
        })}
        {isPlaying && !decoysHiddenWhilePlaying && decoyCircles.length > 0 && (
          <div className="absolute left-5 bottom-4 z-10 font-marker text-base text-sonar-grease/80 pointer-events-none" style={greaseFilter}>
            every contact answers · right-click to cross out
          </div>
        )}

        {/* Decoys and the real target, labeled after the round */}
        {phantomTargets.length > 0 && !isPlaying && (
          <>
            {phantomTargets.map((phantom) => {
              const phantomCenter = getTargetCenter(phantom);
              return (
                <div key={phantom.id}>
                  <div
                    className="absolute rounded-full border border-dashed border-sonar-phosphor/40"
                    style={{ left: phantom.position.x, top: phantom.position.y, width: phantom.size, height: phantom.size }}
                  />
                  <div
                    className="absolute font-crt text-lg sonar-phosphor-text opacity-70"
                    style={{ left: phantomCenter.x - 26, top: phantomCenter.y - phantom.size / 2 - 26 }}
                  >
                    DECOY
                  </div>
                </div>
              );
            })}
          </>
        )}

        {/* Reveal Target cheat: random faint blink */}
        {showRevealHint && (
          <div
            className="absolute rounded-full pointer-events-none"
            style={{
              left: target.position.x,
              top: target.position.y,
              width: target.size,
              height: target.size,
              background: 'rgb(var(--sonar-phosphor) / 0.06)',
            }}
          />
        )}

        {/* Ripple when a ping goes out */}
        {ripples.map(ripple => (
          <div
            key={ripple.id}
            className="ping-ripple"
            style={{ left: ripple.x - 20, top: ripple.y - 20, width: 40, height: 40 }}
          />
        ))}

        {/* Lines between pings, and from the guess to the target after the round */}
        {showPingLocations && pingHistory.length > 1 && (
          <svg className="absolute inset-0 pointer-events-none" style={{ width: '100%', height: '100%' }} aria-hidden="true">
            {pingHistory.slice(0, -1).map((ping, i) => (
              <line
                key={i}
                x1={ping.position.x}
                y1={ping.position.y}
                x2={pingHistory[i + 1].position.x}
                y2={pingHistory[i + 1].position.y}
                stroke="rgb(var(--sonar-phosphor))"
                strokeWidth="1"
                strokeOpacity="0.2"
                strokeDasharray="4 4"
              />
            ))}
          </svg>
        )}
        {(gameState === 'summary' || gameState === 'round-transition') && finalGuess && (
          <svg className="absolute inset-0 pointer-events-none" style={{ width: '100%', height: '100%' }} aria-hidden="true">
            <line
              x1={finalGuess.x}
              y1={finalGuess.y}
              x2={targetCenter.x}
              y2={targetCenter.y}
              stroke="rgb(var(--sonar-phosphor))"
              strokeWidth="1.5"
              strokeOpacity="0.7"
              strokeDasharray="6 4"
            />
          </svg>
        )}

        {/* Pings: phosphor blips with grease-pencil numbers */}
        {showPingLocations && pingHistory.map((ping, i) => {
          const isLatest = i === pingHistory.length - 1;
          const hasBeenReplayed = ping.isReplayed;
          const blipOpacity = isLatest ? 1 : 0.65 - (i / pingHistory.length) * 0.3;
          const hit = isMobile ? 32 : 26;
          return (
            <div
              key={i}
              onClick={(e) => {
                if (isReplayableNow) {
                  e.stopPropagation();
                  onPingReplay!(i);
                }
              }}
              className={cn(
                "absolute rounded-full flex items-center justify-center transition-transform",
                isReplayableNow && "cursor-pointer hover:scale-125",
                hasBeenReplayed && "ring-1 ring-sonar-amber/70"
              )}
              style={{ left: ping.position.x - hit / 2, top: ping.position.y - hit / 2, width: hit, height: hit }}
              title={isReplayableNow ? 'Click to replay ping' : undefined}
            >
              <span
                className="block rounded-full"
                style={{
                  width: isLatest ? 12 : 8,
                  height: isLatest ? 12 : 8,
                  opacity: blipOpacity,
                  background: isLatest ? '#F0FFF2' : 'rgb(var(--sonar-phosphor))',
                  boxShadow: isLatest
                    ? '0 0 8px 3px rgb(var(--sonar-phosphor)), 0 0 30px 10px rgb(var(--sonar-phosphor) / 0.5)'
                    : '0 0 10px 3px rgb(var(--sonar-phosphor) / 0.35)',
                }}
              />
              <span
                className="absolute font-marker text-[26px] leading-none text-sonar-grease/90 pointer-events-none"
                style={{ left: hit - 2, top: -hit + 2, textShadow: '0 0 2px rgba(0,0,0,0.8)' }}
              >
                {isReplayableNow ? <Volume2 className="w-4 h-4" aria-label={`Replay ping ${i + 1}`} /> : i + 1}
              </span>
            </div>
          );
        })}

        {/* Final guess: grease-pencil X on the glass */}
        {finalGuess && (
          <div className="absolute w-10 h-10 pointer-events-none" style={{ left: finalGuess.x - 20, top: finalGuess.y - 20 }} aria-hidden="true">
            <svg className="w-full h-full" viewBox="0 0 40 40" style={greaseFilter}>
              <path d="M8 8 L32 32 M32 8 L8 32" stroke="#FFB238" strokeWidth="4" strokeLinecap="round" fill="none" />
            </svg>
          </div>
        )}

        {/* The real target, revealed after the guess */}
        {(gameState === 'summary' || gameState === 'round-transition') && (
          <>
            <div
              className="absolute rounded-full border-2 border-sonar-phosphor"
              style={{
                left: target.position.x,
                top: target.position.y,
                width: target.size,
                height: target.size,
                boxShadow: '0 0 16px rgb(var(--sonar-phosphor) / 0.6), inset 0 0 16px rgb(var(--sonar-phosphor) / 0.4)',
              }}
            />
            <div
              className="absolute w-3.5 h-3.5 rounded-full"
              style={{
                left: targetCenter.x - 7,
                top: targetCenter.y - 7,
                background: '#F0FFF2',
                boxShadow: '0 0 10px 4px rgb(var(--sonar-phosphor)), 0 0 44px 14px rgb(var(--sonar-phosphor) / 0.55)',
              }}
            />
            <div
              className="absolute font-crt text-2xl sonar-phosphor-text whitespace-nowrap"
              style={{
                // Keep the label on the scope when the target is near the right edge
                left: targetCenter.x + target.size / 2 + 90 > arenaSize.width
                  ? targetCenter.x - target.size / 2 - 86
                  : targetCenter.x + target.size / 2 + 8,
                top: Math.max(6, targetCenter.y - target.size / 2 - 10),
              }}
            >
              CONTACT
            </div>
          </>
        )}

        {/* Tube surface: scan lines, an occasional rolling band, smudged glass */}
        <span aria-hidden="true" className="sonar-scanlines absolute inset-0 pointer-events-none" />
        <span aria-hidden="true" className="sonar-rollband absolute left-0 right-0 top-0 pointer-events-none" />
        <span aria-hidden="true" className="sonar-glass absolute inset-0 opacity-90 pointer-events-none" />
      </div>
    </div>
  );
});
