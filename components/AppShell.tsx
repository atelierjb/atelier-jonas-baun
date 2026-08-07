"use client";

import { useCallback, useEffect, useRef, type ReactNode } from "react";
import gsap from "gsap";
import { useInfo } from "./InfoContext";
import { prefersReducedMotion } from "@/lib/prefersReducedMotion";

/**
 * Scales the whole site down into the info panel's slot and back.
 *
 * The one rule this component exists to enforce: the mini state changes only
 * the `transform`, never the layout box. The shell keeps its full size at all
 * times, so nothing inside it learns that anything happened. That is what buys
 * us, for free:
 *
 *   - Bunny iframes keep playing. Reparenting or resizing an <iframe> would
 *     restart it from frame zero; a transform on an ancestor never touches it.
 *   - Slider's `loopLength` stays valid. It comes from `track.scrollWidth`,
 *     a layout value that transforms do not affect, and it is measured once
 *     at mount with no ResizeObserver.
 *   - No breakpoint flips inside SliderItem, so it needs no changes at all.
 *
 * Note the shell must not contain any `position: fixed` element: a transform
 * makes an element the containing block for fixed descendants, so anything
 * fixed inside here would scale down with the miniature. The header and the
 * info toggle are siblings of <main>, not descendants, which is why they stay
 * full size and clickable.
 */
export default function AppShell({ children }: { children: ReactNode }) {
    const { open, slotRef } = useInfo();
    const shellRef = useRef<HTMLDivElement>(null);
    const mountedRef = useRef(false);

    // The geometry the last fit targeted, so a re-fit that would land in exactly
    // the same place can bail out instead of restarting the transform.
    const lastFitRef = useRef<string | null>(null);

    const fit = useCallback(
        (animate: boolean) => {
            const shell = shellRef.current;
            if (!shell) return;

            const slot = slotRef.current;
            const duration = animate && !prefersReducedMotion() ? 0.6 : 0;

            // Closed: return to identity and strip the transform entirely, so the
            // shell stops being a containing block rather than sitting on an
            // identity matrix forever.
            if (!open || !slot) {
                lastFitRef.current = null;
                const vars: gsap.TweenVars = {
                    x: 0,
                    y: 0,
                    scale: 1,
                    transformOrigin: "0 0",
                    overwrite: "auto",
                };
                if (duration === 0) {
                    gsap.set(shell, { ...vars, clearProps: "transform,willChange" });
                } else {
                    gsap.to(shell, {
                        ...vars,
                        duration,
                        ease: "expo.inOut",
                        onStart: () => {
                            gsap.set(shell, { willChange: "transform" });
                        },
                        onComplete: () => {
                            gsap.set(shell, { clearProps: "transform,willChange" });
                        },
                    });
                }
                return;
            }

            const rect = slot.getBoundingClientRect();
            if (rect.width === 0 || rect.height === 0) return;

            // The slot's aspect ratio tracks the viewport's, so a single factor
            // covers both axes — this is what makes the mini state a true,
            // undistorted miniature rather than a stretched or cropped one.
            const k = rect.width / window.innerWidth;

            // Bail if this fit would land exactly where the last one did.
            //
            // ResizeObserver fires an initial callback the moment observe() is
            // called, not just on an actual resize. Without this guard that
            // callback lands one frame into the opening tween and, being a
            // duration-0 fit with overwrite:"auto", kills it — the miniature
            // would snap into place instead of easing, and the tween's
            // onComplete would never run to clear will-change.
            const signature = `${rect.left},${rect.top},${k}`;
            if (!animate && lastFitRef.current === signature) return;
            lastFitRef.current = signature;

            // transform-origin 0 0 on a shell whose box starts at viewport (0,0)
            // means GSAP's translate(x,y) scale(k) maps the shell's top-left
            // straight onto the slot's top-left.
            const vars: gsap.TweenVars = {
                x: rect.left,
                y: rect.top,
                scale: k,
                transformOrigin: "0 0",
                overwrite: "auto",
            };

            if (duration === 0) {
                gsap.set(shell, vars);
            } else {
                gsap.to(shell, {
                    ...vars,
                    duration,
                    ease: "expo.inOut",
                    // will-change only for the life of the tween. A permanently
                    // promoted layer holding N playing video iframes is a real
                    // memory cost, not a free hint.
                    onStart: () => {
                        gsap.set(shell, { willChange: "transform" });
                    },
                    onComplete: () => {
                        gsap.set(shell, { clearProps: "willChange" });
                    },
                });
            }
        },
        [open, slotRef]
    );

    // Animate on toggle, but not on the initial closed mount — the untransformed
    // shell is already the correct closed state.
    useEffect(() => {
        if (!mountedRef.current) {
            mountedRef.current = true;
            if (!open) return;
        }
        fit(true);
    }, [open, fit]);

    // Re-fit without animating whenever the slot's geometry settles somewhere new.
    //
    // ResizeObserver rather than a bare resize listener: on resize InfoPanel
    // re-renders the slot with a new aspect-ratio, and a window listener can run
    // before React has flushed that, measuring the stale box. ResizeObserver
    // fires after layout, so it always sees the settled geometry. The window
    // listener stays for the case where the slot moves without resizing.
    useEffect(() => {
        if (!open) return;

        const slot = slotRef.current;
        let raf = 0;
        const schedule = () => {
            cancelAnimationFrame(raf);
            raf = requestAnimationFrame(() => fit(false));
        };

        const observer = slot ? new ResizeObserver(schedule) : null;
        if (slot && observer) observer.observe(slot);
        window.addEventListener("resize", schedule);

        return () => {
            cancelAnimationFrame(raf);
            observer?.disconnect();
            window.removeEventListener("resize", schedule);
        };
    }, [open, fit, slotRef]);

    // h-dvh + overflow-hidden pins the shell to exactly the viewport box.
    // Without it the shell is as tall as <main>, which on short viewports
    // outgrows the screen (the mobile card is 90vw at aspect-4/5). body's
    // overflow:hidden clips that away, but scaling the shell would *render* it,
    // so the miniature would show content the user cannot see and spill out of
    // its slot. Clipping here reproduces what body already does: the closed
    // state is unchanged, and the mini state becomes an honest snapshot of the
    // viewport. Mirrors page.tsx's own dvh/screen split.
    return (
        <div
            ref={shellRef}
            className="h-dvh sm:h-screen overflow-hidden"
            style={{ transformOrigin: "0 0" }}
        >
            {/* While mini the site is an inert snapshot. Killing pointer events on
                the whole subtree is enough on its own: Draggable's trigger is
                #slider-section, so it stops receiving pointerdown, and card clicks
                die with it. No per-handler gating needed. */}
            <div className={open ? "pointer-events-none" : undefined}>{children}</div>
        </div>
    );
}
