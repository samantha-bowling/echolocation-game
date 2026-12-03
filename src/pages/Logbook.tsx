import { useMemo, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CHAPTERS } from '@/lib/game/chapters';
import { loadChapterStats, type DifficultyStats } from '@/lib/game/chapterStats';
import { loadCustomStats } from '@/lib/game/customStats';
import { formatRank } from '@/lib/game/scoring';
import { ConsolePage } from '@/components/sonar/ConsoleParts';
import { cn } from '@/lib/utils';

type Tab = 'normal' | 'challenge' | 'custom';
const TABS: { id: Tab; label: string }[] = [
  { id: 'normal', label: 'CAMPAIGN · NORMAL' },
  { id: 'challenge', label: 'CHALLENGE' },
  { id: 'custom', label: 'CUSTOM' },
];

const pad2 = (n: number) => String(n).padStart(2, '0');

function formatDuration(seconds: number): string {
  if (!seconds) return '0s';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.round(seconds % 60);
  return h ? `${h}h ${m}m` : m ? `${m}m ${pad2(s)}s` : `${s}s`;
}

function LogPage({ heading, children, side }: { heading: string; children: ReactNode; side: 'left' | 'right' }) {
  return (
    <section
      aria-label={heading}
      className={cn(
        'sonar-ruled font-typewriter text-sonar-ink px-5 py-7 sm:px-10 sm:py-10 text-[16px] sm:text-[17px] leading-8 min-w-0',
        side === 'left' ? 'lg:flex-1 lg:rounded-l-md lg:shadow-[inset_-18px_0_24px_-12px_rgba(0,0,0,0.35)]' : 'lg:flex-[1.25] lg:border-l-[14px] lg:border-solid lg:border-y-0 lg:border-r-0 lg:border-[#5A3D22] lg:rounded-r-md lg:shadow-[inset_18px_0_24px_-12px_rgba(0,0,0,0.35)]',
        'rounded-md lg:rounded-none',
      )}
    >
      <h2 className="m-0 text-[13px] font-normal tracking-[0.24em]" style={{ filter: 'url(#sonar-ink)' }}>{heading}</h2>
      <div className="mt-3" style={{ filter: 'url(#sonar-ink)' }}>{children}</div>
    </section>
  );
}

function Record({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="m-0 grid grid-cols-[minmax(0,11rem)_minmax(0,1fr)] gap-x-4">
      {rows.map(([k, v]) => (
        <div key={k} className="contents"><dt>{k}</dt><dd className="m-0">{v}</dd></div>
      ))}
    </dl>
  );
}

function CampaignLog({ difficulty }: { difficulty: 'normal' | 'challenge' }) {
  const stats = useMemo(loadChapterStats, []);
  // Chapters are keyed by their id (1-5)
  const rows = CHAPTERS.map(ch => ({ chapter: ch, s: stats[ch.id]?.[difficulty] as DifficultyStats | undefined }));
  const played = rows.filter(r => r.s && r.s.totalAttempts > 0);
  const levels = rows.reduce((n, r) => n + (r.s?.levelsCompleted || 0), 0);
  const missions = rows.filter(r => (r.s?.levelsCompleted || 0) >= 10).length;
  const cleared = rows.reduce((n, r) => n + (r.s?.successfulAttempts || 0), 0);
  const attempts = rows.reduce((n, r) => n + (r.s?.totalAttempts || 0), 0);
  const best = rows.reduce<{ score: number; rank: string; ch: number } | null>((b, r) =>
    r.s && r.s.bestScore > (b?.score ?? 0) ? { score: r.s.bestScore, rank: r.s.bestRank, ch: r.chapter.id } : b, null);
  const avg = cleared ? Math.round(rows.reduce((n, r) => n + (r.s?.avgScore || 0) * (r.s?.successfulAttempts || 0), 0) / cleared) : 0;

  return (
    <>
      <LogPage heading="SERVICE RECORD" side="left">
        {played.length === 0 ? (
          <p className="m-0">No dives logged on {difficulty === 'normal' ? 'Normal' : 'Challenge'} yet.</p>
        ) : (
          <Record rows={[
            ['MISSIONS', `${missions} of 5 complete`],
            ['LEVELS CLEARED', `${levels} of 50`],
            ['BEST ROUND', best ? `${best.score} (${formatRank(best.rank)}) · MSN ${pad2(best.ch)}` : '—'],
            ['AVERAGE', avg ? `${avg} per cleared round` : '—'],
            ['ROUNDS', `${cleared} cleared of ${attempts}`],
            ['PINGS SENT', String(rows.reduce((n, r) => n + (r.s?.totalPings || 0), 0))],
            ['TIME SUBMERGED', formatDuration(rows.reduce((n, r) => n + (r.s?.totalTime || 0), 0))],
            ['SS ROUNDS', String(rows.reduce((n, r) => n + (r.s?.perfectRounds || 0), 0))],
          ]} />
        )}
      </LogPage>
      <LogPage heading="BY MISSION" side="right">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="text-[12px] tracking-[0.14em]">
              <th className="font-normal pr-2">MSN</th><th className="font-normal">NAME</th>
              <th className="font-normal text-right pr-2">LVLS</th><th className="font-normal text-right pr-2 hidden sm:table-cell">BEST</th>
              <th className="font-normal text-right pr-2 hidden sm:table-cell">AVG</th><th className="font-normal text-center">GRADE</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ chapter, s }) => (
              <tr key={chapter.id}>
                <td className="pr-2 whitespace-nowrap">{pad2(chapter.id)}</td>
                <td className="truncate max-w-0 w-full">{chapter.name.toUpperCase()}</td>
                <td className="text-right pr-2 whitespace-nowrap">{s?.levelsCompleted || 0}/10</td>
                <td className="text-right pr-2 hidden sm:table-cell">{s?.bestScore || '—'}</td>
                <td className="text-right pr-2 hidden sm:table-cell">{s?.avgScore ? Math.round(s.avgScore) : '—'}</td>
                <td className="text-center text-sonar-stamp">{s && s.successfulAttempts > 0 ? formatRank(s.bestRank) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </LogPage>
    </>
  );
}

function CustomLog() {
  const stats = useMemo(loadCustomStats, []);
  const decided = stats.gamesWon + stats.gamesLost;
  return (
    <>
      <LogPage heading="CUSTOM DIVES" side="left">
        {stats.totalGames === 0 ? (
          <p className="m-0">No custom dives logged yet.</p>
        ) : (
          <Record rows={[
            ['GAMES', `${stats.totalGames} (${stats.totalRounds} rounds)`],
            ['BEST SCORE', String(stats.bestScore)],
            ['BEST ACCURACY', `${stats.bestProximity}%`],
            ['AVERAGE', `${Math.round(stats.averageScore)} · ${Math.round(stats.averageProximity)}% accuracy`],
            ['CHALLENGES WON', decided ? `${stats.gamesWon} of ${decided}` : '—'],
            ['PINGS SENT', String(stats.totalPingsUsed)],
            ['ON THE CONTACT', String(stats.perfectGames)],
            ['UNDER 10 SECONDS', String(stats.speedrunGames)],
          ]} />
        )}
      </LogPage>
      <LogPage heading="RECENT DIVES" side="right">
        {stats.recentGames.length === 0 ? (
          <p className="m-0">Nothing yet.</p>
        ) : (
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="text-[12px] tracking-[0.14em]">
                <th className="font-normal">DATE</th><th className="font-normal text-right pr-3">SCORE</th>
                <th className="font-normal text-right pr-3">ACC</th><th className="font-normal text-right pr-3 hidden sm:table-cell">PINGS</th>
                <th className="font-normal text-center">RESULT</th>
              </tr>
            </thead>
            <tbody>
              {stats.recentGames.slice(0, 10).map((g, i) => (
                <tr key={i}>
                  <td className="whitespace-nowrap">{new Date(g.timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</td>
                  <td className="text-right pr-3">{g.score}</td>
                  <td className="text-right pr-3">{g.proximity}%</td>
                  <td className="text-right pr-3 hidden sm:table-cell">{g.pingsUsed}</td>
                  <td className={cn('text-center', g.passedCondition === false ? 'text-sonar-stamp' : g.passedCondition ? 'text-sonar-stamp-blue' : '')}>
                    {g.passedCondition === true ? 'WON' : g.passedCondition === false ? 'LOST' : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </LogPage>
    </>
  );
}

/** Classic and Custom stats in one place. */
export default function Logbook() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = (TABS.some(t => t.id === params.get('tab')) ? params.get('tab') : 'normal') as Tab;

  return (
    <ConsolePage
      title="LOGBOOK"
      onBack={() => navigate(-1)}
      backLabel="BACK"
      right={
        <div role="tablist" aria-label="Log" className="flex flex-wrap gap-1.5 font-label text-xs sm:text-sm tracking-[0.12em]">
          {TABS.map(t => (
            <button
              key={t.id}
              role="tab"
              type="button"
              aria-selected={tab === t.id}
              onClick={() => setParams({ tab: t.id }, { replace: true })}
              className={cn('px-3 py-2 rounded-sm border cursor-pointer', tab === t.id ? 'bg-sonar-text text-[#151615] border-sonar-text' : 'bg-transparent text-sonar-text border-[#5B605C]')}
            >
              {t.label}
            </button>
          ))}
        </div>
      }
    >
      <div role="tabpanel" className="flex flex-col lg:flex-row gap-5 lg:gap-0" style={{ filter: 'drop-shadow(0 16px 26px rgba(0,0,0,0.7))' }}>
        {tab === 'custom' ? <CustomLog /> : <CampaignLog key={tab} difficulty={tab} />}
      </div>
    </ConsolePage>
  );
}
