"use client";

import { useEffect, useRef } from "react";
import { useInfo } from "../info/InfoContext";

const CHARS = "=+*?#@©AtelierJonasBaun.,&";

function randomChar() {
    return CHARS[Math.floor(Math.random() * CHARS.length)];
}

/**
 * The header: the "© Atelier Jonas Baun." wordmark. On phones it's visible from
 * the first paint, with no fade: it is the page's largest paint there, and a
 * hidden start (scramble or CSS fade) delayed it. From `md` it's revealed with
 * a text scramble. Inside the scaled shell, so it shrinks with the site into
 * the miniature. (The + toggle lives outside it — see InfoToggle.)
 */
export default function Header() {
    const containerRef = useRef<HTMLDivElement>(null);
    const { open, toggle } = useInfo();

    useEffect(() => {
        if (!containerRef.current) return;

        // Marked with data-scramble rather than found by tag: the scramble
        // rewrites textContent, which on the <h1> would wipe its button.
        const elements = Array.from(
            containerRef.current.querySelectorAll<HTMLElement>("[data-scramble]")
        );
        if (elements.length === 0) return;

        // The real text (hidden from `md` by md:opacity-0 until the scramble).
        const originals = elements.map(el => el.textContent?.trim() ?? "");

        let cancelled = false;
        let currentRafId = 0;

        const restore = () => {
            elements.forEach((el, i) => {
                el.textContent = originals[i];
                el.style.opacity = "0";
            });
        };

        // Phones and reduced motion: no scramble, just show the text. (On a
        // phone it's already visible; the inline opacity keeps it visible if
        // the window is later widened past `md`.)
        if (
            window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
            !window.matchMedia("(min-width: 48rem)").matches
        ) {
            elements.forEach((el, i) => {
                el.textContent = originals[i];
                el.style.opacity = "1";
            });
            return restore;
        }

        // Scramble each element in turn, settling one character every 4 frames.
        function updateText(index: number) {
            if (cancelled) return;

            if (index >= elements.length) return;

            const target = elements[index];
            const original = originals[index];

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

        // (The cards and the + fade in from CSS, not here: see globals.css.)
        updateText(0);

        return () => {
            cancelled = true;
            cancelAnimationFrame(currentRafId);
            restore();
        };
    }, []);

    return (
        // absolute: out of <main>'s flow, so it doesn't push the marquee down.
        <header className="absolute top-0 left-0 right-0 z-50 p-5">
            <div ref={containerRef} className="text-heading">
                {/* The wordmark also opens the info view. */}
                <h1 className="horizontal overflow-hidden whitespace-nowrap">
                    <button
                        type="button"
                        data-scramble
                        onClick={toggle}
                        aria-controls="info-panel"
                        aria-expanded={open}
                        className="md:opacity-0 cursor-pointer appearance-none bg-transparent border-none p-0 text-inherit outline-none focus-visible:ring-1 focus-visible:ring-current"
                    >
                        © Atelier Jonas Baun.
                    </button>
                </h1>
            </div>
        </header>
    )
}
