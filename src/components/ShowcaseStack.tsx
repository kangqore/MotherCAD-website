"use client";
import { useEffect, useState } from "react";
import Image from "next/image";

// Fanned, tilted cards: the real MotherCAD Design Studio plus parts marked in the site's 3D scenes.
// Every few seconds the fan turns, bringing the next card to the front. Floating chips add life.
const CARDS = [
  { src: "/login/studio.jpg", label: "Design Studio", pos: "50% 50%", wide: true },
  { src: "/login/engine.jpg", label: "Engine block · DataMatrix", pos: "30% 70%" },
  { src: "/login/rotary.jpg", label: "Rotary · 360°", pos: "50% 60%" },
  { src: "/login/ring.jpg", label: "Signet ring · gold", pos: "15% 50%" },
  { src: "/login/leather.jpg", label: "Leather patch · CO₂", pos: "50% 75%" },
];

// slot 0 is the front card; the others fan out behind it
const SLOTS = [
  { x: 0, y: 0, r: 0, s: 1, z: 50, o: 1 },
  { x: 34, y: 6, r: 8, s: 0.82, z: 40, o: 0.95 },
  { x: -34, y: 6, r: -8, s: 0.82, z: 40, o: 0.95 },
  { x: 58, y: 12, r: 14, s: 0.68, z: 30, o: 0.7 },
  { x: -58, y: 12, r: -14, s: 0.68, z: 30, o: 0.7 },
];

export default function ShowcaseStack() {
  const [front, setFront] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setFront((f) => (f + 1) % CARDS.length), 3600);
    return () => clearInterval(id);
  }, [paused]);

  // card i sits in slot ((i - front) mod n), mapped so neighbours alternate right/left
  const slotOf = (i: number) => {
    const d = (i - front + CARDS.length) % CARDS.length;
    return [0, 1, 3, 4, 2][d];
  };

  return (
    <div className="relative mx-auto aspect-[5/4] w-full max-w-[560px]" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      {CARDS.map((c, i) => {
        const s = SLOTS[slotOf(i)];
        const isFront = slotOf(i) === 0;
        return (
          <button
            key={c.src}
            type="button"
            onClick={() => setFront(i)}
            aria-label={c.label}
            className="absolute left-1/2 top-1/2 h-[78%] w-[50%] overflow-hidden rounded-[22px] bg-black shadow-[0_30px_60px_-20px_rgba(0,0,0,.9)] ring-1 ring-white/15 transition-all duration-700 ease-[cubic-bezier(.2,.8,.2,1)]"
            style={{
              transform: `translate(-50%,-50%) translate(${s.x}%, ${s.y}%) rotate(${s.r}deg) scale(${s.s})`,
              zIndex: s.z,
              opacity: s.o,
              filter: isFront ? "none" : "brightness(.7) saturate(.85)",
            }}
          >
            <Image src={c.src} alt="" fill sizes="300px" className="object-cover" style={{ objectPosition: c.pos }} priority={i === 0} />
            {/* story-style progress bar on top, like a reel */}
            <span className="absolute inset-x-3 top-3 h-[3px] overflow-hidden rounded-full bg-white/25">
              <span className={`block h-full rounded-full bg-white ${isFront && !paused ? "animate-[reel_3.6s_linear]" : ""}`} style={{ width: isFront ? undefined : "0%" }} key={isFront ? front : -1} />
            </span>
            <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent px-4 pb-3 pt-10 text-left text-[13px] font-medium text-white">
              {c.label}
            </span>
          </button>
        );
      })}

      {/* floating chips */}
      <span className="chip-float absolute -left-2 top-[14%] z-[60] flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[13px] font-semibold text-[#0b1020] shadow-xl [animation-delay:-1s]">
        <span className="h-2 w-2 rounded-full bg-[#22c55e]" /> Fiber · MOPA · CO₂ · UV
      </span>
      <span className="chip-float absolute -right-3 top-[44%] z-[60] rounded-full bg-gradient-to-r from-[#2e67f0] via-[#489ff1] to-[#62d4f5] px-3 py-1.5 text-[13px] font-semibold text-white shadow-xl">
        QR · DataMatrix · Serial
      </span>
      <span className="chip-float absolute bottom-[6%] left-[6%] z-[60] flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-[#62d4f5] to-[#2e67f0] text-2xl shadow-[0_10px_30px_-6px_rgba(46,103,240,.9)] [animation-delay:-2.2s]" aria-hidden>
        ⚡
      </span>
    </div>
  );
}
