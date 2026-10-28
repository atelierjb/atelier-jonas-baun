
import { preload } from "react-dom";
import Slider from "@/components/Slider";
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

  // The cards' <img>s are in the HTML, but an image's priority is only raised
  // once layout shows it in the viewport, so the first screen's covers would
  // start at low priority behind the scripts. A high-priority preload in the
  // <head> starts them first. Same src, srcset and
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
      {/* The marquee is drag-and-wheel only, and closed cards show no text.
          ProjectIndex is the same cases as text — the crawlable copy, and the
          only route to the work for a keyboard or screen reader user. See the
          file for why it is sr-only rather than hidden. */}
      <ProjectIndex projects={projects} />
      {/* Server-rendered, so the cards and their covers are in the HTML:
          before, the marquee was a client-only chunk, requested only after
          the main bundle had run, and the first cover (the page's LCP) waited
          on that whole chain. GSAP touches `window` only in effects and
          handlers, so nothing here needs a browser to render.

          The cases arrive as a prop, once, which keeps every `project`'s
          identity stable for the life of the page — what SliderItem's memo
          relies on. */}
      <Slider projects={projects} />
    </main>
  );
}
