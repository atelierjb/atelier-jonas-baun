"use client";

import ProjectCard from "./ProjectCard";
import type { Project } from "@/sanity/fetch";
import { useMarquee } from "./useMarquee";

/**
 * The project marquee — the site's main view. Markup only; everything that
 * moves lives in `useMarquee`.
 */
export default function ProjectMarquee({ projects }: { projects: Project[] }) {
    const {
        containerRef,
        trackRef,
        items,
        activeIndex,
        captureOpenCardRef,
        handleItemToggle,
        resetInactivityTimer,
    } = useMarquee(projects);

    return (
        // From `md`, `reveal-on-load` fades this in from first paint (see
        // globals.css). Phones show it at once: the first cover is the largest
        // paint there, and the fade delayed it.
        <section
            id="marquee"
            className="w-full overflow-hidden pb-5 cursor-grab active:cursor-grabbing md:reveal-on-load"
            ref={containerRef}
            onMouseMove={resetInactivityTimer}
        >
            <div ref={trackRef} className="flex whitespace-nowrap gap-2 w-max">
                {items.map((project, index) => (
                    <ProjectCard
                        key={`${project.id}-${index}`}
                        project={project}
                        index={index}
                        isOpen={activeIndex === index}
                        captureOpenCardRef={captureOpenCardRef}
                        // One shared function, not a per-card closure, so the
                        // memoised cards don't re-render.
                        onToggle={handleItemToggle}
                    />
                ))}
            </div>
        </section>
    );
}
