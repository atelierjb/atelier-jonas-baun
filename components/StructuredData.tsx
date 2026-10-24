import {
    CONTACT_EMAIL,
    SITE_DESCRIPTION,
    SITE_NAME,
    SITE_URL,
} from "@/lib/site";
import { getProjects, type Info } from "@/sanity/lib/fetch";

/**
 * The JSON-LD graph — the machine-readable version of who this is.
 *
 * Rendered server-side, so it is in the HTML for the crawlers that never run
 * JavaScript. For an answer engine this is the highest-signal thing on the
 * page: prose has to be interpreted, but a typed graph states outright that
 * "Atelier Jonas Baun" is a design practice in Copenhagen, founded by a named
 * person, offering four named services, with eleven dated works.
 *
 * One `@graph` rather than several loose scripts, with `@id`s cross-referencing
 * each other, so the nodes are read as one connected entity instead of three
 * unrelated claims that happen to share a page.
 *
 * Everything here is sourced from what the site already says out loud. Nothing
 * is asserted that a visitor could not read for themselves — a graph that
 * overstates is worse than no graph, because it is the claim a machine trusts
 * most. Services, profiles and works come from the same Sanity documents the
 * page renders; the address and education below are structured facts the
 * panel's prose cannot be parsed into, so they stay here.
 */

/** Tracking params are attribution, not identity — strip them for the graph. */
function cleanUrl(url: string): string {
    try {
        const u = new URL(url);
        u.searchParams.delete("ref");
        return u.toString();
    } catch {
        return url;
    }
}

const PERSON_ID = `${SITE_URL}/#person`;
const ORG_ID = `${SITE_URL}/#organization`;
const SITE_ID = `${SITE_URL}/#website`;

export default async function StructuredData({ info }: { info: Info }) {
    const projects = await getProjects();

    // The profile half of the panel's Links — the same claim made to people
    // there and to machines here. `sameAs` is matched as a string, so these
    // should be canonical profile URLs rather than ones that redirect.
    const sameAs = info.links
        .map((link) => link.url)
        .filter((url) => !url.startsWith("mailto:"));

    const graph = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "WebSite",
                "@id": SITE_ID,
                url: SITE_URL,
                name: SITE_NAME,
                description: SITE_DESCRIPTION,
                inLanguage: "en",
                publisher: { "@id": ORG_ID },
            },
            {
                "@type": "ProfessionalService",
                "@id": ORG_ID,
                name: SITE_NAME,
                url: SITE_URL,
                email: CONTACT_EMAIL,
                description: SITE_DESCRIPTION,
                founder: { "@id": PERSON_ID },
                address: {
                    "@type": "PostalAddress",
                    // No postal code: the site does not state one, and a guessed
                    // address is exactly the kind of confident wrong fact this
                    // format gets believed for.
                    streetAddress: "c/o On Display, Tagensvej 94A",
                    addressLocality: "Copenhagen",
                    addressCountry: "DK",
                },
                areaServed: { "@type": "Place", name: "Worldwide" },
                hasOfferCatalog: {
                    "@type": "OfferCatalog",
                    name: "Services",
                    itemListElement: info.services.map((service) => ({
                        "@type": "Offer",
                        itemOffered: {
                            "@type": "Service",
                            name: service.title,
                            description: service.description,
                        },
                    })),
                },
                ...(sameAs.length > 0 && { sameAs }),
            },
            {
                "@type": "Person",
                "@id": PERSON_ID,
                name: "Jonas Baun",
                jobTitle: "Design Engineer",
                url: SITE_URL,
                email: CONTACT_EMAIL,
                worksFor: { "@id": ORG_ID },
                alumniOf: {
                    "@type": "CollegeOrUniversity",
                    name: "The Royal Danish Academy — School of Design",
                },
                knowsAbout: [
                    "Web Development",
                    "Design Engineering",
                    "Frontend Development",
                    "Interaction Design",
                    "Motion Design",
                    "React",
                    "Next.js",
                    "TypeScript",
                    "GSAP",
                    "Tailwind CSS",
                    "Sanity",
                    "Shopify",
                ],
                homeLocation: {
                    "@type": "Place",
                    address: {
                        "@type": "PostalAddress",
                        addressLocality: "Copenhagen",
                        addressCountry: "DK",
                    },
                },
                ...(sameAs.length > 0 && { sameAs }),
            },
            {
                "@type": "ItemList",
                "@id": `${SITE_URL}/#work`,
                name: "Selected work",
                numberOfItems: projects.length,
                itemListElement: projects.map((project, i) => ({
                    "@type": "ListItem",
                    position: i + 1,
                    item: {
                        "@type": "CreativeWork",
                        name: project.title,
                        // A year alone is a valid ISO 8601 date, which is what
                        // schema.org expects here — no invented month or day.
                        dateCreated: String(project.year),
                        ...(project.description.trim().length > 20 && {
                            description: project.description,
                        }),
                        ...(project.link?.url && { url: cleanUrl(project.link.url) }),
                        creator: { "@id": PERSON_ID },
                        keywords: [...project.tags.role, ...project.tags.stack].join(", "),
                    },
                })),
            },
        ],
    };

    return (
        <script
            type="application/ld+json"
            // Built from the site's own CMS, never visitor input — but an
            // editor's text could still contain "</script>", so `<` is escaped
            // to keep the JSON from closing the tag it sits in.
            dangerouslySetInnerHTML={{ __html: JSON.stringify(graph).replace(/</g, "\\u003c") }}
        />
    );
}
