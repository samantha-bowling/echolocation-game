import { useEffect, useMemo, useState } from 'react';

const MOBILE_MAX_WIDTH = 600;
const MOBILE_BREAKPOINT = 768;

const isMobileViewport = () => typeof window !== 'undefined' && window.innerWidth < MOBILE_BREAKPOINT;

/**
 * Like useIsMobile, but correct on the very first render. The first round is
 * generated during that render, so a hook that starts out "desktop" would
 * place a phone's first contact in the 800x600 arena, off the visible scope.
 */
function useIsMobileNow(): boolean {
  const [isMobile, setIsMobile] = useState(isMobileViewport);
  useEffect(() => {
    const mql = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`);
    const onChange = () => setIsMobile(isMobileViewport());
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);
  return isMobile;
}
const MOBILE_MIN_HEIGHT = 240;
/** Vertical space reserved for the header, stats and buttons on mobile. */
const MOBILE_CHROME_HEIGHT = 420;

/**
 * Fit a tall (portrait) arena to a phone viewport so the scope uses the
 * screen's height, never collapsing below a playable size.
 */
export function getMobileArenaSize(viewportWidth: number, viewportHeight: number, horizontalChrome: number = 32) {
  const width = Math.max(200, Math.min(viewportWidth - horizontalChrome, MOBILE_MAX_WIDTH));
  const height = Math.round(Math.max(
    MOBILE_MIN_HEIGHT,
    Math.min(viewportHeight - MOBILE_CHROME_HEIGHT, width * 1.25)
  ));
  return { width, height };
}

/**
 * Arena dimensions for a round. Computed once per device class / desktop size
 * so the arena doesn't change mid-round.
 */
export function useArenaSize(
  desktopSize: { width: number; height: number } = { width: 800, height: 600 },
  /** Horizontal space taken around the arena on phones (page padding, frames) */
  mobileHorizontalChrome: number = 32
) {
  const isMobile = useIsMobileNow();
  const { width: desktopWidth, height: desktopHeight } = desktopSize;

  return useMemo(() => {
    if (isMobile) {
      return getMobileArenaSize(window.innerWidth, window.innerHeight, mobileHorizontalChrome);
    }
    return { width: desktopWidth, height: desktopHeight };
  }, [isMobile, desktopWidth, desktopHeight, mobileHorizontalChrome]);
}
