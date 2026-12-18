/**
 * How far through its loop the marquee is (0 to 1), passed from `useMarquee` to
 * the header's scroll bar. Plain callbacks, not React state: it changes on
 * every frame of movement, and state would re-render just as often.
 */
type Listener = (progress: number, isAutoPlay: boolean) => void;

const listeners = new Set<Listener>();

export function reportMarqueeProgress(progress: number, isAutoPlay: boolean) {
    listeners.forEach((listener) => listener(progress, isAutoPlay));
}

/** Returns an unsubscribe. */
export function onMarqueeProgress(listener: Listener): () => void {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}
