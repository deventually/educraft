import { type RefObject, useContext, useEffect, useLayoutEffect, useRef } from "react";
import { UNSAFE_DataRouterStateContext, useLocation, useNavigationType } from "react-router";

// useLayoutEffect warns during server rendering; the effect only matters in the browser.
const useBrowserLayoutEffect = typeof document === "undefined" ? useEffect : useLayoutEffect;

/**
 * Scroll behaviour for the shell's own scroll region. The shell scrolls a `div`, not the
 * window, so React Router's `<ScrollRestoration/>` never reaches it, and a page you were sent
 * to (a tool from a design card) opened at the old position. This applies the same rules to
 * the region:
 * - a new page opens at the top;
 * - a link to an anchor (`#deel-2`) scrolls to that anchor;
 * - a link with `preventScrollReset` (tabs, filters) and a change of only the query keep the
 *   position;
 * - Back and Forward bring back the position the page had.
 */
export function useScrollRegion(region: RefObject<HTMLElement | null>) {
  const location = useLocation();
  const navigationType = useNavigationType();
  // The router's own flag for `preventScrollReset`; not a public hook, so read it defensively.
  const preventScrollReset = useContext(UNSAFE_DataRouterStateContext)?.preventScrollReset === true;
  const positions = useRef(new Map<string, number>());
  const shown = useRef({ key: location.key, pathname: location.pathname });

  // Remember where each page was, so Back can bring it back.
  useEffect(() => {
    const el = region.current;
    if (!el) return;
    const remember = () => positions.current.set(shown.current.key, el.scrollTop);
    el.addEventListener("scroll", remember, { passive: true });
    return () => el.removeEventListener("scroll", remember);
  }, [region]);

  // Runs once per new location: the key check below ignores every other re-run.
  useBrowserLayoutEffect(() => {
    const el = region.current;
    const before = shown.current;
    if (!el || before.key === location.key) return;
    if (!positions.current.has(before.key)) positions.current.set(before.key, el.scrollTop);
    shown.current = { key: location.key, pathname: location.pathname };

    if (navigationType === "POP") {
      const saved = positions.current.get(location.key);
      if (saved !== undefined) el.scrollTop = saved;
      return;
    }
    if (location.hash) {
      const target = anchor(location.hash);
      if (target) {
        target.scrollIntoView();
        return;
      }
    }
    if (preventScrollReset || before.pathname === location.pathname) return;
    el.scrollTop = 0;
  }, [location.key, location.hash, location.pathname, navigationType, preventScrollReset, region]);
}

function anchor(hash: string): HTMLElement | null {
  try {
    return document.getElementById(decodeURIComponent(hash.slice(1)));
  } catch {
    return null; // not a decodable id: fall back to the normal rules
  }
}
