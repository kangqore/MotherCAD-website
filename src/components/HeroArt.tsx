// Original abstract hero art: layered rounded squares, each turned so one rounded
// corner points left. The corners step across the screen from deep plum to magenta.
// Pure SVG — crisp at any size and no image download.

const ROT = 32; // degrees
const cos = Math.cos((ROT * Math.PI) / 180);
const sin = Math.sin((ROT * Math.PI) / 180);

// v = where the left-pointing corner should sit, h = half the square's size
const slabs = [
  { id: "plum", v: [330, 540], h: 680, r: 230, c1: "#1d1631", c2: "#3a2d63", spark: 0.4 },
  { id: "indigo", v: [560, 410], h: 620, r: 210, c1: "#1f0f95", c2: "#3a1de0", spark: 0.5 },
  { id: "violet", v: [930, 250], h: 600, r: 200, c1: "#3416d8", c2: "#5a36ff", spark: 0.5 },
].map((s) => ({ ...s, cx: s.v[0] + s.h * (cos + sin), cy: s.v[1] - s.h * (cos - sin) }));

// Magenta/pink slabs placed by their bottom corner (b) so they peek out on the right edge
const lower = [
  { id: "magenta", b: [1400, 1130], h: 300, r: 120, c1: "#5222d6", c2: "#b03ee6", spark: 0.45 },
  { id: "pink", b: [1440, 1105], h: 210, r: 90, c1: "#9a34e6", c2: "#dd5cf0", spark: 0.45 },
].map((s) => ({ ...s, v: s.b, cx: s.b[0] - s.h * (cos - sin), cy: s.b[1] - s.h * (cos + sin) }));
const all = [...slabs, ...lower];

export default function HeroArt({ className = "" }: { className?: string }) {
  return (
    <div className={`pointer-events-none absolute inset-x-0 top-0 h-[1200px] overflow-hidden ${className}`} aria-hidden>
      <svg className="h-full w-full" viewBox="0 0 1512 1200" preserveAspectRatio="xMidYMin slice">
        <defs>
          {all.map((s) => (
            <linearGradient key={s.id} id={`g-${s.id}`} x1="0" y1="0.3" x2="1" y2="0.7">
              <stop offset="0" stopColor={s.c1} />
              <stop offset="1" stopColor={s.c2} />
            </linearGradient>
          ))}
          <linearGradient id="rim" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity=".28" />
            <stop offset=".5" stopColor="#fff" stopOpacity=".04" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <filter id="drop" x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="-28" dy="18" stdDeviation="34" floodColor="#000" floodOpacity=".6" />
          </filter>
          <filter id="sparkle">
            <feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="1" seed="11" />
            <feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  24 0 0 0 -17" />
          </filter>
        </defs>

        <rect width="1512" height="1200" fill="#000" />

        {all.map((s, i) => {
          const rect = { x: s.cx - s.h, y: s.cy - s.h, width: s.h * 2, height: s.h * 2, rx: s.r, transform: `rotate(${ROT} ${s.cx} ${s.cy})` };
          return (
            <g
              key={s.id}
              className="slab"
              style={{
                transformOrigin: `${s.cx}px ${s.cy}px`,
                animationDuration: `${16 + i * 3.5}s`,
                animationDelay: `${-i * 4}s`,
                animationDirection: i % 2 ? "alternate-reverse" : "alternate",
              }}
            >
              <clipPath id={`c-${s.id}`}><rect {...rect} /></clipPath>
              <rect {...rect} fill={`url(#g-${s.id})`} filter="url(#drop)" />
              <rect width="1512" height="1200" filter="url(#sparkle)" clipPath={`url(#c-${s.id})`} opacity={s.spark} />
              {/* bevelled rim: light along the leading edges */}
              <rect {...rect} fill="none" stroke="url(#rim)" strokeWidth="3" />
            </g>
          );
        })}
      </svg>
      <div className="absolute inset-x-0 bottom-0 h-72 bg-gradient-to-b from-transparent to-black" />
    </div>
  );
}
