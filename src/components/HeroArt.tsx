// Original abstract hero art: layered rounded squares, each turned so one rounded
// corner points left — the tilted plates of the MotherCAD logo, in the logo's colours. Left to right:
// a big blue slab (violet → blue, fading out before the bottom right), a purple → marine blue →
// dark brinjal slab, and the warm plate (magenta → pink → orange) behind the cards, with a
// magenta → violet slab and a magenta → scarlet → orange accent at the bottom right.
// Pure SVG — crisp at any size and no image download.

const ROT = 32; // degrees
const cos = Math.cos((ROT * Math.PI) / 180);
const sin = Math.sin((ROT * Math.PI) / 180);

// Logo palette (sampled from public/brand/mothercad-logo.png)
// gold #fdce01 · orange #fd9101 · pink #fa037a · magenta #e70fd4 · violet #7838fb · blue #0083fc · cyan #00dcfd

// v = where the left-pointing corner should sit, h = half the square's size; stops run along the gradient.
// fade = [start, end] along the same gradient line: the slab fades out to nothing between them,
// so the big blue slab never shows at the bottom right.
const slabs = [
  { id: "cool", v: [330, 540], h: 680, r: 230, stops: ["#7838fb", "#0083fc", "#0a3d91"], spark: 0.4, fade: [0.5, 0.72] },
  { id: "purple", v: [560, 410], h: 620, r: 210, stops: ["#7838fb", "#0a3d91", "#3d0b3f"], spark: 0.5 },
  { id: "warm", v: [930, 250], h: 600, r: 200, stops: ["#e70fd4", "#fa037a", "#fd9101"], spark: 0.5 },
].map((s) => ({ ...s, cx: s.v[0] + s.h * (cos + sin), cy: s.v[1] - s.h * (cos - sin) }));

// Accent slabs placed by their bottom corner (b) so they peek out on the right edge
const lower = [
  { id: "edge", b: [1400, 1130], h: 300, r: 120, stops: ["#e70fd4", "#7838fb"], spark: 0.45 },
  { id: "accent", b: [1480, 960], h: 150, r: 64, stops: ["#e70fd4", "#ff2400", "#fd9101"], spark: 0.45 },
].map((s) => ({ ...s, v: s.b, cx: s.b[0] - s.h * (cos - sin), cy: s.b[1] - s.h * (cos + sin) }));
type Slab = { id: string; h: number; r: number; cx: number; cy: number; stops: string[]; spark: number; fade?: number[] };
const all: Slab[] = [...slabs, ...lower];

export default function HeroArt({ className = "" }: { className?: string }) {
  return (
    <div className={`pointer-events-none absolute inset-x-0 top-0 h-[1200px] overflow-hidden ${className}`} aria-hidden>
      <svg className="h-full w-full" viewBox="0 0 1512 1200" preserveAspectRatio="xMidYMin slice">
        <defs>
          {all.map((s) => (
            <linearGradient key={s.id} id={`g-${s.id}`} x1="0" y1="0.3" x2="1" y2="0.7">
              {s.stops.map((c, k) => <stop key={k} offset={k / (s.stops.length - 1)} stopColor={c} />)}
            </linearGradient>
          ))}
          {all.map((s) => s.fade && (
            <linearGradient key={`f-${s.id}`} id={`f-${s.id}`} x1="0" y1="0.3" x2="1" y2="0.7">
              <stop offset="0" stopColor="#fff" />
              <stop offset={s.fade[0]} stopColor="#fff" />
              <stop offset={s.fade[1]} stopColor="#000" />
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
              {s.fade && (
                <mask id={`m-${s.id}`} maskUnits="userSpaceOnUse" x="-1000" y="-1000" width="3512" height="3200">
                  <rect {...rect} fill={`url(#f-${s.id})`} />
                </mask>
              )}
              <g mask={s.fade ? `url(#m-${s.id})` : undefined}>
                <rect {...rect} fill={`url(#g-${s.id})`} filter="url(#drop)" />
                <rect width="1512" height="1200" filter="url(#sparkle)" clipPath={`url(#c-${s.id})`} opacity={s.spark} />
                {/* bevelled rim: light along the leading edges */}
                <rect {...rect} fill="none" stroke="url(#rim)" strokeWidth="3" />
              </g>
            </g>
          );
        })}
      </svg>
      <div className="absolute inset-x-0 bottom-0 h-72 bg-gradient-to-b from-transparent to-black" />
    </div>
  );
}
