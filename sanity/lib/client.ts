import { createClient } from "next-sanity";
import { apiVersion, dataset, projectId } from "../env";

/**
 * Read-only and tokenless — the dataset is public — so it is safe to import
 * anywhere. `useCdn` because the site only ever reads published content.
 */
export const client = createClient({ projectId, dataset, apiVersion, useCdn: true });
