import { useEffect, useMemo } from 'react';
import confetti from 'canvas-confetti';
import { formatRank, generateStrategicTips, getPointsToNextRank, getNextRankInfo, getRankFlavor, type ScoreResult } from '@/lib/game/scoring';
import { cn } from '@/lib/utils';
import type { GuessResult } from '@/lib/game/distance';

export interface ContactReportProps {
  score: ScoreResult;
  guess: GuessResult;
  pingsUsed: number;
  totalPings: number;
  timeElapsed: number;
  missionNumber: number;
  missionName: string;
  levelInChapter: number;
  difficulty: 'normal' | 'challenge';
  isBossLevel: boolean;
  passed: boolean;
  /** Replace the mission/level lines (Custom games) */
  headerLines?: string[];
  /** Replace the CLEARED / NEED GRADE stamp text */
  statusText?: string;
  /** Score time (Challenge, or a Custom game with the timer on). Defaults to Challenge. */
  timed?: boolean;
}

const pad2 = (n: number) => String(n).padStart(2, '0');

function ReportLine({ label, value, points, muted }: { label: string; value: string; points: string; muted?: boolean }) {
  return (
    <div className={cn('grid grid-cols-[minmax(0,1fr)_auto_4.5rem] gap-3', muted && 'opacity-55')}>
      <span className="truncate">{label} <span aria-hidden="true">{'.'.repeat(12)}</span></span>
      <span className="text-right">{value}</span>
      <span className="text-right">{points}</span>
    </div>
  );
}

const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');

/**
 * The round result, typed on teletype paper with a rubber-stamped grade.
 */
export function ContactReport({
  score,
  guess,
  pingsUsed,
  totalPings,
  timeElapsed,
  missionNumber,
  missionName,
  levelInChapter,
  difficulty,
  isBossLevel,
  passed,
  headerLines,
  statusText,
  timed = difficulty === 'challenge',
}: ContactReportProps) {
  const c = score.components;
  const flavor = useMemo(() => getRankFlavor(score.rank), [score.rank]);
  const nextRank = getNextRankInfo(score.rank, difficulty);
  const pointsToNext = getPointsToNextRank(score.total, score.rank, difficulty);
  const tips = generateStrategicTips(score, guess, pingsUsed, totalPings, timeElapsed, timed);

  useEffect(() => {
    if (score.rank === 'SS') {
      confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
    }
  }, [score.rank]);

  const status = statusText ?? (passed
    ? (isBossLevel ? 'BOSS DEFEATED' : 'LEVEL CLEARED')
    : (isBossLevel ? 'NEED GRADE A' : 'NEED GRADE B'));

  return (
    <div className="flex flex-col" aria-live="polite">
      <span aria-hidden="true" className="h-6 rounded-md bg-[#050605]" style={{ boxShadow: 'inset 0 4px 8px rgba(0,0,0,1), 0 1px 0 rgba(255,255,255,0.08)' }} />
      <article
        aria-label="Contact report"
        className="sonar-paper relative -mt-2.5 mx-3 px-6 pt-7 pb-14 font-typewriter text-[15px] leading-7 animate-in slide-in-from-top-4 duration-500"
        style={{
          boxShadow: '0 12px 26px rgba(0,0,0,0.6)',
          clipPath: 'polygon(0 0, 100% 0, 100% 97%, 94% 100%, 88% 97.4%, 82% 100%, 76% 97.4%, 70% 100%, 64% 97.4%, 58% 100%, 52% 97.4%, 46% 100%, 40% 97.4%, 34% 100%, 28% 97.4%, 22% 100%, 16% 97.4%, 10% 100%, 4% 97.4%, 0 100%)',
        }}
      >
        <div style={{ filter: 'url(#sonar-ink)' }}>
          <div className="text-lg tracking-[0.12em]">CONTACT REPORT</div>
          {headerLines ? headerLines.map(l => <div key={l}>{l}</div>) : (
            <>
              <div>MSN {pad2(missionNumber)} · {missionName.toUpperCase()}</div>
              <div>LVL {pad2(levelInChapter)} OF 10{isBossLevel ? ' · BOSS' : ''}{difficulty === 'challenge' ? ' · CHALLENGE' : ''}</div>
            </>
          )}
          <div className="mt-4">
            <ReportLine label="ACCURACY" value={`${guess.accuracy}%`} points={signed(c.accuracy)} />
            <ReportLine label="ON CONTACT" value={guess.hit ? 'YES' : `${guess.missDistance}PX OFF`} points={signed(c.hitBonus)} muted={!guess.hit} />
            {guess.hit && <ReportLine label="BULLSEYE" value={guess.bullseye ? 'YES' : '—'} points={signed(c.bullseyeBonus)} muted={!guess.bullseye} />}
            <ReportLine label="SPARE PINGS" value={Number.isFinite(totalPings) ? `${Math.max(0, totalPings - pingsUsed)} OF ${totalPings}` : 'UNLIMITED'} points={signed(c.sparePingBonus)} muted={c.sparePingBonus === 0} />
            <ReportLine label="TIME" value={`${timeElapsed.toFixed(1)}s`} points={timed ? signed(c.timeScore) : 'n/a'} muted={!timed} />
            {c.replayBonus > 0 && <ReportLine label="REPLAYS SPARED" value="" points={signed(c.replayBonus)} />}
            {c.hintPenalty < 0 && <ReportLine label="HINT USED" value="" points={signed(c.hintPenalty)} />}
          </div>
          <div className="mt-3 text-xl tracking-[0.04em] grid grid-cols-[minmax(0,1fr)_auto]">
            <span>TOTAL</span><span>{score.total}</span>
          </div>
          <div className="mt-3">
            {nextRank ? `${pointsToNext} PTS SHORT OF GRADE ${formatRank(nextRank.rank)}.` : 'TOP GRADE.'}
          </div>
          <div className="-rotate-2 font-marker text-lg text-[#2C3D8A]/85" style={{ filter: 'none' }}>{flavor.toLowerCase()}</div>
          {tips.length > 0 && (
            <div className="mt-3 pt-2 border-t border-dashed border-sonar-ink/30 text-[13px] leading-6">
              {tips.map((tip, i) => <div key={i}>— {tip}</div>)}
            </div>
          )}
        </div>

        <div
          aria-label={`Grade ${formatRank(score.rank)}`}
          className="absolute right-4 top-4 -rotate-12 border-[5px] border-sonar-stamp rounded-[10px] px-3 font-stencil font-bold text-[56px] leading-none text-sonar-stamp mix-blend-multiply"
          style={{ filter: 'url(#sonar-stamp)' }}
        >
          {formatRank(score.rank)}
        </div>
        <div
          className={cn(
            'absolute left-6 bottom-4 rotate-3 border-[3px] px-3 font-stencil font-bold text-xl tracking-[0.14em] mix-blend-multiply',
            passed ? 'border-sonar-stamp-blue text-sonar-stamp-blue' : 'border-sonar-stamp text-sonar-stamp'
          )}
          style={{ filter: 'url(#sonar-stamp)' }}
        >
          {status}
        </div>
      </article>
    </div>
  );
}
