import { useState } from 'react';
import { toast } from 'sonner';
import { getAllCheats } from '@/lib/game/cheats';
import { ConsoleSheet } from '@/components/sonar/ConsoleSheet';
import { PaperSheet, RubberKey, Stamp } from '@/components/sonar/ConsoleParts';

interface CheatReferenceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** The code book: every cheat code, typed up, with a copy key. */
export function CheatReferenceDialog({ open, onOpenChange }: CheatReferenceDialogProps) {
  const [copied, setCopied] = useState<string | null>(null);

  const copy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(code);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      toast.error('Could not copy the code');
    }
  };

  return (
    <ConsoleSheet open={open} onOpenChange={onOpenChange} title="Code book" className="max-w-[680px]">
      <PaperSheet className="px-6 py-8 sm:px-10 sm:py-10 text-[16px] leading-7" aria-label="Code book">
        <Stamp className="absolute right-6 top-6 text-base" rotate={8}>CLASSIFIED</Stamp>
        <div style={{ filter: 'url(#sonar-ink)' }}>
          <div className="text-[13px] tracking-[0.2em] pr-32">CODE BOOK</div>
          <h2 className="mt-2 mb-0 font-stencil font-bold text-3xl sm:text-4xl">EVERY CODE ON FILE</h2>
          <p className="mt-3 mb-0">Type any of these into Settings → Codes.</p>
        </div>
        <ul className="mt-6 mb-0 pl-0 list-none flex flex-col gap-5">
          {getAllCheats().map(c => (
            <li key={c.code} className="border-t border-dashed border-sonar-ink/40 pt-4">
              <div style={{ filter: 'url(#sonar-ink)' }}>
                <div className="font-stencil font-bold text-lg tracking-[0.06em]">{c.name.toUpperCase()} <span className="font-typewriter font-normal text-xs tracking-[0.16em] opacity-70">· {c.category.toUpperCase()}</span></div>
                <div className="text-[15px]">{c.description}</div>
              </div>
              <div className="mt-2 flex items-center gap-3">
                <code className="flex-1 min-w-0 overflow-x-auto rounded bg-[#070707] px-3 py-2 font-label text-xs tracking-[0.12em] sonar-phosphor-text">{c.code}</code>
                <RubberKey className="h-10 text-sm px-4" onClick={() => copy(c.code)} aria-label={`Copy ${c.name} code`}>{copied === c.code ? 'COPIED' : 'COPY'}</RubberKey>
              </div>
            </li>
          ))}
        </ul>
      </PaperSheet>
    </ConsoleSheet>
  );
}
