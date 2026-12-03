import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * Analog sonar console hardware. Visual language: weathered naval paint,
 * brass, embossed label tape, jewel lamps, nixie tubes, backlit buttons and
 * grease-pencil marks on CRT glass. Styles live in index.css (.sonar-*).
 */

/** SVG filters used by grease-pencil marks, rubber stamps and typewriter ink. Render once per screen. */
export function SonarFilterDefs() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden="true" focusable="false">
      <filter id="sonar-grease">
        <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed="3" />
        <feDisplacementMap in="SourceGraphic" scale="3" />
      </filter>
      <filter id="sonar-ink">
        <feTurbulence type="fractalNoise" baseFrequency="1.2" numOctaves="1" seed="2" />
        <feDisplacementMap in="SourceGraphic" scale="1.2" />
      </filter>
      <filter id="sonar-stamp">
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" result="n" />
        <feDisplacementMap in="SourceGraphic" in2="n" scale="3" result="d" />
        <feTurbulence type="fractalNoise" baseFrequency="0.45" numOctaves="3" seed="9" result="m" />
        <feColorMatrix in="m" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.4 1.75" result="mask" />
        <feComposite in="d" in2="mask" operator="in" />
      </filter>
    </svg>
  );
}

function Screw({ style, rotate }: { style: CSSProperties; rotate: number }) {
  return (
    <span
      aria-hidden="true"
      className="absolute w-4 h-4 rounded-full"
      style={{
        background: 'radial-gradient(circle at 35% 30%, #A4A69E, #45483F 70%, #2A2C27)',
        boxShadow: '0 1px 2px rgba(0,0,0,0.8), inset 0 0 0 1px rgba(0,0,0,0.4)',
        ...style,
      }}
    >
      <span className="absolute left-[3px] top-[7px] w-[10px] h-[2px] bg-[#1A1B18]" style={{ transform: `rotate(${rotate}deg)` }} />
    </span>
  );
}

/** Painted metal frame with a screw in each corner. */
export function BezelFrame({ children, className, padding = 24 }: { children: ReactNode; className?: string; padding?: number }) {
  return (
    <div className={cn('sonar-bezel', className)} style={{ padding }}>
      <Screw style={{ left: 8, top: 8 }} rotate={35} />
      <Screw style={{ right: 8, top: 8 }} rotate={-15} />
      <Screw style={{ left: 8, bottom: 8 }} rotate={80} />
      <Screw style={{ right: 8, bottom: 8 }} rotate={5} />
      {children}
    </div>
  );
}

export function DymoLabel({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn('sonar-dymo', className)}>{children}</span>;
}

export function BrassPlate({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('sonar-brass relative px-9 py-2.5 rounded-[3px] font-stencil font-bold tracking-[0.2em]', className)}>
      {children}
    </div>
  );
}

export function TapeLabel({ children, className, rotate = -1.6 }: { children: ReactNode; className?: string; rotate?: number }) {
  return (
    <div className={cn('sonar-tape px-7 py-2 font-marker', className)} style={{ transform: `rotate(${rotate}deg)`, boxShadow: '0 2px 3px rgba(0,0,0,0.35)' }}>
      {children}
    </div>
  );
}

/** Recessed panel section with an embossed label. */
export function ConsoleModule({ label, children, className }: { label?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn('sonar-module px-4 py-4 flex flex-col gap-3', className)}>
      {label && <DymoLabel className="self-start">{label}</DymoLabel>}
      {children}
    </section>
  );
}

/** Faceted glass indicator lamp in a knurled ring. */
export function JewelLamp({ on, size = 38 }: { on: boolean; size?: number }) {
  const inner = Math.round(size * 0.68);
  return (
    <span
      aria-hidden="true"
      className="relative inline-block rounded-full flex-none"
      style={{ width: size, height: size, background: 'repeating-conic-gradient(#8E938F 0 8deg, #3E423F 8deg 16deg)', boxShadow: '0 2px 3px rgba(0,0,0,0.7)' }}
    >
      <span
        className="absolute rounded-full"
        style={{
          left: (size - inner) / 2,
          top: (size - inner) / 2,
          width: inner,
          height: inner,
          background: on
            ? 'radial-gradient(circle at 40% 32%, rgba(255,250,220,0.95) 0, rgba(255,250,220,0) 22%), conic-gradient(from 10deg, #FFB238, #C76A00, #FFC867, #B85E00, #FFB238, #D57A10, #FFD27A, #B85E00, #FFB238)'
            : 'radial-gradient(circle at 40% 32%, rgba(255,230,180,0.25) 0, rgba(255,230,180,0) 22%), conic-gradient(from 10deg, #4A2C0C, #24150A, #55340F, #1F1208, #4A2C0C, #2E1A09, #5B3A12, #1F1208, #4A2C0C)',
          boxShadow: on ? '0 0 14px 4px rgba(255,170,50,0.55)' : 'inset 0 2px 4px rgba(0,0,0,0.8)',
          transition: 'box-shadow 220ms ease, background 220ms ease',
        }}
      />
    </span>
  );
}

/** Row of nixie tubes. Digits get a tube each; ":" and "." become small separators. */
export function NixieDisplay({ value, label, size = 'md' }: { value: string; label: string; size?: 'sm' | 'md' }) {
  const tubeW = size === 'sm' ? 28 : 38;
  const tubeH = size === 'sm' ? 50 : 68;
  const font = size === 'sm' ? 34 : 46;
  return (
    <div
      role="img"
      aria-label={label}
      className="inline-flex items-end gap-1 px-2.5 pt-2 rounded bg-[#070707]"
      style={{ boxShadow: 'inset 0 2px 6px rgba(0,0,0,1)' }}
    >
      {value.split('').map((ch, i) => {
        const separator = ch === ':' || ch === '.';
        return separator ? (
          <span key={i} aria-hidden="true" className="font-nixie text-sonar-nixie flex items-end justify-center" style={{ width: tubeW * 0.36, height: tubeH, paddingBottom: 8, fontSize: font * 0.65, textShadow: '0 0 6px #FF6A00, 0 0 16px rgba(255,80,0,0.8)' }}>{ch}</span>
        ) : (
          <span
            key={i}
            aria-hidden="true"
            className="font-nixie text-sonar-nixie flex items-center justify-center"
            style={{
              width: tubeW,
              height: tubeH,
              fontSize: font,
              borderRadius: `${tubeW / 2}px ${tubeW / 2}px 4px 4px`,
              border: '1px solid rgba(255,255,255,0.10)',
              borderBottom: '6px solid #151515',
              background: 'radial-gradient(circle, rgba(255,120,40,0.10) 1px, transparent 1.3px) 0 0 / 4px 4px, radial-gradient(ellipse at 40% 25%, rgba(255,255,255,0.12), rgba(30,14,6,0.95) 60%)',
              textShadow: '0 0 6px #FF6A00, 0 0 18px rgba(255,80,0,0.85), 0 0 30px rgba(255,60,0,0.4)',
            }}
          >
            {ch}
          </span>
        );
      })}
    </div>
  );
}

/** Mechanical counter drums (level numbers etc.). */
export function OdometerDigits({ value, label }: { value: string; label: string }) {
  return (
    <div role="img" aria-label={label} className="inline-flex gap-[3px] p-1 rounded bg-[#0B0C0B]" style={{ boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.9), 0 1px 0 rgba(255,255,255,0.08)' }}>
      {value.split('').map((d, i) => (
        <span
          key={i}
          aria-hidden="true"
          className="flex items-center justify-center font-label text-[22px] text-[#EFEBDD] w-6 h-9 rounded-sm"
          style={{ background: 'linear-gradient(180deg, #000 0%, #2C2B28 45%, #3A3935 50%, #2C2B28 55%, #000 100%)' }}
        >
          {d}
        </span>
      ))}
    </div>
  );
}

/** Metal toggle switch with an embossed label under it. */
export function ToggleSwitch({ pressed, onToggle, label, ariaLabel }: { pressed: boolean; onToggle: () => void; label: string; ariaLabel?: string }) {
  return (
    <button type="button" aria-pressed={pressed} aria-label={ariaLabel ?? label} onClick={onToggle} className="flex flex-col items-center gap-2 bg-transparent border-0 p-0 cursor-pointer">
      <span className="relative w-[34px] h-[34px] rounded-full" style={{ background: 'repeating-conic-gradient(#8E938F 0 10deg, #4A4E4B 10deg 20deg)', boxShadow: '0 2px 3px rgba(0,0,0,0.7)' }}>
        <span className="absolute left-[7px] top-[7px] w-5 h-5 rounded-full" style={{ background: 'radial-gradient(circle at 40% 35%, #C9CCC6, #5E625F)' }} />
        <span
          className="absolute left-[13px] top-[15px] w-2 h-[26px] rounded"
          style={{
            background: 'linear-gradient(90deg, #9EA4A0, #EEF0EC 50%, #8B918D)',
            transformOrigin: '4px 2px',
            transform: `rotate(${pressed ? 158 : 22}deg)`,
            boxShadow: '2px 3px 3px rgba(0,0,0,0.5)',
            transition: 'transform 150ms ease',
          }}
        />
      </span>
      <DymoLabel>{label}</DymoLabel>
    </button>
  );
}

type LitColor = 'red' | 'green' | 'amber';

// Literal class names so Tailwind keeps them in the build
const LIT_COLOR_CLASS: Record<LitColor, string> = {
  red: 'sonar-lit-red',
  green: 'sonar-lit-green',
  amber: 'sonar-lit-amber',
};

/** Backlit square push button in a metal frame. */
export function LitButton({
  color,
  children,
  className,
  width = 200,
  height = 110,
  style,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { color: LitColor; width?: number | string; height?: number }) {
  return (
    <span className={cn('sonar-lit-frame', className)}>
      <button type="button" className={cn('sonar-lit', LIT_COLOR_CLASS[color])} style={{ width, height, ...style }} {...props}>
        {children}
        <span aria-hidden="true" className="sonar-glass absolute inset-0 opacity-80 pointer-events-none" />
      </button>
    </span>
  );
}

/** Black rubber key. */
export function RubberKey({ children, className, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" className={cn('sonar-key h-14 px-5 text-lg', className)} {...props}>
      {children}
    </button>
  );
}

/** Two-position lever switch (e.g. NORMAL / CHALLENGE). The top label is the "up" position. */
export function ThrowSwitch<T extends string>({
  value, up, down, onChange, label, className,
}: { value: T; up: { value: T; label: string }; down: { value: T; label: string }; onChange: (v: T) => void; label: string; className?: string }) {
  const isUp = value === up.value;
  return (
    <div className={cn('inline-flex flex-col items-center gap-1 font-label text-xs tracking-[0.14em]', className)}>
      <button type="button" onClick={() => onChange(up.value)} className={cn('bg-transparent border-0 p-0 tracking-[0.14em] cursor-pointer', isUp ? 'text-sonar-text' : 'text-sonar-dim/60')}>
        {up.label}
      </button>
      <button
        type="button"
        role="switch"
        aria-checked={!isUp}
        aria-label={`${label}: ${isUp ? up.label : down.label}`}
        onClick={() => onChange(isUp ? down.value : up.value)}
        className="sonar-throw relative w-[38px] h-[62px] rounded-md border-0 p-0 cursor-pointer"
      >
        <span aria-hidden="true" className="sonar-throw-bat absolute left-[14px] w-[10px] h-[30px] rounded-[5px]" style={{ top: isUp ? 6 : 26 }} />
      </button>
      <button type="button" onClick={() => onChange(down.value)} className={cn('bg-transparent border-0 p-0 tracking-[0.14em] cursor-pointer', !isUp ? 'text-sonar-text' : 'text-sonar-dim/60')}>
        {down.label}
      </button>
    </div>
  );
}

type LampColor = 'green' | 'amber' | 'red' | 'off';
const LAMP_CLASS: Record<LampColor, string> = {
  green: 'sonar-lamp-green', amber: 'sonar-lamp-amber', red: 'sonar-lamp-red', off: 'sonar-lamp-off',
};

/** Small round indicator lamp. */
export function StatusLamp({ color, size = 18, className }: { color: LampColor; size?: number; className?: string }) {
  return <span aria-hidden="true" className={cn('sonar-lamp', LAMP_CLASS[color], className)} style={{ width: size, height: size }} />;
}

/** A row of lamps showing n of total lit (levels cleared, charges left...). */
export function LampRow({ lit, total, color = 'green', size = 12, label }: { lit: number; total: number; color?: LampColor; size?: number; label: string }) {
  return (
    <span role="img" aria-label={label} className="inline-flex flex-wrap items-center gap-1.5">
      {Array.from({ length: total }, (_, i) => <StatusLamp key={i} color={i < lit ? color : 'off'} size={size} />)}
    </span>
  );
}

/** Rubber-stamped word on paper. */
export function Stamp({ children, color = 'red', className, rotate = -8 }: { children: ReactNode; color?: 'red' | 'blue' | 'amber'; className?: string; rotate?: number }) {
  const tone = color === 'red' ? 'text-sonar-stamp' : color === 'blue' ? 'text-sonar-stamp-blue' : 'text-[#B06A10]';
  return <span className={cn('sonar-stamp-mark', tone, className)} style={{ transform: `rotate(${rotate}deg)` }}>{children}</span>;
}

/** Sheet of typed paper. Text inside gets the typewriter-ink roughness. */
export function PaperSheet({ children, className, rotate = 0, as: Tag = 'article', ...rest }: {
  children: ReactNode; className?: string; rotate?: number; as?: 'article' | 'section' | 'div'; 'aria-label'?: string;
}) {
  return (
    <Tag className={cn('sonar-paper relative font-typewriter', className)} style={{ transform: rotate ? `rotate(${rotate}deg)` : undefined, boxShadow: '0 12px 24px rgba(0,0,0,0.6)' }} {...rest}>
      {children}
    </Tag>
  );
}

/** Page shell for every non-game screen: painted panel, filters, header with a back key and brass title. */
export function ConsolePage({
  title, onBack, backLabel = 'SURFACE', right, children, className,
}: { title: ReactNode; onBack?: () => void; backLabel?: string; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className="sonar-console min-h-screen relative overflow-x-hidden">
      <SonarFilterDefs />
      <div className={cn('mx-auto w-full max-w-[1320px] px-4 sm:px-8 py-5 sm:py-8 flex flex-col gap-6 sm:gap-8', className)}>
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4 sm:gap-6 min-w-0">
            {onBack && (
              <RubberKey onClick={onBack} className="h-11 sm:h-12 px-3 sm:px-4 text-base" aria-label={`Back: ${backLabel.toLowerCase()}`}>
                <span aria-hidden="true">◂</span><span className="hidden sm:inline ml-2">{backLabel}</span>
              </RubberKey>
            )}
            <h1 className="m-0 min-w-0"><BrassPlate className="text-base sm:text-xl xl:text-2xl px-5 sm:px-9 truncate">{title}</BrassPlate></h1>
          </div>
          {right && <div className="flex flex-wrap items-center gap-4 sm:gap-6">{right}</div>}
        </header>
        {children}
      </div>
    </div>
  );
}
