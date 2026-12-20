"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { Draggable, InertiaPlugin } from "gsap/all";
import { useInfo } from "../info/InfoContext";
import { reportMarqueeProgress } from "@/lib/marqueeProgress";
import { prefersReducedMotion } from "@/lib/reducedMotion";

if (typeof window !== "undefined") {
    gsap.registerPlugin(Draggable, InertiaPlugin);
}

/**
 * Fewest cards the loop may hold. A card can only wrap unseen if the loop is
 * at least the viewport plus a card long, so with fewer cases they repeat.
 */
const MIN_CARDS = 10;

/** The page gutter in pixels (Tailwind's `5`), kept beside a card moved into view. */
const GUTTER = 20;

/** How far a wheel gesture must travel, in pixels, before it closes an open card. */
const WHEEL_CLOSES_AFTER = 10;

/** Below `md`, where the marquee rests with a card centred. */
const isPhone = () => window.innerWidth < 768;

// ---------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------

/** Viewport-x of an element's horizontal centre. */
function centerOf(el: Element): number {
    const r = el.getBoundingClientRect();
    return r.left + r.width / 2;
}

/** How far the track must travel for `el` to sit centred in `container`. */
function deltaToCenter(container: Element, el: Element): number {
    return centerOf(container) - centerOf(el);
}

/** The shortest distance the track must travel for all of `el` to show, a gutter from the edge. */
function deltaIntoView(container: Element, el: Element): number {
    const view = container.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const left = gsap.utils.clamp(view.left + GUTTER, view.right - GUTTER - r.width, r.left);
    return left - r.left;
}

/** The child of `track` nearest the centre of `container`, as the distance it must travel. */
function nearestChildDelta(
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
 * A throw of `travel` pixels, adjusted so that it ends with a card centred. The
 * cards wrap around, so distances are measured around the loop.
 */
function travelToCenter(container: Element, track: Element, travel: number, loopLength: number): number {
    const containerCenter = centerOf(container);
    const wrap = gsap.utils.wrap(-loopLength / 2, loopLength / 2);
    const offsets = Array.from(track.children, (card) => wrap(centerOf(card) + travel - containerCenter));
    return travel - offsets.reduce((best, offset) => (Math.abs(offset) < Math.abs(best) ? offset : best));
}

/**
 * A distance in pixels, as a distance on the timeline. One loop of travel is
 * one `duration` of timeline, so every input — drag, wheel, snaps — converts
 * through this. Drag and the snaps subtract the result; the wheel adds it.
 */
function timeDelta(
    tl: gsap.core.Animation,
    deltaX: number,
    loopLength: number
): number {
    return (deltaX / loopLength) * tl.duration();
}

/** True while `scrubTween` writes the playhead: the marquee is moving itself, not being scrolled. */
let isScrubbing = false;

/**
 * Animate the playhead to `toTime`. GSAP can't tween `totalTime` directly, so
 * this tweens a proxy and writes the playhead on each update. A duration of 0
 * (reduced motion) jumps there.
 */
function scrubTween(
    tl: gsap.core.Animation,
    toTime: number,
    vars: gsap.TweenVars
): gsap.core.Tween | null {
    const write = (time: number) => {
        isScrubbing = true;
        tl.totalTime(time);
        isScrubbing = false;
    };
    if (vars.duration === 0) {
        write(toTime);
        return null;
    }
    const proxy = { time: tl.totalTime() };
    return gsap.to(proxy, {
        ...vars,
        time: toTime,
        onUpdate: () => write(proxy.time),
    });
}

// ---------------------------------------------------------------------------
// The hook
// ---------------------------------------------------------------------------

/**
 * The marquee: one infinite GSAP tween that every input scrubs.
 *
 * Auto-play, drag, wheel and the open/close snap are all inputs to the same
 * playhead: each converts a pixel distance to a time distance (`timeDelta`)
 * and moves `tl.totalTime()`.
 *
 * Values that GSAP callbacks read live in refs (`activeIndexRef`,
 * `isInteractingRef`), because the callbacks are created once and would
 * otherwise see stale state.
 */
export function useMarquee<T extends { id: string }>(projects: T[]) {
    const { open: infoOpen } = useInfo();
    const containerRef = useRef<HTMLDivElement>(null);
    const trackRef = useRef<HTMLDivElement>(null);
    const timelineRef = useRef<gsap.core.Timeline | null>(null);

    const [activeIndex, setActiveIndex] = useState<number | null>(null);
    const activeIndexRef = useRef<number | null>(activeIndex);

    // Set by the open card: records where it is now, so it animates shut from
    // there. It may have moved since it opened.
    const captureOpenCardRef = useRef<(() => void) | null>(null);

    // Always set the open card through this, so the ref is never a render
    // behind and the card closing is captured first.
    const setActive = useCallback((next: number | null) => {
        captureOpenCardRef.current?.();
        activeIndexRef.current = next;
        setActiveIndex(next);
    }, []);

    const timeoutRef = useRef<NodeJS.Timeout | null>(null);
    const isInteractingRef = useRef<boolean>(false);
    const snapTweenRef = useRef<gsap.core.Tween | null>(null);
    const wheelTimeoutRef = useRef<NodeJS.Timeout | null>(null);
    const snapToNearestCenterRef = useRef<(() => void) | null>(null);
    const loopLengthRef = useRef<number>(0);

    // Phones only: after a drag or scroll, centre the nearest card. (A throw
    // already lands on one; see `end` below.)
    useEffect(() => {
        snapToNearestCenterRef.current = () => {
            if (!isPhone() || activeIndex !== null || !trackRef.current || !timelineRef.current || !containerRef.current) return;

            const nearest = nearestChildDelta(containerRef.current, trackRef.current);

            // Within 2px it is already centred; snapping would fight the drag.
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

    // Start auto-play after 30s without interaction (never under reduced motion).
    const playMarquee = useCallback(() => {
        if (timeoutRef.current) clearTimeout(timeoutRef.current);

        if (prefersReducedMotion()) return;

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
            }, 30000);
        }
    }, []);

    const pauseMarquee = useCallback(() => {
        if (timeoutRef.current) clearTimeout(timeoutRef.current);
        if (!timelineRef.current) return;

        // Kill a running ease-in first. Left alone, it finishes after this
        // pause and sets timeScale back to 1, so the next auto-play would
        // start at full speed instead of easing in.
        gsap.killTweensOf(timelineRef.current);
        timelineRef.current.pause();
        gsap.set(timelineRef.current, { timeScale: 0 });
    }, []);

    // Throttled to once per 250ms: these run on every mousemove and wheel event.
    const lastResetRef = useRef(0);
    const isThrottled = useCallback(() => {
        const now = performance.now();
        if (now - lastResetRef.current < 250) return true;
        lastResetRef.current = now;
        return false;
    }, []);

    // A wheel or Tab moves the marquee itself, so auto-play stops at once.
    const resetInactivityTimer = useCallback(() => {
        if (isThrottled() && timelineRef.current?.paused()) return;
        pauseMarquee();
        playMarquee();
    }, [isThrottled, pauseMarquee, playMarquee]);

    // The mouse only passes over it, so auto-play eases to a stop.
    const stoppingRef = useRef<gsap.core.Tween | null>(null);
    const handleMouseMove = useCallback(() => {
        if (isThrottled()) return;
        const tl = timelineRef.current;
        if (tl && !tl.paused() && !stoppingRef.current?.isActive()) {
            stoppingRef.current = gsap.to(tl, {
                timeScale: 0,
                duration: 0.3,
                ease: "power2.out",
                overwrite: true,
                onComplete: () => { tl.pause(); },
            });
        }
        playMarquee();
    }, [isThrottled, playMarquee]);

    // Stable (no deps), so every memoised card gets the same function.
    const handleItemToggle = useCallback((index: number) => {
        if (activeIndexRef.current === index) {
            setActive(null);
            playMarquee();
        } else {
            setActive(index);
            pauseMarquee();

            const container = containerRef.current;
            const item = trackRef.current?.children[index];
            const tl = timelineRef.current;
            if (!container || !item || !tl) return;

            // Phones centre the card being opened. Wider screens only move it
            // if part of it is off screen, in step with the card's own morph.
            const phone = isPhone();
            snapTweenRef.current?.kill();
            const deltaX = phone ? deltaToCenter(container, item) : deltaIntoView(container, item);
            if (deltaX === 0) return;

            snapTweenRef.current = scrubTween(tl, tl.totalTime() - timeDelta(tl, deltaX, loopLengthRef.current), {
                duration: prefersReducedMotion() ? 0 : 0.6,
                ease: phone ? "expo.out" : "expo.inOut",
            });
        }
    }, [setActive, pauseMarquee, playMarquee]);

    useEffect(() => {
        if (!trackRef.current) return;

        const track = trackRef.current;
        let resizeObserver: ResizeObserver | null = null;
        let disposed = false;

        const ctx = gsap.context((self) => {
            // Each card wraps on its own, a card-width past the left edge, so a
            // card only ever jumps while it is fully off screen. (Moving the
            // whole track over copies swapped every visible card for a copy
            // with a different, unloaded <video>.)
            let cards: HTMLElement[] = [];
            let lefts: number[] = [];
            let wrapX = (x: number) => x;

            // Measured, not assumed: card widths follow the viewport.
            const measure = () => {
                cards = Array.from(track.children) as HTMLElement[];
                if (cards.length === 0) return;
                // Plain writes here and in render(), not gsap.set or quickSetter:
                // GSAP reads each card's computed style the first time it
                // touches it, which forced a style recalc per card on load.
                cards.forEach((card) => { card.style.transform = ""; });
                // Rects (not offsetLeft, which rounds and leaves a seam), divided
                // by InfoShell's scale in case the info view is open.
                const trackRect = track.getBoundingClientRect();
                const scale = trackRect.width / track.offsetWidth || 1;
                const rects = cards.map((card) => card.getBoundingClientRect());
                lefts = rects.map((rect) => (rect.left - trackRect.left) / scale);
                const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
                const last = rects.length - 1;
                const loopLength = lefts[last] + rects[last].width / scale + gap - lefts[0];
                const reach = Math.max(...rects.map((rect) => rect.width)) / scale + gap;
                loopLengthRef.current = loopLength;
                wrapX = gsap.utils.wrap(-reach, loopLength - reach);
            };

            // The tween animates a 0→1 progress, not pixels, so a resize that
            // changes the loop length needs no new tween.
            const proxy = { progress: 0 };
            const render = () => {
                const offset = -proxy.progress * loopLengthRef.current;
                for (let i = 0; i < lefts.length; i++) {
                    cards[i].style.transform = `translate(${wrapX(lefts[i] + offset) - lefts[i]}px, 0px)`;
                }
                // Not auto-play (the only thing that runs the tween unpaused),
                // and not a move to a card: a visitor is scrolling or dragging.
                reportMarqueeProgress(proxy.progress, tl.paused() && !isScrubbing);
            };

            const tl = gsap.to(proxy, {
                progress: 1,
                duration: 400, // Auto-play speed: one loop per 400s.
                repeat: -1,
                ease: "none",
                paused: true,
                onUpdate: render,
            });

            timelineRef.current = tl as unknown as gsap.core.Timeline;

            measure();
            // Start far into the timeline so scrolling backwards never hits 0.
            tl.totalTime(tl.duration() * 100);
            render();

            resizeObserver = new ResizeObserver(() => {
                measure();
                render();
            });
            resizeObserver.observe(track);

            const handle = document.createElement("div"); // what Draggable moves; the cards follow it

            // Created once the browser is idle, not during startup: setting
            // it up measures the page (a forced reflow) on the load's critical
            // path. self.add keeps it in this context, so revert() kills it.
            const createDraggable = () => self.add(() => Draggable.create(handle, {
                trigger: containerRef.current,
                type: "x",
                // `end` is where a throw ends. On phones that is a centred card, so
                // it glides there in one movement. (Not Draggable's `snap`: with it,
                // a tap during a throw starts another, which broke the marquee.)
                inertia: {
                    resistance: 1000, // Draggable's default
                    x: {
                        velocity: "auto",
                        end: (endX: number) => {
                            if (!isPhone() || !containerRef.current) return endX;
                            const x = Number(gsap.getProperty(handle, "x"));
                            return x + travelToCenter(containerRef.current, track, endX - x, loopLengthRef.current);
                        },
                    },
                },
                onPress: () => {
                    isInteractingRef.current = true;
                    pauseMarquee();
                },
                onDragStart: () => {
                    // Close an open card only once a drag really starts.
                    setActive(null);
                    if (snapTweenRef.current) snapTweenRef.current.kill();
                },
                onDrag: function () {
                    snapTweenRef.current?.kill();
                    tl.totalTime(tl.totalTime() - timeDelta(tl, this.deltaX, loopLengthRef.current));
                    if (timeoutRef.current) clearTimeout(timeoutRef.current);
                },
                // A tap never fires onDragEnd, so this is what clears the press
                // flag after one. Without it, a single tap would stop auto-play
                // and wheel snapping for the rest of the visit.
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
                // A drag released without a throw.
                onDragEnd: function () {
                    if (!this.isThrowing) {
                        isInteractingRef.current = false;
                        if (snapToNearestCenterRef.current) snapToNearestCenterRef.current();
                        playMarquee();
                    }
                }
            }));
            // Safari has no requestIdleCallback.
            const whenIdle = (fn: () => void) =>
                "requestIdleCallback" in window ? requestIdleCallback(fn, { timeout: 500 }) : setTimeout(fn, 200);
            whenIdle(() => { if (!disposed) createDraggable(); });

            playMarquee();

            if (snapToNearestCenterRef.current) snapToNearestCenterRef.current();
        }, containerRef);

        return () => {
            disposed = true;
            resizeObserver?.disconnect();
            ctx.revert();
            // Plain writes aren't undone by ctx.revert().
            for (const card of Array.from(track.children) as HTMLElement[]) card.style.transform = "";
            if (timeoutRef.current) clearTimeout(timeoutRef.current);
        };
    }, [playMarquee, pauseMarquee, setActive, projects]);

    // Tabbing to a card off screen brings it into view. The browser would do that
    // by scrolling the container, which nothing scrolls back, so undo that.
    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        const resetScroll = () => { container.scrollLeft = 0; };

        const handleFocus = (e: FocusEvent) => {
            const target = e.target as HTMLElement;
            const tl = timelineRef.current;
            // Keyboard focus only: a click handles its own card.
            if (!tl || !target.matches(":focus-visible")) return;
            const card = Array.from(trackRef.current?.children ?? []).find((el) => el.contains(target));
            if (!card) return;

            resetScroll();
            snapTweenRef.current?.kill();
            resetInactivityTimer();
            const deltaX = deltaIntoView(container, card);
            if (deltaX === 0) return;
            snapTweenRef.current = scrubTween(tl, tl.totalTime() - timeDelta(tl, deltaX, loopLengthRef.current), {
                duration: prefersReducedMotion() ? 0 : 0.25,
                ease: "expo.out",
            });
        };

        container.addEventListener("scroll", resetScroll);
        container.addEventListener("focusin", handleFocus);
        return () => {
            container.removeEventListener("scroll", resetScroll);
            container.removeEventListener("focusin", handleFocus);
        };
    }, [resetInactivityTimer]);

    // Escape closes the open card, as it does the info view (which goes first).
    useEffect(() => {
        if (activeIndex === null || infoOpen) return;
        const handleKey = (e: KeyboardEvent) => {
            if (e.key !== "Escape") return;
            // The card's links go out of reach as it closes: keep focus on its button.
            const card = trackRef.current?.children[activeIndex];
            if (card?.contains(document.activeElement)) card.querySelector("button")?.focus();
            setActive(null);
            playMarquee();
        };
        window.addEventListener("keydown", handleKey);
        return () => window.removeEventListener("keydown", handleKey);
    }, [activeIndex, infoOpen, setActive, playMarquee]);

    // The marquee owns the wheel across the whole page.
    useEffect(() => {
        // How far the current wheel gesture has gone over an open card.
        let travel = 0;
        let lastWheel = 0;

        const handleWheel = (e: WheelEvent) => {
            // Both checks must come before preventDefault: the info panel needs
            // its own scrolling, and ctrl/cmd+wheel (and trackpad pinch) is
            // browser zoom, which must keep working.
            if (infoOpen) return;
            if (e.ctrlKey || e.metaKey) return;

            e.preventDefault();

            // The larger one: a vertical scroll on a trackpad drifts a little sideways.
            const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;

            // Scrolling closes an open card, but a finger brushing the trackpad doesn't.
            if (e.timeStamp - lastWheel > 150) travel = 0;
            lastWheel = e.timeStamp;
            if (activeIndexRef.current !== null) {
                travel += delta;
                if (Math.abs(travel) < WHEEL_CLOSES_AFTER) return;
                setActive(null);
            }
            travel = 0;

            if (!timelineRef.current) return;

            const loopLength = loopLengthRef.current;

            if (loopLength === 0) return;

            snapTweenRef.current?.kill();
            resetInactivityTimer();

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
    }, [setActive, resetInactivityTimer, infoOpen]);

    // Freeze while the info view is open, so the miniature is a still snapshot.
    useEffect(() => {
        if (infoOpen) {
            pauseMarquee();
        } else {
            playMarquee();
        }
    }, [infoOpen, pauseMarquee, playMarquee]);

    // Each case once, repeated whole if there are fewer than MIN_CARDS.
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
        captureOpenCardRef,
        handleItemToggle,
        handleMouseMove,
    };
}
