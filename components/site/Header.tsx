"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { useInfo } from "../info/InfoContext";
import { onMarqueeProgress } from "@/lib/marqueeProgress";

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
 *
 * Over the wordmark, a thin vertical blue bar moves like a playhead: it shows
 * how far through its loop the marquee is, only while a visitor scrolls or drags
 * it (not during auto-play, or when it moves to a card being opened).
 */
export default function Header() {
    const containerRef = useRef<HTMLDivElement>(null);
    const barRef = useRef<HTMLSpanElement>(null);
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

    // The scroll bar: follows the marquee, and shows only while a visitor scrolls it.
    useEffect(() => {
        const bar = barRef.current;
        if (!bar) return;

        let progress: number | null = null;
        let visible = false;
        let wrapping = false;

        const place = () => {
            bar.style.transform = `translateX(${(progress ?? 0) * 100}%)`;
        };
        const fade = (opacity: number, duration: number, onComplete?: () => void) =>
            gsap.to(bar, { opacity, duration, ease: "power2.out", overwrite: true, onComplete });

        const hide = gsap.delayedCall(0.6, () => {
            visible = false;
            fade(0, 0.4);
        }).pause();

        const unsubscribe = onMarqueeProgress((next, isScrolling) => {
            // The marquee also renders on load and on resize, without moving.
            const distance = progress === null ? 0 : Math.abs(next - progress);
            progress = next;

            // Past the end of the loop: fade out where it is, then in at the
            // other end. On a timer, so a fast flick can't skip the fade.
            if (visible && !wrapping && distance > 0.5) {
                wrapping = true;
                fade(0, 0.2, () => {
                    wrapping = false;
                    place();
                    fade(1, 0.4);
                });
            }

            // Also while hidden, so it reappears in the right place.
            if (!wrapping) place();

            if (distance === 0 || !isScrolling) return;
            if (!visible) {
                visible = true;
                fade(1, 0.2);
            }
            hide.restart(true);
        });

        return () => {
            unsubscribe();
            hide.kill();
            gsap.killTweensOf(bar);
            gsap.set(bar, { clearProps: "opacity" });
        };
    }, []);

    return (
        // absolute: out of <main>'s flow, so it doesn't push the marquee down.
        <header className="absolute top-0 left-0 right-0 z-50 p-5">
            {/* w-fit: the bar travels exactly the width of the wordmark. */}
            <div ref={containerRef} className="relative w-fit text-heading">
                {/* Taller than the text, and centred on its capitals, which sit a
                    little above the middle of the line: hence more on top.
                    0.146em is the stem width of the font's "l".
                    The outer box is what moves, by a percentage of its own
                    width: the wordmark's, less the bar's, so the bar stops
                    flush with both ends. */}
                <span
                    ref={barRef}
                    aria-hidden="true"
                    className="absolute left-0 right-[0.146em] -top-[0.16em] -bottom-[0.1em] opacity-0 pointer-events-none"
                >
                    <span className="block h-full w-[0.146em] bg-accent" />
                </span>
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
