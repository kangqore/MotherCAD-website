"use client";
import { useState } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { Briefcase, User, X } from "lucide-react";
import { correctUsage, declareUsage, type Session, type Usage, type UsageState } from "@/lib/auth";

/**
 * The second question of the User Classification & Verification Engine, shown before a download:
 * "personal or professional/company use?" (B). The server compares it with the signup answer (A): a match (A ⇔ B)
 * lets the download go ahead; a mismatch asks which is correct, and a change is recorded as an explicit correction.
 */
export default function UsageCheck({ session, onVerified, onClose }: { session: Session; onVerified: (u: Usage) => void; onClose: () => void }) {
  const t = useTranslations("usage");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [mismatch, setMismatch] = useState<{ before: Usage; now: Usage } | null>(null);
  const [again, setAgain] = useState(false);  // older accounts: the first answer became A, ask once more

  async function answer(u: Usage) {
    setBusy(true); setErr("");
    try {
      const r: UsageState = await declareUsage(session, "download", u);
      if (r.ask_again) { setAgain(true); return; }
      if (r.match) return onVerified(u);
      setMismatch({ before: (r.usage ?? r.signup) as Usage, now: u });
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  }

  async function settle(u: Usage) {
    if (!mismatch) return;
    setBusy(true); setErr("");
    try {
      if (u === mismatch.before) {  // the earlier answer was right: confirm it as this download's answer
        const r = await declareUsage(session, "download", u);
        if (r.match) return onVerified(u);
      } else {
        await correctUsage(session, u, "changed at download");  // recorded with the old answer
        return onVerified(u);
      }
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  }

  const option = (u: Usage, onClick: () => void) => {
    const Icon = u === "personal" ? User : Briefcase;
    return (
      <button key={u} disabled={busy} onClick={onClick}
        className="flex w-full items-center gap-4 rounded-2xl bg-white/[.04] p-4 text-left ring-1 ring-white/10 transition hover:bg-white/[.07] hover:ring-[#489ff1]/60 disabled:opacity-50">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#2e67f0]/15 text-[#7fc4ff] ring-1 ring-[#489ff1]/25"><Icon size={20} /></span>
        <span><span className="block font-semibold">{t(u)}</span><span className="block text-[13.5px] text-white/55">{t(`${u}Hint`)}</span></span>
      </button>
    );
  };

  // drawn on the page itself, so a card's blur (which traps "fixed") cannot hold it inside the card
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" role="dialog" aria-modal="true">
      <div className="relative w-full max-w-md rounded-3xl bg-[#121317] p-6 ring-1 ring-white/10 sm:p-8">
        <button onClick={onClose} aria-label={t("close")} className="absolute right-4 top-4 rounded-full p-2 text-white/50 hover:bg-white/10 hover:text-white"><X size={18} /></button>
        {!mismatch ? (
          <>
            <h2 className="pr-8 text-xl font-semibold">{again ? t("againTitle") : t("title")}</h2>
            <p className="mt-1 text-[14.5px] text-white/60">{again ? t("againText") : t("text")}</p>
            <div className="mt-5 space-y-2.5">{(["personal", "professional"] as const).map((u) => option(u, () => answer(u)))}</div>
          </>
        ) : (
          <>
            <h2 className="pr-8 text-xl font-semibold">{t("mismatchTitle")}</h2>
            <p className="mt-1 text-[14.5px] text-white/60">{t("mismatchText", { before: t(mismatch.before), now: t(mismatch.now) })}</p>
            <div className="mt-5 space-y-2.5">{(["personal", "professional"] as const).map((u) => option(u, () => settle(u)))}</div>
            <p className="mt-4 text-[12.5px] text-white/40">{t("recorded")}</p>
          </>
        )}
        {err && <p role="alert" className="mt-4 rounded-xl bg-red-500/10 px-4 py-3 text-[14px] text-red-300">{err}</p>}
      </div>
    </div>,
    document.body,
  );
}
