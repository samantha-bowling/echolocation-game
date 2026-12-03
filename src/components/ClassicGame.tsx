import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Pause, Lightbulb, BarChart3, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { generateTargetPosition, getTargetCenter, Position, PhantomTarget, Target } from '@/lib/game/coords';
import { calculateRoundProximity } from '@/lib/game/distance';
import { calculateScore, canProgressToNextLevel, ScoreResult } from '@/lib/game/scoring';
import { getLevelConfig, getChapterFromLevel, getChapterConfig, createPhantomsForChapter } from '@/lib/game/chapters';
import { PostRoundSummary } from './PostRoundSummary';
import { ChapterIntro } from './ChapterIntro';
import { ChapterComplete } from './ChapterComplete';
import { GameCanvas } from './GameCanvas';
import { GameStats } from './GameStats';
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

const PROGRESS_KEY = 'echo_classic_progress';
const RESET_KEY = 'echo_reset_classic';
const ACTIVE_BOONS_KEY = 'echo_active_boons';

interface ClassicRoundResult {
  score: ScoreResult;
  proximity: number;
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
  /** Where the real target started; drawn as one of the decoys in phantom chapters. */
  initialTarget: Target;
  phantoms: PhantomTarget[];
}

function createRound(level: number, arena: { width: number; height: number }): RoundSetup {
  const chapter = getChapterFromLevel(level);
  const target = generateTargetPosition(arena, getLevelConfig(chapter, level).targetSize);
  return {
    target,
    initialTarget: target,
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
  const arenaSize = useArenaSize();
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
  const [showSummaryModal, setShowSummaryModal] = useState(true);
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
  const [roundStartTarget, setRoundStartTarget] = useState<Target>(initialRound.initialTarget);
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

  const { currentHint } = useHintSystem({
    enabled: showHint,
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
    setRoundStartTarget(round.initialTarget);
    setPhantomTargets(round.phantoms);
    setTargetMoveHistory([]);
    resetPings();
    resetTimer();
    resetPhase();
    setGameState('playing');
    setScoreResult(null);
    setShowSummaryModal(true);
    setShowHint(false);
    setHintUsed(false);
  }, [arenaSize, resetPings, resetTimer, resetPhase]);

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
    const proximity = calculateRoundProximity(
      finalGuess,
      getTargetCenter(target),
      target.size,
      arenaSize,
      boonEffects
    );
    const scoreData = calculateScore(
      proximity,
      pingsUsed,
      boonEffects.pings,
      timeElapsed,
      chapter,
      replaysUsed,
      boonEffects.replays,
      hintUsed,
      difficulty,
      boonEffects.timePenaltyMultiplier
    );

    updateChapterStats(chapter, level, pingsUsed, scoreData.total, timeElapsed, scoreData.rank, difficulty);

    setScoreResult({
      score: scoreData,
      proximity,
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
    if (!showHint) setHintUsed(true);
    setShowHint(prev => !prev);
  }, [showHint]);

  const handleSwapBoonClick = useCallback(() => {
    setBoonSelectionContext('mid-game-swap');
    setBoonChoices(rollBoonChoices(activeBoons));
    setShowBoonSelection(true);
  }, [activeBoons]);

  const isBossLevel = level % 10 === 0;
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
    <div className="min-h-screen flex flex-col echo-dots relative">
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

      {/* Header with Navigation and Stats */}
      <div className="w-full p-3 md:p-4 space-y-3 flex-shrink-0">
        {/* Row 1: Navigation + Actions */}
        <div className="flex items-center justify-between">
          {/* Pause Button */}
          <button
            onClick={() => setIsPaused(true)}
            className="flat-card p-2 hover:bg-accent/20 transition-all"
          >
            <Pause className="w-5 h-5 text-foreground" />
          </button>

          {/* Action Buttons */}
          <div className="flex items-center gap-2">
            {/* Change Boon button */}
            {canSwapBoons && (
              <button
                onClick={handleSwapBoonClick}
                className="flat-card px-3 py-2 hover:bg-primary/20 transition-all flex items-center gap-2"
              >
                <Sparkles className="w-4 h-4 text-primary" />
                <span className="text-sm font-medium text-foreground hidden md:inline">
                  Change Boon
                </span>
              </button>
            )}

            {/* Hint Button */}
            <button
              onClick={handleHintClick}
              className="flat-card p-2 transition-all flex items-center gap-2 hover:bg-accent/20"
            >
              <Lightbulb className={cn(
                "w-5 h-5",
                showHint ? "text-accent" : "text-foreground"
              )} />
            </button>
          </div>
        </div>

        {/* Row 2-3: Full-Width GameStats */}
        <GameStats
          pingsRemaining={pingsRemaining}
          pingsUsed={pingsUsed}
          elapsedTime={elapsedTime}
          finalTime={finalTime}
          timerEnabled={true}
          pingsMode="limited"
          replaysRemaining={replaysRemaining}
          replaysAvailable={boonEffects.replays}
          levelInfo={{
            chapter,
            level,
          }}
          activeBoon={activeBoons.length > 0 ? getBoonById(activeBoons[0]) : undefined}
          difficulty={difficulty}
        />
      </div>

      {/* Game Canvas */}
      <div className="flex-1 flex items-center justify-center p-4">
        <div className="relative">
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
            currentHint={currentHint}
            onCanvasClick={handleCanvasClick}
            onPingReplay={handleReplayPing}
            replaysRemaining={replaysRemaining}
            replaysUsed={replaysUsed}
            chapter={chapter}
            realTargetDecoy={phantomTargets.length > 0 ? roundStartTarget : undefined}
            phantomsDimmed={boonEffects.phantomVisibility}
            showTargetMovementIndicator={boonEffects.showTrail}
            targetMoveCount={targetMoveHistory.length}
          />

          {/* Action Buttons */}
          {/* Early Guess Button - during pinging phase */}
          {gamePhase === 'pinging' && pingsRemaining > 0 && (
            <div className="absolute -bottom-16 left-0 right-0 flex justify-center gap-2">
              <Button
                variant="default"
                size="lg"
                onClick={handlePlaceFinalGuess}
                className="gap-2"
              >
                Place Final Guess
              </Button>
            </div>
          )}

          {gamePhase === 'placing' && (
            <div className="absolute -bottom-16 left-0 right-0 flex justify-center gap-2">
              <Button
                variant="outline"
                onClick={handleGoBackToPinging}
                disabled={pingsRemaining === 0}
              >
                Back to Pinging
              </Button>
            </div>
          )}
          
          {gamePhase === 'confirming' && (
            <div className="absolute -bottom-16 left-0 right-0 flex justify-center gap-2">
              <Button variant="outline" onClick={handleRepositionGuessWithTimer}>
                Reposition
              </Button>
              <Button size="lg" onClick={handleSubmitGuess}>
                Submit Guess
              </Button>
            </div>
          )}
        </div>
      </div>

        {/* View Summary Button - appears when modal is closed */}
      {gameState === 'summary' && !showSummaryModal && (
        <div className="fixed top-24 left-0 right-0 z-40 flex justify-center items-center">
          <div className="animate-bounce">
            <Button
              size="lg"
              onClick={() => setShowSummaryModal(true)}
              className="shadow-2xl bg-primary hover:bg-primary/90 border-2 border-accent"
            >
              <BarChart3 className="w-5 h-5 mr-2" />
              View Summary
            </Button>
          </div>
        </div>
      )}

      {/* Summary Modal */}
      {gameState === 'summary' && scoreResult && showSummaryModal && (
        <PostRoundSummary
          score={{ ...scoreResult.score, level }}
          proximity={scoreResult.proximity}
          pingsUsed={scoreResult.pingsUsed}
          totalPings={scoreResult.totalPings}
          timeElapsed={scoreResult.timeElapsed}
          onNext={handleNextLevel}
          onRetry={handleRetry}
          onMenu={() => navigate('/')}
          onClose={() => setShowSummaryModal(false)}
          replaysUsed={replaysUsed}
          replaysAvailable={boonEffects.replays}
          difficulty={difficulty}
        />
      )}
    </div>
  );
}
