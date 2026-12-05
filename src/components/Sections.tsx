import { useTranslations } from "next-intl";
import { ArrowUpRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { LogoMark } from "./Logo";
import type { NewsMeta } from "@/lib/news";
import GlobeStage from "@/components/GlobeStage";

/* ---------- The MotherCAD Effect (black card + illustration) ---------- */
export function Effect() {
  const t = useTranslations("effect");
  return (
    <section className="container-k py-12">
      <div className="relative grid overflow-hidden rounded-xl bg-black md:grid-cols-2">
        <div className="relative z-10 flex flex-col justify-between gap-12 p-8 md:p-11">
          <div>
            <h2 className="text-[clamp(1.8rem,3vw,2.6rem)] font-semibold">{t("title")}</h2>
            <p className="mt-3 text-[clamp(1.2rem,2vw,2rem)] font-light">{t("subtitle")}</p>
          </div>
          <Link href="/#story" className="btn btn-white self-start">{t("cta")} <ArrowUpRight /></Link>
        </div>
        <div className="relative min-h-[280px] [clip-path:polygon(0_0,100%_0,100%_100%,25%_100%)]">
          {/* Original laser-themed illustration in the metal palette */}
          <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
            <defs>
              <linearGradient id="fx-bg" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#2a2a2e" />
                <stop offset=".35" stopColor="#141416" />
                <stop offset="1" stopColor="#0a0a0b" />
              </linearGradient>
              <linearGradient id="fx-steel" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#f2f3f5" />
                <stop offset=".5" stopColor="#d2d5da" />
                <stop offset="1" stopColor="#8a8e95" />
              </linearGradient>
              <radialGradient id="fx-hot" cx=".5" cy=".5" r=".6">
                <stop offset="0" stopColor="#f4f5f7" />
                <stop offset=".5" stopColor="#8f939a" />
                <stop offset="1" stopColor="#3e4045" />
              </radialGradient>
              <pattern id="fx-hazard" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width="16" height="16" fill="#0a0a0b" />
                <rect width="8" height="16" fill="#dedfe4" />
              </pattern>
              <filter id="fx-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6" /></filter>
            </defs>
            <rect width="400" height="300" fill="url(#fx-bg)" />
            {/* chrome block */}
            <rect x="210" y="40" width="70" height="70" rx="12" fill="#ffffff" opacity=".25" filter="url(#fx-glow)" transform="rotate(-12 245 75)" />
            <rect x="210" y="40" width="70" height="70" rx="12" fill="url(#fx-hot)" transform="rotate(-12 245 75)" />
            {/* polished highlight */}
            <circle cx="330" cy="70" r="22" fill="#ffffff" opacity=".35" filter="url(#fx-glow)" />
            <circle cx="330" cy="70" r="14" fill="#e4e7eb" />
            {/* steel bearing */}
            <circle cx="160" cy="230" r="28" fill="url(#fx-steel)" />
            <circle cx="160" cy="230" r="10" fill="#2a2c31" />
            {/* polished steel block */}
            <rect x="290" y="150" width="80" height="110" rx="16" fill="url(#fx-steel)" />
            {/* laser beam (MotherCAD blue) */}
            <path d="M250 0 L250 190" stroke="#b6d1ff" strokeWidth="9" opacity=".35" filter="url(#fx-glow)" />
            <path d="M250 0 L250 190" stroke="#ffffff" strokeWidth="3.5" strokeLinecap="round" />
            <circle cx="250" cy="200" r="22" fill="#7baaff" opacity=".6" filter="url(#fx-glow)" />
            <circle cx="250" cy="200" r="13" fill="#ffffff" />
            <circle cx="250" cy="200" r="28" fill="none" stroke="#ffffff" strokeOpacity=".55" strokeWidth="3" />
            {/* knurled steel bar */}
            <rect x="170" y="215" width="160" height="40" rx="10" fill="url(#fx-hazard)" />
            <rect x="170" y="215" width="160" height="40" rx="10" fill="none" stroke="#d2d5da" strokeWidth="3" />
          </svg>
        </div>
      </div>
    </section>
  );
}

/* ---------- Latest news (from MDX) ---------- */
const newsGradients = [
  "from-[#e6efff] to-[#a6c5ff] text-ink",
  "from-[#0f2d5a] to-[#2b90ff]",
  "from-[#111] to-[#1758d6]",
  "from-[#fff] to-[#e3edff] text-ink",
];

export function News({ items, locale }: { items: NewsMeta[]; locale: string }) {
  const t = useTranslations("news");
  const fmt = new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-US", { dateStyle: "long" });
  return (
    <section id="news" className="container-k py-20">
      <h2 className="mb-8 text-[clamp(2rem,4vw,3rem)] font-semibold">{t("title")}</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {items.slice(0, 4).map((n, i) => (
          <Link key={n.slug} href={`/news/${n.slug}`} className="group overflow-hidden rounded-lg bg-[#303033] transition hover:-translate-y-1">
            <div className={`relative flex h-52 flex-col justify-between bg-gradient-to-br p-5 ${newsGradients[i % 4]}`}>
              <span className="w-fit rounded-full bg-black/20 px-3 py-1 text-xs">{n.tag}</span>
              <LogoMark className="absolute bottom-4 right-4 h-16 w-16 opacity-90" />
              <p className="max-w-[70%] text-xl font-medium leading-tight">{n.title}</p>
            </div>
            <div className="p-5">
              <p className="text-sm text-white/70">{fmt.format(new Date(n.date))}</p>
              <h3 className="mt-3 line-clamp-2 text-lg font-semibold group-hover:text-brand-light">{n.title}</h3>
              <p className="mt-4 line-clamp-4 text-[15px] leading-relaxed text-white/75">{n.excerpt}</p>
            </div>
          </Link>
        ))}
      </div>
      <Link href="/news" className="btn btn-outline-light mt-8 !text-xl">{t("all")} <ArrowUpRight /></Link>
    </section>
  );
}

/* ---------- Business banner ---------- */
export function Business() {
  const t = useTranslations("business");
  const steps = ["#0f2d6b", "#123f9a", "#1758d6", "#2e67f0", "#3a83f0", "#489ff1", "#55b9f3", "#62d4f5"];
  return (
    <section className="bg-black pb-24">
      <div className="container-k">
        <div className="relative overflow-hidden rounded-xl border border-white/10 bg-[#111] p-8 md:p-11">
          {/* stepped art: every step runs off the right edge, so only its rounded top-left shows */}
          <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-[52%] md:block" aria-hidden>
            {steps.map((c, i) => (
              <div key={c} className="absolute bottom-0 right-[-40px] rounded-tl-[28px] shadow-[-18px_0_30px_rgba(0,0,0,.35)]" style={{ background: c, left: `${i * 10.5}%`, height: `${36 + i * 7.6}%` }}>
                <div className="grain absolute inset-0 rounded-tl-[28px]" />
              </div>
            ))}
          </div>
          <div className="relative flex items-center gap-5">
            <LogoMark className="h-14 w-14" />
            <span className="text-[clamp(1.6rem,3vw,2.6rem)] font-medium">{t("brand")}</span>
          </div>
          <h2 className="relative mt-20 max-w-2xl text-[clamp(2.2rem,5vw,4rem)] font-medium leading-[1.1]">{t("title")}</h2>
          <Link href="/pricing" className="btn btn-white relative mt-8 md:absolute md:bottom-11 md:right-11 md:mt-0">{t("cta")} <ArrowUpRight /></Link>
        </div>
      </div>
    </section>
  );
}

/* ---------- Pipeline diagram: one job, every controller ---------- */
export function Pipeline() {
  const t = useTranslations("pipeline");
  const targets = t.raw("targets") as string[];
  const tx = [56, 176, 296, 416, 536];
  const arrow = (x: number, y: number) => <path d={`M${x - 6} ${y - 9} L${x} ${y} L${x + 6} ${y - 9}`} fill="none" />;
  return (
    <section id="hardware" className="bg-black pb-24 pt-10 text-white">
      <div className="container-k grid items-center gap-14 lg:grid-cols-2">
        <div>
          <h2 className="whitespace-pre-line text-[clamp(2rem,3.5vw,2.8rem)] leading-tight">{t("title")}</h2>
          <p className="mt-8 max-w-xl text-lg leading-relaxed text-white/75">{t("body")}</p>
          <Link href="/download" className="btn btn-white mt-10">{t("cta")}</Link>
        </div>
        <svg viewBox="0 0 600 320" className="w-full" role="img" aria-label={`${t("core")} → ${t("engine")} → ${targets.join(", ")}`}>
          <g stroke="#6b6b75" strokeWidth="2.5" fill="none">
            <path d="M290 60 V88 H56 V244" />
            <path d="M290 88 H380 V121" />
            <path d="M380 185 V212 M176 212 H536 M176 212 V244 M296 212 V244 M416 212 V244 M536 212 V244" />
            {[56, 380].map((x, k) => <g key={x}>{arrow(x, k ? 123 : 246)}</g>)}
            {tx.slice(1).map((x) => <g key={x}>{arrow(x, 246)}</g>)}
          </g>
          <defs>
            <linearGradient id="mc-blue" x1="0" y1="1" x2="1" y2="0">
              <stop offset="0" stopColor="#2e67f0" />
              <stop offset=".5" stopColor="#489ff1" />
              <stop offset="1" stopColor="#62d4f5" />
            </linearGradient>
          </defs>
          <rect x="165" y="0" width="250" height="60" rx="6" fill="url(#mc-blue)" />
          <text x="290" y="36" textAnchor="middle" fill="#fff" fontSize="20" fontFamily="Arial">{t("core")}</text>
          <rect x="245" y="125" width="270" height="60" rx="6" fill="url(#mc-blue)" />
          <text x="380" y="161" textAnchor="middle" fill="#fff" fontSize="20" fontFamily="Arial">{t("engine")}</text>
          {targets.map((n, k) => (
            <g key={n}>
              <rect x={tx[k] - 56} y="252" width="112" height="60" rx="6" fill="#1c1c23" stroke="#33333d" />
              <text x={tx[k]} y="288" textAnchor="middle" fill="#e4e4ea" fontSize="19" fontFamily="Arial">{n}</text>
            </g>
          ))}
        </svg>
      </div>
    </section>
  );
}

/* ---------- CTA band ---------- */
export function CtaBand() {
  const t = useTranslations("cta");
  return (
    <section className="cta-future relative isolate overflow-hidden py-28 md:py-36">
      {/* fade in from the black section above so there is no hard edge */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-[1] h-48 bg-gradient-to-b from-black to-transparent" aria-hidden />
      {/* perspective laser grid floor */}
      <div className="cta-grid pointer-events-none absolute inset-x-[-20%] bottom-[-35%] h-[85%]" aria-hidden />
      {/* fade out into the footer so the grid dissolves instead of ending on a hard line */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[1] h-56 bg-gradient-to-b from-transparent via-[#050507]/70 to-[#050507]" aria-hidden />
      {/* dotted data globe */}
      <div className="pointer-events-none absolute right-[2%] top-1/2 hidden h-[480px] w-[480px] -translate-y-1/2 md:block" aria-hidden>
        <GlobeStage className="absolute inset-0" />
      </div>
      <div className="container-k relative">
        <p className="flex items-center gap-3 text-[12px] font-medium uppercase tracking-[0.42em] [:lang(hi)_&]:tracking-normal">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#489ff1] shadow-[0_0_12px_#489ff1]" />
          <span className="bg-[linear-gradient(to_right,#2e67f0,#489ff1,#62d4f5)] bg-clip-text text-transparent">{t("eyebrow")}</span>
        </p>
        <h2 className="cta-title mt-6 max-w-3xl whitespace-pre-line text-[clamp(2.4rem,5.5vw,4.6rem)] leading-[1.02]">{t("title")}</h2>
        <p className="mt-5 max-w-xl text-lg text-white/60">{t("sub")}</p>
        <div className="mt-10 flex flex-wrap items-center gap-4">
          <Link href="/download" className="cta-btn group relative inline-flex items-center gap-3 rounded-full px-9 py-4 text-lg font-semibold text-white">
            {t("button")} <ArrowUpRight className="transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </Link>
          <span className="rounded-full border border-white/15 bg-white/[.03] px-5 py-3 font-mono text-[13px] tracking-wider text-white/55 backdrop-blur">
            {t("platforms")}
          </span>
        </div>
      </div>
    </section>
  );
}
