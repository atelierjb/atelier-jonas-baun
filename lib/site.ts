/**
 * The site's identity, in one place.
 *
 * Same rule as `lib/bunny.ts`: the host is configured once and everything that
 * needs it derives from here — metadata, canonical, robots, sitemap and the
 * JSON-LD graph. Four files naming the same origin is how a host migration
 * leaves a stale canonical behind.
 *
 * **`www` is deliberate.** The apex 307s to `www.jonasbaun.com`, so the apex is
 * not a URL that serves — a canonical pointing at it names a redirect rather
 * than a page. If the apex ever becomes the served host, change it here and the
 * whole surface follows.
 */
export const SITE_URL = "https://www.jonasbaun.com";

export const SITE_NAME = "Atelier Jonas Baun";

export const SITE_TITLE = "Atelier Jonas Baun – Design & Development, Copenhagen";

export const SITE_DESCRIPTION =
    "Atelier Jonas Baun is an independent design and development practice based in Copenhagen, Denmark.";

export const CONTACT_EMAIL = "atelier@jonasbaun.com";

/**
 * Profile URLs for the JSON-LD `sameAs` array — the links that bind this site
 * to the same entity elsewhere, which is most of how a search engine or an
 * answer engine decides two mentions are one person.
 *
 * Kept identical to the non-`mailto:` half of `LINKS` in
 * `components/InfoPanel.tsx` — the two are the same claim, one made to people
 * and one to machines, and a profile asserted in only one of them is the case
 * this is meant to avoid. Canonical hosts, no `www.` on GitHub: `sameAs` is
 * matched as a string, so a URL that merely redirects to the profile is a
 * weaker signal than the profile itself.
 */
export const SAME_AS: string[] = [
    "https://www.linkedin.com/in/jonasbaun",
    "https://www.instagram.com/jonasbaun",
    "https://github.com/atelierjb",
];
