// Licensed fonts are not in this repository (their licences don't allow
// redistributing the files). Before `dev` and `build`, this fetches any that
// are missing from FONTS_BASE_URL, a private address set as an environment
// variable on Vercel. Locally the files just sit in place (they're gitignored).
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { basename, dirname } from "node:path";

const FONTS = ["public/fonts/FTKunstGrotesk-Bold.woff2"];

const missing = FONTS.filter((file) => !existsSync(file));
if (missing.length > 0) {
    const base = process.env.FONTS_BASE_URL;
    if (!base) {
        console.error(
            `Missing licensed font files: ${missing.join(", ")}.\n` +
                "They aren't in the repository. Add them yourself, or set FONTS_BASE_URL."
        );
        process.exit(1);
    }
    for (const file of missing) {
        const url = new URL(basename(file), base.endsWith("/") ? base : `${base}/`);
        const response = await fetch(url);
        if (!response.ok) {
            console.error(`Could not fetch ${basename(file)} (HTTP ${response.status}).`);
            process.exit(1);
        }
        mkdirSync(dirname(file), { recursive: true });
        writeFileSync(file, Buffer.from(await response.arrayBuffer()));
        console.log(`Fetched ${file}`);
    }
}
