// Original CSS-only abstract art: stacked rounded slabs in violet/pink, with grain.
export default function HeroArt({ className = "" }: { className?: string }) {
  const slabs = [
    { c: "from-[#2a1a6e] to-[#1a0f45]", r: "rotate-[38deg]", pos: "left-[28%] top-[-30%]", s: "h-[140%] w-[70%]" },
    { c: "from-[#3d17d6] to-[#2a0fa0]", r: "rotate-[32deg]", pos: "left-[48%] top-[-20%]", s: "h-[130%] w-[60%]" },
    { c: "from-[#5b2bff] to-[#3d17d6]", r: "rotate-[26deg]", pos: "left-[62%] top-[-10%]", s: "h-[120%] w-[55%]" },
    { c: "from-[#9b3dff] to-[#5b2bff]", r: "rotate-[20deg]", pos: "left-[76%] top-[25%]", s: "h-[90%] w-[45%]" },
    { c: "from-[#e24bff] to-[#a32bff]", r: "rotate-[16deg]", pos: "left-[82%] top-[70%]", s: "h-[60%] w-[30%]" },
  ];
  return (
    <div className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`} aria-hidden>
      {slabs.map((s, i) => (
        <div key={i} className={`absolute ${s.pos} ${s.s} ${s.r} rounded-[18%] bg-gradient-to-br ${s.c} shadow-[-30px_0_80px_rgba(0,0,0,.45)]`}>
          <div className="grain absolute inset-0 rounded-[18%]" />
        </div>
      ))}
      <div className="absolute inset-0 bg-gradient-to-r from-black via-black/60 to-transparent" />
    </div>
  );
}
