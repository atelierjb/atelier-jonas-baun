import type { Metadata } from "next";
import { NextStudio } from "next-sanity/studio";
import { metadata as studioMetadata } from "next-sanity/studio";
import config from "@/sanity.config";

// The Studio shell is identical for every visitor; content loads client-side.
export const dynamic = "force-static";

// Mobile viewport settings.
export { viewport } from "next-sanity/studio";

/**
 * next-sanity's defaults (noindex etc.), except the referrer policy. They set
 * `same-origin`, which sends no `Referer` at all cross-origin — and the Bunny
 * zone's hotlink protection 403s exactly that (see `lib/bunny.ts`), so the
 * video input could neither check nor play a video. The browser default sends
 * only the origin cross-origin, never the Studio path, so nothing about which
 * document is open leaks to Bunny.
 */
export const metadata: Metadata = {
    ...studioMetadata,
    referrer: "strict-origin-when-cross-origin",
};

export default function StudioPage() {
    return <NextStudio config={config} />;
}
