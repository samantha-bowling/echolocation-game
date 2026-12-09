import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { generateTargetPosition, getTargetCenter, Position, PhantomTarget, Target } from '@/lib/game/coords';
import { measureGuess, getArenaScale, type GuessResult } from '@/lib/game/distance';
import { calculateScore, canProgressToNextLevel, ScoreResult } from '@/lib/game/scoring';
import { getLevelConfig, getChapterFromLevel, getChapterConfig, createPhantomsForChapter } from '@/lib/game/chapters';
import { ChapterIntro } from './ChapterIntro';
import { ChapterComplete } from './ChapterComplete';
import { GameCanvas } from './GameCanvas';
import { BoonSelection } from './BoonSelection';
import { PauseMenu } from './PauseMenu';
import { useGameTimer } from '@/hooks/useGameTimer';
import { usePingSystem } from '@/hooks/usePingSystem';
import { useGamePhase } from '@/hooks/useGamePhase';
import { useHintSystem } from '@/hooks/useHintSystem';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';
import { useGameAudio } from '@/hooks/useGameAudio';
import { useArenaSize } from '@/hooks/useArenaSize';
import { updateChapterStats, loadChapterStats, getSeenChapterIntros, saveChapterProgress, getDifficultyPreference, getCompletedChapterIds } from '@/lib/game/chapterStats';
import { getUnlockedBoons, applyBoonEffects, NO_BOON_EFFECTS, getRandomBoonByArchetype, type Boon, getBoonById } from '@/lib/game/boons';
import { isCheatActive } from '@/lib/game/cheats';
import { cn } from '@/lib/utils';
import { useIsMobile } from '@/hooks/use-mobile';
import { BezelFrame, BrassPlate, ConsoleModule, DymoLabel, JewelLamp, LitButton, NixieDisplay, OdometerDigits, RubberKey, TapeLabel, ToggleSwitch } from './sonar/ConsoleParts';
import { ContactReport } from './sonar/ContactReport';

const PROGRESS_KEY = 'echo_classic_progress';
const RESET_KEY = 'echo_reset_classic';
const ACTIVE_BOONS_KEY = 'echo_active_boons';

const pad2 = (n: number) => String(n).padStart(2, '0');

/** Elapsed seconds as mm:ss.t for the nixie tubes */
function formatClock(seconds: number): string {
  const s = Math.max(0, seconds);
  const minutes = Math.floor(s / 60);
  const rest = s - minutes * 60;
  return `${pad2(minutes)}:${pad2(Math.floor(rest))}.${Math.floor((rest % 1) * 10)}`;
}

interface ClassicRoundResult {
  score: ScoreResult;
  guess: GuessResult;
  pingsUsed: number;
  totalPings: number;
  timeElapsed: number;
}

/** Saved level, honoring a "reset classic progress" request from Settings. */
function loadInitialLevel(): number {
  if (localStorage.getItem(RESET_KEY) === 'true') {
    localStorage.removeItem(PROGRESS_KEY);
    localStorage.removeItem(RESET_KEY);
    localStorage.removeItem(ACTIVE_BOONS_KEY);
    return 1;
  }
  try {
    const saved = localStorage.getItem(PROGRESS_KEY);
    return saved ? JSON.parse(saved).level || 1 : 1;
  } catch {
    return 1;
  }
}

function loadActiveBoons(): string[] {
  try {
    const saved = localStorage.getItem(ACTIVE_BOONS_KEY);
    const parsed = saved ? JSON.parse(saved) : [];
    return Array.isArray(parsed) ? parsed.filter(id => typeof id === 'string' && getBoonById(id)) : [];
  } catch {
    return [];
  }
}

interface RoundSetup {
  target: Target;
  phantoms: PhantomTarget[];
}

function createRound(level: number, arena: { width: number; height: number }): RoundSetup {
  const chapter = getChapterFromLevel(level);
  // Sizes are tuned for the desktop arena; smaller arenas scale them down
  const size = Math.round(getLevelConfig(chapter, level).targetSize * getArenaScale(arena));
  const target = generateTargetPosition(arena, size);
  return {
    target,
    phantoms: createPhantomsForChapter(getChapterConfig(chapter), arena, target, level),
  };
}

function rollBoonChoices(exclude: string[]) {
  return {
    precision: getRandomBoonByArchetype('precision', exclude),
    efficiency: getRandomBoonByArchetype('efficiency', exclude),
    adaptability: getRandomBoonByArchetype('adaptability', exclude),
  };
}

export function ClassicGame() {
  const navigate = useNavigate();
  const canvasRef = useRef<HTMLDivElement>(null);
  const isMobile = useIsMobile();
  // Leave room for the page padding and the scope's bezel on phones
  const arenaSize = useArenaSize(undefined, 56);
  useGameAudio(arenaSize);

  const [level, setLevel] = useState(loadInitialLevel);
  const [difficulty] = useState(getDifficultyPreference);

  const [gameState, setGameState] = useState<'playing' | 'summary'>('playing');
  const [scoreResult, setScoreResult] = useState<ClassicRoundResult | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [hintUsed, setHintUsed] = useState(false);
  const [showChapterIntro, setShowChapterIntro] = useState(false);
  const [showChapterComplete, setShowChapterComplete] = useState(false);
  const [chapterTransition, setChapterTransition] = useState<string | null>(null);
  const [showBoonSelection, setShowBoonSelection] = useState(false);
  const [boonSelectionContext, setBoonSelectionContext] = useState<'chapter-complete' | 'mid-game-swap' | 'chapter-start'>('chapter-complete');
  const [activeBoons, setActiveBoons] = useState<string[]>(loadActiveBoons);
  const [boonChoices, setBoonChoices] = useState<{ precision: Boon; efficiency: Boon; adaptability: Boon } | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [completedChapters, setCompletedChapters] = useState<number[]>(() =>
    getCompletedChapterIds(loadChapterStats())
  );
  const boonOfferedForChapter = useRef<number | null>(null);

  const canSwapBoons = difficulty === 'challenge' && isCheatActive('SWAP_BOONS');

  const chapter = getChapterFromLevel(level);
  const levelConfig = getLevelConfig(chapter, level);
  const chapterConfig = getChapterConfig(chapter);

  const [initialRound] = useState(() => createRound(level, arenaSize));
  const [target, setTarget] = useState<Target>(initialRound.target);
  const [phantomTargets, setPhantomTargets] = useState<PhantomTarget[]>(initialRound.phantoms);
  const [targetMoveHistory, setTargetMoveHistory] = useState<Position[]>([]);

  // Persist the chosen boon so a refresh doesn't silently drop it
  useEffect(() => {
    localStorage.setItem(ACTIVE_BOONS_KEY, JSON.stringify(activeBoons));
  }, [activeBoons]);

  const { gamePhase, finalGuess, setFinalGuess, handlePlaceFinalGuess, handleRepositionGuess, handleGoBackToPinging, resetPhase } = useGamePhase();
  const { elapsedTime, finalTime, resetTimer, unfreezeTimer, startTimer } = useGameTimer({
    enabled: true,
    gamePhase,
    startOnFirstPing: true,
    paused: isPaused
  });

  // Boons only apply in Challenge mode, from Chapter 2 onward
  const boonsApply = difficulty === 'challenge' && chapter >= 2;
  const boonEffects = useMemo(() => boonsApply
    ? applyBoonEffects(levelConfig.pings, chapterConfig.replaysAvailable, activeBoons, chapterConfig.specialMechanic)
    : NO_BOON_EFFECTS(levelConfig.pings, chapterConfig.replaysAvailable),
    [boonsApply, levelConfig.pings, chapterConfig.replaysAvailable, chapterConfig.specialMechanic, activeBoons]
  );

  const { pingHistory, pingsRemaining, pingsUsed, replaysRemaining, replaysUsed, handlePing, handleReplayPing, resetPings } = usePingSystem({
    initialPings: boonEffects.pings,
    arenaSize,
    target,
    decoys: phantomTargets,
    chapterConfig,
    replaysAvailable: boonEffects.replays,
    onTargetResize: (resized) => {
      setTarget(resized);
    },
    onTargetMove: (newTarget) => {
      setTargetMoveHistory(prev => [...prev, getTargetCenter(target)]);
      setTarget(newTarget);
    },
  });

  // Hints are a Normal-mode crutch: Challenge (and the daily) play without them
  const hintsAllowed = difficulty !== 'challenge';
  const { currentHint, resetHints } = useHintSystem({
    enabled: showHint && hintsAllowed,
    pingsUsed,
    totalPings: boonEffects.pings,
    target,
    pingHistory,
    arenaSize,
  });

  // Chapter intro first; otherwise (Challenge only) offer a boon when entering
  // Chapters 2-5 without one, once per chapter per visit.
  useEffect(() => {
    if (!getSeenChapterIntros().includes(chapter)) {
      setShowChapterIntro(true);
      return;
    }
    if (showChapterIntro || showBoonSelection || showChapterComplete) return;
    if (difficulty !== 'challenge' || chapter < 2 || activeBoons.length > 0) return;
    if (boonOfferedForChapter.current === chapter) return;
    if (getUnlockedBoons(completedChapters).length === 0) return;

    boonOfferedForChapter.current = chapter;
    setBoonSelectionContext('chapter-start');
    setBoonChoices(rollBoonChoices(activeBoons));
    setShowBoonSelection(true);
  }, [chapter, completedChapters, activeBoons, difficulty, showChapterIntro, showBoonSelection, showChapterComplete]);

  const startRound = useCallback((roundLevel: number) => {
    const round = createRound(roundLevel, arenaSize);
    setTarget(round.target);
    setPhantomTargets(round.phantoms);
    setTargetMoveHistory([]);
    resetPings();
    resetTimer();
    resetPhase();
    setGameState('playing');
    setScoreResult(null);
    setShowHint(false);
    setHintUsed(false);
    resetHints();
  }, [arenaSize, resetPings, resetTimer, resetPhase, resetHints]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (gameState === 'summary') return;
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;

    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (gamePhase === 'pinging') {
      const isFirstPing = pingsUsed === 0;
      const fired = handlePing({ x, y });
      if (!fired) return;

      if (isFirstPing) {
        startTimer();
      }
      if (pingsRemaining === 1) {
        // Last ping used, transition to placing phase
        setTimeout(() => handlePlaceFinalGuess(), 100);
      }
    } else if (gamePhase === 'placing') {
      setFinalGuess({ x, y });
    }
  };

  const handleSubmitGuess = () => {
    if (!finalGuess) return;

    const timeElapsed = finalTime ?? elapsedTime;
    const guess = measureGuess(finalGuess, getTargetCenter(target), target.size, boonEffects);
    const scoreData = calculateScore(guess, {
      pingsUsed,
      totalPings: boonEffects.pings,
      timeSeconds: timeElapsed,
      chapter,
      replaysUsed,
      replaysAvailable: boonEffects.replays,
      hintUsed,
      difficulty,
      timePenaltyMultiplier: boonEffects.timePenaltyMultiplier,
    });

    updateChapterStats(chapter, level, pingsUsed, scoreData.total, timeElapsed, scoreData.rank, difficulty);

    setScoreResult({
      score: scoreData,
      guess,
      pingsUsed,
      totalPings: boonEffects.pings,
      timeElapsed,
    });

    // Save global progress pointer and per-chapter progress
    localStorage.setItem(PROGRESS_KEY, JSON.stringify({ level, chapter }));
    saveChapterProgress(chapter, level);

    setGameState('summary');

    // Refresh completed chapters from stats (only true after clearing the boss level)
    if (level % 10 === 0) {
      setCompletedChapters(getCompletedChapterIds(loadChapterStats()));
    }
  };

  const handleNextLevel = () => {
    // Completing a chapter (every 10th level) goes through the chapter-complete screen
    if (level % 10 === 0) {
      setShowChapterComplete(true);
      return;
    }
    advanceLevel();
  };

  const advanceLevel = () => {
    const nextLevel = level + 1;
    const nextChapter = getChapterFromLevel(nextLevel);

    if (nextChapter !== chapter) {
      setChapterTransition(`Entering Chapter ${nextChapter}...`);
      setTimeout(() => setChapterTransition(null), 2000);
    } else if (nextLevel % 10 === 0) {
      setChapterTransition(`BOSS LEVEL ${nextLevel}`);
      setTimeout(() => setChapterTransition(null), 2000);
    }

    setLevel(nextLevel);
    startRound(nextLevel);

    localStorage.setItem(PROGRESS_KEY, JSON.stringify({ level: nextLevel, chapter: nextChapter }));
    saveChapterProgress(nextChapter, nextLevel);
  };

  const handleRetry = () => {
    startRound(level);
  };

  const handleContinueAfterChapterComplete = () => {
    setShowChapterComplete(false);

    // Boons are a Challenge-mode feature; offer one heading into Chapters 2-5
    const nextChapter = chapter + 1;
    if (difficulty === 'challenge' && nextChapter >= 2 && nextChapter <= 5) {
      boonOfferedForChapter.current = nextChapter;
      setBoonSelectionContext('chapter-complete');
      setBoonChoices(rollBoonChoices(activeBoons));
      setShowBoonSelection(true);
    } else {
      advanceLevel();
    }
  };

  const closeBoonSelection = () => {
    setShowBoonSelection(false);
    // Only the chapter-complete flow advances; swaps and chapter-start offers resume play
    if (boonSelectionContext === 'chapter-complete') {
      advanceLevel();
    }
  };

  const handleBoonConfirm = (selectedBoonId: string) => {
    setActiveBoons([selectedBoonId]); // Single active boon
    closeBoonSelection();
  };

  const handleBoonSkip = () => {
    // Skipping a mid-game swap keeps the current boon
    if (boonSelectionContext !== 'mid-game-swap') {
      setActiveBoons([]);
    }
    closeBoonSelection();
  };

  const handleRepositionGuessWithTimer = useCallback(() => {
    unfreezeTimer(); // Unfreeze timer to continue counting
    handleRepositionGuess(); // Go back to placing phase
  }, [unfreezeTimer, handleRepositionGuess]);

  const handleHintClick = useCallback(() => {
    if (!hintsAllowed) return;
    setShowHint(prev => !prev);
  }, [hintsAllowed]);

  // Only charge for a hint once one is actually on the scope; flipping the
  // switch before it unlocks just shows when it will
  useEffect(() => {
    if (showHint && currentHint) setHintUsed(true);
  }, [showHint, currentHint]);
  const hintUnlocksAt = Math.max(1, Math.floor(boonEffects.pings * 0.6));
  const displayedHint = currentHint ?? (showHint ? { type: 'quadrant' as const, message: `Hint unlocks after ${hintUnlocksAt} ping${hintUnlocksAt === 1 ? '' : 's'}` } : null);

  const handleSwapBoonClick = useCallback(() => {
    setBoonSelectionContext('mid-game-swap');
    setBoonChoices(rollBoonChoices(activeBoons));
    setShowBoonSelection(true);
  }, [activeBoons]);

  const isBossLevel = level % 10 === 0;
  const levelInChapter = ((level - 1) % 10) + 1;
  const activeBoon = activeBoons[0] ? getBoonById(activeBoons[0]) : undefined;
  const canProgress = !!scoreResult && canProgressToNextLevel(scoreResult.score.rank, isBossLevel);

  // Keyboard shortcuts
  useKeyboardShortcuts({
    'escape': () => {
      if (gameState === 'playing' && !showChapterIntro && !showBoonSelection && !showChapterComplete) {
        setIsPaused(prev => !prev);
      }
    },
    'r': () => {
      if (gameState === 'summary' && !isPaused) {
        handleRetry();
      }
    },
    'n': () => {
      if (gameState === 'summary' && canProgress && !isPaused) {
        handleNextLevel();
      }
    },
    'h': () => {
      if (gameState === 'playing' && !isPaused) {
        handleHintClick();
      }
    },
  }, !isPaused && !showChapterIntro && !showBoonSelection);

  return (
    <div className="sonar-console min-h-screen flex flex-col relative">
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
          navigate('/settings', { state: { returnTo: '/classic' } });
        }}
        onQuit={() => {
          setIsPaused(false);
          navigate('/');
        }}
        currentLevel={level}
        currentChapter={chapter}
        activeBoon={activeBoons[0] ? getBoonById(activeBoons[0])?.name : undefined}
        pingsUsed={pingsUsed}
        pingsRemaining={pingsRemaining}
        elapsedTime={elapsedTime}
      />

      {/* Chapter Intro Modal */}
      {showChapterIntro && (
        <ChapterIntro
          chapter={chapterConfig}
          onClose={() => setShowChapterIntro(false)}
        />
      )}

      {/* Boon Selection Modal */}
      {showBoonSelection && boonChoices && (
        <BoonSelection
          precisionBoon={boonChoices.precision}
          efficiencyBoon={boonChoices.efficiency}
          adaptabilityBoon={boonChoices.adaptability}
          onConfirm={handleBoonConfirm}
          onSkip={handleBoonSkip}
          chapterName={chapterConfig.name}
          showAllBoons={isCheatActive('UNLOCK_ALL_BOONS')}
          unlockedBoons={getUnlockedBoons(completedChapters)}
          context={boonSelectionContext}
          currentActiveBoon={activeBoons[0]}
        />
      )}

      {/* Chapter Complete Modal */}
      {showChapterComplete && (
        <ChapterComplete
          chapter={chapterConfig}
          stats={loadChapterStats()[chapter]}
          onContinue={handleContinueAfterChapterComplete}
          onMainMenu={() => navigate('/')}
        />
      )}

      {/* Chapter Transition Overlay */}
      {chapterTransition && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 backdrop-blur-sm animate-fade-in">
          <div className="text-5xl font-display font-bold text-primary animate-pulse">
            {chapterTransition}
          </div>
        </div>
      )}

      <div className="mx-auto w-full max-w-[1320px] px-4 xl:px-8 py-5 flex flex-col gap-5">
        {/* Header: nameplate, mission, level counter, switches */}
        <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
          <BrassPlate className="hidden md:block text-lg xl:text-xl">ECHO)))LOCATION · LOCATOR MK I</BrassPlate>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <TapeLabel className="text-lg xl:text-xl">MSN {pad2(chapter)} · {chapterConfig.name.toUpperCase()}</TapeLabel>
            <div className="flex items-center gap-2.5">
              <DymoLabel>LEVEL</DymoLabel>
              <OdometerDigits value={pad2(levelInChapter)} label={`Level ${levelInChapter} of 10`} />
              <span className="font-stencil text-lg text-sonar-dim" aria-hidden="true">OF 10</span>
              {isBossLevel && (
                <span className="ml-1 px-3 py-1 rotate-2 bg-sonar-stamp text-[#FFE9D8] font-stencil font-bold tracking-[0.22em] shadow-md">BOSS</span>
              )}
            </div>
            {difficulty === 'challenge' && <DymoLabel>CHALLENGE</DymoLabel>}
            {activeBoon && <DymoLabel>BOON · {activeBoon.name.toUpperCase()}</DymoLabel>}
          </div>

          <div className="flex items-start gap-5">
            {canSwapBoons && gameState === 'playing' && (
              <RubberKey className="h-11 px-4 text-sm" onClick={handleSwapBoonClick}>CHANGE BOON</RubberKey>
            )}
            {hintsAllowed && (
              <ToggleSwitch pressed={showHint} onToggle={handleHintClick} label="HINT" ariaLabel={showHint ? 'Hint, on' : 'Hint, off'} />
            )}
            <div className="flex flex-col items-center gap-2">
              <RubberKey className="h-11 w-11 px-0" onClick={() => setIsPaused(true)} aria-label="Pause">
                <span aria-hidden="true" className="flex gap-1"><span className="w-1.5 h-4 bg-sonar-text rounded-sm" /><span className="w-1.5 h-4 bg-sonar-text rounded-sm" /></span>
              </RubberKey>
              <DymoLabel>HOLD</DymoLabel>
            </div>
          </div>
        </header>

        <div className="flex flex-col xl:flex-row gap-6 items-center xl:items-start justify-center">
          {/* The scope */}
          <BezelFrame padding={isMobile ? 10 : 24} className="flex-none">
            <GameCanvas
              canvasRef={canvasRef}
              arenaSize={arenaSize}
              target={target}
              phantomTargets={phantomTargets}
              targetMoveHistory={targetMoveHistory}
              pingHistory={pingHistory}
              finalGuess={finalGuess}
              gamePhase={gamePhase}
              gameState={gameState}
              showHint={showHint}
              currentHint={displayedHint}
              onCanvasClick={handleCanvasClick}
              onPingReplay={handleReplayPing}
              replaysRemaining={replaysRemaining}
              replaysUsed={replaysUsed}
              chapter={chapter}
              revealDecoys={boonEffects.phantomVisibility}
              showTargetMovementIndicator={boonEffects.showTrail}
              targetMoveCount={targetMoveHistory.length}
            />
            {!isMobile && (
              <div aria-hidden="true" className="flex justify-center gap-16 pt-3 -mb-2 font-stencil text-sm tracking-[0.28em] text-sonar-text/70">
                <span>INTENSITY</span><span>FOCUS</span><span>10 × 8 DIV</span>
              </div>
            )}
          </BezelFrame>

          <aside aria-label={gameState === 'summary' ? 'Round result' : 'Controls'} className="w-full max-w-[860px] xl:w-[340px] flex flex-col gap-4">
            {gameState === 'summary' && scoreResult ? (
              <>
                <ContactReport
                  score={scoreResult.score}
                  guess={scoreResult.guess}
                  pingsUsed={scoreResult.pingsUsed}
                  totalPings={scoreResult.totalPings}
                  timeElapsed={scoreResult.timeElapsed}
                  missionNumber={chapter}
                  missionName={chapterConfig.name}
                  levelInChapter={levelInChapter}
                  difficulty={difficulty}
                  isBossLevel={isBossLevel}
                  passed={canProgress}
                />
                <div className="flex flex-wrap items-start justify-center xl:justify-start gap-5 pt-2">
                  <div className="flex flex-col items-center gap-2.5">
                    <LitButton color="green" width={200} height={64} className="text-xl" onClick={handleNextLevel} disabled={!canProgress}>
                      {level % 10 === 0 ? 'FINISH CHAPTER' : 'NEXT LEVEL'}
                    </LitButton>
                    <DymoLabel>KEY N</DymoLabel>
                  </div>
                  <div className="flex flex-col items-center gap-2.5 pt-2">
                    <RubberKey onClick={handleRetry}>RETRY</RubberKey>
                    <DymoLabel>KEY R</DymoLabel>
                  </div>
                  <div className="flex flex-col items-center gap-2.5 pt-2">
                    <RubberKey onClick={() => navigate('/')}>SURFACE</RubberKey>
                    <DymoLabel>MENU</DymoLabel>
                  </div>
                </div>
              </>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-4">
                <ConsoleModule label="PING CHG">
                  <div className="flex flex-wrap items-center gap-3">
                    {Array.from({ length: boonEffects.pings }, (_, i) => (
                      <JewelLamp key={i} on={i >= boonEffects.pings - pingsRemaining} size={isMobile ? 28 : 36} />
                    ))}
                    <span className="font-stencil text-lg tracking-[0.08em]" aria-label={`${pingsRemaining} of ${boonEffects.pings} pings left`}>
                      {pingsRemaining} / {boonEffects.pings}
                    </span>
                  </div>
                </ConsoleModule>

                <ConsoleModule label="ELAPSED">
                  <NixieDisplay value={formatClock(finalTime ?? elapsedTime)} label={`Elapsed ${(finalTime ?? elapsedTime).toFixed(1)} seconds`} size={isMobile ? 'sm' : 'md'} />
                </ConsoleModule>

                {phantomTargets.length > 0 && (
                  <ConsoleModule label="RETURNS" className="flex-row items-center">
                    <NixieDisplay value={pingsUsed > 0 ? String(phantomTargets.length + 1) : '0'} label={`${pingsUsed > 0 ? phantomTargets.length + 1 : 0} echoes on the last ping`} size="sm" />
                    <span className="text-sm text-sonar-dim leading-snug">Echoes per ping. Only one is the real contact.</span>
                  </ConsoleModule>
                )}

                {boonEffects.replays !== undefined && boonEffects.replays !== 0 && (
                  <ConsoleModule label="REPLAYS">
                    <span className="font-stencil text-lg tracking-[0.08em]">
                      {replaysRemaining === -1 ? 'UNLIMITED' : `${replaysRemaining} LEFT`}
                    </span>
                    <span className="text-sm text-sonar-dim">Click a blip to hear it again.</span>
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
                      <RubberKey onClick={handleGoBackToPinging} disabled={pingsRemaining === 0}>BACK TO PINGING</RubberKey>
                    </>
                  )}
                  {gamePhase === 'confirming' && (
                    <>
                      <LitButton color="green" width={isMobile ? '100%' : 200} height={isMobile ? 72 : 96} className={cn('text-2xl', isMobile && 'w-full')} onClick={handleSubmitGuess}>
                        CONFIRM
                      </LitButton>
                      <RubberKey onClick={handleRepositionGuessWithTimer}>REPOSITION</RubberKey>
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
