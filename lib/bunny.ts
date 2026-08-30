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
 * Three facts about this zone, all verified against the live CDN:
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
 *   recording, so there is a visible content cut when playback starts. Fixing it
 *   means setting a custom t=0 thumbnail on all eleven videos in Bunny (which
 *   writes `thumbnail.jpg`) and only then flipping the path below — a runtime
 *   fallback is impossible, since `poster` takes one URL and fails silently.
 *
 * There is deliberately no HLS builder. `playlist.m3u8` resolves, but this
 * library encodes a single 720p rendition, so there is no bitrate for a player to
 * adapt between — and the marquee holds 33 video elements, which would mean 33
 * MSE instances for no gain. Progressive MP4 is the whole strategy.
 */
const ZONE = process.env.NEXT_PUBLIC_BUNNY_PULL_ZONE ?? "vz-4a5cdc65-e19.b-cdn.net";

/** Host only — for the `preconnect`/`dns-prefetch` hints in the layout head. */
export const bunnyZone = () => ZONE;

export const bunnyMp4 = (guid: string) => `https://${ZONE}/${guid}/play_720p.mp4`;

export const bunnyPoster = (guid: string) => `https://${ZONE}/${guid}/thumbnail_1.jpg`;
