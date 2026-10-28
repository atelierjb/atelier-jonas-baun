import { preload } from "react-dom";
import ProjectMarquee from "@/components/projects/ProjectMarquee";
import ProjectIndex from "@/components/projects/ProjectIndex";
import { POSTER_SIZES, videoPoster, videoPosterSrcSet } from "@/lib/bunny";
import { getProjects } from "@/sanity/fetch";

/** Cards visible on the first screen (1 on a phone, 2–3 on a desktop). */
const FIRST_SCREEN = 3;

export default async function Home() {
  const projects = await getProjects();

  // Fetch the first screen's covers at high priority (they're the page's
  // largest paint). Must use the same src/srcset/sizes as the card's <img>, or
  // each cover downloads twice.
  for (const project of projects.slice(0, FIRST_SCREEN)) {
    if (!project.video) continue;
    preload(videoPoster(project.video), {
      as: "image",
      fetchPriority: "high",
      imageSrcSet: videoPosterSrcSet(project.video) ?? undefined,
      imageSizes: POSTER_SIZES,
    });
  }

  return (
    <main id="main-content" className="flex flex-col min-h-dvh sm:min-h-screen items-center justify-end">
      {/* The cases as hidden text, for keyboards, screen readers and crawlers. */}
      <ProjectIndex projects={projects} />
      {/* Server-rendered, so the cards and covers are in the HTML. Passed once
          as a prop, which keeps each project object stable for the cards' memo. */}
      <ProjectMarquee projects={projects} />
    </main>
  );
}
