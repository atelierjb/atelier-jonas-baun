"use client";

import { useLayoutEffect, useRef, useState, useEffect } from "react";
import Image from "next/image";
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
    index: number;
    isOpen: boolean;
    isCenter?: boolean;
    onToggle: () => void;
}

export default function SliderItem({ project, index, isOpen, isCenter, onToggle }: SliderItemProps) {
    // Local state removed, controlled by parent
    const containerRef = useRef<HTMLDivElement>(null);
    const visualRef = useRef<HTMLDivElement>(null);
    const detailsRef = useRef<HTMLDivElement>(null);
    const buttonRef = useRef<HTMLButtonElement>(null);
    const lastStateRef = useRef<Flip.FlipState | null>(null);

    // Visuals Logic
    const [currentVisualIndex, setCurrentVisualIndex] = useState(0);
    const hasMultipleVisuals = project.visuals && project.visuals.length > 1;
    // Combine primary visual (if exists) with visuals array, or just use what's available
    // Actually, user said "instead of relying on 1 big visual... I'd rather be able to have multiple visuals"
    // So if 'visuals' exists, we use that. If not, we fallback to 'visual'.
    const visuals = project.visuals && project.visuals.length > 0
        ? project.visuals
        : (project.visuals && project.visuals[0].src ? [project.visuals[0]] : []);

    const [isIntersecting, setIsIntersecting] = useState(false);

    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        const observer = new IntersectionObserver(([entry]) => {
            setIsIntersecting(entry.isIntersecting);
        }, { threshold: 0.1 });

        observer.observe(container);
        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        const videos = container.querySelectorAll("video");
        videos.forEach((video, index) => {
            if (isIntersecting && index === currentVisualIndex) {
                video.play().catch(() => { });
            } else {
                video.pause();
            }
        });
    }, [isIntersecting, currentVisualIndex]);

    const intervalRef = useRef<NodeJS.Timeout | null>(null);

    const handleMouseEnter = () => {
        if (!hasMultipleVisuals) return; // Don't cycle if only 1 visual

        // Start cycling
        // Clear any existing interval just in case
        if (intervalRef.current) clearInterval(intervalRef.current);

        intervalRef.current = setInterval(() => {
            setCurrentVisualIndex(prev => (prev + 1) % visuals.length);
        }, 800); // 800ms cycle
    };

    const handleMouseLeave = () => {
        if (intervalRef.current) {
            clearInterval(intervalRef.current);
            intervalRef.current = null;
        }
        setCurrentVisualIndex(0); // Revert to initial visual
    };

    // Reset index if we open/interact? User said: "showing the visual the loop stopped at and not the initial visual"
    // So we don't reset on mouse leave.
    // What if we open it? Should it keep cycling? Probably not.
    // If we close, it stays where it was? Yes.

    useEffect(() => {
        return () => {
            if (intervalRef.current) clearInterval(intervalRef.current);
        };
    }, []);


    const handleToggle = () => {
        const visual = visualRef.current;
        const details = detailsRef.current;
        const button = buttonRef.current;

        if (!visual || !details || !button) return;

        const state = Flip.getState(visual, { props: "padding" });

        // Store state immediately to be used as "from" state in effect
        lastStateRef.current = state;

        onToggle(); // Trigger parent toggle
    };

    useLayoutEffect(() => {
        const visual = visualRef.current;
        if (!visual) return;

        // Capture the "Target" state (the layout we just rendered)
        const state = Flip.getState(visual, { props: "padding" });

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
            scale: isOpen ? 1.1 : 1,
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

    const visualClass = isOpen
        ? "absolute md:relative p-0 aspect-[7/5] md:col-span-1 h-0 md:h-fit bg-zinc-100 dark:bg-zinc-800 cursor-pointer flex justify-center items-center" // Open State (Clickable to close)
        : "absolute p-5 opacity-100 aspect-[7/5] w-full h-full bg-zinc-100 dark:bg-zinc-800 z-10 flex justify-center items-center"; // Closed State (Full Cover)

    const activeVisual = visuals[currentVisualIndex];

    return (
        <div
            ref={containerRef}
            className="slider-item p-5 relative grid grid-cols-1 h-auto md:grid-cols-3 gap-x-5 w-[90vw] md:max-w-[700px] aspect-[4/5] md:!aspect-[12/11] bg-zinc-100 dark:bg-zinc-800 first:ml-5 overflow-hidden"
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
        >
            <div
                ref={visualRef}
                className={visualClass}
                onClick={isOpen ? handleToggle : undefined}
            >
                {/* project visual goes here */}
                <div className="relative w-full h-full flex justify-center items-center">
                    {visuals.map((visual, vIdx) => {
                        const isActive = vIdx === currentVisualIndex;

                        // Show active visual if hovered (currentVisualIndex changes), 
                        // OR if centered on mobile OR if it's the 0th visual
                        let visibilityClass = "opacity-0";
                        if (isActive || (isCenter && vIdx === 0)) {
                            visibilityClass = "opacity-100";
                        }

                        // Add group-hover:opacity-100 logic for the first visual (index 0) if it's not the active one
                        // Actually, since we want hover behavior to still apply, group-hover works well with Tailwind.
                        // Wait, hover cycling handled by JS state.

                        return (
                            <div
                                key={vIdx}
                                className={`absolute inset-0 flex justify-center items-center transition-opacity duration-300 ${visibilityClass}`}
                            >
                                {visual.type === "image" && (
                                    <Image
                                        src={visual.src}
                                        alt={project.title}
                                        width={1400}
                                        height={1000}
                                        sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                                        className="w-full h-auto aspect-[7/5] object-cover  pointer-events-none rounded-sm drop-shadow-sm"
                                    />
                                )}
                                {visual.type === "video" && (() => {
                                    const isBunnyStream = visual.src.includes("/play/");

                                    if (!isBunnyStream) {
                                        return (
                                            <video 
                                                src={visual.src}
                                                className="w-full h-auto aspect-[7/5] object-cover pointer-events-none rounded-sm drop-shadow-sm"
                                                autoPlay
                                                loop
                                                muted
                                                playsInline
                                                preload="metadata"
                                                style={{ border: "none" }}
                                            />
                                        );
                                    }

                                    const baseUrl = visual.src.replace("/play/", "/embed/");
                                    const embedUrl = `${baseUrl}?autoplay=true&loop=true&muted=true&preload=true&playsinline=true`;

                                    return (
                                        <iframe
                                            src={embedUrl}
                                            loading="lazy"
                                            className="w-full h-auto aspect-[7/5] pointer-events-none rounded-sm drop-shadow-sm"
                                            style={{ border: "none" }}
                                            allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture;"
                                            allowFullScreen={true}
                                        ></iframe>
                                    );
                                })()}
                            </div>
                        );
                    })}
                </div>
            </div>

            <button
                ref={buttonRef}
                onClick={handleToggle}
                className="absolute top-0 right-0 z-30 cursor-pointer flex flex-col items-center p-3 mix-blend-difference appearance-none bg-transparent border-none outline-none focus-visible:ring-1 focus-visible:ring-white focus-visible:rounded"
                aria-label={isOpen ? "Close project details" : "Open project details"}
            >
                <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="1.5" strokeLinecap="square" strokeLinejoin="round" className="lucide lucide-plus"><path d="M5 12h14"></path><path d="M12 5v14"></path></svg>
            </button>
            <div
                ref={detailsRef}
                className={`col-span-1 col-start-1 md:col-span-2 md:col-start-2 h-full w-[95%] md:w-[90%] -mt-[1px] text-zinc-900 dark:text-zinc-200 text-sm flex flex-col gap-4 ${!isOpen ? 'opacity-0' : ''}`}
            >
                <div className="flex flex-col gap-4">
                    <div className="flex justify-between items-start gap-2">
                        <div className="flex flex-col gap-1">
                            <p className="text-[9px] uppercase tracking-widest text-zinc-600 dark:text-zinc-400">Project</p>
                            <p className="flex gap-2 font-bold leading-none select-none">
                                {project.title}
                            </p>
                        </div>

                    </div>

                    <div className="flex flex-col gap-1">
                        <p className="text-[9px] uppercase tracking-widest text-zinc-600 dark:text-zinc-400">Description</p>
                        <p className="leading-[1.2] text-wrap">
                            {project.description}
                        </p>
                    </div>

                    {project.collaborator && project.collaborator.title && project.collaborator.name && (
                        <div className="flex flex-col gap-1">
                            <p className="text-[9px] uppercase tracking-widest text-zinc-600 dark:text-zinc-400">{project.collaborator.title}</p>
                            <a href={project.collaborator.url} target="_blank" rel="noopener noreferrer" className="w-fit">
                                <p className="flex gap-2 font-bold leading-none hover:text-zinc-500 dark:hover:text-zinc-500 transition-colors select-none">
                                    {project.collaborator.name}
                                </p>
                            </a>
                        </div>
                    )}


                    <div className="flex flex-col gap-1">
                        <p className="text-[9px] uppercase tracking-widest text-zinc-600 dark:text-zinc-400">Deliverables</p>
                        <div className="flex flex-wrap gap-1">
                            {project.tags.role.map((role, rIdx) => (
                                <div
                                    className="flex w-fit h-fit justify-center items-center px-[8px] py-[4px] rounded-xs bg-zinc-200 dark:bg-zinc-700 text-zinc-800 dark:text-zinc-200"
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
                            <p className="text-[9px] uppercase tracking-widest text-zinc-600 dark:text-zinc-400">Technologies</p>
                            <div className="flex flex-wrap gap-1">
                                {project.tags.stack.map((stack, sIdx) => (
                                    <div
                                        className="flex w-fit h-fit justify-center items-center px-[8px] py-[4px] rounded-xs bg-zinc-200 dark:bg-zinc-700 text-zinc-800 dark:text-zinc-200"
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
                            <p className="text-[9px] uppercase tracking-widest text-zinc-600 dark:text-zinc-400">Featured on</p>
                            <div className="flex flex-wrap gap-1">
                                {project.features.map((feature, fIdx) => (
                                    <a
                                        key={fIdx}
                                        href={feature.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    >
                                        <div
                                            className="flex w-fit h-fit justify-center items-center gap-1.5 px-[8px] py-[4px] rounded-xs bg-zinc-200 dark:bg-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-300 dark:hover:bg-zinc-600 transition-colors cursor-pointer"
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

                    {project.year && (
                        <div className="hidden md:flex flex-col gap-1">
                            <p className="text-[9px] uppercase tracking-widest text-zinc-600 dark:text-zinc-400">Year</p>
                            <p className="tabular-nums leading-none">
                                {project.year}
                            </p>
                        </div>
                    )}
                </div>

                {project.link && project.link.url && project.link.text && (
                    <div className="col-start-2 h-full flex flex-col gap-1 justify-end">
                        <p className="text-[9px] uppercase tracking-widest text-zinc-600 dark:text-zinc-400">Link</p>
                        <a href={project.link.url} target="_blank" rel="noopener noreferrer" className="w-fit hover:text-zinc-500 dark:hover:text-zinc-500 transition-colors">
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
                                <p className="leading-none tracking-tight">{project.link.text}</p>
                            </div>
                        </a>
                    </div>
                )}
            </div>
        </div>


    );
}
