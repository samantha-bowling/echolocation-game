import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ConsoleSheet } from '@/components/sonar/ConsoleSheet';
import { LitButton, PaperSheet, RubberKey, Stamp, StatusLamp } from '@/components/sonar/ConsoleParts';

interface WelcomeModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onComplete: () => void;
}

const SHEETS = 3;

/** First-visit orientation: three typed sheets on a clipboard. */
export function WelcomeModal({ open, onOpenChange, onComplete }: WelcomeModalProps) {
  const [sheet, setSheet] = useState(0);
  const navigate = useNavigate();

  const finish = (to?: string) => {
    onComplete();
    onOpenChange(false);
    if (to) navigate(to);
  };

  return (
    <ConsoleSheet
      open={open}
      onOpenChange={(next) => { if (!next) finish(); else onOpenChange(next); }}
      title="Welcome to echo)))location"
      description={`Orientation sheet ${sheet + 1} of ${SHEETS}`}
      className="max-w-[660px]"
    >
      <div className="sonar-clipboard relative rounded-[14px] px-3 pt-12 pb-3 sm:px-7 sm:pt-14 sm:pb-7">
        <span aria-hidden="true" className="sonar-clip absolute left-1/2 -top-3 w-40 sm:w-48 h-14 -ml-20 sm:-ml-24 rounded-[10px_10px_20px_20px]" />
        <PaperSheet className="px-6 py-8 sm:px-10 sm:py-10 text-[17px] leading-7 min-h-[560px] flex flex-col" aria-label="Orientation">
          <Stamp className="absolute right-5 top-5 sm:right-8 sm:top-8 text-base sm:text-lg" rotate={8}>NEW CREW</Stamp>
          <div className="text-[13px] tracking-[0.2em] pr-28 sm:pr-0" style={{ filter: 'url(#sonar-ink)' }}>ORIENTATION · SHEET {sheet + 1} OF {SHEETS}</div>

          {sheet === 0 && (
            <div style={{ filter: 'url(#sonar-ink)' }}>
              <h2 className="mt-2 mb-0 font-stencil font-bold text-[34px] sm:text-[44px] leading-[1.05] pr-16">A GAME ABOUT FINDING WHAT YOU CAN'T SEE</h2>
              <p className="mt-6 mb-0">The scope is dark. Somewhere on it is a contact you won't see until you've found it.</p>
              <ol className="mt-5 mb-0 pl-0 list-none grid grid-cols-[32px_minmax(0,1fr)] gap-y-2.5">
                <li className="contents"><span>1.</span><span>Click the scope to send a ping from that spot.</span></li>
                <li className="contents"><span>2.</span><span>The echo comes back from the contact's direction. Closer means sooner and louder.</span></li>
                <li className="contents"><span>3.</span><span>Ping again from your best guess, then mark the contact.</span></li>
              </ol>
            </div>
          )}

          {sheet === 1 && (
            <div style={{ filter: 'url(#sonar-ink)' }}>
              <h2 className="mt-2 mb-0 font-stencil font-bold text-[34px] sm:text-[44px] leading-[1.05] pr-16">HEADPHONES ON</h2>
              <p className="mt-6 mb-0">Every echo is placed in 3D around you: left or right, above or below, near or far. Speakers flatten most of that.</p>
              <p className="mt-4 mb-0">Plug in, find somewhere quiet, and set the volume so a far echo is still easy to hear.</p>
              <p className="mt-4 mb-0">If left and right ever sound swapped, the headphone check in Settings will tell you.</p>
            </div>
          )}

          {sheet === 2 && (
            <div>
              <div style={{ filter: 'url(#sonar-ink)' }}>
                <h2 className="mt-2 mb-0 font-stencil font-bold text-[34px] sm:text-[44px] leading-[1.05] pr-16">WHERE TO START</h2>
                <p className="mt-6 mb-0">Training walks you through one dive with every control explained. It takes about two minutes.</p>
              </div>
              <div className="mt-6 flex flex-col items-start gap-5">
                <LitButton color="green" width={280} height={70} className="text-2xl" onClick={() => finish('/tutorial')}>
                  <span>TRAINING</span>
                  <span className="text-[12px] tracking-[0.22em] mt-1">RECOMMENDED</span>
                </LitButton>
                <div className="flex flex-wrap gap-5 px-1">
                  <RubberKey onClick={() => finish()}>CAMPAIGN</RubberKey>
                  <RubberKey onClick={() => finish('/custom')}>CUSTOM</RubberKey>
                </div>
              </div>
            </div>
          )}

          <span className="font-marker text-xl text-[#2C3D8A]/85 -rotate-3 mt-auto pt-6 self-start" aria-hidden="true">
            {sheet === 1 ? 'seriously, headphones.' : 'headphones on. it matters.'}
          </span>

          <div className="mt-5 flex items-center justify-between gap-4">
            <span className="flex gap-2.5" role="img" aria-label={`Sheet ${sheet + 1} of ${SHEETS}`}>
              {Array.from({ length: SHEETS }, (_, i) => <StatusLamp key={i} color={i === sheet ? 'amber' : 'off'} size={14} />)}
            </span>
            <span className="flex items-center gap-4">
              {sheet === 0
                ? <button type="button" onClick={() => finish()} className="bg-transparent border-0 p-0 font-typewriter text-base text-sonar-ink underline cursor-pointer">skip</button>
                : <button type="button" onClick={() => setSheet(s => s - 1)} className="bg-transparent border-0 p-0 font-typewriter text-base text-sonar-ink underline cursor-pointer">back</button>}
              {sheet < SHEETS - 1 && (
                <LitButton color="green" width={140} height={52} className="text-xl" onClick={() => setSheet(s => s + 1)}>NEXT</LitButton>
              )}
            </span>
          </div>
        </PaperSheet>
      </div>
    </ConsoleSheet>
  );
}
