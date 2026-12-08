"use client";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { hasWebGL } from "@/lib/webgl";
import { HERO_SPOT } from "./heroSpot";

// WebGL only runs in the browser — skip it during server rendering.
const HeroMachine = dynamic(() => import("./HeroMachine"), { ssr: false });

export default function HeroMachineLazy() {
  const [gl, setGl] = useState(false);
  useEffect(() => setGl(hasWebGL()), []);
  if (!gl) return null; // no WebGL: keep the static hero art
  // Shown from 1280 px up, where the hero layout is fixed: the machine sits in the free area between the
  // tagline and the cards (HeroMachine frames it there). The canvas spans the hero so the exploded view
  // has room as you scroll, instead of being cut off at a box edge.
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 hidden h-[780px] xl:block" aria-hidden>
      <div className="absolute inset-0">
        <HeroMachine />
      </div>
      <div className="container-k relative">
        <div
          className="absolute top-[660px] flex -translate-x-1/2 items-center gap-2 whitespace-nowrap text-[11px] font-medium uppercase tracking-[0.3em] text-white/70"
          style={{ left: `calc(50% + ${HERO_SPOT.dx}px)` }}
        >
          <span className="relative flex h-2 w-2">
            <span className="absolute inset-0 animate-ping rounded-full bg-[#62d4f5] opacity-70" />
            <span className="relative h-2 w-2 rounded-full bg-[#62d4f5]" />
          </span>
          Live · Watch MotherCAD mark
        </div>
      </div>
    </div>
  );
}
