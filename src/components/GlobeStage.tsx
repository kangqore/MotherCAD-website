"use client";
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";

// three.js only loads in the browser, and only on pages that show the globe.
const Globe = dynamic(() => import("./three/Globe"), { ssr: false });

export default function GlobeStage({ className = "", shape }: { className?: string; shape?: 0 | 1 | 2 }) {
  const [still, setStill] = useState(false);
  useEffect(() => setStill(window.matchMedia("(prefers-reduced-motion: reduce)").matches), []);
  return <div className={className}><Globe shape={shape ?? (still ? 0 : undefined)} /></div>;
}
