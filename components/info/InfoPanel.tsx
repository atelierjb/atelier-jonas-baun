"use client";

import { memo, useEffect, useLayoutEffect, useRef } from "react";
import gsap from "gsap";
import { useInfo } from "./InfoContext";
import ServicesAccordion from "./ServicesAccordion";
import { prefersReducedMotion } from "@/lib/reducedMotion";
import { Field, RichText, TextLink } from "../ui";
import type { Info } from "@/sanity/fetch";

/**
 * The info text, beside the miniature (below it on phones). The content is the
 * `info` document from Sanity; empty sections are left out.
 *
 * It stays mounted when closed, just pushed off screen, so its fade-out can run.
 */
function InfoPanel({ info }: { info: Info }) {
    const { open, registerCapture } = useInfo();
    const textRef = useRef<HTMLDivElement>(null);

    // Where the panel was before the current toggle (see InfoContext).
    const prevRectRef = useRef<DOMRect | null>(null);

    useEffect(
        () =>
            registerCapture(() => {
                prevRectRef.current =
                    textRef.current?.getBoundingClientRect() ?? null;
            }),
        [registerCapture]
    );

    // On close, the layout change instantly pushes this panel off screen. So
    // pin it back where it was (a translate + its old width, so the text
    // doesn't re-wrap) and fade it there while the site grows over it. The fade
    // is short because the growing site covers the text within ~280ms.
    useLayoutEffect(() => {
        const el = textRef.current;
        if (!el) return;

        if (prefersReducedMotion()) {
            gsap.set(el, { clearProps: "width,x,y", opacity: open ? 1 : 0 });
            return;
        }

        if (open) {
            // Re-opened mid-close: fade back from where it is, instead of
            // restarting the full reveal (which would flash it out first).
            const interrupted = Number(gsap.getProperty(el, "opacity")) > 0;
            gsap.set(el, { clearProps: "width,x,y" });

            if (interrupted) {
                gsap.to(el, {
                    opacity: 1,
                    y: 0,
                    duration: 0.25,
                    ease: "expo.out",
                    overwrite: true,
                });
                return;
            }

            gsap.fromTo(
                el,
                { opacity: 0, y: 50 },
                {
                    opacity: 1,
                    y: 0,
                    duration: 0.4,
                    delay: 0.25,
                    ease: "expo.out",
                    overwrite: true,
                }
            );
            return;
        }

        const prev = prevRectRef.current;
        if (prev) {
            // Set the width and clear the transform first, then measure.
            gsap.set(el, { width: prev.width, x: 0, y: 0 });
            const next = el.getBoundingClientRect();

            // InfoShell resets the scroll after this runs (child effects run
            // first), so account for the current scroll position here.
            const scrollTop = el.parentElement?.scrollTop ?? 0;

            gsap.set(el, {
                x: prev.left - next.left,
                y: prev.top - (next.top + scrollTop),
            });
        }

        gsap.to(el, {
            opacity: 0,
            duration: 0.25,
            ease: "expo.in",
            overwrite: true,
            onComplete: () => {
                gsap.set(el, { clearProps: "width,x,y" });
            },
        });
    }, [open]);

    return (
        <div
            id="info-panel"
            ref={textRef}
            aria-label="Information"
            inert={!open}
            // Columns 3–4 of InfoShell's grid on md; below the miniature on phones.
            className="mt-5 md:mt-0 md:col-start-3 md:col-span-2 opacity-0 text-foreground"
        >
            <div className="relative flex flex-col gap-6 text-lead sm:max-w-[90%] min-h-[calc(100svh-2.5rem)]">
                <div className="flex flex-col indent-5 text-pretty -mt-0.5 mb-2">
                    <RichText value={info.intro} />
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-2 gap-x-5 gap-y-8">
                    {info.services.length > 0 && (
                        <Field label="Services">
                            <ServicesAccordion services={info.services} />
                        </Field>
                    )}

                    {info.contact.length > 0 && (
                        <Field label="Contact">
                            <div className="flex flex-col gap-2 indent-5">
                                <RichText value={info.contact} />
                            </div>
                        </Field>
                    )}

                    {info.experience.length > 0 && (
                        <Field label="Experience">
                            <div className="indent-5">
                                <RichText value={info.experience} />
                            </div>
                        </Field>
                    )}

                    {info.stack && (
                        <Field label="Stack">
                            <p className="indent-5">{info.stack}</p>
                        </Field>
                    )}

                    <div className="xl:col-span-2 grid grid-cols-2 gap-x-5 mb-10">
                        {info.links.length > 0 && (
                            <Field label="Links">
                                <ul className="indent-5">
                                    {info.links.map((link) => (
                                        <li key={link.url}>
                                            <TextLink
                                                href={link.url}
                                                external={!link.url.startsWith("mailto:")}
                                            >
                                                ↳ {link.label}
                                            </TextLink>
                                        </li>
                                    ))}
                                </ul>
                            </Field>
                        )}

                        {info.office.length > 0 && (
                            <Field label="Office">
                                {/* The font's ligatures misread these proper nouns. */}
                                <ul className="w-fit no-ligatures indent-5">
                                    {info.office.map((line, i) => (
                                        <li key={i}>{line}</li>
                                    ))}
                                </ul>
                            </Field>
                        )}
                    </div>
                </div>
                <p className="pt-8 lg:absolute lg:bottom-0 lg:pt-0">
                    {/* inline-block: on phones it wraps whole, between the sentences. */}
                    © 2026 Atelier Jonas Baun. <span className="inline-block">All rights reserved.</span>
                </p>
            </div>
        </div>
    );
}

/**
 * Memoised: `info` never changes on the client, so InfoShell's re-renders (it
 * re-measures on every resize) never re-render the panel.
 */
export default memo(InfoPanel);
