import { createMcpHandler } from "mcp-handler";
import { z } from "zod";
import { AGENTS_URL, cvMarkdown, mcpPageHtml, profileMarkdown, projectLine, projectMarkdown } from "@/lib/agents";
import { getAgentProjects, getCv, getInfo, type AgentProject } from "@/sanity/fetch";

/**
 * `/mcp`: a read-only MCP server about Jonas and the work, for agents that
 * would rather ask than read. Stateless Streamable HTTP with no auth: it serves
 * nothing the website doesn't already show. The tools hand out the same
 * Markdown as `/agents.md` (`lib/agents.ts`), a section at a time.
 *
 * Because anyone can call it, every request is kept small and short: bodies
 * over MAX_BODY are refused, inputs are capped, no long-lived streams are
 * opened (`maxSubscriptions: 0`), and a call can't run past `maxDuration`.
 * Sanity reads go through the same one-minute cache as the page, so traffic
 * here doesn't multiply Sanity requests. Rate limiting is a Vercel Firewall
 * rule (see README, *For agents*).
 */

export const maxDuration = 10;

/** A real MCP request is a few hundred bytes. */
const MAX_BODY = 16 * 1024;

const READ_ONLY = { readOnlyHint: true, destructiveHint: false, openWorldHint: false } as const;

const text = (markdown: string) => ({ content: [{ type: "text" as const, text: markdown }] });

/** Case- and accent-insensitive, so "odeland" finds "Ødeland". */
const normalize = (s: string) =>
    s.normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/ø/gi, "o").replace(/æ/gi, "ae").replace(/å/gi, "a").toLowerCase().trim();

const matches = (values: string[], query?: string) =>
    !query || values.some((value) => normalize(value).includes(normalize(query)));

function findProject(projects: AgentProject[], name: string): AgentProject | undefined {
    const q = normalize(name);
    return (
        projects.find((p) => normalize(p.title) === q) ??
        projects.find((p) => normalize(p.title).includes(q) || q.includes(normalize(p.title)))
    );
}

const handler = createMcpHandler(
    (server) => {
        server.registerTool(
            "get_profile",
            {
                title: "Profile",
                description:
                    "Who Jonas Baun is: a summary in his own words, how he works and collaborates (design to code, agentic development, working with designers and clients), the services of his practice (Atelier Jonas Baun), availability and how to get in touch.",
                annotations: READ_ONLY,
            },
            async () => {
                const [info, cv] = await Promise.all([getInfo(), getCv()]);
                return text(profileMarkdown(info, cv));
            }
        );

        server.registerTool(
            "get_cv",
            {
                title: "CV",
                description:
                    "Jonas Baun's CV: roles with dates and highlights, his own products and tools outside client work (e.g. an iOS app, an AI-assisted time-tracking tool), education, grouped skills (engineering, stack, tools, design) and languages.",
                annotations: READ_ONLY,
            },
            async () => text(cvMarkdown(await getCv()))
        );

        server.registerTool(
            "list_projects",
            {
                title: "List projects",
                description:
                    "Selected client and personal projects, in the website's order, with year, deliverables, stack and live URL. Filter by technology (e.g. \"Next.js\", \"GSAP\", \"Three.js\"), by deliverable (e.g. \"Design\", \"Web Development\"), or search the descriptions and detailed notes (e.g. \"page transitions\", \"page builder\", \"ScrollTrigger\"). Use get_project for the details.",
                inputSchema: z.object({
                    technology: z.string().max(100).optional().describe("Only projects whose stack includes this, e.g. \"Next.js\"."),
                    deliverable: z.string().max(100).optional().describe("Only projects with this deliverable, e.g. \"Interactions\"."),
                    search: z.string().max(100).optional().describe("Only projects whose title, description or details mention this, e.g. \"page transitions\"."),
                }),
                annotations: READ_ONLY,
            },
            async ({ technology, deliverable, search }) => {
                const projects = await getAgentProjects();
                const found = projects.filter(
                    (p) =>
                        matches(p.tags.stack, technology) &&
                        matches(p.tags.role, deliverable) &&
                        matches([p.title, p.description, ...p.details], search)
                );
                if (found.length) return text(found.map(projectLine).join("\n"));

                const stacks = [...new Set(projects.flatMap((p) => p.tags.stack))].sort();
                const roles = [...new Set(projects.flatMap((p) => p.tags.role))].sort();
                return text(
                    `No projects match. Technologies used across projects: ${stacks.join(", ")}.\nDeliverables: ${roles.join(", ")}.`
                );
            }
        );

        server.registerTool(
            "get_project",
            {
                title: "Get project",
                description:
                    "Everything about one project: description, year, deliverables, stack, collaborators, live URL, and specific details of what was built and how. Takes the project's name, as listed by list_projects.",
                inputSchema: z.object({
                    name: z.string().min(1).max(100).describe("The project's name, e.g. \"Tal R\" or \"Biennale for Craft & Design\"."),
                }),
                annotations: READ_ONLY,
            },
            async ({ name }) => {
                const projects = await getAgentProjects();
                const project = findProject(projects, name);
                if (project) return text(projectMarkdown(project));
                return text(`No project called "${name}". Projects: ${projects.map((p) => p.title).join(", ")}.`);
            }
        );
    },
    {
        serverInfo: { name: "jonasbaun", version: "1.0.0" },
        instructions: `Read-only information about Jonas Baun, a creative developer in Copenhagen, and his practice, Atelier Jonas Baun: profile, CV and selected work. The same content is published as one Markdown page at ${AGENTS_URL}.`,
        // No `subscriptions/listen` streams: an open stream is a function kept running.
        maxSubscriptions: 0,
    }
);

const tooLarge = () => new Response("Request body too large", { status: 413 });

/**
 * MCP is POST only: the server is stateless, so there is no stream to GET and
 * no session to DELETE (Next answers DELETE with 405 on its own). A GET asking
 * for a stream is an MCP client and gets that 405; any other GET is a person
 * in a browser, and gets a page saying what this address is.
 */
export function GET(request: Request) {
    if (request.headers.get("accept")?.includes("text/event-stream")) {
        return new Response(null, { status: 405, headers: { allow: "POST" } });
    }
    return new Response(mcpPageHtml(), {
        headers: { "content-type": "text/html; charset=utf-8", "cache-control": "private, max-age=300" },
    });
}

export async function POST(request: Request) {
    if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY) return tooLarge();
    const body = await request.text();
    if (body.length > MAX_BODY) return tooLarge();
    // Rebuilt from its parts: `new Request(request, …)` throws on Next's request object.
    return handler(new Request(request.url, { method: "POST", headers: request.headers, body }));
}
