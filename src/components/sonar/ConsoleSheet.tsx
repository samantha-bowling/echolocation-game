import type { ReactNode } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { cn } from '@/lib/utils';
import { SonarFilterDefs } from './ConsoleParts';

/**
 * Modal for console screens: dims and blurs what's behind, keeps focus
 * inside, closes on Escape when dismissable. Full-screen sheet on phones.
 */
export function ConsoleSheet({
  open, onOpenChange, title, description, children, className, dismissable = true,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Read by screen readers */
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
  dismissable?: boolean;
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-[rgba(5,7,6,0.74)] backdrop-blur-[3px] data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          // Focus the sheet itself rather than its first link, so no control starts out ringed
          onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement | null)?.focus(); }}
          onEscapeKeyDown={dismissable ? undefined : (e) => e.preventDefault()}
          onPointerDownOutside={dismissable ? undefined : (e) => e.preventDefault()}
          className={cn(
            'fixed z-50 inset-0 overflow-y-auto overscroll-contain flex items-start sm:items-center justify-center p-3 sm:p-6 outline-none',
            'data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-[0.98]',
          )}
          onClick={(e) => { if (dismissable && e.target === e.currentTarget) onOpenChange(false); }}
        >
          <SonarFilterDefs />
          <DialogPrimitive.Title className="sr-only">{title}</DialogPrimitive.Title>
          {description
            ? <DialogPrimitive.Description className="sr-only">{description}</DialogPrimitive.Description>
            : <DialogPrimitive.Description className="sr-only">{title}</DialogPrimitive.Description>}
          <div className={cn('relative w-full my-auto', className)}>{children}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
