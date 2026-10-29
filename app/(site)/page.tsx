import ProjectMarquee from "@/components/projects/ProjectMarquee";
import ProjectIndex from "@/components/projects/ProjectIndex";
import { posterSizes, videoPoster, videoPosterSrcSet } from "@/lib/bunny";
import { getProjects } from "@/sanity/fetch";

/** Cards visible on the first screen (1 on a phone, 2–3 on a desktop). */
const FIRST_SCREEN = 3;

export default async function Home() {
  const projects = await getProjects();

  return (
    <main id="main-content" className="flex flex-col min-h-dvh sm:min-h-screen items-center justify-end">
      {/* Fetch the first screen's covers at high priority (they're the page's
          largest paint). The 2nd and 3rd only from `md`: on a phone they'd
          compete with the first. Must use the same src/srcset/sizes as the
          card's <img>, or each cover downloads twice. React hoists these into
          <head>. */}
      {projects.slice(0, FIRST_SCREEN).map((project, i) =>
        project.video ? (
          <link
            key={project.id}
            rel="preload"
            as="image"
            fetchPriority="high"
            // With a srcset, React emits its own copy of this link unless
            // `href` is left out (browsers that read srcset ignore it anyway).
            href={videoPosterSrcSet(project.video) ? undefined : videoPoster(project.video)}
            imageSrcSet={videoPosterSrcSet(project.video) ?? undefined}
            imageSizes={posterSizes(project.type)}
            media={i === 0 ? undefined : "(min-width: 48rem)"}
          />
        ) : null
      )}
      {/* The cases as hidden text, for keyboards, screen readers and crawlers. */}
      <ProjectIndex projects={projects} />
      {/* Server-rendered, so the cards and covers are in the HTML. Passed once
          as a prop, which keeps each project object stable for the cards' memo. */}
      <ProjectMarquee projects={projects} />
    </main>
  );
}
