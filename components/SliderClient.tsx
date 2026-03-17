"use client";

import dynamic from "next/dynamic";

const Slider = dynamic(() => import("@/components/Slider"), {
  ssr: false,
  loading: () => <div className="w-full pb-5 h-[min(90vw,500px)] md:h-[min(50vw,500px)]" />,
});

export default function SliderClient() {
  return <Slider />;
}
