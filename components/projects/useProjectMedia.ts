"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { videoPoster, videoPosterSrcSet, videoSource, type BunnyVideo } from "@/lib/bunny";
import {
    getReducedMotionServerSnapshot,
    getReducedMotionSnapshot,
    subscribeReducedMotion,
} from "@/lib/reducedMotion";
import type { Project } from "@/sanity/fetch";

/** What a card needs to render its cover and video. */
export interface ProjectMedia {
    video: BunnyVideo | null;
    /** The cover image, shown until the video has painted a frame. */
    poster: string | null;
    /** Resized versions of `poster`, or null when it can't be resized. */
    posterSrcSet: string | null;
    /**
     * Whether the cover is in the server HTML. Only the first card's is: the
     * others are set when the card comes within a screen-width, so on a phone
     * they don't slow down the first cover, which is the largest paint.
     */
    eagerCover: boolean;
    /** The video URL; null under reduced motion, so no video is downloaded. */
    src: string | null;
    reduceMotion: boolean;
}

/**
 * The two "bands" around the visible marquee, as `rootMargin`s. A card gets its
 * cover and video `src` when it enters WARM (a screen-width either side) and
 * starts playing when it enters PLAY (just outside the screen). It pauses only
 * when it leaves WARM, so play and pause never share an edge and a drag resting
 * on a boundary can't flicker between them.
 */
const WARM_BAND = "0px 100% 0px 100%";
const PLAY_BAND = "0px 20% 0px 20%";

/**
 * Phones (below `md`) skip the bands for videos (covers still use WARM): a
 * screen-width ahead meant four videos (~11 MB) at load. There a video loads
 * once 10% of its card is on screen and plays from 25%; the neighbours peeking
 * in at the edges are ~3%.
 */
const PHONE_WARM = 0.1;
const PHONE_PLAY = 0.25;

/**
 * Hide the cover once the video has painted a frame. Left under a playing
 * video, it showed through the anti-aliased edges as a faint outline. One extra
 * animation frame makes sure the video frame is really on screen first.
 */
function retirePosterOnFirstFrame(video: HTMLVideoElement, poster: HTMLImageElement | null) {
    if (!poster) return;
    const retire = () => requestAnimationFrame(() => { poster.style.visibility = "hidden"; });
    if (typeof video.requestVideoFrameCallback === "function") video.requestVideoFrameCallback(retire);
    else video.addEventListener("playing", retire, { once: true });
}

/**
 * Decides when a card's cover loads, and when its video loads and plays.
 *
 * - An IntersectionObserver is needed because the marquee scrolls sideways,
 *   and native lazy-loading only looks at vertical position.
 * - Playback is driven through refs, never React state: cards cross the
 *   bands constantly, and state updates re-rendered every card.
 * - `src` is set once and never removed, so a card that comes back around
 *   doesn't download its video again.
 */
export function useProjectMedia(project: Project, eagerCover: boolean): {
    containerRef: React.RefObject<HTMLDivElement | null>;
    videoRef: React.RefObject<HTMLVideoElement | null>;
    posterRef: React.RefObject<HTMLImageElement | null>;
    media: ProjectMedia;
} {
    const containerRef = useRef<HTMLDivElement>(null);
    const videoRef = useRef<HTMLVideoElement>(null);
    const posterRef = useRef<HTMLImageElement>(null);
    const srcAssignedRef = useRef(false);

    // Live, since the OS setting can change mid-visit. Server and hydration
    // renders read `false`; React re-renders with the real value before the
    // observers fire, so reduced motion never assigns a source.
    const reduceMotion = useSyncExternalStore(
        subscribeReducedMotion,
        getReducedMotionSnapshot,
        getReducedMotionServerSnapshot
    );

    const video = project.video;
    const poster = video ? videoPoster(video) : null;
    const posterSrcSet = video ? videoPosterSrcSet(video) : null;
    const src = video && !reduceMotion ? videoSource(video) : null;

    useEffect(() => {
        const container = containerRef.current;
        if (!container || !poster) return;

        // Kept for the cleanup, where the ref may already be detached.
        const mounted = videoRef.current;

        let isNearby = false; // in WARM_BAND, on every screen size
        let isWarm = false;
        let isNear = false;

        const sync = () => {
            // srcset before src, so the browser picks from the set (with the
            // `sizes` already rendered) instead of fetching `src` first.
            const img = posterRef.current;
            if (isNearby && img && !img.getAttribute("src")) {
                if (posterSrcSet) img.srcset = posterSrcSet;
                img.src = poster;
            }

            const video = videoRef.current;
            if (!video || !src) return;

            if (isWarm && !srcAssignedRef.current) {
                srcAssignedRef.current = true;
                video.src = src;
                retirePosterOnFirstFrame(video, posterRef.current);
            }

            // Play on entering PLAY, pause only on leaving WARM (see the bands).
            if (isNear && srcAssignedRef.current && video.paused) {
                // Rejects if the browser declines autoplay; nothing to do.
                video.play().catch(() => { });
            } else if (!isWarm && !video.paused) {
                video.pause();
            }
        };

        // The root is the marquee, not the viewport: the marquee clips
        // (`overflow-hidden`), and against the viewport the bands collapsed to
        // the visible strip.
        const root = container.closest<HTMLElement>("#marquee");

        const observe = (rootMargin: string, threshold: number, set: (v: boolean) => void) => {
            const observer = new IntersectionObserver(
                ([entry]) => { set(entry.isIntersecting && entry.intersectionRatio >= threshold); sync(); },
                { root, threshold, rootMargin }
            );
            observer.observe(container);
            return observer;
        };

        // Read once: a window resized across `md` keeps the bands it loaded with.
        const isPhone = !window.matchMedia("(min-width: 48rem)").matches;
        const observers = [
            observe(WARM_BAND, 0, (v) => { isNearby = v; if (!isPhone) isWarm = v; }),
            isPhone
                ? observe("0px", PHONE_PLAY, (v) => { isNear = v; })
                : observe(PLAY_BAND, 0, (v) => { isNear = v; }),
        ];
        if (isPhone) observers.push(observe("0px", PHONE_WARM, (v) => { isWarm = v; }));

        return () => {
            observers.forEach((observer) => observer.disconnect());
            // Only the observers ever pause a card, so stop it here: this also
            // runs when "Reduce motion" is switched on mid-visit.
            mounted?.pause();
        };
    }, [src, poster, posterSrcSet]);

    return {
        containerRef,
        videoRef,
        posterRef,
        media: { video, poster, posterSrcSet, eagerCover, src, reduceMotion },
    };
}
