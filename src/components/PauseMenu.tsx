import { ConsoleSheet } from '@/components/sonar/ConsoleSheet';
import { DymoLabel, LampRow, LitButton, NixieDisplay, RubberKey, StatusLamp, TapeLabel } from '@/components/sonar/ConsoleParts';
import { getChapterConfig } from '@/lib/game/chapters';

interface PauseMenuProps {
  open: boolean;
  onResume: () => void;
  onRestart: () => void;
  onSettings: () => void;
  onQuit: () => void;
  onSave?: () => void;
  currentLevel?: number;
  currentChapter?: number;
  currentRound?: number;
  totalRounds?: number;
  activeBoon?: string;
  pingsUsed?: number;
  pingsRemaining?: number;
  elapsedTime?: number;
  isCustomMode?: boolean;
}

const pad2 = (n: number) => String(n).padStart(2, '0');

function formatClock(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  return `${pad2(Math.floor(s / 60))}:${pad2(s % 60)}`;
}

/** HOLD: the clock stops and the console offers resume, restart, settings, surface. */
export function PauseMenu({
  open, onResume, onRestart, onSettings, onQuit, onSave,
  currentLevel, currentChapter, currentRound, totalRounds, activeBoon,
  pingsUsed = 0, pingsRemaining, elapsedTime = 0, isCustomMode = false,
}: PauseMenuProps) {
  const where = isCustomMode
    ? `CUSTOM · ROUND ${currentRound ?? 1}${totalRounds ? ` OF ${totalRounds}` : ''}`
    : currentChapter && currentLevel
      ? `MSN ${pad2(currentChapter)} · LVL ${pad2(((currentLevel - 1) % 10) + 1)} · ${getChapterConfig(currentChapter).name.toUpperCase()}`
      : 'ON PATROL';
  const totalPings = pingsRemaining !== undefined ? pingsUsed + pingsRemaining : undefined;

  return (
    <ConsoleSheet open={open} onOpenChange={(o) => { if (!o) onResume(); }} title="Paused" className="max-w-[560px]">
      <section className="sonar-module sonar-console px-5 py-6 sm:px-8 sm:py-7 flex flex-col gap-5 sm:gap-6" style={{ boxShadow: '0 24px 50px rgba(0,0,0,0.85), inset 0 0 0 1px rgba(0,0,0,0.6)' }}>
        <div className="flex items-center justify-between gap-4">
          <span className="font-stencil font-bold text-4xl sm:text-[44px] tracking-[0.18em] text-sonar-amber" style={{ textShadow: '0 0 14px rgba(255,180,58,0.6)' }}>HOLD</span>
          <span className="flex items-center gap-2.5"><StatusLamp color="amber" size={16} /><DymoLabel>CLOCK STOPPED</DymoLabel></span>
        </div>

        <TapeLabel className="self-start text-base sm:text-lg">{where}</TapeLabel>

        <div className="flex flex-wrap items-end gap-6 sm:gap-8">
          <div className="flex flex-col gap-2 items-start">
            <DymoLabel>ELAPSED</DymoLabel>
            <NixieDisplay size="sm" value={formatClock(elapsedTime)} label={`Elapsed ${formatClock(elapsedTime)}`} />
          </div>
          {totalPings !== undefined && totalPings < 12 ? (
            <div className="flex flex-col gap-3 items-start">
              <DymoLabel>PING CHG {pingsRemaining}/{totalPings}</DymoLabel>
              <LampRow lit={pingsRemaining ?? 0} total={totalPings} color="amber" size={16} label={`${pingsRemaining} of ${totalPings} pings left`} />
            </div>
          ) : (
            <div className="flex flex-col gap-2 items-start"><DymoLabel>PINGS SENT</DymoLabel><span className="font-label text-2xl">{pingsUsed}</span></div>
          )}
        </div>
        {activeBoon && <DymoLabel className="self-start">KIT · {activeBoon.toUpperCase()}</DymoLabel>}

        <div className="flex flex-col sm:flex-row sm:items-end gap-5">
          <LitButton color="green" width="100%" height={84} className="sm:flex-1 text-[30px]" onClick={onResume} autoFocus>
            <span>RESUME</span>
            <span className="text-[13px] tracking-[0.22em] mt-1">KEY ESC</span>
          </LitButton>
          <div className="grid grid-cols-2 sm:flex sm:flex-col gap-4 px-1 pb-1">
            <RubberKey className="h-14 sm:w-52 text-base" onClick={onRestart}>{isCustomMode ? 'RESTART ROUND' : 'RESTART LEVEL'}</RubberKey>
            <RubberKey className="h-14 sm:w-52 text-base" onClick={onSettings}>SETTINGS</RubberKey>
            {isCustomMode && onSave && <RubberKey className="h-14 sm:w-52 text-base col-span-2" onClick={onSave}>SAVE GAME</RubberKey>}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-[rgba(227,223,208,0.12)]">
          <span className="font-label text-xs tracking-[0.12em] text-sonar-dim">{isCustomMode ? 'UNSAVED PROGRESS IS LOST' : 'THIS LEVEL STARTS OVER NEXT TIME'}</span>
          <LitButton color="red" width={160} height={46} className="text-lg" onClick={onQuit}>SURFACE</LitButton>
        </div>
      </section>
    </ConsoleSheet>
  );
}
