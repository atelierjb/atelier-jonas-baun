import {
    CONTACT_EMAIL,
    SITE_DESCRIPTION,
    SITE_NAME,
    SITE_URL,
} from "@/lib/site";
import { getProjects, type Info } from "@/sanity/fetch";

/**
 * The site described as schema.org JSON-LD (for search and answer engines):
 * the website, the practice, its founder, services and works, as one linked
 * `@graph`. Services, links and works come from Sanity; the address and
 * education are written here.
 *
 * Only state what the site itself says — a wrong fact here is believed.
 */

/** Drop the `?ref=` tracking param from project links. */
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

    // The profile links from the info panel (exact, non-redirecting URLs).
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
                    // No postal code: the site doesn't state one.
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
                        // A bare year is a valid ISO 8601 date.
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
            // Escape `<`, so text containing "</script>" can't end the tag.
            dangerouslySetInnerHTML={{ __html: JSON.stringify(graph).replace(/</g, "\\u003c") }}
        />
    );
}
