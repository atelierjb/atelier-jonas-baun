/**
 * The practice's services.
 *
 * Lives here rather than inside `ServicesAccordion` because two things now
 * render it: the accordion in the info panel, and the `hasOfferCatalog` in the
 * JSON-LD graph. A machine-readable offering that has drifted from the visible
 * one is a silent error — nothing would surface it — so there is one list.
 */
export interface Service {
    id: string;
    title: string;
    description: string;
}

// Placeholder copy — replace the descriptions, the structure is what matters.
// Note these now also ship in the JSON-LD offer catalog, so they are read by
// machines as the practice's stated offering, not only by visitors.
export const SERVICES: Service[] = [
    {
        id: "web-development",
        title: "Web Development",
        description:
            "Frontend and full-stack builds, from component systems to content architecture. Built to perform and to stay maintainable.",
    },
    {
        id: "design-engineering",
        title: "Design Engineering",
        description:
            "Refining interfaces in the browser: interaction, motion and the details that decide how a product feels to use. I often work alongside an existing design or development team.",
    },
    {
        id: "concepts-prototyping",
        title: "Concept & Prototyping",
        description:
            "Shaping ideas into a direction, then into something you can actually use. Working prototypes over static mockups, so decisions get made against the real thing.",
    },
    {
        id: "consulting",
        title: "Consulting",
        description:
            "Sparring on the decisions that are expensive to reverse, technical and design alike: stack and architecture choices, and where a build is quietly costing you quality.",
    },
];
