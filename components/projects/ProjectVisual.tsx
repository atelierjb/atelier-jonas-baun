import { posterSizes } from "@/lib/bunny";
import type { Project } from "@/sanity/fetch";
import type { ProjectMedia } from "./useProjectMedia";

/**
 * A card's cover image and video, in the box its type and open state call for.
 *
 * This box is the Flip target, so open/closed must be a pure class swap on it:
 * the inner markup stays identical in both states, or the morph jumps.
 */
function boxClass(isFull: boolean, isOpen: boolean): string {
    if (isOpen) {
        return isFull
            // Full – open: thumbnail (its squircle corners are on the inner box)
            ? "relative p-0 overflow-hidden aspect-thumb col-span-1 row-span-1 h-16 md:h-fit bg-surface cursor-pointer"
            // Contained – open
            : "relative p-0 aspect-thumb col-span-1 row-span-1 h-16 md:h-fit bg-surface cursor-pointer flex justify-center items-center";
    }
    return isFull
        // Full – closed: full-bleed, sharp corners
        ? "absolute p-0 opacity-100 w-full h-full overflow-hidden bg-surface z-10 cursor-pointer"
        // Contained – closed
        : "absolute p-5 opacity-100 aspect-thumb w-full h-full bg-surface z-10 flex justify-center items-center cursor-pointer";
}

/**
 * Cover and video both reach 1px past their clipping box on every side. Sized
 * exactly to it, their edges anti-aliased on top of the clip's and showed a
 * thin seam. Width/height are explicit because <img>/<video> ignore left+right
 * for sizing; `max-w-none` stops Tailwind's reset capping them at 100%.
 */
const MEDIA =
    "absolute -inset-px w-[calc(100%+2px)] h-[calc(100%+2px)] max-w-none object-cover pointer-events-none";

export default function ProjectVisual({
    ref,
    videoRef,
    posterRef,
    project,
    media,
    isOpen,
    onClick,
}: {
    ref?: React.Ref<HTMLDivElement>;
    videoRef?: React.Ref<HTMLVideoElement>;
    posterRef?: React.Ref<HTMLImageElement>;
    project: Project;
    media: ProjectMedia;
    isOpen: boolean;
    onClick: () => void;
}) {
    const { video: hasVideo, poster, posterSrcSet, eagerCover } = media;
    const isFull = project.type === "full";

    /**
     * - The cover is an <img> under the <video>, not its `poster` attribute: a
     *   video is transparent until it has a frame, and some browsers drop the
     *   attribute early, flashing the background. `useProjectMedia` hides the
     *   <img> once the video has painted.
     * - The <video> has no `src` here: `useProjectMedia` assigns it as the card
     *   approaches the screen (never under reduced motion).
     * - Only the first card's cover has its `src` in the HTML; the others are
     *   set by `useProjectMedia` as the card approaches.
     * - `src`/`srcSet`/`sizes` must match the preload in `app/(site)/page.tsx`,
     *   or the cover is downloaded twice.
     * - `muted` is what allows autoplay. `disablePictureInPicture` hides
     *   Firefox's PiP button, which ignores `pointer-events-none`.
     * - Never add `referrerPolicy="no-referrer"`: Bunny blocks requests
     *   without a Referer (see `lib/bunny.ts`).
     */
    const video = (
        <>
            {poster && (
                // Hidden from screen readers (the card's title names the work).
                // pointer-events-none stops native image drag from stealing a
                // press meant for the marquee.
                // eslint-disable-next-line @next/next/no-img-element -- a CDN still swapped for video; next/image would add a round trip for nothing
                <img
                    ref={posterRef}
                    src={eagerCover ? poster : undefined}
                    srcSet={eagerCover ? posterSrcSet ?? undefined : undefined}
                    // React preloads this <img> itself, before page.tsx's
                    // high-priority preload, so it needs the priority too.
                    fetchPriority={eagerCover ? "high" : undefined}
                    sizes={posterSizes(project.type)}
                    alt=""
                    aria-hidden="true"
                    decoding="async"
                    className={MEDIA}
                />
            )}
            <video
                ref={videoRef}
                className={MEDIA}
                loop
                muted
                playsInline
                preload="metadata"
                disablePictureInPicture
            />
        </>
    );

    return (
        <div ref={ref} className={boxClass(isFull, isOpen)} onClick={onClick}>
            {hasVideo && (
                isFull ? (
                    // Squircle corners that grow from 0 (full-bleed) to the card
                    // radius as the card opens, timed to the Flip (0.6s,
                    // ≈ expo.inOut). The scale is the press feedback.
                    <div
                        className="squircle absolute inset-0 overflow-hidden active:scale-99 [transition:--squircle-radius_0.6s_cubic-bezier(0.87,0,0.13,1),scale_0.15s_var(--ease-out-quad)] motion-reduce:transition-none"
                        style={{ "--squircle-radius": isOpen ? "var(--radius-card)" : "0px" } as React.CSSProperties}
                    >
                        {video}
                    </div>
                ) : (
                    // `group`: the whole box is the hover area, so the scale and
                    // the shadow always lift together.
                    <div className="group relative w-full h-full flex justify-center items-center hover:scale-101 active:scale-99 transition-transform duration-200 ease-out-quad active:duration-150">
                        {/* Two boxes, because a mask would clip its own shadow:
                            the outer one draws the shadow (rounded-card only
                            shapes it), the inner one clips to the squircle.
                            paddingBottom (not aspect-ratio) is what the Flip
                            morph was tuned against. */}
                        <div
                            className="relative w-full rounded-card shadow-card group-hover:shadow-card-hover transition-shadow duration-200 ease-out-quad"
                            style={{ paddingBottom: "71.428%" }}
                        >
                            <div className="squircle absolute inset-0">
                                {video}
                            </div>
                        </div>
                    </div>
                )
            )}
        </div>
    );
}
