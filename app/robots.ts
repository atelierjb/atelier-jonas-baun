import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/**
 * Before this file, `/robots.txt` returned the Next 404 page — which itself
 * carries `<meta name="robots" content="noindex">`. Harmless in effect (a
 * missing robots.txt means "crawl freely") but it meant the site had no stated
 * position on AI crawlers at all, in either direction.
 *
 * The position is: allow them. A portfolio wants to be quotable, and the
 * crawlers that feed answer engines are how a practice gets named in one.
 * `allow: "/"` for `*` already permits every one of them — GPTBot, ClaudeBot,
 * PerplexityBot and the rest are named explicitly anyway, so the intent is
 * legible to a human reading the file rather than inferred from a wildcard.
 *
 * To opt out later, move a name into its own rule with `disallow: "/"`. Note
 * Google splits the two: `Googlebot` is search, `Google-Extended` is Gemini
 * training — blocking the latter does not affect ranking.
 *
 * `/studio` is the Sanity Studio — a login screen to anyone but the editor. Its
 * page already carries `noindex`; the disallow just saves crawlers the fetch.
 */
export default function robots(): MetadataRoute.Robots {
    return {
        rules: [
            { userAgent: "*", allow: "/", disallow: "/studio" },
            {
                userAgent: [
                    "GPTBot",
                    "OAI-SearchBot",
                    "ChatGPT-User",
                    "ClaudeBot",
                    "Claude-User",
                    "PerplexityBot",
                    "Google-Extended",
                    "Applebot-Extended",
                    "CCBot",
                ],
                allow: "/",
                disallow: "/studio",
            },
        ],
        sitemap: `${SITE_URL}/sitemap.xml`,
        host: SITE_URL,
    };
}
