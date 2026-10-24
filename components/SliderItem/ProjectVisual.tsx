import type { Project, ProjectMedia } from "./types";

/**
 * A project's media, in whichever box the card's open state calls for.
 *
 * This element is the Flip target — the parent captures its state before the
 * toggle and animates from it — so the open/closed difference must be entirely a
 * class swap on *this* box. The inner markup is deliberately identical across
 * states: restructuring the DOM mid-Flip is what caused the visual to jump.
 */

/**
 * `type` and open state pick the box. Four combinations, closed set, spelled out
 * rather than composed: each is a whole layout, and building them from shared
 * fragments made it harder to see what any one state actually was.
 */
function boxClass(isFull: boolean, isOpen: boolean): string {
    if (isOpen) {
        return isFull
            // Full – open: rounded thumbnail
            ? "relative p-0 overflow-hidden rounded-card aspect-thumb col-span-1 row-span-1 h-16 md:h-fit bg-surface cursor-pointer"
            // Contained – open
            : "relative p-0 aspect-thumb col-span-1 row-span-1 h-16 md:h-fit bg-surface cursor-pointer flex justify-center items-center";
    }
    return isFull
        // Full – closed: full-bleed, sharp corners
        ? "absolute p-0 opacity-100 rounded-none w-full h-full overflow-hidden bg-surface z-10 cursor-pointer"
        // Contained – closed
        : "absolute p-5 opacity-100 aspect-thumb w-full h-full bg-surface z-10 flex justify-center items-center cursor-pointer";
}

export default function ProjectVisual({
    ref,
    videoRef,
    project,
    media,
    isOpen,
    onClick,
}: {
    ref?: React.Ref<HTMLDivElement>;
    videoRef?: React.Ref<HTMLVideoElement>;
    project: Project;
    media: ProjectMedia;
    isOpen: boolean;
    onClick: () => void;
}) {
    const { video: hasVideo, poster } = media;
    const isFull = project.type === "full";

    /**
     * Deliberately carries no `src` and no `autoPlay`: `useProjectMedia` assigns
     * the source on approach and decides whether to play, which is what lets
     * reduced motion show the poster and fetch nothing. `preload` therefore does
     * nothing until that assignment, and buys the buffering runway after it.
     *
     * The poster is an <img> *under* the video, not its `poster` attribute. A
     * `<video>` is transparent until it has a frame, so the image shows through
     * whenever there is nothing decoded — before the first frame, and through any
     * gap a browser leaves later. The attribute left that to each engine, and
     * Firefox and Safari can drop it before the first frame paints, flashing
     * `bg-surface`. It is 1008x720, exactly the 7/5 of `aspect-thumb`, so
     * `object-cover` never crops and it registers with the video pixel for
     * pixel. A cover picked in the Studio is also the frame playback starts on,
     * so handover is seamless; Bunny's own thumbnail is not frame 0, so without
     * one it is a cut (see `lib/bunny.ts`). Same URL as the page's preload, so
     * the first screen's posters are already fetched.
     *
     * `muted` is safe as a JSX attribute *here specifically*: this subtree is
     * client-only (Slider is imported with ssr:false), so React sets the DOM
     * property rather than emitting an attribute it famously omits during SSR.
     *
     * `disablePictureInPicture` because Firefox floats its own PiP toggle over
     * any video it judges long enough (`…video-toggle.min-video-secs`, 45 by
     * default). That toggle is browser chrome, so `pointer-events-none` does not
     * suppress it and the attribute is the only lever.
     *
     * Never add `referrerPolicy="no-referrer"`: the pull zone's hotlink
     * protection 403s a request with no `Referer`. See `lib/bunny.ts`.
     */
    const video = (
        <>
            {poster && (
                // Unnamed and hidden: the card's title names the work, and the
                // image is a stand-in for the video, not content of its own.
                // pointer-events-none also keeps the browser's native image drag
                // from stealing a press meant for the marquee's Draggable.
                // eslint-disable-next-line @next/next/no-img-element -- a fixed-size CDN still, swapped for video; next/image would add a loader round trip for nothing
                <img
                    src={poster}
                    alt=""
                    aria-hidden="true"
                    decoding="async"
                    className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                />
            )}
            <video
                ref={videoRef}
                className="absolute inset-0 w-full h-full object-cover pointer-events-none"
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
                    // Inner content is ALWAYS absolute inset-0 regardless of open
                    // state, so Flip animates only the outer box's size and
                    // position with no inner restructuring mid-animation.
                    <div className="absolute inset-0 overflow-hidden">
                        {video}
                    </div>
                ) : (
                    <div className="relative w-full h-full flex justify-center items-center hover:scale-101 active:scale-100 transition-transform duration-300">
                        {/* paddingBottom rather than aspect-thumb: this box sits
                            under the Flip and the percentage-padding behaviour is
                            what the animation was tuned against.

                            The radius and its clip live here, not on the <video>:
                            a border-radius on the element itself takes it off the
                            fast compositing path. `transition-shadow`, not
                            `transition-all` — the latter animated whatever else
                            happened to change, repainting the video's region for
                            half a second on every hover. */}
                        <div
                            className="relative w-full rounded-card overflow-hidden shadow-card hover:shadow-card-hover transition-shadow duration-500 ease-in-out"
                            style={{ paddingBottom: "71.428%" }}
                        >
                            {video}
                        </div>
                    </div>
                )
            )}
        </div>
    );
}
