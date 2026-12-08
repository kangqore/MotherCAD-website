"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import { Link } from "@/i18n/navigation";

// What MotherCAD can do, one area per tab. The words are in messages: why.caps (one per tab) and
// why.more (the areas under "More Capabilities +").
const tabs = ["boards", "core", "threeD", "io", "galvo", "rotary", "ai", "sdk", "data", "more"] as const;
const more = [
  "heads",
  "standalone",
  "camera",
  "projector",
  "fonts",
  "operations",
  "machines",
  "computers",
  "files",
  "material",
  "languages",
  "scanner",
  "sources",
] as const;

type Cap = { lead?: string; title?: string; points: string[]; plan?: string };

function Points({ cap, heading, oneColumn }: { cap: Cap; heading?: string; oneColumn?: boolean }) {
  return (
    <>
      {heading && <h3 className="mb-4 text-[20px] font-semibold text-white">{heading}</h3>}
      {cap.lead && <p className="mb-6 text-[20px] leading-snug text-white">{cap.lead}</p>}
      <ul className={`grid gap-x-10 gap-y-3.5 ${oneColumn ? "max-w-[760px]" : "lg:grid-cols-2"}`}>
        {cap.points.map((p) => (
          <li key={p} className="flex gap-3 text-[16px] leading-[24px] text-white/80">
            <Check size={18} strokeWidth={2.5} className="mt-[3px] shrink-0 text-brand-light" aria-hidden />
            <span>{p}</span>
          </li>
        ))}
      </ul>
      {cap.plan && <p className="mt-6 text-[14px] text-white/55">{cap.plan}</p>}
    </>
  );
}

export default function WhyMotherCAD() {
  const t = useTranslations("why");
  const nav = useTranslations("nav");
  const [active, setActive] = useState<(typeof tabs)[number]>("boards");
  const [sub, setSub] = useState<(typeof more)[number]>("heads");
  // All tabs stay on one row; when they are wider than the box the row scrolls sideways, with an arrow
  // and a fade at each end that still has tabs out of view.
  const bar = useRef<HTMLDivElement>(null);
  const [ends, setEnds] = useState({ left: false, right: false });
  const measure = useCallback(() => {
    const el = bar.current;
    if (el) setEnds({ left: el.scrollLeft > 4, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
  }, []);
  useEffect(() => {
    const el = bar.current;
    if (!el) return;
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [measure]);
  const slide = (dir: number) => bar.current?.scrollBy({ left: dir * bar.current.clientWidth * 0.7, behavior: "smooth" });

  return (
    <section id="why" className="container-k pb-24">
      <h2 className="mb-7 text-[clamp(2rem,3.2vw,2.75rem)]">{t("title")}</h2>
      <div className="overflow-hidden rounded-lg bg-panel">
        <div className="relative">
          <div
            ref={bar}
            onScroll={measure}
            className="flex scroll-px-16 overflow-x-auto pl-4 shadow-[inset_0_-1px_0_rgba(255,255,255,0.1)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            role="tablist"
            aria-label={t("title")}
          >
            {tabs.map((k) => (
              <button
                key={k}
                id={`why-tab-${k}`}
                role="tab"
                aria-selected={active === k}
                aria-controls="why-panel"
                onClick={(e) => {
                  setActive(k);
                  e.currentTarget.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
                }}
                className={`shrink-0 whitespace-nowrap border-b-2 px-3 pb-3 pt-4 text-[15px] transition md:px-3.5 md:pb-3.5 md:pt-5 md:text-[16px] ${active === k ? "border-white text-white" : "border-transparent text-white/75 hover:text-white"}`}
              >
                {t(`tabs.${k}`)}
              </button>
            ))}
            <span className="w-4 shrink-0" aria-hidden />
          </div>
          {ends.left && (
            <button type="button" tabIndex={-1} aria-label={t("earlierTabs")} onClick={() => slide(-1)} className="absolute bottom-px left-0 top-0 flex w-16 items-center justify-start bg-gradient-to-r from-panel from-40% to-transparent pl-2 text-white/80 transition hover:text-white">
              <ChevronLeft size={22} />
            </button>
          )}
          {ends.right && (
            <button type="button" tabIndex={-1} aria-label={t("moreTabs")} onClick={() => slide(1)} className="absolute bottom-px right-0 top-0 flex w-16 items-center justify-end bg-gradient-to-l from-panel from-40% to-transparent pr-2 text-white/80 transition hover:text-white">
              <ChevronRight size={22} />
            </button>
          )}
        </div>
        <div id="why-panel" role="tabpanel" aria-labelledby={`why-tab-${active}`} className="min-h-[390px] px-5 pb-9 pt-8 md:px-8">
          {active === "more" ? (
            <div className="flex flex-col gap-7 md:flex-row md:gap-10">
              <div className="flex flex-wrap gap-2 md:w-[240px] md:shrink-0 md:flex-col md:flex-nowrap md:gap-0" role="tablist" aria-orientation="vertical" aria-label={t("tabs.more")}>
                {more.map((k) => (
                  <button
                    key={k}
                    role="tab"
                    aria-selected={sub === k}
                    onClick={() => setSub(k)}
                    className={`rounded-md px-3 py-1.5 text-left text-[15px] transition md:rounded-none md:border-l-2 md:py-2 ${sub === k ? "bg-white/10 text-white md:border-white md:bg-transparent" : "text-white/70 hover:text-white md:border-white/10"}`}
                  >
                    {t(`more.${k}.title`)}
                  </button>
                ))}
              </div>
              <div className="min-w-0 flex-1">
                <Points cap={t.raw(`more.${sub}`) as Cap} heading={t(`more.${sub}.title`)} oneColumn />
              </div>
            </div>
          ) : (
            <Points cap={t.raw(`caps.${active}`) as Cap} />
          )}
        </div>
      </div>
      <Link href="/download" className="btn btn-outline-light mt-6 !px-8 !py-[13px] !text-[21px]">{nav("getStarted")}</Link>
    </section>
  );
}
