"use client";

import { useLayoutEffect, useRef, useState, useEffect } from "react";
import gsap from "gsap";
import { Flip } from "gsap/all";

if (typeof window !== "undefined") {
    gsap.registerPlugin(Flip);
}

interface Project {
    id: number;
    title: string;
    description: string;
    year: number;
    type: string;
    visuals?: {
        type: string;
        src: string;
    }[];
    link: { text?: string, url?: string };
    collaborator?: {
        title?: string;
        name?: string;
        url?: string;
    } | null;
    tags: {
        stack: string[];
        role: string[];
    };
    features: {
        name: string;
        url: string;
    }[]
}

interface SliderItemProps {
    project: Project;
    isOpen: boolean;
    onToggle: () => void;
}

// CSS props Flip should record and tween alongside the size/position morph, so
// they share its duration and ease instead of snapping on the class swap.
// borderRadius matters for type "full", which goes rounded-none -> rounded-sm.
// Both getState() calls must pass the same list or the "from" state lacks them.
const FLIP_PROPS = "padding,borderRadius";

export default function SliderItem({ project, isOpen, onToggle }: SliderItemProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const visualRef = useRef<HTMLDivElement>(null);
    const detailsRef = useRef<HTMLDivElement>(null);
    const buttonRef = useRef<HTMLButtonElement>(null);
    const lastStateRef = useRef<Flip.FlipState | null>(null);
    const pressedRef = useRef(false);

    // Read reduced-motion once. This subtree is client-only (Slider is
    // dynamically imported with ssr:false), so there is no hydration mismatch.
    const [reduceMotion] = useState(
        () => typeof window !== "undefined" &&
            window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );

    // Compute visual info at the top level so effects can close over it
    const visual = project.visuals && project.visuals.length > 0
        ? project.visuals[0]
        : null;
    const isBunnyStream = visual?.type === "video" && visual.src.includes("/play/");
    const embedUrl = isBunnyStream
        ? `${visual!.src.replace("/play/", "/embed/")}?autoplay=${reduceMotion ? "false" : "true"}&loop=true&muted=true&preload=true&playsinline=true`
        : null;

    const [isIntersecting, setIsIntersecting] = useState(false);
    // iframeSrc starts null — only set when the item enters the viewport.
    // This prevents Bunny CDN videos from loading until actually needed,
    // since native loading="lazy" doesn't work for off-screen horizontal items.
    const [iframeSrc, setIframeSrc] = useState<string | null>(null);
    const iframeLoadedRef = useRef(false);

    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        const observer = new IntersectionObserver(([entry]) => {
            setIsIntersecting(entry.isIntersecting);
            // Set iframe src once on first intersection — never unload
            if (entry.isIntersecting && embedUrl && !iframeLoadedRef.current) {
                iframeLoadedRef.current = true;
                setIframeSrc(embedUrl);
            }
        }, { threshold: 0.1 });

        observer.observe(container);
        return () => observer.disconnect();
    }, [embedUrl]);

    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        const video = container.querySelector("video");
        if (video) {
            if (isIntersecting && !reduceMotion) {
                video.play().catch(() => { });
            } else {
                video.pause();
            }
        }
    }, [isIntersecting, reduceMotion]);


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

    const handleToggle = () => {
        const visual = visualRef.current;
        const details = detailsRef.current;
        const button = buttonRef.current;

        if (!visual || !details || !button) return;

        const state = Flip.getState(visual, { props: FLIP_PROPS });

        // Store state immediately to be used as "from" state in effect
        lastStateRef.current = state;

        onToggle(); // Trigger parent toggle
    };

    useLayoutEffect(() => {
        const visual = visualRef.current;
        if (!visual) return;

        // Capture the "Target" state (the layout we just rendered)
        const state = Flip.getState(visual, { props: FLIP_PROPS });

        // If we have a previous state, animate FROM it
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
                }
            });
        }

        // Update the ref to be the current state, so it can be the "from" state for the NEXT change
        lastStateRef.current = state;

        // Animate Button Rotation
        gsap.to(buttonRef.current, {
            rotation: isOpen ? 45 : 0,
            scale: (isOpen ? 1.1 : 1) * (pressedRef.current ? 0.95 : 1),
            duration: 0.4,
            ease: "expo.inOut"
        });

        // Animate Details Reveal
        if (isOpen) {
            gsap.fromTo(detailsRef.current,
                { opacity: 0, y: 50 },
                { opacity: 1, y: 0, duration: 0.4, delay: 0.25 }
            );
        } else {
            // Check if we actually have details ref visible (optimization)
            if (detailsRef.current) {
                gsap.to(detailsRef.current,
                    { opacity: 0, y: 0, duration: 0.2 }
                );
            }
        }

    }, [isOpen]);


    // Styles for Visual State
    // Initial !isOpen: Takes up entire slider-item (absolute inset-0)
    // Toggled isOpen: Relative, w-[85%], aspect-[5/4]

    const isFull = project.type === "full";

    // The toggle icon is coloured explicitly rather than via mix-blend-difference.
    // Safari re-resolved the blend backdrop whenever a layer below the button was
    // promoted — the visual's hover:scale-101 transition, or the <video> itself —
    // which made the icon invert and flicker on card hover. The blend only ever
    // produced two fixed colours here anyway (white over zinc-100 -> #0b0b0a,
    // over zinc-900 -> #e7e7e4), so naming them loses nothing and is stable
    // across browsers. Matches the treatment on the Nav toggle.
    //
    // A closed "full" card is the one case where the visual reaches the card's
    // top-right corner, so the icon sits over video and stays white there rather
    // than following the colour scheme. No drop-shadow: it compiles to a filter,
    // and a filtered element over a playing video makes Safari re-rasterise that
    // region every frame.
    const isOverVideo = isFull && !isOpen;

    const visualClass = isOpen
        ? isFull
            ? "relative p-0 overflow-hidden rounded-sm aspect-[7/5] col-span-1 row-span-1 h-16 md:h-fit bg-neutral-100 dark:bg-neutral-900 cursor-pointer"          // Full – open: rounded-sm thumbnail
            : "relative p-0 aspect-[7/5] col-span-1 row-span-1 h-16 md:h-fit bg-neutral-100 dark:bg-neutral-900 cursor-pointer flex justify-center items-center"   // Contained – open
        : isFull
            ? "absolute p-0 opacity-100 rounded-none w-full h-full overflow-hidden bg-neutral-100 dark:bg-neutral-900 z-10"                                         // Full – closed: full-bleed, sharp corners
            : "absolute p-5 opacity-100 aspect-[7/5] w-full h-full bg-neutral-100 dark:bg-neutral-900 z-10 flex justify-center items-center";                       // Contained – closed

    return (
        <div
            ref={containerRef}
            className="slider-item p-5 relative grid grid-cols-1 grid-rows-[4rem_1fr] md:grid-rows-1 h-auto md:grid-cols-3 gap-5 w-[90vw] md:max-w-[700px] aspect-[4/5] md:!aspect-[12/11] bg-neutral-100 dark:bg-neutral-900 first:ml-5 overflow-hidden"
        >
            <div
                ref={visualRef}
                className={visualClass}
                onClick={isOpen ? handleToggle : undefined}
            >
                {/* project visual goes here */}
                {visual && (
                    isFull ? (
                        // Full type: inner content is ALWAYS absolute inset-0 regardless of open/closed.
                        // This ensures Flip only animates the outer wrapper (size + position) with no
                        // inner DOM restructuring mid-animation, which was causing the visual jump.
                        <div className="absolute inset-0 overflow-hidden">
                            {visual.type === "video" && (
                                isBunnyStream ? (
                                    <iframe
                                        src={iframeSrc ?? undefined}
                                        className="absolute inset-0 w-full h-full pointer-events-none"
                                        style={{ border: "none" }}
                                        allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture;"
                                        allowFullScreen={true}
                                    />
                                ) : (
                                    <video
                                        src={visual.src}
                                        className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                                        autoPlay={!reduceMotion}
                                        loop
                                        muted
                                        playsInline
                                        preload="metadata"
                                        style={{ border: "none" }}
                                    />
                                )
                            )}
                        </div>
                    ) : (
                        // Contained type: aspect-ratio wrapper, unchanged from original
                        <div className="relative w-full h-full flex justify-center items-center hover:scale-101 active:scale-100 transition-transform duration-300">
                            {visual.type === "video" && (
                                isBunnyStream ? (
                                    <div className="relative w-full" style={{ paddingBottom: "71.428%" }}>
                                        <iframe
                                            src={iframeSrc ?? undefined}
                                            className="absolute inset-0 w-full h-full pointer-events-none rounded-sm"
                                            style={{ border: "none" }}
                                            allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture;"
                                            allowFullScreen={true}
                                        />
                                    </div>
                                ) : (
                                    <div className="relative w-full rounded-sm shadow-sm hover:shadow-md transition-all duration-500 ease-in-out shadow-neutral-900/5 dark:shadow-black/50" style={{ paddingBottom: "71.428%" }}>
                                        <video
                                            src={visual.src}
                                            className="absolute inset-0 w-full h-full object-cover pointer-events-none rounded-sm"
                                            autoPlay={!reduceMotion}
                                            loop
                                            muted
                                            playsInline
                                            preload="metadata"
                                            style={{ border: "none" }}
                                        />
                                    </div>
                                )
                            )}
                        </div>
                    )
                )}
            </div>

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
                className={`absolute top-0 right-0 z-30 cursor-pointer flex flex-col items-center p-4.5 appearance-none bg-transparent border-none outline-none focus-visible:ring-1 focus-visible:ring-current focus-visible:rounded ${isOverVideo ? "text-white" : "text-neutral-900 dark:text-neutral-200"}`}
                aria-label={isOpen ? "Close project details" : "Open project details"}
            >
                {/* Same glyph geometry as InfoToggle and the services accordion:
                    an 18px box on the tight 14-unit viewBox, so all three pluses
                    render at 18px with a 1.93px stroke. overflow-visible is
                    required with this viewBox — the square linecaps extend 0.75
                    units past each end of the path and would otherwise clip. */}
                <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="5 5 14 14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" strokeLinejoin="round" className="lucide lucide-plus overflow-visible"><path d="M5 12h14"></path><path d="M12 5v14"></path></svg>
            </button>
            <div
                ref={detailsRef}
                className={`col-span-1 col-start-1 row-span-1 row-start-2 md:row-start-1 md:col-span-2 md:col-start-2 h-full w-[95%] md:w-[90%] -mt-[1px] text-neutral-900 dark:text-neutral-200 text-sm tracking-[-0.005em] flex flex-col gap-4 ${!isOpen ? 'opacity-0' : ''}`}
            >
                <div className="flex flex-col gap-4">
                    <div className="flex justify-between items-start gap-2">
                        <div className="flex flex-col gap-1">
                            <p className="text-[9px] uppercase tracking-widest text-neutral-600 dark:text-neutral-400">Project</p>
                            <p className="flex gap-2 leading-none select-none">
                                {project.title}
                            </p>
                        </div>

                    </div>

                    {/* <div className="hidden sm:flex flex-col gap-1">
                        <p className="text-[9px] uppercase tracking-widest text-neutral-600 dark:text-neutral-400">Description</p>
                        <p className="leading-[1.2] text-wrap">
                            {project.description}
                        </p>
                    </div> */}

                    {project.collaborator && project.collaborator.title && project.collaborator.name && (
                        <div className="flex flex-col gap-1">
                            <p className="text-[9px] uppercase tracking-widest text-neutral-600 dark:text-neutral-400">{project.collaborator.title}</p>
                            <a href={project.collaborator.url} target="_blank" rel="noopener noreferrer" className="w-fit">
                                <p className="flex gap-2 leading-none hover:text-neutral-500 dark:hover:text-neutral-500 transition-colors select-none">
                                    {project.collaborator.name}
                                </p>
                            </a>
                        </div>
                    )}


                    <div className="flex flex-col gap-1">
                        <p className="text-[9px] uppercase tracking-widest text-neutral-600 dark:text-neutral-400">Deliverables</p>
                        <div className="flex flex-wrap gap-1">
                            {project.tags.role.map((role, rIdx) => (
                                <div
                                    className="flex w-fit h-fit justify-center items-center px-[8px] py-[4px] rounded-xs bg-neutral-200 dark:bg-neutral-700 text-neutral-800 dark:text-neutral-200"
                                    key={rIdx}
                                >
                                    <p className="text-[9px] tracking-widest uppercase text-nowrap">
                                        {role}
                                    </p>
                                </div>
                            ))}
                        </div>
                    </div>

                    {project.tags.stack.length > 0 && (
                        <div className="hidden sm:flex flex-col gap-1">
                            <p className="text-[9px] uppercase tracking-widest text-neutral-600 dark:text-neutral-400">Technologies</p>
                            <div className="flex flex-wrap gap-1">
                                {project.tags.stack.map((stack, sIdx) => (
                                    <div
                                        className="flex w-fit h-fit justify-center items-center px-[8px] py-[4px] rounded-xs bg-neutral-200 dark:bg-neutral-700 text-neutral-800 dark:text-neutral-200"
                                        key={sIdx}
                                    >
                                        <p className="text-[9px] tracking-widest uppercase text-nowrap">
                                            {stack}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {project.features && project.features.length > 0 && (
                        <div className="flex flex-col gap-1">
                            <p className="text-[9px] uppercase tracking-widest text-neutral-600 dark:text-neutral-400">Featured on</p>
                            <div className="flex flex-wrap gap-1">
                                {project.features.map((feature, fIdx) => (
                                    <a
                                        key={fIdx}
                                        href={feature.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    >
                                        <div
                                            className="flex w-fit h-fit justify-center items-center gap-1.5 px-[8px] py-[4px] rounded-xs bg-neutral-200 dark:bg-neutral-700 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-300 dark:hover:bg-neutral-600 transition-colors cursor-pointer"
                                        >
                                            <svg
                                                xmlns="http://www.w3.org/2000/svg"
                                                width="10"
                                                height="10"
                                                viewBox="0 0 24 24"
                                                fill="none"
                                                stroke="currentColor"
                                                strokeWidth="2.5"
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                                className="lucide lucide-external-link-icon lucide-external-link mb-[1px]"
                                            >
                                                <path d="M15 3h6v6" />
                                                <path d="M10 14 21 3" />
                                                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                                            </svg>
                                            <p className="text-[9px] tracking-widest uppercase text-nowrap">
                                                {feature.name}
                                            </p>
                                        </div>
                                    </a>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                {project.link && project.link.url && project.link.text && (
                    <div className="col-start-2 h-full flex flex-col gap-1 justify-end">
                        <p className="text-[9px] uppercase tracking-widest text-neutral-600 dark:text-neutral-400">Link</p>
                        <a href={project.link.url} target="_blank" rel="noopener noreferrer" className="w-fit hover:text-neutral-500 dark:hover:text-neutral-500 transition-colors">
                            <div className="flex justify-center items-center w-fit h-fit gap-1 cursor-pointer">
                                <svg
                                    xmlns="http://www.w3.org/2000/svg"
                                    width="12"
                                    height="12"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2.5"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    className="lucide lucide-external-link-icon lucide-external-link mb-[1px]"
                                >
                                    <path d="M15 3h6v6" />
                                    <path d="M10 14 21 3" />
                                    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                                </svg>
                                <p className="leading-none">{project.link.text}</p>
                            </div>
                        </a>
                    </div>
                )}
            </div>
        </div>


    );
}
