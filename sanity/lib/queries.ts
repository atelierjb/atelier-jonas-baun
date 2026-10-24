import { defineQuery } from "next-sanity";

/**
 * Projected onto the `Project` interface in `components/SliderItem/types.ts`,
 * so the components never see the editor's field names. Every array is
 * coalesced, because the components read `.length` and `.join` on them without
 * a guard. The poster comes back as a plain CDN URL; `lib/bunny.ts` adds the
 * transform params.
 */
export const PROJECTS_QUERY = defineQuery(`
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

/** `_key` stands in for the hand-written service id: it is stable and unique. */
export const INFO_QUERY = defineQuery(`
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
