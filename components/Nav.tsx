"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";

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

    useEffect(() => {
        if (!containerRef.current) return;

        // Target the same elements the old script did — each short text node
        const elements = Array.from(
            containerRef.current.querySelectorAll<HTMLElement>("h1, p")
        );
        if (elements.length === 0) return;

        // Store originals (elements are already hidden via CSS opacity-0 class)
        const originals = elements.map(el => el.textContent?.trim() ?? "");

        // Respect reduced-motion: skip the scramble, reveal final text immediately.
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            elements.forEach((el, i) => {
                el.textContent = originals[i];
                el.style.opacity = "1";
            });
            gsap.to("#slider-section, #info-toggle", {
                opacity: 1,
                duration: 0.5,
                ease: "power2.out",
            });
            return;
        }

        let cancelled = false;
        let currentRafId: number;
        let revealTween: ReturnType<typeof gsap.to> | null = null;

        // Exact port of updateText() from the original script
        function updateText(index: number) {
            if (cancelled) return;

            if (index >= elements.length) {
                revealTween = gsap.to("#slider-section, #info-toggle", {
                    opacity: 1,
                    duration: 1,
                    ease: "power2.out",
                    delay: 0.25,
                });
                return;
            }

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

        updateText(0);

        return () => {
            cancelled = true;
            cancelAnimationFrame(currentRafId);
            revealTween?.kill();
            elements.forEach((el, i) => {
                el.textContent = originals[i];
                el.style.opacity = "0";
            });
        };
    }, []);

    return (
        // absolute, not fixed: fixed inside a transformed ancestor resolves
        // against that ancestor anyway, and absolute keeps it out of <main>'s
        // flow (main is min-h-dvh, so a static header would push past the fold).
        <header className="absolute top-0 left-0 right-0 z-50 p-5">
            <div ref={containerRef} className="text-sm/[1.3] tracking-[-0.005em]">
                <h1 className="horizontal overflow-hidden whitespace-nowrap opacity-0">© Atelier Jonas Baun</h1>
                <p className="horizontal overflow-hidden whitespace-nowrap opacity-0 text-zinc-400">↳ Development, Design</p>
            </div>
        </header>
    )
}
