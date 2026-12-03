import { useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { cn } from '@/lib/utils';
import { DymoLabel } from './ConsoleParts';

const SWEEP = 270; // degrees from min to max

/**
 * Rotary knob. Works as a slider: arrow keys, Page Up/Down, Home/End,
 * dragging up/down or the mouse wheel.
 */
export function Knob({
  value, min = 0, max = 100, step = 1, onChange, label, valueText, size = 120, className,
}: {
  value: number; min?: number; max?: number; step?: number; onChange: (v: number) => void;
  label: string; valueText?: string; size?: number; className?: string;
}) {
  const drag = useRef<{ y: number; v: number } | null>(null);
  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v / step) * step));
  const angle = -SWEEP / 2 + ((value - min) / (max - min)) * SWEEP;

  const onKey = (e: KeyboardEvent) => {
    const big = (max - min) / 10;
    const next = { ArrowUp: value + step, ArrowRight: value + step, ArrowDown: value - step, ArrowLeft: value - step,
      PageUp: value + big, PageDown: value - big, Home: min, End: max }[e.key];
    if (next !== undefined) { e.preventDefault(); onChange(clamp(next)); }
  };
  const onDown = (e: PointerEvent) => { (e.target as HTMLElement).setPointerCapture(e.pointerId); drag.current = { y: e.clientY, v: value }; };
  const onMove = (e: PointerEvent) => {
    if (!drag.current) return;
    onChange(clamp(drag.current.v + ((drag.current.y - e.clientY) / 150) * (max - min)));
  };
  const onUp = () => { drag.current = null; };

  const ticks = Array.from({ length: 11 }, (_, i) => -SWEEP / 2 + (i * SWEEP) / 10);

  return (
    <div className={cn('flex flex-col items-center gap-3', className)}>
      <div className="relative" style={{ width: size + 40, height: size + 40 }}>
        {ticks.map(a => (
          <span key={a} aria-hidden="true" className="absolute left-1/2 top-1/2 w-0.5 h-2.5 -ml-px bg-sonar-text/60" style={{ transform: `rotate(${a}deg) translateY(-${size / 2 + 14}px)`, transformOrigin: '50% 0' }} />
        ))}
        <div
          role="slider"
          tabIndex={0}
          aria-label={label}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={value}
          aria-valuetext={valueText}
          onKeyDown={onKey}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onWheel={(e) => onChange(clamp(value + (e.deltaY < 0 ? step : -step) * Math.max(1, Math.round((max - min) / 50))))}
          className="absolute left-5 top-5 rounded-full cursor-grab active:cursor-grabbing touch-none focus-visible:outline focus-visible:outline-4 focus-visible:outline-sonar-amber focus-visible:outline-offset-4"
          style={{ width: size, height: size, background: 'repeating-conic-gradient(#2A2C2A 0 6deg, #3A3D3A 6deg 12deg)', boxShadow: '0 6px 10px rgba(0,0,0,0.7), inset 0 2px 0 rgba(255,255,255,0.15)' }}
        >
          <span aria-hidden="true" className="absolute rounded-full" style={{ inset: '14%', background: 'radial-gradient(circle at 40% 35%, #5A5E5A, #1C1E1C)' }} />
          <span aria-hidden="true" className="absolute inset-0" style={{ transform: `rotate(${angle}deg)` }}>
            <span className="absolute left-1/2 top-[8%] w-1 h-[28%] -ml-0.5 rounded-sm bg-sonar-amber" style={{ boxShadow: '0 0 6px rgba(255,180,58,0.8)' }} />
          </span>
        </div>
      </div>
      <DymoLabel>{label.toUpperCase()}{valueText ? ` ${valueText}` : ''}</DymoLabel>
    </div>
  );
}
