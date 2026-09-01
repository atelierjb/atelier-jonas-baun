/**
 * The reduced-motion preference, in the two shapes this app needs: an imperative
 * read for the GSAP call sites, and a subscribable store for the React one.
 *
 * Both are backed by a single `MediaQueryList`, which is the point of the file.
 * There were previously 34 of them: one constructed per `prefersReducedMotion()`
 * call — including on every `mousemove` over the slider, via
 * `resetInactivityTimer` — plus two per `SliderItem`, and the marquee mounts 33.
 *
 * **The value is still never cached.** That was the original invariant here and
 * it is unchanged: `.matches` is evaluated live on every read, whether or not the
 * list has listeners, so an OS setting changed mid-session is still observed. It
 * is only the object that is reused. What stopped being true is the old comment's
 * other claim — that constructing one per call was "cheap" — which it is not at
 * pointer rate.
 */
const QUERY = "(prefers-reduced-motion: reduce)";

let mql: MediaQueryList | null = null;

/**
 * Lazily created, and never at module scope.
 *
 * `AppShell` and `InfoPanel` import this module, and a `"use client"` component
 * is still server-rendered in the App Router — so a `window.matchMedia` sitting
 * at the top level of this file is a build-time crash, not a runtime guard away
 * from one. This is what the `typeof window` check has always been protecting.
 */
function query(): MediaQueryList | null {
    if (typeof window === "undefined") return null;
    if (!mql) mql = window.matchMedia(QUERY);
    return mql;
}

/** Read the preference at call time. Safe during SSR, where it is always false. */
export const prefersReducedMotion = () => query()?.matches ?? false;

/**
 * The `useSyncExternalStore` half.
 *
 * One listener on the shared list, however many components subscribe — so an OS
 * flip now schedules a single render pass across all 33 cards instead of 33
 * independent `setState`s racing each other.
 */
export function subscribeReducedMotion(onStoreChange: () => void): () => void {
    const q = query();
    if (!q) return () => { };
    q.addEventListener("change", onStoreChange);
    return () => q.removeEventListener("change", onStoreChange);
}

/** A primitive, so `useSyncExternalStore`'s identity check is stable by nature. */
export const getReducedMotionSnapshot = prefersReducedMotion;

/**
 * Unreachable today — the only subscriber is inside `Slider`, which is imported
 * with `ssr: false`, so it sees neither a server render nor a hydration render.
 * Supplied anyway: without it the hook throws outright if that boundary ever
 * moves, and a false default matches what `prefersReducedMotion()` reports on the
 * server.
 */
export const getReducedMotionServerSnapshot = () => false;
