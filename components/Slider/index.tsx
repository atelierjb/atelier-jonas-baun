"use client";

import SliderItem, { type Project } from "../SliderItem";
import { useMarquee } from "./useMarquee";

/**
 * The project marquee — the whole of the site's main view.
 *
 * Composition only. Every moving part lives in `useMarquee`, which owns the
 * single GSAP tween that drag, wheel and auto-play all scrub.
 */
export default function Slider({ projects }: { projects: Project[] }) {
    const {
        containerRef,
        trackRef,
        items,
        activeIndex,
        handleItemToggle,
        resetInactivityTimer,
    } = useMarquee(projects);

    return (
        // reveal-on-load fades the section in from first paint, without waiting
        // for hydration — it is what the page's LCP waits on. See globals.css.
        <section
            id="slider-section"
            className="w-full overflow-hidden pb-5 cursor-grab active:cursor-grabbing reveal-on-load"
            ref={containerRef}
            onMouseMove={resetInactivityTimer}
        >
            <div ref={trackRef} className="flex whitespace-nowrap gap-2 w-max">
                {items.map((project, index) => (
                    <SliderItem
                        key={`${project.id}-${index}`}
                        project={project}
                        index={index}
                        isOpen={activeIndex === index}
                        // The same function for every card, not a closure over
                        // `index` — SliderItem is memoised and passes the index
                        // back itself.
                        onToggle={handleItemToggle}
                    />
                ))}
            </div>
        </section>
    );
}
