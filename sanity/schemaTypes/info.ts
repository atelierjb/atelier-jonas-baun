import { defineArrayMember, defineField, defineType } from "sanity";
import { InfoOutlineIcon } from "@sanity/icons/InfoOutline";

/**
 * Prose for the info panel: paragraphs and links, nothing else. No styles,
 * lists or decorators, because the panel has exactly one way to set a paragraph
 * — an editor who could reach for bold or a heading could break the type scale
 * the panel is built on. `mailto:` is allowed so the contact line can carry the
 * address as a link.
 */
const prose = defineArrayMember({
    type: "block",
    styles: [{ title: "Normal", value: "normal" }],
    lists: [],
    marks: {
        decorators: [],
        annotations: [
            defineArrayMember({
                name: "link",
                type: "object",
                title: "Link",
                fields: [
                    defineField({
                        name: "href",
                        title: "URL",
                        type: "url",
                        validation: (rule) =>
                            rule.required().uri({ scheme: ["http", "https", "mailto"] }),
                    }),
                ],
            }),
        ],
    },
});

/** The info panel. A singleton — the structure pins it to the id `info`. */
export const info = defineType({
    name: "info",
    title: "Info",
    type: "document",
    icon: InfoOutlineIcon,
    fields: [
        defineField({ name: "intro", type: "array", of: [prose] }),
        defineField({
            name: "services",
            type: "array",
            of: [
                defineArrayMember({
                    type: "object",
                    name: "service",
                    fields: [
                        defineField({ name: "title", type: "string", validation: (rule) => rule.required() }),
                        defineField({ name: "description", type: "text", rows: 3 }),
                    ],
                }),
            ],
        }),
        defineField({ name: "contact", type: "array", of: [prose] }),
        defineField({ name: "experience", type: "array", of: [prose] }),
        defineField({ name: "stack", type: "text", rows: 3 }),
        defineField({
            name: "links",
            type: "array",
            description: "Profile links also become the sameAs claims in the site's structured data.",
            of: [
                defineArrayMember({
                    type: "object",
                    name: "profileLink",
                    fields: [
                        defineField({ name: "label", type: "string", validation: (rule) => rule.required() }),
                        defineField({
                            name: "url",
                            title: "URL",
                            type: "url",
                            validation: (rule) =>
                                rule.required().uri({ scheme: ["http", "https", "mailto"] }),
                        }),
                    ],
                    preview: { select: { title: "label", subtitle: "url" } },
                }),
            ],
        }),
        defineField({
            name: "office",
            type: "array",
            description: "One line per entry.",
            of: [defineArrayMember({ type: "string" })],
        }),
    ],
    preview: { prepare: () => ({ title: "Info" }) },
});
