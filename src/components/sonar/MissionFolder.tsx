import type { ChapterConfig } from '@/lib/game/chapters';
import { formatRank } from '@/lib/game/scoring';
import { cn } from '@/lib/utils';
import { LampRow, LitButton, Stamp } from './ConsoleParts';

export type MissionState = 'cleared' | 'active' | 'locked';

const pad2 = (n: number) => String(n).padStart(2, '0');

/** One-line summary of each chapter's mechanic, as typed on the folder. */
const MISSION_BRIEF: Record<number, string> = {
  1: 'the basics',
  2: 'contact shrinks with every ping',
  3: 'contact drifts between pings',
  4: 'hidden decoys answer your pings',
  5: 'everything at once',
};

interface MissionFolderProps {
  chapter: ChapterConfig;
  state: MissionState;
  levelsCleared: number;
  bestRank?: string;
  avgScore?: number;
  /** Level (1-10) a resume would start at */
  nextLevel: number;
  onPlay: () => void;
  onReplay?: () => void;
}

/** A manila mission folder on the chart: levels as lamps, best grade stamped on. */
export function MissionFolder({ chapter, state, levelsCleared, bestRank, avgScore, nextLevel, onPlay, onReplay }: MissionFolderProps) {
  const locked = state === 'locked';
  const name = chapter.name.toUpperCase();
  const brief = MISSION_BRIEF[chapter.id] ?? chapter.description;
  const graded = !!bestRank && bestRank !== 'D' && levelsCleared > 0;

  return (
    <article
      aria-label={`Mission ${chapter.id}: ${chapter.name}. ${locked ? 'Locked' : `${levelsCleared} of 10 levels cleared`}`}
      className={cn('relative pt-[26px] xl:h-full', state === 'active' && 'xl:-translate-y-3.5')}
      style={{ filter: 'drop-shadow(0 12px 18px rgba(0,0,0,0.55))' }}
    >
      <span aria-hidden="true" className="sonar-folder-tab absolute left-[18px] top-0 w-24 h-[30px] rounded-t-lg flex items-center justify-center font-label text-sm tracking-[0.14em]">
        MSN {pad2(chapter.id)}
      </span>
      <div className="sonar-folder relative rounded-[4px_10px_10px_10px] p-2 sm:p-2.5 xl:h-full xl:min-h-[440px]">
        {locked ? (
          <div className="relative px-4 py-4 sm:px-5 sm:py-6 min-h-[96px] xl:h-full">
            <h2 className="m-0 font-stencil font-bold text-xl sm:text-2xl tracking-[0.06em] leading-tight">{name}</h2>
            <p className="mt-2 mb-0 font-typewriter text-[15px] opacity-80">sealed until you clear MSN {pad2(chapter.id - 1)}</p>
            <Stamp className="mt-3 text-sm xl:mt-28 xl:text-xl" rotate={-6}>RESTRICTED</Stamp>
          </div>
        ) : (
          <div className="sonar-paper relative px-4 py-4 sm:px-5 sm:py-5 flex flex-col gap-3 xl:h-full" style={{ boxShadow: '0 2px 4px rgba(0,0,0,0.4)' }}>
            <div style={{ filter: 'url(#sonar-ink)' }} className="flex flex-col gap-1.5 pr-14 xl:pr-0">
              <h2 className="m-0 font-stencil font-bold text-xl sm:text-2xl tracking-[0.06em] leading-tight text-sonar-ink">{name}</h2>
              <p className="m-0 font-typewriter text-sm text-sonar-ink">{brief}</p>
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="font-typewriter text-xs tracking-[0.18em] text-sonar-ink">LEVELS {levelsCleared}/10</span>
              <LampRow lit={levelsCleared} total={10} size={10} label={`${levelsCleared} of 10 levels cleared`} />
            </div>

            {/* Grade and status: big in the middle of the folder on desktop, tucked top-right on phones */}
            <div className="absolute right-3 top-3 flex flex-col items-end gap-2 xl:static xl:flex-1 xl:items-center xl:justify-center xl:gap-5">
              {graded && (
                <Stamp className="text-2xl px-2 xl:text-6xl xl:px-5 xl:border-[5px]" rotate={-10} aria-label={`Best grade ${bestRank}`}>{formatRank(bestRank!)}</Stamp>
              )}
              <Stamp color={state === 'cleared' ? 'blue' : 'amber'} className="hidden xl:inline-block text-base" rotate={4}>
                {state === 'cleared' ? 'CLEARED' : levelsCleared > 0 ? 'ON PATROL' : 'READY'}
              </Stamp>
            </div>

            {state === 'active' ? (
              <div className="flex flex-wrap items-center gap-4 mt-1">
                <LitButton color="amber" width={176} height={52} className="text-lg" onClick={onPlay}>
                  <span>{levelsCleared > 0 ? 'RESUME' : 'START'}</span>
                  <span className="text-[11px] tracking-[0.22em]">LVL {pad2(nextLevel)}</span>
                </LitButton>
                {levelsCleared > 0 && onReplay && (
                  <button type="button" onClick={onReplay} className="bg-transparent border-0 p-0 font-typewriter text-sm text-sonar-ink underline cursor-pointer">restart mission</button>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 font-typewriter text-[15px] text-sonar-ink">
                {avgScore ? <span>avg score {Math.round(avgScore)}</span> : <span />}
                <button type="button" onClick={onReplay ?? onPlay} className="bg-transparent border-0 p-0 font-typewriter text-[15px] text-sonar-ink underline cursor-pointer">replay mission</button>
              </div>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
