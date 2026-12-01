/**
 * The site's name, address and description, used by the metadata, robots,
 * sitemap, llms.txt and the JSON-LD. `www` is the host that serves (the bare
 * domain redirects to it), so canonical URLs must use it.
 */
export const SITE_URL = "https://www.jonasbaun.com";

export const SITE_NAME = "Atelier Jonas Baun";

export const SITE_TITLE = "Atelier Jonas Baun – Design & Development, Copenhagen";

export const SITE_DESCRIPTION =
    "Atelier Jonas Baun is an independent design and development practice based in Copenhagen, Denmark.";

export const CONTACT_EMAIL = "atelier@jonasbaun.com";

/**
 * Plausible: the site-specific script and the queue stub that `plausible.init()`
 * needs before it loads. Used by the site layout and the standalone /mcp page.
 */
export const PLAUSIBLE_SRC = "https://plausible.io/js/pa-KtlLGX0AQ8a8IJ5L-KADa.js";
export const PLAUSIBLE_INIT = `window.plausible = window.plausible || function () { (plausible.q = plausible.q || []).push(arguments) }, plausible.init = plausible.init || function (i) { plausible.o = i || {} };
          plausible.init()`;
