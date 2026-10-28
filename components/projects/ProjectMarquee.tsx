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
        handleItemToggle,
        resetInactivityTimer,
    } = useMarquee(projects);

    return (
        // `reveal-on-load` fades this in from first paint (see globals.css).
        <section
            id="marquee"
            className="w-full overflow-hidden pb-5 cursor-grab active:cursor-grabbing reveal-on-load"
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
                        // One shared function, not a per-card closure, so the
                        // memoised cards don't re-render.
                        onToggle={handleItemToggle}
                    />
                ))}
            </div>
        </section>
    );
}
