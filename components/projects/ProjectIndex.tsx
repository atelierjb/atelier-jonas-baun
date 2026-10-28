import type { Project } from "@/sanity/fetch";

/**
 * Every case as plain text, hidden visually (`sr-only`). It is the keyboard and
 * screen-reader route to the work (the marquee is drag and wheel only), and
 * the plain-text version crawlers read.
 *
 * `sr-only`, not `hidden`: search engines discount `display: none` text. Each
 * text block is clipped on its own (not the whole section), so a focused link
 * can un-clip and appear on screen while everything else stays hidden.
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
                            <div className="sr-only">
                                <h3>{project.title}</h3>

                                <p>Year: {project.year}</p>

                                {/* Skip placeholder descriptions like "...". */}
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
                                    // Real links to client work: no `nofollow`.
                                    rel="noopener"
                                    // Shown at the top-left only while focused.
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
