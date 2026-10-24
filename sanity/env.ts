/**
 * The Sanity project, configured in one place.
 *
 * Same rule as `lib/bunny.ts`: env vars override, the live values are the
 * fallback, so a fresh clone and a Vercel deploy both work with no `.env`. None
 * of this is secret — the dataset is public-read, and the Studio authenticates
 * the editor through their own Sanity login, not a token.
 */
export const projectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID ?? "pvrqvvv0";

export const dataset = process.env.NEXT_PUBLIC_SANITY_DATASET ?? "production";

export const apiVersion = "2026-10-01";
