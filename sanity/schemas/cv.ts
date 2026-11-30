import { defineArrayMember, defineField, defineType } from "sanity";
import { DocumentTextIcon } from "@sanity/icons/DocumentText";

/**
 * The CV. Not shown on the page: it is read by `/agents.md` and the MCP
 * server (`app/mcp/route.ts`), so agents get the same CV a person would.
 * A singleton — the structure pins it to the id `cv`.
 */
export const cv = defineType({
    name: "cv",
    title: "CV",
    type: "document",
    icon: DocumentTextIcon,
    fields: [
        defineField({
            name: "headline",
            type: "string",
            description: "The job title under the name, e.g. “Creative Developer”.",
        }),
        defineField({
            name: "approach",
            title: "How I work",
            type: "array",
            description: "Short sections on how you work and collaborate, e.g. “Design to code”, “Agentic development”.",
            of: [
                defineArrayMember({
                    type: "object",
                    name: "approachSection",
                    fields: [
                        defineField({ name: "title", type: "string", validation: (rule) => rule.required() }),
                        defineField({ name: "body", type: "text", rows: 5 }),
                    ],
                    preview: { select: { title: "title", subtitle: "body" } },
                }),
            ],
        }),
        defineField({
            name: "otherWork",
            title: "Other work",
            type: "array",
            description: "Work that isn't a case on the site: your own products and tools, and client work without a case.",
            of: [
                defineArrayMember({
                    type: "object",
                    name: "otherWorkItem",
                    fields: [
                        defineField({ name: "title", type: "string", validation: (rule) => rule.required() }),
                        defineField({
                            name: "kind",
                            type: "string",
                            options: {
                                list: ["Client work", "Own product", "Tool", "Experiment"],
                                layout: "radio",
                                direction: "horizontal",
                            },
                        }),
                        defineField({
                            name: "client",
                            type: "string",
                            description: "Only if the client can be named publicly.",
                            hidden: ({ parent }) => parent?.kind !== "Client work",
                        }),
                        defineField({ name: "year", type: "string", description: "e.g. “2026” or “2025 – present”." }),
                        defineField({
                            name: "stack",
                            type: "array",
                            of: [defineArrayMember({ type: "string" })],
                            options: { layout: "tags" },
                        }),
                        defineField({ name: "description", type: "text", rows: 4 }),
                        defineField({ name: "url", title: "URL", type: "url" }),
                        defineField({
                            name: "details",
                            type: "array",
                            description: "Specific facts, one per line, like a case's “Details for agents”.",
                            of: [defineArrayMember({ type: "text", rows: 2 })],
                        }),
                    ],
                    preview: { select: { title: "title", subtitle: "kind" } },
                }),
            ],
        }),
        defineField({
            name: "roles",
            title: "Experience",
            type: "array",
            description: "Newest first.",
            of: [
                defineArrayMember({
                    type: "object",
                    name: "role",
                    fields: [
                        defineField({ name: "company", type: "string", validation: (rule) => rule.required() }),
                        defineField({ name: "title", type: "string", validation: (rule) => rule.required() }),
                        defineField({
                            name: "period",
                            type: "string",
                            description: "As it should read, e.g. “January 2024 – present”.",
                            validation: (rule) => rule.required(),
                        }),
                        defineField({ name: "location", type: "string" }),
                        defineField({
                            name: "highlights",
                            type: "array",
                            of: [defineArrayMember({ type: "text", rows: 3 })],
                        }),
                    ],
                    preview: { select: { title: "company", subtitle: "period" } },
                }),
            ],
        }),
        defineField({
            name: "education",
            type: "array",
            of: [
                defineArrayMember({
                    type: "object",
                    name: "degree",
                    fields: [
                        defineField({ name: "school", type: "string", validation: (rule) => rule.required() }),
                        defineField({ name: "degree", type: "string", validation: (rule) => rule.required() }),
                        defineField({ name: "period", type: "string" }),
                    ],
                    preview: { select: { title: "degree", subtitle: "period" } },
                }),
            ],
        }),
        defineField({
            name: "skills",
            type: "array",
            description: "Groups of skills, e.g. Engineering, Stack, Tools, Design.",
            of: [
                defineArrayMember({
                    type: "object",
                    name: "skillGroup",
                    fields: [
                        defineField({ name: "name", type: "string", validation: (rule) => rule.required() }),
                        defineField({
                            name: "items",
                            type: "array",
                            of: [defineArrayMember({ type: "string" })],
                            options: { layout: "tags" },
                        }),
                    ],
                    preview: { select: { title: "name" } },
                }),
            ],
        }),
        defineField({
            name: "languages",
            type: "array",
            description: "e.g. “Danish (native)”.",
            of: [defineArrayMember({ type: "string" })],
            options: { layout: "tags" },
        }),
    ],
    preview: { prepare: () => ({ title: "CV" }) },
});
