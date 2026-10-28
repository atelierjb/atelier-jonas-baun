"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { Draggable, InertiaPlugin } from "gsap/all";
import { useInfo } from "../InfoContext";
import { prefersReducedMotion } from "@/lib/prefersReducedMotion";
import { deltaToCenter, nearestChildDelta, scrubTween, timeDelta } from "./scrub";

if (typeof window !== "undefined") {
    gsap.registerPlugin(Draggable, InertiaPlugin);
}

/**
 * Fewest cards the loop may hold. A card can only wrap unseen if the loop is at
 * least the viewport plus a card and a gap long. Cards are at most 708px apart
 * (700 wide, 8 gap) and shrink with the viewport below that, so ten span a
 * viewport of about 6300px; fewer cases than this are repeated.
 */
const MIN_CARDS = 10;

/**
 * The marquee mechanism, whole.
 *
 * This is one concern rather than several sharing a scope, which is why it moved
 * out as a hook rather than being split further: auto-play, drag, wheel and the
 * open/close snap are not four behaviours, they are four *inputs* to a single
 * infinite tween, and every one of them does the same thing — convert a pixel
 * delta into a time delta and add it to `tl.totalTime()`:
 *
 *     p = (deltaX / loopLength) * tl.duration()
 *
 * They share `timelineRef`, `loopLengthRef` and `snapTweenRef` because they are
 * all writing to the same playhead. Separating them would mean handing three
 * mutable refs across a boundary, which is the coupling made worse, not better.
 *
 * State that GSAP callbacks read is mirrored into refs (`activeIndexRef`,
 * `isInteractingRef`) — the callbacks are created once and would otherwise close
 * over the values from the render that made them.
 *
 * Returns the two refs the markup must attach, the item list, and the
 * handlers the section binds. See CLAUDE.md for the surrounding architecture.
 */
export function useMarquee<T extends { id: string }>(projects: T[]) {
    const { open: infoOpen } = useInfo();
    const containerRef = useRef<HTMLDivElement>(null);
    const trackRef = useRef<HTMLDivElement>(null);
    const timelineRef = useRef<gsap.core.Timeline | null>(null);

    const [activeIndex, setActiveIndex] = useState<number | null>(null);
    const activeIndexRef = useRef<number | null>(activeIndex);

    /**
     * The only writer. The ref goes first and synchronously, because the GSAP
     * callbacks below are created once and read it directly — `playMarquee`'s 30s
     * timer at minimum, and `handleItemToggle`, which needs the current value to
     * stay a stable `[]`-dep callback (which is what lets `SliderItem` memoise).
     *
     * This replaces a `useEffect` that mirrored the state into the ref after
     * paint. Same intent as the doc comment above, but correct by construction
     * rather than by timing: two of the three call sites are native handlers
     * (Draggable's onDragStart, the wheel listener) that used to write the state
     * directly, leaving the ref a commit behind for the rest of that frame.
     */
    const setActive = useCallback((next: number | null) => {
        activeIndexRef.current = next;
        setActiveIndex(next);
    }, []);

    const timeoutRef = useRef<NodeJS.Timeout | null>(null);
    const isInteractingRef = useRef<boolean>(false);
    const snapTweenRef = useRef<gsap.core.Tween | null>(null);
    const wheelTimeoutRef = useRef<NodeJS.Timeout | null>(null);
    const snapToNearestCenterRef = useRef<(() => void) | null>(null);
    const loopLengthRef = useRef<number>(0);

    useEffect(() => {
        snapToNearestCenterRef.current = () => {
            if (typeof window === "undefined" || window.innerWidth >= 768 || activeIndex !== null || !trackRef.current || !timelineRef.current || !containerRef.current) return;

            const nearest = nearestChildDelta(containerRef.current, trackRef.current);

            // 2px dead zone: below that it is already centred, and snapping
            // would only fight the user's last pixel of drag.
            if (!nearest || nearest.distance <= 2) return;

            const tl = timelineRef.current;
            const p = timeDelta(tl, nearest.deltaX, loopLengthRef.current);

            snapTweenRef.current?.kill();
            snapTweenRef.current = scrubTween(tl, tl.totalTime() - p, {
                duration: 0.4,
                ease: "power2.out",
            });
        };
    }, [activeIndex]);

    const playMarquee = useCallback(() => {
        if (timeoutRef.current) clearTimeout(timeoutRef.current);

        // Respect reduced-motion: never start the ambient auto-scroll.
        // Drag/wheel interaction remains fully available.
        if (prefersReducedMotion()) return;

        // Only start if not interacting
        if (!isInteractingRef.current) {
            timeoutRef.current = setTimeout(() => {
                if (activeIndexRef.current === null && !isInteractingRef.current && timelineRef.current) {
                    gsap.to(timelineRef.current, {
                        timeScale: 1,
                        duration: 2,
                        ease: "power2.inOut",
                        onStart: () => {
                            timelineRef.current?.play();
                        }
                    });
                }
            }, 30000); // Increased to 30s for "less active" feel
        }
    }, []);

    const pauseMarquee = useCallback(() => {
        if (timeoutRef.current) clearTimeout(timeoutRef.current);
        if (!timelineRef.current) return;

        // Kill the ease-in from playMarquee before anything else, or an interaction
        // that lands *during* that 2s ramp leaves it running. GSAP defaults to
        // `overwrite: false` and a gsap.set is a zero-duration tween, so the set
        // below does not stop it.
        //
        // What makes that worse than it looks is that the orphan outlives this
        // pause. timeScale() records into `_rts` but leaves the functional `_ts`
        // at 0 while paused, so nothing moves and the ramp is invisible — it just
        // keeps writing, and lands on `_rts === 1` a second or so *after* the
        // `timeScale: 0` below was set, undoing it. The next auto-play is then a
        // 1 -> 1 no-op whose onStart calls play(), and the marquee resumes at
        // `_ts = _rts = 1`: full speed, no ease-in.
        //
        // Measured: interrupt a live ramp and `_rts` reads 0 at the pause, then 1
        // once the orphan finishes; the following auto-play starts at full speed
        // instead of ramping from 0. With this line, `_rts` stays 0 throughout.
        //
        // Only reaches the timeScale ramp: the snap tweens animate a proxy object,
        // not the timeline (see scrub.ts).
        gsap.killTweensOf(timelineRef.current);
        timelineRef.current.pause();
        gsap.set(timelineRef.current, { timeScale: 0 });
    }, []);

    /**
     * Leading-edge throttled, because this is bound to `onMouseMove` over the
     * whole slider section and React does not throttle mousemove — so it ran a
     * Tween allocation and a timer pair per pointer event, at up to 120Hz, for
     * writes that both early-out inside GSAP. The wheel handler calls it too, and
     * trackpad wheel streams are denser still.
     *
     * Safe at any interval well under the inactivity threshold: the leading edge
     * always runs, so the pause is still immediate on the first move, and every
     * reset re-arms a 30_000ms timer — so no auto-play can fire inside a 250ms
     * suppression window. The only observable difference is that auto-play may
     * begin up to 250ms later than it otherwise would.
     */
    const lastResetRef = useRef(0);
    const resetInactivityTimer = useCallback(() => {
        const now = performance.now();
        if (now - lastResetRef.current < 250) return;
        lastResetRef.current = now;

        pauseMarquee();
        playMarquee();
    }, [pauseMarquee, playMarquee]);


    // `[]` deps, reading the ref rather than the state, so this is the same
    // function on every render — which is what lets Slider hand it straight to a
    // memoised SliderItem instead of wrapping it in a fresh closure per card.
    const handleItemToggle = useCallback((index: number) => {
        if (activeIndexRef.current === index) {
            setActive(null);
            playMarquee();
        } else {
            setActive(index);
            pauseMarquee();

            if (typeof window !== "undefined" && window.innerWidth < 768 && trackRef.current && timelineRef.current && containerRef.current) {
                const item = trackRef.current.children[index] as HTMLElement;
                if (item) {
                    const tl = timelineRef.current;
                    const deltaX = deltaToCenter(containerRef.current, item);
                    const p = timeDelta(tl, deltaX, loopLengthRef.current);

                    snapTweenRef.current?.kill();
                    snapTweenRef.current = scrubTween(tl, tl.totalTime() - p, {
                        duration: 0.6,
                        ease: "expo.out",
                    });
                }
            }
        }
    }, [setActive, pauseMarquee, playMarquee]);

    // No "mounted" guard: the marquee is server-rendered, but effects only ever
    // run in the browser, and the cards' resting positions are their natural
    // flow, so measuring here moves nothing.
    useEffect(() => {
        if (!trackRef.current) return;

        const track = trackRef.current;
        let resizeObserver: ResizeObserver | null = null;

        const ctx = gsap.context(() => {
            // Each card wraps on its own, rather than the whole track jumping by
            // a loop. A jumping track swaps every card on screen for its copy
            // a loop away — the same picture but a different <video>, paused or
            // unloaded, so playback cut back to the cover on every wrap. Here a
            // card only ever jumps while it is fully off screen, so the element
            // on screen is always the one that has been playing.
            //
            // Geometry, measured rather than assumed (it follows the viewport):
            // `lefts` is each card's resting x in the track, and the window a
            // card's x wraps within is one loop long, starting a card-width
            // plus a gap left of the edge — so the jump off the left lands off
            // the right, which `MIN_CARDS` guarantees is past the viewport.
            let lefts: number[] = [];
            let setX: ((x: number) => void)[] = [];
            let wrapX = (x: number) => x;

            const measure = () => {
                const cards = Array.from(track.children) as HTMLElement[];
                if (cards.length === 0) return;
                gsap.set(cards, { x: 0 });
                // Rects for sub-pixel precision (offsetLeft rounds, and the
                // error would show as a seam), divided back out of AppShell's
                // miniature scale in case this runs while the info view is open.
                const trackRect = track.getBoundingClientRect();
                const scale = trackRect.width / track.offsetWidth || 1;
                const rects = cards.map((card) => card.getBoundingClientRect());
                lefts = rects.map((rect) => (rect.left - trackRect.left) / scale);
                const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
                const last = rects.length - 1;
                // From the first card's left to where it comes round again: the
                // first card's margin is in `lefts`, not in the period.
                const loopLength = lefts[last] + rects[last].width / scale + gap - lefts[0];
                const reach = Math.max(...rects.map((rect) => rect.width)) / scale + gap;
                loopLengthRef.current = loopLength;
                wrapX = gsap.utils.wrap(-reach, loopLength - reach);
                setX = cards.map((card) => gsap.quickSetter(card, "x", "px") as (x: number) => void);
            };

            // One infinite tween still owns the playhead, so drag, wheel, snaps
            // and auto-play scrub it exactly as before. It tweens a progress
            // rather than a pixel distance, so a resize that changes the loop's
            // length needs no new tween.
            const proxy = { progress: 0 };
            const render = () => {
                const offset = -proxy.progress * loopLengthRef.current;
                for (let i = 0; i < lefts.length; i++) {
                    setX[i](wrapX(lefts[i] + offset) - lefts[i]);
                }
            };

            const tl = gsap.to(proxy, {
                progress: 1,
                duration: 400, // Speed control
                repeat: -1,
                ease: "none",
                paused: true,
                onUpdate: render,
            });

            timelineRef.current = tl as unknown as gsap.core.Timeline;

            measure();
            // Start far into the timeline to allow scrolling backwards
            // immediately without hitting 0. The wrap makes the value invisible.
            tl.totalTime(tl.duration() * 100);
            render();

            // Card widths follow the viewport (90vw below md).
            resizeObserver = new ResizeObserver(() => {
                measure();
                render();
            });
            resizeObserver.observe(track);

            // Draggable Integration
            Draggable.create(document.createElement("div"), {
                trigger: containerRef.current,
                type: "x",
                inertia: true,
                onPress: () => {
                    isInteractingRef.current = true;
                    // Pause marquee on interaction
                    pauseMarquee();
                },
                onDragStart: () => {
                    // Close active item only when dragging actually starts
                    setActive(null);
                    if (snapTweenRef.current) snapTweenRef.current.kill();
                },
                onDrag: function () {
                    snapTweenRef.current?.kill();
                    tl.totalTime(tl.totalTime() - timeDelta(tl, this.deltaX, loopLengthRef.current));
                    // Reset timer on drag
                    if (timeoutRef.current) clearTimeout(timeoutRef.current);
                },
                onRelease: () => {
                    // We wait for throw to complete if inertia is active
                },
                // A tap fires onPress -> onRelease -> onClick and never
                // onDragStart/onDragEnd, so this is the only exit that can clear
                // the press flag for a press with no movement. Without it a
                // single tap on a card — the trigger is the whole section, so
                // that includes every card — leaves isInteractingRef true for
                // the rest of the session, which silently disables wheel
                // snapping (gated below) and stops the marquee ever resuming.
                //
                // Not onRelease: that fires before an inertia throw is set up,
                // so clearing there would open both gates mid-throw.
                onClick: () => {
                    isInteractingRef.current = false;
                    playMarquee();
                },
                onThrowUpdate: function () {
                    tl.totalTime(tl.totalTime() - timeDelta(tl, this.deltaX, loopLengthRef.current));
                },
                onThrowComplete: () => {
                    isInteractingRef.current = false;
                    if (snapToNearestCenterRef.current) snapToNearestCenterRef.current();
                    playMarquee();
                },
                // If user just clicks/taps without throwing
                onDragEnd: function () {
                    if (!this.isThrowing) {
                        isInteractingRef.current = false;
                        if (snapToNearestCenterRef.current) snapToNearestCenterRef.current();
                        playMarquee();
                    }
                }
            });

            // Start the marquee after delay
            playMarquee();

            // Setup an update event on the Draggable to track center element during drag
            if (snapToNearestCenterRef.current) snapToNearestCenterRef.current();

            // We can add an interval to constantly check the center index while interacting,
            // or we use the ModifiersPlugin ticker. Let's hook into gsap ticker when interacting
            // (Removed centerIndex state updating logic as it is no longer needed)

        }, containerRef);

        return () => {
            resizeObserver?.disconnect();
            ctx.revert();
            // quickSetter writes aren't recorded by the context, so its revert
            // leaves the cards where they were.
            gsap.set(track.children, { clearProps: "transform" });
            if (timeoutRef.current) clearTimeout(timeoutRef.current);
        };
    }, [playMarquee, pauseMarquee, setActive, projects]);

    useEffect(() => {
        const handleWheel = (e: WheelEvent) => {

            // Stand down entirely while the info view is open. This has to come
            // *before* preventDefault, or the info panel's own scroll container
            // never receives the event and can't be scrolled with a trackpad.
            if (infoOpen) return;

            // Zoom is not ours to take. Browser zoom — ctrl+wheel, and the
            // trackpad pinch that Chrome and Safari synthesise as a ctrl+wheel
            // event — arrives here as an ordinary cancelable WheelEvent, and
            // this listener is on `window` with `{ passive: false }`. Without
            // this guard, preventDefault below would kill zoom across the entire
            // page and scrub the marquee instead: a WCAG 1.4.4 failure, and the
            // reason it has to come *before* preventDefault rather than merely
            // before the scrub. metaKey for the Firefox/macOS binding.
            if (e.ctrlKey || e.metaKey) return;

            // The slider owns the wheel across the whole viewport: prevent the
            // page from scrolling, rubber-banding, or triggering swipe-to-go-back.
            e.preventDefault();

            // The outer guard used to repeat the inner one; only the close
            // matters. Read through the ref so this listener no longer depends on
            // activeIndex and stops being torn down on every card toggle.
            if (activeIndexRef.current !== null) setActive(null);

            if (!timelineRef.current) return;

            const delta = e.deltaX || e.deltaY;
            const loopLength = loopLengthRef.current;

            if (loopLength === 0) return;

            snapTweenRef.current?.kill();
            resetInactivityTimer();

            // The one input that adds rather than subtracts: a downward /
            // rightward scroll advances the marquee the way a leftward drag does.
            const tl = timelineRef.current;
            tl.totalTime(tl.totalTime() + timeDelta(tl, delta, loopLength));

            if (wheelTimeoutRef.current) clearTimeout(wheelTimeoutRef.current);
            wheelTimeoutRef.current = setTimeout(() => {
                if (snapToNearestCenterRef.current && !isInteractingRef.current) {
                    snapToNearestCenterRef.current();
                }
            }, 100);
        };

        window.addEventListener("wheel", handleWheel, { passive: false });

        return () => {
            window.removeEventListener("wheel", handleWheel);
        };
        // infoOpen stays a real dependency rather than another ref: the listener
        // is then re-created in the same commit that flips it, so there is no
        // window in which a stale value could preventDefault over the opening
        // panel. See the guard at the top of the handler.
    }, [setActive, resetInactivityTimer, infoOpen]);

    // Freeze the carousel wherever it stands while the info view is open, so the
    // miniature is a snapshot of the moment it was opened rather than a marquee
    // that drifts on behind the text. pauseMarquee hard-stops (pause() +
    // timeScale 0); playMarquee restarts the 30s inactivity countdown.
    useEffect(() => {
        if (infoOpen) {
            pauseMarquee();
        } else {
            playMarquee();
        }
    }, [infoOpen, pauseMarquee, playMarquee]);

    // Tripled so the seamless wrap has identical content either side of the seam.
    // Each case once, unless there are too few to span the viewport plus the
    // card waiting off each edge; then repeated whole. A repeat is a separate
    // card at a different position, never swapped in for one on screen, so it
    // costs elements but not the seamlessness.
    const items = useMemo(() => {
        if (projects.length === 0) return [];
        const copies = Math.ceil(MIN_CARDS / projects.length);
        return Array.from({ length: copies }, () => projects).flat();
    }, [projects]);

    return {
        containerRef,
        trackRef,
        items,
        activeIndex,
        handleItemToggle,
        resetInactivityTimer,
    };
}
