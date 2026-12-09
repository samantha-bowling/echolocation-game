import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { audioEngine, AUDIO_THEMES } from '@/lib/audio/engine';
import { CALIBRATION_TESTS, CALIBRATION_MAX_DISTANCE, type CalibrationStep } from '@/lib/audio/calibration';
import { activateCheat, deactivateCheat, getActiveCheats, isCheatActive } from '@/lib/game/cheats';
import { resetAllProgress } from '@/lib/game/scoringVersion';
import { invalidateChapterStatsCache } from '@/lib/game/chapterStats';
import { invalidateCustomStatsCache } from '@/lib/game/customStats';
import { CheatReferenceDialog } from '@/components/CheatReferenceDialog';
import { ConsoleModule, ConsolePage, DymoLabel, RubberKey, StatusLamp, ThrowSwitch } from '@/components/sonar/ConsoleParts';
import { Knob } from '@/components/sonar/Knob';
import { cn } from '@/lib/utils';

const KONAMI = 'UP_UP_DOWN_DOWN_LEFT_RIGHT_LEFT_RIGHT_B_A_START';

/** Every calibration step as its own key: LEFT, RIGHT, CLOSE, FAR... */
const CHECKS: { key: string; step: CalibrationStep }[] = [
  { key: 'LEFT', step: CALIBRATION_TESTS.leftRight[0] },
  { key: 'RIGHT', step: CALIBRATION_TESTS.leftRight[1] },
  { key: 'ABOVE', step: CALIBRATION_TESTS.pitch[0] },
  { key: 'BELOW', step: CALIBRATION_TESTS.pitch[1] },
  { key: 'CLOSE', step: CALIBRATION_TESTS.distance[0] },
  { key: 'FAR', step: CALIBRATION_TESTS.distance[1] },
  { key: 'UP-LEFT', step: CALIBRATION_TESTS.spatial3D[0] },
  { key: 'DOWN-RIGHT', step: CALIBRATION_TESTS.spatial3D[1] },
];

const SHORTCUTS: [string, string][] = [['ESC', 'HOLD'], ['R', 'RETRY'], ['N', 'NEXT LEVEL'], ['H', 'HINT · NORMAL ONLY'], ['SPACE', 'CONTINUE']];

/** Ship systems: audio, headphone check, display, codes and reset. */
export function Settings() {
  const navigate = useNavigate();
  const location = useLocation();
  const returnTo = (location.state as { returnTo?: string } | null)?.returnTo;

  const [volume, setVolume] = useState(() => Number(localStorage.getItem('echo_volume') ?? 70) || 0);
  const [audioTheme, setAudioTheme] = useState(() => localStorage.getItem('echo_audio_theme') || 'sonar');
  const [reduceMotion, setReduceMotion] = useState(() => localStorage.getItem('echo_reduce_motion') === 'true');
  const [heard, setHeard] = useState<string[]>([]);
  const [codeInput, setCodeInput] = useState('');
  const [activeCheats, setActiveCheats] = useState(getActiveCheats());
  const [showCodeBook, setShowCodeBook] = useState(false);
  const [resetArmed, setResetArmed] = useState(false);

  useEffect(() => {
    audioEngine.setVolume(volume / 100);
    localStorage.setItem('echo_volume', String(volume));
  }, [volume]);

  useEffect(() => {
    audioEngine.setTheme(audioTheme);
    localStorage.setItem('echo_audio_theme', audioTheme);
  }, [audioTheme]);

  useEffect(() => {
    localStorage.setItem('echo_reduce_motion', String(reduceMotion));
    if (reduceMotion) document.documentElement.setAttribute('data-reduce-motion', 'true');
    else document.documentElement.removeAttribute('data-reduce-motion');
  }, [reduceMotion]);

  const playCheck = (key: string, step: CalibrationStep) => {
    audioEngine.initialize();
    audioEngine.playPing(step.from, step.to, CALIBRATION_MAX_DISTANCE);
    setHeard(prev => (prev.includes(key) ? prev : [...prev, key]));
  };

  const playAll = () => {
    CHECKS.forEach(({ key, step }, i) => setTimeout(() => {
      playCheck(key, step);
      toast(key);
    }, i * 1400));
  };

  const submitCode = () => {
    const code = codeInput.trim();
    if (!code) return;
    if (activateCheat(code)) {
      toast.success(`Code accepted: ${code.toUpperCase()}`, {
        description: code.toUpperCase() === KONAMI ? 'The code book is open.' : undefined,
      });
      setCodeInput('');
      setActiveCheats(getActiveCheats());
    } else {
      toast.error('Code not recognized', { description: 'Check the spelling and try again.' });
    }
  };

  const reset = () => {
    if (!resetArmed) { setResetArmed(true); return; }
    resetAllProgress();
    invalidateChapterStatsCache();
    invalidateCustomStatsCache();
    setResetArmed(false);
    toast.success('Logs wiped', { description: 'Campaign progress and the logbook are cleared.' });
  };

  const themeIndex = Math.max(0, AUDIO_THEMES.findIndex(t => t.id === audioTheme));

  return (
    <ConsolePage title="SHIP SYSTEMS" onBack={() => navigate(returnTo ?? '/')} backLabel={returnTo ? 'BACK' : 'SURFACE'}>
      <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] gap-6">
        <ConsoleModule label="AUDIO" className="px-5 sm:px-7 py-6 gap-5">
          <div className="flex flex-wrap items-center gap-x-8 gap-y-6">
            <Knob label="Volume" value={volume} onChange={setVolume} valueText={String(Math.round(volume / 10))} size={120} />
            <Knob
              label="Theme"
              value={themeIndex}
              min={0}
              max={AUDIO_THEMES.length - 1}
              onChange={(i) => setAudioTheme(AUDIO_THEMES[i].id)}
              valueText={AUDIO_THEMES[themeIndex]?.name.toUpperCase()}
              size={96}
              className="[&_.sonar-dymo]:hidden"
            />
            <div role="radiogroup" aria-label="Sound theme" className="flex flex-col gap-3">
              {AUDIO_THEMES.map(t => (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={audioTheme === t.id}
                  onClick={() => { setAudioTheme(t.id); audioEngine.initialize(); audioEngine.playPreview(t.id); }}
                  className="flex items-center gap-3 bg-transparent border-0 p-0 cursor-pointer text-left"
                >
                  <StatusLamp color={audioTheme === t.id ? 'green' : 'off'} size={13} />
                  <span className="flex flex-col">
                    <span className={cn('font-label text-sm tracking-[0.12em]', audioTheme === t.id ? 'text-sonar-text' : 'text-sonar-dim')}>{t.name.toUpperCase()}</span>
                    <span className="font-typewriter text-xs text-sonar-dim">{t.description}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-5 px-1">
            <RubberKey className="h-12 text-base" onClick={() => { audioEngine.initialize(); audioEngine.playPreview(); }}>TEST PING</RubberKey>
            <span className="font-typewriter text-sm text-sonar-dim">Every theme uses the same 3D positioning.</span>
          </div>
        </ConsoleModule>

        <ConsoleModule label="HEADPHONE CHECK" className="px-5 sm:px-7 py-6 gap-5">
          <p className="m-0 font-typewriter text-sm text-sonar-dim">Each key plays one echo from that direction. If LEFT sounds right, swap your earcups. Hearing nothing on an iPhone? Check the silent switch.</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 px-1">
            {CHECKS.map(({ key, step }) => (
              <RubberKey key={key} className="h-12 text-sm sm:text-base px-2 gap-2" onClick={() => playCheck(key, step)}>
                <StatusLamp color={heard.includes(key) ? 'green' : 'off'} size={9} />{key}
              </RubberKey>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-5 px-1">
            <RubberKey className="h-12 text-base" onClick={playAll}>PLAY ALL</RubberKey>
            <span className="font-typewriter text-sm text-sonar-dim">{heard.length}/{CHECKS.length} heard</span>
          </div>
        </ConsoleModule>

        <ConsoleModule label="DISPLAY" className="px-5 sm:px-7 py-6">
          <div className="flex flex-wrap items-center gap-8">
            <ThrowSwitch
              label="Motion"
              value={reduceMotion ? 'still' : 'motion'}
              up={{ value: 'motion', label: 'MOTION' }}
              down={{ value: 'still', label: 'STILL' }}
              onChange={(v) => setReduceMotion(v === 'still')}
            />
            <div className="flex flex-col gap-2 font-typewriter text-sm text-sonar-dim max-w-sm">
              <span>STILL turns off the scan band, ping ripples, sonar rings and confetti.</span>
              <span>Your system's reduce-motion setting is always respected.</span>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-3" aria-label="Keyboard shortcuts">
            {SHORTCUTS.map(([k, what]) => (
              <span key={k} className="flex items-center gap-2"><kbd className="sonar-dymo !rotate-0">{k}</kbd><span className="font-label text-xs tracking-[0.12em] text-sonar-dim">{what}</span></span>
            ))}
          </div>
        </ConsoleModule>

        <ConsoleModule label="CODES · LOGS" className="px-5 sm:px-7 py-6 gap-5">
          <form className="flex gap-3" onSubmit={(e) => { e.preventDefault(); submitCode(); }}>
            <label className="sr-only" htmlFor="code-entry">Cheat code</label>
            <input
              id="code-entry"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              placeholder="ENTER CODE"
              autoComplete="off"
              spellCheck={false}
              className="flex-1 min-w-0 h-12 rounded bg-[#070707] px-4 font-label text-base tracking-[0.18em] uppercase sonar-phosphor-text placeholder:text-sonar-phosphor/40 border-0 outline-none focus-visible:ring-2 focus-visible:ring-sonar-amber"
              style={{ boxShadow: 'inset 0 2px 6px rgba(0,0,0,1)' }}
            />
            <RubberKey type="submit" className="h-12 text-base" disabled={!codeInput.trim()}>ENTER</RubberKey>
          </form>
          {activeCheats.length > 0 && (
            <div className="flex flex-wrap gap-3">
              {activeCheats.map(c => (
                <button key={c.code} type="button" onClick={() => { deactivateCheat(c.code); setActiveCheats(getActiveCheats()); }} className="sonar-dymo !rotate-0 border-0 cursor-pointer" aria-label={`Turn off ${c.name}`}>
                  {c.special ? 'CODE BOOK' : c.code} ✕
                </button>
              ))}
              {isCheatActive(KONAMI) && <RubberKey className="h-10 text-sm" onClick={() => setShowCodeBook(true)}>OPEN CODE BOOK</RubberKey>}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-5 pt-2">
            <button
              type="button"
              onClick={reset}
              onBlur={() => setResetArmed(false)}
              aria-label={resetArmed ? 'Confirm: wipe all progress and the logbook' : 'Reset progress (click twice)'}
              className="relative w-[150px] h-[72px] rounded-md border-0 p-0 cursor-pointer flex-none"
              style={{ background: 'repeating-linear-gradient(45deg, #C8A21E 0 12px, #151515 12px 24px)' }}
            >
              <span
                className="absolute inset-x-3 top-2.5 bottom-2.5 rounded flex items-center justify-center font-stencil font-bold text-[15px] tracking-[0.14em] text-[#FFF1EC] transition-transform duration-150"
                style={{
                  background: resetArmed ? 'radial-gradient(ellipse at 50% 45%, #FF6A50, #A82A1C 60%, #4A1208)' : 'linear-gradient(180deg, rgba(255,80,60,0.55), rgba(140,20,10,0.75))',
                  border: '2px solid rgba(255,200,190,0.4)',
                  transform: resetArmed ? 'none' : 'perspective(200px) rotateX(18deg)',
                  boxShadow: resetArmed ? '0 0 16px rgba(255,90,60,0.7)' : 'none',
                }}
              >
                {resetArmed ? 'CONFIRM' : 'RESET'}
              </span>
            </button>
            <span className="font-typewriter text-sm text-sonar-dim max-w-xs">
              {resetArmed ? 'Guard is up. Press again to wipe campaign progress and the logbook. Settings stay.' : 'Wipes campaign progress and the logbook. Press once to lift the guard.'}
            </span>
          </div>
        </ConsoleModule>
      </div>
      <div className="flex justify-end"><DymoLabel>SETTINGS SAVE AS YOU CHANGE THEM</DymoLabel></div>

      <CheatReferenceDialog open={showCodeBook} onOpenChange={setShowCodeBook} />
    </ConsolePage>
  );
}
