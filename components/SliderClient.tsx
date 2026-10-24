"use client";

import dynamic from "next/dynamic";
import type { Project } from "@/components/SliderItem/types";

const Slider = dynamic(() => import("@/components/Slider"), {
  ssr: false,
  loading: () => <div className="w-full pb-5 h-[min(90vw,500px)] md:h-[min(50vw,500px)]" />,
});

/**
 * The cases arrive from the server page as a prop, once. That keeps every
 * `project` object's identity stable for the life of the page, which is what
 * SliderItem's memo relies on.
 */
export default function SliderClient({ projects }: { projects: Project[] }) {
  return <Slider projects={projects} />;
}
