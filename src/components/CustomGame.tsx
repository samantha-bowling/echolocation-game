import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Pause, Radio, Settings as SettingsIcon, Check, Save, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CustomGameConfig, DEFAULT_CUSTOM_CONFIG, getArenaDimensions } from '@/lib/game/customConfig';
import { generateTargetPosition, getTargetCenter, Position, Target, PhantomTarget } from '@/lib/game/coords';
import { createCustomDecoys } from '@/lib/game/chapters';
import { calculateRoundProximity } from '@/lib/game/distance';
import { calculateCustomScore, checkWinCondition } from '@/lib/game/scoring';
import { PostRoundSummary } from './PostRoundSummary';
import { GameCanvas } from './GameCanvas';
import { GameStats } from './GameStats';
import { PauseMenu } from './PauseMenu';
import { recordCustomGame } from '@/lib/game/customStats';
import { useGameTimer } from '@/hooks/useGameTimer';
import { usePingSystem } from '@/hooks/usePingSystem';
import { useGamePhase } from '@/hooks/useGamePhase';
import { useHintSystem } from '@/hooks/useHintSystem';
import { useArenaSize } from '@/hooks/useArenaSize';
import { useIsMobile } from '@/hooks/use-mobile';
import { useGameAudio } from '@/hooks/useGameAudio';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';
import { cn } from '@/lib/utils';
import { getSaveSlot, updateSaveSlot, createSaveSlot, deleteSaveSlot, autoGenerateSlotName } from '@/lib/game/saveSlotManager';
import { CustomGameSession, type CustomRoundResult } from '@/lib/game/customSession';
import { sessionSyncManager } from '@/lib/game/customSessionSync';
import { toast } from '@/hooks/use-toast';

interface LoadedCustomGame {
  slotId: string;
  config: CustomGameConfig;
  session: CustomGameSession | null;
}

/**
 * Loads (or creates) the save slot, then mounts the game with that session.
 * The game view only mounts once the session is known, so its initial state
 * comes from the save instead of defaults.
 */
export function CustomGame() {
  const location = useLocation();
  const navigate = useNavigate();
  const [loaded, setLoaded] = useState<LoadedCustomGame | null>(null);

  useEffect(() => {
    let cancelled = false;

    const loadSession = async () => {
      const slotId = location.state?.slotId;
      const createNew = location.state?.createNewSlot;

      if (createNew) {
        const slotName = location.state?.slotName || await autoGenerateSlotName();
        const gameConfig: CustomGameConfig = location.state?.config || DEFAULT_CUSTOM_CONFIG;

        const newSlot = await createSaveSlot(slotName, {
          config: gameConfig,
          currentRound: 1,
          roundScores: [],
          target: generateTargetPosition(getArenaDimensions(gameConfig.arenaSize), gameConfig.targetSize),
          pingHistory: [],
          finalGuess: null,
          pingsUsed: 0,
          elapsedTime: 0,
          finalTime: null,
          targetMoveCount: 0,
          gamePhase: 'pinging',
          scoreResult: null,
          gameState: 'playing',
          timestamp: Date.now(),
        });

        if (!cancelled) setLoaded({ slotId: newSlot.id, config: gameConfig, session: null });
      } else if (slotId) {
        const slot = await getSaveSlot(slotId);
        if (cancelled) return;
        if (slot) {
          setLoaded({ slotId, config: slot.session.config, session: slot.session });
        } else {
          toast({
            title: 'Save Not Found',
            description: 'This saved game no longer exists.',
            variant: 'destructive'
          });
          navigate('/custom');
        }
      } else {
        // No slot specified - shouldn't happen, go back
        navigate('/custom');
      }
    };

    loadSession();
    return () => {
      cancelled = true;
    };
  }, [location.state, navigate]);

  if (!loaded) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center space-y-3">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-muted-foreground">Loading game...</p>
        </div>
      </div>
    );
  }

  return (
    <CustomGameView
      key={loaded.slotId}
      slotId={loaded.slotId}
      config={loaded.config}
      resumedSession={loaded.session}
    />
  );
}

interface CustomGameViewProps {
  slotId: string;
  config: CustomGameConfig;
  resumedSession: CustomGameSession | null;
}

/** True if a target fits inside the arena (saves made on a bigger screen may not). */
function targetFits(target: Target | undefined, arena: { width: number; height: number }): target is Target {
  return !!target
    && target.position.x >= 0 && target.position.y >= 0
    && target.position.x + target.size <= arena.width
    && target.position.y + target.size <= arena.height;
}

function CustomGameView({ slotId: activeSlotId, config, resumedSession }: CustomGameViewProps) {
  const navigate = useNavigate();
  const canvasRef = useRef<HTMLDivElement>(null);
  const isMobile = useIsMobile();

  const arenaSize = useArenaSize(getArenaDimensions(config.arenaSize));
  useGameAudio(arenaSize);

  // Only restore an in-progress round if its target fits this screen
  const canRestoreRound = !!resumedSession && targetFits(resumedSession.target, arenaSize);

  const [gameState, setGameState] = useState<'playing' | 'round-transition' | 'summary'>(
    resumedSession?.gameState || 'playing'
  );
  const [currentRound, setCurrentRound] = useState(resumedSession?.currentRound || 1);
  const [roundScores, setRoundScores] = useState<Array<{ total: number; proximity: number; pingsUsed: number; hasWon: boolean }>>(
    resumedSession?.roundScores || []
  );
  const [target, setTarget] = useState<Target>(() =>
    canRestoreRound ? resumedSession!.target : generateTargetPosition(arenaSize, config.targetSize)
  );
  // "Decoy Sounds": invisible decoys that answer every ping (revealed after the round)
  const makeDecoys = useCallback((forTarget: Target): PhantomTarget[] =>
    config.decoys ? createCustomDecoys(arenaSize, forTarget) : [],
  [config.decoys, arenaSize]);
  const [decoys, setDecoys] = useState<PhantomTarget[]>(() => makeDecoys(target));
  const startNewTarget = () => {
    const next = generateTargetPosition(arenaSize, config.targetSize);
    setTarget(next);
    setDecoys(makeDecoys(next));
  };
  const [scoreResult, setScoreResult] = useState<CustomRoundResult | null>(resumedSession?.scoreResult || null);
  const [targetMoveCount, setTargetMoveCount] = useState(resumedSession?.targetMoveCount || 0);
  const [showSummaryModal, setShowSummaryModal] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'idle'>('idle');
  const [isMultiTab, setIsMultiTab] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  
  // Throttling for auto-save
  const lastSaveTimeRef = useRef<number>(0);
  const SAVE_THROTTLE_MS = 5000; // 5 seconds (increased from 2s)
  const trailingSaveRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestSaveRef = useRef<() => void>(() => {});

  const { gamePhase, finalGuess, setFinalGuess, restoreFinalGuess, handlePlaceFinalGuess, handleRepositionGuess, handleGoBackToPinging, resetPhase } = useGamePhase(
    canRestoreRound ? { phase: resumedSession!.gamePhase, finalGuess: resumedSession!.finalGuess } : undefined
  );
  const { elapsedTime, finalTime, resetTimer, startTimer } = useGameTimer({ 
    enabled: config.timerEnabled, 
    gamePhase,
    startOnFirstPing: true,
    paused: isPaused,
    initialElapsedSeconds: canRestoreRound && resumedSession!.pingHistory.length > 0 && resumedSession!.gameState === 'playing'
      ? resumedSession!.elapsedTime
      : 0,
  });
  
  const handleTargetMove = (newTarget: Target) => {
    setTarget(newTarget);
    setTargetMoveCount(prev => prev + 1);
  };

  const { pingHistory, pingsRemaining, pingsUsed, replaysRemaining, replaysUsed, handlePing, handleReplayPing, resetPings } = usePingSystem({
    initialPings: config.pingsMode === 'unlimited' ? Infinity : config.pingsCount,
    arenaSize,
    target,
    decoys,
    config,
    replaysAvailable: config.pingReplaysEnabled ? (config.replaysCount === 0 ? -1 : config.replaysCount) : 0,
    initialHistory: canRestoreRound ? resumedSession!.pingHistory : undefined,
    onTargetMove: handleTargetMove,
  });

  const { currentHint, showHint, setShowHint } = useHintSystem({
    enabled: config.hintsEnabled,
    pingsUsed,
    totalPings: config.pingsMode === 'unlimited' ? 10 : config.pingsCount,
    target,
    pingHistory,
    arenaSize,
  });

  // Multi-tab synchronization
  useEffect(() => {
    if (!sessionSyncManager.isAvailable()) {
      return;
    }

    // Subscribe to session updates from other tabs
    const unsubscribeSession = sessionSyncManager.subscribe((syncedSession) => {
      if (!syncedSession) {
        // Session cleared in another tab
        toast({
          title: 'Game Ended',
          description: 'Session ended in another tab',
          duration: 3000,
        });
        navigate('/custom');
        return;
      }
      
      // Session updated in another tab - sync state
      setGameState(syncedSession.gameState);
      setCurrentRound(syncedSession.currentRound);
      setRoundScores(syncedSession.roundScores);
      setTarget(syncedSession.target);
      setDecoys(makeDecoys(syncedSession.target));
      restoreFinalGuess(syncedSession.finalGuess);
      setTargetMoveCount(syncedSession.targetMoveCount);
      setScoreResult(syncedSession.scoreResult);
      
      // Show brief sync notification
      toast({
        title: 'Game Synced',
        description: 'Updated from another tab',
        duration: 2000,
      });
    });
    
    // Subscribe to tab count updates
    const unsubscribeTabCount = sessionSyncManager.subscribeTabCount((count) => {
      setIsMultiTab(count > 1);
    });
    
    return () => {
      unsubscribeSession();
      unsubscribeTabCount();
    };
  }, [navigate, restoreFinalGuess, makeDecoys]);

  // Throttled save function
  const saveGameThrottled = useCallback(async () => {
    if (gameState === 'summary') return; // Don't save completed games
    
    const now = Date.now();
    const sinceLastSave = now - lastSaveTimeRef.current;
    if (sinceLastSave < SAVE_THROTTLE_MS) {
      // Inside the throttle window: schedule one trailing save so the latest
      // state is always written, even if nothing else changes afterwards.
      if (trailingSaveRef.current === null) {
        trailingSaveRef.current = setTimeout(() => {
          trailingSaveRef.current = null;
          latestSaveRef.current();
        }, SAVE_THROTTLE_MS - sinceLastSave);
      }
      return;
    }
    
    lastSaveTimeRef.current = now;
    setSaveStatus('saving');
    
    const sessionData: CustomGameSession = {
      config,
      gameState,
      currentRound,
      roundScores,
      target,
      pingHistory: pingHistory || [],
      finalGuess,
      pingsUsed,
      elapsedTime,
      finalTime,
      targetMoveCount,
      gamePhase,
      scoreResult,
      timestamp: now,
    };
    
    // Update or create slot
    const slot = await getSaveSlot(activeSlotId);
    if (slot) {
      await updateSaveSlot(activeSlotId, sessionData);
    } else {
      await createSaveSlot('Current Game', sessionData, activeSlotId);
    }
    
    // Broadcast update to other tabs
    sessionSyncManager.broadcastSessionUpdate(sessionData);
    
    // Mark as saved after brief delay
    setTimeout(() => setSaveStatus('saved'), 300);
    
    // Return to idle after 2 seconds
    setTimeout(() => setSaveStatus('idle'), 2000);
  }, [config, gameState, currentRound, roundScores, target, pingHistory, finalGuess, pingsUsed, elapsedTime, finalTime, gamePhase, targetMoveCount, scoreResult, activeSlotId]);

  latestSaveRef.current = saveGameThrottled;
  useEffect(() => () => {
    if (trailingSaveRef.current !== null) clearTimeout(trailingSaveRef.current);
  }, []);

  // Auto-save session on critical state changes (throttled)
  useEffect(() => {
    saveGameThrottled();
  }, [config, gameState, currentRound, roundScores, target, pingHistory, finalGuess, pingsUsed, gamePhase, targetMoveCount, scoreResult, saveGameThrottled]);

  // On resume: confirm, and reopen the summary if we stopped between rounds.
  // resumedSession is fixed for this component's lifetime, so this runs once.
  useEffect(() => {
    if (!resumedSession) return;
    toast({
      title: 'Game Resumed',
      description: `Continuing from Round ${resumedSession.currentRound}`,
    });
    if (resumedSession.gameState === 'round-transition' && resumedSession.scoreResult) {
      setShowSummaryModal(true);
    }
  }, [resumedSession]);

  // Save on page unload/refresh (synchronous fallback to localStorage)
  useEffect(() => {
    const handleBeforeUnload = () => {
      if (gameState !== 'summary') {
        const sessionData = {
          config,
          gameState,
          currentRound,
          roundScores,
          target,
          pingHistory: pingHistory || [],
          finalGuess,
          pingsUsed,
          elapsedTime,
          finalTime,
          targetMoveCount,
          gamePhase,
          scoreResult,
          timestamp: Date.now(),
        };
        // Use localStorage as sync fallback for beforeunload
        // (IndexedDB async saves already happen via throttled save)
        try {
          localStorage.setItem('echo_custom_active_session', JSON.stringify(sessionData));
        } catch (e) {
          console.error('Failed to save on unload:', e);
        }
      }
    };
    
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [config, gameState, currentRound, roundScores, target, pingHistory, finalGuess, pingsUsed, elapsedTime, finalTime, gamePhase, targetMoveCount, scoreResult]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (gameState === 'summary') return;
    if (gameState === 'round-transition') return; // Still block clicks during transition
    
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const clickPos: Position = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };

    if (gamePhase === 'pinging') {
      const isFirstPing = pingsUsed === 0;
      const fired = handlePing(clickPos);
      if (!fired) return;
      
      // Start timer on first ping (if timer is enabled)
      if (isFirstPing && config.timerEnabled) {
        startTimer();
      }
    } else if (gamePhase === 'placing') {
      setFinalGuess(clickPos);
    }
  };

  const handleSubmitGuess = () => {
    if (!finalGuess) return;
    
    const targetCenter = getTargetCenter(target);
    const proximity = calculateRoundProximity(finalGuess, targetCenter, target.size, arenaSize);
    const totalPings = config.pingsMode === 'unlimited' ? 10 : config.pingsCount;
    const score = calculateCustomScore(
      proximity, 
      pingsUsed, 
      totalPings, 
      finalTime ?? elapsedTime, 
      config.timerEnabled
    );
    
    // Check win condition
    const hasWon = config.winCondition && config.winCondition.type !== 'none'
      ? checkWinCondition(proximity, pingsUsed, finalTime ?? elapsedTime, score.total, config.winCondition)
      : true;
    
    setScoreResult({ ...score, hasWon, proximity });

    // Multi-round handling (unlimited = -1, or check against target)
    if (config.numberOfRounds === -1 || currentRound < config.numberOfRounds) {
      setRoundScores(prev => [...prev, { total: score.total, proximity, pingsUsed, hasWon }]);
      setGameState('round-transition');
      setShowSummaryModal(true); // Auto-show modal like Classic mode
    } else {
      // Final round or single round
      setRoundScores(prev => [...prev, { total: score.total, proximity, pingsUsed, hasWon }]);
      setGameState('summary');
      
      // Record custom game stats
      recordCustomGame(
        config,
        score.total,
        proximity,
        pingsUsed,
        finalTime ?? elapsedTime,
        hasWon
      );
    }
  };

  const handleNextRound = () => {
    // Record stats for the completed round
    if (scoreResult) {
      recordCustomGame(
        config,
        scoreResult.total,
        scoreResult.proximity,
        pingsUsed,
        finalTime ?? elapsedTime,
        scoreResult.hasWon
      );
    }

    const nextRound = currentRound + 1;
    setCurrentRound(nextRound);
    startNewTarget();
    resetPings();
    resetPhase();
    resetTimer();
    setTargetMoveCount(0);
    setGameState('playing');
    setScoreResult(null);
    setShowSummaryModal(false);
  };

  const handleRetry = async () => {
    await deleteSaveSlot(activeSlotId);
    
    // Broadcast session clear to other tabs
    sessionSyncManager.broadcastSessionClear();
    
    setCurrentRound(1);
    setRoundScores([]);
    startNewTarget();
    resetPings();
    resetPhase();
    resetTimer();
    setTargetMoveCount(0);
    setGameState('playing');
    setScoreResult(null);
  };

  const handleQuitGame = async () => {
    // Ensure latest state is saved before quitting
    const sessionData: CustomGameSession = {
      config,
      gameState,
      currentRound,
      roundScores,
      target,
      pingHistory: pingHistory || [],
      finalGuess,
      pingsUsed,
      elapsedTime,
      finalTime,
      targetMoveCount,
      gamePhase,
      scoreResult,
      timestamp: Date.now(),
    };
    
    // Update or create slot
    const slot = await getSaveSlot(activeSlotId);
    if (slot) {
      await updateSaveSlot(activeSlotId, sessionData);
    } else {
      await createSaveSlot('Current Game', sessionData, activeSlotId);
    }
    
    // Broadcast update to other tabs
    sessionSyncManager.broadcastSessionUpdate(sessionData);
    
    // Show confirmation
    toast({
      title: 'Progress Saved',
      description: 'You can resume this game anytime',
    });
    
    // Small delay to ensure save completes
    setTimeout(() => {
      navigate('/custom');
    }, 100);
  };

  const handleManualSave = useCallback(async () => {
    const sessionData: CustomGameSession = {
      config,
      gameState,
      currentRound,
      roundScores,
      target,
      pingHistory: pingHistory || [],
      finalGuess,
      pingsUsed,
      elapsedTime,
      finalTime,
      targetMoveCount,
      gamePhase,
      scoreResult,
      timestamp: Date.now(),
    };
    
    // Update or create slot
    const slot = await getSaveSlot(activeSlotId);
    if (slot) {
      await updateSaveSlot(activeSlotId, sessionData);
    } else {
      await createSaveSlot('Current Game', sessionData, activeSlotId);
    }
    
    // Broadcast update to other tabs
    sessionSyncManager.broadcastSessionUpdate(sessionData);
    
    setSaveStatus('saved');
    
    toast({
      title: 'Progress Saved',
      description: 'Your game has been saved successfully',
      duration: 2000,
    });
  }, [config, gameState, currentRound, roundScores, target, pingHistory, finalGuess, pingsUsed, elapsedTime, finalTime, gamePhase, targetMoveCount, scoreResult, activeSlotId]);

  // Clear the save once the whole game is finished
  useEffect(() => {
    if (gameState !== 'summary') return;
    deleteSaveSlot(activeSlotId);
    sessionSyncManager.broadcastSessionClear();
  }, [gameState, activeSlotId]);

  // Keyboard shortcuts
  useKeyboardShortcuts({
    'escape': () => {
      if (gameState === 'playing') {
        setIsPaused(prev => !prev);
      }
    },
    'r': () => {
      if ((gameState === 'round-transition' || gameState === 'summary') && !isPaused) {
        handleRetry();
      }
    },
    'n': () => {
      if (gameState === 'round-transition' && !isPaused) {
        handleNextRound();
      }
    },
    ' ': () => { // Space key
      if (gameState === 'round-transition' && !isPaused) {
        handleNextRound();
      }
    },
  }, !isPaused);

  if (gameState === 'summary' && scoreResult) {
    const totalScore = roundScores.reduce((sum, s) => sum + s.total, 0);
    
    return (
      <PostRoundSummary
        score={{ ...scoreResult, total: totalScore }}
        proximity={scoreResult.proximity}
        pingsUsed={pingsUsed}
        totalPings={config.pingsMode === 'unlimited' ? 10 : config.pingsCount}
        timeElapsed={finalTime ?? elapsedTime}
        onNext={handleRetry}
        onRetry={handleRetry}
        onMenu={() => navigate('/')}
        isCustomGame={true}
        winCondition={config.winCondition}
        passedCondition={scoreResult.hasWon}
        config={config}
        roundScores={roundScores}
        gameState={gameState}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* Pause Menu */}
      <PauseMenu
        open={isPaused}
        onResume={() => setIsPaused(false)}
        onRestart={() => {
          setIsPaused(false);
          handleRetry();
        }}
        onSettings={() => {
          setIsPaused(false);
          navigate('/settings', { state: { returnTo: '/custom-game' } });
        }}
        onQuit={() => {
          setIsPaused(false);
          handleQuitGame();
        }}
        isCustomMode={true}
        onSave={handleManualSave}
        currentRound={currentRound}
        totalRounds={config.numberOfRounds === -1 ? undefined : config.numberOfRounds}
        pingsUsed={pingsUsed}
        pingsRemaining={pingsRemaining}
        elapsedTime={elapsedTime}
      />

      <header className="border-b border-border p-4">
        <div className={cn("mx-auto relative", isMobile ? "max-w-full" : "max-w-6xl")}>
          <div className="flex items-center justify-between">
            {/* Left: Pause Button */}
            <Button variant="ghost" size="sm" onClick={() => setIsPaused(true)} className="hover-lift">
              <Pause className="w-4 h-4" />
              {!isMobile && <span className="ml-2">Pause</span>}
            </Button>
            
            {/* Center: Game Title */}
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
              <div className="flex items-center gap-2">
                <Radio className="w-5 h-5 text-primary" />
                <p className={cn("font-display font-semibold whitespace-nowrap", isMobile ? "text-lg" : "text-heading-3")}>
                  Custom Game
                  {config.numberOfRounds > 1 && ` (${currentRound}/${config.numberOfRounds})`}
                  {config.numberOfRounds === -1 && ` (Round ${currentRound})`}
                </p>
              </div>
            </div>
            
            {/* Right: Manual Save + Settings */}
            <div className="flex items-center gap-2">
              <Button 
                variant="outline" 
                size="sm" 
                onClick={handleManualSave}
                className="hover-lift"
                title="Save progress manually"
              >
                <Save className="w-4 h-4" />
                {!isMobile && <span className="ml-2">Save</span>}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => navigate('/settings')} className="hover-lift">
                <SettingsIcon className="w-4 h-4" />
              </Button>
            </div>
          </div>
          
          {/* Save Status Indicator (positioned below header on mobile, inline on desktop) */}
          {!isMobile && (
            <div className="absolute right-0 top-full mt-1 flex items-center gap-3 text-xs">
              {/* Multi-tab indicator */}
              {isMultiTab && (
                <div className="flex items-center gap-1.5 text-accent animate-fade-in">
                  <Users className="w-3 h-3" />
                  <span>Multi-tab active</span>
                </div>
              )}
              
              {/* Save status */}
              {saveStatus === 'saving' && (
                <div className="flex items-center gap-1.5 text-muted-foreground animate-fade-in">
                  <div className="w-2 h-2 bg-accent rounded-full animate-pulse" />
                  <span>Auto-saving...</span>
                </div>
              )}
              {saveStatus === 'saved' && (
                <div className="flex items-center gap-1.5 text-accent animate-fade-in">
                  <Check className="w-3 h-3" />
                  <span>Saved</span>
                </div>
              )}
            </div>
          )}
          
          {/* Mobile: Multi-tab and save status below */}
          {isMobile && (isMultiTab || saveStatus !== 'idle') && (
            <div className="flex justify-center mt-2 gap-3">
              {isMultiTab && (
                <div className="text-xs flex items-center gap-1.5 text-accent">
                  <Users className="w-3 h-3" />
                  <span>Multi-tab</span>
                </div>
              )}
              
              {saveStatus !== 'idle' && (
                <div className="text-xs text-muted-foreground flex items-center gap-1.5">
                  {saveStatus === 'saving' && (
                    <>
                      <div className="w-2 h-2 bg-accent rounded-full animate-pulse" />
                      <span>Saving...</span>
                    </>
                  )}
                  {saveStatus === 'saved' && (
                    <>
                      <Check className="w-3 h-3 text-accent" />
                      <span className="text-accent">Saved</span>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      <div className="flex-1 flex flex-col items-center justify-center p-4 md:p-6">
        <div className={cn("space-y-4 md:space-y-6 w-full", isMobile ? "max-w-full" : "max-w-4xl")}>
          <GameStats
            pingsRemaining={pingsRemaining}
            pingsUsed={pingsUsed}
            elapsedTime={elapsedTime}
            finalTime={finalTime}
            timerEnabled={config.timerEnabled}
            pingsMode={config.pingsMode}
          />

          {showHint && currentHint && config.hintsEnabled && (
            <div className="flat-card bg-accent/20 border-accent/50 backdrop-blur-sm animate-fade-in">
              <p className="text-small text-accent-foreground">{currentHint.message}</p>
            </div>
          )}

          <GameCanvas
            arenaSize={arenaSize}
            target={target}
            pingHistory={pingHistory}
            finalGuess={finalGuess}
            gamePhase={gamePhase}
            gameState={gameState}
            showHint={showHint}
            currentHint={currentHint}
            targetMoveCount={targetMoveCount}
            showPingLocations={config.showPingLocations}
            onCanvasClick={handleCanvasClick}
            onPingReplay={config.pingReplaysEnabled ? handleReplayPing : undefined}
            replaysRemaining={replaysRemaining}
            replaysUsed={replaysUsed}
            canvasRef={canvasRef}
            showTargetMovementIndicator={config.movementMode === 'after-pings'}
            phantomTargets={decoys}
            decoysHiddenWhilePlaying
          />

          <div className="flex justify-center gap-3">
            {gamePhase === 'pinging' && (
              <Button 
                size={isMobile ? "lg" : "default"} 
                onClick={handlePlaceFinalGuess} 
                disabled={pingsUsed === 0}
                className={cn("hover-lift", isMobile && "min-h-[48px] px-8")}
              >
                Place Final Guess
              </Button>
            )}
            {gamePhase === 'placing' && (
              <div className="text-center space-y-3">
                <p className="text-small text-muted-foreground">Click on the canvas to place your guess</p>
                <Button 
                  variant="outline" 
                  size={isMobile ? "lg" : "default"} 
                  onClick={handleGoBackToPinging}
                  className={isMobile ? "min-h-[48px]" : ""}
                >
                  Back to Pinging
                </Button>
              </div>
            )}
            {gamePhase === 'confirming' && finalGuess && (
              <>
                <Button 
                  variant="outline" 
                  size={isMobile ? "lg" : "default"} 
                  onClick={handleRepositionGuess}
                  className={isMobile ? "min-h-[48px]" : ""}
                >
                  Reposition
                </Button>
                <Button 
                  size={isMobile ? "lg" : "default"} 
                  onClick={handleSubmitGuess} 
                  className={cn("hover-lift", isMobile && "min-h-[48px]")}
                >
                  Confirm & Submit
                </Button>
              </>
            )}
          </div>

          {/* View Summary Button Overlay (for round transition) */}
          {gameState === 'round-transition' && scoreResult && !showSummaryModal && (
            <div className="flex justify-center">
              <Button
                size="lg"
                onClick={() => setShowSummaryModal(true)}
                className="hover-lift animate-bounce-subtle shadow-glow"
              >
                View Summary
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Post Round Summary Modal (for round transition) */}
      {gameState === 'round-transition' && scoreResult && showSummaryModal && (
        <PostRoundSummary
          score={scoreResult}
          proximity={scoreResult.proximity}
          pingsUsed={pingsUsed}
          totalPings={config.pingsMode === 'unlimited' ? 10 : config.pingsCount}
          timeElapsed={finalTime ?? elapsedTime}
          onNext={handleNextRound}
          onRetry={handleNextRound}
        onMenu={() => navigate('/')}
        onClose={() => setShowSummaryModal(false)}
        isCustomGame={true}
        showNextButton={true}
        nextButtonLabel={`Continue to Round ${currentRound + 1}`}
        winCondition={config.winCondition}
        passedCondition={scoreResult.hasWon}
        config={config}
        currentRound={currentRound}
        totalRounds={config.numberOfRounds}
        roundScores={roundScores}
        gameState={gameState}
      />
      )}
    </div>
  );
}
