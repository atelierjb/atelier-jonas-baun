"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";

const CHARS = "=+*?#@©AtelierJonasBaun.,&";

function randomChar() {
    return CHARS[Math.floor(Math.random() * CHARS.length)];
}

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
            gsap.to("#nav-contact, #slider-section", {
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
                revealTween = gsap.to("#nav-contact, #slider-section", {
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
        <header className="fixed top-0 left-0 right-0 z-50 flex flex-col p-5 gap-5">
            <div ref={containerRef} className="text-sm/[1.3] tracking-[-0.01em] max-w-[275px]">
                <h1 className="horizontal overflow-hidden whitespace-nowrap opacity-0">Jonas Baun is a designer & developer,</h1>
                <p className="horizontal overflow-hidden whitespace-nowrap opacity-0">who thrives at the intersection</p>
                <p className="horizontal overflow-hidden whitespace-nowrap opacity-0">of design and technology.</p>
            </div>
            <div id="nav-contact" className="opacity-0 flex flex-col gap-y-1">
                <p className="text-sm/[1] tracking-[-0.01em]">
                    Questions? Feel free to reach out on:
                </p>
                <a href="mailto:atelier@jonasbaun.com" className="text-sm/[1] tracking-[-0.01em] cursor-pointer text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors duration-300 w-fit">
                    atelier@jonasbaun.com
                </a>
            </div>
        </header>
    )
}
