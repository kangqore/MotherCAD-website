"use client";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { hasWebGL } from "@/lib/webgl";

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
    </div>
  );
}
