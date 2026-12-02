import { useMemo } from 'react';
import { useIsMobile } from '@/hooks/use-mobile';

const MOBILE_MAX_WIDTH = 600;
const MOBILE_MIN_HEIGHT = 240;
/** Vertical space reserved for the header, stats and buttons on mobile. */
const MOBILE_CHROME_HEIGHT = 400;

/** Fit a 4:3-ish arena to a phone viewport, never collapsing below a playable height. */
export function getMobileArenaSize(viewportWidth: number, viewportHeight: number) {
  const width = Math.max(200, Math.min(viewportWidth - 32, MOBILE_MAX_WIDTH));
  const height = Math.max(
    MOBILE_MIN_HEIGHT,
    Math.min(viewportHeight - MOBILE_CHROME_HEIGHT, width * 0.75)
  );
  return { width, height };
}

/**
 * Arena dimensions for a round. Computed once per device class / desktop size
 * so the arena doesn't change mid-round.
 */
export function useArenaSize(desktopSize: { width: number; height: number } = { width: 800, height: 600 }) {
  const isMobile = useIsMobile();
  const { width: desktopWidth, height: desktopHeight } = desktopSize;

  return useMemo(() => {
    if (isMobile) {
      return getMobileArenaSize(window.innerWidth, window.innerHeight);
    }
    return { width: desktopWidth, height: desktopHeight };
  }, [isMobile, desktopWidth, desktopHeight]);
}
