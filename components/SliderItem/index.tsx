"use client";

import { memo, useLayoutEffect, useRef } from "react";
import gsap from "gsap";
import { Flip } from "gsap/all";
import { PlusIcon } from "../ui/icons";
import ProjectVisual from "./ProjectVisual";
import ProjectDetails from "./ProjectDetails";
import { useProjectMedia } from "./useProjectMedia";
import type { Project } from "./types";

export type { Project };

if (typeof window !== "undefined") {
    gsap.registerPlugin(Flip);
}

// CSS props Flip should record and tween alongside the size/position morph, so
// they share its duration and ease instead of snapping on the class swap.
// borderRadius matters for type "full", which goes rounded-none -> rounded-card.
// Both getState() calls must pass the same list or the "from" state lacks them.
const FLIP_PROPS = "padding,borderRadius";

/**
 * One project card, and the open/closed morph between its two layouts.
 *
 * What stays here is what owns the three refs: the Flip choreography, the
 * toggle's press feedback, and the pre-commit state capture. Media loading is in
 * `useProjectMedia`; the two halves of the card render themselves.
 */
function SliderItem({
    project,
    index,
    isOpen,
    onToggle,
}: {
    project: Project;
    index: number;
    /**
     * Takes the index rather than closing over it, so the parent can pass one
     * stable function to every card. An inline `() => onToggle(index)` there
     * would be a fresh prop per card per render and would defeat the memo below.
     */
    onToggle: (index: number) => void;
    isOpen: boolean;
}) {
    const { containerRef, videoRef, posterRef, media } = useProjectMedia(project);

    const visualRef = useRef<HTMLDivElement>(null);
    const detailsRef = useRef<HTMLDivElement>(null);
    const buttonRef = useRef<HTMLButtonElement>(null);
    const lastStateRef = useRef<Flip.FlipState | null>(null);
    const pressedRef = useRef(false);

    const { reduceMotion } = media;

    // Press feedback runs through GSAP so that GSAP stays the sole owner of this
    // button's transform. A Tailwind active:scale-* would be silently wiped:
    // v4 emits the standalone `scale` property, and CSSPlugin nulls scale/rotate/
    // translate inline the first time it parses an element's transform.
    // Scale is multiplicative so a press composes with the open state (1.1)
    // instead of overwriting it.
    const pressTo = (pressed: boolean) => {
        pressedRef.current = pressed;
        if (!buttonRef.current) return;
        gsap.to(buttonRef.current, {
            scale: (isOpen ? 1.1 : 1) * (pressed ? 0.95 : 1),
            duration: reduceMotion ? 0 : pressed ? 0.075 : 0.15,
            ease: "expo.out",
            overwrite: "auto",
        });
    };

    // React gives no hook between the click and the re-render, so the "from"
    // state has to be captured here, before the parent toggles.
    const handleToggle = () => {
        if (!visualRef.current) return;
        lastStateRef.current = Flip.getState(visualRef.current, { props: FLIP_PROPS });
        onToggle(index);
    };

    useLayoutEffect(() => {
        const visual = visualRef.current;
        if (!visual) return;

        // The layout we just rendered — the Flip target.
        const state = Flip.getState(visual, { props: FLIP_PROPS });

        if (lastStateRef.current) {
            Flip.from(lastStateRef.current, {
                duration: 0.6,
                ease: "expo.inOut",
                absolute: true,
                onStart: () => {
                    gsap.set(visual, { zIndex: 20 });
                },
                onComplete: () => {
                    gsap.set(visual, { clearProps: "zIndex" });
                },
            });
        }

        // Becomes the "from" state for the next change.
        lastStateRef.current = state;

        gsap.to(buttonRef.current, {
            rotation: isOpen ? 45 : 0,
            scale: (isOpen ? 1.1 : 1) * (pressedRef.current ? 0.95 : 1),
            duration: 0.4,
            ease: "expo.inOut",
        });

        if (isOpen) {
            gsap.fromTo(
                detailsRef.current,
                { opacity: 0, y: 50 },
                { opacity: 1, y: 0, duration: 0.4, delay: 0.25 }
            );
        } else if (detailsRef.current) {
            gsap.to(detailsRef.current, { opacity: 0, y: 0, duration: 0.2 });
        }
    }, [isOpen]);

    // A closed "full" card is the one case where the visual reaches the card's
    // top-right corner, so the icon sits over video and takes `text-on-media`
    // rather than following the colour scheme.
    //
    // Coloured explicitly rather than via mix-blend-difference: Safari
    // re-resolved the blend backdrop whenever a layer below the button was
    // promoted — the visual's hover transition, or the <video> itself — which
    // made the icon invert and flicker on card hover. No drop-shadow either: it
    // compiles to a filter, and a filtered element over a playing video makes
    // Safari re-rasterise that region every frame.
    const isOverVideo = project.type === "full" && !isOpen;

    return (
        <div
            ref={containerRef}
            className="slider-item p-5 relative grid grid-cols-1 grid-rows-[4rem_1fr] md:grid-rows-1 h-auto md:grid-cols-3 gap-5 w-[90vw] md:max-w-[700px] aspect-[4/5] md:!aspect-[12/11] bg-surface first:ml-5 overflow-hidden"
        >
            <ProjectVisual
                ref={visualRef}
                videoRef={videoRef}
                posterRef={posterRef}
                project={project}
                media={media}
                isOpen={isOpen}
                onClick={handleToggle}
            />

            <button
                ref={buttonRef}
                onClick={handleToggle}
                onPointerDown={() => pressTo(true)}
                onPointerUp={() => pressTo(false)}
                onPointerLeave={() => pressTo(false)}
                onPointerCancel={() => pressTo(false)}
                // p-4.5 (18px), not p-3: the svg shrank from 30px to 18px, so the
                // padding grows by the same 12px to keep the button 54x54. That
                // holds both the hit area and the glyph's inset from the card
                // corner (was 12 + 6.25 of empty viewBox margin, now 18 flat).
                className={`absolute top-0 right-0 z-30 cursor-pointer flex flex-col items-center p-4.5 appearance-none bg-transparent border-none outline-none focus-visible:ring-1 focus-visible:ring-current ${isOverVideo ? "text-on-media" : "text-foreground"}`}
                aria-label={isOpen ? "Close project details" : "Open project details"}
            >
                <PlusIcon />
            </button>

            <ProjectDetails ref={detailsRef} project={project} isOpen={isOpen} />
        </div>
    );
}

/**
 * Memoised because the marquee mounts a card per case and the list re-renders for
 * reasons that have nothing to do with any individual card: `Slider` reads the
 * info context, so opening the info panel used to re-render every card — and each
 * card render rebuilds `media`, which re-renders `ProjectVisual` and makes React
 * diff every <video> element. That landed on the exact frame AppShell's 0.6s scale
 * tween starts.
 *
 * The props bail cleanly: `project` is one of the fetched case objects (a
 * repeat for too few cases copies references, not values), and the rest are
 * primitives plus one stable callback. The card whose `isOpen` actually changed
 * still re-renders, so the Flip morph is untouched.
 */
export default memo(SliderItem);
