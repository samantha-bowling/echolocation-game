import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTheme } from 'next-themes';
import { isTutorialCompleted } from '@/lib/game/tutorial';
import { getChapterConfig } from '@/lib/game/chapters';
import { getDifficultyPreference, setDifficultyPreference } from '@/lib/game/chapterStats';
import { isCheatActive } from '@/lib/game/cheats';
import { WelcomeModal } from '@/components/WelcomeModal';
import {
  BezelFrame, BrassPlate, ConsoleModule, DymoLabel, LitButton, OdometerDigits, RubberKey,
  SonarFilterDefs, StatusLamp, TapeLabel, ThrowSwitch,
} from '@/components/sonar/ConsoleParts';
import { cn } from '@/lib/utils';

const WELCOME_SEEN_KEY = 'echo_welcome_seen';
const PROGRESS_KEY = 'echo_classic_progress';
const RESET_KEY = 'echo_reset_classic';

const pad2 = (n: number) => String(n).padStart(2, '0');

interface SavedRun {
  level: number;
  chapter: number;
}

function loadSavedRun(): SavedRun | null {
  try {
    const saved = localStorage.getItem(PROGRESS_KEY);
    if (!saved) return null;
    const { level, chapter } = JSON.parse(saved);
    return typeof level === 'number' && level >= 1 ? { level, chapter: chapter || Math.floor((level - 1) / 10) + 1 } : null;
  } catch {
    return null;
  }
}

/** The menu's CRT: idle sonar rings behind the wordmark (or the WHISKERS art). */
function MenuScope({ whiskers }: { whiskers: string | null }) {
  return (
    <div className="sonar-scope relative overflow-hidden rounded-[18px] w-full aspect-[5/4] lg:aspect-auto lg:h-full">
      {!whiskers && [0, 1, 2].map(i => (
        <span key={i} aria-hidden="true" className="sonar-ping-ring" style={{ animationDelay: `${i * 2}s`, ['--ring-still' as string]: `${0.25 + i * 0.25}` }} />
      ))}
      {!whiskers && (
        <span aria-hidden="true" className="absolute left-1/2 top-1/2 w-2 h-2 -ml-1 -mt-1 rounded-full bg-[#C8FFD6]" style={{ boxShadow: '0 0 12px 4px rgb(var(--sonar-phosphor) / 0.8)' }} />
      )}
      {whiskers && (
        <pre aria-hidden="true" className="absolute inset-0 m-0 flex items-center justify-center font-label text-[2px] sm:text-[3px] lg:text-[4px] leading-[1.1] sonar-phosphor-text opacity-70 select-none whitespace-pre overflow-hidden">
          {whiskers}
        </pre>
      )}
      <div className="absolute inset-x-0 bottom-[11%] flex flex-col items-center gap-1 px-4 text-center">
        <span className="font-crt sonar-phosphor-text leading-none text-[clamp(40px,9vw,96px)] lg:text-[clamp(64px,6.4vw,96px)]">echo)))location</span>
        <span className="font-crt sonar-phosphor-text opacity-80 tracking-[0.28em] text-sm sm:text-lg lg:text-xl">FIND WHAT YOU CAN'T SEE</span>
      </div>
      <div aria-hidden="true" className="sonar-scanlines absolute inset-0 pointer-events-none" />
      <div aria-hidden="true" className="sonar-rollband absolute inset-x-0 top-0 pointer-events-none" />
      <div aria-hidden="true" className="sonar-glass absolute inset-0 opacity-50 mix-blend-screen pointer-events-none" />
    </div>
  );
}

export function MainMenu() {
  const navigate = useNavigate();
  const { resolvedTheme } = useTheme();
  const [savedRun] = useState(loadSavedRun);
  const [difficulty, setDifficulty] = useState<'normal' | 'challenge'>(getDifficultyPreference);
  const [tutorialDone] = useState(isTutorialCompleted);
  const [showWelcome, setShowWelcome] = useState(() => localStorage.getItem(WELCOME_SEEN_KEY) !== 'true');
  const [whiskersActive, setWhiskersActive] = useState(() => isCheatActive('WHISKERS'));
  const [showWhiskers, setShowWhiskers] = useState(whiskersActive);
  const [whiskersArt, setWhiskersArt] = useState('');

  // The WHISKERS cheat can be toggled from Settings in another tab
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'echo_cheat_whiskers') {
        const active = e.newValue === 'true';
        setWhiskersActive(active);
        setShowWhiskers(active);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    if (!whiskersActive) return;
    fetch(resolvedTheme === 'light' ? '/whiskers.txt' : '/whiskers-invert.txt')
      .then(res => res.text())
      .then(setWhiskersArt)
      .catch(() => setWhiskersArt(''));
  }, [whiskersActive, resolvedTheme]);

  const changeDifficulty = (next: 'normal' | 'challenge') => {
    setDifficulty(next);
    setDifficultyPreference(next);
  };

  const hasRun = !!savedRun && savedRun.level > 1;
  const runChapter = hasRun ? savedRun!.chapter : 1;
  const runLevel = hasRun ? ((savedRun!.level - 1) % 10) + 1 : 1;
  const runName = getChapterConfig(runChapter).name.toUpperCase();

  const dive = () => navigate('/classic');
  const newRun = () => {
    localStorage.setItem(RESET_KEY, 'true');
    navigate('/classic');
  };

  return (
    <div className="sonar-console min-h-screen relative overflow-x-hidden">
      <SonarFilterDefs />
      <main className="mx-auto w-full max-w-[1320px] px-4 sm:px-8 py-5 sm:py-8 flex flex-col gap-6 lg:gap-8 lg:min-h-screen">
        <header className="flex items-center justify-between gap-4">
          <h1 className="m-0">
            <BrassPlate className="text-sm sm:text-xl xl:text-2xl px-4 sm:px-9">
              <span className="sr-only">echo)))location · </span>
              <span aria-hidden="true" className="hidden sm:inline">ECHO)))LOCATION · </span>LOCATOR MK I
            </BrassPlate>
          </h1>
          <button
            type="button"
            onClick={() => navigate('/settings')}
            className="flex items-center gap-3 bg-transparent border-0 p-0 cursor-pointer"
            aria-label="Headphones recommended. Open the headphone check in settings"
          >
            <StatusLamp color="amber" size={16} />
            <DymoLabel className="text-[11px] sm:text-[13px]"><span className="sm:hidden">HEADPHONES</span><span className="hidden sm:inline">HEADPHONES RECOMMENDED</span></DymoLabel>
          </button>
        </header>

        <div className="flex flex-col lg:flex-row gap-6 lg:gap-11 lg:flex-1 lg:min-h-0">
          <BezelFrame padding={18} className="lg:flex-[1.35] lg:min-h-[520px]">
            <MenuScope whiskers={whiskersActive && showWhiskers && whiskersArt ? whiskersArt : null} />
          </BezelFrame>

          <div className="flex flex-col gap-6 lg:flex-1 min-w-0">
            <ConsoleModule className="gap-4 sm:gap-5 px-4 sm:px-6 py-5">
              <div className="flex items-center justify-between gap-4">
                <DymoLabel>CAMPAIGN</DymoLabel>
                <ThrowSwitch
                  label="Difficulty"
                  value={difficulty}
                  up={{ value: 'normal', label: 'NORMAL' }}
                  down={{ value: 'challenge', label: 'CHALLENGE' }}
                  onChange={changeDifficulty}
                />
              </div>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
                <TapeLabel className="text-base sm:text-xl">MSN {pad2(runChapter)} · {runName}</TapeLabel>
                <div className="flex items-center gap-2">
                  <span className="font-label text-xs tracking-[0.16em]">LVL</span>
                  <OdometerDigits value={pad2(runLevel)} label={`Level ${runLevel} of 10`} />
                  <span className="font-typewriter text-base text-sonar-dim">OF 10</span>
                </div>
              </div>
              <p className="m-0 font-typewriter text-sm text-sonar-dim">
                {difficulty === 'normal'
                  ? 'No clock. Land on the contact; a B clears a level.'
                  : 'The clock counts: under 20s earns up to +150. Kit (boons) from Mission 2.'}
              </p>
              <div className="flex flex-col sm:flex-row sm:items-end gap-5">
                <LitButton color="green" width="100%" height={96} className="sm:flex-1 text-[40px]" onClick={dive}>
                  <span>DIVE</span>
                  <span className="text-[15px] tracking-[0.22em] mt-1">{hasRun ? `RESUME LVL ${pad2(runLevel)}` : 'START MSN 01'}</span>
                </LitButton>
                <div className="grid grid-cols-2 sm:flex sm:flex-col gap-4 px-1 pb-1">
                  {hasRun && <RubberKey className="h-14 sm:w-44" onClick={newRun}>NEW RUN</RubberKey>}
                  <RubberKey className={cn('h-14 sm:w-44', !hasRun && 'col-span-2')} onClick={() => navigate('/chapters')}>CHAPTERS</RubberKey>
                </div>
              </div>
            </ConsoleModule>

            <nav aria-label="More" className="grid grid-cols-2 gap-5 px-1">
              <MenuKey label="CUSTOM" sub="BUILD A DIVE" onClick={() => navigate('/custom')} />
              <MenuKey label="TRAINING" sub={tutorialDone ? 'HOW TO LISTEN' : 'START HERE'} highlight={!tutorialDone} onClick={() => navigate('/tutorial')} />
              <MenuKey label="LOGBOOK" sub="STATS · GRADES" onClick={() => navigate('/logbook')} />
              <MenuKey label="SETTINGS" sub="AUDIO · ACCESS" onClick={() => navigate('/settings')} />
            </nav>

            <footer className="mt-auto flex flex-wrap items-center justify-between gap-3 font-label text-xs tracking-[0.12em] text-sonar-dim">
              <button type="button" onClick={() => navigate('/credits')} className="bg-transparent border-0 p-0 tracking-[0.12em] text-sonar-dim hover:text-sonar-text cursor-pointer">CREDITS</button>
              {whiskersActive && (
                <button type="button" onClick={() => setShowWhiskers(v => !v)} className="bg-transparent border-0 p-0 tracking-[0.12em] text-sonar-dim hover:text-sonar-text cursor-pointer">
                  {showWhiskers ? 'HIDE' : 'SHOW'} WHISKERS
                </button>
              )}
              <span>BEST WITH HEADPHONES ON A DESKTOP</span>
            </footer>
          </div>
        </div>
      </main>

      <WelcomeModal
        open={showWelcome}
        onOpenChange={setShowWelcome}
        onComplete={() => {
          localStorage.setItem(WELCOME_SEEN_KEY, 'true');
          setShowWelcome(false);
        }}
      />
    </div>
  );
}

function MenuKey({ label, sub, onClick, highlight }: { label: string; sub: string; onClick: () => void; highlight?: boolean }) {
  return (
    <RubberKey onClick={onClick} className="h-16 !justify-start px-5 text-left">
      <span className="flex flex-col items-start gap-0.5">
        <span className="text-lg sm:text-xl">{label}</span>
        <span className={cn('font-label font-normal text-[11px] sm:text-xs tracking-[0.06em]', highlight ? 'text-sonar-amber' : 'text-sonar-dim')}>{sub}</span>
      </span>
    </RubberKey>
  );
}
