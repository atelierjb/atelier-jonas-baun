"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { useInfo } from "../info/InfoContext";
import { onMarqueeProgress } from "@/lib/marqueeProgress";
import { prefersReducedMotion } from "@/lib/reducedMotion";

const WORDMARK = "© Atelier Jonas Baun";
const CHARS = "=+*?#@©AtelierJonasBaun.,&";

// The scramble, on load and on hover. Each letter has an energy from 0 to 1: full
// on load, and from how close the cursor passes on hover. The energy then fades,
// and the letter settles with it. On phones, the load sweeps an imaginary cursor
// across the name instead.
const SCRAMBLE = {
    stagger: 35, // ms between letters starting to settle on load, left to right
    sweep: 0.5, // seconds for the wave to cross the name on phones
    sweepFade: 110, // ms, `fade` during the wave: shorter, so it stays narrow
    reach: 18, // px from the cursor; the energy tapers off around it
    rise: 60, // ms, roughly, for a letter to pick up energy
    fade: 240, // ms, roughly, for it to lose it again
    fastest: 45, // ms between glyph changes at full energy…
    slowest: 130, // …and just before settling
    settleBelow: 0.25, // the energy at which the real letter returns
    dim: 0.4, // how much a letter fades at full energy
};

function randomChar(chars = CHARS) {
    return chars[Math.floor(Math.random() * chars.length)];
}

/** One letter of the wordmark while the scramble runs. */
interface Slot {
    el: HTMLSpanElement;
    letter: string;
    glyphs: string; // what it may scramble to
    center: number; // in px from the wordmark's left
    target: number; // the energy it was given, fading
    holdUntil: number; // when the fading starts
    energy: number; // follows the target smoothly
    nextChange: number; // when its glyph changes next
}

/**
 * Swap the wordmark's text for one fixed-width box per letter, so its glyphs can
 * change without moving the others. Each letter's position is the width of the
 * text before it, which keeps the kerning. Every such piece is laid out at once,
 * so the browser measures the page only once. (Neither a Range, which Safari
 * rounds to whole pixels, nor a canvas, where Chrome spaces text differently,
 * gives the real positions.)
 */
function splitIntoSlots(button: HTMLElement): Slot[] {
    const pieces = Array.from({ length: WORDMARK.length + 1 }, (_, i) => {
        const piece = document.createElement("span");
        // whitespace-pre, or a space at the end has no width.
        piece.className = "absolute whitespace-pre";
        piece.textContent = WORDMARK.slice(0, i);
        return piece;
    });
    button.replaceChildren(...pieces);
    const lefts = pieces.map((piece) => piece.getBoundingClientRect().width);

    const ctx = document.createElement("canvas").getContext("2d")!;
    ctx.font = getComputedStyle(button).font;
    const glyphWidths = CHARS.split("").map((c) => ctx.measureText(c).width);

    const slots = WORDMARK.split("").map((letter, i) => {
        const left = lefts[i];
        const width = lefts[i + 1] - left;

        const el = document.createElement("span");
        // pointer-events-none: a press always lands on the button, so removing
        // the boxes halfway through one can't lose the click.
        el.className = "inline-flex justify-center pointer-events-none";
        el.style.width = `${width}px`;
        // A flex box drops a plain space.
        el.textContent = letter === " " ? "\u00a0" : letter;

        // Only glyphs of about the same width: an "@" in place of an "i" would
        // overlap its neighbours.
        const glyphs = CHARS.split("")
            .filter((_, g) => glyphWidths[g] > width * 0.6 && glyphWidths[g] < width * 1.2)
            .join("");

        return {
            el,
            letter,
            glyphs: glyphs || letter,
            center: left + width / 2,
            target: 0,
            holdUntil: 0,
            energy: 0,
            nextChange: 0,
        };
    });

    button.replaceChildren(...slots.map((slot) => slot.el));
    return slots;
}

/**
 * The header: the "© Atelier Jonas Baun" wordmark. On phones it's visible from
 * the first paint, with no fade: it is the page's largest paint there, and a
 * hidden start (scramble or CSS fade) delayed it. Once JavaScript has loaded, a
 * scramble passes through it as a wave, so it starts and ends readable. From
 * `md` it's revealed with a text scramble. Inside the scaled shell, so it shrinks with the site into
 * the miniature. (The + toggle lives outside it — see InfoToggle.)
 *
 * With a mouse, the letters nearest the cursor scramble again as it moves over
 * them.
 *
 * Over the wordmark, a thin vertical blue bar moves like a playhead: it shows
 * how far through its loop the marquee is, only while a visitor scrolls or drags
 * it (not during auto-play, or when it moves to a card being opened).
 */
export default function Header() {
    const barRef = useRef<HTMLSpanElement>(null);
    const buttonRef = useRef<HTMLButtonElement>(null);
    const { open, toggle } = useInfo();

    // The scramble: once on load, then around the cursor.
    useEffect(() => {
        const button = buttonRef.current;
        if (!button) return;

        let slots: Slot[] = []; // empty while nothing scrambles
        let revealed = false;
        let cancelled = false;
        let wave: gsap.core.Tween | null = null;
        let fade = SCRAMBLE.fade;

        // Scaled by the info view: the measurements would be wrong.
        const isScaled = () =>
            Math.abs(button.getBoundingClientRect().width - button.offsetWidth) > 1;

        const start = () => {
            if (slots.length > 0) return;
            slots = splitIntoSlots(button);
            gsap.ticker.add(tick);
        };
        const stop = () => {
            gsap.ticker.remove(tick);
            if (slots.length > 0) button.textContent = WORDMARK;
            slots = [];
            fade = SCRAMBLE.fade;
        };

        function tick(_time: number, deltaTime: number) {
            const now = performance.now();
            const dt = Math.min(deltaTime, 50); // no jump after a dropped frame

            for (const slot of slots) {
                if (now >= slot.holdUntil) slot.target *= Math.exp(-dt / fade);
                slot.energy += (slot.target - slot.energy) * (1 - Math.exp(-dt / SCRAMBLE.rise));
                if (slot.letter === " ") continue;

                // The real letter returns while still dim, then eases to full
                // strength: that is what softens the landing.
                slot.el.style.opacity = String(1 - SCRAMBLE.dim * slot.energy);
                if (slot.energy < SCRAMBLE.settleBelow) {
                    slot.el.textContent = slot.letter;
                } else if (now >= slot.nextChange) {
                    slot.el.textContent = randomChar(slot.glyphs);
                    // Slower as it settles, and never in step with its neighbours.
                    const interval = gsap.utils.interpolate(SCRAMBLE.slowest, SCRAMBLE.fastest, slot.energy);
                    slot.nextChange = now + interval * gsap.utils.random(0.75, 1.25);
                }
            }
            if (slots.every((slot) => slot.energy < 0.01 && slot.target < 0.01)) stop();
        }

        // Scramble the letters around `x`, in px from the wordmark's left.
        const scrambleAround = (x: number) => {
            start();
            for (const slot of slots) {
                const closeness = Math.exp(-(((x - slot.center) / SCRAMBLE.reach) ** 2));
                slot.target = Math.max(slot.target, closeness);
            }
        };

        const reveal = () => {
            if (cancelled) return;
            revealed = true;
            // Also on phones, where it is already visible, in case the window is
            // later widened past `md`.
            button.style.opacity = "1";

            if (prefersReducedMotion() || isScaled()) return;

            // Phones: the name is already being read, so only a wave through it.
            if (!window.matchMedia("(min-width: 48rem)").matches) {
                fade = SCRAMBLE.sweepFade;
                const finger = { x: 0 };
                wave = gsap.to(finger, {
                    x: button.offsetWidth,
                    duration: SCRAMBLE.sweep,
                    ease: "none",
                    onUpdate: () => scrambleAround(finger.x),
                });
                return;
            }

            start();
            const now = performance.now();
            slots.forEach((slot, i) => {
                slot.target = slot.energy = 1;
                slot.holdUntil = now + i * SCRAMBLE.stagger;
            });
            tick(0, 0); // scrambled from its very first frame
        };
        // The letters are measured, so wait for the real font.
        document.fonts.ready.then(reveal);

        const onMove = (e: PointerEvent) => {
            if (!revealed || e.pointerType === "touch" || prefersReducedMotion() || isScaled()) return;
            // Only movement adds energy, so a resting cursor lets it settle.
            scrambleAround(e.clientX - button.getBoundingClientRect().left);
        };

        button.addEventListener("pointermove", onMove);
        return () => {
            cancelled = true;
            button.removeEventListener("pointermove", onMove);
            wave?.kill();
            stop();
            button.style.opacity = "";
        };
    }, []);

    // The scroll bar: follows the marquee, and shows only while a visitor scrolls it.
    useEffect(() => {
        const bar = barRef.current;
        if (!bar) return;

        let progress: number | null = null;
        let visible = false;
        let wrapping = false;

        const place = () => {
            bar.style.transform = `translateX(${(progress ?? 0) * 100}%)`;
        };
        const fade = (opacity: number, duration: number, onComplete?: () => void) =>
            gsap.to(bar, { opacity, duration, ease: "power2.out", overwrite: true, onComplete });

        const hide = gsap.delayedCall(0.6, () => {
            visible = false;
            fade(0, 0.4);
        }).pause();

        const unsubscribe = onMarqueeProgress((next, isScrolling) => {
            // The marquee also renders on load and on resize, without moving.
            const distance = progress === null ? 0 : Math.abs(next - progress);
            progress = next;

            // Past the end of the loop: fade out where it is, then in at the
            // other end. On a timer, so a fast flick can't skip the fade.
            if (visible && !wrapping && distance > 0.5) {
                wrapping = true;
                fade(0, 0.2, () => {
                    wrapping = false;
                    place();
                    fade(1, 0.4);
                });
            }

            // Also while hidden, so it reappears in the right place.
            if (!wrapping) place();

            if (distance === 0 || !isScrolling) return;
            if (!visible) {
                visible = true;
                fade(1, 0.2);
            }
            hide.restart(true);
        });

        return () => {
            unsubscribe();
            hide.kill();
            gsap.killTweensOf(bar);
            gsap.set(bar, { clearProps: "opacity" });
        };
    }, []);

    return (
        // absolute: out of <main>'s flow, so it doesn't push the marquee down.
        <header className="absolute top-0 left-0 right-0 z-50 p-5">
            {/* w-fit: the bar travels exactly the width of the wordmark.
                The margin centres the capitals on the + (InfoToggle), at any
                text size: the +'s middle is 9px down, theirs 0.647em. */}
            <div className="relative w-fit mt-[calc(9px-0.647em)] text-heading">
                {/* Taller than the text, and centred on its capitals, which sit a
                    little above the middle of the line: hence more on top.
                    0.146em is the stem width of the font's "l".
                    The outer box is what moves, by a percentage of its own
                    width: the wordmark's, less the bar's, so the bar stops
                    flush with both ends. */}
                <span
                    ref={barRef}
                    aria-hidden="true"
                    className="absolute left-0 right-[0.146em] -top-[0.16em] -bottom-[0.1em] opacity-0 pointer-events-none"
                >
                    <span className="block h-full w-[0.146em] bg-accent" />
                </span>
                {/* The wordmark also opens the info view. */}
                <h1 className="horizontal overflow-hidden whitespace-nowrap">
                    <button
                        ref={buttonRef}
                        type="button"
                        // Screen readers never get the scrambled letters.
                        aria-label={WORDMARK}
                        onClick={toggle}
                        aria-controls="info-panel"
                        aria-expanded={open}
                        className="md:opacity-0 cursor-pointer appearance-none bg-transparent border-none p-0 text-inherit outline-none focus-visible:ring-1 focus-visible:ring-current"
                    >
                        {WORDMARK}
                    </button>
                </h1>
            </div>
        </header>
    )
}
