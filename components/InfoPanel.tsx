"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { useInfo } from "./InfoContext";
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
    const { open } = useInfo();
    const textRef = useRef<HTMLDivElement>(null);

    // Reveal with the same gesture SliderItem uses for its details panel, so
    // opening the site and opening a card read as one family.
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
            ref={textRef}
            aria-label="Information"
            inert={!open}
            // Columns 3-4 of AppShell's 4-column grid on md, leaving column 2
            // as a gutter between the miniature and the text. Stacked below the
            // miniature on mobile, where the two scroll together.
            className="mt-5 md:mt-0 md:col-start-3 md:col-span-2 opacity-0 text-neutral-900 dark:text-neutral-200"
        >
            <div className="flex flex-col gap-4 text-sm/[1.3] tracking-[-0.01em]">
                <div className="flex flex-col gap-1">
                    <p
                        className="sm:max-w-[80%]"
                    >
                        Jonas Baun is a designer & developer, who thrives at the intersection of design and technology. I specialize in bridging the gap between design and development. Refining the small details and interactions to elevate the user experience.

                        Jonas’ experience as designer gives him an edge as a developer. Bringing an keen eye for details, design understanding and how to conceptually extend that vision to elevate the experience.

                        Always been quite the tinker, he’s always curious about how things work and how things are connected.
                    </p>
                </div>
                <div className="flex flex-col gap-1">
                    <p className="text-[9px] uppercase tracking-widest text-neutral-600 dark:text-neutral-400">
                        Contact
                    </p>
                    <a
                        href="mailto:atelier@jonasbaun.com"
                        className="w-fit text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors"
                    >
                        atelier@jonasbaun.com
                    </a>
                </div>
                <div className="flex flex-col gap-1">
                    <p className="text-[9px] uppercase tracking-widest text-neutral-600 dark:text-neutral-400">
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
                    <p className="text-[9px] uppercase tracking-widest text-neutral-600 dark:text-neutral-400">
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
                    <p className="text-[9px] uppercase tracking-widest text-neutral-600 dark:text-neutral-400">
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
    );
}
