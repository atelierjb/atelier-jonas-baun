"use client";

import {
    useCallback,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
    type ReactNode,
} from "react";
import gsap from "gsap";
import { useInfo } from "./InfoContext";
import { prefersReducedMotion } from "@/lib/reducedMotion";

/**
 * Same value as `--radius-card` in globals.css — keep them in sync. A number
 * here because it is divided by the live scale (see `apply`).
 */
const RADIUS = 8;

/**
 * Scales the whole site down into a miniature when the info view opens, and
 * back up when it closes.
 *
 *   scrollRoot   fixed, full screen. Scrolls (with padding) only while open.
 *   └── frame    full screen when closed; a small box at the screen's aspect ratio when open.
 *       ├── shadow   the miniature's drop shadow (not scaled, so it stays crisp)
 *       ├── shell    the site itself, always screen-sized, scaled down by GSAP
 *       └── close    a button over the miniature, only while open
 *   └── panel        the InfoPanel: below the miniature on phones, beside it from md
 *
 * Two rules make it work:
 * 1. The shell is sized in viewport units, not by the frame, so resizing the
 *    frame never reflows the site: the marquee's measurements stay valid and the
 *    videos keep playing.
 * 2. The shell sits inside the scrolling content, so on phones the miniature
 *    scrolls with the text natively (no scroll listeners). From md it is sticky,
 *    so it stays in its corner while the text scrolls.
 *
 * `panel` arrives from the server layout as a ready element, so this
 * component's re-renders never re-render the panel.
 */
export default function InfoShell({ children, panel }: { children: ReactNode; panel: ReactNode }) {
    const { open, close, registerCapture } = useInfo();

    const scrollRootRef = useRef<HTMLDivElement>(null);
    const frameRef = useRef<HTMLDivElement>(null);
    const shellRef = useRef<HTMLDivElement>(null);
    const shadowRef = useRef<HTMLDivElement>(null);

    // Where the miniature visually was before the current change, so the
    // animation can start from there.
    const prevRectRef = useRef<DOMRect | null>(null);
    const lastFitRef = useRef<string | null>(null);
    const mountedRef = useRef(false);

    // The screen size, which gives the miniature the screen's aspect ratio, so
    // one scale factor fits both axes. Null until mounted, so server and client
    // render the same.
    const [viewport, setViewport] = useState<{ w: number; h: number } | null>(null);

    useEffect(() => {
        let raf = 0;
        const measure = () =>
            setViewport({ w: window.innerWidth, h: window.innerHeight });
        const schedule = () => {
            cancelAnimationFrame(raf);
            raf = requestAnimationFrame(measure);
        };
        measure();
        window.addEventListener("resize", schedule);
        return () => {
            cancelAnimationFrame(raf);
            window.removeEventListener("resize", schedule);
        };
    }, []);

    // Record the "before" position when a toggle is requested (InfoContext calls
    // this just before flipping `open`). Measures the shell, not the frame: mid-
    // animation the frame has already jumped to its new size, while the shell's
    // rect shows where the miniature really is, so an interrupted toggle reverses
    // smoothly.
    useEffect(
        () =>
            registerCapture(() => {
                prevRectRef.current =
                    shellRef.current?.getBoundingClientRect() ?? null;
            }),
        [registerCapture]
    );

    const apply = useCallback(
        (animate: boolean) => {
            const shell = shellRef.current;
            const frame = frameRef.current;
            const shadow = shadowRef.current;
            if (!shell || !frame) return;

            // Closing while scrolled: reset scroll first, so the site doesn't
            // land at the scrolled position.
            if (!open && scrollRootRef.current) scrollRootRef.current.scrollTop = 0;

            const next = frame.getBoundingClientRect();
            if (next.width === 0 || next.height === 0) return;

            const toScale = next.width / window.innerWidth;
            // The miniature's squircle corners (the `data-squircle` mask in
            // globals.css), divided by the scale so they *render* at RADIUS.
            // On the shell, not the frame: the frame jumps to its new size
            // instantly. The mask is only switched on while open or
            // animating: at rest the full-size site carries no mask.
            const toRadius = open ? RADIUS / toScale : 0;

            // Skip re-fits when nothing changed (ResizeObserver also fires once
            // on observe, which would otherwise kill the opening animation).
            // innerWidth is included because the scale is divided by it.
            const signature = `${open}|${next.width}|${next.height}|${window.innerWidth}`;
            if (!animate && lastFitRef.current === signature) return;
            lastFitRef.current = signature;

            const duration = animate && !prefersReducedMotion() ? 0.6 : 0;
            const prev = prevRectRef.current;

            const to: gsap.TweenVars = {
                x: 0,
                y: 0,
                scale: toScale,
                "--squircle-radius": `${toRadius}px`,
                transformOrigin: "0 0",
                overwrite: "auto",
            };

            const scrollRoot = scrollRootRef.current;

            if (duration === 0 || !prev) {
                gsap.set(shell, to);
                gsap.set(shadow, { opacity: open ? 1 : 0 });
                if (open) {
                    shell.dataset.squircle = "";
                } else {
                    delete shell.dataset.squircle;
                    gsap.set(shell, { clearProps: "transform,willChange" });
                }
                // Settled, so hand scrolling back to the classes (this also
                // clears a lock left by an interrupted animation).
                if (scrollRoot) gsap.set(scrollRoot, { clearProps: "overflow" });
                return;
            }

            const fromScale = prev.width / window.innerWidth;

            // No scrolling while animating: Safari otherwise flashes scrollbars,
            // measuring the shell's unscaled size mid-animation.
            if (scrollRoot) gsap.set(scrollRoot, { overflow: "hidden" });

            shell.dataset.squircle = "";

            // Start exactly where the miniature visually was, end where it now
            // belongs. One path covers open, close and resize.
            gsap.fromTo(
                shell,
                {
                    x: prev.left - next.left,
                    y: prev.top - next.top,
                    scale: fromScale,
                    // The radius it actually has right now (matters when interrupted).
                    "--squircle-radius": shell.style.getPropertyValue("--squircle-radius") || "0px",
                    transformOrigin: "0 0",
                },
                {
                    ...to,
                    duration,
                    ease: "expo.inOut",
                    // will-change only while animating: a permanently promoted
                    // layer full of videos costs real memory.
                    onStart: () => {
                        gsap.set(shell, { willChange: "transform" });
                    },
                    onComplete: () => {
                        gsap.set(shell, {
                            clearProps: open ? "willChange" : "transform,willChange",
                        });
                        if (!open) delete shell.dataset.squircle;
                        if (scrollRoot) {
                            gsap.set(scrollRoot, { clearProps: "overflow" });
                        }
                    },
                }
            );

            gsap.to(shadow, {
                opacity: open ? 1 : 0,
                duration,
                ease: "expo.inOut",
                overwrite: "auto",
            });
        },
        [open]
    );

    // Animate on toggle (not on the first, closed mount).
    useLayoutEffect(() => {
        if (!mountedRef.current) {
            mountedRef.current = true;
            if (!open) return;
        }
        apply(true);
    }, [open, apply]);

    // While open, re-fit without animating when the frame changes size.
    // ResizeObserver (not only `resize`), so it measures after React has applied
    // the new aspect ratio.
    useEffect(() => {
        if (!open) return;
        const frame = frameRef.current;
        if (!frame) return;

        let raf = 0;
        const schedule = () => {
            cancelAnimationFrame(raf);
            raf = requestAnimationFrame(() => apply(false));
        };

        const observer = new ResizeObserver(schedule);
        observer.observe(frame);
        window.addEventListener("resize", schedule);

        return () => {
            cancelAnimationFrame(raf);
            observer.disconnect();
            window.removeEventListener("resize", schedule);
        };
    }, [open, apply]);

    // Move focus into the scroll root on open, so arrow keys and PageDown scroll
    // the panel (the page itself never scrolls). On close, hand it back to the
    // toggle — but only if focus is still here.
    useEffect(() => {
        const scrollRoot = scrollRootRef.current;
        if (!scrollRoot) return;

        if (open) {
            scrollRoot.focus({ preventScroll: true });
        } else if (document.activeElement === scrollRoot) {
            document.querySelector<HTMLElement>("#info-toggle")?.focus();
        }
    }, [open]);

    return (
        <div
            ref={scrollRootRef}
            // Focusable only while open; -1 (not removed) adds no tab stop when closed.
            tabIndex={open ? 0 : -1}
            // - bg-surface is always on: the growing shell covers it on close, so
            //   it never flips colour mid-animation.
            // - md: a 4-column grid (miniature | gap | text text), echoing an
            //   open card. `items-start` stops the grid stretching the miniature
            //   to the text's height, which would break its aspect ratio.
            // - focus:outline-none: focused only so keys reach it; a ring here
            //   would trace the whole screen edge.
            className={`fixed inset-0 bg-surface no-scrollbar focus:outline-none ${open
                ? "overflow-x-hidden overflow-y-auto overscroll-contain p-5 md:grid md:grid-cols-4 md:items-start md:gap-5"
                : "overflow-hidden"
                }`}
        >
            <div
                ref={frameRef}
                // Open on md: exactly the width of an open card's thumbnail (one
                // of its 3 columns, minus the card's padding and gaps = 5rem).
                // Paints nothing itself, since it jumps size while the shell
                // animates. z-10 keeps the growing shell above the panel on close.
                // top-0: a sticky offset is counted from inside the scroll root's p-5.
                className={`relative z-10 ${open
                    ? "md:sticky md:top-0 w-[10vw] md:w-[calc((min(90vw,700px)-5rem)/3)]"
                    : "w-screen h-dvh sm:h-screen"
                    }`}
                style={
                    open && viewport
                        ? { aspectRatio: `${viewport.w} / ${viewport.h}` }
                        : undefined
                }
            >
                {/* Hover lift (as on the cards), only while open. On this inner box, not the frame:
                    apply() measures the frame, and a hover scale would skew that.
                    The close button lives inside so :hover/:active still apply. */}
                <div
                    className={`absolute inset-0 ${open
                        ? "transition-transform duration-200 ease-out-quad hover:scale-101 active:scale-99 active:duration-150"
                        : ""
                        }`}
                >
                    <div
                        ref={shadowRef}
                        aria-hidden="true"
                        className="absolute inset-0 rounded-card shadow-card opacity-0 pointer-events-none"
                    />

                    {/* The site. Screen-sized and clipped, so nothing taller than
                        the screen shows when scaled. `inert` + pointer-events-none
                        make the miniature non-interactive (inert alone needs
                        Safari 15.5+). bg-page lives here so the page colour scales
                        with the content and the rounded corners clip something. */}
                    <div
                        ref={shellRef}
                        inert={open}
                        className={`absolute top-0 left-0 w-screen h-dvh sm:h-screen overflow-hidden bg-page ${open ? "pointer-events-none" : ""
                            }`}
                        style={{ transformOrigin: "0 0" }}
                    >
                        {children}
                    </div>

                    {open && (
                        <button
                            type="button"
                            onClick={close}
                            aria-label="Close information"
                            className="absolute inset-0 z-10 cursor-pointer appearance-none bg-transparent border-none outline-none rounded-card focus-visible:ring-1 focus-visible:ring-current"
                        />
                    )}
                </div>
            </div>

            {panel}
        </div>
    );
}
