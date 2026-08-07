"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { useInfo } from "./InfoContext";
import { prefersReducedMotion } from "@/lib/prefersReducedMotion";

/**
 * The info view's text, plus the empty slot the scaled-down site lands in.
 *
 * The panel stays mounted and laid out at all times — only its opacity and
 * pointer-events change. That is load-bearing, not incidental: AppShell
 * measures the slot the moment `open` flips, so the slot has to already have
 * real geometry. `display: none` or conditional rendering would give it none.
 */
export default function InfoPanel() {
    const { open, close, slotRef } = useInfo();
    const textRef = useRef<HTMLDivElement>(null);

    // Sit the panel directly under the Nav header, so the info reads as an
    // extension of it. The header is fixed and sized by its own content, so
    // measure rather than hardcode.
    const [navHeight, setNavHeight] = useState(0);

    // The slot's aspect ratio tracks the live viewport's. This is what makes
    // the mini state a true miniature: AppShell can then derive one uniform
    // scale factor from the width alone, with nothing cropped or letterboxed.
    // Starts null so server and first client render agree; the fallback ratio
    // only ever shows while the panel is invisible.
    const [viewport, setViewport] = useState<{ w: number; h: number } | null>(null);

    useEffect(() => {
        let raf = 0;
        const measure = () => {
            const header = document.querySelector("header");
            setNavHeight(header ? header.getBoundingClientRect().height : 0);
            setViewport({ w: window.innerWidth, h: window.innerHeight });
        };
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

    // Reveal the text with the same gesture SliderItem uses for its details
    // panel, so opening the site and opening a card read as one family.
    useEffect(() => {
        const el = textRef.current;
        if (!el) return;

        if (prefersReducedMotion()) {
            gsap.set(el, { opacity: open ? 1 : 0, y: 0 });
            return;
        }

        if (open) {
            gsap.fromTo(
                el,
                { opacity: 0, y: 50 },
                { opacity: 1, y: 0, duration: 0.4, delay: 0.25 }
            );
        } else {
            gsap.to(el, { opacity: 0, y: 0, duration: 0.2 });
        }
    }, [open]);

    return (
        <div
            id="info-panel"
            aria-label="Information"
            // `inert` keeps the closed panel out of the tab order and the
            // accessibility tree; pointer-events-none keeps it from swallowing
            // clicks meant for the slider behind it.
            inert={!open}
            className={`fixed inset-0 z-40 flex flex-col md:flex-row items-start gap-5 p-5 ${open ? "" : "pointer-events-none"
                }`}
            style={{ paddingTop: navHeight || undefined }}
        >
            {/* The slot does three jobs at once: it is the measurement target
                AppShell derives the scale from, it reserves the layout space so
                the text never sits under the miniature, and it is the click
                target that closes the view. A real <button> rather than a click
                handler on a div, so it is focusable and announced. */}
            <button
                ref={slotRef as React.RefObject<HTMLButtonElement>}
                type="button"
                onClick={close}
                aria-label="Close information"
                className="shrink-0 w-[45vw] md:w-[28vw] max-w-[420px] cursor-pointer appearance-none bg-transparent border-none outline-none focus-visible:ring-1 focus-visible:ring-current"
                style={{
                    aspectRatio: viewport ? `${viewport.w} / ${viewport.h}` : "16 / 10",
                }}
            />

            <div
                ref={textRef}
                // min-h-0 is what actually lets this scroll inside the flex
                // column instead of growing past the viewport — html/body are
                // overflow:hidden, so this element has to own the scrolling.
                className="flex-1 min-h-0 min-w-0 self-stretch overflow-y-auto overscroll-contain md:max-w-[275px] opacity-0 text-zinc-900 dark:text-zinc-200"
            >
                <div className="flex flex-col gap-4 text-sm/[1.3] tracking-[-0.01em]">
                    <div className="flex flex-col gap-1">
                        <p className="text-[9px] uppercase tracking-widest text-zinc-600 dark:text-zinc-400">
                            Contact
                        </p>
                        <a
                            href="mailto:atelier@jonasbaun.com"
                            className="w-fit text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
                        >
                            atelier@jonasbaun.com
                        </a>
                    </div>
                    <div className="flex flex-col gap-1">
                        <p className="text-[9px] uppercase tracking-widest text-zinc-600 dark:text-zinc-400">
                            Services
                        </p>
                        <p
                            className="w-fit"
                        >
                            Frontend Development
                            <br />
                            Backend Development
                            <br />
                            Headless CMS
                            <br />
                            Website Design
                            <br />
                            Animation- & Interaction Design
                            <br />
                            Consulting
                        </p>
                    </div>
                    <div className="flex flex-col gap-1">
                        <p className="text-[9px] uppercase tracking-widest text-zinc-600 dark:text-zinc-400">
                            Technologies
                        </p>
                        <p
                            className="w-fit"
                        >
                            Next.js / React
                            <br />
                            HTML, CSS & JavaScript
                            <br />
                            WordPress / PHP
                            <br />
                            Shopify / Liquid
                            <br />
                            Sanity
                            <br />
                            Tailwind CSS
                            <br />
                            GSAP
                        </p>
                    </div>
                    <div className="flex flex-col gap-1">
                        <p className="text-[9px] uppercase tracking-widest text-zinc-600 dark:text-zinc-400">
                            Location
                        </p>
                        <p
                            className="w-fit"
                        >
                            Tagensvej 94A
                            <br />
                            Copenhagen N
                            <br />
                            Denmark
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
