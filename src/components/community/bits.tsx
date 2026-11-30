"use client";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowBigDown, ArrowBigUp, Bug, Lightbulb, MessageCircle, MessagesSquare, PenLine } from "lucide-react";
import { currentSession, type Session } from "@/lib/auth";
import { vote, type TopicType } from "@/lib/community";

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

export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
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
