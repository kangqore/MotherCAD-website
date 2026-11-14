import { useTranslations } from "next-intl";
import { ArrowUpRight, Play } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { LogoMark } from "./Logo";
import type { NewsMeta } from "@/lib/news";

/* ---------- The Cadcom Effect (black card + illustration) ---------- */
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
            {/* laser beam (Cadcom violet) */}
            <path d="M250 0 L250 190" stroke="#c9b6ff" strokeWidth="9" opacity=".35" filter="url(#fx-glow)" />
            <path d="M250 0 L250 190" stroke="#ffffff" strokeWidth="3.5" strokeLinecap="round" />
            <circle cx="250" cy="200" r="22" fill="#9b7bff" opacity=".6" filter="url(#fx-glow)" />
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

/* ---------- Smart factory banner ---------- */
export function SmartFactory() {
  const t = useTranslations("ai");
  return (
    <section className="container-k py-12">
      <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-[#5a12e6] via-[#3d17d6] to-[#1c0a6b] p-8 md:p-11">
        <div className="grain absolute inset-0" />
        <div className="relative max-w-3xl">
          <h2 className="text-[clamp(1.8rem,3vw,2.6rem)] font-semibold">{t("title")}</h2>
          <p className="mt-5 text-xl leading-relaxed">{t("body")}</p>
          <div className="mt-16 flex flex-wrap gap-4">
            <Link href="/#solutions" className="btn btn-white">{t("cta1")} <ArrowUpRight /></Link>
            <Link href="/#docs" className="btn btn-outline-light">{t("cta2")} <ArrowUpRight /></Link>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- Latest news (from MDX) ---------- */
const newsGradients = [
  "from-[#ece6ff] to-[#b9a6ff] text-ink",
  "from-[#2a0f5a] to-[#a32bff]",
  "from-[#111] to-[#3d17d6]",
  "from-[#fff] to-[#e9e3ff] text-ink",
];

export function News({ items, locale }: { items: NewsMeta[]; locale: string }) {
  const t = useTranslations("news");
  const fmt = new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-US", { dateStyle: "long" });
  return (
    <section id="docs" className="container-k py-20">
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
      <Link href={`/news/${items[0]?.slug ?? ""}`} className="btn btn-outline-light mt-8 !text-xl">{t("blog")} <ArrowUpRight /></Link>
    </section>
  );
}

/* ---------- Cadcom in action (light section) ---------- */
export function InAction() {
  const t = useTranslations("action");
  const items = t.raw("items") as { name: string; tag: string; text: string }[];
  return (
    <section id="cases" className="bg-white py-24 text-ink">
      <div className="container-k">
        <h2 className="mb-10 text-[clamp(2rem,4vw,3rem)] font-semibold">{t("title")}</h2>
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {items.map((c) => (
            <article key={c.name} className="flex flex-col rounded-lg border border-black/15 p-6">
              {/* Placeholder customer mark — replace with real customer logos (with permission) */}
              <div className="flex h-16 items-center text-2xl font-bold tracking-tight text-brand-deep">{c.name}</div>
              <p className="mt-6 flex-1 text-lg leading-relaxed">{c.text}</p>
              <span className="mt-8 w-fit rounded bg-black/5 px-3 py-1 text-sm">{c.tag}</span>
            </article>
          ))}
        </div>
        <div className="mt-10 flex flex-wrap gap-4">
          <Link href="/#cases" className="btn btn-dark">{t("all")}</Link>
          <Link href="/#cases" className="btn btn-outline-dark">{t("playbook")}</Link>
        </div>
      </div>
    </section>
  );
}

/* ---------- Business banner ---------- */
export function Business() {
  const t = useTranslations("business");
  const steps = ["#2a0fa0", "#3d17d6", "#5b2bff", "#7a2bff", "#a32bff", "#c711e1", "#e44857", "#f26b3a"];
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

/* ---------- Pipeline diagram (Kotlin-style connector chart) ---------- */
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
          <rect x="165" y="0" width="250" height="60" rx="6" fill="#7f52ff" />
          <text x="290" y="36" textAnchor="middle" fill="#fff" fontSize="20" fontFamily="Arial">{t("core")}</text>
          <rect x="245" y="125" width="270" height="60" rx="6" fill="#7f52ff" />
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

/* ---------- Community ---------- */
export function Community() {
  const t = useTranslations("community");
  return (
    <section id="community" className="bg-white pb-20 text-ink">
      <div className="container-k grid items-center gap-14 border-b border-black/15 pb-24 lg:grid-cols-2">
        <div>
          <h2 className="text-[clamp(2rem,3.5vw,2.8rem)] font-semibold leading-tight">{t("title")}</h2>
          <p className="mt-8 text-lg leading-relaxed">{t("body")}</p>
          <Link href="/#community" className="btn btn-dark mt-10">{t("cta")}</Link>
        </div>
        <div className="flex aspect-[16/9] items-center justify-center rounded-lg bg-brand">
          <div className="relative flex h-40 w-64 items-center justify-center rounded-2xl bg-white">
            <LogoMark className="h-24 w-24" />
            <span className="absolute flex h-14 w-14 items-center justify-center rounded-full bg-ink text-white"><Play size={22} fill="currentColor" /></span>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- Partners ---------- */
export function Partners() {
  const t = useTranslations("partners");
  // Placeholder partner names — replace with real partner logos once agreements exist.
  const names = ["Controller Co.", "LaserSource", "GalvoTech", "OptiLens", "MotionWorks", "VisionPro", "MakerLab", "IndusAuto"];
  return (
    <section className="bg-white pb-24 text-ink">
      <div className="container-k">
        <div className="relative overflow-hidden rounded-xl bg-[#e8e8e8] p-8 md:p-11">
          <div className="pointer-events-none absolute -right-24 -top-24 hidden h-[130%] w-[40%] rounded-full border-[60px] border-brand-deep/80 md:block" aria-hidden />
          <h2 className="relative text-[clamp(1.8rem,3vw,2.6rem)] font-semibold">{t("title")}</h2>
          <p className="relative mt-3 text-lg">{t("body")}</p>
          <div className="relative mt-14 flex max-w-3xl flex-wrap gap-x-10 gap-y-6 text-2xl font-bold text-ink/80">
            {names.map((n) => <span key={n}>{n}</span>)}
          </div>
          <Link href="/#hardware" className="btn btn-dark relative mt-10 md:absolute md:bottom-11 md:right-11 md:mt-0">{t("cta")} <ArrowUpRight /></Link>
        </div>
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
      {/* glowing core + orbit rings */}
      <div className="pointer-events-none absolute right-[8%] top-1/2 hidden h-[420px] w-[420px] -translate-y-1/2 md:block" aria-hidden>
        <div className="cta-orb absolute inset-[30%] rounded-full" />
        <div className="cta-ring absolute inset-0 rounded-full" />
        <div className="cta-ring cta-ring-2 absolute inset-[12%] rounded-full" />
        <div className="cta-ring cta-ring-3 absolute inset-[22%] rounded-full" />
      </div>
      <div className="container-k relative">
        <p className="flex items-center gap-3 text-[12px] font-medium uppercase tracking-[0.42em] text-[#b49bff]">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#c711e1] shadow-[0_0_12px_#c711e1]" /> {t("eyebrow")}
        </p>
        <h2 className="cta-title mt-6 max-w-3xl text-[clamp(2.4rem,5.5vw,4.6rem)] leading-[1.02]">{t("title")}</h2>
        <p className="mt-5 max-w-xl text-lg text-white/60">{t("sub")}</p>
        <div className="mt-10 flex flex-wrap items-center gap-4">
          <Link href="/download" className="cta-btn group relative inline-flex items-center gap-3 rounded-full px-9 py-4 text-lg font-semibold text-white">
            {t("button")} <ArrowUpRight className="transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </Link>
          <span className="rounded-full border border-white/15 bg-white/[.03] px-5 py-3 font-mono text-[13px] tracking-wider text-white/55 backdrop-blur">
            WINDOWS · MACOS · v1.0.0
          </span>
        </div>
      </div>
    </section>
  );
}
