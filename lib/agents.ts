import type { PortableTextBlock } from "next-sanity";
import { CONTACT_EMAIL, SITE_DESCRIPTION, SITE_URL } from "@/lib/site";
import type { Cv, Info, Project } from "@/sanity/fetch";

/**
 * Jonas and the work as Markdown, for agents. `/agents.md` is all of it on one
 * page; the MCP server (`app/mcp/route.ts`) hands out the same sections one
 * tool at a time. Both read Sanity, so neither goes stale.
 *
 * Facts only, in the third person. Nothing in here tells an agent what to
 * conclude: it is a CV and a portfolio, not a prompt.
 */

export const MCP_URL = `${SITE_URL}/mcp`;
export const AGENTS_URL = `${SITE_URL}/agents.md`;

/** The info panel's prose (paragraphs and links only) as Markdown. */
function prose(blocks: PortableTextBlock[]): string {
    return blocks
        .map((block) => {
            const links = new Map(
                (block.markDefs ?? []).map((def) => [def._key, (def as { href?: string }).href])
            );
            return (block.children as { text?: string; marks?: string[] }[])
                .map(({ text = "", marks = [] }) => {
                    const href = marks.map((mark) => links.get(mark)).find(Boolean);
                    return href ? `[${text}](${href})` : text;
                })
                .join("");
        })
        .join("\n\n");
}

export function profileMarkdown(info: Info, cv: Cv): string {
    const services = info.services
        .map((s) => `- **${s.title}**${s.description ? ` — ${s.description}` : ""}`)
        .join("\n");
    const links = info.links
        .filter((link) => !link.url.startsWith("mailto:"))
        .map((link) => `- [${link.label}](${link.url})`)
        .join("\n");

    return `## Profile

**Jonas Baun Andersen**${cv.headline ? `, ${cv.headline}` : ""}, based in Copenhagen, Denmark.
${SITE_DESCRIPTION}

In his own words, from the website:

${prose(info.intro).replace(/^/gm, "> ")}

## Services

${services}

## Contact

${prose(info.contact)}

- Email: [${CONTACT_EMAIL}](mailto:${CONTACT_EMAIL})
- Website: [${SITE_URL}](${SITE_URL})
${links}
- Studio: ${info.office.join(", ")}`;
}

export function cvMarkdown(cv: Cv): string {
    const roles = cv.roles
        .map((role) => {
            const where = [role.period, role.location].filter(Boolean).join(" · ");
            const highlights = role.highlights.map((h) => `- ${h}`).join("\n");
            return `### ${role.company} — ${role.title}\n${where}\n\n${highlights}`;
        })
        .join("\n\n");
    const education = cv.education
        .map((e) => `- **${e.degree}**, ${e.school}${e.period ? ` (${e.period})` : ""}`)
        .join("\n");
    const skills = cv.skills.map((group) => `- **${group.name}:** ${group.items.join(", ")}`).join("\n");

    return `## Experience

${roles}

## Education

${education}

## Skills

${skills}

## Languages

${cv.languages.join(", ")}`;
}

/** One line per project, for lists. */
export function projectLine(p: Project): string {
    const name = p.link?.url ? `[${p.title}](${p.link.url})` : `**${p.title}**`;
    const facts = [
        p.tags.role.length ? `Deliverables: ${p.tags.role.join(", ")}` : "",
        p.tags.stack.length ? `Stack: ${p.tags.stack.join(", ")}` : "",
    ].filter(Boolean);
    return `- ${name} (${p.year})${facts.length ? ` — ${facts.join(" · ")}` : ""}`;
}

/** Everything known about one project. */
export function projectMarkdown(p: Project): string {
    const facts = [
        `- Year: ${p.year}`,
        p.tags.role.length ? `- Deliverables: ${p.tags.role.join(", ")}` : "",
        p.tags.stack.length ? `- Stack: ${p.tags.stack.join(", ")}` : "",
        p.collaborator?.name
            ? `- In collaboration with: ${p.collaborator.url ? `[${p.collaborator.name}](${p.collaborator.url})` : p.collaborator.name}`
            : "",
        p.link?.url ? `- Live site: [${p.link.text || p.link.url}](${p.link.url})` : "",
        ...p.features.map((f) => `- ${f.name}: ${f.url}`),
    ].filter(Boolean);
    return `### ${p.title}\n\n${p.description.trim() ? `${p.description.trim()}\n\n` : ""}${facts.join("\n")}`;
}

/** The whole of `/agents.md`. */
export function agentsMarkdown(info: Info, cv: Cv, projects: Project[]): string {
    return `# Jonas Baun — for agents

> A plain, factual description of Jonas Baun and his work, for AI agents and
> the people they work for. It is generated from the same content as
> [${SITE_URL}](${SITE_URL}), so it is always current.

## MCP server

The same information is available as a read-only MCP server (Streamable HTTP,
no authentication): \`${MCP_URL}\`

- \`get_profile\` — who he is, services and contact
- \`get_cv\` — experience, education, skills and languages
- \`list_projects\` — selected work, optionally filtered by technology or deliverable
- \`get_project\` — everything about one project

With Claude Code: \`claude mcp add --transport http jonasbaun ${MCP_URL}\`

${profileMarkdown(info, cv)}

${cvMarkdown(cv)}

## Selected work

${projects.map(projectMarkdown).join("\n\n")}
`;
}
