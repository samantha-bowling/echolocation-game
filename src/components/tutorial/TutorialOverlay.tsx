import { TutorialStep, TUTORIAL_STEPS } from '@/lib/game/tutorial';
import { ScoreResult, formatRank } from '@/lib/game/scoring';
import { LampRow, LitButton, PaperSheet, RubberKey, Stamp } from '@/components/sonar/ConsoleParts';
import { cn } from '@/lib/utils';

export interface TutorialOverlayProps {
  step: TutorialStep;
  onNext: () => void;
  /** Hold the main button until the scope action for this step is done */
  nextDisabled?: boolean;
  onPrevious: () => void;
  onStepChange: (step: TutorialStep) => void;
  onSkip: () => void;
  onExitToMenu: () => void;
  onRestartTutorial?: () => void;
  totalSteps?: number;
  currentStepNumber?: number;
  demoPingsExperienced?: number;
  totalDemoPings?: number;
  stepOrder: TutorialStep[];
  actualScore?: ScoreResult | null;
  proximity?: number | null;
  pingsUsed?: number;
  totalPings?: number;
  timeElapsed?: number;
  className?: string;
}

/** What to do on the scope for the steps that need it. */
const DO_THIS: Partial<Record<TutorialStep, string>> = {
  'first-ping': 'click the scope to ping',
  'audio-cues': 'click each practice ping on the scope',
  'multiple-pings': 'ping from your best guess',
  'place-guess': 'PLACE GUESS, then click the scope',
};

const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');

/** Training coach sheet: sits beside the scope (below it on phones). */
export function TutorialOverlay({
  step, onNext, nextDisabled = false, onPrevious, onStepChange, onExitToMenu, onRestartTutorial,
  totalSteps = 8, currentStepNumber = 1, demoPingsExperienced = 0, totalDemoPings = 8,
  stepOrder, actualScore, proximity, pingsUsed = 0, totalPings = 6, timeElapsed = 0, className,
}: TutorialOverlayProps) {
  const info = TUTORIAL_STEPS[step];
  const done = step === 'complete';

  return (
    <PaperSheet as="section" aria-label="Training" className={cn('px-6 py-7 sm:px-8 sm:py-8 text-[16px] leading-[26px] flex flex-col gap-4', className)}>
      <div className="flex items-center justify-between gap-3">
        <span className="text-[12px] tracking-[0.2em]" style={{ filter: 'url(#sonar-ink)' }}>SHEET {currentStepNumber} OF {totalSteps}</span>
        <span className="flex gap-1.5" role="group" aria-label="Steps">
          {stepOrder.map((s, i) => (
            <button
              key={s}
              type="button"
              onClick={() => onStepChange(s)}
              aria-label={`Step ${i + 1}: ${TUTORIAL_STEPS[s].title}`}
              aria-current={s === step ? 'step' : undefined}
              className="bg-transparent border-0 p-0.5 cursor-pointer"
            >
              <span className={cn('sonar-lamp block', s === step ? 'sonar-lamp-amber' : i < currentStepNumber - 1 ? 'sonar-lamp-green' : 'sonar-lamp-off')} style={{ width: 10, height: 10 }} />
            </button>
          ))}
        </span>
      </div>

      <div style={{ filter: 'url(#sonar-ink)' }}>
        <h2 className="m-0 font-stencil font-bold text-[28px] sm:text-[32px] leading-[1.05]">{info.title.toUpperCase()}</h2>
        <p className="mt-3 mb-0">{info.description}</p>
      </div>

      {DO_THIS[step] && (
        <p className="m-0 font-marker text-xl text-[#2C3D8A]/90 -rotate-1">→ {DO_THIS[step]}</p>
      )}

      {step === 'interpret-sound' && (
        <dl className="m-0 grid grid-cols-[7rem_minmax(0,1fr)] gap-x-3 text-[15px]" style={{ filter: 'url(#sonar-ink)' }}>
          <dt>LEFT/RIGHT</dt><dd className="m-0">which side of your ping it's on</dd>
          <dt>LOUD/QUIET</dt><dd className="m-0">near or far</dd>
          <dt>SOON/LATE</dt><dd className="m-0">near or far, again</dd>
          <dt>HIGH/LOW</dt><dd className="m-0">above or below your ping</dd>
        </dl>
      )}

      {step === 'audio-cues' && (
        <div className="flex flex-col gap-2">
          <span className="text-[12px] tracking-[0.18em]">PRACTICE PINGS {demoPingsExperienced}/{totalDemoPings}</span>
          <LampRow lit={demoPingsExperienced} total={totalDemoPings} size={12} label={`${demoPingsExperienced} of ${totalDemoPings} practice pings heard`} />
        </div>
      )}

      {step === 'scoring' && actualScore && (
        <div className="relative border-t border-dashed border-sonar-ink/40 pt-3 text-[15px]" style={{ filter: 'url(#sonar-ink)' }}>
          <Stamp className="absolute right-0 top-2 text-3xl px-3" rotate={-10}>{formatRank(actualScore.rank)}</Stamp>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 pr-20">
            <span>ACCURACY {proximity ?? 0}%</span><span className="text-right">{signed(actualScore.components.accuracy)}</span>
            <span>ON CONTACT</span><span className="text-right">{signed(actualScore.components.hitBonus)}</span>
            <span>BULLSEYE</span><span className="text-right">{signed(actualScore.components.bullseyeBonus)}</span>
            <span>SPARE PINGS {Math.max(0, totalPings - pingsUsed)}</span><span className="text-right">{signed(actualScore.components.sparePingBonus)}</span>
            <span className="mt-1 text-lg">TOTAL</span><span className="mt-1 text-lg text-right">{actualScore.total}</span>
          </div>
          <p className="m-0 mt-2 text-sm">Took {timeElapsed.toFixed(1)}s. Time only counts in Challenge.</p>
        </div>
      )}

      <div className="mt-auto pt-2 flex flex-wrap items-center gap-4">
        {done ? (
          <>
            <LitButton color="green" width={220} height={64} className="text-xl" onClick={onExitToMenu}>
              <span>START DIVING</span>
              <span className="text-[11px] tracking-[0.22em]">MSN 01</span>
            </LitButton>
            <RubberKey className="h-12 text-sm" onClick={() => onStepChange('welcome')}>TRAIN AGAIN</RubberKey>
          </>
        ) : (
          <>
            <RubberKey className="h-12 text-sm" onClick={onPrevious} disabled={currentStepNumber === 1}>BACK</RubberKey>
            <LitButton color="green" width={180} height={56} className="text-lg" onClick={onNext} disabled={nextDisabled}>{(info.action || 'Next').toUpperCase()}</LitButton>
          </>
        )}
      </div>
      {!done && (
        <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
          <button type="button" onClick={onExitToMenu} className="bg-transparent border-0 p-0 font-typewriter text-sonar-ink underline cursor-pointer">exit to menu</button>
          {onRestartTutorial && <button type="button" onClick={onRestartTutorial} className="bg-transparent border-0 p-0 font-typewriter text-sonar-ink underline cursor-pointer">start over</button>}
        </div>
      )}
    </PaperSheet>
  );
}
