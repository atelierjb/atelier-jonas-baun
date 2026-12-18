"use client";

import { useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import { prefersReducedMotion } from "@/lib/reducedMotion";
import { PlusIcon } from "../ui";
import type { Service } from "@/sanity/fetch";

/**
 * The Services list in the info panel. Items open independently (opening one
 * never closes another); each item animates itself from its `expanded` prop.
 */
export default function ServicesAccordion({ services }: { services: Service[] }) {
    const [openIds, setOpenIds] = useState<Set<string>>(new Set());

    return (
        // Not w-fit, or every description would wrap at the longest title's width.
        <ul className="flex flex-col gap-1.5 pl-0.5">
            {services.map((service) => (
                <AccordionItem
                    key={service.id}
                    service={service}
                    expanded={openIds.has(service.id)}
                    // A new Set (not a mutation), so React sees the change.
                    onToggle={() =>
                        setOpenIds((cur) => {
                            const next = new Set(cur);
                            // delete() returns false if it wasn't open: then open it.
                            if (!next.delete(service.id)) next.add(service.id);
                            return next;
                        })
                    }
                />
            ))}
        </ul>
    );
}

function AccordionItem({
    service,
    expanded,
    onToggle,
}: {
    service: Service;
    expanded: boolean;
    onToggle: () => void;
}) {
    const iconRef = useRef<SVGSVGElement>(null);
    const bodyRef = useRef<HTMLDivElement>(null);
    const textRef = useRef<HTMLParagraphElement>(null);
    const openedRef = useRef(false);

    const bodyId = `service-${service.id}`;
    const buttonId = `${bodyId}-toggle`;

    // Icon, body height and text animate together, each on its own ease (the
    // eases were tuned by eye; see the notes below). A layout effect, so the
    // tweens start before the first paint.
    useLayoutEffect(() => {
        const icon = iconRef.current;
        const body = bodyRef.current;
        const text = textRef.current;
        if (!icon || !body || !text) return;

        // Already closed in the server HTML: nothing to animate until opened.
        if (!expanded && !openedRef.current) return;
        openedRef.current = true;

        const duration = prefersReducedMotion() ? 0 : 0.25;

        gsap.to(icon, {
            rotation: expanded ? 45 : 0,
            duration,
            ease: "expo.out",
            overwrite: true,
        });

        gsap.to(body, {
            height: expanded ? "auto" : 0,
            duration,
            // Opening, the box leads so there is room before the text arrives;
            // closing, it holds while the text fades out, then collapses.
            ease: expanded ? "expo.out" : "expo.inOut",
            overwrite: true,
            // GSAP leaves a fixed pixel height behind; restore "auto" so the
            // text can re-wrap on resize without being clipped.
            onComplete: () => {
                if (expanded) gsap.set(body, { height: "auto" });
            },
        });

        // The text drops 12px into place from under the title. It fades in on
        // a slower ease than the box grows, so it only becomes legible once the
        // box is nearly open (never sliced by the edge).
        if (expanded) {
            gsap.fromTo(
                text,
                { opacity: 0, y: -12 },
                {
                    opacity: 1,
                    y: 0,
                    duration,
                    ease: "power1.out",
                    overwrite: true,
                },
            );
        } else {
            // Closing, the text clears out fast, before the box shrinks over it.
            gsap.to(text, {
                opacity: 0,
                duration: duration ? 0.12 : 0,
                ease: "power1.out",
                overwrite: true,
            });
        }
    }, [expanded]);

    return (
        <li>
            {/* The whole row is the button: icon and title both toggle it. */}
            <button
                id={buttonId}
                type="button"
                onClick={onToggle}
                aria-controls={bodyId}
                aria-expanded={expanded}
                // `group`, so pressing anywhere on the row presses the icon.
                // The padding fills the gap between rows (a bigger tap target);
                // the negative margin keeps it from moving anything.
                className="group py-0.75 -my-0.75 flex items-center gap-2.75 w-fit text-left cursor-pointer appearance-none bg-transparent border-none outline-none focus-visible:ring-1 focus-visible:ring-current"
            >
                {/* Press scale on a wrapper: GSAP owns the svg's transform
                    (it rotates it), which would override a scale class. */}
                <span className="inline-flex shrink-0 group-active:scale-95 transition-[scale] duration-150 ease-out-expo group-active:duration-75 motion-reduce:transition-none">
                    <PlusIcon size={9} ref={iconRef} />
                </span>
                {service.title}
            </button>

            {/* h-0 as a class, so the server HTML ships the descriptions
                closed; GSAP's inline height takes over after hydration. */}
            <div
                id={bodyId}
                ref={bodyRef}
                role="region"
                aria-labelledby={buttonId}
                inert={!expanded}
                className="h-0 overflow-hidden"
            >
                <p
                    ref={textRef}
                    className="text-pretty mt-1 mb-2 indent-5"
                >
                    {service.description}
                </p>
            </div>
        </li>
    );
}
