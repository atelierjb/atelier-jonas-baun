"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { useInfo } from "./InfoContext";
import { prefersReducedMotion } from "@/lib/reducedMotion";
import { PlusIcon } from "../ui";

/**
 * The +/× button that opens the info view. It is rendered outside InfoShell's
 * scaled shell on purpose: inside it, it would shrink with the miniature.
 * Fades in on load via `reveal-on-load` (globals.css).
 */
export default function InfoToggle() {
    const iconRef = useRef<SVGSVGElement>(null);
    const { open, toggle } = useInfo();

    // + rotates to × while open, however the view was opened or closed.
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
