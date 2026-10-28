import type { Project } from "@/components/SliderItem/types";

/**
 * The portfolio as text — a server-rendered list of every project.
 *
 * **Why this exists.** It was written when the marquee was client-only, and
 * the server HTML held no project content at all — to crawlers that do not run
 * JavaScript (GPTBot, ClaudeBot, PerplexityBot), the site was a bio with no work
 * behind it. The marquee is server-rendered now, so its cards are in the HTML
 * too, but as closed visuals with their text tucked away; this is still the
 * plain, ordered statement of the work.
 *
 * **It is also the only keyboard path to the work.** The marquee is drag- and
 * wheel-driven and carries exactly one `aria-label` between all of it; there is
 * no roving tabindex and no key handling. Before this list, a keyboard or
 * screen reader user could not reach a single project. So this is not a
 * crawler-only shim wearing an accessibility excuse — it is the accessible
 * version of the marquee, which crawlers happen to read too. That is also what
 * keeps it the right side of the cloaking line: same content, same order, same
 * links, available to any user agent that asks.
 *
 * **`sr-only`, never `hidden`.** `display: none` is the historic keyword
 * stuffing vector and search engines discount text inside it; the clip-rect
 * that `sr-only` applies is the recognised accessibility idiom and is read
 * normally. The trade is that clipped content stays focusable, so a focused
 * link has to be able to come back on screen — otherwise focus vanishes into an
 * invisible region, which is its own WCAG failure.
 *
 * **Which is why the clip is on the leaves, not the wrapper.** `sr-only` hides
 * via `clip-path`, and `clip-path` clips the entire subtree *and* makes the
 * element a containing block for positioned descendants — so a `focus:` escape
 * on a link cannot climb out of an `sr-only` ancestor. Neither `absolute` nor
 * `fixed` helps; the ancestor has to stop clipping. So each text block carries
 * its own `sr-only`, the section un-clips on `focus-within`, and only the link
 * that actually has focus paints. Everything else in there is still hidden by a
 * clip of its own, and the section collapses to nothing because every child is
 * out of flow.
 *
 * The page fetches the cases once and hands the same array to both this and
 * the marquee, so the two cannot describe different portfolios.
 */
export default function ProjectIndex({ projects }: { projects: Project[] }) {
    return (
        <section
            aria-labelledby="project-index-heading"
            className="sr-only focus-within:not-sr-only"
        >
            <h2 id="project-index-heading" className="sr-only">Selected work</h2>

            <ul>
                {projects.map((project) => (
                    <li key={project.id}>
                        <article>
                            {/* The prose half. Clipped on its own so that
                                un-clipping the section reveals only the link. */}
                            <div className="sr-only">
                                <h3>{project.title}</h3>

                                <p>Year: {project.year}</p>

                                {/* One entry is still placeholder copy ("..."), and
                                    a three-character description is worse than none
                                    — it reads as content to a parser. Guard on real
                                    length rather than mere presence. */}
                                {project.description.trim().length > 20 && (
                                    <p>{project.description}</p>
                                )}

                                {project.tags.role.length > 0 && (
                                    <p>Deliverables: {project.tags.role.join(", ")}</p>
                                )}

                                {project.tags.stack.length > 0 && (
                                    <p>Stack: {project.tags.stack.join(", ")}</p>
                                )}

                                {project.collaborator?.name && (
                                    <p>
                                        {project.collaborator.title ?? "In collaboration with"}
                                        : {project.collaborator.name}
                                    </p>
                                )}
                            </div>

                            {project.link?.url && (
                                <a
                                    href={project.link.url}
                                    // Genuine editorial links to client work, so
                                    // no `nofollow`. `noopener` because they all
                                    // open cross-origin.
                                    rel="noopener"
                                    // Hidden per-link rather than by the section,
                                    // so the section can un-clip without exposing
                                    // the ten links that are *not* focused.
                                    // `fixed` with a real offset, not a bare
                                    // `absolute`: the static position here is the
                                    // bottom of a zero-height section, which is
                                    // not reliably on screen.
                                    className="sr-only focus:not-sr-only focus:fixed focus:top-5 focus:left-5 focus:z-50 focus:p-2 focus:bg-surface focus:text-foreground"
                                >
                                    {project.title} — {project.link.text ?? project.link.url}
                                </a>
                            )}
                        </article>
                    </li>
                ))}
            </ul>
        </section>
    );
}
