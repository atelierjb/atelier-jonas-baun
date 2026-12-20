"use client";

import { memo, useLayoutEffect, useRef } from "react";
import gsap from "gsap";
import { Flip } from "gsap/all";
import { PlusIcon } from "../ui";
import { prefersReducedMotion } from "@/lib/reducedMotion";
import type { Project } from "@/sanity/fetch";
import ProjectVisual from "./ProjectVisual";
import ProjectDetails from "./ProjectDetails";
import { useProjectMedia } from "./useProjectMedia";

if (typeof window !== "undefined") {
    gsap.registerPlugin(Flip);
}

// Extra CSS props Flip animates with the morph. (Corner radii are not here: they are squircle masks,
// animated by CSS in ProjectVisual.)
const FLIP_PROPS = "padding";

/**
 * One project card: the visual, the +/× button and the details, plus the GSAP
 * Flip morph between closed (big visual) and open (thumbnail + details).
 * Video loading lives in `useProjectMedia`.
 */
function ProjectCard({
    project,
    index,
    isOpen,
    captureOpenCardRef,
    onToggle,
}: {
    project: Project;
    index: number;
    /** Takes the index, so the marquee can pass one stable function to every card. */
    onToggle: (index: number) => void;
    isOpen: boolean;
    /** The open card puts its capture function here; the marquee calls it before closing it. */
    captureOpenCardRef: React.RefObject<(() => void) | null>;
}) {
    const { containerRef, videoRef, posterRef, media } = useProjectMedia(project, index === 0);

    const visualRef = useRef<HTMLDivElement>(null);
    const detailsRef = useRef<HTMLDivElement>(null);
    const buttonRef = useRef<HTMLButtonElement>(null);
    const lastStateRef = useRef<Flip.FlipState | null>(null);
    const pressedRef = useRef(false);

    const { reduceMotion } = media;

    // Press feedback through GSAP, not `active:scale-*`: GSAP owns this
    // button's transform and would wipe a Tailwind scale. Multiplied, so a
    // press composes with the open state's 1.1.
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

    // Flip needs the "before" layout, so capture it here, before React re-renders.
    const capture = () => {
        if (!visualRef.current) return;
        lastStateRef.current = Flip.getState(visualRef.current, { props: FLIP_PROPS });
    };

    const handleToggle = () => {
        // An open card is captured by the marquee as it closes (below). Twice
        // would end a running morph first, and the card would jump.
        if (!isOpen) capture();
        onToggle(index);
    };

    // A wheel, a drag or another card can also close this one.
    useLayoutEffect(() => {
        if (!isOpen) return;
        captureOpenCardRef.current = capture;
        return () => {
            captureOpenCardRef.current = null;
        };
    }, [isOpen, captureOpenCardRef]);

    useLayoutEffect(() => {
        const visual = visualRef.current;
        const details = detailsRef.current;
        if (!visual || !details) return;

        // Nothing captured: the first render. The markup is already the closed
        // card, and measuring all of them here slowed down the page load.
        const before = lastStateRef.current;
        lastStateRef.current = null;
        if (!before) return;

        // Reduced motion: the layout switches at once, and the text only fades.
        const still = prefersReducedMotion();

        if (!still) {
            Flip.from(before, {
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

        gsap.to(buttonRef.current, {
            rotation: isOpen ? 45 : 0,
            scale: (isOpen ? 1.1 : 1) * (pressedRef.current ? 0.95 : 1),
            duration: still ? 0 : 0.4,
            ease: "expo.inOut",
        });

        // The block fades as a whole; its rows rise into place one after another.
        // overwrite, so a quick second click never leaves an earlier fade running.
        const rows = details.querySelectorAll("[data-reveal]");
        if (!isOpen) {
            gsap.to(details, { opacity: 0, duration: 0.2, overwrite: true });
            // Also stops rows still waiting their turn from appearing mid-fade.
            gsap.to(rows, { y: 0, duration: 0.2, overwrite: true });
        } else if (still || Number(gsap.getProperty(details, "opacity")) > 0) {
            // Re-opened mid-close: fade back from where it is.
            gsap.to([details, ...rows], { opacity: 1, y: 0, duration: 0.25, ease: "expo.out", overwrite: true });
        } else {
            gsap.set(details, { opacity: 1 });
            gsap.fromTo(
                rows,
                { opacity: 0, y: 50 },
                { opacity: 1, y: 0, duration: 0.4, delay: 0.25, stagger: 0.03, overwrite: true }
            );
        }
    }, [isOpen]);

    // On a closed "full" card the button sits over the video, so it stays white
    // in both colour schemes. (Not mix-blend or a drop-shadow: both made Safari
    // flicker or repaint over playing video.)
    const isOverVideo = project.type === "full" && !isOpen;

    return (
        <div
            ref={containerRef}
            className="p-5 relative grid grid-cols-1 grid-rows-[4rem_1fr] md:grid-rows-1 h-auto md:grid-cols-3 gap-5 w-[90vw] md:max-w-[700px] aspect-[4/5] md:!aspect-[12/11] bg-surface first:ml-5 overflow-hidden"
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
                // p-4.5 around the 18px icon: a 54×54 hit area.
                className={`absolute top-0 right-0 z-30 cursor-pointer flex flex-col items-center p-4.5 appearance-none bg-transparent border-none outline-none focus-visible:ring-1 focus-visible:ring-current ${isOverVideo ? "text-on-media" : "text-foreground"}`}
                aria-label={`${isOpen ? "Close" : "Open"} ${project.title}`}
                aria-expanded={isOpen}
            >
                <PlusIcon />
            </button>

            <ProjectDetails ref={detailsRef} project={project} isOpen={isOpen} />
        </div>
    );
}

/**
 * Memoised: the marquee re-renders for reasons unrelated to any one card (it
 * reads the info context), and re-rendering every card re-diffs every <video>
 * right as the info view animates. Only the card whose `isOpen` changes renders.
 */
export default memo(ProjectCard);
