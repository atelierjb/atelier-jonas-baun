import { agentsMarkdown } from "@/lib/agents";
import { getCv, getInfo, getProjects } from "@/sanity/fetch";

/**
 * `/agents.md`: Jonas, the CV and the work as one Markdown page for agents,
 * and the address of the MCP server that serves the same thing as tools.
 * Built by `lib/agents.ts` from Sanity, refreshed every minute like the page.
 */
export const revalidate = 60;

export async function GET() {
    const [info, cv, projects] = await Promise.all([getInfo(), getCv(), getProjects()]);
    return new Response(agentsMarkdown(info, cv, projects), {
        headers: {
            "content-type": "text/markdown; charset=utf-8",
            "cache-control": "public, max-age=0, must-revalidate",
        },
    });
}
