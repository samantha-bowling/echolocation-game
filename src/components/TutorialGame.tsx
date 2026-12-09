import { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { generateTargetPosition, getTargetCenter, Position, type Target as TargetShape } from '@/lib/game/coords';
import { audioEngine } from '@/lib/audio/engine';
import { GameCanvas } from './GameCanvas';
import { TutorialOverlay } from './tutorial/TutorialOverlay';
import { BezelFrame, BrassPlate, ConsoleModule, LitButton, RubberKey, SonarFilterDefs, TapeLabel } from './sonar/ConsoleParts';
import { useIsMobile } from '@/hooks/use-mobile';
import {
  getTutorialState,
  saveTutorialState,
  getNextStep,
  markTutorialCompleted,
  TutorialStep,
} from '@/lib/game/tutorial';
import { useGameTimer } from '@/hooks/useGameTimer';
import { usePingSystem } from '@/hooks/usePingSystem';
import { useGamePhase } from '@/hooks/useGamePhase';
import { useHintSystem } from '@/hooks/useHintSystem';
import { calculateScore } from '@/lib/game/scoring';
import { measureGuess } from '@/lib/game/distance';
import { useArenaSize } from '@/hooks/useArenaSize';
import { useGameAudio } from '@/hooks/useGameAudio';

// Demo ping positions in relative (0-1) coordinates around a target at the
// arena center. Labels describe where the TARGET is relative to the ping,
// which is what the player hears: sound comes from the target's direction.
const DEMO_PINGS_RELATIVE = [
  // Core positions (isolated cues)
  { id: 'left-close', relX: 0.375, relY: 0.5, label: 'TARGET RIGHT & CLOSE', description: 'Loud, right speaker' },
  { id: 'right-far', relX: 0.875, relY: 0.5, label: 'TARGET LEFT & FAR', description: 'Quiet, left speaker' },
  { id: 'center-top', relX: 0.5, relY: 0.75, label: 'TARGET ABOVE', description: 'Higher pitch' },
  { id: 'center-bottom', relX: 0.5, relY: 0.25, label: 'TARGET BELOW', description: 'Lower pitch' },

  // Combination positions (teaching how cues combine)
  { id: 'top-left', relX: 0.375, relY: 0.25, label: 'TARGET BELOW-RIGHT', description: 'Right speaker, lower pitch, medium volume' },
  { id: 'top-right-far', relX: 0.8125, relY: 0.25, label: 'TARGET BELOW-LEFT & FAR', description: 'Left speaker, lower pitch, quieter' },
  { id: 'bottom-left-close', relX: 0.4, relY: 0.75, label: 'TARGET ABOVE-RIGHT & CLOSE', description: 'Right speaker, higher pitch, louder' },
  { id: 'bottom-right', relX: 0.75, relY: 0.75, label: 'TARGET ABOVE-LEFT', description: 'Left speaker, higher pitch, medium volume' },
];

export function TutorialGame() {
  const navigate = useNavigate();
  const canvasRef = useRef<HTMLDivElement>(null);

  const [tutorialState, setTutorialState] = useState<{
    currentStep: TutorialStep;
    completed: boolean;
    skipped: boolean;
    pingCount: number;
    replaysUsed: number;
  }>({
    currentStep: 'welcome',
    completed: false,
    skipped: false,
    pingCount: 0,
    replaysUsed: 0,
  });
  const [demoPingsExperienced, setDemoPingsExperienced] = useState<Set<string>>(new Set());
  const isMobile = useIsMobile();

  // Responsive arena sizing
  const arenaSize = useArenaSize();
  useGameAudio(arenaSize);

  // Generate target with responsive arena size
  const [target, setTarget] = useState<TargetShape | null>(null);
  
  useEffect(() => {
    if (arenaSize.width > 0 && !target) {
      setTarget(generateTargetPosition(arenaSize, 100));
    }
  }, [arenaSize, target]);
  
  // Fixed reference target for audio-cues demo (center of arena)
  const demoReferenceTarget = useMemo(() => ({
    x: arenaSize.width / 2,
    y: arenaSize.height / 2
  }), [arenaSize]);

  // Calculate actual positions based on arena size
  const demoPings = useMemo(() =>
    DEMO_PINGS_RELATIVE.map(ping => ({
      ...ping,
      position: { x: ping.relX * arenaSize.width, y: ping.relY * arenaSize.height }
    })),
    [arenaSize]
  );

  const { gamePhase, finalGuess, setFinalGuess, handlePlaceFinalGuess, resetPhase } = useGamePhase();
  const { elapsedTime, finalTime, resetTimer, startTimer } = useGameTimer({
    enabled: false,  // Tutorial doesn't need a running timer
    gamePhase,
    startOnFirstPing: true
  });
  
  // Limited pings for the triangulation step
  const isTriangulationStep = tutorialState.currentStep === 'multiple-pings';
  const { pingHistory, pingsRemaining, pingsUsed, handlePing, handleReplayPing, replaysRemaining, replaysUsed: replaysUsedCount, resetPings } = usePingSystem({
    initialPings: isTriangulationStep ? 6 : 999,  // 6 pings for triangulation, unlimited for exploration
    arenaSize,
    target,
  });

  // Enable hints during triangulation step
  const { currentHint, showHint, dismissHint, resetHints } = useHintSystem({
    enabled: isTriangulationStep,
    pingsUsed,
    totalPings: 6,
    target,
    pingHistory,
    arenaSize,
  });

  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;

    const clickPos: Position = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };

    // Special handling for audio-cues demo mode
    if (tutorialState.currentStep === 'audio-cues') {
      const clickedDemo = demoPings.find(demo => {
        const dx = clickPos.x - demo.position.x;
        const dy = clickPos.y - demo.position.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        return distance <= 40; // 40px click radius
      });

      if (clickedDemo) {
        // Play demo ping sound with fixed reference target
        audioEngine.playPing(clickedDemo.position, demoReferenceTarget, 
          Math.max(arenaSize.width, arenaSize.height));
        
        // Mark as experienced
        setDemoPingsExperienced(prev => new Set(prev).add(clickedDemo.id));
      }
      return;
    }

    if (gamePhase === 'pinging') {
      const isFirstPing = tutorialState.pingCount === 0;
      const success = handlePing(clickPos);
      if (success) {
        // Start timer on first ping (tutorial step tracking)
        if (isFirstPing) {
          startTimer();
        }
        
        setTutorialState(prev => ({
          ...prev,
          pingCount: prev.pingCount + 1,
        }));
      }
    } else if (gamePhase === 'placing') {
      // Mark only; CONFIRM (or the coach sheet's button) moves on to the score
      setFinalGuess(clickPos);
    }
  };

  const stepOrder: TutorialStep[] = [
    'welcome',
    'first-ping',
    'interpret-sound',
    'audio-cues',
    'multiple-pings',
    'place-guess',
    'scoring',
    'complete',
  ];

  const handleStepChange = (newStep: TutorialStep) => {
    // Only reset pings if moving to earlier steps or restarting
    const shouldResetPings = 
      stepOrder.indexOf(newStep) < stepOrder.indexOf('multiple-pings') ||
      newStep === 'complete';
    
    if (shouldResetPings) {
      resetPings();
      resetHints();
    }
    
    resetTimer();
    
    // Preserve finalGuess when viewing scoring step
    if (newStep !== 'scoring' && tutorialState.currentStep !== 'scoring') {
      resetPhase();
    }
    setDemoPingsExperienced(new Set());
    
    // Update and save tutorial state
    const newState = {
      ...tutorialState,
      currentStep: newStep,
      replaysUsed: tutorialState.replaysUsed || 0,
    };
    setTutorialState(newState);
    saveTutorialState(newState);
    if (newStep === 'complete') markTutorialCompleted();
  };

  const handlePreviousStep = () => {
    const currentIndex = stepOrder.indexOf(tutorialState.currentStep);
    if (currentIndex > 0) {
      handleStepChange(stepOrder[currentIndex - 1]);
    }
  };

  const handleNextStep = () => {
    const currentIndex = stepOrder.indexOf(tutorialState.currentStep);
    const nextStep = stepOrder[Math.min(currentIndex + 1, stepOrder.length - 1)];

    if (nextStep === 'place-guess') {
      handlePlaceFinalGuess();
    }

    handleStepChange(nextStep);
  };

  const handleSkipTutorial = () => {
    navigate('/');
  };

  const handleExitToMenu = () => {
    navigate('/');
  };

  const handleRestartTutorial = () => {
    // Reset tutorial to beginning
    const newState = {
      currentStep: 'welcome' as TutorialStep,
      completed: false,
      skipped: false,
      pingCount: 0,
      replaysUsed: 0,
    };
    setTutorialState(newState);
    saveTutorialState(newState);
    
    // Reset all game state
    resetPings();
    resetTimer();
    resetPhase();
    setDemoPingsExperienced(new Set());
  };

  const getStepNumber = (step: TutorialStep): number => {
    const steps: TutorialStep[] = [
      'welcome',
      'first-ping',
      'interpret-sound',
      'audio-cues',
      'multiple-pings',
      'place-guess',
      'scoring',
      'complete',
    ];
    return steps.indexOf(step) + 1;
  };

  // Calculate actual score when on scoring step
  const actualGuess = finalGuess && target
    ? measureGuess(finalGuess, getTargetCenter(target), target.size)
    : null;
  const actualProximity = actualGuess ? actualGuess.accuracy : null;

  // The tutorial has 6 pings and unlimited replays, and doesn't score time
  const actualScore = tutorialState.currentStep === 'scoring' && actualGuess
    ? calculateScore(actualGuess, {
        pingsUsed: pingHistory.length,
        totalPings: 6,
        timeSeconds: finalTime || elapsedTime,
        replaysUsed: tutorialState.replaysUsed,
      })
    : null;

  // Loading guard while target is being generated
  if (!target) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-muted-foreground">Loading tutorial...</div>
      </div>
    );
  }

  const stepNumber = getStepNumber(tutorialState.currentStep);
  const coach = (
    <TutorialOverlay
      step={tutorialState.currentStep}
      onNext={handleNextStep}
      nextDisabled={tutorialState.currentStep === 'place-guess' && gamePhase !== 'confirming'}
      onPrevious={handlePreviousStep}
      onStepChange={handleStepChange}
      onSkip={handleSkipTutorial}
      onExitToMenu={handleExitToMenu}
      onRestartTutorial={handleRestartTutorial}
      totalSteps={8}
      currentStepNumber={stepNumber}
      demoPingsExperienced={demoPingsExperienced.size}
      totalDemoPings={8}
      stepOrder={stepOrder}
      actualScore={actualScore}
      proximity={actualProximity}
      pingsUsed={pingHistory.length}
      totalPings={6}
      timeElapsed={finalTime || elapsedTime}
      className="xl:min-h-[520px]"
    />
  );

  return (
    <div className="sonar-console min-h-screen relative">
      <SonarFilterDefs />
      <div className="mx-auto w-full max-w-[1320px] px-4 xl:px-8 py-5 flex flex-col gap-5">
        <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
          <BrassPlate className="hidden md:block text-lg xl:text-xl">ECHO)))LOCATION · LOCATOR MK I</BrassPlate>
          <TapeLabel className="text-lg xl:text-xl">TRAINING · SHEET {stepNumber} OF 8</TapeLabel>
          <RubberKey className="h-11 text-sm" onClick={handleExitToMenu}>SURFACE</RubberKey>
        </header>

        <div className="flex flex-col xl:flex-row gap-6 items-center xl:items-start justify-center">
          <div className="flex flex-col gap-4 items-center flex-none">
            <BezelFrame padding={isMobile ? 10 : 24} className="flex-none">
              <div className="relative">
                <GameCanvas
                  arenaSize={arenaSize}
                  target={target}
                  pingHistory={pingHistory.slice(-5)}
                  finalGuess={finalGuess}
                  gamePhase={gamePhase}
                  gameState={tutorialState.currentStep === 'scoring' ? 'summary' : 'playing'}
                  showHint={showHint && isTriangulationStep}
                  currentHint={currentHint}
                  onCanvasClick={handleCanvasClick}
                  onPingReplay={handleReplayPing}
                  replaysRemaining={replaysRemaining}
                  replaysUsed={replaysUsedCount}
                  canvasRef={canvasRef}
                />

                {/* Practice pings for the 3D audio step */}
                {tutorialState.currentStep === 'audio-cues' && (
                  <div className="absolute inset-0 z-10 pointer-events-none">
                    <div className="absolute pointer-events-none" style={{ left: demoReferenceTarget.x, top: demoReferenceTarget.y, transform: 'translate(-50%, -50%)' }}>
                      <div className="w-16 h-16 rounded-full border-2 border-dashed border-sonar-phosphor/60" />
                      <span className="absolute top-full mt-1 left-1/2 -translate-x-1/2 whitespace-nowrap font-crt text-base sonar-phosphor-text">CONTACT</span>
                    </div>
                    {demoPings.map(demo => {
                      const heard = demoPingsExperienced.has(demo.id);
                      return (
                        <button
                          key={demo.id}
                          type="button"
                          title={demo.description}
                          aria-label={`Practice ping: ${demo.label}. ${demo.description}`}
                          className={`absolute pointer-events-auto rounded-full border-2 flex items-center justify-center text-center px-1 font-crt leading-none ${isMobile ? 'w-11 h-11 -ml-[22px] -mt-[22px] text-[10px]' : 'w-[72px] h-[72px] -ml-9 -mt-9 text-[15px]'} sonar-phosphor-text cursor-pointer transition-opacity ${heard ? 'opacity-45 border-sonar-phosphor/40 bg-transparent' : 'border-sonar-phosphor bg-[rgb(var(--sonar-phosphor)/0.12)]'}`}
                          style={{ left: demo.position.x, top: demo.position.y, boxShadow: heard ? 'none' : '0 0 14px rgb(var(--sonar-phosphor) / 0.45)' }}
                          onClick={(e) => {
                            e.stopPropagation();
                            audioEngine.playPing(demo.position, demoReferenceTarget, Math.max(arenaSize.width, arenaSize.height));
                            setDemoPingsExperienced(prev => new Set(prev).add(demo.id));
                          }}
                        >
                          {demo.label}{heard ? ' ✓' : ''}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </BezelFrame>

            {tutorialState.currentStep === 'place-guess' && (
              <ConsoleModule className="flex-row flex-wrap items-center justify-center gap-5 py-4 px-6 w-full">
                {gamePhase === 'pinging' && (
                  <LitButton color="red" width={220} height={64} className="text-xl" onClick={handlePlaceFinalGuess}>PLACE GUESS</LitButton>
                )}
                {gamePhase === 'placing' && (
                  <span className="font-marker text-xl text-sonar-grease" style={{ filter: 'url(#sonar-grease)' }}>click the scope to mark it</span>
                )}
                {gamePhase === 'confirming' && (
                  <>
                    <LitButton color="green" width={220} height={64} className="text-xl" onClick={handleNextStep}>CONFIRM</LitButton>
                    <RubberKey onClick={() => resetPhase()}>REPOSITION</RubberKey>
                  </>
                )}
              </ConsoleModule>
            )}
          </div>

          <div className="w-full max-w-[860px] xl:w-[400px]">{coach}</div>
        </div>
      </div>
    </div>
  );
}
