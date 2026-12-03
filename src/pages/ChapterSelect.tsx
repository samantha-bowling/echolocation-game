import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CHAPTERS } from '@/lib/game/chapters';
import {
  loadChapterStats, getDifficultyPreference, setDifficultyPreference, getLevelsCompleted, type ChapterStats,
} from '@/lib/game/chapterStats';
import { isCheatActive } from '@/lib/game/cheats';
import { ConsolePage, DymoLabel, NixieDisplay, RubberKey, ThrowSwitch } from '@/components/sonar/ConsoleParts';
import { MissionFolder, type MissionState } from '@/components/sonar/MissionFolder';

const PROGRESS_KEY = 'echo_classic_progress';

function loadCurrentChapter(): number {
  try {
    const saved = localStorage.getItem(PROGRESS_KEY);
    return saved ? JSON.parse(saved).chapter || 1 : 1;
  } catch {
    return 1;
  }
}

/** The mission chart: one folder per chapter. */
export default function ChapterSelect() {
  const navigate = useNavigate();
  const [chapterStats] = useState(loadChapterStats);
  const [currentChapter] = useState(loadCurrentChapter);
  const [difficulty, setDifficulty] = useState<'normal' | 'challenge'>(getDifficultyPreference);

  const changeDifficulty = (next: 'normal' | 'challenge') => {
    setDifficulty(next);
    setDifficultyPreference(next);
  };

  const startAt = (chapterId: number, levelInChapter: number) => {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify({ level: (chapterId - 1) * 10 + levelInChapter, chapter: chapterId }));
    navigate('/classic');
  };

  const isUnlocked = (chapterId: number): boolean => {
    if (chapterId === 1 || isCheatActive('UNLOCK_ALL')) return true;
    const stats = chapterStats[chapterId];
    const hasProgress = (stats?.normal.levelsCompleted || 0) > 0 || (stats?.challenge.levelsCompleted || 0) > 0;
    return !!chapterStats[chapterId - 1]?.completed || hasProgress || currentChapter >= chapterId;
  };

  const statList = Object.values(chapterStats) as ChapterStats[];
  const missionsDone = statList.filter(s => s?.completed).length;
  const levelsDone = statList.reduce((sum, s) => sum + getLevelsCompleted(s), 0);

  return (
    <ConsolePage
      title="MISSION CHART"
      onBack={() => navigate('/')}
      right={
        <>
          <div className="flex flex-col gap-1.5 items-start"><DymoLabel>MISSIONS</DymoLabel><NixieDisplay size="sm" value={`${missionsDone}/5`} label={`${missionsDone} of 5 missions complete`} /></div>
          <div className="flex flex-col gap-1.5 items-start"><DymoLabel>LEVELS</DymoLabel><NixieDisplay size="sm" value={String(levelsDone).padStart(2, '0')} label={`${levelsDone} of 50 levels cleared`} /></div>
          <ThrowSwitch label="Difficulty" value={difficulty} up={{ value: 'normal', label: 'NORMAL' }} down={{ value: 'challenge', label: 'CHALLENGE' }} onChange={changeDifficulty} />
        </>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-x-6 gap-y-8 xl:mt-6">
        {CHAPTERS.map(chapter => {
          const stats = chapterStats[chapter.id]?.[difficulty];
          const cleared = stats?.levelsCompleted || 0;
          const unlocked = isUnlocked(chapter.id);
          const state: MissionState = !unlocked ? 'locked' : cleared >= 10 ? 'cleared' : 'active';
          const nextLevel = Math.min(10, cleared + 1);
          return (
            <MissionFolder
              key={chapter.id}
              chapter={chapter}
              state={state}
              levelsCleared={cleared}
              bestRank={stats?.bestRank}
              avgScore={stats?.avgScore}
              nextLevel={nextLevel}
              onPlay={() => startAt(chapter.id, state === 'cleared' ? 1 : nextLevel)}
              onReplay={() => startAt(chapter.id, 1)}
            />
          );
        })}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-4 font-label text-xs sm:text-sm tracking-[0.12em] text-sonar-dim">
        <span>LAMPS = LEVELS CLEARED · STAMP = BEST GRADE · {difficulty.toUpperCase()}</span>
        <RubberKey className="h-12 text-base" onClick={() => navigate('/logbook')}>LOGBOOK</RubberKey>
      </div>
    </ConsolePage>
  );
}
