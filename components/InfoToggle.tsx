"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { useInfo } from "./InfoContext";
import { prefersReducedMotion } from "@/lib/prefersReducedMotion";
import { PlusIcon } from "./ui/icons";

/**
 * The + / × control, lifted out of Nav so it can be rendered *outside* the
 * scaled shell.
 *
 * That placement is load-bearing: a transform makes an element the containing
 * block for its fixed descendants, so this button inside the shell would scale
 * down with the miniature and shrink out of reach. It is the one piece of the
 * viewport that stays full size — and on mobile, the one piece that stays put
 * while everything else scrolls.
 *
 * Revealed on load by Nav's scramble effect, which targets it by id.
 */
export default function InfoToggle() {
    const iconRef = useRef<SVGSVGElement>(null);
    const { open, toggle } = useInfo();

    // Rotate the plus into a cross while the info view is open (and back again).
    // Driven by the shared state, so closing via the miniature or Escape also
    // rotates it back.
    useEffect(() => {
        if (!iconRef.current) return;
        gsap.to(iconRef.current, {
            rotation: open ? 45 : 0,
            duration: prefersReducedMotion() ? 0 : 0.4,
            ease: "expo.inOut",
        });
    }, [open]);

    return (
        <button
            id="info-toggle"
            type="button"
            onClick={toggle}
            aria-controls="info-panel"
            aria-expanded={open}
            aria-label={open ? "Close information" : "Open information"}
            className="fixed top-5 right-5 z-50 reveal-on-load flex items-center justify-center cursor-pointer appearance-none border-none outline-none text-foreground active:scale-95 transition-transform duration-150 ease-out-expo active:duration-75 motion-reduce:transition-none focus-visible:ring-1 focus-visible:ring-current"
        >
            <PlusIcon ref={iconRef} />
        </button>
    );
}
