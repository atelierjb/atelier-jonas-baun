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
    const openedRef = useRef(false);
    const { open, toggle } = useInfo();

    // + rotates to × while open, however the view was opened or closed.
    useEffect(() => {
        if (!iconRef.current) return;

        // Nothing to turn back until it has been opened: GSAP measuring the
        // icon would only slow down the page load.
        if (!open && !openedRef.current) return;
        openedRef.current = true;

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
            // p-4.5 around the 18px icon: a 54×54 tap area, with the icon still
            // 20px from both edges.
            className="fixed top-0.5 right-0.5 p-4.5 z-50 reveal-on-load flex items-center justify-center cursor-pointer appearance-none border-none outline-none text-foreground active:scale-95 transition-transform duration-150 ease-out-expo active:duration-75 motion-reduce:transition-none focus-visible:ring-1 focus-visible:ring-current"
        >
            <PlusIcon ref={iconRef} />
        </button>
    );
}
