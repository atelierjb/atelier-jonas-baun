import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/**
 * Crawlers, including AI crawlers, are welcome: a portfolio wants to be
 * quotable. They are listed by name only to make that explicit; to block one,
 * give it its own rule with `disallow: "/"`. `/studio` is the login-only CMS.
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
