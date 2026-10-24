import type { PortableTextBlock } from "next-sanity";
import type { Project } from "@/components/SliderItem/types";
import { client } from "./client";
import { INFO_QUERY, PROJECTS_QUERY } from "./queries";

/**
 * Time-based revalidation: a published edit is live within a minute, with no
 * webhook to keep in sync. Deliberately not `defineLive`/`<SanityLive>` — that
 * buys instant updates and visual editing at the cost of a client subscription
 * on every visit, which one page edited by one person does not need.
 *
 * Next memoises identical GET fetches within a render, so the layout, the page
 * and StructuredData asking for the same query cost one request.
 */
const REVALIDATE = 60;

export interface Service {
    id: string;
    title: string;
    description: string;
}

export interface ProfileLink {
    label: string;
    url: string;
}

/** The info panel, as `INFO_QUERY` shapes it. */
export interface Info {
    intro: PortableTextBlock[];
    services: Service[];
    contact: PortableTextBlock[];
    experience: PortableTextBlock[];
    stack: string;
    links: ProfileLink[];
    office: string[];
}

const EMPTY_INFO: Info = {
    intro: [],
    services: [],
    contact: [],
    experience: [],
    stack: "",
    links: [],
    office: [],
};

export function getProjects(): Promise<Project[]> {
    return client.fetch<Project[]>(PROJECTS_QUERY, {}, { next: { revalidate: REVALIDATE } });
}

/** Never null: an unpublished info document renders an empty panel, not a crash. */
export async function getInfo(): Promise<Info> {
    const info = await client.fetch<Info | null>(INFO_QUERY, {}, { next: { revalidate: REVALIDATE } });
    return info ?? EMPTY_INFO;
}
