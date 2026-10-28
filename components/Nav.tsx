"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { useInfo } from "./InfoContext";

const CHARS = "=+*?#@©AtelierJonasBaun.,&";

/** The elements faded in alongside the scramble. */
const REVEAL_TARGETS = ["#slider-section", "#info-toggle"];

function randomChar() {
    return CHARS[Math.floor(Math.random() * CHARS.length)];
}

/**
 * Fade in the UI that starts hidden, tolerating a target that does not exist
 * yet.
 *
 * `#slider-section` belongs to `Slider`, which arrives through
 * `dynamic({ ssr: false })` — a separate chunk carrying the whole of `gsap/all`
 * (Draggable, Inertia, Flip) and not preloaded in the document. This runs as
 * the scramble starts, at hydration, so the chunk has usually not mounted yet.
 *
 * That is the failure this guards. `gsap.to(selector)` against an empty target
 * set is not an error — it runs happily and animates nothing, so the section
 * would keep its markup `opacity-0` **forever**: a header over an empty page,
 * with no retry path. Tying a reveal to a wall-clock guess at when a lazy chunk
 * will have mounted is the bug; the length of the heading copy only decided how
 * often it bites.
 *
 * So: tween whatever is already here, and watch for whatever is not. Returns a
 * teardown for both halves.
 */
function revealWhenPresent(duration: number, delay = 0) {
    const tweens: gsap.core.Tween[] = [];
    const pending = new Set(REVEAL_TARGETS);

    const reveal = (selector: string) => {
        const el = document.querySelector(selector);
        if (!el) return;
        pending.delete(selector);
        tweens.push(
            gsap.to(el, { opacity: 1, duration, ease: "power2.out", delay })
        );
    };

    [...pending].forEach(reveal);

    // One-shot: it only exists while something is still missing, and
    // disconnects the moment the last target has been claimed.
    let observer: MutationObserver | null = null;
    if (pending.size > 0) {
        observer = new MutationObserver(() => {
            [...pending].forEach(reveal);
            if (pending.size === 0) {
                observer?.disconnect();
                observer = null;
            }
        });
        observer.observe(document.body, { childList: true, subtree: true });
    }

    return () => {
        observer?.disconnect();
        tweens.forEach((t) => t.kill());
    };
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
        let cancelReveal: (() => void) | null = null;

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
            cancelReveal = revealWhenPresent(0.5);
            return () => {
                cancelReveal?.();
                restore();
            };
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

        // Alongside the scramble, not after it. A transparent element is no
        // LCP candidate, so the first card's cover only counted once this fade
        // began: waiting out the scramble (~70 frames) plus the lead-in put
        // most of a second of animation into the page's LCP.
        cancelReveal = revealWhenPresent(1, 0.25);
        updateText(0);

        return () => {
            cancelled = true;
            cancelAnimationFrame(currentRafId);
            cancelReveal?.();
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
