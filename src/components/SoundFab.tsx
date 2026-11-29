"use client";
import { useEffect, useState } from "react";
import { sound } from "@/lib/sound";

// Round speaker button fixed in the bottom-left corner: turns all site sound on/off.
export default function SoundFab() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const off = sound.subscribe(setOn);
    return () => {
      off();
    };
  }, []);
  return (
    <button
      data-sound-toggle
      onClick={() => sound.toggle()}
      aria-pressed={on}
      aria-label={on ? "Turn sound off" : "Turn sound on"}
      title={on ? "Sound on" : "Sound off"}
      className="group fixed bottom-5 left-5 z-50 h-14 w-14 rounded-full outline-none transition-transform focus-visible:ring-2 focus-visible:ring-white/60 duration-100 active:translate-y-[2px]"
      style={{
        boxShadow: on
          ? "0 6px 14px rgba(0,0,0,.75), 0 2px 3px rgba(0,0,0,.8), 0 0 22px -2px rgba(72,159,241,.75)"
          : "0 6px 14px rgba(0,0,0,.75), 0 2px 3px rgba(0,0,0,.8)",
      }}
    >
      {/* domed cap: lit from the top-left, darker toward the bottom-right */}
      <span
        className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-full transition group-active:brightness-90"
        style={{
          background: on
            ? "radial-gradient(circle at 32% 28%, #5fa8ff 0%, #2e67f0 42%, #163a8f 78%, #0d2459 100%)"
            : "radial-gradient(circle at 32% 28%, #4a4f5a 0%, #2a2d34 45%, #16181d 80%, #0c0d10 100%)", // off: black
          boxShadow: "inset 0 2px 2px rgba(255,255,255,.35), inset 0 -3px 5px rgba(0,0,0,.55)",
        }}
      >
        {/* glossy highlight */}
        <span className="pointer-events-none absolute left-[18%] top-[8%] h-[38%] w-[64%] rounded-full bg-gradient-to-b from-white/45 to-white/0" />
        <span className={`relative ${on ? "text-white drop-shadow-[0_0_6px_rgba(98,212,245,.9)]" : "text-white/85"}`} style={{ filter: "drop-shadow(0 1px 0 rgba(0,0,0,.6))" }}>
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" stroke="none" />
        {on ? (
          <>
            <path d="M15.5 9a4 4 0 0 1 0 6" />
            <path d="M18 6.5a7.5 7.5 0 0 1 0 11" />
          </>
        ) : (
          <path d="M16 9.5l5 5M21 9.5l-5 5" />
        )}
      </svg>
        </span>
      </span>
    </button>
  );
}
