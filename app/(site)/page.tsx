
import { preload } from "react-dom";
import SliderClient from "@/components/SliderClient";
import ProjectIndex from "@/components/ProjectIndex";
import { POSTER_SIZES, videoPoster, videoPosterSrcSet } from "@/lib/bunny";
import { getProjects } from "@/sanity/lib/fetch";

/**
 * How many cards the first screen shows: one on a phone, two or three on a
 * desktop. The marquee starts at x = 0, so these are always the first cases.
 */
const FIRST_SCREEN = 3;

export default async function Home() {
  const projects = await getProjects();

  // The marquee is client-only, so without this no poster is requested until
  // its chunk has loaded and hydrated. A preload in the server <head> starts
  // the first screen's posters alongside the JS instead. Same src, srcset and
  // sizes as the card's <img>, so both pick the same file and the <img> reuses
  // the response; a mismatch fetches every first-screen cover twice.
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
      {/* The marquee is client-only (GSAP's Draggable needs `window`), so it
          contributes nothing to the server HTML. ProjectIndex is the same
          cases as server-rendered text — the crawlable copy, and the
          only route to the work for a keyboard or screen reader user. See the
          file for why it is sr-only rather than hidden. */}
      <ProjectIndex projects={projects} />
      <SliderClient projects={projects} />
    </main>
  );
}
