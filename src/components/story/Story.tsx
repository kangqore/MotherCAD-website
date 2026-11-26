"use client";
// Part 2 — the cinematic, PiStudio-style scroll story after "The MotherCAD Effect".
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { ArrowRight, CornerDownLeft } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { createStore, type Lib } from "./store";
import { sound } from "@/lib/sound";
import { hasWebGL } from "@/lib/webgl";

type Kind = "machine" | "product" | "jewel" | "feature" | "source" | "ui" | "industry" | "flat";
const SCROLL_KINDS: Kind[] = ["machine", "product", "jewel", "feature", "source", "ui", "industry", "flat"];

const StoryStage = dynamic(() => import("./StoryStage"), { ssr: false });

type Chapter = {
  eyebrow: string; title: string; body: string; bodyShort?: string; note?: string; stat?: string; statLabel?: string;
  placeholder?: string; hint?: string; items?: string[]; pick?: Kind; cta?: string;
  details?: string[]; kv?: [string, string][][]; stats?: { v: string; l: string }[]; steps?: string[]; weight?: number;
};

export default function Story() {
  const t = useTranslations("story");
  const chapters = t.raw("chapters") as Chapter[];
  const rail = t.raw("rail") as string[];
  const store = useMemo(() => createStore(), []);
  const section = useRef<HTMLElement>(null);
  // one wrapper per chapter: the story's position is read from these, so the 3D always matches the text
  const wraps = useRef<(HTMLDivElement | null)[]>([]);
  const active = useRef(false);
  const [mounted, setMounted] = useState(false);
  const [inView, setInView] = useState(false);
  // library chapters (drinkware, jewellery) are 3 screens long: scrolling walks through every item
  // phones: every chapter gets at least 1.5 screens, so its text can rest at the bottom while its 3D shows above
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(max-width: 767px)");
    const update = () => setNarrow(m.matches);
    update();
    m.addEventListener("change", update);
    return () => m.removeEventListener("change", update);
  }, []);
  const weights = useMemo(
    // twice the old scroll length per chapter: marks are synced to scroll and run at half the old speed
    () => chapters.map((c) => Math.max(narrow ? 1.5 : 1, 2 * (c.weight ?? (c.pick && SCROLL_KINDS.includes(c.pick) ? 1 + (c.items?.length ?? 1) * 0.32 : 1)))),
    [chapters, narrow],
  );
  const total = weights.reduce((x, y) => x + y, 0);
  const libs = useMemo(
    () => SCROLL_KINDS.map((kind) => {
      const idx = chapters.findIndex((c) => c.pick === kind);
      return { kind, idx, count: chapters[idx]?.items?.length ?? 1 };
    }).filter((l) => l.idx >= 0),
    [chapters],
  );
  const P0 = 0.03, P1 = 0.66; // item range within the chapter (camera glides after .72)
  const [chapter, setChapter] = useState(0);
  const [progress, setProgress] = useState(0);
  const [picks, setPicks] = useState<Record<Kind, number>>({ machine: 0, product: 0, jewel: 0, feature: 0, source: 0, ui: 0, industry: 0, flat: 0 });
  const [name, setName] = useState("");

  useEffect(() => {
    const el = section.current;
    if (!el) return;
    // mount WebGL a little before the section scrolls into view
    const io = new IntersectionObserver(([e]) => {
      active.current = e.isIntersecting;
      setInView(e.isIntersecting);
      if (e.isIntersecting) setMounted(true);
      if (!e.isIntersecting) sound?.laser(0);
    }, { rootMargin: "600px 0px" });
    io.observe(el);
    const onScroll = () => {
      const r = el.getBoundingClientRect();
      const totalPx = r.height - window.innerHeight;
      const p = Math.max(0, Math.min(1, -r.top / Math.max(1, totalPx)));
      // chapter = the wrapper the viewport top is in; frac = how far through that wrapper
      const y = -r.top;
      const ws = wraps.current;
      let ci = 0;
      while (ci < weights.length - 1 && ws[ci + 1] && y >= ws[ci + 1]!.offsetTop) ci++;
      const w0 = ws[ci];
      const frac = w0 ? Math.max(0, Math.min(0.9999, (y - w0.offsetTop) / Math.max(1, w0.offsetHeight))) : 0;
      store.cf = ci + frac;
      setProgress(p);
      setChapter(ci);
      for (const { kind, idx, count } of libs) {
        const f = ci < idx ? 0 : ci > idx ? count : ((frac - P0) / (P1 - P0)) * count;
        const lf = Math.max(0.2, Math.min(count - 0.2, f));
        store.lib[kind as Lib] = lf;
        const k = Math.min(count - 1, Math.floor(lf));
        if (k !== store[kind]) {
          store[kind] = k;
          setPicks((pk) => ({ ...pk, [kind]: k }));
        }
      }
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [store, weights, total, libs]);

  const engrave = () => {
    store.name = name.trim() || "MotherCAD";
    store.nameStamp = performance.now();
    sound?.click();
  };
  const pick = (kind: Kind, k: number) => {
    setPicks((p) => ({ ...p, [kind]: k }));
    const lib = libs.find((l) => l.kind === kind);
    if (lib) {
      // scroll to the spot in the chapter where this item shows
      const el = section.current;
      const w = wraps.current[lib.idx];
      if (el && w) {
        const frac = P0 + ((k + 0.5) / lib.count) * (P1 - P0);
        const top = el.getBoundingClientRect().top + window.scrollY + w.offsetTop + frac * w.offsetHeight;
        window.scrollTo({ top, behavior: "smooth" });
      }
    } else {
      store.industry = k;
      store.industryStamp = performance.now();
    }
    sound?.click();
  };

  return (
    <section ref={section} id="story" className="story relative bg-[#030203] text-[#f2ede8]" style={{ height: `${total * 100 + 40}vh` }}>
      {/* sticky WebGL stage */}
      <div className="sticky top-0 h-screen w-full overflow-hidden">
        {mounted && hasWebGL() && <StoryStage s={store} active={active} running={inView} />}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-[#030203] to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#030203] to-transparent" />
        {/* progress rail */}
        <div className="absolute right-6 top-1/2 hidden -translate-y-1/2 flex-col items-end gap-5 lg:flex">
          {rail.map((r, k) => (
            <div key={r} className="flex items-center gap-3">
              <span className={`text-[10px] uppercase tracking-[0.3em] transition ${k === chapter ? "text-[#9bbfff]" : "text-white/0"}`}>{r}</span>
              <span className={`h-px transition-all ${k === chapter ? "w-6 bg-[#7baaff]" : "w-3 bg-white/30"}`} />
            </div>
          ))}
          <div className="absolute -right-[3px] top-0 h-full w-px bg-white/10">
            <span className="absolute -left-[2px] h-[5px] w-[5px] rounded-full bg-[#118be1] shadow-[0_0_10px_#118be1]" style={{ top: `${progress * 100}%` }} />
          </div>
        </div>
      </div>

      {/* chapters scroll over the stage */}
      <div className="relative z-10 -mt-[100vh]">
        {chapters.map((c, i) => (
          <div key={i} ref={(el) => { wraps.current[i] = el; }} style={{ height: `${weights[i] * 100}vh` }}>
          <div className={`container-k sticky top-0 flex h-screen items-center ${i % 2 ? "md:justify-end" : ""}`}>
            <div className={`story-copy max-w-[520px] py-24 transition-all duration-700 max-md:mt-auto max-md:mb-4 max-md:rounded-2xl max-md:bg-black/45 max-md:px-5 max-md:py-5 max-md:backdrop-blur-[3px] ${chapter === i ? "translate-y-0 opacity-100" : "translate-y-8 opacity-0"}`}>
              <p className="text-[12px] font-medium uppercase tracking-[0.42em] text-white/55">{c.eyebrow}</p>
              <h2 className="story-title mt-5 whitespace-pre-line text-[clamp(2rem,3.2vw,2.75rem)] leading-[1.1] max-md:mt-3 max-md:text-[1.75rem]">{c.title}</h2>
              {/* phones: chapters with per-item details show the item text instead of the chapter intro */}
              <p className={`leading-relaxed text-white/70 max-md:mt-3 max-md:text-[15px] ${c.details || c.bodyShort ? "max-md:hidden" : ""} ${c.details ? "mt-5 text-[17px]" : "mt-7 text-[19px]"}`}>{c.body}</p>
              {c.bodyShort && <p className="mt-3 text-[15px] leading-relaxed text-white/70 md:hidden">{c.bodyShort}</p>}

              {c.note && <p className="mt-6 flex items-center gap-3 text-[15px] text-white/55"><span className="h-1.5 w-1.5 rounded-full bg-[#7baaff]" />{c.note}</p>}

              {c.stat && (
                <p className="mt-9 flex items-baseline gap-4 max-md:mt-4">
                  <span className="text-5xl font-light tracking-tight text-white max-md:text-4xl">{c.stat}</span>
                  <span className="text-[12px] uppercase tracking-[0.35em] text-white/50">{c.statLabel}</span>
                </p>
              )}

              {c.placeholder && (
                <div className="mt-9 rounded-2xl border border-dashed border-[#5291ff]/60 p-3 max-md:mt-4">
                  <form onSubmit={(e) => { e.preventDefault(); engrave(); }} className="flex items-center gap-2 rounded-full border border-white/15 bg-white/[.04] py-1.5 pl-6 pr-1.5">
                    <input value={name} onChange={(e) => setName(e.target.value)} maxLength={18} placeholder={c.placeholder} aria-label={c.placeholder}
                      className="w-full bg-transparent text-lg text-white placeholder:text-white/40 focus:outline-none" />
                    <button type="submit" aria-label="Engrave" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/20 text-white/80 transition hover:border-[#7baaff] hover:text-[#7baaff]"><CornerDownLeft size={18} /></button>
                  </form>
                  <p className="mt-2 px-3 text-[13px] text-white/45">{c.hint}</p>
                </div>
              )}

              {c.stats && (
                <div className="mt-9 flex flex-wrap gap-x-10 gap-y-5 max-md:mt-4 max-md:gap-x-6">
                  {c.stats.map((st) => (
                    <p key={st.l} className="flex flex-col">
                      <span className="text-4xl font-light tracking-tight text-white max-md:text-2xl">{st.v}</span>
                      <span className="mt-1 text-[11px] uppercase tracking-[0.32em] text-white/50 max-md:text-[10px] max-md:tracking-[0.16em]">{st.l}</span>
                    </p>
                  ))}
                </div>
              )}

              {c.steps && (
                <ol className="mt-8 flex flex-wrap items-center gap-2 text-[11px] font-medium uppercase tracking-[0.25em] max-md:hidden">
                  {c.steps.map((st, k) => (
                    <li key={st} className="flex items-center gap-2 text-white/60">
                      {k > 0 && <span className="text-[#7baaff]">→</span>}
                      <span className="rounded-full border border-white/15 px-3 py-1.5">{st}</span>
                    </li>
                  ))}
                </ol>
              )}

              {c.details && c.items && c.pick && (() => {
                const idx = picks[c.pick];
                return (
                  <div className="mt-8 max-md:mt-4">
                    <div className="flex gap-1" aria-hidden>
                      {c.items.map((_, k) => (
                        <span key={k} className={`h-[3px] flex-1 rounded-full transition-colors duration-500 ${k <= idx ? "bg-[linear-gradient(to_right,#2e67f0,#489ff1,#62d4f5)]" : "bg-white/15"}`} />
                      ))}
                    </div>
                    <p className="mt-5 text-[12px] uppercase tracking-[0.35em] text-[#9bbfff]">
                      {String(idx + 1).padStart(2, "0")} / {String(c.items.length).padStart(2, "0")}
                    </p>
                    <div key={idx} className="feature-swap">
                      <h3 className="mt-2 text-[26px] font-light leading-tight text-white max-md:text-[20px]">{c.items[idx]}</h3>
                      <p className="mt-2 text-[16px] leading-relaxed text-white/65 max-md:text-[14px]">{c.details[idx]}</p>
                      {c.kv?.[idx] && (
                        <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-5 gap-y-2 border-t border-white/10 pt-4 text-[14px] max-md:hidden">
                          {c.kv[idx].map(([kk, vv]) => (
                            <Fragment key={kk}>
                              <dt className="pt-0.5 text-[11px] uppercase tracking-[0.2em] text-white/45">{kk}</dt>
                              <dd className="text-white/85">{vv}</dd>
                            </Fragment>
                          ))}
                        </dl>
                      )}
                    </div>
                  </div>
                );
              })()}

              {c.items && !c.details && (
                <div className="mt-6 flex flex-wrap gap-x-4 gap-y-2.5 max-md:mt-4">
                  {c.items.map((it, k) => (
                    <button key={it} onClick={() => pick(c.pick ?? "industry", k)}
                      className={`border-b pb-1 text-[8px] font-medium uppercase tracking-[0.25em] transition ${picks[c.pick ?? "industry"] === k ? "border-[#7baaff] text-white" : "border-transparent text-white/50 hover:text-white/80"}`}>
                      {it}
                    </button>
                  ))}
                </div>
              )}

              {c.cta && (
                <Link href="/download" className="story-cta mt-10 max-md:mt-5 inline-flex items-center gap-3 rounded-full px-8 py-4 text-[14px] font-semibold uppercase tracking-[0.3em] text-white">
                  {c.cta} <ArrowRight size={18} />
                </Link>
              )}
            </div>
          </div>
          </div>
        ))}
      </div>
    </section>
  );
}
