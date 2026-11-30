import { createClient, defineQuery, type PortableTextBlock } from "next-sanity";
import type { BunnyVideo } from "@/lib/bunny";
import { apiVersion, dataset, projectId } from "./env";

/**
 * Everything the site reads from Sanity: the client, the two queries, the
 * shapes they return, and the two functions the pages call.
 *
 * The queries rename the editor's fields to what the components use, and
 * default every array to `[]`, so components never null-check. Adding a field
 * means changing the schema (`sanity/schemas/`), the query and the type here
 * together — nothing checks them against each other at runtime.
 */

/** Read-only and tokenless: the dataset is public, so this is safe anywhere. */
const client = createClient({ projectId, dataset, apiVersion, useCdn: true });

/**
 * A published edit is live within a minute, with no webhook. Next dedupes
 * identical fetches within a render, so several callers cost one request.
 */
const REVALIDATE = 60;

// ---------------------------------------------------------------------------
// Projects (the cases in the marquee)
// ---------------------------------------------------------------------------

export interface Project {
    /** The Sanity document `_id`. */
    id: string;
    title: string;
    description: string;
    year: number;
    /** "full" — full-bleed, sharp corners · "contained" — padded, 7:5. */
    type: string;
    /** A Bunny guid and picked cover; `lib/bunny.ts` builds the URLs. */
    video: BunnyVideo | null;
    link: { text?: string; url?: string };
    /** Flags a recent project. Not used by any component yet. */
    new?: boolean;
    collaborator?: {
        title?: string;
        name?: string;
        url?: string;
    } | null;
    tags: {
        stack: string[];
        role: string[];
    };
    features: {
        name: string;
        url: string;
    }[];
}

/** In the Studio's drag-and-drop order (`orderRank`). */
const PROJECTS_QUERY = defineQuery(`
    *[_type == "project" && defined(video.guid)] | order(orderRank) {
        "id": _id,
        title,
        year,
        "description": coalesce(description, ""),
        "link": coalesce(link, {}),
        "type": coalesce(layout, "contained"),
        new,
        collaborator,
        "tags": { "role": coalesce(roles, []), "stack": coalesce(stack, []) },
        "features": coalesce(features[]{ name, url }, []),
        "video": video{ guid, posterTime, "poster": poster.asset->url }
    }
`);

export function getProjects(): Promise<Project[]> {
    return client.fetch<Project[]>(PROJECTS_QUERY, {}, { next: { revalidate: REVALIDATE } });
}

/** A case plus the facts written only for agents ("Details for agents"). */
export interface AgentProject extends Project {
    details: string[];
}

/**
 * The cases for /agents.md and the MCP server. A query of its own, so the
 * details never reach the page's payload.
 */
const AGENT_PROJECTS_QUERY = defineQuery(`
    *[_type == "project" && defined(video.guid)] | order(orderRank) {
        "id": _id,
        title,
        year,
        "description": coalesce(description, ""),
        "link": coalesce(link, {}),
        "type": coalesce(layout, "contained"),
        new,
        collaborator,
        "tags": { "role": coalesce(roles, []), "stack": coalesce(stack, []) },
        "features": coalesce(features[]{ name, url }, []),
        "video": null,
        "details": coalesce(details, [])
    }
`);

export function getAgentProjects(): Promise<AgentProject[]> {
    return client.fetch<AgentProject[]>(AGENT_PROJECTS_QUERY, {}, { next: { revalidate: REVALIDATE } });
}

// ---------------------------------------------------------------------------
// Info (the single document behind the info panel)
// ---------------------------------------------------------------------------

export interface Service {
    id: string;
    title: string;
    description: string;
}

export interface Info {
    intro: PortableTextBlock[];
    services: Service[];
    contact: PortableTextBlock[];
    experience: PortableTextBlock[];
    stack: string;
    links: { label: string; url: string }[];
    office: string[];
}

const INFO_QUERY = defineQuery(`
    *[_id == "info"][0] {
        "intro": coalesce(intro, []),
        "services": coalesce(services[]{ "id": _key, title, "description": coalesce(description, "") }, []),
        "contact": coalesce(contact, []),
        "experience": coalesce(experience, []),
        "stack": coalesce(stack, ""),
        "links": coalesce(links[]{ label, url }, []),
        "office": coalesce(office, [])
    }
`);

const EMPTY_INFO: Info = {
    intro: [],
    services: [],
    contact: [],
    experience: [],
    stack: "",
    links: [],
    office: [],
};

/** Never null: an unpublished info document renders an empty panel, not a crash. */
export async function getInfo(): Promise<Info> {
    const info = await client.fetch<Info | null>(INFO_QUERY, {}, { next: { revalidate: REVALIDATE } });
    return info ?? EMPTY_INFO;
}

// ---------------------------------------------------------------------------
// CV (read by /agents.md and the MCP server, not shown on the page)
// ---------------------------------------------------------------------------

export interface Cv {
    headline: string;
    roles: {
        company: string;
        title: string;
        period: string;
        location: string;
        highlights: string[];
    }[];
    education: { school: string; degree: string; period: string }[];
    skills: { name: string; items: string[] }[];
    languages: string[];
    /** "How I work": short titled sections. */
    approach: { title: string; body: string }[];
    /** Work that isn't a case in the marquee: own products, tools, client work. */
    otherWork: OtherWork[];
}

export interface OtherWork {
    title: string;
    /** "Client work" · "Own product" · "Tool" · "Experiment", or "". */
    kind: string;
    client: string;
    year: string;
    stack: string[];
    description: string;
    url: string;
    details: string[];
}

const CV_QUERY = defineQuery(`
    *[_id == "cv"][0] {
        "headline": coalesce(headline, ""),
        "approach": coalesce(approach[]{ title, "body": coalesce(body, "") }, []),
        "otherWork": coalesce(otherWork[]{
            title,
            "kind": coalesce(kind, ""),
            "client": coalesce(client, ""),
            "year": coalesce(year, ""),
            "stack": coalesce(stack, []),
            "description": coalesce(description, ""),
            "url": coalesce(url, ""),
            "details": coalesce(details, [])
        }, []),
        "roles": coalesce(roles[]{
            company,
            title,
            period,
            "location": coalesce(location, ""),
            "highlights": coalesce(highlights, [])
        }, []),
        "education": coalesce(education[]{ school, degree, "period": coalesce(period, "") }, []),
        "skills": coalesce(skills[]{ name, "items": coalesce(items, []) }, []),
        "languages": coalesce(languages, [])
    }
`);

const EMPTY_CV: Cv = { headline: "", roles: [], education: [], skills: [], languages: [], approach: [], otherWork: [] };

/** Never null, like `getInfo()`. */
export async function getCv(): Promise<Cv> {
    const cv = await client.fetch<Cv | null>(CV_QUERY, {}, { next: { revalidate: REVALIDATE } });
    return cv ?? EMPTY_CV;
}
