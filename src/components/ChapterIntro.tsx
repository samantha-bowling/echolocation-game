import { ChapterConfig, getLevelConfig } from '@/lib/game/chapters';
import { markChapterIntroSeen } from '@/lib/game/chapterStats';
import { ConsoleSheet } from '@/components/sonar/ConsoleSheet';
import { DymoLabel, LitButton, PaperSheet, Stamp } from '@/components/sonar/ConsoleParts';

interface ChapterIntroProps {
  chapter: ChapterConfig;
  onClose: () => void;
}

const pad2 = (n: number) => String(n).padStart(2, '0');

/** Patrol orders shown before a mission's first level: a briefing on a clipboard. */
export function ChapterIntro({ chapter, onClose }: ChapterIntroProps) {
  const handleClose = () => {
    markChapterIntroSeen(chapter.id);
    onClose();
  };

  const getMechanicDetails = () => {
    switch (chapter.specialMechanic) {
      case 'shrinking_target':
        return {
          title: 'Shrinking Target',
          description: 'The contact gets smaller with every ping. Each ping you spend makes it harder to land on.',
          icon: '🎯',
          gameplayImpact: `The contact starts at ${chapter.targetSize}px and shrinks by ${chapter.mechanicDetails?.shrinkAmount || 3}px with every ping, down to ${chapter.mechanicDetails?.minTargetSize || 40}px. Your guess is judged against its final size, and you no longer get replays.`,
          strategyTip: 'More pings make you more certain but leave a smaller contact to hit. If you already know where it is, stop pinging and place your guess.',
        };
      case 'moving_target':
        return {
          title: 'Moving Target',
          description: 'The contact drifts between pings. Your latest echo is the only one that is current.',
          icon: '🌊',
          gameplayImpact: `Before each new ping, the contact moves ${chapter.mechanicDetails?.moveDistance || 30}px in a random direction. Older echoes point to where it used to be; your last echo tells you where it is now, and it stays put once you stop pinging.`,
          strategyTip: 'Trust your most recent echo over the earlier ones. Ping close to where you last heard it so the drift stays small next to the distance you are listening across.',
        };
      case 'phantom_targets':
        return {
          title: 'Phantom Echoes',
          description: 'Hidden decoys answer your pings too. Listen for the one that rings true.',
          icon: '👻',
          gameplayImpact: `${chapter.mechanicDetails?.phantomCount || 2} hidden decoys share the water with the real target, and you can't see any of them. Every ping brings back an echo from each contact. Decoys give themselves away: early on they're dry (no echo tail), then their tail cuts off after one faint echo, then they sound flatter than the real echo, and the boss's decoys sound right but always land after it. Levels 7 to 9 keep an extra ping to sort them out.`,
          strategyTip: 'Use your first ping to pick out the real echo, then follow only that one. Does it ring out, or stop short? Is it the highest, or the first to land?',
        };
      case 'combined_challenge':
        return {
          title: 'Ultimate Challenge',
          description: 'All mechanics combined! Shrinking, moving, and phantom targets.',
          icon: '⚡',
          gameplayImpact: `The contact shrinks by ${chapter.mechanicDetails?.shrinkAmount || 3}px with every ping, drifts ${chapter.mechanicDetails?.moveDistance || 30}px before each new one, and ${chapter.mechanicDetails?.phantomCount || 2} hidden decoys answer every ping, flatter than the real echo or landing after it.`,
          strategyTip: 'Pick out the real echo first (not flat, not last), follow your newest echo, and stop pinging once you are sure: every extra ping shrinks the contact.',
        };
      default:
        return {
          title: 'Classic Mode',
          description: 'Learn the fundamentals of echolocation.',
          icon: '🔵',
          gameplayImpact: 'Each level hides one contact. Every ping tells you which way it is and roughly how far, measured from where you clicked. Replays are unlimited in this mission: click a numbered blip to hear that echo again.',
          strategyTip: 'Ping once from the middle, then from wherever you think it is. The closer you ping, the sharper the echo.',
        };
    }
  };

  const mechanic = getMechanicDetails();
  const first = getLevelConfig(chapter.id, (chapter.id - 1) * 10 + 1);
  const boss = getLevelConfig(chapter.id, chapter.id * 10);
  const description = chapter.specialMechanic ? mechanic.description : 'Ping the dark, listen for the echo, and mark the contact.';

  return (
    <ConsoleSheet open onOpenChange={(o) => { if (!o) handleClose(); }} title={`Mission ${chapter.id}: ${chapter.name}`} className="max-w-[1180px]">
      <div className="flex flex-col lg:flex-row gap-8 lg:gap-12 items-stretch lg:items-start">
        <div className="sonar-clipboard relative rounded-[14px] px-3 pt-12 pb-3 sm:px-6 sm:pt-14 sm:pb-6 lg:w-[640px] flex-none">
          <span aria-hidden="true" className="sonar-clip absolute left-1/2 -top-3 w-44 h-14 -ml-22 rounded-[10px_10px_20px_20px]" style={{ marginLeft: -88 }} />
          <PaperSheet className="px-6 py-8 sm:px-9 sm:py-9 text-[16px] leading-[26px]" aria-label="Patrol orders">
            <Stamp className="absolute right-5 top-6 sm:right-8 sm:top-8 text-base sm:text-lg" rotate={9}>EYES ONLY</Stamp>
            <div style={{ filter: 'url(#sonar-ink)' }}>
              <div className="text-[13px] tracking-[0.2em] pr-28">PATROL ORDERS · MSN {pad2(chapter.id)}</div>
              <h2 className="mt-2 mb-0 font-stencil font-bold text-[32px] sm:text-[42px] leading-[1.05] tracking-[0.03em]">{chapter.name.toUpperCase()}</h2>
              <p className="mt-5 mb-0">{description}</p>
              {mechanic.gameplayImpact && <p className="mt-4 mb-0">{mechanic.gameplayImpact}</p>}
            </div>
            {mechanic.strategyTip && (
              <p className="mt-5 mb-0 font-marker text-lg leading-7 text-[#2C3D8A]/90 -rotate-1">{mechanic.strategyTip}</p>
            )}
          </PaperSheet>
        </div>

        <div className="flex-1 flex flex-col gap-7 lg:pt-6">
          <PaperSheet rotate={1.4} className="px-6 py-7 sm:px-8 text-[16px] leading-8" aria-label="Mission numbers">
            <span aria-hidden="true" className="sonar-tape absolute left-1/2 -top-4 w-32 h-8 -ml-16 -rotate-3" />
            <div style={{ filter: 'url(#sonar-ink)' }}>
              <div className="text-[13px] tracking-[0.2em]">BY THE NUMBERS</div>
              <dl className="mt-3 mb-0 grid grid-cols-[minmax(0,1fr)_auto] gap-x-6">
                <dt>LEVELS</dt><dd className="m-0 text-right">10, then a boss</dd>
                <dt>PINGS</dt><dd className="m-0 text-right">{first.pings} at first · {boss.pings} on the boss</dd>
                <dt>CONTACT</dt><dd className="m-0 text-right">{first.targetSize}px → {boss.targetSize}px</dd>
                <dt>REPLAYS</dt><dd className="m-0 text-right">{chapter.replaysAvailable === -1 ? 'unlimited' : 'none'}</dd>
                <dt>TO CLEAR</dt><dd className="m-0 text-right">B · boss needs a hit</dd>
              </dl>
            </div>
            <div className="mt-5 flex items-center gap-5">
              <span aria-hidden="true" className="rounded-full border-2 border-dashed border-sonar-ink/60 flex-none" style={{ width: first.targetSize * 0.6, height: first.targetSize * 0.6 }} />
              <span className="font-typewriter text-sm">first contact, to scale (60%)</span>
            </div>
          </PaperSheet>
          <div className="sonar-console rounded-xl p-4 lg:p-0 lg:bg-none lg:bg-transparent flex flex-wrap items-center gap-5">
            <LitButton color="green" width={300} height={84} className="text-[28px]" onClick={handleClose} autoFocus>
              <span>BEGIN</span>
              <span className="text-[13px] tracking-[0.22em] mt-1">MSN {pad2(chapter.id)} · LVL 01</span>
            </LitButton>
            <DymoLabel>HEADPHONES ON</DymoLabel>
          </div>
        </div>
      </div>
    </ConsoleSheet>
  );
}
