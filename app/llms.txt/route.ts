import { AGENTS_URL, MCP_URL } from "@/lib/agents";
import { CONTACT_EMAIL, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";
import { getInfo, getProjects } from "@/sanity/fetch";

/**
 * `/llms.txt`: the site as plain Markdown for language models (llmstxt.org).
 * Generated from the same Sanity content as the page, so it never goes stale,
 * and refreshed every minute like the page. Every URL must be a Markdown link
 * (`[text](url)`): Lighthouse's llms.txt audit counts only those.
 */
export const revalidate = 60;

async function body(): Promise<string> {
    const [projects, info] = await Promise.all([getProjects(), getInfo()]);

    const services = info.services.map(
        (s) => `- **${s.title}** — ${s.description}`
    ).join("\n");

    const work = projects
        .map((p) => {
            const name = p.link?.url ? `[${p.title}](${p.link.url})` : `**${p.title}**`;
            const roles = p.tags.role.join(", ");
            const stack = p.tags.stack.join(", ");
            const desc =
                p.description.trim().length > 20 ? `\n  ${p.description}` : "";
            return `- ${name} (${p.year})${desc}\n  Deliverables: ${roles}${stack ? ` · Stack: ${stack}` : ""}`;
        })
        .join("\n\n");

    return `# ${SITE_NAME}

> ${SITE_DESCRIPTION}

Atelier Jonas Baun is the independent practice of Jonas Baun, a design engineer
based in Copenhagen, Denmark. The practice builds bespoke frontend and
full-stack web solutions, with an emphasis on interaction, motion and the
details that decide how a product feels to use.

Jonas holds a master's degree from The Royal Danish Academy's School of Design
and worked in design at e-Types, Playtype and Grilli Type before moving to
development as a primary focus in 2024.

## Services

${services}

## Selected work

${work}

## Stack

${info.stack}

## For agents

- [agents.md](${AGENTS_URL}): the CV and every project as one Markdown page
- [MCP server](${MCP_URL}): the same, as read-only tools (Streamable HTTP, no auth)

## Contact

- Email: [${CONTACT_EMAIL}](mailto:${CONTACT_EMAIL})
- Website: [${SITE_URL}](${SITE_URL})
- Studio: ${info.office.join(", ")}
- Availability: currently taking on new projects
${info.links
    .filter((link) => !link.url.startsWith("mailto:"))
    .map((link) => `- [${link.label}](${link.url})`)
    .join("\n")}
`;
}

export async function GET() {
    return new Response(await body(), {
        headers: {
            "content-type": "text/plain; charset=utf-8",
            "cache-control": "public, max-age=0, must-revalidate",
        },
    });
}
