import { useEffect, useRef } from 'react';

interface KeyboardShortcuts {
  [key: string]: () => void;
}

/**
 * Bind single-key shortcuts. Handlers are read through a ref, so passing a new
 * object every render doesn't re-attach the listener.
 */
export function useKeyboardShortcuts(shortcuts: KeyboardShortcuts, enabled: boolean = true) {
  const shortcutsRef = useRef(shortcuts);
  shortcutsRef.current = shortcuts;

  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      // Ignore keys something else already handled (e.g. Escape closing a
      // dialog, which would otherwise re-trigger the pause it just closed),
      // keys while typing, and browser/OS shortcuts
      if (
        event.defaultPrevented ||
        event.repeat ||
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement ||
        (event.target instanceof HTMLElement && event.target.isContentEditable) ||
        event.metaKey || event.ctrlKey || event.altKey
      ) {
        return;
      }

      const handler = shortcutsRef.current[event.key.toLowerCase()];
      if (handler) {
        event.preventDefault();
        handler();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enabled]);
}
