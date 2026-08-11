"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import gsap from "gsap";
import { useInfo } from "./InfoContext";
import ServicesAccordion from "./ServicesAccordion";
import { prefersReducedMotion } from "@/lib/prefersReducedMotion";

/**
 * The info text. A flow sibling of the miniature inside AppShell's scroll root,
 * so on mobile the two scroll together as one column and on md they sit side by
 * side.
 *
 * It stays mounted and in flow when closed — it simply lands off-screen past
 * the viewport-sized frame, where the scroll root's overflow-hidden keeps it
 * from creating a scrollbar. That means its fade-out can actually run, and it
 * needs no scroll container of its own.
 */
export default function InfoPanel() {
    const { open, registerCapture } = useInfo();
    const textRef = useRef<HTMLDivElement>(null);

    // The panel's viewport box as it was *before* the current flip, so the close
    // can pin it back to where it visually was. Same pre-commit measurement
    // AppShell takes for the frame — React gives no hook between the click and
    // the re-render, so it has to happen in the event handler.
    const prevRectRef = useRef<DOMRect | null>(null);

    useEffect(
        () =>
            registerCapture(() => {
                prevRectRef.current =
                    textRef.current?.getBoundingClientRect() ?? null;
            }),
        [registerCapture]
    );

    // Closing relocates this panel instantly, before any of it can be animated:
    // the scroll root drops its grid and padding and the frame snaps back to
    // viewport-sized, which pushes this — a plain block sibling *after* the
    // frame — straight below the fold, where the scroll root's overflow-hidden
    // clips it. Left alone the text is simply gone on the click, and no fade
    // timing can change that because it is no longer on screen to fade.
    //
    // So pin it back: translate by the difference between where it was and where
    // the flip just put it, and hold its old width so the text does not re-wrap
    // at a different measure on the way out. It then fades in place while the
    // shell grows over it — the two motions read as one.
    //
    // The hide has a hard deadline, which is what sizes it: the growing shell's
    // edge reaches this text about 210ms in and has covered it by ~280ms, so
    // anything still running past that plays behind the restored site and is
    // simply not seen. Hence no delay and a short duration — the fade has to
    // land inside that window or it may as well not exist. (Reveal is the
    // opposite problem and can afford its 0.25 delay: nothing occludes it.)
    //
    // A transform rather than position: fixed, so the box stays in flow and needs
    // no captured top/left to sit correctly once it is cleared again. Note it
    // buys no paint-order advantage: a transformed element paints in the
    // positioned-descendants step just as a fixed one would, and being a later
    // sibling than the frame it would float over the restored site. AppShell's
    // frame carries z-10 to win that back — without it the text hangs on top of
    // the cards for the whole close.
    //
    // Note this must own `y` outright — the hide tween animates opacity only, or
    // it would tween the pin away while the text is still standing on it.
    useLayoutEffect(() => {
        const el = textRef.current;
        if (!el) return;

        if (prefersReducedMotion()) {
            gsap.set(el, { clearProps: "width,x,y", opacity: open ? 1 : 0 });
            return;
        }

        if (open) {
            // Still on screen means this is a close being interrupted, not a
            // fresh reveal. Drop the pin — the grid puts the text back at exactly
            // the position it was pinned to, so nothing moves — and reverse the
            // fade from wherever it got to. Replaying the fromTo would shove it
            // back to opacity 0 at y: 50 and sit out the delay first, which is
            // the flinch you see when toggling quickly.
            const interrupted = Number(gsap.getProperty(el, "opacity")) > 0;
            gsap.set(el, { clearProps: "width,x,y" });

            if (interrupted) {
                gsap.to(el, {
                    opacity: 1,
                    y: 0,
                    duration: 0.25,
                    ease: "expo.out",
                    overwrite: true,
                });
                return;
            }

            gsap.fromTo(
                el,
                { opacity: 0, y: 50 },
                {
                    opacity: 1,
                    y: 0,
                    duration: 0.4,
                    delay: 0.25,
                    ease: "expo.out",
                    overwrite: true,
                }
            );
            return;
        }

        const prev = prevRectRef.current;
        if (prev) {
            // Width and a cleared transform first, so `next` is measured on the
            // box the text will actually keep rather than a stale offset.
            gsap.set(el, { width: prev.width, x: 0, y: 0 });
            const next = el.getBoundingClientRect();

            // AppShell resets the scroll root to the top on close, and that has
            // not happened yet: layout effects run child-before-parent, so this
            // fires first and `next` is still measured against the user's scroll
            // position. Add it back, or a panel closed while scrolled — the
            // normal case on mobile, where the text scrolls under the miniature —
            // pins itself wherever the scroll happened to be.
            const scrollTop = el.parentElement?.scrollTop ?? 0;

            gsap.set(el, {
                x: prev.left - next.left,
                y: prev.top - (next.top + scrollTop),
            });
        }

        gsap.to(el, {
            opacity: 0,
            duration: 0.25,
            ease: "expo.in",
            overwrite: true,
            onComplete: () => {
                gsap.set(el, { clearProps: "width,x,y" });
            },
        });
    }, [open]);

    return (
        <div
            id="info-panel"
            ref={textRef}
            aria-label="Information"
            inert={!open}
            // Columns 3-4 of AppShell's 4-column grid on md, leaving column 2
            // as a gutter between the miniature and the text. Stacked below the
            // miniature on mobile, where the two scroll together.
            className="mt-5 md:mt-0 md:col-start-3 md:col-span-2 opacity-0 text-neutral-900 dark:text-neutral-200"
        >
            <div className="flex flex-col gap-6 text-sm/[1.3] tracking-[-0.005em]">
                <div className="flex flex-col text-lg/[1.2] -mt-0.5">
                    <p
                        className="sm:max-w-[80%] indent-8 text-pretty"
                    >
                        Jonas Baun is a frontend developer, who thrives at the intersection of design and technology. He excels at turning design concepts into pixel-perfect frontend user experiences.
                    </p>
                    <p
                        className="sm:max-w-[80%] indent-8 text-pretty"
                    >
                        Every project emphasises precise attention to detail, while focusing on high performance and smooth usability.
                    </p>
                    <p
                        className="sm:max-w-[80%] indent-8 text-pretty"
                    >
                        Simplicity has always been the core of Jonas’ practice; always striving to be intentional about what’s essential in order to achieve clarity.
                    </p>
                    <p
                        className="sm:max-w-[80%] indent-8 text-pretty"
                    >
                        This philosophy doesn’t just translate to an aesthetic preference, but reveals the mindset for how Jonas approach his work across development and interactions.
                    </p>
                </div>
                <div className="flex flex-col gap-1">
                    <p className="text-[9px] uppercase tracking-widest text-neutral-600 dark:text-neutral-400">
                        Contact
                    </p>
                    <a
                        href="mailto:atelier@jonasbaun.com"
                        className="w-fit text-lg/[1.2] hover:text-neutral-400 dark:hover:text-neutral-400 transition-colors"
                    >
                        atelier@jonasbaun.com
                    </a>
                </div>
                <div className="flex flex-col gap-1">
                    <p className="text-[9px] uppercase tracking-widest text-neutral-600 dark:text-neutral-400">
                        Services
                    </p>
                    <ServicesAccordion />
                </div>
                <div className="flex flex-col gap-2 sm:max-w-[80%]">
                    <p className="text-[9px] uppercase tracking-widest text-neutral-600 dark:text-neutral-400">
                        Technologies
                    </p>
                    <div className="flex flex-wrap gap-1">

                        <div
                            className="flex w-fit h-fit justify-center items-center px-[8px] py-[4px] rounded-xs bg-neutral-200 dark:bg-neutral-700 text-neutral-800 dark:text-neutral-200"
                        >
                            <p className="text-[9px] tracking-widest uppercase text-nowrap">
                                React
                            </p>
                        </div>
                        <div
                            className="flex w-fit h-fit justify-center items-center px-[8px] py-[4px] rounded-xs bg-neutral-200 dark:bg-neutral-700 text-neutral-800 dark:text-neutral-200"
                        >
                            <p className="text-[9px] tracking-widest uppercase text-nowrap">
                                Next.js
                            </p>
                        </div>
                        <div
                            className="flex w-fit h-fit justify-center items-center px-[8px] py-[4px] rounded-xs bg-neutral-200 dark:bg-neutral-700 text-neutral-800 dark:text-neutral-200"
                        >
                            <p className="text-[9px] tracking-widest uppercase text-nowrap">
                                HTML5
                            </p>
                        </div>
                        <div
                            className="flex w-fit h-fit justify-center items-center px-[8px] py-[4px] rounded-xs bg-neutral-200 dark:bg-neutral-700 text-neutral-800 dark:text-neutral-200"
                        >
                            <p className="text-[9px] tracking-widest uppercase text-nowrap">
                                CSS
                            </p>
                        </div>
                        <div
                            className="flex w-fit h-fit justify-center items-center px-[8px] py-[4px] rounded-xs bg-neutral-200 dark:bg-neutral-700 text-neutral-800 dark:text-neutral-200"
                        >
                            <p className="text-[9px] tracking-widest uppercase text-nowrap">
                                JavaScript
                            </p>
                        </div>
                        <div
                            className="flex w-fit h-fit justify-center items-center px-[8px] py-[4px] rounded-xs bg-neutral-200 dark:bg-neutral-700 text-neutral-800 dark:text-neutral-200"
                        >
                            <p className="text-[9px] tracking-widest uppercase text-nowrap">
                                TypeScript
                            </p>
                        </div>
                        <div
                            className="flex w-fit h-fit justify-center items-center px-[8px] py-[4px] rounded-xs bg-neutral-200 dark:bg-neutral-700 text-neutral-800 dark:text-neutral-200"
                        >
                            <p className="text-[9px] tracking-widest uppercase text-nowrap">
                                WordPress
                            </p>
                        </div>
                        <div
                            className="flex w-fit h-fit justify-center items-center px-[8px] py-[4px] rounded-xs bg-neutral-200 dark:bg-neutral-700 text-neutral-800 dark:text-neutral-200"
                        >
                            <p className="text-[9px] tracking-widest uppercase text-nowrap">
                                Shopify Liquid
                            </p>
                        </div>
                        <div
                            className="flex w-fit h-fit justify-center items-center px-[8px] py-[4px] rounded-xs bg-neutral-200 dark:bg-neutral-700 text-neutral-800 dark:text-neutral-200"
                        >
                            <p className="text-[9px] tracking-widest uppercase text-nowrap">
                                Sanity
                            </p>
                        </div>
                        <div
                            className="flex w-fit h-fit justify-center items-center px-[8px] py-[4px] rounded-xs bg-neutral-200 dark:bg-neutral-700 text-neutral-800 dark:text-neutral-200"
                        >
                            <p className="text-[9px] tracking-widest uppercase text-nowrap">
                                Prismic
                            </p>
                        </div>
                        <div
                            className="flex w-fit h-fit justify-center items-center px-[8px] py-[4px] rounded-xs bg-neutral-200 dark:bg-neutral-700 text-neutral-800 dark:text-neutral-200"
                        >
                            <p className="text-[9px] tracking-widest uppercase text-nowrap">
                                Tailwind CSS
                            </p>
                        </div>
                        <div
                            className="flex w-fit h-fit justify-center items-center px-[8px] py-[4px] rounded-xs bg-neutral-200 dark:bg-neutral-700 text-neutral-800 dark:text-neutral-200"
                        >
                            <p className="text-[9px] tracking-widest uppercase text-nowrap">
                                GSAP
                            </p>
                        </div>
                        <div
                            className="flex w-fit h-fit justify-center items-center px-[8px] py-[4px] rounded-xs bg-neutral-200 dark:bg-neutral-700 text-neutral-800 dark:text-neutral-200"
                        >
                            <p className="text-[9px] tracking-widest uppercase text-nowrap">
                                Motion
                            </p>
                        </div>
                        <div
                            className="flex w-fit h-fit justify-center items-center px-[8px] py-[4px] rounded-xs bg-neutral-200 dark:bg-neutral-700 text-neutral-800 dark:text-neutral-200"
                        >
                            <p className="text-[9px] tracking-widest uppercase text-nowrap">
                                Figma
                            </p>
                        </div>
                        <div
                            className="flex w-fit h-fit justify-center items-center px-[8px] py-[4px] rounded-xs bg-neutral-200 dark:bg-neutral-700 text-neutral-800 dark:text-neutral-200"
                        >
                            <p className="text-[9px] tracking-widest uppercase text-nowrap">
                                Blender
                            </p>
                        </div>
                        <div
                            className="flex w-fit h-fit justify-center items-center px-[8px] py-[4px] rounded-xs bg-neutral-200 dark:bg-neutral-700 text-neutral-800 dark:text-neutral-200"
                        >
                            <p className="text-[9px] tracking-widest uppercase text-nowrap">
                                After Effects
                            </p>
                        </div>

                    </div>
                </div>
                <div className="flex flex-col gap-1">
                    <p className="text-[9px] uppercase tracking-widest text-neutral-600 dark:text-neutral-400">
                        Office
                    </p>
                    <p
                        className="w-fit no-ligatures"
                    >
                        c/o On Display
                        <br />
                        Tagensvej 94A
                        <br />
                        Copenhagen
                        <br />
                        Denmark
                    </p>
                </div>
            </div>
        </div>
    );
}
