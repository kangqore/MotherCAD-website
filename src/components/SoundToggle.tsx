"use client";
import { useEffect, useState } from "react";
import { sound } from "@/lib/sound";

// Animated equaliser bars + label, like a studio meter
export default function SoundToggle({ className = "" }: { className?: string }) {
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
      className={`group flex items-center gap-2 rounded-full border px-4 py-[7px] text-[13px] font-medium uppercase tracking-[0.2em] transition ${
        on ? "border-[#e08a5c] text-[#f0a57a] shadow-[0_0_18px_-4px_rgba(224,138,92,.7)]" : "border-white/25 text-white/75 hover:border-white/50"
      } ${className}`}
    >
      <span className="flex h-3.5 items-end gap-[2px]" aria-hidden>
        {[0.55, 1, 0.7, 0.85].map((h, i) => (
          <span
            key={i}
            className={`w-[3px] rounded-sm bg-current ${on ? "eq-bar" : ""}`}
            style={{ height: `${h * 100}%`, animationDelay: `${i * 0.12}s` }}
          />
        ))}
      </span>
      Sound
    </button>
  );
}
