"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { videoPoster, videoPosterSrcSet, videoSource } from "@/lib/bunny";
import {
    getReducedMotionServerSnapshot,
    getReducedMotionSnapshot,
    subscribeReducedMotion,
} from "@/lib/prefersReducedMotion";
import type { Project, ProjectMedia } from "./types";

/**
 * Horizontal `rootMargin`s for the two bands, as shares of the slider
 * section's width (the observers' root, which spans the viewport). Cards are
 * ~700px wide, so WARM is roughly one card-width of travel ahead of PLAY —
 * enough to fetch `moov` and buffer before anything is asked to start.
 */
const WARM_BAND = "0px 100% 0px 100%";
const PLAY_BAND = "0px 20% 0px 20%";

/**
 * Hides the poster once the video has put a frame on screen.
 *
 * The poster is only a stand-in until then, and keeping it under a playing
 * video was not free: the visual's clip anti-aliases its edge and its rounded
 * corners, and each layer is clipped on its own, so in those partly covered
 * pixels the poster showed through the video. Once playback moved off the
 * cover frame, a contrasting cover traced a faint outline round the card.
 *
 * `requestVideoFrameCallback` fires as a frame is handed to the compositor; the
 * extra animation frame makes sure it has actually been painted before the
 * poster goes, so the handover can never flash `bg-surface`. A video that has
 * painted keeps its last frame through pauses and loops, and `src` is never
 * unloaded, so this is one-way. Engines without the callback fall back to
 * `playing`.
 */
function retirePosterOnFirstFrame(video: HTMLVideoElement, poster: HTMLImageElement | null) {
    if (!poster) return;
    const retire = () => requestAnimationFrame(() => { poster.style.visibility = "hidden"; });
    if (typeof video.requestVideoFrameCallback === "function") video.requestVideoFrameCallback(retire);
    else video.addEventListener("playing", retire, { once: true });
}

/**
 * Resolves a card's visual and governs when it is allowed to load and play.
 *
 * An observer is needed at all because the marquee scrolls *horizontally*:
 * native `loading="lazy"` and autoplay heuristics only consider vertical
 * position, so every card would otherwise load and play at once on first paint.
 *
 * Three rules, and each one is load-bearing:
 *
 * 1. **Playback never touches React state.** The marquee never stops, so cards
 *    cross the observer boundary continuously; routing that through `setState`
 *    re-rendered every card several times a second. Which frames are painted
 *    is a DOM concern — the observer drives the element through a ref.
 * 2. **Two disjoint bands, so nothing sits on a boundary.** A card warms on
 *    entering the outer band and plays on entering the inner one; it stops only
 *    on leaving the *outer* band. The bands never share an edge, so a drag
 *    jittering at a threshold cannot oscillate. The gap between them is also the
 *    buffering runway: the source lands a full viewport before playback is asked
 *    for, so the first frame is usually decoded by the time the card is seen and
 *    the poster hands over without a stall.
 * 3. **`src` is assigned once, on approach, and never unloaded.** The element
 *    renders with no `src` at all, so `preload` does nothing until the warm band
 *    assigns one; re-requesting a stream every time a card scrolled past would
 *    cost more than holding it.
 *
 * Returns the ref the card root must carry (the observer target), the ref the
 * <video> must carry (what playback is driven through), and the ref the poster
 * <img> must carry (retired once the video has painted — same rule 1).
 */
export function useProjectMedia(project: Project): {
    containerRef: React.RefObject<HTMLDivElement | null>;
    videoRef: React.RefObject<HTMLVideoElement | null>;
    posterRef: React.RefObject<HTMLImageElement | null>;
    media: ProjectMedia;
} {
    const containerRef = useRef<HTMLDivElement>(null);
    const videoRef = useRef<HTMLVideoElement>(null);
    const posterRef = useRef<HTMLImageElement>(null);
    const srcAssignedRef = useRef(false);

    // Tracked rather than read once: the OS setting can change mid-session. The
    // server and the hydration render both read the server snapshot (false), and
    // React re-renders with the real value straight after. For a reduced-motion
    // visitor that re-render tears the effect's observers down before their
    // first callback, so no source is ever assigned. Measured: 0 of 12 videos
    // with a `src`, no MP4 requests.
    //
    // Through the shared store rather than a matchMedia of its own, because this
    // hook runs once per card. Per-card, with the 33 cards the marquee mounted then, that
    // was 66 matchMedia() calls at mount, 33 retained listeners on one query, and
    // 33 independent setStates racing each other on a single OS flip. One list
    // with one listener collapses that to a single render pass.
    const reduceMotion = useSyncExternalStore(
        subscribeReducedMotion,
        getReducedMotionSnapshot,
        getReducedMotionServerSnapshot
    );

    const video = project.video;
    const poster = video ? videoPoster(video) : null;
    const posterSrcSet = video ? videoPosterSrcSet(video) : null;
    // Null under reduced motion: the poster is already painted, so a source
    // that will never play would be bytes spent on nothing.
    const src = video && !reduceMotion ? videoSource(video) : null;

    useEffect(() => {
        const container = containerRef.current;
        if (!container || !src) return;

        // Captured here rather than read in the cleanup below: by teardown the
        // ref may already have been detached, and the element that needs
        // stopping is the one this effect has been driving. `sync` keeps reading
        // through the ref, which is the point of rule 1.
        const mounted = videoRef.current;

        let isWarm = false;
        let isNear = false;

        const sync = () => {
            const video = videoRef.current;
            if (!video) return;

            if (isWarm && !srcAssignedRef.current) {
                srcAssignedRef.current = true;
                video.src = src;
                retirePosterOnFirstFrame(video, posterRef.current);
            }

            // Asymmetric on purpose — this *is* the hysteresis rule 2
            // describes. Playback starts on the PLAY edge and stops on the WARM
            // edge, leaving the two thresholds a full viewport apart. Gating the
            // pause on the same condition as the play would put both on the PLAY
            // edge, and a drag parked at that margin would churn play()/pause()
            // every frame, each flip firing an interrupted-play rejection into
            // the catch below.
            if (isNear && srcAssignedRef.current && video.paused) {
                // Rejects if the browser declines autoplay; nothing to do.
                video.play().catch(() => { });
            } else if (!isWarm && !video.paused) {
                video.pause();
            }
        };

        // The slider section, not the viewport, is the root. It is
        // `overflow-hidden`, and an observer clips its target by every
        // clipping ancestor *before* applying `rootMargin`, which only grows the
        // root — so against the viewport both bands collapsed to the visible
        // strip: no runway, and play and pause on the same edge. As the root,
        // the section's own clip is what the margins grow.
        const root = container.closest<HTMLElement>("#slider-section");

        const observe = (rootMargin: string, set: (v: boolean) => void) => {
            const observer = new IntersectionObserver(
                ([entry]) => { set(entry.isIntersecting); sync(); },
                { root, threshold: 0, rootMargin }
            );
            observer.observe(container);
            return observer;
        };

        // Warm a viewport early; play just before the card is seen. Also the
        // pause boundary — a card stops only on leaving WARM, not PLAY.
        const warm = observe(WARM_BAND, (v) => { isWarm = v; });
        const near = observe(PLAY_BAND, (v) => { isNear = v; });

        return () => {
            warm.disconnect();
            near.disconnect();
            // The observers are the only thing that ever pauses a card, so
            // tearing them down while one is playing has to stop it here. That
            // is not just unmount: `src` goes null when the OS "Reduce motion"
            // setting is switched on mid-session, which re-runs this effect with
            // nothing left to observe. Without this, an already-assigned source
            // would loop for the rest of the session — the one hole in the
            // reduced-motion guarantee, which otherwise only held for a page
            // loaded with the setting already on.
            mounted?.pause();
        };
    }, [src]);

    return {
        containerRef,
        videoRef,
        posterRef,
        media: { video, poster, posterSrcSet, src, reduceMotion },
    };
}
