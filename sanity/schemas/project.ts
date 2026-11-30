import { defineArrayMember, defineField, defineType } from "sanity";
import { orderRankField, orderRankOrdering } from "@sanity/orderable-document-list";
import { CaseIcon } from "@sanity/icons/Case";

/**
 * One case in the marquee. Field names follow what the editor sees; the GROQ in
 * `sanity/fetch.ts` projects them back onto the `Project` shape the
 * components already take, so the two can change independently.
 *
 * Marquee order is the document order set by drag-and-drop in the "Cases" list,
 * stored in `orderRank`.
 */
export const project = defineType({
    name: "project",
    title: "Case",
    type: "document",
    icon: CaseIcon,
    orderings: [orderRankOrdering],
    fields: [
        defineField({ name: "title", type: "string", validation: (rule) => rule.required() }),
        defineField({
            name: "year",
            type: "number",
            validation: (rule) => rule.required().integer().min(2000).max(2100),
        }),
        defineField({
            name: "video",
            type: "bunnyVideo",
            validation: (rule) => rule.required(),
        }),
        defineField({
            name: "description",
            type: "text",
            rows: 5,
            description: "Shown on the open card (not on phones), and read by search engines, screen readers and /llms.txt.",
        }),
        defineField({
            name: "link",
            type: "object",
            options: { columns: 2 },
            fields: [
                defineField({ name: "text", type: "string" }),
                defineField({ name: "url", title: "URL", type: "url" }),
            ],
        }),
        defineField({
            name: "layout",
            type: "string",
            description: "Contained sits padded at 7:5; full runs edge to edge with sharp corners.",
            options: {
                list: [
                    { title: "Contained", value: "contained" },
                    { title: "Full bleed", value: "full" },
                ],
                layout: "radio",
                direction: "horizontal",
            },
            initialValue: "contained",
        }),
        defineField({
            name: "collaborator",
            type: "object",
            fields: [
                defineField({ name: "title", type: "string", initialValue: "In Collaboration With" }),
                defineField({ name: "name", type: "string" }),
                defineField({ name: "url", title: "URL", type: "url" }),
            ],
        }),
        defineField({
            name: "roles",
            title: "Deliverables",
            type: "array",
            of: [defineArrayMember({ type: "string" })],
            options: { layout: "tags" },
        }),
        defineField({
            name: "stack",
            type: "array",
            of: [defineArrayMember({ type: "string" })],
            options: { layout: "tags" },
        }),
        defineField({
            name: "features",
            title: "Featured in",
            type: "array",
            of: [
                defineArrayMember({
                    type: "object",
                    name: "feature",
                    fields: [
                        defineField({ name: "name", type: "string", validation: (rule) => rule.required() }),
                        defineField({ name: "url", title: "URL", type: "url", validation: (rule) => rule.required() }),
                    ],
                }),
            ],
        }),
        defineField({
            name: "details",
            title: "Details for agents",
            type: "array",
            description:
                "Specific facts about the work: what was built, how, and what was technically notable. One fact per line. Not shown on the site; read by /agents.md and the MCP server.",
            of: [defineArrayMember({ type: "text", rows: 2 })],
        }),
        defineField({ name: "new", title: "New", type: "boolean", initialValue: false }),
        orderRankField({ type: "project" }),
    ],
    preview: {
        select: { title: "title", year: "year", media: "video.poster" },
        prepare: ({ title, year, media }) => ({ title, subtitle: year ? String(year) : undefined, media }),
    },
});
