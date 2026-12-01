import type { PortableTextBlock } from "next-sanity";
import { CONTACT_EMAIL, PLAUSIBLE_INIT, PLAUSIBLE_SRC, SITE_DESCRIPTION, SITE_URL } from "@/lib/site";
import type { AgentProject, Cv, Info, OtherWork, Project } from "@/sanity/fetch";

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
export const MCP_CONNECT = `claude mcp add --transport http jonasbaun ${MCP_URL}`;

/** The MCP server's tools, as described to people (agents.md, the /mcp page). */
export const MCP_TOOLS = [
    { name: "get_profile", summary: "who he is, how he works and collaborates, services and contact" },
    { name: "get_cv", summary: "experience, his own products and tools, education, skills and languages" },
    { name: "list_projects", summary: "the cases on the website plus other work, filterable by technology, deliverable or a search" },
    { name: "get_project", summary: "everything about one project, including specific details of what was built and how" },
];

/**
 * Questions to try once connected (the /mcp page). Each one is answerable from
 * the tools above, so a recruiter's first question doesn't hit a dead end.
 */
export const MCP_EXAMPLES = [
    "Which of Jonas’s projects use GSAP, and what did he build with it?",
    "How does the navigation on the Biennale site work?",
    "What has he built with the Claude API?",
    "Here’s our job posting. Where does Jonas match it, and where doesn’t he?",
];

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
    const approach = cv.approach.map((s) => `### ${s.title}\n\n${s.body.trim()}`).join("\n\n");

    return `## Profile

**Jonas Baun Andersen**${cv.headline ? `, ${cv.headline}` : ""}, based in Copenhagen, Denmark.
${SITE_DESCRIPTION}

In his own words, from the website:

${[prose(info.intro), prose(info.experience)].filter(Boolean).join("\n\n").replace(/^/gm, "> ")}
${info.stack ? `\nStack, as listed on the website: ${info.stack}\n` : ""}${approach ? `\n## How he works\n\n${approach}\n` : ""}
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
    const otherWork = cv.otherWork.map(otherWorkMarkdown).join("\n\n");

    return `## Experience

${roles}
${otherWork ? `\n## Other work\n\nWork that isn't a case on the website: his own products and tools, and further client work.\n\n${otherWork}\n` : ""}
## Education

${education}

## Skills

${skills}

## Languages

${cv.languages.join(", ")}`;
}

/** "Client work for X · 2025 · SvelteKit, Sanity" */
function otherWorkMeta(w: OtherWork): string {
    const kind = w.kind === "Client work" && w.client ? `Client work for ${w.client}` : w.kind;
    return [kind, w.year, w.stack.join(", ")].filter(Boolean).join(" · ");
}

/** One piece of other work, in full. */
export function otherWorkMarkdown(w: OtherWork): string {
    const name = w.url ? `[${w.title}](${w.url})` : w.title;
    const details = w.details.length ? `\n\nDetails:\n\n${w.details.map((d) => `- ${d}`).join("\n")}` : "";
    return `### ${name}\n${otherWorkMeta(w)}\n\n${w.description.trim()}${details}`;
}

/** One line per piece of other work, for lists. */
export function otherWorkLine(w: OtherWork): string {
    const name = w.url ? `[${w.title}](${w.url})` : `**${w.title}**`;
    return `- ${name} — ${otherWorkMeta(w)} (other work, not on the website)`;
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

/** Everything known about one project, including the facts written only for agents. */
export function projectMarkdown(p: AgentProject): string {
    const facts = [
        `- Year: ${p.year}`,
        p.tags.role.length ? `- Deliverables: ${p.tags.role.join(", ")}` : "",
        p.tags.stack.length ? `- Stack: ${p.tags.stack.join(", ")}` : "",
        p.collaborator?.name
            ? `- In collaboration with: ${p.collaborator.url ? `[${p.collaborator.name}](${p.collaborator.url})` : p.collaborator.name}`
            : "",
        p.link?.url ? `- Live site: [${p.link.text || p.link.url}](${p.link.url})` : "",
        ...p.features.map((f) => `- Featured in: [${f.name}](${f.url})`),
    ].filter(Boolean);
    const details = p.details.length ? `\n\nDetails:\n\n${p.details.map((d) => `- ${d}`).join("\n")}` : "";
    return `### ${p.title}\n\n${p.description.trim() ? `${p.description.trim()}\n\n` : ""}${facts.join("\n")}${details}`;
}

/**
 * What a person sees opening `/mcp` in a browser (the URL is in the PDF
 * letter): what the address is and how to connect, instead of a bare 405.
 * Self-contained, in the site's colour tokens (globals.css) and typeface
 * (FT Kunst Grotesk from public/fonts), with the system mono for code.
 */
export function mcpPageHtml(): string {
    const tools = MCP_TOOLS.map((t) => `<li><code>${t.name}</code> — ${t.summary}</li>`).join("");
    const examples = MCP_EXAMPLES.map((q) => `<li>“${q}”</li>`).join("");
    const config = JSON.stringify({ mcpServers: { jonasbaun: { url: MCP_URL } } }, null, 2);
    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>MCP server — Atelier Jonas Baun</title>
<meta name="robots" content="noindex">
<script async src="${PLAUSIBLE_SRC}"></script>
<script>${PLAUSIBLE_INIT}</script>
<style>
  :root { --page: #fff; --surface: #f5f5f5; --fg: #171717; --muted: #737373; color-scheme: light dark; }
  @media (prefers-color-scheme: dark) { :root { --page: #0a0a0a; --surface: #171717; --fg: #e5e5e5; --muted: #a3a3a3; } }
  @font-face { font-family: "FT Kunst Grotesk"; src: url("/fonts/FTKunstGrotesk-Bold.woff2") format("woff2"); font-weight: 700; font-display: swap; }
  body { margin: 0; background: var(--page); color: var(--fg); font: 700 14px/1.3 "FT Kunst Grotesk", system-ui, sans-serif; letter-spacing: -0.01em; -webkit-font-smoothing: antialiased; }
  main { max-width: 34rem; padding: 3rem 1.25rem; margin: 0 auto; }
  h1 { font-size: 1.125rem; line-height: 1.2; font-weight: inherit; margin: 0 0 1rem; }
  h2 { font-size: 9px; letter-spacing: 0.1em; text-transform: uppercase; font-weight: inherit; color: var(--muted); margin: 2rem 0 0.5rem; }
  p, ul { margin: 0 0 0.75rem; } ul { padding-left: 1.1rem; }
  a { color: inherit; } a:hover { color: var(--muted); }
  code, pre { font: 400 12px/1.4 ui-monospace, monospace; letter-spacing: 0; }
  pre { background: var(--surface); border-radius: 8px; padding: 0.75rem; overflow-x: auto; margin: 0 0 0.75rem; }
  .label { color: var(--muted); margin-bottom: 0.5rem; }
  .examples { list-style: none; padding: 0; }
  .examples li { background: var(--surface); border-radius: 8px; padding: 0.6rem 0.75rem; margin-bottom: 0.375rem; }
</style>
</head>
<body>
<main>
<p class="label">jonasbaun.com/mcp</p>
<h1>This address is for AI agents.</h1>
<p>It is a read-only <a href="https://modelcontextprotocol.io">MCP</a> server about Jonas Baun and his work: profile, CV and selected projects. Connect an agent to it, and it can look things up for you.</p>
<h2>Connect</h2>
<p>With Claude Code:</p>
<pre>${MCP_CONNECT}</pre>
<p>With other clients, as a remote (Streamable HTTP) server:</p>
<pre>${config}</pre>
<h2>Try asking</h2>
<p>Start a new session and ask in plain language. The agent picks the tools and answers from Jonas’s own data.</p>
<ul class="examples">${examples}</ul>
<h2>Tools</h2>
<ul>${tools}</ul>
<h2>Rather read it yourself?</h2>
<p>The same content as one page: <a href="${AGENTS_URL}">agents.md</a>. Or the website: <a href="${SITE_URL}">jonasbaun.com</a>.</p>
</main>
</body>
</html>`;
}

/** The whole of `/agents.md`. */
export function agentsMarkdown(info: Info, cv: Cv, projects: AgentProject[]): string {
    return `# Jonas Baun — for agents

> A plain, factual description of Jonas Baun and his work, for AI agents and
> the people they work for. It is generated from the same content as
> [${SITE_URL}](${SITE_URL}), so it is always current.

## MCP server

The same information is available as a read-only MCP server (Streamable HTTP,
no authentication): \`${MCP_URL}\`

${MCP_TOOLS.map((t) => `- \`${t.name}\` — ${t.summary}`).join("\n")}

With Claude Code: \`${MCP_CONNECT}\`

${profileMarkdown(info, cv)}

${cvMarkdown(cv)}

## Selected work

${projects.map(projectMarkdown).join("\n\n")}
`;
}
