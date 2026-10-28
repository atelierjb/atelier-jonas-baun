"use client";

import { useEffect, useRef } from "react";
import { useInfo } from "./InfoContext";

const CHARS = "=+*?#@©AtelierJonasBaun.,&";

function randomChar() {
    return CHARS[Math.floor(Math.random() * CHARS.length)];
}

/**
 * The site's header text, rendered *inside* the scaled shell so it shrinks
 * along with everything else when the info view opens — the miniature has to be
 * the whole viewport, header included, or it doesn't read as the site.
 *
 * The info toggle deliberately does not live here (see InfoToggle.tsx): a
 * transform makes an element the containing block for fixed descendants, so a
 * button inside the shell would scale down with the miniature and become
 * unclickable.
 */
export default function Nav() {

    const containerRef = useRef<HTMLDivElement>(null);
    const { open, toggle } = useInfo();

    useEffect(() => {
        if (!containerRef.current) return;

        // Each short text the scramble reveals. Marked rather than matched by
        // tag: it rewrites `textContent`, so pointed at the <h1> it would wipe
        // the button inside it.
        const elements = Array.from(
            containerRef.current.querySelectorAll<HTMLElement>("[data-scramble]")
        );
        if (elements.length === 0) return;

        // Store originals (elements are already hidden via CSS opacity-0 class)
        const originals = elements.map(el => el.textContent?.trim() ?? "");

        let cancelled = false;
        let currentRafId = 0;

        const restore = () => {
            elements.forEach((el, i) => {
                el.textContent = originals[i];
                el.style.opacity = "0";
            });
        };

        // Respect reduced-motion: skip the scramble, reveal final text immediately.
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            elements.forEach((el, i) => {
                el.textContent = originals[i];
                el.style.opacity = "1";
            });
            return restore;
        }

        // Exact port of updateText() from the original script
        function updateText(index: number) {
            if (cancelled) return;

            if (index >= elements.length) return;

            const target = elements[index];
            const original = originals[index];

            // Make the element visible and start fully scrambled
            target.style.opacity = "1";
            let scrambleText = original.split("").map(() => randomChar());
            let counter = 0;

            function frame() {
                if (cancelled) return;

                scrambleText = scrambleText.map((_, i) =>
                    counter > i * 4 ? original[i] : randomChar()
                );

                target.textContent = scrambleText.join("");

                if (counter < original.length * 3 + 5) {
                    counter++;
                    currentRafId = requestAnimationFrame(frame);
                } else {
                    target.textContent = original;
                    updateText(index + 1);
                }
            }

            currentRafId = requestAnimationFrame(frame);
        }

        // The cards and the info toggle are not revealed here: `reveal-on-load`
        // fades them in from first paint, in CSS (see globals.css). Started
        // from this effect, the fade — and with it the page's LCP — waited on
        // hydration.
        updateText(0);

        return () => {
            cancelled = true;
            cancelAnimationFrame(currentRafId);
            restore();
        };
    }, []);

    return (
        // absolute, not fixed: fixed inside a transformed ancestor resolves
        // against that ancestor anyway, and absolute keeps it out of <main>'s
        // flow (main is min-h-dvh, so a static header would push past the fold).
        <header className="absolute top-0 left-0 right-0 z-50 p-5">
            <div ref={containerRef} className="text-heading">
                {/* The wordmark opens the info view, as the + does. Only ever
                    opens: while the view is open the shell is inert and its own
                    close button covers the miniature, so this can't be reached. */}
                <h1 className="horizontal overflow-hidden whitespace-nowrap">
                    <button
                        type="button"
                        data-scramble
                        onClick={toggle}
                        aria-controls="info-panel"
                        aria-expanded={open}
                        className="opacity-0 cursor-pointer appearance-none bg-transparent border-none p-0 text-inherit outline-none focus-visible:ring-1 focus-visible:ring-current"
                    >
                        © Atelier Jonas Baun.
                    </button>
                </h1>
                {/* <h1 data-scramble className="horizontal overflow-hidden whitespace-nowrap opacity-0 text-muted">↳ Design Engineer</h1> */}
            </div>
        </header>
    )
}
