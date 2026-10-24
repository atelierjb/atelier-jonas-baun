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
import { prefersReducedMotion } from "@/lib/prefersReducedMotion";

/**
 * Mirrors `--radius-card` in globals.css, which the open SliderItem thumbnail
 * and this miniature both use. It stays a number here because the value gets
 * divided by the live scale to compensate the transform (see below), so it can
 * not be expressed as a class — keep the two in sync by hand.
 */
const RADIUS = 4;

/**
 * Scales the whole site down into a miniature and back.
 *
 * Layout:
 *
 *   scrollRoot   fixed inset-0. overflow-hidden closed, overflow-y-auto + p-5 open.
 *   └── frame    in flow. Viewport-sized closed; 22vw / md:28vw at viewport aspect open.
 *       ├── shadow   absolute inset-0, unscaled, childless, opacity 0 -> 1
 *       ├── shell    absolute, w-screen h-dvh, overflow-hidden, transformed
 *       └── close    absolute inset-0, only while open
 *   └── InfoPanel    below the frame on mobile, beside it on md
 *
 * Two invariants make this work:
 *
 * 1. **Resizing the frame cannot reflow the site.** The shell is positioned
 *    absolutely and sized in *viewport units*, so its box has no dependency on
 *    the frame's box. Slider's mount-measured `loopLength` stays valid, no
 *    breakpoints flip inside SliderItem, and no media element is ever
 *    reparented — which is why the videos keep playing across the toggle.
 *
 * 2. **The shell lives in the scrolled content**, so on mobile the miniature
 *    scrolls with the text for free. Driving a fixed element from a scroll
 *    listener would lag behind momentum scrolling on iOS.
 *
 * Because the shell's natural origin already *is* the frame's origin, the
 * resting transform is a bare scale — no translation.
 *
 * `panel` is the InfoPanel, built by the server layout with the info content
 * already in it. A slot rather than an `info` prop, so this file stays ignorant
 * of what the panel says — and because the element arrives once from the
 * server, its identity never changes, so this component's per-frame `viewport`
 * re-renders skip the panel's subtree outright.
 */
export default function AppShell({ children, panel }: { children: ReactNode; panel: ReactNode }) {
    const { open, close, registerCapture } = useInfo();

    const scrollRootRef = useRef<HTMLDivElement>(null);
    const frameRef = useRef<HTMLDivElement>(null);
    const shellRef = useRef<HTMLDivElement>(null);
    const shadowRef = useRef<HTMLDivElement>(null);

    // The frame's geometry as it was *before* the current state change, so the
    // transform can start from where the miniature visually was.
    const prevRectRef = useRef<DOMRect | null>(null);
    const lastFitRef = useRef<string | null>(null);
    const mountedRef = useRef(false);

    // Drives the frame's aspect ratio, which is what makes the mini a true
    // miniature: matching the viewport's ratio means one uniform scale factor
    // covers both axes, with nothing cropped or letterboxed. Starts null so
    // server and first client render agree.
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

    // React has no pre-commit hook, so the "before" measurement has to happen in
    // the event handler. Same trick SliderItem.handleToggle uses when it calls
    // Flip.getState before onToggle().
    // Measure the *shell*, not the frame. Both agree at rest, but the frame is a
    // layout box that snaps on the flip, so mid-tween it already sits at the
    // destination while the shell is still travelling. Capturing it there makes
    // an interrupted toggle restart from a place the shell never reached — it
    // jumps the rest of the way, then reverses. The shell's rect already carries
    // its live transform, so it reports where the miniature actually is. This is
    // what Flip.getState does for SliderItem, which is why interrupting a card
    // has always looked right.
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

            // Reset scroll *before* measuring. Closing while scrolled would
            // otherwise land the full-size site wherever the scroll happened to
            // be; the `prev` rect below keeps the motion visually continuous.
            if (!open && scrollRootRef.current) scrollRootRef.current.scrollTop = 0;

            const next = frame.getBoundingClientRect();
            if (next.width === 0 || next.height === 0) return;

            const toScale = next.width / window.innerWidth;
            // Compensate the radius for the scale so it *renders* at RADIUS.
            // It has to live on the scaled shell rather than the frame: the
            // frame snaps to mini size instantly while the shell tweens, so
            // clipping there would show a tiny window onto a full-size site for
            // the whole transition.
            const toRadius = open ? RADIUS / toScale : 0;

            // ResizeObserver fires an initial callback the moment observe() is
            // called, not only on a real resize. Without this guard it lands one
            // frame into the opening tween and kills it.
            //
            // `window.innerWidth` is in here because `toScale` is divided by it.
            // Above 778px the frame's width is pinned — min(90vw,700px) caps —
            // so a corner-drag that happens to preserve the viewport's aspect
            // ratio leaves both `next` dimensions untouched while the divisor
            // moves. Keyed on the frame alone, that resize would early-return
            // and the miniature would hold a stale scale, stopping being a 1:1
            // miniature until some later, non-proportional resize.
            const signature = `${open}|${next.width}|${next.height}|${window.innerWidth}`;
            if (!animate && lastFitRef.current === signature) return;
            lastFitRef.current = signature;

            const duration = animate && !prefersReducedMotion() ? 0.6 : 0;
            const prev = prevRectRef.current;

            const to: gsap.TweenVars = {
                x: 0,
                y: 0,
                scale: toScale,
                borderRadius: toRadius,
                transformOrigin: "0 0",
                overwrite: "auto",
            };

            const scrollRoot = scrollRootRef.current;

            if (duration === 0 || !prev) {
                gsap.set(shell, to);
                gsap.set(shadow, { opacity: open ? 1 : 0 });
                if (!open) {
                    gsap.set(shell, {
                        clearProps: "transform,borderRadius,willChange",
                    });
                }
                // Settled by definition, so hand scrolling back to the classes.
                // Also covers a resize interrupting a tween: overwrite kills it,
                // its onComplete never runs, and the lock would otherwise stick.
                if (scrollRoot) gsap.set(scrollRoot, { clearProps: "overflow" });
                return;
            }

            const fromScale = prev.width / window.innerWidth;

            // Lock scrolling for the life of the tween. Nothing is meant to be
            // scrollable until the miniature has landed, and mid-transition the
            // shell's *untransformed* box still sits at the frame's origin at
            // full size — inset by the scroll root's p-5, so it reads as exactly
            // 20px of overflow on each axis. Chromium measures the transformed
            // box and sees none, but Safari promotes the layer for the animation
            // (that is what the will-change below asks for) and bills the scroll
            // extent against the untransformed box, flashing both scrollbars for
            // the duration. Rather than depend on how a given engine accounts
            // for a composited layer, just make the container non-scrollable
            // while it cannot legitimately be scrolled.
            //
            // Safe to clip: the scroll root is fixed inset-0, so its padding box
            // is the viewport and anything hidden was off-screen anyway.
            if (scrollRoot) gsap.set(scrollRoot, { overflow: "hidden" });

            // Read as: appear exactly where you visually were, then move to
            // where you now belong. Expressed as the difference of two
            // viewport-space rects, so one code path covers open, close,
            // close-while-scrolled and resize alike.
            gsap.fromTo(
                shell,
                {
                    x: prev.left - next.left,
                    y: prev.top - next.top,
                    scale: fromScale,
                    // The radius the shell is actually carrying, rather than the
                    // one its resting state implies. Identical at rest — 0 closed,
                    // RADIUS/scale open — but mid-tween the computed value would
                    // step the corners a couple of px on an interrupted toggle.
                    borderRadius: gsap.getProperty(shell, "borderRadius", "px"),
                    transformOrigin: "0 0",
                },
                {
                    ...to,
                    duration,
                    ease: "expo.inOut",
                    // will-change only for the life of the tween. A permanently
                    // promoted layer holding 36 video elements is a real memory
                    // cost, not a free hint.
                    onStart: () => {
                        gsap.set(shell, { willChange: "transform" });
                    },
                    onComplete: () => {
                        gsap.set(shell, {
                            clearProps: open
                                ? "willChange"
                                : "transform,borderRadius,willChange",
                        });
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

    // Animate on toggle, but not on the initial closed mount — the untransformed
    // shell already is the correct closed state.
    useLayoutEffect(() => {
        if (!mountedRef.current) {
            mountedRef.current = true;
            if (!open) return;
        }
        apply(true);
    }, [open, apply]);

    // Re-fit without animating whenever the frame settles somewhere new.
    // ResizeObserver rather than a bare resize listener: on resize the frame
    // re-renders with a new aspect-ratio, and a window listener can run before
    // React has flushed that, measuring the stale box.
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

    // Put focus in the scroll root when the panel opens.
    //
    // The button that opens it is deliberately *outside* this container —
    // InfoToggle can't live inside the scaled shell — and `html, body` are
    // `overflow: hidden`, so the document has no scroller of its own. Leaving
    // focus on the toggle therefore means PageDown and the arrow keys address a
    // scroller that cannot scroll: the panel reads as frozen until the user
    // happens to tab into it. preventScroll so this can't fight the opening
    // tween.
    useEffect(() => {
        const scrollRoot = scrollRootRef.current;
        if (!scrollRoot) return;

        if (open) {
            scrollRoot.focus({ preventScroll: true });
        } else if (document.activeElement === scrollRoot) {
            // Only when this container is the thing holding focus, so closing
            // can't steal it on the initial mount or from wherever the user has
            // since moved to.
            document.querySelector<HTMLElement>("#info-toggle")?.focus();
        }
    }, [open]);

    return (
        <div
            ref={scrollRootRef}
            // Focusable only while it is the scrolling container. -1 rather than
            // dropping the attribute so the close path above still has something
            // to compare against, without adding a tab stop to the closed site.
            tabIndex={open ? 0 : -1}
            // md: a 4-column grid — mini in column 1, text in columns 3-4, with
            // column 2 left as breathing room. Echoes SliderItem, where the
            // visual takes the first column and the details take the last two.
            //
            // items-start is load-bearing, not a leftover from the flex version:
            // grid's default align-items:stretch would give the frame a definite
            // height from the (much taller) text row, and a definite height
            // overrides aspect-ratio — the miniature would stop being a true
            // miniature and stretch to the text's height.
            // The SliderItem card colour, unconditionally — the surface the
            // miniature sits on. Not gated on `open`: the class would flip at
            // t=0 of the closing tween, while the shell is still mini-sized, and
            // the surround would pop to the page colour behind a miniature that
            // has not grown yet. Left permanently on, the growing shell simply
            // covers it, which is the whole "viewport scaling back up" read.
            //
            // Safe because the shell below paints bg-page across the full
            // viewport whenever it is settled closed — so nothing here is ever
            // visible in the closed state. No colour is animated anywhere; the
            // effect is entirely geometric.
            // no-scrollbar unconditionally: the class only has anything to
            // act on while this is the scrolling container, and leaving it on
            // means the closing tween's overflow lock can't briefly re-expose a
            // bar between the class flipping and the lock landing.
            // outline-none: this is a scroll region, not a control, and it is
            // focused programmatically only so that keys reach it. A UA ring on
            // a `fixed inset-0` box traces the viewport edge, which reads as a
            // rendering fault rather than as focus — and the state change it
            // would be signalling is the entire site shrinking to a thumbnail.
            className={`fixed inset-0 bg-surface no-scrollbar focus:outline-none ${open
                ? "overflow-x-hidden overflow-y-auto overscroll-contain p-5 md:grid md:grid-cols-4 md:items-start md:gap-5"
                : "overflow-hidden"
                }`}
        >
            <div
                ref={frameRef}
                // On md the mini is exactly one column of a SliderItem's
                // 3-column grid — the width its visual takes when a card is
                // opened. The 5rem is that card's p-5 on both sides plus its two
                // gap-5 gutters, so this tracks automatically if the card's
                // max-width or padding ever changes. Measured against the real
                // thumbnail: both 206.66px.
                //
                // Height won't match the thumbnail's: that is a fixed 7:5, while
                // the mini carries the viewport's ratio so it stays a true,
                // uncropped miniature.
                // Deliberately paints nothing. This box *snaps* between viewport
                // and mini size on the `open` flip while the shell tweens, so a
                // background here would appear at the destination instantly and
                // the site would visibly scale toward it. The page colour lives
                // on the shell, which is the element that actually moves.
                //
                // z-10 so the growing shell covers InfoPanel on the way out.
                // InfoPanel pins itself with a transform while closing, and a
                // transform paints in the positioned-descendants step — being a
                // later sibling it would otherwise win and float the text over
                // the restored site.
                className={`relative z-10 ${open
                    ? "w-[10vw] md:w-[calc((min(90vw,700px)-5rem)/3)]"
                    : "w-screen h-dvh sm:h-screen"
                    }`}
                style={
                    open && viewport
                        ? { aspectRatio: `${viewport.w} / ${viewport.h}` }
                        : undefined
                }
            >
                {/* The hover lift, matching a SliderItem visual. It has to be an
                    inner box rather than the frame: apply() sizes the whole
                    transition from frame.getBoundingClientRect(), which includes
                    transforms, so a hover scale up there would corrupt every
                    measurement taken while the pointer is over the miniature.

                    Only while open — closed, the frame is the whole viewport and
                    this would scale the entire site on any hover.

                    The close button lives inside it so :hover and :active still
                    resolve: the button covers the miniature, and neither
                    pseudo-class reaches an element the pointer is not inside. */}
                <div
                    className={`absolute inset-0 ${open
                        ? "transition-transform duration-300 hover:scale-101 active:scale-100"
                        : ""
                        }`}
                >
                    {/* Unscaled, childless shadow layer. An outer box-shadow paints
                        outside the border box, so it rings the miniature without
                        covering it — and being unscaled, shadow-sm renders at its
                        real size instead of shrinking with the site. */}
                    <div
                        ref={shadowRef}
                        aria-hidden="true"
                        className="absolute inset-0 rounded-card shadow-card opacity-0 pointer-events-none"
                    />

                    {/* h-dvh + overflow-hidden pins the shell to the viewport box.
                        <main> outgrows the screen on short viewports (the mobile card
                        is 90vw at aspect-4/5); body's overflow already hides that,
                        but scaling would otherwise *render* it. Also clips the
                        content to the compensated border radius.

                        inert and pointer-events-none both: the mini state is an inert
                        snapshot, and .browserslistrc allows Safari 15, where inert
                        only landed in 15.5.

                        bg-page belongs here rather than on the frame: this is
                        the element GSAP scales, so the page colour shrinks and grows
                        with the content instead of waiting at the destination. It is
                        also what makes the corners actually round — an element's own
                        background is clipped by its own border-radius everywhere,
                        whereas the rounded overflow clip alone had nothing opaque to
                        bite on (Nav is transparent and the slider section's pb-5
                        leaves the bottom edge empty), so the corners rendered square. */}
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
