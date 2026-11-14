"use client";
import dynamic from "next/dynamic";

// WebGL only runs in the browser — skip it during server rendering.
const HeroMachine = dynamic(() => import("./HeroMachine"), { ssr: false });

export default function HeroMachineLazy() {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 hidden h-[780px] md:block" aria-hidden>
      <div className="absolute inset-y-0 left-[30%] right-[14%]">
        <HeroMachine />
      </div>
      <div className="container-k relative">
        <div className="absolute right-[470px] top-[608px] hidden items-center gap-2 text-[11px] font-medium uppercase tracking-[0.3em] text-white/70 xl:flex">
          <span className="relative flex h-2 w-2">
            <span className="absolute inset-0 animate-ping rounded-full bg-[#ff2bd6] opacity-70" />
            <span className="relative h-2 w-2 rounded-full bg-[#ff2bd6]" />
          </span>
          Live · Watch Cadcom mark
        </div>
      </div>
    </div>
  );
}
