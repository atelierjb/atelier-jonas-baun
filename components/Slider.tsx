"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import { Draggable, InertiaPlugin } from "gsap/all";
import SliderItem from "./SliderItem";
import { useInfo } from "./InfoContext";
import { prefersReducedMotion } from "@/lib/prefersReducedMotion";
import projects from "../data/projects.json";

if (typeof window !== "undefined") {
    gsap.registerPlugin(Draggable, InertiaPlugin);
}

export default function Slider() {
    const { open: infoOpen } = useInfo();
    const containerRef = useRef<HTMLDivElement>(null);
    const trackRef = useRef<HTMLDivElement>(null);
    const timelineRef = useRef<gsap.core.Timeline | null>(null);

    const [activeIndex, setActiveIndex] = useState<number | null>(null);
    const activeIndexRef = useRef<number | null>(activeIndex);
    useEffect(() => {
        activeIndexRef.current = activeIndex;
    }, [activeIndex]);

    const timeoutRef = useRef<NodeJS.Timeout | null>(null);
    const isInteractingRef = useRef<boolean>(false);
    const snapTweenRef = useRef<gsap.core.Tween | null>(null);
    const wheelTimeoutRef = useRef<NodeJS.Timeout | null>(null);
    const snapToNearestCenterRef = useRef<(() => void) | null>(null);
    const loopLengthRef = useRef<number>(0);
    const [isClient, setIsClient] = useState(false);
    const [orderedProjects, setOrderedProjects] = useState(projects);

    useEffect(() => {
        setIsClient(true);
    }, []);

    useEffect(() => {
        snapToNearestCenterRef.current = () => {
            if (typeof window === "undefined" || window.innerWidth >= 768 || activeIndex !== null || !trackRef.current || !timelineRef.current || !containerRef.current) return;

            let minDistance = Infinity;
            let bestDeltaX = 0;

            const containerRect = containerRef.current.getBoundingClientRect();
            const containerCenter = containerRect.left + containerRect.width / 2;

            const items = Array.from(trackRef.current.children) as HTMLElement[];

            items.forEach((item) => {
                const itemRect = item.getBoundingClientRect();
                const itemCenter = itemRect.left + itemRect.width / 2;
                const distance = Math.abs(containerCenter - itemCenter);

                if (distance < minDistance) {
                    minDistance = distance;
                    bestDeltaX = containerCenter - itemCenter;
                }
            });

            if (minDistance < Infinity && minDistance > 2) {
                // Determine future center via delta
                const tl = timelineRef.current;
                const loopLength = loopLengthRef.current;
                const p = (bestDeltaX / loopLength) * tl.duration();

                // Update the center index manually based on the target time
                const itemsList = Array.from(trackRef.current.children) as HTMLElement[];
                let closestDist = Infinity;
                itemsList.forEach((item) => {
                    const r = item.getBoundingClientRect();
                    const c = r.left + r.width / 2;
                    // We simply add bestDeltaX as that's the distance the container will travel
                    const d = Math.abs(containerCenter - (c + bestDeltaX));
                    if (d < closestDist) {
                        closestDist = d;
                    }
                });

                const proxy = { time: tl.totalTime() };

                if (snapTweenRef.current) {
                    snapTweenRef.current.kill();
                }

                snapTweenRef.current = gsap.to(proxy, {
                    time: tl.totalTime() - p,
                    duration: 0.4,
                    ease: "power2.out",
                    onUpdate: () => {
                        tl.totalTime(proxy.time);
                    }
                });
            }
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

    const pauseMarquee = useCallback((immediate = false) => {
        if (timeoutRef.current) clearTimeout(timeoutRef.current);

        if (timelineRef.current) {
            if (immediate) {
                timelineRef.current.pause();
                gsap.set(timelineRef.current, { timeScale: 0 });
            } else {
                gsap.to(timelineRef.current, {
                    timeScale: 0,
                    duration: 0.5,
                    ease: "power2.out",
                    onComplete: () => {
                        timelineRef.current?.pause();
                    }
                });
            }
        }
    }, []);

    const resetInactivityTimer = useCallback(() => {
        pauseMarquee(true);
        playMarquee();
    }, [pauseMarquee, playMarquee]);


    const handleItemToggle = useCallback((index: number) => {
        if (activeIndex === index) {
            setActiveIndex(null);
            playMarquee();
        } else {
            setActiveIndex(index);
            pauseMarquee(true);

            if (typeof window !== "undefined" && window.innerWidth < 768 && trackRef.current && timelineRef.current && containerRef.current) {
                const item = trackRef.current.children[index] as HTMLElement;
                if (item) {
                    const containerRect = containerRef.current.getBoundingClientRect();
                    const itemRect = item.getBoundingClientRect();

                    const itemCenter = itemRect.left + itemRect.width / 2;
                    const containerCenter = containerRect.left + containerRect.width / 2;
                    const deltaX = containerCenter - itemCenter;

                    const tl = timelineRef.current;
                    const loopLength = loopLengthRef.current;
                    const p = (deltaX / loopLength) * tl.duration();

                    const proxy = { time: tl.totalTime() };

                    if (snapTweenRef.current) {
                        snapTweenRef.current.kill();
                    }

                    snapTweenRef.current = gsap.to(proxy, {
                        time: tl.totalTime() - p,
                        duration: 0.6,
                        ease: "expo.out",
                        onUpdate: () => {
                            tl.totalTime(proxy.time);
                        }
                    });
                }
            }
        }
    }, [activeIndex, pauseMarquee, playMarquee]);

    useEffect(() => {
        if (!isClient || !trackRef.current) return;

        const ctx = gsap.context(() => {
            const track = trackRef.current!;
            const totalWidth = track.scrollWidth;
            const loopLength = totalWidth / 3;
            loopLengthRef.current = loopLength;

            // Simple horizontal loop using a single tween and modifiers
            const tl = gsap.to(track, {
                x: `-=${loopLength}`,
                duration: 400, // Speed control
                repeat: -1,
                ease: "none",
                paused: true,
                modifiers: {
                    x: gsap.utils.unitize(gsap.utils.wrap(0, -loopLength))
                }
            });

            timelineRef.current = tl as unknown as gsap.core.Timeline;

            // Start far into the timeline to allow scrolling backwards immediately without hitting 0
            // The modifiers handles the visual wrapping, so the large time value is fine.
            tl.totalTime(tl.duration() * 100);

            // Draggable Integration
            Draggable.create(document.createElement("div"), {
                trigger: containerRef.current,
                type: "x",
                inertia: true,
                onPress: () => {
                    isInteractingRef.current = true;
                    // Pause marquee on interaction
                    pauseMarquee(true);
                },
                onDragStart: () => {
                    // Close active item only when dragging actually starts
                    setActiveIndex(null);
                    if (snapTweenRef.current) snapTweenRef.current.kill();
                },
                onDrag: function () {
                    if (snapTweenRef.current) snapTweenRef.current.kill();
                    const time = tl.totalTime();
                    const p = (this.deltaX / loopLength) * tl.duration();
                    tl.totalTime(time - p);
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
                    const time = tl.totalTime();
                    const p = (this.deltaX / loopLength) * tl.duration();
                    tl.totalTime(time - p);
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
            ctx.revert();
            if (timeoutRef.current) clearTimeout(timeoutRef.current);
        };
    }, [isClient, playMarquee, pauseMarquee, orderedProjects]); // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => {
        const handleWheel = (e: WheelEvent) => {

            // Stand down entirely while the info view is open. This has to come
            // *before* preventDefault, or the info panel's own scroll container
            // never receives the event and can't be scrolled with a trackpad.
            if (infoOpen) return;

            // The slider owns the wheel across the whole viewport: prevent the
            // page from scrolling, rubber-banding, or triggering swipe-to-go-back.
            e.preventDefault();

            if (!timelineRef.current || activeIndex !== null) {
                if (activeIndex !== null) {
                    setActiveIndex(null);
                }
            }

            if (!timelineRef.current) return;

            const delta = e.deltaX || e.deltaY;
            const loopLength = loopLengthRef.current;

            if (loopLength === 0) return;

            if (snapTweenRef.current) snapTweenRef.current.kill();
            resetInactivityTimer();

            const tl = timelineRef.current;
            const time = tl.totalTime();
            const p = (delta / loopLength) * tl.duration();

            tl.totalTime(time + p);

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
    }, [activeIndex, resetInactivityTimer, infoOpen]);

    // Freeze the carousel wherever it stands while the info view is open, so the
    // miniature is a snapshot of the moment it was opened rather than a marquee
    // that drifts on behind the text. pauseMarquee(true) hard-stops (pause() +
    // timeScale 0); playMarquee restarts the 30s inactivity countdown.
    useEffect(() => {
        if (infoOpen) {
            pauseMarquee(true);
        } else {
            playMarquee();
        }
    }, [infoOpen, pauseMarquee, playMarquee]);

    const displayItems = [...orderedProjects, ...orderedProjects, ...orderedProjects];

    return (
        <section
            id="slider-section"
            className="w-full overflow-hidden pb-5 cursor-grab active:cursor-grabbing opacity-0"
            ref={containerRef}

            onMouseMove={resetInactivityTimer}
        >
            <div
                ref={trackRef}
                className="flex whitespace-nowrap gap-2 w-max"
            >
                {displayItems.map((project, index) => (
                    <SliderItem
                        key={`${project.id}-${index}`}
                        project={project}
                        isOpen={activeIndex === index}
                        onToggle={() => handleItemToggle(index)}
                    />
                ))}
            </div>
        </section>
    );
}