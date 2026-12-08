"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { createLaser, motionOff, type Laser } from "./laserFx";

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
type Tab = (typeof tabs)[number];
type Sub = (typeof more)[number];

// A line the laser marks (laserFx.ts). data-t is the copy its hot colours are painted on (.lz::after); screen
// readers read the line itself, once.
function Line({ text }: { text: string }) {
  return (
    <span className="lz" data-t={text}>
      {text}
    </span>
  );
}

function Points({ cap, heading, oneColumn }: { cap: Cap; heading?: string; oneColumn?: boolean }) {
  return (
    <>
      {heading && (
        <h3 className="mb-4 text-[20px] font-semibold text-white">
          <Line text={heading} />
        </h3>
      )}
      {cap.lead && (
        <p className="mb-6 text-[20px] leading-snug text-white">
          <Line text={cap.lead} />
        </p>
      )}
      <ul className={`grid gap-x-10 gap-y-3.5 ${oneColumn ? "max-w-[760px]" : "lg:grid-cols-2"}`}>
        {cap.points.map((p) => (
          <li key={p} className="flex gap-3 text-[16px] leading-[24px] text-white/80">
            <Check size={18} strokeWidth={2.5} className="lz-chk mt-[3px] shrink-0 text-brand-light" aria-hidden />
            <span>
              <Line text={p} />
            </span>
          </li>
        ))}
      </ul>
      {cap.plan && (
        <p className="mt-6 text-[14px] text-white/55">
          <Line text={cap.plan} />
        </p>
      )}
    </>
  );
}

export default function WhyMotherCAD() {
  const t = useTranslations("why");
  const nav = useTranslations("nav");
  const [active, setActive] = useState<Tab>("boards");
  const [sub, setSub] = useState<Sub>("heads");
  // All tabs stay on one row; when they are wider than the box the row scrolls sideways, with an arrow
  // and a fade at each end that still has tabs out of view.
  const bar = useRef<HTMLDivElement>(null);
  const [ends, setEnds] = useState({ left: false, right: false });
  const measure = useCallback(() => {
    const el = bar.current;
    if (el)
      setEnds({
        left: el.scrollLeft > 4,
        right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4,
      });
  }, []);
  useEffect(() => {
    const el = bar.current;
    if (!el) return;
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [measure]);
  const slide = (dir: number) =>
    bar.current?.scrollBy({
      left: dir * bar.current.clientWidth * 0.7,
      behavior: "smooth",
    });

  // The marking show (laserFx.ts). The box's words wait hidden until its top is in the upper 70% of the screen,
  // then the laser marks them, and again on every tab: the old text fades out in 0.2 s, then the new one is
  // marked, so the panel shows `shown`, which follows the chosen tab 0.2 s later. With reduced motion the text
  // simply shows.
  const box = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const laser = useRef<Laser | null>(null);
  const want = useRef<{ tab: Tab; sub: Sub }>({ tab: "boards", sub: "heads" });
  const swap = useRef(0);
  const [shown, setShown] = useState(want.current);
  const [readout, setReadout] = useState<{ lines: number; secs: string } | null>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const p = panel.current;
    if (!p || motionOff()) return;
    p.classList.add("lz-anim");
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        setSeen(true);
        io.disconnect();
      },
      { rootMargin: "0px 0px -30% 0px" },
    );
    io.observe(p);
    return () => io.disconnect();
  }, []);
  useLayoutEffect(() => {
    const p = panel.current;
    const l = layer.current;
    const c = canvas.current;
    if (!seen || !p || !l || !c || motionOff()) return;
    l.classList.remove("lz-out");
    laser.current ??= createLaser(p, l, c);
    laser.current.mark(Array.from(l.querySelectorAll<HTMLElement>(".lz")), {
      reveal: true,
      onDone: (lines, ms) => setReadout({ lines, secs: (ms / 1000).toFixed(1) }),
    });
  }, [seen, shown]);
  useEffect(
    () => () => {
      clearTimeout(swap.current);
      laser.current?.destroy();
      laser.current = null;
    },
    [],
  );
  const show = (next: Partial<{ tab: Tab; sub: Sub }>) => {
    const target = { ...want.current, ...next };
    if (target.tab === want.current.tab && target.sub === want.current.sub) return;
    want.current = target;
    setActive(target.tab);
    setSub(target.sub);
    setReadout(null);
    clearTimeout(swap.current);
    if (!laser.current || !layer.current || motionOff()) return setShown(target);
    laser.current.cancel();
    layer.current.classList.add("lz-out");
    swap.current = window.setTimeout(() => setShown(want.current), 200);
  };

  return (
    <section id="why" className="container-k pb-24">
      <h2 className="mb-7 text-[clamp(2rem,3.2vw,2.75rem)]">{t("title")}</h2>
      <div
        ref={box}
        className="overflow-hidden rounded-lg bg-panel"
        onPointerMove={(e) => {
          if (e.pointerType !== "mouse" || !laser.current) return;
          const r = e.currentTarget.getBoundingClientRect();
          laser.current.point(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
        }}
        onPointerLeave={() => laser.current?.point(0, 0)}
      >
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
                  show({ tab: k });
                  e.currentTarget.scrollIntoView({
                    behavior: "smooth",
                    block: "nearest",
                    inline: "nearest",
                  });
                }}
                className={`shrink-0 whitespace-nowrap border-b-2 px-3 pb-3 pt-4 text-[15px] transition md:px-3.5 md:pb-3.5 md:pt-5 md:text-[16px] ${active === k ? "border-white text-white" : "border-transparent text-white/75 hover:text-white"}`}
              >
                {t(`tabs.${k}`)}
              </button>
            ))}
            <span className="w-4 shrink-0" aria-hidden />
          </div>
          {ends.left && (
            <button
              type="button"
              tabIndex={-1}
              aria-label={t("earlierTabs")}
              onClick={() => slide(-1)}
              className="absolute bottom-px left-0 top-0 flex w-16 items-center justify-start bg-gradient-to-r from-panel from-40% to-transparent pl-2 text-white/80 transition hover:text-white"
            >
              <ChevronLeft size={22} />
            </button>
          )}
          {ends.right && (
            <button
              type="button"
              tabIndex={-1}
              aria-label={t("moreTabs")}
              onClick={() => slide(1)}
              className="absolute bottom-px right-0 top-0 flex w-16 items-center justify-end bg-gradient-to-l from-panel from-40% to-transparent pr-2 text-white/80 transition hover:text-white"
            >
              <ChevronRight size={22} />
            </button>
          )}
        </div>
        <div
          ref={panel}
          id="why-panel"
          role="tabpanel"
          aria-labelledby={`why-tab-${active}`}
          className="relative min-h-[390px] px-5 pb-9 pt-8 md:px-8"
        >
          <div
            ref={layer}
            className="relative"
            onPointerOver={(e) => {
              const line = (e.target as Element).closest(".lz");
              if (e.pointerType === "mouse" && line instanceof HTMLElement) laser.current?.hover(line);
            }}
          >
            {shown.tab === "more" ? (
              <div className="flex flex-col gap-7 md:flex-row md:gap-10">
                <div
                  className="flex flex-wrap gap-2 md:w-[240px] md:shrink-0 md:flex-col md:flex-nowrap md:gap-0"
                  role="tablist"
                  aria-orientation="vertical"
                  aria-label={t("tabs.more")}
                >
                  {more.map((k) => (
                    <button
                      key={k}
                      role="tab"
                      aria-selected={sub === k}
                      onClick={() => show({ sub: k })}
                      className={`rounded-md px-3 py-1.5 text-left text-[15px] transition md:rounded-none md:border-l-2 md:py-2 ${sub === k ? "bg-white/10 text-white md:border-white md:bg-transparent" : "text-white/70 hover:text-white md:border-white/10"}`}
                    >
                      {t(`more.${k}.title`)}
                    </button>
                  ))}
                </div>
                <div className="min-w-0 flex-1">
                  <Points key={shown.sub} cap={t.raw(`more.${shown.sub}`) as Cap} heading={t(`more.${shown.sub}.title`)} oneColumn />
                </div>
              </div>
            ) : (
              <Points key={shown.tab} cap={t.raw(`caps.${shown.tab}`) as Cap} />
            )}
          </div>
          <canvas ref={canvas} className="lz-canvas" aria-hidden />
          <p
            aria-hidden
            className={`lz-readout pointer-events-none absolute bottom-3 left-5 flex items-center gap-2 font-mono text-[12px] tracking-wide text-white/45 md:left-8 ${readout ? "on" : ""}`}
          >
            <span className="h-[5px] w-[5px] rounded-full bg-[#38bdf8]" />
            {readout ? t("readout", readout) : "\u00a0"}
          </p>
        </div>
      </div>
      <Link href="/download" className="btn btn-outline-light mt-6 !px-8 !py-[13px] !text-[21px]">
        {nav("getStarted")}
      </Link>
    </section>
  );
}
