"use client";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowBigDown, ArrowBigUp, Bug, EyeOff, Lightbulb, MessageCircle, MessagesSquare, PenLine } from "lucide-react";
import { currentSession, type Session } from "@/lib/auth";
import { safeImage, safeMedia, vote, type Media, type TopicType } from "@/lib/community";

export function useSession() {
  const [s, setS] = useState<Session | null | undefined>(undefined); // undefined = still checking
  useEffect(() => { currentSession().then(setS); }, []);
  return s;
}

export const TYPE_META: Record<TopicType, { Icon: typeof Bug; tone: string }> = {
  question: { Icon: MessagesSquare, tone: "text-[#7fc4ff] bg-[#2e67f0]/15 ring-[#2e67f0]/30" },
  problem: { Icon: Bug, tone: "text-[#fca5a5] bg-red-500/10 ring-red-500/25" },
  feature: { Icon: Lightbulb, tone: "text-[#fcd34d] bg-amber-400/10 ring-amber-400/25" },
  feedback: { Icon: MessageCircle, tone: "text-[#86efac] bg-green-500/10 ring-green-500/25" },
  post: { Icon: PenLine, tone: "text-white/75 bg-white/[.06] ring-white/15" },
};

export function TypeBadge({ type }: { type: TopicType }) {
  const t = useTranslations("community");
  const { Icon, tone } = TYPE_META[type];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[12px] font-medium ring-1 ${tone}`}>
      <Icon size={13} /> {t(`badge.${type}`)}
    </span>
  );
}

export function Avatar({ name, size = 36, url }: { name: string; size?: number; url?: string | null }) {
  const photo = safeImage(url);
  const [broken, setBroken] = useState<string | null>(null); // a photo that failed to load shows initials instead
  if (name === "Anonymous member") {
    return <span className="flex shrink-0 items-center justify-center rounded-full bg-white/10 text-white/60" style={{ width: size, height: size }}><EyeOff size={size * 0.45} /></span>;
  }
  if (photo && broken !== photo) {
    // eslint-disable-next-line @next/next/no-img-element -- uploaded profile photo
    return <img src={photo} alt="" width={size} height={size} onError={() => setBroken(photo)} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />;
  }
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "M";
  // a stable hue per name, kept in the site's blue family
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 360;
  const hue = 195 + (h % 40);
  return (
    <span className="flex shrink-0 items-center justify-center rounded-full font-semibold text-white"
      style={{ width: size, height: size, fontSize: size * 0.38, background: `linear-gradient(135deg, hsl(${hue} 85% 58%), hsl(${hue + 20} 80% 42%))` }}>
      {initials}
    </span>
  );
}

/** Reddit-style vote arrows. Optimistic: the number changes at once and rolls back if the server refuses. */
export function VoteBox({ kind, id, score, mine, session, onNeedLogin, horizontal }: {
  kind: "post" | "reply"; id: string; score: number; mine: 1 | -1 | 0; session: Session | null | undefined;
  onNeedLogin: () => void; horizontal?: boolean;
}) {
  const t = useTranslations("community");
  const [v, setV] = useState<1 | -1 | 0>(mine);
  const base = score - mine; // the score without my vote; my current vote (v) is added on top
  useEffect(() => setV(mine), [mine]);
  async function press(dir: 1 | -1) {
    if (!session) return onNeedLogin();
    const prev = v;
    const next = v === dir ? 0 : dir;
    setV(next);
    try { await vote(session, kind, id, next); } catch { setV(prev); }
  }
  const total = base + v;
  return (
    <div className={`flex items-center ${horizontal ? "flex-row gap-1 rounded-full bg-white/[.05] px-1.5 py-1" : "flex-col gap-0.5"}`}>
      <button onClick={() => press(1)} aria-label={t("upvote")} aria-pressed={v === 1}
        className={`rounded-md p-1 transition ${v === 1 ? "text-[#62d4f5]" : "text-white/45 hover:bg-white/10 hover:text-white"}`}>
        <ArrowBigUp size={22} fill={v === 1 ? "currentColor" : "none"} />
      </button>
      <span className={`min-w-[1.5rem] text-center text-[14px] font-semibold tabular-nums ${v === 1 ? "text-[#62d4f5]" : v === -1 ? "text-[#a5b4fc]" : "text-white/85"}`}>{total}</span>
      <button onClick={() => press(-1)} aria-label={t("downvote")} aria-pressed={v === -1}
        className={`rounded-md p-1 transition ${v === -1 ? "text-[#a5b4fc]" : "text-white/45 hover:bg-white/10 hover:text-white"}`}>
        <ArrowBigDown size={22} fill={v === -1 ? "currentColor" : "none"} />
      </button>
    </div>
  );
}

export const field =
  "w-full rounded-xl border border-white/15 bg-[#1a1c21] px-4 py-3 text-[16px] text-white placeholder-white/40 outline-none transition focus:border-[#489ff1] focus:ring-2 focus:ring-[#489ff1]/30";

/** pictures and videos on a post, X-style grid; only files from our own storage are shown */
export function MediaGrid({ media, big }: { media?: Media[]; big?: boolean }) {
  const list = safeMedia(media);
  if (!list.length) return null;
  return (
    <div className={`mt-3 grid gap-1.5 overflow-hidden rounded-2xl ring-1 ring-white/10 ${list.length === 1 ? "grid-cols-1" : "grid-cols-2"}`}>
      {list.map((m, i) => (
        <div key={m.url} className={`relative bg-black ${list.length === 3 && i === 0 ? "row-span-2" : ""}`}>
          {m.kind === "video"
            ? <video src={m.url} controls playsInline preload="metadata" className={`w-full ${big ? "max-h-[560px]" : "max-h-[420px]"} object-contain`} />
            // eslint-disable-next-line @next/next/no-img-element -- local previews / uploaded files, not optimisable
            : <a href={m.url} target="_blank" rel="noopener"><img src={m.url} alt="" loading="lazy" className={`h-full w-full object-cover ${list.length === 1 ? (big ? "max-h-[560px]" : "max-h-[420px]") : "aspect-square"}`} /></a>}
        </div>
      ))}
    </div>
  );
}

/** colourful "add photo or video" icon: a little picture (sky, sun, hills) with a + badge */
export function PhotoIcon({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <defs>
        <linearGradient id="ph-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4fc3ff" /><stop offset="1" stopColor="#2e67f0" /></linearGradient>
        <linearGradient id="ph-hill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4ade80" /><stop offset="1" stopColor="#15803d" /></linearGradient>
        <linearGradient id="ph-badge" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fb7185" /><stop offset="1" stopColor="#e11d48" /></linearGradient>
      </defs>
      <rect x="2" y="5" width="24" height="20" rx="4" fill="url(#ph-sky)" />
      <circle cx="9" cy="11" r="2.6" fill="#fde047" />
      <path d="M2 21l6-6 5 5 4-4 9 7v1a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4z" fill="url(#ph-hill)" />
      <rect x="2" y="5" width="24" height="20" rx="4" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="1" />
      <circle cx="25" cy="7" r="6" fill="url(#ph-badge)" stroke="#121317" strokeWidth="1.5" />
      <path d="M25 4.2v5.6M22.2 7h5.6" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

/** colourful emoji icon: a glossy yellow smiley */
export function SmileyIcon({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <defs>
        <radialGradient id="sm-face" cx=".38" cy=".32" r=".75"><stop offset="0" stopColor="#fff4a3" /><stop offset=".45" stopColor="#fcd34d" /><stop offset="1" stopColor="#f59e0b" /></radialGradient>
      </defs>
      <circle cx="16" cy="16" r="13.5" fill="url(#sm-face)" />
      <circle cx="16" cy="16" r="13.5" fill="none" stroke="#b45309" strokeOpacity=".5" />
      <ellipse cx="11.5" cy="13" rx="1.8" ry="2.6" fill="#5b3a12" />
      <ellipse cx="20.5" cy="13" rx="1.8" ry="2.6" fill="#5b3a12" />
      <path d="M9.5 18.5c1.6 3.4 4 5 6.5 5s4.9-1.6 6.5-5" fill="#7c2d12" />
      <path d="M11.4 20.3c1.3 1.6 2.9 2.4 4.6 2.4s3.3-.8 4.6-2.4" fill="#fb7185" />
      <ellipse cx="11" cy="8.5" rx="4" ry="2" fill="#fff" fillOpacity=".55" transform="rotate(-25 11 8.5)" />
    </svg>
  );
}
