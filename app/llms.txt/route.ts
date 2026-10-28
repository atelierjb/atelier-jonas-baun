import { CONTACT_EMAIL, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";
import { getInfo, getProjects } from "@/sanity/lib/fetch";

/**
 * `/llms.txt` — the site in plain markdown, for a language model reading it.
 *
 * A route handler rather than a file in `public/`, for the same reason nothing
 * else here hardcodes content twice: a static llms.txt is a copy of the site
 * that silently stops being true the first time a project is added. This one is
 * generated from the same Sanity documents the page renders, so it cannot
 * describe a portfolio the site does not have. The bio is the exception: the
 * panel's intro is written in the first person to a visitor, and this restates
 * it in the third person for a reader that has to attribute it.
 *
 * The convention (llmstxt.org) is a proposal, not a standard, and no crawler is
 * obliged to fetch it. It costs one file and it is the only artefact here that
 * gets to state things in the order a reader needs them rather than the order
 * the layout wants — so it is worth having even at a low hit rate.
 *
 * Prerendered and served from the CDN like a static file, then regenerated on
 * the same one-minute cycle as the page, so a Studio edit reaches it too.
 */
export const revalidate = 60;

async function body(): Promise<string> {
    const [projects, info] = await Promise.all([getProjects(), getInfo()]);

    const services = info.services.map(
        (s) => `- **${s.title}** — ${s.description}`
    ).join("\n");

    // Every URL goes out as a Markdown link. The llmstxt.org lists are
    // `- [name](url)`, and Lighthouse's llms.txt audit counts only that form: a
    // bare URL in parentheses reads to it as a file with no links at all.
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
