"use client";
import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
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

// The pieces a line is typed in: letters, but whole words in Hindi, whose letters join and carry vowel signs
// that must never be split apart. data-n is how many glyphs cover a whole word.
const DEVANAGARI = /[\u0900-\u097F]/;
const pieces = (w: string) => (DEVANAGARI.test(w) ? [w] : Array.from(w));

// A line of text, one span per piece so each can show matrix glyphs (data-g) before it is typed.
// Screen readers get the plain sentence; the pieces are hidden from them.
function Typed({ text }: { text: string }) {
  return (
    <>
      <span className="sr-only">{text}</span>
      <span className="mx-line" aria-hidden>
        {text.split(" ").map((w, i) => (
          <Fragment key={i}>
            {i > 0 && " "}
            {pieces(w).map((c, j) => (
              <span key={j} className="mx" data-n={c.length > 1 ? Math.max(1, Math.round(Array.from(c).length * 0.7)) : undefined}>
                {c}
              </span>
            ))}
          </Fragment>
        ))}
      </span>
    </>
  );
}

const GLYPHS = "ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜｦﾝ0123456789";
const glyph = () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
const glyphs = (s: HTMLElement) => Array.from({ length: Number(s.dataset.n || 1) }, glyph).join("");
const SCAN_MS = 450; // matrix glyphs alone, before typing starts
const CHARS_PER_MS = 0.12; // typing speed of each line
const STAGGER_MS = 120; // each line starts this much after the one before

// Plays the box's text: every letter shows as a flickering glyph, then each line is typed left to right
// into its words. Returns a function that stops it.
function runMatrix(root: HTMLElement): () => void {
  const lines = Array.from(root.querySelectorAll<HTMLElement>(".mx-line"), (l) => Array.from(l.querySelectorAll<HTMLElement>(".mx")));
  const all = lines.flat();
  for (const s of all) {
    s.classList.remove("on");
    s.dataset.g = glyphs(s);
  }
  // Typing goes by letters: a whole Hindi word takes as long as its letters would.
  const ends = lines.map((spans) => {
    let sum = 0;
    return spans.map((s) => (sum += Array.from(s.textContent ?? "").length));
  });
  root.querySelectorAll("li.mx-go").forEach((li) => li.classList.remove("mx-go"));
  root.classList.add("mx-anim");
  const typed = lines.map(() => 0);
  let start = 0;
  let flicked = 0;
  let raf = requestAnimationFrame(function tick(now) {
    if (!start) {
      start = now;
      root.classList.add("mx-scan"); // a frame later, so the glyphs fade in
    }
    const t = now - start;
    let busy = false;
    lines.forEach((spans, i) => {
      const letters = (t - SCAN_MS - i * STAGGER_MS) * CHARS_PER_MS;
      let n = typed[i];
      while (n < spans.length && ends[i][n] <= letters) n++;
      if (n > 0 && typed[i] === 0) spans[0].closest("li")?.classList.add("mx-go");
      for (let k = typed[i]; k < n; k++) spans[k].classList.add("on");
      typed[i] = Math.max(typed[i], n);
      if (n < spans.length) busy = true;
    });
    if (now - flicked > 70) {
      flicked = now;
      for (const s of all) if (!s.classList.contains("on") && Math.random() < 0.3) s.dataset.g = glyphs(s);
    }
    if (busy) raf = requestAnimationFrame(tick);
    else root.classList.remove("mx-anim", "mx-scan");
  });
  return () => cancelAnimationFrame(raf);
}

function Points({ cap, heading, oneColumn }: { cap: Cap; heading?: string; oneColumn?: boolean }) {
  return (
    <>
      {heading && (
        <h3 className="mb-4 text-[20px] font-semibold text-white">
          <Typed text={heading} />
        </h3>
      )}
      {cap.lead && (
        <p className="mb-6 text-[20px] leading-snug text-white">
          <Typed text={cap.lead} />
        </p>
      )}
      <ul className={`grid gap-x-10 gap-y-3.5 ${oneColumn ? "max-w-[760px]" : "lg:grid-cols-2"}`}>
        {cap.points.map((p) => (
          <li key={p} className="flex gap-3 text-[16px] leading-[24px] text-white/80">
            <Check size={18} strokeWidth={2.5} className="mx-chk mt-[3px] shrink-0 text-brand-light" aria-hidden />
            <span>
              <Typed text={p} />
            </span>
          </li>
        ))}
      </ul>
      {cap.plan && (
        <p className="mt-6 text-[14px] text-white/55">
          <Typed text={cap.plan} />
        </p>
      )}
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

  // The words play (matrix, then typed) when the box first comes into view, and again on every tab.
  // Until then they wait hidden; with reduced motion they simply show.
  const panel = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = panel.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.classList.add("mx-anim");
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        setSeen(true);
        io.disconnect();
      },
      { rootMargin: "0px 0px -30% 0px" }, // plays once the box's top is in the upper 70% of the screen
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useLayoutEffect(() => {
    const el = panel.current;
    if (!el || !seen || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    return runMatrix(el);
  }, [seen, active, sub]);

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
        <div ref={panel} id="why-panel" role="tabpanel" aria-labelledby={`why-tab-${active}`} className="min-h-[390px] px-5 pb-9 pt-8 md:px-8">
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
                <Points key={sub} cap={t.raw(`more.${sub}`) as Cap} heading={t(`more.${sub}.title`)} oneColumn />
              </div>
            </div>
          ) : (
            <Points key={active} cap={t.raw(`caps.${active}`) as Cap} />
          )}
        </div>
      </div>
      <Link href="/download" className="btn btn-outline-light mt-6 !px-8 !py-[13px] !text-[21px]">{nav("getStarted")}</Link>
    </section>
  );
}
