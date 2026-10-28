/**
 * URLs for the Bunny Stream pull zone.
 *
 * Every path is derived from a video's **guid** — the middle segment of a Bunny
 * player link (`https://player.mediadelivery.net/play/<libraryId>/<guid>`). The
 * pull zone encodes the library, so a video from a different library needs its
 * own zone; a wrong-library guid 404s on every path. Check a new guid before
 * wiring it up:
 *
 *     curl -I -H 'Referer: http://localhost:3000/' https://<zone>/<guid>/play_720p.mp4
 *
 * Four facts about this zone, all verified against the live CDN:
 *
 * - **Hotlink protection is referer-based, and only rejects a *missing* referer.**
 *   A request with no `Referer` header gets 403; any referer gets 200. So nothing
 *   in this app may set `referrerPolicy="no-referrer"` on a media request.
 * - **The poster is `thumbnail_1.jpg`, not `thumbnail.jpg`.** Measured across all
 *   eleven guids: `thumbnail_1.jpg` is `200 image/jpeg` on 11 of 11, while
 *   `thumbnail.jpg` is `200` on only 3 and returns an HTML 404 on the other 8 —
 *   which Chrome then blocks via ORB. A spot check on one of those three would
 *   look correct and break on most cards, so this is a named path rather than
 *   something to "clean up" into a shorter one.
 * - **The poster is not frame 0.** Bunny generates it from some way into the
 *   recording, so a card cut visibly when playback started. That is what the
 *   Studio's cover picker fixes (`sanity/components/BunnyVideoInput.tsx`): the
 *   editor scrubs to a frame, it is captured to a Sanity image, and its time is
 *   stored beside it. `videoSource` then starts the first play on that same
 *   frame via a `#t=` media fragment, so poster and video register exactly.
 *   `loop` still wraps to 0 — a fragment with no end only moves the start.
 *   A video with no picked cover keeps `thumbnail_1.jpg` and the old cut.
 * - **The zone answers `Access-Control-Allow-Origin: *`.** That is what lets the
 *   picker draw a `crossOrigin="anonymous"` video into a canvas without tainting
 *   it — the frame is captured in the editor's browser, with no Bunny API key.
 *
 * There is deliberately no HLS builder. `playlist.m3u8` resolves, but this
 * library encodes a single 720p rendition, so there is no bitrate for a player to
 * adapt between — and the marquee holds 33 video elements, which would mean 33
 * MSE instances for no gain. Progressive MP4 is the whole strategy.
 */
const ZONE = process.env.NEXT_PUBLIC_BUNNY_PULL_ZONE ?? "vz-4a5cdc65-e19.b-cdn.net";

/** A project's video as the CMS stores it — see `sanity/schemaTypes/bunnyVideo.ts`. */
export interface BunnyVideo {
    guid: string;
    /** A Sanity CDN URL for the picked cover, or null for Bunny's own. */
    poster: string | null;
    /** Seconds into the video that `poster` was captured at. */
    posterTime: number | null;
}

/** Host only — for the `preconnect`/`dns-prefetch` hints in the layout head. */
export const bunnyZone = () => ZONE;

export const bunnyMp4 = (guid: string) => `https://${ZONE}/${guid}/play_720p.mp4`;

export const bunnyPoster = (guid: string) => `https://${ZONE}/${guid}/thumbnail_1.jpg`;

/**
 * The guid in anything an editor is likely to paste: a player or embed link
 * (`.../play/<libraryId>/<guid>`), a URL on this zone, or the bare guid. The
 * library id is numeric, so the only UUID-shaped segment is the guid.
 */
export function extractGuid(input: string): string | null {
    return input.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i)?.[0].toLowerCase() ?? null;
}

/** The picked cover, re-encoded by Sanity's CDN, else Bunny's generated one. */
export const videoPoster = (video: BunnyVideo) =>
    video.poster ? `${video.poster}?auto=format&q=80` : bunnyPoster(video.guid);

/** Widths Sanity's CDN resizes a picked cover to. Covers are 1280 wide at most. */
const POSTER_WIDTHS = [480, 720, 960, 1280];

/**
 * The widest a card's visual renders: a card is `w-[90vw]`, capped at 700px
 * from `md` (`SliderItem/index.tsx`). Shared by the card's <img> and the page's
 * preload, which must agree on it or pick different files.
 */
export const POSTER_SIZES = "(min-width: 768px) 700px, 90vw";

/**
 * `srcset` for a picked cover, or null for Bunny's thumbnail, which the zone
 * cannot resize. Every card's poster loads on the first visit, and at full size
 * that was 527 KiB on a phone showing cards 330px wide. `fit=max` never
 * upscales, so the 1280w candidate of a smaller original is the original.
 */
export const videoPosterSrcSet = (video: BunnyVideo) =>
    video.poster
        ? POSTER_WIDTHS.map((w) => `${video.poster}?auto=format&q=80&fit=max&w=${w} ${w}w`).join(", ")
        : null;

/** The MP4, starting on the cover frame when one was picked. */
export const videoSource = (video: BunnyVideo) =>
    video.posterTime ? `${bunnyMp4(video.guid)}#t=${Math.round(video.posterTime * 1000) / 1000}` : bunnyMp4(video.guid);
