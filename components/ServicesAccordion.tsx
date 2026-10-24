"use client";

import { useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import { prefersReducedMotion } from "@/lib/prefersReducedMotion";
import { PlusIcon } from "./ui/icons";
import type { Service } from "@/sanity/lib/fetch";


/**
 * The Services list in the info panel.
 *
 * Items open independently — opening one never closes another, so two
 * descriptions can be read against each other. The parent owns nothing but the
 * set of open ids; each item animates itself from its own `expanded` prop, so
 * the number of open items is not something the motion has to know about.
 */
export default function ServicesAccordion({ services }: { services: Service[] }) {
    const [openIds, setOpenIds] = useState<Set<string>>(new Set());

    return (
        // Not w-fit: a fit-content list sizes to the longest *title*, which
        // would force every description to wrap at that measure.
        <ul className="flex flex-col gap-1.5 pl-0.5 col-span-2">
            {services.map((service) => (
                <AccordionItem
                    key={service.id}
                    service={service}
                    expanded={openIds.has(service.id)}
                    // A fresh Set each time, never a mutation of `cur` —
                    // React compares by identity, and an in-place add would
                    // be the same object, so nothing would re-render.
                    onToggle={() =>
                        setOpenIds((cur) => {
                            const next = new Set(cur);
                            // delete() reports whether it removed anything, so
                            // the one call both closes an open item and
                            // identifies a closed one.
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

    const bodyId = `service-${service.id}`;
    const buttonId = `${bodyId}-toggle`;

    // All three moving parts in one effect so they cannot drift apart, but not
    // on one ease. The icon keeps InfoToggle's expo.inOut — the two plus
    // controls are on screen together and a 45° spin reads fine on it. A
    // *height* does not: expo.inOut moves 3px of a 36px reveal in the first
    // 150ms, then 30px in the next 100ms, then crawls the last 3px, and that
    // mid-tween lunge is what reads as unsmooth. power1.out spreads it evenly
    // (worst frame 3.0px against 8.0px) and is also what SliderItem's detail
    // tweens already use — they specify no ease, so they get GSAP's default.
    //
    // useLayoutEffect, not useEffect: the tween has to be queued before paint or
    // the first frame shows the un-animated end state.
    useLayoutEffect(() => {
        const icon = iconRef.current;
        const body = bodyRef.current;
        const text = textRef.current;
        if (!icon || !body || !text) return;

        const duration = prefersReducedMotion() ? 0 : 0.4;

        gsap.to(icon, {
            rotation: expanded ? 45 : 0,
            duration,
            ease: "expo.inOut",
            overwrite: true,
        });

        gsap.to(body, {
            height: expanded ? "auto" : 0,
            duration,
            // Direction-dependent, because the box has opposite jobs each way.
            // Opening it has to lead — power1.out moves immediately, so there is
            // room before the text arrives. Closing it has to lag: expo.inOut
            // holds ~90% height for the first 150ms, which is the whole window
            // the text needs to dissolve, and only then collapses. That also
            // makes the shutting box and the × unwinding to + the same curve
            // over the same 0.4s, so they read as one movement.
            ease: expanded ? "power1.out" : "expo.inOut",
            overwrite: true,
            // GSAP resolves "auto" to a pixel target to tween toward and leaves
            // that number on the element. Restore literal auto, or a description
            // that re-wraps to more lines on resize gets clipped by the stale
            // height it was measured at.
            onComplete: () => {
                if (expanded) gsap.set(body, { height: "auto" });
            },
        });

        // The fade rides the paragraph, not the wrapper — the wrapper is the
        // element being height-tweened, and its overflow-hidden is what the text
        // rises into. A translate takes no part in layout, so this y offset
        // cannot disturb the wrapper's height:"auto" measurement above.
        //
        // It travels *down* into place, where SliderItem's rises. Only the box's
        // bottom edge moves — its top is pinned under the title — so a downward
        // offset pushes the text into the advancing clip edge. Starting above
        // instead lets it descend out from behind the title, clipped at the top,
        // which is the edge the eye is already reading from. The wrapper's
        // overflow-hidden is what keeps the offset text from ever painting over
        // the button. 12px, not SliderItem's 50: these boxes are 36-73px tall, so
        // a 50px travel would be further than the box is deep.
        //
        // The reveal runs the icon's expo.inOut, deliberately *not* the box's
        // power1.out. Two eases that disagree is the point: expo.inOut is almost
        // flat for its first 40%, so the text stays invisible through exactly the
        // stretch where the box is growing fastest and is far too short to hold
        // it. By the time the text is half faded in the box is already ~75% open,
        // and it is ~94% open before the text is legible — so there is no longer
        // a window where a formed line sits against a clip edge. Matching the box
        // ease would fade the text in while the box is still 12px tall.
        if (expanded) {
            gsap.fromTo(
                text,
                { opacity: 0, y: -12 },
                {
                    opacity: 1,
                    y: 0,
                    duration,
                    ease: "expo.inOut",
                    overwrite: true,
                },
            );
        } else {
            // The text is the one part that does *not* follow the icon on close,
            // and it cannot: putting expo.inOut here holds it at ~91% opacity
            // until 150ms, and no box ease can outrun that — it peaks at 29px of
            // formed text sliced by the clip against 5px today. Coordination with
            // the icon is bought on the box above instead, leaving the text free
            // to clear out fast so there is nothing left to slice.
            gsap.to(text, {
                opacity: 0,
                duration: duration ? 0.2 : 0,
                ease: "power1.out",
                overwrite: true,
            });
        }
    }, [expanded]);

    return (
        <li>
            {/* The whole row is the button, which is what makes clicking either
                the icon or the text toggle it — no second handler needed. */}
            <button
                id={buttonId}
                type="button"
                onClick={onToggle}
                aria-controls={bodyId}
                aria-expanded={expanded}
                // `group` only so the icon can react to a press anywhere on the
                // row: :active matches the pressed element and its ancestors,
                // never its descendants, so a plain active: on the svg would
                // ignore clicks that land on the title. The row itself no longer
                // scales — see the icon below.
                className="group flex items-center gap-2.75 w-fit text-left cursor-pointer appearance-none bg-transparent border-none outline-none focus-visible:ring-1 focus-visible:ring-current text-lg xl:text-sm"
            >
                {/* The press scale lives on this wrapper, not on the svg. GSAP
                    writes `translate: none; rotate: none; scale: none` inline on
                    any element it transforms, to keep the individual transform
                    properties from fighting the matrix it manages — so an inline
                    `scale: none` sits on the svg permanently and no class could
                    ever win. The wrapper is untouched by GSAP, so its scale is
                    free, and a parent scale composes with the child's rotation
                    exactly as if they were on one element. */}
                <span className="inline-flex shrink-0 group-active:scale-95 transition-[scale] duration-150 ease-out-expo group-active:duration-75 motion-reduce:transition-none">
                    <PlusIcon size={9} ref={iconRef} />
                </span>
                {service.title}
            </button>

            {/* h-0 is a class rather than an inline style on purpose: InfoPanel
                server-renders, so without it the raw HTML ships every
                description at full height and they flash open before
                hydration. GSAP's inline height then takes over.
                pl-5.5 = the 14px icon + gap-2 (8px), so the text lines up under
                the title rather than under the plus. */}
            <div
                id={bodyId}
                ref={bodyRef}
                role="region"
                aria-labelledby={buttonId}
                inert={!expanded}
                className="h-0 overflow-hidden"
            >
                {/* Same measure as the intro paragraphs and the technologies
                    block, so the descriptions do not run wider than every
                    other prose block in the panel. */}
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
