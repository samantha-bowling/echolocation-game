import { useState } from 'react';
import { Boon, getBoonsByArchetype, type BoonArchetype } from '@/lib/game/boons';
import { ConsoleSheet } from '@/components/sonar/ConsoleSheet';
import { BrassPlate, DymoLabel, LitButton, RubberKey, Stamp, TapeLabel } from '@/components/sonar/ConsoleParts';
import { cn } from '@/lib/utils';

interface BoonSelectionProps {
  precisionBoon: Boon;
  efficiencyBoon: Boon;
  adaptabilityBoon: Boon;
  onConfirm: (selectedBoonId: string) => void;
  onSkip: () => void;
  chapterName: string;
  showAllBoons?: boolean;
  unlockedBoons?: Boon[];
  context?: 'chapter-complete' | 'mid-game-swap' | 'chapter-start';
  currentActiveBoon?: string;
}

const ARCHETYPES: { id: BoonArchetype; label: string }[] = [
  { id: 'precision', label: 'PRECISION' },
  { id: 'efficiency', label: 'EFFICIENCY' },
  { id: 'adaptability', label: 'ADAPTABILITY' },
];

/** One requisition slip. Click to pick it. */
function Slip({ boon, archetype, chosen, inUse, onPick, rotate, compact }: {
  boon: Boon; archetype: string; chosen: boolean; inUse: boolean; onPick: () => void; rotate: number; compact?: boolean;
}) {
  return (
    <button
      type="button"
      aria-pressed={chosen}
      onClick={onPick}
      className={cn(
        'sonar-paper relative text-left font-typewriter text-sonar-ink border-0 cursor-pointer w-full',
        compact ? 'px-5 py-5 min-h-[150px]' : 'px-6 py-7 min-h-[260px] sm:min-h-[340px]',
        'transition-transform duration-150 hover:-translate-y-1 focus-visible:outline focus-visible:outline-4 focus-visible:outline-sonar-amber',
      )}
      style={{ transform: `rotate(${rotate}deg)`, boxShadow: '0 14px 26px rgba(0,0,0,0.6)' }}
    >
      {!compact && <span aria-hidden="true" className="sonar-tape absolute left-1/2 -top-3.5 w-28 h-7 -ml-14 -rotate-3" />}
      <span className="block" style={{ filter: 'url(#sonar-ink)' }}>
        <span className="block text-[11px] tracking-[0.22em]">REQUISITION · {archetype}</span>
        <span className={cn('block font-stencil font-bold leading-[1.05]', compact ? 'mt-2 text-xl' : 'mt-4 text-[28px] sm:text-[32px]')}>{boon.name.toUpperCase()}</span>
        <span className={cn('block', compact ? 'mt-2 text-sm leading-5' : 'mt-4 text-[16px] leading-6')}>{boon.description}</span>
      </span>
      {chosen && (
        <span aria-hidden="true" className={cn('absolute border-[3px] border-[#2C3D8A] rounded-[50%] opacity-80 -rotate-3', compact ? 'left-2 top-8 w-[85%] h-11' : 'left-2 top-[68px] w-[88%] h-[58px] sm:h-[64px]')} />
      )}
      <span className={cn('absolute left-6 right-6 flex items-end justify-between text-[11px] tracking-[0.14em]', compact ? 'bottom-3' : 'bottom-5')}>
        <span>{inUse ? 'IN USE' : 'FORM 7-B'}</span>
        <Stamp color="blue" className="text-xs" rotate={-4}>{chosen ? 'APPROVED' : 'PENDING'}</Stamp>
      </span>
    </button>
  );
}

/** The supply office: pick one piece of kit (a boon) for the mission. */
export function BoonSelection({
  precisionBoon, efficiencyBoon, adaptabilityBoon, onConfirm, onSkip, chapterName,
  showAllBoons = false, unlockedBoons = [], context = 'chapter-complete', currentActiveBoon,
}: BoonSelectionProps) {
  const [selected, setSelected] = useState<string | null>(null);
  const swapping = context === 'mid-game-swap';

  const offered: Record<BoonArchetype, Boon[]> = showAllBoons && unlockedBoons.length > 0
    ? Object.fromEntries(ARCHETYPES.map(a => [a.id, unlockedBoons.filter(b => getBoonsByArchetype(a.id).some(x => x.id === b.id))])) as Record<BoonArchetype, Boon[]>
    : { precision: [precisionBoon], efficiency: [efficiencyBoon], adaptability: [adaptabilityBoon] };
  const chosenBoon = selected ? Object.values(offered).flat().find(b => b.id === selected) : undefined;

  return (
    <ConsoleSheet open onOpenChange={() => {}} dismissable={false} title={swapping ? 'Swap your kit' : 'Choose your kit'} className="max-w-[1240px]">
      <div className="sonar-console rounded-xl px-4 py-6 sm:px-10 sm:py-8 flex flex-col gap-6 sm:gap-7" style={{ boxShadow: '0 24px 50px rgba(0,0,0,0.85)' }}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <BrassPlate className="text-base sm:text-2xl">SUPPLY OFFICE</BrassPlate>
          <TapeLabel className="text-base sm:text-xl">{swapping ? 'SWAP KIT' : 'BEFORE'} · {chapterName.toUpperCase()}</TapeLabel>
        </div>
        <p className="m-0 font-typewriter text-base sm:text-lg text-sonar-text">
          {swapping ? 'Trade your current kit for another. It lasts until you surface.' : 'Pick one piece of kit for this mission. It lasts until you surface.'}
        </p>

        {showAllBoons ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {ARCHETYPES.map(a => (
              <div key={a.id} className="flex flex-col gap-4">
                <DymoLabel className="self-start">{a.label}</DymoLabel>
                {offered[a.id].map((boon, i) => (
                  <Slip key={boon.id} compact boon={boon} archetype={a.label} rotate={i % 2 ? 0.8 : -0.8} chosen={selected === boon.id} inUse={currentActiveBoon === boon.id} onPick={() => setSelected(boon.id)} />
                ))}
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-10 px-1 sm:px-6 pt-3">
            {ARCHETYPES.map((a, i) => {
              const boon = offered[a.id][0];
              return boon ? (
                <Slip key={boon.id} boon={boon} archetype={a.label} rotate={[-2, 1.2, -1][i]} chosen={selected === boon.id} inUse={currentActiveBoon === boon.id} onPick={() => setSelected(boon.id)} />
              ) : null;
            })}
          </div>
        )}

        <div className="flex flex-wrap items-end justify-end gap-5 pt-2">
          <RubberKey className="h-14 text-base" onClick={onSkip}>{swapping ? 'KEEP CURRENT' : 'NO KIT'}</RubberKey>
          <LitButton color="green" width={260} height={70} className="text-2xl" disabled={!selected} onClick={() => selected && onConfirm(selected)}>
            <span>REQUISITION</span>
            <span className="text-[12px] tracking-[0.22em] mt-1">{chosenBoon ? chosenBoon.name.toUpperCase() : 'PICK A SLIP'}</span>
          </LitButton>
        </div>
      </div>
    </ConsoleSheet>
  );
}
