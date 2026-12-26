"use client";

import dynamic from "next/dynamic";

const ResQvantaGlobePoc = dynamic(
  () => import("@/components/globe-poc/ResQvantaGlobePoc"),
  {
    ssr: false,
    loading: () => (
      <div className="w-screen h-screen bg-[#04070d] text-slate-400 grid place-items-center text-sm font-mono">
        Loading MapLibre 3D Globe…
      </div>
    ),
  }
);

export default function GlobePocPage() {
  return <ResQvantaGlobePoc />;
}
