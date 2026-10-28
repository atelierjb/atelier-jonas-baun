import type { Metadata } from "next";
import { NextStudio } from "next-sanity/studio";
import { metadata as studioMetadata } from "next-sanity/studio";
import config from "@/sanity.config";

// The Studio shell is identical for every visitor; content loads client-side.
export const dynamic = "force-static";

// Mobile viewport settings.
export { viewport } from "next-sanity/studio";

/**
 * next-sanity's Studio metadata, but with the browser's default referrer
 * policy. Theirs sends no Referer cross-origin, which Bunny blocks (403), so
 * the video field couldn't load videos. The default sends only the origin.
 */
export const metadata: Metadata = {
    ...studioMetadata,
    referrer: "strict-origin-when-cross-origin",
};

export default function StudioPage() {
    return <NextStudio config={config} />;
}
