"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import InfoOverlay from "./InfoOverlay";

const CHARS = "=+*?#@©AtelierJonasBaun.,&";

function randomChar() {
    return CHARS[Math.floor(Math.random() * CHARS.length)];
}

const prefersReducedMotion = () =>
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function Nav() {

    const containerRef = useRef<HTMLDivElement>(null);
    const iconRef = useRef<SVGSVGElement>(null);
    const [infoOpen, setInfoOpen] = useState(false);

    // Rotate the plus into a cross while the overlay is open (and back again).
    // Driven by infoOpen, so closing via backdrop/Escape also rotates it back.
    useEffect(() => {
        if (!iconRef.current) return;
        gsap.to(iconRef.current, {
            rotation: infoOpen ? 45 : 0,
            duration: prefersReducedMotion() ? 0 : 0.4,
            ease: "expo.inOut",
        });
    }, [infoOpen]);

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
            gsap.to("#nav-contact, #slider-section, #info-toggle", {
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
                revealTween = gsap.to("#nav-contact, #slider-section, #info-toggle", {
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
        <>
            <header className="fixed top-0 left-0 right-0 z-50 flex flex-col p-5 gap-5">
                <div ref={containerRef} className="text-sm/[1.3] tracking-[-0.005em]">
                    <h1 className="horizontal overflow-hidden whitespace-nowrap opacity-0">© Atelier Jonas Baun</h1>
                    <p className="horizontal overflow-hidden whitespace-nowrap opacity-0 text-zinc-400">↳ Development, Design</p>
                </div>
                <button
                    id="info-toggle"
                    type="button"
                    onClick={() => setInfoOpen((o) => !o)}
                    aria-haspopup="dialog"
                    aria-expanded={infoOpen}
                    aria-label={infoOpen ? "Close information" : "Open information"}
                    className="fixed top-5 right-5 z-50 opacity-0 flex items-center justify-center cursor-pointer appearance-none border-none outline-none text-zinc-900 dark:text-zinc-200 active:scale-95 transition-transform duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] active:duration-75 motion-reduce:transition-none focus-visible:ring-1 focus-visible:ring-current"
                >
                    <svg ref={iconRef} aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="5 5 14 14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" strokeLinejoin="round" className="lucide lucide-plus overflow-visible"><path d="M5 12h14"></path><path d="M12 5v14"></path></svg>
                </button>
            </header>
            <InfoOverlay open={infoOpen} onClose={() => setInfoOpen(false)} />
        </>
    )
}
