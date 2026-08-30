import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/**
 * One route, so this is close to a formality — but robots.txt references a
 * sitemap and a referenced sitemap that 404s is a crawl error rather than a
 * neutral absence. It also states the canonical host a second time, in the one
 * file a crawler fetches before anything else.
 *
 * `lastModified` is build time: the content is baked in at build, so a deploy
 * is precisely when this page can have changed.
 */
export default function sitemap(): MetadataRoute.Sitemap {
    return [
        {
            url: SITE_URL,
            lastModified: new Date(),
            changeFrequency: "monthly",
            priority: 1,
        },
    ];
}
