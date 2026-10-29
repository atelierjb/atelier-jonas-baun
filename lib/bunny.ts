/**
 * Every URL for the case videos and their covers.
 *
 * Videos live on Bunny Stream. A case stores only the video's **guid** (the
 * last part of a Bunny player link, `.../play/<libraryId>/<guid>`); every URL is
 * built here, so the pull zone is configured in one place. Facts about the zone
 * that are easy to break (all checked against the live CDN):
 *
 * - Requests with **no** `Referer` get a 403 (hotlink protection). Never set
 *   `referrerPolicy="no-referrer"` on a media element.
 * - Bunny's thumbnail is `thumbnail_1.jpg`; `thumbnail.jpg` is missing for most
 *   videos. It is also not frame 0, which is why the Studio has a cover picker.
 * - 720p is the only rendition, so plain MP4 is used, not HLS.
 * - CORS is `*`, which lets the Studio's cover picker capture frames.
 *
 * Check a new guid with:
 *     curl -I -H 'Referer: http://localhost:3000/' https://<zone>/<guid>/play_720p.mp4
 */
const ZONE = process.env.NEXT_PUBLIC_BUNNY_PULL_ZONE ?? "vz-4a5cdc65-e19.b-cdn.net";

/** A case's video as Sanity stores it (see `sanity/schemas/bunnyVideo.ts`). */
export interface BunnyVideo {
    guid: string;
    /** A Sanity CDN URL for the picked cover, or null to use Bunny's thumbnail. */
    poster: string | null;
    /** Seconds into the video that `poster` was captured at. */
    posterTime: number | null;
}

/** Host only, for the preconnect hint in the layout. */
export const bunnyZone = () => ZONE;

export const bunnyMp4 = (guid: string) => `https://${ZONE}/${guid}/play_720p.mp4`;

export const bunnyPoster = (guid: string) => `https://${ZONE}/${guid}/thumbnail_1.jpg`;

/** The guid from anything an editor might paste: a player link, a zone URL, or the bare guid. */
export function extractGuid(input: string): string | null {
    return input.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i)?.[0].toLowerCase() ?? null;
}

/** The picked cover via Sanity's image CDN, else Bunny's thumbnail. */
export const videoPoster = (video: BunnyVideo) =>
    video.poster ? `${video.poster}?auto=format&q=80` : bunnyPoster(video.guid);

// 600 fits a phone's contained card at ~1.75x (about 580px); without it they took 720.
const POSTER_WIDTHS = [480, 600, 720, 960, 1280];

/**
 * How wide a card's cover renders: 90vw on a phone, less a contained card's
 * 20px padding each side, and at most 700px from `md` (the card's width and
 * padding classes in `ProjectCard.tsx`/`ProjectVisual.tsx` — change them
 * together).
 */
export const posterSizes = (type: string) =>
    type === "full" ? "(min-width: 768px) 700px, 90vw" : "(min-width: 768px) 700px, calc(90vw - 40px)";

/**
 * Resized versions of a picked cover, so phones don't download desktop-size
 * images. Null for Bunny's thumbnail, which can't be resized. `fit=max` never
 * upscales.
 */
export const videoPosterSrcSet = (video: BunnyVideo) =>
    video.poster
        ? POSTER_WIDTHS.map((w) => `${video.poster}?auto=format&q=80&fit=max&w=${w} ${w}w`).join(", ")
        : null;

/**
 * The MP4. With a picked cover, `#t=` starts the first play on the cover's
 * frame, so the cover hands over to the video without a jump. (`loop` still
 * restarts from 0.)
 */
export const videoSource = (video: BunnyVideo) =>
    video.posterTime ? `${bunnyMp4(video.guid)}#t=${Math.round(video.posterTime * 1000) / 1000}` : bunnyMp4(video.guid);
