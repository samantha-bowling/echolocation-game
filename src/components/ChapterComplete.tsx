import { useNavigate } from 'react-router-dom';
import { ChapterConfig, CHAPTERS } from '@/lib/game/chapters';
import { ChapterStats, getDifficultyPreference } from '@/lib/game/chapterStats';
import { formatRank } from '@/lib/game/scoring';
import { ConsoleSheet } from '@/components/sonar/ConsoleSheet';
import { ConsoleModule, LitButton, PaperSheet, RubberKey, Stamp, StatusLamp } from '@/components/sonar/ConsoleParts';

interface ChapterCompleteProps {
  chapter: ChapterConfig;
  stats: ChapterStats;
  onContinue: () => void;
  onMainMenu: () => void;
}

const pad2 = (n: number) => String(n).padStart(2, '0');

/** What the next mission adds, for the UNLOCKED panel. */
const NEXT_BRIEF: Record<number, string> = {
  2: 'The contact shrinks with every ping, and replays are gone.',
  3: 'The contact drifts between pings. Your newest echo is the only current one.',
  4: 'Hidden decoys answer your pings. Learn how a fake sounds.',
  5: 'Shrinking, drifting and decoys, all at once.',
};

/** Letter of commendation for clearing all ten levels of a mission. */
export function ChapterComplete({ chapter, stats, onContinue, onMainMenu }: ChapterCompleteProps) {
  const navigate = useNavigate();
  const difficulty = getDifficultyPreference();
  const s = stats?.[difficulty];
  const nextChapter = CHAPTERS.find(c => c.id === chapter.id + 1);
  const levels = Array.from({ length: 10 }, (_, i) => ({ level: i + 1, best: s?.levelBest?.[i + 1] }));
  const total = levels.reduce((n, l) => n + (l.best?.score ?? 0), 0);

  return (
    <ConsoleSheet open onOpenChange={() => {}} dismissable={false} title={`Mission ${chapter.id} complete`} className="max-w-[1240px]">
      <div className="flex flex-col lg:flex-row gap-8 lg:gap-12 items-stretch lg:items-start">
        <PaperSheet rotate={-1} className="lg:w-[600px] flex-none px-6 py-9 sm:px-12 sm:py-11 text-[16px] sm:text-[17px] leading-7" aria-label="Letter of commendation">
          <div aria-hidden="true" className="absolute inset-3 sm:inset-4 border-2 border-[rgba(38,33,24,0.5)] pointer-events-none" style={{ outline: '1px solid rgba(38,33,24,0.3)', outlineOffset: -8 }} />
          <div className="relative" style={{ filter: 'url(#sonar-ink)' }}>
            <div className="text-center text-[12px] sm:text-[13px] tracking-[0.3em]">LETTER OF COMMENDATION</div>
            <h2 className="mt-3 mb-0 text-center font-stencil font-bold text-3xl sm:text-[42px] leading-[1.05]">MISSION {pad2(chapter.id)}<br />{chapter.name.toUpperCase()}</h2>
            <p className="mt-4 mb-0 text-center">All ten contacts located{difficulty === 'challenge' ? ' against the clock' : ''}.</p>
            <table className="mx-auto mt-5 w-full max-w-[380px] border-collapse">
              <tbody>
                {levels.map(({ level, best }) => (
                  <tr key={level}>
                    <td>LVL {pad2(level)}{level === 10 ? ' · BOSS' : ''}</td>
                    <td className="text-right">{best ? best.score : '—'}</td>
                    <td className="text-right w-12 text-sonar-stamp">{best ? formatRank(best.rank) : ''}</td>
                  </tr>
                ))}
                <tr>
                  <td className="border-t border-sonar-ink pt-1.5">TOTAL</td>
                  <td className="border-t border-sonar-ink pt-1.5 text-right">{total.toLocaleString()}</td>
                  <td className="border-t border-sonar-ink" />
                </tr>
              </tbody>
            </table>
          </div>
          <div className="relative mt-6 flex items-end justify-between gap-4">
            <span className="font-marker text-2xl sm:text-3xl text-[#2C3D8A]/85 -rotate-3" aria-hidden="true">— the captain</span>
            <Stamp className="text-lg sm:text-2xl px-4 py-1 border-4 text-center" rotate={-12}>MISSION<br />ACCOMPLISHED</Stamp>
          </div>
        </PaperSheet>

        <div className="sonar-console rounded-xl lg:bg-none lg:bg-transparent flex-1 flex flex-col gap-6 p-4 lg:p-0 lg:pt-8">
          <ConsoleModule label={nextChapter ? 'UNLOCKED' : 'CAMPAIGN'} className="px-5 py-5 gap-4">
            {nextChapter ? (
              <>
                <div className="flex items-center gap-3"><StatusLamp color="green" /><span className="font-stencil text-lg sm:text-xl tracking-[0.08em]">MSN {pad2(nextChapter.id)} · {nextChapter.name.toUpperCase()}</span></div>
                <p className="m-0 font-typewriter text-[15px] text-sonar-dim">{NEXT_BRIEF[nextChapter.id]}</p>
                {chapter.id === 1 && (
                  <div className="flex items-center gap-3"><StatusLamp color="amber" /><span className="font-stencil text-base sm:text-lg tracking-[0.08em]">SUPPLY OFFICE OPEN · CHALLENGE KIT</span></div>
                )}
              </>
            ) : (
              <div className="flex items-center gap-3"><StatusLamp color="green" /><span className="font-stencil text-lg sm:text-xl tracking-[0.08em]">ALL FIVE MISSIONS COMPLETE</span></div>
            )}
          </ConsoleModule>
          <div className="flex flex-col sm:flex-row sm:items-end gap-5">
            {nextChapter ? (
              <LitButton color="green" width={300} height={96} className="text-[28px]" onClick={onContinue} autoFocus>
                <span>NEXT MISSION</span>
                <span className="text-[13px] tracking-[0.22em] mt-1">MSN {pad2(nextChapter.id)}</span>
              </LitButton>
            ) : (
              <LitButton color="green" width={300} height={96} className="text-[28px]" onClick={() => navigate('/logbook')} autoFocus>LOGBOOK</LitButton>
            )}
            <div className="grid grid-cols-2 sm:flex sm:flex-col gap-4 px-1 pb-1">
              {nextChapter && <RubberKey className="h-14 sm:w-44" onClick={() => navigate('/logbook')}>LOGBOOK</RubberKey>}
              <RubberKey className="h-14 sm:w-44" onClick={onMainMenu}>SURFACE</RubberKey>
            </div>
          </div>
        </div>
      </div>
    </ConsoleSheet>
  );
}
