import gsap from "gsap";

/**
 * The marquee's geometry, as pure functions.
 *
 * Everything that moves the carousel — drag, wheel, the mobile snap, opening a
 * card — is the same operation: measure a distance in pixels, convert it to a
 * distance on the timeline, and move the playhead. That conversion appeared in
 * five places and the proxy-tween boilerplate in two; both live here now.
 *
 * These take the animation and the elements as arguments rather than reading
 * refs, which is what makes them safe to pull out of the hook: no shared mutable
 * state crosses the boundary, only numbers.
 *
 * Typed against `gsap.core.Animation`, the base of both Tween and Timeline: the
 * loop is created as a Tween and stored in a ref typed Timeline, so the two names
 * refer to the same object here and only the shared `duration()` / `totalTime()`
 * surface is ever used.
 */

/** Viewport-x of an element's horizontal centre. */
function centerOf(el: Element): number {
    const r = el.getBoundingClientRect();
    return r.left + r.width / 2;
}

/** How far the track must travel for `el` to sit centred in `container`. */
export function deltaToCenter(container: Element, el: Element): number {
    return centerOf(container) - centerOf(el);
}

/**
 * The nearest child of `track` to the centre of `container`, as the distance it
 * would have to travel. `distance` is the unsigned miss, for a dead-zone test.
 * Null when the track is empty.
 */
export function nearestChildDelta(
    container: Element,
    track: Element
): { deltaX: number; distance: number } | null {
    const containerCenter = centerOf(container);
    let best: { deltaX: number; distance: number } | null = null;

    for (const item of Array.from(track.children)) {
        const deltaX = containerCenter - centerOf(item);
        const distance = Math.abs(deltaX);
        if (!best || distance < best.distance) best = { deltaX, distance };
    }

    return best;
}

/**
 * A pixel delta on the track, as a delta on the timeline's playhead.
 *
 * The whole marquee rests on this one line: one `loopLength` of travel is one
 * `duration` of timeline, so any distance converts proportionally. Callers apply
 * the sign themselves — drag and the snaps subtract, the wheel adds — because
 * that direction is a property of the input device, not of the conversion.
 */
export function timeDelta(
    tl: gsap.core.Animation,
    deltaX: number,
    loopLength: number
): number {
    return (deltaX / loopLength) * tl.duration();
}

/**
 * Animate the playhead to `toTime`.
 *
 * GSAP can't tween `totalTime` directly, so this tweens a proxy object and
 * writes the playhead on each update. Returns the tween so the caller can kill
 * it — every interaction interrupts a running snap.
 */
export function scrubTween(
    tl: gsap.core.Animation,
    toTime: number,
    vars: gsap.TweenVars
): gsap.core.Tween {
    const proxy = { time: tl.totalTime() };
    return gsap.to(proxy, {
        ...vars,
        time: toTime,
        // Block body, not a concise arrow: `totalTime()` returns the timeline
        // for chaining, and GSAP's Callback type expects void.
        onUpdate: () => {
            tl.totalTime(proxy.time);
        },
    });
}
