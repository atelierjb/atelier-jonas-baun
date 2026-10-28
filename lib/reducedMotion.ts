/**
 * The "reduce motion" OS setting, read two ways: `prefersReducedMotion()` for
 * GSAP code, and the three store functions for React's `useSyncExternalStore`.
 *
 * One shared `MediaQueryList`, created on first use (never at module scope,
 * which would crash the server render). `.matches` is read live every time, so
 * a setting changed mid-visit is picked up.
 */
const QUERY = "(prefers-reduced-motion: reduce)";

let mql: MediaQueryList | null = null;

function query(): MediaQueryList | null {
    if (typeof window === "undefined") return null;
    if (!mql) mql = window.matchMedia(QUERY);
    return mql;
}

/** The current setting. Always false on the server. */
export const prefersReducedMotion = () => query()?.matches ?? false;

export function subscribeReducedMotion(onStoreChange: () => void): () => void {
    const q = query();
    if (!q) return () => { };
    q.addEventListener("change", onStoreChange);
    return () => q.removeEventListener("change", onStoreChange);
}

export const getReducedMotionSnapshot = prefersReducedMotion;

/** What the server and hydration renders read; React re-renders with the real value after. */
export const getReducedMotionServerSnapshot = () => false;
