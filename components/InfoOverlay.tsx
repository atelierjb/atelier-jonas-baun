"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import gsap from "gsap";

const prefersReducedMotion = () =>
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

interface InfoOverlayProps {
    open: boolean;
    onClose: () => void;
}

export default function InfoOverlay({ open, onClose }: InfoOverlayProps) {
    const rootRef = useRef<HTMLDivElement>(null);

    // Portal only after mount so nothing renders server-side (avoids hydration mismatch).
    const [mounted, setMounted] = useState(false);
    useEffect(() => {
        setMounted(true);
    }, []);

    // Measure the Nav header so the info column can sit directly below it,
    // reading as an extension of the Nav. Re-measure on resize while open.
    const [navHeight, setNavHeight] = useState(0);
    useEffect(() => {
        if (!open) return;
        const measure = () => {
            const header = document.querySelector("header");
            setNavHeight(header ? header.getBoundingClientRect().height : 0);
        };
        measure();
        window.addEventListener("resize", measure);
        return () => window.removeEventListener("resize", measure);
    }, [open]);

    // Fade in/out. The overlay stays mounted; we animate opacity and toggle
    // pointer-events so a hidden overlay never blocks the slider behind it.
    useEffect(() => {
        const root = rootRef.current;
        if (!root) return;

        gsap.to(root, {
            opacity: open ? 1 : 0,
            duration: prefersReducedMotion() ? 0 : 0.4,
            ease: "power2.out",
        });
    }, [open]);

    // Flag the document while open so the Slider (a separate subtree, with a
    // window-level wheel listener) knows to ignore wheel events behind the overlay.
    useEffect(() => {
        const el = document.documentElement;
        if (open) {
            el.dataset.infoOverlay = "open";
        } else {
            delete el.dataset.infoOverlay;
        }
        return () => {
            delete el.dataset.infoOverlay;
        };
    }, [open]);

    // Escape to close.
    useEffect(() => {
        if (!open) return;

        const handleKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") onClose();
        };
        window.addEventListener("keydown", handleKey);
        return () => window.removeEventListener("keydown", handleKey);
    }, [open, onClose]);

    if (!mounted) return null;

    return createPortal(
        <div
            ref={rootRef}
            role="dialog"
            aria-modal="false"
            aria-label="Information"
            onClick={onClose}
            className={`fixed inset-0 z-40 flex items-start justify-start p-5 opacity-0 bg-white/70 dark:bg-zinc-950/70 backdrop-blur-md ${open ? "" : "pointer-events-none"}`}
        >
            <div
                onClick={(e) => e.stopPropagation()}
                style={{ marginTop: navHeight ? navHeight - 20 : undefined }}
                className="w-full max-w-[275px] text-zinc-900 dark:text-zinc-200"
            >
                <div className="flex flex-col gap-4 text-sm/[1.3] tracking-[-0.01em]">
                    <div className="flex flex-col gap-1">
                        <p className="text-[9px] uppercase tracking-widest text-zinc-600 dark:text-zinc-400">
                            Contact
                        </p>
                        <a
                            href="mailto:atelier@jonasbaun.com"
                            className="w-fit text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
                        >
                            atelier@jonasbaun.com
                        </a>
                    </div>
                    <div className="flex flex-col gap-1">
                        <p className="text-[9px] uppercase tracking-widest text-zinc-600 dark:text-zinc-400">
                            Services
                        </p>
                        <p
                            className="w-fit"
                        >
                            Frontend Development
                            <br />
                            Backend Development
                            <br />
                            Headless CMS
                            <br />
                            Website Design
                            <br />
                            Animation- & Interaction Design
                            <br />
                            Consulting
                        </p>
                    </div>
                    <div className="flex flex-col gap-1">
                        <p className="text-[9px] uppercase tracking-widest text-zinc-600 dark:text-zinc-400">
                            Technologies
                        </p>
                        <p
                            className="w-fit"
                        >
                            Next.js / React
                            <br />
                            HTML, CSS & JavaScript
                            <br />
                            WordPress / PHP
                            <br />
                            Shopify / Liquid
                            <br />
                            Sanity
                            <br />
                            Tailwind CSS
                            <br />
                            GSAP
                        </p>
                    </div>
                    <div className="flex flex-col gap-1">
                        <p className="text-[9px] uppercase tracking-widest text-zinc-600 dark:text-zinc-400">
                            Location
                        </p>
                        <p
                            className="w-fit"
                        >
                            Tagensvej 94A
                            <br />
                            Copenhagen N
                            <br />
                            Denmark
                        </p>
                    </div>
                </div>
            </div>
        </div>,
        document.body
    );
}
