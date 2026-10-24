
import SliderClient from "@/components/SliderClient";
import ProjectIndex from "@/components/ProjectIndex";
import { getProjects } from "@/sanity/lib/fetch";

export default async function Home() {
  const projects = await getProjects();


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
