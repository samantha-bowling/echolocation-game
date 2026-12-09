import { useState, useEffect, useRef, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { CustomGameConfig, DEFAULT_CUSTOM_CONFIG, getArenaDimensions } from '@/lib/game/customConfig';
import { generateTargetPosition, getTargetCenter, Position, Target, PhantomTarget } from '@/lib/game/coords';
import { createCustomDecoys } from '@/lib/game/chapters';
import { measureGuess } from '@/lib/game/distance';
import { calculateCustomScore, checkWinCondition } from '@/lib/game/scoring';
import { GameCanvas } from './GameCanvas';
import { PauseMenu } from './PauseMenu';
import { ContactReport } from './sonar/ContactReport';
import { BezelFrame, BrassPlate, ConsoleModule, ConsolePage, DymoLabel, JewelLamp, LitButton, NixieDisplay, PaperSheet, RubberKey, SonarFilterDefs, Stamp, StatusLamp, TapeLabel } from './sonar/ConsoleParts';
import { encodeConfigToShareCode } from '@/lib/game/customConfig';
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
  const [, setShowSummaryModal] = useState(false);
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
    level: config.hintLevel,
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
    const guess = measureGuess(finalGuess, targetCenter, target.size);
    const proximity = guess.accuracy;
    const totalPings = config.pingsMode === 'unlimited' ? Infinity : config.pingsCount;
    const score = calculateCustomScore(
      guess, 
      pingsUsed, 
      totalPings, 
      finalTime ?? elapsedTime, 
      config.timerEnabled
    );
    
    // Check win condition
    const hasWon = config.winCondition && config.winCondition.type !== 'none'
      ? checkWinCondition(proximity, pingsUsed, finalTime ?? elapsedTime, score.total, config.winCondition)
      : true;
    
    setScoreResult({ ...score, hasWon, proximity, missDistance: guess.missDistance });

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

  const totalPingsForScore = config.pingsMode === 'unlimited' ? Infinity : config.pingsCount;
  const roundLabel = config.numberOfRounds === -1
    ? `ROUND ${currentRound}`
    : `ROUND ${currentRound} OF ${config.numberOfRounds}`;
  const hasChallenge = !!config.winCondition && config.winCondition.type !== 'none';
  const resultGuess = scoreResult ? {
    accuracy: scoreResult.proximity,
    hit: scoreResult.components.hitBonus > 0,
    bullseye: scoreResult.components.bullseyeBonus > 0,
    missDistance: scoreResult.missDistance ?? 0,
  } : null;
  const saveLabel = isMultiTab ? 'OPEN IN 2 TABS' : saveStatus === 'saving' ? 'SAVING' : saveStatus === 'saved' ? 'SAVED' : null;

  if (gameState === 'summary' && scoreResult) {
    const totalScore = roundScores.reduce((sum, r) => sum + r.total, 0);
    const won = roundScores.filter(r => r.hasWon).length;
    return (
      <DiveLog
        rounds={roundScores}
        totalScore={totalScore}
        winsLabel={hasChallenge ? `${won} of ${roundScores.length} rounds met the challenge` : undefined}
        shareCode={encodeConfigToShareCode(config)}
        onRetry={handleRetry}
        onSetup={() => navigate('/custom')}
        onMenu={() => navigate('/')}
      />
    );
  }

  return (
    <div className="sonar-console min-h-screen flex flex-col relative">
      <SonarFilterDefs />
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
        pingsRemaining={config.pingsMode === 'unlimited' ? undefined : pingsRemaining}
        elapsedTime={elapsedTime}
      />

      <div className="mx-auto w-full max-w-[1320px] px-4 xl:px-8 py-5 flex flex-col gap-5">
        <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
          <BrassPlate className="hidden md:block text-lg xl:text-xl">ECHO)))LOCATION · LOCATOR MK I</BrassPlate>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <TapeLabel className="text-lg xl:text-xl">CUSTOM DIVE · {roundLabel}</TapeLabel>
            {saveLabel && <span className="flex items-center gap-2"><StatusLamp color={isMultiTab ? 'amber' : 'green'} size={12} /><DymoLabel>{saveLabel}</DymoLabel></span>}
          </div>
          <div className="flex items-end gap-5">
            <div className="flex flex-col items-center gap-2">
              <RubberKey className="h-11 px-4 text-sm" onClick={handleManualSave}>SAVE</RubberKey>
              <DymoLabel>GAME</DymoLabel>
            </div>
            <div className="flex flex-col items-center gap-2">
              <RubberKey className="h-11 w-11 px-0" onClick={() => setIsPaused(true)} aria-label="Pause">
                <span aria-hidden="true" className="flex gap-1"><span className="w-1.5 h-4 bg-sonar-text rounded-sm" /><span className="w-1.5 h-4 bg-sonar-text rounded-sm" /></span>
              </RubberKey>
              <DymoLabel>HOLD</DymoLabel>
            </div>
          </div>
        </header>

        <div className="flex flex-col xl:flex-row gap-6 items-center xl:items-start justify-center">
          <BezelFrame padding={isMobile ? 10 : 24} className="flex-none">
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
            />
          </BezelFrame>

          <aside aria-label={gameState === 'round-transition' ? 'Round result' : 'Controls'} className="w-full max-w-[860px] xl:w-[340px] flex flex-col gap-4">
            {gameState === 'round-transition' && scoreResult && resultGuess ? (
              <>
                <ContactReport
                  score={scoreResult}
                  guess={resultGuess}
                  pingsUsed={pingsUsed}
                  totalPings={totalPingsForScore}
                  timeElapsed={finalTime ?? elapsedTime}
                  missionNumber={0}
                  missionName="CUSTOM"
                  levelInChapter={currentRound}
                  difficulty="normal"
                  isBossLevel={false}
                  passed={scoreResult.hasWon}
                  timed={config.timerEnabled}
                  headerLines={['CUSTOM DIVE', roundLabel]}
                  statusText={hasChallenge ? (scoreResult.hasWon ? 'CHALLENGE MET' : 'CHALLENGE MISSED') : 'ROUND LOGGED'}
                />
                <div className="flex flex-wrap items-start justify-center xl:justify-start gap-5 pt-2">
                  <div className="flex flex-col items-center gap-2.5">
                    <LitButton color="green" width={200} height={64} className="text-xl" onClick={handleNextRound}>NEXT ROUND</LitButton>
                    <DymoLabel>KEY N</DymoLabel>
                  </div>
                  <div className="flex flex-col items-center gap-2.5 pt-2">
                    <RubberKey onClick={handleRetry}>RESTART</RubberKey>
                    <DymoLabel>KEY R</DymoLabel>
                  </div>
                  <div className="flex flex-col items-center gap-2.5 pt-2">
                    <RubberKey onClick={handleQuitGame}>SURFACE</RubberKey>
                    <DymoLabel>MENU</DymoLabel>
                  </div>
                </div>
              </>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-4">
                <ConsoleModule label={config.pingsMode === 'unlimited' ? 'PINGS SENT' : 'PING CHG'}>
                  {config.pingsMode === 'unlimited' ? (
                    <NixieDisplay size="sm" value={String(pingsUsed).padStart(2, '0')} label={`${pingsUsed} pings sent`} />
                  ) : (
                    <div className="flex flex-wrap items-center gap-3">
                      {config.pingsCount <= 10 && Array.from({ length: config.pingsCount }, (_, i) => (
                        <JewelLamp key={i} on={i >= config.pingsCount - pingsRemaining} size={isMobile ? 28 : 32} />
                      ))}
                      <span className="font-stencil text-lg tracking-[0.08em]" aria-label={`${pingsRemaining} of ${config.pingsCount} pings left`}>{pingsRemaining} / {config.pingsCount}</span>
                    </div>
                  )}
                </ConsoleModule>

                <ConsoleModule label={config.timerEnabled ? 'ELAPSED' : 'CLOCK'}>
                  {config.timerEnabled
                    ? <NixieDisplay value={formatClock(finalTime ?? elapsedTime)} label={`Elapsed ${(finalTime ?? elapsedTime).toFixed(1)} seconds`} size={isMobile ? 'sm' : 'md'} />
                    : <span className="font-stencil text-lg tracking-[0.08em]">OFF · TAKE YOUR TIME</span>}
                </ConsoleModule>

                {decoys.length > 0 && (
                  <ConsoleModule label="RETURNS" className="flex-row items-center">
                    <NixieDisplay value={pingsUsed > 0 ? String(decoys.length + 1) : '0'} label={`${pingsUsed > 0 ? decoys.length + 1 : 0} echoes on the last ping`} size="sm" />
                    <span className="text-sm text-sonar-dim leading-snug">Echoes per ping. Only one is the real contact.</span>
                  </ConsoleModule>
                )}

                {config.hintsEnabled && (
                  <ConsoleModule label="HINT">
                    {showHint && currentHint
                      ? <span className="font-marker text-lg text-sonar-grease leading-snug" style={{ filter: 'url(#sonar-grease)' }}>{currentHint.message}</span>
                      : <RubberKey className="self-start h-11 text-sm" onClick={() => setShowHint(true)}>SHOW HINT</RubberKey>}
                  </ConsoleModule>
                )}

                <ConsoleModule className="order-first xl:order-none sm:col-span-2 xl:col-span-1 items-center justify-center gap-4 py-5">
                  {gamePhase === 'pinging' && (
                    <>
                      <span className="font-stencil font-bold tracking-[0.3em] text-sonar-text/80">{pingsUsed === 0 ? 'PING FIRST' : 'MARK CONTACT'}</span>
                      <LitButton color="red" width={isMobile ? '100%' : 200} height={isMobile ? 72 : 110} className={cn('text-2xl', isMobile && 'w-full')} onClick={handlePlaceFinalGuess} disabled={pingsUsed === 0}>
                        PLACE<br />GUESS
                      </LitButton>
                    </>
                  )}
                  {gamePhase === 'placing' && (
                    <>
                      <span className="font-marker text-xl text-sonar-grease text-center" style={{ filter: 'url(#sonar-grease)' }}>click the scope to mark it</span>
                      <RubberKey onClick={handleGoBackToPinging}>BACK TO PINGING</RubberKey>
                    </>
                  )}
                  {gamePhase === 'confirming' && finalGuess && (
                    <>
                      <LitButton color="green" width={isMobile ? '100%' : 200} height={isMobile ? 72 : 96} className={cn('text-2xl', isMobile && 'w-full')} onClick={handleSubmitGuess}>
                        CONFIRM
                      </LitButton>
                      <RubberKey onClick={handleRepositionGuess}>REPOSITION</RubberKey>
                    </>
                  )}
                </ConsoleModule>
              </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}

const pad2 = (n: number) => String(n).padStart(2, '0');

/** Elapsed seconds as mm:ss.t for the nixie tubes */
function formatClock(seconds: number): string {
  const s = Math.max(0, seconds);
  const minutes = Math.floor(s / 60);
  const rest = s - minutes * 60;
  return `${pad2(minutes)}:${pad2(Math.floor(rest))}.${Math.floor((rest % 1) * 10)}`;
}

/** End of a custom game: every round on one log sheet, plus the setup's share code. */
function DiveLog({ rounds, totalScore, winsLabel, shareCode, onRetry, onSetup, onMenu }: {
  rounds: Array<{ total: number; proximity: number; pingsUsed: number; hasWon: boolean }>;
  totalScore: number;
  winsLabel?: string;
  shareCode: string;
  onRetry: () => void;
  onSetup: () => void;
  onMenu: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shareCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable */
    }
  };
  const avgAccuracy = rounds.length ? Math.round(rounds.reduce((n, r) => n + r.proximity, 0) / rounds.length) : 0;

  return (
    <ConsolePage title="DIVE LOG" onBack={onMenu}>
      <div className="flex flex-col lg:flex-row gap-8 items-start">
        <PaperSheet rotate={-0.8} className="w-full lg:w-[620px] lg:flex-none px-6 py-8 sm:px-10 sm:py-10 text-[16px] sm:text-[17px] leading-8" aria-label="Dive log">
          <Stamp color="blue" className="absolute right-6 top-6 text-base" rotate={8}>DIVE COMPLETE</Stamp>
          <div style={{ filter: 'url(#sonar-ink)' }}>
            <div className="text-[13px] tracking-[0.22em] pr-36">CUSTOM DIVE</div>
            <h2 className="mt-2 mb-0 font-stencil font-bold text-3xl sm:text-4xl">{rounds.length} ROUND{rounds.length === 1 ? '' : 'S'} · {totalScore.toLocaleString()}</h2>
            <p className="mt-2 mb-0">Average accuracy {avgAccuracy}%{winsLabel ? `. ${winsLabel}.` : '.'}</p>
            <table className="mt-5 w-full border-collapse">
              <thead><tr className="text-[12px] tracking-[0.14em] text-left"><th className="font-normal">ROUND</th><th className="font-normal text-right pr-4">SCORE</th><th className="font-normal text-right pr-4">ACC</th><th className="font-normal text-right pr-4">PINGS</th>{winsLabel && <th className="font-normal text-center">RESULT</th>}</tr></thead>
              <tbody>
                {rounds.map((r, i) => (
                  <tr key={i}>
                    <td>{pad2(i + 1)}</td><td className="text-right pr-4">{r.total}</td><td className="text-right pr-4">{r.proximity}%</td><td className="text-right pr-4">{r.pingsUsed}</td>
                    {winsLabel && <td className={cn('text-center', r.hasWon ? 'text-sonar-stamp-blue' : 'text-sonar-stamp')}>{r.hasWon ? 'MET' : 'MISSED'}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </PaperSheet>
        <div className="flex-1 min-w-0 flex flex-col gap-6 w-full">
          <ConsoleModule label="SHARE THIS SETUP" className="px-5 py-5 gap-3">
            <p className="m-0 font-typewriter text-sm text-sonar-dim">Anyone with this code can load this setup in the dive planner (LOAD CODE).</p>
            <div className="flex gap-3">
              <code className="flex-1 min-w-0 break-all rounded bg-[#070707] px-3 py-3 font-label text-xs tracking-[0.06em] sonar-phosphor-text max-h-28 overflow-y-auto" style={{ boxShadow: 'inset 0 2px 6px rgba(0,0,0,1)' }}>{shareCode}</code>
              <RubberKey className="h-12 text-sm" onClick={copy}>{copied ? 'COPIED' : 'COPY'}</RubberKey>
            </div>
          </ConsoleModule>
          <div className="flex flex-wrap items-end gap-5">
            <LitButton color="green" width={240} height={80} className="text-2xl" onClick={onRetry} autoFocus>
              <span>DIVE AGAIN</span>
              <span className="text-[12px] tracking-[0.22em] mt-1">SAME SETUP</span>
            </LitButton>
            <div className="flex flex-col gap-4 px-1 pb-1">
              <RubberKey className="h-12 w-44 text-base" onClick={onSetup}>NEW SETUP</RubberKey>
              <RubberKey className="h-12 w-44 text-base" onClick={onMenu}>SURFACE</RubberKey>
            </div>
          </div>
        </div>
      </div>
    </ConsolePage>
  );
}
