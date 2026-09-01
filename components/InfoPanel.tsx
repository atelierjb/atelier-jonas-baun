"use client";

import { memo, useEffect, useLayoutEffect, useRef } from "react";
import gsap from "gsap";
import { useInfo } from "./InfoContext";
import ServicesAccordion from "./ServicesAccordion";
import { prefersReducedMotion } from "@/lib/prefersReducedMotion";
import Field from "./ui/Field";
import TextLink from "./ui/TextLink";

const LINKS = [
    { label: "Mail", href: "mailto:atelier@jonasbaun.com" },
    { label: "LinkedIn", href: "https://www.linkedin.com/in/jonasbaun" },
    { label: "Instagram", href: "https://www.instagram.com/jonasbaun" },
    { label: "GitHub", href: "https://github.com/atelierjb" },
] as const;

/**
 * The info text. A flow sibling of the miniature inside AppShell's scroll root,
 * so on mobile the two scroll together as one column and on md they sit side by
 * side.
 *
 * It stays mounted and in flow when closed — it simply lands off-screen past
 * the viewport-sized frame, where the scroll root's overflow-hidden keeps it
 * from creating a scrollbar. That means its fade-out can actually run, and it
 * needs no scroll container of its own.
 */
function InfoPanel() {
    const { open, registerCapture } = useInfo();
    const textRef = useRef<HTMLDivElement>(null);

    // The panel's viewport box as it was *before* the current flip, so the close
    // can pin it back to where it visually was. Same pre-commit measurement
    // AppShell takes for the frame — React gives no hook between the click and
    // the re-render, so it has to happen in the event handler.
    const prevRectRef = useRef<DOMRect | null>(null);

    useEffect(
        () =>
            registerCapture(() => {
                prevRectRef.current =
                    textRef.current?.getBoundingClientRect() ?? null;
            }),
        [registerCapture]
    );

    // Closing relocates this panel instantly, before any of it can be animated:
    // the scroll root drops its grid and padding and the frame snaps back to
    // viewport-sized, which pushes this — a plain block sibling *after* the
    // frame — straight below the fold, where the scroll root's overflow-hidden
    // clips it. Left alone the text is simply gone on the click, and no fade
    // timing can change that because it is no longer on screen to fade.
    //
    // So pin it back: translate by the difference between where it was and where
    // the flip just put it, and hold its old width so the text does not re-wrap
    // at a different measure on the way out. It then fades in place while the
    // shell grows over it — the two motions read as one.
    //
    // The hide has a hard deadline, which is what sizes it: the growing shell's
    // edge reaches this text about 210ms in and has covered it by ~280ms, so
    // anything still running past that plays behind the restored site and is
    // simply not seen. Hence no delay and a short duration — the fade has to
    // land inside that window or it may as well not exist. (Reveal is the
    // opposite problem and can afford its 0.25 delay: nothing occludes it.)
    //
    // A transform rather than position: fixed, so the box stays in flow and needs
    // no captured top/left to sit correctly once it is cleared again. Note it
    // buys no paint-order advantage: a transformed element paints in the
    // positioned-descendants step just as a fixed one would, and being a later
    // sibling than the frame it would float over the restored site. AppShell's
    // frame carries z-10 to win that back — without it the text hangs on top of
    // the cards for the whole close.
    //
    // Note this must own `y` outright — the hide tween animates opacity only, or
    // it would tween the pin away while the text is still standing on it.
    useLayoutEffect(() => {
        const el = textRef.current;
        if (!el) return;

        if (prefersReducedMotion()) {
            gsap.set(el, { clearProps: "width,x,y", opacity: open ? 1 : 0 });
            return;
        }

        if (open) {
            // Still on screen means this is a close being interrupted, not a
            // fresh reveal. Drop the pin — the grid puts the text back at exactly
            // the position it was pinned to, so nothing moves — and reverse the
            // fade from wherever it got to. Replaying the fromTo would shove it
            // back to opacity 0 at y: 50 and sit out the delay first, which is
            // the flinch you see when toggling quickly.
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
            // Width and a cleared transform first, so `next` is measured on the
            // box the text will actually keep rather than a stale offset.
            gsap.set(el, { width: prev.width, x: 0, y: 0 });
            const next = el.getBoundingClientRect();

            // AppShell resets the scroll root to the top on close, and that has
            // not happened yet: layout effects run child-before-parent, so this
            // fires first and `next` is still measured against the user's scroll
            // position. Add it back, or a panel closed while scrolled — the
            // normal case on mobile, where the text scrolls under the miniature —
            // pins itself wherever the scroll happened to be.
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
            // Columns 3-4 of AppShell's 4-column grid on md, leaving column 2
            // as a gutter between the miniature and the text. Stacked below the
            // miniature on mobile, where the two scroll together.
            className="mt-5 md:mt-0 md:col-start-3 md:col-span-2 opacity-0 text-foreground"
        >
            <div className="relative flex flex-col gap-6 text-body sm:max-w-[90%] min-h-[calc(100svh-2.5rem)]">
                <div className="flex flex-col text-lead indent-5 text-pretty -mt-0.5 mb-2">
                    {/* <p>
                        Hey! 👋 I’m a design engineer. I build bespoke frontend and full-stack web solutions, then take them past merely implemented into a cohesive experience.
                    </p> */}
                    <p>
                        Atelier Jonas Baun is the independent practice of, you guessed it, me Jonas Baun! I build bespoke frontend and full-stack web solutions, then take them past merely implemented into a cohesive experience.
                    </p>
                    <p>
                        Simplicity has always been at the core of my practice, being intentional about what’s essential in order to achieve clarity. It isn’t just an aesthetic preference. I apply it the same way to a layout and to a component’s interactions: everything has to earn its place.
                    </p>
                    <p>
                        My foundation as a designer gives me an intuition for more than how a design looks: it’s knowing which easing curve makes an interaction feel right, and caring enough to adjust it until it does.
                    </p>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-2 gap-x-5 gap-y-8">
                    <Field label="Services">
                        <ServicesAccordion />
                    </Field>

                    <Field label="Contact">
                        <div className="flex flex-col gap-2">
                            <p className="indent-5">
                                Currently taking on new projects. Feel free to reach out at:{" "}
                                <TextLink href="mailto:atelier@jonasbaun.com" external={false}>
                                    atelier@jonasbaun.com
                                </TextLink>
                            </p>
                        </div>
                    </Field>

                    {/* <Field label="Collaborators">
                        <p className="w-fit indent-5 align-top">
                            On Display, OFF.group, RICH&HANC&BOBB, eTypes, Playtype, Grilli Type, William Becker, Kunde&Co, Den Frie Udstillingsbygning, ARENSBAK™, Paw Poulsen, Hey Jack Studio
                        </p>
                    </Field> */}



                    <Field label="Experience">
                        <div>
                            <p className="w-fit indent-5">
                                I hold a master&apos;s degree from The Royal Danish Academy&apos;s School of Design, and have worked in design at e-Types, Playtype and Grilli Type.
                            </p>
                            <p className="w-fit indent-5">
                                Technology ran alongside it the whole time: I taught myself to build the things I designed, and since 2024 that&apos;s been my primary focus.
                            </p>
                        </div>
                    </Field>

                    <Field label="Stack">
                        {/* Parked: the same list as chips rather than prose.
                            <div className="flex flex-wrap gap-1 col-span-2">
                                {STACK.map((name) => <Tag key={name}>{name}</Tag>)}
                            </div> */}
                        <p className="indent-5">
                            React, Next.js, TypeScript, JavaScript, CSS, Tailwind CSS, GSAP, (Framer) Motion, Sanity, WordPress, Shopify Liquid, Figma, Adobe After Effects, Blender.
                        </p>
                    </Field>

                    {/* <Field label="Mentions">
                        <p className="w-fit indent-5">
                            My work has been featured in Slanted, PAGE, The Brand Identity, Collide24, Klikkentheke and Daily Delights.
                        </p>
                    </Field> */}



                    <div className="xl:col-span-2 grid grid-cols-2 gap-x-5 mb-10">
                        <Field label="Links">
                            <ul className="indent-5">
                                {LINKS.map((link) => (
                                    <li key={link.label}>
                                        <TextLink
                                            href={link.href}
                                            external={!link.href.startsWith("mailto:")}
                                        >
                                            ↳ {link.label}
                                        </TextLink>
                                    </li>
                                ))}
                            </ul>
                        </Field>

                        <Field label="Office">
                            {/* no-ligatures: the font's default ligatures misread
                                across these proper nouns. */}
                            <ul className="w-fit no-ligatures indent-5">
                                <li className="">c/o On Display</li>
                                <li>Tagensvej 94A</li>
                                <li>Copenhagen</li>
                                <li>Denmark</li>
                            </ul>
                        </Field>
                    </div>
                </div>
                <p className="pt-8 lg:absolute lg:bottom-0 lg:pt-0">© 2026 Atelier Jonas Baun. All rights reserved.</p>
            </div>
        </div>
    );
}

/**
 * Memoised, and it takes no props, so this bails on every parent render.
 *
 * That matters because AppShell renders it as JSX directly while holding
 * `viewport` state that it re-measures on every rAF-scheduled resize — a value
 * only read while the panel is open. Without this, dragging the window edge with
 * the panel *closed* re-rendered this whole subtree, accordion included, once a
 * frame. Context still propagates through memo, so `open` drives the layout
 * effect above exactly as before.
 */
export default memo(InfoPanel);
