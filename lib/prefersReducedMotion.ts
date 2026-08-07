/**
 * Read the reduced-motion preference at call time.
 *
 * Deliberately not cached: the OS setting can change mid-session, and every
 * caller here reads it right before starting a tween, so a live read is both
 * correct and cheap. The `typeof window` guard keeps it safe to call from
 * modules that are evaluated during SSR.
 */
export const prefersReducedMotion = () =>
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
